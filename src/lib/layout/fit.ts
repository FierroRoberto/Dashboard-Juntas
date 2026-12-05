/**
 * Acomodo de tarjetas sin scroll.
 *
 * Cada tarjeta tiene un tamaño natural (el de su tabla a 100 %). Se prueban todas las formas de
 * repartirlas en filas (y, si conviene, de reordenarlas) y se elige la que permite la escala más
 * grande para que todo quepa en el área visible. Después cada fila se estira para llenar el ancho
 * y las filas se reparten el alto, así las tarjetas quedan alineadas por los cuatro lados.
 */

export interface Size {
  w: number;
  h: number;
}

export interface FitLayout {
  /** Índices de las tarjetas, fila por fila. */
  rows: number[][];
  /** Escala a la que se dibuja el tablero completo. */
  scale: number;
  /** Ancho y alto naturales de cada fila (a escala 1). */
  rowW: number[];
  rowH: number[];
}

export interface FitOptions {
  gap: number;
  /** Escala máxima (en pantallas grandes con pocas tablas). */
  maxScale: number;
  /** Ventaja que se le da al orden original frente a un reordenamiento (0.04 = 4 %). */
  orderBias: number;
}

const DEFAULTS: FitOptions = { gap: 14, maxScale: 1.2, orderBias: 0.05 };

function permutations(n: number): number[][] {
  const out: number[][] = [];
  const a = Array.from({ length: n }, (_, i) => i);
  const rec = (k: number) => {
    if (k === n) {
      out.push(a.slice());
      return;
    }
    for (let i = k; i < n; i++) {
      [a[k], a[i]] = [a[i]!, a[k]!];
      rec(k + 1);
      [a[k], a[i]] = [a[i]!, a[k]!];
    }
  };
  rec(0);
  return out;
}

function evaluate(order: number[], cuts: number, sizes: Size[], availW: number, availH: number, o: FitOptions): FitLayout {
  const rows: number[][] = [[]];
  order.forEach((idx, i) => {
    rows[rows.length - 1]!.push(idx);
    if (i < order.length - 1 && cuts & (1 << i)) rows.push([]);
  });
  const rowW = rows.map((r) => r.reduce((a, i) => a + sizes[i]!.w, 0) + o.gap * (r.length - 1));
  const rowH = rows.map((r) => Math.max(...r.map((i) => sizes[i]!.h)));
  const W = Math.max(...rowW);
  const H = rowH.reduce((a, b) => a + b, 0) + o.gap * (rows.length - 1);
  const scale = Math.min(o.maxScale, availW / W, availH / H);
  return { rows, scale, rowW, rowH };
}

/** Área ocupada por tarjetas frente al área total: desempata a favor del acomodo más compacto. */
function density(l: FitLayout, sizes: Size[], gap: number): number {
  const W = Math.max(...l.rowW);
  const H = l.rowH.reduce((a, b) => a + b, 0) + gap * (l.rows.length - 1);
  const used = sizes.reduce((a, s) => a + s.w * s.h, 0);
  return used / (W * H);
}

export function bestLayout(sizes: Size[], availW: number, availH: number, options: Partial<FitOptions> = {}): FitLayout {
  const o = { ...DEFAULTS, ...options };
  const n = sizes.length;
  if (n === 0 || availW <= 0 || availH <= 0) return { rows: [], scale: 1, rowW: [], rowH: [] };

  const identity = Array.from({ length: n }, (_, i) => i);
  // Hasta 6 tarjetas se prueban todos los órdenes (720 × 32 combinaciones, instantáneo).
  const orders = n <= 6 ? permutations(n) : [identity];
  let best: FitLayout | null = null;
  let bestScore = -Infinity;

  for (const order of orders) {
    const isIdentity = order.every((v, i) => v === i);
    for (let cuts = 0; cuts < 1 << (n - 1); cuts++) {
      const l = evaluate(order, cuts, sizes, availW, availH, o);
      const score = l.scale * (isIdentity ? 1 + o.orderBias : 1) + density(l, sizes, o.gap) * 0.001;
      if (score > bestScore) {
        bestScore = score;
        best = l;
      }
    }
  }
  return best!;
}
