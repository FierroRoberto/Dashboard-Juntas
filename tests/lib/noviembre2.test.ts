import { describe, expect, it } from 'vitest';
import { SHEETS } from '@/lib/excel/manifest';
import { HAS_NOV2, nov2Buffer } from '../helpers/fixture';

describe('hojas opcionales', () => {
  it('solo RH y Estabilidad pueden faltar', () => {
    expect(SHEETS.filter((s) => s.optional).map((s) => s.id).sort()).toEqual(
      ['estabilidadCentro', 'estabilidadNorte', 'rhOperacionesCentro', 'rhOperacionesNorte', 'rhVentasCentro', 'rhVentasNorte'].sort(),
    );
  });
});

describe.skipIf(!HAS_NOV2)('archivo Noviembre_2 (sin Estabilidad)', () => {
  it('se acepta: Estabilidad queda como faltante y Validador y RH se leen', async () => {
    const { processWorkbook } = await import('@/lib/excel/pipeline');
    const r = await processWorkbook(nov2Buffer(), 'Indicadores_Regionales_Noviembre_2.xlsx', 'xlsx');
    if (!r.ok) throw new Error(r.errors.map((e) => e.message).join('; '));
    const m = r.model;
    expect(m.sheets.estabilidadNorte.missing).toBe(true);
    expect(m.sheets.estabilidadCentro.missing).toBe(true);
    expect(m.unified.estabilidad.missing).toBe(true);
    for (const id of ['validadorNorte', 'validadorCentro', 'rhOperacionesNorte', 'rhOperacionesCentro'] as const) {
      expect(m.sheets[id].missing, id).toBeFalsy();
      expect(m.sheets[id].tables.length, id).toBeGreaterThan(0);
    }
  });
});
