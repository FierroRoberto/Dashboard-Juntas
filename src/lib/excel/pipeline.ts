/**
 * Proceso completo: leer → validar → construir. Lo usa el Web Worker (y las pruebas).
 */
import { appError, isAppError, messages, type AppError } from '../errors';
import { buildDashboard } from './dashboard';
import type { WorkbookFormat } from './model';
import { readWorkbook } from './readers';
import { validateWorkbook } from './validate';
import type { DashboardModel } from './view';

export type Step = 'reading' | 'validating' | 'building';

export type PipelineResult = { ok: true; model: DashboardModel } | { ok: false; errors: AppError[] };

export async function processWorkbook(buffer: ArrayBuffer, fileName: string, format: WorkbookFormat, onStep: (s: Step) => void = () => {}): Promise<PipelineResult> {
  onStep('reading');
  let wb;
  try {
    wb = await readWorkbook(buffer, format);
  } catch (err) {
    console.error('[lectura] No se pudo leer el libro', err);
    return { ok: false, errors: [appError('CORRUPT', messages.corrupt(), err)] };
  }

  onStep('validating');
  const result = validateWorkbook(wb);
  if (!result.ok) {
    for (const e of result.errors) console.error(`[validación] ${e.code}: ${e.message}`, e.detail ?? '');
    return result;
  }

  onStep('building');
  try {
    return { ok: true, model: buildDashboard(result.matches, fileName, format) };
  } catch (err) {
    console.error('[construcción] Error al preparar los tableros', err);
    return { ok: false, errors: [isAppError(err) ? err : appError('PARSE_FAILED', messages.parseFailed(), err)] };
  }
}
