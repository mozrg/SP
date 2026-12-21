import type { Place } from './atlas';

// Full-size map pixels. Keep previously found candidates in the comparison:
// repeated notifications must never advance to the next nearby object.
export function matchPickup(places: readonly Place[], category: string, x: number, y: number) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  let best: Place | null = null;
  let distance = Infinity;
  let second = Infinity;
  for (const place of places) {
    if (category === 'puzzle-reward') {
      if (place.cat !== 'puzzle') continue;
    } else if (category === 'chest') {
      // Chests unlocked by a puzzle have one shared marker on the map.
      if (place.cat !== 'chest' && place.cat !== 'puzzle') continue;
    } else if (category === 'interact') {
      if (place.category.group === 'city' && place.cat !== 'observation') continue;
    } else if (place.cat !== category) continue;
    const d = Math.hypot(place.fx * 6144 - x, place.fy * 4096 - y);
    if (d < distance) {
      second = distance;
      distance = d;
      best = place;
    } else if (d < second) second = d;
  }
  const limit = category === 'puzzle-reward' ? 45 : category === 'interact' ? 11 : 18;
  return distance <= limit && second - distance >= (distance <= 3 ? 3 : 5) ? best : null;
}
