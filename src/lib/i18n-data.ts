import type { Category, CategoryKey, GroupId } from '../data/categories';
import { DISTRICT_BY_ID, DISTRICT_GROUPS, type DistrictGroupId, type DistrictId } from '../data/districts';
import type { Place } from './atlas';
import type { Lang } from './i18n';

type NonRu = Exclude<Lang, 'ru'>;

const GROUP_NAMES: Record<GroupId, Record<NonRu, string>> = {
  collectibles: { en: 'Collectibles & Finds', zh: '收集与探索', ja: '収集・探索', ko: '수집 및 탐색' },
  challenges: { en: 'Challenges & Events', zh: '挑战与事件', ja: '挑戦・イベント', ko: '도전 및 이벤트' },
  resources: { en: 'Resources', zh: '养成材料', ja: '育成素材', ko: '육성 재료' },
  city: { en: 'City & Landmarks', zh: '城市与地标', ja: '都市・ランドマーク', ko: '도시 및 랜드마크' },
};

const CATEGORY_TEXT: Record<CategoryKey, Record<NonRu, { name: string; singular: string; description: string }>> = {
  chest: {
    en: { name: 'Chests', singular: 'Chest', description: 'Reward chests across Silvernia: basic, fine, luxury, and festive.' },
    zh: { name: '宝箱', singular: '宝箱', description: '分布在银城各处的普通、精致、华丽与节日宝箱。' },
    ja: { name: '宝箱', singular: '宝箱', description: 'シルバーニア各地にある普通・精巧・豪華・祝祭の宝箱。' },
    ko: { name: '보물상자', singular: '보물상자', description: '실버니아 전역의 일반·정교·화려·축제 보물상자.' },
  },
  'gold-mistletoe': {
    en: { name: 'Gold Mistletoe', singular: 'Gold Mistletoe', description: 'Ascension material grown under the influence of Silverium.' },
    zh: { name: '黄金槲寄生', singular: '黄金槲寄生', description: '受白银能量影响生长的槲寄生，角色突破材料。' },
    ja: { name: '黄金のヤドリギ', singular: '黄金のヤドリギ', description: 'シルバーの影響で育ったヤドリギ。キャラ突破素材。' },
    ko: { name: '황금 겨우살이', singular: '황금 겨우살이', description: '실버리움의 영향으로 자란 겨우살이. 캐릭터 돌파 재료.' },
  },
  'can-conch': {
    en: { name: 'Can Conch', singular: 'Can Conch', description: 'Tin-can mollusk found along streets and docks. Character ascension material.' },
    zh: { name: '罐头螺', singular: '罐头螺', description: '栖息在空罐中的贝类，角色突破材料。' },
    ja: { name: '缶詰貝', singular: '缶詰貝', description: '空き缶に棲み着いた貝。キャラクター突破素材。' },
    ko: { name: '깡통 소라', singular: '깡통 소라', description: '빈 깡통에 자리 잡은 연체동물. 캐릭터 돌파 재료.' },
  },
  'electrified-core': {
    en: { name: 'Electrified Cores', singular: 'Electrified Core', description: 'Quick Electrified Core used for character ascension.' },
    zh: { name: '带电核心', singular: '带电核心', description: '短暂充能的带电核心，角色突破材料。' },
    ja: { name: '帯電コア', singular: '帯電コア', description: '高出力の帯電コア。キャラクター突破素材。' },
    ko: { name: '대전 코어', singular: '대전 코어', description: '짧은 시간 충전되는 대전 코어. 캐릭터 돌파 재료.' },
  },
  whitesand: {
    en: { name: 'Whitesand', singular: 'Recyclable Whitesand', description: 'Recyclable Whitesand collected near home reactor pipes.' },
    zh: { name: '可回收白砂', singular: '可回收白砂', description: '来自家用反应炉管道的可回收白砂，角色突破材料。' },
    ja: { name: '再生ホワイトサンド', singular: '再生ホワイトサンド', description: '家庭用炉の配管付近で採れる再生白砂。突破素材。' },
    ko: { name: '재활용 백사', singular: '재활용 백사', description: '가정용 반응로 배관에서 얻는 재활용 백사. 돌파 재료.' },
  },
  'cognito-sand': {
    en: { name: 'Cognito Sand', singular: 'Cognito Sand', description: 'Rare Cognito Sand exchanged for goods at the city hotel.' },
    zh: { name: '认知之砂', singular: '认知之砂', description: '稀有的认知之砂，可在城市旅店商店兑换物品。' },
    ja: { name: 'コグニトサンド', singular: 'コグニトサンド', description: 'ホテルのショップでアイテムと交換できる希少な砂。' },
    ko: { name: '코그니토 모래', singular: '코그니토 모래', description: '도시 호텔 상점에서 교환할 수 있는 희귀한 모래.' },
  },
  'lost-package': {
    en: { name: 'Lost Packages', singular: 'Lost Package', description: 'Glowing winged parcels delivered to Sparrow Post.' },
    zh: { name: '遗失包裹', singular: '遗失包裹', description: '发光的带翼包裹，拾取后可交至麻雀邮局。' },
    ja: { name: '紛失した小包', singular: '紛失した小包', description: '光る羽付きの小包。スパロウ郵便局へ届けられます。' },
    ko: { name: '분실 소포', singular: '분실 소포', description: '빛나는 날개 달린 소포. 참새 우체국에 전달할 수 있습니다.' },
  },
  balloon: {
    en: { name: 'Air Balloons', singular: 'Air Balloon', description: 'Floating balloons hovering above streets and rooftops.' },
    zh: { name: '热气球', singular: '热气球', description: '漂浮在银城街道与屋顶上空的彩色气球。' },
    ja: { name: '気球', singular: '気球', description: '街並みや屋根の上に浮かぶ気球。' },
    ko: { name: '풍선', singular: '풍선', description: '실버니아 거리와 지붕 위에 떠 있는 풍선.' },
  },
  puzzle: {
    en: { name: 'Puzzles', singular: 'Puzzle', description: 'Mini-enigmas: wall mazes, lighting, lockboxes, spinotrodes, and grid shutdowns.' },
    zh: { name: '谜题机关', singular: '谜题', description: '墙面迷宫、灯光校准、开锁挑战、自旋电极等城市谜题。' },
    ja: { name: 'パズル', singular: 'パズル', description: '壁迷路、照明調整、錠前挑戦、スピノトロードなどのギミック。' },
    ko: { name: '퍼즐', singular: '퍼즐', description: '벽면 미로, 조명 보정, 자물쇠 도전, 스피노트로드 등 미니 퍼즐.' },
  },
  document: {
    en: { name: 'Documents', singular: 'Document', description: 'Letters, notes, and notices telling stories of Silvernia.' },
    zh: { name: '文献与笔记', singular: '文献', description: '记录银城历史与居民故事的信件、告示与手记。' },
    ja: { name: '文献・手記', singular: '文献', description: 'シルバーニアの物語を伝える手紙・掲示・メモ。' },
    ko: { name: '문서 및 기록', singular: '문서', description: '실버니아의 이야기를 담은 편지, 공고, 메모.' },
  },
  ounce: {
    en: { name: 'Ounces', singular: 'Ounce', description: 'Collectible currency caches scattered around the city.' },
    zh: { name: '盎司', singular: '盎司', description: '散落在城市角落的收藏货币。' },
    ja: { name: 'オンス', singular: 'オンス', description: '街角や屋上に散らばる収集通貨。' },
    ko: { name: '온스', singular: '온스', description: '도시 곳곳에 숨겨진 수집 화폐.' },
  },
  mailbox: {
    en: { name: 'Mailboxes', singular: 'Mailbox', description: 'Interactive city mailboxes.' },
    zh: { name: '邮筒', singular: '邮筒', description: '城市街道上可交互的邮筒。' },
    ja: { name: '郵便ポスト', singular: '郵便ポスト', description: '調べられる街の郵便ポスト。' },
    ko: { name: '우체통', singular: '우체통', description: '상호작용할 수 있는 도시 우체통.' },
  },
  record: {
    en: { name: 'Records', singular: 'Audio Record', description: 'Collectible Magnetic Cymatics audio records.' },
    zh: { name: '唱片录音', singular: '录音唱片', description: '可收集的磁致音律录音唱片。' },
    ja: { name: 'レコード', singular: 'レコード', description: '収集できる磁気サイマティクスのレコード。' },
    ko: { name: '음반 기록', singular: '음반', description: '수집 가능한 자기 키마틱스 음반.' },
  },
  story: {
    en: { name: 'Story Spots', singular: 'Story Spot', description: 'Locations tied to Silvernia story quests.' },
    zh: { name: '剧情地点', singular: '剧情地点', description: '与城市主线或支线剧情相关的地点。' },
    ja: { name: 'ストーリー地点', singular: 'ストーリー地点', description: '物語に関連する場所。' },
    ko: { name: '스토리 지점', singular: '스토리 지점', description: '도시 스토리와 관련된 위치.' },
  },
  teleporter: {
    en: { name: 'Cognito Pins', singular: 'Cognito Pin', description: 'Fast-travel beacons across Silvernia.' },
    zh: { name: '认知锚点', singular: '认知锚点', description: '银城快速传送点，激活后可随时传送。' },
    ja: { name: 'コグニトピン', singular: 'コグニトピン', description: 'シルバーニア各地のファストトラベル地点。' },
    ko: { name: '코그니토 핀', singular: '코그니토 핀', description: '실버니아 전역의 빠른 이동 거점.' },
  },
  landmark: {
    en: { name: 'Landmarks', singular: 'Landmark', description: 'Notable buildings, squares, and streets.' },
    zh: { name: '地标建筑', singular: '地标', description: '便于辨认方向的著名建筑、广场与街道。' },
    ja: { name: 'ランドマーク', singular: 'ランドマーク', description: '目印となる主要な建物や広場。' },
    ko: { name: '랜드마크', singular: '랜드마크', description: '방향 잡기에 좋은 주요 건물과 광장.' },
  },
  dungeon: {
    en: { name: 'Collective Nightmares', singular: 'Collective Nightmare', description: 'Entrances to corrupted Mind Palace domains.' },
    zh: { name: '集体梦魇', singular: '集体梦魇', description: '通往被污染心灵宫殿的副本入口。' },
    ja: { name: '集合悪夢', singular: '集合悪夢', description: '汚染された精神宮殿へのダンジョン入口。' },
    ko: { name: '집단 악몽', singular: '집단 악몽', description: '오염된 정신 궁전 던전 입구.' },
  },
  boss: {
    en: { name: 'Borough Blitz', singular: 'Contamination Clearance', description: 'Combat clearances, hostage rescues, and Corrupting Tides.' },
    zh: { name: '街区清剿', singular: '污染清剿', description: '街区战斗清剿、解救人质与腐化浪潮事件。' },
    ja: { name: '地区掃討', singular: '汚染掃討', description: '汚染区域の掃討、人質救出、腐敗の波イベント。' },
    ko: { name: '구역 소탕', singular: '오염 구역 소탕', description: '오염 구역 전투 소탕, 인질 구출, 부패의 파도 이벤트.' },
  },
  adversary: {
    en: { name: 'Perilous Personages', singular: 'Perilous Personage', description: 'Elite world bosses roaming Silvernia.' },
    zh: { name: '危险人物', singular: '危险人物', description: '盘踞在银城各处的强敌首领。' },
    ja: { name: '強敵', singular: '強敵', description: 'シルバーニア各地にいる強力なボス敵。' },
    ko: { name: '강적', singular: '강적', description: '실버니아 곳곳에 출몰하는 정예 보스.' },
  },
  commission: {
    en: { name: 'Casual Commissions', singular: 'Casual Commission', description: 'Voltacell Containment, Feline Breakout, and Equestrian events.' },
    zh: { name: '偶发委托', singular: '偶发委托', description: '捕捉电能单元、猫咪出逃、皇家马术等街头委托。' },
    ja: { name: '街の依頼', singular: '街の依頼', description: 'ボルタセル捕獲、猫の脱走、乗馬大会などの依頼。' },
    ko: { name: '돌발 의뢰', singular: '돌발 의뢰', description: '볼타셀 포획, 고양이 탈출, 승마 대회 등 거리 의뢰.' },
  },
  crisis: {
    en: { name: 'Crisis Resolved', singular: 'Crisis Event', description: 'Joint Patrol and Special Response crisis events.' },
    zh: { name: '危机处理', singular: '危机事件', description: '联合巡逻与特别响应危机事件。' },
    ja: { name: '危機対応', singular: '危機対応', description: '合同パトロール・特別対応イベント。' },
    ko: { name: '위기 대응', singular: '위기 대응', description: '합동 순찰 및 특수 대응 위기 이벤트.' },
  },
  shop: {
    en: { name: 'Shops', singular: 'Shop', description: 'Merchants, cafés, and boutiques across the city.' },
    zh: { name: '商店', singular: '商店', description: '分布于各街区的商铺、咖啡馆与精品店。' },
    ja: { name: 'ショップ', singular: 'ショップ', description: '各地の商店・カフェ・ブティック。' },
    ko: { name: '상점', singular: '상점', description: '각 구역의 상점, 카페, 부티크.' },
  },
  observation: {
    en: { name: 'Streetside Gossips', singular: 'Streetside Gossip', description: 'Interactive posters, plaques, and neighborhood rumors.' },
    zh: { name: '街头逸闻', singular: '街头逸闻', description: '街边的海报、铭牌与城市传闻调查点。' },
    ja: { name: '街の噂', singular: '街の噂', description: 'ポスターや銘板など街角の調査ポイント。' },
    ko: { name: '거리의 소문', singular: '거리의 소문', description: '포스터, 명판, 동네 소문을 조사하는 지점.' },
  },
};

