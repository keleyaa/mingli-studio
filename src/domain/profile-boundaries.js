export const UNKNOWN_BIRTH_HOUR = 'unknown';

export function normalizeText(value) {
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

export function isSingleHanCharacter(value) {
  const normalized = normalizeText(value);
  return [...normalized].length === 1 && /^\p{Script=Han}$/u.test(normalized);
}

export function normalizeBirthHour(value) {
  if (value === UNKNOWN_BIRTH_HOUR || value === null || value === undefined || normalizeText(value) === '') {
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
