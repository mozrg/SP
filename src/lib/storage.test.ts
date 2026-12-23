import { describe, expect, it } from 'vitest';
import { DEFAULT_ACTIVE_KEYS } from '../data/categories';
import {
  createDefaultSnapshot,
  loadSnapshot,
  saveSnapshot,
  STORAGE_KEY,
  type PersistedSnapshot,
} from './storage';

class MemoryStorage implements Storage {
  private data = new Map<string, string>();
  public failWrites = false;

  get length(): number {
    return this.data.size;
  }

  clear(): void {
    this.data.clear();
  }

  getItem(key: string): string | null {
    return this.data.has(key) ? this.data.get(key)! : null;
  }

  key(index: number): string | null {
    return [...this.data.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }

  setItem(key: string, value: string): void {
    if (this.failWrites) throw new Error('QuotaExceededError');
    this.data.set(key, value);
  }
}

const VALID_IDS = new Set([101, 102, 103]);

describe('localStorage: прогресс исследования', () => {
  it('по умолчанию включает 21 стартовую категорию и пустые отметки', () => {
    const snapshot = loadSnapshot(VALID_IDS, new MemoryStorage());
    expect(snapshot.found.size).toBe(0);
    expect(snapshot.favorites.size).toBe(0);
    expect([...snapshot.active]).toEqual(DEFAULT_ACTIVE_KEYS);
    expect(snapshot.active.size).toBe(21);
    expect(snapshot.hideFound).toBe(false);
  });

  it('сохраняет и восстанавливает отметки, избранное, фильтры и настройку', () => {
    const storage = new MemoryStorage();
    const snapshot: PersistedSnapshot = {
      found: new Set([102, 101]),
      favorites: new Set([103]),
      active: new Set(['chest', 'teleporter']),
      hideFound: true,
    };
    expect(saveSnapshot(snapshot, storage)).toBe(true);

    const raw = JSON.parse(storage.getItem(STORAGE_KEY) ?? '{}');
    expect(raw.version).toBe(3);
    expect(raw.found).toEqual([101, 102]);
    expect(raw.active).toEqual(['chest', 'teleporter']);

    const loaded = loadSnapshot(VALID_IDS, storage);
    expect([...loaded.found].sort()).toEqual([101, 102]);
    expect([...loaded.favorites]).toEqual([103]);
    expect([...loaded.active]).toEqual(['chest', 'teleporter']);
    expect(loaded.hideFound).toBe(true);
  });

  it('не падает на битом JSON и возвращает значения по умолчанию', () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, '{oops');
    const loaded = loadSnapshot(VALID_IDS, storage);
    expect(loaded.found.size).toBe(0);
    expect([...loaded.active]).toEqual(DEFAULT_ACTIVE_KEYS);
    expect(loaded.hideFound).toBe(false);
  });

  it('отфильтровывает неизвестные ID и категории', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        found: [101, 999, '102', 'abc', null],
        favorites: [103, 103, -5],
        active: ['chest', 'unknown-category', 42],
        hideFound: 'yes',
      }),
    );
    const loaded = loadSnapshot(VALID_IDS, storage);
    expect([...loaded.found].sort()).toEqual([101, 102]);
    expect([...loaded.favorites]).toEqual([103]);
    expect([...loaded.active]).toEqual(['chest']);
    expect(loaded.hideFound).toBe(false);
  });

  it('уважает пустой набор включённых категорий', () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify({ found: [], favorites: [], active: [], hideFound: false }));
    const loaded = loadSnapshot(VALID_IDS, storage);
    expect(loaded.active.size).toBe(0);
  });

  it('подставляет стартовые категории, если поле active отсутствует или не массив', () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify({ found: [101], active: 'chest' }));
    const loaded = loadSnapshot(VALID_IDS, storage);
    expect([...loaded.active]).toEqual(DEFAULT_ACTIVE_KEYS);
    expect([...loaded.found]).toEqual([101]);
  });

  it('возвращает false при ошибке записи и не бросает исключение', () => {
    const storage = new MemoryStorage();
    storage.failWrites = true;
    expect(saveSnapshot(createDefaultSnapshot(), storage)).toBe(false);
  });

  it('однократно включает новые категории при обновлении с версий 1 и 2', () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify({
      version: 1,
      found: [101],
      favorites: [],
      active: ['chest', 'boss'],
      hideFound: false,
    }));
    const upgraded = loadSnapshot(VALID_IDS, storage);
    expect([...upgraded.active]).toEqual(['chest', 'boss', 'adversary', 'commission', 'crisis', 'observation', 'mailbox']);
    saveSnapshot({ ...upgraded, active: new Set(['chest']) }, storage, VALID_IDS);
    const reloaded = loadSnapshot(VALID_IDS, storage);
    expect([...reloaded.active]).toEqual(['chest']);

    const storageV2 = new MemoryStorage();
    storageV2.setItem(STORAGE_KEY, JSON.stringify({
      version: 2,
      found: [101],
      favorites: [],
      active: ['chest', 'boss'],
      hideFound: false,
    }));
    const upgradedV2 = loadSnapshot(VALID_IDS, storageV2);
    expect([...upgradedV2.active]).toEqual(['chest', 'boss', 'observation', 'mailbox']);
    saveSnapshot({ ...upgradedV2, active: new Set(['chest']) }, storageV2, VALID_IDS);
    expect([...loadSnapshot(VALID_IDS, storageV2).active]).toEqual(['chest']);
  });

  it('умеет работать без localStorage', () => {
    const snapshot = loadSnapshot(VALID_IDS, {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => undefined,
    } as unknown as Storage);
    expect(snapshot.found.size).toBe(0);
    expect(snapshot.active.size).toBe(DEFAULT_ACTIVE_KEYS.length);
  });
});
it('переносит обе версии одной загадки и сохраняет скрытые записи', () => {
  const storage = new MemoryStorage();
  const valid = new Set([800111033]);
  storage.setItem(STORAGE_KEY, JSON.stringify({
    found: [51000011244601, 800111033, 99], favorites: [51000011244601],
  }));
  const snapshot = loadSnapshot(valid, storage);
  expect([...snapshot.found]).toEqual([800111033]);
  expect([...snapshot.favorites]).toEqual([800111033]);
  saveSnapshot(snapshot, storage, valid);
  expect(JSON.parse(storage.getItem(STORAGE_KEY)!).found).toEqual([800111033, 99]);
});

it('объединяет отметки и избранное для шаров и их прежних сундуков', () => {
  const storage = new MemoryStorage();
  const valid = new Set([300103, 16000000304003]);
  storage.setItem(STORAGE_KEY, JSON.stringify({
    found: [50000000300103, 300103, 50000000304003], favorites: [50000000300103],
  }));
  const snapshot = loadSnapshot(valid, storage);
  expect([...snapshot.found]).toEqual([300103, 16000000304003]);
  expect([...snapshot.favorites]).toEqual([300103]);
  saveSnapshot(snapshot, storage, valid);
  expect(JSON.parse(storage.getItem(STORAGE_KEY)!).found).toEqual([300103, 16000000304003]);
});
