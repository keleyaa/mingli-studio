import { ELEMENT_RESTRAINT, LU_SHEN, STEM_COMBINE, STEM_COMBINE_ELEMENT, STEM_ELEMENTS, YANG_REN, BRANCH_ELEMENTS } from '../constants.js';

export function determinePattern(pillars) {
  const dayStem = pillars.day.stem;
  const monthPillar = pillars.month;

  const luBranch = LU_SHEN[dayStem];
  if (luBranch && monthPillar.branch === luBranch)
    return { pattern: '建禄格', type: '建禄', detail: `日干${dayStem}禄在月支${luBranch}，为建禄格。身强者喜克泄耗，身弱者喜生扶。` };

  const yangRenBranch = YANG_REN[dayStem];
  if (yangRenBranch && monthPillar.branch === yangRenBranch)
    return { pattern: '月刃格', type: '羊刃', detail: `日干${dayStem}刃在月支${yangRenBranch}，为月刃格。个性刚强，喜官杀制刃或食伤泄秀。` };

  if (monthPillar.hiddenStems.length) {
    const tenGod = monthPillar.hiddenStems[0].tenGod;
    const patternMap = {
      '正官':'正官格','七杀':'七杀格','正财':'正财格','偏财':'偏财格',
      '正印':'正印格','偏印':'偏印格','食神':'食神格','伤官':'伤官格',
      '比肩':'建禄格','劫财':'月刃格'
    };
    const guideMap = {
      '正官格':'喜财印相辅，忌伤官克破', '七杀格':'喜食伤制杀或印化，忌财党杀',
      '正财格':'喜官星护财或食伤生财，忌比劫夺财', '偏财格':'喜官杀护财，忌比劫分夺',
      '正印格':'喜官杀生印，忌财星破印', '偏印格':'喜财星制枭，忌食神被夺',
      '食神格':'喜财星流通，忌偏印夺食', '伤官格':'喜印星制伤或财星化泄，忌官星被伤'
    };
    const patternName = patternMap[tenGod];
    if (patternName) return {
      pattern: patternName, type: tenGod,
      detail: `月支${monthPillar.branch}主气${monthPillar.hiddenStems[0].stem}为${tenGod}，取${patternName}。${guideMap[patternName] || ''}`
    };
  }

  const special = detectSpecialPattern(pillars, dayStem);
  if (special) return special;
  return { pattern: '杂格', type: '其它', detail: `月支${monthPillar.branch}主气十神未入正格，以杂格论。` };
}

