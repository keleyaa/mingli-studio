import { describe, expect, it } from 'vitest';
import { analyzeProfile } from '../src/engine.js';

describe('shensha', () => {
  const base = { surname: '李', birthHour: 9 };

  it('扩展神煞返回数组', () => {
    const analysis = analyzeProfile({ ...base, birthDate: '2024-05-20' });
    expect(Array.isArray(analysis.bazi.extendedShenSha)).toBe(true);
    analysis.bazi.extendedShenSha.forEach(s => {
      expect(s.name).toBeTruthy();
      expect(s.type).toBeTruthy();
      expect(s.detail).toBeTruthy();
    });
  });

  it('地支关系返回数组', () => {
    const analysis = analyzeProfile({ ...base, birthDate: '2024-05-20' });
    expect(Array.isArray(analysis.bazi.branchInteractions)).toBe(true);
    analysis.bazi.branchInteractions.forEach(b => {
      expect(b.type).toBeTruthy();
      expect(b.detail).toBeTruthy();
    });
  });

  it('十二运返回4条（每柱一运）', () => {
    const analysis = analyzeProfile({ ...base, birthDate: '2024-05-20' });
    expect(analysis.bazi.twelveStages).toHaveLength(4);
    analysis.bazi.twelveStages.forEach(s => {
      expect(s.pillar).toBeTruthy();
      expect(s.stage).toBeTruthy();
      expect(s.type).toBeTruthy();
    });
  });

  it('不同日期产生不同神煞结果', () => {
    const a = analyzeProfile({ ...base, birthDate: '2024-05-20' });
    const b = analyzeProfile({ ...base, birthDate: '2024-01-15' });
    // At minimum the twelve stages should differ
    const aStages = a.bazi.twelveStages.map(s => s.stage).join(',');
    const bStages = b.bazi.twelveStages.map(s => s.stage).join(',');
    expect(aStages).not.toBe(bStages);
  });
});

describe('bazi 用神', () => {
  it('用神数据完整', () => {
    const analysis = analyzeProfile({ surname: '李', birthDate: '2024-05-20', birthHour: 9 });
    const yj = analysis.yongJi;
    expect(yj).toBeTruthy();
    expect(yj.yongShen?.length).toBeGreaterThan(0);
    expect(yj.jiShen?.length).toBeGreaterThan(0);
    expect(yj.xiShen).toBeTruthy();
    expect(yj.summary).toBeTruthy();
  });

  it('用神元素均为有效五行', () => {
    const analysis = analyzeProfile({ surname: '李', birthDate: '2024-05-20', birthHour: 9 });
    const valid = ['木', '火', '土', '金', '水'];
    analysis.yongJi.yongShen.forEach(e => expect(valid).toContain(e));
    analysis.yongJi.jiShen.forEach(e => expect(valid).toContain(e));
    analysis.yongJi.xiShen.forEach(e => expect(valid).toContain(e));
  });
});

describe('bazi 格局', () => {
  it('格局判定有结果', () => {
    const analysis = analyzeProfile({ surname: '李', birthDate: '2024-05-20', birthHour: 9 });
    expect(analysis.bazi.pattern.pattern).toBeTruthy();
    expect(analysis.bazi.pattern.type).toBeTruthy();
    expect(analysis.bazi.pattern.detail).toBeTruthy();
  });

  it('日主强弱判定', () => {
    const analysis = analyzeProfile({ surname: '李', birthDate: '2024-05-20', birthHour: 9 });
    const ds = analysis.bazi.dayStrength;
    expect(ds.level).toBeTruthy();
    expect(ds.dayElement).toBeTruthy();
    expect(ds.score).toBeGreaterThanOrEqual(0);
  });
});
