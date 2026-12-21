export interface PlaceOverride {
  title: string;
  description: string;
  aliases: string[];
}

/**
 * Локализованные названия и описания для именованных мест.
 * Ключ — исходное английское имя метки из набора данных.
 */
export const PLACE_OVERRIDES: Record<string, PlaceOverride> = {
  'S.T.A.T.S.': {
    title: 'S.T.A.T.S.',
    description:
      'Редакция главной городской газеты. Именно здесь рождаются самые громкие заголовки и скандалы Сильвернии.',
    aliases: ['статс', 'stats', 'газета', 'пресса', 'редакция'],
  },
  'River Constabulary': {
    title: 'Констебулярия Ривер',
    description:
      'Городская полиция Сильвернии, основанная указом покойной королевы.',
    aliases: ['полиция', 'констебулярия', 'river constabulary', 'constabulary', 'участок'],
  },
  'The Corner Clinic': {
    title: 'Угловая клиника',
    description:
      'Городская клиника, которую местные называют Клиникой мёртвых: здесь проводят вскрытия и экспертизы.',
    aliases: ['клиника', 'больница', 'corner clinic', 'clinic', 'морг', 'угловая клиника'],
  },
  'Freemen Square': {
    title: 'Фрименс-сквер',
    description: 'Городская площадь в северо-восточной части Сильвернии.',
    aliases: ['площадь', 'square', 'freemen', 'фрименс'],
  },
  'Royal Bank': {
    title: 'Королевский банк',
    description:
      'Главный банк города и одно из самых охраняемых зданий Сильвернии.',
    aliases: ['банк', 'royal bank', 'bank', 'королевский банк'],
  },
  'Quadric Emporium': {
    title: 'Квадрик Эмпориум',
    description:
      'Торговая галерея и выставочный центр, где проходят ярмарки и выставки.',
    aliases: ['квадрик', 'эмпориум', 'торговый центр', 'quadric', 'emporium', 'галерея'],
  },
  'Toroid Spine': {
    title: 'Ось Тороида',
    description: 'Центральный шпиль Тороида — архитектурная ось города.',
    aliases: ['тороид', 'шпиль', 'toroid', 'spine', 'ось тороида'],
  },
  'Skea Private Hospital': {
    title: 'Частная больница «Скеа»',
    description: 'Частная лечебница на севере Сильвернии.',
    aliases: ['больница', 'госпиталь', 'скеа', 'skea', 'hospital'],
  },
  "Midsummer Night's Ballroom": {
    title: 'Бальный зал «Сон в летнюю ночь»',
    description:
      'Роскошный бальный зал, где проводит вечера знать Сильвернии.',
    aliases: ['бальный зал', 'бал', 'midsummer', 'ballroom', 'сон в летнюю ночь'],
  },
  'Sparrow Post': {
    title: 'Почта «Воробей»',
    description:
      'Городское почтовое отделение. Сюда приносят потерянные посылки.',
    aliases: ['почта', 'sparrow post', 'sparrow', 'воробей', 'посылки'],
  },
  'Hypnos Garden': {
    title: 'Сад Гипноса',
    description: 'Тенистый сад в северной части города.',
    aliases: ['сад', 'гипнос', 'hypnos', 'garden', 'сад гипноса'],
  },
  'Riverbank Park': {
    title: 'Прибрежный парк',
    description: 'Парк на набережной — зелёный уголок у самой воды.',
    aliases: ['парк', 'набережная', 'riverbank', 'park', 'прибрежный парк'],
  },
  'Old Tower': {
    title: 'Старая башня',
    description: 'Старинная башня, пережившая не одно поколение правителей.',
    aliases: ['башня', 'old tower', 'tower', 'старая башня'],
  },
  'United Mining Industry Tower': {
    title: 'Башня ЕДК',
    description:
      'Штаб-квартира Объединённой горнодобывающей корпорации (ЕДК).',
    aliases: ['едк', 'башня едк', 'корпорация', 'umi', 'united mining industry', 'tower'],
  },
  'Bushes Street': {
    title: 'Улица Бушес',
    description: 'Тихая улица в северо-западной части города.',
    aliases: ['улица', 'bushes', 'bushes street', 'бушес'],
  },
  'Bridgehead Street': {
    title: 'Улица Бриджхед',
    description: 'Улица района Бриджхед, ведущая к северным мостам.',
    aliases: ['улица', 'бриджхед', 'bridgehead', 'bridgehead street'],
  },
  'Gourmet Market': {
    title: 'Гастрономический рынок',
    description: 'Рынок со свежими продуктами и уличными лавками.',
    aliases: ['рынок', 'гастрономический', 'gourmet', 'market'],
  },
  'High Street': {
    title: 'Хай-стрит',
    description: 'Одна из главных торговых улиц города.',
    aliases: ['улица', 'хай-стрит', 'high street', 'high'],
  },
  "Jon's Pizza": {
    title: "Jon's Pizza",
    description: 'Пиццерия на улицах Сильвернии.',
    aliases: ['пицца', 'пиццерия', 'джон', 'jon', 'pizza', "jon's pizza"],
  },
  'Gelato & Chill': {
    title: 'Gelato & Chill',
    description: 'Кафе-мороженое.',
    aliases: ['мороженое', 'джелато', 'гелато', 'gelato', 'chill', 'gelato & chill', 'кафе'],
  },
};
