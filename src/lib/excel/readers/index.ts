import type { WorkbookFormat, WorkbookModel } from '../model';
import { readXlsb } from './xlsb';
import { readXlsx } from './xlsx';

/** Lee el libro según su formato y devuelve el modelo neutral. */
export function readWorkbook(buffer: ArrayBuffer, format: WorkbookFormat): Promise<WorkbookModel> {
  return format === 'xlsb' ? readXlsb(buffer) : readXlsx(buffer);
}
