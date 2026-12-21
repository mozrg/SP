import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react';
import L, { markerClusterReady } from '../lib/leaflet';
import { Maximize2, Shuffle, ZoomIn, ZoomOut } from 'lucide-react';
import { CATEGORIES, type CategoryKey } from '../data/categories';
import { SilverBackdrop } from './SilverBackdrop';
import {
  DISTRICT_BY_ID,
  DISTRICTS,
  getDistrictRoman,
  type DistrictId,
} from '../data/districts';
import { formatCount, pluralRu, type Place } from '../lib/atlas';
import {
  cleanupSpiderOrigins,
  installTrueSpiderfy,
  SPIDER_ORIGIN_PANE,
} from '../lib/spider';
import {
  assetUrl,
  getCardWidth,
  getScaleBar,
  getSidebarWidth,
  MAX_ZOOM,
  MIN_ZOOM,
  MOBILE_BREAKPOINT,
  placeToLatLng,
  prefersReducedMotion,
  SELECT_ZOOM,
  SIDEBAR_OFFSET,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../lib/map';

export interface FocusRequest {
  placeId: number;
  token: number;
}

export interface DistrictFocusRequest {
  districtId: DistrictId;
  token: number;
}

/** Императивные команды карте для горячих клавиш. */
export interface MapApi {
  zoomIn: () => void;
  zoomOut: () => void;
  home: () => void;
  panBy: (dx: number, dy: number) => void;
}

interface MapViewProps {
  places: Place[];
  placeById: ReadonlyMap<number, Place>;
  activeCategories: ReadonlySet<CategoryKey>;
  found: ReadonlySet<number>;
  hideFound: boolean;
  selectedId: number | null;
  focusRequest: FocusRequest | null;
  resetRequest: number;
  selectedDistrictId: DistrictId | null;
  districtFocusRequest: DistrictFocusRequest | null;
  /** Показывать ли контуры всех районов (вкладка «Районы» или выбранный район). */
  showDistricts: boolean;
  /** Ограничить метки выбранным районом (переключатель «Только метки района»). */
  restrictDistrictId: DistrictId | null;
  /** Развёрнут ли реестр на десктопе. */
  sidebarOpen: boolean;
  /** Открыта ли карточка метки или района (сдвигает панель управления). */
  detailOpen: boolean;
  apiRef?: RefObject<MapApi | null>;
  onSelectPlace: (id: number) => void;
  onSelectDistrict: (id: DistrictId) => void;
  onBackgroundClick: () => void;
  onRandomPlace: () => void;
  onReady: () => void;
  onImageError: () => void;
}

interface AtlasMarker extends L.Marker {
  place: Place;
}

/**
 * Метка атласа. Наследуем L.Marker и пропускаем создание обработчика перетаскивания
 * (MarkerDrag), который Leaflet создаёт для каждой метки при добавлении на карту —
 * при зуме это сотни лишних объектов и лишняя нагрузка на GC.
 */
const AtlasMarkerClass = L.Marker.extend({
  _initInteraction(this: L.Marker) {
    const icon = (this as unknown as { _icon: HTMLElement | null })._icon;
    if (!this.options.interactive || !icon) return;
    L.DomUtil.addClass(icon, 'leaflet-interactive');
    this.addInteractiveTarget(icon);
  },
}) as unknown as new (latlng: L.LatLngExpression, options?: L.MarkerOptions) => AtlasMarker;

const MAP_BOUNDS = L.latLngBounds(L.latLng(0, 0), L.latLng(WORLD_HEIGHT, WORLD_WIDTH));
/** Визуальный центр города (без тёмных полей воды) — используется для обзора на телефонах. */
const CITY_CENTER = L.latLng((1 - 0.49) * WORLD_HEIGHT, WORLD_WIDTH * 0.52);

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&#39;';
    }
  });
}

/**
 * Категория кластера — у первого попавшегося потомка. Это O(1) вместо обхода
 * всех меток кластера при каждом зуме (обход тысяч детей был узким местом).
 */
function pickClusterCategory(cluster: L.MarkerCluster): CategoryKey {
  let node: unknown = cluster;
  for (let depth = 0; depth < 8 && node; depth += 1) {
    const current = node as {
      _markers?: AtlasMarker[];
      _childClusters?: unknown[];
      place?: Place;
    };
    if (current.place) return current.place.cat;
    if (current._markers && current._markers.length > 0) {
      return current._markers[0].place?.cat ?? 'chest';
    }
    node = current._childClusters?.[0];
  }
  return 'chest';
}

let markerPaletteInjected = false;

function hexToRgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.replace('#', ''), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function mixHex(from: string, to: string, amount: number): string {
  const a = hexToRgb(from);
  const b = hexToRgb(to);
  const mix = (index: number) => Math.round(a[index] + (b[index] - a[index]) * amount);
  return `rgb(${mix(0)} ${mix(1)} ${mix(2)})`;
}

/**
 * Цветовые правила меток и кластеров считаются один раз из палитры категорий
 * и кладутся в <style>: так в горячем пути зума нет CSS-переменных и color-mix()
 * на каждом из сотен значков.
 */
function ensureMarkerPalette(): void {
  if (markerPaletteInjected || typeof document === 'undefined') return;
  markerPaletteInjected = true;
  const rules: string[] = [];
  for (const category of CATEGORIES) {
    const key = category.key;
    const [r, g, b] = hexToRgb(category.color);
    const border = mixHex(category.color, '#eef2ff', 0.3);
    rules.push(`.sp-marker--${key}{border-color:${border}}`);
    rules.push(
      `.sp-marker--${key}:hover{box-shadow:0 4px 12px rgba(2,4,24,.6),0 0 0 1.5px rgba(5,8,28,.8),0 0 16px rgba(${r},${g},${b},.52)}`,
    );
    rules.push(
      `.sp-marker--${key}.is-selected{box-shadow:0 0 0 2.5px #fff4da,0 0 0 5.5px rgba(${r},${g},${b},.4),0 0 20px rgba(${r},${g},${b},.58),0 6px 14px rgba(2,4,22,.62)}`,
    );
    rules.push(`.sp-cluster--cat-${key}{border-color:${category.color}}`);
  }
  const style = document.createElement('style');
  style.dataset.atlasPalette = 'true';
  style.textContent = rules.join('\n');
  document.head.appendChild(style);
}

