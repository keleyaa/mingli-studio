import { Lunar, LunarUtil, Solar } from 'lunar-javascript';
import {
  BRANCHES, BRANCH_ELEMENTS, DIAO_HOU_FLAT, ELEMENT_CYCLE, ELEMENT_RESTRAINT,
  HIDDEN_STEMS, LU_SHEN, PILLAR_LABELS, STEMS, STEM_COMBINE,
  STEM_COMBINE_ELEMENT, STEM_ELEMENTS, STEM_YINYANG, TAO_HUA_MAP,
  TIAN_YI_GUI_REN, WEN_CHANG, YANG_REN, YI_MA_MAP, ZODIACS,
  positiveMod
} from './constants.js';
import { ELEMENTS } from './data.js';
import { calcExtendedShenSha, calcBranchInteractions, calcTwelveStages } from './shensha.js';

export function calcPillars(date, hour) {
  const lunar = getLunar(date, hour);
  const raw = {
    year: makePillar('年柱', lunar.getYearInGanZhiExact()),
    month: makePillar('月柱', lunar.getMonthInGanZhiExact()),
    day: makePillar('日柱', lunar.getDayInGanZhi()),
    hour: makePillar('时柱', lunar.getTimeInGanZhi())
  };
  const dayStem = raw.day.stem;
  return Object.fromEntries(
    Object.entries(raw).map(([key, pillar]) => [
      key,
      {
        ...pillar,
        tenGod: key === 'day' ? '日主' : calcTenGod(dayStem, pillar.stem),
        hiddenStems: pillar.hiddenStems.map((hidden) => ({
          ...hidden,
          tenGod: calcTenGod(dayStem, hidden.stem)
        }))
      }
    ])
  );
}

export function calcBaziAnalysis(normalizedInput) {
  const input = normalizedInput;
  const lunarInput = parseLunarInput(input.birthDate);
  if (lunarInput.year < 1900 || lunarInput.year > 2100) {
    return { error: '出生日期不可用，请输入 1900–2100 年之间的农历日期', input, bazi: null, energy: null, needs: [], yongJi: null, summary: '日期无效，无法排盘。' };
  }
  try {
    const date = lunarInput.solarDate;
    const trueSolarHour = calcTrueSolarHour(date, input.birthHour, input.birthLongitude);
    const effectiveHour = input.useTrueSolarTime ? trueSolarHour : input.birthHour;
    const pillars = calcPillars(date, effectiveHour);
    const solarTerms = calcSolarTermContext(date, effectiveHour);
    const seasonElement = pillars.month.branchElement;
    const dayElement = pillars.day.stemElement;
    const hourElement = pillars.hour.branchElement;
    const zodiac = getZodiacByBranch(pillars.year.branch);
    const energy = buildEnergy(seasonElement, dayElement, hourElement, zodiac, pillars);
    const needs = rankElementNeeds(energy);
    const elementStats = countBaziElements(pillars);
    const fortunes = calcFortunes(date, effectiveHour, input.gender);
    const shenSha = calcShenSha(pillars);
    const extendedShenSha = calcExtendedShenSha(pillars);
    const branchInteractions = calcBranchInteractions(pillars);
    const twelveStages = calcTwelveStages(pillars);
    const dayStrength = analyzeDayStrength(pillars);
    const pattern = determinePattern(pillars);
    evaluatePatternQuality(pattern, pillars);
    const yongJi = deriveYongJi(dayStrength, energy, pattern, pillars);
    const lunar = getLunar(date, effectiveHour);
    const lunarDateLabel = formatLunarDateLabel(lunar);

    return {
      input,
      bazi: {
        year: date.getFullYear(),
        month: date.getMonth() + 1,
        day: date.getDate(),
        solarDateLabel: date.toISOString().slice(0, 10),
        lunarDateLabel,
        hour: input.birthHour,
        useTrueSolarTime: input.useTrueSolarTime,
        timeModeLabel: input.useTrueSolarTime ? '真太阳时' : '标准时',
        trueSolarHour,
        effectiveHour,
        inputHourBranch: branchByHour(input.birthHour),
        zodiac,
        hourBranch: pillars.hour.branch,
        seasonElement,
        dayElement,
        hourElement,
        pillars,
        solarTerms,
        dayMaster: `${pillars.day.stem}${pillars.day.stemElement}`,
        dayStem: pillars.day.stem,
        baziText: PILLAR_LABELS.map((label) => `${label}${pillars[labelToKey(label)].text}`).join(' · '),
        elementStats,
        fortunes,
        dayStrength,
        pattern,
        shenSha,
        extendedShenSha,
        branchInteractions,
        twelveStages,
        calculationNote: `年柱以立春换年，月柱以节气换月；当前按${input.useTrueSolarTime ? '真太阳时' : '标准时'}排盘，处于${solarTerms.prevJie.name}后、${solarTerms.nextJie.name}前。`
      },
      energy,
      needs,
      yongJi,
      summary: `${lunarDateLabel} ${pillars.hour.branch}时，日主为${pillars.day.stem}${dayElement}，${pattern.pattern}，日主${dayStrength.level}，局势偏向${seasonElement}。`
    };
  } catch (e) {
    return { error: '排盘计算出错：' + (e.message || '未知错误'), input, bazi: null, energy: null, needs: [], yongJi: null, summary: '排盘失败，请检查输入信息。' };
  }
}

