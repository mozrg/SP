export type GroupId = 'resources' | 'collectibles' | 'city';

export type CategoryKey =
  | 'gold-mistletoe'
  | 'can-conch'
  | 'electrified-core'
  | 'whitesand'
  | 'cognito-sand'
  | 'chest'
  | 'lost-package'
  | 'balloon'
  | 'puzzle'
  | 'document'
  | 'ounce'
  | 'mailbox'
  | 'silver'
  | 'crate'
  | 'food-drink'
  | 'teleporter'
  | 'landmark'
  | 'dungeon'
  | 'boss'
  | 'shop'
  | 'observation';

export interface Category {
  key: CategoryKey;
  /** Индекс категории в исходном наборе (0–20). */
  sourceIndex: number;
  group: GroupId;
  /** Название во множественном числе для списков и фильтров. */
  name: string;
  /** Название в единственном числе для заголовка метки. */
  singular: string;
  /** Короткое пояснение для карточки метки. */
  description: string;
  /** Цвет обводки метки и сегмента кластера. */
  color: string;
  /** Дополнительные слова для поиска (русские и английские). */
  aliases: string[];
  /** Показывать ли категорию в стартовом наборе. */
  defaultOn: boolean;
  /** Размер метки на карте в пикселях. */
  markerSize: number;
}

export interface Group {
  id: GroupId;
  name: string;
  hint: string;
}

export const GROUPS: Group[] = [
  {
    id: 'resources',
    name: 'Ресурсы',
    hint: 'Материалы для возвышения героев',
  },
  {
    id: 'collectibles',
    name: 'Находки и коллекции',
    hint: 'Сундуки, посылки, документы и уличные мелочи',
  },
  {
    id: 'city',
    name: 'Город и ориентиры',
    hint: 'Телепорты, здания, кошмары и испытания',
  },
];

/**
 * Категории карты. Порядок внутри групп — смысловой, а не алфавитный:
 * сначала то, за чем на карту приходят чаще всего.
 */
