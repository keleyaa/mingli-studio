import { Lunar, LunarUtil, Solar } from 'lunar-javascript';
import {
  BRANCHES, BRANCH_ELEMENTS, ELEMENT_CYCLE, ELEMENT_RESTRAINT, HIDDEN_STEMS,
  STEMS, STEM_ELEMENTS, STEM_YINYANG, ZODIACS, positiveMod
} from '../constants.js';
import { ELEMENTS } from '../naming-metadata.js';

export function getLunar(date, hour) {
  // hour may be a float (true solar hour, e.g. 8.73) — split into hours + minutes
  const h = Number(hour) || 0;
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60);
  return Solar.fromYmdHms(date.getFullYear(), date.getMonth() + 1, date.getDate(), hh, mm, 0).getLunar();
}

export function formatLunarDateLabel(lunar) {
  return `${lunar.getYearInGanZhiExact()}年${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`;
}

export function parseLunarInput(value) {
  const text = String(value || '').trim().toUpperCase();
  const match = text.match(/^(\d{4})-(L?\d{2})-(\d{2})$/);
  if (!match) throw new RangeError('出生日期格式无效，请重新选择农历日期。');
  const year = Number(match[1]);
  const monthToken = match[2];
  const day = Number(match[3]);
  const monthRaw = Number(monthToken.replace('L', ''));
  const month = monthToken.startsWith('L') ? -monthRaw : monthRaw;
  if (!Number.isInteger(monthRaw) || monthRaw < 1 || monthRaw > 12) throw new RangeError('农历月份无效，请重新选择。');
  if (!Number.isInteger(day) || day < 1 || day > 30) throw new RangeError('农历日期无效，请重新选择。');
  let lunar;
  try { lunar = Lunar.fromYmd(year, month, day); } catch { throw new RangeError('农历日期不存在，请重新选择。'); }
  return { year, month, day, lunar, solarDate: parseLocalDate(lunar.getSolar().toYmd()) };
}

export function parseLocalDate(value) {
  const text = String(value || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) throw new RangeError('出生日期格式无效，请重新选择。');
  const [year, month, day] = text.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day)
    throw new RangeError('出生日期不存在，请重新选择。');
  return date;
}

export function formatLocalDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function shiftLocalDate(date, days) {
  if (!days) return date;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

// Returns the true-solar-time-corrected hour (0-24) plus the calendar-day
// offset (-1, 0, +1, ...) that the correction rolls the clock across, so
// callers can shift the date used for pillars/solar-terms/fortunes/labels
// consistently instead of silently wrapping past midnight.
export function calcTrueSolarHour(date, clockHour, longitude) {
  const meanSolarMinutes = Number(clockHour) * 60 + (longitude - 120) * 4;
  const eot = approxEquationOfTime(date);
  const totalMinutes = meanSolarMinutes + eot;
  const dayOffset = Math.floor(totalMinutes / 1440);
  const hour = (totalMinutes - dayOffset * 1440) / 60;
  return { hour, dayOffset };
}

function approxEquationOfTime(date) {
  const dayOfYear = Math.floor((date - new Date(date.getFullYear(), 0, 0)) / 86400000);
  const B = (360 / 365) * (dayOfYear - 81) * (Math.PI / 180);
  return 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
}

export function branchByHour(hour) {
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

export function getZodiacByBranch(branch) {
  return ZODIACS[positiveMod(BRANCHES.indexOf(branch), 12)] || ZODIACS[0];
}

export function calcTenGod(dayStem, targetStem) {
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


function makePillar(label, ganZhi, dayStem) {
  const stem = ganZhi[0];
  const branch = ganZhi[1];
  const stemIndex = STEMS.indexOf(stem);
  const branchIndex = BRANCHES.indexOf(branch);
  const [kong1, kong2] = calcXunKong(stemIndex, branchIndex);
  return {
    label, stem, branch, text: ganZhi, stemIndex, branchIndex,
    stemElement: STEM_ELEMENTS[stem],
    branchElement: BRANCH_ELEMENTS[branch],
    naYin: LunarUtil.NAYIN[ganZhi] || '',
    xunKong: [BRANCHES[kong1], BRANCHES[kong2]],
    hiddenStems: HIDDEN_STEMS[branch].map(hidden => ({
      stem: hidden,
      element: STEM_ELEMENTS[hidden],
      tenGod: dayStem ? calcTenGod(dayStem, hidden) : ''
    })),
    tenGod: ''
  };
}

function calcXunKong(stemIndex, branchIndex) {
  const base = positiveMod(branchIndex - stemIndex, 12);
  return [positiveMod(base + 10, 12), positiveMod(base + 11, 12)];
}

export function calcPillars(date, hour) {
  const lunar = getLunar(date, hour);
  return annotatePillars(rawPillars(lunar, branchByHour(hour)));
}

export function calcThreePillars(date) {
  return calcStablePillarsForUnknownTime(date).pillars;
}

export function calcStablePillarsForUnknownTime(date) {
  const start = rawPillars(Solar.fromYmdHms(date.getFullYear(), date.getMonth() + 1, date.getDate(), 0, 0, 0).getLunar());
  const end = rawPillars(Solar.fromYmdHms(date.getFullYear(), date.getMonth() + 1, date.getDate(), 23, 59, 59).getLunar());
  const raw = {};
  const unavailablePillars = [];

  for (const key of ['year', 'month', 'day']) {
    if (start[key].text === end[key].text) raw[key] = start[key];
    else unavailablePillars.push(key);
  }

  return { pillars: annotatePillars(raw), unavailablePillars };
}

function rawPillars(lunar, hourBranch = null) {
  const raw = {
    year: makePillar('年柱', lunar.getYearInGanZhiExact()),
    month: makePillar('月柱', lunar.getMonthInGanZhiExact()),
    day: makePillar('日柱', lunar.getDayInGanZhi())
  };
  if (hourBranch) raw.hour = makePillar('时柱', lunar.getTimeInGanZhi(hourBranch));
  return raw;
}

function annotatePillars(raw) {
  const dayStem = raw.day?.stem;
  // Annotate ten gods relative to day stem
  for (const pillar of Object.values(raw)) {
    pillar.tenGod = dayStem ? calcTenGod(dayStem, pillar.stem) : '';
    for (const h of pillar.hiddenStems) {
      h.tenGod = dayStem ? calcTenGod(dayStem, h.stem) : '';
    }
  }
  return raw;
}

export function countBaziElements(pillars) {
  const counts = Object.fromEntries(ELEMENTS.map(el => [el, 0]));
  for (const p of Object.values(pillars)) {
    counts[p.stemElement] += 1;
    counts[p.branchElement] += 1;
    for (const h of p.hiddenStems) counts[h.element] += 0.5;
  }
  return counts;
}

export function labelToKey(label) {
  return { 年柱: 'year', 月柱: 'month', 日柱: 'day', 时柱: 'hour' }[label];
}

export function calcSolarTermContext(date, hour) {
  const lunar = getLunar(date, hour);
  const info = term => ({ name: term.getName(), at: term.getSolar().toYmdHms() });
  return {
    current: lunar.getJieQi() || '',
    prevJie: info(lunar.getPrevJie()),
    nextJie: info(lunar.getNextJie()),
    prevQi: info(lunar.getPrevQi()),
    nextQi: info(lunar.getNextQi())
  };
}
