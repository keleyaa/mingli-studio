import { LU_SHEN, TAO_HUA_MAP, TIAN_YI_GUI_REN, WEN_CHANG, YANG_REN, YI_MA_MAP, BRANCHES } from '../constants.js';

function getSanHeGroup(branch) {
  if (['申','子','辰'].includes(branch)) return '申子辰';
  if (['寅','午','戌'].includes(branch)) return '寅午戌';
  if (['巳','酉','丑'].includes(branch)) return '巳酉丑';
  return '亥卯未';
}

export function calcShenSha(pillars) {
  const yearBranch = pillars.year.branch;
  const dayStem = pillars.day.stem;
  const pillarBranches = Object.values(pillars).map(p => p.branch);
  const result = [];

  const guiRenBranch = TIAN_YI_GUI_REN[dayStem];
  if (guiRenBranch && pillarBranches.includes(guiRenBranch))
    result.push({ name: '天乙贵人', branch: guiRenBranch, type: '吉', detail: `日干${dayStem}见${guiRenBranch}，命带贵人星，逢凶化吉，受人提携` });

  const wenChangBranch = WEN_CHANG[dayStem];
  if (wenChangBranch && pillarBranches.includes(wenChangBranch))
    result.push({ name: '文昌星', branch: wenChangBranch, type: '吉', detail: `日干${dayStem}见${wenChangBranch}，主聪慧好学，文采出众` });

  const luShenBranch = LU_SHEN[dayStem];
  if (luShenBranch && pillarBranches.includes(luShenBranch))
    result.push({ name: '禄神', branch: luShenBranch, type: '吉', detail: `日干${dayStem}禄在${luShenBranch}，衣食丰足，福禄自来` });

  const yangRenBranch = YANG_REN[dayStem];
  if (yangRenBranch && pillarBranches.includes(yangRenBranch))
    result.push({ name: '羊刃', branch: yangRenBranch, type: '凶', detail: `日干${dayStem}刃在${yangRenBranch}，个性刚强，需防冲动，宜以印化` });

  const sanHeGroup = getSanHeGroup(yearBranch);
  const taoHuaBranch = TAO_HUA_MAP[sanHeGroup];
  if (taoHuaBranch && pillarBranches.includes(taoHuaBranch))
    result.push({ name: '桃花', branch: taoHuaBranch, type: '中性', detail: `年支${yearBranch}三合桃花在${taoHuaBranch}，人缘佳，有艺术气质` });

  const yiMaBranch = YI_MA_MAP[sanHeGroup];
  if (yiMaBranch && pillarBranches.includes(yiMaBranch))
    result.push({ name: '驿马', branch: yiMaBranch, type: '中性', detail: `年支${yearBranch}三合驿马在${yiMaBranch}，主奔波变动，利于外出发展` });

  return result;
}
