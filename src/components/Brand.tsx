import { asset } from '@/lib/asset';

export function Brand({ subtitle = 'Indicadores regionales · ventas y operaciones' }: { subtitle?: string }) {
  return (
    <div className="brand">
      <span className="brand-tile">
        {/* eslint-disable-next-line @next/next/no-img-element -- export estático sin optimizador de imágenes */}
        <img src={asset('/logo-gafi.png')} alt="" width={30} height={37} />
      </span>
      <span>
        <span className="brand-name">
          <span className="gafi">GAFI</span> Ferrelectrico
        </span>
        <span className="brand-sub">
          <span className="status-dot" aria-hidden="true" />
          {subtitle}
        </span>
      </span>
    </div>
  );
}
