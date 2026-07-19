import { describe, expect, it } from 'vitest';
import { formatProfessionalMeaning, isProfessionalMeaning } from '../src/domain/meaning.js';

describe('professional meaning normalization', () => {
  it('rejects punctuation-only and cross-reference glosses', () => {
    expect(isProfessionalMeaning('。')).toBe(false);
    expect(isProfessionalMeaning('——见“咖啡”、“吗啡”。')).toBe(false);
  });

  it('keeps substantive meaning while removing dictionary metadata clauses', () => {
    expect(formatProfessionalMeaning('端正持中。本义:长度单位。')).toBe('端正持中');
    expect(formatProfessionalMeaning('文采丰厚；形声字。')).toBe('文采丰厚');
  });

  it('falls back when every clause is dictionary metadata', () => {
    expect(formatProfessionalMeaning('省声。本义:辛味。')).toBe('字义需结合语境审慎考察');
  });
});
