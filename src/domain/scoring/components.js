import { BRANCH_ELEMENTS, ELEMENT_CYCLE, ELEMENT_RESTRAINT, STEM_COMBINE_ELEMENT, clampInt } from '../constants.js';
import { scoreGlyphBalance } from '../glyph.js';
import { formatProfessionalMeaning } from '../meaning.js';
import { countLuckyWuge, elementRelation } from '../wuge.js';
import { getZodiacPrefs } from '../zodiac.js';

export function calcNameConfidence(givenChars) {
  const estimatedCount = givenChars.filter((item) => item.source === 'estimated').length;
  if (!estimatedCount) return 100;
  const singlePenalty = givenChars.length === 1 ? 8 : 0;
  const confidence = 100 - estimatedCount * 14 - singlePenalty;
  return clampInt(confidence, 100, 68, 100);
}

export function scoreElement(elements, needs) {
  const primary = needs[0];
  const secondary = needs[1];
  const tertiary = needs[2];
  let score = 34;
  let matches = 0;
  for (const element of elements) {
    if (element === primary) {
      score += 24;
      matches += 1;
    } else if (element === secondary) {
      score += 16;
      matches += 1;
    } else if (element === tertiary) {
      score += 8;
    } else if (element === ELEMENT_CYCLE[primary]) {
      score += 4;
    } else if (element === ELEMENT_RESTRAINT[primary]) {
      score -= 10;
    } else if (needs.slice(3).includes(element)) { // 第4-5位为命局最不缺的元素
      score -= 6;
    } else {
      score -= 2;
    }
  }
  if (new Set(elements).size > 1) score += 6;
  else score -= 8;
  if (matches >= 2) score += 10;
  else if (!matches) score -= 8;

  return clampInt(score, 0, 18, 100);
}

// ── Bazi-core scoring (用神/格局/通关/调候) ──

// 用神契合度: yongShen/xiShen/jiShen alignment → 0-100
// Wide deliberate spread for differentiation:
//   2 yongShen + 0 jiShen = 100 (perfect)
//   1 yongShen + 1 xiShen  = 72
//   1 yongShen + 0 xiShen  = 60
//   0 yongShen + 2 xiShen  = 55
//   0 yongShen + 0 xiShen  = 25
//   1 yongShen + 1 jiShen  = 30
//   0 yongShen + 1 jiShen  = 10
export function scoreYongJiCore(elements, yongJi) {
  if (!yongJi) return 20;
  let score = 20;
  const yHits = elements.filter(e => yongJi.yongShen?.includes(e)).length;
  const xHits = elements.filter(e => yongJi.xiShen?.includes(e)).length;
  const jHits = elements.filter(e => yongJi.jiShen?.includes(e)).length;
  score += yHits * 40;
  score += xHits * 15;
  score -= jHits * 40;
  if (yHits >= 2 && jHits === 0) score += 10; // perfect yongShen match
  if (jHits >= 2) score -= 20;                  // double jiShen disaster
  // Floor at 0 (not 10) — let final scoreName clamp enforce overall minimum
  return clampInt(score, 0, 0, 100);
}

// 格局顺应: pattern-tenGod + pattern quality → 0-100
export function scorePatternAlignment(elements, bazi) {
  if (!bazi?.dayStem || !bazi?.dayElement || !bazi?.pattern) return 50;
  let dayElement = bazi.dayElement;
  if (bazi.pattern.type === '化气') {
    dayElement = STEM_COMBINE_ELEMENT[bazi.dayStem] || bazi.dayElement;
  }
  const { favor, avoid } = getFavorableTenGods(bazi.pattern.pattern);
  const quality = bazi.pattern.quality || '成格';
  let base = quality === '成格' ? 45 : quality === '破格' ? 30 : 38;
  for (const e of elements) {
    // Check both yin and yang variants — name characters have unknown polarity
    const tgPair = getTenGodPair(dayElement, e);
    const inFavor = tgPair.some(tg => favor.includes(tg));
    const inAvoid = tgPair.some(tg => avoid.includes(tg));
    if (inFavor && !inAvoid) base += 26;
    else if (inAvoid && !inFavor) base -= 18;
    else if (inFavor && inAvoid) base += 4; // mixed signal — small positive
    else base += 8;
  }
  return clampInt(base, 0, 15, 100);
}

// 通关调和: bridge element contribution → 0-100
export function scoreBridgeContribution(elements, energy) {
  if (!energy) return 50;
  const sorted = Object.entries(energy).sort(([,a], [,b]) => b - a);
  const strongest = sorted[0][0];
  const weakest = sorted[sorted.length - 1][0];
  // Check if strongest restrains weakest
  if (ELEMENT_RESTRAINT[strongest] !== weakest) return 50; // no clash, neutral
  const bridge = ELEMENT_CYCLE[strongest]; // strongest → bridge
  let score = 30;
  for (const e of elements) {
    if (e === bridge) score += 35; // direct bridge match
    else if (e === ELEMENT_CYCLE[bridge]) score += 15; // bridge generates
    else if (e === weakest) score -= 12; // adding to the weak side
  }
  return clampInt(score, 0, 15, 100);
}

