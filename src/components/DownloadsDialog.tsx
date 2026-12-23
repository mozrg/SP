import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Download,
  ExternalLink,
  FolderArchive,
  RefreshCw,
  X,
} from 'lucide-react';
import { useI18n, type Lang } from '../lib/i18n';

export const APP_VERSION = '1.0.4';

const RELEASES_API = 'https://api.github.com/repos/mozrg/SP/releases?per_page=30';
const RELEASES_PAGE = 'https://github.com/mozrg/SP/releases';
const FAST_LATEST_URL = '/downloads/Silvernia-Windows-x64.zip';

export interface ReleaseEntry {
  tag: string;
  version: string;
  name: string;
  publishedAt: string;
  sizeBytes: number;
  downloadUrl: string;
  installerUrl?: string;
  installerSizeBytes?: number;
  mirrorUrl?: string;
  releaseUrl: string;
  downloads?: number;
  notes: string[];
}

const ghZip = (tag: string) =>
  `https://github.com/mozrg/SP/releases/download/${tag}/Silvernia-Windows-x64.zip`;
const ghExe = (tag: string) =>
  `https://github.com/mozrg/SP/releases/download/${tag}/Atlas-Setup.exe`;
const ghTag = (tag: string) => `https://github.com/mozrg/SP/releases/tag/${tag}`;

