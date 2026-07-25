import { describe, expect, it } from 'vitest';
import { analyzeProfile, compareName, generateNames, normalizeProfile } from '../src/engine.js';
import { SURNAMES } from '../src/data.js';
import { calcPillars } from '../src/domain/bazi/pillars.js';
import { loadState } from '../src/storage.js';

const BASE_PROFILE = {
  surname: '李',
  gender: 'neutral',
  birthDate: '2024-05-20',
  birthHour: 9,
  useTrueSolarTime: true,
  birthProvince: '北京市',
  birthLongitude: 116.4,
  style: 'balanced',
  count: 20
};

function memoryStorageWith(value) {
  return {
    getItem: () => JSON.stringify(value),
    setItem: () => {},
    removeItem: () => {}
  };
}

describe('review-report regressions', () => {
  it('keeps a persisted null longitude unknown instead of deriving a location value', () => {
    const profile = normalizeProfile({
      ...BASE_PROFILE,
      birthCity: '乌鲁木齐市',
      birthProvince: '新疆维吾尔自治区',
      birthLongitude: null
    });

    expect(profile.birthLongitude).toBeNull();
  });

  it('preserves an explicitly supplied zero longitude', () => {
    const profile = normalizeProfile({
      ...BASE_PROFILE,
      birthCity: '乌鲁木齐市',
      birthProvince: '新疆维吾尔自治区',
      birthLongitude: 0
    });

    expect(profile.birthLongitude).toBe(0);
  });

  it('moves the full chart to the prior solar date when true solar time crosses midnight', () => {
    const profile = {
      ...BASE_PROFILE,
      birthDate: '2024-05-20',
      birthHour: 0,
      birthLongitude: 87.6,
      birthProvince: '新疆维吾尔自治区',
      birthCity: '乌鲁木齐市'
    };
    const analysis = analyzeProfile(profile);
    const expected = calcPillars(new Date(2024, 5, 24), analysis.bazi.effectiveHour);

    expect(analysis.bazi.trueSolarDayOffset).toBe(-1);
    expect(analysis.bazi.solarDateLabel).toBe('2024-06-24');
    expect(analysis.bazi.pillars.day.text).toBe(expected.day.text);
  });

  it('keeps the original solar date in standard-time mode even when the unused correction crosses midnight', () => {
    const analysis = analyzeProfile({
      ...BASE_PROFILE,
      birthDate: '2024-05-20',
      birthHour: 0,
      birthLongitude: 87.6,
      birthProvince: '新疆维吾尔自治区',
      birthCity: '乌鲁木齐市',
      useTrueSolarTime: false
    });

    expect(analysis.bazi.trueSolarDayOffset).toBeNull();
    expect(analysis.bazi.effectiveHour).toBe(0);
    expect(analysis.bazi.solarDateLabel).toBe('2024-06-25');
  });

  it('contains only single-character surnames in the surname dataset', () => {
    expect(SURNAMES.every((surname) => [...surname.text].length === 1)).toBe(true);
  });

  it('preserves and blocks compound surname input instead of truncating it', () => {
    const profile = normalizeProfile({ ...BASE_PROFILE, surname: '欧阳' });

    expect(profile.surname).toBe('欧阳');
  });

  it('does not rewrite an original name that starts with a compound surname', () => {
    const profile = normalizeProfile({
      ...BASE_PROFILE,
      surname: '欧阳',
      originalName: '欧阳清言'
    });

    expect(profile.surname).toBe('欧阳');
    expect(profile.originalName).toBe('欧阳清言');
  });

  it('blocks comparison before compound-surname names can be rewritten', () => {
    const result = compareName({
      ...BASE_PROFILE,
      surname: '欧阳',
      originalName: '欧阳清言',
      compareTargetNames: ['欧阳安修']
    });

    expect(result.analysis.status).toBe('blocked');
    expect(result.analysis.input.originalName).toBe('欧阳清言');
    expect(result.original).toBeNull();
    expect(result.target).toBeNull();
  });

  it('rejects original names with more than two given-name characters', () => {
    expect(() => compareName({
      ...BASE_PROFILE,
      originalName: '李清言安',
      compareTargetNames: ['李清修']
    })).toThrow('名字最多支持两个字');
  });

  it('rejects comparison targets with more than two given-name characters', () => {
    expect(() => compareName({
      ...BASE_PROFILE,
      originalName: '李清言',
      compareTargetNames: ['李安修远']
    })).toThrow('名字最多支持两个字');
  });

  it('excludes raw dictionary glosses and punctuation-only meanings from generated candidates', () => {
    const profiles = [
      { ...BASE_PROFILE, surname: '李', gender: 'female', birthDate: '2024-05-01', style: 'poetic' },
      { ...BASE_PROFILE, surname: '王', gender: 'male', birthDate: '2024-05-01', style: 'balanced' },
      { ...BASE_PROFILE, surname: '张', gender: 'neutral', birthDate: '2024-05-01', style: 'modern' }
    ];
    const names = profiles.flatMap((profile) => generateNames(profile).names);

    for (const name of names) {
      expect(name.meaning).not.toMatch(/——见|本义[:：]|省声|：[。；，,\s]*$/);
    }
  });

  it('renders a numeric Wuge quality score instead of leaking an object', () => {
    const result = compareName({
      ...BASE_PROFILE,
      originalName: '李清言',
      compareTargetNames: ['李清修']
    });

    expect(result.original.scoringModel.note).toMatch(/【品质】数理\d+分/);
    expect(result.original.scoringModel.note).not.toContain('[object Object]');
  });

  it('drops malformed favorites and recent records while preserving valid entries', () => {
    const state = loadState(memoryStorageWith({
      favorites: [null, { name: { fullName: '李清言' } }, { name: {} }],
      recent: [null, { key: 'valid', profile: { surname: '李' } }, { key: '', profile: {} }]
    }));

    expect(state.favorites).toEqual([{ name: { fullName: '李清言' } }]);
    expect(state.recent).toEqual([{ key: 'valid', profile: { surname: '李' } }]);
  });
});
