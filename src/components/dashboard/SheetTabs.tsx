'use client';
/**
 * Botones de hoja arriba de la vista: una tabla por botón, a tamaño completo, o «Todas» para ver
 * la sección entera como antes. La elección se recuerda por área mientras dura la sesión, así al
 * pasar de Ventas a Ventas Norte se sigue viendo la misma hoja.
 */
import { useCallback, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import styles from './SheetTabs.module.css';

export const ALL = 'todas';

export interface SheetTab {
  id: string;
  label: string;
}

const memory = new Map<string, string>();

/** Hoja elegida en un área. Por omisión, la primera hoja (no «Todas»): la junta empieza legible. */
export function useSheetChoice(scope: string, ids: string[]): [string, (id: string) => void] {
  const [choice, setChoice] = useState(() => memory.get(scope) ?? ids[0] ?? ALL);
  const set = useCallback(
    (id: string) => {
      memory.set(scope, id);
      setChoice(id);
    },
    [scope],
  );
  const current = choice === ALL || ids.includes(choice) ? choice : (ids[0] ?? ALL);
  return [current, set];
}

/** Solo para pruebas: olvida las elecciones guardadas. */
export function resetSheetChoices() {
  memory.clear();
}

const GRID = (
  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3.5" y="3.5" width="7" height="7" rx="1.6" />
    <rect x="13.5" y="3.5" width="7" height="7" rx="1.6" />
    <rect x="3.5" y="13.5" width="7" height="7" rx="1.6" />
    <rect x="13.5" y="13.5" width="7" height="7" rx="1.6" />
  </svg>
);

export const tabId = (id: string) => `hoja-${id}`;
export const PANEL_ID = 'panel-hojas';

export function SheetTabs({ tabs, value, onChange, label }: { tabs: SheetTab[]; value: string; onChange: (id: string) => void; label: string }) {
  const listRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ x: number; w: number; animate: boolean } | null>(null);
  const all: SheetTab[] = [{ id: ALL, label: 'Todas' }, ...tabs];

  // Indicador que se desliza de un botón a otro (mismo resorte que la barra lateral).
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const place = (animate: boolean) => {
      const el = list.querySelector<HTMLElement>('[aria-selected="true"]');
      if (!el) return;
      setPill((prev) => ({ x: el.offsetLeft, w: el.offsetWidth, animate: animate && prev !== null }));
    };
    place(true);
    // Si cambia el ancho (fuentes, ventana), recolocar sin animación.
    const ro = new ResizeObserver(() => place(false));
    ro.observe(list);
    return () => ro.disconnect();
  }, [value]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = all.findIndex((t) => t.id === value);
    const next = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : null;
    if (next === null) return;
    e.preventDefault();
    const t = all[(next + all.length) % all.length]!;
    onChange(t.id);
    listRef.current?.querySelector<HTMLElement>(`#${tabId(t.id)}`)?.focus();
  };

  return (
    <div ref={listRef} className={styles.tabs} role="tablist" aria-label={label} onKeyDown={onKeyDown}>
      {pill && <span className={styles.pill} data-animate={pill.animate || undefined} style={{ transform: `translateX(${pill.x}px)`, width: pill.w }} aria-hidden="true" />}
      {all.map((t) => {
        const selected = t.id === value;
        return (
          <button
            key={t.id}
            id={tabId(t.id)}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={PANEL_ID}
            tabIndex={selected ? 0 : -1}
            className={styles.tab}
            data-all={t.id === ALL || undefined}
            onClick={() => onChange(t.id)}
          >
            {t.id === ALL && GRID}
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
