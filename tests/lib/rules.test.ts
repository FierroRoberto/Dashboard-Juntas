import { describe, expect, it } from 'vitest';
import { TONES } from '@/lib/excel/palette';
import { ventasConsolidadoRules } from '@/lib/excel/rules';
import type { TCell, TableView } from '@/lib/excel/view';
import { HAS_FIXTURE, fixtureBuffer } from '../helpers/fixture';

const head = (text: string): TCell => ({ text, style: { fill: '#1F4E78', color: '#FFFFFF', bold: true }, rowSpan: 1, colSpan: 1, numeric: false, ref: '' });
const cell = (text: string, extra: Partial<TCell> = {}): TCell => ({ text, style: {}, rowSpan: 1, colSpan: 1, numeric: /\d/.test(text), ref: '', ...extra });

const table: TableView = {
  id: 't',
  cols: [80, 80, 100, 100],
  rows: [
    { cells: [head('Región'), head('CEDIS'), head('Venta'), head('Asesores Totales')] },
    { cells: [cell('Norte', { rowSpan: 2 }), cell('Torreón', { style: { color: '#0000FF' } }), cell('$1,522,574.00'), cell('12')] },
    { cells: [null, cell('Monterrey'), cell('$1,536,944.00'), cell('9')] },
    { cells: [cell('Norte Total'), cell('Grand Total'), cell('$3,059,518.00'), cell('21')] },
    { cells: [head('Centro'), head('Querétaro'), cell('$949,003'), cell('7')] },
    { cells: [head('Región'), head('CEDIS'), head('Venta'), head('Asesores Totales')] },
  ],
};

describe('reglas de Ventas consolidado', () => {
  const out = ventasConsolidadoRules(table);
  const at = (r: number, c: number) => out.rows[r]!.cells[c]!;

  it('columna Cedis: fondo gris y letra negra (también si traía letra azul)', () => {
    expect(at(1, 1).override).toEqual({ fill: TONES.gray.fill, color: '#000000' });
    expect(at(2, 1).override).toEqual({ fill: TONES.gray.fill, color: '#000000' });
  });

  it('columna Región: fondo gris', () => {
    expect(at(1, 0).override?.fill).toBe(TONES.gray.fill);
  });

  it('las Cedis y Regiones que el Excel pinta de azul también pasan a gris; un encabezado repetido no', () => {
    expect(at(4, 0).override).toEqual({ fill: TONES.gray.fill, color: '#000000' });
    expect(at(4, 1).override).toEqual({ fill: TONES.gray.fill, color: '#000000' });
    expect(at(5, 0).override).toBeUndefined();
    expect(at(5, 1).override).toBeUndefined();
  });

  it('una celda con «Total» va en azul marino, aunque esté en Cedis o Región; el resto de la fila no', () => {
    expect(at(3, 0).override).toMatchObject({ fill: TONES.header.fill, color: '#FFFFFF' });
    expect(at(3, 1).override).toMatchObject({ fill: TONES.header.fill, color: '#FFFFFF' });
    expect(at(3, 3).override).toBeUndefined();
  });

  it('«Totales» no cuenta como Total y los encabezados no cambian', () => {
    expect(at(0, 3).override).toBeUndefined();
    expect(at(0, 1).override).toBeUndefined();
  });

  it('las cifras en moneda van centradas; las demás no', () => {
    expect(at(1, 2).override).toEqual({ hAlign: 'center' });
    expect(at(3, 2).override).toEqual({ hAlign: 'center' });
    expect(at(1, 3).override).toBeUndefined();
  });

  it('no cambia textos ni la tabla original', () => {
    expect(out.rows.map((r) => r.cells.map((c) => c?.text))).toEqual(table.rows.map((r) => r.cells.map((c) => c?.text)));
    expect(table.rows[1]!.cells[1]!.override).toBeUndefined();
  });

  it('sin métrica no centra columnas; con «efectividad» centra Región y Cedis (Total incluido)', () => {
    expect(at(1, 0).override?.hAlign).toBeUndefined();
    const ef = ventasConsolidadoRules(table, 'efectividad');
    const cell = (r: number, c: number) => ef.rows[r]!.cells[c]!;
    [1, 3, 4].forEach((r) => {
      expect(cell(r, 0).override?.hAlign).toBe('center');
      expect(cell(r, 1).override?.hAlign).toBe('center');
    });
    expect(cell(3, 0).override?.fill).toBe(TONES.header.fill);
    expect(cell(1, 3).override?.hAlign).toBeUndefined();
  });

  it('DN centra los encabezados unidos que empiezan con «% Cub Cuota» y «% Cub Ctes»', () => {
    const dn: TableView = {
      id: 'dn',
      cols: [60, 60, 60, 60],
      rows: [
        { cells: [head('Región'), head('CEDIS'), head('  % Cub Cuota\nVenta'), head('% Cub Ctes\nCtes')] },
        { cells: [cell('Norte'), cell('Torreón'), cell('118%'), cell('103%')] },
      ],
    };
    const out2 = ventasConsolidadoRules(dn, 'dn');
    expect(out2.rows[1]!.cells.map((c) => c!.override?.hAlign)).toEqual(['center', undefined, 'center', 'center']);
  });
});

