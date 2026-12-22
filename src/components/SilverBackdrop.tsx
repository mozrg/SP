const CENTER_X = 760;
const CENTER_Y = 452;

const TICKS = Array.from({ length: 72 }, (_, index) => {
  const angle = (index * 5 * Math.PI) / 180;
  const outer = 512;
  const inner = index % 6 === 0 ? 486 : 499;
  return {
    x1: CENTER_X + Math.sin(angle) * inner,
    y1: CENTER_Y - Math.cos(angle) * inner,
    x2: CENTER_X + Math.sin(angle) * outer,
    y2: CENTER_Y - Math.cos(angle) * outer,
    major: index % 6 === 0,
  };
});

const NUMERALS: Array<[string, number]> = [
  ['XII', 0],
  ['I', 30],
  ['II', 60],
  ['III', 90],
  ['IV', 120],
  ['V', 150],
  ['VI', 180],
  ['VII', 210],
  ['VIII', 240],
  ['IX', 270],
  ['X', 300],
  ['XI', 330],
];

const STARS: Array<[number, number, number, number]> = [
  [92, 74, 8, 0.65],
  [212, 142, 4, 0.45],
  [118, 212, 5, 0.5],
  [306, 58, 5, 0.55],
  [438, 112, 3.5, 0.4],
  [552, 52, 6, 0.55],
  [676, 96, 3.5, 0.35],
  [836, 48, 5, 0.5],
  [1010, 102, 4, 0.4],
  [1158, 66, 7, 0.55],
  [1284, 132, 4, 0.45],
  [1392, 216, 5, 0.5],
  [1348, 372, 3.2, 0.35],
  [1268, 512, 4, 0.4],
  [1378, 648, 6, 0.45],
  [1240, 762, 4.5, 0.4],
  [1064, 842, 5, 0.45],
  [884, 874, 3.2, 0.35],
  [688, 832, 4, 0.4],
  [486, 866, 5, 0.45],
  [286, 828, 4, 0.4],
  [164, 722, 6, 0.5],
  [88, 588, 3.8, 0.4],
  [58, 402, 4.5, 0.45],
  [142, 328, 3.2, 0.35],
];