export function evaluatePatternQuality(pattern, pillars) {
  const { pattern: pName, type } = pattern;
  if (!type || ['其它','建禄','羊刃','专旺','从格','化气'].includes(type)) {
    pattern.quality = '成格'; return;
  }

  const tenGodCounts = {};
  for (const p of Object.values(pillars)) {
    if (p.tenGod) tenGodCounts[p.tenGod] = (tenGodCounts[p.tenGod] || 0) + 1;
    for (const h of p.hiddenStems) {
      if (h.tenGod) tenGodCounts[h.tenGod] = (tenGodCounts[h.tenGod] || 0) + 0.5;
    }
  }

  const checks = {
    '正官格': () => {
      const cai = (tenGodCounts['正财'] || 0) + (tenGodCounts['偏财'] || 0);
      const yin = (tenGodCounts['正印'] || 0) + (tenGodCounts['偏印'] || 0);
      const shang = tenGodCounts['伤官'] || 0;
      const sha = tenGodCounts['七杀'] || 0;
      if (shang > 0.5) return { quality: '破格', breaking: '伤官', rescue: ['正印','偏印'] };
      // 子平真诠: 官杀并见为破格，非待救应
      if (sha > 0.5) return { quality: '破格', breaking: '七杀混官', rescue: ['食神','伤官'] };
      if (cai || yin) return { quality: '成格', supporting: cai ? '财星' : '印星' };
      return { quality: '待救应', rescue: ['正财','偏财','正印','偏印'] };
    },
    '七杀格': () => {
      const shi = tenGodCounts['食神'] || 0;
      const yin = (tenGodCounts['正印'] || 0) + (tenGodCounts['偏印'] || 0);
      const cai = (tenGodCounts['正财'] || 0) + (tenGodCounts['偏财'] || 0);
      // 子平真诠: 藏干半透食神(0.5)亦可制杀，阈值改为 >= 0.5
      if (shi >= 0.5) return { quality: '成格', supporting: '食神制杀' };
      if (yin) return { quality: '成格', supporting: '印星化杀' };
      if (cai > 0.5) return { quality: '破格', breaking: '财星党杀', rescue: ['食神','比肩','劫财'] };
      return { quality: '待救应', rescue: ['食神','正印','偏印'] };
    },
    '正财格': () => {
      const guan = (tenGodCounts['正官'] || 0) + (tenGodCounts['七杀'] || 0);
      const ss = (tenGodCounts['食神'] || 0) + (tenGodCounts['伤官'] || 0);
      const bj = (tenGodCounts['比肩'] || 0) + (tenGodCounts['劫财'] || 0);
      if (bj > 1) return { quality: '破格', breaking: '比劫夺财', rescue: ['正官','七杀','食神','伤官'] };
      if (guan || ss) return { quality: '成格', supporting: guan ? '官星护财' : '食伤生财' };
      return { quality: '待救应', rescue: ['正官','七杀','食神','伤官'] };
    },
    '偏财格': () => {
      const guan = (tenGodCounts['正官'] || 0) + (tenGodCounts['七杀'] || 0);
      const bj = (tenGodCounts['比肩'] || 0) + (tenGodCounts['劫财'] || 0);
      if (bj > 1) return { quality: '破格', breaking: '比劫夺财', rescue: ['正官','七杀'] };
      if (guan) return { quality: '成格', supporting: '官星护财' };
      return { quality: '待救应', rescue: ['正官','七杀'] };
    },
    '正印格': () => {
      const gs = (tenGodCounts['正官'] || 0) + (tenGodCounts['七杀'] || 0);
      const cai = (tenGodCounts['正财'] || 0) + (tenGodCounts['偏财'] || 0);
      if (cai > 0.5 && !gs) return { quality: '破格', breaking: '财星破印', rescue: ['比肩','劫财'] };
      if (gs) return { quality: '成格', supporting: '官杀生印' };
      return { quality: '待救应', rescue: ['正官','七杀'] };
    },
    '偏印格': () => {
      const cai = (tenGodCounts['正财'] || 0) + (tenGodCounts['偏财'] || 0);
      const shi = tenGodCounts['食神'] || 0;
      if (shi > 0.5) return { quality: '破格', breaking: '枭神夺食', rescue: ['正财','偏财'] };
      if (cai) return { quality: '成格', supporting: '财星制枭' };
      return { quality: '待救应', rescue: ['正财','偏财'] };
    },
    '食神格': () => {
      const cai = (tenGodCounts['正财'] || 0) + (tenGodCounts['偏财'] || 0);
      const pi = tenGodCounts['偏印'] || 0;
      if (pi > 0.5) return { quality: '破格', breaking: '枭神夺食', rescue: ['正财','偏财'] };
      if (cai) return { quality: '成格', supporting: '财星流通' };
      return { quality: '待救应', rescue: ['正财','偏财'] };
    },
    '伤官格': () => {
      const yin = (tenGodCounts['正印'] || 0) + (tenGodCounts['偏印'] || 0);
      const cai = (tenGodCounts['正财'] || 0) + (tenGodCounts['偏财'] || 0);
      const guan = tenGodCounts['正官'] || 0;
      if (guan > 0.5) return { quality: '破格', breaking: '伤官见官', rescue: ['正财','偏财','正印','偏印'] };
      if (yin || cai) return { quality: '成格', supporting: yin ? '印制伤官' : '财星化泄' };
      return { quality: '待救应', rescue: ['正印','偏印','正财','偏财'] };
    }
  };

  const check = checks[pName];
  if (check) {
    const r = check();
    pattern.quality = r.quality;
    pattern.breaking = r.breaking || '';
    pattern.rescue = r.rescue || [];
    pattern.supporting = r.supporting || '';
    pattern.qualityDetail = r.quality === '成格'
      ? `格局${r.supporting}，${r.quality}。`
      : r.quality === '破格'
        ? `格局被${r.breaking}所破，需${r.rescue.join('、')}救应。`
        : `格局待救应，宜取${r.rescue.join('、')}。`;
  } else {
    pattern.quality = '成格';
    pattern.qualityDetail = '';
  }
}

