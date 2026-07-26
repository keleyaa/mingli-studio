import { CHARACTERS } from '../data.js';
import { SURNAMES } from '../surnames.js';
import { STROKES, estimateStrokesRaw } from '../strokes.js';

export { estimateStrokesRaw };

// O(1) character lookup map, built once at module init
const charMap = new Map();
for (const c of CHARACTERS) charMap.set(c.char, c);
const surnameMap = new Map();
for (const surname of SURNAMES) surnameMap.set(surname.text, surname);

export function kangxiStrokes(text) {
  const chars = [...String(text || '')];
  if (!chars.length) return null;
  let total = 0;
  for (const char of chars) {
    if (!Number.isFinite(STROKES[char])) return null;
    total += STROKES[char];
  }
  return total;
}

export function getSurname(text) {
  const existing = findKnownSurname(text);
  return existing ? { ...existing } : unresolvedText(text);
}

export function findOrCreateChar(char) {
  return findKnownChar(char) || unresolvedText(char, 'char');
}

export function findKnownChar(char) {
  return charMap.get(char) || null;
}

export function findKnownSurname(text) {
  return surnameMap.get(String(text || '').trim()) || null;
}

export function assertScoreableNameData(surname, givenChars) {
  if (!surnameMap.has(surname?.text) || surname?.source === 'unresolved') {
    throw new RangeError('姓氏未收录，当前字库无法参与评分或推荐。');
  }

  const unresolved = (givenChars || [])
    .filter((item) => !charMap.has(item?.char) || item?.source === 'unresolved' || item?.source === 'estimated')
    .map((item) => item?.char)
    .filter(Boolean);
  if (unresolved.length) {
    throw new RangeError(`字库未收录“${[...new Set(unresolved)].join('、')}”，无法参与评分或推荐。`);
  }
}

function unresolvedText(value, key = 'text') {
  return { [key]: String(value || '').trim(), source: 'unresolved' };
}
