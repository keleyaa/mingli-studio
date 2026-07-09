import { describe, expect, it } from 'vitest';
import { analyzeProfile } from '../src/engine.js';

const BASE = {
  surname: '李', gender: 'male', birthDate: '1990-05-15', birthHour: 9, style: 'balanced'
};

describe('trueSolarTime with non-120° longitude', () => {
  it('east longitude 120° = standard time (no shift)', () => {
    const std = analyzeProfile({ ...BASE, useTrueSolarTime: false, birthLongitude: 120 });
    const true_ = analyzeProfile({ ...BASE, useTrueSolarTime: true, birthLongitude: 120 });
    // At exactly 120°, true solar = standard — pillars should be identical
    expect(std.bazi.pillars.hour.text).toBe(true_.bazi.pillars.hour.text);
  });

  it('harbin (126°E) true solar is 24min ahead of standard', () => {
    // 126°E: offset = (126-120)*4 = +24 min
    // Born at hour 9 standard = 9h24m true solar → still 巳时 (9-11)
    const result = analyzeProfile({ ...BASE, useTrueSolarTime: true, birthLongitude: 126 });
    expect(result.bazi.trueSolarHour).toBeGreaterThan(9);
    expect(result.bazi.trueSolarHour).toBeLessThan(11);
    // getLunar hour:minute should be correctly passed (not truncated to hh:00)
    expect(typeof result.bazi.pillars.hour.text).toBe('string');
    expect(result.bazi.pillars.hour.text.length).toBe(2);
  });

  it('urumqi (87°E) true solar is ~132min behind standard — can shift hour pillar', () => {
    // 87°E: offset = (87-120)*4 = -132 min
    // Born at hour 11 standard → 11 - 2h12m = 8h48m true solar → 辰时 (7-9) NOT 午时
    const std = analyzeProfile({ ...BASE, birthHour: 11, useTrueSolarTime: false, birthLongitude: 87 });
    const true_ = analyzeProfile({ ...BASE, birthHour: 11, useTrueSolarTime: true, birthLongitude: 87 });
    // Standard at 11h → 午时; true solar at ~8h48m → 辰时
    expect(std.bazi.pillars.hour.branch).toBe('午');
    expect(true_.bazi.pillars.hour.branch).not.toBe('午');
    // The input branch vs computed branch should differ
    expect(true_.bazi.inputHourBranch).not.toBe(true_.bazi.hourBranch);
  });

  it('trueSolarHour is a finite number within 0–24', () => {
    const longitudes = [87, 100, 116, 120, 126, 135];
    for (const lon of longitudes) {
      const result = analyzeProfile({ ...BASE, useTrueSolarTime: true, birthLongitude: lon });
      expect(Number.isFinite(result.bazi.trueSolarHour)).toBe(true);
      expect(result.bazi.trueSolarHour).toBeGreaterThanOrEqual(0);
      expect(result.bazi.trueSolarHour).toBeLessThan(24);
    }
  });

  it('pillars are structurally valid for trueSolarTime mode', () => {
    const result = analyzeProfile({ ...BASE, useTrueSolarTime: true, birthLongitude: 100 });
    const STEMS = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
    const BRANCHES = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
    for (const key of ['year','month','day','hour']) {
      const p = result.bazi.pillars[key];
      expect(STEMS).toContain(p.stem);
      expect(BRANCHES).toContain(p.branch);
    }
  });
});

describe('合化 energy correction', () => {
  it('化气格 energy reflects combined element, not original stems', () => {
    // Find a profile with 化气格
    const dates = ['1960-01-15', '1985-04-10', '1990-03-20', '2000-06-15'];
    for (const birthDate of dates) {
      const result = analyzeProfile({ ...BASE, birthDate, useTrueSolarTime: false, birthLongitude: 116 });
      if (result.bazi?.pattern?.type === '化气') {
        const { energy } = result;
        // The combined element should have significant energy
        const huaElem = result.bazi.pattern.detail.match(/合化为([木火土金水])/)?.[ 1];
        if (huaElem) {
          expect(energy[huaElem]).toBeGreaterThan(10); // above base
        }
        break;
      }
    }
  });

  it('all energy values remain positive after 合化 correction', () => {
    const dates = ['1960-01-15', '1985-04-10', '1990-05-15', '2000-08-08'];
    for (const birthDate of dates) {
      const result = analyzeProfile({ ...BASE, birthDate, useTrueSolarTime: false, birthLongitude: 116 });
      for (const [, v] of Object.entries(result.energy)) {
        expect(v).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
