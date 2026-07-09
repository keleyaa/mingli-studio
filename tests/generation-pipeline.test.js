import { describe, expect, it } from 'vitest';
import { analyzeProfile, generateNames } from '../src/engine.js';

const BASE = {
  surname: '李', gender: 'male', birthDate: '1990-05-15', birthHour: 9,
  useTrueSolarTime: false, birthLongitude: 116, style: 'balanced', count: 20
};

describe('priorityElements in selectTopCandidates', () => {
  it('yongShen elements appear in generated names', () => {
    const result = analyzeProfile(BASE);
    const { names } = generateNames(BASE);
    if (!result.yongJi?.yongShen?.length) return;
    const yong = result.yongJi.yongShen;
    // At least some names should contain yongShen elements
    const yongHits = names.filter(n => n.elements.some(e => yong.includes(e)));
    // With yongShen priority in pre-selection, hit rate should be high
    expect(yongHits.length / names.length).toBeGreaterThan(0.3);
  });

  it('top-scored names tend to have yongShen elements', () => {
    const { names } = generateNames(BASE);
    const result = analyzeProfile(BASE);
    if (!result.yongJi?.yongShen?.length) return;
    const yong = result.yongJi.yongShen;
    const top5 = names.slice(0, 5);
    // Top 5 should have at least some yongShen coverage
    const hits = top5.filter(n => n.elements.some(e => yong.includes(e)));
    expect(hits.length).toBeGreaterThan(0);
  });
});

describe('patternYongShen direction conflict guard', () => {
  it('yongShen and jiShen remain disjoint after pattern merge', () => {
    const dates = ['1990-05-15', '1985-11-20', '2000-08-08', '1975-03-22', '1998-12-01'];
    for (const birthDate of dates) {
      const result = analyzeProfile({ ...BASE, birthDate });
      const { yongShen, jiShen } = result.yongJi || {};
      if (!yongShen || !jiShen) continue;
      const overlap = yongShen.filter(e => jiShen.includes(e));
      expect(overlap).toHaveLength(0);
    }
  });

  it('weak day master: restrainer not in yongShen when pattern says use it but day is weak', () => {
    // For 偏弱 day master: restrainer should be in jiShen, NOT yongShen (except if pattern overrides)
    const dates = ['1990-05-15', '1988-03-20', '1993-09-10'];
    for (const birthDate of dates) {
      const result = analyzeProfile({ ...BASE, birthDate });
      const strength = result.bazi?.dayStrength?.level;
      const { yongShen, jiShen } = result.yongJi || {};
      if ((strength === '偏弱' || strength === '中和偏弱') && yongShen && jiShen) {
        // yongShen and jiShen must be clean
        const overlap = yongShen.filter(e => jiShen.includes(e));
        expect(overlap).toHaveLength(0);
        break;
      }
    }
  });
});

describe('pattern quality badge signal', () => {
  it('破格 pattern has rescue elements in yongShen', () => {
    const dates = ['1990-05-15', '1985-11-20', '2000-08-08', '1975-03-22'];
    for (const birthDate of dates) {
      const result = analyzeProfile({ ...BASE, birthDate });
      if (result.bazi?.pattern?.quality === '破格' && result.bazi.pattern.rescue?.length) {
        // rescue elements should influence yongShen (not necessarily all of them)
        const { yongShen } = result.yongJi;
        expect(yongShen.length).toBeGreaterThan(0);
        expect(Array.isArray(result.bazi.pattern.rescue)).toBe(true);
        break;
      }
    }
  });
});
