'use client';
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { DataTable } from '@/components/table/DataTable';
import { useComments } from './CommentsContext';
import styles from './Comments.module.css';

const MARGIN = 12;
const OFFSET = 14;

/**
 * Panel flotante de comentarios, junto al punto del clic.
 * Se eligió un panel flotante (no un modal): deja ver la tabla y sus comentarios a la vez, no
 * oscurece el tablero y se cierra con un clic fuera. Es ancho y bajo para que la tabla de
 * comentarios quepa en pocas líneas; si es muy larga, tiene desplazamiento propio.
 */
export function CommentsPanel() {
  const { open, items, preferred, anchor, close } = useComments();
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; origin: string } | null>(null);
  const ordered = preferred ? [...items].sort((a, b) => Number(b.sheetId === preferred) - Number(a.sheetId === preferred)) : items;
  const title = ordered.length === 1 ? ordered[0]!.sheetName : ordered.map((c) => c.sheetName).join(' · ');

  // Colocar al lado del clic: a la derecha si cabe, si no a la izquierda; siempre dentro de la pantalla.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!open || !el) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const right = anchor.x + OFFSET + w <= vw - MARGIN;
    let left = right ? anchor.x + OFFSET : anchor.x - OFFSET - w;
    left = Math.max(MARGIN, Math.min(left, vw - MARGIN - w));
    const top = Math.max(MARGIN, Math.min(anchor.y - 28, vh - MARGIN - h));
    const ox = Math.max(0, Math.min(w, anchor.x - left));
    const oy = Math.max(0, Math.min(h, anchor.y - top));
    setPos({ left, top, origin: `${ox}px ${oy}px` });
    el.focus({ preventScroll: true });
  }, [open, anchor, items]);

  const style: CSSProperties | undefined = pos ? { left: pos.left, top: pos.top, transformOrigin: pos.origin } : undefined;

  return (
    <div
      ref={ref}
      className={styles.panel}
      data-comments-panel
      data-open={(open && pos) || undefined}
      role="dialog"
      aria-modal="false"
      aria-hidden={!open}
      aria-label={open ? `Comentarios: ${title}` : undefined}
      inert={!open}
      tabIndex={-1}
      style={style}
    >
      <header className={styles.panelHeader}>
        <span className={styles.panelIcon} aria-hidden="true">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
          </svg>
        </span>
        <div className={styles.panelHeading}>
          <p className={styles.panelEyebrow}>Comentarios</p>
          <p className={styles.panelTitle}>{title}</p>
        </div>
        <button type="button" className={styles.close} onClick={close} aria-label="Cerrar comentarios (Esc)">
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </header>
      <div className={styles.panelBody}>
        {ordered.map((c) => (
          <section key={c.sheetId} className={styles.block}>
            {ordered.length > 1 && <h3 className={styles.blockTitle}>{c.sheetName}</h3>}
            <DataTable table={c.table} label={`Comentarios de ${c.sheetName}`} layout="fit" />
          </section>
        ))}
      </div>
    </div>
  );
}
