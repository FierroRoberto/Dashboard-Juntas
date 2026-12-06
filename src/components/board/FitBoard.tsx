'use client';
/**
 * Tablero sin scroll: acomoda las tarjetas de una sección en filas y escala el conjunto para que
 * quepa completo en el área visible (ver lib/layout/fit).
 *
 * 1. Medición: cada tarjeta se dibuja oculta a su tamaño natural (tablas a 100 %).
 * 2. Acomodo: se elige el reparto en filas con la escala más grande; las filas se estiran a lo ancho
 *    y se reparten el alto, de modo que las tarjetas quedan alineadas por los cuatro lados.
 * 3. Zoom: la rueda acerca o aleja sobre esa escala; con zoom, se arrastra para mover la vista.
 *
 * En pantallas angostas (≤ 900 px) no se escala: las tarjetas se apilan y la página se desplaza.
 */
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useZoom } from '@/components/zoom/ZoomContext';
import { bestLayout, type Size } from '@/lib/layout/fit';
import styles from './FitBoard.module.css';

export type BoardPhase = 'measure' | 'laid' | 'flow';

const PhaseCtx = createContext<BoardPhase>('flow');
/** Fase del tablero: las tarjetas eligen cómo dibujar sus tablas según la fase. */
export const useBoardPhase = () => useContext(PhaseCtx);

export interface BoardItem {
  key: string;
  node: ReactNode;
  /** Si la tarjeta puede crecer a lo alto (las capturas no: quedaría espacio vacío). */
  stretch?: boolean;
}

const GAP = 14;
/** Hasta cuánto puede crecer una fila (alto) o una tarjeta (ancho) respecto a su tamaño natural. */
const MAX_ROW_STRETCH = 1.8;
const MAX_CELL_STRETCH = 2.2;
/** Margen para que las sombras de las tarjetas no se corten en los bordes. */
const INSET = 3;
const NARROW = '(max-width: 900px)';

function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(NARROW);
    const on = () => setNarrow(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return narrow;
}

