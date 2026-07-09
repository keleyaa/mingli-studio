import { LunarUtil } from 'lunar-javascript';
import { BRANCH_ELEMENTS, STEM_ELEMENTS } from '../constants.js';
import { getLunar } from './pillars.js';

export function calcFortunes(date, hour, gender) {
  const lunar = getLunar(date, hour);
  const eightChar = lunar.getEightChar();
  const profiles = gender === 'male'
    ? [buildFortuneProfile(eightChar, 1, '男命')]
    : gender === 'female'
      ? [buildFortuneProfile(eightChar, 0, '女命')]
      : [buildFortuneProfile(eightChar, 1, '男命参考'), buildFortuneProfile(eightChar, 0, '女命参考')];
  return { mode: gender === 'neutral' ? 'dual' : 'single', currentYear: new Date().getFullYear(), profiles };
}

function buildFortuneProfile(eightChar, genderValue, label) {
  const yun = eightChar.getYun(genderValue, 1);
  const startSolar = yun.getStartSolar();
  const daYun = yun.getDaYun()
    .filter(item => item.getGanZhi())
    .slice(0, 6)
    .map(item => ({
      index: item.getIndex(),
      ...decorateGanZhi(item.getGanZhi()),
      startAge: item.getStartAge(),
      endAge: item.getEndAge(),
      startYear: item.getStartYear(),
      endYear: item.getEndYear(),
      flowYears: item.getLiuNian().slice(0, 10).map(year => ({
        year: year.getYear(), age: year.getAge(), ...decorateGanZhi(year.getGanZhi())
      }))
    }));
  const flowYears = daYun.flatMap(item => item.flowYears)
    .filter((item, i, arr) => arr.findIndex(o => o.year === item.year) === i);
  const currentYear = new Date().getFullYear();
  return {
    label,
    forward: yun.isForward(),
    startAgeText: `${yun.getStartYear()}岁${yun.getStartMonth()}个月${yun.getStartDay()}天`,
    startAt: startSolar.toYmdHms(),
    daYun,
    currentFlow: flowYears.find(item => item.year === currentYear) || null,
    nextFlowYears: flowYears.filter(item => item.year >= currentYear).slice(0, 6),
    tenYearForecast: flowYears.filter(item => item.year >= currentYear).slice(0, 10)
  };
}

function decorateGanZhi(ganZhi) {
  const stem = ganZhi[0] || '';
  const branch = ganZhi[1] || '';
  return {
    ganZhi, stem, branch,
    stemElement: STEM_ELEMENTS[stem] || '',
    branchElement: BRANCH_ELEMENTS[branch] || '',
    naYin: LunarUtil.NAYIN[ganZhi] || ''
  };
}
