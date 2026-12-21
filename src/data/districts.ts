export type DistrictGroupId = 'morgue' | 'crowns' | 'dayfair';

export type DistrictId =
  | 'bridgehead'
  | 'meadow'
  | 'riverside'
  | 'felix'
  | 'north-church'
  | 'umi'
  | 'first-crown'
  | 'boutique'
  | 'south-church'
  | 'central-toroid'
  | 'sentinel'
  | 'finance';

export type NormalizedPoint = [fx: number, fy: number];

export interface DistrictGroup {
  id: DistrictGroupId;
  name: string;
  originalName: string;
  /** Ориентация улицы в городе. */
  side: string;
  hint: string;
}

export interface District {
  id: DistrictId;
  name: string;
  /** Короткое имя для подписи на карте. */
  shortName: string;
  originalName: string;
  group: DistrictGroupId;
  tagline: string;
  description: string;
  color: string;
  /**
   * Границы квартала в долях карты (fx — слева направо, fy — сверху вниз).
   * Контуры построены по игровой карте и меткам кварталов сообщества.
   */
  polygon: NormalizedPoint[];
  /** Позиция подписи квартала на карте. */
  label: NormalizedPoint;
}

export const DISTRICT_GROUPS: DistrictGroup[] = [
  {
    id: 'morgue',
    name: 'Морг-стрит',
    originalName: 'Morgue Street',
    side: 'Север города',
    hint: 'Северные кварталы и нейтральная территория банд',
  },
  {
    id: 'crowns',
    name: 'Четыре короны',
    originalName: 'Four Crowns Street',
    side: 'Центр, запад и юг',
    hint: 'Банки, корпорации и половина кварталов города',
  },
  {
    id: 'dayfair',
    name: 'Дэйфэр-Уэй',
    originalName: 'Dayfair Way',
    side: 'Старый восток',
    hint: 'Два церковных квартала старого города',
  },
];

