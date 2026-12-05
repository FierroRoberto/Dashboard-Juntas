'use client';
import type { ReactNode } from 'react';
import { HoverTarget } from '@/components/comments/HoverTarget';
import { DataTable } from '@/components/table/DataTable';
import { SPEC_BY_ID } from '@/lib/excel/manifest';
import type { CommentsView, ImageView, SheetView, TableView, UnifiedView } from '@/lib/excel/view';
import { useDashboard } from '@/state/store';
import styles from './Sections.module.css';

const AREA: Record<string, string> = { ventas: 'Ventas', operaciones: 'Operaciones', tablero: 'Tablero general' };
const ZONE: Record<string, string> = { norte: 'Zona Norte', centro: 'Zona Centro', general: 'General' };

function CommentsChip({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span className={styles.chip} title="Pasa el cursor sobre la tabla para ver los comentarios">
      <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
      </svg>
      Comentarios al pasar el cursor
    </span>
  );
}

function Images({ images, label }: { images: ImageView[]; label: string }) {
  const { state } = useDashboard();
  return (
    <div className={styles.images}>
      {images.map((img, i) => {
        const src = state.imageUrls[img.hash];
        if (!src) return null;
        return (
          <figure key={img.id} className={styles.figure}>
            {/* eslint-disable-next-line @next/next/no-img-element -- imagen blob: local, sin optimizador */}
            <img src={src} alt={`${label}: captura ${i + 1} de ${images.length}`} width={img.width} height={img.height} loading="lazy" decoding="async" />
          </figure>
        );
      })}
    </div>
  );
}

function Card({ eyebrow, title, meta, chip, id, bare, children }: { eyebrow: string; title: string; meta?: string; chip?: ReactNode; id: string; bare?: boolean; children: ReactNode }) {
  if (bare)
    return (
      <section className={`card ${styles.card}`} aria-label={title}>
        {meta && <p className={`${styles.meta} ${styles.bareMeta}`}>{meta}</p>}
        <div className={styles.body}>{children}</div>
      </section>
    );
  return (
    <section className={`card ${styles.card}`} aria-labelledby={`${id}-title`}>
      <header className={styles.cardHeader}>
        <div>
          <p className="sr-only">{eyebrow}</p>
          <h2 className={styles.cardTitle} id={`${id}-title`}>
            {title}
          </h2>
          {meta && <p className={styles.meta}>{meta}</p>}
        </div>
        {chip}
      </header>
      <div className={styles.body}>{children}</div>
    </section>
  );
}

function Tables({ tables, images, comments, label }: { tables: TableView[]; images: ImageView[]; comments: CommentsView[]; label: string }) {
  return (
    <>
      {tables.map((t, i) => (
        <HoverTarget key={t.id} comments={comments} label={tables.length > 1 ? `${label}, tabla ${i + 1}` : label}>
          <DataTable table={t} label={label} />
        </HoverTarget>
      ))}
      {images.length > 0 && (
        <HoverTarget comments={comments} label={`${label}, capturas`}>
          <Images images={images} label={label} />
        </HoverTarget>
      )}
      {!tables.length && !images.length && <p className={styles.empty}>Esta hoja no tiene tablas visibles.</p>}
    </>
  );
}

/** Una hoja como dashboard independiente (Inicio y vistas por zona). */
export function SheetSection({ view, bare = false }: { view: SheetView; bare?: boolean }) {
  const spec = SPEC_BY_ID[view.id];
  const comments = view.comments ? [view.comments] : [];
  const eyebrow = view.zone === 'general' ? AREA[view.area]! : `${AREA[view.area]} · ${ZONE[view.zone]}`;
  return (
    <Card id={view.id} bare={bare} eyebrow={eyebrow} title={spec.displayName} meta={view.name !== spec.displayName ? `Hoja “${view.name}”` : undefined} chip={<CommentsChip count={comments.length} />}>
      <Tables tables={view.tables} images={view.images} comments={comments} label={view.name} />
    </Card>
  );
}

/** Una métrica con Norte y Centro unificados (vistas Ventas y Operaciones). */
export function UnifiedSection({ view }: { view: UnifiedView }) {
  const { state } = useDashboard();
  const names = view.sources.map((s) => state.model?.sheets[s].name ?? SPEC_BY_ID[s].displayName);
  return (
    <Card id={`u-${view.metric}`} eyebrow={`${AREA[view.area]} · Norte y Centro`} title={view.title} meta={`Hojas: ${names.join(' · ')}`} chip={<CommentsChip count={view.comments.length} />}>
      <Tables tables={view.tables} images={view.images} comments={view.comments} label={view.title} />
    </Card>
  );
}

export function PageHeader({ eyebrow, title, soft }: { eyebrow: string; title: string; soft?: string }) {
  return (
    <header className={styles.pageHeader}>
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="display">
        {title}
        {soft && <span className="soft"> {soft}</span>}
      </h1>
    </header>
  );
}

export function Stack({ children }: { children: ReactNode }) {
  return <div className={styles.stack}>{children}</div>;
}
