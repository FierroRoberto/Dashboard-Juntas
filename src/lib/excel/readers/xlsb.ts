/**
 * Lector de .xlsb con SheetJS (la única librería de navegador que lee el binario).
 * Limitaciones conocidas: SheetJS Community no expone formato condicional ni fuentes
 * del .xlsb, y los rellenos solo en parte. Las imágenes se leen aparte del ZIP.
 */
import * as XLSX from 'xlsx';
import { cellKey, type CellKind, type RawCell, type SheetModel, type WorkbookModel } from '../model';
import { parseThemePalette, resolveColor } from '../theme';
import { openZip, readSheetImages, readSheetTargets, readThemeXml } from './package';
import type { CellStyle } from '../model';

interface SjsColor {
  rgb?: string;
  theme?: number;
  tint?: number;
  indexed?: number;
}
interface SjsCell {
  t: 'n' | 's' | 'b' | 'e' | 'd' | 'z';
  v?: unknown;
  w?: string;
  z?: string;
  s?: { patternType?: string; fgColor?: SjsColor };
  c?: { t?: string }[];
}

function styleFrom(cell: SjsCell, palette: string[]): CellStyle {
  const s = cell.s;
  if (!s || s.patternType !== 'solid' || !s.fgColor) return {};
  const fill = resolveColor({ argb: s.fgColor.rgb, theme: s.fgColor.theme, tint: s.fgColor.tint, indexed: s.fgColor.indexed }, palette);
  return fill ? { fill } : {};
}

export async function readXlsb(buffer: ArrayBuffer): Promise<WorkbookModel> {
  const book = XLSX.read(new Uint8Array(buffer), { type: 'array', cellStyles: true, cellNF: true, cellDates: false });
  const zip = await openZip(buffer);
  const targets = await readSheetTargets(zip, 'xlsb').catch(() => []);
  const palette = parseThemePalette(await readThemeXml(zip));

  const sheets: SheetModel[] = [];
  for (const [index, name] of book.SheetNames.entries()) {
    const ws = book.Sheets[name] as Record<string, unknown> | undefined;
    if (!ws) continue;
    const cells: Record<string, RawCell> = {};
    for (const [ref, value] of Object.entries(ws)) {
      if (ref.startsWith('!')) continue;
      const cell = value as SjsCell;
      const { r, c } = XLSX.utils.decode_cell(ref);
      const style = styleFrom(cell, palette);
      let kind: CellKind;
      let v: number | string | boolean;
      if (cell.t === 'z' || cell.v === undefined || cell.v === null || cell.v === '') {
        if (!style.fill) continue;
        kind = 's';
        v = '';
      } else if (cell.t === 'e') {
        kind = 'e';
        v = cell.w ?? '#ERROR';
      } else if (cell.t === 'n' || cell.t === 'd') {
        kind = 'n';
        v = Number(cell.v);
      } else if (cell.t === 'b') {
        kind = 'b';
        v = Boolean(cell.v);
      } else {
        kind = 's';
        v = String(cell.v);
      }
      const raw: RawCell = { r, c, kind, value: v, numFmt: cell.z ?? 'General', style };
      const note = cell.c?.map((x) => x.t ?? '').join('\n').trim();
      if (note) raw.note = note;
      cells[cellKey(r, c)] = raw;
    }
    const cols = (ws['!cols'] as { hidden?: boolean; wch?: number; width?: number }[] | undefined) ?? [];
    const rows = (ws['!rows'] as { hidden?: boolean }[] | undefined) ?? [];
    const colWidths: Record<number, number> = {};
    cols.forEach((col, i) => {
      const w = col?.wch ?? col?.width;
      if (w) colWidths[i] = w;
    });
    const target = targets.find((t) => t.name === name) ?? targets[index];
    sheets.push({
      name,
      index,
      cells,
      merges: ((ws['!merges'] as XLSX.Range[] | undefined) ?? []).map((m) => ({ s: { ...m.s }, e: { ...m.e } })),
      hiddenRows: rows.flatMap((row, i) => (row?.hidden ? [i] : [])),
      hiddenCols: cols.flatMap((col, i) => (col?.hidden ? [i] : [])),
      colWidths,
      images: target ? await readSheetImages(zip, target.path) : [],
      conditionalFormats: [],
    });
  }
  return { format: 'xlsb', sheets };
}