export const DISTRICTS: District[] = [
  // ── Морг-стрит ────────────────────────────────────────────────────────────
  {
    id: 'bridgehead',
    name: 'Бриджхед',
    shortName: 'Бриджхед',
    originalName: 'Bridgehead',
    group: 'morgue',
    tagline: 'Доковый квартал у западных мостов',
    description:
      'Обветренный торговый и доковый район на западной окраине: склады, старые таверны и узкие улицы, где промышляет немало банд. Здесь проходят улицы Бриджхед и Бушес.',
    color: '#7fb8ff',
    polygon: [
      [0.262, 0.112],
      [0.3, 0.092],
      [0.36, 0.086],
      [0.43, 0.098],
      [0.437, 0.16],
      [0.43, 0.24],
      [0.424, 0.32],
      [0.43, 0.405],
      [0.395, 0.43],
      [0.335, 0.44],
      [0.295, 0.425],
      [0.275, 0.38],
      [0.282, 0.31],
      [0.27, 0.22],
      [0.262, 0.16],
    ],
    label: [0.314, 0.298],
  },
  {
    id: 'meadow',
    name: 'Мэдоу',
    shortName: 'Мэдоу',
    originalName: 'Meadow',
    group: 'morgue',
    tagline: 'Парковый квартал левее центра',
    description:
      'Зелёный квартал левее центра: парки, скверы и головоломки. Одно из самых спокойных мест Сильвернии — если не считать десяти мини-загадок, спрятанных среди аллей.',
    color: '#8fd9a8',
    polygon: [
      [0.43, 0.098],
      [0.48, 0.1],
      [0.52, 0.108],
      [0.555, 0.106],
      [0.575, 0.16],
      [0.572, 0.24],
      [0.568, 0.288],
      [0.572, 0.33],
      [0.575, 0.395],
      [0.585, 0.415],
      [0.545, 0.418],
      [0.47, 0.428],
      [0.43, 0.405],
      [0.424, 0.32],
      [0.43, 0.24],
      [0.437, 0.16],
    ],
    label: [0.492, 0.318],
  },
  {
    id: 'riverside',
    name: 'Риверсайд',
    shortName: 'Риверсайд',
    originalName: 'Riverside',
    group: 'morgue',
    tagline: 'Северо-восточный квартал у реки',
    description:
      'Квартал у северного изгиба реки, где находится агентство «S.T.A.T.S.». Отсюда рукой подать до восточных улиц и Северного церковного квартала.',
    color: '#6fd6d8',
    polygon: [
      [0.555, 0.106],
      [0.6, 0.078],
      [0.642, 0.092],
      [0.7, 0.085],
      [0.726, 0.102],
      [0.726, 0.18],
      [0.72, 0.255],
      [0.7, 0.288],
      [0.64, 0.292],
      [0.568, 0.288],
      [0.572, 0.24],
      [0.575, 0.16],
    ],
    label: [0.648, 0.194],
  },
  {
    id: 'felix',
    name: 'Феликс',
    shortName: 'Феликс',
    originalName: 'Felix',
    group: 'morgue',
    tagline: 'Квартал терракотовых крыш',
    description:
      'Квартал с терракотовыми крышами восточнее центра. Здесь кипит торговля, делят улицы банды, а по ночам ходят слухи о волколаках.',
    color: '#f29a7e',
    polygon: [
      [0.568, 0.288],
      [0.64, 0.292],
      [0.7, 0.288],
      [0.72, 0.255],
      [0.737, 0.3],
      [0.742, 0.36],
      [0.7, 0.405],
      [0.64, 0.42],
      [0.585, 0.415],
      [0.575, 0.395],
      [0.572, 0.33],
    ],
    label: [0.652, 0.345],
  },

  // ── Четыре короны ─────────────────────────────────────────────────────────
  {
    id: 'umi',
    name: 'Квартал филиала ЕДК',
    shortName: 'Квартал ЕДК',
    originalName: 'UMI Branch Quarter',
    group: 'crowns',
    tagline: 'Владения горнодобывающей корпорации',
    description:
      'Западная часть делового центра под тенью башни Объединённой горнодобывающей корпорации. Здесь же стоит почта «Воробей», куда относят потерянные посылки.',
    color: '#f0c97e',
    polygon: [
      [0.295, 0.425],
      [0.335, 0.44],
      [0.395, 0.43],
      [0.47, 0.428],
      [0.545, 0.418],
      [0.585, 0.415],
      [0.548, 0.455],
      [0.54, 0.5],
      [0.5, 0.535],
      [0.45, 0.545],
      [0.4, 0.545],
      [0.35, 0.53],
      [0.31, 0.5],
      [0.285, 0.455],
    ],
    label: [0.404, 0.474],
  },
  {
    id: 'first-crown',
    name: 'Первая корона',
    shortName: 'Первая корона',
    originalName: 'First Crown',
    group: 'crowns',
    tagline: 'Юго-западный квартал у городской стены',
    description:
      'Один из самых тихих кварталов юго-запада, известный торговой галереей «Квадрик Эмпориум» на северной границе. Отсюда начинается подъём к западным воротам.',
    color: '#f6df8f',
    polygon: [
      [0.238, 0.53],
      [0.27, 0.48],
      [0.285, 0.455],
      [0.31, 0.5],
      [0.35, 0.53],
      [0.34, 0.66],
      [0.34, 0.71],
      [0.3, 0.735],
      [0.26, 0.72],
      [0.244, 0.69],
      [0.233, 0.63],
      [0.232, 0.57],
    ],
    label: [0.265, 0.602],
  },
  {
    id: 'finance',
    name: 'Финансовый квартал',
    shortName: 'Финансовый квартал',
    originalName: 'Finance Quarter',
    group: 'crowns',
    tagline: 'Южная оконечность города у воды',
    description:
      'Банки, конторы и Королевский банк на южной оконечности Сильвернии. По здешним улицам с крутыми поворотами проходит трасса Королевского конного турнира.',
    color: '#9fe0c4',
    polygon: [
      [0.26, 0.72],
      [0.3, 0.735],
      [0.34, 0.71],
      [0.38, 0.725],
      [0.43, 0.74],
      [0.49, 0.735],
      [0.52, 0.81],
      [0.55, 0.86],
      [0.5, 0.862],
      [0.43, 0.868],
      [0.36, 0.875],
      [0.3, 0.86],
      [0.26, 0.825],
      [0.24, 0.78],
      [0.235, 0.74],
    ],
    label: [0.342, 0.798],
  },
  {
    id: 'central-toroid',
    name: 'Центральный тороид',
    shortName: 'Центральный тороид',
    originalName: 'Central Toroid',
    group: 'crowns',
    tagline: 'Круговая площадь вокруг Оси Тороида',
    description:
      'Круговой район вокруг шпиля-реактора Ось Тороида. Здесь проводят торговые ярмарки и парады серебриума, а в тени площади прячутся старые кварталы.',
    color: '#86d4ff',
    polygon: [
      [0.35, 0.53],
      [0.4, 0.545],
      [0.45, 0.545],
      [0.5, 0.535],
      [0.51, 0.565],
      [0.55, 0.585],
      [0.59, 0.605],
      [0.575, 0.66],
      [0.54, 0.7],
      [0.49, 0.735],
      [0.43, 0.74],
      [0.38, 0.725],
      [0.34, 0.71],
      [0.34, 0.66],
    ],
    label: [0.448, 0.642],
  },
  {
    id: 'boutique',
    name: 'Модный квартал',
    shortName: 'Модный квартал',
    originalName: 'Boutique',
    group: 'crowns',
    tagline: 'Торговая улица и бальные залы',
    description:
      'Фешенебельная торговая улица Четырёх корон: бутики, особняки и бальный зал «Сон в летнюю ночь», где блистает высший свет Сильвернии.',
    color: '#f4a3c2',
    polygon: [
      [0.585, 0.415],
      [0.64, 0.42],
      [0.7, 0.405],
      [0.69, 0.46],
      [0.685, 0.52],
      [0.675, 0.575],
      [0.64, 0.605],
      [0.59, 0.605],
      [0.55, 0.585],
      [0.51, 0.565],
      [0.5, 0.535],
      [0.54, 0.5],
      [0.548, 0.455],
    ],
    label: [0.602, 0.504],
  },
  {
    id: 'sentinel',
    name: 'Дозорный квартал',
    shortName: 'Дозорный квартал',
    originalName: 'Sentinel',
    group: 'crowns',
    tagline: 'Юго-восток города у реки',
    description:
      'Юго-восточная часть Четырёх корон у самой воды, названная в честь Зала рыцарей Дозора. Отсюда открывается вид на реку и южные причалы.',
    color: '#eba76f',
    polygon: [
      [0.59, 0.605],
      [0.64, 0.605],
      [0.675, 0.575],
      [0.69, 0.625],
      [0.73, 0.65],
      [0.765, 0.66],
      [0.8, 0.638],
      [0.788, 0.675],
      [0.762, 0.72],
      [0.732, 0.762],
      [0.692, 0.797],
      [0.648, 0.828],
      [0.6, 0.852],
      [0.56, 0.864],
      [0.55, 0.86],
      [0.52, 0.81],
      [0.49, 0.735],
      [0.54, 0.7],
      [0.575, 0.66],
    ],
    label: [0.652, 0.73],
  },

  // ── Дэйфэр-Уэй ────────────────────────────────────────────────────────────
  {
    id: 'north-church',
    name: 'Северный церковный квартал',
    shortName: 'Северный церковный',
    originalName: 'North Church Quarter',
    group: 'dayfair',
    tagline: 'Старый город и Собор Озарения',
    description:
      'Старейшая часть города под сенью крестообразного Собора Озарения и старого кладбища. Тихие площади, древние улочки и тени веков на северо-востоке Сильвернии.',
    color: '#c9a6ff',
    polygon: [
      [0.726, 0.102],
      [0.78, 0.086],
      [0.855, 0.084],
      [0.915, 0.093],
      [0.95, 0.11],
      [0.964, 0.16],
      [0.967, 0.22],
      [0.961, 0.285],
      [0.945, 0.34],
      [0.92, 0.374],
      [0.905, 0.395],
      [0.875, 0.412],
      [0.83, 0.418],
      [0.78, 0.408],
      [0.742, 0.36],
      [0.737, 0.3],
      [0.72, 0.255],
      [0.726, 0.18],
    ],
    label: [0.844, 0.296],
  },
  {
    id: 'south-church',
    name: 'Южный церковный квартал',
    shortName: 'Южный церковный',
    originalName: 'South Church Quarter',
    group: 'dayfair',
    tagline: 'Старые мостовые под Модным кварталом',
    description:
      'Южный церковный квартал под Модным кварталом: мокрые от дождя мостовые, старые дома и Угловая клиника на самой границе района. Тихие дворики здесь помнят немало городских тайн.',
    color: '#b7a4ff',
    polygon: [
      [0.742, 0.36],
      [0.78, 0.408],
      [0.83, 0.418],
      [0.875, 0.412],
      [0.905, 0.395],
      [0.888, 0.445],
      [0.862, 0.492],
      [0.838, 0.54],
      [0.818, 0.59],
      [0.8, 0.638],
      [0.765, 0.66],
      [0.73, 0.65],
      [0.69, 0.625],
      [0.675, 0.575],
      [0.685, 0.52],
      [0.69, 0.46],
      [0.7, 0.405],
    ],
    label: [0.744, 0.556],
  },
];

