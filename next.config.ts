import type { NextConfig } from 'next';

/**
 * Exportación 100 % estática: no hay servidor ni rutas de API.
 * NEXT_PUBLIC_BASE_PATH permite publicar en GitHub Pages bajo /<repo>.
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  basePath,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
};

export default nextConfig;
