'use client';
import { METRICS, SHEETS } from '@/lib/excel/manifest';
import type { Area, Zone } from '@/lib/excel/view';
import { useDashboard } from '@/state/store';
import { PageHeader, SheetSection, Stack, UnifiedSection } from './Sections';

export function InicioView() {
  const { state } = useDashboard();
  const model = state.model!;
  return (
    <>
      <PageHeader eyebrow="Inicio" title="Tablero General" />
      <Stack>
        <SheetSection view={model.sheets.tablero} bare />
      </Stack>
    </>
  );
}

const AREA_TITLE: Record<'ventas' | 'operaciones', string> = { ventas: 'Ventas', operaciones: 'Operaciones' };

/** Ventas u Operaciones: una tabla por métrica con Norte y Centro unidos. */
export function UnifiedAreaView({ area }: { area: 'ventas' | 'operaciones' }) {
  const { state } = useDashboard();
  const model = state.model!;
  return (
    <>
      <PageHeader eyebrow={`${AREA_TITLE[area]} · consolidado`} title={AREA_TITLE[area]} soft="Norte y Centro en una tabla por indicador." />
      <Stack>
        {METRICS.filter((m) => m.area === area).map((m) => (
          <UnifiedSection key={m.id} view={model.unified[m.id]} />
        ))}
      </Stack>
    </>
  );
}

/** Hojas de un área y zona, cada una como dashboard independiente. */
export function ZoneView({ area, zone }: { area: Exclude<Area, 'tablero'>; zone: Exclude<Zone, 'general'> }) {
  const { state } = useDashboard();
  const model = state.model!;
  const zoneTitle = zone === 'norte' ? 'Norte' : 'Centro';
  const ids = METRICS.filter((m) => m.area === area).map((m) => m[zone]);
  const sheets = ids.map((id) => SHEETS.find((s) => s.id === id)!);
  return (
    <>
      <PageHeader eyebrow={`${AREA_TITLE[area]} · zona ${zoneTitle}`} title={`${AREA_TITLE[area]} ${zoneTitle}`} />
      <Stack>
        {sheets.map((s) => (
          <SheetSection key={s.id} view={model.sheets[s.id]} />
        ))}
      </Stack>
    </>
  );
}
