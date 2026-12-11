/**
 * Ajustes para que libros con formato distinto se vean igual (pedidos al cargar Noviembre):
 *  - Tablero General: las columnas «Meta» se muestran aunque vengan ocultas.
 *  - Comentarios en línea: «problema / plan de accion / Tiempo Estimado» escritos a la derecha de la
 *    tabla (sin columna Cedis) pasan al panel de comentarios, con el Cedis de su fila.
 *  - Encabezados: la fila de encabezados de cada tabla va siempre en azul marino.
 *  - Columnas sin título al final de una tabla (auxiliares de cálculo) se ocultan.
 */
import { visibility, rowLabels, type Block } from './blocks';
import { labelMatches } from './manifest';
import { cellKey, getCell, type CellRange, type RawCell, type SheetModel } from './model';
import { TONES } from './palette';
import { normalizeLabel } from './text';
import type { TCell, TableView } from './view';

/** Tablero General: quita de las columnas ocultas las que tienen «Meta» en alguna fila visible. */
export function showMetaColumns(sheet: SheetModel): SheetModel {
  if (!sheet.hiddenCols.length) return sheet;
  const { rowVisible } = visibility(sheet);
  const meta = new Set<number>();
  for (const cell of Object.values(sheet.cells)) {
    if (rowVisible(cell.r) && normalizeLabel(cell.value) === 'meta') meta.add(cell.c);
  }
  if (!meta.size) return sheet;
  return { ...sheet, hiddenCols: sheet.hiddenCols.filter((c) => !meta.has(c)) };
}

const INLINE_KEYS = ['problema', 'plan de accion', 'tiempo estimado'] as const;
const INLINE_TITLES = ['Problema', 'Plan de Accion', 'Tiempo Estimado'] as const;

export interface InlineComments {
  /** Hoja sintética con la tabla de comentarios (Cedis, Problema, Plan de Accion, Tiempo Estimado). */
  sheet: SheetModel;
  range: CellRange;
  /** Bloques que eran parte de los comentarios en línea y ya no son tablas principales. */
  consumed: Set<Block>;
}

/**
 * Busca, en la fila de encabezados de alguna tabla principal (la que tiene «Cedis»), los títulos
 * «problema» y «plan de accion» a su derecha. Si están, arma una tabla de comentarios con las
 * filas de esa tabla que tengan texto en esas columnas.
 */
export function findInlineComments(sheet: SheetModel, blocks: Block[]): InlineComments | undefined {
  const { rowVisible, colVisible } = visibility(sheet);
  const maxCol = Math.max(0, ...Object.values(sheet.cells).map((c) => c.c));
  for (const m of blocks) {
    if (m.kind !== 'main') continue;
    for (let h = m.range.s.r; h <= m.range.e.r; h++) {
      if (!rowVisible(h)) continue;
      const cedisCol = [...rowLabels(sheet, m.range, h, true)].find(([, v]) => v === 'cedis')?.[0];
      if (cedisCol === undefined) continue;
      const at = new Map<string, number>();
      for (let c = m.range.e.c + 1; c <= maxCol; c++) {
        if (!colVisible(c)) continue;
        const l = normalizeLabel(getCell(sheet, h, c)?.value);
        if ((INLINE_KEYS as readonly string[]).includes(l) && !at.has(l)) at.set(l, c);
      }
      if (!at.has('problema') || !at.has('plan de accion')) continue;

      const srcCols = [cedisCol, ...INLINE_KEYS.map((k) => at.get(k))];
      const textCols = srcCols.slice(1).filter((c): c is number => c !== undefined);
      const rows: number[] = [];
      for (let r = h + 1; r <= m.range.e.r; r++) {
        if (rowVisible(r) && textCols.some((c) => String(getCell(sheet, r, c)?.value ?? '').trim() !== '')) rows.push(r);
      }

      const cells: Record<string, RawCell> = {};
      const put = (r: number, c: number, src: RawCell | undefined, fallback: string) => {
        cells[cellKey(r, c)] = src
          ? { ...src, r, c }
          : { r, c, kind: 's', value: fallback, numFmt: 'General', style: {} };
      };
      // Encabezados: los del Excel si existen; «Cedis» toma el estilo del encabezado de la tabla.
      put(0, 0, getCell(sheet, h, cedisCol), 'Cedis');
      INLINE_KEYS.forEach((k, i) => {
        const c = at.get(k);
        const src = c === undefined ? undefined : getCell(sheet, h, c);
        put(0, i + 1, src ? { ...src, value: INLINE_TITLES[i]! } : undefined, INLINE_TITLES[i]!);
      });
      rows.forEach((r, i) => {
        srcCols.forEach((c, j) => put(i + 1, j, c === undefined ? undefined : getCell(sheet, r, c), ''));
      });

      // Anchos fijos (caracteres de Excel): los del Excel son muy dispares (texto largo en celdas anchas).
      const colWidths: Record<number, number> = { 0: 14, 1: 36, 2: 36, 3: 14 };

      const synthetic: SheetModel = { name: sheet.name, index: sheet.index, cells, merges: [], hiddenRows: [], hiddenCols: [], colWidths, images: [], conditionalFormats: [] };

      // Bloques a la derecha de la tabla, dentro de sus filas: eran estos comentarios.
      const right = Math.min(...textCols);
      const consumed = new Set(blocks.filter((b) => b !== m && b.kind === 'main' && b.range.s.r >= h && b.range.e.r <= m.range.e.r && b.range.s.c >= right));
      return { sheet: synthetic, range: { s: { r: 0, c: 0 }, e: { r: rows.length, c: 3 } }, consumed };
    }
  }
  return undefined;
}

