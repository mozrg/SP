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
  // а второй — на сундук-награду в 9–22 px рядом.
  return a.cat === 'puzzle' && d <= 22 && Boolean(a.rawName) !== Boolean(b.rawName);
}

export interface PickupMatchOptions<Id = number> {
  found?: ReadonlySet<Id>;
  recentFound?: ReadonlySet<Id>;
}

const CHALLENGE_CATEGORIES = new Set(['puzzle', 'boss', 'adversary', 'commission', 'crisis', 'dungeon']);
const COMBAT_CHALLENGE_CATEGORIES = new Set(['boss', 'adversary', 'commission', 'crisis']);
const BASIC_CHEST_NAMES = new Set(['Обычный сундук', 'Тайник на крыше', 'Праздничный сундук']);
const RICH_CHEST_NAMES = new Set(['Изысканный сундук', 'Великолепный сундук', 'Роскошный сундук']);
export const CO_LOCATED_STACK_CATEGORIES = new Set([
  'observation',
  'gold-mistletoe',
  'can-conch',
  'electrified-core',
  'whitesand',
  'cognito-sand',
]);

function isCoLocatedStack(a: Place, b: Place) {
  if (a.cat !== b.cat || !CO_LOCATED_STACK_CATEGORIES.has(a.cat)) return false;
  return Math.hypot((a.fx - b.fx) * 6144, (a.fy - b.fy) * 4096) <= 6;
}

function isCoLocatedIndoorStack(a: IndoorPoint, b: IndoorPoint) {
  if (a.cat !== b.cat || a.cat !== 'ounce') return false;
  return Math.hypot((a.fx - b.fx) * 6144, (a.fy - b.fy) * 4096) <= 6;
}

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
    // Exclude items collected earlier so an adjacent already-found marker never blocks
    // collecting its neighbor, while keeping items marked <2.2s ago to absorb duplicate toasts.
    if (skipOldFound && options!.found!.has(place.id) && !options?.recentFound?.has(place.id)) {
      continue;
    }
    if (category === 'cache') {
      if (place.cat !== 'chest' || place.rawName !== 'Тайник на крыше') continue;
    } else if (category === 'document-read') {
      if (place.cat !== 'document') continue;
    } else if (category === 'observation-read') {
      if (place.cat !== 'observation') continue;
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
    } else if (category === 'task-reward' || category === 'banner-challenge') {
      if (!CHALLENGE_CATEGORIES.has(place.cat)) continue;
    } else if (category === 'combat-challenge') {
      if (!COMBAT_CHALLENGE_CATEGORIES.has(place.cat)) continue;
    } else if (category === 'task-chest') {
      if (place.cat !== 'chest') continue;
    } else if (category === 'basic-chest') {
      if (place.cat !== 'chest' || (place.rawName && !BASIC_CHEST_NAMES.has(place.rawName))) continue;
    } else if (category === 'rich-chest') {
      if (place.cat !== 'chest' || !place.rawName || !RICH_CHEST_NAMES.has(place.rawName)) continue;
    } else if (category === 'rich-chest-or-puzzle') {
      const isRichChest = place.cat === 'chest' && Boolean(place.rawName && RICH_CHEST_NAMES.has(place.rawName));
      if (!isRichChest && place.cat !== 'puzzle') continue;
    } else if (category === 'loot-collectible') {
      if (place.cat !== 'chest' && place.cat !== 'balloon' && place.cat !== 'mailbox') continue;
    } else if (category === 'chest') {
      // Chests unlocked by a puzzle share a marker on the map.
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
  // Если в плотном скоплении (<= 6 px, например два уличных слуха на одной вывеске или
  // кучка электроядер/песка) один из соседей был отмечен только что (recentFound),
  // возвращаем его, чтобы дубликат награды не отметил второго соседа раньше времени.
  if (best && options?.recentFound?.size && CO_LOCATED_STACK_CATEGORIES.has(best.cat)) {
    const recentSibling = candidates.find(
      ([place]) => place !== best && options.recentFound!.has(place.id) && isCoLocatedStack(best!, place),
    );
    if (recentSibling) {
      best = recentSibling[0];
      distance = recentSibling[1];
    }
  }
  for (const [place, d] of candidates) {
    if (best && place !== best && !isTwin(best, place) && !isCoLocatedStack(best, place) && d < second) {
      second = d;
    }
  }
  const limit =
    category === 'boss' || category === 'adversary' || category === 'crisis' ? 68 :
    category === 'commission' || category === 'banner-challenge' || category === 'dungeon' ? 58 :
    category === 'puzzle-reward' || category === 'task-reward' || category === 'combat-challenge' ? 52 :
    category === 'balloon' || ((category === 'small-reward' || category === 'loot-collectible') && best?.cat === 'balloon') ? 48 :
    category === 'parcel-retry' ? 38 :
    category === 'lost-package' || category === 'teleporter' ? 36 :
    category === 'small-reward' && best?.cat === 'chest' ? 26 :
    category === 'small-reward' ? 28 :
    category === 'loot-collectible' ? 30 :
    category === 'lock-reward' ? 28 :
    category === 'cache' ? 24 :
    category === 'observation' ? 24 :
    category === 'observation-read' ? 20 :
    category === 'document-read' ? 16 :
    category === 'interact' && best?.cat === 'observation' ? 22 :
    category === 'interact' || category === 'nearby' ? 13 : 28;
  const margin = category === 'nearby' || category === 'interact'
    ? (distance <= 3 ? 3 : 5)
    : (distance <= 5 ? 2.5 : 4);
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
  if (category === 'banner-reward') {
    // Center "Получено" + loot banner: check an adjacent safe first, then any street
    // clearance/challenge/puzzle (Зачистка, Сильный противник, Поручение, Угроза, Головоломка),
    // and finally a Fine/Luxury chest (never let a street Basic Chest steal a commission banner!).
    return (
      findMatch(places, 'lock-reward', x, y, options) ??
      findMatch(places, 'banner-challenge', x, y, options) ??
      findMatch(places, 'rich-chest', x, y, options)
    );
  }
  if (category === 'chest-basic') {
    return (
      findMatch(places, 'basic-chest', x, y, options) ??
      findMatch(places, 'chest', x, y, options) ??
      findMatch(places, 'combat-challenge', x, y, options)
    );
  }
  if (category === 'chest-rich') {
    return (
      findMatch(places, 'rich-chest-or-puzzle', x, y, options) ??
      findMatch(places, 'chest', x, y, options) ??
      findMatch(places, 'combat-challenge', x, y, options)
    );
  }
  if (category === 'loot-rich') {
    return (
      findMatch(places, 'rich-chest-or-puzzle', x, y, options) ??
      findMatch(places, 'banner-challenge', x, y, options) ??
      findMatch(places, 'loot-collectible', x, y, options)
    );
  }
  if (category === 'loot-reward') {
    // Unclassified live Coins+Reputation feed (fast-pressed chest, balloon, mailbox, or event).
    return (
      findMatch(places, 'loot-collectible', x, y, options) ??
      findMatch(places, 'banner-challenge', x, y, options)
    );
  }
  if (category === 'ounce') {
    // Уличные слухи награждают ровно «Унции ×1000» без репутации — сначала проверяем
    // городской тайник с унциями, затем ближайший уличный слух.
    return (
      findMatch(places, 'ounce', x, y, options) ??
      findMatch(places, 'observation', x, y, options)
    );
  }
  if (category === 'document-read') {
    return (
      findMatch(places, 'document-read', x, y, options) ??
      findMatch(places, 'observation-read', x, y, options)
    );
  }
  const hit = findMatch(places, category, x, y, options);
  if (hit) return hit;
  if (category === 'task-reward') {
    // Combat encounters and hostage rescues finish with a task checkmark and can award a chest marker.
    return findMatch(places, 'task-chest', x, y, options);
  }
  if (category === 'chest') {
    // Opening the spawned reward chest of a street combat clearance / strong adversary / commission.
    return findMatch(places, 'combat-challenge', x, y, options);
  }
  return null;
}

