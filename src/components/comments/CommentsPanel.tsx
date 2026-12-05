'use client';
import { DataTable } from '@/components/table/DataTable';
import { useComments } from './CommentsContext';
import styles from './Comments.module.css';

/**
 * Panel lateral derecho, superpuesto (no mueve el contenido para que el cursor no "salte").
 * Muestra la tabla de comentarios con su formato original; si es larga, tiene scroll propio.
 */
export function CommentsPanel() {
  const { open, items, preferred, holdOpen, leave, close } = useComments();
  const ordered = preferred ? [...items].sort((a, b) => Number(b.sheetId === preferred) - Number(a.sheetId === preferred)) : items;
  const title = ordered.length === 1 ? ordered[0]!.sheetName : `${ordered.length} hojas`;

  return (
    <aside
      className={styles.panel}
      data-open={open || undefined}
      aria-hidden={!open}
      aria-label={open ? `Comentarios: ${title}` : undefined}
      inert={!open}
      onPointerEnter={holdOpen}
      onPointerLeave={leave}
    >
      <header className={styles.panelHeader}>
        <div>
          <p className="eyebrow">Comentarios</p>
          <p className={styles.panelTitle}>{title}</p>
        </div>
        <button type="button" className="icon-btn" onClick={close} aria-label="Cerrar comentarios (Esc)">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </header>
      <div className={styles.panelBody}>
        {ordered.map((c) => (
          <section key={c.sheetId} className={styles.block}>
            {ordered.length > 1 && <h3 className={styles.blockTitle}>{c.sheetName}</h3>}
            <DataTable table={c.table} label={`Comentarios de ${c.sheetName}`} fit />
          </section>
        ))}
      </div>
    </aside>
  );
}