const textLabels = (cells: (TCell | null)[]) => cells.filter((c): c is TCell => !!c && c.text.trim() !== '').map((c) => normalizeLabel(c.text));

/** Índice de la fila de encabezados: la que tiene todas las anclas de la hoja. */
export function anchorRowIndex(table: TableView, anchors: string[]): number {
  if (!anchors.length) return -1;
  return table.rows.findIndex((row) => {
    const labels = textLabels(row.cells);
    return anchors.every((a) => labels.some((l) => labelMatches(l, a)));
  });
}

/**
 * Fila de encabezados en azul marino con letra blanca, sin importar el formato del Excel.
 * Las filas de arriba (p. ej. «Mostrador», nombres de Cedis) también, en sus celdas con texto.
 */
export function forceHeaderRow(table: TableView, anchors: string[]): TableView {
  const at = anchorRowIndex(table, anchors);
  if (at < 0) return table;
  const navy = (c: TCell): TCell => ({ ...c, style: { ...c.style, fill: TONES.header.fill, color: TONES.header.text, bold: true } });
  return {
    ...table,
    rows: table.rows.map((row, ri) =>
      ri > at ? row : { ...row, cells: row.cells.map((c) => (c && (ri === at || c.text.trim() !== '') ? navy(c) : c)) },
    ),
  };
}

/** Quita las columnas del final que no tienen título en la zona de encabezados. */
export function dropTrailingUntitled(table: TableView, anchors: string[]): TableView {
  const at = anchorRowIndex(table, anchors);
  if (at < 0) return table;
  let last = -1;
  for (let ri = 0; ri <= at; ri++) {
    table.rows[ri]!.cells.forEach((c, ci) => {
      if (c && c.text.trim() !== '') last = Math.max(last, ci + c.colSpan - 1);
    });
  }
  const keep = last + 1;
  if (last < 0 || keep >= table.cols.length) return table;
  return {
    ...table,
    cols: table.cols.slice(0, keep),
    rows: table.rows.map((row) => ({
      ...row,
      cells: row.cells.slice(0, keep).map((c, ci) => (c && ci + c.colSpan > keep ? { ...c, colSpan: keep - ci } : c)),
    })),
  };
}

/**
 * Hojas de RH: la columna de Cedis viene sin título (se titula «Cedis») y en las hojas Norte la
 * fila de total dice «Centro Total» (error de captura en el Excel): se corrige a «Norte Total».
 */
export function fixRhTable(table: TableView, anchors: string[], zone: 'norte' | 'centro'): TableView {
  const at = anchorRowIndex(table, anchors);
  return {
    ...table,
    rows: table.rows.map((row, ri) => ({
      ...row,
      cells: row.cells.map((c, ci) => {
        if (!c) return c;
        if (ri === at && ci === 0 && !c.text.trim()) return { ...c, text: 'Cedis' };
        if (zone === 'norte' && ri > at && normalizeLabel(c.text) === 'centro total') return { ...c, text: c.text.replace(/centro/i, 'Norte') };
        return c;
      }),
    })),
  };
}

/**
 * Antepone la columna «Región» (como Efectividad) para el consolidado: la región abarca sus filas
 * de Cedis y la fila «… Total» ocupa Región y Cedis.
 */
export function withRegionColumn(table: TableView, anchors: string[], region: string): TableView {
  const at = anchorRowIndex(table, anchors);
  if (at < 0) return table;
  const isTotal = (ri: number) => /\btotal\b/i.test(table.rows[ri]?.cells[0]?.text ?? '');
  const body = table.rows.map((_, ri) => ri).filter((ri) => ri > at && !isTotal(ri));
  const first = body[0];
  const headerCell = table.rows[at]!.cells[0];
  const labelStyle = (first !== undefined && table.rows[first]!.cells[0]?.style) || {};
  const cell = (text: string, style: TCell['style'], extra: Partial<TCell> = {}): TCell => ({ text, style, rowSpan: 1, colSpan: 1, numeric: false, ref: '', ...extra });
  return {
    ...table,
    cols: [Math.max(10, table.cols[0] ?? 10), ...table.cols],
    rows: table.rows.map((row, ri) => {
      if (ri < at) return { ...row, cells: [cell('', headerCell?.style ?? {}), ...row.cells] };
      if (ri === at) return { ...row, cells: [cell('Región', headerCell?.style ?? {}), ...row.cells] };
      if (isTotal(ri)) {
        const [label, ...rest] = row.cells;
        return { ...row, cells: [label ? { ...label, colSpan: label.colSpan + 1 } : cell('', {}), null, ...rest] };
      }
      if (ri === first) return { ...row, cells: [cell(region, labelStyle, { rowSpan: body.length }), ...row.cells] };
      return { ...row, cells: [null, ...row.cells] };
    }),
  };
}