const LOCALIZED_RELEASES: Record<string, Record<Lang, { name: string; notes: string[] }>> = {
  'v1.0.4': {
    ru: {
      name: 'Атлас 1.0.4 · Уличные слухи, полный перевод 1 492 меток и умные скопления',
      notes: [
        'Полностью доработаны «Уличные слухи» (129 меток): перенесены в «Находки и коллекции» и включены по умолчанию вместе с почтовыми ящиками, переведены все 116 английских названий, добавлена автоотметка по награде «Унции ×1000», экрану чтения и нажатию F.',
        'Полный перевод всех остальных категорий (0 непереведённых названий из 1 492): переведены 37 аудиозаписей «Магнитной киматики», 18 магазинов, 3 сюжетные точки, «Газетный киоск «Вовремя»», восстановлены настоящие названия всех 5 Всеобщих кошмаров и точный подтип сундука #1500106045.',
        'Визуальное разведение наложенных меток на карте (26 пар уличных слухов, скопления электроядер, песка когнито, омелы и унций в канализации) — каждую метку теперь видно и можно открыть кликом.',
        'Автоотметка плотных скоплений ресурсов и уличных слухов по очереди при быстром сборе + распознавание баннеров Всеобщих кошмаров, «Королевского конного турнира», «Обычных поручений», «Кризиса разрешён» и «Аннотации».',
      ],
    },
    en: {
      name: 'Atlas 1.0.4 · Streetside Gossips, Full 1,492-Marker Polish & Overlap Spread',
      notes: [
        'Upgraded all 129 Streetside Gossips: moved into Collectibles & enabled by default alongside Mailboxes, fully localized all 116 titles, and added automatic marking via standalone Ounces (×1000), reading screen, and F interaction.',
        'Completed polish across all remaining categories (zero untranslated titles out of 1,492): localized 37 audio records, 18 shops, 3 story locations, In-Time Newsstand, restored all 5 real Collective Nightmare names, and fixed missing chest subtype #1500106045.',
        'Added deterministic micro-spread on the map for stacked overworld and sewer markers (26 exact-coordinate gossip pairs, resource clusters, and sewer ounces) so every icon is individually visible and clickable.',
        'Added co-located stack auto-marking for clustered resources and gossips, plus top-banner OCR recognition for Collective Nightmares, Royal Equestrian Tournament, Casual Commissions, Crisis Resolved, and Cognito Pin activations.',
      ],
    },
    zh: {
      name: '阿特拉斯 1.0.4 · 街头逸闻完善、全 1,492 标点润色与重叠展开',
      notes: [
        '全面升级 129 个「街头逸闻」：移入「收集与探索」并与邮筒默认开启，支持通过「盎司 ×1000」、阅读界面与 F 交互自动标记。',
        '补全全部 23 个分类的名称与子类型：恢复 5 座「集体梦魇」真实名称，修正宝箱 #1500106045 子类型，完善全部唱片、商店与地标文案。',
        '地图新增重叠标点微距展开（含 26 组同坐标街头逸闻、带电核心/认知之砂堆叠点与下水道盎司），每个标点都清晰可点击。',
        '支持相邻堆叠资源与逸闻逐个自动标记，并新增集体梦魇、皇家马术锦标赛与危机事件顶部横幅识别。',
      ],
    },
    ja: {
      name: 'アトラス 1.0.4 · 街の噂・全1,492マーカー改善＆重なり展開',
      notes: [
        '129件の「街の噂」を収集グループへ移動し郵便ポストと共に初期表示化。オンス×1000・閲覧画面・Fキー操作での自動チェックに対応。',
        '全23カテゴリを総点検：5つの「集合悪夢」の本来の名称を復元し、宝箱 #1500106045 の種別抜けや全レコード・店舗表記を整備。',
        '同座標に重なるマーカー（街の噂26組・帯電コアやコグニトサンドの密集点・下水道オンス）を地図上で微展開し、個別にクリック可能に。',
        '密集した素材・街の噂を1つずつ自動マーク可能にし、集合悪夢・王室乗馬大会・危機対応の完了バナー認識を追加。',
      ],
    },
    ko: {
      name: '아틀라스 1.0.4 · 거리의 소문 개선, 전체 1,492개 마커 정비 및 겹침 펼치기',
      notes: [
        '129개 「거리의 소문」을 수집 그룹으로 이동해 우체통과 함께 기본 활성화하고, 온스 ×1000 보상·읽기 화면·F 상호작용 자동 체크를 지원합니다.',
        '전체 23개 분류 정비: 5개 「집단 악몽」의 실제 이름을 복원하고, 보물상자 #1500106045 유형 누락 및 모든 음반·상점·랜드마크 표기를 보완했습니다.',
        '지도에서 겹쳐 있던 마커(동일 좌표 소문 26쌍, 밀집 자원, 하수도 온스)를 미세하게 펼쳐 모두 개별 클릭할 수 있게 했습니다.',
        '밀집 자원·소문의 순차 자동 표시와 집단 악몽·왕실 승마 대회·위기 대응 배너 인식을 추가했습니다.',
      ],
    },
  },
  'v1.0.3': {
    ru: {
      name: 'Атлас 1.0.3 · Стабильный радар в помещениях и точные входы в канализации',
      notes: [
        'Исправлено расположение всех 11 уличных входов в 4 канализации по точным игровым координатам (включая оба входа в канализацию Южного церковного квартала у «Клиники на углу») и убран дублирующий системный тултип.',
        'Полностью переработан радар в помещениях и канализациях: расширено кольцо анализа до всего радиуса миникарты, добавлена честная нулевая маска иконок, поэтапное удержание позиции и защита от перескоков на соседние здания (например, в «Клинику на углу»).',
        'Устранено отключение быстрого уличного трекера на серых крышах и площадях (например, в Квадрик Эмпориуме), а в канализациях теперь автоматически засчитываются сейфы с кодовым замком.',
      ],
    },
    en: {
      name: 'Atlas 1.0.3 · Rock-Solid Indoor Radar & Exact Sewer Entrances',
      notes: [
        'Fixed all 11 street-level sewer entrances across all 4 sewers using exact game coordinates (instead of floorplan centroids) and removed the duplicate native browser tooltip.',
        'Upgraded indoor & sewer tracking: full-rim minimap matching, true zero-weight HUD icon masking, tight-first continuity tracking, and 5-frame location hysteresis preventing hijacks to nearby buildings.',
        'Kept fast outdoor tracking active over grey rooftops (such as Quadric Emporium), and fixed indoor safe combination locks marking sewer chests automatically.',
      ],
    },
    zh: {
      name: '阿特拉斯 1.0.3 · 稳定室内雷达与精准下水道入口坐标',
      notes: [
        '按游戏真实坐标修正全部 4 座下水道的 11 个地面出入口，并移除重复的系统悬停提示。',
        '全面升级室内与下水道定位雷达：全边缘小地图匹配、零权重图标屏蔽、连续紧窗口跟踪与跨建筑防误跳保护。',
        '修复灰色屋顶与广场区域误关室外快速追踪的问题，并支持下水道内密码保险箱自动标记。',
      ],
    },
    ja: {
      name: 'アトラス 1.0.3 · 屋内レーダー大幅安定化＆正確な下水道入口',
      notes: [
        '4つの下水道すべての地上入口（全11か所）を正確なゲーム座標に修正し、重複ツールチップを除去。',
        '屋内・下水道トラッキングを刷新：外周フルリング一致、アイコン完全マスク、狭域優先追従、別建物への誤切替防止を実装。',
        '灰色の屋根上での屋外高速追従の停止を解消し、下水道内のダイヤル金庫も自動チェックに対応。',
      ],
    },
    ko: {
      name: '아틀라스 1.0.3 · 실내 레이더 안정화 및 정확한 하수도 입구',
      notes: [
        '4개 하수도의 실제 지상 출입구 11곳을 정확한 게임 좌표로 수정하고 중복 툴팁을 제거했습니다.',
        '실내·하수도 추적 엔진 개선: 외곽 전체 링 매칭, 아이콘 제로 가중치 마스킹, 연속 추적 및 인접 건물 오이동 방지 적용.',
        '회색 지붕 위에서도 야외 고속 추적이 유지되도록 수정하고, 하수도 내부 금고 자동 표시를 지원합니다.',
      ],
    },
  },
  'v1.0.2': {
    ru: {
      name: 'Атлас 1.0.2 · Чистые документы, подземелья районов и умные награды',
      notes: [
        'Удалены теги разметки (<i>…</i>) из названий документов и добавлены русские названия для всех 47 документов.',
        'Надпись выбранного района больше не перекрывает метки на карте — название и прогресс отображаются только в верхней плашке и карточке.',
        'В карточке района, списке районов и на значках канализаций теперь видны оставшиеся подземные метки и сундуки (с быстрым переходом в план канализации).',
        'Улучшена работа при задержках игры: окно награды сундука расширено до 25 сек, короткий Alt-Tab не сбрасывает открытый сундук, парные сундуки разного ранга различаются автоматически, а «Кошачий побег» не перехватывается соседним обычным сундуком.',
      ],
    },
    en: {
      name: 'Atlas 1.0.2 · Clean Documents, District Sewers & Lag-Proof Rewards',
      notes: [
        'Stripped raw <i>…</i> game markup tags from document names and localized all 47 documents.',
        'Hidden the center district pill while a district is selected so it never obscures markers underneath.',
        'Added live uncollected counters on sewer entrance pins and direct sewer progress links inside District cards and the sidebar.',
        'Improved lag tolerance: 25s chest reward window, Alt-Tab safe tracking, Basic vs Fine chest disambiguation on twin-chest balconies, and 90s quest-start memory for chase commissions.',
      ],
    },
    zh: {
      name: '阿特拉斯 1.0.2 · 清理文献标签、街区下水道统计与延迟容错',
      notes: [
        '清除文献标题中的原始游戏标记（<i>…</i>）并补全全部 47 篇文献翻译。',
        '选中街区时隐藏地图中央街区名牌，不再遮挡下方标点。',
        '下水道入口与街区卡片新增未收集数量提示，支持一键打开对应下水道平面图。',
        '增强游戏延迟容错：宝箱等待窗口延长至 25 秒、短时间切屏不重置状态，自动区分相邻普通/精致宝箱与追逐委托。',
      ],
    },
    ja: {
      name: 'アトラス 1.0.2 · 文献タグ修正・地区下水道表示・遅延耐性強化',
      notes: [
        '文献名の生タグ（<i>…</i>）を除去し、全47件の文献タイトルを整理。',
        '地区選択中に中央ラベルを非表示にし、下のマーカーが隠れないように改善。',
        '下水道入口と地区カードに未発見数カウンターとワンクリック移動を追加。',
        'ゲーム報酬遅延への耐性を強化（宝箱待機25秒、短いAlt-Tab維持、隣接宝箱のランク判別、追跡依頼の開始地点記憶）。',
      ],
    },
    ko: {
      name: '아틀라스 1.0.2 · 문서 태그 제거·구역 하수도 표시·지연 보상 개선',
      notes: [
        '문서 제목의 원본 <i>…</i> 태그를 제거하고 47개 문서를 모두 깔끔하게 정리했습니다.',
        '구역 선택 시 중앙 구역 이름표를 숨겨 아래 마커를 가리지 않도록 개선했습니다.',
        '하수도 입구와 구역 카드에 남은 지하 마커·상자 수 표시 및 바로 열기 버튼을 추가했습니다.',
        '게임 지연 대응 강화: 상자 보상 대기 25초, 짧은 Alt-Tab 유지, 인접한 일반/정교 상자 자동 구분 및 추격 의뢰 인식 개선.',
      ],
    },
  },
  'v1.0.1': {
    ru: {
      name: 'Атлас 1.0.1 · Новый логотип и переводы',
      notes: [
        'Новый прозрачный логотип Атласа в стиле игровых иконок Silver Palace (сайт, favicon, иконка Windows, сплеш-экран и установщик).',
        'Исправлено смешивание русского и английского языков в окне загрузки, окне обновлений, карточках этажей и элементах карты.',
        'Локализованные единицы размера (МБ / км) и мгновенное обновление подписей районов при смене языка.',
      ],
    },
    en: {
      name: 'Atlas 1.0.1 · New Emblem & Full Localization',
      notes: [
        'New transparent Silver Palace diamond emblem across the website, favicon, Windows icon, startup splash, and installer.',
        'Fixed mixed Russian/English text in the Downloads dialog, update modal, floor switcher, and map controls.',
        'Localized size units, district map labels, and instant language-aware release notes.',
      ],
    },
    zh: {
      name: '阿特拉斯 1.0.1 · 全新徽标与完整本地化',
      notes: [
        '采用银城游戏图标风格的全新透明菱形徽标（覆盖网页、网站图标、Windows 图标、启动画面与安装程序）。',
        '修复下载窗口、更新弹窗、楼层切换与地图元素中的中英俄混杂文本。',
        '全面完善 5 种语言的街区标签、容量单位与更新日志显示。',
      ],
    },
    ja: {
      name: 'アトラス 1.0.1 · 新ロゴ＆完全多言語対応',
      notes: [
        'Silver Palace ゲームアイコン風の新しい透過ダイヤロゴを Web・アイコン・スプラッシュ・インストーラーへ反映。',
        'ダウンロード画面・更新ダイアログ・フロア切替・地図表記の言語混在を修正。',
        '地区ラベルやサイズ表記を含む全5言語の翻訳を統一。',
      ],
    },
    ko: {
      name: '아틀라스 1.0.1 · 새 로고 및 번역 개선',
      notes: [
        'Silver Palace 게임 아이콘 스타일의 새 투명 다이아몬드 로고를 웹사이트, 아이콘, 스플래시, 설치 프로그램에 적용.',
        '다운로드 창, 업데이트 알림, 층 전환기 및 지도 텍스트의 언어 혼재 수정.',
        '5개 언어 전체의 구역 라벨, 용량 단위, 릴리스 노트 표시 개선.',
      ],
    },
  },
  'v1.0.0': {
    ru: {
      name: 'Атлас 1.0.0 · Релиз с установщиком',
      notes: [
        'Фирменный установщик для Windows (Atlas-Setup.exe) с выбором языка, ярлыками на Рабочем столе и в меню «Пуск», а также чистым удалением через «Приложения и возможности».',
        'Полная мультиязычность (Русский, English, 简体中文, 日本語, 한국어) — выбор языка в установщике и мгновенная смена в окне «Настройки» без перезапуска.',
        'Быстрый запуск и экран загрузки: нативный сплеш-экран с логотипом и прогрессом с первой миллисекунды, отложенный прогрев радара и хеш-кэш SIFT.',
        'Исправлена горячая клавиша быстрой отметки метки (по умолчанию F8, без Alt): мгновенно отмечает ближайшую ненайденную метку прямо под игроком.',
      ],
    },
    en: {
      name: 'Atlas 1.0.0 · Installer Release',
      notes: [
        'Windows Installer (Atlas-Setup.exe) with language picker, Desktop & Start Menu shortcuts, clean uninstall entry, and automatic progress preservation.',
        'Full 5-language support (Russian, English, Simplified Chinese, Japanese, Korean) selectable in setup or live inside Settings.',
        'Faster startup with native splash screen from millisecond 0, deferred background radar warmup, and content-hashed SIFT cache.',
        'Fixed quick-mark hotkey (default F8, No-Alt enabled): marks the closest uncollected marker right under the player outdoors or underground.',
      ],
    },
    zh: {
      name: '阿特拉斯 1.0.0 · 正式版与安装程序',
      notes: [
        '全新 Windows 安装程序（Atlas-Setup.exe），支持安装时选语言、创建快捷方式、标准卸载项并自动保留进度。',
        '支持 5 种界面语言（俄/英/中/日/韩），可在设置中即时切换。',
        '优化启动速度并新增原生启动画面，SIFT 缓存按内容哈希复用。',
        '修复快速标记快捷键（默认 F8，免 Alt）：一键标记玩家脚下最近的未收集标点。',
      ],
    },
    ja: {
      name: 'アトラス 1.0.0 · 正式リリース',
      notes: [
        'Windows インストーラー（Atlas-Setup.exe）：言語選択、ショートカット作成、アンインストール登録、既存データ保持に対応。',
        '5言語対応（ロシア語・英語・中国語・日本語・韓国語）を設定から即座に切替可能。',
        '起動直後のネイティブスプラッシュ画面と起動高速化（遅延ウォームアップ＋ハッシュ化 SIFT キャッシュ）。',
        'プレイヤー足元の最寄りマーカーを Alt なしで即マークするホットキー（初期値 F8）を修正。',
      ],
    },
    ko: {
      name: '아틀라스 1.0.0 · 설치 파일 정식 출시',
      notes: [
        'Windows 설치 파일(Atlas-Setup.exe): 언어 선택, 바로가기 생성, 깔끔한 제거 등록 및 기존 진행도 자동 유지.',
        '5개 언어(러시아어·영어·중국어·일본어·한국어) 지원 및 설정에서 즉시 전환.',
        '네이티브 시작 스플래시 화면, 지연 레이더 워밍업 및 해시 기반 SIFT 캐시로 실행 속도 대폭 개선.',
        '플레이어 발밑의 가장 가까운 마커를 Alt 없이 즉시 표시하는 단축키(기본 F8) 수정.',
      ],
    },
  },
};

