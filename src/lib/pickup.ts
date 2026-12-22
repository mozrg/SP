import type { Place } from './atlas';

// Один объект, взятый из двух источников каталога (дополнения имеют ID от 50e12).
export function isTwin(a: Place, b: Place) {
  return a.id < 100e12 && b.id < 100e12 && a.cat === b.cat && (a.id >= 50e12) !== (b.id >= 50e12) &&
    Math.hypot((a.fx - b.fx) * 6144, (a.fy - b.fy) * 4096) <= 8;
}

function findMatch(places: readonly Place[], category: string, x: number, y: number) {
  let best: Place | null = null;
  let distance = Infinity;
  let second = Infinity;
  const candidates: [Place, number][] = [];
  for (const place of places) {
    if (category === 'cache') {
      if (place.cat !== 'chest' || place.rawName !== 'Тайник на крыше') continue;
    } else if (category === 'parcel-retry') {
      // A late frame can confirm an existing parcel, never create a new one.
      if (place.cat !== 'lost-package') continue;
    } else if (category === 'small-reward') {
      // Balloons, mailboxes and small chests grant +10 without an F chest prompt.
      // Only accept a known target, with tighter bounds for indoor chests.
      if (place.cat !== 'balloon' && place.cat !== 'chest' && place.cat !== 'mailbox') continue;
    } else if (category === 'lock-reward') {
      if (place.cat !== 'puzzle' || place.rawName !== 'Испытание с замком') continue;
    } else if (category === 'task-reward' || category === 'puzzle-reward') {
      if (place.cat !== 'puzzle') continue;
    } else if (category === 'task-chest') {
      if (place.cat !== 'chest') continue;
    } else if (category === 'chest') {
      // Chests unlocked by a puzzle have one shared marker on the map.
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
  const limit = category === 'puzzle-reward' ? 45 :
    category === 'small-reward' && best?.cat === 'chest' ? 8 :
    category === 'interact' || category === 'nearby' ? 11 : 18;
  return distance <= limit && second - distance >= (distance <= 3 ? 3 : 5) ? best : null;
}

// Full-size map pixels. Keep previously found candidates in the comparison:
// repeated notifications must never advance to the next nearby object.
export function matchPickup(places: readonly Place[], category: string, x: number, y: number) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const hit = findMatch(places, category, x, y);
  if (hit || category !== 'task-reward') return hit;
  // Combat encounters and hostage rescues finish with a task checkmark but award a chest marker.
  return findMatch(places, 'task-chest', x, y);
}
