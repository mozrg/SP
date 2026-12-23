import {
  CATEGORIES,
  CATEGORY_BY_KEY,
  CATEGORY_BY_SOURCE_INDEX,
  type Category,
  type CategoryKey,
} from '../data/categories';
import {
  DISTRICT_BY_ID,
  DISTRICT_GROUPS,
  resolveDistrict,
  type DistrictId,
} from '../data/districts';
import { PLACE_OVERRIDES } from '../data/overrides';

export const MAP_WIDTH_M = 2400;
export const MAP_HEIGHT_M = 1600;
export const MAP_WIDTH_METERS_LABEL = '2,4 × 1,6 км';

export type RawPlaceRow = [id: number, sourceIndex: number, fx: number, fy: number, rawName?: string];

export interface Place {
  id: number;
  key: string;
  cat: CategoryKey;
  /** Индекс категории в массиве CATEGORIES. */
  catIndex: number;
  sourceIndex: number;
  /** Доля от ширины и высоты карты (0–1). */
  fx: number;
  fy: number;
  /** Порядковый номер внутри категории (с 1). */
  ordinal: number;
  title: string;
  titleNorm: string;
  rawName?: string;
  /** Исходное английское название под локализованным заголовком. */
  subtitle?: string;
  subtitleNorm?: string;
  description: string;
  searchTokens: string[];
  district: DistrictId;
  sector: string;
  distanceKm: number;
  category: Category;
}

const GENERIC_RAW_NAMES = new Set(['Cognito Pin', 'Corrupting Tide', 'Story Location']);
const TYPED_PREFIX_NAMES = new Set([
  'Обычный сундук',
  'Изысканный сундук',
  'Великолепный сундук',
  'Роскошный сундук',
  'Праздничный сундук',
  'Волна скверны',
  'Зачистка заражённой области',
  'Спасение заложников',
  'Поимка энергоклетки',
  'Побег кошек',
  'Королевский конный турнир',
  'Совместный патруль',
  'Особое реагирование',
  'Всеобщий кошмар',
]);

/** Удаляет игровые теги разметки вида <i>...</i> и <i>...</> из сырых названий. */
export function stripMarkup(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const cleaned = value.replace(/<\/?[a-zA-Z][^>]*>|<\/?>/g, '').replace(/\s+/g, ' ').trim();
  return cleaned || undefined;
}
const SECTOR_COLUMNS = ['А', 'Б', 'В', 'Г', 'Д', 'Е'];
const SECTOR_ROWS = 4;

