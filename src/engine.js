export { normalizeProfile } from './profile.js';
export { calcBaziAnalysis, calcPillars } from './bazi.js';
export { calcWuge, calcSancai, evaluateSancai, numberElement, countLuckyWuge, getNumberMeaning, getSancaiConfig } from './wuge.js';
export { scoreName, hasBadWord, buildVerdict, buildCompareVerdict } from './scoring.js';
export { generateNames, compareName, getSurname, findOrCreateChar, kangxiStrokes, estimateStrokesRaw } from './generation.js';
export { getZodiacNamingAdvice, checkZodiacChar } from './zodiac.js';

import { normalizeProfile } from './profile.js';
import { calcBaziAnalysis } from './bazi.js';

export function analyzeProfile(rawInput = {}) {
  const input = normalizeProfile(rawInput);
  return { input, ...calcBaziAnalysis(input) };
}
