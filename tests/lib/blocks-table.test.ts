import { describe, expect, it } from 'vitest';
import { a1ToRc, rangeToA1 } from '@/lib/excel/address';
import { detectBlocks } from '@/lib/excel/blocks';
import { evaluateConditionalFormats, evaluateFormula } from '@/lib/excel/cf';
import { cellKey, type SheetModel } from '@/lib/excel/model';
import { blockToTable } from '@/lib/excel/table';
import { HAS_FIXTURE, loadFixture } from '../helpers/fixture';

const sheet = async (name: string): Promise<SheetModel> => (await loadFixture()).sheets.find((s) => s.name === name)!;
const summary = (s: SheetModel) => detectBlocks(s).map((b) => `${b.kind}:${rangeToA1(b.range)}`);

describe.skipIf(!HAS_FIXTURE)('detectBlocks con el archivo real', () => {
  it.each([
    ['Tablero_General', ['main:A2:B5', 'main:A7:AG38']],
    ['TD Norte', ['comments:A33:D36']],
    ['Validador Norte', ['main:A3:E9', 'comments:A13:G16']],
    ['Estabilidad Norte', ['main:A6:O11', 'comments:A14:H16']],
    ['Validador Centro', ['main:A2:E8', 'comments:A11:G14']],
    ['Estabilidad Centro', ['main:A6:M11', 'comments:A13:D16']],
    ['Cubrimiento Cuotas Norte', ['main:A2:J11', 'comments:A13:D16']],
    ['Efectividad Norte', ['main:A1:E10', 'comments:G2:J5']],
    ['DN Norte', ['main:A1:C10', 'comments:A12:D15']],
    ['Cartera Norte', ['main:A1:D10', 'comments:A12:D15']],
    ['Familias Norte', ['main:A1:G10', 'comments:A12:D15']],
    ['Cubrimiento Cuotas Centro', ['main:A1:J8', 'comments:A10:G13']],
    ['Efectividad Centro', ['main:A1:E8', 'comments:A10:H25']],
    ['DN Centro', ['main:A1:D8', 'comments:F1:I4']],
    ['Cartera Centro', ['main:A1:D9', 'comments:A11:D14']],
    ['Familias Centro', ['main:A1:G8', 'comments:I1:L4']],
  ])('%s', async (name, expected) => {
    expect(summary(await sheet(name))).toEqual(expected);
  });
});

describe('detectBlocks con hojas sintéticas', () => {
  const make = (cells: [string, string | number][], extra: Partial<SheetModel> = {}): SheetModel => ({
    name: 'X', index: 1, merges: [], hiddenRows: [], hiddenCols: [], colWidths: {}, images: [], conditionalFormats: [],
    cells: Object.fromEntries(cells.map(([a, v]) => {
      const { r, c } = a1ToRc(a);
      return [cellKey(r, c), { r, c, kind: typeof v === 'number' ? 'n' : 's', value: v, numFmt: 'General', style: {} }];
    })),
    ...extra,
  });

  it('una tabla de comentarios incompleta se marca como inválida (nunca se muestra)', () => {
    const s = make([['A1', 'Cedis'], ['B1', 'Problema'], ['C1', 'Tiempo Estimado'], ['A2', 'León'], ['B2', 'x']]);
    expect(detectBlocks(s)[0]!.kind).toBe('commentsInvalid');
  });

  it('acepta columnas extra (Asesor) entre las obligatorias', () => {
    const s = make([['A1', 'Cedis'], ['B1', 'Asesor'], ['C1', 'Problema'], ['D1', 'Plan de Accion'], ['E1', 'Tiempo Estimado']]);
    expect(detectBlocks(s)[0]!.kind).toBe('comments');
  });

  it('descarta una tabla que solo vive en columnas ocultas', () => {
    const s = make([['A1', 'Zona'], ['B1', 'x'], ['D1', 'oculta'], ['A2', 1]], { hiddenCols: [3] });
    expect(summary(s)).toEqual(['main:A1:B2']);
  });
});

