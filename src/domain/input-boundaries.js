import { CHARACTERS } from './data.js';
import {
  UNKNOWN_BIRTH_HOUR,
  isKnownBirthHour,
  isSingleHanCharacter,
  isValidLongitude,
  normalizeBirthHour,
  normalizeBirthLongitude,
  normalizeText
} from './profile-boundaries.js';
import { isSupportedSurname } from './surnames.js';

export {
  UNKNOWN_BIRTH_HOUR,
  isKnownBirthHour,
  isValidLongitude,
  normalizeBirthHour,
  normalizeBirthLongitude
} from './profile-boundaries.js';

const knownCharacters = new Set(CHARACTERS.map((item) => item.char));

export function validateProfileForAnalysis(profile = {}) {
  const surname = normalizeText(profile.surname);
  if (!isSingleHanCharacter(surname)) {
    return {
      status: 'blocked',
      code: 'unsupported-surname',
      message: '暂不支持复姓，请输入单字姓氏。'
    };
  }

  if (!isSupportedSurname(surname)) {
    return {
      status: 'blocked',
      code: 'unknown-surname',
      message: '姓氏未收录，当前字库无法参与评分或推荐。'
    };
  }

  const generationChar = normalizeText(profile.generationChar);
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
