/** Lector de .xlsx con ExcelJS: valores, formatos, estilos, combinadas, notas, ocultos y formato condicional. */
import ExcelJS from 'exceljs';
import { parseRange, parseSqref } from '../address';
import { cellKey, type CellKind, type CfBlock, type CfRule, type RawCell, type SheetModel, type WorkbookModel } from '../model';
import { parseThemePalette } from '../theme';
import { openZip, readSheetImages, readSheetTargets } from './package';
import { isEmptyStyle, toCellStyle, type ExcelLikeStyle } from './style';

const EXCEL_EPOCH_MS = Date.UTC(1899, 11, 30);

/** Fecha JS (UTC, como la entrega ExcelJS) → serial de Excel. */
export function dateToSerial(d: Date): number {
  return (d.getTime() - EXCEL_EPOCH_MS) / 86_400_000;
}

type Scalar = { kind: CellKind; value: number | string | boolean } | null;

function scalarFrom(v: unknown): Scalar {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return { kind: 'n', value: v };
  if (typeof v === 'string') return v === '' ? null : { kind: 's', value: v };
  if (typeof v === 'boolean') return { kind: 'b', value: v };
  if (v instanceof Date) return { kind: 'd', value: dateToSerial(v) };
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if ('error' in o) return { kind: 'e', value: String(o.error) };
    if ('richText' in o && Array.isArray(o.richText)) {
      const text = (o.richText as { text?: string }[]).map((t) => t.text ?? '').join('');
      return text === '' ? null : { kind: 's', value: text };
    }
    if ('formula' in o || 'sharedFormula' in o || 'result' in o) return scalarFrom(o.result);
    if ('text' in o) return scalarFrom(o.text); // hipervínculo
  }
  return null;
}

function noteText(note: unknown): string | undefined {
  if (!note) return undefined;
  if (typeof note === 'string') return note.trim() || undefined;
  const texts = (note as { texts?: { text?: string }[] }).texts;
  const t = texts?.map((x) => x.text ?? '').join('').trim();
  return t || undefined;
}

interface ExcelJsCf {
  ref?: string;
  rules?: { type?: string; operator?: string; formulae?: unknown[]; priority?: number; stopIfTrue?: boolean; style?: ExcelLikeStyle }[];
}

function readConditionalFormats(ws: ExcelJS.Worksheet, palette: string[]): CfBlock[] {
  const raw = (ws as unknown as { conditionalFormattings?: ExcelJsCf[] }).conditionalFormattings ?? [];
  const blocks: CfBlock[] = [];
  for (const cf of raw) {
    if (!cf.ref) continue; // reglas huérfanas de tablas dinámicas: sin rango, no aplican
    const rules: CfRule[] = [];
    for (const r of cf.rules ?? []) {
      if (r.type !== 'cellIs' && r.type !== 'expression') continue;
      rules.push({
        type: r.type,
        operator: r.operator,
        formulae: (r.formulae ?? []).map(String),
        priority: r.priority ?? Number.MAX_SAFE_INTEGER,
        stopIfTrue: r.stopIfTrue,
        style: toCellStyle(r.style, palette, true),
      });
    }
    if (rules.length) blocks.push({ ranges: parseSqref(cf.ref), rules });
  }
  return blocks;
}

export async function readXlsx(buffer: ArrayBuffer): Promise<WorkbookModel> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const zip = await openZip(buffer);
  const targets = await readSheetTargets(zip, 'xlsx');
  const themes = (wb as unknown as { _themes?: Record<string, string> })._themes;
  const palette = parseThemePalette(themes?.theme1);

  const sheets: SheetModel[] = [];
  // El orden del libro manda (workbook.xml); ExcelJS indexa por sheetId.
  const ordered = targets.length
    ? targets.map((t) => wb.getWorksheet(t.name)).filter((w): w is ExcelJS.Worksheet => Boolean(w))
    : wb.worksheets;
  let index = 0;
  for (const ws of ordered) {
    const cells: Record<string, RawCell> = {};
    ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        if (cell.type === ExcelJS.ValueType.Merge) return; // solo la celda principal de una combinada
        const scalar = scalarFrom(cell.value);
        const style = toCellStyle(cell.style as ExcelLikeStyle, palette);
        if (!scalar && isEmptyStyle(style)) return;
        const r = rowNumber - 1;
        const c = colNumber - 1;
        const raw: RawCell = {
          r,
          c,
          kind: scalar?.kind ?? 's',
          value: scalar?.value ?? '',
          numFmt: cell.numFmt || 'General',
          style,
        };
        const note = noteText(cell.note);
        if (note) raw.note = note;
        cells[cellKey(r, c)] = raw;
      });
    });

    const hiddenCols: number[] = [];
    const colWidths: Record<number, number> = {};
    for (let c = 1; c <= Math.max(ws.columnCount, ws.actualColumnCount); c++) {
      const col = ws.getColumn(c);
      if (col.hidden) hiddenCols.push(c - 1);
      if (col.width) colWidths[c - 1] = col.width;
    }
    const hiddenRows: number[] = [];
    for (let r = 1; r <= ws.rowCount; r++) if (ws.getRow(r).hidden) hiddenRows.push(r - 1);

    const merges = ((ws.model as { merges?: string[] }).merges ?? []).map(parseRange);
    const target = targets.find((t) => t.name === ws.name);

    sheets.push({
      name: ws.name,
      index,
      cells,
      merges,
      hiddenRows,
      hiddenCols,
      colWidths,
      images: target ? await readSheetImages(zip, target.path) : [],
      conditionalFormats: readConditionalFormats(ws, palette),
    });
    index++;
  }
  return { format: 'xlsx', sheets };
}
