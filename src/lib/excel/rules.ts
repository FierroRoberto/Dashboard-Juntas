/**
 * Reglas de presentación de Ventas consolidado (Norte y Centro juntos).
 * Solo cambian el aspecto de las celdas; los textos y valores no se tocan.
 *
 *  1. Columna «Cedis»: fondo gris y letra negra.
 *  2. Cifras en moneda (con «$»): centradas.
 *  3. Celda que contiene la palabra «Total»: azul marino con letra blanca, como los encabezados
 *     (solo esa celda, no toda la fila). Tiene prioridad sobre las reglas 1 y 4.
 *  4. Columna «Región»: fondo gris.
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
    .trim()
    .toLowerCase();

const TOTAL = /\btotal\b/i;
const BLACK = '#000000';

/** Columnas (posición en la cuadrícula) cuyo encabezado se llama exactamente `name`. */
function columnsNamed(table: TableView, name: string): { col: number; headerRow: number }[] {
  const found: { col: number; headerRow: number }[] = [];
  table.rows.forEach((row, ri) =>
    row.cells.forEach((c, ci) => {
      if (c && norm(c.text) === name && standardize(c.style).family === 'header') found.push({ col: ci, headerRow: ri });
    }),
  );
  return found;
}

export function ventasConsolidadoRules(table: TableView): TableView {
  const gray = new Map<string, CellOverride>();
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
      if (c.numeric && c.text.includes('$')) override = { ...override, hAlign: 'center' };
      return override ? { ...c, override } : c;
    }),
  }));
  return { ...table, rows };
}
