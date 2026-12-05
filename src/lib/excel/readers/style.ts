/** Traducción de estilos tipo ExcelJS a `CellStyle`. */
import type { CellBorders, CellStyle, HAlign, VAlign } from '../model';
import { resolveColor, type ExcelColorRef } from '../theme';

interface ExcelBorderSide {
  style?: string;
  color?: ExcelColorRef;
}

export interface ExcelLikeStyle {
  font?: { bold?: boolean; italic?: boolean; underline?: boolean | string; size?: number; color?: ExcelColorRef };
  fill?: { type?: string; pattern?: string; fgColor?: ExcelColorRef; bgColor?: ExcelColorRef };
  alignment?: { horizontal?: string; vertical?: string; wrapText?: boolean } | null;
  border?: Partial<Record<'top' | 'right' | 'bottom' | 'left', ExcelBorderSide>> | null;
}

const BORDER_CSS: Record<string, string> = {
  thin: '1px solid', hair: '1px solid', dotted: '1px dotted', dashDot: '1px dashed', dashDotDot: '1px dashed', dashed: '1px dashed',
  medium: '2px solid', mediumDashed: '2px dashed', mediumDashDot: '2px dashed', mediumDashDotDot: '2px dashed', slantDashDot: '2px dashed',
  thick: '3px solid', double: '3px double',
};

const H: Record<string, HAlign> = { left: 'left', center: 'center', centerContinuous: 'center', right: 'right', justify: 'justify', distributed: 'justify' };
const V: Record<string, VAlign> = { top: 'top', middle: 'middle', center: 'middle', bottom: 'bottom' };

/**
 * @param isDxf true para estilos de formato condicional: ahí el color del relleno sólido
 *              viene en `bgColor` (en celdas normales viene en `fgColor`).
 */
export function toCellStyle(s: ExcelLikeStyle | undefined, palette: string[], isDxf = false): CellStyle {
  const out: CellStyle = {};
  if (!s) return out;
  const f = s.font;
  if (f) {
    if (f.bold) out.bold = true;
    if (f.italic) out.italic = true;
    if (f.underline) out.underline = true;
    if (typeof f.size === 'number') out.fontSize = f.size;
    const c = resolveColor(f.color, palette);
    if (c) out.color = c;
  }
  const fill = s.fill;
  if (fill && fill.type === 'pattern') {
    const solid = isDxf ? fill.pattern !== 'none' : fill.pattern === 'solid';
    if (solid) {
      const c = resolveColor(isDxf ? (fill.bgColor ?? fill.fgColor) : fill.fgColor, palette);
      if (c) out.fill = c;
    }
  }
  const a = s.alignment;
  if (a) {
    if (a.horizontal && H[a.horizontal]) out.hAlign = H[a.horizontal];
    if (a.vertical && V[a.vertical]) out.vAlign = V[a.vertical];
    if (a.wrapText) out.wrap = true;
  }
  if (s.border) {
    const b: CellBorders = {};
    for (const side of ['top', 'right', 'bottom', 'left'] as const) {
      const d = s.border[side];
      if (d?.style && BORDER_CSS[d.style]) b[side] = `${BORDER_CSS[d.style]} ${resolveColor(d.color, palette) ?? '#000000'}`;
    }
    if (Object.keys(b).length) out.border = b;
  }
  return out;
}

export function isEmptyStyle(s: CellStyle): boolean {
  return !s.fill && !s.border;
}
