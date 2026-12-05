/**
 * Convierte un bloque de la hoja en una tabla lista para dibujar:
 * solo filas/columnas visibles, combinadas como rowSpan/colSpan, texto con formato de Excel
 * y el formato condicional ya aplicado.
 */
import { rcToA1 } from './address';
import { visibility } from './blocks';
import { formatCell } from './format';
import { readableTextColor } from './theme';
import { cellKey, type CellRange, type CellStyle, type SheetModel } from './model';
import type { TCell, TRow, TableView } from './view';

/** Ancho por defecto de Excel (8.43 caracteres). */
const DEFAULT_WIDTH_CH = 8.43;
export const charsToPx = (ch: number): number => Math.round(ch * 7 + 5);

export interface ToTableOptions {
  id: string;
  /** Si la primera fila es un único texto ("Octubre"), se usa como título en lugar de fila. */
  captionize?: boolean;
  /** Mostrar también columnas ocultas (solo para la tabla de comentarios). */
  includeHiddenCols?: boolean;
}

function mergeStyle(base: CellStyle, cf: CellStyle | undefined, formatColor: string | undefined): CellStyle {
  const s: CellStyle = { ...base };
  if (formatColor) s.color = formatColor;
  if (cf) {
    if (cf.fill) s.fill = cf.fill;
    if (cf.color) s.color = cf.color;
    if (cf.bold) s.bold = true;
  }
  const readable = readableTextColor(s.fill, s.color);
  if (readable !== s.color) s.color = readable;
  return s;
}

export function blockToTable(sheet: SheetModel, range: CellRange, cf: Map<string, CellStyle>, opts: ToTableOptions): TableView {
  const { rowVisible, colVisible } = visibility(sheet);
  const rows: number[] = [];
  const cols: number[] = [];
  for (let r = range.s.r; r <= range.e.r; r++) if (rowVisible(r)) rows.push(r);
  for (let c = range.s.c; c <= range.e.c; c++) if (opts.includeHiddenCols || colVisible(c)) cols.push(c);

  // Combinadas: la primera celda visible de cada una hace de ancla; el resto queda cubierto.
  const anchorOf = new Map<string, { master: string; rowSpan: number; colSpan: number }>();
  const covered = new Set<string>();
  for (const m of sheet.merges) {
    const vr = rows.filter((r) => r >= m.s.r && r <= m.e.r);
    const vc = cols.filter((c) => c >= m.s.c && c <= m.e.c);
    if (!vr.length || !vc.length) continue;
    const ak = cellKey(vr[0]!, vc[0]!);
    anchorOf.set(ak, { master: cellKey(m.s.r, m.s.c), rowSpan: vr.length, colSpan: vc.length });
    for (const r of vr) for (const c of vc) if (cellKey(r, c) !== ak) covered.add(cellKey(r, c));
  }

  const out: TRow[] = rows.map((r) => ({
    cells: cols.map((c): TCell | null => {
      const k = cellKey(r, c);
      if (covered.has(k)) return null;
      const span = anchorOf.get(k);
      const src = sheet.cells[span?.master ?? k] ?? sheet.cells[k];
      const ref = `${sheet.name}!${rcToA1(r, c)}`;
      if (!src) return { text: '', style: {}, rowSpan: span?.rowSpan ?? 1, colSpan: span?.colSpan ?? 1, numeric: false, ref };
      const f = formatCell(src);
      const cell: TCell = {
        text: f.text,
        style: mergeStyle(src.style, cf.get(span?.master ?? k), f.color),
        rowSpan: span?.rowSpan ?? 1,
        colSpan: span?.colSpan ?? 1,
        numeric: src.kind === 'n' || src.kind === 'd',
        ref,
      };
      if (src.note) cell.note = src.note;
      return cell;
    }),
  }));

  const table: TableView = {
    id: opts.id,
    cols: cols.map((c) => charsToPx(sheet.colWidths[c] ?? DEFAULT_WIDTH_CH)),
    rows: out,
  };

  if (opts.captionize && out.length > 1) {
    const first = out[0]!.cells;
    const filled = first.filter((c) => c && c.text.trim() !== '');
    const firstCell = first[0];
    if (filled.length === 1 && firstCell && firstCell === filled[0] && firstCell.rowSpan === 1 && firstCell.colSpan === 1) {
      table.caption = firstCell.text;
      table.rows = out.slice(1);
    }
  }
  return table;
}
