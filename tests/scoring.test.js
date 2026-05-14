import { describe, expect, it } from 'vitest';
import { evaluateSancai, getNumberMeaning } from '../src/engine.js';

describe('scoring — wuge 数理', () => {
  it('81数理 1-8 吉凶正确', () => {
    expect(getNumberMeaning(1).lucky).toBe(true);
    expect(getNumberMeaning(3).lucky).toBe(true);
    expect(getNumberMeaning(5).lucky).toBe(true);
    expect(getNumberMeaning(8).lucky).toBe(true);
    expect(getNumberMeaning(2).lucky).toBe(false);
    expect(getNumberMeaning(4).lucky).toBe(false);
    expect(getNumberMeaning(9).lucky).toBe(false);
  });

  it('81数理 典型吉数', () => {
    [11, 13, 15, 16, 21, 23, 24, 25, 29, 31, 32, 33, 35, 37, 39,
      41, 45, 47, 48, 52, 57, 61, 63, 65, 67, 68, 73, 81].forEach(n => {
      expect(getNumberMeaning(n).lucky).toBe(true);
    });
  });

  it('81数理 典型凶数', () => {
    [10, 12, 14, 19, 20, 22, 26, 27, 28, 34, 36, 40, 42, 43, 44,
      46, 49, 50, 54, 56, 59, 60, 62, 64, 66, 69, 70, 72, 74].forEach(n => {
      expect(getNumberMeaning(n).lucky).toBe(false);
    });
  });

  it('81数理 模运算正确', () => {
    expect(getNumberMeaning(82).lucky).toBe(getNumberMeaning(1).lucky);
    expect(getNumberMeaning(81).lucky).toBe(true);
    expect(getNumberMeaning(162).lucky).toBe(getNumberMeaning(81).lucky);
  });
});

describe('scoring — 三才配置', () => {
  it('三才 木火土 为半吉以上', () => {
    const result = evaluateSancai({ tiange: '木', renge: '火', dige: '土' });
    expect(result.score).toBeGreaterThanOrEqual(60);
    expect(['大吉', '吉', '半吉']).toContain(result.label);
  });

  it('三才 金木金 为凶或半凶', () => {
    const result = evaluateSancai({ tiange: '金', renge: '木', dige: '金' });
    expect(result.score).toBeLessThan(60);
  });

  it('三才 木木木 比和配置', () => {
    const result = evaluateSancai({ tiange: '木', renge: '木', dige: '木' });
    expect(result.label).toBeTruthy();
    expect(result.tianRen).toBeTruthy();
    expect(result.renDi).toBeTruthy();
  });

  it('三才 水火既济', () => {
    const result = evaluateSancai({ tiange: '水', renge: '火', dige: '水' });
    expect(result.score).toBeGreaterThan(0);
    expect(result.label).toBeTruthy();
  });
});
