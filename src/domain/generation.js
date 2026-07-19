import { ELEMENTS, SURNAMES, CHARACTERS, BAD_WORDS } from './data.js';
import { STROKES, estimateStrokesRaw } from './strokes.js';
import { clampInt, positiveMod } from './constants.js';
import { calcBaziAnalysis } from './bazi.js';
import { scoreName, hasBadWord, buildCompareVerdict } from './scoring.js';
import { normalizeProfile } from './profile.js';
import { deriveNamingStrategy } from './strategy.js';
import { isProfessionalMeaning } from './meaning.js';

export { estimateStrokesRaw };

const MAX_GIVEN_CHARS = 2;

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

export function generateNames(rawInput = {}) {
  const input = normalizeProfile(rawInput);
  const analysisResult = calcBaziAnalysis(input);
  if (analysisResult.error) {
    return { analysis: { input, ...analysisResult }, names: [] };
  }
  const analysis = { input, ...analysisResult };
  const namingStrategy = deriveNamingStrategy(
    analysis.bazi?.dayStrength,
    analysis.yongJi,
    analysis.energy,
    analysis.bazi?.pillars
  );
  analysis.namingStrategy = namingStrategy;

  const surname = getSurname(input.surname);
  const allChars = getCandidateChars(input);
  const [primary, secondary, tertiary] = analysis.needs;
  // Merge needs with yongShen for broader candidate coverage
  const priorityElements = [...new Set([primary, secondary, tertiary, ...(analysis.yongJi?.yongShen || []), ...(analysis.yongJi?.xiShen || [])])];

  // Select candidates: weighted by yongShen/xiShen + energy needs priority
  const candidateLimit = clampInt(input.count * 8, 160, 120, 240);
  const chars = selectTopCandidates(allChars, priorityElements, candidateLimit, input.style);

  const pairs = [];

  if (input.generationChar) {
    const fixed = findOrCreateChar(input.generationChar);
    const fixedIsPriority = priorityElements.includes(fixed.element);
    for (const second of chars) {
      if (second.char === fixed.char) continue;
      // At least one of the pair should match a priority need
      if (fixedIsPriority || priorityElements.includes(second.element)) {
        pairs.push([fixed, second]);
      }
    }
    // Fallback: include all if no priority matches found
    if (!pairs.length) {
      for (const second of chars) {
        if (second.char !== fixed.char) pairs.push([fixed, second]);
      }
    }
  } else {
    for (const first of chars) {
      pairs.push([first]); // single-char names always included
      const firstIsPriority = priorityElements.includes(first.element);
      for (const second of chars) {
        if (first.char === second.char) continue;
        if (firstIsPriority || priorityElements.includes(second.element)) {
          pairs.push([first, second]);
        }
      }
    }
  }

  // Build ancestor avoidance set
  const avoidChars = new Set();
  const avoidPinyins = new Set();
  if (input.ancestorNames) {
    for (const name of input.ancestorNames.split(/[,，、\s]+/).filter(Boolean)) {
      for (const ch of name) {
        avoidChars.add(ch);
        // Also avoid same pinyin
        const charData = findOrCreateChar(ch);
        if (charData.pinyin) avoidPinyins.add(charData.pinyin.toLowerCase());
      }
    }
  }

  const seen = new Set();
  const scored = pairs
    .map((givenChars) => scoreName(surname, givenChars, analysis))
    .filter((name) => !hasBadWord(name.fullName))
    .filter((name) => {
      // Ancestor avoidance
      if (avoidChars.size) {
        for (const ch of name.givenName) {
          if (avoidChars.has(ch)) return false;
        }
      }
      if (avoidPinyins.size) {
        for (const ch of name.givenName) {
          const cd = findOrCreateChar(ch);
          if (cd.pinyin && avoidPinyins.has(cd.pinyin.toLowerCase())) return false;
        }
      }
      return true;
    })
    .filter((name) => {
      if (seen.has(name.fullName)) return false;
      seen.add(name.fullName);
      return true;
    })
    .sort((a, b) => b.score - a.score || b.breakdown.element - a.breakdown.element || a.fullName.localeCompare(b.fullName, 'zh-Hans-CN'));

  return {
    analysis,
    names: diversifyTopNames(scored, input.count)
  };
}