const DISTRICT_GROUP_TEXT: Record<DistrictGroupId, Record<NonRu, { name: string; side: string }>> = {
  morgue: {
    en: { name: 'Morgue Street', side: 'North city' },
    zh: { name: '莫格街区', side: '城北' },
    ja: { name: 'モーグ通り', side: '北部' },
    ko: { name: '모그 거리', side: '도시 북부' },
  },
  crowns: {
    en: { name: 'Four Crowns Street', side: 'Center, west & south' },
    zh: { name: '四冠大道', side: '中西部与南部' },
    ja: { name: '四王冠通り', side: '中央・西・南部' },
    ko: { name: '네 왕관 거리', side: '중앙·서부·남부' },
  },
  dayfair: {
    en: { name: 'Dayfair Way', side: 'Old east' },
    zh: { name: '白昼集市路', side: '东城老区' },
    ja: { name: 'デイフェア通り', side: '東部旧市街' },
    ko: { name: '데이페어 길', side: '동부 구시가지' },
  },
};

const DISTRICT_TEXT: Record<DistrictId, Record<NonRu, { name: string; shortName: string; description: string }>> = {
  bridgehead: {
    en: { name: 'Bridgehead', shortName: 'Bridgehead', description: 'Weathered docks, warehouses, and narrow alleys along the western bridges.' },
    zh: { name: '桥头区', shortName: '桥头区', description: '西部桥梁旁的旧码头与仓库区，小巷交错。' },
    ja: { name: 'ブリッジヘッド', shortName: 'ブリッジヘッド', description: '西の橋沿いに倉庫や路地が広がる波止場地区。' },
    ko: { name: '브리지헤드', shortName: '브리지헤드', description: '서쪽 다리 옆 창고와 좁은 골목이 이어진 부두 구역.' },
  },
  meadow: {
    en: { name: 'Meadow', shortName: 'Meadow', description: 'Calm green quarter west of the center, filled with parks and mini-enigmas.' },
    zh: { name: '草甸区', shortName: '草甸区', description: '城中偏西的绿荫公园街区，藏有许多谜题。' },
    ja: { name: 'メドウ', shortName: 'メドウ', description: '中央西寄りの緑豊かな公園地区。多くの謎が隠されています。' },
    ko: { name: '메도우', shortName: '메도우', description: '도심 서쪽의 공원과 퍼즐이 어우러진 녹지 구역.' },
  },
  riverside: {
    en: { name: 'Riverside', shortName: 'Riverside', description: 'Northeastern riverside quarter home to the S.T.A.T.S. agency.' },
    zh: { name: '河畔区', shortName: '河畔区', description: '城东北河湾街区，S.T.A.T.S. 机构所在地。' },
    ja: { name: 'リバーサイド', shortName: 'リバーサイド', description: '北東の川沿い地区。S.T.A.T.S. 機関があります。' },
    ko: { name: '리버사이드', shortName: '리버사이드', description: '북동쪽 강변 구역으로 S.T.A.T.S. 기관이 위치해 있습니다.' },
  },
  felix: {
    en: { name: 'Felix', shortName: 'Felix', description: 'Terracotta-roofed commercial quarter east of the center.' },
    zh: { name: '菲利克斯区', shortName: '菲利克斯', description: '城东赤陶屋顶商贸区，街头热闹且传闻众多。' },
    ja: { name: 'フェリックス', shortName: 'フェリックス', description: '赤茶色の屋根が並ぶ東部の商業地区。' },
    ko: { name: '펠릭스', shortName: '펠릭스', description: '도심 동쪽 테라코타 지붕이 늘어선 상업 구역.' },
  },
  umi: {
    en: { name: 'UMI Branch Quarter', shortName: 'UMI Quarter', description: 'Corporate district under the United Mining tower, home to Sparrow Post.' },
    zh: { name: '联合矿业分部区', shortName: '矿业分部', description: '联合矿业大楼阴影下的商业区，也是麻雀邮局所在地。' },
    ja: { name: 'UMI支社地区', shortName: 'UMI地区', description: '鉱業タワーとスパロウ郵便局を擁する商業区。' },
    ko: { name: 'UMI 지부 구역', shortName: 'UMI 구역', description: '연합 광업 타워와 참새 우체국이 있는 업무 지구.' },
  },
  'first-crown': {
    en: { name: 'First Crown', shortName: 'First Crown', description: 'Quiet southwestern quarter near Quadric Emporium and the western gates.' },
    zh: { name: '第一王冠区', shortName: '第一王冠', description: '城西南宁静街区，北邻商业廊街与西城门。' },
    ja: { name: 'ファーストクラウン', shortName: '第一王冠', description: '南西の落ち着いた地区。西門へと続きます。' },
    ko: { name: '퍼스트 크라운', shortName: '퍼스트 크라운', description: '서쪽 성문과 상업 아케이드 인근의 고요한 남서부 구역.' },
  },
  boutique: {
    en: { name: 'Boutique Quarter', shortName: 'Boutique', description: 'Fashionable shopping avenues, tailors, and cafés in the western center.' },
    zh: { name: '精品街区', shortName: '精品区', description: '汇集高定商铺、裁缝店与咖啡馆的时尚大道。' },
    ja: { name: 'ブティック地区', shortName: 'ブティック', description: '高級店やカフェが軒を連ねるファッション街。' },
    ko: { name: '부티크 구역', shortName: '부티크', description: '고급 상점과 카페가 모인 패션 거리.' },
  },
  'central-toroid': {
    en: { name: 'Central Toroid', shortName: 'Central Toroid', description: 'The circular heart of Silvernia beneath the floating Silver Palace.' },
    zh: { name: '中央环区', shortName: '中央环区', description: '白银宫殿正下方的环形城市核心。' },
    ja: { name: 'セントラルトロイド', shortName: '中央環状区', description: 'シルバーパレス直下の円形都市中心部。' },
    ko: { name: '센트럴 토로이드', shortName: '중앙 환상구', description: '실버 팰리스 바로 아래 펼쳐진 도시의 원형 중심부.' },
  },
  sentinel: {
    en: { name: 'Sentinel Quarter', shortName: 'Sentinel', description: 'Southern constabulary and patrol hub watching the city gates.' },
    zh: { name: '哨兵区', shortName: '哨兵区', description: '城南治安与巡逻枢纽，守望南部大道。' },
    ja: { name: 'センチネル地区', shortName: 'センチネル', description: '南部の警備・巡回拠点が集まる地区。' },
    ko: { name: '센티넬 구역', shortName: '센티넬', description: '남부 치안과 순찰 거점이 자리한 구역.' },
  },
  finance: {
    en: { name: 'Finance Quarter', shortName: 'Finance', description: 'Banking heart of Silvernia anchored by the Royal Bank.' },
    zh: { name: '金融区', shortName: '金融区', description: '以皇家银行为核心的城市金融中心。' },
    ja: { name: '金融地区', shortName: '金融地区', description: '王立銀行を中心としたシルバーニアの金融街。' },
    ko: { name: '금융 구역', shortName: '금융 구역', description: '왕립 은행을 중심으로 한 실버니아의 금융 중심지.' },
  },
  'north-church': {
    en: { name: 'North Church Quarter', shortName: 'North Church', description: 'Historic eastern cathedral quarter around Freeman Square.' },
    zh: { name: '北教堂区', shortName: '北教堂区', description: '环绕弗里曼广场的东城历史教堂街区。' },
    ja: { name: '北教会地区', shortName: '北教会区', description: 'フリーマン広場周辺の古い教会街。' },
    ko: { name: '북부 교회 구역', shortName: '북부 교회', description: '프리먼 광장을 둘러싼 동부 구시가지 교회 구역.' },
  },
  'south-church': {
    en: { name: 'South Church Quarter', shortName: 'South Church', description: 'Southeastern old-town cloisters, clinics, and quiet bookshops.' },
    zh: { name: '南教堂区', shortName: '南教堂区', description: '城东南的古老修道院、诊所与静谧书店街。' },
    ja: { name: '南教会地区', shortName: '南教会区', description: '南東部の旧市街。診療所や静かな書店が並びます。' },
    ko: { name: '남부 교회 구역', shortName: '남부 교회', description: '남동부 구시가지의 진료소와 고요한 서점가.' },
  },
};

