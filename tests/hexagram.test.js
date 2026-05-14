import { describe, expect, it } from 'vitest';
import { getHexagram, getHexagramFortune } from '../src/hexagram.js';

describe('hexagram', () => {
  it('returns a valid hexagram for any stroke count', () => {
    for (const n of [1, 8, 16, 32, 64, 81, 100, 500]) {
      const h = getHexagram(n);
      expect(h.name).toBeTruthy();
      expect(h.symbol).toBeTruthy();
      expect(h.judgment).toBeTruthy();
      expect(h.fortune).toBeTruthy();
      expect(h.detail).toBeTruthy();
    }
  });

  it('wraps correctly with modulo 64', () => {
    expect(getHexagram(1).name).toBe(getHexagram(65).name);
    expect(getHexagram(64).name).toBe(getHexagram(128).name);
  });

  it('returns different hexagrams for different stroke counts', () => {
    const h1 = getHexagram(1);
    const h2 = getHexagram(10);
    expect(h1.name).not.toBe(h2.name);
  });

  it('maps fortune label to numeric bonus', () => {
    expect(getHexagramFortune({ fortune: '大吉' })).toBe(4);
    expect(getHexagramFortune({ fortune: '吉' })).toBe(2);
    expect(getHexagramFortune({ fortune: '半吉' })).toBe(1);
    expect(getHexagramFortune({ fortune: '平' })).toBe(0);
    expect(getHexagramFortune({ fortune: '半凶' })).toBe(-2);
    expect(getHexagramFortune({ fortune: '凶' })).toBe(-4);
  });

  it('total 64 hexagrams have unique names', () => {
    const seen = new Set();
    for (let n = 1; n <= 64; n++) {
      seen.add(getHexagram(n).name);
    }
    expect(seen.size).toBe(64);
  });
});
