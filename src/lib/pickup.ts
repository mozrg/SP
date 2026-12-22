import type { Place } from './atlas';
import type { IndoorPoint } from '../data/locations';

// Один объект, взятый из двух источников каталога (дополнения имеют ID от 50e12).
export function isTwin(a: Place, b: Place) {
  if (!(a.id < 100e12 && b.id < 100e12 && a.cat === b.cat && (a.id >= 50e12) !== (b.id >= 50e12))) {
    return false;
  }
  const d = Math.hypot((a.fx - b.fx) * 6144, (a.fy - b.fy) * 4096);
  if (d <= 8) return true;
  // В «Отключении сети» и «Запуске спинотрода» один источник ставит метку на пульт,
  // а второй — на сундук-награду в 9–19 px рядом.
  return a.cat === 'puzzle' && d <= 20 && Boolean(a.rawName) !== Boolean(b.rawName);
}

export interface PickupMatchOptions<Id = number> {
  found?: ReadonlySet<Id>;
  recentFound?: ReadonlySet<Id>;
}

const CHALLENGE_CATEGORIES = new Set(['puzzle', 'boss', 'adversary', 'commission', 'crisis']);

function findMatch(
  places: readonly Place[],
  category: string,
  x: number,
  y: number,
  options?: PickupMatchOptions<number>,
) {
  let best: Place | null = null;
  let distance = Infinity;
  let second = Infinity;
  const candidates: [Place, number][] = [];
  const skipOldFound = Boolean(options?.found && category !== 'nearby');

  for (const place of places) {
    // Exclude items collected long ago so an adjacent already-found marker never blocks
    // collecting its neighbor, while keeping items marked <6s ago to absorb duplicate toasts.
    if (skipOldFound && options!.found!.has(place.id) && !options?.recentFound?.has(place.id)) {
      continue;
    }
    if (category === 'cache') {
      if (place.cat !== 'chest' || place.rawName !== 'Тайник на крыше') continue;
    } else if (category === 'parcel-retry') {
      // A late frame can confirm an existing parcel, never create a new one.
      if (place.cat !== 'lost-package') continue;
    } else if (category === 'small-reward') {
      // Balloons, mailboxes and small chests grant +10 without an F chest prompt.
      if (place.cat !== 'balloon' && place.cat !== 'chest' && place.cat !== 'mailbox') continue;
    } else if (category === 'lock-reward') {
      if (place.cat !== 'puzzle' || place.rawName !== 'Испытание с замком') continue;
    } else if (category === 'puzzle-reward') {
      if (place.cat !== 'puzzle') continue;
    } else if (category === 'task-reward') {
      if (!CHALLENGE_CATEGORIES.has(place.cat)) continue;
    } else if (category === 'task-chest') {
      if (place.cat !== 'chest') continue;
    } else if (category === 'chest') {
      // Chests unlocked by a puzzle or street challenge share a marker on the map.
      if (place.cat !== 'chest' && place.cat !== 'puzzle') continue;
    } else if (category === 'nearby' || category === 'interact') {
      if (place.category.group === 'city' && place.cat !== 'observation') continue;
      // A food or dialogue prompt can be on top of a collectible. Keep the
      // hint on the map, but require its own evidence to mark it collected.
      if (category === 'interact' && ['chest', 'puzzle', 'lost-package', 'balloon'].includes(place.cat)) continue;
    } else if (place.cat !== category) continue;
    const d = Math.hypot(place.fx * 6144 - x, place.fy * 4096 - y);
    candidates.push([place, d]);
    if (d < distance) {
      distance = d;
      best = place;
    }
  }
  for (const [place, d] of candidates) {
    if (best && place !== best && !isTwin(best, place) && d < second) second = d;
  }
  const limit =
    category === 'puzzle-reward' || category === 'task-reward' ? 48 :
    category === 'balloon' || (category === 'small-reward' && best?.cat === 'balloon') ? 42 :
    category === 'parcel-retry' ? 36 :
    category === 'lost-package' || category === 'teleporter' ? 34 :
    category === 'small-reward' && best?.cat === 'chest' ? 18 :
    category === 'small-reward' ? 26 :
    category === 'lock-reward' || category === 'cache' ? 26 :
    category === 'interact' || category === 'nearby' ? 13 : 28;
  const margin = category === 'nearby' || category === 'interact'
    ? (distance <= 3 ? 3 : 5)
    : (distance <= 4 ? 2.5 : 4);
  if (!(distance <= limit && second - distance >= margin && best)) return null;
  if (!best.rawName && best.cat === 'puzzle') {
    const namedTwin = candidates.find(([place]) => place !== best && Boolean(place.rawName) && isTwin(best!, place))?.[0];
    if (namedTwin) return namedTwin;
  }
  return best;
}

// Full-size map pixels.
export function matchPickup(
  places: readonly Place[],
  category: string,
  x: number,
  y: number,
  options?: PickupMatchOptions<number>,
) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const hit = findMatch(places, category, x, y, options);
  if (hit || category !== 'task-reward') return hit;
  // Combat encounters and hostage rescues finish with a task checkmark and can award a chest marker.
  return findMatch(places, 'task-chest', x, y, options);
}

