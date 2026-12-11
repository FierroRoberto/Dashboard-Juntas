import { describe, expect, it } from 'vitest';
import { fixRhTable, withRegionColumn } from '@/lib/excel/adjust';
import { SPEC_BY_ID } from '@/lib/excel/manifest';
import type { TCell, TableView } from '@/lib/excel/view';
import { fixtureBuffer, HAS_FIXTURE, HAS_RH, rhBuffer } from '../helpers/fixture';

const ANCHORS = SPEC_BY_ID.rhVentasNorte.anchors;
const c = (text: string): TCell => ({ text, style: {}, rowSpan: 1, colSpan: 1, numeric: /\d/.test(text), ref: '' });
const texts = (t: TableView) => t.rows.map((r) => r.cells.map((x) => (x ? x.text : null)));

const rh: TableView = {
  id: 'rh',
  cols: [14, 12, 12, 12],
  rows: [
    { cells: [c(''), c('% Estabilidad'), c('% de plantilla ocupada'), c('Bajas < 90 Días')] },
    { cells: [c('Cd. Juarez'), c('94%'), c('100%'), c('0')] },
    { cells: [c('Durango'), c('93%'), c('100%'), c('0')] },
    { cells: [c('Centro Total'), c('83%'), c('97%'), c('')] },
  ],
};

describe('hojas de RH: ajustes', () => {
  it('titula «Cedis» y en Norte corrige «Centro Total» a «Norte Total»', () => {
    const n = fixRhTable(rh, ANCHORS, 'norte');
    expect(n.rows[0]!.cells[0]!.text).toBe('Cedis');
    expect(n.rows[3]!.cells[0]!.text).toBe('Norte Total');
    expect(fixRhTable(rh, ANCHORS, 'centro').rows[3]!.cells[0]!.text).toBe('Centro Total');
  });

  it('el consolidado antepone Región: abarca los Cedis y el total ocupa Región y Cedis', () => {
    const t = withRegionColumn(fixRhTable(rh, ANCHORS, 'norte'), ANCHORS, 'Norte');
    expect(texts(t)).toEqual([
      ['Región', 'Cedis', '% Estabilidad', '% de plantilla ocupada', 'Bajas < 90 Días'],
      ['Norte', 'Cd. Juarez', '94%', '100%', '0'],
      [null, 'Durango', '93%', '100%', '0'],
      ['Norte Total', null, '83%', '97%', ''],
    ]);
    expect(t.rows[1]!.cells[0]!.rowSpan).toBe(2);
    expect(t.rows[3]!.cells[0]!.colSpan).toBe(2);
    expect(t.cols).toHaveLength(5);
  });
});

const load = async (buf: ArrayBuffer) => {
  const { processWorkbook } = await import('@/lib/excel/pipeline');
  const r = await processWorkbook(buf, 'x.xlsx', 'xlsx');
  if (!r.ok) throw new Error(r.errors.map((e) => e.message).join('; '));
  return r.model;
};

describe.skipIf(!HAS_RH)('archivo con hojas de RH', () => {
  it('lee las 4 hojas, con tabla de comentarios propia', async () => {
    const m = await load(rhBuffer());
    for (const id of ['rhVentasNorte', 'rhVentasCentro', 'rhOperacionesNorte', 'rhOperacionesCentro'] as const) {
      const v = m.sheets[id];
      expect(v.missing, id).toBeFalsy();
      expect(v.tables, id).toHaveLength(1);
      expect(v.tables[0]!.rows[0]!.cells[0]!.text, id).toBe('Cedis');
      expect(v.comments?.table.rows[0]!.cells.map((x) => x?.text.trim()), id).toEqual(['Cedis', 'Problema', 'Plan de Accion', 'Tiempo Estimado']);
    }
    const totals = m.sheets.rhVentasNorte.tables[0]!.rows.map((r) => r.cells[0]?.text).filter((t) => /total/i.test(t ?? ''));
    expect(totals).toEqual(['Norte Total']);
  });

  it('consolidado: una tabla con Región, Norte arriba y Centro abajo', async () => {
    const m = await load(rhBuffer());
    for (const id of ['rhVentas', 'rhOperaciones'] as const) {
      const u = m.unified[id];
      expect(u.tables, id).toHaveLength(1);
      const first = u.tables[0]!.rows.map((r) => r.cells[0]?.text).filter(Boolean);
      expect(first, id).toEqual(['Región', 'Norte', 'Norte Total', 'Centro', 'Centro Total']);
    }
    expect(m.unified.rhVentas.title).toBe('RH Ventas');
  });
});

describe.skipIf(!HAS_FIXTURE)('archivo anterior sin hojas de RH', () => {
  it('se acepta y RH queda marcada como faltante', async () => {
    const m = await load(fixtureBuffer());
    expect(m.sheets.rhVentasNorte.missing).toBe(true);
    expect(m.unified.rhOperaciones.missing).toBe(true);
    expect(m.unified.rhOperaciones.tables).toHaveLength(0);
  });
});