const FALLBACK_RELEASES: ReleaseEntry[] = [
  {
    tag: 'v1.0.4',
    version: '1.0.4',
    name: LOCALIZED_RELEASES['v1.0.4'].ru.name,
    publishedAt: '2026-12-23T19:30:00Z',
    sizeBytes: 37870000,
    downloadUrl: FAST_LATEST_URL,
    installerUrl: ghExe('v1.0.4'),
    installerSizeBytes: 38040000,
    mirrorUrl: ghZip('v1.0.4'),
    releaseUrl: ghTag('v1.0.4'),
    notes: LOCALIZED_RELEASES['v1.0.4'].ru.notes,
  },
  {
    tag: 'v1.0.3',
    version: '1.0.3',
    name: LOCALIZED_RELEASES['v1.0.3'].ru.name,
    publishedAt: '2026-12-23T19:00:00Z',
    sizeBytes: 37857728,
    downloadUrl: ghZip('v1.0.3'),
    installerUrl: ghExe('v1.0.3'),
    installerSizeBytes: 38032384,
    releaseUrl: ghTag('v1.0.3'),
    notes: LOCALIZED_RELEASES['v1.0.3'].ru.notes,
  },
  {
    tag: 'v1.0.2',
    version: '1.0.2',
    name: LOCALIZED_RELEASES['v1.0.2'].ru.name,
    publishedAt: '2026-12-23T18:10:00Z',
    sizeBytes: 37857167,
    downloadUrl: ghZip('v1.0.2'),
    installerUrl: ghExe('v1.0.2'),
    installerSizeBytes: 38024704,
    releaseUrl: ghTag('v1.0.2'),
    notes: LOCALIZED_RELEASES['v1.0.2'].ru.notes,
  },
  {
    tag: 'v1.0.1',
    version: '1.0.1',
    name: LOCALIZED_RELEASES['v1.0.1'].ru.name,
    publishedAt: '2026-12-23T16:30:00Z',
    sizeBytes: 37848511,
    downloadUrl: ghZip('v1.0.1'),
    installerUrl: ghExe('v1.0.1'),
    installerSizeBytes: 38016000,
    releaseUrl: ghTag('v1.0.1'),
    notes: LOCALIZED_RELEASES['v1.0.1'].ru.notes,
  },
  {
    tag: 'v1.0.0',
    version: '1.0.0',
    name: LOCALIZED_RELEASES['v1.0.0'].ru.name,
    publishedAt: '2026-12-23T15:30:00Z',
    sizeBytes: 37744168,
    downloadUrl: ghZip('v1.0.0'),
    installerUrl: ghExe('v1.0.0'),
    installerSizeBytes: 37862400,
    releaseUrl: ghTag('v1.0.0'),
    notes: LOCALIZED_RELEASES['v1.0.0'].ru.notes,
  },
  {
    tag: 'v1.5.3',
    version: '1.5.3',
    name: 'Атлас 1.5.3 (beta)',
    publishedAt: '2026-12-23T14:00:00Z',
    sizeBytes: 37630964,
    downloadUrl: ghZip('v1.5.3'),
    releaseUrl: ghTag('v1.5.3'),
    notes: [
      'Удалены дубликаты меток из разных источников каталога (включая сундук № 108007 и «Запуск спинотрода») с сохранением алиасов — исчезла ошибка «Нет однозначной точки рядом».',
      'Последовательное открытие соседних сундуков в одной комнате (например, 3 сундука в тайной комнате с паузой 3–4 сек) теперь мгновенно засчитывает каждый сундук без блокировки предыдущим.',
      'Распознавание прокручиваемых названий наград («Магнитная киматика», «Перерабатываемый белый песок», «Наэлектризованное ядро» и др.) при обрезке в бегущей строке игры.',
      'Автоотметка документов и писем при открытии полноэкранного чтения по `F` (даже если подсказка `[F]` была затемнена или смещена).',
      'Исправлено перекрытие плашки района с подсказкой «Рядом · …», а клавиши масштаба `+` и `−` в окне «Горячие клавиши» подняты наверх и окно получило аккуратную прокрутку.',
    ],
  },
  {
    tag: 'v1.5.2',
    version: '1.5.2',
    name: 'Атлас 1.5.2',
    publishedAt: '2026-12-23T05:15:00Z',
    sizeBytes: 38200000,
    downloadUrl: ghZip('v1.5.2'),
    releaseUrl: ghTag('v1.5.2'),
    notes: [
      'Обновлена подложка города 6144×4096 и все 126 тайлов карты под актуальную версию игры (включая перестроенный вокзал Railbus Station и изменённые кварталы) — устранены длительные пропадания радара.',
      'Очистка игровых иконок, квестовых колец и шлейфа полёта с уличной мини-карты + резервный локальный NCC-поиск — удержание позиции на 28-минутном видео выросло до 99,6%.',
      'Исправлены редкие зависания подключения к игре (`IsGame`) и сброс истории пути при клике по оверлею с Alt.',
      'Устойчивый учёт отложенных наград при лагах/зависаниях игры: запоминаем точки всех нажатий `F` и подсказок за последние 22 секунды + 25-секундную траекторию движения — сундуки, шары и посылки засчитываются даже если вы успели далеко отойти.',
    ],
  },
  {
    tag: 'v1.5.1',
    version: '1.5.1',
    name: 'Атлас 1.5.1',
    publishedAt: '2026-12-23T04:05:00Z',
    sizeBytes: 36561629,
    downloadUrl: ghZip('v1.5.1'),
    releaseUrl: ghTag('v1.5.1'),
    notes: [
      'Глобальные горячие клавиши карты (+, −, 0, R, /, ?): работают во время игры даже когда окно Атласа не в фокусе.',
      'Переключатель «Без Alt» рядом с каждой клавишей карты: позволяет приближать/отдалять карту прямо в игре без зажатия Alt (или с зажатым Alt без клика по окну).',
      'Исправлен детект игрока в центре просторных помещений (Склад UMI и другие залы): расширенное кольцо поиска 55 px, очистка ободка компаса и шаг угла 4° с уточнением до 1°.',
    ],
  },
  {
    tag: 'v1.5.0',
    version: '1.5.0',
    name: 'Атлас 1.5.0',
    publishedAt: '2026-12-23T03:20:00Z',
    sizeBytes: 36560000,
    downloadUrl: ghZip('v1.5.0'),
    releaseUrl: ghTag('v1.5.0'),
    notes: [
      'Выделенный фоновый поток радара (~40 Гц) и мгновенное локальное слежение (<3 мс) — без задержек и рывков.',
      'Усиленный поиск игрока в помещениях: автоматическая очистка иконок с мини-карты, кэширование шаблонов этажей и параллельный поиск.',
      'Настройка любых горячих клавиш и комбинаций прямо во вкладке «Горячие клавиши».',
      'Связанная нижняя панель с вкладками реестра, новый логотип и название «Атлас», чистый интерфейс без полос и переполнений.',
    ],
  },
  {
    tag: 'v1.4.0',
    version: '1.4.0',
    name: 'Атлас Сильвернии 1.4.0',
    publishedAt: '2026-12-22T22:52:00Z',
    sizeBytes: 36553593,
    downloadUrl: ghZip('v1.4.0'),
    releaseUrl: ghTag('v1.4.0'),
    notes: [
      'Быстрый запуск (кэш SIFT на диске + предзагрузка в фоне + FLANN в 10–15 раз быстрее).',
      'Исправлен поиск игрока в Складе UMI и просторных залах, добавлена направленная стрелка игрока.',
      'Обновлённое уведомление «Найдено» и окно загрузки всех версий.',
    ],
  },
  {
    tag: 'v1.3.2',
    version: '1.3.2',
    name: 'Атлас Сильвернии 1.3.2',
    publishedAt: '2026-12-22T22:12:16Z',
    sizeBytes: 36540764,
    downloadUrl: ghZip('v1.3.2'),
    releaseUrl: ghTag('v1.3.2'),
    notes: [
      'Убрано наложение счётчика находок на кнопку горячих клавиш в шапке оверлея.',
      'Снята лишняя тёмная обводка с иконок меток — на карте отображаются чистые игровые значки.',
    ],
  },
  {
    tag: 'v1.3.1',
    version: '1.3.1',
    name: 'Атлас Сильвернии 1.3.1',
    publishedAt: '2026-12-22T22:06:47Z',
    sizeBytes: 36540751,
    downloadUrl: ghZip('v1.3.1'),
    releaseUrl: ghTag('v1.3.1'),
    notes: [
      'Точное засчитывание зачисток заражённых областей, уличных слухов, наэлектр. ядер и боевых сундуков.',
      'Перестроены границы всех 12 районов (99,7% точность) и добавлен режим лута по выбранному району.',
      'Обновлены карточки меток и районов, описания мест, игровые иконки сундуков и подсказки клавиш.',
      'Исправлен самопроизвольный сброс масштаба при отдалении карты.',
    ],
  },
  {
    tag: 'v1.3.0',
    version: '1.3.0',
    name: 'Атлас Сильвернии 1.3.0',
    publishedAt: '2026-12-22T21:30:37Z',
    sizeBytes: 36530636,
    downloadUrl: ghZip('v1.3.0'),
    releaseUrl: ghTag('v1.3.0'),
    notes: [
      'Каталог из 1 494 меток и 23 категорий с официальными игровыми иконками.',
      'Мгновенная автоотметка без создания дублей, исправленный детект игрока в помещениях.',
      'Обновлённый компактный интерфейс вкладок «Фильтры / Районы / Поиск / Избранное».',
    ],
  },
  {
    tag: 'v1.2.8',
    version: '1.2.8',
    name: 'Атлас Сильвернии 1.2.8',
    publishedAt: '2026-12-22T17:57:20Z',
    sizeBytes: 36455701,
    downloadUrl: ghZip('v1.2.8'),
    releaseUrl: ghTag('v1.2.8'),
    notes: [
      'Улучшена стабильность распознавания в канализациях и при боевых радарах.',
    ],
  },
  {
    tag: 'v1.2.7',
    version: '1.2.7',
    name: 'Атлас Сильвернии 1.2.7',
    publishedAt: '2026-12-22T16:34:15Z',
    sizeBytes: 36454621,
    downloadUrl: ghZip('v1.2.7'),
    releaseUrl: ghTag('v1.2.7'),
    notes: [
      'Доработано переключение поэтажных планов и трекинг в подземельях.',
    ],
  },
  {
    tag: 'v1.2.6',
    version: '1.2.6',
    name: 'Сильверния 1.2.6 · Поэтажные планы и канализации',
    publishedAt: '2026-12-22T15:15:41Z',
    sizeBytes: 36450590,
    downloadUrl: ghZip('v1.2.6'),
    releaseUrl: ghTag('v1.2.6'),
    notes: [
      'Добавлены поэтажные планы 11 зданий и 4 канализаций с автопереключением этажей.',
    ],
  },
  {
    tag: 'v1.2.5',
    version: '1.2.5',
    name: 'Сильверния 1.2.5 · Автообновления и права администратора',
    publishedAt: '2026-12-22T14:04:22Z',
    sizeBytes: 35407566,
    downloadUrl: ghZip('v1.2.5'),
    releaseUrl: ghTag('v1.2.5'),
    notes: [
      'Интерактивный прогресс проверки, загрузки и перезапуска обновлений; запуск от администратора.',
    ],
  },
  {
    tag: 'v1.2.4',
    version: '1.2.4',
    name: 'Сильверния 1.2.4 · Иконки меток и управление по Alt',
    publishedAt: '2026-12-22T13:45:28Z',
    sizeBytes: 35401852,
    downloadUrl: ghZip('v1.2.4'),
    releaseUrl: ghTag('v1.2.4'),
    notes: [
      'Уникальные иконки меток и исправленное взаимодействие с картой по удержанию Alt.',
    ],
  },
  {
    tag: 'v1.2.3',
    version: '1.2.3',
    name: 'Сильверния 1.2.3 · Первый выпуск на GitHub',
    publishedAt: '2026-12-22T12:20:47Z',
    sizeBytes: 40533356,
    downloadUrl: ghZip('v1.2.3'),
    releaseUrl: ghTag('v1.2.3'),
    notes: [
      'Первый официальный релиз десктопного оверлея Атласа Сильвернии.',
    ],
  },
];

