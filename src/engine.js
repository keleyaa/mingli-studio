import { Lunar, LunarUtil, Solar } from 'lunar-javascript';
import { BAD_WORDS, CHARACTERS, ELEMENTS, SURNAMES, STYLE_LABELS } from './data.js';
import { getCityLongitude } from './places.js';
import { STROKES } from './strokes.js';

const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const ZODIACS = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];
const LUCKY_WUGE_REMAINDERS = new Set([1, 3, 5, 6, 7, 8, 11, 13, 15, 16, 18, 21, 23, 24, 25, 29, 31, 32, 33, 35, 37, 39, 41, 45, 47, 48, 81]);
const STEM_ELEMENTS = {
  甲: '木',
  乙: '木',
  丙: '火',
  丁: '火',
  戊: '土',
  己: '土',
  庚: '金',
  辛: '金',
  壬: '水',
  癸: '水'
};
const STEM_YINYANG = {
  甲: '阳',
  乙: '阴',
  丙: '阳',
  丁: '阴',
  戊: '阳',
  己: '阴',
  庚: '阳',
  辛: '阴',
  壬: '阳',
  癸: '阴'
};
const BRANCH_ELEMENTS = {
  子: '水',
  丑: '土',
  寅: '木',
  卯: '木',
  辰: '土',
  巳: '火',
  午: '火',
  未: '土',
  申: '金',
  酉: '金',
  戌: '土',
  亥: '水'
};
const HIDDEN_STEMS = {
  子: ['癸'],
  丑: ['己', '癸', '辛'],
  寅: ['甲', '丙', '戊'],
  卯: ['乙'],
  辰: ['戊', '乙', '癸'],
  巳: ['丙', '戊', '庚'],
  午: ['丁', '己'],
  未: ['己', '丁', '乙'],
  申: ['庚', '壬', '戊'],
  酉: ['辛'],
  戌: ['戊', '辛', '丁'],
  亥: ['壬', '甲']
};
const PILLAR_LABELS = ['年柱', '月柱', '日柱', '时柱'];
const ELEMENT_CYCLE = {
  木: '火',
  火: '土',
  土: '金',
  金: '水',
  水: '木'
};
const ELEMENT_RESTRAINT = {
  木: '土',
  火: '金',
  土: '水',
  金: '木',
  水: '火'
};
const NAME_SCORE_WEIGHTS = {
  element: 0.28,
  phonetic: 0.14,
  strokes: 0.28,
  meaning: 0.12,
  shape: 0.08,
  sancai: 0.1
};

export function normalizeProfile(input = {}) {
  const todayLunar = Solar.fromDate(new Date()).getLunar();
  const today = formatLunarInput(todayLunar.getYear(), todayLunar.getMonth(), todayLunar.getDay());
  const surname = String(input.surname || '李').trim().slice(0, 2) || '李';
  const birthProvince = String(input.birthProvince || '').trim();
  const birthCity = String(input.birthCity || '').trim();
  const birthLongitude = Number.isFinite(Number(input.birthLongitude))
    ? Number(input.birthLongitude)
    : getCityLongitude(birthCity, birthProvince);
  return {
    surname,
    gender: ['male', 'female', 'neutral'].includes(input.gender) ? input.gender : 'neutral',
    birthDate: input.birthDate || today,
    birthHour: Number.isFinite(Number(input.birthHour)) ? Number(input.birthHour) : 9,
    useTrueSolarTime: input.useTrueSolarTime !== false && String(input.useTrueSolarTime) !== 'false',
    birthProvince,
    birthCity,
    birthLongitude,
    style: STYLE_LABELS[input.style] ? input.style : 'balanced',
    generationChar: String(input.generationChar || '').trim().slice(0, 1),
    count: clampInt(input.count, 20, 10, 80),
    originalName: String(input.originalName || '').trim()
  };
}

export function analyzeProfile(rawInput = {}) {
  const input = normalizeProfile(rawInput);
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
    const dayStrength = analyzeDayStrength(pillars);
    const pattern = determinePattern(pillars);
    const yongJi = deriveYongJi(dayStrength, energy, pillars);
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
  // 平太阳时 = 北京时间 + (经度 - 120) × 4分钟
  const meanSolarMinutes = clockHour * 60 + (longitude - 120) * 4;
  // 均时差（近似）
  const eot = approxEquationOfTime(date);
  const trueSolarMinutes = meanSolarMinutes + eot;
  return ((trueSolarMinutes / 60) % 24 + 24) % 24;
}

