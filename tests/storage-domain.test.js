import { describe, expect, it } from 'vitest';
import { createDefaultState, sanitizeState } from '../src/domain/storage.js';

describe('storage domain rules', () => {
  it('creates isolated default states', () => {
    const first = createDefaultState();
    const second = createDefaultState();

    first.profile.surname = '王';
    first.favorites.push({ name: { fullName: '王清言' } });
    first.recent.push({ key: 'first', profile: {} });

    expect(second).not.toBe(first);
    expect(second.profile).not.toBe(first.profile);
    expect(second.favorites).not.toBe(first.favorites);
    expect(second.recent).not.toBe(first.recent);
    expect(second.profile.surname).toBe('李');
    expect(second.favorites).toEqual([]);
    expect(second.recent).toEqual([]);
  });

  it.each([null, 'bad', [], { profile: null }, { profile: [] }])(
    'sanitizes malformed state %#',
    (value) => {
      const state = sanitizeState(value);

      expect(state.profile.count).toBe(20);
      expect(state.profile.useTrueSolarTime).toBe(false);
      expect(state.favorites).toEqual([]);
      expect(state.recent).toEqual([]);
    }
  );

  it('merges partial profiles and filters malformed persisted members', () => {
    const validFavorite = { name: { fullName: '王清言' }, savedAt: '2026-07-20T00:00:00.000Z' };
    const validRecent = { key: 'valid', profile: { surname: '王' }, at: '2026-07-20T00:00:00.000Z' };
    const state = sanitizeState({
      profile: { surname: '王', count: 30, persistedPreference: 'keep-me' },
      favorites: [null, validFavorite, { name: {} }],
      recent: [null, validRecent, { key: '', profile: {} }]
    });

    expect(state.profile).toMatchObject({
      surname: '王',
      count: 30,
      useTrueSolarTime: false,
      persistedPreference: 'keep-me'
    });
    expect(state.favorites).toEqual([validFavorite]);
    expect(state.recent).toEqual([validRecent]);
  });

  it('does not fill a missing surname inside an existing persisted profile', () => {
    const state = sanitizeState({
      profile: { birthDate: '2024-05-20', birthHour: 9 }
    });

    expect(state.profile.surname).toBe('');
  });
});
