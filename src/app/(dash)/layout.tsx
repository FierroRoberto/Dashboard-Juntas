'use client';
import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { CommentsProvider } from '@/components/comments/CommentsContext';
import { CommentsPanel } from '@/components/comments/CommentsPanel';
import { Sidebar } from '@/components/sidebar/Sidebar';
import { ZoomCanvas } from '@/components/zoom/ZoomCanvas';
import { ZoomProvider } from '@/components/zoom/ZoomContext';
import { useDashboard } from '@/state/store';
import styles from './layout.module.css';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const { state } = useDashboard();
  const router = useRouter();
  const ready = state.status === 'ready' && state.model;

  // Sin archivo cargado (p. ej. al recargar la página) se vuelve a la pantalla de carga:
  // el archivo nunca se guarda, así que hay que elegirlo de nuevo.
  useEffect(() => {
    if (!ready) router.replace('/');
  }, [ready, router]);

  if (!ready) return null;

  return (
    <ZoomProvider>
      <CommentsProvider>
        <div className={styles.shell}>
          <Sidebar />
          <main className={styles.main}>
            <ZoomCanvas>{children}</ZoomCanvas>
          </main>
        </div>
        <CommentsPanel />
      </CommentsProvider>
    </ZoomProvider>
  );
}
