/**
 * Arma el modelo de presentación completo a partir del libro ya validado.
 */
import { findInlineComments, fixRhTable, forceHeaderRow, dropTrailingUntitled, showMetaColumns, withRegionColumn } from './adjust';
import { detectBlocks } from './blocks';
import { evaluateConditionalFormats } from './cf';
import { METRICS, SHEETS, SPEC_BY_ID } from './manifest';
import type { SheetModel, WorkbookFormat } from './model';
import { blockToTable } from './table';
import { dedupeImages, unifyHorizontal, unifyVertical } from './unify';
import { contentImages } from './validate';
import type { CommentsView, DashboardModel, ImageView, MetricId, SheetId, SheetView, UnifiedView } from './view';

/** FNV-1a de 32 bits: suficiente para detectar imágenes idénticas. */
export function hashBytes(bytes: Uint8Array): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i]!;
    h = Math.imul(h, 0x01000193);
  }
  return `${(h >>> 0).toString(16).padStart(8, '0')}-${bytes.length}`;
}

export function buildSheetView(id: SheetId, source: SheetModel): SheetView {
  const spec = SPEC_BY_ID[id];
  // Tablero General: «Meta» siempre visible, aunque el Excel la traiga oculta.
  const sheet = id === 'tablero' ? showMetaColumns(source) : source;
  const cf = evaluateConditionalFormats(sheet);
  const blocks = detectBlocks(sheet);
  const commentsBlock = blocks.find((b) => b.kind === 'comments');
  // Sin tabla de comentarios propia: «problema / plan de accion» escritos junto a la tabla.
  const inline = commentsBlock ? undefined : findInlineComments(sheet, blocks);

  const tables = blocks
    .filter((b) => b.kind === 'main' && !inline?.consumed.has(b))
    .map((b, i) => {
      const t = blockToTable(sheet, b.range, cf, { id: `${id}-t${i}`, captionize: id !== 'tablero' });
      if (id === 'tablero') return t;
      const rh = spec.metric === 'rhVentas' || spec.metric === 'rhOperaciones';
      const fixed = rh && spec.zone !== 'general' ? fixRhTable(t, spec.anchors, spec.zone) : t;
      return forceHeaderRow(dropTrailingUntitled(fixed, spec.anchors), spec.anchors);
    });

  const comments: CommentsView | null = commentsBlock
    ? { sheetId: id, sheetName: sheet.name, table: blockToTable(sheet, commentsBlock.range, cf, { id: `${id}-comments`, includeHiddenCols: true }) }
    : inline
      ? { sheetId: id, sheetName: sheet.name, table: blockToTable(inline.sheet, inline.range, new Map(), { id: `${id}-comments` }) }
      : null;
  if (!comments) console.info(`[comentarios] La hoja "${sheet.name}" no tiene tabla de comentarios completa; no se mostrará panel.`);

  const images: ImageView[] =
    spec.content === 'images'
      ? contentImages(sheet)
          .sort((a, b) => a.anchor.r - b.anchor.r || a.anchor.c - b.anchor.c)
          .map((img, i) => ({ id: `${id}-img${i}`, hash: hashBytes(img.data), mime: img.mime, data: img.data, width: img.width, height: img.height }))
      : [];

  const view: SheetView = { id, name: sheet.name, area: spec.area, zone: spec.zone, tables, images, comments };
  if (spec.metric) view.metric = spec.metric;
  return view;
}

/** Hoja opcional que no viene en el archivo (RH en archivos anteriores a Noviembre). */
function missingSheetView(id: SheetId): SheetView {
  const spec = SPEC_BY_ID[id];
  const view: SheetView = { id, name: spec.displayName, area: spec.area, zone: spec.zone, tables: [], images: [], comments: null, missing: true };
  if (spec.metric) view.metric = spec.metric;
  return view;
}

export function buildUnifiedView(metric: (typeof METRICS)[number], sheets: Record<SheetId, SheetView>): UnifiedView {
  let n = sheets[metric.norte];
  let c = sheets[metric.centro];
  const comments = [n.comments, c.comments].filter((x): x is CommentsView => x !== null);
  const base = { metric: metric.id, title: metric.heading ?? metric.title, area: metric.area, sources: [metric.norte, metric.centro], comments };
  if (n.missing && c.missing) return { ...base, tables: [], images: [], missing: true };

  // RH: la hoja no trae Región; se agrega para distinguir Norte y Centro en la tabla unida.
  if (metric.id === 'rhVentas' || metric.id === 'rhOperaciones') {
    const anchors = SPEC_BY_ID[metric.norte].anchors;
    n = { ...n, tables: n.tables.map((t, i) => (i === 0 ? withRegionColumn(t, anchors, 'Norte') : t)) };
    c = { ...c, tables: c.tables.map((t, i) => (i === 0 ? withRegionColumn(t, anchors, 'Centro') : t)) };
  }

  if (metric.join === 'images') return { ...base, tables: [], images: dedupeImages(n.images, c.images) };

  const nt = n.tables[0];
  const ct = c.tables[0];
  if (!nt || !ct) return { ...base, tables: [...n.tables, ...c.tables], images: [] };

  const extraTables = [...n.tables.slice(1), ...c.tables.slice(1)];
  const id = `unified-${metric.id}`;
  const joined =
    metric.join === 'horizontal'
      ? unifyHorizontal({ id: metric.norte, table: nt }, { id: metric.centro, table: ct }, id)
      : unifyVertical(
          { id: metric.norte, table: nt, anchors: SPEC_BY_ID[metric.norte].anchors },
          { id: metric.centro, table: ct, anchors: SPEC_BY_ID[metric.centro].anchors },
          metric.equivalences,
          id,
        );
  if (joined.length > 1) console.warn(`[unificación] No se pudieron alinear los encabezados de ${metric.title}; se muestran las dos tablas por separado.`);
  return { ...base, tables: [...joined, ...extraTables], images: [] };
}

export function buildDashboard(matches: Partial<Record<SheetId, SheetModel>>, fileName: string, format: WorkbookFormat): DashboardModel {
  const sheets = {} as Record<SheetId, SheetView>;
  for (const spec of SHEETS) {
    const sheet = matches[spec.id];
    sheets[spec.id] = sheet ? buildSheetView(spec.id, sheet) : missingSheetView(spec.id);
  }
  const unified = {} as Record<MetricId, UnifiedView>;
  for (const metric of METRICS) unified[metric.id] = buildUnifiedView(metric, sheets);
  return { fileName, format, sheets, unified };
}
