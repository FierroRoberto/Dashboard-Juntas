'use client';
/**
 * Estado de la app: idle → loading → ready | error.
 * El modelo vive solo en memoria (nada en localStorage ni IndexedDB). Las URLs blob: de las
 * imágenes se crean al cargar y se liberan al cambiar de archivo o cerrar la página.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from 'react';
import type { AppError } from '@/lib/errors';
import type { Step } from '@/lib/excel/pipeline';
import type { DashboardModel } from '@/lib/excel/view';

export type Status = 'idle' | 'loading' | 'ready' | 'error';

export interface State {
  status: Status;
  step?: Step;
  fileName?: string;
  model?: DashboardModel;
  errors: AppError[];
  /** hash de imagen → URL blob: */
  imageUrls: Record<string, string>;
}

export type Action =
  | { type: 'start'; fileName: string }
  | { type: 'step'; step: Step }
  | { type: 'success'; model: DashboardModel; imageUrls: Record<string, string> }
  | { type: 'fail'; errors: AppError[] }
  | { type: 'reset' };

export const initialState: State = { status: 'idle', errors: [], imageUrls: {} };

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'start':
      return { status: 'loading', fileName: action.fileName, step: 'reading', errors: [], imageUrls: {} };
    case 'step':
      return state.status === 'loading' ? { ...state, step: action.step } : state;
    case 'success':
      return { status: 'ready', fileName: action.model.fileName, model: action.model, errors: [], imageUrls: action.imageUrls };
    case 'fail':
      return { status: 'error', fileName: state.fileName, errors: action.errors, imageUrls: {} };
    case 'reset':
      return initialState;
  }
}

/** Crea una URL blob: por imagen distinta (por hash). */
export function createImageUrls(model: DashboardModel): Record<string, string> {
  const urls: Record<string, string> = {};
  for (const sheet of Object.values(model.sheets))
    for (const img of sheet.images) urls[img.hash] ??= URL.createObjectURL(new Blob([img.data as BlobPart], { type: img.mime }));
  return urls;
}

export function revokeImageUrls(urls: Record<string, string>): void {
  for (const url of Object.values(urls)) URL.revokeObjectURL(url);
}

interface Ctx {
  state: State;
  /** Procesa un archivo. Devuelve true si quedó listo. */
  loadFile: (file: File) => Promise<boolean>;
  reset: () => void;
}

const DashboardContext = createContext<Ctx | null>(null);

export function DashboardProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const ticket = useRef(0);

  // Libera las URLs anteriores solo cuando cambian (nuevo archivo o reinicio). No se usa la limpieza
  // del efecto porque StrictMode la ejecuta en desarrollo y revocaría las URLs vigentes.
  const shownUrls = useRef<Record<string, string>>({});
  useEffect(() => {
    if (shownUrls.current !== state.imageUrls) revokeImageUrls(shownUrls.current);
    shownUrls.current = state.imageUrls;
  }, [state.imageUrls]);
  useEffect(() => {
    const onUnload = () => revokeImageUrls(shownUrls.current);
    window.addEventListener('pagehide', onUnload);
    return () => window.removeEventListener('pagehide', onUnload);
  }, []);

  const loadFile = useCallback(async (file: File) => {
    const mine = ++ticket.current;
    dispatch({ type: 'start', fileName: file.name });
    const { parseFile } = await import('@/lib/worker/client');
    const outcome = await parseFile(file, (step) => mine === ticket.current && dispatch({ type: 'step', step }));
    if (mine !== ticket.current) return false; // llegó otro archivo mientras tanto
    if (outcome.ok) {
      dispatch({ type: 'success', model: outcome.model, imageUrls: createImageUrls(outcome.model) });
      return true;
    }
    dispatch({ type: 'fail', errors: outcome.errors });
    return false;
  }, []);

  const reset = useCallback(() => {
    ticket.current++;
    dispatch({ type: 'reset' });
  }, []);

  const value = useMemo(() => ({ state, loadFile, reset }), [state, loadFile, reset]);
  return <DashboardContext.Provider value={value}>{children}</DashboardContext.Provider>;
}

export function useDashboard(): Ctx {
  const ctx = useContext(DashboardContext);
  if (!ctx) throw new Error('useDashboard debe usarse dentro de <DashboardProvider>');
  return ctx;
}
