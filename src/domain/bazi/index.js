import { calcExtendedShenSha, calcBranchInteractions, calcTwelveStages } from '../shensha.js';
import { PILLAR_LABELS } from '../constants.js';
import {
  calcPillars, calcThreePillars, calcStablePillarsForUnknownTime, calcSolarTermContext, countBaziElements, formatLunarDateLabel,
  getLunar, labelToKey, parseLunarInput, calcTrueSolarHour, branchByHour, getZodiacByBranch,
  formatLocalDate, shiftLocalDate
} from './pillars.js';
import { buildEnergy, rankElementNeeds, analyzeDayStrength } from './energy.js';
import { determinePattern, evaluatePatternQuality } from './pattern.js';
import { deriveYongJi } from './yongji.js';
import { calcFortunes } from './fortune.js';
import { calcShenSha } from './shensha-core.js';
import { normalizeProfile } from '../profile.js';
import { validateProfileForAnalysis } from '../input-boundaries.js';

export { calcPillars, calcThreePillars };

const UNRESOLVED_ZI_HOUR_ERROR = '当前输入为子时 23:00-00:59，或真太阳时校正后落入该时段；日界规则尚未取证，已停止排盘、评分和候选生成。';

function hasUnresolvedZiHourBoundary(input, effectiveHour) {
  return input.birthHour === 23 || (
    input.useTrueSolarTime &&
    Number.isFinite(effectiveHour) &&
    effectiveHour >= 23 &&
    effectiveHour < 24
  );
}

export function calcBaziAnalysis(rawInput = {}) {
  const input = normalizeProfile(rawInput);
  const validation = validateProfileForAnalysis(input);
  if (validation?.status === 'blocked') return blockedAnalysis(input, validation.message);

  const lunarInput = parseLunarInput(input.birthDate);
  if (lunarInput.year < 1900 || lunarInput.year > 2100) {
    return blockedAnalysis(input, '出生日期不可用，请输入 1900–2100 年之间的农历日期');
  }

  if (validation?.status === 'partial') {
    return partialAnalysis(input, lunarInput, validation.message);
  }

  try {
    const date = lunarInput.solarDate;
    const trueSolar = input.useTrueSolarTime
      ? calcTrueSolarHour(date, input.birthHour, input.birthLongitude)
      : { hour: null, dayOffset: null };
    const trueSolarHour = trueSolar.hour;
    // Only let true-solar-time roll the calendar day over when it's actually in effect;
    // in standard-time mode the day-offset is irrelevant to the chart.
    const dayOffset = input.useTrueSolarTime ? trueSolar.dayOffset : null;
    const effectiveHour = input.useTrueSolarTime ? trueSolarHour : input.birthHour;
    if (hasUnresolvedZiHourBoundary(input, effectiveHour)) {
      return blockedAnalysis(input, UNRESOLVED_ZI_HOUR_ERROR);
    }
    const effectiveDate = shiftLocalDate(date, dayOffset ?? 0);
    const pillars = calcPillars(effectiveDate, effectiveHour);
    const solarTerms = calcSolarTermContext(effectiveDate, effectiveHour);
    const seasonElement = pillars.month.branchElement;
    const dayElement = pillars.day.stemElement;
    const hourElement = pillars.hour.branchElement;
    const zodiac = getZodiacByBranch(pillars.year.branch);
    // pattern must be determined before energy (合化 correction depends on pattern type)
    const pattern = determinePattern(pillars);
    evaluatePatternQuality(pattern, pillars);
    const energy = buildEnergy(seasonElement, dayElement, hourElement, zodiac, pillars, pattern);
    const needs = rankElementNeeds(energy);
    const elementStats = countBaziElements(pillars);
    const fortunes = calcFortunes(effectiveDate, effectiveHour, input.gender);
    const shenSha = calcShenSha(pillars);
    const extendedShenSha = calcExtendedShenSha(pillars);
    const branchInteractions = calcBranchInteractions(pillars);
    const twelveStages = calcTwelveStages(pillars);
    const dayStrength = analyzeDayStrength(pillars);
    const yongJi = deriveYongJi(dayStrength, energy, pattern, pillars);
    const lunar = getLunar(effectiveDate, effectiveHour);
    const lunarDateLabel = formatLunarDateLabel(lunar);

    return {
      status: 'complete',
      candidateGenerationAllowed: true,
      input,
      bazi: {
        year: effectiveDate.getFullYear(), month: effectiveDate.getMonth() + 1, day: effectiveDate.getDate(),
        solarDateLabel: formatLocalDate(effectiveDate),
        lunarDateLabel,
        hour: input.birthHour,
        useTrueSolarTime: input.useTrueSolarTime,
        timeModeLabel: input.useTrueSolarTime ? '真太阳时' : '标准时',
        trueSolarHour, effectiveHour, trueSolarDayOffset: dayOffset,
        inputHourBranch: branchByHour(input.birthHour),
        zodiac,
        hourBranch: pillars.hour.branch,
        seasonElement, dayElement, hourElement,
        pillars, solarTerms,
        dayMaster: `${pillars.day.stem}${pillars.day.stemElement}`,
        dayStem: pillars.day.stem,
        baziText: PILLAR_LABELS.map(label => `${label}${pillars[labelToKey(label)].text}`).join(' · '),
        elementStats, fortunes, dayStrength, pattern,
        shenSha, extendedShenSha, branchInteractions, twelveStages,
        calculationNote: `年柱以立春换年，月柱以节气换月；当前按${input.useTrueSolarTime ? '真太阳时' : '标准时'}排盘，处于${solarTerms.prevJie.name}后、${solarTerms.nextJie.name}前。`
      },
      energy, needs, yongJi,
      summary: `${lunarDateLabel} ${pillars.hour.branch}时，日主为${pillars.day.stem}${dayElement}，${pattern.pattern}，日主${dayStrength.level}，局势偏向${seasonElement}。`
    };
  } catch (e) {
    return blockedAnalysis(input, '排盘计算出错：' + (e.message || '未知错误'));
  }
}