function approxEquationOfTime(date) {
  // Spencer formula approximation (minutes)
  const dayOfYear = Math.floor((date - new Date(date.getFullYear(), 0, 0)) / 86400000);
  const B = (360 / 365) * (dayOfYear - 81) * (Math.PI / 180);
  return 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
}

export function generateNames(rawInput = {}) {
  const analysis = analyzeProfile(rawInput);
  const { input } = analysis;
  const surname = getSurname(input.surname);
  const allChars = getCandidateChars(input);
  const chars = selectTopCandidates(allChars, analysis.needs, 300);
  const pairs = [];

  if (input.generationChar) {
    const fixed = findOrCreateChar(input.generationChar);
    for (const second of chars) {
      if (second.char !== fixed.char) pairs.push([fixed, second]);
    }
  } else {
    for (const first of chars) {
      pairs.push([first]);
      for (const second of chars) {
        if (first.char !== second.char) pairs.push([first, second]);
      }
    }
  }

  const seen = new Set();
  const scored = pairs
    .map((givenChars) => scoreName(surname, givenChars, analysis))
    .filter((name) => !hasBadWord(name.fullName))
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

function selectTopCandidates(chars, needs, limit) {
  if (chars.length <= limit) return chars;
  const scored = chars.map(c => {
    let score = 0;
    const idx = needs.indexOf(c.element);
    if (idx === 0) score = 5;
    else if (idx === 1) score = 3;
    else if (idx === 2) score = 1;
    if (c.strokes >= 5 && c.strokes <= 22) score += 1;
    return { char: c, score };
  });
  scored.sort((a, b) => b.score - a.score);
  // Top 85% by element match, plus 15% systematic sample from rest for diversity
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

export function compareName(rawInput = {}) {
  const input = normalizeProfile(rawInput);
  const surname = getSurname(input.surname);
  const givenText = stripSurname(input.originalName, input.surname);
  const targetTexts = normalizeCompareTargets(rawInput.compareTargetNames ?? rawInput.compareTargetName, input.surname);
  const givenChars = [...givenText].map(findOrCreateChar);
  const analysis = analyzeProfile(input);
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

export function scoreName(surname, givenChars, analysis) {
  const fullName = `${surname.text}${givenChars.map((item) => item.char).join('')}`;
  const givenName = givenChars.map((item) => item.char).join('');
  const elements = givenChars.map((item) => item.element);
  const strokes = {
    surname: surname.strokes,
    given: givenChars.map((item) => item.strokes)
  };
  const wuge = calcWuge(surname.strokes, strokes.given);
  const sancai = calcSancai(wuge);
  const sancaiEval = evaluateSancai(sancai);
  const breakdown = {
    element: scoreElement(elements, analysis.needs),
    phonetic: scorePhonetic(surname.text, givenChars),
    strokes: scoreWuge(wuge, sancaiEval),
    meaning: scoreMeaning(givenChars, analysis.input.style),
    shape: scoreShape(strokes.given)
  };
  const weighted =
    breakdown.element * NAME_SCORE_WEIGHTS.element +
    breakdown.phonetic * NAME_SCORE_WEIGHTS.phonetic +
    breakdown.strokes * NAME_SCORE_WEIGHTS.strokes +
    breakdown.meaning * NAME_SCORE_WEIGHTS.meaning +
    breakdown.shape * NAME_SCORE_WEIGHTS.shape +
    sancaiEval.score * NAME_SCORE_WEIGHTS.sancai;
  const baseScore = clampInt(50 + (weighted - 70) * 2.1, 0, 30, 99);
  const confidence = calcNameConfidence(givenChars);
  const confidencePenalty = Math.round((100 - confidence) / 6);
  const score = clampInt(baseScore - confidencePenalty, 0, 30, 99);
  const scoringModel = {
    weights: NAME_SCORE_WEIGHTS,
    weightedRaw: Math.round(weighted),
    confidencePenalty,
    note: `评分口径：五行28% + 音律14% + 数理28% + 寓意12% + 字形8% + 三才10%；置信扣分${confidencePenalty}。`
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

export function calcWuge(surnameStrokes, givenStrokes) {
  const first = givenStrokes[0] || 1;
  const second = givenStrokes[1] || 1;
  const isSingleGiven = givenStrokes.length < 2;
  return {
    tiange: surnameStrokes + 1,
    renge: surnameStrokes + first,
    dige: first + second,
    waige: isSingleGiven ? first + 1 : second + 1,
    zongge: surnameStrokes + first + (givenStrokes[1] || 0)
  };
}

export function calcSancai(wuge) {
  return {
    text: [numberElement(wuge.tiange), numberElement(wuge.renge), numberElement(wuge.dige)].join(''),
    tiange: numberElement(wuge.tiange),
    renge: numberElement(wuge.renge),
    dige: numberElement(wuge.dige)
  };
}

export function evaluateSancai(sancai) {
  const { tiange, renge, dige } = sancai;
  const rel1 = elementRelation(tiange, renge);
  const rel2 = elementRelation(renge, dige);

  let score = 50;
  let label = '';
  let detail = '';

  // 天人关系评分
  if (rel1 === '生入') { score += 18; detail += '天格生人格，祖荫深厚，长辈扶助得力。'; }
  else if (rel1 === '生出') { score += 10; detail += '人格生天格，敬上尊长，努力可得扶持。'; }
  else if (rel1 === '比和') { score += 14; detail += '天人比和，个性独立，与长辈关系融洽。'; }
  else if (rel1 === '克入') { score -= 8; detail += '天格克人格，长辈要求严苛，易感压力。'; }
  else if (rel1 === '克出') { score += 6; detail += '人格克天格，有主见但需注意与长辈沟通方式。'; }

  // 人地关系评分
  if (rel2 === '生入') { score += 20; detail += '地格生人格，基础稳固，下属晚辈得力，晚运佳。'; }
  else if (rel2 === '生出') { score += 8; detail += '人格生地格，对下属晚辈照顾有加，但根基稍薄。'; }
  else if (rel2 === '比和') { score += 16; detail += '人地比和，事业基础平稳，人际关系和谐。'; }
  else if (rel2 === '克入') { score -= 10; detail += '地格克人格，基础不稳，易受下属或晚辈拖累。'; }
  else if (rel2 === '克出') { score += 4; detail += '人格克地格，能驾驭局面，但需注意基层关系。'; }

  // 天地关系（辅助参考）
  const rel3 = elementRelation(tiange, dige);
  if (rel3 === '生入' || rel3 === '生出') score += 4;
  else if (rel3 === '克入' || rel3 === '克出') score -= 2;

  if (score >= 88) label = '大吉';
  else if (score >= 76) label = '吉';
  else if (score >= 64) label = '半吉';
  else if (score >= 52) label = '平';
  else if (score >= 40) label = '半凶';
  else label = '凶';

  return {
    score: Math.max(0, Math.min(100, score)),
    label,
    relations: { tianRen: rel1, renDi: rel2, tianDi: rel3 },
    detail
  };
}

function elementRelation(from, to) {
  if (from === to) return '比和';
  if (ELEMENT_CYCLE[from] === to) return '生出';
  if (ELEMENT_CYCLE[to] === from) return '生入';
  if (ELEMENT_RESTRAINT[from] === to) return '克出';
  if (ELEMENT_RESTRAINT[to] === from) return '克入';
  return '比和';
}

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

function getCandidateChars(input) {
  return CHARACTERS.filter((item) => {
    const genderOk = input.gender === 'neutral' || item.gender === 'neutral' || item.gender === input.gender;
    const styleOk = input.style === 'balanced' || item.tags.includes(input.style) || item.tags.includes('balanced');
    return genderOk && styleOk;
  });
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
      const [first = '', second = ''] = [...item.givenName];
      const pattern = item.elements.join('/');
      if ((firstCounts.get(first) || 0) >= pass.firstLimit) continue;
      if (second && (secondCounts.get(second) || 0) >= pass.secondLimit) continue;
      if ((patternCounts.get(pattern) || 0) >= pass.patternLimit) continue;

      selected.push(item);
      selectedSet.add(item.fullName);
      firstCounts.set(first, (firstCounts.get(first) || 0) + 1);
      if (second) secondCounts.set(second, (secondCounts.get(second) || 0) + 1);
      patternCounts.set(pattern, (patternCounts.get(pattern) || 0) + 1);
    }
  }

  return selected;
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

function rankElementNeeds(energy) {
  return ELEMENTS.map((element) => ({ element, value: energy[element] }))
    .sort((a, b) => a.value - b.value)
    .map((item) => item.element);
}

function analyzeDayStrength(pillars) {
  const dayStem = pillars.day.stem;
  const dayElement = pillars.day.stemElement;
  const monthBranchElement = pillars.month.branchElement;

  // 得令：月支五行与日干五行相同
  const deLing = monthBranchElement === dayElement;

  // 得地：四柱天干+地支+藏干中与日干同五行的数量
  let sameCount = 0;
  for (const pillar of Object.values(pillars)) {
    if (pillar.stemElement === dayElement) sameCount++;
    if (pillar.branchElement === dayElement) sameCount++;
    for (const hidden of pillar.hiddenStems) {
      if (hidden.element === dayElement) sameCount += 0.5;
    }
  }
  const deDi = sameCount >= 2;

  // 得生：生我之五行（印星）在四柱中的数量
  const shengElement = Object.entries(ELEMENT_CYCLE).find(([, target]) => target === dayElement)?.[0] || '';
  let shengCount = 0;
  for (const pillar of Object.values(pillars)) {
    if (pillar.stemElement === shengElement) shengCount++;
    if (pillar.branchElement === shengElement) shengCount++;
    for (const hidden of pillar.hiddenStems) {
      if (hidden.element === shengElement) shengCount += 0.5;
    }
  }
  const deSheng = shengCount >= 1;

  const score = (deLing ? 3 : 0) + (deDi ? 2 : 0) + (deSheng ? 1 : 0);
  let level;
  if (score >= 5) level = '偏旺';
  else if (score >= 3) level = '中和偏旺';
  else if (score >= 2) level = '中和';
  else if (score >= 1) level = '中和偏弱';
  else level = '偏弱';

  return {
    dayStem,
    dayElement,
    deLing,
    deDi,
    deSheng,
    shengElement,
    score,
    level,
    detail: `日主${dayStem}${dayElement}，${deLing ? '得月令' : '失月令'}，${deDi ? '通根得地' : '根基偏浅'}，${deSheng ? '有印星生扶' : '印星乏力'}，综合判断为${level}。`
  };
}

function determinePattern(pillars) {
  const dayStem = pillars.day.stem;
  const monthPillar = pillars.month;
  const monthHidden = monthPillar.hiddenStems;

  // 建禄格：日干禄在月支
  const luBranch = LU_SHEN[dayStem];
  if (luBranch && monthPillar.branch === luBranch) {
    return { pattern: '建禄格', type: '建禄', detail: `日干${dayStem}禄在月支${luBranch}，为建禄格。身强者喜克泄耗，身弱者喜生扶。` };
  }

  // 月刃格：日干羊刃在月支
  const yangRenBranch = YANG_REN[dayStem];
  if (yangRenBranch && monthPillar.branch === yangRenBranch) {
    return { pattern: '月刃格', type: '羊刃', detail: `日干${dayStem}刃在月支${yangRenBranch}，为月刃格。个性刚强，喜官杀制刃或食伤泄秀。` };
  }

  // 常规格局：以月支主气（第一藏干）的十神定格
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

  return { pattern: '杂格', type: '其它', detail: `月支${monthPillar.branch}主气十神未入正格，以杂格论。` };
}

// === 调候用神系统 ===
// Reference: 穷通宝鉴 (month branch × day stem → climate adjustment elements)

const DIAO_HOU = {
  // 寅月 (立春~惊蛰)
  甲: '丙、癸', 乙: '丙、癸', 丙: '壬、庚', 丁: '甲、庚', 戊: '丙、甲、癸', 己: '丙、庚、甲', 庚: '丙、甲、丁', 辛: '己、壬、庚', 壬: '庚、丙、戊', 癸: '辛、丙',
  // 卯月 (惊蛰~清明)
  '甲-卯': '庚、丙、丁、戊、己', '乙-卯': '丙、癸', '丙-卯': '壬、己', '丁-卯': '庚、甲', '戊-卯': '丙、甲、癸', '己-卯': '甲、癸、丙', '庚-卯': '丁、甲、庚、丙', '辛-卯': '壬、甲', '壬-卯': '戊、辛、庚', '癸-卯': '庚、辛',
  // 辰月 (清明~立夏)
  '甲-辰': '庚、丁', '乙-辰': '癸、丙、戊', '丙-辰': '壬、甲', '丁-辰': '甲、庚', '戊-辰': '甲、癸、丙', '己-辰': '丙、癸、甲', '庚-辰': '甲、丁、壬、癸', '辛-辰': '壬、甲', '壬-辰': '甲、庚', '癸-辰': '丙、辛、甲',
  // 巳月 (立夏~芒种)
  '甲-巳': '癸、丁、庚', '乙-巳': '癸', '丙-巳': '壬、庚、癸', '丁-巳': '甲、庚', '戊-巳': '甲、丙、癸', '己-巳': '癸、丙', '庚-巳': '壬、戊、丙、丁', '辛-巳': '壬、甲、癸', '壬-巳': '壬、辛、庚、癸', '癸-巳': '辛',
  // 午月 (芒种~小暑)
  '甲-午': '癸、丁、庚', '乙-午': '癸、丙', '丙-午': '壬、庚', '丁-午': '壬、庚、癸', '戊-午': '壬、甲、丙', '己-午': '癸、丙', '庚-午': '壬、癸', '辛-午': '壬、癸、己', '壬-午': '癸、庚、辛', '癸-午': '庚、壬、癸',
  // 未月 (小暑~立秋)
  '甲-未': '癸、丁、庚', '乙-未': '癸、丙', '丙-未': '壬、庚', '丁-未': '甲、壬、庚', '戊-未': '癸、丙、甲', '己-未': '癸、丙', '庚-未': '丁、甲', '辛-未': '壬、庚、甲', '壬-未': '辛、甲', '癸-未': '庚、辛、壬',
  // 申月 (立秋~白露)
  '甲-申': '庚、丁', '乙-申': '丙、癸、己', '丙-申': '壬、戊', '丁-申': '甲、庚、丙、戊', '戊-申': '丙、癸、甲', '己-申': '丙、癸', '庚-申': '丁、甲', '辛-申': '壬、甲、戊', '壬-申': '戊、丁', '癸-申': '丁',
  // 酉月 (白露~寒露)
  '甲-酉': '庚、丁、丙', '乙-酉': '癸、丙、丁', '丙-酉': '壬、癸', '丁-酉': '甲、庚、丙、戊', '戊-酉': '丙、癸', '己-酉': '丙、癸', '庚-酉': '丁、甲、丙', '辛-酉': '壬、甲', '壬-酉': '甲、庚', '癸-酉': '辛、丙',
  // 戌月 (寒露~立冬)
  '甲-戌': '庚、甲、丁', '乙-戌': '癸、辛', '丙-戌': '甲、壬', '丁-戌': '甲、庚、戊', '戊-戌': '甲、丙、癸', '己-戌': '甲、癸、丙', '庚-戌': '甲、壬', '辛-戌': '壬、甲', '壬-戌': '甲、丙', '癸-戌': '辛、甲、壬、癸',
  // 亥月 (立冬~大雪)
  '甲-亥': '庚、丁、丙、戊', '乙-亥': '丙、戊', '丙-亥': '甲、戊、庚、壬', '丁-亥': '甲、庚', '戊-亥': '甲、丙', '己-亥': '丙、甲、戊', '庚-亥': '丁、丙', '辛-亥': '壬', '壬-亥': '戊、丙、庚', '癸-亥': '庚、辛、戊、丁',
  // 子月 (大雪~小寒)
  '甲-子': '丁、庚、丙', '乙-子': '丙', '丙-子': '壬、戊、己', '丁-子': '甲、庚', '戊-子': '丙、甲', '己-子': '丙、甲、戊', '庚-子': '丁、甲、丙', '辛-子': '丙', '壬-子': '戊、丙', '癸-子': '丙、辛',
  // 丑月 (小寒~立春)
  '甲-丑': '丁、丙、庚', '乙-丑': '丙', '丙-丑': '壬、甲', '丁-丑': '甲、庚', '戊-丑': '丙、甲', '己-丑': '丙、甲', '庚-丑': '丙、丁、甲', '辛-丑': '丙、壬、戊、己', '壬-丑': '丙、甲', '癸-丑': '丙、丁'
};

// Flatten keys: store as '日干-月支' format
const DIAO_HOU_FLAT = {};
for (const [key, value] of Object.entries(DIAO_HOU)) {
  if (key.includes('-')) {
    DIAO_HOU_FLAT[key] = value;
  } else {
    // 寅月-only keys: append 寅
    DIAO_HOU_FLAT[`${key}-寅`] = value;
  }
}

function deriveClimateNeeds(dayStem, monthBranch) {
  const key = `${dayStem}-${monthBranch}`;
  const raw = DIAO_HOU_FLAT[key] || '';
  if (!raw) return { elements: [], detail: '' };

  const elements = raw.split('、').map(e => e.trim()).filter(Boolean).filter((v, i, a) => a.indexOf(v) === i);

  const seasonMap = { 寅: '初春余寒', 卯: '仲春', 辰: '春末土重', 巳: '初夏火旺', 午: '盛夏炎燥', 未: '夏末土燥', 申: '初秋金旺', 酉: '仲秋金锐', 戌: '秋末土重', 亥: '初冬水寒', 子: '仲冬水冷', 丑: '冬末寒湿' };

  return {
    elements,
    detail: `${seasonMap[monthBranch] || '当令'}，日干${dayStem}调候宜取${elements.join('、') || '中和'}。`
  };
}

function deriveYongJi(dayStrength, energy, pillars) {
  const { dayElement, level } = dayStrength;
  const monthBranch = pillars.month.branch;
  const climate = deriveClimateNeeds(dayStrength.dayStem, monthBranch);

  // 克我（官杀）、我生（食伤）、我克（财星）
  const restrainElement = Object.entries(ELEMENT_RESTRAINT).find(([, target]) => target === dayElement)?.[0] || '';
  const cycleElement = ELEMENT_CYCLE[dayElement] || '';
  const restrainByElement = Object.entries(ELEMENT_RESTRAINT).find(([, target]) => target === restrainElement)?.[0] || '';

  let yongShen, jiShen, xiShen;
  if (level === '偏旺' || level === '中和偏旺') {
    yongShen = [restrainElement, cycleElement, restrainByElement].filter(Boolean);
    jiShen = [dayElement];
  } else {
    const shengElement = Object.entries(ELEMENT_CYCLE).find(([, target]) => target === dayElement)?.[0] || '';
    yongShen = [shengElement, dayElement].filter(Boolean);
    jiShen = [restrainElement];
  }
  xiShen = yongShen.filter((e) => !jiShen.includes(e));

  // 调候追加：气候所需元素纳入喜神
  for (const e of climate.elements || []) {
    if (!yongShen.includes(e) && !jiShen.includes(e)) xiShen = [...new Set([...xiShen, e])];
  }

  return {
    yongShen: [...new Set(yongShen)],
    jiShen: [...new Set(jiShen)],
    xiShen: [...new Set(xiShen)],
    climate,
    summary: `日主${level}，用神取${yongShen.join('、') || '调候'}，忌${jiShen.join('、') || '过旺'}。调候：${climate.detail}`
  };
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

// === 神煞系统 ===
// References: standard 八字神煞 lookup tables

const TIAN_YI_GUI_REN = { 甲: '丑', 戊: '丑', 庚: '丑', 乙: '子', 己: '子', 丙: '亥', 丁: '酉', 壬: '卯', 癸: '巳', 辛: '午' };
const WEN_CHANG = { 甲: '巳', 乙: '午', 丙: '申', 戊: '申', 丁: '酉', 己: '酉', 庚: '亥', 辛: '子', 壬: '寅', 癸: '卯' };
const LU_SHEN = { 甲: '寅', 乙: '卯', 丙: '巳', 戊: '巳', 丁: '午', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const YANG_REN = { 甲: '卯', 乙: '寅', 丙: '午', 戊: '午', 丁: '巳', 己: '巳', 庚: '酉', 辛: '申', 壬: '子', 癸: '亥' };

const TAO_HUA_MAP = { '申子辰': '酉', '寅午戌': '卯', '巳酉丑': '午', '亥卯未': '子' };
const YI_MA_MAP = { '申子辰': '寅', '寅午戌': '申', '巳酉丑': '亥', '亥卯未': '巳' };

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

  // 天乙贵人
  const guiRenBranch = TIAN_YI_GUI_REN[dayStem];
  if (guiRenBranch) {
    const found = pillarBranches.filter(b => b === guiRenBranch);
    if (found.length) result.push({ name: '天乙贵人', branch: guiRenBranch, type: '吉', detail: `日干${dayStem}见${guiRenBranch}，命带贵人星，逢凶化吉，受人提携` });
  }

  // 文昌星
  const wenChangBranch = WEN_CHANG[dayStem];
  if (wenChangBranch && pillarBranches.includes(wenChangBranch)) {
    result.push({ name: '文昌星', branch: wenChangBranch, type: '吉', detail: `日干${dayStem}见${wenChangBranch}，主聪慧好学，文采出众` });
  }

  // 禄神
  const luShenBranch = LU_SHEN[dayStem];
  if (luShenBranch) {
    const found = pillarBranches.filter(b => b === luShenBranch);
    if (found.length) result.push({ name: '禄神', branch: luShenBranch, type: '吉', detail: `日干${dayStem}禄在${luShenBranch}，衣食丰足，福禄自来` });
  }

  // 羊刃
  const yangRenBranch = YANG_REN[dayStem];
  if (yangRenBranch) {
    const found = pillarBranches.filter(b => b === yangRenBranch);
    if (found.length) result.push({ name: '羊刃', branch: yangRenBranch, type: '凶', detail: `日干${dayStem}刃在${yangRenBranch}，个性刚强，需防冲动，宜以印化` });
  }

  // 桃花/咸池 (以年支和日支查)
  const taoHuaGroup = getSanHeGroup(yearBranch);
  const taoHuaBranch = TAO_HUA_MAP[taoHuaGroup];
  if (taoHuaBranch && pillarBranches.includes(taoHuaBranch)) {
    result.push({ name: '桃花', branch: taoHuaBranch, type: '中性', detail: `年支${yearBranch}三合桃花在${taoHuaBranch}，人缘佳，有艺术气质` });
  }

  // 驿马 (以年支和日支查)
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
    nextFlowYears: flowYears.filter((item) => item.year >= currentYear).slice(0, 6)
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

function formatLunarInput(year, month, day) {
  const monthText = month < 0 ? `L${String(Math.abs(month)).padStart(2, '0')}` : String(month).padStart(2, '0');
  return `${year}-${monthText}-${String(day).padStart(2, '0')}`;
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
    } else if (needs.slice(3).includes(element)) {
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

function scorePhonetic(surnameText, givenChars) {
  const tones = givenChars.map((item) => item.tone);
  let score = 52;
  if (tones.length === 1) {
    score += tones[0] === 4 ? 4 : 12;
    if (surnameText.length === 1 && tones[0] === 3) score -= 10;
    return clampInt(score, 0, 24, 94);
  }
  if (tones[0] !== tones[1]) score += 18;
  else score -= 8;
  if (new Set(tones).size === tones.length) score += 6;
  score -= tones.filter((tone) => tone === 4).length * 4;
  if (surnameText.length === 1 && tones[0] === 3) score -= 8;
  else if (surnameText.length === 1) score += 6;
  return clampInt(score, 0, 24, 96);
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
    else if (item.tags.includes('balanced')) score += 8;
    if (item.tags.includes('balanced')) score += 4;
    if (item.meaning.length >= 4) score += 4;
    if (item.source === 'estimated') score -= 12;
  }
  if (new Set(givenChars.map((item) => item.meaning)).size === givenChars.length) score += 4;
  return clampInt(score, 0, 20, 96);
}

function scoreShape(givenStrokes) {
  if (givenStrokes.length === 1) return givenStrokes[0] >= 6 && givenStrokes[0] <= 16 ? 78 : 54;
  const diff = Math.abs(givenStrokes[0] - givenStrokes[1]);
  if (diff <= 2) return 92;
  if (diff <= 5) return 78;
  if (diff <= 8) return 64;
  return 46;
}

function getSurname(text) {
  const existing = SURNAMES.find((item) => item.text === text);
  if (existing) return { ...existing, element: resolveElementForText(text, existing.element) };
  const strokes = kangxiStrokes(text);
  return {
    text,
    strokes,
    element: resolveElementForText(text, estimateElement(strokes))
  };
}

function findOrCreateChar(char) {
  const existing = CHARACTERS.find((item) => item.char === char);
  if (existing) return existing;
  const strokes = kangxiStrokes(char);
  return {
    char,
    strokes,
    element: resolveElementForText(char, estimateElement(strokes)),
    tone: (strokes % 4) + 1,
    gender: 'neutral',
    tags: ['balanced', 'modern'],
    meaning: '字形稳正',
    source: 'estimated'
  };
}

function getZodiacElement(zodiac) {
  if (['虎', '兔'].includes(zodiac)) return '木';
  if (['蛇', '马'].includes(zodiac)) return '火';
  if (['牛', '龙', '羊', '狗'].includes(zodiac)) return '土';
  if (['猴', '鸡'].includes(zodiac)) return '金';
  return '水';
}

function stripSurname(name, surname) {
  const text = String(name || '').trim();
  if (text.startsWith(surname)) return text.slice(surname.length);
  return text;
}

function resolveElementForText(text, fallback) {
  const knownChar = CHARACTERS.find((item) => item.char === text);
  if (knownChar) return knownChar.element;
  const knownSurname = SURNAMES.find((item) => item.text === text);
  if (knownSurname) return knownSurname.element;
  return fallback;
}

function estimateElement(strokes) {
  return ELEMENTS[positiveMod(strokes, ELEMENTS.length)];
}

function kangxiStrokes(text) {
  let total = 0;
  for (const char of String(text || '')) {
    total += STROKES[char] || estimateStrokesRaw(char);
  }
  return total || 8;
}

function estimateStrokesRaw(char) {
  return (char.codePointAt(0) % 17) + 3;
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

function hasBadWord(name) {
  return BAD_WORDS.some((word) => name.includes(word));
}

function getGrade(score) {
  if (score >= 92) return '优选';
  if (score >= 84) return '稳妥';
  if (score >= 74) return '可用';
  return '备选';
}

function buildNote(givenChars, needs, score) {
  const elements = givenChars.map((item) => item.element).join('、');
  return `补${needs.slice(0, 2).join('、')}，名中取${elements}，综合${getGrade(score)}。`;
}

function buildAssessment(givenChars, analysis, breakdown, wuge, sancai, score) {
  const nameElements = givenChars.map((item) => item.element);
  const needs = analysis.needs.slice(0, 2);
  const matchedNeeds = needs.filter((element) => nameElements.includes(element));
  const lucky = countLuckyWuge(wuge);
  const daYunCompatibility = scoreDaYunCompatibility(nameElements, analysis.bazi.fortunes);
  const strengths = [
    buildElementAssessment(matchedNeeds, needs, nameElements),
    buildScoreAssessment('数理', breakdown.strokes, `${lucky.lucky}/${lucky.total} 个五格落在吉数区间`),
    buildScoreAssessment('音律', breakdown.phonetic, buildToneText(givenChars)),
    buildScoreAssessment('字形', breakdown.shape, buildShapeText(givenChars))
  ];
  if (daYunCompatibility.strength) strengths.splice(2, 0, daYunCompatibility.strength);
  const cautions = [
    ...buildCautions(givenChars, matchedNeeds, needs, lucky, breakdown, score)
  ];
  if (daYunCompatibility.caution) cautions.push(daYunCompatibility.caution);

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
  const math = Math.round((breakdown.strokes + breakdown.shape) / 2);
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
  if (tones.length < 2) return `声调为${tones.join('、') || '未定'}，单字名以姓氏衔接为主`;
  return tones[0] === tones[1]
    ? `两字声调同为${tones[0]}声，读感较集中`
    : `两字声调为${tones.join('、')}声，起伏较清楚`;
}

function buildShapeText(givenChars) {
  const strokes = givenChars.map((item) => item.strokes);
  if (strokes.length < 2) return `名中笔画为${strokes.join('、') || '未定'}，结构判断以单字稳定度为主`;
  const diff = Math.abs(strokes[0] - strokes[1]);
  if (diff <= 4) return `两字笔画差${diff}，视觉重心较均衡`;
  if (diff <= 8) return `两字笔画差${diff}，轻重有变化`;
  return `两字笔画差${diff}，视觉轻重偏明显`;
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
  if (breakdown.strokes < 78) return `若继续优化，建议保留寓意和音律，替换笔画数理更稳的同意象字。${daYunNote}`;
  return `整体可进入备选池，最终宜结合读写便利、长辈偏好和实际使用场景取舍。${daYunNote}`;
}

function getAssessmentLevel(score, cautionCount) {
  if (score >= 90 && cautionCount <= 1) return '优先';
  if (score >= 82) return '可选';
  if (score >= 74) return '备选';
  return '谨慎';
}

function buildVerdict(score) {
  if (score >= 86) return '原名整体表现稳，可以保留；替代名主要用于拓宽风格。';
  if (score >= 76) return '原名可用，但在五行、声调或笔画上仍有优化空间。';
  return '原名短板较明显，建议优先参考替代方案。';
}

function buildCompareVerdict(original, targets) {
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

function countLuckyWuge(wuge) {
  const values = Object.values(wuge);
  return {
    lucky: values.filter((value) => LUCKY_WUGE_REMAINDERS.has(value % 81 || 81)).length,
    total: values.length
  };
}

export function numberElement(value) {
  const digit = value % 10;
  if (digit === 1 || digit === 2) return '木';
  if (digit === 3 || digit === 4) return '火';
  if (digit === 5 || digit === 6) return '土';
  if (digit === 7 || digit === 8) return '金';
  return '水';
}

function clampInt(value, fallback, min, max) {
  const number = Number.parseInt(value, 10);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(min, Math.min(max, number));
}

function positiveMod(value, divisor) {
  return ((value % divisor) + divisor) % divisor;
}
