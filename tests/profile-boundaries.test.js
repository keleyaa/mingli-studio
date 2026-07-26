import { describe, expect, it } from 'vitest';
import { getLocalCalendarKey, normalizeProfile } from '../src/domain/profile.js';
import {
  UNKNOWN_BIRTH_HOUR,
  isKnownBirthHour,
  isSingleHanCharacter,
  isValidLongitude,
  normalizeBirthHour,
  normalizeBirthLongitude,
  normalizeText
} from '../src/domain/profile-boundaries.js';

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

  it('normalizes nullable text with string coercion and trimming', () => {
    expect(normalizeText(null)).toBe('');
    expect(normalizeText('  李  ')).toBe('李');
    expect(normalizeText(12)).toBe('12');
  });

  it('normalizes input before identifying exactly one Han character', () => {
    expect(isSingleHanCharacter('李')).toBe(true);
    expect(isSingleHanCharacter(' 李 ')).toBe(true);
    expect(isSingleHanCharacter(null)).toBe(false);
    expect(isSingleHanCharacter(undefined)).toBe(false);
    expect(isSingleHanCharacter('   ')).toBe(false);
    expect(isSingleHanCharacter('欧阳')).toBe(false);
    expect(isSingleHanCharacter('A')).toBe(false);
  });

  it('normalizes birth hours into known hours or the explicit unknown state', () => {
    expect(normalizeBirthHour(0)).toBe(0);
    expect(normalizeBirthHour(' 23 ')).toBe(23);
    expect(normalizeBirthHour('')).toBe(UNKNOWN_BIRTH_HOUR);
    expect(normalizeBirthHour(24)).toBe(UNKNOWN_BIRTH_HOUR);
    expect(normalizeBirthHour('9.5')).toBe(UNKNOWN_BIRTH_HOUR);
  });

  it('normalizes valid birth longitudes and discards invalid values', () => {
    expect(normalizeBirthLongitude(' 87.6 ')).toBe(87.6);
    expect(normalizeBirthLongitude(-180)).toBe(-180);
    expect(normalizeBirthLongitude(180)).toBe(180);
    expect(normalizeBirthLongitude('')).toBeNull();
    expect(normalizeBirthLongitude('181')).toBeNull();
    expect(normalizeBirthLongitude('1e2')).toBeNull();
  });

  it('distinguishes known hours and valid longitude values', () => {
    expect(isKnownBirthHour(23)).toBe(true);
    expect(isKnownBirthHour(23.5)).toBe(false);
    expect(isKnownBirthHour(UNKNOWN_BIRTH_HOUR)).toBe(false);
    expect(isValidLongitude(-180)).toBe(true);
    expect(isValidLongitude(180)).toBe(true);
    expect(isValidLongitude(180.1)).toBe(false);
    expect(isValidLongitude('120')).toBe(false);
  });
});
