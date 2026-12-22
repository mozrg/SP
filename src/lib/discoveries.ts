import { CATEGORIES, CATEGORY_BY_SOURCE_INDEX } from '../data/categories';
import type { Place, RawPlaceRow } from './atlas';

const KEY = 'silvernia-discoveries:v1';
const BASE = 100_000_000_000_000;

export function loadDiscoveries(): RawPlaceRow[] {
  try {
    const rows: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    if (!Array.isArray(rows)) return [];
    const ids = new Set<number>();
    return rows.filter((row): row is RawPlaceRow => {
      if (!Array.isArray(row) || row.length !== 4) return false;
      const [id, source, x, y] = row;
      if (!Number.isSafeInteger(id) || id < BASE || ids.has(id) ||
          !Number.isInteger(source) || !CATEGORY_BY_SOURCE_INDEX[source] ||
          !Number.isFinite(x) || !Number.isFinite(y) || x <= 0 || y <= 0 || x >= 1 || y >= 1) return false;
      ids.add(id);
      return true;
    });
  } catch { return []; }
}

export function storeDiscoveries(rows: RawPlaceRow[]) {
  localStorage.setItem(KEY, JSON.stringify(rows));
}

export function clearDiscoveries() {
  try {
    localStorage.removeItem(KEY);
  } catch { /* ignore */ }
}

/**
 * Переносит отметки и избранное со старых авто-созданных дубликатов (discoveries)
 * на ближайшую настоящую метку той же категории в каталоге и очищает ключ.
 */
export function migrateLegacyDiscoveries(
  catalog: readonly Place[],
  found: ReadonlySet<number>,
  favorites: ReadonlySet<number>,
): { found: Set<number>; favorites: Set<number>; migrated: number } | null {
  const rows = loadDiscoveries();
  if (rows.length === 0) return null;

  const nextFound = new Set(found);
  const nextFavs = new Set(favorites);
  let migrated = 0;

  for (const [id, sourceIdx, fx, fy] of rows) {
    const wasFound = nextFound.delete(id);
    const wasFav = nextFavs.delete(id);
    if (!wasFound && !wasFav) continue;
    const cat = CATEGORY_BY_SOURCE_INDEX[sourceIdx]?.key;
    if (!cat) continue;
    let best: Place | null = null;
    let bestDist = 75;
    for (const place of catalog) {
      if (place.cat !== cat && !(cat === 'chest' && place.cat === 'puzzle')) continue;
      const d = Math.hypot((place.fx - fx) * 6144, (place.fy - fy) * 4096);
      if (d < bestDist) {
        bestDist = d;
        best = place;
      }
    }
    if (best) {
      if (wasFound) nextFound.add(best.id);
      if (wasFav) nextFavs.add(best.id);
      migrated += 1;
    }
  }

  clearDiscoveries();
  return { found: nextFound, favorites: nextFavs, migrated };
}

// No guessed category for unlabelled interactions. Nearby competing markers
// make this a matching problem, not evidence for a new marker.
export function discovery(places: readonly Place[], key: string, x: number, y: number): RawPlaceRow | null {
  if (key === 'ounce' || key === 'teleporter') return null;
  const category = CATEGORIES.find(c => c.key === key);
  if (!category || !(x > 0 && x < 6144 && y > 0 && y < 4096)) return null;
  if (places.some(p => (p.cat === key || (key === 'chest' && p.cat === 'puzzle')) &&
    Math.hypot(p.fx * 6144 - x, p.fy * 4096 - y) <= 18)) return null;
  const id = Math.max(BASE, ...places.map(p => p.id)) + 1;
  return [id, category.sourceIndex, x / 6144, y / 4096];
}

// Preserve a user's recorded location and ID when a map update supplies
// the same marker. Do not count the new catalogue entry a second time.
export function mergeDiscoveries(base: RawPlaceRow[], extra: RawPlaceRow[]) {
  if (!extra.length) return base;
  return [...base.filter(([id, type, x, y]) => id < 50e12 ||
    !extra.some(([, source, fx, fy]) => source === type &&
      Math.hypot((fx - x) * 6144, (fy - y) * 4096) <= 10)), ...extra];
}