function calcTrueSolarHour(date, clockHour, longitude) {
  const meanSolarMinutes = clockHour * 60 + (longitude - 120) * 4;
  const eot = approxEquationOfTime(date);
  const trueSolarMinutes = meanSolarMinutes + eot;
  return ((trueSolarMinutes / 60) % 24 + 24) % 24;
}

function approxEquationOfTime(date) {
  const dayOfYear = Math.floor((date - new Date(date.getFullYear(), 0, 0)) / 86400000);
  const B = (360 / 365) * (dayOfYear - 81) * (Math.PI / 180);
  return 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
}

function makePillar(label, ganZhi) {
  const stem = ganZhi[0];
  const branch = ganZhi[1];
  const stemIndex = STEMS.indexOf(stem);
  const branchIndex = BRANCHES.indexOf(branch);
  const xunKong = calcXunKong(stemIndex, branchIndex);
  return {
    label,
    stem,
    branch,
    text: ganZhi,
    stemIndex,
    branchIndex,
    stemElement: STEM_ELEMENTS[stem],
    branchElement: BRANCH_ELEMENTS[branch],
    naYin: LunarUtil.NAYIN[ganZhi] || '',
    xunKong,
    hiddenStems: HIDDEN_STEMS[branch].map((hidden) => ({
      stem: hidden,
      element: STEM_ELEMENTS[hidden]
    }))
  };
}

function calcXunKong(stemIndex, branchIndex) {
  const xunHeadBranchIndex = positiveMod(branchIndex - stemIndex, 12);
  const kong1 = positiveMod(xunHeadBranchIndex + 10, 12);
  const kong2 = positiveMod(xunHeadBranchIndex + 11, 12);
  return [BRANCHES[kong1], BRANCHES[kong2]];
}

function countBaziElements(pillars) {
  const counts = Object.fromEntries(ELEMENTS.map((element) => [element, 0]));
  for (const pillar of Object.values(pillars)) {
    counts[pillar.stemElement] += 1;
    counts[pillar.branchElement] += 1;
    for (const hidden of pillar.hiddenStems) {
      counts[hidden.element] += 0.5;
    }
  }
  return counts;
}

function getSanHeGroup(branch) {
  if (['申', '子', '辰'].includes(branch)) return '申子辰';
  if (['寅', '午', '戌'].includes(branch)) return '寅午戌';
  if (['巳', '酉', '丑'].includes(branch)) return '巳酉丑';
  return '亥卯未';
}

function calcShenSha(pillars) {
  const yearBranch = pillars.year.branch;
  const monthBranch = pillars.month.branch;
  const dayStem = pillars.day.stem;
  const result = [];
  const pillarBranches = Object.values(pillars).map(p => p.branch);

  const guiRenBranch = TIAN_YI_GUI_REN[dayStem];
  if (guiRenBranch) {
    const found = pillarBranches.filter(b => b === guiRenBranch);
    if (found.length) result.push({ name: '天乙贵人', branch: guiRenBranch, type: '吉', detail: `日干${dayStem}见${guiRenBranch}，命带贵人星，逢凶化吉，受人提携` });
  }

  const wenChangBranch = WEN_CHANG[dayStem];
  if (wenChangBranch && pillarBranches.includes(wenChangBranch)) {
    result.push({ name: '文昌星', branch: wenChangBranch, type: '吉', detail: `日干${dayStem}见${wenChangBranch}，主聪慧好学，文采出众` });
  }

  const luShenBranch = LU_SHEN[dayStem];
  if (luShenBranch) {
    const found = pillarBranches.filter(b => b === luShenBranch);
    if (found.length) result.push({ name: '禄神', branch: luShenBranch, type: '吉', detail: `日干${dayStem}禄在${luShenBranch}，衣食丰足，福禄自来` });
  }

  const yangRenBranch = YANG_REN[dayStem];
  if (yangRenBranch) {
    const found = pillarBranches.filter(b => b === yangRenBranch);
    if (found.length) result.push({ name: '羊刃', branch: yangRenBranch, type: '凶', detail: `日干${dayStem}刃在${yangRenBranch}，个性刚强，需防冲动，宜以印化` });
  }

  const taoHuaGroup = getSanHeGroup(yearBranch);
  const taoHuaBranch = TAO_HUA_MAP[taoHuaGroup];
  if (taoHuaBranch && pillarBranches.includes(taoHuaBranch)) {
    result.push({ name: '桃花', branch: taoHuaBranch, type: '中性', detail: `年支${yearBranch}三合桃花在${taoHuaBranch}，人缘佳，有艺术气质` });
  }

  const yiMaGroup = getSanHeGroup(yearBranch);
  const yiMaBranch = YI_MA_MAP[yiMaGroup];
  if (yiMaBranch && pillarBranches.includes(yiMaBranch)) {
    result.push({ name: '驿马', branch: yiMaBranch, type: '中性', detail: `年支${yearBranch}三合驿马在${yiMaBranch}，主奔波变动，利于外出发展` });
  }

  return result;
}

function calcSolarTermContext(date, hour) {
  const lunar = getLunar(date, hour);
  return {
    current: lunar.getJieQi() || '',
    prevJie: solarTermInfo(lunar.getPrevJie()),
    nextJie: solarTermInfo(lunar.getNextJie()),
    prevQi: solarTermInfo(lunar.getPrevQi()),
    nextQi: solarTermInfo(lunar.getNextQi())
  };
}

