import { BAD_WORDS, CHARACTERS, ELEMENTS, SURNAMES, STYLE_LABELS } from './data.js';

const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const ZODIACS = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];
const LUCKY_WUGE_REMAINDERS = new Set([1, 3, 5, 6, 7, 8, 11, 13, 15, 16, 18, 21, 23, 24, 25, 29, 31, 32, 33, 35, 37, 39, 41, 45, 47, 48]);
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
const MONTH_BRANCH_BY_GREGORIAN_MONTH = [null, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0];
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

export function normalizeProfile(input = {}) {
  const today = new Date().toISOString().slice(0, 10);
  const surname = String(input.surname || '李').trim().slice(0, 2) || '李';
  return {
    surname,
    gender: ['male', 'female', 'neutral'].includes(input.gender) ? input.gender : 'neutral',
    birthDate: input.birthDate || today,
    birthHour: Number.isFinite(Number(input.birthHour)) ? Number(input.birthHour) : 9,
    style: STYLE_LABELS[input.style] ? input.style : 'balanced',
    generationChar: String(input.generationChar || '').trim().slice(0, 1),
    count: clampInt(input.count, 20, 10, 80),
    originalName: String(input.originalName || '').trim()
  };
}

export function analyzeProfile(rawInput = {}) {
  const input = normalizeProfile(rawInput);
  const date = parseLocalDate(input.birthDate);
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const pillars = calcPillars(date, input.birthHour);
  const seasonElement = getSeasonElement(month);
  const dayElement = pillars.day.stemElement;
  const hourElement = pillars.hour.branchElement;
  const zodiac = ZODIACS[(year - 4) % 12];
  const energy = buildEnergy(seasonElement, dayElement, hourElement, zodiac, pillars);
  const needs = rankElementNeeds(energy);
  const elementStats = countBaziElements(pillars);

  return {
    input,
    bazi: {
      year,
      month,
      day,
      hour: input.birthHour,
      zodiac,
      hourBranch: pillars.hour.branch,
      seasonElement,
      dayElement,
      hourElement,
      pillars,
      dayMaster: `${pillars.day.stem}${pillars.day.stemElement}`,
      dayStem: pillars.day.stem,
      baziText: PILLAR_LABELS.map((label) => `${label}${pillars[labelToKey(label)].text}`).join(' · '),
      elementStats,
      calculationNote: '当前为公历简算四柱：年/月柱未按精确节气换界，适合命名筛选参考。'
    },
    energy,
    needs,
    summary: `${year}年${month}月${day}日 ${pillars.hour.branch}时，日主为${pillars.day.stem}${dayElement}，局势偏向${seasonElement}。`
  };
}

export function generateNames(rawInput = {}) {
  const analysis = analyzeProfile(rawInput);
  const { input } = analysis;
  const surname = getSurname(input.surname);
  const chars = getCandidateChars(input);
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
    names: scored.slice(0, input.count)
  };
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
  const breakdown = {
    element: scoreElement(elements, analysis.needs),
    phonetic: scorePhonetic(surname.text, givenChars),
    strokes: scoreWuge(wuge),
    meaning: scoreMeaning(givenChars, analysis.input.style),
    shape: scoreShape(strokes.given)
  };
  const score = Math.round(
    breakdown.element * 0.3 +
      breakdown.phonetic * 0.2 +
      breakdown.strokes * 0.2 +
      breakdown.meaning * 0.2 +
      breakdown.shape * 0.1
  );

  return {
    fullName,
    surname: surname.text,
    givenName,
    score,
    grade: getGrade(score),
    elements,
    strokes,
    wuge,
    sancai,
    wugeLucky: countLuckyWuge(wuge),
    breakdown,
    assessment: buildAssessment(givenChars, analysis, breakdown, wuge, sancai, score),
    estimatedChars: givenChars.filter((item) => item.source === 'estimated').map((item) => item.char),
    meaning: givenChars.map((item) => `${item.char}：${item.meaning}`).join('；'),
    note: buildNote(givenChars, analysis.needs, score)
  };
}

