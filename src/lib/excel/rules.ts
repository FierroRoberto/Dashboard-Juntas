/**
 * Reglas de presentación de Ventas consolidado (Norte y Centro juntos).
 * Solo cambian el aspecto de las celdas; los textos y valores no se tocan.
 *
 *  1. Columna «Cedis»: fondo gris y letra negra.
 *  2. Cifras en moneda (con «$»): centradas.
 *  3. Celda que contiene la palabra «Total»: azul marino con letra blanca, como los encabezados
 *     (solo esa celda, no toda la fila). Tiene prioridad sobre las reglas 1 y 4.
 *  4. Columna «Región»: fondo gris.
 *  5. Columnas centradas por métrica (CENTERED): Efectividad (Región, Cedis, Efectividad),
 *     DN (Región, % Cub Cuota, % Cub Ctes) y Familias (Cedis). Incluye sus celdas «Total».
 */
import { TONES, standardize } from './palette';
import type { TCell, TableView } from './view';

export interface CellOverride {
  fill?: string;
  color?: string;
  hAlign?: 'left' | 'center' | 'right';
}

const norm = (t: string): string =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

const TOTAL = /\btotal\b/i;
const BLACK = '#000000';

/** Columnas (posición en la cuadrícula) cuyo encabezado cumple `match` (por omisión, se llama exactamente `name`). */
function columnsNamed(table: TableView, name: string, match: (t: string) => boolean = (t) => t === name): { col: number; headerRow: number }[] {
  const found: { col: number; headerRow: number }[] = [];
  table.rows.forEach((row, ri) =>
    row.cells.forEach((c, ci) => {
      if (c && match(norm(c.text)) && standardize(c.style).family === 'header') found.push({ col: ci, headerRow: ri });
    }),
  );
  return found;
}

/**
 * Columnas que se centran en cada métrica de Ventas consolidado. En DN el encabezado unido trae
 * los dos nombres (Norte «% Cub Cuota» y Centro «Venta»), por eso se busca por el comienzo.
 */
const CENTERED: Record<string, ((t: string) => boolean)[]> = {
  efectividad: [(t) => t === 'region', (t) => t === 'cedis', (t) => t === 'efectividad'],
  dn: [(t) => t === 'region', (t) => t.startsWith('% cub cuota'), (t) => t.startsWith('% cub ctes')],
  familias: [(t) => t === 'cedis'],
};

export function ventasConsolidadoRules(table: TableView, metric?: string): TableView {
  const gray = new Map<string, CellOverride>();
  const centered = new Set<string>();
  for (const match of CENTERED[metric ?? ''] ?? []) {
    for (const { col, headerRow } of columnsNamed(table, '', match)) {
      for (let ri = headerRow + 1; ri < table.rows.length; ri++) centered.add(`${ri}:${col}`);
    }
  }
  const mark = (name: string, override: CellOverride) => {
    for (const { col, headerRow } of columnsNamed(table, name)) {
      for (let ri = headerRow + 1; ri < table.rows.length; ri++) {
        const c = table.rows[ri]!.cells[col];
        // Solo se respeta un encabezado repetido (mismo nombre de columna). Las celdas de datos que el
        // Excel pinta de azul (Cedis y Región de Norte en Efectividad) también pasan a gris.
        if (!c || norm(c.text) === name) continue;
        gray.set(`${ri}:${col}`, override);
      }
    }
  };
  mark('cedis', { fill: TONES.gray.fill, color: BLACK });
  mark('region', { fill: TONES.gray.fill, color: BLACK });

  const rows = table.rows.map((row, ri) => ({
    ...row,
    cells: row.cells.map((c, ci): TCell | null => {
      if (!c) return c;
      let override: CellOverride | undefined = gray.get(`${ri}:${ci}`);
      if (TOTAL.test(c.text)) override = { fill: TONES.header.fill, color: TONES.header.text };
      if ((c.numeric && c.text.includes('$')) || centered.has(`${ri}:${ci}`)) override = { ...override, hAlign: 'center' };
      return override ? { ...c, override } : c;
    }),
  }));
  return { ...table, rows };
}
