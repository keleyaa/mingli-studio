import { describe, expect, it } from 'vitest';
import * as previewRuntime from '../src/application/preview-runtime.js';
import { analyzeProfile as analyzeProfileOracle } from '../src/application/naming-workflow.js';

const BASE_PROFILE = {
  surname: '李',
  gender: 'neutral',
  birthDate: '2024-05-20',
  birthHour: 9,
  useTrueSolarTime: true,
  birthLongitude: 116.4,
  style: 'balanced',
  generationChar: '',
  count: 20,
  originalName: '李若曦',
  ancestorNames: ''
};

const ANALYSIS_CASES = [
  { label: 'complete input', input: BASE_PROFILE },
  { label: 'unknown birth time', input: { ...BASE_PROFILE, birthHour: 'unknown' } },
  { label: 'unresolved 23:00 zi-hour', input: { ...BASE_PROFILE, birthHour: 23 } },
  { label: 'true solar time without longitude', input: { ...BASE_PROFILE, birthLongitude: null } },
  { label: 'compound surname', input: { ...BASE_PROFILE, surname: '欧阳', originalName: '欧阳若曦' } },
  { label: 'unknown surname', input: { ...BASE_PROFILE, surname: '龘', originalName: '龘若曦' } },
  { label: 'unknown generation character', input: { ...BASE_PROFILE, generationChar: '龘' } }
];

describe('preview runtime', () => {
  it('exports only analyzeProfile', () => {
    expect(Object.keys(previewRuntime).sort()).toEqual(['analyzeProfile']);
  });

  it.each(ANALYSIS_CASES)('matches the naming workflow analysis for $label', ({ input }) => {
    const result = previewRuntime.analyzeProfile(input);

    expect(result).toEqual(analyzeProfileOracle(input));
    expect(result).not.toHaveProperty('namingStrategy');
  });
});
