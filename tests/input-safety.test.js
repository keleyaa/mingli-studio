import { describe, expect, it } from 'vitest';
import { analyzeProfile, compareName, generateNames, normalizeProfile } from '../src/engine.js';
import { createNamingContext, generateNamesFromContext } from '../src/application/naming-workflow.js';
import { findOrCreateChar, getSurname } from '../src/domain/generation.js';
import { scoreName } from '../src/domain/scoring/index.js';
import { loadState } from '../src/infrastructure/browser-storage.js';
import { exportCompareReport, exportFinalAdvice, exportWorkshopNames, printReport } from '../src/lib/export.js';

const COMPLETE_INPUT = {
  surname: '李',
  gender: 'neutral',
  birthDate: '2024-05-20',
  birthHour: 9,
  useTrueSolarTime: false,
  style: 'balanced',
  count: 20
};

function memoryStorageWith(value) {
  return {
    getItem: () => JSON.stringify(value),
    setItem: () => {},
    removeItem: () => {}
  };
}

describe('input safety boundaries', () => {
  it('preserves unsupported surname and name input without truncating or rewriting it', () => {
    const profile = normalizeProfile({
      ...COMPLETE_INPUT,
      surname: '欧阳',
      originalName: '欧阳清言'
    });

    expect(profile.surname).toBe('欧阳');
    expect(profile.originalName).toBe('欧阳清言');
  });

  it('does not replace an explicit null surname with the default surname', () => {
    const profile = normalizeProfile({ ...COMPLETE_INPUT, surname: null });
    const generated = generateNames({ ...COMPLETE_INPUT, surname: null });

    expect(profile.surname).toBe('');
    expect(generated.analysis.status).toBe('blocked');
    expect(generated.names).toEqual([]);
  });

  it('uses an explicit unknown-time state and returns only a three-pillar partial result', () => {
    const context = createNamingContext({
      ...COMPLETE_INPUT,
      birthHour: ''
    });

    expect(context.input.birthHour).toBe('unknown');
    expect(context.analysis.status).toBe('partial');
    expect(context.analysis.bazi.pillarMode).toBe('three');
    expect(context.analysis.bazi.hourPillar).toBe('unavailable');
    expect(context.analysis.bazi.pillars.hour).toBeNull();
    expect(context.analysis.candidateGenerationAllowed).toBe(false);
    expect(context.analysis.namingStrategy).toBeUndefined();
    expect(generateNamesFromContext(context).names).toEqual([]);
  });

  it('marks pillars that change across an unknown-time solar-term boundary unavailable', () => {
    const analysis = analyzeProfile({
      ...COMPLETE_INPUT,
      birthDate: '2024-01-25',
      birthHour: 'unknown'
    });

    expect(analysis.status).toBe('partial');
    expect(analysis.bazi.pillars.year?.text).toBe('甲辰');
    expect(analysis.bazi.pillars.month).toBeNull();
    expect(analysis.bazi.unavailablePillars).toContain('month');
    expect(analysis.candidateGenerationAllowed).toBe(false);
  });

  it('allows standard-time analysis without inventing a longitude', () => {
    const analysis = analyzeProfile(COMPLETE_INPUT);

    expect(analysis.status).toBe('complete');
    expect(analysis.input.birthLongitude).toBeNull();
    expect(analysis.bazi.trueSolarHour).toBeNull();
    expect(analysis.bazi.trueSolarDayOffset).toBeNull();
  });

  it('blocks true-solar analysis without an explicit valid longitude', () => {
    const result = generateNames({
      ...COMPLETE_INPUT,
      useTrueSolarTime: true,
      birthProvince: '北京市',
      birthCity: '北京市'
    });

    expect(result.analysis.status).toBe('blocked');
    expect(result.analysis.error).toContain('真太阳时需要');
    expect(result.analysis.input.birthLongitude).toBeNull();
    expect(result.names).toEqual([]);
  });

  it('does not coerce booleans or arrays into a birth time or longitude', () => {
    const normalized = normalizeProfile({
      ...COMPLETE_INPUT,
      birthHour: false,
      birthLongitude: [116.4]
    });
    const unknownTime = generateNames({
      ...COMPLETE_INPUT,
      birthHour: false
    });
    const trueSolar = generateNames({
      ...COMPLETE_INPUT,
      useTrueSolarTime: true,
      birthLongitude: false
    });

    expect(normalized.birthHour).toBe('unknown');
    expect(normalized.birthLongitude).toBeNull();
    expect(unknownTime.analysis.status).toBe('partial');
    expect(unknownTime.names).toEqual([]);
    expect(trueSolar.analysis.status).toBe('blocked');
    expect(trueSolar.names).toEqual([]);
  });

  it('blocks unsupported or unknown characters before they can enter generation or scoring', () => {
    const generated = generateNames({ ...COMPLETE_INPUT, generationChar: '龘' });
    const analysis = analyzeProfile(COMPLETE_INPUT);

    expect(generated.analysis.status).toBe('blocked');
    expect(generated.analysis.error).toContain('字库未收录');
    expect(generated.names).toEqual([]);
    expect(() => compareName({
      ...COMPLETE_INPUT,
      originalName: '李龘',
      compareTargetNames: ['李清言']
    })).toThrow('字库未收录');
    expect(() => scoreName(getSurname('李'), [findOrCreateChar('龘')], analysis)).toThrow('字库未收录');
  });

  it('does not score an unresolved surname', () => {
    const result = generateNames({ ...COMPLETE_INPUT, surname: '龘' });

    expect(result.analysis.status).toBe('blocked');
    expect(result.analysis.error).toContain('姓氏未收录');
    expect(result.names).toEqual([]);
  });

  it('drops legacy saved results that carry estimated characters', () => {
    const state = loadState(memoryStorageWith({
      favorites: [{
        id: 'legacy-estimated',
        name: { fullName: '李龘', estimatedChars: ['龘'] }
      }],
      recent: []
    }));

    expect(state.favorites).toEqual([]);
  });

  it('rejects estimated legacy results at every export boundary', () => {
    const legacyName = { fullName: '李龘', estimatedChars: ['龘'] };
    const legacyResult = {
      analysis: { status: 'complete' },
      original: legacyName,
      targets: [legacyName]
    };

    expect(() => printReport(COMPLETE_INPUT, { status: 'complete' }, [legacyName])).toThrow('未收录字');
    expect(() => exportWorkshopNames(COMPLETE_INPUT, { status: 'complete' }, [legacyName], {})).toThrow('未收录字');
    expect(() => exportCompareReport(COMPLETE_INPUT, { status: 'complete' }, legacyResult, {})).toThrow('未收录字');
    expect(() => exportFinalAdvice(COMPLETE_INPUT, { status: 'complete' }, legacyResult, {})).toThrow('未收录字');
  });
});
