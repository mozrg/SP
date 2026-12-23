import type { Place } from './atlas';

/** Размер мира в условных пикселях при zoom = 0. Совпадает с превью 1536×1024. */
export const WORLD_WIDTH = 1536;
export const WORLD_HEIGHT = 1024;

export const MIN_ZOOM = -2.5;
/** После 2× увеличиваем исходные тайлы; до 5.5× — для детального просмотра этажей зданий. */
export const MAX_ZOOM = 5.5;
export const SELECT_ZOOM = 2;

export const HEADER_HEIGHT = 68;
export const HEADER_HEIGHT_MOBILE = 60;
export const SIDEBAR_WIDTH = 356;
export const SIDEBAR_WIDTH_COMPACT = 332;
export const SIDEBAR_OFFSET = 12;
export const CARD_WIDTH = 388;
export const CARD_WIDTH_COMPACT = 344;
export const MOBILE_BREAKPOINT = 900;

/** Ширина реестра на текущей ширине окна (совпадает с CSS-переменной --sidebar-w). */
export function getSidebarWidth(): number {
  if (typeof window !== 'undefined' && window.innerWidth < 1200) return SIDEBAR_WIDTH_COMPACT;
  return SIDEBAR_WIDTH;
}

/** Ширина карточки метки на текущей ширине окна (совпадает с CSS-переменной --card-w). */
export function getCardWidth(): number {
  if (typeof window !== 'undefined' && window.innerWidth < 1200) return CARD_WIDTH_COMPACT;
  return CARD_WIDTH;
}

export type LatLngTuple = [lat: number, lng: number];

/**
 * Нормализованные координаты метки (fx, fy — доли ширины и высоты картинки
 * сверху вниз) → координаты Leaflet CRS.Simple. В CRS.Simple ось lat направлена
 * вверх, поэтому вертикаль инвертируется: fy = 0 — верх карты, fy = 1 — низ.
 */
export function placeToLatLng(place: Pick<Place, 'fx' | 'fy'>): LatLngTuple {
  return [(1 - place.fy) * WORLD_HEIGHT, place.fx * WORLD_WIDTH];
}

/**
 * Мягко разводит визуально наложенные метки (в пределах thresholdPx на карте 6144×4096)
 * по крошечному кольцу вокруг их центра, не изменяя исходные координаты fx/fy.
 */
export function spreadOverlaps<T extends Pick<Place, 'fx' | 'fy'>, K extends string | number>(
  items: readonly T[],
  keyOf: (item: T) => K,
  thresholdPx = 4.5,
): Map<K, LatLngTuple> {
  const result = new Map<K, LatLngTuple>();
  const n = items.length;
  if (n < 2) return result;

  const cellSize = Math.max(1, Math.ceil(thresholdPx));
  const xs = new Float64Array(n);
  const ys = new Float64Array(n);
  const buckets = new Map<number, number[]>();

  for (let i = 0; i < n; i++) {
    const x = items[i].fx * 6144;
    const y = items[i].fy * 4096;
    xs[i] = x;
    ys[i] = y;
    const cx = Math.floor(x / cellSize);
    const cy = Math.floor(y / cellSize);
    const h = cx * 65536 + cy;
    let bucket = buckets.get(h);
    if (!bucket) {
      bucket = [];
      buckets.set(h, bucket);
    }
    bucket.push(i);
  }

  const visited = new Uint8Array(n);
  const thresholdSq = thresholdPx * thresholdPx;

  for (let i = 0; i < n; i++) {
    if (visited[i]) continue;
    visited[i] = 1;
    const component = [i];
    for (let q = 0; q < component.length; q++) {
      const idx = component[q];
      const cx = Math.floor(xs[idx] / cellSize);
      const cy = Math.floor(ys[idx] / cellSize);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const bucket = buckets.get((cx + dx) * 65536 + (cy + dy));
          if (!bucket) continue;
          for (const j of bucket) {
            if (visited[j]) continue;
            const ddx = xs[idx] - xs[j];
            const ddy = ys[idx] - ys[j];
            if (ddx * ddx + ddy * ddy <= thresholdSq) {
              visited[j] = 1;
              component.push(j);
            }
          }
        }
      }
    }

    const size = component.length;
    if (size < 2) continue;

    component.sort((a, b) => {
      const ka = keyOf(items[a]);
      const kb = keyOf(items[b]);
      if (typeof ka === 'number' && typeof kb === 'number') return ka - kb;
      return String(ka).localeCompare(String(kb));
    });

    let sumLat = 0;
    let sumLng = 0;
    for (const idx of component) {
      const [lat, lng] = placeToLatLng(items[idx]);
      sumLat += lat;
      sumLng += lng;
    }
    const centerLat = sumLat / size;
    const centerLng = sumLng / size;
    const radius = size === 2 ? 2.8 : size === 3 ? 3.2 : 3.6;
    const startAngle = size === 2 ? 0 : Math.PI / 2;

    for (let k = 0; k < size; k++) {
      const angle = startAngle + (2 * Math.PI * k) / size;
      const lat = Math.min(WORLD_HEIGHT, Math.max(0, centerLat + Math.sin(angle) * radius));
      const lng = Math.min(WORLD_WIDTH, Math.max(0, centerLng + Math.cos(angle) * radius));
      result.set(keyOf(items[component[k]]), [lat, lng]);
    }
  }

  return result;
}

const ICON_VERSION = '4';

/** Ссылка на ассет из public/ с учётом base URL Vite. */
export function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const clean = path.replace(/^\//, '');
  return clean.startsWith('icons/') ? `${base}${clean}?v=${ICON_VERSION}` : `${base}${clean}`;
}

export interface ScaleBar {
  widthPx: number;
  label: string;
  meters: number;
}

const NICE_METERS = [25, 50, 100, 200, 250, 500, 1000, 2000, 3000];

/**
 * Подбирает круглую дистанцию для линейного масштаба.
 * 1536 px мира = 2400 м, значит 1 px мира = 1,5625 м.
 */
export function getScaleBar(zoom: number, maxWidthPx = 112, lang: string = 'ru'): ScaleBar {
  const metersPerScreenPx = 1.5625 / 2 ** zoom;
  let chosen = NICE_METERS[0];
  for (const meters of NICE_METERS) {
    if (meters / metersPerScreenPx <= maxWidthPx) chosen = meters;
  }
  const kmUnit = lang === 'ru' ? 'км' : 'km';
  const mUnit = lang === 'ru' ? 'м' : 'm';
  const label = chosen >= 1000 ? `${chosen / 1000} ${kmUnit}` : `${chosen} ${mUnit}`;
  return {
    widthPx: Math.round(chosen / metersPerScreenPx),
    label,
    meters: chosen,
  };
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
