import { describe, expect, it } from 'vitest';
import { ELEMENTS, ELEMENT_COLORS, STYLE_LABELS } from '../src/domain/naming-metadata.js';
import { SURNAMES, isSupportedSurname } from '../src/domain/surnames.js';
import * as legacyData from '../src/domain/data.js';

describe('naming data boundaries', () => {
  it('exposes lightweight naming metadata independently', () => {
    expect(ELEMENTS).toEqual(['木', '火', '土', '金', '水']);
    expect(ELEMENT_COLORS.木).toBe('#2f855a');
    expect(STYLE_LABELS.balanced).toBe('端正平衡');
  });

  it('keeps data.js compatibility re-exports for lightweight naming data', () => {
    expect(legacyData.ELEMENTS).toBe(ELEMENTS);
    expect(legacyData.ELEMENT_COLORS).toBe(ELEMENT_COLORS);
    expect(legacyData.STYLE_LABELS).toBe(STYLE_LABELS);
    expect(legacyData.SURNAMES).toBe(SURNAMES);
  });

  it('keeps the 99 unique supported surnames', () => {
    expect(SURNAMES).toHaveLength(99);
    expect(new Set(SURNAMES.map((surname) => surname.text))).toHaveLength(99);
  });

  it('recognizes supported single-character surnames after trimming', () => {
    expect(isSupportedSurname(' 李 ')).toBe(true);
    expect(isSupportedSurname('欧阳')).toBe(false);
  });
});
