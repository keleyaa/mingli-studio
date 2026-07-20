import { describe, expect, it } from 'vitest';
import { createNamingContext } from '../src/application/naming-workflow.js';
import { findOrCreateChar, getSurname } from '../src/domain/generation.js';
import * as core from '../src/domain/scoring/core.js';
import * as scoring from '../src/domain/scoring/index.js';

const INPUT = {
  surname: '李',
  gender: 'male',
  birthDate: '1990-05-15',
  birthHour: 9,
  useTrueSolarTime: false,
  birthLongitude: 116,
  style: 'balanced',
  count: 20
};

describe('scoring core characterization', () => {
  it('keeps the 李清言 scoring result stable', () => {
    const { analysis } = createNamingContext(INPUT);
    const result = core.scoreName(
      getSurname(INPUT.surname),
      [...'清言'].map(findOrCreateChar),
      analysis
    );

    expect(Object.keys(result)).toEqual([
      'fullName',
      'surname',
      'givenName',
      'baseScore',
      'score',
      'confidence',
      'confidencePenalty',
      'grade',
      'elements',
      'strokes',
      'wuge',
      'sancai',
      'sancaiEval',
      'wugeLucky',
      'breakdown',
      'shenShaBonus',
      'hexagramBonus',
      'daYunBonus',
      'zodiacBonus',
      'hexagram',
      'yongJiHit',
      'scoringModel',
      'assessment',
      'estimatedChars',
      'meaning',
      'note'
    ]);
    expect(result.baseScore).toBe(68);
    expect(result.confidence).toBe(100);
    expect(result.breakdown).toEqual({
      yongJi: 100,
      element: 44,
      pattern: 53,
      bridge: 30,
      climate: 78,
      wuge: 58,
      phonetic: 86,
      sancai: 84,
      meaning: 54,
      shape: 66,
      strokes: 58
    });
    expect(result.breakdown.strokes).toBe(result.breakdown.wuge);
    expect(result.score).toBeGreaterThanOrEqual(20);
    expect(result.score).toBeLessThanOrEqual(98);
  });

  it('keeps the scoring facade exports identical to core exports', () => {
    expect(scoring.scoreName).toBe(core.scoreName);
    expect(scoring.hasBadWord).toBe(core.hasBadWord);
    expect(scoring.buildVerdict).toBe(core.buildVerdict);
    expect(scoring.buildCompareVerdict).toBe(core.buildCompareVerdict);
  });
});