function detectSpecialPattern(pillars, dayStem) {
  const dayElement = STEM_ELEMENTS[dayStem];
  const ec = { 木:0, 火:0, 土:0, 金:0, 水:0 };
  for (const p of Object.values(pillars)) {
    ec[p.stemElement] = (ec[p.stemElement] || 0) + 1;
    ec[p.branchElement] = (ec[p.branchElement] || 0) + 1;
    for (const h of p.hiddenStems) ec[h.element] = (ec[h.element] || 0) + 0.5;
  }
  const total = Object.values(ec).reduce((a, b) => a + b, 0);
  const dayPct = ec[dayElement] / total;
  const maxElem = Object.entries(ec).sort((a, b) => b[1] - a[1])[0][0];

  if (dayPct > 0.6) {
    const names = { 木:'曲直格', 火:'炎上格', 土:'稼穑格', 金:'从革格', 水:'润下格' };
    // 子平真诠: 专旺格须柱中无官杀克制（允许极微量，占比 < 5%）
    const restrainer = Object.entries(ELEMENT_RESTRAINT).find(([, t]) => t === dayElement)?.[0] || '';
    const restrainerPct = restrainer ? (ec[restrainer] || 0) / total : 0;
    if (restrainerPct >= 0.05) return null; // 有官杀克制，不成专旺
    return {
      pattern: names[dayElement] || '专旺格', type: '专旺',
      detail: `日主${dayElement}气势专旺（占比${Math.round(dayPct * 100)}%），柱中无官杀克制，取${names[dayElement] || '专旺格'}。宜顺其旺势，喜食伤泄秀与财星耗身，忌官杀克制。`
    };
  }

  if (dayPct < 0.2 && maxElem !== dayElement && ec[maxElem] / total > 0.5) {
    // 通根检验：日主虽弱，若有禄/刃/库根气，不应入从格
    const dayStemForRoot = Object.keys(STEM_ELEMENTS).find(s => STEM_ELEMENTS[s] === dayElement);
    if (dayStemForRoot) {
      const luMap = { 甲:'寅', 乙:'卯', 丙:'巳', 丁:'午', 戊:'巳', 己:'午', 庚:'申', 辛:'酉', 壬:'亥', 癸:'子' };
      const renMap = { 甲:'卯', 丙:'午', 戊:'午', 庚:'酉', 壬:'子' };
      const lu = luMap[dayStemForRoot], ren = renMap[dayStemForRoot];
      const hasRoot = Object.values(pillars).some(p => p.branch === lu || p.branch === ren);
      if (hasRoot) return null; // 日主有禄/刃，不入从格
    }
    const fromNames = { 木:'从木格', 火:'从火格', 土:'从土格', 金:'从金格', 水:'从水格' };
    return {
      pattern: fromNames[maxElem] || '从格', type: '从格',
      dominantElement: maxElem, // structured field for yongji.js to use
      detail: `日主${dayElement}极弱（占比${Math.round(dayPct * 100)}%），${maxElem}气势独旺（占比${Math.round(ec[maxElem] / total * 100)}%），取${fromNames[maxElem] || '从格'}。宜从旺势，喜${maxElem}与生${maxElem}之五行。`
    };
  }

  const { month: { stem: monthStem, branch: monthBranch, hiddenStems: monthHidden }, hour: { stem: hourStem }, year: { stem: yearStem } } = pillars;
  const combinePartner = STEM_COMBINE[dayStem];
  if (combinePartner && (monthStem === combinePartner || hourStem === combinePartner || yearStem === combinePartner)) {
    const elem = STEM_COMBINE_ELEMENT[dayStem];
    // 当令检验: 化神五行须在月支当令或月支藏干中有根，否则化气格不成立
    const monthBranchElem = BRANCH_ELEMENTS[monthBranch] || '';
    const monthHiddenElems = (monthHidden || []).map(h => h.element);
    const isInSeason = monthBranchElem === elem || monthHiddenElems.includes(elem);
    if (!isInSeason) return null; // 化气格不成立，降格处理
    const withPillar = monthStem === combinePartner ? '月' : hourStem === combinePartner ? '时' : '年';
    return {
      pattern: '化气格', type: '化气',
      detail: `日干${dayStem}与${withPillar}干${combinePartner}合化为${elem}（月支${monthBranch}当令），取化气格。化神${elem}宜生扶，忌克破。`
    };
  }

  return null;
}
