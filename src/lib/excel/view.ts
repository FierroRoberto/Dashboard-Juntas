/**
 * Modelo de presentación: lo que la interfaz dibuja. Lo produce el Worker y es serializable.
 */
import type { CellStyle } from './model';

export interface TCell {
  /** Texto tal como lo muestra Excel. */
  text: string;
  /** Segunda etiqueta en encabezados unificados cuando Norte y Centro nombran distinto la columna. */
  subText?: string;
  style: CellStyle;
  rowSpan: number;
  colSpan: number;
  /** Nota de celda de Excel. */
  note?: string;
  numeric: boolean;
  /** Referencia A1 de origen (hoja!celda), útil para depurar. */
  ref: string;
  /** Ajuste de presentación de una sección (ver lib/excel/rules); se aplica sobre la paleta única. */
  override?: { fill?: string; color?: string; hAlign?: 'left' | 'center' | 'right' };
}

export interface TRow {
  /** `null` = posición cubierta por una celda combinada. */
  cells: (TCell | null)[];
  /** Hoja de la que viene la fila (en vistas unificadas). */
  source?: SheetId;
}

export interface TableView {
  id: string;
  /** Texto de título encima de la tabla ("Octubre"), si la hoja lo tiene. */
  caption?: string;
  /** Ancho de cada columna visible en px. */
  cols: number[];
  rows: TRow[];
}

export interface ImageView {
  id: string;
  /** Hash del contenido (para no repetir imágenes idénticas). */
  hash: string;
  mime: string;
  data: Uint8Array;
  width?: number;
  height?: number;
}

export type SheetId =
  | 'tablero'
  | 'tdNorte' | 'tdCentro'
  | 'validadorNorte' | 'validadorCentro'
  | 'estabilidadNorte' | 'estabilidadCentro'
  | 'cubrimientoNorte' | 'cubrimientoCentro'
  | 'efectividadNorte' | 'efectividadCentro'
  | 'dnNorte' | 'dnCentro'
  | 'carteraNorte' | 'carteraCentro'
  | 'familiasNorte' | 'familiasCentro'
  | 'rhVentasNorte' | 'rhVentasCentro'
  | 'rhOperacionesNorte' | 'rhOperacionesCentro';

export type MetricId = 'cubrimiento' | 'efectividad' | 'dn' | 'cartera' | 'familias' | 'rhVentas' | 'td' | 'validador' | 'estabilidad' | 'rhOperaciones';
export type Zone = 'norte' | 'centro' | 'general';
export type Area = 'ventas' | 'operaciones' | 'tablero';

export interface CommentsView {
  sheetId: SheetId;
  sheetName: string;
  table: TableView;
}

export interface SheetView {
  id: SheetId;
  /** Nombre real de la hoja en el archivo. */
  name: string;
  area: Area;
  zone: Zone;
  metric?: MetricId;
  tables: TableView[];
  images: ImageView[];
  comments: CommentsView | null;
  /** Hoja opcional (RH) que no viene en el archivo. */
  missing?: boolean;
}

export interface UnifiedView {
  metric: MetricId;
  title: string;
  area: Area;
  sources: SheetId[];
  tables: TableView[];
  images: ImageView[];
  /** Comentarios de las hojas que forman la vista (solo las que tienen tabla válida). */
  comments: CommentsView[];
  /** Ninguna de sus hojas viene en el archivo (RH en archivos anteriores). */
  missing?: boolean;
}

export interface DashboardModel {
  fileName: string;
  format: 'xlsx' | 'xlsb';
  sheets: Record<SheetId, SheetView>;
  unified: Record<MetricId, UnifiedView>;
}
