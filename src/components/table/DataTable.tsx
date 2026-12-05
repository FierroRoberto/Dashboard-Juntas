'use client';
/**
 * Dibuja una tabla del Excel con un estilo único para todo el tablero:
 *  - misma tipografía y tamaño en todas las tablas (se ignora el tamaño de fuente del archivo);
 *  - colores de relleno y texto unificados por familia (ver lib/excel/palette);
 *  - cuadrícula uniforme (se ignoran los bordes del archivo).
 * Se conservan textos, negritas, cursivas, alineación, celdas combinadas y notas de celda.
 * No ordena, no filtra, no calcula.
 *
 * Modos:
 *  - natural: columnas con el ancho del Excel (se usa para medir y en pantallas angostas).
 *  - fill: llena el ancho de su tarjeta en la cuadrícula (y el alto, con `grow`); las columnas crecen en proporción.
 *  - fit: compacto para el panel de comentarios; ajusta el texto en varias líneas.
 */
import { memo, useCallback, useState, type CSSProperties, type FocusEvent, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { TONES, standardize } from '@/lib/excel/palette';
import type { TCell, TableView } from '@/lib/excel/view';
import styles from './DataTable.module.css';

export type TableLayout = 'natural' | 'fill' | 'fit';

function cellProps(c: TCell, layout: TableLayout): { style: CSSProperties; header: boolean } {
  const s = c.style;
  const std = standardize(s);
  const css: CSSProperties = {
    textAlign: s.hAlign ?? (c.numeric ? 'right' : 'left'),
    verticalAlign: s.vAlign ?? 'middle',
    whiteSpace: s.wrap || layout === 'fit' || c.text.includes('\n') ? 'pre-wrap' : 'nowrap',
  };
  if (std.fill) css.background = std.fill;
  if (std.color) css.color = std.color;
  if (s.bold) css.fontWeight = 700;
  if (s.italic) css.fontStyle = 'italic';
  if (s.underline) css.textDecoration = 'underline';
  const o = c.override;
  if (o?.fill) css.background = o.fill;
  if (o?.color) css.color = o.color;
  if (o?.hAlign) css.textAlign = o.hAlign;
  return { style: css, header: std.family === 'header' || o?.fill === TONES.header.fill };
}

interface Tip {
  text: string;
  x: number;
  y: number;
}

function DataTableImpl({ table, label, layout = 'natural', grow = false }: { table: TableView; label: string; layout?: TableLayout; grow?: boolean }) {
  const [tip, setTip] = useState<Tip | null>(null);
  const total = table.cols.reduce((a, b) => a + b, 0) || 1;
  // En «fill» las columnas parten de su ancho del Excel y el navegador reparte el espacio extra sin recortar cifras.
  const pct = layout === 'fit';

  const showTip = useCallback((el: HTMLElement, text: string) => {
    const r = el.getBoundingClientRect();
    setTip({ text, x: r.right, y: r.top });
  }, []);
  const hideTip = useCallback(() => setTip(null), []);

  return (
    <div className={styles.wrap} data-layout={layout} data-grow={grow || undefined}>
      {table.caption && <p className={styles.caption}>{table.caption}</p>}
      <div className={styles.frame}>
        <table className={styles.table} aria-label={table.caption ? `${label} · ${table.caption}` : label}>
          <colgroup>
            {table.cols.map((w, i) => (
              <col key={i} style={pct ? { width: `${((w / total) * 100).toFixed(3)}%` } : { width: w, minWidth: w }} />
            ))}
          </colgroup>
          <tbody>
            {table.rows.map((row, ri) => (
              <tr key={ri} data-source={row.source}>
                {row.cells.map((c, ci) => {
                  if (!c) return null;
                  const { style, header } = cellProps(c, layout);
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
                      style={style}
                      data-h={header || undefined}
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
