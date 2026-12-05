import type { AppError } from '../errors';
import type { Step } from '../excel/pipeline';
import type { WorkbookFormat } from '../excel/model';
import type { DashboardModel } from '../excel/view';

export interface ParseRequest {
  type: 'parse';
  buffer: ArrayBuffer;
  fileName: string;
  format: WorkbookFormat;
}

export type ParseResponse =
  | { type: 'progress'; step: Step }
  | { type: 'done'; model: DashboardModel }
  | { type: 'error'; errors: AppError[] };
