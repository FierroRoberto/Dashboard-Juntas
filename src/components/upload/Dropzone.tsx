'use client';
import { useCallback, useId, useRef, useState, type DragEvent } from 'react';
import { MAX_FILE_MB } from '@/lib/errors';
import type { Step } from '@/lib/excel/pipeline';
import { useDashboard } from '@/state/store';
import styles from './Dropzone.module.css';

const STEPS: { id: Step; label: string }[] = [
  { id: 'reading', label: 'Leyendo el archivo' },
  { id: 'validating', label: 'Validando las 17 hojas' },
  { id: 'building', label: 'Preparando los tableros' },
];

export function Dropzone({ onReady }: { onReady: () => void }) {
  const { state, loadFile, reset } = useDashboard();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const hintId = useId();

  const handle = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      if (await loadFile(file)) onReady();
    },
    [loadFile, onReady],
  );

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    void handle(e.dataTransfer.files[0]);
  };

  const pick = () => {
    if (inputRef.current) inputRef.current.value = '';
    inputRef.current?.click();
  };

  const input = (
    <input
      ref={inputRef}
      type="file"
      accept=".xlsx,.xlsb,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel.sheet.binary.macroEnabled.12"
      className="sr-only"
      tabIndex={-1}
      aria-hidden="true"
      onChange={(e) => void handle(e.target.files?.[0])}
    />
  );

  if (state.status === 'loading') {
    const current = STEPS.findIndex((s) => s.id === state.step);
    return (
      <div className={`card ${styles.zone} ${styles.busy}`} role="status" aria-live="polite">
        <div className={styles.spinner} aria-hidden="true" />
        <p className={styles.title}>Procesando {state.fileName}</p>
        <ol className={styles.steps}>
          {STEPS.map((s, i) => (
            <li key={s.id} data-state={i < current ? 'done' : i === current ? 'active' : 'todo'}>
              <span className={styles.bullet} aria-hidden="true" />
              {s.label}
            </li>
          ))}
        </ol>
      </div>
    );
  }

  if (state.status === 'error') {
    const [first, ...rest] = state.errors;
    return (
      <div className={`card ${styles.zone} ${styles.error}`} role="alert">
        <span className={styles.errorIcon} aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7.5v5.5M12 16.5h.01" />
          </svg>
        </span>
        <p className={styles.title}>No pudimos abrir {state.fileName ? `“${state.fileName}”` : 'el archivo'}</p>
        <p className={styles.errorMsg}>{first?.message}</p>
        {rest.length > 0 && (
          <details className={styles.more}>
            <summary>
              {rest.length === 1 ? 'Hay 1 problema más' : `Hay ${rest.length} problemas más`}
            </summary>
            <ul>
              {rest.map((e, i) => (
                <li key={i}>{e.message}</li>
              ))}
            </ul>
          </details>
        )}
        <div className={styles.actions}>
          <button type="button" className="btn btn-primary" onClick={pick}>
            Elegir otro archivo
          </button>
          <button type="button" className="btn" onClick={reset}>
            Cancelar
          </button>
        </div>
        {input}
      </div>
    );
  }

  return (
    <div
      className={`card ${styles.zone}`}
      data-dragging={dragging || undefined}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      <span className={styles.icon} aria-hidden="true">
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
          <path d="M14 3v5h5M9 13l2 2 4-4" />
        </svg>
      </span>
      <p className={styles.title}>Arrastra aquí el Excel de Indicadores Regionales</p>
      <p className={styles.hint} id={hintId}>
        Formatos .xlsx o .xlsb · hasta {MAX_FILE_MB} MB
      </p>
      <button type="button" className="btn btn-primary" onClick={pick} aria-describedby={hintId}>
        Elegir archivo
      </button>
      {input}
    </div>
  );
}
