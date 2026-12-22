interface AtlasLogoProps {
  className?: string;
  size?: number;
}

/**
 * Знак «Атлас»: геодезический компас-циркуль, складывающийся в монограмму «А».
 * Плоский чертёжный знак без градиентов и свечений — читается от 16 до 96 px.
 */
export function AtlasLogo({ className, size = 40 }: AtlasLogoProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      {/* Внешнее кольцо меридиана */}
      <circle cx="32" cy="32" r="28" stroke="#d4b174" strokeOpacity="0.72" strokeWidth="1.6" />
      <circle cx="32" cy="32" r="22.5" stroke="#efe6d5" strokeOpacity="0.18" strokeWidth="1" />

      {/* Четыре кардинальные риски компаса */}
      <g stroke="#d4b174" strokeWidth="1.6" strokeLinecap="round">
        <line x1="32" y1="2.5" x2="32" y2="7.5" />
        <line x1="32" y1="56.5" x2="32" y2="61.5" />
        <line x1="2.5" y1="32" x2="7.5" y2="32" />
        <line x1="56.5" y1="32" x2="61.5" y2="32" />
      </g>

      {/* Вертикальная ось север-юг */}
      <line x1="32" y1="14" x2="32" y2="51" stroke="#efe6d5" strokeOpacity="0.2" strokeWidth="1" />

      {/* Монограмма «А» в форме стрелки-циркуля */}
      <path
        d="M32 13.5 45.5 47.5H40.4L36.9 38.2H27.1L23.6 47.5H18.5L32 13.5ZM32 22.8 28.6 33.8H35.4L32 22.8Z"
        fill="#f5ecdc"
      />

      {/* Латунный ромб визира на перекладине */}
      <path d="M32 32.2 35.6 35.8 32 39.4 28.4 35.8Z" fill="#d8b474" />
      {/* Северное острие */}
      <path d="M32 9.2 34.4 13.2 32 15.2 29.6 13.2Z" fill="#d8b474" />
    </svg>
  );
}

export const SilverPalaceCrest = AtlasLogo;
