import { Solar } from 'lunar-javascript';
import { clampInt, formatLunarInput } from './constants.js';
import { STYLE_LABELS } from './naming-metadata.js';
import { normalizeBirthHour, normalizeBirthLongitude } from './profile-boundaries.js';

// Module-level cache: today's lunar date string, recomputed once per calendar day
let _cachedToday = '';
let _cacheDate = '';

export function getLocalCalendarKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getTodayLunar() {
  const currentDate = new Date();
  const calDate = getLocalCalendarKey(currentDate);
  if (_cacheDate !== calDate) {
    const lunar = Solar.fromDate(currentDate).getLunar();
    _cachedToday = formatLunarInput(lunar.getYear(), lunar.getMonth(), lunar.getDay());
    _cacheDate = calDate;
  }
  return _cachedToday;
}

export function normalizeProfile(rawInput = {}) {
  const input = rawInput && typeof rawInput === 'object' && !Array.isArray(rawInput) ? rawInput : {};
  const today = getTodayLunar();
  const rawSurname = Object.hasOwn(input, 'surname') ? input.surname : undefined;
  const surname = typeof rawSurname === 'string'
    ? rawSurname.trim()
    : '';
  const rawOriginalName = String(input.originalName || '').trim();
  const birthProvince = String(input.birthProvince || '').trim();
  const birthCity = String(input.birthCity || '').trim();
  return {
    surname,
    gender: ['male', 'female', 'neutral'].includes(input.gender) ? input.gender : 'neutral',
    birthDate: input.birthDate || today,
    birthHour: normalizeBirthHour(input.birthHour),
    useTrueSolarTime: input.useTrueSolarTime === true || String(input.useTrueSolarTime) === 'true',
    birthProvince,
    birthCity,
    birthLongitude: normalizeBirthLongitude(input.birthLongitude),
    style: STYLE_LABELS[input.style] ? input.style : 'balanced',
    generationChar: String(input.generationChar || '').trim(),
    count: clampInt(input.count, 20, 10, 80),
    originalName: rawOriginalName,
    ancestorNames: String(input.ancestorNames || '').trim()
  };
}