export function compareName(rawInput = {}) {
  const input = normalizeProfile(rawInput);
  const analysisResult = calcBaziAnalysis(input);
  if (analysisResult.error) {
    return { analysis: { input, ...analysisResult }, original: null, target: null, targets: [], alternatives: [], verdict: '排盘失败，无法对比。请检查出生日期。' };
  }
  const analysis = { input, ...analysisResult };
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
  const generated = generateNames({ ...input, count: Math.max(input.count, 20) }).names;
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

function getCandidateChars(input) {
  return CHARACTERS.filter((item) => {
    // Defensive: exclude kangxi-only chars (should not exist post-rebuild)
    if (!item.tags.some(t => t !== 'kangxi')) return false;
    if (!isProfessionalMeaning(item.meaning)) return false;
    const genderOk = input.gender === 'neutral' || item.gender === 'neutral' || item.gender === input.gender;
    const styleOk = input.style === 'balanced' || item.tags.includes(input.style) || item.tags.includes('balanced');
    return genderOk && styleOk;
  });
}

function selectTopCandidates(chars, priorityElements, limit, style) {
  if (chars.length <= limit) return chars;
  const scored = chars.map(c => {
    let score = 0;
    const idx = priorityElements.indexOf(c.element);
    // Top-3 priority elements (first 3): higher weight
    if (idx === 0) score = 8;
    else if (idx === 1) score = 5;
    else if (idx === 2) score = 3;
    // Elements 4-6 in priority (yongShen/xiShen beyond top needs)
    else if (idx >= 3 && idx <= 5) score = 1;
    if (c.strokes >= 5 && c.strokes <= 22) score += 1;
    const tierBonus = { manual: 8, radical: 4, kangxi: 0 };
    score += tierBonus[c.tier] || 0;
    if (c.tags.includes(style)) score += 6;
    return { char: c, score };
  });
  scored.sort((a, b) => b.score - a.score);
  const eliteCount = Math.floor(limit * 0.85);
  const elite = scored.slice(0, eliteCount).map(s => s.char);
  const rest = scored.slice(eliteCount);
  const step = Math.max(1, Math.floor(rest.length / (limit - eliteCount)));
  const diverse = [];
  for (let i = 0; i < rest.length && diverse.length < limit - eliteCount; i += step) {
    diverse.push(rest[i].char);
  }
  return [...elite, ...diverse];
}

function diversifyTopNames(scored, count) {
  const passes = [
    { firstLimit: 1, secondLimit: 1, patternLimit: 4 },
    { firstLimit: 2, secondLimit: 2, patternLimit: 6 },
    { firstLimit: 99, secondLimit: 99, patternLimit: 99 }
  ];
  const selected = [];
  const selectedSet = new Set();
  const firstCounts = new Map();
  const secondCounts = new Map();
  const patternCounts = new Map();

  for (const pass of passes) {
    for (const item of scored) {
      if (selected.length >= count) break;
      if (selectedSet.has(item.fullName)) continue;
      const chars = [...item.givenName];
      const [first = '', second = ''] = chars;
      const pattern = item.elements.join('/');
      if ((firstCounts.get(first) || 0) >= pass.firstLimit) continue;
      if (second && (secondCounts.get(second) || 0) >= pass.secondLimit) continue;
      if ((patternCounts.get(pattern) || 0) >= pass.patternLimit) continue;
      const swapped = getSwappedPairName(item, chars);
      if (swapped && selectedSet.has(swapped)) continue;

      selected.push(item);
      selectedSet.add(item.fullName);
      if (swapped) selectedSet.add(swapped);
      firstCounts.set(first, (firstCounts.get(first) || 0) + 1);
      if (second) secondCounts.set(second, (secondCounts.get(second) || 0) + 1);
      patternCounts.set(pattern, (patternCounts.get(pattern) || 0) + 1);
    }
  }

  return selected;
}

function getSwappedPairName(item, chars = [...item.givenName]) {
  if (chars.length !== 2) return '';
  return `${item.surname}${chars[1]}${chars[0]}`;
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
