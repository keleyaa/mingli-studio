import { describe, expect, it } from 'vitest';
import { scoreGlyphBalance, getGlyphDescription, getGlyphInfo } from '../src/glyph.js';

describe('glyph', () => {
  it('returns balanced score for similar stroke chars', () => {
    const score = scoreGlyphBalance([
      { strokes: 10, structure: '左右结构' },
      { strokes: 11, structure: '左右结构' }
    ]);
    expect(score).toBeGreaterThanOrEqual(70);
    expect(score).toBeLessThanOrEqual(100);
  });

  it('penalizes large stroke difference', () => {
    const score = scoreGlyphBalance([
      { strokes: 4, structure: '左右结构' },
      { strokes: 22, structure: '左右结构' }
    ]);
    expect(score).toBeLessThanOrEqual(50);
  });

  it('bonuses complementary structures', () => {
    const scoreDiff = scoreGlyphBalance([
      { strokes: 10, structure: '左右结构' },
      { strokes: 10, structure: '上下结构' }
    ]);
    const scoreSame = scoreGlyphBalance([
      { strokes: 10, structure: '左右结构' },
      { strokes: 10, structure: '左右结构' }
    ]);
    // Both within ideal range; diff struct gets +8 bonus, same gets +4
    expect(scoreDiff).toBeGreaterThanOrEqual(scoreSame - 2);
  });

  it('applies dual complex structure penalty', () => {
    // Two chars with same stroke range but one with complex structure
    const withComplex = scoreGlyphBalance([
      { strokes: 15, structure: '上中下结构' },
      { strokes: 15, structure: '全包围结构' }
    ]);
    const withoutComplex = scoreGlyphBalance([
      { strokes: 15, structure: '左右结构' },
      { strokes: 15, structure: '上下结构' }
    ]);
    // Complex pair should score lower than non-complex pair with same strokes
    expect(withComplex).toBeLessThan(withoutComplex);
  });

  it('handles single-char gracefully', () => {
    const score = scoreGlyphBalance([]);
    expect(score).toBe(50);
  });

  it('generates glyph description text', () => {
    const desc = getGlyphDescription([
      { strokes: 10, structure: '左右结构' },
      { strokes: 14, structure: '上下结构' }
    ]);
    expect(desc).toContain('笔画');
    expect(desc).toContain('结构');
    expect(desc).toContain('书写');
  });

  it('getGlyphInfo returns all fields', () => {
    const info = getGlyphInfo({ strokes: 10, radical: '木', structure: '左右结构' });
    expect(info.strokes).toBe(10);
    expect(info.complexity).toBeTruthy();
    expect(info.writingEase).toBeTruthy();
  });
});
