import { describe, expect, it } from 'vitest';
import { dropTrailingUntitled, forceHeaderRow } from '@/lib/excel/adjust';
import { TONES } from '@/lib/excel/palette';
import type { TCell, TableView } from '@/lib/excel/view';
import { HAS_NOV, novBuffer } from '../helpers/fixture';

const c = (text: string, extra: Partial<TCell> = {}): TCell => ({ text, style: { fill: '#D9D9D9' }, rowSpan: 1, colSpan: 1, numeric: /\d/.test(text), ref: '', ...extra });

describe('ajustes de formato', () => {
  const t: TableView = {
    id: 'v',
    cols: [80, 60, 40, 40, 60, 90],
    rows: [
      { cells: [c('CEDIS'), c('Partidas Canceladas'), c('Meta', { colSpan: 2 }), null, c('Resultado'), c('')] },
      { cells: [c('Torreon'), c('553'), c('451'), c('0.40%'), c('0.49%'), c('112,857')] },
    ],
  };

  it('quita la columna final sin título y respeta las combinadas', () => {
    const out = dropTrailingUntitled(t, ['cedis', 'partidas canceladas', 'resultado']);
    expect(out.cols).toHaveLength(5);
    expect(out.rows[1]!.cells.map((x) => x?.text)).toEqual(['Torreon', '553', '451', '0.40%', '0.49%']);
  });

  it('no quita columnas sin título que no están al final', () => {
    const fam: TableView = { id: 'f', cols: [80, 50], rows: [{ cells: [c(''), c('Cobre')] }, { cells: [c('México'), c('2%')] }] };
    expect(dropTrailingUntitled(fam, ['cobre']).cols).toHaveLength(2);
  });

  it('la fila de encabezados queda en azul marino con letra blanca; los datos no cambian', () => {
    const out = forceHeaderRow(t, ['cedis', 'resultado']);
    out.rows[0]!.cells.filter(Boolean).forEach((x) => expect(x!.style).toMatchObject({ fill: TONES.header.fill, color: TONES.header.text, bold: true }));
    expect(out.rows[1]!.cells[0]!.style.fill).toBe('#D9D9D9');
  });

  it('sin fila de anclas no toca la tabla', () => {
    expect(forceHeaderRow(t, ['zona'])).toBe(t);
    expect(dropTrailingUntitled(t, ['zona'])).toBe(t);
  });
});

describe.skipIf(!HAS_NOV)('archivo de Noviembre', () => {
  const load = async () => {
    const { processWorkbook } = await import('@/lib/excel/pipeline');
    const r = await processWorkbook(novBuffer(), 'Indicadores_Regionales_Noviembre.xlsx', 'xlsx');
    if (!r.ok) throw new Error(r.errors.map((e) => e.message).join('; '));
    return r.model;
  };

  it('se lee completo y el Tablero muestra las columnas Meta aunque vengan ocultas', async () => {
    const m = await load();
    const main = m.sheets.tablero.tables.at(-1)!;
    const labels = main.rows.flatMap((r) => r.cells).map((x) => x?.text.trim());
    expect(labels.filter((l) => l === 'Meta').length).toBeGreaterThanOrEqual(16);
    expect(m.sheets.tablero.tables[0]!.rows.flatMap((r) => r.cells).some((x) => x?.text === 'nov-26')).toBe(true);
  });

  it('Efectividad Norte: una sola tabla y los problemas/planes van al panel con su Cedis', async () => {
    const m = await load();
    const ef = m.sheets.efectividadNorte;
    expect(ef.tables).toHaveLength(1);
    const rows = ef.comments!.table.rows.map((r) => r.cells.map((x) => x?.text.trim() ?? ''));
    expect(rows[0]).toEqual(['Cedis', 'Problema', 'Plan de Accion', 'Tiempo Estimado']);
    expect(rows.slice(1).map((r) => r[0])).toEqual(['Chihuahua', 'Durango', 'Culiacan']);
    rows.slice(1).forEach((r) => expect(r[1]!.length).toBeGreaterThan(10));
  });

  it('encabezados en azul marino aunque el Excel los traiga grises', async () => {
    const m = await load();
    for (const id of ['cubrimientoNorte', 'efectividadNorte', 'familiasNorte'] as const) {
      const head = m.sheets[id].tables[0]!.rows.find((r) => r.cells.some((x) => x && /cedis/i.test(x.text)))!;
      head.cells.filter(Boolean).forEach((x) => expect(x!.style.fill, `${id} «${x!.text}»`).toBe(TONES.header.fill));
    }
  });

  it('Validador Centro sin la columna auxiliar sin título', async () => {
    const m = await load();
    const t = m.sheets.validadorCentro.tables[0]!;
    expect(t.rows.flatMap((r) => r.cells).some((x) => x?.text.includes('112,857'))).toBe(false);
    expect(t.rows.flatMap((r) => r.cells).some((x) => x?.text === 'Resultado')).toBe(true);
  });
});
