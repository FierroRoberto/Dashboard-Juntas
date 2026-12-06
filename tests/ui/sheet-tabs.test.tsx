// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ALL, SheetTabs, resetSheetChoices, useSheetChoice } from '@/components/dashboard/SheetTabs';

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    disconnect() {}
  } as never;
});

const TABS = [
  { id: 'cubrimiento', label: 'Cubrimiento Cuotas' },
  { id: 'efectividad', label: 'Efectividad' },
  { id: 'dn', label: 'DN' },
];

function Harness({ scope = 'ventas' }: { scope?: string }) {
  const [choice, setChoice] = useSheetChoice(scope, TABS.map((t) => t.id));
  const shown = choice === ALL ? TABS : TABS.filter((t) => t.id === choice);
  return (
    <>
      <SheetTabs label="Hojas" tabs={TABS} value={choice} onChange={setChoice} />
      <ul aria-label="Tablas">
        {shown.map((t) => (
          <li key={t.id}>{t.label}</li>
        ))}
      </ul>
    </>
  );
}

const visible = () => Array.from(screen.getByRole('list', { name: 'Tablas' }).querySelectorAll('li')).map((li) => li.textContent);

describe('botones de hoja', () => {
  afterEach(() => {
    cleanup();
    resetSheetChoices();
  });

  it('«Todas» va primero y, por omisión, se muestra solo la primera hoja', () => {
    render(<Harness />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual(['Todas', 'Cubrimiento Cuotas', 'Efectividad', 'DN']);
    expect(screen.getByRole('tab', { name: 'Cubrimiento Cuotas' }).getAttribute('aria-selected')).toBe('true');
    expect(visible()).toEqual(['Cubrimiento Cuotas']);
  });

  it('un clic cambia de hoja y «Todas» muestra la sección completa', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('tab', { name: 'DN' }));
    expect(visible()).toEqual(['DN']);
    fireEvent.click(screen.getByRole('tab', { name: 'Todas' }));
    expect(visible()).toEqual(['Cubrimiento Cuotas', 'Efectividad', 'DN']);
  });

  it('las flechas recorren los botones y dan la vuelta', () => {
    render(<Harness />);
    const list = screen.getByRole('tablist');
    fireEvent.keyDown(list, { key: 'ArrowRight' });
    expect(visible()).toEqual(['Efectividad']);
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Efectividad' }));
    fireEvent.keyDown(list, { key: 'Home' });
    expect(visible()).toEqual(['Cubrimiento Cuotas', 'Efectividad', 'DN']);
    fireEvent.keyDown(list, { key: 'ArrowLeft' });
    expect(visible()).toEqual(['DN']);
  });

  it('recuerda la hoja elegida por área al volver a la sección', () => {
    const { unmount } = render(<Harness />);
    fireEvent.click(screen.getByRole('tab', { name: 'Efectividad' }));
    unmount();
    render(<Harness />);
    expect(visible()).toEqual(['Efectividad']);
    cleanup();
    render(<Harness scope="operaciones" />);
    expect(visible()).toEqual(['Cubrimiento Cuotas']);
  });

  it('una elección que no existe en el área cae en la primera hoja', () => {
    function Other() {
      const [c] = useSheetChoice('ventas', ['x', 'y']);
      const [, force] = useState(0);
      return (
        <button type="button" onClick={() => force(1)}>
          {c}
        </button>
      );
    }
    const { unmount } = render(<Harness />);
    fireEvent.click(screen.getByRole('tab', { name: 'DN' }));
    unmount();
    render(<Other />);
    expect(screen.getByRole('button').textContent).toBe('x');
  });
});
