import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource-variable/manrope';
import '@fontsource/jetbrains-mono/500.css';
import './globals.css';
import { DashboardProvider } from '@/state/store';

export const metadata: Metadata = {
  title: 'Indicadores Regionales · GAFI Ferrelectrico',
  description: 'Tableros de solo lectura del reporte de Indicadores Regionales. El archivo se procesa en tu navegador.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: '#f4f3f0' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body>
        <DashboardProvider>{children}</DashboardProvider>
      </body>
    </html>
  );
}