function buildSamplePath(x: number, y: number, trail?: ReadonlyArray<[number, number]>): Array<[number, number]> {
  const samples: Array<[number, number]> = [[x, y]];
  if (!trail || trail.length === 0) return samples;
  let prevX = x;
  let prevY = y;
  for (const [tx, ty] of trail) {
    if (!Number.isFinite(tx) || !Number.isFinite(ty)) continue;
    if (Math.hypot(tx - prevX, ty - prevY) <= 55) {
      samples.push([(prevX + tx) / 2, (prevY + ty) / 2]);
    }
    samples.push([tx, ty]);
    prevX = tx;
    prevY = ty;
  }
  return samples;
}

const PASSIVE_LAG_FULL_CATEGORIES = new Set([
  'lost-package',
  'parcel-retry',
  'balloon',
  'puzzle-reward',
  'task-reward',
  'banner-reward',
  'boss',
  'adversary',
  'commission',
  'crisis',
  'dungeon',
  'observation',
  'teleporter',
]);

/**
 * Поиск отложенной награды по длинной траектории (4–20 сек назад), если игра зависла
 * или задержала показ наград. Чтобы случайно не отметить чужой неоткрытый сундук по пути,
 * для small-reward/loot-reward по пассивной траектории проверяем только воздушные шары
 * (сундуки и ящики ловятся по точным точкам нажатия F).
 */
