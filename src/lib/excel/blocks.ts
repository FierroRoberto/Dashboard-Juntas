/**
 * Detección de bloques: regiones de celdas con contenido separadas por filas o columnas vacías.
 * Cada bloque se clasifica como tabla principal o tabla de comentarios.
 * Las filas y columnas ocultas en Excel se ignoran por completo.
 */
import { cellKey, type CellRange, type SheetModel } from './model';
import { normalizeLabel } from './text';

export type BlockKind = 'main' | 'comments' | 'commentsInvalid';

export interface Block {
  range: CellRange;
  kind: BlockKind;
}

/** Etiquetas obligatorias de la tabla de comentarios, en este orden. */
export const COMMENT_HEADERS = ['cedis', 'problema', 'plan de accion', 'tiempo estimado'] as const;

export function visibility(sheet: SheetModel): { rowVisible: (r: number) => boolean; colVisible: (c: number) => boolean } {
  const hr = new Set(sheet.hiddenRows);
  const hc = new Set(sheet.hiddenCols);
  return { rowVisible: (r) => !hr.has(r), colVisible: (c) => !hc.has(c) };
}

function hasContent(v: unknown): boolean {
  return !(v === '' || v === null || v === undefined || (typeof v === 'string' && v.trim() === ''));
}

/**
 * Celdas ocupadas (con valor, o cubiertas por una combinada cuya celda principal tiene valor).
 * Incluye filas/columnas ocultas: la tabla de comentarios debe conservar sus 4 columnas aunque
 * alguna quede en una columna oculta (pasa en Cartera Norte/Centro). Las tablas principales
 * ocultan esas filas/columnas al dibujarse.
 */
function occupiedCells(sheet: SheetModel): Set<string> {
  const occ = new Set<string>();
  for (const cell of Object.values(sheet.cells)) {
    if (hasContent(cell.value)) occ.add(cellKey(cell.r, cell.c));
  }
  for (const m of sheet.merges) {
    const master = sheet.cells[cellKey(m.s.r, m.s.c)];
    if (!master || !hasContent(master.value)) continue;
    for (let r = m.s.r; r <= m.e.r; r++) for (let c = m.s.c; c <= m.e.c; c++) occ.add(cellKey(r, c));
  }
  return occ;
}

const overlaps = (a: CellRange, b: CellRange) => a.s.r <= b.e.r && b.s.r <= a.e.r && a.s.c <= b.e.c && b.s.c <= a.e.c;

/** Componentes conectados (vecindad de 4) → rangos; une los que se traslapan. */
function components(occ: Set<string>): CellRange[] {
  const seen = new Set<string>();
  const ranges: CellRange[] = [];
  for (const start of occ) {
    if (seen.has(start)) continue;
    const [r0, c0] = start.split(',').map(Number) as [number, number];
    const box: CellRange = { s: { r: r0, c: c0 }, e: { r: r0, c: c0 } };
    const stack = [start];
    seen.add(start);
    while (stack.length) {
      const [r, c] = stack.pop()!.split(',').map(Number) as [number, number];
      box.s.r = Math.min(box.s.r, r);
      box.s.c = Math.min(box.s.c, c);
      box.e.r = Math.max(box.e.r, r);
      box.e.c = Math.max(box.e.c, c);
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const k = cellKey(r + dr, c + dc);
        if (occ.has(k) && !seen.has(k)) {
          seen.add(k);
          stack.push(k);
        }
      }
    }
    ranges.push(box);
  }
  let merged = true;
  while (merged) {
    merged = false;
    outer: for (let i = 0; i < ranges.length; i++)
      for (let j = i + 1; j < ranges.length; j++) {
        const a = ranges[i]!, b = ranges[j]!;
        if (overlaps(a, b)) {
          ranges[i] = {
            s: { r: Math.min(a.s.r, b.s.r), c: Math.min(a.s.c, b.s.c) },
            e: { r: Math.max(a.e.r, b.e.r), c: Math.max(a.e.c, b.e.c) },
          };
          ranges.splice(j, 1);
          merged = true;
          break outer;
        }
      }
  }
  return ranges.sort((a, b) => a.s.r - b.s.r || a.s.c - b.s.c);
}

/** Texto normalizado de las celdas de una fila dentro de un rango, por columna. */
export function rowLabels(sheet: SheetModel, range: CellRange, r: number, visibleOnly = false): Map<number, string> {
  const { colVisible } = visibility(sheet);
  const out = new Map<number, string>();
  for (let c = range.s.c; c <= range.e.c; c++) {
    const cell = sheet.cells[cellKey(r, c)];
    if (cell && (!visibleOnly || colVisible(c)) && hasContent(cell.value)) out.set(c, normalizeLabel(cell.value));
  }
  return out;
}

function hasVisibleCell(sheet: SheetModel, range: CellRange): boolean {
  const { rowVisible, colVisible } = visibility(sheet);
  for (let r = range.s.r; r <= range.e.r; r++) {
    if (!rowVisible(r)) continue;
    for (let c = range.s.c; c <= range.e.c; c++) {
      const cell = sheet.cells[cellKey(r, c)];
      if (colVisible(c) && cell && hasContent(cell.value)) return true;
    }
  }
  return false;
}

/** Fila (absoluta) de encabezados de comentarios dentro del rango, y si están las 4 columnas en orden. */
export function findCommentsHeader(sheet: SheetModel, range: CellRange): { row: number; complete: boolean } | undefined {
  for (let r = range.s.r; r <= range.e.r; r++) {
    const labels = rowLabels(sheet, range, r);
    const values = [...labels.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v);
    if (!values.includes('cedis') || !values.includes('problema')) continue;
    let idx = -1;
    const complete = COMMENT_HEADERS.every((h) => {
      const at = values.indexOf(h, idx + 1);
      if (at < 0) return false;
      idx = at;
      return true;
    });
    return { row: r, complete };
  }
  return undefined;
}

export function detectBlocks(sheet: SheetModel): Block[] {
  const blocks: Block[] = [];
  for (const range of components(occupiedCells(sheet))) {
    const header = findCommentsHeader(sheet, range);
    const kind: BlockKind = header ? (header.complete ? 'comments' : 'commentsInvalid') : 'main';
    // Una tabla principal que solo vive en filas/columnas ocultas no se ve en Excel: se descarta.
    if (kind === 'main' && !hasVisibleCell(sheet, range)) continue;
    blocks.push({ range, kind });
  }
  return blocks;
}