function createClusterIcon(cluster: L.MarkerCluster): L.DivIcon {
  const total = cluster.getChildCount();
  const categoryKey = pickClusterCategory(cluster);

  const mobile = typeof window !== 'undefined' && window.innerWidth < MOBILE_BREAKPOINT;
  const size = mobile
    ? total >= 1000
      ? 48
      : total >= 100
        ? 42
        : total >= 10
          ? 36
          : 30
    : total >= 1000
      ? 60
      : total >= 100
        ? 54
        : total >= 10
          ? 46
          : 40;
  const sizeClass = total >= 1000 ? ' sp-cluster--xl' : total >= 100 ? ' sp-cluster--lg' : '';
  const countLabel = formatCount(total);
  const label = `Скопление из ${countLabel} меток. Нажмите, чтобы приблизить.`;

  // Кластер — один DOM-узел: обёртка Leaflet одновременно является медальоном.
  const icon = L.divIcon({
    className: `sp-cluster-icon sp-cluster sp-cluster--cat-${categoryKey}${sizeClass}`,
    iconSize: L.point(size, size),
    iconAnchor: L.point(size / 2, size / 2),
    html: countLabel,
  });
  const baseCreate = icon.createIcon;
  icon.createIcon = (oldIcon?: HTMLElement) => {
    const element = baseCreate.call(icon, oldIcon) as HTMLElement;
    element.setAttribute('aria-label', label);
    return element;
  };
  return icon;
}

