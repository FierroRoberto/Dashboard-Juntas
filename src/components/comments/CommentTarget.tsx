'use client';
import { useId, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import type { CommentsView, SheetId } from '@/lib/excel/view';
import { useComments } from './CommentsContext';
import styles from './Comments.module.css';

const sourceOf = (target: EventTarget | null): SheetId | undefined =>
  ((target as Element | null)?.closest?.('tr[data-source]') as HTMLElement | null)?.dataset.source as SheetId | undefined;

/**
 * Envuelve una tabla principal: un clic (o Enter/Espacio) abre el panel con los comentarios de su
 * hoja junto al punto del clic. Un segundo clic en la misma tabla lo cierra. No modifica la tabla.
 */
export function CommentTarget({ comments, label, grow = false, children }: { comments: CommentsView[]; label: string; grow?: boolean; children: ReactNode }) {
  const { open, owner, openAt, close } = useComments();
  const id = useId();
  const has = comments.length > 0;
  const mine = open && owner === id;

  const toggle = (anchor: { x: number; y: number }, el: HTMLElement, preferred?: SheetId) => {
    if (mine) close();
    else openAt(comments, anchor, { preferred, owner: id, trigger: el });
  };

  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    if (!has) return;
    toggle({ x: e.clientX, y: e.clientY }, e.currentTarget, sourceOf(e.target));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!has || e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    const r = e.currentTarget.getBoundingClientRect();
    toggle({ x: r.left + Math.min(r.width, 320) / 2, y: r.top + 24 }, e.currentTarget);
  };

  return (
    <div
      className={styles.target}
      data-has-comments={has || undefined}
      data-open={mine || undefined}
      data-grow={grow || undefined}
      role="region"
      aria-label={has ? `${label}. Tiene comentarios: clic, Enter o Espacio para verlos.` : label}
      tabIndex={has ? 0 : undefined}
      onClick={onClick}
      onKeyDown={onKeyDown}
    >
      {children}
    </div>
  );
}