function calcFortunes(date, hour, gender) {
  const lunar = getLunar(date, hour);
  const eightChar = lunar.getEightChar();
  const profiles = gender === 'male'
    ? [buildFortuneProfile(eightChar, 1, '男命')]
    : gender === 'female'
      ? [buildFortuneProfile(eightChar, 0, '女命')]
      : [buildFortuneProfile(eightChar, 1, '男命参考'), buildFortuneProfile(eightChar, 0, '女命参考')];
  return {
    mode: gender === 'neutral' ? 'dual' : 'single',
    currentYear: new Date().getFullYear(),
    profiles
  };
}

function buildFortuneProfile(eightChar, genderValue, label) {
  const yun = eightChar.getYun(genderValue, 1);
  const startSolar = yun.getStartSolar();
  const daYun = yun.getDaYun()
    .filter((item) => item.getGanZhi())
    .slice(0, 6)
    .map((item) => ({
      index: item.getIndex(),
      ...decorateGanZhi(item.getGanZhi()),
      startAge: item.getStartAge(),
      endAge: item.getEndAge(),
      startYear: item.getStartYear(),
      endYear: item.getEndYear(),
      flowYears: item.getLiuNian().slice(0, 10).map((year) => ({
        year: year.getYear(),
        age: year.getAge(),
        ...decorateGanZhi(year.getGanZhi())
      }))
    }));
  const flowYears = daYun
    .flatMap((item) => item.flowYears)
    .filter((item, index, arr) => arr.findIndex((other) => other.year === item.year) === index);
  const currentYear = new Date().getFullYear();
  return {
    label,
    forward: yun.isForward(),
    startAgeText: `${yun.getStartYear()}岁${yun.getStartMonth()}个月${yun.getStartDay()}天`,
    startAt: startSolar.toYmdHms(),
    daYun,
    currentFlow: flowYears.find((item) => item.year === currentYear) || null,
    nextFlowYears: flowYears.filter((item) => item.year >= currentYear).slice(0, 6),
    tenYearForecast: flowYears.filter((item) => item.year >= currentYear).slice(0, 10)
  };
}

function decorateGanZhi(ganZhi) {
  const stem = ganZhi[0] || '';
  const branch = ganZhi[1] || '';
  return {
    ganZhi,
    stem,
    branch,
    stemElement: STEM_ELEMENTS[stem] || '',
    branchElement: BRANCH_ELEMENTS[branch] || '',
    naYin: LunarUtil.NAYIN[ganZhi] || ''
  };
}

function solarTermInfo(term) {
  const solar = term.getSolar();
  return {
    name: term.getName(),
    at: solar.toYmdHms()
  };
}

function getLunar(date, hour) {
  return Solar.fromYmdHms(date.getFullYear(), date.getMonth() + 1, date.getDate(), Number(hour) || 0, 0, 0).getLunar();
}

function formatLunarDateLabel(lunar) {
  return `${lunar.getYearInGanZhiExact()}年${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`;
}

function parseLunarInput(value) {
  const text = String(value || '').trim().toUpperCase();
  const match = text.match(/^(\d{4})-(L?\d{2})-(\d{2})$/);
  if (!match) {
    throw new RangeError('出生日期格式无效，请重新选择农历日期。');
  }
  const year = Number(match[1]);
  const monthToken = match[2];
  const day = Number(match[3]);
  const monthRaw = Number(monthToken.replace('L', ''));
  const month = monthToken.startsWith('L') ? -monthRaw : monthRaw;
  if (!Number.isInteger(monthRaw) || monthRaw < 1 || monthRaw > 12) {
    throw new RangeError('农历月份无效，请重新选择。');
  }
  if (!Number.isInteger(day) || day < 1 || day > 30) {
    throw new RangeError('农历日期无效，请重新选择。');
  }
  let lunar;
  try {
    lunar = Lunar.fromYmd(year, month, day);
  } catch {
    throw new RangeError('农历日期不存在，请重新选择。');
  }
  return {
    year,
    month,
    day,
    lunar,
    solarDate: parseLocalDate(lunar.getSolar().toYmd())
  };
}

function parseLocalDate(value) {
  const text = String(value || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    throw new RangeError('出生日期格式无效，请重新选择。');
  }
  const [year, month, day] = text.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    throw new RangeError('出生日期不存在，请重新选择。');
  }
  return date;
}

function getZodiacByBranch(branch) {
  const index = BRANCHES.indexOf(branch);
  return ZODIACS[positiveMod(index, 12)] || ZODIACS[0];
}

function branchByHour(hour) {
  const h = ((Number(hour) % 24) + 24) % 24;
  if (h >= 23 || h < 1) return '子';
  if (h < 3) return '丑';
  if (h < 5) return '寅';
  if (h < 7) return '卯';
  if (h < 9) return '辰';
  if (h < 11) return '巳';
  if (h < 13) return '午';
  if (h < 15) return '未';
  if (h < 17) return '申';
  if (h < 19) return '酉';
  if (h < 21) return '戌';
  return '亥';
}

function calcTenGod(dayStem, targetStem) {
  if (dayStem === targetStem) return '日主';
  const dayElement = STEM_ELEMENTS[dayStem];
  const targetElement = STEM_ELEMENTS[targetStem];
  const sameYinYang = STEM_YINYANG[dayStem] === STEM_YINYANG[targetStem];
  if (dayElement === targetElement) return sameYinYang ? '比肩' : '劫财';
  if (ELEMENT_CYCLE[dayElement] === targetElement) return sameYinYang ? '食神' : '伤官';
  if (ELEMENT_CYCLE[targetElement] === dayElement) return sameYinYang ? '偏印' : '正印';
  if (ELEMENT_RESTRAINT[dayElement] === targetElement) return sameYinYang ? '偏财' : '正财';
  if (ELEMENT_RESTRAINT[targetElement] === dayElement) return sameYinYang ? '七杀' : '正官';
  return '同参';
}

