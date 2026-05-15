import { ELEMENT_CYCLE, ELEMENT_RESTRAINT, NAME_SCORE_WEIGHTS, STEM_YINYANG, STEM_ELEMENTS, clampInt } from './constants.js';
import { BAD_WORDS } from './data.js';
import { calcSancai, calcWuge, countLuckyWuge, elementRelation, evaluateSancai } from './wuge.js';
import { checkZodiacChar, getZodiacPrefs } from './zodiac.js';
import { scoreGlyphBalance, getGlyphDescription } from './glyph.js';
import { getHexagram, getHexagramFortune } from './hexagram.js';

export function scoreName(surname, givenChars, analysis) {
  const fullName = `${surname.text}${givenChars.map((item) => item.char).join('')}`;
  const givenName = givenChars.map((item) => item.char).join('');
  const elements = givenChars.map((item) => item.element);
  const strokes = {
    surname: surname.strokes,
    given: givenChars.map((item) => item.strokes)
  };
  const wuge = calcWuge(surname.strokes, strokes.given);
  const hexagram = getHexagram(wuge.zongge);
  const sancai = calcSancai(wuge);
  const sancaiEval = evaluateSancai(sancai);

  // 10-dimension unified breakdown (Bazi-core 80% + quality 20%)
  const breakdown = {
    yongJi:   scoreYongJiCore(elements, analysis.yongJi),
    element:  scoreElement(elements, analysis.needs),
    pattern:  scorePatternAlignment(elements, analysis.bazi),
    bridge:   scoreBridgeContribution(elements, analysis.energy),
    climate:  scoreClimateAlignment(elements, analysis.yongJi?.climate, analysis.yongJi?.climateUrgency),
    wuge:     scoreWuge(wuge, sancaiEval),
    phonetic: scorePhonetic(surname.text, givenChars),
    sancai:   sancaiEval.score,
    meaning:  scoreMeaning(givenChars, analysis.input.style),
    shape:    scoreShape(strokes.given, givenChars)
  };

  // Unified weighted sum (no core/bonus split)
  const weighted =
    breakdown.yongJi   * NAME_SCORE_WEIGHTS.yongJi +
    breakdown.element  * NAME_SCORE_WEIGHTS.element +
    breakdown.pattern  * NAME_SCORE_WEIGHTS.pattern +
    breakdown.bridge   * NAME_SCORE_WEIGHTS.bridge +
    breakdown.climate  * NAME_SCORE_WEIGHTS.climate +
    breakdown.wuge     * NAME_SCORE_WEIGHTS.wuge +
    breakdown.phonetic * NAME_SCORE_WEIGHTS.phonetic +
    breakdown.sancai   * NAME_SCORE_WEIGHTS.sancai +
    breakdown.meaning  * NAME_SCORE_WEIGHTS.meaning +
    breakdown.shape    * NAME_SCORE_WEIGHTS.shape;

  // Base = weighted directly, ceiling high enough for spread
  const baseScore = clampInt(Math.round(weighted), 0, 30, 88);

  // Micro-bonuses: shensha + hexagram + daYun + zodiac (±1-2 each, total ~±4)
  const shenShaBonus = scoreShenShaBonus(elements, analysis.bazi?.extendedShenSha);
  const hexagramBonus = Math.round(getHexagramFortune(hexagram) * 0.5);
  const daYunBonus = Math.round(scoreDaYunBonus(elements, analysis.bazi?.fortunes) * 0.5);
  const zodiacBonus = scoreZodiacBonus(elements, analysis.bazi?.zodiac);
  const bonusTotal = shenShaBonus + hexagramBonus + daYunBonus + zodiacBonus;

  const confidence = calcNameConfidence(givenChars);
  const confidencePenalty = Math.round((100 - confidence) / 6);

  const score = clampInt(baseScore + bonusTotal - confidencePenalty, 0, 20, 98);

  const scoringModel = {
    weights: NAME_SCORE_WEIGHTS,
    weightedRaw: Math.round(weighted),
    bonusTotal,
    shenShaBonus,
    hexagramBonus,
    daYunBonus,
    zodiacBonus,
    confidencePenalty,
    diagnosis: diagnoseBingYao(elements, analysis),
    note: buildBingYaoNote(elements, analysis, breakdown, wuge, sancaiEval, score)
  };

  return {
    fullName,
    surname: surname.text,
    givenName,
    baseScore,
    score,
    confidence,
    confidencePenalty,
    grade: getGrade(score),
    elements,
    strokes,
    wuge,
    sancai,
    sancaiEval,
    wugeLucky: countLuckyWuge(wuge),
    breakdown,
    shenShaBonus,
    hexagramBonus,
    daYunBonus,
    zodiacBonus,
    hexagram,
    yongJiHit: buildYongJiHit(elements, analysis.yongJi),
    scoringModel,
    assessment: buildAssessment(givenChars, analysis, breakdown, wuge, sancai, score),
    estimatedChars: givenChars.filter((item) => item.source === 'estimated').map((item) => item.char),
    meaning: givenChars.map((item) => `${item.char}：${item.meaning}`).join('；'),
    note: buildNote(givenChars, analysis.needs, score)
  };
}

