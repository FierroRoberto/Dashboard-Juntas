'use client';
import type { ReactNode } from 'react';
import { useZoom } from './ZoomContext';
import styles from './Zoom.module.css';

/** Contenedor con scroll propio; solo su contenido se escala. */
export function ZoomCanvas({ children }: { children: ReactNode }) {
  const { scale, canvasRef } = useZoom();
  return (
    <div ref={canvasRef} className={styles.canvas} id="contenido" tabIndex={-1}>
      <div className={styles.inner} style={{ zoom: scale }} data-testid="zoom-inner">
        {children}
      </div>
    </div>
  );
}

export function ZoomControl() {
  const { scale, zoomBy, reset } = useZoom();
  const pct = Math.round(scale * 100);
  return (
    <div className={styles.control} role="group" aria-label="Zoom del tablero">
      <button type="button" className="icon-btn" onClick={() => zoomBy(-0.1)} disabled={scale <= 0.5} aria-label="Alejar (Ctrl + −)">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M5 12h14" />
        </svg>
      </button>
      <button
        type="button"
        className={styles.pct}
        onClick={reset}
        aria-label={`Zoom ${pct} %. Restablecer a 100 % (Ctrl + 0)`}
        title="Restablecer a 100 % (Ctrl + 0)"
        data-active={pct !== 100 || undefined}
      >
        {pct} %
      </button>
      <button type="button" className="icon-btn" onClick={() => zoomBy(0.1)} disabled={scale >= 2} aria-label="Acercar (Ctrl + =)">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>
    </div>
  );
}
