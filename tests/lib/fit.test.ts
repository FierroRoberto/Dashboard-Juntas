import { describe, expect, it } from 'vitest';
import { bestLayout } from '@/lib/layout/fit';

describe('acomodo sin scroll', () => {
  it('todo cabe: el ancho y el alto escalados nunca pasan del área visible', () => {
    const sizes = [
      { w: 1180, h: 560 },
      { w: 500, h: 560 },
      { w: 330, h: 560 },
      { w: 320, h: 610 },
      { w: 560, h: 560 },
    ];
    const l = bestLayout(sizes, 1150, 780, { gap: 14 });
    const W = Math.max(...l.rowW);
    const H = l.rowH.reduce((a, b) => a + b, 0) + 14 * (l.rows.length - 1);
    expect(W * l.scale).toBeLessThanOrEqual(1150 + 1e-6);
    expect(H * l.scale).toBeLessThanOrEqual(780 + 1e-6);
    expect(l.rows.flat().sort()).toEqual([0, 1, 2, 3, 4]);
  });

  it('elige varias filas cuando una sola fila obligaría a encoger más', () => {
    const sizes = Array.from({ length: 4 }, () => ({ w: 500, h: 300 }));
    const l = bestLayout(sizes, 1000, 700, { gap: 0 });
    expect(l.rows.length).toBe(2);
    expect(l.scale).toBeCloseTo(1, 5);
  });

  it('no agranda más de la escala máxima', () => {
    const l = bestLayout([{ w: 200, h: 100 }], 2000, 1000, { maxScale: 1.2 });
    expect(l.scale).toBe(1.2);
  });

  it('respeta el orden original salvo que reordenar ayude de verdad', () => {
    const sizes = [
      { w: 400, h: 300 },
      { w: 400, h: 300 },
    ];
    expect(bestLayout(sizes, 900, 400).rows).toEqual([[0, 1]]);
  });

  it('sin tarjetas o sin espacio no falla', () => {
    expect(bestLayout([], 800, 600).rows).toEqual([]);
    expect(bestLayout([{ w: 10, h: 10 }], 0, 600).scale).toBe(1);
  });
});
