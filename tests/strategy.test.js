import { describe, expect, it } from 'vitest';
import { generateNames } from '../src/engine.js';

describe('naming strategy', () => {
  it('起名结果附带策略信息', () => {
    const result = generateNames({ surname: '李', birthDate: '2024-05-20', birthHour: 9 });
    expect(result.analysis.namingStrategy).toBeTruthy();
    expect(result.analysis.namingStrategy.primary).toBeTruthy();
    expect(result.analysis.namingStrategy.primary.name).toBeTruthy();
    expect(result.analysis.namingStrategy.primary.targetElements?.length).toBeGreaterThan(0);
    expect(result.analysis.namingStrategy.summary).toBeTruthy();
  });

  it('不同日期产生不同策略', () => {
    // Summer (火旺) vs Winter (水旺) should produce different needs
    const summer = generateNames({ surname: '李', birthDate: '2024-07-01', birthHour: 9 });
    const winter = generateNames({ surname: '李', birthDate: '2024-01-15', birthHour: 9 });
    expect(summer.analysis.namingStrategy.summary).toBeTruthy();
    expect(winter.analysis.namingStrategy.summary).toBeTruthy();
    // Different seasons should produce different energy
    expect(summer.analysis.energy['火']).not.toBe(winter.analysis.energy['火']);
  });

  it('名字评分包含用神和大运加权', () => {
    const result = generateNames({ surname: '李', birthDate: '2024-05-20', birthHour: 9 });
    const name = result.names[0];
    expect(typeof name.breakdown.yongJi).toBe('number');
    expect(typeof name.daYunBonus).toBe('number');
    expect(name.yongJiHit).toBeTruthy();
  });
});
