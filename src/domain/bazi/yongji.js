import { DIAO_HOU_FLAT, ELEMENT_CYCLE, ELEMENT_RESTRAINT, STEM_COMBINE_ELEMENT, STEM_ELEMENTS } from '../constants.js';

export function deriveYongJi(dayStrength, energy, pattern, pillars) {
  const { dayElement, dayStem, level } = dayStrength;
  const monthBranch = pillars.month.branch;
  const climate = deriveClimateNeeds(dayStem, monthBranch);

  const restrainer = Object.entries(ELEMENT_RESTRAINT).find(([, t]) => t === dayElement)?.[0] || '';
  const wealth = ELEMENT_RESTRAINT[dayElement] || '';
  const producer = ELEMENT_CYCLE[dayElement] || '';
  const sealer = Object.entries(ELEMENT_CYCLE).find(([, t]) => t === dayElement)?.[0] || '';

  let qiShaPriority = false;
  if (pattern?.type === '七杀') {
    if (countTenGodInPillars('七杀', pillars) >= 1.5) qiShaPriority = true;
  }

  let yongShen, jiShen, xiShen;
  if (level === '偏旺' || level === '中和偏旺') {
    yongShen = [restrainer, producer, wealth].filter(Boolean);
    jiShen = [dayElement, sealer].filter(Boolean);
    xiShen = [wealth, restrainer].filter(e => !jiShen.includes(e) && !yongShen.includes(e));
  } else {
    yongShen = [sealer, dayElement].filter(Boolean);
    jiShen = [restrainer, wealth].filter(Boolean);
    xiShen = [producer].filter(e => !jiShen.includes(e) && !yongShen.includes(e));
  }

  let patternYongShen = [], patternJiShen = [];
  const isSpecialPattern = pattern?.type && ['从格','化气','专旺'].includes(pattern.type);

  if (pattern?.type && pattern.type !== '其它') {
    const pElem = derivePatternYongShen(pattern, dayElement);
    patternYongShen = pElem.yongElements;
    patternJiShen = pElem.jiElements;
    if (pattern.quality === '破格' && pattern.rescue?.length) {
      const rescueElems = new Set(pattern.rescue.map(rt => tenGodToElement(rt, dayElement)).filter(Boolean));
      yongShen = [...new Set([...rescueElems, ...yongShen])];
    }
    if (pattern.quality === '成格' && pattern.supporting && !isSpecialPattern) {
      const supElem = patternSupportingToElement(pattern.supporting, dayElement);
      if (supElem && !yongShen.includes(supElem) && !jiShen.includes(supElem))
        xiShen = [...new Set([supElem, ...xiShen])];
    }
    // Bug2 fix: merge patternYongShen into yongShen for 成格 ordinary patterns
    // Direction guard: only merge elements that don't contradict strength-derived jiShen
    if (pattern.quality === '成格' && !isSpecialPattern && patternYongShen.length) {
      const safePatternYong = patternYongShen.filter(e => !jiShen.includes(e));
      if (safePatternYong.length) {
        yongShen = [...new Set([...safePatternYong, ...yongShen])];
      }
    }
    if (patternJiShen.length) jiShen = [...new Set([...jiShen, ...patternJiShen])];
  }

  if (qiShaPriority) {
    yongShen = [...new Set([[producer, sealer].filter(Boolean), ...yongShen].flat())];
    if (!jiShen.includes(wealth)) jiShen = [...new Set([...jiShen, wealth])];
  }

  if (pattern?.type === '从格') {
    // Use structured dominantElement field; fall back to string-parse only as last resort
    const targetElem = pattern.dominantElement ||
      (['木','火','土','金','水'].find(e => pattern.pattern.includes(e))) ||
      dayElement;
    const shengElem = Object.entries(ELEMENT_CYCLE).find(([, t]) => t === targetElem)?.[0] || '';
    const keElem = Object.entries(ELEMENT_RESTRAINT).find(([, t]) => t === targetElem)?.[0] || '';
    yongShen = [targetElem, shengElem].filter(Boolean);
    // 从格 忌神: 克旺神的元素 + 日主本元（日主是弃用元素）
    jiShen = [...new Set([keElem, dayElement].filter(Boolean))];
    xiShen = [];
  }
  if (pattern?.type === '化气') {
    const huaElem = STEM_COMBINE_ELEMENT[dayStem] || '';
    const shengHua = Object.entries(ELEMENT_CYCLE).find(([, t]) => t === huaElem)?.[0] || '';
    const keHua = Object.entries(ELEMENT_RESTRAINT).find(([, t]) => t === huaElem)?.[0] || '';
    yongShen = [huaElem, shengHua].filter(Boolean);
    jiShen = [keHua].filter(Boolean);
    xiShen = [];
  }
  if (pattern?.type === '专旺') {
    yongShen = [dayElement, sealer].filter(Boolean);
    jiShen = [restrainer].filter(Boolean);
    xiShen = [producer, wealth].filter(e => !jiShen.includes(e));
  }

  const climateUrgency = calculateClimateUrgency(pillars, dayStem);
  // Bug1 fix: 调候 must not override 从格/化气/专旺 pattern — their yongShen is already correct
  if (!isSpecialPattern) {
    for (const e of climate.elements || []) {
      if (!yongShen.includes(e) && !jiShen.includes(e))
        xiShen = [...new Set([...xiShen, e])];
    }
    if (climateUrgency >= 3) {
      for (const e of climate.elements || []) {
        if (!yongShen.includes(e)) yongShen = [e, ...yongShen];
      }
    }
  }

  jiShen = jiShen.filter(e => !yongShen.includes(e));
  xiShen = xiShen.filter(e => !yongShen.includes(e) && !jiShen.includes(e));

  return {
    yongShen: [...new Set(yongShen)],
    jiShen: [...new Set(jiShen)],
    xiShen: [...new Set(xiShen)],
    patternYongShen: [...new Set(patternYongShen)],
    climate, climateUrgency,
    patternQuality: pattern?.quality || '成格',
    qiShaPriority,
    summary: `${qiShaPriority ? '七杀优先; ' : ''}日主${level}，用神取${yongShen.join('、') || '调候'}，忌${jiShen.join('、') || '过旺'}，喜${xiShen.join('、') || '中和'}。${pattern?.qualityDetail || ''}调候(${['','低','中','高','极高'][climateUrgency]||''})：${climate.detail}`
  };
}

