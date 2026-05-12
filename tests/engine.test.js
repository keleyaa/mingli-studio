import { describe, expect, it } from 'vitest';
import { analyzeProfile, calcPillars, compareName, generateNames, normalizeProfile } from '../src/engine.js';

describe('engine', () => {
  it('normalizes profile with 20 names as default count', () => {
    const profile = normalizeProfile({ surname: '李', count: undefined });

    expect(profile.count).toBe(20);
    expect(profile.surname).toBe('李');
  });

  it('generates deterministic visible name candidates', () => {
    const input = {
      surname: '李',
      gender: 'neutral',
      birthDate: '2024-05-20',
      birthHour: 9,
      style: 'balanced',
      count: 20
    };

    const first = generateNames(input);
    const second = generateNames(input);

    expect(first.names).toHaveLength(20);
    expect(first.names[0].fullName).toBe(second.names[0].fullName);
    expect(first.names[0].score).toBeGreaterThanOrEqual(first.names[19].score);
    expect(first.names[0].wuge.zongge).toBeGreaterThan(0);
    expect(first.names[0].sancai.text).toHaveLength(3);
    expect(first.analysis.needs).toHaveLength(5);
  });

  it('honors generation character', () => {
    const result = generateNames({
      surname: '陈',
      birthDate: '2025-11-02',
      birthHour: 15,
      generationChar: '知',
      count: 20
    });

    expect(result.names).toHaveLength(20);
    expect(result.names.every((item) => item.givenName.startsWith('知'))).toBe(true);
  });

  it('compares an existing name and returns alternatives', () => {
    const result = compareName({
      surname: '李',
      originalName: '李若曦',
      compareTargetNames: ['李清言', '李安修、建华', '李俊玗(玙)'],
      birthDate: '2024-05-20',
      birthHour: 9,
      count: 20
    });

    expect(result.original.fullName).toBe('李若曦');
    expect(result.target.fullName).toBe('李清言');
    expect(result.targets.map((item) => item.fullName)).toEqual(['李清言', '李安修', '李建华', '李俊玗', '李俊玙']);
    expect(result.targets[0].assessment.focus).toContain('命局优先补');
    expect(result.targets[0].assessment.strengths.length).toBeGreaterThanOrEqual(4);
    expect(result.alternatives.length).toBeGreaterThan(0);
    expect(result.alternatives.some((item) => item.fullName === '李安修')).toBe(false);
    expect(result.verdict).toMatch(/推荐名|原名/);
  });

  it('produces a readable analysis summary', () => {
    const analysis = analyzeProfile({
      surname: '王',
      birthDate: '2026-01-08',
      birthHour: 23
    });

    expect(analysis.summary).toContain('2026年');
    expect(analysis.bazi.hourBranch).toBe('子');
    expect(analysis.bazi.pillars.year.text).toHaveLength(2);
    expect(analysis.bazi.pillars.month.tenGod).toBeTruthy();
    expect(Object.values(analysis.bazi.elementStats).reduce((sum, value) => sum + value, 0)).toBe(8);
  });

  it('calculates four pillars for local display', () => {
    const pillars = calcPillars(new Date(2024, 4, 20), 9);

    expect(pillars.year.text).toMatch(/^[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]$/);
    expect(pillars.hour.label).toBe('时柱');
    expect(pillars.day.tenGod).toBe('日主');
  });
});
