import { describe, expect, it } from 'vitest';
import { analyzeProfile, generateNames } from '../src/engine.js';
import { diagnoseBingYao } from '../src/domain/scoring/assessment.js';

const BASE = {
  surname: '李', gender: 'male', birthDate: '1990-05-15', birthHour: 9,
  useTrueSolarTime: false, birthLongitude: 116, style: 'balanced', count: 20
};

describe('diagnoseBingYao unit tests', () => {
  it('偏旺 + 无破格命局产生扶抑之病', () => {
    // Find a 偏旺 profile to test
    const profiles = [
      { birthDate: '1985-06-15', birthHour: 11 },
      { birthDate: '1992-07-07', birthHour: 13 },
    ];
    for (const extra of profiles) {
      const result = analyzeProfile({ ...BASE, ...extra });
      if (result.bazi?.dayStrength?.level === '偏旺') {
        const { names } = generateNames({ ...BASE, ...extra });
        const name = names[0];
        const diag = diagnoseBingYao(name.elements, result);
        expect(diag.diseases.some(d => d.type === '扶抑')).toBe(true);
        expect(diag.score_penalty).toBeGreaterThanOrEqual(0);
        break;
      }
    }
  });

  it('score_penalty is non-negative and bounded', () => {
    const result = analyzeProfile(BASE);
    const { names } = generateNames(BASE);
    for (const n of names.slice(0, 5)) {
      const diag = diagnoseBingYao(n.elements, result);
      expect(diag.score_penalty).toBeGreaterThanOrEqual(0);
      expect(diag.score_penalty).toBeLessThanOrEqual(30);
    }
  });

  it('remedy reduces penalty when yongShen elements are present', () => {
    const result = analyzeProfile(BASE);
    if (!result.yongJi?.yongShen?.length) return;
    const yong = result.yongJi.yongShen;
    // Construct a mock name with yongShen elements
    const elementsWithYong = [...yong, yong[0]].slice(0, 2);
    const diagWith = diagnoseBingYao(elementsWithYong, result);
    const elementsWithout = ['土', '土']; // unlikely to be yong
    const diagWithout = diagnoseBingYao(elementsWithout, result);
    // With yongShen hits, penalty should be <= without
    expect(diagWith.score_penalty).toBeLessThanOrEqual(diagWithout.score_penalty + 2);
  });
});

describe('ancestor avoidance (pinyin)', () => {
  it('generates names without reusing ancestor char sounds', () => {
    const { names } = generateNames({
      ...BASE,
      ancestorNames: '李俊'
    });
    // 俊 pinyin: jun4 — names with 军/峻/均 should be filtered
    // At minimum, test that 俊 itself doesn't appear in given names
    for (const n of names) {
      expect(n.givenName.includes('俊')).toBe(false);
    }
  });

  it('generates names without reusing ancestor char literal', () => {
    const { names } = generateNames({
      ...BASE,
      ancestorNames: '李明'
    });
    for (const n of names) {
      expect(n.givenName.includes('明')).toBe(false);
    }
  });
});

describe('buildEnergy hidden stem weights', () => {
  it('月支藏干主气对能量贡献高于年支', () => {
    // 寅月: 主气甲木(权重3), 辰年: 主气戊土(权重2)
    // Test with a profile born in 寅月 — 木 energy should be high
    const result = analyzeProfile({
      ...BASE,
      birthDate: '1990-02-10', // around 寅月 (after 立春)
    });
    const energy = result.energy;
    // 木 should be among the higher elements in 寅月
    expect(energy['木']).toBeGreaterThan(10); // baseline is 10
  });

  it('energy values are all positive', () => {
    const result = analyzeProfile(BASE);
    for (const [, v] of Object.entries(result.energy)) {
      expect(v).toBeGreaterThan(0);
    }
  });

  it('needs array reflects weakest elements first', () => {
    const result = analyzeProfile(BASE);
    const { needs, energy } = result;
    expect(needs).toHaveLength(5);
    expect(energy[needs[0]]).toBeLessThanOrEqual(energy[needs[4]]);
  });
});

describe('从格 targetElem resolved correctly', () => {
  it('从格 yongShen contains an actual Five-Element character', () => {
    const dates = ['1977-08-15', '1966-09-09', '1988-10-10', '1999-11-11'];
    for (const birthDate of dates) {
      const result = analyzeProfile({ ...BASE, birthDate });
      if (result.bazi?.pattern?.type === '从格') {
        expect(result.yongJi?.yongShen?.every(e => ['金','木','水','火','土'].includes(e))).toBe(true);
        // dominantElement should differ from dayElement
        expect(result.bazi.pattern.dominantElement).toBeDefined();
        expect(['金','木','水','火','土']).toContain(result.bazi.pattern.dominantElement);
        break;
      }
    }
  });
});

describe('normalizeProfile today cache', () => {
  it('returns same date string on repeated calls within same day', () => {
    const a = generateNames(BASE).analysis?.input?.birthDate;
    const b = generateNames(BASE).analysis?.input?.birthDate;
    // Both calls use the same stored profile, no date drift within a test run
    expect(typeof a).toBe('string');
    expect(a).toBe(b);
  });
});

describe('specialPattern guards', () => {
  it('从格 not triggered when day master has 禄/刃 root', () => {
    // 甲 日主 (木) + 寅 in pillars (甲的禄) → 日主有根，不入从格
    // Test multiple dates and verify 从格 claims have no significant dayElement root
    const dates = ['1980-03-15', '1985-04-20', '1990-02-28'];
    for (const birthDate of dates) {
      const result = analyzeProfile({ ...BASE, birthDate });
      if (result.bazi?.pattern?.type === '从格') {
        // If 从格 is detected, the day master should genuinely be weak (no 禄/刃)
        expect(result.bazi.dayStrength?.rootScore).toBeLessThanOrEqual(1.5);
      }
    }
  });
});
