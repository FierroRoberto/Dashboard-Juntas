'use client';
import { FitBoard } from '@/components/board/FitBoard';
import { METRICS, SHEETS } from '@/lib/excel/manifest';
import type { Area, Zone } from '@/lib/excel/view';
import { useDashboard } from '@/state/store';
import { PageHeader, SheetSection, UnifiedSection } from './Sections';

export function InicioView() {
  const { state } = useDashboard();
  const model = state.model!;
  return (
    <>
      <PageHeader eyebrow="Inicio" title="Tablero General" />
      <FitBoard label="Tablero General" items={[{ key: 'tablero', node: <SheetSection view={model.sheets.tablero} bare /> }]} />
    </>
  );
}

const AREA_TITLE: Record<'ventas' | 'operaciones', string> = { ventas: 'Ventas', operaciones: 'Operaciones' };

/** Ventas u Operaciones: una tabla por métrica con Norte y Centro unidos, todas a la vista. */
export function UnifiedAreaView({ area }: { area: 'ventas' | 'operaciones' }) {
  const { state } = useDashboard();
  const model = state.model!;
  const items = METRICS.filter((m) => m.area === area).map((m) => ({ key: m.id, node: <UnifiedSection view={model.unified[m.id]} />, stretch: model.unified[m.id].tables.length > 0 }));
  return (
    <>
      <PageHeader eyebrow={`${AREA_TITLE[area]} · consolidado`} title={AREA_TITLE[area]} soft="Norte y Centro" />
      <FitBoard label={`${AREA_TITLE[area]}: Norte y Centro`} items={items} />
    </>
  );
}

/** Hojas de un área y zona, cada una como tarjeta independiente, todas a la vista. */
export function ZoneView({ area, zone }: { area: Exclude<Area, 'tablero'>; zone: Exclude<Zone, 'general'> }) {
  const { state } = useDashboard();
  const model = state.model!;
  const zoneTitle = zone === 'norte' ? 'Norte' : 'Centro';
  const ids = METRICS.filter((m) => m.area === area).map((m) => m[zone]);
  const items = ids.map((id) => SHEETS.find((s) => s.id === id)!).map((s) => ({ key: s.id, node: <SheetSection view={model.sheets[s.id]} />, stretch: model.sheets[s.id].tables.length > 0 }));
  return (
    <>
      <PageHeader eyebrow={`${AREA_TITLE[area]} · zona ${zoneTitle}`} title={`${AREA_TITLE[area]} ${zoneTitle}`} />
      <FitBoard label={`${AREA_TITLE[area]} ${zoneTitle}`} items={items} />
    </>
  );
}
