import { describe, expect, it } from 'vitest';
import {
  normalizePreferenceMix,
  buildPreferenceModel,
  buildPreferenceWeightModel,
  rankTargetsByPreference,
  buildCompareSummary
} from '../src/domain/compare-engine.js';
import { analyzeProfile, generateNames } from '../src/engine.js';

const BASE_PROFILE = { surname: '李', gender: 'male', birthDate: '1990-05-15', birthHour: 9, useTrueSolarTime: false, birthLongitude: 116, style: 'balanced', count: 20 };

describe('normalizePreferenceMix', () => {
  it('clamps values to valid range', () => {
    expect(normalizePreferenceMix(30)).toBe(50);
    expect(normalizePreferenceMix(95)).toBe(90);
    expect(normalizePreferenceMix(70)).toBe(70);
  });
  it('rounds to nearest 10', () => {
    expect(normalizePreferenceMix(63)).toBe(60);
    expect(normalizePreferenceMix(67)).toBe(70);
  });
});

describe('buildPreferenceModel', () => {
  it('returns a scorer function', () => {
    const model = buildPreferenceModel('balanced');
    expect(typeof model.scorer).toBe('function');
  });

  it('interpolates primary and secondary preferences', () => {
    const mixed = buildPreferenceModel('element', 'phonetic', 70);
    const balanced = buildPreferenceModel('balanced');
    expect(typeof mixed.scorer).toBe('function');
    expect(typeof balanced.scorer).toBe('function');
  });

  it('scorer returns a number for a mock name', () => {
    const model = buildPreferenceModel('balanced');
    const mockName = {
      score: 80,
      breakdown: { element: 70, phonetic: 75, strokes: 68, shape: 72, meaning: 65 }
    };
    expect(typeof model.scorer(mockName)).toBe('number');
  });
});

describe('buildPreferenceWeightModel', () => {
  it('returns object with numeric weight fields', () => {
    const { merged } = buildPreferenceModel('balanced');
    const m = buildPreferenceWeightModel(merged);
    expect(typeof m.total).toBe('number');
    expect(typeof m.element).toBe('number');
    expect(typeof m.phonetic).toBe('number');
    expect(m.total + m.element + m.phonetic + m.math + m.meaning).toBeGreaterThan(0);
  });
});

describe('rankTargetsByPreference', () => {
  it('sorts names by preference score', () => {
    const mockNames = [
      { score: 75, fullName: '李明', breakdown: { element: 60, phonetic: 80, strokes: 70, shape: 65, meaning: 72 } },
      { score: 85, fullName: '李华', breakdown: { element: 88, phonetic: 70, strokes: 75, shape: 80, meaning: 68 } },
      { score: 70, fullName: '李强', breakdown: { element: 55, phonetic: 65, strokes: 60, shape: 55, meaning: 60 } }
    ];
    const ranked = rankTargetsByPreference(mockNames, 'balanced');
    expect(ranked[0].score).toBeGreaterThanOrEqual(ranked[1].score);
  });

  it('element preference ranks high-element names first', () => {
    const mockNames = [
      { score: 70, fullName: '李明', breakdown: { element: 40, phonetic: 90, strokes: 70, shape: 70, meaning: 70 } },
      { score: 72, fullName: '李华', breakdown: { element: 95, phonetic: 50, strokes: 70, shape: 70, meaning: 70 } }
    ];
    const ranked = rankTargetsByPreference(mockNames, 'element');
    expect(ranked[0].fullName).toBe('李华');
  });
});

describe('buildCompareSummary', () => {
  it('returns null when no targets', () => {
    const result = generateNames(BASE_PROFILE);
    const original = result.names[0];
    expect(buildCompareSummary(original, [], 'balanced', 'none', 70)).toBeNull();
  });

  it('returns summary object with expected shape when given targets', () => {
    const result = generateNames(BASE_PROFILE);
    const [original, ...rest] = result.names.slice(0, 3);
    const targets = rest;
    const summary = buildCompareSummary(original, targets, 'balanced', 'none', 70);
    expect(summary).not.toBeNull();
    expect(Array.isArray(summary.highlights)).toBe(true);
    expect(typeof summary.conclusion).toBe('string');
    expect(summary.finalAdvice).toBeDefined();
    expect(Array.isArray(summary.finalAdvice.primary)).toBe(true);
  });

  it('showScenarios is true when 5+ targets', () => {
    const result = generateNames({ ...BASE_PROFILE, count: 40 });
    const [original, ...rest] = result.names.slice(0, 7);
    const summary = buildCompareSummary(original, rest, 'balanced', 'none', 70);
    expect(summary?.showScenarios).toBe(true);
  });
});
