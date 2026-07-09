export { normalizeProfile } from './domain/profile.js';
export { calcBaziAnalysis, calcPillars } from './domain/bazi.js';
export { calcWuge, calcSancai, evaluateSancai, numberElement, countLuckyWuge, getNumberMeaning, getSancaiConfig } from './domain/wuge.js';
export { scoreName, hasBadWord, buildVerdict, buildCompareVerdict } from './domain/scoring.js';
export { generateNames, compareName, getSurname, findOrCreateChar, kangxiStrokes, estimateStrokesRaw } from './domain/generation.js';
export { getZodiacNamingAdvice, checkZodiacChar } from './domain/zodiac.js';

import { normalizeProfile } from './domain/profile.js';
import { calcBaziAnalysis } from './domain/bazi.js';

export function analyzeProfile(rawInput = {}) {
  const input = normalizeProfile(rawInput);
  return { input, ...calcBaziAnalysis(input) };
}
