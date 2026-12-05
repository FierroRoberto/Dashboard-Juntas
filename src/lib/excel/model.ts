/**
 * Modelo neutral del libro de Excel. Lo producen los lectores (.xlsx con ExcelJS,
 * .xlsb con SheetJS) y lo consume el resto de la app, que no sabe qué librería se usó.
 * Todo es serializable (structured clone) para cruzar del Web Worker al hilo principal.
 * Filas y columnas son base 0.
 */

export interface CellAddress {
  r: number;
  c: number;
}

export interface CellRange {
  s: CellAddress;
  e: CellAddress;
}

export type HAlign = 'left' | 'center' | 'right' | 'justify';
export type VAlign = 'top' | 'middle' | 'bottom';

export interface CellStyle {
  /** Relleno sólido, `#RRGGBB`. */
  fill?: string;
  /** Color de fuente, `#RRGGBB`. */
  color?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  /** Tamaño de fuente en puntos. */
  fontSize?: number;
  hAlign?: HAlign;
  vAlign?: VAlign;
  wrap?: boolean;
  /** Bordes como declaración CSS, p. ej. "1px solid #000000". */
  border?: CellBorders;
}

export interface CellBorders {
  top?: string;
  right?: string;
  bottom?: string;
  left?: string;
}

/** n = número, s = texto, b = booleano, d = fecha (serial de Excel), e = error. */
export type CellKind = 'n' | 's' | 'b' | 'd' | 'e';

export interface RawCell {
  r: number;
  c: number;
  kind: CellKind;
  /** Número (también fechas como serial), texto, booleano o texto de error. */
  value: number | string | boolean;
  numFmt: string;
  style: CellStyle;
  /** Nota de celda (el triángulo rojo de Excel). */
  note?: string;
}

export interface CfRule {
  type: 'cellIs' | 'expression';
  operator?: string;
  formulae: string[];
  priority: number;
  stopIfTrue?: boolean;
  style: CellStyle;
}

export interface CfBlock {
  ranges: CellRange[];
  rules: CfRule[];
}

export interface SheetImage {
  data: Uint8Array;
  mime: string;
  anchor: CellAddress;
  width?: number;
  height?: number;
  /** Vínculo del dibujo (p. ej. "#Tablero_General!A1" en botones de navegación). */
  hyperlink?: string;
}

export interface SheetModel {
  name: string;
  /** Posición de la hoja en el libro (0 = primera). */
  index: number;
  /** Celdas con contenido o estilo, indexadas por `cellKey(r, c)`. */
  cells: Record<string, RawCell>;
  merges: CellRange[];
  hiddenRows: number[];
  hiddenCols: number[];
  /** Ancho de columna en "caracteres" de Excel. */
  colWidths: Record<number, number>;
  images: SheetImage[];
  conditionalFormats: CfBlock[];
}

export type WorkbookFormat = 'xlsx' | 'xlsb';

export interface WorkbookModel {
  format: WorkbookFormat;
  sheets: SheetModel[];
}

export const cellKey = (r: number, c: number): string => `${r},${c}`;

export function getCell(sheet: SheetModel, r: number, c: number): RawCell | undefined {
  return sheet.cells[cellKey(r, c)];
}
