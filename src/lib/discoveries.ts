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