export function matchDelayedPickup(
  places: readonly Place[],
  category: string,
  lagTrail: ReadonlyArray<[number, number]>,
  options?: PickupMatchOptions<number>,
): Place | null {
  if (!lagTrail || lagTrail.length === 0) return null;
  const effCategory =
    category === 'small-reward' || category === 'loot-reward'
      ? 'balloon'
      : category === 'loot-rich' || category === 'chest-rich' || category === 'chest-basic' || category === 'chest'
        ? 'banner-challenge'
        : PASSIVE_LAG_FULL_CATEGORIES.has(category)
          ? category
          : null;
  if (!effCategory) return null;
  for (const [sx, sy] of lagTrail) {
    if (!Number.isFinite(sx) || !Number.isFinite(sy)) continue;
    const hit = matchPickup(places, effCategory, sx, sy, options);
    if (hit) return hit;
  }
  return null;
}

export function matchDelayedIndoorPickup(
  points: readonly IndoorPoint[],
  category: string,
  lagTrail: ReadonlyArray<[number, number]>,
  activeFloorId?: string | null,
  options?: PickupMatchOptions<string>,
): IndoorPoint | null {
  if (!lagTrail || lagTrail.length === 0 || !PASSIVE_LAG_FULL_CATEGORIES.has(category)) return null;
  for (const [sx, sy] of lagTrail) {
    if (!Number.isFinite(sx) || !Number.isFinite(sy)) continue;
    const hit = matchIndoorPickup(points, category, sx, sy, activeFloorId, options);
    if (hit) return hit;
  }
  return null;
}

/**
 * Сначала ищет по текущей точке сбора, а при беге или верхом — проверяет точки
 * вдоль траектории движения за последние ~1,5 сек.
 */
export function matchPickupWithTrail(
  places: readonly Place[],
  category: string,
  x: number,
  y: number,
  trailOrPrevX?: number | ReadonlyArray<[number, number]>,
  prevY?: number,
  options?: PickupMatchOptions<number>,
): Place | null {
  const trail: ReadonlyArray<[number, number]> | undefined = Array.isArray(trailOrPrevX)
    ? trailOrPrevX
    : typeof trailOrPrevX === 'number' && typeof prevY === 'number'
      ? [[trailOrPrevX, prevY]]
      : undefined;
  const opts = Array.isArray(trailOrPrevX) ? (prevY as unknown as PickupMatchOptions<number> | undefined) : options;
  for (const [sx, sy] of buildSamplePath(x, y, trail)) {
    const hit = matchPickup(places, category, sx, sy, opts);
    if (hit) return hit;
  }
  return null;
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
    } else if (category === 'document-read') {
      if (pt.cat !== 'document') continue;
    } else if (category === 'parcel-retry' || category === 'lost-package') {
      if (pt.cat !== 'lost-package') continue;
    } else if (category === 'small-reward') {
      if (pt.cat !== 'chest') continue;
    } else if (category === 'puzzle-reward' || category === 'lock-reward') {
      if (pt.cat !== 'puzzle' && pt.cat !== 'chest') continue;
    } else if (category === 'task-reward' || category === 'banner-challenge') {
      if (pt.cat !== 'puzzle' && pt.cat !== 'boss') continue;
    } else if (category === 'task-chest') {
      if (pt.cat !== 'chest') continue;
    } else if (category === 'chest' || category === 'chest-basic' || category === 'chest-rich' || category === 'loot-rich') {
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
  if (best && options?.recentFound?.size && best.cat === 'ounce') {
    const recentSibling = candidates.find(
      ([pt]) => pt !== best && options.recentFound!.has(pt.id) && isCoLocatedIndoorStack(best!, pt),
    );
    if (recentSibling) {
      best = recentSibling[0];
      distance = recentSibling[1];
    }
  }
  for (const [pt, d] of candidates) {
    if (best && pt !== best && !isCoLocatedIndoorStack(best, pt) && d < second) second = d;
  }
  const limit = category === 'boss' ? 62 :
    category === 'puzzle-reward' || ((category === 'task-reward' || category === 'banner-challenge') && best?.cat === 'boss') ? 54 :
    category === 'teleporter' || category === 'lost-package' || category === 'parcel-retry' ? 34 :
    category === 'small-reward' ? 18 :
    category === 'document-read' || category === 'interact' || category === 'nearby' ? 16 : 28;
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
  if (category === 'banner-reward') {
    return (
      findIndoorMatch(points, 'banner-challenge', x, y, activeFloorId, options) ??
      findIndoorMatch(points, 'task-chest', x, y, activeFloorId, options)
    );
  }
  if (category === 'loot-reward') {
    return (
      findIndoorMatch(points, 'task-chest', x, y, activeFloorId, options) ??
      findIndoorMatch(points, 'banner-challenge', x, y, activeFloorId, options)
    );
  }
  const hit = findIndoorMatch(points, category, x, y, activeFloorId, options);
  if (hit) return hit;
  if (category === 'task-reward') return findIndoorMatch(points, 'task-chest', x, y, activeFloorId, options);
  if (category === 'chest') return findIndoorMatch(points, 'boss', x, y, activeFloorId, options);
  return null;
}

