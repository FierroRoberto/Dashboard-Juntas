/**
 * Evaluador de formato condicional, limitado a lo que usan estos libros:
 * reglas `cellIs` (=, <>, <, >, <=, >=, entre, fuera de) y `expression`, con fórmulas
 * de referencias relativas, números, aritmética, comparaciones y AND/OR/NOT/ABS.
 * Si una fórmula no se puede evaluar, la regla simplemente no aplica.
 */
import { a1ToRc } from './address';
import { cellKey, type CellStyle, type CfRule, type SheetModel } from './model';

type Val = number | string | boolean;

/* ---------- tokenizador y parser (descenso recursivo) ---------- */

type Tok =
  | { t: 'num'; v: number }
  | { t: 'str'; v: string }
  | { t: 'ref'; col: string; row: string; absC: boolean; absR: boolean }
  | { t: 'fn'; v: string }
  | { t: 'op'; v: string };

function tokenize(src: string): Tok[] {
  const s = src.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/^=/, '');
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i]!;
    if (/\s/.test(ch)) { i++; continue; }
    const num = /^\d+(\.\d+)?([eE][-+]?\d+)?/.exec(s.slice(i));
    if (num && !/^[A-Za-z]/.test(ch)) { out.push({ t: 'num', v: Number(num[0]) }); i += num[0].length; continue; }
    if (ch === '"') {
      const end = s.indexOf('"', i + 1);
      if (end < 0) throw new Error('cadena sin cerrar');
      out.push({ t: 'str', v: s.slice(i + 1, end) });
      i = end + 1;
      continue;
    }
    const ref = /^(\$?)([A-Za-z]{1,3})(\$?)(\d+)(?![\w(])/.exec(s.slice(i));
    if (ref) { out.push({ t: 'ref', absC: ref[1] === '$', col: ref[2]!, absR: ref[3] === '$', row: ref[4]! }); i += ref[0].length; continue; }
    const fn = /^([A-Za-z.]+)\s*\(/.exec(s.slice(i));
    if (fn) { out.push({ t: 'fn', v: fn[1]!.toUpperCase() }); i += fn[0].length; continue; }
    const two = s.slice(i, i + 2);
    if (two === '<=' || two === '>=' || two === '<>') { out.push({ t: 'op', v: two }); i += 2; continue; }
    if ('+-*/^&=<>(),%'.includes(ch)) { out.push({ t: 'op', v: ch }); i++; continue; }
    const bool = /^(TRUE|FALSE)\b/i.exec(s.slice(i));
    if (bool) { out.push({ t: 'num', v: bool[1]!.toUpperCase() === 'TRUE' ? 1 : 0 }); i += bool[0].length; continue; }
    throw new Error(`token no soportado en "${src}"`);
  }
  return out;
}

type Lookup = (r: number, c: number) => Val | null;

function toNum(v: Val | null): number {
  if (v === null || v === '') return 0;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'number') return v;
  const n = Number(v);
  if (Number.isNaN(n)) throw new Error('no numérico');
  return n;
}

function compare(a: Val | null, op: string, b: Val | null): boolean {
  const bothText = typeof a === 'string' && a !== '' && typeof b === 'string' && b !== '';
  const x: number | string = bothText ? (a as string).toLowerCase() : toNum(a);
  const y: number | string = bothText ? (b as string).toLowerCase() : toNum(b);
  switch (op) {
    case '=': return x === y;
    case '<>': return x !== y;
    case '<': return x < y;
    case '>': return x > y;
    case '<=': return x <= y;
    case '>=': return x >= y;
    default: throw new Error(`operador ${op}`);
  }
}

