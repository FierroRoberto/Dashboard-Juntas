/**
 * Manifiesto de las 21 hojas del reporte (las 4 de RH y las 2 de Estabilidad son opcionales). No fija rangos: describe cada hoja por su nombre
 * (con variantes aceptadas) y por los encabezados que debe tener su tabla principal.
 */
import type { Area, MetricId, SheetId, Zone } from './view';
import { normalizeLabel } from './text';

export interface SheetSpec {
  id: SheetId;
  /** Nombre que se usa en los mensajes. */
  displayName: string;
  area: Area;
  zone: Zone;
  metric?: MetricId;
  /** Nombres aceptados, ya normalizados. */
  aliases: string[];
  /** Encabezados que deben aparecer juntos en una fila de la tabla principal (normalizados). */
  anchors: string[];
  /** Las hojas TD no tienen tabla en celdas: su contenido son imágenes. */
  content: 'table' | 'images';
  /** Hoja que puede no venir (RH se agregó en Noviembre; Estabilidad se quitó en Noviembre_2): si falta, el archivo se acepta igual. */
  optional?: boolean;
}

const spec = (s: Omit<SheetSpec, 'aliases'> & { aliases?: string[] }): SheetSpec => ({
  ...s,
  aliases: [normalizeLabel(s.displayName), ...(s.aliases ?? []).map(normalizeLabel)],
});

const zoned = (base: string, zone: 'Norte' | 'Centro') => [`${base} ${zone}`, `${base} Zona ${zone}`];

const RH_ANCHORS = ['% estabilidad', '% de plantilla ocupada', 'bajas'];

export const SHEETS: SheetSpec[] = [
  spec({ id: 'tablero', displayName: 'Tablero General', area: 'tablero', zone: 'general', anchors: ['indicador', 'meta'], content: 'table' }),

  spec({ id: 'tdNorte', displayName: 'TD Norte', area: 'operaciones', zone: 'norte', metric: 'td', anchors: [], content: 'images', aliases: zoned('TD', 'Norte') }),
  spec({ id: 'tdCentro', displayName: 'TD Centro', area: 'operaciones', zone: 'centro', metric: 'td', anchors: [], content: 'images', aliases: zoned('TD', 'Centro') }),
  spec({ id: 'validadorNorte', displayName: 'Validador Norte', area: 'operaciones', zone: 'norte', metric: 'validador', anchors: ['cedis', 'partidas canceladas', 'resultado'], content: 'table', aliases: zoned('Validador', 'Norte') }),
  spec({ id: 'validadorCentro', displayName: 'Validador Centro', area: 'operaciones', zone: 'centro', metric: 'validador', anchors: ['cedis', 'partidas canceladas', 'resultado'], content: 'table', aliases: zoned('Validador', 'Centro') }),
  spec({ id: 'estabilidadNorte', displayName: 'Estabilidad Norte', area: 'operaciones', zone: 'norte', metric: 'estabilidad', anchors: ['indicador', 'meta'], content: 'table', optional: true, aliases: zoned('Estabilidad', 'Norte') }),
  spec({ id: 'estabilidadCentro', displayName: 'Estabilidad Centro', area: 'operaciones', zone: 'centro', metric: 'estabilidad', anchors: ['indicador', 'meta'], content: 'table', optional: true, aliases: zoned('Estabilidad', 'Centro') }),

  spec({ id: 'cubrimientoNorte', displayName: 'Cubrimiento Cuotas Norte', area: 'ventas', zone: 'norte', metric: 'cubrimiento', anchors: ['cedis', 'venta pesos', 'cuota', 'cubrimiento cuota'], content: 'table', aliases: [...zoned('Cubrimientos Cuotas', 'Norte'), ...zoned('Cubrimiento de Cuotas', 'Norte'), ...zoned('Cubrimientos de Cuotas', 'Norte'), 'Cubrimiento Cuotas Zona Norte'] }),
  spec({ id: 'cubrimientoCentro', displayName: 'Cubrimiento Cuotas Centro', area: 'ventas', zone: 'centro', metric: 'cubrimiento', anchors: ['cedis', 'venta pesos', 'cuota', 'cubrimiento cuota'], content: 'table', aliases: [...zoned('Cubrimientos Cuotas', 'Centro'), ...zoned('Cubrimiento de Cuotas', 'Centro'), ...zoned('Cubrimientos de Cuotas', 'Centro'), 'Cubrimiento Cuotas Zona Centro'] }),
  spec({ id: 'efectividadNorte', displayName: 'Efectividad Norte', area: 'ventas', zone: 'norte', metric: 'efectividad', anchors: ['cedis', 'asesores totales', 'efectividad'], content: 'table', aliases: zoned('Efectividad', 'Norte') }),
  spec({ id: 'efectividadCentro', displayName: 'Efectividad Centro', area: 'ventas', zone: 'centro', metric: 'efectividad', anchors: ['cedis', 'asesores totales', 'efectividad'], content: 'table', aliases: zoned('Efectividad', 'Centro') }),
  spec({ id: 'dnNorte', displayName: 'DN Norte', area: 'ventas', zone: 'norte', metric: 'dn', anchors: ['cedis', '% cub cuota', '% cub ctes'], content: 'table', aliases: zoned('DN', 'Norte') }),
  spec({ id: 'dnCentro', displayName: 'DN Centro', area: 'ventas', zone: 'centro', metric: 'dn', anchors: ['cedis', 'venta', 'ctes'], content: 'table', aliases: zoned('DN', 'Centro') }),
  spec({ id: 'carteraNorte', displayName: 'Cartera Norte', area: 'ventas', zone: 'norte', metric: 'cartera', anchors: ['zona', '> 15 dias', '% 15 dias'], content: 'table', aliases: zoned('Cartera', 'Norte') }),
  spec({ id: 'carteraCentro', displayName: 'Cartera Centro', area: 'ventas', zone: 'centro', metric: 'cartera', anchors: ['zona', '> 15 dias', '% 15 dias'], content: 'table', aliases: zoned('Cartera', 'Centro') }),
  spec({ id: 'familiasNorte', displayName: 'Familias Norte', area: 'ventas', zone: 'norte', metric: 'familias', anchors: ['cobre', 'total'], content: 'table', aliases: zoned('Familias', 'Norte') }),
  spec({ id: 'familiasCentro', displayName: 'Familias Centro', area: 'ventas', zone: 'centro', metric: 'familias', anchors: ['cobre', 'total'], content: 'table', aliases: zoned('Familias', 'Centro') }),
  // RH (desde Noviembre): Cedis (sin título en el Excel), % Estabilidad, % de plantilla ocupada, Bajas < 90 Días.
  spec({ id: 'rhVentasNorte', displayName: 'RH Ventas Norte', area: 'ventas', zone: 'norte', metric: 'rhVentas', anchors: RH_ANCHORS, content: 'table', optional: true, aliases: zoned('RH Ventas', 'Norte') }),
  spec({ id: 'rhVentasCentro', displayName: 'RH Ventas Centro', area: 'ventas', zone: 'centro', metric: 'rhVentas', anchors: RH_ANCHORS, content: 'table', optional: true, aliases: zoned('RH Ventas', 'Centro') }),
  spec({ id: 'rhOperacionesNorte', displayName: 'RH Operaciones Norte', area: 'operaciones', zone: 'norte', metric: 'rhOperaciones', anchors: RH_ANCHORS, content: 'table', optional: true, aliases: zoned('RH Operaciones', 'Norte') }),
  spec({ id: 'rhOperacionesCentro', displayName: 'RH Operaciones Centro', area: 'operaciones', zone: 'centro', metric: 'rhOperaciones', anchors: RH_ANCHORS, content: 'table', optional: true, aliases: zoned('RH Operaciones', 'Centro') }),
];

