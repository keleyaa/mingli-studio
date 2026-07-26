import { readFile } from 'node:fs/promises';
import { afterEach, describe, expect, it } from 'vitest';
import { loadState, saveState } from '../src/infrastructure/browser-storage.js';

const KEY = 'mingli-studio-v1';
const originalLocalStorageDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

function restoreLocalStorage() {
  if (originalLocalStorageDescriptor) {
    Object.defineProperty(globalThis, 'localStorage', originalLocalStorageDescriptor);
  } else {
    delete globalThis.localStorage;
  }
}

afterEach(restoreLocalStorage);

function memoryStorage(initial) {
  const data = new Map(initial === undefined ? [] : [[KEY, initial]]);
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    read: () => data.get(KEY),
    keys: () => [...data.keys()]
  };
}

describe('browser storage adapter', () => {
  it.each([
    { label: 'has no value', initial: undefined },
    { label: 'contains bad JSON', initial: '{bad' },
    { label: 'contains no profile', initial: JSON.stringify({}) },
    { label: 'contains a malformed profile', initial: JSON.stringify({ profile: null }) }
  ])('uses the fresh surname default when storage $label', ({ initial }) => {
    expect(loadState(memoryStorage(initial)).profile.surname).toBe('李');
  });

  it('round trips sanitized state under the existing key', () => {
    const storage = memoryStorage();

    saveState({ profile: { surname: '王' }, favorites: [null], recent: [] }, storage);

    expect(storage.keys()).toEqual([KEY]);
    expect(JSON.parse(storage.read()).favorites).toEqual([]);
    expect(loadState(storage).profile).toMatchObject({ surname: '王', count: 20 });
  });

  it('keeps a missing surname empty across persisted save and load', () => {
    const storage = memoryStorage();

    saveState({ profile: { birthDate: '2024-05-20', birthHour: 9 } }, storage);

    expect(JSON.parse(storage.read()).profile.surname).toBe('');
    expect(loadState(storage).profile.surname).toBe('');
  });

  it('falls back for bad JSON and storage method errors', () => {
    expect(loadState(memoryStorage('{bad'))).toMatchObject({ favorites: [], recent: [] });
    expect(() => loadState({ getItem: () => { throw new Error('denied'); } })).not.toThrow();
    expect(() => saveState({}, { setItem: () => { throw new Error('quota'); } })).not.toThrow();
  });

  it('silently ignores serialization errors', () => {
    const circular = {};
    circular.self = circular;

    expect(() => saveState({ profile: { circular } }, memoryStorage())).not.toThrow();
  });

  it('falls back when global localStorage is unavailable or throws while resolving', () => {
    delete globalThis.localStorage;

    expect(loadState()).toMatchObject({ favorites: [], recent: [] });
    expect(() => saveState({})).not.toThrow();

    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('blocked');
      }
    });

    expect(loadState()).toMatchObject({ favorites: [], recent: [] });
    expect(() => saveState({})).not.toThrow();
  });

  it('treats an explicit null storage as a no-op', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('should not be read');
      }
    });

    expect(loadState(null)).toMatchObject({ favorites: [], recent: [] });
    expect(() => saveState({}, null)).not.toThrow();
  });

  it('keeps the root storage facade limited to the legacy public API', async () => {
    const storage = await import('../src/storage.js');

    expect(Object.keys(storage).sort()).toEqual([
      'createFavorite', 'loadState', 'saveState', 'upsertRecent'
    ]);
  });

  it('makes the app store depend on the infrastructure adapter', async () => {
    const source = await readFile(new URL('../src/store/useAppStore.js', import.meta.url), 'utf8');

    expect(source).toContain('../infrastructure/browser-storage.js');
    expect(source).not.toContain('../domain/storage.js');
  });
});
