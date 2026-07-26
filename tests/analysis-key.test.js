import { describe, expect, it } from 'vitest';
import {
  analysisMatchesProfile,
  createAnalysisKey
} from '../src/domain/analysis-key.js';

const BASE_PROFILE = {
  surname: '李',
  gender: 'female',
  birthDate: '1992-08-16',
  birthHour: 9,
  useTrueSolarTime: true,
  birthProvince: '北京市',
  birthCity: '北京市',
  birthLongitude: 116.4,
  style: 'balanced',
  generationChar: '明',
  count: 20,
  originalName: '李明月',
  ancestorNames: '李明山'
};

describe('createAnalysisKey', () => {
  it('serializes normalized analysis fields in their fixed order', () => {
    expect(createAnalysisKey(BASE_PROFILE)).toBe(
      JSON.stringify(['李', 'female', '1992-08-16', 9, true, 116.4, '明'])
    );
  });

  it.each([
    ['surname', '王'],
    ['gender', 'male'],
    ['birthDate', '1993-08-16'],
    ['birthHour', 10],
    ['useTrueSolarTime', false],
    ['birthLongitude', 121.47],
    ['generationChar', '华']
  ])('changes when the %s analysis field changes', (field, value) => {
    expect(createAnalysisKey({ ...BASE_PROFILE, [field]: value })).not.toBe(
      createAnalysisKey(BASE_PROFILE)
    );
  });

  it.each([
    ['style', 'classic'],
    ['count', 40],
    ['originalName', '李明华'],
    ['ancestorNames', '李明川'],
    ['birthProvince', '上海市'],
    ['birthCity', '上海市']
  ])('does not change when the %s non-analysis field changes', (field, value) => {
    expect(createAnalysisKey({ ...BASE_PROFILE, [field]: value })).toBe(
      createAnalysisKey(BASE_PROFILE)
    );
  });

  it('gives normalization-equivalent raw inputs the same key', () => {
    const rawEquivalent = {
      ...BASE_PROFILE,
      surname: '  李  ',
      birthHour: ' 9 ',
      useTrueSolarTime: 'true',
      birthLongitude: ' 116.4 ',
      generationChar: ' 明 '
    };

    expect(createAnalysisKey(rawEquivalent)).toBe(createAnalysisKey(BASE_PROFILE));
  });
});

describe('analysisMatchesProfile', () => {
  const matchingAnalysis = {
    status: 'complete',
    input: { ...BASE_PROFILE },
    summary: 'cached result'
  };

  it('reuses only a complete analysis with a matching normalized key', () => {
    expect(analysisMatchesProfile(matchingAnalysis, {
      ...BASE_PROFILE,
      surname: ' 李 ',
      birthHour: '9',
      birthLongitude: '116.4',
      style: 'modern'
    })).toBe(true);
  });

  it.each([
    ['partial analysis', { ...matchingAnalysis, status: 'partial' }],
    ['blocked analysis', { ...matchingAnalysis, status: 'blocked' }],
    ['mismatched analysis', {
      ...matchingAnalysis,
      input: { ...BASE_PROFILE, birthHour: 10 }
    }],
    ['null analysis', null]
  ])('rejects a %s cache', (_label, analysis) => {
    expect(analysisMatchesProfile(analysis, BASE_PROFILE)).toBe(false);
  });
});