function deriveClimateNeeds(dayStem, monthBranch) {
  const key = `${dayStem}-${monthBranch}`;
  const raw = DIAO_HOU_FLAT[key] || '';
  if (!raw) return { elements: [], detail: '' };
  const elements = raw.split('、').map(e => e.trim()).filter(Boolean)
    .map(stem => STEM_ELEMENTS[stem] || stem)
    .filter((v, i, a) => a.indexOf(v) === i);
  const seasonMap = { 寅:'初春余寒', 卯:'仲春', 辰:'春末土重', 巳:'初夏火旺', 午:'盛夏炎燥', 未:'夏末土燥', 申:'初秋金旺', 酉:'仲秋金锐', 戌:'秋末土重', 亥:'初冬水寒', 子:'仲冬水冷', 丑:'冬末寒湿' };
  return { elements, detail: `${seasonMap[monthBranch] || '当令'}，日干${dayStem}调候宜取${elements.join('、') || '中和'}。` };
}

function derivePatternYongShen(pattern, dayElement) {
  const wealth = ELEMENT_RESTRAINT[dayElement] || '';
  const producer = ELEMENT_CYCLE[dayElement] || '';
  const restrainer = Object.entries(ELEMENT_RESTRAINT).find(([, t]) => t === dayElement)?.[0] || '';
  const sealer = Object.entries(ELEMENT_CYCLE).find(([, t]) => t === dayElement)?.[0] || '';
  const shunYong = {
    '正官': { yong: [wealth, sealer], ji: [producer] },
    '正财': { yong: [producer, restrainer], ji: [dayElement] },
    '偏财': { yong: [producer, restrainer], ji: [dayElement] },
    '正印': { yong: [restrainer, dayElement], ji: [wealth] },
    '偏印': { yong: [wealth, dayElement], ji: [producer] },
    '食神': { yong: [wealth, dayElement], ji: [sealer] },
  };
  const niYong = {
    '七杀': { yong: [producer, sealer], ji: [wealth] },
    '伤官': { yong: [sealer, wealth], ji: [restrainer] },
    '阳刃': { yong: [restrainer, producer], ji: [sealer, dayElement] },
  };
  const rule = shunYong[pattern.type] || niYong[pattern.type];
  if (rule) return { yongElements: rule.yong.filter(Boolean), jiElements: rule.ji.filter(Boolean), method: shunYong[pattern.type] ? '顺用' : '逆用' };
  return { yongElements: [restrainer, producer, wealth].filter(Boolean), jiElements: [dayElement, sealer].filter(Boolean), method: '通用' };
}