function partialAnalysis(input, lunarInput, limitation) {
  const date = lunarInput.solarDate;
  const lunar = getLunar(date, 12);
  const stable = input.useTrueSolarTime
    ? { pillars: {}, unavailablePillars: ['year', 'month', 'day'] }
    : calcStablePillarsForUnknownTime(date);
  const unavailablePillars = [...stable.unavailablePillars, 'hour'];
  const pillars = {
    year: stable.pillars.year || null,
    month: stable.pillars.month || null,
    day: stable.pillars.day || null,
    hour: null
  };
  const confirmedPillarCount = ['year', 'month', 'day'].filter(key => pillars[key]).length;
  const uncertainty = input.useTrueSolarTime
    ? '真太阳时无法在出生时刻未知时换算，年、月、日柱均不显示。'
    : unavailablePillars.length > 1
      ? `当日存在时刻相关边界，${unavailablePillars.filter(key => key !== 'hour').map(key => ({ year: '年柱', month: '月柱', day: '日柱' }[key])).join('、')}不显示。`
      : '';

  return {
    status: 'partial',
    candidateGenerationAllowed: false,
    limitation,
    input,
    bazi: {
      pillarMode: confirmedPillarCount === 3 ? 'three' : 'limited',
      hourPillar: 'unavailable',
      year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate(),
      solarDateLabel: formatLocalDate(date),
      lunarDateLabel: formatLunarDateLabel(lunar),
      hour: null,
      useTrueSolarTime: input.useTrueSolarTime,
      timeModeLabel: '出生时刻未知',
      trueSolarHour: null,
      effectiveHour: null,
      trueSolarDayOffset: null,
      inputHourBranch: null,
      hourBranch: null,
      hourElement: null,
      zodiac: pillars.year ? getZodiacByBranch(pillars.year.branch) : null,
      pillars,
      unavailablePillars,
      solarTerms: null,
      calculationNote: `出生时刻未知，仅显示全天计算结果一致的柱；${uncertainty}不计算真太阳时、时柱、喜忌、神煞、大运或候选推荐。`
    },
    energy: null,
    needs: [],
    yongJi: null,
    summary: '出生时刻未知，当前结果仅保留可确认的柱。'
  };
}

function blockedAnalysis(input, error) {
  return {
    status: 'blocked',
    candidateGenerationAllowed: false,
    error,
    input,
    bazi: null,
    energy: null,
    needs: [],
    yongJi: null,
    summary: '输入信息不可用于排盘。'
  };
}
