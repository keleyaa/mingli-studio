export { normalizeProfile } from './domain/profile.js';
export { calcBaziAnalysis, calcPillars } from './domain/bazi/index.js';
export { calcWuge, calcSancai, evaluateSancai, numberElement, countLuckyWuge, getNumberMeaning, getSancaiConfig } from './domain/wuge.js';
export { scoreName, hasBadWord, buildVerdict, buildCompareVerdict } from './domain/scoring/index.js';
export { getSurname, findOrCreateChar, kangxiStrokes, estimateStrokesRaw } from './domain/generation.js';
export { analyzeProfile, generateNames, compareName } from './application/naming-workflow.js';
export { getZodiacNamingAdvice, checkZodiacChar } from './domain/zodiac.js';
