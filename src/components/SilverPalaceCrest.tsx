interface SilverPalaceCrestProps {
  className?: string;
  size?: number;
}

/**
 * Герб «Silver Palace»: парящий Серебряный дворец с часами на шпиле,
 * полумесяц-основание и астролябия-компас вокруг. Нарисован специально для атласа.
 */
export function SilverPalaceCrest({ className, size = 40 }: SilverPalaceCrestProps) {
  const half = (
    <>
      {/* Внешнее крыло */}
      <path d="M17.2 27.1 20.8 31.4V39.2H13.6V31.4Z" fill="#c5cffa" />
      <rect x="16.15" y="33.4" width="2.1" height="3.7" rx="1.05" fill="#0b1033" />
      {/* Внутренняя башня */}
      <path d="M24.3 18.5 27.5 24.1V39.2H21.1V24.1Z" fill="#e8edff" />
      <rect x="23.25" y="27.4" width="2.1" height="4.4" rx="1.05" fill="#0b1033" />
      <rect x="23.25" y="33.8" width="2.1" height="3.2" rx="1.05" fill="#0b1033" opacity="0.7" />
      <circle cx="24.3" cy="18.2" r="1.25" fill="#f2d8a4" />
      {/* Малая звезда слева */}
      <path d="M10.4 19.2 11.3 21.5 13.6 22.4 11.3 23.3 10.4 25.6 9.5 23.3 7.2 22.4 9.5 21.5Z" fill="#f2d8a4" opacity="0.9" />
      <path d="M11.2 35.6 11.8 37.2 13.4 37.8 11.8 38.4 11.2 40 10.6 38.4 9 37.8 10.6 37.2Z" fill="#aebcff" opacity="0.8" />
    </>
  );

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
      {/* Астролябия */}
      <circle cx="32" cy="32" r="30" stroke="#b9c4ff" strokeOpacity="0.45" strokeWidth="1.1" />
      <circle cx="32" cy="32" r="26.4" stroke="#f0d5a2" strokeOpacity="0.42" strokeWidth="0.8" strokeDasharray="1 3.4" />
      <g stroke="#f0d5a2" strokeOpacity="0.55" strokeWidth="1" strokeLinecap="round">
        <path d="M20.4 12.6 23.4 15.6" />
        <path d="M43.6 12.6 40.6 15.6" />
        <path d="M12.2 26.6 16.2 27.8" />
        <path d="M51.8 26.6 47.8 27.8" />
        <path d="M12.2 42.4 16 40.8" />
        <path d="M51.8 42.4 48 40.8" />
      </g>

      {/* Левая половина дворца и её зеркальная копия */}
      {half}
      <g transform="translate(64 0) scale(-1 1)">{half}</g>

      {/* Центральный шпиль с часами */}
      <path d="M32 8.6 35.9 22.8V39.2H28.1V22.8Z" fill="#f7f9ff" />
      <path d="M32 13 33.7 23.2V27.4H30.3V23.2Z" fill="#c7d1fb" opacity="0.7" />
      <path d="M32 4.2 33.45 7.5 32 9.8 30.55 7.5Z" fill="#f4dba8" />
      <circle cx="32" cy="30.6" r="2.9" fill="#0b1033" stroke="#efd4a0" strokeWidth="1.25" />
      <path d="M32 28.5V30.6L33.45 31.7" stroke="#efd4a0" strokeWidth="1" strokeLinecap="round" />
      <rect x="30.3" y="35.2" width="3.4" height="3.9" rx="1.7" fill="#0b1033" />

      {/* Парящий полумесяц-основание */}
      <path d="M18.2 40.5Q32 45.5 45.8 40.5 42.8 47.3 32 48.5 21.2 47.3 18.2 40.5Z" fill="#eed3a0" />
      <path d="M22.6 43.4Q32 46.9 41.4 43.4 39.4 46.6 32 47.4 24.6 46.6 22.6 43.4Z" fill="#c39c64" opacity="0.55" />
      <path d="M32 48.6 34.1 51.5 32 54.6 29.9 51.5Z" fill="#dbe2ff" />
    </svg>
  );
}