export function matchIndoorPickupWithTrail(
  points: readonly IndoorPoint[],
  category: string,
  x: number,
  y: number,
  activeFloorId?: string | null,
  trailOrPrevX?: number | ReadonlyArray<[number, number]>,
  prevY?: number,
  options?: PickupMatchOptions<string>,
): IndoorPoint | null {
  const trail: ReadonlyArray<[number, number]> | undefined = Array.isArray(trailOrPrevX)
    ? trailOrPrevX
    : typeof trailOrPrevX === 'number' && typeof prevY === 'number'
      ? [[trailOrPrevX, prevY]]
      : undefined;
  const opts = Array.isArray(trailOrPrevX) ? (prevY as unknown as PickupMatchOptions<string> | undefined) : options;
  for (const [sx, sy] of buildSamplePath(x, y, trail)) {
    const hit = matchIndoorPickup(points, category, sx, sy, activeFloorId, opts);
    if (hit) return hit;
  }
  return null;
}

const WIDE_MANUAL_CATEGORIES = new Set([
  'boss',
  'adversary',
  'commission',
  'crisis',
  'puzzle',
  'balloon',
  'lost-package',
  'teleporter',
  'chest',
  'dungeon',
]);

/**
 * Быстрая ручная отметка метки по горячей клавише (например F8) прямо под игроком:
 * выбирает ближайшую НЕНАЙДЕННУЮ метку без отклонения из-за соседней метки.
 * Сначала проверяет радиус 28 px (приоритет видимым категориям и коллекционным меткам),
 * затем 54 px для крупных событий, головоломок, шаров, посылок и сундуков.
 */
export function findManualMarkTarget(
  places: readonly Place[],
  x: number,
  y: number,
  found: ReadonlySet<number>,
  activeCategories?: ReadonlySet<string>,
  restrictDistrictId?: string | null,
): Place | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;

  const pickBest = (maxRadius: number, predicate: (p: Place) => boolean): Place | null => {
    let best: Place | null = null;
    let bestScore = Infinity;
    for (const p of places) {
      if (found.has(p.id)) continue;
      if (restrictDistrictId && p.district !== restrictDistrictId) continue;
      if (!predicate(p)) continue;
      const d = Math.hypot(p.fx * 6144 - x, p.fy * 4096 - y);
      if (d > maxRadius) continue;
      // Слегка предпочитаем метки, которые сейчас включены в фильтрах.
      const penalty = activeCategories && !activeCategories.has(p.cat) ? 5 : 0;
      const score = d + penalty;
      if (score < bestScore) {
        bestScore = score;
        best = p;
      }
    }
    return best;
  };

  // 1. Плотный радиус (28 px) — любые собираемые метки, события, ресурсы, когнито-пины, уличные слухи.
  const tight = pickBest(
    28,
    (p) => p.cat !== 'landmark' && p.cat !== 'shop',
  );
  if (tight) return tight;

  // 2. Расширенный радиус (54 px) — если игрок успел отойти на пару шагов от сундука, события, шара или посылки.
  const wide = pickBest(54, (p) => WIDE_MANUAL_CATEGORIES.has(p.cat));
  if (wide) return wide;

  // 3. В самом конце — если прямо под игроком (<= 18 px) активный магазин или ориентир.
  return pickBest(
    18,
    (p) => (p.cat === 'landmark' || p.cat === 'shop') && (!activeCategories || activeCategories.has(p.cat)),
  );
}

/**
 * Быстрая ручная отметка ненайденной точки в подземелье/помещении прямо под игроком.
 */
export function findManualIndoorMarkTarget(
  points: readonly IndoorPoint[],
  x: number,
  y: number,
  found: ReadonlySet<string>,
  activeFloorId?: string | null,
): IndoorPoint | null {
  if (!Number.isFinite(x) || !Number.isFinite(y) || points.length === 0) return null;
  let best: IndoorPoint | null = null;
  let bestScore = Infinity;
  for (const pt of points) {
    if (found.has(pt.id)) continue;
    if (pt.cat === 'landmark' || pt.cat === 'dungeon') continue;
    const rawD = Math.hypot(pt.fx * 6144 - x, pt.fy * 4096 - y);
    if (rawD > 42) continue;
    const floorPenalty = activeFloorId && pt.floors && !pt.floors.includes(activeFloorId) ? 6 : 0;
    const score = rawD + floorPenalty;
    if (score < bestScore) {
      bestScore = score;
      best = pt;
    }
  }
  return best;
}