/** Нижний регистр, ё → е, пунктуация → пробелы. */
export function normalizeText(value: string): string {
  return value
    .toLocaleLowerCase('ru')
    .replaceAll('ё', 'е')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenize(value: string): string[] {
  const normalized = normalizeText(value);
  return normalized ? normalized.split(' ') : [];
}

function getSector(fx: number, fy: number): string {
  const col = Math.min(SECTOR_COLUMNS.length - 1, Math.max(0, Math.floor(fx * SECTOR_COLUMNS.length)));
  const row = Math.min(SECTOR_ROWS - 1, Math.max(0, Math.floor(fy * SECTOR_ROWS)));
  return `${SECTOR_COLUMNS[col]}-${row + 1}`;
}

/** Приблизительное расстояние по прямой до геометрического центра карты. */
export function getDistanceToCenterKm(fx: number, fy: number): number {
  return Math.hypot((fx - 0.5) * 2.4, (fy - 0.5) * 1.6);
}

const COMPASS_RU = [
  'к востоку',
  'к юго-востоку',
  'к югу',
  'к юго-западу',
  'к западу',
  'к северо-западу',
  'к северу',
  'к северо-востоку',
] as const;

function compassDirection(dxM: number, dyM: number): string {
  const angle = Math.atan2(dyM, dxM); // 0 = east, +pi/2 = south (fy increases downwards)
  const sector = Math.round(angle / (Math.PI / 4));
  return COMPASS_RU[((sector % 8) + 8) % 8];
}

const DISTRICT_GROUP_BY_ID = Object.fromEntries(
  DISTRICT_GROUPS.map((g) => [g.id, g]),
);

/**
 * Превращает компактные строки исходного набора в каталог меток:
 * добавляет русские названия, порядковые номера, сектора, привязку к району
 * и ближайшему ориентиру, а также поисковый индекс.
 */
export function buildCatalog(rows: RawPlaceRow[]): Place[] {
  const counters = new Map<number, number>();

  for (const row of rows) {
    const sourceIndex = row[1];
    if (!CATEGORY_BY_SOURCE_INDEX[sourceIndex]) {
      throw new Error(`Неизвестная категория с индексом ${sourceIndex}`);
    }
  }

  const sorted = [...rows].sort((a, b) => a[0] - b[0]);

  const places: Place[] = sorted.map((row) => {
    const [id, sourceIndex, fx, fy, rawNameInput] = row;
    const rawName = stripMarkup(rawNameInput);
    const category = CATEGORY_BY_SOURCE_INDEX[sourceIndex];
    if (!category) throw new Error(`Неизвестная категория с индексом ${sourceIndex}`);

    const ordinal = (counters.get(sourceIndex) ?? 0) + 1;
    counters.set(sourceIndex, ordinal);

    const override = rawName ? PLACE_OVERRIDES[rawName] : undefined;
    const isGenericName = !rawName || GENERIC_RAW_NAMES.has(rawName);
    const title = override?.title ?? (
      isGenericName
        ? `${category.singular} № ${ordinal}`
        : TYPED_PREFIX_NAMES.has(rawName!)
          ? `${rawName} № ${ordinal}`
          : rawName!
    );
    const subtitle = override && override.title !== rawName ? rawName : undefined;
    const description = override?.description ?? category.description;
    const titleNorm = normalizeText(title);
    const subtitleNorm = subtitle ? normalizeText(subtitle) : undefined;
    const districtId = resolveDistrict(fx, fy);
    const districtObj = DISTRICT_BY_ID[districtId];

    const searchSource = [
      title,
      subtitle ?? '',
      rawName ?? '',
      category.name,
      category.singular,
      category.aliases.join(' '),
      override?.aliases.join(' ') ?? '',
      districtObj.name,
      districtObj.originalName,
      String(ordinal),
      String(id),
      String(ordinal).padStart(3, '0'),
    ].join(' ');

    const searchTokens = [...new Set(tokenize(searchSource))];

    return {
      id,
      key: String(id),
      cat: category.key,
      catIndex: CATEGORIES.indexOf(category),
      sourceIndex,
      fx,
      fy,
      ordinal,
      title,
      titleNorm,
      rawName,
      subtitle,
      subtitleNorm,
      description,
      searchTokens,
      district: districtId,
      sector: getSector(fx, fy),
      distanceKm: getDistanceToCenterKm(fx, fy),
      category,
    };
  });

  // Обогащаем описание каждой метки точным указанием района и ближайшего ориентира,
  // чтобы при нажатии на любую метку было сразу ясно, где она находится.
  const landmarks = places.filter((p) => p.cat === 'landmark');
  for (const place of places) {
    const distInfo = DISTRICT_BY_ID[place.district];
    const groupInfo = DISTRICT_GROUP_BY_ID[distInfo.group];
    const hasCustomDesc = Boolean(place.rawName && PLACE_OVERRIDES[place.rawName]?.description);
    let nearHint = '';
    if (landmarks.length > 0 && place.cat !== 'landmark') {
      let bestLm: Place | null = null;
      let bestM = Infinity;
      let bestDx = 0;
      let bestDy = 0;
      for (const lm of landmarks) {
        const dxM = (place.fx - lm.fx) * MAP_WIDTH_M;
        const dyM = (place.fy - lm.fy) * MAP_HEIGHT_M;
        const distM = Math.hypot(dxM, dyM);
        if (distM < bestM) {
          bestM = distM;
          bestLm = lm;
          bestDx = dxM;
          bestDy = dyM;
        }
      }
      if (bestLm) {
        if (bestM < 35) {
          nearHint = ` рядом с ориентиром «${bestLm.title}»`;
        } else {
          const rounded = Math.round(bestM / 10) * 10;
          nearHint = `, ~${rounded} м ${compassDirection(bestDx, bestDy)} от «${bestLm.title}»`;
        }
      }
    }
    const locSentence = `Район «${distInfo.name}» (${groupInfo.name})${nearHint}.`;
    if (!place.description.includes(distInfo.name)) {
      place.description = hasCustomDesc
        ? `${place.description} ${locSentence}`
        : `${locSentence} ${place.description}`;
    }
  }

  return places;
}

export function countByCategory(places: Place[]): Record<CategoryKey, number> {
  const counts = Object.fromEntries(CATEGORIES.map((category) => [category.key, 0])) as Record<
    CategoryKey,
    number
  >;
  for (const place of places) counts[place.cat] += 1;
  return counts;
}

function matchTokens(place: Place, queryTokens: string[]): boolean {
  for (const queryToken of queryTokens) {
    let matched = false;
    for (const token of place.searchTokens) {
      if (token.startsWith(queryToken)) {
        matched = true;
        break;
      }
    }
    if (!matched) return false;
  }
  return true;
}

/**
 * Поиск по названию, категории, английскому имени, номеру и ID.
 * Все слова запроса должны найтись; учитываются начала слов.
 */
export function searchPlaces(places: Place[], query: string): Place[] {
  const normalized = normalizeText(query);
  if (!normalized) return [];
  const queryTokens = normalized.split(' ');

  const scored: Array<{ place: Place; score: number }> = [];

  for (const place of places) {
    if (!matchTokens(place, queryTokens)) continue;

    // Релевантность: точное имя → начало имени → все слова имени → английское
    // название → часть слова в имени → совпадение по категории или алиасу.
    let score = 5;
    const titleTokens = place.titleNorm.split(' ');
    const subtitleTokens = place.subtitleNorm ? place.subtitleNorm.split(' ') : [];

    if (place.titleNorm === normalized) score = 0;
    else if (place.subtitleNorm && place.subtitleNorm === normalized) score = 0.5;
    else if (place.titleNorm.startsWith(normalized)) score = 1;
    else if (place.subtitleNorm && place.subtitleNorm.startsWith(normalized)) score = 1;
    else if (queryTokens.every((token) => titleTokens.includes(token))) score = 2;
    else if (
      subtitleTokens.length > 0 &&
      queryTokens.every((token) => subtitleTokens.some((subtitleToken) => subtitleToken.startsWith(token)))
    ) {
      score = 3;
    } else if (place.titleNorm.includes(normalized)) score = 3;
    else if (queryTokens.every((token) => titleTokens.some((titleToken) => titleToken.startsWith(token)))) {
      score = 4;
    }

    scored.push({ place, score });
  }

  scored.sort((a, b) => {
    if (a.score !== b.score) return a.score - b.score;
    if ((a.place.cat === 'landmark') !== (b.place.cat === 'landmark')) {
      return a.place.cat === 'landmark' ? -1 : 1;
    }
    if (a.place.catIndex !== b.place.catIndex) return a.place.catIndex - b.place.catIndex;
    return a.place.ordinal - b.place.ordinal;
  });

  return scored.map((entry) => entry.place);
}

export function formatCount(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');
}

/** Русское склонение: pluralRu(3, ['метка', 'метки', 'меток']) → 'метки'. */
export function pluralRu(value: number, forms: [one: string, few: string, many: string]): string {
  const abs = Math.abs(value) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return forms[2];
  if (last > 1 && last < 5) return forms[1];
  if (last === 1) return forms[0];
  return forms[2];
}

export function formatDistance(km: number): string {
  if (km < 0.1) return 'меньше 0,1 км';
  return `${km.toFixed(1).replace('.', ',')} км`;
}

export function formatPercent(value: number, total: number): string {
  if (total <= 0) return '0%';
  const percent = (value / total) * 100;
  if (value > 0 && percent < 0.1) return '<0,1%';
  if (percent > 99.95 && value < total) return '99,9%';
  return `${Math.round(percent)}%`;
}

/** Разбор и валидация меток из localStorage или ссылки. */
export function sanitizeIds(value: unknown, validIds: ReadonlySet<number>): number[] {
  if (!Array.isArray(value)) return [];
  const result = new Set<number>();
  for (const item of value) {
    if (typeof item === 'number' && Number.isInteger(item) && validIds.has(item)) result.add(item);
    else if (typeof item === 'string' && /^\d+$/.test(item)) {
      const parsed = Number(item);
      if (validIds.has(parsed)) result.add(parsed);
    }
  }
  return [...result];
}

export function sanitizeCategories(value: unknown): CategoryKey[] | null {
  if (!Array.isArray(value)) return null;
  const result = new Set<CategoryKey>();
  for (const item of value) {
    if (typeof item === 'string' && item in CATEGORY_BY_KEY) result.add(item as CategoryKey);
  }
  return [...result];
}

/** Ссылка вида #p=123 → ID метки. */
export function parsePlaceHash(hash: string): number | null {
  const match = /^#p=(\d+)$/.exec(hash.trim());
  return match ? Number(match[1]) : null;
}

export function getPlaceById(places: Place[], id: number): Place | undefined {
  return places.find((place) => place.id === id);
}
