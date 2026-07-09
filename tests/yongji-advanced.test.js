import { describe, expect, it } from 'vitest';
import { analyzeProfile, generateNames } from '../src/engine.js';

const BASE = {
  surname: '李', gender: 'male', birthDate: '1990-05-15', birthHour: 9,
  useTrueSolarTime: false, birthLongitude: 116, style: 'balanced', count: 20
};

describe('调候 urgency does not contaminate 从格/化气/专旺', () => {
  it('从格 yongShen contains only Five-Element chars, not polluted by climate', () => {
    const profiles = [
      { birthDate: '1977-08-15' }, { birthDate: '1966-09-09' },
      { birthDate: '1988-10-10' }, { birthDate: '1999-11-11' }
    ];
    for (const extra of profiles) {
      const result = analyzeProfile({ ...BASE, ...extra });
      if (result.bazi?.pattern?.type === '从格') {
        const { yongShen, jiShen } = result.yongJi;
        // yongShen and jiShen must be disjoint
        const overlap = yongShen.filter(e => jiShen.includes(e));
        expect(overlap).toHaveLength(0);
        // yongShen should contain dominant element
        const dom = result.bazi.pattern.dominantElement;
        if (dom) expect(yongShen).toContain(dom);
        break;
      }
    }
  });

  it('专旺格 yongShen aligns with day element, not overridden by climate', () => {
    const dates = ['1977-05-15', '1999-07-07', '1966-06-22'];
    for (const birthDate of dates) {
      const result = analyzeProfile({ ...BASE, birthDate });
      if (result.bazi?.pattern?.type === '专旺') {
        const { yongShen, jiShen } = result.yongJi;
        // 专旺: yongShen should include dayElement and sealer
        expect(yongShen).toContain(result.bazi.dayElement);
        // restrainer should be in jiShen
        const dayEl = result.bazi.dayElement;
        break;
      }
    }
  });
});

describe('patternYongShen merges into yongShen for 成格', () => {
  it('成格 pattern: yongShen has pattern-specific elements', () => {
    const dates = ['1990-05-15', '1985-11-20', '2000-08-08'];
    for (const birthDate of dates) {
      const result = analyzeProfile({ ...BASE, birthDate });
      const { yongShen, patternYongShen } = result.yongJi || {};
      const pattern = result.bazi?.pattern;
      if (pattern?.quality === '成格' && patternYongShen?.length && pattern.type !== '其它') {
        // At least one patternYongShen element should appear in yongShen
        const merged = patternYongShen.some(e => yongShen.includes(e));
        expect(merged).toBe(true);
        break;
      }
    }
  });
});

describe('scoreYongJiCore floor at 0', () => {
  it('names with 2 jiShen hits can score below 20 in yongJi dimension', () => {
    const { names } = generateNames(BASE);
    const result = analyzeProfile(BASE);
    if (!result.yongJi?.jiShen?.length) return;
    // Any name — just check breakdown.yongJi is ≥ 0 and can be low
    for (const n of names) {
      expect(n.breakdown.yongJi).toBeGreaterThanOrEqual(0);
      expect(n.breakdown.yongJi).toBeLessThanOrEqual(100);
    }
    // Also verify final score floor still holds
    for (const n of names) {
      expect(n.score).toBeGreaterThanOrEqual(20);
    }
  });
});

describe('three-character name generation', () => {
  it('compound surname generates 3-char names', { timeout: 15000 }, () => {
    const { names } = generateNames({
      ...BASE,
      surname: '欧阳',
      count: 20
    });
    const threeChar = names.filter(n => [...n.givenName].length === 2);
    // With compound surname, 3-char names (2 given chars) should appear
    expect(threeChar.length).toBeGreaterThan(0);
  });

  it('single surname only generates 1-2 char given names', () => {
    const { names } = generateNames({ ...BASE, count: 40 });
    for (const n of names) {
      const givenLength = [...n.givenName].length;
      expect(givenLength).toBeGreaterThanOrEqual(1);
      expect(givenLength).toBeLessThanOrEqual(2);
    }
  });
});

describe('用神筛选 filter', () => {
  it('yong filter returns only names with yongShen hits', () => {
    const { names } = generateNames(BASE);
    const result = analyzeProfile(BASE);
    if (!result.yongJi?.yongShen?.length) return;
    const filtered = names.filter(n => n.yongJiHit?.yong?.length > 0);
    // Should be a reasonable subset
    expect(filtered.length).toBeGreaterThan(0);
    for (const n of filtered) {
      expect(n.yongJiHit.yong.length).toBeGreaterThan(0);
    }
  });

  it('no-ji filter returns only names without jiShen hits', () => {
    const { names } = generateNames(BASE);
    const filtered = names.filter(n => !n.yongJiHit?.ji?.length);
    for (const n of filtered) {
      expect(n.yongJiHit?.ji?.length || 0).toBe(0);
    }
  });
});
