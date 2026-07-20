import { describe, expect, it } from 'vitest';
import {
  buildNote,
  calcNameConfidence,
  getGrade,
  scoreElement
} from '../src/domain/scoring/components.js';

describe('scoring components', () => {
  it('scores primary and secondary elements', () => {
    expect(scoreElement(['木', '火'], ['木', '火', '水'])).toBe(90);
  });

  it('lowers confidence for estimated characters', () => {
    expect(calcNameConfidence([{ source: 'estimated' }])).toBe(78);
  });

  it('maps scores to grades', () => {
    expect(getGrade(90)).toBe('优选');
    expect(getGrade(80)).toBe('稳妥');
  });

  it('builds the summary note', () => {
    expect(buildNote([{ element: '木' }], ['木', '水'], 90)).toBe('补木、水，名中取木，综合优选。');
  });
});
