import { describe, expect, it } from 'vitest';
import * as engine from '../src/engine.js';
import { CHARACTERS, SURNAMES } from '../src/data.js';

const { analyzeProfile, calcPillars, calcWuge, compareName, generateNames, normalizeProfile } = engine;
const ENGINE_EXPORTS = [
  'analyzeProfile',
  'buildCompareVerdict',
  'buildVerdict',
  'calcBaziAnalysis',
  'calcPillars',
  'calcSancai',
  'calcWuge',
  'checkZodiacChar',
  'countLuckyWuge',
  'evaluateSancai',
  'findOrCreateChar',
  'generateNames',
  'getNumberMeaning',
  'getSancaiConfig',
  'getSurname',
  'getZodiacNamingAdvice',
  'hasBadWord',
  'kangxiStrokes',
  'normalizeProfile',
  'numberElement',
  'scoreName',
  'estimateStrokesRaw',
  'compareName'
];

const SYNC_PROBE_PROFILE = Object.freeze({
  surname: '李',
  gender: 'neutral',
  birthDate: '2024-05-20',
  birthHour: 9,
  useTrueSolarTime: false,
  birthLongitude: null,
  style: 'balanced',
  generationChar: '',
  count: 10,
  originalName: '李若曦',
  ancestorNames: ''
});

const ENGINE_SYNC_PROBES = {
  analyzeProfile: () => engine.analyzeProfile(SYNC_PROBE_PROFILE),
  buildCompareVerdict: () => engine.buildCompareVerdict(
    { fullName: '李若曦', score: 80 },
    [{ fullName: '李清言', score: 82 }]
  ),
  buildVerdict: () => engine.buildVerdict(80),
  calcBaziAnalysis: () => engine.calcBaziAnalysis(SYNC_PROBE_PROFILE),
  calcPillars: () => engine.calcPillars(new Date(2024, 4, 20, 12), 9),
  calcSancai: () => engine.calcSancai({ tiange: 8, renge: 15, dige: 17 }),
  calcWuge: () => engine.calcWuge(7, [12, 7]),
  checkZodiacChar: () => engine.checkZodiacChar('龙', { char: '清', radical: '氵' }),
  countLuckyWuge: () => engine.countLuckyWuge({ tiange: 8, renge: 19, dige: 20, waige: 8, zongge: 26 }),
  evaluateSancai: () => engine.evaluateSancai({ tiange: '金', renge: '水', dige: '水' }),
  findOrCreateChar: () => engine.findOrCreateChar('清'),
  generateNames: () => engine.generateNames(SYNC_PROBE_PROFILE),
  getNumberMeaning: () => engine.getNumberMeaning(1),
  getSancaiConfig: () => engine.getSancaiConfig('木', '火', '土'),
  getSurname: () => engine.getSurname('李'),
  getZodiacNamingAdvice: () => engine.getZodiacNamingAdvice('龙'),
  hasBadWord: () => engine.hasBadWord('李清言'),
  kangxiStrokes: () => engine.kangxiStrokes('李'),
  normalizeProfile: () => engine.normalizeProfile(SYNC_PROBE_PROFILE),
  numberElement: () => engine.numberElement(8),
  scoreName: () => engine.scoreName(
    engine.getSurname('李'),
    [engine.findOrCreateChar('清'), engine.findOrCreateChar('言')],
    engine.analyzeProfile(SYNC_PROBE_PROFILE)
  ),
  estimateStrokesRaw: () => engine.estimateStrokesRaw('清'),
  compareName: () => engine.compareName({
    ...SYNC_PROBE_PROFILE,
    compareTargetNames: ['李清言']
  })
};

function isThenable(value) {
  return value !== null
    && (typeof value === 'object' || typeof value === 'function')
    && typeof value.then === 'function';
}

function callSynchronously(label, invoke) {
  const result = invoke();
  if (isThenable(result)) {
    throw new TypeError(`${label} returned a Promise or thenable`);
  }
  return result;
}