describe.skipIf(!HAS_FIXTURE)('blockToTable', () => {
  it('oculta la columna D de Cartera Norte y convierte combinadas en spans', async () => {
    const s = await sheet('Cartera Norte');
    const main = detectBlocks(s)[0]!;
    const t = blockToTable(s, main.range, new Map(), { id: 't' });
    expect(t.cols).toHaveLength(3);
    const first = t.rows[0]!.cells;
    expect(first.map((c) => c?.text ?? null)).toEqual(['Octubre', 'Mostradores', null]);
    expect(first[1]!.colSpan).toBe(2);
    expect(t.rows[2]!.cells.map((c) => c!.text)).toEqual(['TORREON', '$1,155,482', '2.20%']);
  });

  it('usa "Octubre" como título cuando es el único texto de la primera fila', async () => {
    const s = await sheet('Cubrimiento Cuotas Norte');
    const t = blockToTable(s, detectBlocks(s)[0]!.range, new Map(), { id: 't', captionize: true });
    expect(t.caption).toBe('Octubre');
    expect(t.rows[0]!.cells[0]!.text).toBe('Cedis');
    expect(t.rows[1]!.cells.map((c) => c!.text).slice(0, 2)).toEqual(['Torreón', '$1,522,574.00']);
    expect(t.rows[1]!.cells[8]).toMatchObject({ text: '125.4 %', note: 'EXPO GAFI', numeric: true });
  });

  it('respeta las combinadas verticales de los comentarios de Cubrimiento Centro', async () => {
    const s = await sheet('Cubrimiento Cuotas Centro');
    const comments = detectBlocks(s)[1]!;
    const t = blockToTable(s, comments.range, new Map(), { id: 'c' });
    const slp = t.rows[1]!.cells;
    expect(slp[0]!.text).toBe('San Luis Potosí');
    expect(slp[1]).toMatchObject({ rowSpan: 2, colSpan: 2 });
    expect(t.rows[2]!.cells[1]).toBeNull();
  });

  it('la tabla de comentarios de Cartera conserva "Tiempo Estimado" aunque esté en la columna oculta', async () => {
    const s = await sheet('Cartera Centro');
    const comments = detectBlocks(s)[1]!;
    const t = blockToTable(s, comments.range, new Map(), { id: 'c', includeHiddenCols: true });
    expect(t.rows[0]!.cells.map((c) => c!.text)).toEqual(['Cedis', 'Problema', 'Plan de Accion', 'Tiempo Estimado']);
  });
});

describe('evaluateFormula', () => {
  const lookup = (r: number, c: number) => (r === 0 && c === 0 ? 1 : r === 0 && c === 1 ? 1.115 : null);
  it('resuelve referencias relativas, aritmética y AND', () => {
    expect(evaluateFormula('(A1*1.05)', 0, 0, lookup)).toBeCloseTo(1.05);
    expect(evaluateFormula('AND(B1<=(A1*1.05),B1>A1)', 0, 0, lookup)).toBe(false);
    expect(evaluateFormula('AND(B1&lt;=(A1*1.2),B1&gt;A1)', 0, 0, lookup)).toBe(true);
    expect(evaluateFormula('A1', 0, 1, lookup)).toBe(1.115);
  });
  it('lanza error con fórmulas no soportadas (la regla no aplica)', () => {
    expect(() => evaluateFormula('"(C37*-1', 0, 0, lookup)).toThrow();
  });
});

describe.skipIf(!HAS_FIXTURE)('semáforo del Tablero', () => {
  it('pinta de verde un indicador que cumple la meta y de rojo uno que no', async () => {
    const s = (await loadFixture()).sheets[0]!;
    const cf = evaluateConditionalFormats(s);
    const k = (a: string) => { const { r, c } = a1ToRc(a); return cellKey(r, c); };
    // C11: Torreón, % Cubrimiento Cuota Mostradores = 112 % contra meta 100 %
    expect(cf.get(k('C11'))?.fill).toBe('#C6EFCE');
    // Q11: Querétaro 99.6 % contra meta 100 % (dentro de −5 %) → amarillo
    const q11 = cf.get(k('Q11'))?.fill;
    expect(['#FFEB9C', '#FFFF75']).toContain(q11);
    // Y11: Trn Construcción 89.6 % contra 100 % → rojo
    expect(cf.get(k('Y11'))?.fill).toBe('#FFC7CE');
  });
});
