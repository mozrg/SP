import aliases from '../data/aliases.json';
import { DEFAULT_ACTIVE_KEYS, type CategoryKey } from '../data/categories';
import { sanitizeCategories, sanitizeIds } from './atlas';

export const STORAGE_KEY = 'silvernia-atlas:v2';
const NEW_DEFAULT_CATEGORIES: CategoryKey[] = ['adversary', 'commission', 'crisis'];
const MIGRATION_KEY = 'silvernia-atlas:cat-mig-v3';
const COLLECTIBLES_MIGRATION_KEY = 'silvernia-atlas:cat-mig-v4';
const COLLECTIBLES_NEW_DEFAULTS: CategoryKey[] = ['observation', 'mailbox'];

export interface PersistedState {
  version: 1 | 2 | 3;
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
  const activeSet = new Set<CategoryKey>(active ?? fallback.active);
  if (data.version === 1 && active && active.length > 0 && !store.getItem(MIGRATION_KEY)) {
    for (const key of NEW_DEFAULT_CATEGORIES) activeSet.add(key);
    try { store.setItem(MIGRATION_KEY, '1'); } catch { /* ignore */ }
  }
  if ((data.version === 1 || data.version === 2) && active && active.length > 0 && !store.getItem(COLLECTIBLES_MIGRATION_KEY)) {
    for (const key of COLLECTIBLES_NEW_DEFAULTS) activeSet.add(key);
    try { store.setItem(COLLECTIBLES_MIGRATION_KEY, '1'); } catch { /* ignore */ }
  }
  const migrate = (ids: unknown) => sanitizeIds(Array.isArray(ids)
    ? ids.map(id => typeof id === 'number' ? (aliases as Record<number, number>)[id] ?? id : id)
    : [], validIds);

  return {
    found: new Set(migrate(data.found)),
    favorites: new Set(migrate(data.favorites)),
    active: activeSet,
    hideFound: data.hideFound === true,
  };
}

export function saveSnapshot(
  snapshot: PersistedSnapshot,
  storage?: Storage,
  validIds?: ReadonlySet<number>,
): boolean {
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
    version: 3,
    found: [...snapshot.found].sort((a, b) => a - b),
    favorites: [...snapshot.favorites].sort((a, b) => a - b),
    active: [...snapshot.active],
    hideFound: snapshot.hideFound,
  };

  try {
    const old = store.getItem(STORAGE_KEY);
    if (old && validIds) {
      try {
        // Метки, которых нет в текущем каталоге, не удаляем: они вернутся после обновления.
        const previous = JSON.parse(old);
        for (const field of ['found', 'favorites'] as const) {
          const hidden = (Array.isArray(previous?.[field]) ? previous[field] : [])
            .filter((id: unknown): id is number => Number.isSafeInteger(id) && !validIds.has(id as number) && !Object.hasOwn(aliases, String(id)));
          data[field] = [...new Set([...data[field], ...hidden])];
        }
      } catch {
        // Повреждённую запись сохраняем в копию перед перезаписью.
        store.setItem(STORAGE_KEY + ':backup', old);
      }
    }
    store.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
