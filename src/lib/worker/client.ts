/**
 * Cliente del Worker: valida el archivo, lo lee en memoria y lo manda a procesar.
 * El Worker se crea por archivo y se termina al acabar (no quedan recursos colgados).
 */
import { appError, messages, type AppError } from '../errors';
import type { Step } from '../excel/pipeline';
import { validateFile } from '../excel/validate';
import type { DashboardModel } from '../excel/view';
import type { ParseRequest, ParseResponse } from './protocol';

export type ParseOutcome = { ok: true; model: DashboardModel } | { ok: false; errors: AppError[] };

export async function parseFile(file: File, onStep: (s: Step) => void = () => {}): Promise<ParseOutcome> {
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const check = validateFile(file.name, file.size, head);
  if ('error' in check) {
    console.error(`[archivo] ${check.error.code}: ${check.error.message}`, check.error.detail ?? '');
    return { ok: false, errors: [check.error] };
  }

  const buffer = await file.arrayBuffer();
  const worker = new Worker(new URL('./parse.worker.ts', import.meta.url), { type: 'module' });
  try {
    return await new Promise<ParseOutcome>((resolve) => {
      worker.onmessage = (e: MessageEvent<ParseResponse>) => {
        const msg = e.data;
        if (msg.type === 'progress') onStep(msg.step);
        else if (msg.type === 'done') resolve({ ok: true, model: msg.model });
        else resolve({ ok: false, errors: msg.errors });
      };
      worker.onerror = (e) => {
        console.error('[worker] Falló el procesamiento', e.message);
        resolve({ ok: false, errors: [appError('PARSE_FAILED', messages.parseFailed(), e.message)] });
      };
      const req: ParseRequest = { type: 'parse', buffer, fileName: file.name, format: check.format };
      worker.postMessage(req, [buffer]);
    });
  } finally {
    worker.terminate();
  }
}
