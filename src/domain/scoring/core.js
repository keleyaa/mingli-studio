import { NAME_SCORE_WEIGHTS, clampInt } from '../constants.js';
import { BAD_WORDS } from '../data.js';
import { calcSancai, calcWuge, countLuckyWuge, evaluateSancai } from '../wuge.js';
import { getHexagram, getHexagramFortune } from '../hexagram.js';
import { formatProfessionalMeaning } from '../meaning.js';
import { buildAssessment, buildBingYaoNote, diagnoseBingYao } from './assessment.js';
import {
  buildNote,
  buildYongJiHit,
  calcNameConfidence,
  getGrade,
  scoreBridgeContribution,
  scoreClimateAlignment,
  scoreDaYunBonus,
  scoreElement,
  scoreMeaning,
  scorePatternAlignment,
  scoreShape,
  scoreShenShaBonus,
  scoreWuge,
  scoreYongJiCore,
  scoreZodiacBonus
} from './components.js';
import { scorePhonetic } from './phonetic.js';
import { assertScoreableNameData } from '../generation/characters.js';

export function scoreName(surname, givenChars, analysis) {
  if (analysis?.status && analysis.status !== 'complete') {
    throw new RangeError(analysis.limitation || analysis.error || '当前出生信息不支持姓名评分。');
  }
  if (analysis?.error) throw new RangeError(analysis.error);
  assertScoreableNameData(surname, givenChars);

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
  // strokes is an alias for wuge so compare-engine and UI can reference either key
  breakdown.strokes = breakdown.wuge;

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

  // 病药诊断在最终分之前，penalty 纳入计算
  const diagnosis = diagnoseBingYao(elements, analysis);
  const score = clampInt(baseScore + bonusTotal - confidencePenalty - diagnosis.score_penalty, 0, 20, 98);

  const scoringModel = {
    weights: NAME_SCORE_WEIGHTS,
    weightedRaw: Math.round(weighted),
    bonusTotal,
    shenShaBonus,
    hexagramBonus,
    daYunBonus,
    zodiacBonus,
    confidencePenalty,
    diagnosis,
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
    estimatedChars: [],
    meaning: givenChars.map((item) => `${item.char}：${formatProfessionalMeaning(item.meaning)}`).join('；'),
    note: buildNote(givenChars, analysis.needs, score)
  };
}

export function hasBadWord(name) {
  return BAD_WORDS.some(word => name.includes(word));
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
