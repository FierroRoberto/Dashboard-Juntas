import { describe, expect, it } from 'vitest';
import { processWorkbook } from '@/lib/excel/pipeline';
import { unifyVertical } from '@/lib/excel/unify';
import type { DashboardModel, TCell, TableView } from '@/lib/excel/view';
import { fixtureBuffer, HAS_FIXTURE } from '../helpers/fixture';

const texts = (t: TableView, row: number) => t.rows[row]!.cells.map((c) => (c ? c.text : null));
const col0 = (t: TableView) => t.rows.map((r) => r.cells[0]?.text ?? null);

let model: DashboardModel;
const load = async () => {
  if (!model) {
    const r = await processWorkbook(fixtureBuffer(), 'Indicadores_Regionales.xlsx', 'xlsx');
    if (!r.ok) throw new Error(r.errors.map((e) => e.message).join('\n'));
    model = r.model;
  }
  return model;
};

describe.skipIf(!HAS_FIXTURE)('dashboard con el archivo real', () => {
  it('Cubrimiento unificado: encabezado único, Norte y luego Centro, sin columna Zona', async () => {
    const t = (await load()).unified.cubrimiento.tables;
    expect(t).toHaveLength(1);
    const u = t[0]!;
    expect(u.caption).toBe('Octubre');
    expect(texts(u, 0)).toEqual(['Cedis', 'Promedio diario 3 meses', 'Promedio mensual 3 meses', 'Venta pesos', 'Promedio diario de facturación', 'Estimado al cierre', 'Utilidad', 'Cuota', 'Cubrimiento cuota', '% Var']);
    expect(col0(u)).toEqual(['Cedis', 'Torreón', 'Monterrey', 'Chihuahua', 'Durango', 'Saltillo', 'Cd. Juárez', 'Culiacan', 'Grand Total', 'Aguascalientes', 'México', 'León', 'San Luis Potosí', 'Queretaro', 'Tampico', 'Centro Total']);
    expect(u.rows.flatMap((r) => r.cells).some((c) => c && /^zona$/i.test(c.text))).toBe(false);
    // Cada valor conserva su propio formato ($ con centavos en Norte, sin centavos en Centro)
    expect(u.rows[1]!.cells[1]!.text).toBe('$1,522,574.00');
    expect(u.rows[9]!.cells[1]!.text).toBe('$1,133,602');
    expect(u.rows[9]!.source).toBe('cubrimientoCentro');
  });

  it('DN unificado: agrega Región al inicio y muestra ambas etiquetas cuando difieren', async () => {
    const u = (await load()).unified.dn.tables[0]!;
    const header = u.rows[0]!.cells as TCell[];
    expect(header.map((c) => c.text.trim())).toEqual(['Región', 'CEDIS', '% Cub Cuota', '% Cub Ctes']);
    expect(header[2]!.subText).toBe('Venta');
    expect(header[3]!.subText).toBe('Ctes');
    expect(u.rows).toHaveLength(1 + 8 + 7);
    expect(texts(u, 9)).toEqual(['Centro', 'Queretaro', '98%', '112%']);
  });

  it('Cartera unificada: 3 columnas visibles y separador "Sin Autoconsumo"', async () => {
    const u = (await load()).unified.cartera.tables[0]!;
    expect(u.cols).toHaveLength(3);
    expect(col0(u)).toContain('MEXICO');
    const sep = u.rows.findIndex((r) => r.cells.some((c) => c?.text === 'Sin Autoconsumo'));
    expect(sep).toBeGreaterThan(5);
    expect(u.rows[sep]!.source).toBe('carteraCentro');
    expect(u.rows.flatMap((r) => r.cells).some((c) => c?.text === 'Total  > 15 días' || c?.text === '$4,070,282')).toBe(false);
  });

  it('Familias unificada: alinea "Familia A" con "Familias A" y la columna sin encabezado de Centro', async () => {
    const u = (await load()).unified.familias.tables[0]!;
    expect(u.cols).toHaveLength(7);
    const header = u.rows[0]!.cells as TCell[];
    expect(header[1]!.text).toBe('Cobre');
    expect(header[2]).toMatchObject({ text: 'Familia A', subText: 'Familias A' });
    expect(col0(u)).toContain('México');
  });

  it('Estabilidad unificada: CEDIS de Centro a la derecha y conserva "RH (AVANCE SEMANAL)"', async () => {
    const u = (await load()).unified.estabilidad.tables[0]!;
    const cedis = u.rows[0]!.cells.filter((c): c is TCell => !!c && c.text.trim() !== '').map((c) => c.text);
    expect(cedis).toEqual(['Chihuahua', 'Monterrey', 'Durango', 'Cd. Juárez', 'Culiacán', 'Trn Construcción', 'TOTAL NORTE', 'Torreón', 'Aguascalientes', 'San Luis Potosí', 'Querétaro', 'Tampico', 'TOTAL GAFI']);
    expect(u.cols).toHaveLength(15 + 12);
    expect(col0(u)).toEqual(['', 'Indicador ', 'RH (AVANCE SEMANAL) ', '% Estabilidad (Almacen)', '% de plantilla ocupada (Almacen)', 'Bajas < 90 Días (Almacen)', '']);
    const est = u.rows[3]!.cells;
    expect(est[2]!.text).toBe('75%');
    expect(est[16]!.text).toBe('88%');
  });

  it('TD unificado: las 3 imágenes una sola vez', async () => {
    const m = await load();
    expect(m.sheets.tdNorte.images).toHaveLength(3);
    expect(m.unified.td.images).toHaveLength(3);
    expect(m.unified.td.tables).toHaveLength(0);
    expect(m.unified.td.comments).toHaveLength(2);
  });

  it('Inicio: el Tablero no tiene comentarios ni imágenes, y trae filtros + tabla dinámica', async () => {
    const tg = (await load()).sheets.tablero;
    expect(tg.comments).toBeNull();
    expect(tg.images).toHaveLength(0);
    expect(tg.tables).toHaveLength(2);
    expect(texts(tg.tables[0]!, 3)).toEqual(['Periodo', 'nov-26']);
  });

  it('Efectividad Centro conserva la columna Asesor en sus comentarios', async () => {
    const c = (await load()).sheets.efectividadCentro.comments!;
    expect(texts(c.table, 0).filter(Boolean)).toEqual(['Cedis', 'Asesor', 'Problema', 'Plan de Accion', 'Tiempo Estimado']);
  });
});

