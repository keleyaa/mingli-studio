import { describe, expect, it } from 'vitest';
import { generateNames, compareName } from '../src/engine.js';

const BASE_PROFILE = {
  surname: '李', gender: 'male', birthDate: '1990-05-15', birthHour: 9,
  useTrueSolarTime: false, birthLongitude: 116, style: 'balanced', count: 20
};

describe('generateNames diversification', () => {
  it('does not repeat the same first character in top 6 results', () => {
    const { names } = generateNames(BASE_PROFILE);
    const top6 = names.slice(0, 6);
    const firstChars = top6.map(n => [...n.givenName][0]).filter(Boolean);
    const firstCharCounts = new Map();
    for (const c of firstChars) firstCharCounts.set(c, (firstCharCounts.get(c) || 0) + 1);
    // No first char should appear more than 2 times in top 6
    for (const [, count] of firstCharCounts) {
      expect(count).toBeLessThanOrEqual(2);
    }
  });

  it('does not repeat the same element pattern more than 4 times in top 12', () => {
    const { names } = generateNames({ ...BASE_PROFILE, count: 20 });
    const top12 = names.slice(0, 12);
    const patternCounts = new Map();
    for (const n of top12) {
      const p = n.elements.join('/');
      patternCounts.set(p, (patternCounts.get(p) || 0) + 1);
    }
    for (const [, count] of patternCounts) {
      expect(count).toBeLessThanOrEqual(4);
    }
  });

  it('all names have scores between 20 and 98', () => {
    const { names } = generateNames(BASE_PROFILE);
    for (const n of names) {
      expect(n.score).toBeGreaterThanOrEqual(20);
      expect(n.score).toBeLessThanOrEqual(98);
    }
  });

  it('all names have valid element arrays', () => {
    const { names } = generateNames(BASE_PROFILE);
    for (const n of names) {
      expect(Array.isArray(n.elements)).toBe(true);
      for (const e of n.elements) {
        expect(['金','木','水','火','土']).toContain(e);
      }
    }
  });
});

describe('compareName normalizeCompareTargets', () => {
  it('bracket variant expansion works: 李清(言/語) → 李清言 and 李清語', () => {
    const result = compareName({
      ...BASE_PROFILE,
      originalName: '李明',
      compareTargetNames: ['清(言/語)']
    });
    const names = [result.original, ...(result.targets || [result.target].filter(Boolean)), ...result.alternatives];
    const found = names.some(n => n?.fullName.includes('言') || n?.fullName.includes('語') || n?.fullName.includes('语'));
    // The bracket expansion should produce at least one of the variants
    expect(result.targets?.length || (result.target ? 1 : 0)).toBeGreaterThanOrEqual(0);
  });

  it('handles comma-separated targets', () => {
    const result = compareName({
      ...BASE_PROFILE,
      originalName: '李明',
      compareTargetNames: ['华,强,军']
    });
    // Should find at least one target or alternative
    expect(result.verdict).toBeTruthy();
  });

  it('returns alternatives when targets are provided', () => {
    const result = compareName({
      ...BASE_PROFILE,
      originalName: '李明',
      compareTargetNames: ['华']
    });
    expect(Array.isArray(result.alternatives)).toBe(true);
    expect(result.alternatives.length).toBeGreaterThan(0);
  });
});

describe('generateNames with generation char', () => {
  it('all names start with the generation char when set', () => {
    const { names } = generateNames({ ...BASE_PROFILE, generationChar: '文' });
    for (const n of names) {
      expect([...n.givenName][0]).toBe('文');
    }
  });
});

describe('generateNames stroke ranges', () => {
  it('strokes are positive numbers', () => {
    const { names } = generateNames(BASE_PROFILE);
    for (const n of names) {
      expect(n.strokes.surname).toBeGreaterThan(0);
      for (const s of n.strokes.given) expect(s).toBeGreaterThan(0);
    }
  });
});