const TYPED_PREFIX_TRANSLATIONS: Record<string, Record<NonRu, string>> = {
  'Обычный сундук': { en: 'Basic Chest', zh: '普通宝箱', ja: '普通の宝箱', ko: '일반 보물상자' },
  'Изысканный сундук': { en: 'Fine Chest', zh: '精致宝箱', ja: '精巧な宝箱', ko: '정교한 보물상자' },
  'Великолепный сундук': { en: 'Luxury Chest', zh: '华丽宝箱', ja: '豪華な宝箱', ko: '화려한 보물상자' },
  'Роскошный сундук': { en: 'Luxury Chest', zh: '华丽宝箱', ja: '豪華な宝箱', ko: '화려한 보물상자' },
  'Праздничный сундук': { en: 'Festive Chest', zh: '节日宝箱', ja: '祝祭の宝箱', ko: '축제 보물상자' },
  'Тайник на крыше': { en: 'Rooftop Cache', zh: '屋顶暗格', ja: '屋上の隠し箱', ko: '옥상 은닉처' },
  'Волна скверны': { en: 'Corrupting Tide', zh: '腐化浪潮', ja: '腐敗の波', ko: '부패의 파도' },
  'Зачистка заражённой области': { en: 'Contamination Clearance', zh: '污染区域清剿', ja: '汚染区域掃討', ko: '오염 구역 소탕' },
  'Спасение заложников': { en: 'Rescue Hostages', zh: '解救人质', ja: '人質救出', ko: '인질 구출' },
  'Поимка энергоклетки': { en: 'Voltacell Containment', zh: '电能单元回收', ja: 'ボルタセル捕獲', ko: '볼타셀 포획' },
  'Побег кошек': { en: 'Feline Breakout', zh: '猫咪大逃亡', ja: '猫の脱走', ko: '고양이 탈출' },
  'Королевский конный турнир': { en: 'Royal Equestrian Tournament', zh: '皇家马术锦标赛', ja: '王室乗馬大会', ko: '왕실 승마 대회' },
  'Совместный патруль': { en: 'Joint Patrol', zh: '联合巡逻', ja: '合同パトロール', ko: '합동 순찰' },
  'Особое реагирование': { en: 'Special Response', zh: '特别响应', ja: '特別対応', ko: '특수 대응' },
  'Всеобщий кошмар': { en: 'Collective Nightmare', zh: '集体梦魇', ja: '集合悪夢', ko: '집단 악몽' },
  'Лампы': { en: 'Lighting Recalibration', zh: '灯光校准', ja: '照明再調整', ko: '조명 재보정' },
  'Настенный лабиринт': { en: 'Wallborne Maze', zh: '墙面迷宫', ja: '壁面迷路', ko: '벽면 미로' },
  'Уличная сцена': { en: 'Streetscape Recreation', zh: '街景重现', ja: '街並み再現', ko: '거리 풍경 재현' },
  'Отключение сети': { en: 'Grid Shutdown', zh: '电网关闭', ja: 'グリッド遮断', ko: '전력망 차단' },
  'Испытание с замком': { en: "Challenger's Lockbox", zh: '开锁挑战', ja: '挑戦者の錠前箱', ko: '도전자의 자물쇠 상자' },
  'Запуск спинотрода': { en: 'Spinotrode Reactivation', zh: '重启自旋电极', ja: 'スピノトロード再起動', ko: '스피노트로드 재가동' },
  'Восстановление руин': { en: 'Ruins Restoration', zh: '遗迹修复', ja: '遺跡修復', ko: '유적 복원' },
};

