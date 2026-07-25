import { describe, expect, it } from 'vitest';
import { getLocalCalendarKey, normalizeProfile } from '../src/domain/profile.js';

describe('profile input boundaries', () => {
  it('formats a local calendar key from local date parts', () => {
    const date = {
      getFullYear: () => 2026,
      getMonth: () => 6,
      getDate: () => 21
    };

    expect(getLocalCalendarKey(date)).toBe('2026-07-21');
  });

  it('keeps an invalid or missing longitude unknown instead of deriving a city default', () => {
    const profile = normalizeProfile({
      birthProvince: '新疆维吾尔自治区',
      birthCity: '乌鲁木齐市',
      birthLongitude: 999
    });

    expect(profile.birthLongitude).toBeNull();
  });

  it('preserves an explicit valid longitude without applying location lookup', () => {
    const profile = normalizeProfile({
      birthProvince: '新疆维吾尔自治区',
      birthCity: '乌鲁木齐市',
      birthLongitude: 87.6
    });

    expect(profile.birthLongitude).toBe(87.6);
  });
});
