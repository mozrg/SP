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
  'In-Time Newsstand': {
    title: 'Газетный киоск «Вовремя»',
    description:
      'Городской газетный киоск со свежими выпусками прессы и последними новостями Сильвернии.',
    aliases: ['киоск', 'газета', 'вовремя', 'in-time', 'newsstand'],
  },
  "Jon's Pizza": {
    title: 'Пиццерия Джона',
    description: 'Пиццерия на улицах Сильвернии.',
    aliases: ['пицца', 'пиццерия', 'джон', 'jon', 'pizza', "jon's pizza"],
  },
  'Gelato & Chill': {
    title: 'Gelato & Chill',
    description: 'Кафе-мороженое на улицах Сильвернии.',
    aliases: ['мороженое', 'джелато', 'гелато', 'gelato', 'chill', 'gelato & chill', 'кафе'],
  },
  // ── Всеобщие кошмары (5) ─────────────────────────────────────────────────
  "Collective Nightmares: A Stone's Throw Away": {
    title: 'Всеобщий кошмар: Рукой подать',
    description:
      'Вход во Всеобщий кошмар «Рукой подать» — искажённое скверной пространство Дворца разума.',
    aliases: ['кошмар', 'всеобщий кошмар', 'рукой подать', 'stone throw away', 'collective nightmares'],
  },
  'Collective Nightmares: Rekindling the Spark': {
    title: 'Всеобщий кошмар: Разжигая искру',
    description:
      'Вход во Всеобщий кошмар «Разжигая искру» — искажённое скверной пространство Дворца разума.',
    aliases: ['кошмар', 'всеобщий кошмар', 'разжигая искру', 'rekindling the spark', 'collective nightmares'],
  },
  'Collective Nightmares: A Walk in the Clouds': {
    title: 'Всеобщий кошмар: Прогулка в облаках',
    description:
      'Вход во Всеобщий кошмар «Прогулка в облаках» — искажённое скверной пространство Дворца разума.',
    aliases: ['кошмар', 'всеобщий кошмар', 'прогулка в облаках', 'walk in the clouds', 'collective nightmares'],
  },
  'Collective Nightmares: Beacon of Light': {
    title: 'Всеобщий кошмар: Маяк света',
    description:
      'Вход во Всеобщий кошмар «Маяк света» — искажённое скверной пространство Дворца разума.',
    aliases: ['кошмар', 'всеобщий кошмар', 'маяк света', 'beacon of light', 'collective nightmares'],
  },
  'Collective Nightmares: Watch Your Steps': {
    title: 'Всеобщий кошмар: Смотри под ноги',
    description:
      'Вход во Всеобщий кошмар «Смотри под ноги» — искажённое скверной пространство Дворца разума.',
    aliases: ['кошмар', 'всеобщий кошмар', 'смотри под ноги', 'watch your steps', 'collective nightmares'],
  },
  // ── Сюжетные места (3 именованных) ───────────────────────────────────────
  'Crime Scene': {
    title: 'Место преступления',
    description: 'Ключевая точка сюжетного расследования в Сильвернии.',
    aliases: ['преступление', 'место преступления', 'расследование', 'crime scene'],
  },
  'Float Parade': {
    title: 'Парад платформ',
    description: 'Место проведения городского парада праздничных платформ.',
    aliases: ['парад', 'платформы', 'праздник', 'float parade'],
  },
  'Police Station': {
    title: 'Полицейский участок',
    description: 'Участок Констебулярии Ривер, связанный с сюжетным расследованием.',
    aliases: ['полиция', 'участок', 'констебулярия', 'police station'],
  },
  // ── Магазины, кафе и лавки (18) ──────────────────────────────────────────
  '897 Roastery': {
    title: 'Обжарочная «897»',
    description: 'Кофейная обжарочная с ароматными зёрнами и свежесваренным кофе.',
    aliases: ['кофе', 'кофейня', 'обжарочная', '897', 'roastery'],
  },
  'Burgerstack Masters': {
    title: 'Бургерная «Мастера бургеров»',
    description: 'Городская закусочная с многоэтажными бургерами.',
    aliases: ['бургер', 'бургерная', 'закусочная', 'burgerstack', 'masters'],
  },
  'Charcoal Grill': {
    title: 'Гриль на углях',
    description: 'Заведение с блюдами, приготовленными на открытых углях.',
    aliases: ['гриль', 'угли', 'ресторан', 'charcoal grill'],
  },
  'Cocoa Confectioner': {
    title: 'Кондитерская «Какао»',
    description: 'Лавка сладостей, шоколада и выпечки ручной работы.',
    aliases: ['кондитерская', 'какао', 'шоколад', 'сладости', 'cocoa confectioner'],
  },
  'Hearts and Arrows': {
    title: 'Бутик «Сердца и стрелы»',
    description: 'Изысканный городской бутик подарков, украшений и аксессуаров.',
    aliases: ['бутик', 'сердца и стрелы', 'украшения', 'hearts and arrows'],
  },
  'Honey and Milk': {
    title: 'Лавка «Мёд и молоко»',
    description: 'Уютная лавка со свежей выпечкой, десертами и тёплыми напитками.',
    aliases: ['мёд', 'молоко', 'лавка', 'кафе', 'honey and milk'],
  },
  'Magnetic Cymatics': {
    title: 'Музыкальная лавка «Магнитная киматика»',
    description: 'Магазин пластинок, фонографов и коллекционных аудиозаписей.',
    aliases: ['музыка', 'пластинки', 'магнитная киматика', 'magnetic cymatics'],
  },
  McBarley: {
    title: 'Лавка «Макбарли»',
    description: 'Знаменитая городская лавка семьи Макбарли.',
    aliases: ['макбарли', 'лавка', 'mcbarley'],
  },
  'Miss Teak Furniture - Central Toroid Branch': {
    title: 'Мебель мисс Тик — филиал в Центральном тороиде',
    description: 'Мебельный салон мисс Тик в квартале Центрального тороида.',
    aliases: ['мебель', 'мисс тик', 'центральный тороид', 'miss teak furniture'],
  },
  'Miss Teak Furniture - Felix Branch': {
    title: 'Мебель мисс Тик — филиал в Феликсе',
    description: 'Мебельный салон мисс Тик в торговом квартале Феликс.',
    aliases: ['мебель', 'мисс тик', 'феликс', 'miss teak furniture'],
  },
  'Moth & Fire': {
    title: 'Лавка «Мотылёк и пламя»',
    description: 'Атмосферная лавка необычных товаров и диковинок.',
    aliases: ['мотылёк', 'пламя', 'лавка', 'moth and fire', 'moth & fire'],
  },
  'Nightfall Boozers': {
    title: 'Паб «Сумеречные кутилы»',
    description: 'Шумный вечерний паб для завсегдатаев квартала.',
    aliases: ['паб', 'бар', 'сумеречные кутилы', 'nightfall boozers'],
  },
  "Pierre's Kitchen": {
    title: 'Кухня Пьера',
    description: 'Ресторан домашней кухни Пьера.',
    aliases: ['кухня', 'пьер', 'ресторан', 'pierre kitchen'],
  },
  'Solferino Branch': {
    title: 'Филиал «Сольферино»',
    description: 'Торговый филиал дома «Сольферино».',
    aliases: ['сольферино', 'филиал', 'бутик', 'solferino branch'],
  },
  'Sunday Lounge': {
    title: 'Лаунж «Воскресенье»',
    description: 'Спокойный бар-лаунж для неспешного отдыха.',
    aliases: ['лаунж', 'воскресенье', 'бар', 'sunday lounge'],
  },
  'The Old Curiosity Shop': {
    title: 'Лавка древностей',
    description: 'Антикварный магазин со старинными вещами и редкими безделушками.',
    aliases: ['древности', 'антиквариат', 'лавка', 'old curiosity shop'],
  },
  "Willie's Teas and Coffees": {
    title: 'Чай и кофе Вилли',
    description: 'Уютная чайно-кофейная лавка Вилли.',
    aliases: ['чай', 'кофе', 'вилли', 'willie teas and coffees'],
  },
  'Wisdom Books': {
    title: 'Книжный «Мудрость»',
    description: 'Книжный магазин со старинными фолиантами и свежими изданиями.',
    aliases: ['книги', 'книжный', 'мудрость', 'wisdom books'],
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
  // ── Аудиозаписи и пластинки (37) ─────────────────────────────────────────
  "A Midsummer Night's Reverie": {
    title: 'Грёзы в летнюю ночь',
    description: 'Коллекционная аудиозапись с мелодией летних балов Сильвернии.',
    aliases: ['аудиозапись', 'пластинка', 'грёзы', 'midsummer reverie'],
  },
  'A Seam in the Seamless': {
    title: 'Шов на бесшовном',
    description: 'Коллекционная аудиозапись из кварталов Сильвернии.',
    aliases: ['аудиозапись', 'пластинка', 'шов', 'seam in the seamless'],
  },
  'Aromas at Daybreak': {
    title: 'Ароматы на рассвете',
    description: 'Коллекционная аудиозапись утреннего города.',
    aliases: ['аудиозапись', 'пластинка', 'рассвет', 'aromas at daybreak'],
  },
  'Ciphers of the Coffeehouse': {
    title: 'Шифры кофейни',
    description: 'Коллекционная аудиозапись с атмосферой городской кофейни.',
    aliases: ['аудиозапись', 'пластинка', 'шифры', 'кофейня', 'ciphers of the coffeehouse'],
  },
  'Darkened Cathedral of Illumination': {
    title: 'Погружённый во тьму Собор Света',
    description: 'Коллекционная аудиозапись из окрестностей Собора Света.',
    aliases: ['аудиозапись', 'собор света', 'darkened cathedral'],
  },
  'Gathering of Gourmands': {
    title: 'Собрание гурманов',
    description: 'Коллекционная аудиозапись с оживлённым гулом гастрономического квартала.',
    aliases: ['аудиозапись', 'гурманы', 'gathering of gourmands'],
  },
  'Greetings of a Good Neighbour': {
    title: 'Приветствие доброго соседа',
    description: 'Коллекционная аудиозапись спокойного жилого квартала.',
    aliases: ['аудиозапись', 'сосед', 'good neighbour'],
  },
  'Iron and Cinder': {
    title: 'Железо и зола',
    description: 'Коллекционная аудиозапись индустриальных кварталов Сильвернии.',
    aliases: ['аудиозапись', 'железо', 'зола', 'iron and cinder'],
  },
  'Journey of the Argent Strand': {
    title: 'Путешествие по Серебряному берегу',
    description: 'Коллекционная аудиозапись набережной Серебряного берега.',
    aliases: ['аудиозапись', 'серебряный берег', 'argent strand'],
  },
  'Keeper of Case Files': {
    title: 'Хранитель дел',
    description: 'Коллекционная аудиозапись детективных архивов.',
    aliases: ['аудиозапись', 'дела', 'архив', 'keeper of case files'],
  },
  'Leisurely Afternoons': {
    title: 'Неспешные полдни',
    description: 'Коллекционная аудиозапись тихого послеобеденного часа.',
    aliases: ['аудиозапись', 'полдень', 'leisurely afternoons'],
  },
  'Magnetic Cymatics: A Day in Silvernia': {
    title: 'Магнитная киматика: День в Сильвернии',
    description: 'Коллекционная пластинка «Магнитная киматика».',
    aliases: ['магнитная киматика', 'день в сильвернии', 'day in silvernia'],
  },
  'Magnetic Cymatics: A True Detective': {
    title: 'Магнитная киматика: Настоящий детектив',
    description: 'Коллекционная пластинка «Магнитная киматика».',
    aliases: ['магнитная киматика', 'детектив', 'true detective'],
  },
  'Magnetic Cymatics: Bereft of You': {
    title: 'Магнитная киматика: Лишённый тебя',
    description: 'Коллекционная пластинка «Магнитная киматика».',
    aliases: ['магнитная киматика', 'лишённый тебя', 'bereft of you'],
  },
  'Magnetic Cymatics: Clumsy Yet Endearing': {
    title: 'Магнитная киматика: Неуклюжая, но милая',
    description: 'Коллекционная пластинка «Магнитная киматика».',
    aliases: ['магнитная киматика', 'неуклюжая', 'clumsy yet endearing'],
  },
  'Magnetic Cymatics: Deep in the Mind Palace': {
    title: 'Магнитная киматика: В глубинах Дворца разума',
    description: 'Коллекционная пластинка «Магнитная киматика».',
    aliases: ['магнитная киматика', 'дворец разума', 'deep in the mind palace'],
  },
  'Magnetic Cymatics: Gilded Downpour': {
    title: 'Магнитная киматика: Позолоченный ливень',
    description: 'Коллекционная пластинка «Магнитная киматика».',
    aliases: ['магнитная киматика', 'ливень', 'gilded downpour'],
  },
  'Magnetic Cymatics: Interrogation': {
    title: 'Магнитная киматика: Допрос',
    description: 'Коллекционная пластинка «Магнитная киматика».',
    aliases: ['магнитная киматика', 'допрос', 'interrogation'],
  },
  'Magnetic Cymatics: Make Way for the Press!': {
    title: 'Магнитная киматика: Дорогу прессе!',
    description: 'Коллекционная пластинка «Магнитная киматика».',
    aliases: ['магнитная киматика', 'пресса', 'make way for the press'],
  },
  'Magnetic Cymatics: My Beloved Rose': {
    title: 'Магнитная киматика: Моя любимая роза',
    description: 'Коллекционная пластинка «Магнитная киматика».',
    aliases: ['магнитная киматика', 'роза', 'my beloved rose'],
  },
  'Magnetic Cymatics: Scent of Death': {
    title: 'Магнитная киматика: Запах смерти',
    description: 'Коллекционная пластинка «Магнитная киматика».',
    aliases: ['магнитная киматика', 'запах смерти', 'scent of death'],
  },
  'Magnetic Cymatics: Sharp as a Tack': {
    title: 'Магнитная киматика: Остра как бритва',
    description: 'Коллекционная пластинка «Магнитная киматика».',
    aliases: ['магнитная киматика', 'бритва', 'sharp as a tack'],
  },
  'Magnetic Cymatics: The Enigmatic Maiden': {
    title: 'Магнитная киматика: Загадочная дева',
    description: 'Коллекционная пластинка «Магнитная киматика».',
    aliases: ['магнитная киматика', 'загадочная дева', 'enigmatic maiden'],
  },
  'Magnetic Cymatics: The Novice Maid': {
    title: 'Магнитная киматика: Начинающая горничная',
    description: 'Коллекционная пластинка «Магнитная киматика».',
    aliases: ['магнитная киматика', 'горничная', 'novice maid'],
  },
  'Magnetic Cymatics: The Overture': {
    title: 'Магнитная киматика: Увертюра',
    description: 'Коллекционная пластинка «Магнитная киматика».',
    aliases: ['магнитная киматика', 'увертюра', 'the overture'],
  },
  'Magnetic Cymatics: The Raven': {
    title: 'Магнитная киматика: Ворон',
    description: 'Коллекционная пластинка «Магнитная киматика».',
    aliases: ['магнитная киматика', 'ворон', 'the raven'],
  },
  'Magnetic Cymatics: Upon Your Shoulders': {
    title: 'Магнитная киматика: На твоих плечах',
    description: 'Коллекционная пластинка «Магнитная киматика».',
    aliases: ['магнитная киматика', 'на плечах', 'upon your shoulders'],
  },
  'Private Hospital': {
    title: 'Частная больница',
    description: 'Коллекционная аудиозапись из квартала частной лечебницы.',
    aliases: ['аудиозапись', 'больница', 'private hospital'],
  },
  'Quadric Emporium by Dusk': {
    title: 'Квадрик Эмпориум в сумерках',
    description: 'Коллекционная аудиозапись вечерней торговой галереи.',
    aliases: ['аудиозапись', 'квадрик', 'сумерки', 'quadric emporium'],
  },
  'River of Night': {
    title: 'Ночная река',
    description: 'Коллекционная аудиозапись ночной набережной.',
    aliases: ['аудиозапись', 'река', 'ночь', 'river of night'],
  },
  'Street Corner Pizzeria': {
    title: 'Пиццерия на углу',
    description: 'Коллекционная аудиозапись уличной пиццерии.',
    aliases: ['аудиозапись', 'пиццерия', 'street corner pizzeria'],
  },
  'The Bridge and Flocculent River': {
    title: 'Мост и река Флоккулент',
    description: 'Коллекционная аудиозапись речных мостов Сильвернии.',
    aliases: ['аудиозапись', 'мост', 'река', 'флоккулент', 'flocculent river'],
  },
  "The Children's Afternoon": {
    title: 'Детский полдень',
    description: 'Коллекционная аудиозапись с беззаботной дневной мелодией.',
    aliases: ['аудиозапись', 'детский полдень', 'children afternoon'],
  },
  'The City Awakens': {
    title: 'Город пробуждается',
    description: 'Коллекционная аудиозапись утреннего пробуждения Сильвернии.',
    aliases: ['аудиозапись', 'город пробуждается', 'city awakens'],
  },
  'The Constabulary on Field Duty': {
    title: 'Констебулярия на выезде',
    description: 'Коллекционная аудиозапись с темой патрулей Констебулярии.',
    aliases: ['аудиозапись', 'констебулярия', 'патруль', 'constabulary field duty'],
  },
  'Uptown Glamour': {
    title: 'Лоск верхнего города',
    description: 'Коллекционная аудиозапись фешенебельных проспектов.',
    aliases: ['аудиозапись', 'верхний город', 'uptown glamour'],
  },
  "Vanity's Perfume Salon": {
    title: 'Парфюмерный салон «Тщеславие»',
    description: 'Коллекционная аудиозапись изысканного парфюмерного салона.',
    aliases: ['аудиозапись', 'парфюмерный салон', 'тщеславие', 'vanity perfume salon'],
  },
  // ── Уличные слухи и точки осмотра (110 уникальных + 6 общих с магазинами) ─
  '100% Natural': {
    title: '100% натурально',
    description: 'Вывеска и уличный слух о натуральных товарах лавки.',
    aliases: ['натурально', 'уличный слух', '100 natural'],
  },
  'A closed-down shop.': {
    title: 'Закрытый магазин',
    description: 'Осмотр закрытого магазина со старой вывеской.',
    aliases: ['закрытый магазин', 'лавка', 'closed down shop'],
  },
  'A pattern symmetrical about its centre.': {
    title: 'Узор, симметричный относительно центра',
    description: 'Точка осмотра архитектурного орнамента на улице.',
    aliases: ['узор', 'орнамент', 'симметричный', 'pattern symmetrical'],
  },
  'A retro-style newspaper stand.': {
    title: 'Газетный киоск в ретро-стиле',
    description: 'Старинный газетный стенд на улице Сильвернии.',
    aliases: ['газетный киоск', 'ретро', 'newspaper stand'],
  },
  'A statue that embodies the bravery of the Navy.': {
    title: 'Статуя, воплощающая доблесть флота',
    description: 'Памятная статуя в честь отваги моряков флота.',
    aliases: ['статуя', 'флот', 'моряки', 'statue bravery navy'],
  },
  'A thick layer of dust': {
    title: 'Толстый слой пыли',
    description: 'Заброшенная деталь интерьера, давно покрывшаяся пылью.',
    aliases: ['пыль', 'толстый слой пыли', 'thick layer of dust'],
  },
  'Afternoon Tea Only': {
    title: 'Только послеобеденный чай',
    description: 'Табличка с расписанием чайного салона.',
    aliases: ['чай', 'послеобеденный чай', 'afternoon tea only'],
  },
  'An advert for Siphon Shield.': {
    title: 'Реклама «Сифонного щита»',
    description: 'Уличный рекламный плакат средства «Сифонный щит».',
    aliases: ['реклама', 'сифонный щит', 'siphon shield'],
  },
  "An old style from Queen Isabella's reign.": {
    title: 'Старый стиль эпохи королевы Изабеллы',
    description: 'Архитектурная деталь времён правления королевы Изабеллы.',
    aliases: ['королева изабелла', 'старый стиль', 'queen isabella'],
  },
  'An unmarked pub.': {
    title: 'Паб без вывески',
    description: 'Неприметный питейный зал, известный только местным.',
    aliases: ['паб', 'без вывески', 'unmarked pub'],
  },
  'An unremarkable bookshop.': {
    title: 'Неприметная книжная лавка',
    description: 'Скромная уличная книжная лавка.',
    aliases: ['книжная лавка', 'книги', 'unremarkable bookshop'],
  },
  'Argent Strand Observation Deck': {
    title: 'Смотровая площадка Серебряного берега',
    description: 'Видовая площадка на набережной Серебряного берега.',
    aliases: ['смотровая площадка', 'серебряный берег', 'argent strand observation'],
  },
  'Bank Administration Regulations': {
    title: 'Правила банковского управления',
    description: 'Свод правил и регламент администрации Королевского банка.',
    aliases: ['банк', 'правила', 'bank administration regulations'],
  },
  'Basement Bookshelf': {
    title: 'Книжная полка в подвале',
    description: 'Запылённый книжный стеллаж с заметками и томами.',
    aliases: ['книжная полка', 'подвал', 'basement bookshelf'],
  },
  'Besides a letter, it also contains a police badge': {
    title: 'Помимо письма, здесь лежит полицейский значок',
    description: 'Любопытная находка с письмом и значком Констебулярии.',
    aliases: ['письмо', 'полицейский значок', 'police badge'],
  },
  'Bread Sale!': {
    title: 'Распродажа хлеба!',
    description: 'Уличное объявление пекарни о распродаже свежей выпечки.',
    aliases: ['хлеб', 'распродажа', 'пекарня', 'bread sale'],
  },
  'Bridgehead Primary School': {
    title: 'Начальная школа Бриджхеда',
    description: 'Табличка начальной школы в районе Бриджхед.',
    aliases: ['школа', 'бриджхед', 'bridgehead primary school'],
  },
  'Case Tracking': {
    title: 'Отслеживание дел',
    description: 'Стенд учёта текущих городских расследований.',
    aliases: ['дела', 'отслеживание дел', 'case tracking'],
  },
  'Cathedral of Illumination Renovation Notice': {
    title: 'Объявление о реставрации Собора Света',
    description: 'Городское уведомление о ремонтных работах в Соборе Света.',
    aliases: ['собор света', 'реставрация', 'объявление', 'cathedral renovation'],
  },
  Ceramist: {
    title: 'Мастерская керамики',
    description: 'Уличная витрина и вывеска мастера-керамиста.',
    aliases: ['керамика', 'керамист', 'мастерская', 'ceramist'],
  },
  'Closed-down shop.': {
    title: 'Закрытая лавка',
    description: 'Закрытая торговая лавка с заколоченной витриной.',
    aliases: ['закрытая лавка', 'магазин', 'closed down shop'],
  },
  'Constabulary Notice': {
    title: 'Объявление Констебулярии',
    description: 'Уличное уведомление городской полиции.',
    aliases: ['объявление', 'констебулярия', 'полиция', 'constabulary notice'],
  },
  'Cryptic Message': {
    title: 'Загадочное послание',
    description: 'Таинственная надпись, оставленная на улице.',
    aliases: ['загадочное послание', 'надпись', 'cryptic message'],
  },
  'Daily News': {
    title: 'Ежедневные новости',
    description: 'Стенд со свежей городской прессой и заголовками дня.',
    aliases: ['новости', 'газета', 'daily news'],
  },
  'Encyclopaedia of Poisons and Toxins': {
    title: 'Энциклопедия ядов и токсинов',
    description: 'Редкий справочник о ядах и противоядиях.',
    aliases: ['энциклопедия', 'яды', 'токсины', 'poisons and toxins'],
  },
  'Fateful Encounters': {
    title: 'Судьбоносные встречи',
    description: 'Городская заметка о неожиданных встречах в квартале.',
    aliases: ['судьбоносные встречи', 'fateful encounters'],
  },
  'Fishing Allowed at Flocculent River in Full Flow': {
    title: 'Рыбалка разрешена при полноводье реки Флоккулент',
    description: 'Табличка у набережной с правилами ловли на реке Флоккулент.',
    aliases: ['рыбалка', 'река', 'флоккулент', 'fishing allowed'],
  },
  'Fragrant Teahouse': {
    title: 'Ароматная чайная',
    description: 'Уютная чайная лавка с тонким ароматом свежей заварки.',
    aliases: ['чайная', 'чай', 'fragrant teahouse'],
  },
  'From the Residents of This Thoroughfare to Our Esteemed Drinkers:': {
    title: 'От жителей этой улицы нашим уважаемым выпивохам',
    description: 'Ироничное обращение жильцов квартала к шумным посетителям пабов.',
    aliases: ['жители улицы', 'выпивохи', 'обращение', 'esteemed drinkers'],
  },
  'Gondola Station': {
    title: 'Станция гондол',
    description: 'Пристань и расписание городских гондол.',
    aliases: ['гондола', 'станция гондол', 'пристань', 'gondola station'],
  },
  'Gondola Station Expansion Notice': {
    title: 'Объявление о расширении станции гондол',
    description: 'Уведомление о планах по расширению речной станции гондол.',
    aliases: ['гондола', 'расширение', 'объявление', 'gondola expansion'],
  },
  'Graffitied UMI Poster': {
    title: 'Разрисованный плакат ЕДК',
    description: 'Рекламный плакат корпорации ЕДК, испещрённый уличными граффити.',
    aliases: ['плакат', 'едк', 'граффити', 'graffitied umi poster'],
  },
  'Ground Floor Shop Guide': {
    title: 'Путеводитель по лавкам первого этажа',
    description: 'Схема расположения торговых лавок на первом этаже.',
    aliases: ['путеводитель', 'лавки', 'первый этаж', 'ground floor shop guide'],
  },
  "Heavily worn. By the looks of things, it's used often": {
    title: 'Сильно потёрто — судя по виду, пользуются часто',
    description: 'Следы частого использования на городском объекте.',
    aliases: ['потёрто', 'часто используют', 'heavily worn'],
  },
  'Heavy Duty Bank Anti-Theft Door': {
    title: 'Усиленная противокражная дверь банка',
    description: 'Массивная бронированная дверь банковского хранилища.',
    aliases: ['дверь', 'банк', 'хранилище', 'bank anti-theft door'],
  },
  'High-end boutique.': {
    title: 'Элитный бутик',
    description: 'Витрина дорогого бутика для городской знати.',
    aliases: ['бутик', 'элитный', 'high-end boutique'],
  },
  'Hotel Reverie': {
    title: 'Отель «Грёза»',
    description: 'Вывеска и точка осмотра отеля «Грёза».',
    aliases: ['отель', 'грёза', 'hotel reverie'],
  },
  'La Maison Lestaire': {
    title: 'Дом моды Лестер',
    description: 'Фешенебельный модный дом Сильвернии.',
    aliases: ['дом моды', 'лестер', 'la maison lestaire'],
  },
  'Large Bookshelf': {
    title: 'Большой книжный шкаф',
    description: 'Высокий шкаф, заставленный старинными книгами и папками.',
    aliases: ['книжный шкаф', 'книги', 'large bookshelf'],
  },
  'Lilac Society': {
    title: 'Сиреневое общество',
    description: 'Табличка и слухи о закрытом Сиреневом обществе.',
    aliases: ['сиреневое общество', 'клуб', 'lilac society'],
  },
  'Long-term carer wanted': {
    title: 'Требуется сиделка на длительный срок',
    description: 'Частное объявление о поиске сиделки.',
    aliases: ['сиделка', 'объявление', 'вакансия', 'long-term carer'],
  },
  'Maid Institute, Society, and Services': {
    title: 'Институт, общество и служба горничных',
    description: 'Вывеска городского объединения и школы горничных.',
    aliases: ['горничные', 'институт', 'служба', 'maid institute'],
  },
  "Marianne's Shop": {
    title: 'Лавка Марианны',
    description: 'Уютная квартальная лавка Марианны.',
    aliases: ['марианна', 'лавка', 'marianne shop'],
  },
  'McBarley Toys': {
    title: 'Игрушки Макбарли',
    description: 'Витрина с заводными и мягкими игрушками от Макбарли.',
    aliases: ['игрушки', 'макбарли', 'mcbarley toys'],
  },
  'Memoir Bar Promotional Poster': {
    title: 'Рекламный плакат бара «Мемуар»',
    description: 'Афиша с приглашением на вечерние напитки в бар «Мемуар».',
    aliases: ['бар', 'мемуар', 'плакат', 'memoir bar'],
  },
  Menu: {
    title: 'Меню',
    description: 'Уличная доска с сегодняшним меню заведения.',
    aliases: ['меню', 'кафе', 'menu'],
  },
  'Monthly Special': {
    title: 'Предложение месяца',
    description: 'Табличка со специальным сезонным предложением.',
    aliases: ['предложение месяца', 'акция', 'monthly special'],
  },
  'Museum of Finance': {
    title: 'Музей финансов',
    description: 'Памятная табличка у Музея финансов Сильвернии.',
    aliases: ['музей', 'финансы', 'museum of finance'],
  },
  'Naval Monument': {
    title: 'Морской памятник',
    description: 'Монумент в честь морских походов и флота.',
    aliases: ['памятник', 'морской', 'флот', 'naval monument'],
  },
  'Newly made handicrafts': {
    title: 'Свежие изделия ручной работы',
    description: 'Прилавок с только что изготовленными ремесленными поделками.',
    aliases: ['изделия', 'ручная работа', 'ремесло', 'handicrafts'],
  },
  'Oak & Gold': {
    title: '«Дуб и золото»',
    description: 'Вывеска заведения «Дуб и золото».',
    aliases: ['дуб и золото', 'oak and gold', 'oak & gold'],
  },
  'Old Anchor': {
    title: '«Старый якорь»',
    description: 'Вывеска прибрежного заведения «Старый якорь».',
    aliases: ['старый якорь', 'якорь', 'old anchor'],
  },
  "Old Brown's Cottage": {
    title: 'Домик старого Брауна',
    description: 'Скромный коттедж старого Брауна.',
    aliases: ['домик', 'браун', 'коттедж', 'old brown cottage'],
  },
  'Phone Booth': {
    title: 'Телефонная будка',
    description: 'Городская телефонная будка для срочных звонков.',
    aliases: ['телефон', 'будка', 'phone booth'],
  },
  'Porcelain Whisperer': {
    title: '«Шёпот фарфора»',
    description: 'Лавка тонкого фарфора и декоративной посуды.',
    aliases: ['фарфор', 'шёпот фарфора', 'посуда', 'porcelain whisperer'],
  },
  Postbox: {
    title: 'Почтовый ящик',
    description: 'Уличный почтовый ящик со старыми наклейками и слухами.',
    aliases: ['почтовый ящик', 'почта', 'postbox'],
  },
  'Pour-Over Coffee': {
    title: 'Кофе пуровер',
    description: 'Вывеска кофейни, специализирующейся на ручном заваривании.',
    aliases: ['кофе', 'пуровер', 'pour-over coffee'],
  },
  'Prime retail space for rent': {
    title: 'Сдаётся торговое помещение в лучшем месте',
    description: 'Объявление об аренде торгового помещения на оживлённой улице.',
    aliases: ['аренда', 'помещение', 'объявление', 'retail space for rent'],
  },
  'Professional Tea Set': {
    title: 'Профессиональный чайный сервиз',
    description: 'Витрина с изысканным набором для чайной церемонии.',
    aliases: ['чайный сервиз', 'чай', 'посуда', 'professional tea set'],
  },
  'Provides afternoon tea.': {
    title: 'Здесь подают послеобеденный чай',
    description: 'Уличная табличка уютного заведения с дневным чаепитием.',
    aliases: ['чай', 'послеобеденный чай', 'provides afternoon tea'],
  },
  'Quadric Emporium Stall Openings': {
    title: 'Открытие прилавков в Квадрик Эмпориуме',
    description: 'Объявление о сдаче новых торговых мест в Квадрик Эмпориуме.',
    aliases: ['квадрик', 'прилавки', 'объявление', 'stall openings'],
  },
  'Railbus Station Safety Warning': {
    title: 'Предупреждение о безопасности на станции рельсобуса',
    description: 'Правила безопасности для пассажиров городского рельсобуса.',
    aliases: ['рельсобус', 'станция', 'безопасность', 'railbus safety warning'],
  },
  'Railbus Station Ticket Office': {
    title: 'Касса станции рельсобуса',
    description: 'Билетная касса и расписание рейсов рельсобуса.',
    aliases: ['касса', 'рельсобус', 'билеты', 'railbus ticket office'],
  },
  'Ramshackle food cart.': {
    title: 'Ветхая тележка с едой',
    description: 'Потрёпанная уличная тележка торговца закусками.',
    aliases: ['тележка', 'еда', 'закуски', 'ramshackle food cart'],
  },
  'Recently-renovated shop.': {
    title: 'Недавно отремонтированная лавка',
    description: 'Обновлённая торговая лавка со свежей покраской.',
    aliases: ['лавка', 'ремонт', 'recently renovated shop'],
  },
  'Recruitment Notice': {
    title: 'Объявление о найме',
    description: 'Уличное объявление о наборе работников.',
    aliases: ['найм', 'работа', 'вакансия', 'recruitment notice'],
  },
  'Renshaw Railbus': {
    title: 'Рельсобус Реншоу',
    description: 'Памятная табличка о маршруте рельсобуса Реншоу.',
    aliases: ['рельсобус', 'реншоу', 'renshaw railbus'],
  },
  'Ribot Motors Exhibition Hall': {
    title: 'Выставочный зал «Рибо Моторс»',
    description: 'Демонстрационный зал экипажей и моторов «Рибо Моторс».',
    aliases: ['рибо моторс', 'выставочный зал', 'моторы', 'ribot motors'],
  },
  'Sandwiches, butter, and biscuits.': {
    title: 'Сэндвичи, масло и печенье',
    description: 'Уличная вывеска с перечнем простых закусок к чаю.',
    aliases: ['сэндвичи', 'масло', 'печенье', 'sandwiches butter biscuits'],
  },
  "Scholars' Retreat": {
    title: 'Приют учёных',
    description: 'Тихое место встреч исследователей и книголюбов.',
    aliases: ['приют учёных', 'учёные', 'scholars retreat'],
  },
  'Security personnel wanted': {
    title: 'Требуются охранники',
    description: 'Объявление о найме сотрудников охраны.',
    aliases: ['охрана', 'охранники', 'вакансия', 'security personnel wanted'],
  },
  'Select Ceramics: Limited-Time Sale': {
    title: 'Отборная керамика: ограниченная распродажа',
    description: 'Рекламная афиша сезонной распродажи керамической посуды.',
    aliases: ['керамика', 'распродажа', 'select ceramics'],
  },
  'Set Meals Available': {
    title: 'В продаже комплексные обеды',
    description: 'Вывеска закусочной с предложением дневных обедов.',
    aliases: ['обеды', 'комплексные обеды', 'set meals'],
  },
  'Sharon Haute Couture': {
    title: 'Ателье «Шэрон от-кутюр»',
    description: 'Модное ателье высокой моды в Сильвернии.',
    aliases: ['ателье', 'шэрон', 'мода', 'sharon haute couture'],
  },
  'Sign by the Water': {
    title: 'Вывеска у воды',
    description: 'Табличка с предупреждением на самой кромке набережной.',
    aliases: ['вывеска', 'вода', 'набережная', 'sign by the water'],
  },
  'Skeleton Specimen': {
    title: 'Анатомический скелет',
    description: 'Учебный анатомический экспонат в витрине или кабинете.',
    aliases: ['скелет', 'экспонат', 'анатомия', 'skeleton specimen'],
  },
  'Snack Nuts': {
    title: 'Орешки к закускам',
    description: 'Прилавок с жареными орешками и уличными снеками.',
    aliases: ['орешки', 'закуски', 'snack nuts'],
  },
  'Snowland Ark': {
    title: '«Снежный ковчег»',
    description: 'Вывеска и точка осмотра «Снежного ковчега».',
    aliases: ['снежный ковчег', 'snowland ark'],
  },
  'Solferino (Flagship Shop)': {
    title: '«Сольферино» (флагманский магазин)',
    description: 'Главный магазин торгового дома «Сольферино».',
    aliases: ['сольферино', 'флагманский магазин', 'solferino flagship'],
  },
  'Something seems to be glinting': {
    title: 'Что-то поблёскивает',
    description: 'Любопытный отблеск в укромном уголке квартала.',
    aliases: ['поблёскивает', 'блеск', 'glinting'],
  },
  'Staring intently at the water': {
    title: 'Пристальный взгляд на воду',
    description: 'Точка наблюдения у кромки реки.',
    aliases: ['вода', 'река', 'взгляд', 'staring at the water'],
  },
  'Station Maintenance Office': {
    title: 'Служба обслуживания станции',
    description: 'Технический пост обслуживания транспортной станции.',
    aliases: ['станция', 'обслуживание', 'station maintenance office'],
  },
  'Statue Plinth Inscription': {
    title: 'Надпись на постаменте статуи',
    description: 'Высеченная памятная надпись на основании городской статуи.',
    aliases: ['статуя', 'постамент', 'надпись', 'statue plinth inscription'],
  },
  'Stock Exchange': {
    title: 'Фондовая биржа',
    description: 'Табличка у здания городской фондовой биржи.',
    aliases: ['биржа', 'фондовая биржа', 'финансы', 'stock exchange'],
  },
  'Sunday Lounge Promotional Poster': {
    title: 'Рекламный плакат лаунжа «Воскресенье»',
    description: 'Уличная афиша лаунж-бара «Воскресенье».',
    aliases: ['плакат', 'лаунж', 'воскресенье', 'sunday lounge poster'],
  },
  "Tailor's Workshop": {
    title: 'Мастерская портного',
    description: 'Небольшая портновская мастерская на городской улице.',
    aliases: ['портной', 'мастерская', 'ателье', 'tailor workshop'],
  },
  'Tea Boudoir': {
    title: 'Чайный будуар',
    description: 'Изысканная чайная гостиная.',
    aliases: ['чай', 'будуар', 'tea boudoir'],
  },
  'The "base" is Grandad McBarley': {
    title: '«База» — это дедушка Макбарли',
    description: 'Городской слух о тайном месте сборов у дедушки Макбарли.',
    aliases: ['база', 'дедушка макбарли', 'grandad mcbarley'],
  },
  "The Courser's Workshop": {
    title: 'Мастерская «Скакун»',
    description: 'Ремесленная мастерская с вывеской «Скакун».',
    aliases: ['скакун', 'мастерская', 'courser workshop'],
  },
  'The Silver Spoon': {
    title: '«Серебряная ложка»',
    description: 'Вывеска фешенебельного заведения «Серебряная ложка».',
    aliases: ['серебряная ложка', 'ресторан', 'silver spoon'],
  },
  'The Séance Circle': {
    title: 'Спиритический кружок',
    description: 'Уличный слух о тайных спиритических собраниях.',
    aliases: ['спиритический кружок', 'сеанс', 'seance circle'],
  },
  "The Week's Easy Riddle": {
    title: 'Лёгкая загадка недели',
    description: 'Уличная доска с еженедельной загадкой для прохожих.',
    aliases: ['загадка', 'неделя', 'easy riddle'],
  },
  'The Weight of Peace': {
    title: 'Бремя мира',
    description: 'Памятная табличка с размышлением о цене городского спокойствия.',
    aliases: ['бремя мира', 'мир', 'weight of peace'],
  },
  'The entrance is a popular meeting point.': {
    title: 'У входа часто назначают встречи',
    description: 'Приметное крыльцо, у которого горожане любят назначать свидания и встречи.',
    aliases: ['вход', 'встречи', 'popular meeting point'],
  },
  "The nobility's favourite gown of the year": {
    title: 'Любимое платье знати в этом году',
    description: 'Модная витрина с главным нарядом сезона среди аристократии.',
    aliases: ['платье', 'знать', 'мода', 'favourite gown'],
  },
  'The owner is seldom here.': {
    title: 'Хозяин здесь бывает редко',
    description: 'Слух о заведении, владелец которого почти не появляется на месте.',
    aliases: ['хозяин', 'редко бывает', 'owner seldom here'],
  },
  'The shopkeeper secretly spies for the parents.': {
    title: 'Лавочник тайком присматривает для родителей',
    description: 'Местная сплетня о бдительном хозяине лавки.',
    aliases: ['лавочник', 'родители', 'сплетня', 'shopkeeper spies'],
  },
  'Timeless Classic': {
    title: 'Нестареющая классика',
    description: 'Витрина с классическими образцами городского стиля.',
    aliases: ['классика', 'нестареющая классика', 'timeless classic'],
  },
  "Tippler's Row": {
    title: 'Питейный ряд',
    description: 'Улочка, славящаяся своими трактирами и пабами.',
    aliases: ['питейный ряд', 'пабы', 'трактир', 'tippler row'],
  },
  'Torn Flyer': {
    title: 'Порванная листовка',
    description: 'Обрывок уличной листовки с любопытным фрагментом текста.',
    aliases: ['листовка', 'порванная', 'torn flyer'],
  },
  'UMI Employee Discounts': {
    title: 'Скидки для сотрудников ЕДК',
    description: 'Табличка о специальных скидках для работников корпорации ЕДК.',
    aliases: ['скидки', 'едк', 'сотрудники', 'umi employee discounts'],
  },
  'Velvet Booth': {
    title: 'Бархатная ложа',
    description: 'Уютная витрина и вывеска «Бархатной ложи».',
    aliases: ['бархатная ложа', 'velvet booth'],
  },
  'Vintage Reserve': {
    title: 'Винтажный резерв',
    description: 'Вывеска винного погреба и выдержанных напитков.',
    aliases: ['винтаж', 'резерв', 'вино', 'vintage reserve'],
  },
  'Visual Acuity Test Chart': {
    title: 'Таблица проверки остроты зрения',
    description: 'Офтальмологическая таблица на стене клиники или оптики.',
    aliases: ['зрение', 'таблица', 'острота зрения', 'visual acuity'],
  },
  'WORK AREA': {
    title: 'Рабочая зона',
    description: 'Служебная табличка, ограждающая рабочую площадку.',
    aliases: ['рабочая зона', 'стройка', 'work area'],
  },
  'Ward Bookshelf': {
    title: 'Книжная полка в палате',
    description: 'Полка с книгами и записями для пациентов лечебницы.',
    aliases: ['книжная полка', 'палата', 'больница', 'ward bookshelf'],
  },
  Warning: {
    title: 'Предупреждение',
    description: 'Уличный предупреждающий знак для прохожих.',
    aliases: ['предупреждение', 'знак', 'warning'],
  },
  "We're Hiring!": {
    title: 'Мы нанимаем!',
    description: 'Яркое объявление в витрине о наборе персонала.',
    aliases: ['нанимаем', 'работа', 'вакансия', 'we are hiring'],
  },
  'Willow Tea Court': {
    title: 'Чайный дворик «Ива»',
    description: 'Тихий чайный дворик в тени ветвей ивы.',
    aliases: ['чайный дворик', 'ива', 'чай', 'willow tea court'],
  },
  'Wishing Well Silverium Reactor Market': {
    title: 'Рынок реакторов сильвериума «Колодец желаний»',
    description: 'Вывеска городского рынка бытовых реакторов на сильвериуме.',
    aliases: ['рынок', 'реактор', 'сильвериум', 'колодец желаний', 'wishing well'],
  },
};
