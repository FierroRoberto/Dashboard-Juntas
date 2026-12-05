/**
 * Unificación Norte + Centro de una métrica, sin inventar ni perder datos:
 *  - vertical: primero las filas de Norte y luego las de Centro, con las columnas alineadas por encabezado;
 *  - horizontal (Estabilidad, traspuesta): los CEDIS de Centro a la derecha de los de Norte, alineados por indicador;
 *  - imágenes (TD): unión sin repetir imágenes idénticas.
 * Nunca se agrega una columna "Zona".
 */
import { normalizeLabel } from './text';
import { labelMatches } from './manifest';
import type { ImageView, SheetId, TCell, TRow, TableView } from './view';

const emptyCell = (ref = ''): TCell => ({ text: '', style: {}, rowSpan: 1, colSpan: 1, numeric: false, ref });

/** Celda que ocupa (directa o por combinación) la posición (row, col). */
export function ownerAt(t: TableView, row: number, col: number): { cell: TCell; row: number; col: number } | undefined {
  for (let r = row; r >= 0; r--) {
    const cells = t.rows[r]?.cells ?? [];
    for (let c = col; c >= 0; c--) {
      const cell = cells[c];
      if (cell && r + cell.rowSpan - 1 >= row && c + cell.colSpan - 1 >= col) return { cell, row: r, col: c };
    }
  }
  return undefined;
}

/** Índice de la fila de encabezados: la primera que contiene todas las anclas. */
export function findHeaderRow(t: TableView, anchors: string[]): number {
  return t.rows.findIndex((row) => {
    const labels = row.cells.filter((c): c is TCell => !!c).map((c) => normalizeLabel(c.text));
    return anchors.every((a) => labels.some((l) => labelMatches(l, a)));
  });
}

/** Clave de cada columna según la fila de encabezados (las cubiertas por combinación heredan "clave#n"). */
function columnKeys(t: TableView, headerRow: number, equivalences: Record<string, string>): string[] {
  const keys: string[] = [];
  const seen = new Map<string, number>();
  for (let c = 0; c < t.cols.length; c++) {
    const owner = ownerAt(t, headerRow, c);
    let key: string;
    if (owner && owner.col === c && owner.row === headerRow) {
      const label = normalizeLabel(owner.cell.text);
      key = equivalences[label] ?? label;
    } else if (owner) {
      const base = normalizeLabel(owner.cell.text);
      key = `${equivalences[base] ?? base}#${c - owner.col}`;
    } else key = '';
    const n = seen.get(key) ?? 0;
    seen.set(key, n + 1);
    keys.push(n ? `${key}~${n}` : key);
  }
  return keys;
}

function unionKeys(a: string[], b: string[]): string[] {
  const out = [...a];
  let lastIdx = -1;
  for (const k of b) {
    const at = out.indexOf(k);
    if (at >= 0) {
      lastIdx = at;
      continue;
    }
    out.splice(lastIdx + 1, 0, k);
    lastIdx += 1;
  }
  return out;
}

/** Reubica las celdas de una fila en las columnas unificadas. */
function remapRow(row: TRow, keys: string[], union: string[], source: SheetId): TRow {
  const cells: (TCell | null)[] = union.map(() => emptyCell());
  const pos = keys.map((k) => union.indexOf(k));
  // Primero marcar posiciones cubiertas por combinaciones (null en el origen).
  row.cells.forEach((cell, i) => {
    if (cell === null) cells[pos[i]!] = null;
  });
  row.cells.forEach((cell, i) => {
    if (!cell) return;
    const start = pos[i]!;
    const end = pos[Math.min(i + cell.colSpan - 1, pos.length - 1)]!;
    cells[start] = { ...cell, colSpan: end - start + 1 };
    for (let p = start + 1; p <= end; p++) cells[p] = null;
  });
  return { cells, source };
}

export interface VerticalInput {
  id: SheetId;
  table: TableView;
  anchors: string[];
}

/**
 * Une dos tablas verticalmente. Si no encuentra los encabezados en alguna, devuelve ambas por separado
 * (nunca mezcla columnas a ciegas).
 */
