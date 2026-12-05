/// <reference lib="webworker" />
/**
 * Web Worker: procesa el Excel fuera del hilo principal para que la interfaz no se congele.
 * El archivo nunca sale del navegador: solo se recibe y se responde por postMessage.
 */
import { appError, messages } from '../errors';
import { processWorkbook } from '../excel/pipeline';
import type { DashboardModel } from '../excel/view';
import type { ParseRequest, ParseResponse } from './protocol';

declare const self: DedicatedWorkerGlobalScope;

const post = (msg: ParseResponse, transfer: Transferable[] = []) => self.postMessage(msg, transfer);

/** Buffers de imágenes para transferirlos sin copiarlos. */
function imageBuffers(model: DashboardModel): ArrayBuffer[] {
  const set = new Set<ArrayBuffer>();
  for (const s of Object.values(model.sheets)) for (const i of s.images) set.add(i.data.buffer as ArrayBuffer);
  return [...set];
}

self.onmessage = async (event: MessageEvent<ParseRequest>) => {
  const { buffer, fileName, format } = event.data;
  try {
    const result = await processWorkbook(buffer, fileName, format, (step) => post({ type: 'progress', step }));
    if (result.ok) post({ type: 'done', model: result.model }, imageBuffers(result.model));
    else post({ type: 'error', errors: result.errors });
  } catch (err) {
    console.error('[worker] Error inesperado', err);
    post({ type: 'error', errors: [appError('PARSE_FAILED', messages.parseFailed(), err)] });
  }
};
