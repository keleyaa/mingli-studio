import { ELEMENT_CYCLE, ELEMENT_RESTRAINT, STEM_COMBINE, STEM_COMBINE_ELEMENT, STEM_ELEMENTS, BRANCH_ELEMENTS } from '../constants.js';
import { ELEMENTS } from '../naming-metadata.js';

// 十二地支藏干权重表（主气/中气/余气，依据子平真诠）
// 每支 [主气权重, 中气权重, 余气权重]，顺序与 HIDDEN_STEMS 中藏干顺序对应
const HIDDEN_WEIGHTS = {
  子: [3],             // 癸3
  丑: [2, 1, 1],       // 己2 癸1 辛1
  寅: [3, 1, 1],       // 甲3 丙1 戊1
  卯: [3],             // 乙3
  辰: [2, 1, 1],       // 戊2 乙1 癸1
  巳: [2, 1, 1],       // 丙2 戊1 庚1
  午: [2, 1],          // 丁2 己1
  未: [2, 1, 1],       // 己2 丁1 乙1
  申: [2, 1, 1],       // 庚2 壬1 戊1
  酉: [3],             // 辛3
  戌: [2, 1, 1],       // 戊2 辛1 丁1
  亥: [2, 1],          // 壬2 甲1
};

export function buildEnergy(seasonElement, dayElement, hourElement, zodiac, pillars, pattern) {
  const energy = Object.fromEntries(ELEMENTS.map(el => [el, 10]));
  energy[seasonElement] += 24;
  energy[dayElement] += 18;
  energy[hourElement] += 12;
  energy[getZodiacElement(zodiac)] += 10;
  energy[ELEMENT_CYCLE[dayElement]] += 6;
  energy[ELEMENT_RESTRAINT[seasonElement]] -= 4;
  for (const [key, pillar] of Object.entries(pillars)) {
    energy[pillar.stemElement] += 5;
    energy[pillar.branchElement] += 4;
    const weights = HIDDEN_WEIGHTS[pillar.branch] || [];
    const branchMultiplier = key === 'month' ? 1.5 : 1;
    pillar.hiddenStems.forEach((h, i) => {
      const w = (weights[i] ?? 1) * branchMultiplier;
      energy[STEM_ELEMENTS[h.stem]] = (energy[STEM_ELEMENTS[h.stem]] || 0) + w;
    });
  }

  // 天干五合化气修正: 若化气格成立，将合化双方的原始五行能量转为化神五行
  if (pattern?.type === '化气') {
    const dayStem = pillars.day.stem;
    const combinePartner = STEM_COMBINE[dayStem];
    const huaElement = STEM_COMBINE_ELEMENT[dayStem];
    if (combinePartner && huaElement) {
      const pillarStems = Object.values(pillars).map(p => p.stem);
      if (pillarStems.includes(combinePartner)) {
        // Convert both stems' energy contributions to the combined element
        const fromElement = STEM_ELEMENTS[dayStem];
        const partnerElement = STEM_ELEMENTS[combinePartner];
        // Subtract original elements (stem contribution was +5 each)
        if (fromElement && fromElement !== huaElement) {
          energy[fromElement] = Math.max(0, (energy[fromElement] || 0) - 5);
          energy[huaElement] = (energy[huaElement] || 0) + 5;
        }
        if (partnerElement && partnerElement !== huaElement) {
          energy[partnerElement] = Math.max(0, (energy[partnerElement] || 0) - 5);
          energy[huaElement] = (energy[huaElement] || 0) + 5;
        }
      }
    }
  }

  return energy;
}

function getZodiacElement(zodiac) {
  if (['虎', '兔'].includes(zodiac)) return '木';
  if (['蛇', '马'].includes(zodiac)) return '火';
  if (['牛', '龙', '羊', '狗'].includes(zodiac)) return '土';
  if (['猴', '鸡'].includes(zodiac)) return '金';
  return '水';
}

export function rankElementNeeds(energy) {
  return ELEMENTS.map(el => ({ el, v: energy[el] }))
    .sort((a, b) => a.v - b.v)
    .map(item => item.el);
}

export function analyzeDayStrength(pillars) {
  const dayStem = pillars.day.stem;
  const dayElement = pillars.day.stemElement;
  const monthBranch = pillars.month.branch;

  const wangMonths = { 木: ['寅','卯'], 火: ['巳','午'], 土: ['辰','戌','丑','未','巳','午'], 金: ['申','酉'], 水: ['亥','子'] };
  const xiangMonths = { 木: ['亥','子'], 火: ['寅','卯'], 土: ['辰','戌','丑','未'], 金: ['辰','戌','丑','未'], 水: ['申','酉'] };
  const wang = wangMonths[dayElement]?.includes(monthBranch) || false;
  const xiang = xiangMonths[dayElement]?.includes(monthBranch) || false;

  const rootScore = evaluateRootStrength(dayStem, dayElement, pillars);

  const biJieCount = Object.values(pillars).filter(p => p.stemElement === dayElement).length;
  const yinCount = Object.values(pillars).filter(p => {
    const sealer = Object.entries(ELEMENT_CYCLE).find(([, t]) => t === dayElement)?.[0] || '';
    return p.stemElement === sealer;
  }).length;

  let score = 0;
  if (wang) score += 3;
  else if (xiang) score += 1;
  else score -= 2;
  score += rootScore;
  if (biJieCount >= 2 || yinCount >= 2) score += 2;
  else if (biJieCount >= 1) score += 1;

  let level;
  if (score >= 6) level = '偏旺';
  else if (score >= 4) level = '中和偏旺';
  else if (score >= 2) level = '中和';
  else if (score >= 0) level = '中和偏弱';
  else level = '偏弱';

  return {
    dayStem, dayElement, deLing: wang, rootScore, biJieCount, yinCount, score, level,
    detail: `日主${dayStem}${dayElement}，${wang ? '得月令旺地' : xiang ? '得月令相地' : '失月令'}，根气${rootScore.toFixed(1)}分，天干比劫${biJieCount}个，综合为${level}。`
  };
}

function evaluateRootStrength(dayStem, dayElement, pillars) {
  const luMap = { 甲:'寅', 乙:'卯', 丙:'巳', 丁:'午', 戊:'巳', 己:'午', 庚:'申', 辛:'酉', 壬:'亥', 癸:'子' };
  const renMap = { 甲:'卯', 丙:'午', 戊:'午', 庚:'酉', 壬:'子' };
  const kuMap = { 木:'辰', 火:'戌', 金:'丑', 水:'辰', 土:'辰' };
  const shengMap = { 木:'亥', 火:'寅', 土:'申', 金:'巳', 水:'申' };
  const lu = luMap[dayStem], ren = renMap[dayStem];
  const ku = kuMap[dayElement], sheng = shengMap[dayElement];
  let score = 0;
  for (const p of Object.values(pillars)) {
    if (p.branch === lu || p.branch === ren) score += 2;
    else if (p.branch === ku) score += 1;
    else if (p.branch === sheng) score += 0.5;
    for (const h of p.hiddenStems || []) {
      if (h.element === dayElement) score += 0.3;
    }
  }
  return Math.min(2, score);
}
