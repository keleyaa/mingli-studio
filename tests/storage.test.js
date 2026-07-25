import { describe, expect, it } from 'vitest';
import { createFavorite, loadState, saveState, upsertRecent } from '../src/storage.js';

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key)
  };
}

describe('storage', () => {
  it('keeps the root storage facade compatible', async () => {
    const storage = await import('../src/storage.js');

    expect(Object.keys(storage).sort()).toEqual([
      'createFavorite', 'loadState', 'saveState', 'upsertRecent'
    ]);
  });

  it('round trips state with defaults merged in', () => {
    const storage = memoryStorage();
    const favorite = createFavorite({ fullName: '李清言', score: 92 });

    saveState({ favorites: [favorite], recent: [] }, storage);
    const state = loadState(storage);

    expect(state.profile.count).toBe(20);
    expect(state.profile.useTrueSolarTime).toBe(false);
    expect(state.favorites[0].name.fullName).toBe('李清言');
  });

  it('deduplicates recent profiles by meaningful fields', () => {
    let state = loadState(memoryStorage());
    state = upsertRecent(state, { surname: '李', birthDate: '2024-05-20', birthHour: 9, birthCity: '', gender: 'neutral', style: 'balanced', generationChar: '' });
    state = upsertRecent(state, { surname: '李', birthDate: '2024-05-20', birthHour: 9, birthCity: '', gender: 'neutral', style: 'balanced', generationChar: '' });
    state = upsertRecent(state, { surname: '李', birthDate: '2024-05-20', birthHour: 11, birthCity: '', gender: 'neutral', style: 'balanced', generationChar: '' });

    expect(state.recent).toHaveLength(2);
  });

  it('treats different time modes as different recent records', () => {
    let state = loadState(memoryStorage());
    state = upsertRecent(state, { surname: '李', birthDate: '2024-05-20', birthHour: 9, useTrueSolarTime: true, birthCity: '', gender: 'neutral', style: 'balanced', generationChar: '' });
    state = upsertRecent(state, { surname: '李', birthDate: '2024-05-20', birthHour: 9, useTrueSolarTime: false, birthCity: '', gender: 'neutral', style: 'balanced', generationChar: '' });

    expect(state.recent).toHaveLength(2);
  });
});