export function MapView({
  places,
  placeById,
  activeCategories,
  found,
  hideFound,
  selectedId,
  focusRequest,
  resetRequest,
  selectedDistrictId,
  districtFocusRequest,
  showDistricts,
  restrictDistrictId,
  sidebarOpen,
  detailOpen,
  apiRef,
  onSelectPlace,
  onSelectDistrict,
  onBackgroundClick,
  onRandomPlace,
  onReady,
  onImageError,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const clusterRef = useRef<L.MarkerClusterGroup | null>(null);
  const markersRef = useRef<Map<number, AtlasMarker>>(new Map());
  const shownRef = useRef<Set<number>>(new Set());
  const initializedRef = useRef(false);
  const selectedRef = useRef<number | null>(selectedId);
  const foundRef = useRef<ReadonlySet<number>>(found);
  const activeRef = useRef<ReadonlySet<CategoryKey>>(activeCategories);
  const hideFoundRef = useRef(hideFound);
  const sidebarOpenRef = useRef(sidebarOpen);
  const prevSelectedRef = useRef<number | null>(null);
  const fitZoomRef = useRef(MIN_ZOOM);
  const pendingFitRef = useRef(false);
  /** Отмена отложенного «раскрытия» выбранной метки, если пользователь сам сдвинул карту. */
  const pendingRevealRef = useRef<(() => void) | null>(null);
  const showDistrictsRef = useRef(showDistricts);
  const selectedDistrictRef = useRef<DistrictId | null>(selectedDistrictId);
  const districtLayersRef = useRef<Map<DistrictId, L.Polygon>>(new Map());
  const districtLabelsRef = useRef<Map<DistrictId, L.Marker>>(new Map());
  const districtGroupRef = useRef<L.LayerGroup | null>(null);
  const districtLabelsGroupRef = useRef<L.LayerGroup | null>(null);
  const districtMaskRef = useRef<L.Polygon | null>(null);

  const readyRef = useRef({ preview: false, markers: false, notified: false });
  const callbacksRef = useRef({
    onSelectPlace,
    onSelectDistrict,
    onBackgroundClick,
    onRandomPlace,
    onReady,
    onImageError,
  });

  const [view, setView] = useState({ zoom: MIN_ZOOM, fitZoom: MIN_ZOOM });
  const [libReady, setLibReady] = useState(false);

  // Ждём загрузки UMD-плагина кластеризации (см. src/lib/leaflet.ts).
  useEffect(() => {
    ensureMarkerPalette();
    let cancelled = false;
    markerClusterReady
      .then(() => {
        if (!cancelled) setLibReady(true);
      })
      .catch(() => {
        if (!cancelled) setLibReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Актуальные колбэки и «зеркала» состояния для императивного Leaflet-слоя.
  useLayoutEffect(() => {
    callbacksRef.current = {
      onSelectPlace,
      onSelectDistrict,
      onBackgroundClick,
      onRandomPlace,
      onReady,
      onImageError,
    };
  }, [
    onSelectPlace,
    onSelectDistrict,
    onBackgroundClick,
    onRandomPlace,
    onReady,
    onImageError,
  ]);

  useLayoutEffect(() => {
    selectedRef.current = selectedId;
    foundRef.current = found;
    activeRef.current = activeCategories;
    hideFoundRef.current = hideFound;
    sidebarOpenRef.current = sidebarOpen;
    showDistrictsRef.current = showDistricts;
    selectedDistrictRef.current = selectedDistrictId;
  }, [
    selectedId,
    found,
    activeCategories,
    hideFound,
    sidebarOpen,
    showDistricts,
    selectedDistrictId,
  ]);

  const settleReady = useCallback((part: 'preview' | 'markers') => {
    readyRef.current[part] = true;
    if (readyRef.current.preview && readyRef.current.markers && !readyRef.current.notified) {
      readyRef.current.notified = true;
      callbacksRef.current.onReady();
    }
  }, []);

  const syncMarker = useCallback((marker: AtlasMarker) => {
    const element = marker.getElement();
    if (!element) return;
    const id = marker.place.id;
    const isFound = foundRef.current.has(id);
    const isSelected = selectedRef.current === id;

    element.classList.toggle('is-found', isFound);
    element.classList.toggle('is-selected', isSelected);
    if (isFound) element.setAttribute('aria-label', `${marker.place.title}, найдено`);
    else element.removeAttribute('aria-label');

    const offset = isSelected ? 5000 : 0;
    if ((marker.options.zIndexOffset ?? 0) !== offset) marker.setZIndexOffset(offset);
  }, []);

  const syncMarkerOnAdd = useCallback(
    (marker: AtlasMarker) => {
      const id = marker.place.id;
      // Обычная метка не требует ни одной DOM-операции: классы и aria-метки
      // выставляются только для найденных и выбранной.
      if (!foundRef.current.has(id) && selectedRef.current !== id) return;
      syncMarker(marker);
    },
    [syncMarker],
  );

  // Стили и видимость контуров районов: общий контур, выбранный район и «прожектор».
  const applyDistrictStyles = useCallback(() => {
    const map = mapRef.current;
    const group = districtGroupRef.current;
    const labelsGroup = districtLabelsGroupRef.current;
    const polygons = districtLayersRef.current;
    const labels = districtLabelsRef.current;
    if (!map || !group || !labelsGroup) return;

    const selected = selectedDistrictRef.current;
    const visible = showDistrictsRef.current || selected !== null;

    if (!visible) {
      if (map.hasLayer(group)) map.removeLayer(group);
      if (map.hasLayer(labelsGroup)) map.removeLayer(labelsGroup);
      if (districtMaskRef.current && map.hasLayer(districtMaskRef.current)) {
        map.removeLayer(districtMaskRef.current);
      }
      districtMaskRef.current = null;
      return;
    }

    if (!map.hasLayer(group)) group.addTo(map);
    if (!map.hasLayer(labelsGroup)) labelsGroup.addTo(map);

    for (const [id, polygon] of polygons) {
      const district = DISTRICT_BY_ID[id];
      const isSelected = selected === id;
      const dimmed = selected !== null && !isSelected;
      const style: L.PathOptions =
        selected === null
          ? {
              color: district.color,
              weight: 1.8,
              opacity: 0.92,
              fillColor: district.color,
              fillOpacity: 0.15,
              dashArray: '6 7',
            }
          : isSelected
            ? {
                color: '#ffe8bd',
                weight: 2.6,
                opacity: 1,
                fillColor: district.color,
                fillOpacity: 0.2,
                dashArray: undefined,
              }
            : {
                color: district.color,
                weight: 1,
                opacity: 0.3,
                fillColor: district.color,
                fillOpacity: 0.03,
                dashArray: '3 7',
              };
      polygon.setStyle(style);
      const element = polygon.getElement();
      if (element) {
        element.classList.toggle('is-selected', isSelected);
        element.classList.toggle('is-dimmed', dimmed);
      }
      if (isSelected) polygon.bringToFront();

      const label = labels.get(id);
      if (label) {
        const nextPane = isSelected ? 'districtActiveLabelsPane' : 'districtLabelsPane';
        if (label.options.pane !== nextPane) {
          const inGroup = labelsGroup.hasLayer(label);
          if (inGroup) labelsGroup.removeLayer(label);
          label.options.pane = nextPane;
          if (inGroup) labelsGroup.addLayer(label);
        }
        const labelElement = label.getElement();
        if (labelElement) {
          labelElement.classList.toggle('is-selected', isSelected);
          labelElement.classList.toggle('is-dimmed', dimmed);
          labelElement.setAttribute(
            'aria-label',
            `${district.name}, район города${isSelected ? ', выбран' : ''}. Нажмите, чтобы открыть.`,
          );
        }
        label.setZIndexOffset(isSelected ? 900 : 0);
      }
    }

    if (districtMaskRef.current && map.hasLayer(districtMaskRef.current)) {
      map.removeLayer(districtMaskRef.current);
    }
    districtMaskRef.current = null;

    if (selected) {
      const district = DISTRICT_BY_ID[selected];
      const outer: L.LatLngExpression[] = [
        L.latLng(1500, -420),
        L.latLng(1500, 1980),
        L.latLng(-420, 1980),
        L.latLng(-420, -420),
      ];
      const hole = district.polygon.map(([fx, fy]) => L.latLng(placeToLatLng({ fx, fy })));
      const mask = L.polygon([outer, hole], {
        pane: 'districtMaskPane',
        stroke: false,
        fillColor: '#03051a',
        fillOpacity: 0.5,
        interactive: false,
      } as L.PolylineOptions);
      mask.addTo(map);
      districtMaskRef.current = mask;
    }
  }, []);

  const cancelPendingReveal = useCallback(() => {
    pendingRevealRef.current?.();
  }, []);

  const fitView = useCallback((animate: boolean) => {
    const map = mapRef.current;
    if (!map) return;
    cancelPendingReveal();

    const mobile = window.innerWidth < MOBILE_BREAKPOINT;
    const reduced = prefersReducedMotion();
    const shouldAnimate = animate && !reduced;

    if (mobile) {
      // На телефоне центрируемся по самому городу и оставляем место под нижнюю
      // панель инструментов: так весь город и его кластеры помещаются в кадр.
      const size = map.getSize();
      const dockReserve = 84;
      const usableHeight = Math.max(140, size.y - dockReserve);
      const fitScale = Math.min((size.x - 16) / WORLD_WIDTH, usableHeight / WORLD_HEIGHT);
      const targetZoom = Math.min(
        MAX_ZOOM,
        Math.max(MIN_ZOOM, Math.round(Math.log2(Math.max(0.05, fitScale)) / 0.25) * 0.25),
      );
      const offsetY = -dockReserve / 2;
      const cityPoint = map.project(CITY_CENTER, targetZoom);
      const targetCenter = map.unproject(cityPoint.subtract(L.point(0, offsetY)), targetZoom);
      fitZoomRef.current = targetZoom;
      pendingFitRef.current = false;
      if (shouldAnimate) {
        map.flyTo(targetCenter, targetZoom, { duration: 0.55, easeLinearity: 0.3 });
      } else {
        map.setView(targetCenter, targetZoom, { animate: false });
        setView({ zoom: map.getZoom(), fitZoom: targetZoom });
      }
      return;
    }

    const sidebarVisible = sidebarOpenRef.current;
    const padLeft = sidebarVisible ? SIDEBAR_OFFSET + getSidebarWidth() + 16 : 16;
    const pad = 14;

    const options: L.FitBoundsOptions = {
      paddingTopLeft: L.point(padLeft, pad),
      paddingBottomRight: L.point(16, pad),
      animate: shouldAnimate,
      duration: 0.55,
    };

    pendingFitRef.current = shouldAnimate;
    map.fitBounds(MAP_BOUNDS, options);
    if (!shouldAnimate) {
      fitZoomRef.current = map.getZoom();
      pendingFitRef.current = false;
      setView({ zoom: map.getZoom(), fitZoom: fitZoomRef.current });
    }
  }, [cancelPendingReveal]);

  // ── 1. Инициализация карты, подложки и кластеров ──────────────────────────
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !libReady) return;

    let disposed = false;
    readyRef.current = { preview: false, markers: false, notified: false };
    initializedRef.current = false;
    markersRef.current = new Map();
    shownRef.current = new Set();
    prevSelectedRef.current = null;

    const map = L.map(container, {
      crs: L.CRS.Simple,
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      zoomSnap: 0.25,
      zoomDelta: 0.5,
      wheelPxPerZoomLevel: 110,
      wheelDebounceTime: 30,
      zoomControl: false,
      attributionControl: false,
      doubleClickZoom: true,
      boxZoom: false,
      keyboard: true,
      keyboardPanDelta: 150,
      inertia: true,
      fadeAnimation: true,
      zoomAnimation: true,
      touchZoom: true,
      preferCanvas: false,
    });

    mapRef.current = map;
    const createPane = (name: string, zIndex: number) => {
      const pane = map.createPane(name);
      pane.style.zIndex = String(zIndex);
      return pane;
    };
    createPane('mapBasePane', 150);
    createPane('mapFramePane', 300);
    createPane('districtsPane', 450);
    createPane('districtMaskPane', 455);
    // В обзоре подписи районов лежат под метками: метки приглушены, а клики по
    // скоплениям не перекрываются плашками. Подпись выбранного района
    // переносится в верхнюю панель (610) и рисуется поверх меток.
    createPane('districtLabelsPane', 590);
    createPane('districtActiveLabelsPane', 610);
    createPane(SPIDER_ORIGIN_PANE, 640);

    map.setView(L.latLng(WORLD_HEIGHT / 2, WORLD_WIDTH / 2), -0.5, { animate: false });
    fitView(false);

    // Быстрое превью лежит под тайлами: мгновенно показывает карту при загрузке
    // и закрывает возможные щели между тайлами во время зума.
    const preview = L.imageOverlay(assetUrl('map/silvernia-1536.webp'), MAP_BOUNDS, {
      pane: 'mapBasePane',
      className: 'atlas-map__preview',
      interactive: false,
      alt: 'Карта Сильвернии',
      zIndex: 1,
    });
    preview.addTo(map);

    let previewSettled = false;
    const settlePreview = (ok: boolean) => {
      if (disposed || previewSettled) return;
      previewSettled = true;
      if (!ok) callbacksRef.current.onImageError();
      settleReady('preview');
    };
    preview.once('load', () => settlePreview(true));
    preview.once('error', () => settlePreview(false));

    // Подложка нарезана на тайлы 512×512 (уровни 0–2). В отличие от одной
    // картинки 6144×4096, браузер растеризует и анимирует только видимые
    // тайлы, поэтому зум и панорамирование остаются плавными.
    const tiles = L.tileLayer(assetUrl('map/tiles/{z}/{x}/{y}.webp'), {
      tileSize: 512,
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      minNativeZoom: 0,
      maxNativeZoom: 2,
      bounds: MAP_BOUNDS,
      updateWhenZooming: false,
      updateWhenIdle: false,
      keepBuffer: 2,
      className: 'atlas-tile',
    });
    tiles.addTo(map);

    // Тонкая серебряно-золотая рама вокруг листа карты (векторная, не грузит растр).
    L.rectangle(MAP_BOUNDS, {
      pane: 'mapFramePane',
      className: 'map-frame map-frame--halo',
      interactive: false,
      fill: false,
      color: '#02040f',
      weight: 26,
      opacity: 0.22,
    }).addTo(map);
    L.rectangle(MAP_BOUNDS, {
      pane: 'mapFramePane',
      className: 'map-frame map-frame--dark',
      interactive: false,
      fill: false,
      color: '#070b24',
      weight: 9,
      opacity: 0.94,
    }).addTo(map);
    L.rectangle(MAP_BOUNDS, {
      pane: 'mapFramePane',
      className: 'map-frame map-frame--gold',
      interactive: false,
      fill: false,
      color: '#f0d6a4',
      weight: 1.8,
      opacity: 0.72,
    }).addTo(map);

    const mobileInit = window.innerWidth < MOBILE_BREAKPOINT;
    // Раскрытие скопления: ровный веер по реальным направлениям + пунктирные
    // ножки к точкам настоящего положения меток (см. src/lib/spider.ts).
    installTrueSpiderfy();
    const clusterGroup = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: (zoom) =>
        mobileInit
          ? zoom >= 2
            ? 44
            : zoom >= 1
              ? 64
              : 72
          : zoom >= 2
            ? 84
            : zoom >= 1
              ? 100
              : 64,
      // Кластеры остаются и на максимальном зуме: тесные метки собираются в
      // аккуратные группы, а по клику раскрываются «веером» (spiderfy).
      spiderfyOnMaxZoom: true,
      spiderfyDistanceMultiplier: 1.35,
      spiderLegPolylineOptions: {
        weight: 1.5,
        color: '#ffe9bf',
        opacity: 0.82,
        className: 'spider-leg',
      },
      zoomToBoundsOnClick: true,
      removeOutsideVisibleBounds: true,
      // Анимация кластеров в leaflet.markercluster синхронно перестраивает
      // сотни DOM-узлов и блокирует панорамирование до конца «зум-анимации».
      // Карта уже анимируется средствами Leaflet, поэтому кластеры обновляем
      // сразу по завершении зума — без задержек и лишних слоёв.
      animate: false,
      animateAddingMarkers: false,
      chunkedLoading: false,
      iconCreateFunction: createClusterIcon,
    });
    clusterRef.current = clusterGroup;
    clusterGroup.addTo(map);

    // Контуры районов, их подписи и «прожектор» для выбранного квартала.
    const districtGroup = L.layerGroup();
    const districtLabelsGroup = L.layerGroup();
    const districtPolygons = new Map<DistrictId, L.Polygon>();
    const districtLabels = new Map<DistrictId, L.Marker>();

    for (const district of DISTRICTS) {
      const polygon = L.polygon(
        district.polygon.map(([fx, fy]) => L.latLng(placeToLatLng({ fx, fy }))),
        {
          pane: 'districtsPane',
          className: 'district-shape',
          color: district.color,
          weight: 1.5,
          opacity: 0.82,
          fillColor: district.color,
          fillOpacity: 0.09,
          interactive: true,
          bubblingMouseEvents: false,
        } as L.PolylineOptions,
      );
      polygon.on('click', () => callbacksRef.current.onSelectDistrict(district.id));
      polygon.addTo(districtGroup);
      districtPolygons.set(district.id, polygon);

      const label = L.marker(placeToLatLng({ fx: district.label[0], fy: district.label[1] }), {
        pane: 'districtLabelsPane',
        icon: L.divIcon({
          className: `district-label-icon district-label-icon--${district.id}`,
          html: `<span class="district-tag" style="--dc:${district.color}"><span class="district-tag__num">${getDistrictRoman(district.id)}</span><span class="district-tag__text">${escapeHtml(district.shortName)}</span></span>`,
          iconSize: L.point(10, 10),
          iconAnchor: L.point(5, 5),
        }),
        keyboard: true,
        title: district.name,
        alt: district.name,
        riseOnHover: true,
        bubblingMouseEvents: false,
      });
      label.on('click', () => callbacksRef.current.onSelectDistrict(district.id));
      label.on('add', () => {
        const element = label.getElement();
        if (!element) return;
        element.classList.add('district-label-icon');
        element.setAttribute('aria-label', `${district.name}, район города. Нажмите, чтобы открыть.`);
      });
      label.addTo(districtLabelsGroup);
      districtLabels.set(district.id, label);
    }

    districtLayersRef.current = districtPolygons;
    districtLabelsRef.current = districtLabels;
    districtGroupRef.current = districtGroup;
    districtLabelsGroupRef.current = districtLabelsGroup;
    districtMaskRef.current = null;
    applyDistrictStyles();

    const emitView = () => {
      if (disposed) return;
      if (pendingFitRef.current) {
        pendingFitRef.current = false;
        fitZoomRef.current = map.getZoom();
      }
      const zoom = map.getZoom();
      const fitZoom = fitZoomRef.current;
      setView((previous) =>
        previous.zoom === zoom && previous.fitZoom === fitZoom ? previous : { zoom, fitZoom },
      );
    };

    const handleZoomEnd = () => {
      emitView();
    };
    // Мягкие границы: не даём увести город за пределы экрана, но разрешаем
    // центрировать обзор с учётом реестра слева и карточки справа.
    const centerBounds = MAP_BOUNDS.pad(0.45);
    const clampCenter = () => {
      if (disposed) return;
      const center = map.getCenter();
      const lat = Math.min(centerBounds.getNorth(), Math.max(centerBounds.getSouth(), center.lat));
      const lng = Math.min(centerBounds.getEast(), Math.max(centerBounds.getWest(), center.lng));
      if (Math.abs(lat - center.lat) > 0.5 || Math.abs(lng - center.lng) > 0.5) {
        map.panTo(L.latLng(lat, lng), { animate: !prefersReducedMotion(), duration: 0.3 });
      }
    };
    const handleMoveEnd = () => {
      clampCenter();
      emitView();
    };
    const handleMapClick = () => {
      callbacksRef.current.onBackgroundClick();
    };
    // Leaflet игнорирует нажатие мыши, пока на панели висит класс leaflet-zoom-anim
    // (анимация зума ~0.16 с), и отбрасывает новые колесики, пришедшие во время
    // анимации. Если пользователь уже тянет карту или крутит колесо — мгновенно
    // доводим текущий зум до конечного состояния, чтобы жест сработал сразу.
    const finishActiveZoom = () => {
      const mapPane = map.getPane('mapPane');
      if (!mapPane?.classList.contains('leaflet-zoom-anim')) return;
      (map as unknown as { _onZoomTransitionEnd?: () => void })._onZoomTransitionEnd?.();
    };
    const handleContainerKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const target = event.target as HTMLElement | null;
      if (target && target.classList.contains('sp-cluster-icon')) {
        event.preventDefault();
        target.click();
      }
    };

    const handleUnspiderfied = () => {
      cleanupSpiderOrigins(clusterGroup);
    };

    map.on('zoomend', handleZoomEnd);
    map.on('moveend', handleMoveEnd);
    map.on('click', handleMapClick);
    clusterGroup.on('unspiderfied', handleUnspiderfied);
    container.addEventListener('keydown', handleContainerKeyDown);
    container.addEventListener('pointerdown', finishActiveZoom, true);
    container.addEventListener('mousedown', finishActiveZoom, true);
    container.addEventListener('touchstart', finishActiveZoom, { capture: true, passive: true });
    container.addEventListener('wheel', finishActiveZoom, { capture: true, passive: true });

    emitView();

    return () => {
      disposed = true;
      pendingRevealRef.current?.();
      pendingRevealRef.current = null;
      container.removeEventListener('keydown', handleContainerKeyDown);
      container.removeEventListener('pointerdown', finishActiveZoom, true);
      container.removeEventListener('mousedown', finishActiveZoom, true);
      container.removeEventListener('touchstart', finishActiveZoom, true);
      container.removeEventListener('wheel', finishActiveZoom, true);
      clusterGroup.off('unspiderfied', handleUnspiderfied);
      cleanupSpiderOrigins(clusterGroup);
      map.off('zoomend', handleZoomEnd);
      map.off('moveend', handleMoveEnd);
      map.off('click', handleMapClick);
      map.remove();
      mapRef.current = null;
      clusterRef.current = null;
      markersRef.current = new Map();
      shownRef.current = new Set();
      initializedRef.current = false;
      pendingFitRef.current = false;
      districtLayersRef.current = new Map();
      districtLabelsRef.current = new Map();
      districtGroupRef.current = null;
      districtLabelsGroupRef.current = null;
      districtMaskRef.current = null;
    };
  }, [applyDistrictStyles, fitView, libReady, settleReady]);

  // ── 2. Создание меток и первичное заполнение карты ────────────────────────
  useEffect(() => {
    const group = clusterRef.current;
    if (!group || !mapRef.current || !libReady) return;

    const markers = new Map<number, AtlasMarker>();

    const createMarker = (place: Place): AtlasMarker => {
      const category = place.category;
      const size = category.markerSize;
      // Сама метка — это обёртка Leaflet: медальон, иконка категории и (у мест)
      // подпись. Без лишних вложенных span'ов и DOM-узла галочки — она рисуется
      // псевдоэлементом ::after, поэтому на зуме создаётся вдвое меньше узлов.
      const imageSize = Math.round(size * 0.64);
      const iconHtml = `
        <img class="sp-marker__img" src="${assetUrl(`icons/${category.key}.webp`)}" alt="" width="${imageSize}" height="${imageSize}" draggable="false" />
        ${
          category.key === 'landmark'
            ? `<span class="sp-marker__label">${escapeHtml(place.title)}</span>`
            : ''
        }
      `;

      const icon = L.divIcon({
        className: `sp-marker sp-marker--${category.key}`,
        html: iconHtml,
        iconSize: L.point(size, size),
        iconAnchor: L.point(size / 2, size / 2),
        tooltipAnchor: L.point(0, -(size / 2) + 2),
      });

      const marker = new AtlasMarkerClass(placeToLatLng(place), {
        icon,
        keyboard: true,
        title: place.title,
        alt: place.title,
        bubblingMouseEvents: false,
        zIndexOffset: 0,
      });
      marker.place = place;

      if (category.key !== 'landmark') {
        marker.bindTooltip(escapeHtml(place.title), {
          direction: 'auto',
          offset: L.point(0, 0),
          opacity: 1,
          className: 'atlas-tooltip',
        });
      }

      marker.on('click', () => callbacksRef.current.onSelectPlace(place.id));
      marker.on('add', () => syncMarkerOnAdd(marker));
      return marker;
    };

    for (const place of places) markers.set(place.id, createMarker(place));
    markersRef.current = markers;

    const initialActive = activeRef.current;
    const initialFound = foundRef.current;
    const initialHideFound = hideFoundRef.current;
    const initial: AtlasMarker[] = [];
    shownRef.current = new Set();

    for (const marker of markers.values()) {
      const id = marker.place.id;
      const show = initialActive.has(marker.place.cat) && !(initialHideFound && initialFound.has(id));
      if (show) {
        shownRef.current.add(id);
        initial.push(marker);
      }
    }

    group.addLayers(initial);
    initializedRef.current = true;

    applyDistrictStyles();
    settleReady('markers');
  }, [applyDistrictStyles, places, libReady, settleReady, syncMarkerOnAdd]);

  // ── 3. Синхронизация фильтров, найденного и скрытия найденных ─────────────
  useEffect(() => {
    const group = clusterRef.current;
    if (!group || !initializedRef.current) return;

    const toAdd: AtlasMarker[] = [];
    const toRemove: AtlasMarker[] = [];

    for (const marker of markersRef.current.values()) {
      const id = marker.place.id;
      const shouldShow =
        activeCategories.has(marker.place.cat) &&
        (!restrictDistrictId || marker.place.district === restrictDistrictId) &&
        !(hideFound && found.has(id));
      const isShown = shownRef.current.has(id);

      if (shouldShow && !isShown) {
        shownRef.current.add(id);
        toAdd.push(marker);
      } else if (!shouldShow && isShown) {
        shownRef.current.delete(id);
        toRemove.push(marker);
      }
    }

    if (toRemove.length > 0) group.removeLayers(toRemove);
    if (toAdd.length > 0) group.addLayers(toAdd);

    for (const marker of markersRef.current.values()) syncMarker(marker);
  }, [activeCategories, found, hideFound, restrictDistrictId, syncMarker]);

  // ── 3b. Контуры и подписи районов ─────────────────────────────────────────
  useEffect(() => {
    if (!libReady) return;
    applyDistrictStyles();
  }, [applyDistrictStyles, libReady, showDistricts, selectedDistrictId]);

  // ── 4. Подсветка выбранной метки ──────────────────────────────────────────
  useEffect(() => {
    const previous = prevSelectedRef.current;
    if (previous === selectedId) return;
    prevSelectedRef.current = selectedId;

    if (previous !== null) {
      const marker = markersRef.current.get(previous);
      if (marker) syncMarker(marker);
    }
    if (selectedId !== null) {
      const marker = markersRef.current.get(selectedId);
      if (marker) syncMarker(marker);
    }
  }, [selectedId, syncMarker]);

  // ── 5. Перелёт к выбранной метке из поиска, избранного или «Случайной находки»
  useEffect(() => {
    if (!focusRequest) return;
    const map = mapRef.current;
    const container = containerRef.current;
    const group = clusterRef.current;
    if (!map || !container) return;
    const place = placeById.get(focusRequest.placeId);
    if (!place) return;

    cancelPendingReveal();
    pendingFitRef.current = false;

    const marker = markersRef.current.get(place.id);
    const size = map.getSize();
    const mobile = window.innerWidth < MOBILE_BREAKPOINT;
    let shiftX = 0;
    let shiftY = 0;

    if (mobile) {
      // На телефоне карточка открывается снизу — поднимаем метку в верхнюю половину карты.
      shiftY = -Math.round(size.y * 0.2);
    } else if (!sidebarOpenRef.current) {
      // Реестр свёрнут: освобождаем место под карточку справа.
      shiftX = -Math.round((getCardWidth() + 16) / 2);
    }

    const targetZoom = Math.min(MAX_ZOOM, Math.max(map.getZoom(), SELECT_ZOOM));
    const point = map.project(L.latLng(placeToLatLng(place)), targetZoom);
    const center = map.unproject(point.subtract(L.point(shiftX, shiftY)), targetZoom);

    // Если выбранная метка оказалась в плотной группе, на максимальном зуме
    // раскрываем её «веером» и мягко центрируем в свободной области экрана.
    const reveal = () => {
      if (!group || !marker || !group.hasLayer(marker)) return;
      if (map.hasLayer(marker)) {
        syncMarker(marker);
        return;
      }
      group.zoomToShowLayer(marker, () => {
        syncMarker(marker);
        if (prefersReducedMotion()) return;
        const zoom = map.getZoom();
        const markerPoint = map.project(marker.getLatLng(), zoom);
        const wantedCenter = markerPoint.subtract(L.point(shiftX, shiftY));
        const currentCenter = map.project(map.getCenter(), zoom);
        if (currentCenter.distanceTo(wantedCenter) > 26) {
          map.panTo(map.unproject(wantedCenter, zoom), {
            animate: true,
            duration: 0.35,
            easeLinearity: 0.3,
          });
        }
      });
    };

    const currentCenterPoint = map.project(map.getCenter(), targetZoom);
    const wantedCenterPoint = map.project(center, targetZoom);
    const alreadyThere =
      Math.abs(map.getZoom() - targetZoom) < 0.01 && currentCenterPoint.distanceTo(wantedCenterPoint) < 3;

    if (alreadyThere) {
      reveal();
      return;
    }

    if (prefersReducedMotion()) {
      map.setView(center, targetZoom, { animate: false });
      reveal();
      return;
    }

    // После перелёта раскрываем метку, если она всё ещё в кластере. Если
    // пользователь сам коснётся карты или нажмёт кнопку управления — отменяем.
    let active = true;
    const detach = () => {
      map.off('moveend', handleMoveEnd);
      container.removeEventListener('pointerdown', cancel);
      container.removeEventListener('wheel', cancel);
      if (pendingRevealRef.current === cancel) pendingRevealRef.current = null;
    };
    const cancel = () => {
      if (!active) return;
      active = false;
      detach();
    };
    const handleMoveEnd = () => {
      if (!active) return;
      active = false;
      detach();
      reveal();
    };

    pendingRevealRef.current = cancel;
    map.once('moveend', handleMoveEnd);
    container.addEventListener('pointerdown', cancel);
    container.addEventListener('wheel', cancel, { passive: true });
    map.flyTo(center, targetZoom, { duration: 0.85, easeLinearity: 0.22 });
  }, [cancelPendingReveal, focusRequest, placeById, syncMarker]);

  // ── 5b. Перелёт к выбранному району с учётом открытых панелей ─────────────
  useEffect(() => {
    if (!districtFocusRequest) return;
    const map = mapRef.current;
    if (!map) return;
    const district = DISTRICT_BY_ID[districtFocusRequest.districtId];
    if (!district) return;

    cancelPendingReveal();
    pendingFitRef.current = false;

    const bounds = L.latLngBounds(
      district.polygon.map(([fx, fy]) => L.latLng(placeToLatLng({ fx, fy }))),
    );
    const size = map.getSize();
    const mobile = window.innerWidth < MOBILE_BREAKPOINT;
    let padLeft: number;
    let padTop: number;
    let padRight: number;
    let padBottom: number;

    if (mobile) {
      // Нижний лист уже отрисован в DOM: оставляем под него ровно столько места,
      // сколько он занимает, чтобы контур района и подпись были видны над карточкой.
      const card = document.querySelector<HTMLElement>('.district-card');
      const cardHeight = card?.offsetHeight ?? 280;
      padLeft = 14;
      padRight = 14;
      padTop = 14;
      padBottom = Math.min(size.y - 168, cardHeight + 24);
    } else {
      padLeft = sidebarOpenRef.current ? SIDEBAR_OFFSET + getSidebarWidth() + 16 : 18;
      padRight = getCardWidth() + 12 + 24;
      padTop = 18;
      padBottom = 18;
    }

    const reduced = prefersReducedMotion();
    map.fitBounds(bounds, {
      paddingTopLeft: L.point(padLeft, padTop),
      paddingBottomRight: L.point(padRight, padBottom),
      maxZoom: 1.5,
      animate: !reduced,
      duration: 0.65,
    });
  }, [cancelPendingReveal, districtFocusRequest]);

  // ── 6. Возврат к обзору города по клику на логотип ────────────────────────
  useEffect(() => {
    if (resetRequest <= 0) return;
    fitView(true);
  }, [resetRequest, fitView]);

  const scale = useMemo(() => getScaleBar(view.zoom), [view.zoom]);
  const zoomFactor = (2 ** view.zoom).toFixed(2).replace('.', ',');
  const cartoucheHidden = detailOpen || view.zoom > view.fitZoom + 0.3;
  const browsingDistricts = showDistricts && selectedDistrictId === null && !detailOpen;

  const handleZoomIn = () => {
    const map = mapRef.current;
    if (!map) return;
    cancelPendingReveal();
    pendingFitRef.current = false;
    if (prefersReducedMotion()) map.setZoom(Math.min(MAX_ZOOM, map.getZoom() + 0.5), { animate: false });
    else map.zoomIn(0.5);
  };
  const handleZoomOut = () => {
    const map = mapRef.current;
    if (!map) return;
    cancelPendingReveal();
    pendingFitRef.current = false;
    if (prefersReducedMotion()) map.setZoom(Math.max(MIN_ZOOM, map.getZoom() - 0.5), { animate: false });
    else map.zoomOut(0.5);
  };
  const handleHome = () => {
    fitView(true);
  };

  useLayoutEffect(() => {
    if (!apiRef) return;
    apiRef.current = {
      zoomIn: handleZoomIn,
      zoomOut: handleZoomOut,
      home: handleHome,
      panBy: (dx, dy) => {
        const map = mapRef.current;
        if (!map) return;
        cancelPendingReveal();
        pendingFitRef.current = false;
        map.panBy([dx, dy], { animate: !prefersReducedMotion(), duration: 0.25 });
      },
    };
    return () => {
      apiRef.current = null;
    };
  });

  return (
    <div
      className={`map-shell ${sidebarOpen ? 'map-shell--sidebar-open' : ''} ${
        detailOpen ? 'map-shell--detail-open' : ''
      } ${browsingDistricts ? 'map-shell--browsing-districts' : ''} ${
        selectedDistrictId ? 'map-shell--district-selected' : ''
      }`}
    >
      <SilverBackdrop />
      <div
        ref={containerRef}
        className="atlas-map"
        role="application"
        aria-label="Карта Сильвернии. Перемещайтесь стрелками, приближайте клавишами плюс и минус. Метки, скопления и районы можно выбирать клавишей Enter."
      />

      <div className={`map-cartouche ${cartoucheHidden ? 'is-hidden' : ''}`} aria-hidden="true">
        <p className="map-cartouche__sub">Город под Серебряным дворцом</p>
        <p className="map-cartouche__title">Сильверния</p>
        <p className="map-cartouche__meta">
          <span>2,4 × 1,6 км</span>
          <span className="map-cartouche__rule" />
          <span>{formatCount(places.length)} меток</span>
          <span className="map-cartouche__rule" />
          <span>
            {CATEGORIES.length} {pluralRu(CATEGORIES.length, ['категория', 'категории', 'категорий'])}
          </span>
        </p>
      </div>

      <div className="map-plate" aria-hidden="true">
        <CompassRose />
        <div className="map-plate__info">
          <p className="map-plate__label">Масштаб</p>
          <div className="scale-bar" style={{ width: `${scale.widthPx}px` }} />
          <div className="map-plate__row">
            <span className="map-plate__value">{scale.label}</span>
            <span className="map-plate__zoom">×{zoomFactor}</span>
          </div>
        </div>
      </div>

      <div className="map-controls" role="group" aria-label="Управление картой">
        <button
          type="button"
          className="map-control"
          onClick={handleZoomIn}
          disabled={view.zoom >= MAX_ZOOM - 0.01}
          aria-label="Приблизить карту"
          data-tip="Приблизить · +"
        >
          <ZoomIn size={19} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="map-control"
          onClick={handleZoomOut}
          disabled={view.zoom <= MIN_ZOOM + 0.01}
          aria-label="Отдалить карту"
          data-tip="Отдалить · −"
        >
          <ZoomOut size={19} aria-hidden="true" />
        </button>
        <span className="map-controls__rule" aria-hidden="true" />
        <button
          type="button"
          className="map-control"
          onClick={handleHome}
          aria-label="Показать весь город"
          data-tip="Весь город · 0"
        >
          <Maximize2 size={17} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="map-control map-control--accent"
          onClick={onRandomPlace}
          aria-label="Случайная находка"
          data-tip="Случайная находка · R"
        >
          <Shuffle size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function CompassRose() {
  return (
    <svg
      className="compass-rose"
      width="60"
      height="66"
      viewBox="0 0 64 70"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <text
        x="32"
        y="8"
        textAnchor="middle"
        fill="#dfb672"
        fontSize="8"
        fontFamily="'IBM Plex Mono', monospace"
        letterSpacing="0.5"
      >
        С
      </text>
      <circle cx="32" cy="39" r="27" stroke="#d9b06c" strokeOpacity="0.4" strokeWidth="0.9" />
      <circle cx="32" cy="39" r="22.5" stroke="#eee9dd" strokeOpacity="0.14" strokeWidth="0.7" />
      <g fill="#c99c55" fillOpacity="0.58">
        <path d="M32 26.5 34.4 36.6 32 39 29.6 36.6Z" transform="rotate(45 32 39)" />
        <path d="M32 26.5 34.4 36.6 32 39 29.6 36.6Z" transform="rotate(135 32 39)" />
        <path d="M32 26.5 34.4 36.6 32 39 29.6 36.6Z" transform="rotate(225 32 39)" />
        <path d="M32 26.5 34.4 36.6 32 39 29.6 36.6Z" transform="rotate(315 32 39)" />
      </g>
      <path d="M32 14.5 35 35.8 32 39 29 35.8Z" fill="#efece2" />
      <path d="M32 14.5 35 35.8 32 39 29 35.8Z" transform="rotate(180 32 39)" fill="#cfc9bb" />
      <path d="M32 14.5 35 35.8 32 39 29 35.8Z" transform="rotate(90 32 39)" fill="#d5aa64" />
      <path d="M32 14.5 35 35.8 32 39 29 35.8Z" transform="rotate(270 32 39)" fill="#bd8f49" />
      <circle cx="32" cy="39" r="2.8" fill="#0c141b" stroke="#d9b06c" strokeWidth="1" />
      <circle cx="32" cy="39" r="0.95" fill="#f0ede4" />
    </svg>
  );
}
