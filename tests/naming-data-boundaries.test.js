import { describe, expect, it } from 'vitest';
import { ELEMENTS, ELEMENT_COLORS, STYLE_LABELS } from '../src/domain/naming-metadata.js';
import { SURNAMES, isSupportedSurname } from '../src/domain/surnames.js';
import { SUPPORTED_CHARACTER_TEXT, isSupportedCharacter } from '../src/domain/supported-character-index.js';
import { CHARACTERS } from '../src/domain/data.js';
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

  it('keeps the supported character index complete, unique, and canonical', () => {
    const supportedCharacters = [...SUPPORTED_CHARACTER_TEXT];
    const canonicalCharacters = CHARACTERS.map(({ char }) => char);

    expect(supportedCharacters).toHaveLength(8847);
    expect(new Set(supportedCharacters)).toHaveLength(8847);
    expect([...new Set(supportedCharacters)].sort()).toEqual([...new Set(canonicalCharacters)].sort());
  });

  it('recognizes only supported single characters after trimming', () => {
    expect(isSupportedCharacter(' 丹 ')).toBe(true);
    expect(isSupportedCharacter('𠮷')).toBe(false);
    expect(isSupportedCharacter('丹义')).toBe(false);
    expect(isSupportedCharacter('')).toBe(false);
    expect(isSupportedCharacter(null)).toBe(false);
  });
});
