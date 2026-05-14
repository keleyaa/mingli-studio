import { ELEMENTS, SURNAMES, CHARACTERS, BAD_WORDS } from './data.js';
import { STROKES, estimateStrokesRaw } from './strokes.js';
import { clampInt, positiveMod } from './constants.js';
import { calcBaziAnalysis } from './bazi.js';
import { scoreName, hasBadWord, buildCompareVerdict } from './scoring.js';
import { normalizeProfile } from './profile.js';
import { deriveNamingStrategy } from './strategy.js';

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
  const priorityElements = [primary, secondary, tertiary];

  // Select candidates: weighted by element priority. Keep the pool proportional
  // to the requested output so common 20-name runs do not score tens of
  // thousands of low-value combinations.
  const candidateLimit = clampInt(input.count * 8, 160, 120, 240);
  const chars = selectTopCandidates(allChars, analysis.needs, candidateLimit, input.style, analysis.yongJi);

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

    // 三字名: 仅复姓(2字姓)生成，单姓跳过
    if (surname.text.length >= 2) {
      const threeCharPool = chars.slice(0, 20);
      let threeCharCount = 0;
      const MAX_THREE_CHAR = 3000;
      outer:
      for (const first of threeCharPool) {
        for (const second of threeCharPool) {
          if (first.char === second.char) continue;
          for (const third of threeCharPool) {
            if (threeCharCount >= MAX_THREE_CHAR) break outer;
            if (third.char === first.char || third.char === second.char) continue;
            const hits = (priorityElements.includes(first.element) ? 1 : 0) +
                         (priorityElements.includes(second.element) ? 1 : 0) +
                         (priorityElements.includes(third.element) ? 1 : 0);
            if (hits >= 2) {
              pairs.push([first, second, third]);
              threeCharCount++;
            }
          }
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
  const givenText = stripSurname(input.originalName, input.surname);
  const targetTexts = normalizeCompareTargets(rawInput.compareTargetNames ?? rawInput.compareTargetName, input.surname);
  const givenChars = [...givenText].map(findOrCreateChar);
  const original = givenChars.length
    ? scoreName(surname, givenChars.slice(0, 2), analysis)
    : null;
  const targets = targetTexts.map((targetText) => scoreName(surname, [...targetText].map(findOrCreateChar).slice(0, 2), analysis));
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
    const genderOk = input.gender === 'neutral' || item.gender === 'neutral' || item.gender === input.gender;
    const styleOk = input.style === 'balanced' || item.tags.includes(input.style) || item.tags.includes('balanced');
    return genderOk && styleOk;
  });
}

function selectTopCandidates(chars, needs, limit, style, yongJi) {
  if (chars.length <= limit) return chars;
  const scored = chars.map(c => {
    let score = 0;
    const idx = needs.indexOf(c.element);
    if (idx === 0) score = 5;
    else if (idx === 1) score = 3;
    else if (idx === 2) score = 1;
    if (c.strokes >= 5 && c.strokes <= 22) score += 1;
    // YongShen priority: yongShen match (+10) > xiShen (+6) > neutral (+0) > jiShen (-8)
    if (yongJi?.yongShen?.includes(c.element)) score += 10;
    else if (yongJi?.xiShen?.includes(c.element)) score += 6;
    else if (yongJi?.jiShen?.includes(c.element)) score -= 8;
    // Quality tier: style-match (+8) > balanced (+4) > curated (+2)
    const hasStyleTag = c.tags.some(t => t !== 'kangxi');
    if (c.tags.includes(style)) score += 8;
    else if (c.tags.includes('balanced')) score += 4;
    else if (hasStyleTag) score += 2;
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

function normalizeCompareTargets(value, surname) {
  const values = Array.isArray(value) ? value : [value];
  const seen = new Set();
  return values
    .flatMap((item) => splitCompareTargetText(item))
    .flatMap((item) => expandCompareTargetVariants(item))
    .map((item) => normalizeCompareTarget(item, surname))
    .filter(Boolean)
    .filter((item) => {
      if (seen.has(item)) return false;
      seen.add(item);
      return true;
    });
}

function splitCompareTargetText(value) {
  return String(value || '')
    .replace(/\s*([（(])\s*/g, '$1')
    .replace(/\s*([）)])\s*/g, '$1')
    .split(/[\s,，、;；|/]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function expandCompareTargetVariants(value) {
  const text = String(value || '').trim();
  const match = text.match(/^(.*?)[（(]([^()（）]+)[）)](.*)$/);
  if (!match) return [text];

  const [, before, rawAlternates, after] = match;
  const primary = `${before}${after}`.trim();
  const variants = rawAlternates
    .split(/[,\s，、;；|/]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => `${replaceLastChar(before, item)}${after}`.trim());
  return [primary, ...variants].filter(Boolean);
}

function normalizeCompareTarget(value, surname) {
  const stripped = stripSurname(value, surname);
  if (stripped.length <= 2) return stripped;
  return [...stripped].slice(-2).join('');
}

function replaceLastChar(text, replacement) {
  const chars = [...String(text || '')];
  if (!chars.length) return replacement;
  return `${chars.slice(0, -1).join('')}${replacement}`;
}
