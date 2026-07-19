import { calcExtendedShenSha, calcBranchInteractions, calcTwelveStages } from '../shensha.js';
import { PILLAR_LABELS } from '../constants.js';
import {
  calcPillars, calcSolarTermContext, countBaziElements, formatLunarDateLabel,
  getLunar, labelToKey, parseLunarInput, calcTrueSolarHour, branchByHour, getZodiacByBranch,
  formatLocalDate, shiftLocalDate
} from './pillars.js';
import { buildEnergy, rankElementNeeds, analyzeDayStrength } from './energy.js';
import { determinePattern, evaluatePatternQuality } from './pattern.js';
import { deriveYongJi } from './yongji.js';
import { calcFortunes } from './fortune.js';
import { calcShenSha } from './shensha-core.js';

export { calcPillars };

export function calcBaziAnalysis(normalizedInput) {
  const input = normalizedInput;
  const lunarInput = parseLunarInput(input.birthDate);
  if (lunarInput.year < 1900 || lunarInput.year > 2100) {
    return { error: '出生日期不可用，请输入 1900–2100 年之间的农历日期', input, bazi: null, energy: null, needs: [], yongJi: null, summary: '日期无效，无法排盘。' };
  }
  try {
    const date = lunarInput.solarDate;
    const trueSolar = calcTrueSolarHour(date, input.birthHour, input.birthLongitude);
    const trueSolarHour = trueSolar.hour;
    // Only let true-solar-time roll the calendar day over when it's actually in effect;
    // in standard-time mode the day-offset is irrelevant to the chart.
    const dayOffset = input.useTrueSolarTime ? trueSolar.dayOffset : 0;
    const effectiveHour = input.useTrueSolarTime ? trueSolarHour : input.birthHour;
    const effectiveDate = shiftLocalDate(date, dayOffset);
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
    return { error: '排盘计算出错：' + (e.message || '未知错误'), input, bazi: null, energy: null, needs: [], yongJi: null, summary: '排盘失败，请检查输入信息。' };
  }
}
