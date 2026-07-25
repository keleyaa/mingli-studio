import { CHARACTERS, SURNAMES } from './data.js';

export const UNKNOWN_BIRTH_HOUR = 'unknown';

const knownSurnames = new Set(SURNAMES.map((item) => item.text));
const knownCharacters = new Set(CHARACTERS.map((item) => item.char));

function text(value) {
  return String(value ?? '').trim();
}

function strictNumber(value, pattern) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const normalized = value.trim();
  if (!pattern.test(normalized)) return null;
  const numeric = Number(normalized);
  return Number.isFinite(numeric) ? numeric : null;
}

function isSingleHanCharacter(value) {
  return [...value].length === 1 && /^\p{Script=Han}$/u.test(value);
}

export function normalizeBirthHour(value) {
  if (value === UNKNOWN_BIRTH_HOUR || value === null || value === undefined || text(value) === '') {
    return UNKNOWN_BIRTH_HOUR;
  }

  const hour = strictNumber(value, /^\d{1,2}$/);
  return Number.isInteger(hour) && hour >= 0 && hour < 24 ? hour : UNKNOWN_BIRTH_HOUR;
}

export function normalizeBirthLongitude(value) {
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) return null;
  const longitude = strictNumber(value, /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/);
  return Number.isFinite(longitude) && longitude >= -180 && longitude <= 180 ? longitude : null;
}

export function isKnownBirthHour(value) {
  return Number.isInteger(value) && value >= 0 && value < 24;
}

export function isValidLongitude(value) {
  return Number.isFinite(value) && value >= -180 && value <= 180;
}

export function validateProfileForAnalysis(profile = {}) {
  const surname = text(profile.surname);
  if (!isSingleHanCharacter(surname)) {
    return {
      status: 'blocked',
      code: 'unsupported-surname',
      message: '暂不支持复姓，请输入单字姓氏。'
    };
  }

  if (!knownSurnames.has(surname)) {
    return {
      status: 'blocked',
      code: 'unknown-surname',
      message: '姓氏未收录，当前字库无法参与评分或推荐。'
    };
  }

  const generationChar = text(profile.generationChar);
  if (generationChar && (!isSingleHanCharacter(generationChar) || !knownCharacters.has(generationChar))) {
    return {
      status: 'blocked',
      code: 'unknown-generation-character',
      message: '字库未收录的字辈字，无法参与评分或推荐。'
    };
  }

  if (!isKnownBirthHour(profile.birthHour)) {
    return {
      status: 'partial',
      code: 'birth-time-unknown',
      message: '出生时刻未知，当前仅显示可确认的年、月、日柱；候选生成和姓名对比已禁用。'
    };
  }

  if (profile.useTrueSolarTime && !isValidLongitude(profile.birthLongitude)) {
    return {
      status: 'blocked',
      code: 'true-solar-longitude-required',
      message: '真太阳时需要明确且可追溯的出生地经度；请提供经度或改用标准时。'
    };
  }

  return null;
}
