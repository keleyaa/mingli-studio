import { Solar } from 'lunar-javascript';
import { clampInt, formatLunarInput } from './constants.js';
import { STYLE_LABELS } from './data.js';
import { getCityLongitude } from './places.js';

// Module-level cache: today's lunar date string, recomputed once per calendar day
let _cachedToday = '';
let _cacheDate = '';

function getTodayLunar() {
  const calDate = new Date().toISOString().slice(0, 10);
  if (_cacheDate !== calDate) {
    const lunar = Solar.fromDate(new Date()).getLunar();
    _cachedToday = formatLunarInput(lunar.getYear(), lunar.getMonth(), lunar.getDay());
    _cacheDate = calDate;
  }
  return _cachedToday;
}

export function normalizeProfile(input = {}) {
  const today = getTodayLunar();
  const rawSurname = String(input.surname || '李').trim();
  const surname = [...rawSurname][0] || '李';
  const rawOriginalName = String(input.originalName || '').trim();
  const originalName = rawSurname.length > surname.length && rawOriginalName.startsWith(rawSurname)
    ? surname + rawOriginalName.slice(rawSurname.length)
    : rawOriginalName;
  const birthProvince = String(input.birthProvince || '').trim();
  const birthCity = String(input.birthCity || '').trim();
  const hasExplicitLongitude = input.birthLongitude !== null
    && input.birthLongitude !== undefined
    && String(input.birthLongitude).trim() !== ''
    && Number.isFinite(Number(input.birthLongitude));
  const birthLongitude = hasExplicitLongitude
    ? Number(input.birthLongitude)
    : getCityLongitude(birthCity, birthProvince);
  return {
    surname,
    gender: ['male', 'female', 'neutral'].includes(input.gender) ? input.gender : 'neutral',
    birthDate: input.birthDate || today,
    birthHour: Number.isFinite(Number(input.birthHour)) ? Number(input.birthHour) : 9,
    useTrueSolarTime: input.useTrueSolarTime !== false && String(input.useTrueSolarTime) !== 'false',
    birthProvince,
    birthCity,
    birthLongitude,
    style: STYLE_LABELS[input.style] ? input.style : 'balanced',
    generationChar: String(input.generationChar || '').trim().slice(0, 1),
    count: clampInt(input.count, 20, 10, 80),
    originalName,
    ancestorNames: String(input.ancestorNames || '').trim()
  };
}
