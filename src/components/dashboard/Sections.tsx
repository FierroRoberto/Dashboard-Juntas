'use client';
import { useMemo, type MouseEvent, type ReactNode } from 'react';
import { useBoardPhase } from '@/components/board/FitBoard';
import { CommentTarget } from '@/components/comments/CommentTarget';
import { useComments } from '@/components/comments/CommentsContext';
import { DataTable } from '@/components/table/DataTable';
import { SPEC_BY_ID } from '@/lib/excel/manifest';
import { ventasConsolidadoRules } from '@/lib/excel/rules';
import type { CommentsView, ImageView, SheetView, TableView, UnifiedView } from '@/lib/excel/view';
import { useDashboard } from '@/state/store';
import styles from './Sections.module.css';

const AREA: Record<string, string> = { ventas: 'Ventas', operaciones: 'Operaciones', tablero: 'Tablero general' };
const ZONE: Record<string, string> = { norte: 'Zona Norte', centro: 'Zona Centro', general: 'General' };

const CHAT = (
  <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
  </svg>
);

/** Botón de la tarjeta: otra forma (accesible con teclado) de abrir los comentarios. */
function CommentsButton({ comments, title }: { comments: CommentsView[]; title: string }) {
  const { openAt } = useComments();
  if (!comments.length) return null;
  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    openAt(comments, { x: r.right - 8, y: r.bottom }, { trigger: e.currentTarget, owner: `btn-${title}` });
  };
  return (
    <button type="button" className={styles.chip} onClick={onClick} aria-label={`Ver comentarios de ${title}`} data-has-comments>
      {CHAT}
      Comentarios
    </button>
  );
}

function Images({ images, label }: { images: ImageView[]; label: string }) {
  const { state } = useDashboard();
  return (
    <div className={styles.images} data-count={images.length}>
      {images.map((img, i) => {
        const src = state.imageUrls[img.hash];
        if (!src) return null;
        return (
          <figure key={img.id} className={styles.figure}>
            {/* eslint-disable-next-line @next/next/no-img-element -- imagen blob: local, sin optimizador */}
            <img src={src} alt={`${label}: captura ${i + 1} de ${images.length}`} width={img.width} height={img.height} decoding="async" />
          </figure>
        );
      })}
    </div>
  );
}

function Card({ title, meta, chip, id, bare, eyebrow, large, children }: { eyebrow: string; title: string; meta?: string; chip?: ReactNode; id: string; bare?: boolean; large?: boolean; children: ReactNode }) {
  const phase = useBoardPhase();
  return (
    <section className={`card ${styles.card}`} data-phase={phase} data-large={large || undefined} aria-labelledby={bare ? undefined : `${id}-title`} aria-label={bare ? title : undefined}>
      {!bare && (
        <header className={styles.cardHeader}>
          <div className={styles.cardHeading}>
            <p className="sr-only">{eyebrow}</p>
            <h2 className={styles.cardTitle} id={`${id}-title`}>
              {title}
            </h2>
            {meta && <p className={styles.meta}>{meta}</p>}
          </div>
          {chip}
        </header>
      )}
      <div className={styles.body}>{children}</div>
    </section>
  );
}

function Tables({ tables, images, comments, label, missing }: { tables: TableView[]; images: ImageView[]; comments: CommentsView[]; label: string; missing?: boolean }) {
  const phase = useBoardPhase();
  const laid = phase === 'laid';
  return (
    <>
      {tables.map((t, i) => {
        // En el tablero, la última tabla de la tarjeta llena el espacio que sobra.
        const grow = laid && i === tables.length - 1 && !images.length;
        return (
          <CommentTarget key={t.id} comments={comments} label={tables.length > 1 ? `${label}, tabla ${i + 1}` : label} grow={grow}>
            <DataTable table={t} label={label} layout={laid ? 'fill' : 'natural'} grow={grow} />
          </CommentTarget>
        );
      })}
      {images.length > 0 && (
        <CommentTarget comments={comments} label={`${label}, capturas`} grow={laid}>
          <Images images={images} label={label} />
        </CommentTarget>
      )}
      {!tables.length && !images.length && <p className={styles.empty}>{missing ? 'Esta hoja no viene en este archivo.' : 'Esta hoja no tiene tablas visibles.'}</p>}
    </>
  );
}

/** Una hoja como tarjeta independiente (Inicio y vistas por zona). */
export function SheetSection({ view, bare = false }: { view: SheetView; bare?: boolean }) {
  const spec = SPEC_BY_ID[view.id];
  const comments = view.comments ? [view.comments] : [];
  const eyebrow = view.zone === 'general' ? AREA[view.area]! : `${AREA[view.area]} · ${ZONE[view.zone]}`;
  return (
    <Card id={view.id} bare={bare} large={view.id === 'tablero'} eyebrow={eyebrow} title={spec.displayName} meta={view.name !== spec.displayName ? `Hoja “${view.name}”` : undefined} chip={<CommentsButton comments={comments} title={spec.displayName} />}>
      <Tables tables={view.tables} images={view.images} comments={comments} label={view.name} missing={view.missing} />
    </Card>
  );
}

/** Una métrica con Norte y Centro unificados (vistas Ventas y Operaciones). */
export function UnifiedSection({ view }: { view: UnifiedView }) {
  const { state } = useDashboard();
  const names = view.sources.map((s) => state.model?.sheets[s].name ?? SPEC_BY_ID[s].displayName);
  // Reglas de presentación propias de Ventas consolidado (Cedis y Región en gris, Total en azul marino, moneda y columnas por métrica centradas).
  const tables = useMemo(() => (view.area === 'ventas' ? view.tables.map((t) => ventasConsolidadoRules(t, view.metric)) : view.tables), [view]);
  return (
    <Card id={`u-${view.metric}`} eyebrow={`${AREA[view.area]} · Norte y Centro`} title={view.title} meta={names.join(' · ')} chip={<CommentsButton comments={view.comments} title={view.title} />}>
      <Tables tables={tables} images={view.images} comments={view.comments} label={view.title} missing={view.missing} />
    </Card>
  );
}

export function PageHeader({ eyebrow, title, soft, tabs }: { eyebrow: string; title: string; soft?: string; tabs?: ReactNode }) {
  return (
    <header className={styles.pageHeader} data-tabs={tabs ? '' : undefined}>
      <div className={styles.pageHeading}>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className={styles.pageTitle}>
          {title}
          {soft && <span className={styles.pageSoft}> {soft}</span>}
        </h1>
      </div>
      {tabs && <div className={styles.pageTabs}>{tabs}</div>}
      <p className={styles.hints} aria-hidden="true">
        <span>
          <kbd>Rueda</kbd> acercar
        </span>
        <span>
          <kbd>Arrastrar</kbd> mover
        </span>
        <span>
          <kbd>Clic</kbd> en tabla: comentarios
        </span>
      </p>
    </header>
  );
}