export function calcWuge(surnameStrokes, givenStrokes) {
  const first = givenStrokes[0] || 1;
  const second = givenStrokes[1] || 1;
  return {
    tiange: surnameStrokes + 1,
    renge: surnameStrokes + first,
    dige: first + second,
    waige: second + 1,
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

export function calcPillars(date, hour) {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const yearIndex = positiveMod(year - 4, 60);
  const monthBranchIndex = MONTH_BRANCH_BY_GREGORIAN_MONTH[month];
  const yearStemIndex = yearIndex % 10;
  const monthFirstStemByYearStem = [2, 4, 6, 8, 0, 2, 4, 6, 8, 0];
  const monthStemIndex = (monthFirstStemByYearStem[yearStemIndex] + positiveMod(monthBranchIndex - 2, 12)) % 10;
  const dayIndex = positiveMod(daysBetween(date, new Date(1984, 1, 2)), 60);
  const hourBranchIndex = Math.floor(((hour + 1) % 24) / 2);
  const hourFirstStemByDayStem = [0, 2, 4, 6, 8, 0, 2, 4, 6, 8];
  const hourStemIndex = (hourFirstStemByDayStem[dayIndex % 10] + hourBranchIndex) % 10;
  const raw = {
    year: makePillar('年柱', yearIndex % 10, yearIndex % 12),
    month: makePillar('月柱', monthStemIndex, monthBranchIndex),
    day: makePillar('日柱', dayIndex % 10, dayIndex % 12),
    hour: makePillar('时柱', hourStemIndex, hourBranchIndex)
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

function getSeasonElement(month) {
  if ([2, 3, 4].includes(month)) return '木';
  if ([5, 6, 7].includes(month)) return '火';
  if ([8, 9].includes(month)) return '金';
  if ([10, 11, 12].includes(month)) return '水';
  return '土';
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

function makePillar(label, stemIndex, branchIndex) {
  const stem = STEMS[positiveMod(stemIndex, 10)];
  const branch = BRANCHES[positiveMod(branchIndex, 12)];
  return {
    label,
    stem,
    branch,
    text: `${stem}${branch}`,
    stemElement: STEM_ELEMENTS[stem],
    branchElement: BRANCH_ELEMENTS[branch],
    hiddenStems: HIDDEN_STEMS[branch].map((hidden) => ({
      stem: hidden,
      element: STEM_ELEMENTS[hidden]
    }))
  };
}

function countBaziElements(pillars) {
  const counts = Object.fromEntries(ELEMENTS.map((element) => [element, 0]));
  for (const pillar of Object.values(pillars)) {
    counts[pillar.stemElement] += 1;
    counts[pillar.branchElement] += 1;
  }
  return counts;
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

function daysBetween(date, reference) {
  const currentUtc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const referenceUtc = Date.UTC(reference.getFullYear(), reference.getMonth(), reference.getDate());
  return Math.floor((currentUtc - referenceUtc) / 86400000);
}

function labelToKey(label) {
  return { 年柱: 'year', 月柱: 'month', 日柱: 'day', 时柱: 'hour' }[label];
}

function scoreElement(elements, needs) {
  const primary = needs[0];
  const secondary = needs[1];
  let score = 58;
  for (const element of elements) {
    if (element === primary) score += 20;
    if (element === secondary) score += 12;
    if (element === ELEMENT_CYCLE[primary]) score += 5;
  }
  if (new Set(elements).size > 1) score += 6;
  return clampInt(score, 0, 40, 100);
}

function scorePhonetic(surnameText, givenChars) {
  const tones = givenChars.map((item) => item.tone);
  let score = 78;
  if (tones.length === 2 && tones[0] !== tones[1]) score += 10;
  if (tones.every((tone) => tone !== 4)) score += 4;
  if (surnameText.length === 1 && tones[0] !== 3) score += 4;
  return Math.min(score, 100);
}

function scoreWuge(wuge) {
  return Math.min(100, 52 + countLuckyWuge(wuge).lucky * 10);
}

function scoreMeaning(givenChars, style) {
  let score = 72;
  for (const item of givenChars) {
    if (item.tags.includes(style)) score += 10;
    if (item.tags.includes('balanced')) score += 4;
    if (item.meaning.length >= 4) score += 2;
  }
  return Math.min(score, 100);
}

function scoreShape(givenStrokes) {
  if (givenStrokes.length === 1) return givenStrokes[0] >= 6 && givenStrokes[0] <= 16 ? 86 : 72;
  const diff = Math.abs(givenStrokes[0] - givenStrokes[1]);
  if (diff <= 4) return 92;
  if (diff <= 8) return 82;
  return 68;
}

function getSurname(text) {
  return SURNAMES.find((item) => item.text === text) || {
    text,
    strokes: estimateStrokes(text),
    element: ELEMENTS[estimateStrokes(text) % ELEMENTS.length]
  };
}

function findOrCreateChar(char) {
  return CHARACTERS.find((item) => item.char === char) || {
    char,
    strokes: estimateStrokes(char),
    element: ELEMENTS[estimateStrokes(char) % ELEMENTS.length],
    tone: (estimateStrokes(char) % 4) + 1,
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

function estimateStrokes(text) {
  return [...String(text || '')].reduce((sum, char) => sum + ((char.codePointAt(0) % 17) + 3), 0) || 8;
}

function parseLocalDate(value) {
  const [year, month, day] = String(value).split('-').map(Number);
  if (!year || !month || !day) return new Date();
  return new Date(year, month - 1, day);
}

function hasBadWord(name) {
  return BAD_WORDS.some((word) => name.includes(word));
}

function getGrade(score) {
  if (score >= 90) return '优选';
  if (score >= 82) return '稳妥';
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
  const strengths = [
    buildElementAssessment(matchedNeeds, needs, nameElements),
    buildScoreAssessment('数理', breakdown.strokes, `${lucky.lucky}/${lucky.total} 个五格落在吉数区间`),
    buildScoreAssessment('音律', breakdown.phonetic, buildToneText(givenChars)),
    buildScoreAssessment('字形', breakdown.shape, buildShapeText(givenChars))
  ];
  const cautions = [
    ...buildCautions(givenChars, matchedNeeds, needs, lucky, breakdown, score)
  ];

  return {
    level: getAssessmentLevel(score, cautions.length),
    focus: matchedNeeds.length
      ? `命局优先补${needs.join('、')}，名中已取${matchedNeeds.join('、')}。`
      : `命局优先补${needs.join('、')}，名中补益不够直接。`,
    strengths,
    cautions,
    advice: buildAdvice(score, matchedNeeds, needs, breakdown, sancai)
  };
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
  if (estimated.length) cautions.push(`含${estimated.join('、')}等估算字，笔画与五行建议人工复核。`);
  if (!matchedNeeds.length) cautions.push(`未直接补到优先所需${needs.join('、')}，命局贴合度偏保守。`);
  if (lucky.lucky < 3) cautions.push('五格吉数不足三项，数理层面不宜作为优先选择。');
  if (breakdown.phonetic < 78) cautions.push('音律分偏低，需留意连读是否顺口。');
  if (breakdown.shape < 78) cautions.push('字形轻重差较明显，书写视觉需再确认。');
  if (score < 74) cautions.push('综合分偏低，更适合作为参考而非首选。');
  return cautions;
}

function buildAdvice(score, matchedNeeds, needs, breakdown, sancai) {
  if (score >= 90 && matchedNeeds.length >= 1) return `可作为优先方案，后续重点复核读音、家族偏好与证件用字便利性。`;
  if (breakdown.element < 78) return `若继续优化，建议优先补${needs.join('、')}，再兼顾三才${sancai.text}的协调度。`;
  if (breakdown.strokes < 78) return `若继续优化，建议保留寓意和音律，替换笔画数理更稳的同意象字。`;
  return `整体可进入备选池，最终宜结合读写便利、长辈偏好和实际使用场景取舍。`;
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

function numberElement(value) {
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