export function FitBoard({ items, label, maxScale, panelId, labelledBy }: { items: BoardItem[]; label: string; maxScale?: number; panelId?: string; labelledBy?: string }) {
  const { zoom, zoomBy, reset, setViewport } = useZoom();
  const narrow = useNarrow();
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const measureRefs = useRef<(HTMLDivElement | null)[]>([]);
  // Tamaños medidos, ligados a las tarjetas que se midieron: al cambiar de hoja no se reutilizan.
  const [measured, setMeasured] = useState<{ key: string; sizes: Size[] } | null>(null);
  const [area, setArea] = useState<Size>({ w: 0, h: 0 });
  const zoomRef = useRef(zoom);
  useLayoutEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  const itemsKey = items.map((i) => i.key).join('|');
  const sizes = measured && measured.key === itemsKey ? measured.sizes : null;
  const phase: BoardPhase = narrow ? 'flow' : sizes && sizes.length === items.length ? 'laid' : 'measure';

  const bindViewport = useCallback(
    (el: HTMLDivElement | null) => {
      viewportRef.current = el;
      setViewport(el);
    },
    [setViewport],
  );

  // Volver a medir cuando terminan de cargar las fuentes (si cambian las tarjetas, la clave ya no coincide).
  useEffect(() => {
    let alive = true;
    document.fonts?.ready.then(() => alive && setMeasured(null));
    return () => {
      alive = false;
    };
  }, []);

  useLayoutEffect(() => {
    if (phase !== 'measure') return;
    const els = measureRefs.current.slice(0, items.length);
    if (els.some((e) => !e)) return;
    setMeasured({ key: itemsKey, sizes: els.map((e) => ({ w: Math.ceil(e!.offsetWidth), h: Math.ceil(e!.offsetHeight) })) });
  }, [phase, items.length, itemsKey]);

  // Tamaño del área visible.
  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const read = () => setArea({ w: el.clientWidth, h: el.clientHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [narrow]);

  const layout = useMemo(() => {
    if (phase !== 'laid' || !sizes || area.w <= 0) return null;
    return bestLayout(sizes, area.w - INSET * 2, area.h - INSET * 2, maxScale ? { gap: GAP, maxScale } : { gap: GAP });
  }, [phase, sizes, area.w, area.h, maxScale]);

  // Rueda = zoom (sin Ctrl); con zoom, desplazamiento lateral del trackpad = mover.
  useEffect(() => {
    const el = viewportRef.current;
    if (!el || narrow) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (zoomRef.current > 1 && Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        el.scrollLeft += e.deltaX;
        return;
      }
      const lines = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
      zoomBy(Math.exp(-e.deltaY * lines * 0.0016), { x: e.clientX, y: e.clientY });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [narrow, zoomBy]);

  // Arrastrar para mover la vista cuando hay zoom. Un arrastre no cuenta como clic.
  const drag = useRef<{ id: number; x: number; y: number; sl: number; st: number; moved: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (narrow || zoomRef.current <= 1 || e.button !== 0) return;
    const el = viewportRef.current!;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, sl: el.scrollLeft, st: el.scrollTop, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    const el = viewportRef.current!;
    if (!d.moved) {
      d.moved = true;
      setDragging(true);
      el.setPointerCapture(e.pointerId);
    }
    el.scrollLeft = d.sl - dx;
    el.scrollTop = d.st - dy;
  };
  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.moved) return;
    setDragging(false);
    const el = viewportRef.current!;
    const stop = (ev: MouseEvent) => {
      ev.stopPropagation();
      ev.preventDefault();
    };
    el.addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => el.removeEventListener('click', stop, { capture: true }), 0);
  };

  const pct = Math.round(zoom * 100);

  return (
    <PhaseCtx.Provider value={phase}>
      <div className={styles.stage}>
        <div
          ref={bindViewport}
          className={styles.viewport}
          data-phase={phase}
          data-zoomed={zoom > 1 || undefined}
          data-dragging={dragging || undefined}
          id={panelId}
          role={panelId ? 'tabpanel' : 'region'}
          aria-label={labelledBy ? undefined : label}
          aria-labelledby={labelledBy}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          {phase === 'flow' && (
            <div className={styles.flow}>
              {items.map((it) => (
                <div key={it.key} className={styles.flowItem}>
                  {it.node}
                </div>
              ))}
            </div>
          )}

          {phase === 'measure' && (
            <div className={styles.measure} aria-hidden="true" inert>
              {items.map((it, i) => (
                <div
                  key={it.key}
                  ref={(el) => {
                    measureRefs.current[i] = el;
                  }}
                  className={styles.measureItem}
                >
                  {it.node}
                </div>
              ))}
            </div>
          )}

          {phase === 'laid' && layout && sizes && (
            <div className={styles.sizer} style={{ width: area.w * zoom, height: area.h * zoom }}>
              <div
                className={styles.board}
                data-testid="board"
                style={
                  {
                    width: (area.w - INSET * 2) / layout.scale,
                    height: (area.h - INSET * 2) / layout.scale,
                    left: INSET * zoom,
                    top: INSET * zoom,
                    transform: `scale(${layout.scale * zoom})`,
                    '--gap': `${GAP}px`,
                    // Escala en pantalla: los bordes de interacción la usan para medir siempre lo mismo.
                    '--s': layout.scale * zoom,
                  } as CSSProperties
                }
                data-scale={layout.scale.toFixed(3)}
              >
                {layout.rows.map((row, ri) => {
                  const h = layout.rowH[ri]!;
                  const grows = row.every((i) => items[i]!.stretch !== false);
                  // Una fila con una sola tarjeta llena el ancho completo; con varias, cada una crece en proporción.
                  const lone = row.length === 1;
                  return (
                    <div key={row.join('-')} className={styles.row} style={{ flex: `${grows ? h : 0} 1 ${h}px`, maxHeight: grows ? h * MAX_ROW_STRETCH : h }}>
                      {row.map((i) => {
                        const w = sizes[i]!.w;
                        const order = layout.rows.slice(0, ri).reduce((a, r) => a + r.length, 0) + row.indexOf(i);
                        return (
                          <div key={items[i]!.key} className={styles.cell} style={{ flex: `${w} 1 ${w}px`, maxWidth: lone ? undefined : w * MAX_CELL_STRETCH, '--i': order } as CSSProperties}>
                            {items[i]!.node}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {phase !== 'flow' && (
          <button type="button" className={styles.zoomChip} data-visible={zoom > 1 || undefined} onClick={reset} tabIndex={zoom > 1 ? 0 : -1} aria-hidden={zoom <= 1}>
            <span className={styles.zoomPct}>{pct} %</span>
            <span className={styles.zoomSep} aria-hidden="true" />
            Ver completo
          </button>
        )}
      </div>
    </PhaseCtx.Provider>
  );
}