/**
 * Сначала ищет по текущей точке сбора, а при беге — также проверяет середину и
 * точку на ~1 сек раньше из буфера траектории (prevX, prevY).
 */
export function matchPickupWithTrail(
  places: readonly Place[],
  category: string,
  x: number,
  y: number,
  prevX?: number,
  prevY?: number,
  options?: PickupMatchOptions<number>,
): Place | null {
  const direct = matchPickup(places, category, x, y, options);
  if (direct) return direct;
  if (!Number.isFinite(prevX) || !Number.isFinite(prevY)) return null;
  const mid = matchPickup(places, category, (x + prevX!) / 2, (y + prevY!) / 2, options);
  if (mid) return mid;
  return matchPickup(places, category, prevX!, prevY!, options);
}

export function hasNearbyIndoorPoint(
  points: readonly IndoorPoint[],
  x: number,
  y: number,
  radius = 35,
): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  for (const pt of points) {
    if (Math.hypot(pt.fx * 6144 - x, pt.fy * 4096 - y) <= radius) return true;
  }
  return false;
}

function findIndoorMatch(
  points: readonly IndoorPoint[],
  category: string,
  x: number,
  y: number,
  activeFloorId?: string | null,
  options?: PickupMatchOptions<string>,
): IndoorPoint | null {
  let best: IndoorPoint | null = null;
  let distance = Infinity;
  let second = Infinity;
  const candidates: [IndoorPoint, number][] = [];
  const skipOldFound = Boolean(options?.found && category !== 'nearby');

  for (const pt of points) {
    if (skipOldFound && options!.found!.has(pt.id) && !options?.recentFound?.has(pt.id)) {
      continue;
    }
    if (category === 'cache') {
      if (pt.cat !== 'ounce' && pt.cat !== 'chest') continue;
    } else if (category === 'parcel-retry' || category === 'lost-package') {
      if (pt.cat !== 'lost-package') continue;
    } else if (category === 'small-reward') {
      if (pt.cat !== 'chest') continue;
    } else if (category === 'puzzle-reward' || category === 'lock-reward') {
      if (pt.cat !== 'puzzle') continue;
    } else if (category === 'task-reward') {
      if (pt.cat !== 'puzzle' && pt.cat !== 'boss') continue;
    } else if (category === 'task-chest') {
      if (pt.cat !== 'chest') continue;
    } else if (category === 'chest') {
      if (pt.cat !== 'chest' && pt.cat !== 'puzzle') continue;
    } else if (category === 'interact') {
      if (!['document', 'ounce', 'teleporter'].includes(pt.cat)) continue;
    } else if (category === 'nearby') {
      if (pt.cat === 'landmark' || pt.cat === 'dungeon') continue;
    } else if (pt.cat !== category) continue;

    const rawD = Math.hypot(pt.fx * 6144 - x, pt.fy * 4096 - y);
    // Слегка штрафуем метки, явно относящиеся к другому уровню в многоуровневом зале.
    const floorPenalty = activeFloorId && pt.floors && !pt.floors.includes(activeFloorId) ? 6 : 0;
    const d = rawD + floorPenalty;
    candidates.push([pt, d]);
    if (d < distance) {
      distance = d;
      best = pt;
    }
  }
  for (const [pt, d] of candidates) {
    if (best && pt !== best && d < second) second = d;
  }
  const limit = category === 'puzzle-reward' || (category === 'task-reward' && best?.cat === 'boss') ? 48 :
    category === 'teleporter' || category === 'lost-package' || category === 'parcel-retry' ? 32 :
    category === 'small-reward' ? 18 :
    category === 'interact' || category === 'nearby' ? 16 : 26;
  return distance <= limit && second - distance >= (distance <= 4 ? 2 : 3.5) ? best : null;
}

export function matchIndoorPickup(
  points: readonly IndoorPoint[],
  category: string,
  x: number,
  y: number,
  activeFloorId?: string | null,
  options?: PickupMatchOptions<string>,
): IndoorPoint | null {
  if (!Number.isFinite(x) || !Number.isFinite(y) || points.length === 0) return null;
  const hit = findIndoorMatch(points, category, x, y, activeFloorId, options);
  if (hit || category !== 'task-reward') return hit;
  return findIndoorMatch(points, 'task-chest', x, y, activeFloorId, options);
}

export function matchIndoorPickupWithTrail(
  points: readonly IndoorPoint[],
  category: string,
  x: number,
  y: number,
  activeFloorId?: string | null,
  prevX?: number,
  prevY?: number,
  options?: PickupMatchOptions<string>,
): IndoorPoint | null {
  const direct = matchIndoorPickup(points, category, x, y, activeFloorId, options);
  if (direct) return direct;
  if (!Number.isFinite(prevX) || !Number.isFinite(prevY)) return null;
  const mid = matchIndoorPickup(points, category, (x + prevX!) / 2, (y + prevY!) / 2, activeFloorId, options);
  if (mid) return mid;
  return matchIndoorPickup(points, category, prevX!, prevY!, activeFloorId, options);
}
