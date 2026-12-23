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
  // ── Документы, записки и письма (47) ─────────────────────────────────────
  'Understanding the Silverium Conspiracy (Part I)': {
    title: 'Разбирая заговор сильвериума (часть I)',
    description: 'Документ о тайнах сильвериума и закулисных интригах Сильвернии.',
    aliases: ['заговор', 'сильвериум', 'silverium conspiracy'],
  },
  'Letter in the Corner': {
    title: 'Письмо в углу',
    description: 'Оставленное в укромном углу письмо.',
    aliases: ['письмо', 'letter in the corner'],
  },
  "Report: A Chef's Hat": {
    title: 'Отчёт: колпак шеф-повара',
    description: 'Заметка-отчёт об истории с поварским колпаком.',
    aliases: ['отчёт', 'повар', 'шеф', 'chef hat'],
  },
  'River Constabulary Public Notice': {
    title: 'Объявление Констебулярии Ривер',
    description: 'Официальное публичное уведомление городской полиции.',
    aliases: ['объявление', 'констебулярия', 'полиция', 'public notice'],
  },
  'Poems of Yore: Fragment IV': {
    title: 'Стихи былых времён: фрагмент IV',
    description: 'Отрывок старинного поэтического сборника.',
    aliases: ['стихи', 'фрагмент', 'poems of yore'],
  },
  'Handbook for the Novice Maid': {
    title: 'Пособие для начинающей горничной',
    description: 'Памятка с правилами этикета и службы горничных Сильвернии.',
    aliases: ['пособие', 'горничная', 'handbook', 'novice maid'],
  },
  'About the Bacchic Roll of Honour': {
    title: 'О Вакхической доске почёта',
    description: 'Запись о завсегдатаях и традициях Вакхической доски почёта.',
    aliases: ['доска почёта', 'вакхическая', 'bacchic'],
  },
  'The Ruin of Gin': {
    title: 'Гибель джина',
    description: 'Старинная памфлетная брошюра о вреде джина.',
    aliases: ['джин', 'гибель', 'ruin of gin'],
  },
  'Old Love Letter': {
    title: 'Старое любовное письмо',
    description: 'Пожелтевшее от времени личное письмо.',
    aliases: ['письмо', 'любовное', 'old love letter'],
  },
  'Saint Society Admission Flyer': {
    title: 'Листовка о приёме в Общество Святых',
    description: 'Рекламная листовка с условиями вступления в Общество Святых.',
    aliases: ['листовка', 'общество святых', 'saint society'],
  },
  'Abbey Housing Regulations': {
    title: 'Правила проживания в аббатстве',
    description: 'Устав и порядок проживания при аббатстве.',
    aliases: ['правила', 'аббатство', 'abbey housing'],
  },
  'Municipal Government Payment Reminder': {
    title: 'Уведомление муниципалитета об оплате',
    description: 'Официальное напоминание о городских сборах.',
    aliases: ['муниципалитет', 'оплата', 'payment reminder'],
  },
  'Spiritual Practice': {
    title: 'Духовная практика',
    description: 'Заметки о духовных упражнениях и наставлениях.',
    aliases: ['духовная практика', 'spiritual practice'],
  },
  'Charity Sale Notice': {
    title: 'Объявление о благотворительной распродаже',
    description: 'Афиша квартальной благотворительной ярмарки.',
    aliases: ['благотворительная', 'распродажа', 'charity sale'],
  },
  "This Week's Abbey Menu": {
    title: 'Меню аббатства на эту неделю',
    description: 'Расписание трапез аббатства на текущую неделю.',
    aliases: ['меню', 'аббатство', 'abbey menu'],
  },
  'Literature Through the Ages: Silvernian History in "Izea of the Far Seas"': {
    title: 'Литература сквозь века: история Сильвернии в «Изее далёких морей»',
    description: 'Литературный очерк об отражении истории Сильвернии в книге «Изея далёких морей».',
    aliases: ['литература', 'изея', 'история сильвернии', 'izea'],
  },
  'Unbelievable News Research Society Handbook': {
    title: 'Справочник Общества изучения невероятных новостей',
    description: 'Материалы расследований необъяснимых явлений в Сильвернии.',
    aliases: ['справочник', 'общество', 'невероятных новостей', 'unbelievable news'],
  },
  'Market Noticeboard': {
    title: 'Рыночная доска объявлений',
    description: 'Свежие объявления торговцев и жителей рынка.',
    aliases: ['рынок', 'доска объявлений', 'market noticeboard'],
  },
  "Queen's Arts Festival Flyer": {
    title: 'Афиша Королевского фестиваля искусств',
    description: 'Приглашение на городской фестиваль искусств.',
    aliases: ['фестиваль', 'искусств', 'arts festival'],
  },
  'Discarded Flyer': {
    title: 'Выброшенная листовка',
    description: 'Смятая рекламная листовка на улице.',
    aliases: ['листовка', 'discarded flyer'],
  },
  'Tattered Notebook': {
    title: 'Потрёпанная записная книжка',
    description: 'Старая записная книжка с потрёпанными страницами.',
    aliases: ['блокнот', 'записная книжка', 'tattered notebook'],
  },
  'Messily-Written Diary': {
    title: 'Небрежно исписанный дневник',
    description: 'Личный дневник с торопливыми записями.',
    aliases: ['дневник', 'messily written diary'],
  },
  'Memento Card': {
    title: 'Памятная карточка',
    description: 'Небольшая памятная открытка с подписью.',
    aliases: ['карточка', 'открытка', 'memento card'],
  },
  'Choose Once, Rest Easy for Life': {
    title: 'Выбери раз — живи спокойно всю жизнь',
    description: 'Рекламный буклет страховой или погребальной конторы.',
    aliases: ['буклет', 'choose once'],
  },
  'Stained Letter': {
    title: 'Запачканное письмо',
    description: 'Письмо с пятнами чернил и грязи.',
    aliases: ['письмо', 'stained letter'],
  },
  'Hardback Diary': {
    title: 'Дневник в твёрдом переплёте',
    description: 'Аккуратный дневник в плотной обложке.',
    aliases: ['дневник', 'hardback diary'],
  },
  'To Finley': {
    title: 'Финли',
    description: 'Личное письмо, адресованное Финли.',
    aliases: ['финли', 'письмо', 'to finley'],
  },
  'A Yellowed Letter': {
    title: 'Пожелтевшее письмо',
    description: 'Старинное письмо на пожелтевшей бумаге.',
    aliases: ['письмо', 'пожелтевшее', 'yellowed letter'],
  },
  'Voicepipe Café: Complimentary Pamphlet': {
    title: 'Кафе «Голосовая труба»: подарочный буклет',
    description: 'Бесплатный рекламный буклет кафе «Голосовая труба».',
    aliases: ['кафе', 'буклет', 'voicepipe'],
  },
  'NOTICE OF APPOINTMENT': {
    title: 'Приказ о назначении',
    description: 'Официальное уведомление о должностном назначении.',
    aliases: ['приказ', 'назначение', 'notice of appointment'],
  },
  'Royal Bank Services Guide': {
    title: 'Справочник услуг Королевского банка',
    description: 'Памятка для клиентов Королевского банка Сильвернии.',
    aliases: ['банк', 'справочник', 'royal bank services'],
  },
  'Solferino Brochure': {
    title: 'Брошюра «Сольферино»',
    description: 'Рекламная брошюра торгового дома «Сольферино».',
    aliases: ['брошюра', 'сольферино', 'solferino'],
  },
  'Hearts and Arrows Brochure': {
    title: 'Брошюра «Сердца и стрелы»',
    description: 'Каталог и брошюра бутика «Сердца и стрелы».',
    aliases: ['брошюра', 'сердца и стрелы', 'hearts and arrows'],
  },
  'Letter Paper': {
    title: 'Почтовый лист',
    description: 'Лист бумаги с недописанным письмом.',
    aliases: ['письмо', 'лист', 'letter paper'],
  },
  'Journal Notebook': {
    title: 'Журнальная тетрадь',
    description: 'Тетрадь с путевыми и служебными заметками.',
    aliases: ['тетрадь', 'журнал', 'journal notebook'],
  },
  'Guess Where I Am': {
    title: 'Угадай, где я',
    description: 'Загадочная записка-послание.',
    aliases: ['записка', 'угадай', 'guess where i am'],
  },
  'A Call for Harmony': {
    title: 'Призыв к согласию',
    description: 'Городская листовка с призывом к миру и согласию.',
    aliases: ['призыв', 'согласие', 'call for harmony'],
  },
  'Anonymous Intel': {
    title: 'Анонимная сводка',
    description: 'Тайная записка с анонимными сведениями.',
    aliases: ['сводка', 'анонимная', 'anonymous intel'],
  },
  'Explore the Quadric Emporium with Grandad McBarley': {
    title: 'Прогулка по Квадрик Эмпориуму с дедушкой Макбарли',
    description: 'Путеводитель по лавкам Квадрик Эмпориума.',
    aliases: ['квадрик', 'макбарли', 'путеводитель', 'mcbarley'],
  },
  'New at the Trade Fair Poster': {
    title: 'Афиша новинок торговой ярмарки',
    description: 'Плакат с анонсом новых товаров на городской ярмарке.',
    aliases: ['ярмарка', 'афиша', 'плакат', 'trade fair'],
  },
  'Silverium Craft Exhibition Poster': {
    title: 'Афиша выставки изделий из сильвериума',
    description: 'Плакат городской выставки мастеров сильвериума.',
    aliases: ['выставка', 'сильвериум', 'афиша', 'craft exhibition'],
  },
  'Call to Pilgrimage': {
    title: 'Зов к паломничеству',
    description: 'Религиозное воззвание о паломничестве.',
    aliases: ['паломничество', 'call to pilgrimage'],
  },
  'The Legend of Silverfist': {
    title: 'Легенда о Серебряном Кулаке',
    description: 'Городская легенда о герое по прозвищу Серебряный Кулак.',
    aliases: ['легенда', 'серебряный кулак', 'silverfist'],
  },
  'Shakily-Written Note': {
    title: 'Записка, написанная дрожащей рукой',
    description: 'Торопливая записка со сбивчивым почерком.',
    aliases: ['записка', 'дрожащей', 'shakily written'],
  },
  'Slightly Musty Note': {
    title: 'Слегка затхлая записка',
    description: 'Отсыревшая записка, пролежавшая долгое время.',
    aliases: ['записка', 'затхлая', 'musty note'],
  },
  'Bloodstained Note': {
    title: 'Записка со следами крови',
    description: 'Тревожная записка с тёмными пятнами на краю.',
    aliases: ['записка', 'кровь', 'bloodstained note'],
  },
  'Scratch-Marked Note': {
    title: 'Записка со следами царапин',
    description: 'Повреждённая царапинами записка.',
    aliases: ['записка', 'царапины', 'scratch marked'],
  },
};
