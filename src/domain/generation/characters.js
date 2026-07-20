import { ELEMENTS, SURNAMES, CHARACTERS } from '../data.js';
import { STROKES, estimateStrokesRaw } from '../strokes.js';
import { positiveMod } from '../constants.js';

export { estimateStrokesRaw };

// O(1) character lookup map, built once at module init
const charMap = new Map();
for (const c of CHARACTERS) charMap.set(c.char, c);

export function kangxiStrokes(text) {
  let total = 0;
  for (const char of String(text || '')) {
    total += STROKES[char] ?? estimateStrokesRaw(char);
  }
  return total || 8;
}

export function getSurname(text) {
  const existing = SURNAMES.find((item) => item.text === text);
  if (existing) return { ...existing, element: resolveElementForText(text, existing.element) };
  const strokes = kangxiStrokes(text);
  return {
    text,
    strokes,
    element: resolveElementForText(text, estimateElement(strokes))
  };
}

export function findOrCreateChar(char) {
  const existing = charMap.get(char);
  if (existing) return existing;
  const strokes = kangxiStrokes(char);
  return {
    char,
    strokes,
    element: resolveElementForText(char, estimateElement(strokes)),
    tone: 0, // unknown tone for estimated chars
    gender: 'neutral',
    tags: ['balanced', 'modern'],
    meaning: '字形稳正',
    source: 'estimated'
  };
}

function resolveElementForText(text, fallback) {
  const knownChar = charMap.get(text);
  if (knownChar) return knownChar.element;
  const knownSurname = SURNAMES.find((item) => item.text === text);
  if (knownSurname) return knownSurname.element;
  return fallback;
}

function estimateElement(strokes) {
  return ELEMENTS[positiveMod(strokes, ELEMENTS.length)];
}
