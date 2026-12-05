// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLOSE_DELAY_MS, CommentsProvider, OPEN_DELAY_MS } from '@/components/comments/CommentsContext';
import { CommentsPanel } from '@/components/comments/CommentsPanel';
import { HoverTarget } from '@/components/comments/HoverTarget';
import { ZoomCanvas, ZoomControl } from '@/components/zoom/ZoomCanvas';
import { ZoomProvider } from '@/components/zoom/ZoomContext';
import type { CommentsView, TCell } from '@/lib/excel/view';
import { initialState, reducer } from '@/state/store';

const cell = (text: string): TCell => ({ text, style: {}, rowSpan: 1, colSpan: 1, numeric: false, ref: '' });
const comments: CommentsView = {
  sheetId: 'dnCentro',
  sheetName: 'DN Centro',
  table: { id: 'c', cols: [80, 120, 120, 80], rows: [{ cells: ['Cedis', 'Problema', 'Plan de Accion', 'Tiempo Estimado'].map(cell) }, { cells: ['Tampico', 'Expo Ingco', 'Buscar clientes', 'Dic'].map(cell) }] },
};

function Harness({ withComments }: { withComments: boolean }) {
  return (
    <CommentsProvider>
      <HoverTarget comments={withComments ? [comments] : []} label="Tabla principal">
        <table>
          <tbody>
            <tr>
              <td>Querétaro</td>
            </tr>
          </tbody>
        </table>
      </HoverTarget>
      <CommentsPanel />
    </CommentsProvider>
  );
}

const panel = () => document.querySelector('aside')!;

describe('panel de comentarios', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('aparece al pasar el cursor por la tabla (tras un breve retardo) y muestra las 4 columnas', () => {
    render(<Harness withComments />);
    const target = screen.getByRole('region', { name: /Tabla principal/ });
    fireEvent.pointerEnter(target);
    expect(panel().hasAttribute('data-open')).toBe(false);
    act(() => vi.advanceTimersByTime(OPEN_DELAY_MS + 1));
    expect(panel().hasAttribute('data-open')).toBe(true);
    for (const h of ['Cedis', 'Problema', 'Plan de Accion', 'Tiempo Estimado']) expect(panel().textContent).toContain(h);
  });

  it('desaparece al salir de la tabla, pero no si el cursor pasa al panel', () => {
    render(<Harness withComments />);
    const target = screen.getByRole('region', { name: /Tabla principal/ });
    fireEvent.pointerEnter(target);
    act(() => vi.advanceTimersByTime(OPEN_DELAY_MS + 1));
    fireEvent.pointerLeave(target);
    fireEvent.pointerEnter(panel());
    act(() => vi.advanceTimersByTime(CLOSE_DELAY_MS + 50));
    expect(panel().hasAttribute('data-open')).toBe(true);
    fireEvent.pointerLeave(panel());
    act(() => vi.advanceTimersByTime(CLOSE_DELAY_MS + 1));
    expect(panel().hasAttribute('data-open')).toBe(false);
  });

  it('cruzar la tabla rápidamente no abre el panel', () => {
    render(<Harness withComments />);
    const target = screen.getByRole('region', { name: /Tabla principal/ });
    fireEvent.pointerEnter(target);
    act(() => vi.advanceTimersByTime(OPEN_DELAY_MS / 2));
    fireEvent.pointerLeave(target);
    act(() => vi.advanceTimersByTime(OPEN_DELAY_MS * 3));
    expect(panel().hasAttribute('data-open')).toBe(false);
  });

  it('se cierra con Esc y se abre con el foco del teclado', () => {
    render(<Harness withComments />);
    fireEvent.focus(screen.getByRole('region', { name: /Tabla principal/ }));
    act(() => vi.advanceTimersByTime(OPEN_DELAY_MS + 1));
    expect(panel().hasAttribute('data-open')).toBe(true);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(panel().hasAttribute('data-open')).toBe(false);
  });

  it('una hoja sin tabla de comentarios nunca abre el panel', () => {
    render(<Harness withComments={false} />);
    fireEvent.pointerEnter(screen.getByRole('region', { name: 'Tabla principal' }));
    act(() => vi.advanceTimersByTime(1000));
    expect(panel().hasAttribute('data-open')).toBe(false);
  });
});

describe('zoom del dashboard', () => {
  afterEach(cleanup);
  const zoom = () => (screen.getByTestId('zoom-inner') as HTMLElement).style.zoom;
  const setup = () =>
    render(
      <ZoomProvider>
        <ZoomControl />
        <ZoomCanvas>
          <p>contenido</p>
        </ZoomCanvas>
      </ZoomProvider>,
    );

  it('Ctrl + rueda acerca y aleja; la rueda sola no cambia el zoom', () => {
    setup();
    fireEvent.wheel(window, { deltaY: 100 });
    expect(zoom()).toBe('1');
    fireEvent.wheel(window, { deltaY: -200, ctrlKey: true });
    expect(Number(zoom())).toBeGreaterThan(1);
    fireEvent.wheel(window, { deltaY: 2000, ctrlKey: true });
    expect(zoom()).toBe('0.5');
  });

  it('Ctrl+0 y el indicador de porcentaje restablecen a 100 %', () => {
    setup();
    fireEvent.keyDown(window, { key: '=', ctrlKey: true });
    expect(zoom()).toBe('1.1');
    fireEvent.keyDown(window, { key: '0', ctrlKey: true });
    expect(zoom()).toBe('1');
    fireEvent.keyDown(window, { key: '-', ctrlKey: true });
    fireEvent.click(screen.getByRole('button', { name: /Restablecer/ }));
    expect(zoom()).toBe('1');
  });
});

describe('estado de la app', () => {
  it('idle → loading → ready y reset vuelve al inicio', () => {
    const model = { fileName: 'a.xlsx', format: 'xlsx', sheets: {}, unified: {} } as never;
    let s = reducer(initialState, { type: 'start', fileName: 'a.xlsx' });
    expect(s.status).toBe('loading');
    s = reducer(s, { type: 'step', step: 'validating' });
    expect(s.step).toBe('validating');
    s = reducer(s, { type: 'success', model, imageUrls: { h: 'blob:1' } });
    expect(s.status).toBe('ready');
    expect(reducer(s, { type: 'reset' })).toEqual(initialState);
  });

  it('un error conserva el nombre del archivo y limpia el modelo', () => {
    const s = reducer(reducer(initialState, { type: 'start', fileName: 'x.csv' }), { type: 'fail', errors: [{ code: 'BAD_EXTENSION', message: 'm' }] });
    expect(s).toMatchObject({ status: 'error', fileName: 'x.csv', errors: [{ code: 'BAD_EXTENSION' }] });
    expect(s.model).toBeUndefined();
  });
});
