import { describe, expect, it, vi } from 'vitest';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { formatCell, splitSections } from '@/lib/excel/format';
import { getCell } from '@/lib/excel/model';
import { readBiff12SheetList, readSheetTargets } from '@/lib/excel/readers/package';
import { readXlsb } from '@/lib/excel/readers/xlsb';
import { a1ToRc } from '@/lib/excel/address';
import { HAS_FIXTURE, loadFixture } from '../helpers/fixture';

const at = (ref: string) => a1ToRc(ref);

describe('formatCell (formatos reales del archivo)', () => {
  it.each([
    [16.11, '0.0" %"', '16.1 %'],
    [125.4, '0.0" %"', '125.4 %'],
    [1663341, '_-"$"* #,##0.00_-;\\-"$"* #,##0.00_-;_-"$"* "-"??_-;_-@_-', '$1,663,341.00'],
    [1133602, '[$$-80A]#,##0;\\-[$$-80A]#,##0;[$$-80A]#,##0;@', '$1,133,602'],
    [0.0273, '0.0%', '2.7%'],
    [1.115, '0%', '112%'],
    [0.028242857142857142, '0.00%', '2.82%'],
    [22, '0" %"', '22 %'],
    [46327, 'mmm-yy', 'nov-26'],
  ])('%s con %s → %s', (value, numFmt, text) => {
    expect(formatCell({ kind: 'n', value, numFmt }).text).toBe(text);
  });

  it('aplica el color de sección [Red] solo a negativos', () => {
    const fmt = '"$"#,##0;[Red]\\-"$"#,##0';
    expect(formatCell({ kind: 'n', value: -5, numFmt: fmt })).toEqual({ text: '-$5', color: '#FF0000' });
    expect(formatCell({ kind: 'n', value: 5, numFmt: fmt }).color).toBeUndefined();
  });

  it('respeta comillas y corchetes al dividir secciones', () => {
    expect(splitSections('"a;b"0;[Red]0')).toEqual(['"a;b"0', '[Red]0']);
  });

  it('un formato que no se puede interpretar muestra el valor crudo y avisa en consola', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const out = formatCell({ kind: 'n', value: 3.5, numFmt: '[[[' });
    expect(out.text).toBe('3.5');
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('textos y booleanos', () => {
    expect(formatCell({ kind: 's', value: 'Octubre', numFmt: '@' }).text).toBe('Octubre');
    expect(formatCell({ kind: 'b', value: true, numFmt: 'General' }).text).toBe('VERDADERO');
  });
});

describe.skipIf(!HAS_FIXTURE)('readXlsx con el archivo real', () => {
  it('lee las 17 hojas en el orden del libro', async () => {
    const wb = await loadFixture();
    expect(wb.sheets.map((s) => s.name)).toEqual([
      'Tablero_General', 'TD Norte', 'Validador Norte', 'Estabilidad Norte', 'TD Centro', 'Validador Centro', 'Estabilidad Centro',
      'Cubrimiento Cuotas Norte', 'Efectividad Norte', 'DN Norte', 'Cartera Norte', 'Familias Norte',
      'Cubrimiento Cuotas Centro', 'Efectividad Centro', 'DN Centro', 'Cartera Centro', 'Familias Centro',
    ]);
    expect(wb.sheets.map((s) => s.index)).toEqual([...Array(17).keys()]);
  });

  it('marca las columnas ocultas (D en ambas Cartera)', async () => {
    const wb = await loadFixture();
    expect(wb.sheets.find((s) => s.name === 'Cartera Centro')!.hiddenCols).toContain(3);
    expect(wb.sheets.find((s) => s.name === 'Cartera Norte')!.hiddenCols).toContain(3);
    expect(wb.sheets.find((s) => s.name === 'DN Norte')!.hiddenCols).toEqual([]);
  });

  it('lee notas, valores de fórmulas, rellenos y fechas', async () => {
    const wb = await loadFixture();
    const cub = wb.sheets.find((s) => s.name === 'Cubrimiento Cuotas Norte')!;
    const i4 = getCell(cub, at('I4').r, at('I4').c)!;
    expect(i4.note).toBe('EXPO GAFI');
    expect(i4.style.fill).toBe('#64DB55');
    const ef = wb.sheets.find((s) => s.name === 'Efectividad Norte')!;
    expect(getCell(ef, at('E4').r, at('E4').c)!.value).toBeCloseTo(77.2727, 3);
    const tg = wb.sheets[0]!;
    const b5 = getCell(tg, at('B5').r, at('B5').c)!;
    expect(formatCell(b5).text).toBe('nov-26');
  });

  it('lee las 3 imágenes de TD (sin vínculo) y el botón de Efectividad Centro (con vínculo)', async () => {
    const wb = await loadFixture();
    const td = wb.sheets.find((s) => s.name === 'TD Norte')!;
    expect(td.images).toHaveLength(3);
    expect(td.images.every((i) => !i.hyperlink && i.mime === 'image/png')).toBe(true);
    expect(td.images[0]).toMatchObject({ anchor: { r: 0, c: 0 } });
    const ec = wb.sheets.find((s) => s.name === 'Efectividad Centro')!;
    expect(ec.images[0]?.hyperlink).toBe('#Tablero_General!A1');
  });

  it('lee las 707 reglas de formato condicional del Tablero (con rango)', async () => {
    const wb = await loadFixture();
    const rules = wb.sheets[0]!.conditionalFormats.reduce((n, b) => n + b.rules.length, 0);
    expect(rules).toBe(707);
  });
});

describe('xlsb', () => {
  it('lee un .xlsb generado y mapea hojas → rutas sheetN.bin', async () => {
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['CEDIS', 'Venta'], ['Querétaro', 0.98]]), 'tablero_general');
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['Zona', '> 15 días']]), 'Cartera Norte');
    const out = XLSX.write(book, { bookType: 'xlsb', type: 'array' }) as ArrayBuffer;

    const zip = await JSZip.loadAsync(out);
    const list = readBiff12SheetList(await zip.file('xl/workbook.bin')!.async('uint8array'));
    expect(list.map((x) => x.name)).toEqual(['tablero_general', 'Cartera Norte']);
    const targets = await readSheetTargets(zip, 'xlsb');
    expect(targets.map((t) => t.path)).toEqual(['xl/worksheets/sheet1.bin', 'xl/worksheets/sheet2.bin']);

    const wb = await readXlsb(out);
    expect(wb.format).toBe('xlsb');
    expect(wb.sheets.map((s) => s.name)).toEqual(['tablero_general', 'Cartera Norte']);
    expect(getCell(wb.sheets[0]!, 1, 1)!.value).toBe(0.98);
  });
});
