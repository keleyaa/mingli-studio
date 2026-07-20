import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import * as generation from '../src/domain/generation.js';
import * as characters from '../src/domain/generation/characters.js';
import * as candidates from '../src/domain/generation/candidates.js';
import * as comparison from '../src/domain/generation/comparison.js';

describe('generation module boundaries', () => {
  it('keeps the generation facade limited to the public API', () => {
    expect(Object.keys(generation).sort()).toEqual([
      'compareNameForAnalysis',
      'estimateStrokesRaw',
      'findOrCreateChar',
      'generateNamesForAnalysis',
      'getSurname',
      'kangxiStrokes'
    ]);
  });

  it('re-exports character functions by identity', () => {
    expect(generation.estimateStrokesRaw).toBe(characters.estimateStrokesRaw);
    expect(generation.findOrCreateChar).toBe(characters.findOrCreateChar);
    expect(generation.getSurname).toBe(characters.getSurname);
    expect(generation.kangxiStrokes).toBe(characters.kangxiStrokes);
  });

  it('re-exports generation operations by identity', () => {
    expect(generation.generateNamesForAnalysis).toBe(candidates.generateNamesForAnalysis);
    expect(generation.compareNameForAnalysis).toBe(comparison.compareNameForAnalysis);
  });

  it('keeps leaf modules independent from the facade and charMap initialization singular', async () => {
    const [charactersSource, candidatesSource, comparisonSource] = await Promise.all([
      readFile(new URL('../src/domain/generation/characters.js', import.meta.url), 'utf8'),
      readFile(new URL('../src/domain/generation/candidates.js', import.meta.url), 'utf8'),
      readFile(new URL('../src/domain/generation/comparison.js', import.meta.url), 'utf8')
    ]);
    const sources = [charactersSource, candidatesSource, comparisonSource];

    for (const source of sources) {
      expect(source).not.toContain('generation.js');
    }
    expect((sources.join('\n').match(/\bcharMap\s*=\s*new Map\(/g) || [])).toHaveLength(1);
    expect(charactersSource).toContain('const charMap = new Map();');
  });

  it('keeps character fallback contracts available through the facade', () => {
    expect(generation.getSurname('欧阳')).toMatchObject({
      text: '欧阳',
      strokes: expect.any(Number),
      element: expect.any(String)
    });
    expect(generation.kangxiStrokes('')).toBe(8);
    expect(generation.findOrCreateChar('𠮷')).toMatchObject({
      char: '𠮷',
      strokes: expect.any(Number),
      element: expect.any(String),
      source: 'estimated'
    });
  });
});
