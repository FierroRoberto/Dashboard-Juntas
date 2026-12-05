/**
 * Texto que muestra Excel para una celda, a partir de su valor y formato numérico.
 * Usa el mismo motor de formatos de SheetJS (SSF). Los nombres de mes se muestran en español,
 * como los ve un Excel configurado en México.
 */
import { SSF } from 'xlsx';
import type { RawCell } from './model';

export interface FormattedText {
  text: string;
  /** Color forzado por el formato (p. ej. `[Red]` en negativos). */
  color?: string;
}

const MONTHS_LONG: Record<string, string> = {
  January: 'enero', February: 'febrero', March: 'marzo', April: 'abril', May: 'mayo', June: 'junio',
  July: 'julio', August: 'agosto', September: 'septiembre', October: 'octubre', November: 'noviembre', December: 'diciembre',
};
const MONTHS_SHORT: Record<string, string> = {
  Jan: 'ene', Feb: 'feb', Mar: 'mar', Apr: 'abr', May: 'may', Jun: 'jun', Jul: 'jul', Aug: 'ago', Sep: 'sep', Oct: 'oct', Nov: 'nov', Dec: 'dic',
};
const DAYS: Record<string, string> = {
  Monday: 'lunes', Tuesday: 'martes', Wednesday: 'miércoles', Thursday: 'jueves', Friday: 'viernes', Saturday: 'sábado', Sunday: 'domingo',
  Mon: 'lun', Tue: 'mar', Wed: 'mié', Thu: 'jue', Fri: 'vie', Sat: 'sáb', Sun: 'dom',
};

function toSpanishDate(text: string): string {
  return text
    .replace(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/g, (m) => MONTHS_LONG[m]!)
    .replace(/\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/g, (m) => DAYS[m]!)
    .replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g, (m) => MONTHS_SHORT[m]!)
    .replace(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/g, (m) => DAYS[m]!);
}

const NAMED_COLORS: Record<string, string> = {
  black: '#000000', blue: '#0000FF', cyan: '#00FFFF', green: '#00FF00', magenta: '#FF00FF', red: '#FF0000', white: '#FFFFFF', yellow: '#FFFF00',
};

/** Divide un formato en secciones `;` respetando comillas y corchetes. */
export function splitSections(fmt: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quote = false;
  let bracket = false;
  for (let i = 0; i < fmt.length; i++) {
    const ch = fmt[i]!;
    if (ch === '\\' && !quote) {
      cur += ch + (fmt[i + 1] ?? '');
      i++;
      continue;
    }
    if (ch === '"') quote = !quote;
    else if (!quote && ch === '[') bracket = true;
    else if (!quote && ch === ']') bracket = false;
    if (ch === ';' && !quote && !bracket) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

/** Color de sección (`[Red]`, `[Color10]`…) que aplica a un número. */
export function sectionColor(fmt: string, value: number): string | undefined {
  const sections = splitSections(fmt);
  let section: string | undefined;
  if (sections.length === 1) section = sections[0];
  else if (sections.length === 2) section = value < 0 ? sections[1] : sections[0];
  else section = value > 0 ? sections[0] : value < 0 ? sections[1] : sections[2];
  const m = /\[(Black|Blue|Cyan|Green|Magenta|Red|White|Yellow)\]/i.exec(section ?? '');
  return m ? NAMED_COLORS[m[1]!.toLowerCase()] : undefined;
}

export function formatCell(cell: Pick<RawCell, 'kind' | 'value' | 'numFmt'>): FormattedText {
  const { kind, value, numFmt } = cell;
  if (kind === 's' || kind === 'e') return { text: String(value) };
  if (kind === 'b') return { text: value ? 'VERDADERO' : 'FALSO' };
  const n = Number(value);
  const fmt = numFmt || 'General';
  try {
    let text = SSF.format(fmt, n).trim();
    if (SSF.is_date(fmt)) text = toSpanishDate(text);
    const color = sectionColor(fmt, n);
    return color ? { text, color } : { text };
  } catch (err) {
    console.warn(`[formato] No se pudo aplicar el formato "${fmt}" al valor ${n}; se muestra el valor sin formato.`, err);
    return { text: String(n) };
  }
}
