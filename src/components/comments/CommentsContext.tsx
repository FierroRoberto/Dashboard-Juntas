'use client';
/**
 * Control del panel de comentarios.
 * Se abre con un clic sobre una tabla principal (o Enter/Espacio con el teclado, o el botón
 * "Comentarios" de la tarjeta) y aparece junto al punto del clic. Se cierra con Esc, con su botón
 * o con un clic fuera. Si la hoja no tiene tabla de comentarios, el clic no hace nada.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { CommentsView, SheetId } from '@/lib/excel/view';

export interface Anchor {
  x: number;
  y: number;
}

interface PanelState {
  open: boolean;
  items: CommentsView[];
  preferred?: SheetId;
  anchor: Anchor;
  /** Identifica qué tabla abrió el panel (para alternar al volver a hacer clic). */
  owner?: string;
}

interface CommentsCtx extends PanelState {
  openAt: (items: CommentsView[], anchor: Anchor, opts?: { preferred?: SheetId; owner?: string; trigger?: HTMLElement | null }) => void;
  close: () => void;
}

const Ctx = createContext<CommentsCtx | null>(null);

export function CommentsProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PanelState>({ open: false, items: [], anchor: { x: 0, y: 0 } });
  const trigger = useRef<HTMLElement | null>(null);

  const close = useCallback(() => {
    setState((s) => (s.open ? { ...s, open: false } : s));
    const t = trigger.current;
    trigger.current = null;
    // Devolver el foco a la tabla que abrió el panel (solo si el foco quedó en el panel o en ninguna parte).
    if (t && (document.activeElement === document.body || document.activeElement?.closest('[data-comments-panel]'))) t.focus({ preventScroll: true });
  }, []);

  const openAt = useCallback<CommentsCtx['openAt']>((items, anchor, opts = {}) => {
    if (!items.length) return;
    trigger.current = opts.trigger ?? null;
    setState({ open: true, items, anchor, preferred: opts.preferred, owner: opts.owner });
  }, []);

  useEffect(() => {
    if (!state.open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element | null;
      // Un clic en otra tabla con comentarios la abre a ella (lo maneja la tabla); fuera de todo, cierra.
      if (t?.closest('[data-comments-panel]') || t?.closest('[data-has-comments]')) return;
      close();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown, true);
    };
  }, [state.open, close]);

  const value = useMemo(() => ({ ...state, openAt, close }), [state, openAt, close]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useComments(): CommentsCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useComments debe usarse dentro de <CommentsProvider>');
  return ctx;
}