describe('engine', () => {
  it('keeps the exact public API', () => {
    const exportNames = Object.keys(engine).sort();

    expect(exportNames).toEqual([...ENGINE_EXPORTS].sort());
    expect(Object.keys(ENGINE_SYNC_PROBES).sort()).toEqual(exportNames);
  });

  it('keeps every public API synchronous', () => {
    for (const exportName of ENGINE_EXPORTS) {
      const exported = engine[exportName];

      expect(isThenable(exported), `${exportName} export must not be a Promise or thenable`).toBe(false);
      expect(typeof exported, `${exportName} must remain a function`).toBe('function');
      const result = callSynchronously(exportName, ENGINE_SYNC_PROBES[exportName]);
      expect(isThenable(result), `${exportName} result must not be a Promise or thenable`).toBe(false);
    }
  });

  it('rejects an ordinary function that returns a Promise', () => {
    const promiseReturningFunction = () => Promise.resolve('later');

    expect(promiseReturningFunction.constructor.name).toBe('Function');
    expect(isThenable(promiseReturningFunction)).toBe(false);
    expect(() => callSynchronously('negative control', promiseReturningFunction))
      .toThrow('negative control returned a Promise or thenable');
  });

  it('normalizes profile with 20 names as default count', () => {
    const profile = normalizeProfile({ surname: '李', count: undefined });

    expect(profile.count).toBe(20);
    expect(profile.surname).toBe('李');
    expect(profile.useTrueSolarTime).toBe(false);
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
    expect(first.names[0].sancaiEval).toBeTruthy();
    expect(first.names[0].sancaiEval.label).toBeTruthy();
    expect(first.names[0].sancaiEval.score).toBeGreaterThan(0);
    expect(first.analysis.needs).toHaveLength(5);
  });

  it('keeps generated scores and grades differentiated', () => {
    const result = generateNames({
      surname: '李',
      gender: 'neutral',
      birthDate: '2024-05-20',
      birthHour: 9,
      style: 'balanced',
      count: 80
    });
    const scores = result.names.map((item) => item.score);
    const grades = new Set(result.names.map((item) => item.grade));

    expect(Math.max(...scores) - Math.min(...scores)).toBeGreaterThanOrEqual(15);
    expect(new Set(scores).size).toBeGreaterThanOrEqual(10);
    expect(grades.size).toBeGreaterThanOrEqual(2);
  });

  it('keeps top workshop results visually diversified', () => {
    const result = generateNames({
      surname: '李',
      gender: 'neutral',
      birthDate: '2024-05-20',
      birthHour: 9,
      style: 'balanced',
      count: 20
    });
    const secondCharCounts = result.names.reduce((acc, item) => {
      const second = [...item.givenName][1] || '';
      if (second) acc[second] = (acc[second] || 0) + 1;
      return acc;
    }, {});

    expect(Math.max(...Object.values(secondCharCounts))).toBeLessThanOrEqual(2);
  });

  it('rejects multi-character surname input without rewriting it', () => {
    const result = generateNames({
      surname: '欧阳',
      gender: 'neutral',
      birthDate: '2024-05-20',
      birthHour: 9,
      style: 'balanced',
      count: 20
    });

    expect(result.analysis.status).toBe('blocked');
    expect(result.analysis.input.surname).toBe('欧阳');
    expect(result.analysis.error).toContain('暂不支持复姓');
    expect(result.names).toEqual([]);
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
      compareTargetNames: ['李清言', '李清修、建华', '李俊玙'],
      birthDate: '2024-05-20',
      birthHour: 9,
      count: 20
    });

    expect(result.original.fullName).toBe('李若曦');
    expect(result.target.fullName).toBe('李清言');
    expect(result.targets.map((item) => item.fullName)).toEqual(['李清言', '李清修', '李建华', '李俊玙']);
    expect(result.targets.every((item) => item.estimatedChars.length === 0)).toBe(true);
    expect(result.targets[0].assessment.focus).toContain('命局优先补');
    expect(result.targets[0].assessment.strengths.length).toBeGreaterThanOrEqual(4);
    expect(result.alternatives.length).toBeGreaterThan(0);
    expect(result.alternatives.some((item) => item.fullName === '李清修')).toBe(false);
    expect(result.verdict).toMatch(/推荐名|原名/);
  });

  it('produces a readable analysis summary', () => {
    const analysis = analyzeProfile({
      surname: '王',
      birthDate: '2026-01-08',
      birthHour: 21
    });

    expect(analysis.summary).toMatch(/年.*月/);
    expect(analysis.summary).toContain('时');
    expect(analysis.bazi.lunarDateLabel).toMatch(/年.*月/);
    expect(analysis.bazi.hourBranch).toBeTruthy();
    expect(analysis.bazi.trueSolarHour).toBeNull();
    expect(analysis.bazi.pillars.year.text).toHaveLength(2);
    expect(analysis.bazi.pillars.year.naYin).toBeTruthy();
    expect(analysis.bazi.pillars.month.tenGod).toBeTruthy();
    expect(analysis.bazi.calculationNote).toContain('节气换月');
    expect(analysis.bazi.fortunes.profiles.length).toBe(2);
    expect(analysis.bazi.fortunes.profiles[0].daYun.length).toBeGreaterThan(0);
    const totalElements = Object.values(analysis.bazi.elementStats).reduce((sum, value) => sum + value, 0);
    expect(totalElements).toBeGreaterThanOrEqual(8);
    expect(analysis.bazi.dayStrength).toBeTruthy();
    expect(analysis.bazi.dayStrength.level).toBeTruthy();
    expect(analysis.yongJi).toBeTruthy();
    expect(analysis.yongJi.yongShen.length).toBeGreaterThan(0);
  });

  it('rejects impossible calendar dates', () => {
    expect(() => analyzeProfile({
      surname: '李',
      birthDate: '2023-02-31',
      birthHour: 9
    })).toThrow('农历日期无效');
  });

  it('returns readable error for out-of-range years', () => {
    const analysis = analyzeProfile({
      surname: '李',
      birthDate: '1899-12-01',
      birthHour: 9
    });

    expect(analysis.error).toContain('1900–2100');
    expect(analysis.bazi).toBeNull();
  });

  it('keeps shared surname and character elements consistent', () => {
    for (const text of ['文', '白', '江', '龙']) {
      expect(SURNAMES.find((item) => item.text === text)?.element)
        .toBe(CHARACTERS.find((item) => item.char === text)?.element);
    }
  });

  it('expands the character pool with more third-tone options', () => {
    expect(CHARACTERS.length).toBeGreaterThanOrEqual(170);
    expect(CHARACTERS.filter((item) => item.tone === 3).length).toBeGreaterThanOrEqual(25);
  });

  it('calculates four pillars for local display', () => {
    const pillars = calcPillars(new Date(2024, 4, 20), 9);

    expect(pillars.year.text).toBe('甲辰');
    expect(pillars.month.text).toBe('己巳');
    expect(pillars.day.text).toBe('甲申');
    expect(pillars.hour.text).toBe('己巳');
    expect(pillars.year.naYin).toBe('覆灯火');
    expect(pillars.year.xunKong).toHaveLength(2);
    expect(pillars.hour.label).toBe('时柱');
    expect(pillars.day.tenGod).toBe('日主');
  });

  it('calculates waige correctly for single given names', () => {
    const singleGiven = calcWuge(7, [6]);
    const doubleGiven = calcWuge(7, [6, 9]);

    expect(singleGiven.dige).toBe(7);
    expect(singleGiven.waige).toBe(1); // 单名外格统一定为1
    expect(doubleGiven.waige).toBe(10);
  });

  it('switches year and month pillars by solar terms', () => {
    const beforeLiChun = calcPillars(new Date(2024, 1, 4), 15);
    const afterLiChun = calcPillars(new Date(2024, 1, 4), 17);

    expect(beforeLiChun.year.text).toBe('癸卯');
    expect(beforeLiChun.month.text).toBe('乙丑');
    expect(afterLiChun.year.text).toBe('甲辰');
    expect(afterLiChun.month.text).toBe('丙寅');
  });

  it('adjusts hour pillar by birth longitude (true solar time)', () => {
    const beijing = analyzeProfile({ surname: '王', birthDate: '2024-05-20', birthHour: 8, birthProvince: '北京市', birthLongitude: 116.4, useTrueSolarTime: true });
    const urumqi = analyzeProfile({ surname: '王', birthDate: '2024-05-20', birthHour: 8, birthProvince: '新疆维吾尔自治区', birthCity: '乌鲁木齐市', birthLongitude: 87.6, useTrueSolarTime: true });

    // 乌鲁木齐经度偏西，真太阳时应小于北京
    expect(urumqi.bazi.trueSolarHour).toBeLessThan(beijing.bazi.trueSolarHour);
    expect(beijing.bazi.hourBranch).toBeTruthy();
    expect(urumqi.bazi.hourBranch).toBeTruthy();
  });

  it('supports switching between true solar time and standard time', () => {
    const trueSolar = analyzeProfile({
      surname: '王',
      birthDate: '2024-05-20',
      birthHour: 8,
      birthProvince: '新疆维吾尔自治区',
      birthCity: '乌鲁木齐市',
      birthLongitude: 87.6,
      useTrueSolarTime: true
    });
    const standard = analyzeProfile({
      surname: '王',
      birthDate: '2024-05-20',
      birthHour: 8,
      birthProvince: '新疆维吾尔自治区',
      birthCity: '乌鲁木齐市',
      birthLongitude: 87.6,
      useTrueSolarTime: false
    });

    expect(trueSolar.bazi.timeModeLabel).toBe('真太阳时');
    expect(standard.bazi.timeModeLabel).toBe('标准时');
    expect(standard.bazi.effectiveHour).toBe(8);
    expect(trueSolar.bazi.effectiveHour).not.toBe(standard.bazi.effectiveHour);
    expect(trueSolar.bazi.hourBranch).not.toBe(standard.bazi.hourBranch);
  });

  it('computes shensha from bazi pillars', () => {
    const analysis = analyzeProfile({ surname: '李', birthDate: '2024-05-20', birthHour: 9, birthProvince: '北京市' });

    expect(analysis.bazi.shenSha).toBeTruthy();
    expect(Array.isArray(analysis.bazi.shenSha)).toBe(true);

    // 每个神煞应有完整字段
    for (const s of analysis.bazi.shenSha) {
      expect(s.name).toBeTruthy();
      expect(s.branch).toBeTruthy();
      expect(['吉', '凶', '中性']).toContain(s.type);
      expect(s.detail).toBeTruthy();
    }

    // 验证已知计算结果：甲日干(年柱)禄在寅
    const yearPillar = analysis.bazi.pillars.year;
    if (yearPillar.stem === '甲') {
      const hasYinBranch = Object.values(analysis.bazi.pillars).some(p => p.branch === '寅');
      const luShen = analysis.bazi.shenSha.find(s => s.name === '禄神');
      // 甲禄在寅，若有寅支则有禄神
      expect(hasYinBranch ? luShen : true).toBeTruthy();
    }
  });

  it('determines bazi pattern from month pillar', () => {
    const analysis = analyzeProfile({ surname: '张', birthDate: '2024-05-20', birthHour: 9, birthProvince: '北京市' });

    expect(analysis.bazi.pattern).toBeTruthy();
    expect(analysis.bazi.pattern.pattern).toBeTruthy();
    expect(analysis.bazi.pattern.type).toBeTruthy();
    expect(analysis.bazi.pattern.detail).toBeTruthy();
    // summary 应包含格局名
    expect(analysis.summary).toContain(analysis.bazi.pattern.pattern);
  });
});
