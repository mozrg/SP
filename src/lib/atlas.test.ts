import { describe, expect, it } from 'vitest';
import rawPlaces from '../data/places.json';
import {
  ALL_CATEGORY_KEYS,
  CATEGORIES,
  DEFAULT_ACTIVE_KEYS,
  GROUPS,
} from '../data/categories';
import {
  buildCatalog,
  countByCategory,
  formatCount,
  formatDistance,
  formatPercent,
  normalizeText,
  parsePlaceHash,
  pluralRu,
  sanitizeCategories,
  sanitizeIds,
  searchPlaces,
  type RawPlaceRow,
} from './atlas';
import { getScaleBar, placeToLatLng, WORLD_HEIGHT, WORLD_WIDTH } from './map';

const rows = rawPlaces as RawPlaceRow[];
const catalog = buildCatalog(rows);
const counts = countByCategory(catalog);

const EXPECTED_COUNTS = {
  chest: 600,
  'gold-mistletoe': 305,
  'can-conch': 241,
  'electrified-core': 294,
  whitesand: 233,
  'cognito-sand': 82,
  'lost-package': 153,
  ounce: 45,
  document: 60,
  teleporter: 12,
  dungeon: 13,
  boss: 4,
  shop: 2,
  landmark: 18,
  observation: 248,
  balloon: 61,
  mailbox: 128,
  puzzle: 51,
  'food-drink': 1175,
  crate: 1036,
  silver: 96,
} as const;

describe('каталог меток', () => {
  it('содержит 4857 меток в городе и 21 категорию', () => {
    expect(catalog).toHaveLength(4857);
    expect(CATEGORIES).toHaveLength(21);
    expect(Object.keys(counts)).toHaveLength(21);
  });

  it('количество меток в каждой категории совпадает с очищенным набором', () => {
    expect(counts).toEqual(EXPECTED_COUNTS);
    expect(Object.values(counts).reduce((sum, value) => sum + value, 0)).toBe(4857);
  });

  it('не содержит меток за пределами города (в воде)', () => {
    const outside = catalog.filter((place) => place.fx < 0.2 && place.fy < 0.085);
    expect(outside).toEqual([]);
  });

  it('категории покрывают индексы 0–20 без пропусков и дублей', () => {
    const indices = CATEGORIES.map((category) => category.sourceIndex).sort((a, b) => a - b);
    expect(indices).toEqual(Array.from({ length: 21 }, (_, index) => index));
    expect(new Set(CATEGORIES.map((category) => category.key)).size).toBe(21);
    expect(ALL_CATEGORY_KEYS).toHaveLength(21);
    expect(DEFAULT_ACTIVE_KEYS).toHaveLength(16);
  });

  it('группы ссылаются только на существующие категории', () => {
    for (const group of GROUPS) {
      const keys = CATEGORIES.filter((category) => category.group === group.id);
      expect(keys.length).toBeGreaterThan(0);
    }
  });

  it('у каждой метки есть заголовок, описание, сектор и корректный порядковый номер', () => {
    const seenIds = new Set<number>();
    for (const place of catalog) {
      expect(place.title.length).toBeGreaterThan(2);
      expect(place.description.length).toBeGreaterThan(10);
      expect(place.sector).toMatch(/^[А-Я]-[1-4]$/);
      expect(place.ordinal).toBeGreaterThanOrEqual(1);
      expect(place.ordinal).toBeLessThanOrEqual(counts[place.cat]);
      expect(place.fx).toBeGreaterThanOrEqual(0);
      expect(place.fx).toBeLessThanOrEqual(1);
      expect(place.fy).toBeGreaterThanOrEqual(0);
      expect(place.fy).toBeLessThanOrEqual(1);
      expect(place.searchTokens.length).toBeGreaterThan(2);
      expect(seenIds.has(place.id)).toBe(false);
      seenIds.add(place.id);
    }
    expect(seenIds.size).toBe(4857);
  });

  it('локализует именованные места и нумерует остальные метки', () => {
    const bank = catalog.find((place) => place.rawName === 'Royal Bank');
    expect(bank?.title).toBe('Королевский банк');
    expect(bank?.subtitle).toBe('Royal Bank');
    expect(bank?.description).toContain('Главный банк города');
    expect(bank?.cat).toBe('landmark');

    const pizza = catalog.find((place) => place.rawName === "Jon's Pizza");
    expect(pizza?.title).toBe("Jon's Pizza");
    expect(pizza?.subtitle).toBeUndefined();
    expect(pizza?.description).toBe('Пиццерия на улицах Сильвернии.');

    const chests = catalog.filter((place) => place.cat === 'chest');
    expect(chests[0].ordinal).toBe(1);
    expect(chests[0].title).toBe('Сундук № 1');
    expect(chests.at(-1)?.ordinal).toBe(600);

    const pin = catalog.find((place) => place.cat === 'teleporter');
    expect(pin?.title).toMatch(/^Когнито-пин № \d+$/);
  });
});

