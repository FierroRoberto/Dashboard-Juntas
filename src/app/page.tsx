'use client';
import { useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { Brand } from '@/components/Brand';
import { Dropzone } from '@/components/upload/Dropzone';
import styles from './page.module.css';

export default function UploadPage() {
  const router = useRouter();
  const onReady = useCallback(() => router.push('/inicio/'), [router]);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Brand />
      </header>

      <main className={styles.main}>
        <div className={styles.intro}>
        <p className="eyebrow">Indicadores regionales · Norte y Centro</p>
        <h1 className="display">
          Tablero de indicadores. <span className="soft">Sube tu Excel y listo.</span>
        </h1>
        <p className="lead">
          El archivo se procesa en tu navegador: no se sube a ningún servidor. La app valida las 17 hojas del reporte y muestra
          cada una con un estilo uniforme y fácil de leer.
        </p>
        <ul className={styles.facts}>
          <li>17 hojas validadas</li>
          <li>.xlsx y .xlsb</li>
          <li>Sin servidor</li>
        </ul>
        </div>
        <div className={styles.drop}>
          <Dropzone onReady={onReady} />
        </div>
      </main>

      <footer className={styles.footer}>
        <span className={styles.privacy}>
          <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true">
            <path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3z" />
          </svg>
          Procesamiento local · tus archivos no salen del navegador
        </span>
        <span className={styles.author}>Por Roberto Fierro A.</span>
        <span className={styles.company}>GAFI Ferrelectrico · Simplificamos el mundo ferretero</span>
      </footer>
    </div>
  );
}
