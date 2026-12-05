'use client';
/**
 * Zoom del dashboard completo.
 *  - Ctrl/⌘ + rueda (y pellizco en trackpad, que el navegador envía como rueda + Ctrl): acercar/alejar anclado al cursor.
 *  - La rueda sola desplaza la página con normalidad.
 *  - Ctrl/⌘ + 0 restablece; Ctrl/⌘ + = / − cambian de 10 en 10 %.
 * Se usa la propiedad CSS `zoom` sobre el lienzo: el contenido se reacomoda, el texto sigue nítido
 * y el scroll queda correcto. La barra lateral queda fuera del lienzo y nunca se escala.
 * Los atajos de teclado no se animan (se usan muchas veces).
 */
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';

export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 2;
export const ZOOM_STEP = 0.1;

export const clampZoom = (z: number): number => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(z * 100) / 100));

interface ZoomCtx {
  scale: number;
  zoomTo: (next: number, anchor?: { x: number; y: number }) => void;
  zoomBy: (delta: number) => void;
  reset: () => void;
  canvasRef: RefObject<HTMLDivElement | null>;
}

const Ctx = createContext<ZoomCtx | null>(null);

export function ZoomProvider({ children }: { children: ReactNode }) {
  const [scale, setScale] = useState(1);
  const scaleRef = useRef(1);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const pending = useRef<{ px: number; py: number; x: number; y: number } | null>(null);

  const zoomTo = useCallback((next: number, anchor?: { x: number; y: number }) => {
    const el = canvasRef.current;
    const target = clampZoom(next);
    if (target === scaleRef.current) return;
    if (el) {
      const rect = el.getBoundingClientRect();
      const x = anchor ? anchor.x - rect.left : el.clientWidth / 2;
      const y = anchor ? anchor.y - rect.top : el.clientHeight / 2;
      pending.current = { px: (el.scrollLeft + x) / scaleRef.current, py: (el.scrollTop + y) / scaleRef.current, x, y };
    }
    scaleRef.current = target;
    setScale(target);
  }, []);

  const zoomBy = useCallback((delta: number) => zoomTo(scaleRef.current + delta), [zoomTo]);
  const reset = useCallback(() => zoomTo(1), [zoomTo]);

  // Mantener bajo el cursor el mismo punto del contenido después de cambiar la escala.
  useLayoutEffect(() => {
    const el = canvasRef.current;
    const p = pending.current;
    if (!el || !p) return;
    el.scrollLeft = p.px * scale - p.x;
    el.scrollTop = p.py * scale - p.y;
    pending.current = null;
  }, [scale]);

  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return; // rueda sola = scroll normal
      e.preventDefault(); // evita el zoom del navegador (que también escalaría la barra lateral)
      const lines = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
      const factor = Math.exp(-e.deltaY * lines * 0.0015);
      zoomTo(scaleRef.current * factor, { x: e.clientX, y: e.clientY });
    };
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (e.key === '0' || e.code === 'Numpad0') {
        e.preventDefault();
        zoomTo(1);
      } else if (e.key === '=' || e.key === '+' || e.code === 'NumpadAdd') {
        e.preventDefault();
        zoomTo(scaleRef.current + ZOOM_STEP);
      } else if (e.key === '-' || e.code === 'NumpadSubtract') {
        e.preventDefault();
        zoomTo(scaleRef.current - ZOOM_STEP);
      }
    };
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
    };
  }, [zoomTo]);

  const value = useMemo(() => ({ scale, zoomTo, zoomBy, reset, canvasRef }), [scale, zoomTo, zoomBy, reset]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useZoom(): ZoomCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useZoom debe usarse dentro de <ZoomProvider>');
  return ctx;
}