/** Evalúa una fórmula de formato condicional desplazada (dr, dc) desde la celda ancla del rango. */
export function evaluateFormula(src: string, dr: number, dc: number, lookup: Lookup): Val | null {
  const toks = tokenize(src);
  let p = 0;
  const peek = () => toks[p];
  const isOp = (v: string) => { const t = peek(); return t?.t === 'op' && t.v === v; };
  const expect = (v: string) => { if (!isOp(v)) throw new Error(`se esperaba ${v}`); p++; };

  const primary = (): Val | null => {
    const t = toks[p++];
    if (!t) throw new Error('fin inesperado');
    if (t.t === 'num' || t.t === 'str') return t.v;
    if (t.t === 'ref') {
      const base = a1ToRc(`${t.col}${t.row}`);
      return lookup(base.r + (t.absR ? 0 : dr), base.c + (t.absC ? 0 : dc));
    }
    if (t.t === 'fn') {
      const args: (Val | null)[] = [];
      if (!isOp(')')) {
        args.push(comparison());
        while (isOp(',')) { p++; args.push(comparison()); }
      }
      expect(')');
      switch (t.v) {
        case 'AND': return args.every((a) => toNum(a) !== 0);
        case 'OR': return args.some((a) => toNum(a) !== 0);
        case 'NOT': return toNum(args[0] ?? 0) === 0;
        case 'ABS': return Math.abs(toNum(args[0] ?? 0));
        default: throw new Error(`función ${t.v} no soportada`);
      }
    }
    if (t.v === '(') { const v = comparison(); expect(')'); return v; }
    if (t.v === '-') return -toNum(unary());
    if (t.v === '+') return toNum(unary());
    throw new Error(`token inesperado ${t.v}`);
  };
  const unary = (): Val | null => {
    let v = primary();
    while (isOp('%')) { p++; v = toNum(v) / 100; }
    return v;
  };
  const power = (): Val | null => {
    let v = unary();
    while (isOp('^')) { p++; v = toNum(v) ** toNum(unary()); }
    return v;
  };
  const term = (): Val | null => {
    let v = power();
    while (isOp('*') || isOp('/')) {
      const op = (toks[p++] as { v: string }).v;
      const r = toNum(power());
      v = op === '*' ? toNum(v) * r : toNum(v) / r;
    }
    return v;
  };
  const sum = (): Val | null => {
    let v = term();
    while (isOp('+') || isOp('-')) {
      const op = (toks[p++] as { v: string }).v;
      v = op === '+' ? toNum(v) + toNum(term()) : toNum(v) - toNum(term());
    }
    return v;
  };
  const concat = (): Val | null => {
    let v = sum();
    while (isOp('&')) { p++; v = `${v ?? ''}${sum() ?? ''}`; }
    return v;
  };
  function comparison(): Val | null {
    let v = concat();
    for (;;) {
      const t = peek();
      if (t?.t === 'op' && ['=', '<>', '<', '>', '<=', '>='].includes(t.v)) {
        p++;
        v = compare(v, t.v, concat());
      } else return v;
    }
  }
  const result = comparison();
  if (p !== toks.length) throw new Error('sobran tokens');
  if (typeof result === 'number' && !Number.isFinite(result)) throw new Error('resultado no finito');
  return result;
}

const CELL_IS: Record<string, string> = { equal: '=', notEqual: '<>', greaterThan: '>', lessThan: '<', greaterThanOrEqual: '>=', lessThanOrEqual: '<=' };

function ruleMatches(rule: CfRule, value: Val | null, dr: number, dc: number, lookup: Lookup): boolean {
  try {
    if (rule.type === 'expression') {
      const v = evaluateFormula(rule.formulae[0] ?? 'FALSE', dr, dc, lookup);
      return toNum(v) !== 0;
    }
    const a = evaluateFormula(rule.formulae[0] ?? '', dr, dc, lookup);
    if (rule.operator === 'between' || rule.operator === 'notBetween') {
      const b = evaluateFormula(rule.formulae[1] ?? '', dr, dc, lookup);
      const lo = Math.min(toNum(a), toNum(b)), hi = Math.max(toNum(a), toNum(b));
      const x = toNum(value);
      const inside = x >= lo && x <= hi;
      return rule.operator === 'between' ? inside : !inside;
    }
    const op = CELL_IS[rule.operator ?? ''];
    return op ? compare(value, op, a) : false;
  } catch {
    return false;
  }
}

export function sheetLookup(sheet: SheetModel): Lookup {
  return (r, c) => {
    const cell = sheet.cells[cellKey(r, c)];
    if (!cell || cell.kind === 'e') return null;
    if (cell.kind === 's' && cell.value === '') return null;
    return cell.value;
  };
}

/** Estilo resultante del formato condicional por celda (`cellKey` → estilo a sobreponer). */
export function evaluateConditionalFormats(sheet: SheetModel): Map<string, CellStyle> {
  const lookup = sheetLookup(sheet);
  const perCell = new Map<string, { rule: CfRule; ar: number; ac: number }[]>();
  for (const block of sheet.conditionalFormats) {
    const anchor = block.ranges[0];
    if (!anchor) continue;
    for (const range of block.ranges)
      for (let r = range.s.r; r <= range.e.r; r++)
        for (let c = range.s.c; c <= range.e.c; c++) {
          const list = perCell.get(cellKey(r, c)) ?? [];
          for (const rule of block.rules) list.push({ rule, ar: anchor.s.r, ac: anchor.s.c });
          perCell.set(cellKey(r, c), list);
        }
  }
  const out = new Map<string, CellStyle>();
  for (const [key, list] of perCell) {
    const [r, c] = key.split(',').map(Number) as [number, number];
    const value = lookup(r, c);
    const style: CellStyle = {};
    list.sort((a, b) => a.rule.priority - b.rule.priority);
    for (const { rule, ar, ac } of list) {
      if (!ruleMatches(rule, value, r - ar, c - ac, lookup)) continue;
      if (rule.style.fill && !style.fill) style.fill = rule.style.fill;
      if (rule.style.color && !style.color) style.color = rule.style.color;
      if (rule.style.bold && style.bold === undefined) style.bold = true;
      if (rule.stopIfTrue) break;
    }
    if (Object.keys(style).length) out.set(key, style);
  }
  return out;
}
