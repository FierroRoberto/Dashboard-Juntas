'use client';
/**
 * Control del panel de comentarios.
 * Abre al entrar a una tabla principal (con un breve retardo para no saltar al solo cruzarla),
 * se cierra al salir de la tabla y del panel (con un margen para poder pasar al panel y desplazarse en él),
 * y se cierra con Esc. Si la hoja no tiene tabla de comentarios, no pasa nada.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { CommentsView, SheetId } from '@/lib/excel/view';

export const OPEN_DELAY_MS = 120;
export const CLOSE_DELAY_MS = 200;

interface PanelState {
  open: boolean;
  items: CommentsView[];
  preferred?: SheetId;
}

interface CommentsCtx extends PanelState {
  enter: (items: CommentsView[], preferred?: SheetId) => void;
  leave: () => void;
  prefer: (sheet: SheetId | undefined) => void;
  holdOpen: () => void;
  close: () => void;
}

const Ctx = createContext<CommentsCtx | null>(null);

export function CommentsProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PanelState>({ open: false, items: [] });
  const openTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const isOpen = useRef(false);

  const clear = () => {
    clearTimeout(openTimer.current);
    clearTimeout(closeTimer.current);
  };

  const close = useCallback(() => {
    clear();
    isOpen.current = false;
    setState((s) => (s.open ? { ...s, open: false } : s));
  }, []);

  const enter = useCallback(
    (items: CommentsView[], preferred?: SheetId) => {
      clear();
      if (!items.length) {
        close();
        return;
      }
      if (isOpen.current) {
        setState({ open: true, items, preferred });
        return;
      }
      openTimer.current = setTimeout(() => {
        isOpen.current = true;
        setState({ open: true, items, preferred });
      }, OPEN_DELAY_MS);
    },
    [close],
  );

  const leave = useCallback(() => {
    clearTimeout(openTimer.current);
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(close, CLOSE_DELAY_MS);
  }, [close]);

  const holdOpen = useCallback(() => clearTimeout(closeTimer.current), []);

  const prefer = useCallback((sheet: SheetId | undefined) => {
    setState((s) => (s.preferred === sheet ? s : { ...s, preferred: sheet }));
  }, []);

  useEffect(() => {
    if (!state.open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.open, close]);

  useEffect(() => clear, []);

  const value = useMemo(() => ({ ...state, enter, leave, prefer, holdOpen, close }), [state, enter, leave, prefer, holdOpen, close]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useComments(): CommentsCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useComments debe usarse dentro de <CommentsProvider>');
  return ctx;
}
