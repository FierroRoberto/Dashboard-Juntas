'use client';
import { FitBoard, type BoardItem } from '@/components/board/FitBoard';
import { useZoom } from '@/components/zoom/ZoomContext';
import { METRICS, SHEETS } from '@/lib/excel/manifest';
import type { Area, Zone } from '@/lib/excel/view';
import { useDashboard } from '@/state/store';
import { PageHeader, SheetSection, UnifiedSection } from './Sections';
import { ALL, PANEL_ID, SheetTabs, tabId, useSheetChoice } from './SheetTabs';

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

/** Una hoja sola puede crecer más que en el tablero completo: es la razón de los botones. */
const SINGLE_MAX_SCALE = 1.6;

type TabbedItem = BoardItem & {
  label: string;
  /** Tarjetas a mostrar cuando la hoja se elige sola (si no, la misma tarjeta). */
  solo?: BoardItem[];
  /** La hoja no viene en el archivo (RH en archivos anteriores, Estabilidad en Noviembre_2): sin botón ni lugar en «Todas». */
  missing?: boolean;
};

/** Encabezado con botones de hoja y el tablero con la hoja elegida (o todas). */
function TabbedBoard({ area, eyebrow, title, soft, boardLabel, items: all }: { area: 'ventas' | 'operaciones'; eyebrow: string; title: string; soft?: string; boardLabel: string; items: TabbedItem[] }) {
  const items = all.filter((i) => !i.missing);
  const { reset } = useZoom();
  const [choice, setChoice] = useSheetChoice(area, items.map((i) => i.key));
  const shown = choice === ALL ? items : items.filter((i) => i.key === choice).flatMap((i) => i.solo ?? [i]);
  const change = (id: string) => {
    if (id === choice) return;
    reset();
    setChoice(id);
  };
  return (
    <>
      <PageHeader eyebrow={eyebrow} title={title} soft={soft} tabs={<SheetTabs label={`Hojas de ${boardLabel}`} tabs={items.map((i) => ({ id: i.key, label: i.label }))} value={choice} onChange={change} />} />
      <FitBoard label={boardLabel} items={shown} maxScale={choice === ALL ? undefined : SINGLE_MAX_SCALE} panelId={PANEL_ID} labelledBy={tabId(choice)} />
    </>
  );
}

/** Ventas u Operaciones: una tabla por métrica con Norte y Centro unidos; un botón por métrica. */
export function UnifiedAreaView({ area }: { area: 'ventas' | 'operaciones' }) {
  const { state } = useDashboard();
  const model = state.model!;
  const items: TabbedItem[] = METRICS.filter((m) => m.area === area).map((m) => {
    const u = model.unified[m.id];
    // Las métricas unidas lado a lado (Estabilidad) o con capturas (TD) quedan muy anchas: solas,
    // se muestran Norte y Centro como dos tarjetas para que el tablero las apile y crezcan.
    const split = m.join === 'horizontal' || m.join === 'images';
    const solo = split ? [m.norte, m.centro].map((id) => ({ key: id, node: <SheetSection view={model.sheets[id]} />, stretch: model.sheets[id].tables.length > 0 })) : undefined;
    return { key: m.id, label: m.title, node: <UnifiedSection view={u} />, stretch: u.tables.length > 0, solo, missing: u.missing };
  });
  return <TabbedBoard area={area} eyebrow={`${AREA_TITLE[area]} · consolidado`} title={AREA_TITLE[area]} soft="Norte y Centro" boardLabel={`${AREA_TITLE[area]}: Norte y Centro`} items={items} />;
}

/** Hojas de un área y zona; un botón por hoja. */
export function ZoneView({ area, zone }: { area: Exclude<Area, 'tablero'>; zone: Exclude<Zone, 'general'> }) {
  const { state } = useDashboard();
  const model = state.model!;
  const zoneTitle = zone === 'norte' ? 'Norte' : 'Centro';
  // La clave es la métrica (no la hoja), para recordar la misma hoja al cambiar de zona o al consolidado.
  const items = METRICS.filter((m) => m.area === area).map((m) => {
    const s = SHEETS.find((x) => x.id === m[zone])!;
    return { key: m.id, label: m.title, node: <SheetSection view={model.sheets[s.id]} />, stretch: model.sheets[s.id].tables.length > 0, missing: model.sheets[s.id].missing };
  });
  return <TabbedBoard area={area} eyebrow={`${AREA_TITLE[area]} · zona ${zoneTitle}`} title={`${AREA_TITLE[area]} ${zoneTitle}`} boardLabel={`${AREA_TITLE[area]} ${zoneTitle}`} items={items} />;
}
