'use client';
import type { FocusEvent, PointerEvent, ReactNode } from 'react';
import type { CommentsView, SheetId } from '@/lib/excel/view';
import { useComments } from './CommentsContext';
import styles from './Comments.module.css';

/**
 * Envuelve una tabla principal: al entrar el cursor (o el foco del teclado) abre el panel con los
 * comentarios de su hoja. No modifica la tabla.
 */
export function HoverTarget({ comments, label, children }: { comments: CommentsView[]; label: string; children: ReactNode }) {
  const { enter, leave, prefer } = useComments();
  const has = comments.length > 0;

  const sourceOf = (target: EventTarget | null): SheetId | undefined =>
    ((target as Element | null)?.closest?.('tr[data-source]') as HTMLElement | null)?.dataset.source as SheetId | undefined;

  const onEnter = (e: PointerEvent) => has && enter(comments, sourceOf(e.target));
  const onMove = (e: PointerEvent) => has && prefer(sourceOf(e.target));
  const onFocus = () => has && enter(comments);
  const onBlur = (e: FocusEvent) => {
    if (has && !e.currentTarget.contains(e.relatedTarget as Node | null)) leave();
  };

  return (
    <div
      className={styles.target}
      data-has-comments={has || undefined}
      role="region"
      aria-label={has ? `${label}. Tiene comentarios: se muestran al pasar el cursor o al enfocar la tabla.` : label}
      tabIndex={0}
      onPointerEnter={onEnter}
      onPointerMove={onMove}
      onPointerLeave={has ? leave : undefined}
      onFocus={onFocus}
      onBlur={onBlur}
    >
      {children}
    </div>
  );
}
