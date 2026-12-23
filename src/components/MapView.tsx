import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react';
import L from 'leaflet';
import { Layers, LocateFixed, Maximize2, Shuffle, X, ZoomIn, ZoomOut } from 'lucide-react';
import { CATEGORIES, CATEGORY_BY_KEY, type CategoryKey } from '../data/categories';
import {
  FLOOR_LOOKUP,
  LOCATION_BY_ID,
  LOCATION_DISTRICT_ID,
  LOCATIONS,
  type FloorLayer,
  type IndoorLocation,
  type IndoorPoint,
} from '../data/locations';
import '../styles/locations.css';
import { SilverBackdrop } from './SilverBackdrop';
import {
  DISTRICT_BY_ID,
  DISTRICTS,
  getDistrictRoman,
  type DistrictId,
} from '../data/districts';
import { formatCount, type Place } from '../lib/atlas';
import { useI18n } from '../lib/i18n';
import { getCategoryText, getDistrictText, getPlaceTitle } from '../lib/i18n-data';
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
  spreadOverlaps,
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
  openLocation: (locationId: string) => void;
}

interface MapViewProps {
  places: Place[];
  placeById: ReadonlyMap<number, Place>;
  activeCategories: ReadonlySet<CategoryKey>;
  found: ReadonlySet<number>;
  indoorFound: ReadonlySet<string>;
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
  onToggleIndoorFound: (id: string) => void;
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

let markerPaletteInjected = false;

function hexToRgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.replace('#', ''), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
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
    rules.push(
      `.sp-marker--${key}:hover .sp-marker__img{filter:drop-shadow(0 2px 4px rgba(2,5,16,.92)) drop-shadow(0 0 8px rgba(${r},${g},${b},.78))}`,
    );
    rules.push(
      `.sp-marker--${key}.is-selected .sp-marker__img{filter:drop-shadow(0 2px 5px rgba(2,5,16,.95)) drop-shadow(0 0 11px rgba(255,232,178,.85)) drop-shadow(0 0 14px rgba(${r},${g},${b},.65))}`,
    );
  }
  const style = document.createElement('style');
  style.dataset.atlasPalette = 'true';
  style.textContent = rules.join('\n');
  document.head.appendChild(style);
}

const overlay = location.hostname === 'silvernia.invalid';

function floorToBounds(floor: FloorLayer): L.LatLngBounds {
  const [fx, fy, fw, fh] = floor.box;
  return L.latLngBounds(
    [(1 - (fy + fh)) * WORLD_HEIGHT, fx * WORLD_WIDTH],
    [(1 - fy) * WORLD_HEIGHT, (fx + fw) * WORLD_WIDTH],
  );
}

function defaultFloorFor(loc: IndoorLocation): FloorLayer {
  return (
    loc.floors.find((f) => f.name === 'Этаж 1' || f.name === 'Уровень 1') ??
    loc.floors[0]
  );
}

