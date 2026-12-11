/**
 * Validación en dos momentos:
 *  1) del archivo (antes de leerlo): extensión, tamaño y firma;
 *  2) del libro (ya leído): las 17 hojas y la tabla principal de cada una.
 * La tabla de comentarios NO se valida: si falta, la hoja simplemente no tiene panel.
 */
import { appError, MAX_FILE_MB, messages, type AppError } from '../errors';
import { detectBlocks, rowLabels, visibility } from './blocks';
import { labelMatches, nameMatches, SHEETS, type SheetSpec } from './manifest';
import type { SheetModel, WorkbookFormat, WorkbookModel } from './model';
import type { SheetId } from './view';

export function formatFromName(fileName: string): WorkbookFormat | undefined {
  const ext = fileName.toLowerCase().split('.').pop();
  return ext === 'xlsx' || ext === 'xlsb' ? ext : undefined;
}

/** Valida nombre, tamaño y primeros bytes. Devuelve el formato o un error. */
export function validateFile(fileName: string, size: number, head: Uint8Array): { format: WorkbookFormat } | { error: AppError } {
  const format = formatFromName(fileName);
  if (!format) return { error: appError('BAD_EXTENSION', messages.badExtension(), `nombre: ${fileName}`) };
  if (size === 0) return { error: appError('EMPTY_FILE', messages.emptyFile()) };
  const mb = size / (1024 * 1024);
  if (mb > MAX_FILE_MB) return { error: appError('FILE_TOO_LARGE', messages.tooLarge(mb), `${size} bytes`) };
  // OLE/CFB (D0 CF 11 E0): así guarda Excel los libros cifrados con contraseña.
  if (head[0] === 0xd0 && head[1] === 0xcf && head[2] === 0x11 && head[3] === 0xe0)
    return { error: appError('ENCRYPTED', messages.encrypted(), 'firma CFB') };
  if (!(head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04))
    return { error: appError('NOT_EXCEL', messages.notExcel(), `firma: ${[...head.slice(0, 4)].map((b) => b.toString(16)).join(' ')}`) };
  return { format };
}

/**
 * ¿Alguna fila visible de alguna tabla principal contiene todas las anclas? Las columnas ocultas
 * cuentan: en el Tablero de Noviembre vienen ocultas todas las columnas «Meta» y la tabla sigue ahí
 * (al dibujarse se ocultan igual que en Excel).
 */
export function hasMainTable(sheet: SheetModel, anchors: string[]): boolean {
  const { rowVisible } = visibility(sheet);
  for (const block of detectBlocks(sheet)) {
    if (block.kind !== 'main') continue;
    for (let r = block.range.s.r; r <= block.range.e.r; r++) {
      if (!rowVisible(r)) continue;
      const labels = [...rowLabels(sheet, block.range, r).values()];
      if (anchors.every((a) => labels.some((l) => labelMatches(l, a)))) return true;
    }
  }
  return false;
}

export function contentImages(sheet: SheetModel) {
  return sheet.images.filter((i) => !i.hyperlink);
}

function checkContent(sheet: SheetModel, spec: SheetSpec): AppError | undefined {
  if (spec.content === 'images') {
    return contentImages(sheet).length ? undefined : appError('MISSING_TABLE', messages.missingTdImages(spec.displayName), `hoja: ${sheet.name}`);
  }
  if (hasMainTable(sheet, spec.anchors)) return undefined;
  if (spec.id === 'tablero') return appError('MISSING_TABLE', messages.tableroNotFirst(sheet.name), `anclas: ${spec.anchors.join(', ')}`);
  return appError('MISSING_TABLE', messages.missingTable(spec.displayName), `hoja: ${sheet.name}; anclas: ${spec.anchors.join(', ')}`);
}

export type ValidationResult =
  | { ok: true; matches: Partial<Record<SheetId, SheetModel>> }
  | { ok: false; errors: AppError[] };

export function validateWorkbook(wb: WorkbookModel): ValidationResult {
  const errors: AppError[] = [];
  const matches: Partial<Record<SheetId, SheetModel>> = {};
  const [first, ...rest] = wb.sheets;

  if (!first) return { ok: false, errors: [appError('MISSING_SHEET', messages.missingTablero(), 'el libro no tiene hojas')] };
  // La primera hoja es siempre el Tablero General, se llame como se llame.
  matches.tablero = first;

  const used = new Set<SheetModel>();
  for (const spec of SHEETS) {
    if (spec.id === 'tablero') continue;
    const sheet = rest.find((s) => !used.has(s) && nameMatches(s.name, spec));
    if (!sheet) {
      if (spec.optional) continue; // RH: los archivos anteriores no la traen
      errors.push(appError('MISSING_SHEET', messages.missingSheet(spec.displayName), `hojas del archivo: ${wb.sheets.map((s) => s.name).join(' | ')}`));
      continue;
    }
    used.add(sheet);
    matches[spec.id] = sheet;
  }

  for (const spec of SHEETS) {
    const sheet = matches[spec.id];
    if (!sheet) continue;
    const err = checkContent(sheet, spec);
    if (err) errors.push(err);
  }

  return errors.length ? { ok: false, errors } : { ok: true, matches };
}
