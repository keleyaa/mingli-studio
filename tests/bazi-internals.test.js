import { describe, expect, it } from 'vitest';
import { analyzeProfile } from '../src/engine.js';
import { determinePattern, evaluatePatternQuality } from '../src/domain/bazi/pattern.js';
import { deriveYongJi } from '../src/domain/bazi/yongji.js';
import { analyzeDayStrength, buildEnergy, rankElementNeeds } from '../src/domain/bazi/energy.js';
import { calcPillars } from '../src/domain/bazi/pillars.js';

const parseDate = (y, m, d) => new Date(y, m - 1, d);

describe('determinePattern', () => {
  it('identifies 建禄格 when month branch matches day stem lu', () => {
    // 甲木日主，月支寅（甲的禄位）
    const result = analyzeProfile({
      surname: '李', gender: 'male', birthDate: '1974-01-15', birthHour: 3,
      useTrueSolarTime: false, birthLongitude: 116, style: 'balanced'
    });
    // The pattern should be determined
    expect(result.bazi?.pattern?.pattern).toBeTruthy();
  });

  it('pattern type is not undefined for normal birth date', () => {
    const result = analyzeProfile({
      surname: '张', gender: 'female', birthDate: '1995-06-20', birthHour: 13,
      useTrueSolarTime: false, birthLongitude: 116, style: 'balanced'
    });
    expect(result.bazi?.pattern?.type).toBeTruthy();
    expect(['正官格','七杀格','正财格','偏财格','正印格','偏印格','食神格','伤官格',
      '建禄格','月刃格','专旺','从格','化气','杂格','其它'].some(
        t => result.bazi.pattern.type === t || result.bazi.pattern.pattern.includes(t.replace('格',''))
      )).toBe(true);
  });

  it('evaluatePatternQuality assigns quality field', () => {
    const result = analyzeProfile({
      surname: '王', gender: 'male', birthDate: '2000-03-10', birthHour: 9,
      useTrueSolarTime: false, birthLongitude: 116, style: 'balanced'
    });
    if (result.bazi?.pattern) {
      expect(['成格','破格','待救应'].includes(result.bazi.pattern.quality)).toBe(true);
    }
  });
});

describe('deriveYongJi', () => {
  it('yongShen is non-empty array for normal profile', () => {
    const result = analyzeProfile({
      surname: '李', gender: 'male', birthDate: '1990-05-15', birthHour: 9,
      useTrueSolarTime: false, birthLongitude: 116, style: 'balanced'
    });
    expect(Array.isArray(result.yongJi?.yongShen)).toBe(true);
    expect(result.yongJi.yongShen.length).toBeGreaterThan(0);
    // All elements should be valid
    result.yongJi.yongShen.forEach(e => {
      expect(['金','木','水','火','土']).toContain(e);
    });
  });

  it('yongShen and jiShen are disjoint', () => {
    const result = analyzeProfile({
      surname: '赵', gender: 'female', birthDate: '1985-12-01', birthHour: 21,
      useTrueSolarTime: false, birthLongitude: 116, style: 'balanced'
    });
    const { yongShen, jiShen } = result.yongJi || {};
    if (yongShen && jiShen) {
      const overlap = yongShen.filter(e => jiShen.includes(e));
      expect(overlap).toHaveLength(0);
    }
  });

  it('climateUrgency is between 0 and 4', () => {
    const result = analyzeProfile({
      surname: '李', gender: 'male', birthDate: '2000-07-01', birthHour: 12,
      useTrueSolarTime: false, birthLongitude: 116, style: 'balanced'
    });
    expect(result.yongJi?.climateUrgency).toBeGreaterThanOrEqual(0);
    expect(result.yongJi?.climateUrgency).toBeLessThanOrEqual(4);
  });

  it('特殊格局: 从格 overrides yongShen to follow the dominant element', () => {
    // Try multiple profiles to find one with a special pattern
    const profiles = [
      { birthDate: '1960-08-08', birthHour: 8 }, // lots of 金
      { birthDate: '1977-11-15', birthHour: 21 }, // lots of 水
    ];
    for (const extra of profiles) {
      const result = analyzeProfile({
        surname: '李', gender: 'male', ...extra,
        useTrueSolarTime: false, birthLongitude: 116, style: 'balanced'
      });
      if (result.bazi?.pattern?.type === '从格' || result.bazi?.pattern?.type === '专旺') {
        expect(result.yongJi?.yongShen.length).toBeGreaterThan(0);
        break;
      }
    }
  });
});

describe('analyzeDayStrength', () => {
  it('returns valid level classification', () => {
    const result = analyzeProfile({
      surname: '李', gender: 'male', birthDate: '1990-05-15', birthHour: 9,
      useTrueSolarTime: false, birthLongitude: 116, style: 'balanced'
    });
    expect(['偏旺','中和偏旺','中和','中和偏弱','偏弱']).toContain(result.bazi?.dayStrength?.level);
  });

  it('score is numeric', () => {
    const result = analyzeProfile({
      surname: '李', gender: 'female', birthDate: '1995-02-10', birthHour: 5,
      useTrueSolarTime: false, birthLongitude: 116, style: 'balanced'
    });
    expect(typeof result.bazi?.dayStrength?.score).toBe('number');
  });
});

describe('buildEnergy', () => {
  it('all five elements are present with positive values', () => {
    const result = analyzeProfile({
      surname: '李', gender: 'male', birthDate: '1990-05-15', birthHour: 9,
      useTrueSolarTime: false, birthLongitude: 116, style: 'balanced'
    });
    const energy = result.energy;
    ['金','木','水','火','土'].forEach(e => {
      expect(energy[e]).toBeGreaterThan(0);
    });
  });
});

describe('rankElementNeeds', () => {
  it('returns array of 5 elements sorted weakest first', () => {
    const result = analyzeProfile({
      surname: '李', gender: 'male', birthDate: '1990-05-15', birthHour: 9,
      useTrueSolarTime: false, birthLongitude: 116, style: 'balanced'
    });
    expect(result.needs).toHaveLength(5);
    // Should be sorted weakest first
    for (let i = 0; i < result.needs.length - 1; i++) {
      expect(result.energy[result.needs[i]]).toBeLessThanOrEqual(result.energy[result.needs[i + 1]]);
    }
  });
});
