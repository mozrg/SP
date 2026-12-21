import { DEFAULT_ACTIVE_KEYS, type CategoryKey } from '../data/categories';
import { sanitizeCategories, sanitizeIds } from './atlas';

export const STORAGE_KEY = 'silvernia-atlas:v2';

export interface PersistedState {
  version: 1;
  found: number[];
  favorites: number[];
  active: CategoryKey[];
  hideFound: boolean;
}

export interface PersistedSnapshot {
  found: ReadonlySet<number>;
  favorites: ReadonlySet<number>;
  active: ReadonlySet<CategoryKey>;
  hideFound: boolean;
}

export function createDefaultSnapshot(): PersistedSnapshot {
  return {
    found: new Set<number>(),
    favorites: new Set<number>(),
    active: new Set<CategoryKey>(DEFAULT_ACTIVE_KEYS),
    hideFound: false,
  };
}

/**
 * Читает прогресс из localStorage. Битые или устаревшие данные не ломают карту:
 * неподходящие поля заменяются значениями по умолчанию.
 */
export function loadSnapshot(validIds: ReadonlySet<number>, storage?: Storage): PersistedSnapshot {
  const fallback = createDefaultSnapshot();
  let store = storage;
  if (!store) {
    try {
      store = globalThis.localStorage;
    } catch {
      return fallback;
    }
  }
  if (!store) return fallback;

  let parsed: unknown;
  try {
    const raw = store.getItem(STORAGE_KEY) ?? store.getItem('silvernia-atlas:v1');
    if (!raw) return fallback;
    parsed = JSON.parse(raw);
  } catch {
    return fallback;
  }

  if (!parsed || typeof parsed !== 'object') return fallback;
  const data = parsed as Record<string, unknown>;
  const active = sanitizeCategories(data.active);

  return {
    found: new Set(sanitizeIds(data.found, validIds)),
    favorites: new Set(sanitizeIds(data.favorites, validIds)),
    active: new Set(active ?? fallback.active),
    hideFound: data.hideFound === true,
  };
}

export function saveSnapshot(snapshot: PersistedSnapshot, storage?: Storage): boolean {
  let store = storage;
  if (!store) {
    try {
      store = globalThis.localStorage;
    } catch {
      return false;
    }
  }
  if (!store) return false;

  const data: PersistedState = {
    version: 1,
    found: [...snapshot.found].sort((a, b) => a - b),
    favorites: [...snapshot.favorites].sort((a, b) => a - b),
    active: [...snapshot.active],
    hideFound: snapshot.hideFound,
  };

  try {
    store.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