export const CATEGORIES: Category[] = [
  // ── Ресурсы ──────────────────────────────────────────────────────────────
  {
    key: 'gold-mistletoe',
    sourceIndex: 1,
    group: 'resources',
    name: 'Золотая омела',
    singular: 'Золотая омела',
    description:
      'Ветка омелы, выросшая под влиянием серебриума. Один из ключевых материалов для возвышения героев.',
    color: '#e2b15e',
    aliases: ['омела', 'золотая омела', 'gold mistletoe', 'mistletoe', 'материал'],
    defaultOn: true,
    markerSize: 32,
  },
  {
    key: 'can-conch',
    sourceIndex: 2,
    group: 'resources',
    name: 'Улитки в банке',
    singular: 'Улитка в банке',
    description:
      'Жестяной моллюск, поселившийся в пустой банке. Материал для возвышения героев.',
    color: '#62b8eb',
    aliases: ['улитка', 'улитки в банке', 'моллюск', 'жестяной моллюск', 'can conch', 'conch', 'материал'],
    defaultOn: true,
    markerSize: 32,
  },
  {
    key: 'electrified-core',
    sourceIndex: 3,
    group: 'resources',
    name: 'Электроядра',
    singular: 'Электроядро',
    description:
      'Недолговечное электрифицированное ядро. Материал для возвышения героев.',
    color: '#b489f5',
    aliases: [
      'электроядро',
      'электроядра',
      'электрифицированное ядро',
      'quick electrified core',
      'electrified core',
      'core',
      'материал',
    ],
    defaultOn: true,
    markerSize: 32,
  },
  {
    key: 'whitesand',
    sourceIndex: 4,
    group: 'resources',
    name: 'Белый песок',
    singular: 'Белый песок',
    description:
      'Перерабатываемый белый песок из труб домашних реакторов. Материал для возвышения героев.',
    color: '#d8dee4',
    aliases: ['белый песок', 'песок', 'recyclable whitesand', 'whitesand', 'материал'],
    defaultOn: true,
    markerSize: 32,
  },
  {
    key: 'cognito-sand',
    sourceIndex: 5,
    group: 'resources',
    name: 'Песок когнито',
    singular: 'Песок когнито',
    description:
      'Редкий песок когнито. Обменивается на товары в лавке городского отеля.',
    color: '#68c9a2',
    aliases: ['когнито', 'песок когнито', 'cognito sand', 'cognito', 'материал'],
    defaultOn: true,
    markerSize: 32,
  },

  // ── Находки и коллекции ──────────────────────────────────────────────────
  {
    key: 'chest',
    sourceIndex: 0,
    group: 'collectibles',
    name: 'Сундуки',
    singular: 'Сундук',
    description:
      'Сундуки с наградами: обычные, изысканные, роскошные и праздничные. Часть из них заперта или спрятана.',
    color: '#e6bd62',
    aliases: ['сундук', 'сундуки', 'chest', 'treasure', 'treasure chest'],
    defaultOn: true,
    markerSize: 34,
  },
  {
    key: 'lost-package',
    sourceIndex: 6,
    group: 'collectibles',
    name: 'Потерянные посылки',
    singular: 'Потерянная посылка',
    description:
      'Светящиеся посылки с крыльями. Их можно подобрать на улице и доставить в почтовое отделение «Sparrow Post».',
    color: '#ea9558',
    aliases: ['посылка', 'посылки', 'потерянная посылка', 'lost package', 'package', 'parcel'],
    defaultOn: true,
    markerSize: 33,
  },
  {
    key: 'balloon',
    sourceIndex: 15,
    group: 'collectibles',
    name: 'Воздушные шары',
    singular: 'Воздушный шар',
    description:
      'Воздушные шары, парящие над улицами и крышами Сильвернии.',
    color: '#7cc9ea',
    aliases: ['шар', 'шары', 'воздушный шар', 'air balloon', 'balloon'],
    defaultOn: true,
    markerSize: 32,
  },
  {
    key: 'puzzle',
    sourceIndex: 17,
    group: 'collectibles',
    name: 'Головоломки',
    singular: 'Головоломка',
    description:
      'Мини-загадки и интерактивные испытания: настенные лабиринты, настройка освещения, перезапуск спинотрода и другие механизмы.',
    color: '#b18bf0',
    aliases: ['головоломка', 'загадка', 'мини-загадка', 'puzzle', 'enigma', 'riddle'],
    defaultOn: true,
    markerSize: 33,
  },
  {
    key: 'document',
    sourceIndex: 8,
    group: 'collectibles',
    name: 'Записки и документы',
    singular: 'Документ',
    description:
      'Письма, объявления и записки, раскрывающие подробности жизни Сильвернии и её обитателей.',
    color: '#9faef0',
    aliases: ['документ', 'записка', 'письмо', 'записки и документы', 'document', 'documents', 'notes', 'record'],
    defaultOn: true,
    markerSize: 31,
  },
  {
    key: 'ounce',
    sourceIndex: 7,
    group: 'collectibles',
    name: 'Оунсы',
    singular: 'Оунс',
    description:
      'Редкие оунсы — коллекционная валюта, разбросанная по улицам и крышам города.',
    color: '#e8d36e',
    aliases: ['оунс', 'оунсы', 'унция', 'ounce'],
    defaultOn: true,
    markerSize: 32,
  },
  {
    key: 'mailbox',
    sourceIndex: 16,
    group: 'collectibles',
    name: 'Почтовые ящики',
    singular: 'Почтовый ящик',
    description:
      'Почтовые ящики, с которыми можно взаимодействовать.',
    color: '#e17c54',
    aliases: ['почтовый ящик', 'почта', 'ящик', 'mailbox', 'postbox'],
    defaultOn: false,
    markerSize: 30,
  },
  {
    key: 'crate',
    sourceIndex: 19,
    group: 'collectibles',
    name: 'Ящики',
    singular: 'Ящик',
    description:
      'Деревянные ящики и ящики с припасами. Разбиваются ради добычи и ресурсов.',
    color: '#c79564',
    aliases: ['ящик', 'ящики', 'коробка', 'деревянный ящик', 'ящик с припасами', 'crate', 'crates', 'wooden crate', 'supply box'],
    defaultOn: false,
    markerSize: 28,
  },
  {
    key: 'food-drink',
    sourceIndex: 18,
    group: 'collectibles',
    name: 'Еда, напитки и цветы',
    singular: 'Находка',
    description:
      'Готовая еда, напитки и цветы, которые можно найти и подобрать прямо на улицах города.',
    color: '#ec98a8',
    aliases: ['еда', 'напитки', 'цветы', 'еда напитки и цветы', 'food', 'drink', 'drinks', 'flowers', 'food-drink'],
    defaultOn: false,
    markerSize: 28,
  },
  {
    key: 'silver',
    sourceIndex: 20,
    group: 'collectibles',
    name: 'Серебро',
    singular: 'Серебро',
    description:
      'Серебряные кристаллы, которые можно добыть в городе. Ресурс для крафта и улучшений.',
    color: '#c7dbe4',
    aliases: ['серебро', 'кристалл', 'silver'],
    defaultOn: false,
    markerSize: 30,
  },

  // ── Город и ориентиры ────────────────────────────────────────────────────
  {
    key: 'teleporter',
    sourceIndex: 9,
    group: 'city',
    name: 'Когнито-пины',
    singular: 'Когнито-пин',
    description:
      'Точки быстрого перемещения по Сильвернии. Активируйте пин, чтобы открыть телепорт.',
    color: '#62d2d8',
    aliases: [
      'телепорт',
      'точка телепорта',
      'быстрое перемещение',
      'когнито-пин',
      'cognito pin',
      'teleporter',
      'pin',
      'аднотация',
    ],
    defaultOn: true,
    markerSize: 36,
  },
  {
    key: 'landmark',
    sourceIndex: 13,
    group: 'city',
    name: 'Достопримечательности',
    singular: 'Достопримечательность',
    description:
      'Приметные здания, площади и улицы Сильвернии, по которым удобно ориентироваться в городе.',
    color: '#86cba4',
    aliases: ['достопримечательность', 'ориентир', 'здание', 'улица', 'площадь', 'landmark', 'place'],
    defaultOn: true,
    markerSize: 38,
  },
  {
    key: 'dungeon',
    sourceIndex: 10,
    group: 'city',
    name: 'Всеобщие кошмары',
    singular: 'Всеобщий кошмар',
    description:
      'Входы во Всеобщие кошмары — искажённые скверной пространства Дворцов разума. Внутри ждут загадки, сражения и печати скверны.',
    color: '#b284eb',
    aliases: ['подземелье', 'данж', 'кошмар', 'всеобщий кошмар', 'dungeon', 'nightmare', 'collective nightmare'],
    defaultOn: true,
    markerSize: 36,
  },
  {
    key: 'boss',
    sourceIndex: 11,
    group: 'city',
    name: 'Волны скверны',
    singular: 'Волна скверны',
    description:
      'Испытания «Волна скверны»: коснитесь шипа кощунства и удержите натиск врагов, пока идёт таймер.',
    color: '#ea655b',
    aliases: ['босс', 'волна скверны', 'испытание', 'corrupting tide', 'boss', 'tide'],
    defaultOn: true,
    markerSize: 37,
  },
  {
    key: 'shop',
    sourceIndex: 12,
    group: 'city',
    name: 'Магазины',
    singular: 'Магазин',
    description:
      'Торговые точки города, где можно купить еду, напитки и другие товары.',
    color: '#ecc76c',
    aliases: ['магазин', 'лавка', 'пиццерия', 'мороженое', 'shop', 'store'],
    defaultOn: true,
    markerSize: 35,
  },
  {
    key: 'observation',
    sourceIndex: 14,
    group: 'city',
    name: 'Точки обзора',
    singular: 'Точка обзора',
    description:
      'Интерактивные точки, которые можно осмотреть способностью детектива «Осмотр». Иногда приносят небольшие награды и сведения о городе.',
    color: '#77a7d9',
    aliases: ['точка обзора', 'обзор', 'осмотр', 'наблюдение', 'слухи', 'observation', 'viewpoint', 'gossip'],
    defaultOn: false,
    markerSize: 29,
  },
];

export const CATEGORY_BY_KEY: Record<CategoryKey, Category> = Object.fromEntries(
  CATEGORIES.map((category) => [category.key, category]),
) as Record<CategoryKey, Category>;

export const CATEGORY_BY_SOURCE_INDEX: Record<number, Category> = Object.fromEntries(
  CATEGORIES.map((category) => [category.sourceIndex, category]),
);

export const CATEGORIES_BY_GROUP: Record<GroupId, Category[]> = {
  resources: CATEGORIES.filter((category) => category.group === 'resources'),
  collectibles: CATEGORIES.filter((category) => category.group === 'collectibles'),
  city: CATEGORIES.filter((category) => category.group === 'city'),
};

export const DEFAULT_ACTIVE_KEYS: CategoryKey[] = CATEGORIES.filter(
  (category) => category.defaultOn,
).map((category) => category.key);

export const ALL_CATEGORY_KEYS: CategoryKey[] = CATEGORIES.map((category) => category.key);
