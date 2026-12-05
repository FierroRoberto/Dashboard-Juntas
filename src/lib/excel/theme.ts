/**
 * Colores de Excel: paleta del tema (con "tint"), paleta indexada y ARGB.
 * Todo termina como `#RRGGBB`.
 */

/** Orden de los colores del tema tal como los indexa Excel (los pares claro/oscuro están invertidos). */
const THEME_ORDER = ['lt1', 'dk1', 'lt2', 'dk2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink'] as const;

/** Tema "Office" clásico, por si el libro no trae tema legible. */
export const DEFAULT_THEME: string[] = ['FFFFFF', '000000', 'EEECE1', '1F497D', '4F81BD', 'C0504D', '9BBB59', '8064A2', '4BACC6', 'F79646', '0000FF', '800080'];

/** Lee `<a:clrScheme>` del XML del tema y devuelve los 12 colores en el orden de Excel (hex sin #). */
export function parseThemePalette(themeXml: string | undefined): string[] {
  if (!themeXml) return [...DEFAULT_THEME];
  const scheme = /<a:clrScheme[^>]*>([\s\S]*?)<\/a:clrScheme>/.exec(themeXml)?.[1];
  if (!scheme) return [...DEFAULT_THEME];
  return THEME_ORDER.map((name, i) => {
    const block = new RegExp(`<a:${name}>([\\s\\S]*?)</a:${name}>`).exec(scheme)?.[1] ?? '';
    const srgb = /srgbClr val="([0-9A-Fa-f]{6})"/.exec(block)?.[1];
    const sys = /lastClr="([0-9A-Fa-f]{6})"/.exec(block)?.[1];
    return (srgb ?? sys ?? DEFAULT_THEME[i]!).toUpperCase();
  });
}

function rgbToHls(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, l, 0];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h / 6, l, s];
}

function hlsToRgb(h: number, l: number, s: number): [number, number, number] {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hue = (p: number, q: number, t: number): number => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [hue(p, q, h + 1 / 3), hue(p, q, h), hue(p, q, h - 1 / 3)].map((v) => Math.round(v * 255)) as [number, number, number];
}

/** Aplica el "tint" de Excel (−1 oscurece, +1 aclara) a un color hex sin #. */
export function applyTint(hex: string, tint: number): string {
  const r = parseInt(hex.slice(0, 2), 16), g = parseInt(hex.slice(2, 4), 16), b = parseInt(hex.slice(4, 6), 16);
  if (!tint) return hex.toUpperCase();
  const [h, l, s] = rgbToHls(r, g, b);
  const nl = tint < 0 ? l * (1 + tint) : l * (1 - tint) + tint;
  return hlsToRgb(h, Math.min(1, Math.max(0, nl)), s)
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

/** Paleta indexada por defecto de Excel (índices 0–63). */
const INDEXED: string[] = [
  '000000', 'FFFFFF', 'FF0000', '00FF00', '0000FF', 'FFFF00', 'FF00FF', '00FFFF',
  '000000', 'FFFFFF', 'FF0000', '00FF00', '0000FF', 'FFFF00', 'FF00FF', '00FFFF',
  '800000', '008000', '000080', '808000', '800080', '008080', 'C0C0C0', '808080',
  '9999FF', '993366', 'FFFFCC', 'CCFFFF', '660066', 'FF8080', '0066CC', 'CCCCFF',
  '000080', 'FF00FF', 'FFFF00', '00FFFF', '800080', '800000', '008080', '0000FF',
  '00CCFF', 'CCFFFF', 'CCFFCC', 'FFFF99', '99CCFF', 'FF99CC', 'CC99FF', 'FFCC99',
  '3366FF', '33CCCC', '99CC00', 'FFCC00', 'FF9900', 'FF6600', '666699', '969696',
  '003366', '339966', '003300', '333300', '993300', '993366', '333399', '333333',
];

export interface ExcelColorRef {
  argb?: string;
  theme?: number;
  tint?: number;
  indexed?: number;
}

/** Convierte una referencia de color de Excel a `#RRGGBB` (o undefined si es "automático"). */
export function resolveColor(ref: ExcelColorRef | undefined, palette: string[]): string | undefined {
  if (!ref) return undefined;
  if (ref.argb && /^[0-9A-Fa-f]{8}$/.test(ref.argb)) return `#${ref.argb.slice(2).toUpperCase()}`;
  if (ref.argb && /^[0-9A-Fa-f]{6}$/.test(ref.argb)) return `#${ref.argb.toUpperCase()}`;
  if (typeof ref.theme === 'number') {
    const base = palette[ref.theme] ?? DEFAULT_THEME[ref.theme];
    if (!base) return undefined;
    return `#${applyTint(base, ref.tint ?? 0)}`;
  }
  if (typeof ref.indexed === 'number') {
    const hex = INDEXED[ref.indexed];
    return hex ? `#${hex}` : undefined; // 64/65 = colores de sistema → automático
  }
  return undefined;
}

/** Luminancia relativa WCAG de un color `#RRGGBB`. */
export function luminance(hex: string): number {
  const ch = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
}

export function contrastRatio(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m) as [number, number];
  return (x + 0.05) / (y + 0.05);
}

/**
 * Protección de legibilidad: si el texto casi no contrasta con su relleno (p. ej. texto negro
 * sobre relleno negro, que Excel corrige con el estilo de la tabla dinámica), usa blanco o negro.
 */
export function readableTextColor(fill: string | undefined, color: string | undefined): string | undefined {
  if (!fill) return color;
  const text = color ?? '#000000';
  if (contrastRatio(fill, text) >= 1.8) return color;
  return luminance(fill) < 0.35 ? '#FFFFFF' : '#000000';
}
