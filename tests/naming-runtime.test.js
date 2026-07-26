import { describe, expect, it } from 'vitest';
import * as engine from '../src/engine.js';
import * as namingRuntime from '../src/application/naming-runtime.js';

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

describe('naming runtime', () => {
  it('exports only compareName and generateNames', () => {
    expect(Object.keys(namingRuntime).sort()).toEqual(['compareName', 'generateNames']);
  });

  it('matches the engine generation result', () => {
    expect(namingRuntime.generateNames(BASE_PROFILE)).toEqual(engine.generateNames(BASE_PROFILE));
  });

  it('matches the engine comparison result', () => {
    const input = {
      ...BASE_PROFILE,
      compareTargetNames: ['李清言']
    };

    expect(namingRuntime.compareName(input)).toEqual(engine.compareName(input));
  });
});