export const DISTRICT_BY_ID: Record<DistrictId, District> = Object.fromEntries(
  DISTRICTS.map((district) => [district.id, district]),
) as Record<DistrictId, District>;

export const DISTRICTS_BY_GROUP: Record<DistrictGroupId, District[]> = {
  morgue: DISTRICTS.filter((district) => district.group === 'morgue'),
  crowns: DISTRICTS.filter((district) => district.group === 'crowns'),
  dayfair: DISTRICTS.filter((district) => district.group === 'dayfair'),
};

export const ALL_DISTRICT_IDS: DistrictId[] = DISTRICTS.map((district) => district.id);

const DISTRICT_ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

/** Римский номер района для медальонов и подписей на карте. */
export function getDistrictRoman(districtId: DistrictId): string {
  const index = DISTRICTS.findIndex((district) => district.id === districtId);
  return DISTRICT_ROMAN[index] ?? 'I';
}

/** Проверка «точка внутри многоугольника» (алгоритм луча). */
export function isPointInPolygon(fx: number, fy: number, polygon: NormalizedPoint[]): boolean {
  let inside = false;
  for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index++) {
    const [xi, yi] = polygon[index];
    const [xj, yj] = polygon[previous];
    const intersects = yi > fy !== yj > fy && fx < ((xj - xi) * (fy - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

/** Квартал для точки: по контуру, а для точек у самой кромки воды — ближайший по центру. */
export function resolveDistrict(fx: number, fy: number): DistrictId {
  for (const district of DISTRICTS) {
    if (isPointInPolygon(fx, fy, district.polygon)) return district.id;
  }

  let nearest: District = DISTRICTS[0];
  let nearestDistance = Number.POSITIVE_INFINITY;
  for (const district of DISTRICTS) {
    const centerX = district.polygon.reduce((sum, [x]) => sum + x, 0) / district.polygon.length;
    const centerY = district.polygon.reduce((sum, [, y]) => sum + y, 0) / district.polygon.length;
    const distance = (centerX - fx) ** 2 + (centerY - fy) ** 2;
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = district;
    }
  }
  return nearest.id;
}