/** Астролябия, часы и созвездия на фоне карты — атмосфера Серебряного дворца. */
export function SilverBackdrop() {
  return (
    <div className="silver-backdrop" aria-hidden="true">
      <svg
        className="silver-backdrop__sky"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <defs>
          <radialGradient id="atlas-halo" cx="53%" cy="50%" r="58%">
            <stop offset="0%" stopColor="#2a3e5e" stopOpacity="0.34" />
            <stop offset="46%" stopColor="#162236" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#080d16" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="atlas-ember" cx="76%" cy="18%" r="34%">
            <stop offset="0%" stopColor="#cea66a" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#cea66a" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="1440" height="900" fill="url(#atlas-halo)" />
        <rect width="1440" height="900" fill="url(#atlas-ember)" />

        {/* Астролябия */}
        <g className="silver-backdrop__astrolabe">
          <circle cx={CENTER_X} cy={CENTER_Y} r="556" stroke="#9eb2cc" strokeOpacity="0.13" strokeWidth="1.2" />
          <circle
            cx={CENTER_X}
            cy={CENTER_Y}
            r="540"
            stroke="#e4c287"
            strokeOpacity="0.2"
            strokeWidth="1.2"
            strokeDasharray="2 9"
          />
          <circle cx={CENTER_X} cy={CENTER_Y} r="468" stroke="#a8bad2" strokeOpacity="0.18" strokeWidth="1" />
          <circle cx={CENTER_X} cy={CENTER_Y} r="374" stroke="#e4c287" strokeOpacity="0.16" strokeWidth="1" />
          <circle
            cx={CENTER_X}
            cy={CENTER_Y}
            r="352"
            stroke="#7fdcd1"
            strokeOpacity="0.16"
            strokeWidth="1.4"
            strokeDasharray="1 14"
          />
          <circle cx={CENTER_X} cy={CENTER_Y} r="262" stroke="#a8bad2" strokeOpacity="0.12" strokeWidth="1" />

          {TICKS.map((tick, index) => (
            <line
              key={index}
              x1={tick.x1}
              y1={tick.y1}
              x2={tick.x2}
              y2={tick.y2}
              stroke={tick.major ? '#e4c287' : '#96acc7'}
              strokeOpacity={tick.major ? 0.42 : 0.22}
              strokeWidth={tick.major ? 1.4 : 0.9}
            />
          ))}

          {NUMERALS.map(([label, degrees]) => {
            const angle = (degrees * Math.PI) / 180;
            const radius = 444;
            return (
              <text
                key={label}
                x={CENTER_X + Math.sin(angle) * radius}
                y={CENTER_Y - Math.cos(angle) * radius + 7}
                textAnchor="middle"
                fill="#edd5a7"
                fillOpacity="0.36"
                fontSize="19"
                fontFamily="'Oranienbaum', serif"
                letterSpacing="1"
              >
                {label}
              </text>
            );
          })}

          {/* Стрелки часов-астролябии */}
          <g stroke="#d9c6a0" strokeOpacity="0.2" strokeLinecap="round">
            <line x1={CENTER_X} y1={CENTER_Y} x2={CENTER_X - 150} y2={CENTER_Y - 246} strokeWidth="2" />
            <line x1={CENTER_X} y1={CENTER_Y} x2={CENTER_X + 290} y2={CENTER_Y - 120} strokeWidth="1.4" />
            <path d={`M${CENTER_X - 160} ${CENTER_Y - 262} l22 12 -26 6Z`} fill="#e6c688" fillOpacity="0.26" stroke="none" />
            <path d={`M${CENTER_X + 304} ${CENTER_Y - 126} l14 16 -20 -2Z`} fill="#7fdcd1" fillOpacity="0.24" stroke="none" />
          </g>
          <circle cx={CENTER_X} cy={CENTER_Y} r="14" stroke="#e6c688" strokeOpacity="0.32" strokeWidth="1.2" />
          <circle cx={CENTER_X} cy={CENTER_Y} r="4" fill="#e6c688" fillOpacity="0.4" />

          {/* Декоративные дуги-шестерни */}
          <path
            d={`M${CENTER_X - 590} ${CENTER_Y + 210} A 624 624 0 0 1 ${CENTER_X - 380} ${CENTER_Y - 494}`}
            stroke="#8ea6c4"
            strokeOpacity="0.14"
            strokeWidth="18"
            strokeDasharray="3 15"
          />
          <path
            d={`M${CENTER_X + 380} ${CENTER_Y + 494} A 624 624 0 0 0 ${CENTER_X + 590} ${CENTER_Y - 210}`}
            stroke="#e5c896"
            strokeOpacity="0.15"
            strokeWidth="14"
            strokeDasharray="3 14"
          />
        </g>

        {/* Созвездия */}
        <g stroke="#9db2cd" strokeOpacity="0.18" strokeWidth="1">
          <path d="M92 74 212 142 306 58 438 112" />
          <path d="M212 142 118 212" />
          <path d="M1158 66 1284 132 1392 216 1348 372 1268 512" />
          <path d="M1010 102 1158 66" />
          <path d="M164 722 286 828 486 866 688 832 884 874 1064 842 1240 762 1378 648" />
          <path d="M164 722 88 588 58 402 142 328" />
        </g>
        {STARS.map(([x, y, size, opacity], index) => (
          <path
            key={index}
            className={index % 4 === 0 ? 'silver-backdrop__star is-twinkle' : 'silver-backdrop__star'}
            d={`M${x} ${y - size} Q${x + size * 0.22} ${y - size * 0.22} ${x + size} ${y} Q${x + size * 0.22} ${y + size * 0.22} ${x} ${y + size} Q${x - size * 0.22} ${y + size * 0.22} ${x - size} ${y} Q${x - size * 0.22} ${y - size * 0.22} ${x} ${y - size}Z`}
            fill={index % 3 === 0 ? '#f4dcaa' : index % 5 === 0 ? '#89e1d8' : '#e6dfd0'}
            fillOpacity={opacity}
          />
        ))}
      </svg>
    </div>
  );
}
