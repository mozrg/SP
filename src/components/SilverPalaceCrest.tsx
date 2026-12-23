import { assetUrl } from '../lib/map';

interface AtlasLogoProps {
  className?: string;
  size?: number;
}

/**
 * Официальный знак «Атлас» в стиле игровых иконок Silver Palace (прозрачный ромб-стрела).
 */
export function AtlasLogo({ className, size = 40 }: AtlasLogoProps) {
  return (
    <img
      className={className}
      src={assetUrl('logo.png')}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      draggable={false}
      style={{ objectFit: 'contain' }}
    />
  );
}

export const SilverPalaceCrest = AtlasLogo;
