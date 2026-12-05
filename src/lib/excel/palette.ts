/**
 * Paleta única para todas las tablas.
 *
 * Cada hoja del Excel trae sus propios tonos (tres verdes, cuatro amarillos, dos azules de encabezado…).
 * Aquí cada color se clasifica por familia (verde, amarillo, naranja, rojo, azul, gris, encabezado)
 * y se sustituye por el tono fijo de esa familia. Lo que significa cada color no cambia: un verde sigue
 * siendo verde y un rojo sigue siendo rojo; solo se unifica el tono.
 */
import type { CellStyle } from './model';

export type Family = 'header' | 'green' | 'yellow' | 'orange' | 'red' | 'blue' | 'gray' | 'white' | 'ink';

/** Tonos fijos. Cada relleno lleva su color de texto para que el contraste sea siempre ≥ 4.5:1. */
export const TONES = {
  header: { fill: '#1F4E78', text: '#FFFFFF' },
  green: { fill: '#CDEBD3', text: '#0E4D22' },
  yellow: { fill: '#FAE6A0', text: '#5C4300' },
  orange: { fill: '#FAD9BE', text: '#713507' },
  red: { fill: '#F7C8CB', text: '#86101A' },
  blue: { fill: '#DCE6F2', text: '#173A63' },
  gray: { fill: '#ECEBE8', text: '#2B2A2C' },
  white: { fill: '#FFFFFF', text: '#1D1B1E' },
} as const;

/** Color de texto cuando la celda no tiene relleno (texto sobre blanco). */
export const TEXT_TONES: Record<Exclude<Family, 'header' | 'white'>, string> = {
  green: '#0E6B2E',
  yellow: '#6B4E00',
  orange: '#8A4209',
  red: '#B3121F',
  blue: '#1D4F99',
  gray: '#1D1B1E',
  ink: '#1D1B1E',
};

interface Hsl {
  h: number;
  s: number;
  l: number;
}

function toHsl(hex: string): Hsl | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1]!, 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return { h, s, l };
}

const hueFamily = (h: number): 'red' | 'orange' | 'yellow' | 'green' | 'blue' => {
  if (h < 16 || h >= 300) return 'red';
  if (h < 40) return 'orange';
  if (h < 68) return 'yellow';
  if (h < 175) return 'green';
  return 'blue';
};

/** Familia de un color de relleno. */
export function fillFamily(hex: string): Family {
  const c = toHsl(hex);
  if (!c) return 'white';
  // Oscuros (negro, azul marino, gris carbón) y azules medios saturados: son encabezados.
  if (c.l < 0.36) return 'header';
  if (c.s < 0.3) return c.l > 0.96 ? 'white' : 'gray';
  const fam = hueFamily(c.h);
  if (fam === 'blue' && c.l < 0.66) return 'header';
  return fam;
}

/** Familia de un color de texto sin relleno. */
export function textFamily(hex: string): Family {
  const c = toHsl(hex);
  if (!c) return 'ink';
  if (c.l > 0.92) return 'white';
  if (c.s < 0.3 || c.l < 0.12) return 'ink';
  return hueFamily(c.h);
}

export interface Standard {
  fill?: string;
  color?: string;
  family: Family;
}

/** Relleno y color de texto estandarizados de una celda. */
export function standardize(style: Pick<CellStyle, 'fill' | 'color'>): Standard {
  if (style.fill) {
    const fam = fillFamily(style.fill);
    if (fam === 'white') return { fill: undefined, color: style.color ? textOn(style.color) : undefined, family: 'white' };
    const tone = TONES[fam as keyof typeof TONES];
    return { fill: tone.fill, color: tone.text, family: fam };
  }
  if (style.color) return { color: textOn(style.color), family: textFamily(style.color) };
  return { family: 'ink' };
}

function textOn(hex: string): string {
  const fam = textFamily(hex);
  // Texto blanco sin relleno oscuro no se leería: va en tinta.
  if (fam === 'white') return TEXT_TONES.ink;
  return TEXT_TONES[fam as keyof typeof TEXT_TONES];
}
