export type GroupId = 'resources' | 'collectibles' | 'challenges' | 'city';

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
  | 'record'
  | 'story'
  | 'teleporter'
  | 'landmark'
  | 'dungeon'
  | 'boss'
  | 'adversary'
  | 'commission'
  | 'crisis'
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
    id: 'collectibles',
    name: 'Находки и коллекции',
    hint: 'Сундуки, головоломки, посылки, уличные слухи, записки и шары',
  },
  {
    id: 'challenges',
    name: 'Испытания и события',
    hint: 'Зачистки кварталов, боссы, кошмары и поручения',
  },
  {
    id: 'resources',
    name: 'Ресурсы',
    hint: 'Материалы для возвышения героев',
  },
  {
    id: 'city',
    name: 'Город и ориентиры',
    hint: 'Когнито-пины, магазины, достопримечательности и сюжетные места',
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
      'Сундуки с наградами: обычные, изысканные, великолепные и праздничные. Часть из них заперта или спрятана.',
    color: '#e6bd62',
    aliases: ['сундук', 'сундуки', 'обычный сундук', 'изысканный сундук', 'великолепный сундук', 'праздничный сундук', 'chest', 'treasure', 'treasure chest'],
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
      'Светящиеся посылки с крыльями. Их можно подобрать на улице и доставить в почтовое отделение «Почта „Воробей“».',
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
      'Мини-загадки и интерактивные испытания: настенные лабиринты, настройка освещения, перезапуск спинотрода, отключение сети и сейфы.',
    color: '#b18bf0',
    aliases: ['головоломка', 'загадка', 'мини-загадка', 'сейф', 'спинотрод', 'лабиринт', 'puzzle', 'enigma', 'riddle'],
    defaultOn: true,
    markerSize: 33,
  },
  {
    key: 'observation',
    sourceIndex: 14,
    group: 'collectibles',
    name: 'Уличные слухи',
    singular: 'Уличный слух',
    description:
      'Городские таблички, афиши и точки осмотра с местными слухами. Засчитываются в прогресс исследования квартала и приносят унции.',
    color: '#77a7d9',
    aliases: ['точка обзора', 'уличный слух', 'уличные слухи', 'обзор', 'осмотр', 'наблюдение', 'слухи', 'observation', 'viewpoint', 'streetside gossip', 'gossip'],
    defaultOn: true,
    markerSize: 31,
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
    key: 'record',
    sourceIndex: 18,
    group: 'collectibles',
    name: 'Аудиозаписи',
    singular: 'Аудиозапись',
    description:
      'Коллекционные пластинки и записи «Магнитной киматики», разбросанные по кварталам Сильвернии.',
    color: '#c79564',
    aliases: ['аудиозапись', 'аудиозаписи', 'магнитная киматика', 'киматика', 'пластинка', 'records', 'magnetic cymatics', 'аудио'],
    defaultOn: true,
    markerSize: 31,
  },
  {
    key: 'mailbox',
    sourceIndex: 16,
    group: 'collectibles',
    name: 'Почтовые ящики',
    singular: 'Почтовый ящик',
    description:
      'Интерактивные городские почтовые ящики — засчитываются в «Переработку ресурсов» квартала и дают награду при осмотре.',
    color: '#e17c54',
    aliases: ['почтовый ящик', 'почта', 'ящик', 'mailbox', 'postbox'],
    defaultOn: true,
    markerSize: 30,
  },
  {
    key: 'ounce',
    sourceIndex: 7,
    group: 'collectibles',
    name: 'Унции',
    singular: 'Тайник с унциями',
    description:
      'Спрятанные городские тайники с антикварными монетами (унциями).',
    color: '#e8d36e',
    aliases: ['унции', 'унция', 'оунс', 'оунсы', 'монеты', 'ounce', 'antique coin'],
    defaultOn: true,
    markerSize: 32,
  },
  {
    key: 'story',
    sourceIndex: 19,
    group: 'city',
    name: 'Сюжетные места',
    singular: 'Сюжетное место',
    description: 'Места, связанные с сюжетными расследованиями и событиями истории Сильвернии.',
    color: '#ec98a8',
    aliases: ['сюжет', 'сюжетное место', 'история', 'story', 'story location'],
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
      'Точки быстрого перемещения (аннотации) по Сильвернии. Активируйте пин, чтобы открыть телепорт и восстановить здоровье отряда.',
    color: '#62d2d8',
    aliases: [
      'телепорт',
      'точка телепорта',
      'быстрое перемещение',
      'когнито-пин',
      'аннотация',
      'cognito pin',
      'teleporter',
      'pin',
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
    group: 'challenges',
    name: 'Всеобщие кошмары',
    singular: 'Всеобщий кошмар',
    description:
      'Входы во Всеобщие кошмары — искажённые скверной пространства Дворцов разума. Внутри ждут загадки, сражения и печати скверны.',
    color: '#9eaef2',
    aliases: ['подземелье', 'данж', 'кошмар', 'всеобщий кошмар', 'dungeon', 'nightmare', 'collective nightmare'],
    defaultOn: true,
    markerSize: 36,
  },
  {
    key: 'boss',
    sourceIndex: 11,
    group: 'challenges',
    name: 'Зачистка квартала',
    singular: 'Зачистка квартала',
    description:
      'Боевые события кварталов: зачистка заражённых областей, спасение заложников и волны скверны.',
    color: '#ea655b',
    aliases: [
      'босс',
      'волна скверны',
      'зачистка квартала',
      'зачистка зараженной области',
      'спасение заложников',
      'испытание',
      'borough blitz',
      'contamination clearance',
      'rescue hostages',
      'corrupting tide',
      'boss',
      'tide',
    ],
    defaultOn: true,
    markerSize: 36,
  },
  {
    key: 'adversary',
    sourceIndex: 20,
    group: 'challenges',
    name: 'Опасные личности',
    singular: 'Опасная личность',
    description:
      'Особо опасные элитные противники и мировые боссы на улицах и площадях Сильвернии.',
    color: '#e05b6d',
    aliases: ['опасная личность', 'опасные личности', 'сильный противник', 'сильные противники', 'босс', 'элитный враг', 'мировой босс', 'perilous personage', 'powerful adversary', 'adversary'],
    defaultOn: true,
    markerSize: 37,
  },
  {
    key: 'commission',
    sourceIndex: 21,
    group: 'challenges',
    name: 'Случайные поручения',
    singular: 'Случайное поручение',
    description:
      'Динамические городские испытания: поимка энергоклетки, побег кошек и королевский конный турнир.',
    color: '#7ab4f0',
    aliases: [
      'случайное поручение',
      'обычное поручение',
      'обычные поручения',
      'поимка энергоклетки',
      'побег кошек',
      'кошачий побег',
      'конный турнир',
      'casual commissions',
      'voltacell containment',
      'feline breakout',
      'royal equestrian tournament',
    ],
    defaultOn: true,
    markerSize: 34,
  },
  {
    key: 'crisis',
    sourceIndex: 22,
    group: 'challenges',
    name: 'Устранение угрозы',
    singular: 'Устранение угрозы',
    description:
      'Крупные городские операции: совместный патруль и особое реагирование.',
    color: '#8aa8f2',
    aliases: ['устранение угрозы', 'кризис разрешён', 'совместный патруль', 'особое реагирование', 'crisis resolved', 'joint patrol', 'special response'],
    defaultOn: true,
    markerSize: 35,
  },
  {
    key: 'shop',
    sourceIndex: 12,
    group: 'city',
    name: 'Магазины',
    singular: 'Магазин',
    description:
      'Кафе, рестораны, книжные, мебельные и другие торговые лавки Сильвернии.',
    color: '#ecc76c',
    aliases: ['магазин', 'лавка', 'кафе', 'пиццерия', 'мороженое', 'shop', 'store'],
    defaultOn: false,
    markerSize: 34,
  },
];

export const CATEGORY_BY_KEY: Record<CategoryKey, Category> = Object.fromEntries(
  CATEGORIES.map((category) => [category.key, category]),
) as Record<CategoryKey, Category>;

export const CATEGORY_BY_SOURCE_INDEX: Record<number, Category> = Object.fromEntries(
  CATEGORIES.map((category) => [category.sourceIndex, category]),
);

export const CATEGORIES_BY_GROUP: Record<GroupId, Category[]> = {
  collectibles: CATEGORIES.filter((category) => category.group === 'collectibles'),
  challenges: CATEGORIES.filter((category) => category.group === 'challenges'),
  resources: CATEGORIES.filter((category) => category.group === 'resources'),
  city: CATEGORIES.filter((category) => category.group === 'city'),
};

export const DEFAULT_ACTIVE_KEYS: CategoryKey[] = CATEGORIES.filter(
  (category) => category.defaultOn,
).map((category) => category.key);

export const ALL_CATEGORY_KEYS: CategoryKey[] = CATEGORIES.map((category) => category.key);
