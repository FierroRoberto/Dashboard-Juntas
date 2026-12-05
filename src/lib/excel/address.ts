import type { CellAddress, CellRange } from './model';

/** "A" → 0, "AG" → 32 */
export function colToIndex(col: string): number {
  let n = 0;
  for (const ch of col.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/** 0 → "A", 32 → "AG" */
export function indexToCol(index: number): string {
  let s = '';
  let n = index + 1;
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

const A1 = /^\$?([A-Za-z]{1,3})\$?(\d+)$/;

/** "AG38" → { r: 37, c: 32 } */
export function a1ToRc(ref: string): CellAddress {
  const m = A1.exec(ref.trim());
  if (!m) throw new Error(`Referencia inválida: ${ref}`);
  return { r: Number(m[2]) - 1, c: colToIndex(m[1]!) };
}

export function rcToA1(r: number, c: number): string {
  return `${indexToCol(c)}${r + 1}`;
}

/** "B11:C12" o "C5" → rango */
export function parseRange(ref: string): CellRange {
  const [a, b] = ref.split(':');
  const s = a1ToRc(a!);
  const e = b ? a1ToRc(b) : s;
  return {
    s: { r: Math.min(s.r, e.r), c: Math.min(s.c, e.c) },
    e: { r: Math.max(s.r, e.r), c: Math.max(s.c, e.c) },
  };
}

/** "AC14 AC15" (sqref con varios rangos) → rangos */
export function parseSqref(sqref: string): CellRange[] {
  return sqref
    .split(/\s+/)
    .filter(Boolean)
    .map(parseRange);
}

export function rangeToA1(range: CellRange): string {
  const a = rcToA1(range.s.r, range.s.c);
  const b = rcToA1(range.e.r, range.e.c);
  return a === b ? a : `${a}:${b}`;
}

export function inRange(range: CellRange, r: number, c: number): boolean {
  return r >= range.s.r && r <= range.e.r && c >= range.s.c && c <= range.e.c;
}
