'use client';
/**
 * Zoom del tablero.
 * El tablero siempre cabe completo en pantalla (100 %). Desde ahí:
 *  - la rueda del mouse acerca o aleja, anclada al punto bajo el cursor (no hace falta Ctrl);
 *  - con zoom, se arrastra para mover la vista;
 *  - Ctrl/⌘ + 0 restablece; Ctrl/⌘ + = / − cambian de 25 en 25 %.
 * La barra lateral y el panel de comentarios nunca se escalan ni reaccionan a la rueda.
 * Al cambiar de sección, el zoom vuelve a 100 %.
 */
import { usePathname } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';

export const ZOOM_MIN = 1;
export const ZOOM_MAX = 4;
export const ZOOM_STEP = 0.25;

export const clampZoom = (z: number): number => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(z * 100) / 100));

interface Anchor {
  x: number;
  y: number;
}

interface ZoomCtx {
  zoom: number;
  zoomTo: (next: number, anchor?: Anchor) => void;
  /** Multiplica el zoom actual (para la rueda). */
  zoomBy: (factor: number, anchor?: Anchor) => void;
  reset: () => void;
  /** El área que se escala y se desplaza. */
  setViewport: (el: HTMLElement | null) => void;
}

const Ctx = createContext<ZoomCtx | null>(null);

export function ZoomProvider({ children }: { children: ReactNode }) {
  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef(1);
  const viewport = useRef<HTMLElement | null>(null);
  const pending = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const pathname = usePathname();
  const [lastPath, setLastPath] = useState(pathname);

  // Cada sección empieza completa en pantalla.
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setZoom(1);
  }

  const setViewport = useCallback((el: HTMLElement | null) => {
    viewport.current = el;
  }, []);

  const zoomTo = useCallback((next: number, anchor?: Anchor) => {
    const el = viewport.current;
    const target = clampZoom(next);
    if (target === zoomRef.current) return;
    if (el) {
      const rect = el.getBoundingClientRect();
      const x = anchor ? anchor.x - rect.left : el.clientWidth / 2;
      const y = anchor ? anchor.y - rect.top : el.clientHeight / 2;
      pending.current = { px: (el.scrollLeft + x) / zoomRef.current, py: (el.scrollTop + y) / zoomRef.current, x, y };
    }
    zoomRef.current = target;
    setZoom(target);
  }, []);

  const zoomBy = useCallback((factor: number, anchor?: Anchor) => zoomTo(zoomRef.current * factor, anchor), [zoomTo]);
  const reset = useCallback(() => zoomTo(1), [zoomTo]);

  // Mantener bajo el cursor el mismo punto del tablero después de cambiar la escala.
  useLayoutEffect(() => {
    zoomRef.current = zoom;
    const el = viewport.current;
    const p = pending.current;
    if (!el || !p) return;
    el.scrollLeft = p.px * zoom - p.x;
    el.scrollTop = p.py * zoom - p.y;
    pending.current = null;
  }, [zoom]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (e.key === '0' || e.code === 'Numpad0') {
        e.preventDefault();
        zoomTo(1);
      } else if (e.key === '=' || e.key === '+' || e.code === 'NumpadAdd') {
        e.preventDefault();
        zoomTo(zoomRef.current + ZOOM_STEP);
      } else if (e.key === '-' || e.code === 'NumpadSubtract') {
        e.preventDefault();
        zoomTo(zoomRef.current - ZOOM_STEP);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomTo]);

  const value = useMemo(() => ({ zoom, zoomTo, zoomBy, reset, setViewport }), [zoom, zoomTo, zoomBy, reset, setViewport]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useZoom(): ZoomCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useZoom debe usarse dentro de <ZoomProvider>');
  return ctx;
}