function labelToKey(label) {
  return { 年柱: 'year', 月柱: 'month', 日柱: 'day', 时柱: 'hour' }[label];
}

function buildEnergy(seasonElement, dayElement, hourElement, zodiac, pillars) {
  const energy = Object.fromEntries(ELEMENTS.map((element) => [element, 10]));
  energy[seasonElement] += 24;
  energy[dayElement] += 18;
  energy[hourElement] += 12;
  energy[getZodiacElement(zodiac)] += 10;
  energy[ELEMENT_CYCLE[dayElement]] += 6;
  energy[ELEMENT_RESTRAINT[seasonElement]] -= 4;
  for (const pillar of Object.values(pillars)) {
    energy[pillar.stemElement] += 5;
    energy[pillar.branchElement] += 4;
    for (const hidden of pillar.hiddenStems) {
      energy[STEM_ELEMENTS[hidden.stem]] += 1;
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

function rankElementNeeds(energy) {
  return ELEMENTS.map((element) => ({ element, value: energy[element] }))
    .sort((a, b) => a.value - b.value)
    .map((item) => item.element);
}

function analyzeDayStrength(pillars) {
  const dayStem = pillars.day.stem;
  const dayElement = pillars.day.stemElement;
  const monthBranch = pillars.month.branch;
  const monthBranchElement = pillars.month.branchElement;

  // ① 得令: 月令为日主旺/相之地
  const wangMonths = { '木': ['寅','卯'], '火': ['巳','午'], '土': ['辰','戌','丑','未','巳','午'], '金': ['申','酉'], '水': ['亥','子'] };
  const xiangMonths = { '木': ['亥','子'], '火': ['寅','卯'], '土': ['辰','戌','丑','未'], '金': ['辰','戌','丑','未'], '水': ['申','酉'] };
  const wang = wangMonths[dayElement]?.includes(monthBranch) || false;
  const xiang = xiangMonths[dayElement]?.includes(monthBranch) || false;

  // ② 得地 (根气判断)
  const rootScore = evaluateRootStrength(dayStem, dayElement, pillars);

  // ③ 得势: 天干比劫数 + 印星数
  const biJieCount = Object.values(pillars).filter(p => p.stemElement === dayElement).length;
  const yinCount = Object.values(pillars).filter(p => {
    const sealer = Object.entries(ELEMENT_CYCLE).find(([, t]) => t === dayElement)?.[0] || '';
    return p.stemElement === sealer;
  }).length;

  // ④ 综合评分 (-2 ~ 8)
  let score = 0;
  if (wang) score += 3;
  else if (xiang) score += 1;
  else score -= 2; // 失令

  score += rootScore;         // 0 ~ 2
  if (biJieCount >= 2 || yinCount >= 2) score += 2;
  else if (biJieCount >= 1) score += 1;

  // ⑤ 等级映射
  let level;
  if (score >= 6) level = '偏旺';
  else if (score >= 4) level = '中和偏旺';
  else if (score >= 2) level = '中和';
  else if (score >= 0) level = '中和偏弱';
  else level = '偏弱';

  return {
    dayStem,
    dayElement,
    deLing: wang,
    rootScore,
    biJieCount,
    yinCount,
    score,
    level,
    detail: `日主${dayStem}${dayElement}，${wang ? '得月令旺地' : xiang ? '得月令相地' : '失月令'}，根气${rootScore.toFixed(1)}分，天干比劫${biJieCount}个，综合为${level}。`
  };
}

// ═══ 根气深浅判断 ═══
function evaluateRootStrength(dayStem, dayElement, pillars) {
  // 禄/刃 mapping for each day stem
  const luMap = { '甲': '寅', '乙': '卯', '丙': '巳', '丁': '午', '戊': '巳', '己': '午', '庚': '申', '辛': '酉', '壬': '亥', '癸': '子' };
  const renMap = { '甲': '卯', '丙': '午', '戊': '午', '庚': '酉', '壬': '子' };
  const kuMap = { '木': '辰', '火': '戌', '金': '丑', '水': '辰', '土': '辰' };
  const shengMap = { '木': '亥', '火': '寅', '土': '申', '金': '巳', '水': '申' };

  let score = 0;
  const lu = luMap[dayStem];
  const ren = renMap[dayStem];
  const ku = kuMap[dayElement];
  const sheng = shengMap[dayElement];

  for (const p of Object.values(pillars)) {
    if (p.branch === lu) score += 2;        // 禄 = 强根
    else if (p.branch === ren) score += 2;  // 刃 = 强根
    else if (p.branch === ku) score += 1;   // 库 = 中根
    else if (p.branch === sheng) score += 0.5; // 长生 = 弱根
    // 藏干中的根
    for (const h of p.hiddenStems || []) {
      if (h.element === dayElement) score += 0.3;
    }
  }

  // 根被冲克减半 (六冲关系检查)
  // Simplified: just cap at 2 and return
  return Math.min(2, score);
}

function determinePattern(pillars) {
  const dayStem = pillars.day.stem;
  const monthPillar = pillars.month;
  const monthHidden = monthPillar.hiddenStems;

  const luBranch = LU_SHEN[dayStem];
  if (luBranch && monthPillar.branch === luBranch) {
    return { pattern: '建禄格', type: '建禄', detail: `日干${dayStem}禄在月支${luBranch}，为建禄格。身强者喜克泄耗，身弱者喜生扶。` };
  }

  const yangRenBranch = YANG_REN[dayStem];
  if (yangRenBranch && monthPillar.branch === yangRenBranch) {
    return { pattern: '月刃格', type: '羊刃', detail: `日干${dayStem}刃在月支${yangRenBranch}，为月刃格。个性刚强，喜官杀制刃或食伤泄秀。` };
  }

  if (monthHidden.length) {
    const mainHidden = monthHidden[0];
    const tenGod = mainHidden.tenGod;
    const patternMap = {
      '正官': '正官格', '七杀': '七杀格',
      '正财': '正财格', '偏财': '偏财格',
      '正印': '正印格', '偏印': '偏印格',
      '食神': '食神格', '伤官': '伤官格',
      '比肩': '建禄格', '劫财': '月刃格'
    };
    const patternName = patternMap[tenGod];
    if (patternName) {
      const guideMap = {
        '正官格': '喜财印相辅，忌伤官克破',
        '七杀格': '喜食伤制杀或印化，忌财党杀',
        '正财格': '喜官星护财或食伤生财，忌比劫夺财',
        '偏财格': '喜官杀护财，忌比劫分夺',
        '正印格': '喜官杀生印，忌财星破印',
        '偏印格': '喜财星制枭，忌食神被夺',
        '食神格': '喜财星流通，忌偏印夺食',
        '伤官格': '喜印星制伤或财星化泄，忌官星被伤'
      };
      return {
        pattern: patternName,
        type: tenGod,
        detail: `月支${monthPillar.branch}主气${mainHidden.stem}为${tenGod}，取${patternName}。${guideMap[patternName] || ''}`
      };
    }
  }

  // 特殊格局检测
  const special = detectSpecialPattern(pillars, dayStem);
  if (special) return special;

  return { pattern: '杂格', type: '其它', detail: `月支${monthPillar.branch}主气十神未入正格，以杂格论。` };
}

// ── 格局成败分析 (子平真诠) ──
function evaluatePatternQuality(pattern, pillars) {
  const { pattern: pName, type } = pattern;
  if (!type || type === '其它' || type === '建禄' || type === '羊刃' || type === '专旺' || type === '从格' || type === '化气') {
    pattern.quality = '成格'; // 特殊格局不在此判断
    return;
  }

  // Count tenGod presence across all pillars (stems + branches + hidden)
  const tenGodCounts = {};
  for (const pillar of Object.values(pillars)) {
    const tg = pillar.tenGod;
    if (tg) tenGodCounts[tg] = (tenGodCounts[tg] || 0) + 1;
    for (const h of pillar.hiddenStems) {
      const htg = h.tenGod;
      if (htg) tenGodCounts[htg] = (tenGodCounts[htg] || 0) + 0.5;
    }
  }

  const dayStem = pillars.day.stem;
  const dayElement = STEM_ELEMENTS[dayStem];

  // Pattern quality rules (子平真诠 core)
  const checks = {
    '正官格': () => {
      const hasCai = tenGodCounts['正财'] || tenGodCounts['偏财']; // 财生官
      const hasYin = tenGodCounts['正印'] || tenGodCounts['偏印']; // 印护官
      const hasShang = tenGodCounts['伤官']; // 伤官克官-破格
      const hasQiSha = tenGodCounts['七杀']; // 七杀混官
      if (hasShang > 0.5) return { quality: '破格', breaking: '伤官', rescue: ['正印','偏印'] };
      if (hasQiSha > 0.5) return { quality: '待救应', breaking: '七杀混官', rescue: ['食神','伤官'] };
      if (hasCai || hasYin) return { quality: '成格', supporting: hasCai ? '财星' : '印星' };
      return { quality: '待救应', rescue: ['正财','偏财','正印','偏印'] };
    },
    '七杀格': () => {
      const hasShiShen = tenGodCounts['食神']; // 食神制杀-最优
      const hasYin = tenGodCounts['正印'] || tenGodCounts['偏印']; // 印化杀
      const hasCai = tenGodCounts['正财'] || tenGodCounts['偏财']; // 财党杀-破格
      if (hasShiShen > 0.5) return { quality: '成格', supporting: '食神制杀' };
      if (hasYin) return { quality: '成格', supporting: '印星化杀' };
      if (hasCai > 0.5) return { quality: '破格', breaking: '财星党杀', rescue: ['食神','比肩','劫财'] };
      return { quality: '待救应', rescue: ['食神','正印','偏印'] };
    },
    '正财格': () => {
      const hasGuan = tenGodCounts['正官'] || tenGodCounts['七杀']; // 官护财
      const hasShiShang = tenGodCounts['食神'] || tenGodCounts['伤官']; // 食伤生财
      const hasBiJie = tenGodCounts['比肩'] || tenGodCounts['劫财']; // 比劫夺财-破格
      if (hasBiJie > 1) return { quality: '破格', breaking: '比劫夺财', rescue: ['正官','七杀','食神','伤官'] };
      if (hasGuan || hasShiShang) return { quality: '成格', supporting: hasGuan ? '官星护财' : '食伤生财' };
      return { quality: '待救应', rescue: ['正官','七杀','食神','伤官'] };
    },
    '偏财格': () => {
      const hasGuan = tenGodCounts['正官'] || tenGodCounts['七杀'];
      const hasBiJie = tenGodCounts['比肩'] || tenGodCounts['劫财'];
      if (hasBiJie > 1) return { quality: '破格', breaking: '比劫夺财', rescue: ['正官','七杀'] };
      if (hasGuan) return { quality: '成格', supporting: '官星护财' };
      return { quality: '待救应', rescue: ['正官','七杀'] };
    },
    '正印格': () => {
      const hasGuanSha = tenGodCounts['正官'] || tenGodCounts['七杀']; // 官杀生印
      const hasCai = tenGodCounts['正财'] || tenGodCounts['偏财']; // 财破印-破格
      if (hasCai > 0.5 && !(hasGuanSha)) return { quality: '破格', breaking: '财星破印', rescue: ['比肩','劫财'] };
      if (hasGuanSha) return { quality: '成格', supporting: '官杀生印' };
      return { quality: '待救应', rescue: ['正官','七杀'] };
    },
    '偏印格': () => {
      const hasCai = tenGodCounts['正财'] || tenGodCounts['偏财']; // 财制枭
      const hasShiShen = tenGodCounts['食神']; // 偏印夺食-破格
      if (hasShiShen > 0.5) return { quality: '破格', breaking: '枭神夺食', rescue: ['正财','偏财'] };
      if (hasCai) return { quality: '成格', supporting: '财星制枭' };
      return { quality: '待救应', rescue: ['正财','偏财'] };
    },
    '食神格': () => {
      const hasCai = tenGodCounts['正财'] || tenGodCounts['偏财']; // 财流通
      const hasPianYin = tenGodCounts['偏印']; // 枭神夺食-破格
      if (hasPianYin > 0.5) return { quality: '破格', breaking: '枭神夺食', rescue: ['正财','偏财'] };
      if (hasCai) return { quality: '成格', supporting: '财星流通' };
      return { quality: '待救应', rescue: ['正财','偏财'] };
    },
    '伤官格': () => {
      const hasYin = tenGodCounts['正印'] || tenGodCounts['偏印']; // 印制伤
      const hasCai = tenGodCounts['正财'] || tenGodCounts['偏财']; // 财化泄
      const hasGuan = tenGodCounts['正官']; // 伤官见官-破格
      if (hasGuan > 0.5) return { quality: '破格', breaking: '伤官见官', rescue: ['正财','偏财','正印','偏印'] };
      if (hasYin || hasCai) return { quality: '成格', supporting: hasYin ? '印制伤官' : '财星化泄' };
      return { quality: '待救应', rescue: ['正印','偏印','正财','偏财'] };
    },
  };

  const check = checks[pName];
  if (check) {
    const result = check();
    pattern.quality = result.quality;
    pattern.breaking = result.breaking || '';
    pattern.rescue = result.rescue || [];
    pattern.supporting = result.supporting || '';
    pattern.qualityDetail = result.quality === '成格'
      ? `格局${result.supporting}，${result.quality}。`
      : result.quality === '破格'
        ? `格局被${result.breaking}所破，需${result.rescue.join('、')}救应。`
        : `格局待救应，宜取${result.rescue.join('、')}。`;
  } else {
    pattern.quality = '成格';
    pattern.qualityDetail = '';
  }
}

function detectSpecialPattern(pillars, dayStem) {
  const dayElement = STEM_ELEMENTS[dayStem];
  const elementCounts = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };

  for (const pillar of Object.values(pillars)) {
    elementCounts[pillar.stemElement] = (elementCounts[pillar.stemElement] || 0) + 1;
    elementCounts[pillar.branchElement] = (elementCounts[pillar.branchElement] || 0) + 1;
    for (const h of pillar.hiddenStems) {
      elementCounts[h.element] = (elementCounts[h.element] || 0) + 0.5;
    }
  }

  const total = Object.values(elementCounts).reduce((a, b) => a + b, 0);
  const dayPct = elementCounts[dayElement] / total;
  const maxElem = Object.entries(elementCounts).sort((a, b) => b[1] - a[1])[0][0];

  // 专旺格: 日主元素占比 > 60%
  if (dayPct > 0.6) {
    const names = { 木: '曲直格', 火: '炎上格', 土: '稼穑格', 金: '从革格', 水: '润下格' };
    return {
      pattern: names[dayElement] || '专旺格',
      type: '专旺',
      detail: `日主${dayElement}气势专旺（占比${Math.round(dayPct * 100)}%），取${names[dayElement] || '专旺格'}。宜顺其旺势，喜食伤泄秀与财星耗身，忌官杀克制。`
    };
  }

  // 从格: 日主极弱 (< 20%) 且另一元素 > 50%
  if (dayPct < 0.2 && maxElem !== dayElement && elementCounts[maxElem] / total > 0.5) {
    const fromNames = { 木: '从木格', 火: '从火格', 土: '从土格', 金: '从金格', 水: '从水格' };
    return {
      pattern: fromNames[maxElem] || '从格',
      type: '从格',
      detail: `日主${dayElement}极弱（占比${Math.round(dayPct * 100)}%），${maxElem}气势独旺（占比${Math.round(elementCounts[maxElem] / total * 100)}%），取${fromNames[maxElem] || '从格'}。宜从旺势，喜${maxElem}与生${maxElem}之五行。`
    };
  }

  // 化气格: 日干与月干/时干合化
  const monthStem = pillars.month.stem;
  const hourStem = pillars.hour.stem;
  const yearStem = pillars.year.stem;

  const combinePartner = STEM_COMBINE[dayStem];
  if (combinePartner && (monthStem === combinePartner || hourStem === combinePartner || yearStem === combinePartner)) {
    const elem = STEM_COMBINE_ELEMENT[dayStem];
    const withPillar = monthStem === combinePartner ? '月' : hourStem === combinePartner ? '时' : '年';
    return {
      pattern: '化气格',
      type: '化气',
      detail: `日干${dayStem}与${withPillar}干${combinePartner}合化为${elem}，取化气格。化神${elem}宜生扶，忌克破。`
    };
  }

  return null;
}

function deriveClimateNeeds(dayStem, monthBranch) {
  const key = `${dayStem}-${monthBranch}`;
  const raw = DIAO_HOU_FLAT[key] || '';
  if (!raw) return { elements: [], detail: '' };

  // DIAO_HOU stores 天干 names; convert to 五行 elements
  const elements = raw.split('、')
    .map(e => e.trim())
    .filter(Boolean)
    .map(stem => STEM_ELEMENTS[stem] || stem)
    .filter((v, i, a) => a.indexOf(v) === i);

  const seasonMap = { 寅: '初春余寒', 卯: '仲春', 辰: '春末土重', 巳: '初夏火旺', 午: '盛夏炎燥', 未: '夏末土燥', 申: '初秋金旺', 酉: '仲秋金锐', 戌: '秋末土重', 亥: '初冬水寒', 子: '仲冬水冷', 丑: '冬末寒湿' };

  return {
    elements,
    detail: `${seasonMap[monthBranch] || '当令'}，日干${dayStem}调候宜取${elements.join('、') || '中和'}。`
  };
}

function deriveYongJi(dayStrength, energy, pattern, pillars) {
  const { dayElement, dayStem, level } = dayStrength;
  const monthBranch = pillars.month.branch;
  const climate = deriveClimateNeeds(dayStem, monthBranch);

  // 五行关系
  const restrainer = Object.entries(ELEMENT_RESTRAINT).find(([, t]) => t === dayElement)?.[0] || '';
  const wealth = ELEMENT_RESTRAINT[dayElement] || '';
  const producer = ELEMENT_CYCLE[dayElement] || '';
  const sealer = Object.entries(ELEMENT_CYCLE).find(([, t]) => t === dayElement)?.[0] || '';

  // ═══ Step 1: 有杀先论杀 (子平真诠首要规则) ═══
  let qiShaPriority = false;
  if (pattern?.type === '七杀') {
    const qiShaCount = countTenGodInPillars('七杀', pillars);
    if (qiShaCount >= 1.5) { // 七杀在四柱有根/透
      qiShaPriority = true;
    }
  }

  // ═══ Step 2: 扶抑用神 (平衡派) ═══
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

  // ═══ Step 3: 格局用神 (子平真诠格局派) ═══
  let patternYongShen = [];
  let patternJiShen = [];
  if (pattern?.type && pattern.type !== '其它') {
    const pElements = derivePatternYongShen(pattern, dayElement, pillars);
    patternYongShen = pElements.yongElements;
    patternJiShen = pElements.jiElements;

    // 格局破格: rescue元素为第一优先级
    if (pattern.quality === '破格' && pattern.rescue?.length) {
      const rescueElems = new Set();
      for (const rt of pattern.rescue) {
        const elem = tenGodToElement(rt, dayElement);
        if (elem) rescueElems.add(elem);
      }
      yongShen = [...new Set([...rescueElems, ...yongShen])];
    }

    // 格局成格: supporting元素优先纳入xiShen
    if (pattern.quality === '成格' && pattern.supporting) {
      const supElem = patternSupportingToElement(pattern.supporting, dayElement);
      if (supElem && !yongShen.includes(supElem) && !jiShen.includes(supElem)) {
        xiShen = [...new Set([supElem, ...xiShen])];
      }
    }

    if (patternJiShen.length) {
      jiShen = [...new Set([...jiShen, ...patternJiShen])];
    }
  }

  // ═══ Step 4: 七杀优先调整 ═══
  if (qiShaPriority) {
    // 七杀格: 制化七杀的元素升为用神首选
    // 食伤制杀=producer, 印化杀=sealer
    const qiShaRemedies = [producer, sealer].filter(Boolean);
    yongShen = [...new Set([...qiShaRemedies, ...yongShen])];
    // 财滋杀→降为忌神
    if (!jiShen.includes(wealth)) jiShen = [...new Set([...jiShen, wealth])];
  }

  // ═══ Step 4.5: 特殊格局用神（从格/化气格/专旺格）═══
  // These patterns override the balance-based yongShen entirely
  if (pattern?.type === '从格') {
    const fromElem = pattern.pattern.replace('从', '').replace('格', '');
    const fromToElement = { '木': '木', '火': '火', '土': '土', '金': '金', '水': '水' };
    const targetElem = fromToElement[fromElem] || dayElement;
    const shengElem = Object.entries(ELEMENT_CYCLE).find(([, t]) => t === targetElem)?.[0] || '';
    const keElem = Object.entries(ELEMENT_RESTRAINT).find(([, t]) => t === targetElem)?.[0] || '';
    // 从格: 顺所从五行之势; 喜所从+生所从; 忌克所从
    yongShen = [targetElem, shengElem].filter(Boolean);
    jiShen = [keElem].filter(Boolean);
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
    // 专旺格: 顺旺势; 喜比劫+印; 忌官杀克破
    yongShen = [dayElement, sealer].filter(Boolean);
    jiShen = [restrainer].filter(Boolean);
    xiShen = [producer, wealth].filter(e => !jiShen.includes(e));
  }

  // ═══ Step 5: 调候修正 ═══
  for (const e of climate.elements || []) {
    if (!yongShen.includes(e) && !jiShen.includes(e)) {
      xiShen = [...new Set([...xiShen, e])];
    }
  }
  // 极端调候: 调候元素升入用神
  const climateUrgency = calculateClimateUrgency(pillars, dayStem);
  if (climateUrgency >= 3) {
    for (const e of climate.elements || []) {
      if (!yongShen.includes(e)) yongShen = [e, ...yongShen];
    }
  }

  // Deduplicate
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

// ═══ 格局用神: 子平真诠 顺用/逆用 ═══
function derivePatternYongShen(pattern, dayElement, pillars) {
  const type = pattern.type;
  const wealth = ELEMENT_RESTRAINT[dayElement] || '';
  const producer = ELEMENT_CYCLE[dayElement] || '';
  const restrainer = Object.entries(ELEMENT_RESTRAINT).find(([, t]) => t === dayElement)?.[0] || '';
  const sealer = Object.entries(ELEMENT_CYCLE).find(([, t]) => t === dayElement)?.[0] || '';

  // 吉神→顺用(生之护之): 财官印食
  const shunYong = {
    '正官': { yong: [wealth, sealer], ji: [producer] },         // 财生官+印护官; 忌伤官克官
    '正财': { yong: [producer, restrainer], ji: [dayElement] }, // 食伤生财+官护财; 忌比劫夺财
    '偏财': { yong: [producer, restrainer], ji: [dayElement] },
    '正印': { yong: [restrainer, dayElement], ji: [wealth] },   // 官杀生印+比劫护印; 忌财破印
    '偏印': { yong: [wealth, dayElement], ji: [producer] },     // 财制枭+比劫; 忌食神被夺
    '食神': { yong: [wealth, dayElement], ji: [sealer] },       // 财流通+比劫生食; 忌枭夺食
  };
  // 凶神→逆用(制之化之): 杀伤刃劫
  const niYong = {
    '七杀': { yong: [producer, sealer], ji: [wealth] },         // 食伤制杀+印化杀; 忌财资杀
    '伤官': { yong: [sealer, wealth], ji: [restrainer] },       // 印制伤+财化泄; 忌见官
    '阳刃': { yong: [restrainer, producer], ji: [sealer, dayElement] }, // 官杀制刃+食伤泄秀
  };

  const rule = shunYong[type] || niYong[type];
  if (rule) {
    return {
      yongElements: rule.yong.filter(Boolean),
      jiElements: rule.ji.filter(Boolean),
      method: shunYong[type] ? '顺用' : '逆用'
    };
  }
  // 建禄/月劫/杂格
  return {
    yongElements: [restrainer, producer, wealth].filter(Boolean),
    jiElements: [dayElement, sealer].filter(Boolean),
    method: '通用'
  };
}

// ═══ 七杀在柱中出现次数 ═══
function countTenGodInPillars(tenGodName, pillars) {
  let count = 0;
  for (const p of Object.values(pillars)) {
    if (p.tenGod === tenGodName) count += 1;
    for (const h of p.hiddenStems || []) {
      if (h.tenGod === tenGodName) count += 0.5;
    }
  }
  return count;
}

// ═══ 调候紧迫度 ═══
function calculateClimateUrgency(pillars, dayStem) {
  const monthBranch = pillars.month.branch;
  const winter = new Set(['亥','子','丑']);
  const summer = new Set(['巳','午','未']);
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

// Helper: 十神 → 五行 (given day element)
function tenGodToElement(tenGodName, dayElement) {
  const map = {
    '比肩': dayElement, '劫财': dayElement,
    '食神': ELEMENT_CYCLE[dayElement], '伤官': ELEMENT_CYCLE[dayElement],
    '偏财': ELEMENT_RESTRAINT[dayElement], '正财': ELEMENT_RESTRAINT[dayElement],
    '正官': Object.keys(ELEMENT_RESTRAINT).find(k => ELEMENT_RESTRAINT[k] === dayElement),
    '七杀': Object.keys(ELEMENT_RESTRAINT).find(k => ELEMENT_RESTRAINT[k] === dayElement),
    '正印': Object.keys(ELEMENT_CYCLE).find(k => ELEMENT_CYCLE[k] === dayElement),
    '偏印': Object.keys(ELEMENT_CYCLE).find(k => ELEMENT_CYCLE[k] === dayElement),
  };
  return map[tenGodName] || '';
}

function patternSupportingToElement(supporting, dayElement) {
  if (supporting.includes('财')) return ELEMENT_RESTRAINT[dayElement] || '';
  if (supporting.includes('官') || supporting.includes('杀')) return Object.keys(ELEMENT_RESTRAINT).find(k => ELEMENT_RESTRAINT[k] === dayElement) || '';
  if (supporting.includes('印')) return Object.keys(ELEMENT_CYCLE).find(k => ELEMENT_CYCLE[k] === dayElement) || '';
  if (supporting.includes('食') || supporting.includes('伤')) return ELEMENT_CYCLE[dayElement] || '';
  return '';
}