// 调候修正: climate alignment → 0-100
export function scoreClimateAlignment(elements, climate, urgency = 0) {
  if (!climate?.elements?.length) return 50;
  // urgency: 0-4 from calculateClimateUrgency (winter/summer + stem/branch check)
  const urgencyBonus = urgency >= 4 ? 20 : urgency >= 3 ? 15 : urgency >= 2 ? 8 : 0;
  let score = 40 + urgencyBonus;
  for (const e of elements) {
    if (climate.elements.includes(e)) score += 30;
    else if (ELEMENT_CYCLE[e] && climate.elements.includes(ELEMENT_CYCLE[e])) score += 10;
  }
  return clampInt(score, 0, 20, 100);
}

// ── Small bonuses (±3 max each) ──

export function scoreShenShaBonus(elements, extendedShenSha) {
  if (!extendedShenSha?.length) return 0;
  let score = 0;
  const auspiciousTypes = new Set(['大吉','吉']);
  for (const ss of extendedShenSha) {
    const elem = ss.branch ? BRANCH_ELEMENTS[ss.branch] : null;
    if (!elem) continue;
    const hasElem = elements.includes(elem);
    const generates = elements.some(e => ELEMENT_CYCLE[e] === elem);
    if (auspiciousTypes.has(ss.type)) {
      if (hasElem) score += 1;
      if (generates) score += 1;
    } else if (ss.type === '凶') {
      if (elements.some(e => ELEMENT_RESTRAINT[e] === elem)) score += 1;
    }
  }
  return clampInt(score, -2, -2, 2);
}

export function scoreZodiacBonus(elements, zodiac) {
  if (!zodiac) return 0;
  const prefs = getZodiacPrefs(zodiac);
  if (!prefs) return 0;
  let score = 0;
  for (const e of elements) {
    if (prefs.likes && [...prefs.likes].some(l => e === l)) score += 1;
  }
  return clampInt(score, -1, -1, 1);
}

// 大运 bonus: check name-element compatibility with current/future 大运
export function scoreDaYunBonus(elements, fortunes) {
  if (!fortunes?.profiles?.length) return 0;
  const profile = fortunes.profiles[0];
  if (!profile.daYun?.length) return 0;
  const currentYear = fortunes.currentYear;

  // Check current + next 2 大运 (covering ~30 years for child naming)
  const relevantDaYun = [];
  for (const dy of profile.daYun) {
    if (dy.startYear <= currentYear && dy.endYear >= currentYear) relevantDaYun.push(dy);
    else if (dy.startYear > currentYear && relevantDaYun.length < 3) relevantDaYun.push(dy);
  }

  let score = 0;
  for (const dy of relevantDaYun.slice(0, 3)) {
    if (!dy.stemElement) continue;
    for (const e of elements) {
      const rel = elementRelation(dy.stemElement, e);
      if (rel === '生入') score += 4;
      else if (rel === '生出') score += 5;
      else if (rel === '比和') score += 3;
      else if (rel === '克入') score -= 4;
      else if (rel === '克出') score -= 6;
    }
  }
  return clampInt(score, -6, -6, 8);
}

// ── 十神精确分类 (yin-yang aware, 10 types) ──
// Returns both possible ten-gods for an element pair (since we don't know target stem polarity)
function getTenGodPair(dayElement, targetElement) {
  if (!dayElement || !targetElement) return [];
  if (dayElement === targetElement) return ['比肩', '劫财'];
  if (ELEMENT_CYCLE[dayElement] === targetElement) return ['食神', '伤官'];
  if (ELEMENT_CYCLE[targetElement] === dayElement) return ['偏印', '正印'];
  if (ELEMENT_RESTRAINT[dayElement] === targetElement) return ['偏财', '正财'];
  if (ELEMENT_RESTRAINT[targetElement] === dayElement) return ['七杀', '正官'];
  return [];
}

// ── 格局喜忌: 精确十神映射 (子平真诠) ──