describe('поиск', () => {
  it('нормализует регистр, ё и пунктуацию', () => {
    expect(normalizeText('  Ёжик, №5!  ')).toBe('ежик 5');
    expect(normalizeText('Королевский   БАНК')).toBe('королевский банк');
  });

  it('ставит «Королевский банк» выше «Улитки в банке» по запросу «банк»', () => {
    const results = searchPlaces(catalog, 'банк');
    expect(results[0].title).toBe('Королевский банк');
    expect(results.some((place) => place.title.startsWith('Улитка в банке'))).toBe(true);
  });

  it('находит метку по номеру категории', () => {
    const results = searchPlaces(catalog, 'сундук 5');
    expect(results[0].title).toBe('Сундук № 5');
    expect(results[0].cat).toBe('chest');
  });

  it('ищет по русским и английским названиям, алиасам и подсказкам', () => {
    expect(searchPlaces(catalog, 'омела')).toHaveLength(305);
    expect(searchPlaces(catalog, 'омела').every((place) => place.cat === 'gold-mistletoe')).toBe(true);

    const pins = searchPlaces(catalog, 'cognito pin');
    expect(pins).toHaveLength(12);
    expect(pins.every((place) => place.cat === 'teleporter')).toBe(true);

    expect(searchPlaces(catalog, 'river constabulary')[0].title).toBe('Констебулярия Ривер');
    expect(searchPlaces(catalog, 'river')[0].title).toBe('Констебулярия Ривер');
    expect(searchPlaces(catalog, 'пиццерия')[0].title).toBe("Jon's Pizza");
    expect(searchPlaces(catalog, 'телепорт').every((place) => place.cat === 'teleporter')).toBe(true);
    expect(searchPlaces(catalog, 'точка обзора')).toHaveLength(248);
  });

  it('возвращает пустой список для пустого или несуществующего запроса', () => {
    expect(searchPlaces(catalog, '')).toEqual([]);
    expect(searchPlaces(catalog, '   ')).toEqual([]);
    expect(searchPlaces(catalog, 'несуществующийзапрос')).toEqual([]);
  });

  it('требует совпадения всех слов запроса', () => {
    expect(searchPlaces(catalog, 'сундук омела')).toEqual([]);
    expect(searchPlaces(catalog, 'королевский банк')[0].title).toBe('Королевский банк');
  });
});

describe('форматирование и ссылки', () => {
  it('форматирует числа с неразрывным пробелом', () => {
    expect(formatCount(0)).toBe('0');
    expect(formatCount(4880)).toBe('4\u00A0880');
    expect(formatCount(1234567)).toBe('1\u00A0234\u00A0567');
  });

  it('склоняет русские существительные', () => {
    expect(pluralRu(1, ['метка', 'метки', 'меток'])).toBe('метка');
    expect(pluralRu(2, ['метка', 'метки', 'меток'])).toBe('метки');
    expect(pluralRu(5, ['метка', 'метки', 'меток'])).toBe('меток');
    expect(pluralRu(21, ['метка', 'метки', 'меток'])).toBe('метка');
    expect(pluralRu(11, ['метка', 'метки', 'меток'])).toBe('меток');
  });

  it('форматирует расстояние и проценты', () => {
    expect(formatDistance(0.04)).toBe('меньше 0,1 км');
    expect(formatDistance(0.74)).toBe('0,7 км');
    expect(formatPercent(0, 4880)).toBe('0%');
    expect(formatPercent(1, 4880)).toBe('<0,1%');
    expect(formatPercent(2440, 4880)).toBe('50%');
    expect(formatPercent(4880, 4880)).toBe('100%');
  });

  it('разбирает ссылку #p=… и отбрасывает мусор', () => {
    expect(parsePlaceHash('#p=900000005')).toBe(900000005);
    expect(parsePlaceHash('#p=abc')).toBeNull();
    expect(parsePlaceHash('#other=1')).toBeNull();
    expect(parsePlaceHash('')).toBeNull();
  });

  it('очищает ID и категории из localStorage', () => {
    const valid = new Set([1, 2, 3]);
    expect(sanitizeIds([1, 2, 2, 4, '3', 'x', -1, null], valid)).toEqual([1, 2, 3]);
    expect(sanitizeIds('nope', valid)).toEqual([]);
    expect(sanitizeCategories(['chest', 'nope', 'chest', 'landmark', 5])).toEqual([
      'chest',
      'landmark',
    ]);
    expect(sanitizeCategories('nope')).toBeNull();
  });
});

describe('геометрия карты', () => {
  it('переводит нормализованные координаты в пиксели мира 1536×1024 без зеркального отражения', () => {
    // В CRS.Simple lat направлена вверх: fy = 0 (верх картинки) → lat = 1024.
    expect(placeToLatLng({ fx: 0.5, fy: 0.5 })).toEqual([WORLD_HEIGHT / 2, WORLD_WIDTH / 2]);
    expect(placeToLatLng({ fx: 0, fy: 0 })).toEqual([WORLD_HEIGHT, 0]);
    expect(placeToLatLng({ fx: 1, fy: 1 })).toEqual([0, WORLD_WIDTH]);
    expect(placeToLatLng({ fx: 0.2925, fy: 0.7752 })).toEqual([
      (1 - 0.7752) * WORLD_HEIGHT,
      0.2925 * WORLD_WIDTH,
    ]);
  });

  it('подбирает линейный масштаб на разных зумах', () => {
    const atZero = getScaleBar(0, 112);
    expect(atZero.meters).toBe(100);
    expect(atZero.widthPx).toBe(64);
    expect(atZero.label).toBe('100 м');

    const overview = getScaleBar(-0.5, 112);
    expect(overview.widthPx).toBeLessThanOrEqual(112);
    expect(overview.label).toBe('200 м');

    const max = getScaleBar(2, 112);
    expect(max.widthPx).toBeLessThanOrEqual(112);
    expect(max.meters).toBe(25);
  });
});
