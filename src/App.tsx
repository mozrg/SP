import { DesktopBar } from './components/DesktopBar';
import { migrateLegacyDiscoveries } from './lib/discoveries';
import {
  CO_LOCATED_STACK_CATEGORIES,
  findManualIndoorMarkTarget,
  findManualMarkTarget,
  hasNearbyIndoorPoint,
  isTwin,
  matchDelayedIndoorPickup,
  matchDelayedPickup,
  matchIndoorPickup,
  matchIndoorPickupWithTrail,
  matchPickup,
  matchPickupWithTrail,
} from './lib/pickup';
import { FLOOR_LOOKUP, loadIndoorFound, saveIndoorFound } from './data/locations';
import { useI18n } from './lib/i18n';
import { getDistrictText, getGroupName, getPlaceTitle } from './lib/i18n-data';
import { SettingsDialog } from './components/SettingsDialog';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Check, PanelLeftOpen, RefreshCw, X } from 'lucide-react';
import rawPlaces from './data/places.json';
import {
  ALL_CATEGORY_KEYS,
  CATEGORIES,
  CATEGORIES_BY_GROUP,
  GROUPS,
  type CategoryKey,
  type GroupId,
} from './data/categories';
import { DISTRICT_BY_ID, DISTRICTS, getDistrictRoman, type DistrictId } from './data/districts';
import {
  buildCatalog,
  countByCategory,
  formatCount,
  parsePlaceHash,
  searchPlaces,
  type Place,
  type RawPlaceRow,
} from './lib/atlas';
import { copyTextToClipboard, useMediaQuery } from './lib/hooks';
import { HOTKEYS_EVENT, loadHotkeys, matchesCombo, type HotkeyMap, type MapHotkeyAction } from './lib/hotkeys';
import { assetUrl, MOBILE_BREAKPOINT } from './lib/map';
import { loadSnapshot, saveSnapshot, type PersistedSnapshot } from './lib/storage';
import { DetailCard } from './components/DetailCard';
import { DistrictCard } from './components/DistrictCard';
import { DownloadsDialog } from './components/DownloadsDialog';
import { HelpDialog } from './components/HelpDialog';
import {
  MapView,
  type DistrictFocusRequest,
  type FocusRequest,
  type MapApi,
} from './components/MapView';
import { SilverPalaceCrest } from './components/SilverPalaceCrest';
import { MobileDock, type MobilePanel } from './components/MobileDock';
import {
  SEARCH_STEP,
  SidebarContent,
  type SidebarContentProps,
  type SidebarTab,
} from './components/Sidebar';
import { TopBar, type GroupStat } from './components/TopBar';

const REWARD_NAMES: Record<string, string> = {
  'parcel-retry': 'потерянная посылка',
  'small-reward': 'шар, ящик или сундук',
  'chest-basic': 'обычный сундук',
  'chest-rich': 'изысканный сундук или загадка',
  'task-reward': 'завершённое задание',
  'banner-reward': 'награда за событие',
  'loot-reward': 'награда',
  'loot-rich': 'изысканный сундук или событие',
  'lock-reward': 'сейф',
  'puzzle-reward': 'головоломка',
  'document-read': 'документ',
  cache: 'тайник',
};

const { CATALOG, PLACE_BY_ID, VALID_IDS, CATEGORY_COUNTS, TOTALS_BY_GROUP, TOTAL_PLACES } =
  makeCatalog(rawPlaces as RawPlaceRow[]);

function makeCatalog(rows: RawPlaceRow[]) {
  const CATALOG = buildCatalog(rows);
  const PLACE_BY_ID = new Map<number, Place>(CATALOG.map((place) => [place.id, place]));
  const VALID_IDS: ReadonlySet<number> = new Set(PLACE_BY_ID.keys());
  const CATEGORY_COUNTS = countByCategory(CATALOG);
  const TOTALS_BY_GROUP = Object.fromEntries(
    GROUPS.map((group) => [
      group.id,
      CATEGORIES_BY_GROUP[group.id].reduce((sum, category) => sum + CATEGORY_COUNTS[category.key], 0),
    ]),
  ) as Record<GroupId, number>;
  const TOTAL_PLACES = CATALOG.length;
  return { CATALOG, PLACE_BY_ID, VALID_IDS, CATEGORY_COUNTS, TOTALS_BY_GROUP, TOTAL_PLACES };
}

function emptyCategoryCounts(): Record<CategoryKey, number> {
  return Object.fromEntries(CATEGORIES.map((category) => [category.key, 0])) as Record<
    CategoryKey,
    number
  >;
}

interface ToastState {
  id: number;
  message: string;
  label?: string;
  sub?: string;
  icon?: CategoryKey;
  kind?: 'found' | 'info';
}

type ToastInput = string | Omit<ToastState, 'id'>;

const RECENT_PICKUP_WINDOW_MS = 2200;
const STACK_PICKUP_WINDOW_MS = 1100;
const STACK_FPRESS_GRACE_MS = 450;
const MANUAL_ABSORB_WINDOW_MS = 15000;

function collectRecentIds<T>(map: Map<T, number>, now: number): ReadonlySet<T> {
  const recent = new Set<T>();
  for (const [id, expiresAt] of map) {
    if (expiresAt >= now) recent.add(id);
    else map.delete(id);
  }
  return recent;
}