export const SPEC_BY_ID = Object.fromEntries(SHEETS.map((s) => [s.id, s])) as Record<SheetId, SheetSpec>;

/** Excel corta los nombres de hoja a 31 caracteres. */
const EXCEL_NAME_MAX = 31;

/** ¿El nombre de hoja corresponde a la especificación? (mayúsculas, acentos, "_", espacios y corte a 31). */
export function nameMatches(sheetName: string, sheet: SheetSpec): boolean {
  const n = normalizeLabel(sheetName);
  if (!n) return false;
  return sheet.aliases.some((a) => a === n || (sheetName.trim().length >= EXCEL_NAME_MAX - 1 && a.startsWith(n)));
}

/** ¿El encabezado de la tabla coincide con un ancla? ("total" acepta "total cedis", "total general"). */
export function labelMatches(label: string, anchor: string): boolean {
  return label === anchor || label.startsWith(`${anchor} `);
}

export interface MetricSpec {
  id: MetricId;
  /** Nombre del botón de hoja. */
  title: string;
  /** Título de la tarjeta en el consolidado, si es distinto del botón. */
  heading?: string;
  area: Area;
  norte: SheetId;
  centro: SheetId;
  /** Cómo se unen Norte y Centro. */
  join: 'vertical' | 'horizontal' | 'images';
  /** Equivalencias de encabezados de Centro → Norte (normalizados) para alinear columnas. */
  equivalences?: Record<string, string>;
}

/** Orden de las métricas dentro de cada sección (como en el prompt). */
export const METRICS: MetricSpec[] = [
  { id: 'cubrimiento', title: 'Cubrimiento Cuotas', area: 'ventas', norte: 'cubrimientoNorte', centro: 'cubrimientoCentro', join: 'vertical' },
  { id: 'efectividad', title: 'Efectividad', area: 'ventas', norte: 'efectividadNorte', centro: 'efectividadCentro', join: 'vertical' },
  { id: 'dn', title: 'DN', area: 'ventas', norte: 'dnNorte', centro: 'dnCentro', join: 'vertical', equivalences: { venta: '% cub cuota', ctes: '% cub ctes' } },
  { id: 'cartera', title: 'Cartera', area: 'ventas', norte: 'carteraNorte', centro: 'carteraCentro', join: 'vertical' },
  { id: 'familias', title: 'Familias', area: 'ventas', norte: 'familiasNorte', centro: 'familiasCentro', join: 'vertical', equivalences: { '': 'cedis', 'familias a': 'familia a', 'familias b': 'familia b', 'familias c': 'familia c', 'familias d': 'familia d', total: 'total cedis' } },
  { id: 'rhVentas', title: 'RH', heading: 'RH Ventas', area: 'ventas', norte: 'rhVentasNorte', centro: 'rhVentasCentro', join: 'vertical' },
  { id: 'td', title: 'TD', area: 'operaciones', norte: 'tdNorte', centro: 'tdCentro', join: 'images' },
  { id: 'validador', title: 'Validador', area: 'operaciones', norte: 'validadorNorte', centro: 'validadorCentro', join: 'vertical' },
  { id: 'estabilidad', title: 'Estabilidad', area: 'operaciones', norte: 'estabilidadNorte', centro: 'estabilidadCentro', join: 'horizontal' },
  { id: 'rhOperaciones', title: 'RH', heading: 'RH Operaciones', area: 'operaciones', norte: 'rhOperacionesNorte', centro: 'rhOperacionesCentro', join: 'vertical' },
];
