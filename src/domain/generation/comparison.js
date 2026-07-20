import { buildCompareVerdict, scoreName } from '../scoring/index.js';
import { findOrCreateChar, getSurname } from './characters.js';
import { generateNamesForAnalysis } from './candidates.js';

const MAX_GIVEN_CHARS = 2;

export function compareNameForAnalysis(input, analysis, rawInput = {}) {
  if (analysis.error) {
    return { analysis, original: null, target: null, targets: [], alternatives: [], verdict: '排盘失败，无法对比。请检查出生日期。' };
  }
  const surname = getSurname(input.surname);
  const rawSurname = String(rawInput.surname || input.surname).trim();
  const maxGivenChars = MAX_GIVEN_CHARS;
  const givenText = stripSurname(input.originalName, input.surname);
  assertGivenNameLength(givenText);
  const targetTexts = normalizeCompareTargets(
    rawInput.compareTargetNames ?? rawInput.compareTargetName,
    input.surname,
    maxGivenChars,
    rawSurname
  );
  const givenChars = [...givenText].slice(0, maxGivenChars).map(findOrCreateChar);
  const original = givenChars.length
    ? scoreName(surname, givenChars, analysis)
    : null;
  const targets = targetTexts.map((targetText) => scoreName(surname, [...targetText].map(findOrCreateChar), analysis));
  const target = targets[0] || null;
  const excludedNames = new Set([original?.fullName, ...targets.map((item) => item.fullName)].filter(Boolean));
  const generated = generateNamesForAnalysis({ ...input, count: Math.max(input.count, 20) }, analysis).names;
  const alternatives = generated
    .filter((item) => !excludedNames.has(item.fullName))
    .slice(0, 6);

  return {
    analysis,
    original,
    target,
    targets,
    alternatives,
    verdict: buildCompareVerdict(original, targets)
  };
}

function stripSurname(name, surname) {
  const text = String(name || '').trim();
  if (text.startsWith(surname)) return text.slice(surname.length);
  return text;
}

function assertGivenNameLength(value) {
  if ([...String(value || '')].length > MAX_GIVEN_CHARS) {
    throw new RangeError('名字最多支持两个字，请重新输入。');
  }
}

function normalizeCompareTargets(value, surname, maxGivenChars, rawSurname = surname) {
  const values = Array.isArray(value) ? value : [value];
  const seen = new Set();
  return values
    .flatMap((item) => splitCompareTargetText(item))
    .flatMap((item) => expandCompareTargetVariants(item))
    .map((item) => normalizeCompareTarget(item, surname, maxGivenChars, rawSurname))
    .filter(Boolean)
    .filter((item) => {
      if (seen.has(item)) return false;
      seen.add(item);
      return true;
    });
}

function splitCompareTargetText(value) {
  const text = String(value || '')
    .replace(/\s*([（(])\s*/g, '$1')
    .replace(/\s*([）)])\s*/g, '$1');
  const items = [];
  let current = '';
  let depth = 0;
  for (const char of text) {
    if (char === '(' || char === '（') depth++;
    if (char === ')' || char === '）') depth = Math.max(0, depth - 1);
    if (depth === 0 && /[\s,，、;；|/]/.test(char)) {
      if (current.trim()) items.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  if (current.trim()) items.push(current.trim());
  return items;
}

function expandCompareTargetVariants(value) {
  const text = String(value || '').trim();
  const match = text.match(/^(.*?)[（(]([^()（）]+)[）)](.*)$/);
  if (!match) return [text];

  const [, before, rawAlternates, after] = match;
  const primary = `${before}${after}`.trim();
  const alternates = rawAlternates
    .split(/[,\s，、;；|/]+/)
    .map((item) => item.trim())
    .filter(Boolean);
  if (alternates.length > 1) {
    return alternates.map((item) => `${before}${item}${after}`.trim());
  }
  const variants = alternates.map((item) => `${replaceLastChar(before, item)}${after}`.trim());
  return [primary, ...variants].filter(Boolean);
}

function normalizeCompareTarget(value, surname, maxGivenChars, rawSurname) {
  const text = String(value || '').trim();
  const normalized = rawSurname.length > surname.length && text.startsWith(rawSurname)
    ? surname + text.slice(rawSurname.length)
    : text;
  const stripped = stripSurname(normalized, surname);
  assertGivenNameLength(stripped);
  return [...stripped].slice(0, maxGivenChars).join('');
}

function replaceLastChar(text, replacement) {
  const chars = [...String(text || '')];
  if (!chars.length) return replacement;
  return `${chars.slice(0, -1).join('')}${replacement}`;
}