function getFavorableTenGods(patternName) {
  const map = {
    // 正官格: 喜财生官, 喜印制伤护官; 忌伤官克官, 忌七杀混官
    '正官格': { favor: ['正财','偏财','正印','偏印'], avoid: ['伤官','七杀'] },
    // 七杀格: 喜食神制杀(最优), 喜印制杀化杀; 忌财党杀
    '七杀格': { favor: ['食神','伤官','正印','偏印'], avoid: ['正财','偏财'] },
    // 正财格: 喜食伤生财, 喜官杀护财; 忌比劫夺财
    '正财格': { favor: ['食神','伤官','正官','七杀'], avoid: ['比肩','劫财'] },
    '偏财格': { favor: ['食神','伤官','正官','七杀'], avoid: ['比肩','劫财'] },
    // 正印格: 喜官杀生印, 喜比劫助身; 忌财星破印
    '正印格': { favor: ['正官','七杀','比肩','劫财'], avoid: ['正财','偏财'] },
    '偏印格': { favor: ['正财','偏财','比肩','劫财'], avoid: ['食神'] },
    // 食神格: 喜财星流通, 喜比劫助食; 忌偏印夺食
    '食神格': { favor: ['正财','偏财','比肩','劫财'], avoid: ['偏印'] },
    // 伤官格: 喜印星制伤, 喜财星化泄; 忌官星被伤
    '伤官格': { favor: ['正印','偏印','正财','偏财'], avoid: ['正官'] },
    // 建禄/月刃: 身旺喜克泄耗
    '建禄格': { favor: ['食神','伤官','正财','偏财','正官','七杀'], avoid: ['比肩','劫财','正印','偏印'] },
    '月刃格': { favor: ['正官','七杀','食神','伤官'], avoid: ['比肩','劫财'] },
    '杂格': { favor: ['正印','偏印','比肩','劫财'], avoid: [] },
    // 专旺格: 喜印比顺旺势 (aligned with deriveYongJi)
    '曲直格': { favor: ['比肩','劫财','正印','偏印'], avoid: ['正官','七杀'] },
    '炎上格': { favor: ['比肩','劫财','正印','偏印'], avoid: ['正官','七杀'] },
    '稼穑格': { favor: ['比肩','劫财','正印','偏印'], avoid: ['正官','七杀'] },
    '从革格': { favor: ['比肩','劫财','正印','偏印'], avoid: ['正官','七杀'] },
    '润下格': { favor: ['比肩','劫财','正印','偏印'], avoid: ['正官','七杀'] },
    // 从格: 从旺势, 喜生扶旺神
    '从木格': { favor: ['正印','偏印','比肩','劫财'], avoid: [] },
    '从火格': { favor: ['正印','偏印','比肩','劫财'], avoid: [] },
    '从土格': { favor: ['正印','偏印','比肩','劫财'], avoid: [] },
    '从金格': { favor: ['正印','偏印','比肩','劫财'], avoid: [] },
    '从水格': { favor: ['正印','偏印','比肩','劫财'], avoid: [] },
    '化气格': { favor: ['比肩','劫财','正印','偏印'], avoid: [] }, // aligned with deriveYongJi: combined-elem 比劫+印
  };
  return map[patternName] || { favor: ['正印','偏印','比肩','劫财'], avoid: [] };
}

export function buildYongJiHit(elements, yongJi) {
  if (!yongJi) return { yong: [], xi: [], ji: [], text: '' };
  const result = {
    yong: elements.filter(e => yongJi.yongShen?.includes(e)),
    xi: elements.filter(e => yongJi.xiShen?.includes(e)),
    ji: elements.filter(e => yongJi.jiShen?.includes(e))
  };
  const parts = [];
  if (result.yong.length) parts.push(`用神命中${result.yong.join('、')}(${result.yong.length}字)`);
  if (result.xi.length) parts.push(`喜神命中${result.xi.join('、')}`);
  if (result.ji.length) parts.push(`⚠ 忌神${result.ji.join('、')}`);
  // Pattern quality context
  if (yongJi.patternQuality === '破格') parts.push(`格局${yongJi.patternQuality}，需名字救应`);
  else if (yongJi.patternQuality === '待救应') parts.push(`格局${yongJi.patternQuality}，名字可助成格`);
  result.text = parts.join('；');
  return result;
}

export function scoreWuge(wuge, sancaiEval) {
  const lucky = countLuckyWuge(wuge).lucky;
  let score = 24 + lucky * 11;
  if (sancaiEval?.label === '大吉') score += 20;
  else if (sancaiEval?.label === '吉') score += 12;
  else if (sancaiEval?.label === '半吉') score += 5;
  else if (sancaiEval?.label === '半凶') score -= 8;
  else if (sancaiEval?.label === '凶') score -= 16;
  if (wuge.zongge === 81) score += 6;
  return clampInt(score, 0, 18, 100);
}

export function scoreMeaning(givenChars, style) {
  let score = 42;
  for (const item of givenChars) {
    if (item.tags.includes(style)) score += 16;
    else if (item.tags.includes('balanced')) score += 10;
    const professionalMeaning = formatProfessionalMeaning(item.meaning);
    if (professionalMeaning !== '字义需结合语境审慎考察' && professionalMeaning.length >= 4) score += 4;
    if (item.source === 'estimated') score -= 12;
  }
  if (new Set(givenChars.map((item) => item.meaning)).size === givenChars.length) score += 4;
  return clampInt(score, 0, 20, 96);
}

export function scoreShape(givenStrokes, givenChars) {
  if (givenStrokes.length === 1) return clampInt(givenStrokes[0] >= 6 && givenStrokes[0] <= 16 ? 78 : 54, 54, 18, 100);
  return clampInt(scoreGlyphBalance(givenChars || []), 50, 18, 100);
}

export function getGrade(score) {
  if (score >= 90) return '优选';
  if (score >= 80) return '稳妥';
  if (score >= 70) return '可用';
  return '备选';
}

export function buildNote(givenChars, needs, score) {
  const elements = givenChars.map(item => item.element).join('、');
  return `补${needs.slice(0, 2).join('、')}，名中取${elements}，综合${getGrade(score)}。`;
}
