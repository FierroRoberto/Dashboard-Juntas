'use client';
/**
 * Dibuja una tabla tal como viene del Excel: textos con su formato, rellenos, colores, negritas,
 * alineación, bordes, combinadas y notas de celda. No ordena, no filtra, no calcula.
 */
import { memo, useCallback, useState, type CSSProperties, type FocusEvent, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import type { TCell, TableView } from '@/lib/excel/view';
import styles from './DataTable.module.css';

function cellStyle(c: TCell, fit: boolean): CSSProperties {
  const s = c.style;
  const css: CSSProperties = {
    textAlign: s.hAlign ?? (c.numeric ? 'right' : 'left'),
    verticalAlign: s.vAlign ?? 'middle',
    whiteSpace: s.wrap || fit || c.text.includes('\n') ? 'pre-wrap' : 'nowrap',
  };
  if (s.fill) css.background = s.fill;
  if (s.color) css.color = s.color;
  if (s.bold) css.fontWeight = 700;
  if (s.italic) css.fontStyle = 'italic';
  if (s.underline) css.textDecoration = 'underline';
  if (s.fontSize && !fit) css.fontSize = `${(s.fontSize / 11).toFixed(3)}em`;
  if (s.border?.top) css.borderTop = s.border.top;
  if (s.border?.right) css.borderRight = s.border.right;
  if (s.border?.bottom) css.borderBottom = s.border.bottom;
  if (s.border?.left) css.borderLeft = s.border.left;
  return css;
}

interface Tip {
  text: string;
  x: number;
  y: number;
}

function DataTableImpl({ table, label, fit = false }: { table: TableView; label: string; fit?: boolean }) {
  const [tip, setTip] = useState<Tip | null>(null);
  const total = table.cols.reduce((a, b) => a + b, 0) || 1;

  const showTip = useCallback((el: HTMLElement, text: string) => {
    const r = el.getBoundingClientRect();
    setTip({ text, x: r.right, y: r.top });
  }, []);
  const hideTip = useCallback(() => setTip(null), []);

  return (
    <div className={styles.wrap} data-fit={fit || undefined}>
      {table.caption && <p className={styles.caption}>{table.caption}</p>}
      <div className={styles.scroll}>
        <table className={styles.table} aria-label={table.caption ? `${label} · ${table.caption}` : label}>
          <colgroup>
            {table.cols.map((w, i) => (
              <col key={i} style={fit ? { width: `${((w / total) * 100).toFixed(2)}%` } : { width: w, minWidth: w }} />
            ))}
          </colgroup>
          <tbody>
            {table.rows.map((row, ri) => (
              <tr key={ri} data-source={row.source}>
                {row.cells.map((c, ci) => {
                  if (!c) return null;
                  const noteHandlers = c.note
                    ? {
                        tabIndex: 0,
                        'aria-description': `Nota: ${c.note}`,
                        onPointerEnter: (e: PointerEvent<HTMLTableCellElement>) => showTip(e.currentTarget, c.note!),
                        onPointerLeave: hideTip,
                        onFocus: (e: FocusEvent<HTMLTableCellElement>) => showTip(e.currentTarget, c.note!),
                        onBlur: hideTip,
                      }
                    : {};
                  return (
                    <td
                      key={ci}
                      rowSpan={c.rowSpan > 1 ? c.rowSpan : undefined}
                      colSpan={c.colSpan > 1 ? c.colSpan : undefined}
                      style={cellStyle(c, fit)}
                      className={c.note ? styles.hasNote : undefined}
                      {...noteHandlers}
                    >
                      {c.text}
                      {c.subText && <span className={styles.sub}>{c.subText}</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {tip &&
        createPortal(
          <div className={styles.tip} role="tooltip" style={{ left: Math.min(tip.x + 8, window.innerWidth - 336), top: Math.max(8, tip.y - 6) }}>
            <span className={styles.tipLabel}>Nota</span>
            {tip.text}
          </div>,
          document.body,
        )}
    </div>
  );
}

export const DataTable = memo(DataTableImpl);