export function MapView({
  places,
  placeById,
  activeCategories,
  found,
  indoorFound,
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
  onToggleIndoorFound,
  onSelectDistrict,
  onBackgroundClick,
  onRandomPlace,
  onReady,
  onImageError,
}: MapViewProps) {
  const { lang, t } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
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
  const [following, setFollowing] = useState(overlay);
  const [nearId, setNearId] = useState<number | null>(null);
  const [nearIndoorId, setNearIndoorId] = useState<string | null>(null);
  const nearby = nearId != null && !found.has(nearId) ? placeById.get(nearId) : null;
  const followRef = useRef(overlay);
  const playerRef = useRef<L.LatLng | null>(null);
  const everLocatedRef = useRef(false);
  const prevAutoFloorRef = useRef<string | null>(null);
  const trackingPanRef = useRef(false);
  const follow = useCallback((enabled: boolean) => {
    followRef.current = enabled;
    if (overlay && mapRef.current) mapRef.current.options.scrollWheelZoom = enabled ? 'center' : true;
    if (overlay && enabled) window.dispatchEvent(new Event('atlas-follow'));
    setFollowing(enabled);
    const map = mapRef.current;
    if (enabled && map && playerRef.current)
      map.setView(playerRef.current, map.getZoom(), { animate: false });
  }, []);
  const showDistrictsRef = useRef(showDistricts);
  const selectedDistrictRef = useRef<DistrictId | null>(selectedDistrictId);
  const districtLayersRef = useRef<Map<DistrictId, L.Polygon>>(new Map());
  const districtLabelsRef = useRef<Map<DistrictId, L.Marker>>(new Map());
  const locationPinMarkersRef = useRef<Map<string, L.Marker[]>>(new Map());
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
  const [activeFloorId, setActiveFloorId] = useState<string | null>(null);
  const [locationsOpen, setLocationsOpen] = useState(false);
  const [selectedIndoor, setSelectedIndoor] = useState<IndoorPoint | null>(null);
  const autoFloorRef = useRef(false);
  const floorLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const locationPinsGroupRef = useRef<L.LayerGroup | null>(null);
  const activeFloor = activeFloorId ? (FLOOR_LOOKUP[activeFloorId] ?? null) : null;
  const activeFloorRef = useRef(activeFloor);
  activeFloorRef.current = activeFloor;
  const nearIndoor = nearIndoorId && activeFloor && !indoorFound.has(nearIndoorId)
    ? (activeFloor.location.points.find((pt) => pt.id === nearIndoorId) ?? null)
    : null;

  const openLocationFloor = useCallback((loc: IndoorLocation, floorId?: string, focus = true) => {
    const floor = (floorId ? loc.floors.find((f) => f.id === floorId) : null) ?? defaultFloorFor(loc);
    autoFloorRef.current = false;
    setActiveFloorId(floor.id);
    if (overlay) {
      (window as Window & { chrome?: { webview?: { postMessage(v: string): void } } }).chrome?.webview?.postMessage(
        'ui:floor:' + floor.id,
      );
    }
    setLocationsOpen(false);
    setSelectedIndoor(null);
    const map = mapRef.current;
    if (focus && map) {
      follow(false);
      pendingFitRef.current = false;
      const bounds = floorToBounds(floor);
      const pad = loc.kind === 'building' ? 54 : 36;
      map.fitBounds(bounds, {
        padding: [pad, pad],
        maxZoom: loc.kind === 'building' ? 4.5 : 2.5,
        animate: !prefersReducedMotion(),
      });
    }
  }, [follow]);

  const closeFloorView = useCallback((zoomBack = false) => {
    autoFloorRef.current = false;
    setActiveFloorId(null);
    if (overlay) {
      (window as Window & { chrome?: { webview?: { postMessage(v: string): void } } }).chrome?.webview?.postMessage(
        'ui:floor:',
      );
    }
    setSelectedIndoor(null);
    const map = mapRef.current;
    if (zoomBack && map && map.getZoom() > 2.25) {
      map.setZoom(1.75, { animate: !prefersReducedMotion() });
    }
  }, []);

  useEffect(ensureMarkerPalette, []);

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
    const floor = activeFloorRef.current;
    if (floor) {
      const [bx, by, bw, bh] = floor.floor.box;
      const p = marker.place;
      const inside = floor.location.kind !== 'sewer'
        && p.fx >= bx && p.fx <= bx + bw && p.fy >= by && p.fy <= by + bh;
      element.classList.toggle('is-floor-dimmed', !inside);
    } else {
      element.classList.remove('is-floor-dimmed');
    }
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

  const fitView = useCallback((animate: boolean) => {
    const map = mapRef.current;
    if (!map) return;


    const mobile = window.innerWidth < MOBILE_BREAKPOINT;
    const reduced = prefersReducedMotion();
    const shouldAnimate = animate && !reduced;

    if (mobile) {
      // На телефоне центрируемся по самому городу и оставляем место под нижнюю
      // панель инструментов. В оверлее панель уже вынесена за пределы карты.
      const size = map.getSize();
      const dockReserve = overlay ? 0 : 84;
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
  }, []);

  // ── 1. Инициализация карты, подложки и кластеров ──────────────────────────
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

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
      fadeAnimation: !overlay,
      zoomAnimation: !overlay,
      touchZoom: true,
      preferCanvas: false,
    });

    mapRef.current = map;
    if (overlay) map.options.scrollWheelZoom = followRef.current ? 'center' : true;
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
    createPane('floorDimPane', 520).style.pointerEvents = 'none';
    createPane('floorPlanPane', 530).style.pointerEvents = 'none';
    createPane('floorMarkersPane', 635);
    map.on('dragstart', () => follow(false));
    createPane('playerPane', 645).style.pointerEvents = 'none';
    const player = L.marker([0, 0], {
      pane: 'playerPane',
      interactive: false,
      keyboard: false,
      icon: L.divIcon({
        className: 'sp-player',
        html: '<span class="sp-player__pulse"></span><span class="sp-player__arrow"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 2.4 19.4 19.6 12 15.6 4.6 19.6Z" fill="#fff4d8" stroke="#101828" stroke-width="2" stroke-linejoin="round"/><path d="M12 4.6 17.2 17.3 12 14.4 6.8 17.3Z" fill="#7fdcd1"/></svg></span><span class="sp-player__dot"></span>',
        iconSize: L.point(28, 28),
        iconAnchor: L.point(14, 14),
      }),
    });
    let positionTimeout: number | undefined;
    let rafId = 0;
    let curLatLng: L.LatLng | null = null;
    let targetLatLng: L.LatLng | null = null;
    let curDeg: number | null = null;
    let targetDeg: number | null = null;
    let lastTick = 0;

    const applyPlayerPose = (latLng: L.LatLng, deg: number | null) => {
      player.setLatLng(latLng);
      const el = player.getElement();
      if (el) {
        const hasHeading = deg !== null;
        el.classList.toggle('has-heading', hasHeading);
        if (hasHeading) {
          const arrow = el.querySelector<HTMLElement>('.sp-player__arrow');
          if (arrow) arrow.style.transform = `rotate(${deg.toFixed(1)}deg)`;
        }
      }
    };

    const panSilent = (center: L.LatLng, zoom?: number) => {
      trackingPanRef.current = true;
      try {
        map.setView(center, zoom ?? map.getZoom(), { animate: false });
      } finally {
        trackingPanRef.current = false;
      }
    };

    const stepPlayer = (ts: number) => {
      rafId = 0;
      if (disposed || !targetLatLng) return;
      const dt = lastTick ? Math.min(60, Math.max(8, ts - lastTick)) : 16;
      lastTick = ts;
      const reduced = prefersReducedMotion();
      // Короткая постоянная времени (20 мс) даёт мгновенный отклик без «резинового» отставания
      // и при этом полностью сглаживает микрошаги между 40 Гц обновлениями радара.
      const posAlpha = reduced ? 1 : 1 - Math.exp(-dt / 20);
      if (!curLatLng) {
        curLatLng = targetLatLng;
      } else {
        curLatLng = L.latLng(
          curLatLng.lat + (targetLatLng.lat - curLatLng.lat) * posAlpha,
          curLatLng.lng + (targetLatLng.lng - curLatLng.lng) * posAlpha,
        );
      }
      if (targetDeg !== null) {
        if (curDeg === null || reduced) {
          curDeg = targetDeg;
        } else {
          const delta = ((targetDeg - curDeg + 540) % 360) - 180;
          curDeg = (curDeg + delta * (1 - Math.exp(-dt / 28)) + 360) % 360;
        }
      }
      applyPlayerPose(curLatLng, curDeg);
      if (followRef.current && selectedRef.current === null) {
        panSilent(curLatLng);
      }
      const posDiff = Math.hypot(targetLatLng.lat - curLatLng.lat, targetLatLng.lng - curLatLng.lng);
      const degDiff = targetDeg !== null && curDeg !== null
        ? Math.abs(((targetDeg - curDeg + 540) % 360) - 180)
        : 0;
      if (posDiff > 0.08 || degDiff > 0.4) {
        rafId = window.requestAnimationFrame(stepPlayer);
      } else {
        curLatLng = targetLatLng;
        curDeg = targetDeg;
        applyPlayerPose(curLatLng, curDeg);
        if (followRef.current && selectedRef.current === null) {
          panSilent(curLatLng);
        }
        lastTick = 0;
      }
    };

    const stopPlayerAnim = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTick = 0;
    };

    const updatePlayer = (event: Event) => {
      const { x, y, deg, floorId, near, nearIndoorId: nextNearIndoor } = (
        event as CustomEvent<{
          x: number;
          y: number;
          deg?: number | null;
          floorId?: string | null;
          near: number | null;
          nearIndoorId?: string | null;
        }>
      ).detail;
      if (!(x > 0 && x < 6144 && y > 0 && y < 4096)) {
        stopPlayerAnim();
        curLatLng = null;
        targetLatLng = null;
        curDeg = null;
        targetDeg = null;
        player.remove();
        playerRef.current = null;
        setNearId(null);
        setNearIndoorId(null);
        return;
      }
      setNearId(near);
      setNearIndoorId(nextNearIndoor ?? null);
      const next = L.latLng(placeToLatLng({ fx: x / 6144, fy: y / 4096 }));
      const firstEver = !everLocatedRef.current;
      everLocatedRef.current = true;
      playerRef.current = next;
      const nextDeg = typeof deg === 'number' && Number.isFinite(deg) ? deg : null;

      const prevFloorId = prevAutoFloorRef.current;
      const nextFloorId = floorId && FLOOR_LOOKUP[floorId] ? floorId : null;
      prevAutoFloorRef.current = nextFloorId;
      if (followRef.current) {
        if (nextFloorId) {
          autoFloorRef.current = true;
          setActiveFloorId((prev) => (prev === nextFloorId ? prev : nextFloorId));
        } else if (!nextFloorId && autoFloorRef.current) {
          autoFloorRef.current = false;
          setActiveFloorId(null);
          setSelectedIndoor(null);
        }
      }

      const floorHit = nextFloorId ? FLOOR_LOOKUP[nextFloorId] : null;
      const enteredBuilding = !prevFloorId && floorHit?.location.kind === 'building';
      const exitedBuilding =
        Boolean(prevFloorId && FLOOR_LOOKUP[prevFloorId]?.location.kind === 'building') && !nextFloorId;
      const jumpDist = curLatLng ? Math.hypot(next.lat - curLatLng.lat, next.lng - curLatLng.lng) : Infinity;
      const instantSnap = firstEver || enteredBuilding || exitedBuilding || jumpDist > 90 || prefersReducedMotion();

      targetLatLng = next;
      if (nextDeg !== null) targetDeg = nextDeg;
      if (!map.hasLayer(player)) player.addTo(map);

      if (instantSnap) {
        stopPlayerAnim();
        curLatLng = next;
        curDeg = targetDeg;
        applyPlayerPose(next, curDeg);
        if (followRef.current && selectedRef.current === null) {
          const currentZoom = map.getZoom();
          if (firstEver) {
            panSilent(next, floorHit?.location.kind === 'building' ? 3.5 : 2);
          } else if (enteredBuilding && currentZoom < 3.25) {
            panSilent(next, 3.5);
          } else if (exitedBuilding && currentZoom > 3) {
            panSilent(next, 2);
          } else {
            panSilent(next, currentZoom);
          }
        }
      } else if (!rafId) {
        lastTick = 0;
        rafId = window.requestAnimationFrame(stepPlayer);
      }

      window.clearTimeout(positionTimeout);
      positionTimeout = window.setTimeout(() => {
        stopPlayerAnim();
        curLatLng = null;
        targetLatLng = null;
        curDeg = null;
        targetDeg = null;
        player.remove();
        playerRef.current = null;
        setNearId(null);
        setNearIndoorId(null);
      }, 6000);
    };
    window.addEventListener('atlas-position', updatePlayer);

    map.setView(L.latLng(WORLD_HEIGHT / 2, WORLD_WIDTH / 2), -0.5, { animate: false });
    fitView(false);
    map.setView(CITY_CENTER, overlay ? 1.5 : 0.75, { animate: false });

    // Быстрое превью лежит под тайлами: мгновенно показывает карту при загрузке
    // и закрывает возможные щели между тайлами во время зума.
    const preview = L.imageOverlay(assetUrl('map/silvernia-1536.webp'), MAP_BOUNDS, {
      pane: 'mapBasePane',
      className: 'atlas-map__preview',
      interactive: false,
      alt: 'Карта Сильвернии',
      zIndex: 1,
    });
    let previewSettled = false;
    const settlePreview = (ok: boolean) => {
      if (disposed || previewSettled) return;
      previewSettled = true;
      if (!ok) callbacksRef.current.onImageError();
      settleReady('preview');
    };
    preview.once('load', () => settlePreview(true));
    preview.once('error', () => settlePreview(false));
    preview.addTo(map);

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

    layerRef.current = L.layerGroup().addTo(map);
    floorLayerGroupRef.current = L.layerGroup().addTo(map);
    const locPins = L.layerGroup().addTo(map);
    const locPinMap = new Map<string, L.Marker[]>();
    for (const loc of LOCATIONS) {
      const countText = loc.floors.length > 1 ? String(loc.floors.length) : '';
      const glyph = loc.kind === 'sewer'
        ? `<span class="loc-pin__glyph loc-pin__glyph--img"><img src="${assetUrl('icons/sewer.webp')}" alt="" draggable="false" />${loc.points.length > 0 ? `<span class="loc-pin__count loc-pin__count--todo">${loc.points.length}</span>` : ''}</span>`
        : `<span class="loc-pin__glyph"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-5h6v5"/></svg>${countText}</span>`;
      const pinW = loc.kind === 'sewer' ? 28 : countText ? 30 : 24;
      const pinH = loc.kind === 'sewer' ? 28 : 24;
      const floorHint = loc.kind === 'sewer'
        ? `${loc.floors.length} ${t('levelShort')} · ${loc.points.length} ${t('markersWord')}`
        : `${loc.floors.length} ${t('floorShort')}`;
      const coords = loc.entrances && loc.entrances.length > 0
        ? loc.entrances
        : ([[loc.fx, loc.fy]] as Array<[number, number]>);
      const markers: L.Marker[] = [];
      for (const [efx, efy] of coords) {
        const marker = L.marker(placeToLatLng({ fx: efx, fy: efy }), {
          pane: 'floorMarkersPane',
          icon: L.divIcon({
            className: `loc-pin loc-pin--${loc.kind}`,
            html: glyph,
            iconSize: L.point(pinW, pinH),
            iconAnchor: L.point(pinW / 2, pinH / 2),
          }),
          alt: loc.name,
          bubblingMouseEvents: false,
        });
        marker.bindTooltip(`${escapeHtml(loc.name)} · ${floorHint}`, {
          direction: 'top',
          offset: L.point(0, -12),
          opacity: 1,
          className: 'atlas-tooltip',
        });
        marker.on('click', () => openLocationFloor(loc));
        marker.addTo(locPins);
        markers.push(marker);
      }
      locPinMap.set(loc.id, markers);
    }
    locationPinsGroupRef.current = locPins;
    locationPinMarkersRef.current = locPinMap;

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
      // Leaflet adds its own classes to the container. Replacing className
      // during a zoom would remove leaflet-container and collapse tile widths.
      container.classList.toggle('is-overview', zoom < 0);
      container.classList.toggle('is-city', zoom >= 0 && zoom < 1.5);
      container.classList.toggle('is-street', zoom >= 1.5);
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
      if (trackingPanRef.current) return;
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
    map.on('zoomend', handleZoomEnd);
    map.on('moveend', handleMoveEnd);
    map.on('click', handleMapClick);
    container.addEventListener('pointerdown', finishActiveZoom, true);
    container.addEventListener('mousedown', finishActiveZoom, true);
    container.addEventListener('touchstart', finishActiveZoom, { capture: true, passive: true });
    container.addEventListener('wheel', finishActiveZoom, { capture: true, passive: true });

    emitView();

    return () => {
      disposed = true;
      container.removeEventListener('pointerdown', finishActiveZoom, true);
      container.removeEventListener('mousedown', finishActiveZoom, true);
      container.removeEventListener('touchstart', finishActiveZoom, true);
      container.removeEventListener('wheel', finishActiveZoom, true);
      map.off('zoomend', handleZoomEnd);
      map.off('moveend', handleMoveEnd);
      map.off('click', handleMapClick);
      window.removeEventListener('atlas-position', updatePlayer);
      window.clearTimeout(positionTimeout);
      stopPlayerAnim();
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      markersRef.current = new Map();
      shownRef.current = new Set();
      initializedRef.current = false;
      pendingFitRef.current = false;
      districtLayersRef.current = new Map();
      districtLabelsRef.current = new Map();
      districtGroupRef.current = null;
      districtLabelsGroupRef.current = null;
      districtMaskRef.current = null;
      floorLayerGroupRef.current = null;
      locationPinsGroupRef.current = null;
    };
  }, [applyDistrictStyles, fitView, settleReady, follow, openLocationFloor]);

  // ── 2. Создание меток и первичное заполнение карты ────────────────────────
  useEffect(() => {
    const group = layerRef.current;
    if (!group || !mapRef.current) return;

    const markers = markersRef.current;

    const createMarker = (place: Place): AtlasMarker => {
      const category = place.category;
      const size = category.markerSize;
      // Сама метка — это обёртка Leaflet: медальон, иконка категории и (у мест)
      // подпись. Без лишних вложенных span'ов и DOM-узла галочки — она рисуется
      // псевдоэлементом ::after, поэтому на зуме создаётся вдвое меньше узлов.
      const imageSize = size;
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

    for (const place of places) {
      if (!markers.has(place.id)) markers.set(place.id, createMarker(place));
    }
    // Existing markers are already mounted. The visibility effect below
    // will insert only new discoveries, preserving the current view.
    if (initializedRef.current) return;
    markersRef.current = markers;

    initializedRef.current = true;

    applyDistrictStyles();
    settleReady('markers');
  }, [applyDistrictStyles, places, settleReady, syncMarkerOnAdd]);

  // ── 3. Синхронизация фильтров, найденного и скрытия найденных ─────────────
  useEffect(() => {
    const group = layerRef.current;
    if (!group || !initializedRef.current) return;

    const map = mapRef.current;
    if (!map) return;
    const visible: AtlasMarker[] = [];
    for (const marker of markersRef.current.values()) {
      const { id, cat, district } = marker.place;
      if (activeCategories.has(cat) && (!restrictDistrictId || district === restrictDistrictId)
          && !(hideFound && found.has(id))) {
        visible.push(marker);
        syncMarker(marker);
      } else if (shownRef.current.delete(id)) group.removeLayer(marker);
    }
    // Мягко разводим наложенные друг на друга метки (26 пар уличных слухов,
    // плотные скопления ресурсов и кросс-категорийные совпадения), не меняя place.fx/fy.
    const spread = spreadOverlaps(visible.map((m) => m.place), (p) => p.id);
    for (const marker of visible) {
      const target = spread.get(marker.place.id) ?? placeToLatLng(marker.place);
      const cur = marker.getLatLng();
      if (Math.abs(cur.lat - target[0]) > 1e-4 || Math.abs(cur.lng - target[1]) > 1e-4) {
        marker.setLatLng(target);
      }
    }
    const renderNearby = () => {
      const bounds = map.getBounds().pad(0.35);
      for (const marker of visible) {
        const id = marker.place.id;
        if (bounds.contains(marker.getLatLng())) {
          if (!shownRef.current.has(id)) {
            shownRef.current.add(id);
            group.addLayer(marker);
          }
        } else if (shownRef.current.delete(id)) group.removeLayer(marker);
      }
    };
    renderNearby();
    map.on('moveend', renderNearby);
    return () => { map.off('moveend', renderNearby); };
  }, [activeCategories, found, hideFound, restrictDistrictId, syncMarker, places]);

  // ── 3b. Контуры и подписи районов ─────────────────────────────────────────
  useEffect(() => {

    applyDistrictStyles();
  }, [applyDistrictStyles, showDistricts, selectedDistrictId]);

  // ── 3c. Поэтажные планы зданий и канализаций ──────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    const floorGroup = floorLayerGroupRef.current;
    const locPins = locationPinsGroupRef.current;
    if (!map || !floorGroup) return;

    floorGroup.clearLayers();

    if (!activeFloor) {
      if (locPins && !map.hasLayer(locPins)) locPins.addTo(map);
      for (const marker of markersRef.current.values()) {
        marker.getElement()?.classList.remove('is-floor-dimmed');
      }
      return;
    }

    if (locPins && map.hasLayer(locPins)) map.removeLayer(locPins);

    L.rectangle(MAP_BOUNDS, {
      pane: 'floorDimPane',
      fillColor: '#050817',
      fillOpacity: 0.66,
      stroke: false,
      interactive: false,
    }).addTo(floorGroup);

    const bounds = floorToBounds(activeFloor.floor);
    L.imageOverlay(assetUrl(activeFloor.floor.src), bounds, {
      pane: 'floorPlanPane',
      className: 'floor-plan-img',
      interactive: false,
    }).addTo(floorGroup);

    const [bx, by, bw, bh] = activeFloor.floor.box;
    const isSewer = activeFloor.location.kind === 'sewer';
    for (const marker of markersRef.current.values()) {
      const el = marker.getElement();
      if (!el) continue;
      const p = marker.place;
      const inside = !isSewer && p.fx >= bx && p.fx <= bx + bw && p.fy >= by && p.fy <= by + bh;
      el.classList.toggle('is-floor-dimmed', !inside);
    }

    const visibleIndoor = activeFloor.location.points.filter((pt) => {
      const isFound = indoorFound.has(pt.id);
      const isSel = selectedIndoor?.id === pt.id;
      return !(hideFound && isFound && !isSel);
    });
    const indoorSpread = spreadOverlaps(visibleIndoor, (pt) => pt.id);

    for (const pt of visibleIndoor) {
      const cat = CATEGORY_BY_KEY[pt.cat];
      const isFound = indoorFound.has(pt.id);
      const isSel = selectedIndoor?.id === pt.id;
      const otherFloor = Boolean(pt.floors && !pt.floors.includes(activeFloor.floor.id));
      const size = overlay ? 24 : 28;
      const m = L.marker(indoorSpread.get(pt.id) ?? placeToLatLng(pt), {
        pane: 'floorMarkersPane',
        icon: L.divIcon({
          className: `indoor-marker${isFound ? ' is-found' : ''}${isSel ? ' is-selected' : ''}${otherFloor ? ' is-other-floor' : ''}`,
          html: `<img src="${assetUrl(`icons/${pt.cat}.webp`)}" alt="" draggable="false" />`,
          iconSize: L.point(size, size),
          iconAnchor: L.point(size / 2, size / 2),
        }),
        bubblingMouseEvents: false,
      });
      m.on('add', () => {
        const el = m.getElement();
        if (el && cat) el.style.setProperty('--cat-color', cat.color);
      });
      const tip = otherFloor ? `${escapeHtml(pt.title)} · ${t('otherLevel')}` : escapeHtml(pt.title);
      m.bindTooltip(tip, {
        direction: 'top',
        offset: L.point(0, -(size / 2)),
        opacity: 1,
        className: 'atlas-tooltip',
      });
      m.on('click', () => setSelectedIndoor(pt));
      m.addTo(floorGroup);
    }
  }, [activeFloor, indoorFound, selectedIndoor, activeCategories, found, hideFound, restrictDistrictId, t]);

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
    follow(false);
    const map = mapRef.current;
    const container = containerRef.current;
    const group = layerRef.current;
    if (!map || !container) return;
    const place = placeById.get(focusRequest.placeId);
    if (!place) return;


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
    const markerLatLng = marker ? marker.getLatLng() : L.latLng(placeToLatLng(place));
    const point = map.project(markerLatLng, targetZoom);
    const center = map.unproject(point.subtract(L.point(shiftX, shiftY)), targetZoom);

    if (marker && group?.hasLayer(marker)) syncMarker(marker);
    map.setView(center, targetZoom, { animate: !prefersReducedMotion() });
  }, [focusRequest, placeById, syncMarker, follow]);

  // ── 5b. Перелёт к выбранному району с учётом открытых панелей ─────────────
  useEffect(() => {
    if (!districtFocusRequest) return;
    follow(false);
    const map = mapRef.current;
    if (!map) return;
    const district = DISTRICT_BY_ID[districtFocusRequest.districtId];
    if (!district) return;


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
  }, [districtFocusRequest, follow]);

  // ── 6. Возврат к обзору города по клику на логотип ────────────────────────
  useEffect(() => {
    if (resetRequest <= 0) return;
    follow(false);
    fitView(true);
  }, [resetRequest, fitView, follow]);

  // ── 6b. Синхронизация подписей районов при смене языка ────────────────────
  useEffect(() => {
    for (const [id, label] of districtLabelsRef.current) {
      const district = DISTRICT_BY_ID[id];
      const dText = getDistrictText(id, lang);
      label.setIcon(
        L.divIcon({
          className: `district-label-icon district-label-icon--${district.id}`,
          html: `<span class="district-tag" style="--dc:${district.color}"><span class="district-tag__num">${getDistrictRoman(district.id)}</span><span class="district-tag__text">${escapeHtml(dText.shortName)}</span></span>`,
          iconSize: L.point(10, 10),
          iconAnchor: L.point(5, 5),
        }),
      );
      const el = label.getElement();
      if (el) {
        el.setAttribute('aria-label', dText.name);
        el.setAttribute('title', dText.name);
      }
      label.options.title = dText.name;
      label.options.alt = dText.name;
    }
    applyDistrictStyles();
  }, [lang, applyDistrictStyles]);

  // ── 6c. Живые счётчики канализаций и фильтрация входов по району ──────────
  useEffect(() => {
    for (const loc of LOCATIONS) {
      const markers = locationPinMarkersRef.current.get(loc.id);
      if (!markers || markers.length === 0) continue;
      const hiddenByDistrict = Boolean(
        restrictDistrictId && LOCATION_DISTRICT_ID[loc.id] !== restrictDistrictId,
      );
      if (loc.kind === 'sewer' && loc.points.length > 0) {
        let foundCnt = 0;
        let chestCnt = 0;
        for (const pt of loc.points) {
          if (indoorFound.has(pt.id)) foundCnt += 1;
          if (pt.cat === 'chest') chestCnt += 1;
        }
        const remaining = loc.points.length - foundCnt;
        const badgeHtml =
          remaining > 0
            ? `<span class="loc-pin__count loc-pin__count--todo">${remaining}</span>`
            : `<span class="loc-pin__count loc-pin__count--done">✓</span>`;
        const progress = t('sewerProgress', {
          found: foundCnt,
          total: loc.points.length,
          chests: chestCnt,
        });
        const tip = `${escapeHtml(loc.name)} · ${escapeHtml(progress)}`;
        for (const marker of markers) {
          marker.setIcon(
            L.divIcon({
              className: `loc-pin loc-pin--sewer${hiddenByDistrict ? ' is-hidden' : ''}`,
              html: `<span class="loc-pin__glyph loc-pin__glyph--img"><img src="${assetUrl('icons/sewer.webp')}" alt="" draggable="false" />${badgeHtml}</span>`,
              iconSize: L.point(28, 28),
              iconAnchor: L.point(14, 14),
            }),
          );
          marker.setTooltipContent(tip);
        }
      } else {
        for (const marker of markers) {
          const el = marker.getElement();
          if (el) el.classList.toggle('is-hidden', hiddenByDistrict);
        }
      }
    }
  }, [indoorFound, restrictDistrictId, lang, t]);

  const scale = useMemo(() => getScaleBar(view.zoom, 112, lang), [view.zoom, lang]);
  const zoomFactor =
    lang === 'ru' ? (2 ** view.zoom).toFixed(2).replace('.', ',') : (2 ** view.zoom).toFixed(2);
  const cartoucheHidden = detailOpen || view.zoom > view.fitZoom + 0.3;
  const browsingDistricts = showDistricts && selectedDistrictId === null && !detailOpen;

  const handleZoomIn = () => {
    const map = mapRef.current;
    if (!map) return;

    pendingFitRef.current = false;
    if (prefersReducedMotion()) map.setZoom(Math.min(MAX_ZOOM, map.getZoom() + 0.5), { animate: false });
    else map.zoomIn(0.5);
  };
  const handleZoomOut = () => {
    const map = mapRef.current;
    if (!map) return;

    pendingFitRef.current = false;
    if (prefersReducedMotion()) map.setZoom(Math.max(MIN_ZOOM, map.getZoom() - 0.5), { animate: false });
    else map.zoomOut(0.5);
  };
  const handleHome = () => {
    closeFloorView(false);
    follow(false);
    fitView(true);
  };

  useLayoutEffect(() => {
    if (!apiRef) return;
    apiRef.current = {
      zoomIn: handleZoomIn,
      zoomOut: handleZoomOut,
      home: handleHome,
      panBy: (dx, dy) => {
        follow(false);
        const map = mapRef.current;
        if (!map) return;

        pendingFitRef.current = false;
        map.panBy([dx, dy], { animate: !prefersReducedMotion(), duration: 0.25 });
      },
      openLocation: (locationId: string) => {
        const loc = LOCATION_BY_ID[locationId];
        if (loc) openLocationFloor(loc);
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
      {following && !detailOpen && nearIndoor && (
        <button className="map-nearby" type="button" onClick={() => setSelectedIndoor(nearIndoor)}>
          {t('nearbyPrefix')}{nearIndoor.title}
        </button>
      )}
      {following && !detailOpen && !nearIndoor && nearby && (
        <button className="map-nearby" type="button" onClick={() => onSelectPlace(nearby.id)}>
          {t('nearbyPrefix')}{getPlaceTitle(nearby, lang)}
        </button>
      )}
      <div
        ref={containerRef}
        className="atlas-map"
        role="application"
        aria-label={t('pageTitle')}
      />

      <div className={`map-cartouche ${cartoucheHidden ? 'is-hidden' : ''}`} aria-hidden="true">
        <p className="map-cartouche__sub">{t('cartoucheSub')}</p>
        <p className="map-cartouche__title">{t('cartoucheTitle')}</p>
        <p className="map-cartouche__meta">
          <span>{t('mapSizeLabel')}</span>
          <span className="map-cartouche__rule" />
          <span>{formatCount(places.length)} {t('markersWord')}</span>
          <span className="map-cartouche__rule" />
          <span>{t('categoriesCount', { n: CATEGORIES.length })}</span>
        </p>
      </div>

      <div className="map-plate" aria-hidden="true">
        <CompassRose north={lang === 'ru' ? 'С' : 'N'} />
        <div className="map-plate__info">
          <p className="map-plate__label">1:{zoomFactor}</p>
          <div className="scale-bar" style={{ width: `${scale.widthPx}px` }} />
          <div className="map-plate__row">
            <span className="map-plate__value">{scale.label}</span>
            <span className="map-plate__zoom">×{zoomFactor}</span>
          </div>
        </div>
      </div>

      <div className="map-controls" role="group" aria-label={t('appName')}>
        {overlay && (
          <button type="button" className="map-control follow-player"
            aria-label={t('ctrlFollow')} aria-pressed={following}
            title={t('ctrlFollow')}
            onClick={() => follow(!following)}>
            <LocateFixed size={19} aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          className={`map-control${activeFloor || locationsOpen ? ' map-control--active' : ''}`}
          onClick={() => setLocationsOpen((prev) => !prev)}
          aria-label={t('ctrlFloors')}
          aria-pressed={locationsOpen || Boolean(activeFloor)}
          data-tip={t('ctrlFloors')}
        >
          <Layers size={18} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="map-control"
          onClick={handleZoomIn}
          disabled={view.zoom >= MAX_ZOOM - 0.01}
          aria-label={t('ctrlZoomIn')}
          data-tip={t('ctrlZoomIn')}
        >
          <ZoomIn size={19} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="map-control"
          onClick={handleZoomOut}
          disabled={view.zoom <= MIN_ZOOM + 0.01}
          aria-label={t('ctrlZoomOut')}
          data-tip={t('ctrlZoomOut')}
        >
          <ZoomOut size={19} aria-hidden="true" />
        </button>
        <span className="map-controls__rule" aria-hidden="true" />
        <button
          type="button"
          className="map-control"
          onClick={handleHome}
          aria-label={t('ctrlWholeCity')}
          data-tip={t('ctrlWholeCity')}
        >
          <Maximize2 size={17} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="map-control map-control--accent"
          onClick={onRandomPlace}
          aria-label={t('ctrlRandom')}
          data-tip={t('ctrlRandom')}
        >
          <Shuffle size={18} aria-hidden="true" />
        </button>
      </div>

      {locationsOpen && (
        <div className="locations-picker" role="dialog" aria-label={t('locationsTitle')}>
          <div className="locations-picker__head">
            <span>{t('locationsTitle')}</span>
            <button
              type="button"
              className="floor-switcher__close"
              onClick={() => setLocationsOpen(false)}
              aria-label={t('close')}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="locations-picker__body">
            <p className="locations-picker__group">
              {t('buildingsLabel')} ({LOCATIONS.filter((l) => l.kind === 'building').length})
            </p>
            {LOCATIONS.filter((l) => l.kind === 'building').map((loc) => (
              <button
                key={loc.id}
                type="button"
                className={`locations-picker__item${activeFloor?.location.id === loc.id ? ' is-active' : ''}`}
                onClick={() => openLocationFloor(loc)}
              >
                <span>{loc.name}</span>
                <span className="locations-picker__meta">
                  {loc.floors.length} {t('floorShort')}
                </span>
              </button>
            ))}
            <p className="locations-picker__group">
              {t('sewersLabel')} ({LOCATIONS.filter((l) => l.kind === 'sewer').length})
            </p>
            {LOCATIONS.filter((l) => l.kind === 'sewer').map((loc) => (
              <button
                key={loc.id}
                type="button"
                className={`locations-picker__item${activeFloor?.location.id === loc.id ? ' is-active' : ''}`}
                onClick={() => openLocationFloor(loc)}
              >
                <span>{loc.name}</span>
                <span className="locations-picker__meta">
                  {loc.floors.length} {t('levelShort')} · {loc.points.length}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {activeFloor && (overlay ? (
        <div className="floor-switcher floor-switcher--compact" role="region" aria-label={t('locationsTitle')}>
          <span
            className="floor-switcher__name"
            title={`${activeFloor.location.name} (${activeFloor.location.quarter})`}
          >
            {activeFloor.location.name.replace(/^Канализация\s*·\s*/, '')}
          </span>
          <div className="floor-switcher__pills">
            {activeFloor.location.floors.map((floor) => {
              const short = floor.name.replace(/^(?:Этаж|Уровень)\s+/i, '');
              return (
                <button
                  key={floor.id}
                  type="button"
                  className={`floor-switcher__pill${floor.id === activeFloor.floor.id ? ' is-active' : ''}`}
                  title={floor.name}
                  onClick={() => openLocationFloor(activeFloor.location, floor.id, false)}
                >
                  {short}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className="floor-switcher__close"
            onClick={() => closeFloorView(true)}
            aria-label={t('cityOverview')}
            title={t('cityOverview')}
          >
            <X size={13} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="floor-switcher" role="region" aria-label={t('locationsTitle')}>
          <div className="floor-switcher__head">
            <div>
              <p className="floor-switcher__title">{activeFloor.location.name}</p>
              <p className="floor-switcher__sub">
                {activeFloor.location.quarter}
                {activeFloor.location.points.length > 0
                  ? ` · ${activeFloor.location.points.length} ${t('markersWord')}`
                  : ''}
              </p>
            </div>
            <button
              type="button"
              className="floor-switcher__close"
              onClick={() => closeFloorView(true)}
              aria-label={t('cityOverview')}
              title={t('cityOverview')}
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
          <div className="floor-switcher__list">
            {activeFloor.location.floors.map((floor) => (
              <button
                key={floor.id}
                type="button"
                className={`floor-switcher__btn${floor.id === activeFloor.floor.id ? ' is-active' : ''}`}
                onClick={() => openLocationFloor(activeFloor.location, floor.id, false)}
              >
                <span>{floor.name}</span>
              </button>
            ))}
            <button
              type="button"
              className="floor-switcher__btn floor-switcher__btn--overview"
              onClick={() => closeFloorView(true)}
            >
              <span>{t('cityOverview')}</span>
            </button>
          </div>
        </div>
      ))}

      {selectedIndoor && (
        <div className="indoor-card" role="region" aria-label={selectedIndoor.title}>
          <img
            className="indoor-card__icon"
            src={assetUrl(`icons/${selectedIndoor.cat}.webp`)}
            alt=""
            draggable={false}
          />
          <div className="indoor-card__info">
            <p className="indoor-card__title">{selectedIndoor.title}</p>
            <p className="indoor-card__meta">
              {CATEGORY_BY_KEY[selectedIndoor.cat]
                ? getCategoryText(CATEGORY_BY_KEY[selectedIndoor.cat], lang).singular
                : selectedIndoor.cat}
              {activeFloor ? ` · ${activeFloor.location.name}` : ''}
              {activeFloor && selectedIndoor.floors && !selectedIndoor.floors.includes(activeFloor.floor.id)
                ? ` · ${t('otherLevel')}`
                : ''}
            </p>
          </div>
          <button
            type="button"
            className={`indoor-card__toggle${indoorFound.has(selectedIndoor.id) ? ' is-found' : ''}`}
            onClick={() => onToggleIndoorFound(selectedIndoor.id)}
          >
            {indoorFound.has(selectedIndoor.id) ? t('indoorMarked') : t('indoorMark')}
          </button>
          <button
            type="button"
            className="indoor-card__close"
            onClick={() => setSelectedIndoor(null)}
            aria-label={t('close')}
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

function CompassRose({ north }: { north: string }) {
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
        {north}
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