describe('unifyVertical con tablas sintéticas', () => {
  const cell = (text: string, extra: Partial<TCell> = {}): TCell => ({ text, style: {}, rowSpan: 1, colSpan: 1, numeric: false, ref: '', ...extra });
  const table = (rows: string[][]): TableView => ({ id: 'x', cols: rows[0]!.map(() => 64), rows: rows.map((r) => ({ cells: r.map((t) => cell(t)) })) });

  it('conserva todas las filas aunque Norte y Centro tengan distinto número', () => {
    const n = table([['Cedis', 'Venta'], ['A', '1'], ['B', '2'], ['C', '3']]);
    const c = table([['Cedis', 'Venta'], ['D', '4']]);
    const [u] = unifyVertical({ id: 'dnNorte', table: n, anchors: ['cedis'] }, { id: 'dnCentro', table: c, anchors: ['cedis'] });
    expect(col0(u!)).toEqual(['Cedis', 'A', 'B', 'C', 'D']);
  });

  it('si no encuentra encabezados, no mezcla: devuelve las dos tablas', () => {
    const n = table([['Cedis', 'Venta'], ['A', '1']]);
    const c = table([['Otra', 'Cosa'], ['D', '4']]);
    expect(unifyVertical({ id: 'dnNorte', table: n, anchors: ['cedis'] }, { id: 'dnCentro', table: c, anchors: ['cedis'] })).toHaveLength(2);
  });

  it('mantiene encabezados combinados (Meta sobre 2 columnas)', () => {
    const n: TableView = { id: 'n', cols: [64, 64, 64], rows: [
      { cells: [cell('CEDIS'), cell('Meta', { colSpan: 2 }), null] },
      { cells: [cell('Chihuahua'), cell('290'), cell('0.60%')] },
    ] };
    const c: TableView = structuredClone(n);
    c.rows[1]!.cells[0] = cell('Torreon');
    const [u] = unifyVertical({ id: 'validadorNorte', table: n, anchors: ['cedis'] }, { id: 'validadorCentro', table: c, anchors: ['cedis'] });
    expect(u!.rows).toHaveLength(3);
    expect(u!.rows[0]!.cells[1]!.colSpan).toBe(2);
    expect(texts(u!, 2)).toEqual(['Torreon', '290', '0.60%']);
  });
});