export function getGroupName(id: GroupId, fallbackRu: string, lang: Lang): string {
  return lang === 'ru' ? fallbackRu : GROUP_NAMES[id]?.[lang] ?? fallbackRu;
}

export function getCategoryText(cat: Category, lang: Lang) {
  if (lang === 'ru') return { name: cat.name, singular: cat.singular, description: cat.description };
  return CATEGORY_TEXT[cat.key]?.[lang] ?? { name: cat.name, singular: cat.singular, description: cat.description };
}

export function getDistrictGroupText(id: DistrictGroupId, lang: Lang) {
  const ru = DISTRICT_GROUPS.find((g) => g.id === id)!;
  if (lang === 'ru') return { name: ru.name, side: ru.side };
  return DISTRICT_GROUP_TEXT[id]?.[lang] ?? { name: ru.originalName, side: ru.side };
}

export function getDistrictText(id: DistrictId, lang: Lang) {
  const ru = DISTRICT_BY_ID[id];
  if (lang === 'ru') return { name: ru.name, shortName: ru.shortName, description: ru.description };
  return DISTRICT_TEXT[id]?.[lang] ?? { name: ru.originalName, shortName: ru.originalName, description: ru.description };
}

export function getPlaceTitle(place: Place, lang: Lang): string {
  if (lang === 'ru') return place.title;
  const raw = place.rawName;
  if (raw && TYPED_PREFIX_TRANSLATIONS[raw]) {
    const label = TYPED_PREFIX_TRANSLATIONS[raw][lang];
    // Если в русском заголовке был номер («№ 12»), сохраняем номер и в переводе.
    return place.title.includes('№') ? `${label} #${place.ordinal}` : label;
  }
  if (raw && raw !== 'Cognito Pin' && raw !== 'Corrupting Tide' && raw !== 'Story Location') {
    return raw;
  }
  const cat = getCategoryText(place.category, lang);
  return `${cat.singular} #${place.ordinal}`;
}

export function getPlaceDescription(place: Place, lang: Lang): string {
  if (lang === 'ru') return place.description;
  const dist = getDistrictText(place.district, lang);
  const group = getDistrictGroupText(DISTRICT_BY_ID[place.district].group, lang);
  const cat = getCategoryText(place.category, lang);
  if (lang === 'en') return `${dist.name} (${group.name}). ${cat.description}`;
  if (lang === 'zh') return `${dist.name}（${group.name}）。${cat.description}`;
  if (lang === 'ja') return `${dist.name}（${group.name}）。${cat.description}`;
  return `${dist.name} (${group.name}). ${cat.description}`;
}