let cachedApiItems: GithubReleaseApi[] | null = null;

interface GithubReleaseApi {
  tag_name?: string;
  name?: string;
  published_at?: string;
  body?: string;
  html_url?: string;
  draft?: boolean;
  prerelease?: boolean;
  assets?: Array<{
    name?: string;
    size?: number;
    download_count?: number;
    browser_download_url?: string;
  }>;
}

function parseNotes(body: string | undefined, lang: Lang, fallback: string[]): string[] {
  if (!body) return fallback;
  const rawLines = body.split(/\r?\n/);

  // Если описание релиза на GitHub содержит языковые секции (например #### 🇷🇺 Русский / #### 🇬🇧 English),
  // берём строго ту секцию, которая соответствует выбранному языку — без смешивания языков.
  const sections: Record<string, string[]> = {};
  let currentSec: string | null = null;
  for (const raw of rawLines) {
    const trimmed = raw.trim();
    if (/^#{2,4}\s+.*(русский|🇷🇺)/i.test(trimmed)) {
      currentSec = 'ru';
      sections.ru = sections.ru ?? [];
      continue;
    }
    if (/^#{2,4}\s+.*(english|🇬🇧|🇺🇸)/i.test(trimmed)) {
      currentSec = 'en';
      sections.en = sections.en ?? [];
      continue;
    }
    if (/^#{2,4}\s+/.test(trimmed)) {
      currentSec = null;
      continue;
    }
    if (currentSec && trimmed) {
      sections[currentSec].push(trimmed);
    }
  }

  const targetLines =
    sections.ru || sections.en
      ? (lang === 'ru' ? (sections.ru ?? sections.en ?? []) : (sections.en ?? sections.ru ?? []))
      : rawLines;

  const lines = targetLines
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#') && !line.startsWith('SHA-256'))
    .map((line) =>
      line
        .replace(/^[-*•]\s+/, '')
        .replace(/\*\*(.+?)\*\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1'),
    )
    .filter((line) => line.length > 3);
  return lines.length > 0 ? lines.slice(0, 6) : fallback;
}

function compareReleasesDesc(a: ReleaseEntry, b: ReleaseEntry): number {
  if (a.version === APP_VERSION && b.version !== APP_VERSION) return -1;
  if (b.version === APP_VERSION && a.version !== APP_VERSION) return 1;
  const ta = Date.parse(a.publishedAt) || 0;
  const tb = Date.parse(b.publishedAt) || 0;
  if (ta !== tb) return tb - ta;
  const pa = a.version.split('.').map((n) => Number.parseInt(n, 10) || 0);
  const pb = b.version.split('.').map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pb[i] ?? 0) - (pa[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function formatSize(bytes: number, lang: Lang): string {
  const mb = !bytes || bytes <= 0 ? '36.1' : (bytes / (1024 * 1024)).toFixed(1);
  return lang === 'ru' ? `${mb.replace('.', ',')} МБ` : `${mb} MB`;
}

function formatDate(iso: string, locale: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
}

function mergeReleases(apiItems: GithubReleaseApi[], lang: Lang): ReleaseEntry[] {
  const byTag = new Map<string, ReleaseEntry>();
  for (const item of FALLBACK_RELEASES) {
    const loc = LOCALIZED_RELEASES[item.tag]?.[lang];
    byTag.set(item.tag, loc ? { ...item, name: loc.name, notes: loc.notes } : item);
  }

  for (const raw of apiItems) {
    if (!raw.tag_name || raw.draft) continue;
    const tag = raw.tag_name;
    const version = tag.replace(/^v/i, '');
    const zip = raw.assets?.find((a) => a.name?.toLowerCase().endsWith('.zip'));
    const exe = raw.assets?.find((a) => a.name?.toLowerCase().endsWith('.exe'));
    if (!zip?.browser_download_url && !exe?.browser_download_url) continue;
    const existing = byTag.get(tag);
    const loc = LOCALIZED_RELEASES[tag]?.[lang];
    const isCurrentSiteBuild = version === APP_VERSION;
    const fallbackNotes = loc?.notes ?? existing?.notes ?? [];
    byTag.set(tag, {
      tag,
      version,
      name: loc?.name || raw.name?.trim() || existing?.name || `Atlas ${version}`,
      publishedAt: raw.published_at || existing?.publishedAt || '',
      sizeBytes: zip?.size || exe?.size || existing?.sizeBytes || 0,
      downloadUrl: isCurrentSiteBuild ? FAST_LATEST_URL : (zip?.browser_download_url ?? exe!.browser_download_url!),
      installerUrl: exe?.browser_download_url ?? existing?.installerUrl,
      installerSizeBytes: exe?.size ?? existing?.installerSizeBytes,
      mirrorUrl: isCurrentSiteBuild ? zip?.browser_download_url : undefined,
      releaseUrl: raw.html_url || ghTag(tag),
      downloads: (zip?.download_count ?? 0) + (exe?.download_count ?? 0),
      // Для релизов с полным переводом на все 5 языков показываем родной перевод,
      // а для остальных — чистую секцию нужного языка из GitHub body.
      notes: loc ? loc.notes : parseNotes(raw.body, lang, fallbackNotes),
    });
  }

  return Array.from(byTag.values()).sort(compareReleasesDesc);
}

interface DownloadsDialogProps {
  open: boolean;
  onClose: () => void;
}

export function DownloadsDialog({ open, onClose }: DownloadsDialogProps) {
  const { lang, locale, t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [apiItems, setApiItems] = useState<GithubReleaseApi[]>(() => cachedApiItems ?? []);
  const [syncing, setSyncing] = useState(false);

  const releases = useMemo(() => mergeReleases(apiItems, lang), [apiItems, lang]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open || cachedApiItems) return;
    let cancelled = false;
    setSyncing(true);
    fetch(RELEASES_API, { headers: { Accept: 'application/vnd.github+json' } })
      .then((res) => (res.ok ? (res.json() as Promise<GithubReleaseApi[]>) : Promise.reject()))
      .then((data) => {
        if (cancelled || !Array.isArray(data)) return;
        cachedApiItems = data;
        setApiItems(data);
      })
      .catch(() => {
        // Сохраняем встроенный каталог версий, если GitHub API недоступен или ограничен по лимиту.
      })
      .finally(() => {
        if (!cancelled) setSyncing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const latest = releases[0];
  const archive = releases.slice(1);

  return (
    <dialog
      ref={dialogRef}
      className="downloads-dialog"
      aria-labelledby="downloads-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        const dialog = dialogRef.current;
        if (!dialog || event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const outside =
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom;
        if (outside) onClose();
      }}
    >
      <div className="downloads-dialog__surface">
        <div className="downloads-dialog__head">
          <div>
            <p className="downloads-dialog__kicker">{t('dlKicker')}</p>
            <h2 className="downloads-dialog__title" id="downloads-dialog-title">
              {t('dlTitle')}
            </h2>
          </div>
          <div className="downloads-dialog__head-right">
            {syncing && (
              <span className="downloads-dialog__sync">
                <RefreshCw size={12} className="is-spinning" aria-hidden="true" />
                {t('dlSyncing')}
              </span>
            )}
            <button
              type="button"
              className="icon-button"
              onClick={onClose}
              aria-label={t('close')}
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="downloads-dialog__scroll">
          {latest && (
            <section className="release-hero" aria-label={t('dlLatestBadge')}>
              <div className="release-hero__top">
                <div className="release-hero__badges">
                  <span className="release-tag release-tag--latest">{latest.tag}</span>
                  <span className="release-pill">
                    <CheckCircle2 size={12} aria-hidden="true" />
                    {t('dlLatestBadge')}
                  </span>
                </div>
                <span className="release-meta">
                  {formatDate(latest.publishedAt, locale)} · {formatSize(latest.installerSizeBytes ?? latest.sizeBytes, lang)}
                </span>
              </div>

              <h3 className="release-hero__name">{latest.name}</h3>

              {latest.notes.length > 0 && (
                <ul className="release-notes">
                  {latest.notes.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              )}

              <div className="release-hero__actions">
                {latest.installerUrl ? (
                  <>
                    <a
                      className="release-cta"
                      href={latest.installerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Download size={17} aria-hidden="true" />
                      <span>
                        {t('dlInstallerCta', {
                          tag: latest.tag,
                          size: formatSize(latest.installerSizeBytes ?? latest.sizeBytes, lang),
                        })}
                      </span>
                    </a>
                    <a
                      className="release-mirror"
                      href={latest.downloadUrl}
                      download={`Silvernia-${latest.tag}-Windows-x64.zip`}
                    >
                      <FolderArchive size={15} aria-hidden="true" />
                      <span>{t('dlPortableZip')}</span>
                    </a>
                  </>
                ) : (
                  <a
                    className="release-cta"
                    href={latest.downloadUrl}
                    download={`Silvernia-${latest.tag}-Windows-x64.zip`}
                  >
                    <Download size={17} aria-hidden="true" />
                    <span>{t('download')} {latest.tag} (ZIP · {formatSize(latest.sizeBytes, lang)})</span>
                  </a>
                )}
              </div>

              <p className="release-steps">{t('dlInstallSteps')}</p>
            </section>
          )}

          <section className="release-archive" aria-label={t('dlAllVersions')}>
            <div className="release-archive__head">
              <h3>{t('dlAllVersions')}</h3>
              <span>{t('dlReleasesCount', { n: releases.length })}</span>
            </div>

            <ul className="release-list" role="list">
              {archive.map((rel) => (
                <li key={rel.tag} className="release-row">
                  <div className="release-row__main">
                    <div className="release-row__info">
                      <div className="release-row__title-line">
                        <span className="release-tag">{rel.tag}</span>
                        <span className="release-row__name">{rel.name}</span>
                      </div>
                      <span className="release-row__meta">
                        {formatDate(rel.publishedAt, locale)} · {formatSize(rel.sizeBytes, lang)}
                      </span>
                    </div>
                    <a
                      className="release-row__btn"
                      href={rel.installerUrl ?? rel.downloadUrl}
                      download={rel.installerUrl ? undefined : `Silvernia-${rel.tag}-Windows-x64.zip`}
                      title={`${t('download')} ${rel.tag}`}
                    >
                      <Download size={14} aria-hidden="true" />
                      <span>{t('download')}</span>
                    </a>
                  </div>

                  {rel.notes.length > 0 && (
                    <details className="release-row__details">
                      <summary>
                        <span>{t('dlChangelog')}</span>
                        <ChevronDown size={13} aria-hidden="true" />
                      </summary>
                      <ul className="release-notes release-notes--compact">
                        {rel.notes.map((note, idx) => (
                          <li key={idx}>{note}</li>
                        ))}
                      </ul>
                    </details>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="downloads-dialog__foot">
          <p>{t('dlFootNote')}</p>
          <a
            className="text-link"
            href={RELEASES_PAGE}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t('dlAllOnGithub')}
            <ExternalLink size={13} aria-hidden="true" />
          </a>
        </div>
      </div>
    </dialog>
  );
}