describe.skipIf(!HAS_FIXTURE)('reglas con el Excel real', () => {
  it('Cubrimiento consolidado: Cedis en gris, «Grand Total» y «Centro Total» en azul marino, moneda centrada', async () => {
    const { processWorkbook } = await import('@/lib/excel/pipeline');
    const r = await processWorkbook(fixtureBuffer(), 'x.xlsx', 'xlsx');
    if (!r.ok) throw new Error('no se pudo leer');
    const t = ventasConsolidadoRules(r.model.unified.cubrimiento.tables[0]!);
    const col0 = t.rows.slice(1).map((row) => row.cells[0]).filter((c): c is TCell => !!c);
    const totals = col0.filter((c) => /total/i.test(c.text));
    expect(totals.map((c) => c.text)).toEqual(expect.arrayContaining(['Grand Total', 'Centro Total']));
    totals.forEach((c) => expect(c.override?.fill).toBe(TONES.header.fill));
    col0.filter((c) => !/total/i.test(c.text) && c.override).forEach((c) => expect(c.override).toMatchObject({ fill: TONES.gray.fill, color: '#000000' }));
    const money = t.rows.flatMap((row) => row.cells).filter((c): c is TCell => !!c && c.numeric && c.text.includes('$'));
    expect(money.length).toBeGreaterThan(20);
    money.forEach((c) => expect(c.override?.hAlign).toBe('center'));
  });

  it('Efectividad, DN y Familias: todas las celdas de las columnas pedidas quedan centradas', async () => {
    const { processWorkbook } = await import('@/lib/excel/pipeline');
    const r = await processWorkbook(fixtureBuffer(), 'x.xlsx', 'xlsx');
    if (!r.ok) throw new Error('no se pudo leer');
    const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
    const check = (metric: 'efectividad' | 'dn' | 'familias', wanted: ((t: string) => boolean)[]) => {
      const t = ventasConsolidadoRules(r.model.unified[metric].tables[0]!, metric);
      const header = t.rows[0]!.cells;
      const cols = header.map((c, i) => (c && wanted.some((w) => w(norm(c.text))) ? i : -1)).filter((i) => i >= 0);
      expect(cols.length).toBe(wanted.length);
      for (const ci of cols) {
        const cells = t.rows.slice(1).map((row) => row.cells[ci]).filter((c): c is TCell => !!c && c.text.trim() !== '' && norm(c.text) !== norm(header[ci]!.text));
        expect(cells.length).toBeGreaterThan(0);
        cells.forEach((c) => expect(c.override?.hAlign, `${metric} «${header[ci]!.text}»: ${c.text}`).toBe('center'));
      }
    };
    check('efectividad', [(t) => t === 'region', (t) => t === 'cedis', (t) => t === 'efectividad']);
    check('dn', [(t) => t === 'region', (t) => t.startsWith('% cub cuota'), (t) => t.startsWith('% cub ctes')]);
    check('familias', [(t) => t === 'cedis']);
  });
});