export function unifyVertical(norte: VerticalInput, centro: VerticalInput, equivalences: Record<string, string> = {}, id = 'unified'): TableView[] {
  const hn = findHeaderRow(norte.table, norte.anchors);
  const hc = findHeaderRow(centro.table, centro.anchors);
  if (hn < 0 || hc < 0) return [norte.table, centro.table];

  const kn = columnKeys(norte.table, hn, {});
  const kc = columnKeys(centro.table, hc, equivalences);
  const union = unionKeys(kn, kc);

  const rows: TRow[] = [];
  norte.table.rows.forEach((row) => rows.push(remapRow(row, kn, union, norte.id)));

  // Encabezados: completar columnas que solo tiene Centro y anotar etiquetas distintas.
  const header = rows[hn]!;
  kc.forEach((k, i) => {
    const centroOwner = centro.table.rows[hc]!.cells[i];
    if (!centroOwner) return;
    const u = union.indexOf(k);
    const existing = header.cells[u];
    if (!kn.includes(k)) {
      header.cells[u] = { ...centroOwner, rowSpan: 1 };
    } else if (existing && normalizeLabel(existing.text) !== normalizeLabel(centroOwner.text) && centroOwner.text.trim()) {
      header.cells[u] = { ...existing, subText: centroOwner.text.trim() };
    }
  });

  if (centro.table.caption) {
    rows.push({ cells: union.map((_, i) => (i === 0 ? { ...emptyCell(), text: centro.table.caption!, style: { bold: true } } : emptyCell())), source: centro.id });
  }
  centro.table.rows.forEach((row, i) => {
    if (i === hc) return; // el encabezado de Centro ya está representado arriba
    if (i < hc && row.cells.every((c) => !c || !c.text.trim())) return;
    rows.push(remapRow(row, kc, union, centro.id));
  });

  const cols = union.map((k) => {
    const a = kn.indexOf(k), b = kc.indexOf(k);
    return Math.max(a >= 0 ? norte.table.cols[a]! : 0, b >= 0 ? centro.table.cols[b]! : 0);
  });
  const table: TableView = { id, cols, rows };
  if (norte.table.caption) table.caption = norte.table.caption;
  return [table];
}

/** Une dos tablas traspuestas (indicadores en filas, CEDIS en columnas) de forma horizontal. */
export function unifyHorizontal(norte: { id: SheetId; table: TableView }, centro: { id: SheetId; table: TableView }, id = 'unified'): TableView[] {
  const headerEnd = (t: TableView) => t.rows.findIndex((r) => normalizeLabel(r.cells[0]?.text) === 'indicador');
  const hn = headerEnd(norte.table), hc = headerEnd(centro.table);
  if (hn < 0 || hc < 0 || hn !== hc) return [norte.table, centro.table];
  const hasRowSpan = (t: TableView) => t.rows.some((r, i) => i > hn && r.cells.some((c) => c && c.rowSpan > 1));
  if (hasRowSpan(norte.table) || hasRowSpan(centro.table)) return [norte.table, centro.table];

  const keyOf = (t: TableView, i: number, tag: string) => (i <= hn ? `__h${i}` : normalizeLabel(t.rows[i]!.cells[0]?.text) || `__${tag}${i}`);
  const nKeys = norte.table.rows.map((_, i) => keyOf(norte.table, i, 'n'));
  const cKeys = centro.table.rows.map((_, i) => keyOf(centro.table, i, 'c'));
  const order = unionKeys(nKeys, cKeys);

  const nWidth = norte.table.cols.length;
  const cWidth = centro.table.cols.length - 1;
  const rows: TRow[] = order.map((key) => {
    const ni = nKeys.indexOf(key), ci = cKeys.indexOf(key);
    const nRow = ni >= 0 ? norte.table.rows[ni]! : undefined;
    const cRow = ci >= 0 ? centro.table.rows[ci]! : undefined;
    const left: (TCell | null)[] = nRow ? [...nRow.cells] : Array.from({ length: nWidth }, (_, i) => (i === 0 && cRow?.cells[0] ? cRow.cells[0] : emptyCell()));
    const right: (TCell | null)[] = cRow ? cRow.cells.slice(1) : Array.from({ length: cWidth }, () => emptyCell());
    return { cells: [...left, ...right], source: nRow ? norte.id : centro.id };
  });

  const table: TableView = { id, cols: [...norte.table.cols, ...centro.table.cols.slice(1)], rows };
  if (norte.table.caption) table.caption = norte.table.caption;
  return [table];
}

/** Une imágenes sin repetir las idénticas (mismo hash). */
export function dedupeImages(...lists: ImageView[][]): ImageView[] {
  const seen = new Set<string>();
  const out: ImageView[] = [];
  for (const img of lists.flat()) {
    if (seen.has(img.hash)) continue;
    seen.add(img.hash);
    out.push(img);
  }
  return out;
}
