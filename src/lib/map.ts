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