export default function App() {
  const { lang, t } = useI18n();
  const isDesktop = useMediaQuery(`(min-width: ${MOBILE_BREAKPOINT}px)`);
  const initialSnapshotRef = useRef<PersistedSnapshot | null>(null);
  if (!initialSnapshotRef.current) {
    const loaded = loadSnapshot(VALID_IDS);
    const migrated = migrateLegacyDiscoveries(CATALOG, loaded.found, loaded.favorites);
    initialSnapshotRef.current = migrated
      ? { ...loaded, found: migrated.found, favorites: migrated.favorites }
      : loaded;
  }
  const initialSnapshot = initialSnapshotRef.current;
  const recentFoundRef = useRef<Map<number, number>>(new Map());
  const recentIndoorFoundRef = useRef<Map<string, number>>(new Map());

  // ── Состояние, которое сохраняется в localStorage ─────────────────────────
  const [found, setFound] = useState<ReadonlySet<number>>(() => initialSnapshot.found);
  const [indoorFound, setIndoorFound] = useState<ReadonlySet<string>>(() => loadIndoorFound());
  const [favorites, setFavorites] = useState<ReadonlySet<number>>(() => initialSnapshot.favorites);
  const [activeCategories, setActiveCategories] = useState<ReadonlySet<CategoryKey>>(
    () => initialSnapshot.active,
  );
  const [hideFound, setHideFound] = useState<boolean>(initialSnapshot.hideFound);

  // ── Состояние интерфейса ──────────────────────────────────────────────────
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const focusTokenRef = useRef(0);
  const [resetRequest, setResetRequest] = useState(0);
  const mapApiRef = useRef<MapApi | null>(null);

  const [selectedDistrictId, setSelectedDistrictId] = useState<DistrictId | null>(null);
  const [districtCardOpen, setDistrictCardOpen] = useState(false);
  const [districtFocusRequest, setDistrictFocusRequest] = useState<DistrictFocusRequest | null>(null);
  const districtFocusTokenRef = useRef(0);
  const [onlyDistrict, setOnlyDistrict] = useState(true);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<MobilePanel>(null);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('categories');

  const [searchQuery, setSearchQuery] = useState('');
  const [searchLimit, setSearchLimit] = useState(SEARCH_STEP);
  const [searchFocusToken, setSearchFocusToken] = useState(0);
  const searchResults = useMemo(() => searchPlaces(CATALOG, searchQuery), [searchQuery, CATALOG]);

  const [helpOpen, setHelpOpen] = useState(false);
  const [downloadsOpen, setDownloadsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hotkeys, setHotkeys] = useState<HotkeyMap>(() => loadHotkeys());
  const lastPlayerPosRef = useRef<{ x: number; y: number; floorId: string | null; at: number } | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const lastToastRef = useRef<ToastState | null>(null);
  const toastIdRef = useRef(0);

  const [mapReady, setMapReady] = useState(false);
  const [curtainGone, setCurtainGone] = useState(false);
  const [mapImageError, setMapImageError] = useState(false);
  const curtainTimerRef = useRef<number | null>(null);

  // ── Сохранение прогресса ──────────────────────────────────────────────────
  useEffect(() => {
    saveSnapshot({ found, favorites, active: activeCategories, hideFound }, undefined, VALID_IDS);
  }, [found, favorites, activeCategories, hideFound, VALID_IDS]);

  useEffect(() => {
    saveIndoorFound(indoorFound);
  }, [indoorFound]);

  useEffect(() => {
    setSearchLimit(SEARCH_STEP);
  }, [searchQuery]);

  useEffect(() => {
    if (isDesktop && mobilePanel !== null) setMobilePanel(null);
    if (isDesktop && sidebarTab === 'search') setSidebarTab('categories');
  }, [isDesktop, mobilePanel, sidebarTab]);

  useEffect(
    () => () => {
      if (curtainTimerRef.current) window.clearTimeout(curtainTimerRef.current);
    },
    [],
  );

  // ── Тост ──────────────────────────────────────────────────────────────────
  const showToast = useCallback((input: ToastInput) => {
    toastIdRef.current += 1;
    const next: ToastState =
      typeof input === 'string'
        ? { id: toastIdRef.current, message: input, kind: 'info' }
        : { id: toastIdRef.current, kind: 'info', ...input };
    lastToastRef.current = next;
    setToast(next);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const duration = toast.kind === 'found' ? 3400 : 2800;
    const timer = window.setTimeout(() => {
      setToast((current) => (current?.id === toast.id ? null : current));
    }, duration);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // ── Производные данные ────────────────────────────────────────────────────
  const foundByCategory = useMemo(() => {
    const counts = emptyCategoryCounts();
    for (const id of found) {
      const place = PLACE_BY_ID.get(id);
      if (place) counts[place.cat] += 1;
    }
    return counts;
  }, [found, CATALOG]);

  const groupStats = useMemo<GroupStat[]>(
    () =>
      GROUPS.map((group) => ({
        id: group.id,
        name: getGroupName(group.id, group.name, lang),
        found: CATEGORIES_BY_GROUP[group.id].reduce(
          (sum, category) => sum + foundByCategory[category.key],
          0,
        ),
        total: TOTALS_BY_GROUP[group.id],
      })),
    [foundByCategory, TOTALS_BY_GROUP, lang],
  );

  const districtStats = useMemo(() => {
    const stats = Object.fromEntries(
      DISTRICTS.map((district) => [district.id, { total: 0, found: 0 }]),
    ) as Record<DistrictId, { total: number; found: number }>;
    for (const place of CATALOG) {
      stats[place.district].total += 1;
      if (found.has(place.id)) stats[place.district].found += 1;
    }
    return stats;
  }, [found, CATALOG]);

  const restrictDistrictId = selectedDistrictId !== null && onlyDistrict ? selectedDistrictId : null;

  const visibleCount = useMemo(() => {
    let count = 0;
    for (const place of CATALOG) {
      if (!activeCategories.has(place.cat)) continue;
      if (restrictDistrictId && place.district !== restrictDistrictId) continue;
      if (hideFound && found.has(place.id)) continue;
      count += 1;
    }
    return count;
  }, [activeCategories, restrictDistrictId, hideFound, found, CATALOG]);

  const favoritePlaces = useMemo(
    () => CATALOG.filter((place) => favorites.has(place.id)),
    [favorites, CATALOG],
  );

  const selectedPlace = selectedId !== null ? PLACE_BY_ID.get(selectedId) ?? null : null;
  const markUnderPlayerRef = useRef<(px?: number, py?: number, floorId?: string | null) => void>(() => {});
  const mapActionsRef = useRef<Record<MapHotkeyAction, () => void>>({
    mark: () => markUnderPlayerRef.current(),
    search: () => {},
    random: () => {},
    home: () => {},
    zoomIn: () => {},
    zoomOut: () => {},
    help: () => {},
  });
  useEffect(() => {
    if (location.hostname !== 'silvernia.invalid') return;
    const bridge = (window as Window & { chrome?: { webview?: EventTarget & {
      postMessage(value: string): void;
    } } }).chrome?.webview;
    if (!bridge) return;
    const target = selectedPlace && !found.has(selectedPlace.id) ? selectedPlace : null;
    const receive = (event: Event) => {
      const data = String((event as MessageEvent).data);
      const parts = data.split(':');
      const [action, category, x, y] = parts;
      if (action === 'ui') return;
      if (action === 'action') {
        if (category === 'fpress') {
          const now = Date.now();
          for (const [id, expiresAt] of recentFoundRef.current) {
            const p = PLACE_BY_ID.get(id);
            if (p && CO_LOCATED_STACK_CATEGORIES.has(p.cat)) {
              const markedAt = expiresAt - STACK_PICKUP_WINDOW_MS;
              if (now - markedAt >= STACK_FPRESS_GRACE_MS) recentFoundRef.current.delete(id);
            }
          }
          return;
        }
        if (category === 'mark') {
          const mx = parts.length >= 4 ? Number(parts[2]) : NaN;
          const my = parts.length >= 4 ? Number(parts[3]) : NaN;
          const mFloor = parts.length >= 5 ? (parts[4] || null) : null;
          markUnderPlayerRef.current(
            Number.isFinite(mx) ? mx : undefined,
            Number.isFinite(my) ? my : undefined,
            mFloor,
          );
          return;
        }
        const handler = mapActionsRef.current[category as MapHotkeyAction];
        if (handler) handler();
        return;
      }
      if (action === 'position') {
        const isFloor = category === 'floor';
        const floorId = isFloor ? parts[2] : null;
        const px = Number(isFloor ? parts[3] : x);
        const py = Number(isFloor ? parts[4] : y);
        const rawDeg = Number(isFloor ? parts[5] : parts[4]);
        const deg = Number.isFinite(rawDeg) ? rawDeg : null;
        if (Number.isFinite(px) && Number.isFinite(py)) {
          lastPlayerPosRef.current = { x: px, y: py, floorId, at: Date.now() };
        }
        const floorInfo = floorId ? FLOOR_LOOKUP[floorId] : null;
        let near: number | null = null;
        let nearIndoorId: string | null = null;
        if (floorInfo?.location.kind === 'sewer') {
          const indoorHit =
            matchIndoorPickup(floorInfo.location.points, 'lost-package', px, py, floorId) ??
            matchIndoorPickup(floorInfo.location.points, 'nearby', px, py, floorId);
          if (indoorHit) {
            nearIndoorId = indoorHit.id;
          } else if (!hasNearbyIndoorPoint(floorInfo.location.points, px, py, 35)) {
            const fallback = matchPickup(CATALOG, 'lost-package', px, py) ?? matchPickup(CATALOG, 'nearby', px, py);
            near = fallback?.id ?? null;
          }
        } else {
          const nearby = matchPickup(CATALOG, 'lost-package', px, py)
            ?? matchPickup(CATALOG, 'nearby', px, py);
          near = nearby?.id ?? null;
        }
        window.dispatchEvent(new CustomEvent('atlas-position', {
          detail: { x: px, y: py, deg, floorId, near, nearIndoorId },
        }));
        return;
      }
      if (action === 'pickup') {
        const [mainData, lagData] = data.split('|lag:');
        const mainParts = mainData.split(':');
        const px = Number(mainParts[2]);
        const py = Number(mainParts[3]);
        const pickupFloorId = mainParts[4] || null;
        const trail: Array<[number, number]> = [];
        for (let i = 5; i + 1 < mainParts.length; i += 2) {
          const tx = Number(mainParts[i]);
          const ty = Number(mainParts[i + 1]);
          if (Number.isFinite(tx) && Number.isFinite(ty)) trail.push([tx, ty]);
        }
        const lagTrail: Array<[number, number]> = [];
        if (lagData) {
          const lagParts = lagData.split(':');
          for (let i = 0; i + 1 < lagParts.length; i += 2) {
            const tx = Number(lagParts[i]);
            const ty = Number(lagParts[i + 1]);
            if (Number.isFinite(tx) && Number.isFinite(ty)) lagTrail.push([tx, ty]);
          }
        }
        const now = Date.now();
        const floorInfo = pickupFloorId ? FLOOR_LOOKUP[pickupFloorId] : null;
        if (floorInfo?.location.kind === 'sewer') {
          const recentIndoor = collectRecentIds(recentIndoorFoundRef.current, now);
          const indoorOpts = { found: indoorFound, recentFound: recentIndoor };
          const indoorHit =
            matchIndoorPickupWithTrail(
              floorInfo.location.points,
              category,
              px,
              py,
              pickupFloorId,
              trail,
              undefined,
              indoorOpts,
            ) ??
            matchDelayedIndoorPickup(
              floorInfo.location.points,
              category,
              lagTrail,
              pickupFloorId,
              indoorOpts,
            );
          if (indoorHit) {
            if (!indoorFound.has(indoorHit.id)) {
              recentIndoorFoundRef.current.set(indoorHit.id, now + RECENT_PICKUP_WINDOW_MS);
              setIndoorFound((previous) => new Set(previous).add(indoorHit.id));
              showToast({
                kind: 'found',
                label: t('foundIndoorLabel'),
                message: indoorHit.title,
                sub: floorInfo.location.name,
                icon: indoorHit.cat,
              });
              bridge.postMessage(`status:Найдено · ${indoorHit.title}`);
            }
            return;
          }
          if (hasNearbyIndoorPoint(floorInfo.location.points, px, py, 35)) {
            if (category === 'document-read') return;
            const label = REWARD_NAMES[category] ?? CATEGORIES.find(item => item.key === category)?.singular ?? 'награда';
            bridge.postMessage(category === 'interact'
              ? `status:Действие без отметки (${mainParts[2]}, ${mainParts[3]})`
              : `status:Подземелье · нет однозначной точки · ${label} (${mainParts[2]}, ${mainParts[3]})`);
            return;
          }
        }
        const recent = collectRecentIds(recentFoundRef.current, now);
        const matchOpts = { found, recentFound: recent };
        const place =
          matchPickupWithTrail(CATALOG, category, px, py, trail, undefined, matchOpts) ??
          matchDelayedPickup(CATALOG, category, lagTrail, matchOpts);
        if (!place || found.has(place.id)) {
          if (place || category === 'ounce' || category === 'document-read') return;
          const label = REWARD_NAMES[category] ?? CATEGORIES.find(item => item.key === category)?.singular ?? 'награда';
          bridge.postMessage(category === 'interact'
            ? `status:Действие без отметки (${x}, ${y})`
            : category === 'task-reward'
              ? `status:Событие без метки в каталоге (${x}, ${y})`
              : `status:Нет однозначной точки рядом · ${label} (${x}, ${y})`);
          return;
        }
        const id = place.id;
        const windowMs = CO_LOCATED_STACK_CATEGORIES.has(place.cat)
          ? STACK_PICKUP_WINDOW_MS
          : RECENT_PICKUP_WINDOW_MS;
        recentFoundRef.current.set(id, now + windowMs);
        const twin = place.cat === 'puzzle'
          ? CATALOG.find((other) => other !== place && isTwin(place, other))
          : null;
        if (twin) recentFoundRef.current.set(twin.id, now + RECENT_PICKUP_WINDOW_MS);
        const nextFoundTotal = found.size + 1 + (twin && !found.has(twin.id) ? 1 : 0);
        setFound((previous) => {
          const next = new Set(previous).add(id);
          if (twin) next.add(twin.id);
          return next;
        });
        const placeTitle = getPlaceTitle(place, lang);
        const distName = getDistrictText(place.district, lang).name;
        showToast({
          kind: 'found',
          label: t('foundLabel'),
          message: placeTitle,
          sub: `${distName} · ${formatCount(nextFoundTotal)} / ${formatCount(TOTAL_PLACES)}`,
          icon: place.cat,
        });
        bridge.postMessage(`status:${t('foundLabel')} · ${placeTitle}`);
        return;
      }
      const place = target && data === String(target.id) ? target : null;
      if (!place || found.has(place.id)) return;
      const id = place.id;
      const nextFoundTotal = found.size + 1;
      setFound((previous) => new Set(previous).add(id));
      const placeTitle = getPlaceTitle(place, lang);
      const distName = getDistrictText(place.district, lang).name;
      showToast({
        kind: 'found',
        label: t('foundLabel'),
        message: placeTitle,
        sub: `${distName} · ${formatCount(nextFoundTotal)} / ${formatCount(TOTAL_PLACES)}`,
        icon: place.cat,
      });
      bridge.postMessage(`status:${t('foundLabel')} · ${placeTitle}`);
    };
    bridge.addEventListener('message', receive);
    bridge.postMessage(target ? String(target.id) : '');
    return () => bridge.removeEventListener('message', receive);
  }, [selectedPlace, found, indoorFound, showToast, lang, t]);

  // ── Районы ────────────────────────────────────────────────────────────────
  const flyToDistrict = useCallback((districtId: DistrictId) => {
    districtFocusTokenRef.current += 1;
    setDistrictFocusRequest({ districtId, token: districtFocusTokenRef.current });
  }, []);

  const clearDistrict = useCallback(() => {
    setSelectedDistrictId(null);
    setDistrictCardOpen(false);
    setOnlyDistrict(true);
    setResetRequest((value) => value + 1);
  }, []);

  const handleToggleDistrict = useCallback(
    (districtId: DistrictId, toggleIfSame = true) => {
      if (toggleIfSame && selectedDistrictId === districtId) {
        clearDistrict();
        return;
      }
      setSelectedId(null);
      setSelectedDistrictId(districtId);
      // По умолчанию сразу скрываем метки других районов, чтобы удобно лутать выбранный квартал.
      setOnlyDistrict(true);
      setDistrictCardOpen(isDesktop);
      setMobilePanel(null);
      flyToDistrict(districtId);
    },
    [clearDistrict, flyToDistrict, isDesktop, selectedDistrictId],
  );

  const handleSelectDistrictFromMap = useCallback(
    (districtId: DistrictId) => handleToggleDistrict(districtId, false),
    [handleToggleDistrict],
  );

  const handleToggleOnlyDistrict = useCallback(
    (value: boolean) => {
      if (selectedDistrictId === null) return;
      setOnlyDistrict(value);
    },
    [selectedDistrictId],
  );

  useEffect(() => {
    const resume = () => {
      setSelectedId(null);
      setDistrictCardOpen(false);
    };
    window.addEventListener('atlas-follow', resume);
    return () => window.removeEventListener('atlas-follow', resume);
  }, []);

  // ── Действия с метками ────────────────────────────────────────────────────
  const openPlace = useCallback(
    (place: Place, options?: { fromMap?: boolean }) => {
      // Если открывается метка из другого района, снимаем подсветку прежнего.
      if (selectedDistrictId !== null && place.district !== selectedDistrictId) {
        setSelectedDistrictId(null);
        setOnlyDistrict(false);
      }
      setActiveCategories((previous) => {
        if (previous.has(place.cat)) return previous;
        const next = new Set(previous);
        next.add(place.cat);
        return next;
      });
      setSelectedId(place.id);
      if (!options?.fromMap) {
        focusTokenRef.current += 1;
        setFocusRequest({ placeId: place.id, token: focusTokenRef.current });
      }
    },
    [selectedDistrictId],
  );

  const handleSelectFromMap = useCallback(
    (id: number) => {
      const place = PLACE_BY_ID.get(id);
      if (place) openPlace(place, { fromMap: true });
    },
    [openPlace, PLACE_BY_ID],
  );

  const handlePickPlace = useCallback(
    (place: Place) => {
      setMobilePanel(null);
      openPlace(place);
    },
    [openPlace, PLACE_BY_ID],
  );

  const handleCloseCard = useCallback(() => {
    if (selectedId !== null) {
      setSelectedId(null);
      return;
    }
    if (districtCardOpen) {
      setDistrictCardOpen(false);
    }
  }, [districtCardOpen, selectedId]);

  const handleToggleFound = useCallback((id: number) => {
    setFound((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleToggleIndoorFound = useCallback((id: string) => {
    setIndoorFound((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleToggleFavorite = useCallback((id: number) => {
    setFavorites((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleCopyLink = useCallback(
    async (place: Place) => {
      const url = new URL(window.location.href);
      url.hash = `p=${place.id}`;
      const copied = await copyTextToClipboard(url.toString());
      showToast(copied ? t('linkCopied') : t('linkCopyFailed'));
    },
    [showToast, t],
  );

  const handleResetProgress = useCallback(() => {
    setFound(new Set<number>());
    setIndoorFound(new Set<string>());
    showToast(t('progressResetToast'));
  }, [showToast, t]);

  const handleMarkUnderPlayer = useCallback(
    (explicitX?: number, explicitY?: number, explicitFloorId?: string | null) => {
      const bridge = (window as Window & { chrome?: { webview?: { postMessage(v: string): void } } })
        .chrome?.webview;
      const markPlace = (place: Place) => {
        const now = Date.now();
        recentFoundRef.current.set(place.id, now + MANUAL_ABSORB_WINDOW_MS);
        const twin =
          place.cat === 'puzzle'
            ? CATALOG.find((other) => other !== place && isTwin(place, other))
            : null;
        if (twin) recentFoundRef.current.set(twin.id, now + MANUAL_ABSORB_WINDOW_MS);
        const nextTotal = found.size + 1 + (twin && !found.has(twin.id) ? 1 : 0);
        setFound((previous) => {
          const next = new Set(previous).add(place.id);
          if (twin) next.add(twin.id);
          return next;
        });
        const placeTitle = getPlaceTitle(place, lang);
        const distName = getDistrictText(place.district, lang).name;
        showToast({
          kind: 'found',
          label: t('foundLabel'),
          message: placeTitle,
          sub: `${distName} · ${formatCount(nextTotal)} / ${formatCount(TOTAL_PLACES)}`,
          icon: place.cat,
        });
        bridge?.postMessage(`status:${t('foundLabel')} · ${placeTitle}`);
      };

      // 1. Если открыта карточка ненайденной метки — отмечаем её.
      if (selectedPlace && !found.has(selectedPlace.id)) {
        markPlace(selectedPlace);
        return;
      }

      // 2. Иначе берём текущие координаты игрока от радара (или последний свежий снимок позиции).
      const savedPos = lastPlayerPosRef.current;
      const freshSaved = savedPos && Date.now() - savedPos.at <= 25000 ? savedPos : null;
      const px = typeof explicitX === 'number' && Number.isFinite(explicitX) ? explicitX : freshSaved?.x;
      const py = typeof explicitY === 'number' && Number.isFinite(explicitY) ? explicitY : freshSaved?.y;
      const floorId =
        typeof explicitX === 'number' && Number.isFinite(explicitX)
          ? (explicitFloorId ?? null)
          : (freshSaved?.floorId ?? null);

      if (px === undefined || py === undefined) {
        showToast(t('manualMarkNoPos'));
        return;
      }

      const floorInfo = floorId ? FLOOR_LOOKUP[floorId] : null;
      if (floorInfo?.location.kind === 'sewer') {
        const indoorHit = findManualIndoorMarkTarget(
          floorInfo.location.points,
          px,
          py,
          indoorFound,
          floorId,
        );
        if (indoorHit) {
          recentIndoorFoundRef.current.set(indoorHit.id, Date.now() + MANUAL_ABSORB_WINDOW_MS);
          setIndoorFound((previous) => new Set(previous).add(indoorHit.id));
          showToast({
            kind: 'found',
            label: t('foundIndoorLabel'),
            message: indoorHit.title,
            sub: floorInfo.location.name,
            icon: indoorHit.cat,
          });
          bridge?.postMessage(`status:${t('foundLabel')} · ${indoorHit.title}`);
          return;
        }
      }

      const hit = findManualMarkTarget(CATALOG, px, py, found, activeCategories, restrictDistrictId);
      if (hit) {
        markPlace(hit);
        return;
      }
      showToast(t('manualMarkNone'));
    },
    [activeCategories, found, indoorFound, lang, restrictDistrictId, selectedPlace, showToast, t],
  );

  markUnderPlayerRef.current = handleMarkUnderPlayer;

  // ── Фильтры ───────────────────────────────────────────────────────────────
  const toggleCategory = useCallback((key: CategoryKey) => {
    setActiveCategories((previous) => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const toggleGroup = useCallback((groupId: GroupId, enabled: boolean) => {
    setActiveCategories((previous) => {
      const next = new Set(previous);
      for (const category of CATEGORIES_BY_GROUP[groupId]) {
        if (enabled) next.add(category.key);
        else next.delete(category.key);
      }
      return next;
    });
  }, []);

  const setAllCategories = useCallback((enabled: boolean) => {
    setActiveCategories(enabled ? new Set<CategoryKey>(ALL_CATEGORY_KEYS) : new Set<CategoryKey>());
  }, []);

  // ── Поиск ─────────────────────────────────────────────────────────────────
  const handleSearchClear = useCallback(() => {
    setSearchQuery('');
  }, []);

  const focusDesktopSearch = useCallback(() => {
    setSidebarCollapsed(false);
    setSearchFocusToken((value) => value + 1);
  }, []);

  const focusSearch = useCallback(() => {
    if (!isDesktop) {
      setSearchQuery('');
      setSidebarTab('search');
      setSearchFocusToken((value) => value + 1);
      setMobilePanel('search');
    } else {
      focusDesktopSearch();
    }
  }, [focusDesktopSearch, isDesktop]);

  // ── Случайная находка ─────────────────────────────────────────────────────
  const handleRandomPlace = useCallback(() => {
    if (activeCategories.size === 0) {
      showToast(t('noActiveCatsToast'));
      return;
    }
    const candidates = CATALOG.filter(
      (place) =>
        activeCategories.has(place.cat) &&
        !found.has(place.id) &&
        (!restrictDistrictId || place.district === restrictDistrictId),
    );
    if (candidates.length === 0) {
      showToast(t('allFoundToast'));
      return;
    }
    const pool =
      candidates.length > 1 && selectedId !== null
        ? candidates.filter((place) => place.id !== selectedId)
        : candidates;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    setMobilePanel(null);
    openPlace(pick);
  }, [activeCategories, found, openPlace, restrictDistrictId, selectedId, showToast, t, CATALOG]);

  // ── Обзор города ──────────────────────────────────────────────────────────
  const handleHome = useCallback(() => {
    setSelectedId(null);
    setSelectedDistrictId(null);
    setOnlyDistrict(false);
    setResetRequest((value) => value + 1);
  }, []);

  mapActionsRef.current = {
    mark: () => handleMarkUnderPlayer(),
    search: focusSearch,
    random: handleRandomPlace,
    home: handleHome,
    zoomIn: () => mapApiRef.current?.zoomIn(),
    zoomOut: () => mapApiRef.current?.zoomOut(),
    help: () => setHelpOpen((open) => !open),
  };

  // ── Готовность карты и загрузочная занавеска ──────────────────────────────
  const handleMapReady = useCallback(() => {
    setMapReady(true);
    if (curtainTimerRef.current) window.clearTimeout(curtainTimerRef.current);
    curtainTimerRef.current = window.setTimeout(() => setCurtainGone(true), 640);
  }, []);

  const handleMapImageError = useCallback(() => {
    setMapImageError(true);
  }, []);

  // На телефоне карточка метки или района — нижний лист поверх карты. Пока он
  // открыт, делаем карту и нижнюю панель инертными, чтобы фокус и чтение
  // с экрана не проваливались в перекрытые метки.
  useEffect(() => {
    if (isDesktop || (!selectedPlace && !districtCardOpen)) return;
    const mapShell = document.querySelector<HTMLElement>('.map-shell');
    const dock = document.querySelector<HTMLElement>('.mobile-dock');
    mapShell?.setAttribute('inert', '');
    dock?.setAttribute('inert', '');
    return () => {
      mapShell?.removeAttribute('inert');
      dock?.removeAttribute('inert');
    };
  }, [isDesktop, selectedPlace, districtCardOpen]);

  // ── Deep links: #p=123 ────────────────────────────────────────────────────
  const deepLinkHandledRef = useRef(false);
  const initialHashRef = useRef<number | null>(
    typeof window !== 'undefined' ? parsePlaceHash(window.location.hash) : null,
  );

  useEffect(() => {
    if (!mapReady || deepLinkHandledRef.current) return;
    deepLinkHandledRef.current = true;
    const hashId = parsePlaceHash(window.location.hash);
    if (hashId === null) return;
    const place = PLACE_BY_ID.get(hashId);
    if (place) {
      openPlace(place);
    } else {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, [mapReady, openPlace, PLACE_BY_ID]);

  useEffect(() => {
    const current = window.location.hash;
    if (selectedId !== null) {
      const nextHash = `#p=${selectedId}`;
      if (current !== nextHash) {
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${window.location.search}${nextHash}`,
        );
      }
    } else if (parsePlaceHash(current) !== null) {
      // Ссылку из адресной строки при первом запуске обработает эффект deep link,
      // когда карта будет готова; не стираем её раньше времени.
      if (!deepLinkHandledRef.current && initialHashRef.current !== null) return;
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, [selectedId]);

  useEffect(() => {
    const handleHashChange = () => {
      const hashId = parsePlaceHash(window.location.hash);
      if (hashId === null) {
        if (window.location.hash === '' || window.location.hash === '#') setSelectedId(null);
        return;
      }
      const place = PLACE_BY_ID.get(hashId);
      if (place) {
        setMobilePanel(null);
        openPlace(place);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [openPlace, PLACE_BY_ID]);

  useEffect(() => {
    const sync = () => setHotkeys(loadHotkeys());
    window.addEventListener(HOTKEYS_EVENT, sync);
    return () => window.removeEventListener(HOTKEYS_EVENT, sync);
  }, []);

  // ── Горячие клавиши ───────────────────────────────────────────────────────
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      const isTyping =
        !!target &&
        (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable);
      const anyDialogOpen = !!document.querySelector('dialog[open]');
      const mapFocused = !!target?.closest?.('.atlas-map');

      if (event.key === 'Escape') {
        if (event.defaultPrevented || anyDialogOpen) return;
        if (selectedId !== null) setSelectedId(null);
        else if (districtCardOpen) setDistrictCardOpen(false);
        else if (selectedDistrictId !== null) clearDistrict();
        return;
      }
      const { key, code } = event;
      const modifier = event.ctrlKey || event.metaKey;

      // Ctrl+K / Cmd+K всегда открывает поиск, даже если фокус в поле ввода.
      if (modifier && code === 'KeyK') {
        if (anyDialogOpen) return;
        event.preventDefault();
        focusSearch();
        return;
      }
      if (isTyping || anyDialogOpen) return;

      const ignoreAlt = location.hostname === 'silvernia.invalid' && hotkeys.interact.vk === 0x12;

      if (matchesCombo(event, hotkeys.mark, { ignoreAlt })) {
        event.preventDefault();
        handleMarkUnderPlayer();
        return;
      }
      if (matchesCombo(event, hotkeys.search, { ignoreAlt })) {
        event.preventDefault();
        focusSearch();
        return;
      }
      if (matchesCombo(event, hotkeys.help, { ignoreAlt })) {
        event.preventDefault();
        setHelpOpen(true);
        return;
      }
      if (matchesCombo(event, hotkeys.random, { ignoreAlt })) {
        event.preventDefault();
        handleRandomPlace();
        return;
      }
      if (
        matchesCombo(event, hotkeys.home, { ignoreAlt }) ||
        (!event.ctrlKey && (!event.altKey || ignoreAlt) && key === 'Home')
      ) {
        event.preventDefault();
        handleHome();
        return;
      }
      if (matchesCombo(event, hotkeys.zoomIn, { ignoreAlt })) {
        const leafletHandles =
          mapFocused && !event.altKey && !event.ctrlKey && (event.code === 'Equal' || event.code === 'NumpadAdd');
        if (leafletHandles) return;
        event.preventDefault();
        mapApiRef.current?.zoomIn();
        return;
      }
      if (matchesCombo(event, hotkeys.zoomOut, { ignoreAlt })) {
        const leafletHandles =
          mapFocused && !event.altKey && !event.ctrlKey && (event.code === 'Minus' || event.code === 'NumpadSubtract');
        if (leafletHandles) return;
        event.preventDefault();
        mapApiRef.current?.zoomOut();
        return;
      }
      if (modifier || event.altKey) return;
      if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown') {
        if (mapFocused) return;
        event.preventDefault();
        const step = 220;
        if (key === 'ArrowLeft') mapApiRef.current?.panBy(-step, 0);
        else if (key === 'ArrowRight') mapApiRef.current?.panBy(step, 0);
        else if (key === 'ArrowUp') mapApiRef.current?.panBy(0, -step);
        else mapApiRef.current?.panBy(0, step);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    clearDistrict,
    districtCardOpen,
    focusSearch,
    handleCloseCard,
    handleHome,
    handleMarkUnderPlayer,
    handleRandomPlace,
    hotkeys,
    selectedDistrictId,
    selectedId,
  ]);

  // ── Мобильные панели ──────────────────────────────────────────────────────
  const openMobilePanel = useCallback(
    (panel: Exclude<MobilePanel, null>) => {
      setSearchQuery('');
      const nextTab: SidebarTab =
        panel === 'favorites'
          ? 'favorites'
          : panel === 'districts'
            ? 'districts'
            : panel === 'search'
              ? 'search'
              : 'categories';
      // Если карта была в режиме обзора районов (без выбранного района) и пользователь
      // нажал «Фильтры» на закрытой панели, сразу возвращаем все метки и открываем фильтры.
      if (panel === 'filters' && mobilePanel === null && sidebarTab === 'districts' && selectedDistrictId === null) {
        setSidebarTab('categories');
        return;
      }
      setSidebarTab(nextTab);
      if (panel === 'search') setSearchFocusToken((value) => value + 1);
      setMobilePanel(panel);
    },
    [mobilePanel, selectedDistrictId, sidebarTab],
  );

  const handleCloseMobilePanel = useCallback(() => {
    setMobilePanel(null);
    setSidebarTab((current) =>
      current === 'search' || current === 'favorites'
        ? selectedDistrictId
          ? 'districts'
          : 'categories'
        : current,
    );
  }, [selectedDistrictId]);

  const handleTabChange = useCallback((tab: SidebarTab) => {
    setSidebarTab(tab);
    setMobilePanel((current) => {
      if (current === null) return null;
      return tab === 'districts'
        ? 'districts'
        : tab === 'search'
          ? 'search'
          : tab === 'favorites'
            ? 'favorites'
            : 'filters';
    });
  }, []);

  // ── Пропсы реестра (общие для десктопной панели и мобильного листа) ───────
  const sidebarProps: SidebarContentProps = {
    variant: isDesktop ? 'desktop' : 'sheet',
    searchQuery,
    onSearchChange: setSearchQuery,
    onSearchClear: handleSearchClear,
    searchFocusToken,
    searchResults,
    searchLimit,
    onLoadMore: () => setSearchLimit((limit) => limit + SEARCH_STEP),
    tab: sidebarTab,
    onTabChange: handleTabChange,
    activeCategories,
    categoryCounts: CATEGORY_COUNTS,
    foundByCategory,
    found,
    indoorFound,
    favorites,
    favoritePlaces,
    selectedId,
    hideFound,
    onHideFoundChange: setHideFound,
    onToggleCategory: toggleCategory,
    onToggleGroup: toggleGroup,
    onSetAllCategories: setAllCategories,
    onPickPlace: handlePickPlace,
    onRemoveFavorite: handleToggleFavorite,
    visibleCount,
    totalCount: TOTAL_PLACES,
    districtStats,
    selectedDistrictId,
    onlyDistrict: onlyDistrict && selectedDistrictId !== null,
    onSelectDistrict: handleToggleDistrict,
    onClearDistrict: clearDistrict,
    onToggleOnlyDistrict: handleToggleOnlyDistrict,
    onCollapse: () => setSidebarCollapsed(true),
    onCloseSheet: handleCloseMobilePanel,
  };

  const showDistricts = sidebarTab === 'districts' || selectedDistrictId !== null;

  return (
    <div className="app">
      <TopBar
        foundCount={found.size}
        totalCount={TOTAL_PLACES}
        groupStats={groupStats}
        visibleCount={visibleCount}
        activeCategoriesCount={activeCategories.size}
        onResetProgress={handleResetProgress}
        onOpenHelp={() => setHelpOpen(true)}
        onOpenDownloads={() => setDownloadsOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onHome={handleHome}
      />

      {location.hostname === 'silvernia.invalid' && <DesktopBar />}
      <main className="workspace" aria-busy={!mapReady}>
        <h1 className="sr-only">
          {t('pageTitle')}
        </h1>
        <MapView
          places={CATALOG}
          placeById={PLACE_BY_ID}
          activeCategories={activeCategories}
          found={found}
          indoorFound={indoorFound}
          hideFound={hideFound}
          selectedId={selectedId}
          focusRequest={focusRequest}
          resetRequest={resetRequest}
          selectedDistrictId={selectedDistrictId}
          districtFocusRequest={districtFocusRequest}
          showDistricts={showDistricts}
          restrictDistrictId={restrictDistrictId}
          sidebarOpen={isDesktop && !sidebarCollapsed}
          detailOpen={selectedPlace !== null || (selectedDistrictId !== null && districtCardOpen)}
          apiRef={mapApiRef}
          onSelectPlace={handleSelectFromMap}
          onToggleIndoorFound={handleToggleIndoorFound}
          onSelectDistrict={handleSelectDistrictFromMap}
          onBackgroundClick={handleCloseCard}
          onRandomPlace={handleRandomPlace}
          onReady={handleMapReady}
          onImageError={handleMapImageError}
        />

        {isDesktop && !sidebarCollapsed && (
          <aside className="sidebar-dock" aria-label={t('reopenSidebar')}>
            <SidebarContent {...sidebarProps} variant="desktop" />
          </aside>
        )}

        {isDesktop && sidebarCollapsed && (
          <button
            type="button"
            className="sidebar-reopen"
            onClick={() => setSidebarCollapsed(false)}
            aria-label={t('reopenSidebar')}
            title={t('reopenSidebar')}
          >
            <PanelLeftOpen size={18} aria-hidden="true" />
            <span>{t('reopenSidebar')}</span>
            <span className="sidebar-reopen__count">{formatCount(visibleCount)}</span>
          </button>
        )}

        {mapImageError && (
          <div className="map-error" role="alert">
            <span>{t('mapLoadError')}</span>
            <button type="button" className="secondary-button" onClick={() => window.location.reload()}>
              <RefreshCw size={15} aria-hidden="true" />
              {t('refresh')}
            </button>
          </div>
        )}

        {!selectedDistrictId && showDistricts && !selectedPlace && (
          <div className="district-pill district-pill--browse">
            <button
              type="button"
              className="district-pill__main"
              onClick={() => openMobilePanel('districts')}
              title={t('districtBrowseMode')}
            >
              <span className="district-pill__name">{t('districtBrowseMode')}</span>
            </button>
            <button
              type="button"
              className="district-pill__clear"
              onClick={() => setSidebarTab('categories')}
              aria-label={t('districtResetTitle')}
              title={t('districtResetTitle')}
            >
              <X size={13} aria-hidden="true" />
            </button>
          </div>
        )}

        {selectedDistrictId && !selectedPlace && !districtCardOpen && (
          <div
            className="district-pill"
            style={{ '--dc': DISTRICT_BY_ID[selectedDistrictId].color } as CSSProperties}
          >
            <button
              type="button"
              className="district-pill__main"
              onClick={() => setDistrictCardOpen(true)}
              title={getDistrictText(selectedDistrictId, lang).name}
            >
              <span className="district-pill__roman">{getDistrictRoman(selectedDistrictId)}</span>
              <span className="district-pill__name">{getDistrictText(selectedDistrictId, lang).name}</span>
              <span className="district-pill__stat">
                {formatCount(districtStats[selectedDistrictId].found)}/{formatCount(districtStats[selectedDistrictId].total)}
              </span>
            </button>
            <button
              type="button"
              className="district-pill__clear"
              onClick={clearDistrict}
              aria-label={t('districtResetTitle')}
              title={t('districtResetTitle')}
            >
              <X size={13} aria-hidden="true" />
            </button>
          </div>
        )}

        {selectedPlace && (
          <DetailCard
            place={selectedPlace}
            categoryTotal={CATEGORY_COUNTS[selectedPlace.cat]}
            isFound={found.has(selectedPlace.id)}
            isFavorite={favorites.has(selectedPlace.id)}
            onClose={handleCloseCard}
            onToggleFound={() => handleToggleFound(selectedPlace.id)}
            onToggleFavorite={() => handleToggleFavorite(selectedPlace.id)}
            onCopyLink={() => {
              void handleCopyLink(selectedPlace);
            }}
            onSelectDistrict={(districtId) => handleToggleDistrict(districtId, false)}
          />
        )}

        {selectedDistrictId && !selectedPlace && districtCardOpen && (
          <DistrictCard
            districtId={selectedDistrictId}
            total={districtStats[selectedDistrictId].total}
            foundCount={districtStats[selectedDistrictId].found}
            indoorFound={indoorFound}
            onlyDistrict={onlyDistrict}
            onToggleOnlyDistrict={handleToggleOnlyDistrict}
            onCloseCard={() => setDistrictCardOpen(false)}
            onClearDistrict={clearDistrict}
            onOpenLocation={(locationId) => {
              setDistrictCardOpen(false);
              mapApiRef.current?.openLocation(locationId);
            }}
          />
        )}

        {!isDesktop && (
          <MobileDock
            panel={mobilePanel}
            activeTab={sidebarTab}
            showDistricts={showDistricts}
            activeCategoriesCount={activeCategories.size}
            selectedDistrictColor={selectedDistrictId ? DISTRICT_BY_ID[selectedDistrictId].color : null}
            onOpenPanel={openMobilePanel}
            onClosePanel={handleCloseMobilePanel}
            sidebar={sidebarProps}
            favoritesCount={favorites.size}
            districtSelected={selectedDistrictId !== null}
          />
        )}
      </main>

      <HelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      {location.hostname !== 'silvernia.invalid' && (
        <DownloadsDialog open={downloadsOpen} onClose={() => setDownloadsOpen(false)} />
      )}


      {!curtainGone && <LoadingCurtain leaving={mapReady} />}

      {(() => {
        const active = toast ?? lastToastRef.current;
        const isFoundToast = active?.kind === 'found';
        return (
          <div
            className={`toast ${isFoundToast ? 'toast--found' : ''} ${toast ? 'is-visible' : ''}`}
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            {isFoundToast ? (
              <>
                <span className="toast__badge" aria-hidden="true">
                  {active.icon ? (
                    <img
                      className="toast__icon"
                      src={assetUrl(`icons/${active.icon}.webp`)}
                      alt=""
                      width={26}
                      height={26}
                      draggable={false}
                    />
                  ) : null}
                  <span className="toast__check">
                    <Check size={10} strokeWidth={3.2} />
                  </span>
                </span>
                <span className="toast__body">
                  <span className="toast__meta">
                    <span className="toast__label">{active.label ?? t('foundLabel')}</span>
                    {active.sub && <span className="toast__sub">{active.sub}</span>}
                  </span>
                  <span className="toast__title">{active.message}</span>
                </span>
                {toast && <span key={toast.id} className="toast__timer" aria-hidden="true" />}
              </>
            ) : (
              <>
                <span className="toast__diamond" aria-hidden="true" />
                <span className="toast__text">{active?.message ?? ''}</span>
              </>
            )}
          </div>
        );
      })()}
    </div>
  );
}

function LoadingCurtain({ leaving }: { leaving: boolean }) {
  const { t } = useI18n();
  return (
    <div
      className={`loading-curtain ${leaving ? 'is-leaving' : ''}`}
      role="status"
      aria-live="polite"
      aria-hidden={leaving || undefined}
    >
      <img
        className="loading-curtain__backdrop"
        src={assetUrl('map/silvernia-blur.webp')}
        alt=""
        aria-hidden="true"
      />
      <div className="loading-curtain__inner">
        <SilverPalaceCrest size={76} className="loading-curtain__emblem" />
        <p className="loading-curtain__title">{t('appName')}</p>
        <p className="loading-curtain__game">{t('cartoucheTitle')}</p>
        <p className="loading-curtain__text">{t('loadingMap')}</p>
        <span className="loading-curtain__bar" aria-hidden="true" />
      </div>
    </div>
  );
}
