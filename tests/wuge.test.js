import { describe, expect, it } from 'vitest';
import { calcWuge, calcSancai, evaluateSancai, numberElement, countLuckyWuge } from '../src/wuge.js';

describe('wuge', () => {
  it('calculates five-grid numbers for single given name', () => {
    const w = calcWuge(7, [6]);
    expect(w.tiange).toBe(8);   // 7+1
    expect(w.renge).toBe(13);   // 7+6
    expect(w.dige).toBe(7);     // 6+1
    expect(w.waige).toBe(1);    // single name
    expect(w.zongge).toBe(13);  // 7+6+0
  });

  it('calculates five-grid numbers for double given name', () => {
    const w = calcWuge(7, [6, 9]);
    expect(w.tiange).toBe(8);   // 7+1
    expect(w.renge).toBe(13);   // 7+6
    expect(w.dige).toBe(15);    // 6+9
    expect(w.waige).toBe(10);   // 9+1
    expect(w.zongge).toBe(22);  // 7+6+9
  });

  it('calculates five-grid numbers for triple given name', () => {
    const w = calcWuge(7, [6, 9, 5]);
    expect(w.tiange).toBe(8);   // 7+1
    expect(w.renge).toBe(13);   // 7+6
    expect(w.dige).toBe(20);    // 6+9+5
    expect(w.waige).toBe(6);    // 5+1
    expect(w.zongge).toBe(27);  // 7+6+9+5
  });

  it('maps number tail digits to elements', () => {
    expect(numberElement(1)).toBe('木');
    expect(numberElement(4)).toBe('火');
    expect(numberElement(6)).toBe('土');
    expect(numberElement(8)).toBe('金');
    expect(numberElement(10)).toBe('水');
  });

  it('derives sancai from wuge', () => {
    const sancai = calcSancai(calcWuge(7, [6, 9]));
    expect(sancai.text).toHaveLength(3);
    expect(sancai.tiange).toBeTruthy();
    expect(sancai.renge).toBeTruthy();
    expect(sancai.dige).toBeTruthy();
  });

  it('evaluates sancai with score and relations', () => {
    const w = calcWuge(7, [6, 9]);
    const sancai = calcSancai(w);
    const eval_ = evaluateSancai(sancai);
    expect(eval_.score).toBeGreaterThan(0);
    expect(eval_.label).toBeTruthy();
    expect(eval_.relations.tianRen).toBeTruthy();
    expect(eval_.relations.renDi).toBeTruthy();
  });

  it('counts lucky wuge numbers', () => {
    const w = calcWuge(7, [6, 9]);
    const lucky = countLuckyWuge(w);
    expect(lucky.total).toBe(5);
    expect(lucky.lucky).toBeGreaterThanOrEqual(0);
    expect(lucky.lucky).toBeLessThanOrEqual(5);
  });

  it('sancai all-same config (木木木) scores well', () => {
    const sancai = { text: '木木木', tiange: '木', renge: '木', dige: '木' };
    const eval_ = evaluateSancai(sancai);
    expect(eval_.score).toBeGreaterThanOrEqual(66);
  });

  it('sancai clash config (金木金) scores poorly', () => {
    const sancai = { text: '金木金', tiange: '金', renge: '木', dige: '金' };
    const eval_ = evaluateSancai(sancai);
    expect(eval_.score).toBeLessThanOrEqual(54);
  });
});
