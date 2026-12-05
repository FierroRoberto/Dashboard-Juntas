'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Brand } from '@/components/Brand';
import { useDashboard } from '@/state/store';
import styles from './Sidebar.module.css';

export interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
}

const ic = (d: string) => (
  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

const HOME = ic('M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5');
const SALES = ic('M4 19V5M4 19h16M8 15l4-4 3 3 5-6');
const OPS = ic('M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z');
const PIN = ic('M12 21s-6-5.6-6-11a6 6 0 1 1 12 0c0 5.4-6 11-6 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z');

/** Exactamente 7 botones, en el orden pedido. */
export const NAV: NavItem[] = [
  { href: '/inicio/', label: 'Inicio', icon: HOME },
  { href: '/ventas/', label: 'Ventas', icon: SALES },
  { href: '/operaciones/', label: 'Operaciones', icon: OPS },
  { href: '/ventas/norte/', label: 'Ventas Norte', icon: PIN },
  { href: '/ventas/centro/', label: 'Ventas Centro', icon: PIN },
  { href: '/operaciones/norte/', label: 'Operaciones Norte', icon: PIN },
  { href: '/operaciones/centro/', label: 'Operaciones Centro', icon: PIN },
];

const GROUPS: { label: string; items: NavItem[] }[] = [
  { label: 'General', items: NAV.slice(0, 1) },
  { label: 'Consolidado', items: NAV.slice(1, 3) },
  { label: 'Por zona', items: NAV.slice(3) },
];

const norm = (p: string) => (p.endsWith('/') ? p : `${p}/`);

export function Sidebar() {
  const pathname = norm(usePathname() ?? '/');
  const router = useRouter();
  const { state, reset } = useDashboard();
  const navRef = useRef<HTMLElement>(null);
  const [pill, setPill] = useState<{ y: number; h: number; animate: boolean } | null>(null);

  // Indicador de la sección activa: se desliza de un botón a otro en lugar de saltar.
  useLayoutEffect(() => {
    const nav = navRef.current;
    const el = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !el) {
      setPill(null);
      return;
    }
    const y = el.getBoundingClientRect().top - nav.getBoundingClientRect().top + nav.scrollTop;
    setPill((prev) => ({ y, h: el.offsetHeight, animate: prev !== null }));
  }, [pathname]);

  const loadAnother = () => {
    reset();
    router.push('/');
  };

  return (
    <aside className={styles.sidebar}>
      <a href="#contenido" className={styles.skip}>
        Saltar al contenido
      </a>
      <div className={styles.brand}>
        <Brand subtitle="Indicadores regionales" />
      </div>

      <nav aria-label="Secciones" className={styles.nav} ref={navRef}>
        {pill && <span className={styles.pill} data-animate={pill.animate || undefined} style={{ transform: `translateY(${pill.y}px)`, height: pill.h }} aria-hidden="true" />}
        {GROUPS.map((g) => (
          <div key={g.label} className={styles.group}>
            <p className={styles.groupLabel}>{g.label}</p>
            <ul>
              {g.items.map((item) => {
                const active = pathname === item.href;
                return (
                  <li key={item.href}>
                    <Link href={item.href} className={styles.link} aria-current={active ? 'page' : undefined}>
                      {item.icon}
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className={styles.footer}>
        <div className={styles.file}>
          <span className={styles.fileIcon} aria-hidden="true">
            {ic('M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5')}
          </span>
          <span className={styles.fileName} title={state.fileName}>
            {state.fileName}
          </span>
        </div>
        <button type="button" className={`btn ${styles.another}`} onClick={loadAnother}>
          Cargar otro archivo
        </button>
        <div className={styles.signature}>
          <p className={styles.tagline}>Simplificamos el mundo ferretero</p>
          <p className={styles.author}>Por Roberto Fierro A.</p>
        </div>
      </div>
    </aside>
  );
}