function countTenGodInPillars(tenGodName, pillars) {
  let count = 0;
  for (const p of Object.values(pillars)) {
    if (p.tenGod === tenGodName) count += 1;
    for (const h of p.hiddenStems || []) { if (h.tenGod === tenGodName) count += 0.5; }
  }
  return count;
}

function calculateClimateUrgency(pillars, dayStem) {
  const monthBranch = pillars.month.branch;
  const winter = new Set(['亥','子','丑']), summer = new Set(['巳','午','未']);
  if (!winter.has(monthBranch) && !summer.has(monthBranch)) return 1;
  let urgency = 2;
  const allStems = Object.values(pillars).map(p => p.stem).join('');
  const allBranches = Object.values(pillars).map(p => p.branch).join('');
  if (winter.has(monthBranch)) {
    if (!/[丙丁]/.test(allStems) && !/[巳午]/.test(allBranches)) urgency += 1;
    if (/[壬癸庚辛]/.test(dayStem)) urgency += 1;
  }
  if (summer.has(monthBranch)) {
    if (!/[壬癸]/.test(allStems) && !/[亥子]/.test(allBranches)) urgency += 1;
    if (/[丙丁戊己]/.test(dayStem)) urgency += 1;
  }
  return Math.min(4, urgency);
}

function tenGodToElement(tenGodName, dayElement) {
  return {
    比肩: dayElement, 劫财: dayElement,
    食神: ELEMENT_CYCLE[dayElement], 伤官: ELEMENT_CYCLE[dayElement],
    偏财: ELEMENT_RESTRAINT[dayElement], 正财: ELEMENT_RESTRAINT[dayElement],
    正官: Object.keys(ELEMENT_RESTRAINT).find(k => ELEMENT_RESTRAINT[k] === dayElement),
    七杀: Object.keys(ELEMENT_RESTRAINT).find(k => ELEMENT_RESTRAINT[k] === dayElement),
    正印: Object.keys(ELEMENT_CYCLE).find(k => ELEMENT_CYCLE[k] === dayElement),
    偏印: Object.keys(ELEMENT_CYCLE).find(k => ELEMENT_CYCLE[k] === dayElement),
  }[tenGodName] || '';
}

function patternSupportingToElement(supporting, dayElement) {
  if (supporting.includes('财')) return ELEMENT_RESTRAINT[dayElement] || '';
  if (supporting.includes('官') || supporting.includes('杀')) return Object.keys(ELEMENT_RESTRAINT).find(k => ELEMENT_RESTRAINT[k] === dayElement) || '';
  if (supporting.includes('印')) return Object.keys(ELEMENT_CYCLE).find(k => ELEMENT_CYCLE[k] === dayElement) || '';
  if (supporting.includes('食') || supporting.includes('伤')) return ELEMENT_CYCLE[dayElement] || '';
  return '';
}
