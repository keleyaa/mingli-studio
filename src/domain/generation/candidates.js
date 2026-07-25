import { CHARACTERS } from '../data.js';
import { clampInt } from '../constants.js';
import { scoreName, hasBadWord } from '../scoring/index.js';
import { isProfessionalMeaning } from '../meaning.js';
import { assertScoreableNameData, findKnownChar, getSurname } from './characters.js';

export function generateNamesForAnalysis(input, analysis) {
  if (analysis.status !== 'complete' || analysis.error || !analysis.candidateGenerationAllowed) {
    return { analysis, names: [] };
  }

  const surname = getSurname(input.surname);
  try {
    assertScoreableNameData(surname, []);
  } catch {
    return { analysis, names: [] };
  }
  const allChars = getCandidateChars(input);
  const [primary, secondary, tertiary] = analysis.needs;
  // Merge needs with yongShen for broader candidate coverage
  const priorityElements = [...new Set([primary, secondary, tertiary, ...(analysis.yongJi?.yongShen || []), ...(analysis.yongJi?.xiShen || [])])];

  // Select candidates: weighted by yongShen/xiShen + energy needs priority
  const candidateLimit = clampInt(input.count * 8, 160, 120, 240);
  const chars = selectTopCandidates(allChars, priorityElements, candidateLimit, input.style);

  const pairs = [];

  if (input.generationChar) {
    const fixed = findKnownChar(input.generationChar);
    if (!fixed) return { analysis, names: [] };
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
        const charData = findKnownChar(ch);
        if (charData?.pinyin) avoidPinyins.add(charData.pinyin.toLowerCase());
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
          const cd = findKnownChar(ch);
          if (cd?.pinyin && avoidPinyins.has(cd.pinyin.toLowerCase())) return false;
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
