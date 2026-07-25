import { describe, expect, it } from 'vitest';
import { generateNames as generateNamesFromEngine } from '../src/engine.js';
import {
  analyzeProfile,
  compareName,
  compareNameFromContext,
  createNamingContext,
  generateNames,
  generateNamesFromContext
} from '../src/application/naming-workflow.js';

const BASE_PROFILE = {
  surname: '李',
  gender: 'neutral',
  birthDate: '2024-05-20',
  birthHour: 9,
  useTrueSolarTime: true,
  birthProvince: '北京市',
  birthLongitude: 116.4,
  style: 'balanced',
  count: 20
};

describe('naming workflow', () => {
  it('reuses one analysis context for generation and comparison', () => {
    const rawInput = {
      ...BASE_PROFILE,
      originalName: '李若曦',
      compareTargetNames: ['李清言']
    };
    const context = createNamingContext(rawInput);

    const generated = generateNamesFromContext(context);
    const compared = compareNameFromContext(context);

    expect(generated.analysis).toBe(context.analysis);
    expect(compared.analysis).toBe(context.analysis);
    expect(generated.names).toHaveLength(20);
    expect(compared.alternatives.length).toBeGreaterThan(0);
  });

  it('preserves failed-analysis result shapes when using a context', () => {
    const context = createNamingContext({
      ...BASE_PROFILE,
      birthDate: '1899-12-01'
    });

    expect(generateNamesFromContext(context)).toEqual({
      analysis: context.analysis,
      names: []
    });
    expect(compareNameFromContext(context).verdict).toContain('出生日期不可用');
  });

  it('keeps the engine generation facade compatible with the workflow wrapper', () => {
    const input = {
      ...BASE_PROFILE,
      originalName: '李若曦',
      compareTargetNames: ['李清言']
    };

    const fromEngine = generateNamesFromEngine(input);
    const fromWorkflow = generateNames(input);

    expect(fromEngine.names.map((item) => item.fullName))
      .toEqual(fromWorkflow.names.map((item) => item.fullName));
  });

  it('accepts a comparison raw-input override without replacing the context analysis', () => {
    const input = {
      ...BASE_PROFILE,
      originalName: '李若曦'
    };
    const context = createNamingContext(input);

    const compared = compareNameFromContext(context, {
      ...input,
      compareTargetNames: ['李清言']
    });

    expect(compared.targets.map((item) => item.fullName)).toEqual(['李清言']);
    expect(compared.analysis).toBe(context.analysis);
  });

  it('snapshots comparison targets when creating a context', () => {
    const rawInput = {
      ...BASE_PROFILE,
      originalName: '李若曦',
      compareTargetNames: ['李清言']
    };
    const context = createNamingContext(rawInput);
    rawInput.compareTargetNames[0] = '李安然';

    expect(compareNameFromContext(context).targets.map((item) => item.fullName))
      .toEqual(['李清言']);
  });

  it('snapshots top-level raw input fields when creating a context', () => {
    const rawInput = {
      ...BASE_PROFILE,
      surname: '李',
      birthHour: 9,
      originalName: '李若曦',
      compareTargetNames: ['李清言']
    };
    const context = createNamingContext(rawInput);
    rawInput.surname = '王';
    rawInput.birthHour = 21;
    rawInput.compareTargetNames = ['李安然'];

    expect(context.rawInput.surname).toBe('李');
    expect(context.rawInput.birthHour).toBe(9);
    expect(context.rawInput.compareTargetNames).toEqual(['李清言']);
    expect(compareNameFromContext(context).targets.map((item) => item.fullName))
      .toEqual(['李清言']);
  });

  it('keeps naming strategy private to generated naming results', () => {
    const analysis = analyzeProfile(BASE_PROFILE);
    const comparison = compareName({
      ...BASE_PROFILE,
      originalName: '李若曦',
      compareTargetNames: ['李清言']
    });
    const generated = generateNames(BASE_PROFILE);

    expect(Object.hasOwn(analysis, 'namingStrategy')).toBe(false);
    expect(Object.hasOwn(comparison.analysis, 'namingStrategy')).toBe(false);
    expect(generated.analysis.namingStrategy).toBeTruthy();
  });
});