function calcNameConfidence(givenChars) {
  const estimatedCount = givenChars.filter((item) => item.source === 'estimated').length;
  if (!estimatedCount) return 100;
  const singlePenalty = givenChars.length === 1 ? 8 : 0;
  const confidence = 100 - estimatedCount * 14 - singlePenalty;
  return clampInt(confidence, 100, 68, 100);
}

function scoreElement(elements, needs) {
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
function scoreYongJiCore(elements, yongJi) {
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
  return clampInt(score, 0, 10, 100);
}

// 格局顺应: pattern-tenGod + pattern quality → 0-100
function scorePatternAlignment(elements, bazi) {
  if (!bazi?.dayStem || !bazi?.dayElement || !bazi?.pattern) return 50;
  // For 化气格, use the combined element (not original day element) for tenGod mapping
  let dayElement = bazi.dayElement;
  if (bazi.pattern.type === '化气') {
    dayElement = STEM_COMBINE_ELEMENT[bazi.dayStem] || bazi.dayElement;
  }
  const { favor, avoid } = getFavorableTenGods(bazi.pattern.pattern);
  const quality = bazi.pattern.quality || '成格';
  let base = quality === '成格' ? 45 : quality === '破格' ? 30 : 38;
  for (const e of elements) {
    const tg = getTenGod(dayElement, e, bazi.dayStem);
    if (!tg) continue;
    if (favor.includes(tg)) base += 26;
    else if (avoid.includes(tg)) base -= 18;
    else base += 8;
  }
  return clampInt(base, 0, 15, 100);
}

// 通关调和: bridge element contribution → 0-100
function scoreBridgeContribution(elements, energy) {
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
function scoreClimateAlignment(elements, climate, urgency = 0) {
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

function scoreShenShaBonus(elements, extendedShenSha) {
  if (!extendedShenSha?.length) return 0;
  let score = 0;
  const auspiciousTypes = new Set(['大吉','吉']);
  for (const ss of extendedShenSha) {
    const elem = ss.branch ? (['申','酉'].includes(ss.branch) ? '金' : ['亥','子'].includes(ss.branch) ? '水' : ['寅','卯'].includes(ss.branch) ? '木' : ['巳','午'].includes(ss.branch) ? '火' : '土') : null;
    if (!elem) continue;
    const hasElem = elements.includes(elem);
    const generates = elements.some(e => ELEMENT_CYCLE[e] === elem);
    if (auspiciousTypes.has(ss.type)) {
      if (hasElem) score += 1;   // same element as auspicious shensha
      if (generates) score += 1; // generates the shensha element
    } else if (ss.type === '凶') {
      if (elements.some(e => ELEMENT_RESTRAINT[e] === elem)) score += 1; // restrains the inauspicious
    }
  }
  return clampInt(score, -2, -2, 2);
}

function scoreZodiacBonus(elements, zodiac) {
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
function scoreDaYunBonus(elements, fortunes) {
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

function getTenGod(dayElement, targetElement, dayStem) {
  if (!dayElement || !targetElement) return '';
  const sameYinYang = dayStem && STEM_YINYANG[dayStem]
    ? STEM_YINYANG[dayStem] === '阳' // assume target follows same polarity
    : true;
  if (dayElement === targetElement) return sameYinYang ? '比肩' : '劫财';
  if (ELEMENT_CYCLE[dayElement] === targetElement) return sameYinYang ? '食神' : '伤官';
  if (ELEMENT_CYCLE[targetElement] === dayElement) return sameYinYang ? '偏印' : '正印';
  if (ELEMENT_RESTRAINT[dayElement] === targetElement) return sameYinYang ? '偏财' : '正财';
  if (ELEMENT_RESTRAINT[targetElement] === dayElement) return sameYinYang ? '七杀' : '正官';
  return '';
}

// 十神 → element: what element produces this tenGod from dayElement
function elementForTenGod(tenGod, dayElement) {
  if (!dayElement) return '';
  if (['比肩','劫财'].includes(tenGod)) return dayElement;
  if (['食神','伤官'].includes(tenGod)) return ELEMENT_CYCLE[dayElement] || '';
  if (['正印','偏印'].includes(tenGod)) return Object.keys(ELEMENT_CYCLE).find(k => ELEMENT_CYCLE[k] === dayElement) || '';
  if (['正财','偏财'].includes(tenGod)) return ELEMENT_RESTRAINT[dayElement] || '';
  if (['正官','七杀'].includes(tenGod)) return Object.keys(ELEMENT_RESTRAINT).find(k => ELEMENT_RESTRAINT[k] === dayElement) || '';
  return '';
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

function buildYongJiHit(elements, yongJi) {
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

function scorePhonetic(surnameText, givenChars) {
  const tones = givenChars.map((item) => item.tone);
  const pinyins = givenChars.map((item) => item.pinyin || '');
  let score = 52;
  if (tones.length === 1) {
    score += tones[0] === 4 ? 4 : 12;
    if (surnameText.length === 1 && tones[0] === 3) score -= 10;
    // Near-homophone check for single-char names
    if (pinyins[0] && isBadHomophone(pinyins[0])) score -= 16;
    return clampInt(score, 0, 24, 94);
  }
  // Tone variety
  if (tones[0] !== tones[1]) score += 18;
  else score -= 8;
  if (new Set(tones).size === tones.length) score += 6;
  score -= tones.filter((tone) => tone === 4).length * 4;

  // Surname-given name tone interface
  if (surnameText.length === 1 && tones[0] === 3) score -= 4;
  else if (surnameText.length === 1) score += 6;

  // Pinyin-based analysis (when pinyin data is available)
  if (pinyins.every(p => p)) {
    // Tone sandhi (上声连读变调): two consecutive 3rd tones
    if (tones.length === 2 && tones[0] === 3 && tones[1] === 3) score += 6;

    // 双声 (same initial consonant)
    const initials = pinyins.map(getInitial);
    if (initials[0] && initials[1] && initials[0] === initials[1]) {
      score -= initials[0].length <= 1 ? 10 : 4;
    }

    // 叠韵 (same final)
    const finals = pinyins.map(getFinal);
    if (finals[0] && finals[1] && finals[0] === finals[1]) score += 6;

    // 平仄 analysis
    const zeTones = tones.filter(t => t === 3 || t === 4);
    if (tones.length === 2 && zeTones.length === 1) score += 8;

    // Resonant finals bonus
    const resonantFinals = finals.filter(f => /[nŋ]/.test(f) || /[aeo]ng/.test(f));
    if (resonantFinals.length >= 1) score += 4;

    // Avoid harsh consonant clusters
    const harshInitials = ['zh', 'ch', 'sh', 'z', 'c', 's', 'r'];
    if (harshInitials.includes(initials[0]) && harshInitials.includes(initials[1])) score -= 4;

    // 五音 matching — traditional phonology harmony check
    const wuyin = initials.map(getWuYin);
    if (wuyin[0] && wuyin[1] && wuyin[0] !== wuyin[1]) score += 4; // different 五音 categories = richer sound

    // Near-homophone check
    if (isBadHomophone(pinyins.join(''))) score -= 12;
  }

  return clampInt(score, 0, 24, 96);
}

// Map initial to 五音 (宫商角徵羽)
function getWuYin(initial) {
  const map = {
    g: '宫', k: '宫', h: '宫',
    zh: '商', ch: '商', sh: '商', r: '商', z: '商', c: '商', s: '商',
    j: '角', q: '角', x: '角', y: '角',
    d: '徵', t: '徵', n: '徵', l: '徵',
    b: '羽', p: '羽', m: '羽', f: '羽', w: '羽'
  };
  return map[initial] || '';
}

// Near-homophone bad word detection
const BAD_HOMOPHONES = new Set([
  'si', 'shasi', 'wang', 'bing', 'jiong', 'qiong', 'jian', 'yin',
  'yao', 'gui', 'shang', 'ku', 'kuqi', 'gudu', 'zhong', 'liu',
  'chu', 'cu', 'qian', 'xia', 'gou', 'zhu', 'sha', 'di'
]);

function isBadHomophone(pinyin) {
  const clean = pinyin.toLowerCase().replace(/[^a-z]/g, '');
  return BAD_HOMOPHONES.has(clean);
}

function getInitial(pinyin) {
  if (!pinyin) return '';
  const initials = ['zh', 'ch', 'sh', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'r', 'z', 'c', 's', 'y', 'w'];
  for (const i of initials) {
    if (pinyin.startsWith(i)) return i;
  }
  return ''; // zero initial (e.g., a, e, yi, wu)
}

function getFinal(pinyin) {
  if (!pinyin) return '';
  pinyin = pinyin.replace(/v/g, 'ü'); // input method convention: v = ü
  const initials = ['zh', 'ch', 'sh', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'r', 'z', 'c', 's'];
  let remainder = pinyin;
  const matchedInit = initials.find(i => remainder.startsWith(i));
  if (matchedInit) remainder = remainder.slice(matchedInit.length);
  // y- glide: ya→ia, yi→i, yu→ü, etc.
  if (pinyin.startsWith('y')) {
    const after = remainder.slice(1);
    if (/^[iīíǐì]/.test(after)) remainder = after;                      // yi→i
    else if (/^[uūúǔù]/.test(after)) {                                  // yu→ü (keep tone)
      const toneMap = { u: 'ü', ū: 'ǖ', ú: 'ǘ', ǔ: 'ǚ', ù: 'ǜ' };
      remainder = (toneMap[after[0]] || 'ü') + after.slice(1);
    }
    else remainder = 'i' + after;                                       // ya→ia, ye→ie
  }
  // w- glide: wa→ua, wu→u, etc.
  else if (pinyin.startsWith('w')) {
    const after = remainder.slice(1);
    if (/^[uūúǔù]/.test(after)) remainder = after;   // wu→u
    else remainder = 'u' + after;                    // wa→ua, wo→uo
  }
  // j/q/x + u → ü (check original pinyin since j/q/x already stripped from remainder)
  if (/^[jqx]/.test(pinyin) && /^[uūúǔù]/.test(remainder)) {
    const toneMap = { u: 'ü', ū: 'ǖ', ú: 'ǘ', ǔ: 'ǚ', ù: 'ǜ' };
    remainder = remainder.replace(/^[uūúǔù]/, m => toneMap[m] || 'ü');
  }
  return remainder || pinyin;
}

function scoreWuge(wuge, sancaiEval) {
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

function scoreMeaning(givenChars, style) {
  let score = 42;
  for (const item of givenChars) {
    if (item.tags.includes(style)) score += 16;
    else if (item.tags.includes('balanced')) score += 10;
    if (item.meaning.length >= 4) score += 4;
    if (item.source === 'estimated') score -= 12;
  }
  if (new Set(givenChars.map((item) => item.meaning)).size === givenChars.length) score += 4;
  return clampInt(score, 0, 20, 96);
}

function scoreShape(givenStrokes, givenChars) {
  if (givenStrokes.length === 1) return clampInt(givenStrokes[0] >= 6 && givenStrokes[0] <= 16 ? 78 : 54, 54, 18, 100);
  return clampInt(scoreGlyphBalance(givenChars || []), 50, 18, 100);
}

function getGrade(score) {
  if (score >= 90) return '优选';
  if (score >= 80) return '稳妥';
  if (score >= 70) return '可用';
  return '备选';
}

// ═══ 病药法诊断（滴天髓）═══
function diagnoseBingYao(elements, analysis) {
  const diseases = [];
  const remedies = [];
  if (!analysis) return { diseases, remedies, score_penalty: 0 };

  // 1. 扶抑之病
  const { level } = analysis.bazi?.dayStrength || {};
  if (level === '偏旺') diseases.push({ type: '扶抑', severity: 2, desc: '日主偏旺，气势过强需泄耗' });
  else if (level === '偏弱') diseases.push({ type: '扶抑', severity: 2, desc: '日主偏弱，根基不足需生扶' });

  // 2. 调候之病
  const urgency = analysis.yongJi?.climateUrgency || 0;
  if (urgency >= 3) diseases.push({ type: '调候', severity: urgency, desc: urgency >= 4 ? '极端气候，调候为急' : '气候失调，需优先调候' });

  // 3. 格局之病
  const pq = analysis.bazi?.pattern?.quality;
  if (pq === '破格') diseases.push({ type: '格局', severity: 3, desc: `格局被${analysis.bazi.pattern.breaking}所破` });
  else if (pq === '待救应') diseases.push({ type: '格局', severity: 1, desc: '格局待救应' });

  // 4. 药
  if (analysis.yongJi?.yongShen?.length) {
    const hits = elements.filter(e => analysis.yongJi.yongShen.includes(e)).length;
    remedies.push({ type: '用神', desc: `名字中${hits}个字取中用神`, effective: hits >= 1 });
  }
  if (pq === '破格' && analysis.yongJi?.patternYongShen?.length) {
    const patternHits = elements.filter(e => analysis.yongJi.patternYongShen.includes(e)).length;
    remedies.push({ type: '救应', desc: `名字中${patternHits}个字取中救应元素`, effective: patternHits >= 1 });
  }

  const score_penalty = diseases.reduce((s, d) => s + d.severity * 2, 0) -
    remedies.filter(r => r.effective).length * 6;
  return { diseases, remedies, score_penalty: Math.max(0, score_penalty) };
}

// ═══ 用神派评分note ═══
function buildBingYaoNote(elements, analysis, breakdown, wuge, sancaiEval, score) {
  if (!analysis?.bazi) return '';
  const ds = analysis.bazi.dayStrength || {};
  const yj = analysis.yongJi || {};
  const pat = analysis.bazi.pattern || {};
  const yHits = elements.filter(e => yj.yongShen?.includes(e)).length;

  const parts = [
    `【八字】日主${ds.dayStem || ''}${ds.dayElement || ''}，${ds.level || '?'}`,
    `【用神】${yj.yongShen?.join('、') || '?'}` + (yj.qiShaPriority ? '（七杀优先）' : ''),
    `【格局】${pat.pattern || '?'}(${pat.quality || '?'})${yj.patternQuality === '破格' ? '-需救应' : ''}`,
  ];
  if (yj.climateUrgency >= 3) parts.push(`【调候】紧迫度${'🔥'.repeat(yj.climateUrgency-1)}，调候优先`);
  if (yHits >= 1) parts.push(`【命中】名中含${elements.filter(e => yj.yongShen?.includes(e)).join('、')}，用神${yHits >= elements.length ? '全' : '半'}中`);
  parts.push(`【品质】五格${wuge}分，三才${sancaiEval?.label || '?'}，综合${score}分`);
  return parts.join('。\n');
}

function buildNote(givenChars, needs, score) {
  const elements = givenChars.map((item) => item.element).join('、');
  return `补${needs.slice(0, 2).join('、')}，名中取${elements}，综合${getGrade(score)}。`;
}

export function hasBadWord(name) {
  return BAD_WORDS.some((word) => name.includes(word));
}

function buildAssessment(givenChars, analysis, breakdown, wuge, sancai, score) {
  const nameElements = givenChars.map((item) => item.element);
  const needs = analysis.needs.slice(0, 2);
  const matchedNeeds = needs.filter((element) => nameElements.includes(element));
  const lucky = countLuckyWuge(wuge);
  const daYunCompatibility = scoreDaYunCompatibility(nameElements, analysis.bazi.fortunes);
  const zodiacCompat = buildZodiacAssessment(givenChars, analysis.bazi.zodiac);
  const yongJiHit = buildYongJiHit(nameElements, analysis.yongJi);

  const strengths = [
    buildElementAssessment(matchedNeeds, needs, nameElements),
    buildScoreAssessment('数理', breakdown.wuge, `${lucky.lucky}/${lucky.total} 个五格落在吉数区间`),
    buildScoreAssessment('音律', breakdown.phonetic, buildToneText(givenChars)),
    buildScoreAssessment('字形', breakdown.shape, buildShapeText(givenChars))
  ];
  if (yongJiHit.text) strengths.splice(1, 0, `用神：${yongJiHit.text}。`);
  if (daYunCompatibility.strength) strengths.splice(2, 0, daYunCompatibility.strength);
  if (zodiacCompat.strength) strengths.push(zodiacCompat.strength);

  const cautions = [
    ...buildCautions(givenChars, matchedNeeds, needs, lucky, breakdown, score)
  ];
  if (yongJiHit.ji.length) cautions.push(`⚠ 忌神警告：名中取${yongJiHit.ji.join('、')}为忌神元素，建议替换为用神${analysis.yongJi?.yongShen?.join('、') || '未定'}。`);
  if (daYunCompatibility.caution) cautions.push(daYunCompatibility.caution);
  if (zodiacCompat.caution) cautions.push(zodiacCompat.caution);

  const quantModel = buildAssessmentQuantModel(matchedNeeds, needs, breakdown, score);
  return {
    level: getAssessmentLevel(score, cautions.length),
    focus: matchedNeeds.length
      ? `命局优先补${needs.join('、')}，名中已取${matchedNeeds.join('、')}。`
      : `命局优先补${needs.join('、')}，名中补益不够直接。`,
    quantModel,
    quantHint: formatAssessmentQuantHint(quantModel),
    strengths,
    cautions,
    advice: buildAdvice(score, matchedNeeds, needs, breakdown, sancai, daYunCompatibility)
  };
}

function buildAssessmentQuantModel(matchedNeeds, needs, breakdown, score) {
  const needCount = Math.max(1, needs.length);
  const elementHit = Math.round((matchedNeeds.length / needCount) * 100);
  const math = Math.round((breakdown.wuge + breakdown.shape) / 2);
  return {
    elementHit,
    math,
    phonetic: breakdown.phonetic,
    meaning: breakdown.meaning,
    score
  };
}

function formatAssessmentQuantHint(model) {
  return `量化口径：命局命中${model.elementHit}% / 数理${model.math} / 音律${model.phonetic} / 寓意${model.meaning} / 综合${model.score}`;
}

function scoreDaYunCompatibility(nameElements, fortunes) {
  if (!fortunes?.profiles?.length) return {};
  const profile = fortunes.profiles[0];
  const currentDaYun = profile.daYun?.find(d => d.startYear <= fortunes.currentYear && d.endYear >= fortunes.currentYear);
  if (!currentDaYun && !profile.currentFlow) return {};

  const daYunElement = currentDaYun?.stemElement;
  const flowYearElement = profile.currentFlow?.stemElement;
  let strength = '';
  let caution = '';

  if (daYunElement) {
    const interactions = [];
    for (const e of nameElements) {
      const rel = elementRelation(daYunElement, e);
      if (rel === '生入') interactions.push(`${e}得${daYunElement}生`);
      if (rel === '生出') interactions.push(`${e}生${daYunElement}`);
      if (rel === '克入') interactions.push(`${e}受${daYunElement}克`);
      if (rel === '克出') interactions.push(`${e}克${daYunElement}`);
    }
    const good = interactions.filter(i => i.includes('得') || i.includes('生')).length;
    const bad = interactions.filter(i => i.includes('受') || i.includes('克')).length;
    const label = `${profile.label}大运${currentDaYun.ganZhi}`;
    if (good >= bad && interactions.length) {
      strength = `大运契合：${label}(${currentDaYun.naYin})，名中五行与运程有生扶呼应。`;
    } else if (bad > good) {
      caution = `大运留意：${label}(${currentDaYun.naYin})，名中部分五行受运程克制，可观察流年转机。`;
    }
  }

  if (flowYearElement && !strength && !caution) {
    const flowLabel = `${profile.currentFlow.year}年${profile.currentFlow.ganZhi}`;
    const matches = nameElements.filter(e => {
      const rel = elementRelation(flowYearElement, e);
      return rel === '生入' || rel === '比和';
    });
    if (matches.length) {
      strength = `流年应合：${flowLabel}(${profile.currentFlow.naYin})，名中${matches.join('、')}得流年生扶，当年顺势。`;
    }
  }

  return { strength, caution };
}

function buildZodiacAssessment(givenChars, zodiac) {
  if (!zodiac) return {};
  const results = givenChars.map(c => ({ char: c.char, ...checkZodiacChar(zodiac, c) }));
  const liked = results.filter(r => r.liked);
  const blocked = results.filter(r => !r.ok);

  if (blocked.length) {
    return { caution: `生肖注意：${blocked.map(r => r.char).join('、')}与生肖${zodiac}不太适配（${getZodiacPrefs(zodiac)?.dislikesWhy || '冲克'}），可考虑替换。` };
  }
  if (liked.length) {
    return { strength: `生肖契合：${liked.map(r => r.char).join('、')}偏旁与生肖${zodiac}喜好相合，传统命名中视为吉利。` };
  }
  return {};
}

function buildElementAssessment(matchedNeeds, needs, nameElements) {
  if (matchedNeeds.length >= 2) return `五行补益贴合：优先所需${needs.join('、')}均有承接。`;
  if (matchedNeeds.length === 1) return `五行补益可用：已补${matchedNeeds[0]}，另一重点可由搭配或后续候选补足。`;
  return `五行补益偏弱：名中取${nameElements.join('、') || '未定'}，与优先所需${needs.join('、')}距离较远。`;
}

function buildScoreAssessment(label, value, detail) {
  const quality = value >= 88 ? '佳' : value >= 78 ? '稳' : '需斟酌';
  return `${label}${quality}：${detail}。`;
}

function buildToneText(givenChars) {
  const tones = givenChars.map((item) => item.tone);
  const pinyins = givenChars.map((item) => item.pinyin || '');
  if (tones.length < 2) return `声调为${tones.join('、') || '未定'}，单字名以姓氏衔接为主`;

  const parts = [];
  // Tone
  parts.push(tones[0] === tones[1]
    ? `两字声调同为${tones[0]}声`
    : `两字声调为${tones.join('、')}声，起伏较清楚`);

  // 平仄
  const zeCount = tones.filter(t => t === 3 || t === 4).length;
  if (zeCount === 1) parts.push('平仄相间');
  else if (zeCount === 0) parts.push('全平声');
  else parts.push('全仄声');

  // Initial/final when pinyin available
  if (pinyins.every(p => p)) {
    const initials = pinyins.map(getInitial);
    const finals = pinyins.map(getFinal);
    if (initials[0] && initials[1] && initials[0] === initials[1]) {
      parts.push('双声（同声母）');
    }
    if (finals[0] && finals[1] && finals[0] === finals[1]) {
      parts.push('叠韵（同韵母）');
    }
    // 五音
    const wuyin = initials.map(getWuYin);
    if (wuyin[0] && wuyin[1]) {
      parts.push(`五音${wuyin[0]}·${wuyin[1]}${wuyin[0] !== wuyin[1] ? '相协' : '同调'}`);
    }
  }

  return parts.join('，');
}

function buildShapeText(givenChars) {
  return getGlyphDescription(givenChars);
}

function buildCautions(givenChars, matchedNeeds, needs, lucky, breakdown, score) {
  const cautions = [];
  const estimated = givenChars.filter((item) => item.source === 'estimated').map((item) => item.char);
  if (estimated.length) cautions.push(`含${estimated.join('、')}等外部字，笔画参照Unihan标准，五行建议人工复核。`);
  if (!matchedNeeds.length) cautions.push(`未直接补到优先所需${needs.join('、')}，命局贴合度偏保守。`);
  if (lucky.lucky < 3) cautions.push('五格吉数不足三项，数理层面不宜作为优先选择。');
  if (breakdown.phonetic < 78) cautions.push('音律分偏低，需留意连读是否顺口。');
  if (breakdown.shape < 78) cautions.push('字形轻重差较明显，书写视觉需再确认。');
  if (score < 74) cautions.push('综合分偏低，更适合作为参考而非首选。');
  return cautions;
}

function buildAdvice(score, matchedNeeds, needs, breakdown, sancai, daYun) {
  const daYunNote = daYun?.caution ? ` ${daYun.caution}` : daYun?.strength ? ` 当前大运与名字五行有呼应之势。` : '';
  if (score >= 90 && matchedNeeds.length >= 1) return `可作为优先方案，后续重点复核读音、家族偏好与证件用字便利性。${daYunNote}`;
  if (breakdown.element < 78) return `若继续优化，建议优先补${needs.join('、')}，再兼顾三才${sancai.text}的协调度。${daYunNote}`;
  if (breakdown.wuge < 78) return `若继续优化，建议保留寓意和音律，替换笔画数理更稳的同意象字。${daYunNote}`;
  return `整体可进入备选池，最终宜结合读写便利、长辈偏好和实际使用场景取舍。${daYunNote}`;
}

function getAssessmentLevel(score, cautionCount) {
  if (score >= 90 && cautionCount <= 1) return '优先';
  if (score >= 82) return '可选';
  if (score >= 74) return '备选';
  return '谨慎';
}

export function buildVerdict(score) {
  if (score >= 86) return '原名整体表现稳，可以保留；替代名主要用于拓宽风格。';
  if (score >= 76) return '原名可用，但在五行、声调或笔画上仍有优化空间。';
  return '原名短板较明显，建议优先参考替代方案。';
}

export function buildCompareVerdict(original, targets) {
  if (!original) return '请输入用户自己的原名，再开始对比。';
  const target = Array.isArray(targets) ? targets[0] : targets;
  if (!target) return buildVerdict(original.score);
  if (Array.isArray(targets) && targets.length > 1) {
    const best = targets.reduce((winner, item) => (item.score > winner.score ? item : winner), target);
    const diff = best.score - original.score;
    if (diff >= 0) return `已对比 ${targets.length} 个推荐名，最高为${best.fullName}，比原名高 ${diff} 分。`;
    return `已对比 ${targets.length} 个推荐名，原名暂时领先 ${Math.abs(diff)} 分。`;
  }
  const diff = target.score - original.score;
  if (diff >= 8) return `推荐名比原名高 ${diff} 分，五行、音律或数理综合表现更优。`;
  if (diff >= 0) return `推荐名比原名高 ${diff} 分，属于温和优化，可结合偏好取舍。`;
  return `原名比当前推荐名高 ${Math.abs(diff)} 分，当前推荐名更适合作为备选参考。`;
}
