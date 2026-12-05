// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { FitBoard } from '@/components/board/FitBoard';
import { CommentTarget } from '@/components/comments/CommentTarget';
import { CommentsProvider } from '@/components/comments/CommentsContext';
import { CommentsPanel } from '@/components/comments/CommentsPanel';
import { ZoomProvider } from '@/components/zoom/ZoomContext';
import type { CommentsView, TCell } from '@/lib/excel/view';
import { initialState, reducer } from '@/state/store';

vi.mock('next/navigation', () => ({ usePathname: () => '/ventas/' }));

beforeAll(() => {
  // jsdom no trae estas API del navegador.
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never;
  globalThis.ResizeObserver ??= class {
    observe() {}
    disconnect() {}
  } as never;
});

const cell = (text: string): TCell => ({ text, style: {}, rowSpan: 1, colSpan: 1, numeric: false, ref: '' });
const comments: CommentsView = {
  sheetId: 'dnCentro',
  sheetName: 'DN Centro',
  table: { id: 'c', cols: [80, 120, 120, 80], rows: [{ cells: ['Cedis', 'Problema', 'Plan de Accion', 'Tiempo Estimado'].map(cell) }, { cells: ['Tampico', 'Expo Ingco', 'Buscar clientes', 'Dic'].map(cell) }] },
};

function Harness({ withComments }: { withComments: boolean }) {
  return (
    <CommentsProvider>
      <CommentTarget comments={withComments ? [comments] : []} label="Tabla principal">
        <table>
          <tbody>
            <tr>
              <td>Querétaro</td>
            </tr>
          </tbody>
        </table>
      </CommentTarget>
      <p>afuera</p>
      <CommentsPanel />
    </CommentsProvider>
  );
}

const panel = () => document.querySelector('[data-comments-panel]')!;
const isOpen = () => panel().hasAttribute('data-open');

describe('panel de comentarios', () => {
  afterEach(cleanup);

  it('pasar el cursor no lo abre; un clic sobre la tabla sí, con las 4 columnas', () => {
    render(<Harness withComments />);
    const target = screen.getByRole('region', { name: /Tabla principal/ });
    fireEvent.pointerEnter(target);
    fireEvent.mouseOver(target);
    expect(isOpen()).toBe(false);
    fireEvent.click(screen.getByText('Querétaro'), { clientX: 100, clientY: 120 });
    expect(isOpen()).toBe(true);
    for (const h of ['Cedis', 'Problema', 'Plan de Accion', 'Tiempo Estimado']) expect(panel().textContent).toContain(h);
  });

  it('un segundo clic en la misma tabla lo cierra', () => {
    render(<Harness withComments />);
    const target = screen.getByRole('region', { name: /Tabla principal/ });
    fireEvent.click(target);
    expect(isOpen()).toBe(true);
    fireEvent.click(target);
    expect(isOpen()).toBe(false);
  });

  it('se cierra con Esc, con su botón y con un clic fuera', () => {
    render(<Harness withComments />);
    const target = screen.getByRole('region', { name: /Tabla principal/ });
    fireEvent.click(target);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(isOpen()).toBe(false);
    fireEvent.click(target);
    fireEvent.click(screen.getByRole('button', { name: /Cerrar comentarios/, hidden: true }));
    expect(isOpen()).toBe(false);
    fireEvent.click(target);
    fireEvent.pointerDown(screen.getByText('afuera'));
    expect(isOpen()).toBe(false);
  });

  it('con el teclado se abre con Enter', () => {
    render(<Harness withComments />);
    const target = screen.getByRole('region', { name: /Tabla principal/ });
    fireEvent.keyDown(target, { key: 'Enter' });
    expect(isOpen()).toBe(true);
  });

  it('una hoja sin tabla de comentarios nunca abre el panel', () => {
    render(<Harness withComments={false} />);
    const target = screen.getByRole('region', { name: 'Tabla principal' });
    fireEvent.click(target);
    fireEvent.keyDown(target, { key: 'Enter' });
    expect(isOpen()).toBe(false);
    expect(target.getAttribute('tabindex')).toBeNull();
  });
});

describe('zoom del tablero', () => {
  afterEach(cleanup);
  const setup = () =>
    render(
      <ZoomProvider>
        <aside>barra lateral</aside>
        <FitBoard label="Tablero de prueba" items={[{ key: 'a', node: <p>contenido</p> }]} />
      </ZoomProvider>,
    );
  const board = () => screen.getByRole('region', { name: 'Tablero de prueba' });
  const pct = () => document.querySelector('button[aria-hidden]')?.textContent ?? '';

  it('la rueda sola acerca y aleja sobre el tablero, sin bajar de 100 %', () => {
    setup();
    fireEvent.wheel(board(), { deltaY: -300 });
    expect(board().hasAttribute('data-zoomed')).toBe(true);
    expect(pct()).not.toContain('100 %');
    fireEvent.wheel(board(), { deltaY: 5000 });
    expect(board().hasAttribute('data-zoomed')).toBe(false);
    expect(pct()).toContain('100 %');
  });

  it('la rueda sobre la barra lateral no hace zoom', () => {
    setup();
    fireEvent.wheel(screen.getByText('barra lateral'), { deltaY: -300 });
    expect(board().hasAttribute('data-zoomed')).toBe(false);
  });

  it('Ctrl+0 y el botón "Ver completo" regresan a 100 %', () => {
    setup();
    fireEvent.keyDown(window, { key: '=', ctrlKey: true });
    expect(pct()).toContain('125 %');
    fireEvent.keyDown(window, { key: '0', ctrlKey: true });
    expect(board().hasAttribute('data-zoomed')).toBe(false);
    fireEvent.wheel(board(), { deltaY: -300 });
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: /Ver completo/, hidden: true }));
    });
    expect(board().hasAttribute('data-zoomed')).toBe(false);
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
