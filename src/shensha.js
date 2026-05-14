// Extended shensha (神煞) system + 冲刑害合 + 十二长生
// References: standard 八字 shensha lookup tables
import { BRANCHES, STEMS, ELEMENT_CYCLE, ELEMENT_RESTRAINT, STEM_ELEMENTS } from './constants.js';

// ===== 冲刑害合 =====

// 天干五合
const STEM_COMBINE = { 甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙', 丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊' };
const STEM_COMBINE_ELEMENT = { 甲: '土', 己: '土', 乙: '金', 庚: '金', 丙: '水', 辛: '水', 丁: '木', 壬: '木', 戊: '火', 癸: '火' };

// 地支六合
const BRANCH_COMBINE = { 子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯', 辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午' };
const BRANCH_COMBINE_ELEMENT = { 子丑: '土', 寅亥: '木', 卯戌: '火', 辰酉: '金', 巳申: '水', 午未: '火' };

// 地支三合 (以长生支为key)
const TRIPLE_COMBINE = { 申: ['申', '子', '辰'], 亥: ['亥', '卯', '未'], 寅: ['寅', '午', '戌'], 巳: ['巳', '酉', '丑'] };
const TRIPLE_ELEMENT = { 申: '水', 亥: '木', 寅: '火', 巳: '金' };

// 地支六冲
const BRANCH_CLASH = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };

// 地支相刑
const BRANCH_PUNISH = [
  ['子', '卯'],  // 无礼之刑
  ['寅', '巳', '申'],  // 恃势之刑
  ['丑', '戌', '未'],  // 无恩之刑
  ['辰', '午', '酉', '亥']  // 自刑
];

// 地支相害
const BRANCH_HARM = { 子: '未', 未: '子', 丑: '午', 午: '丑', 寅: '巳', 巳: '寅', 卯: '辰', 辰: '卯', 申: '亥', 亥: '申', 酉: '戌', 戌: '酉' };

// ===== 十二长生 =====
// Key: 天干, Value: [长生, 沐浴, 冠带, 临官, 帝旺, 衰, 病, 死, 墓, 绝, 胎, 养]
const TWELVE_STAGES = {
  甲: ['亥', '子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌'],
  乙: ['午', '巳', '辰', '卯', '寅', '丑', '子', '亥', '戌', '酉', '申', '未'],
  丙: ['寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑'],
  丁: ['酉', '申', '未', '午', '巳', '辰', '卯', '寅', '丑', '子', '亥', '戌'],
  戊: ['寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑'],
  己: ['酉', '申', '未', '午', '巳', '辰', '卯', '寅', '丑', '子', '亥', '戌'],
  庚: ['巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑', '寅', '卯', '辰'],
  辛: ['子', '亥', '戌', '酉', '申', '未', '午', '巳', '辰', '卯', '寅', '丑'],
  壬: ['申', '酉', '戌', '亥', '子', '丑', '寅', '卯', '辰', '巳', '午', '未'],
  癸: ['卯', '寅', '丑', '子', '亥', '戌', '酉', '申', '未', '午', '巳', '辰']
};

const STAGE_NAMES = ['长生', '沐浴', '冠带', '临官', '帝旺', '衰', '病', '死', '墓', '绝', '胎', '养'];
const STAGE_TYPES = {
  长生: '吉', 沐浴: '平', 冠带: '吉', 临官: '大吉', 帝旺: '大吉',
  衰: '平', 病: '凶', 死: '凶', 墓: '平', 绝: '凶', 胎: '平', 养: '平'
};

function getTwelveStage(stem, branch) {
  const stages = TWELVE_STAGES[stem];
  if (!stages) return null;
  const idx = stages.indexOf(branch);
  if (idx < 0) return null;
  return { stage: STAGE_NAMES[idx], index: idx, type: STAGE_TYPES[STAGE_NAMES[idx]] };
}

// ===== 扩展神煞 =====

// 天德贵人 (以月支查)
const TIAN_DE = {
  寅: '丁', 卯: '申', 辰: '壬', 巳: '辛', 午: '亥', 未: '甲',
  申: '癸', 酉: '寅', 戌: '丙', 亥: '乙', 子: '巳', 丑: '庚'
};

// 月德贵人 (以月支查)
const YUE_DE = {
  寅: '丙', 卯: '甲', 辰: '壬', 巳: '庚', 午: '丙', 未: '甲',
  申: '壬', 酉: '庚', 戌: '丙', 亥: '甲', 子: '壬', 丑: '庚'
};

// 华盖 (以日支查)
const HUA_GAI = { 子: '辰', 丑: '丑', 寅: '戌', 卯: '未', 辰: '辰', 巳: '丑', 午: '戌', 未: '未', 申: '辰', 酉: '丑', 戌: '戌', 亥: '未' };

// 劫煞 (以日支查)
const JIE_SHA = { 子: '巳', 丑: '寅', 寅: '亥', 卯: '申', 辰: '巳', 巳: '寅', 午: '亥', 未: '申', 申: '巳', 酉: '寅', 戌: '亥', 亥: '申' };

// 灾煞 (以日支查)
const ZAI_SHA = { 子: '午', 丑: '卯', 寅: '子', 卯: '酉', 辰: '午', 巳: '卯', 午: '子', 未: '酉', 申: '午', 酉: '卯', 戌: '子', 亥: '酉' };

// 孤辰 (以年支查)
const GU_CHEN = { 子: '寅', 丑: '寅', 寅: '巳', 卯: '巳', 辰: '巳', 巳: '申', 午: '申', 未: '申', 申: '亥', 酉: '亥', 戌: '亥', 亥: '寅' };

// 寡宿 (以年支查)
const GUA_SU = { 子: '戌', 丑: '戌', 寅: '丑', 卯: '丑', 辰: '丑', 巳: '辰', 午: '辰', 未: '辰', 申: '未', 酉: '未', 戌: '未', 亥: '戌' };

// 亡神 (以日支查)
const WANG_SHEN = { 子: '亥', 丑: '申', 寅: '巳', 卯: '寅', 辰: '亥', 巳: '申', 午: '巳', 未: '寅', 申: '亥', 酉: '申', 戌: '巳', 亥: '寅' };

// 金舆 (以日干查)
const JIN_YU = { 甲: '辰', 乙: '巳', 丙: '未', 丁: '申', 戊: '未', 己: '申', 庚: '戌', 辛: '亥', 壬: '丑', 癸: '寅' };

// 学堂 (以日干查)
const XUE_TANG = { 甲: '亥', 乙: '午', 丙: '寅', 丁: '酉', 戊: '寅', 己: '酉', 庚: '巳', 辛: '子', 壬: '申', 癸: '卯' };

// 红艳 (以日干查)
const HONG_YAN = { 甲: '午', 乙: '午', 丙: '寅', 丁: '未', 戊: '辰', 己: '辰', 庚: '戌', 辛: '酉', 壬: '子', 癸: '申' };

// 阴差阳错 (以日支查)
const YIN_YANG_CUO = { 子: '午', 丑: '未', 寅: '申', 卯: '酉', 辰: '戌', 巳: '亥', 午: '子', 未: '丑', 申: '寅', 酉: '卯', 戌: '辰', 亥: '巳' };

// 福星贵人 (以日干查)
const FU_XING = { 甲: '丑', 乙: '巳', 丙: '寅', 丁: '酉', 戊: '未', 己: '酉', 庚: '亥', 辛: '午', 壬: '卯', 癸: '卯' };

// 天赦日
const TIAN_SHE_DAYS = [
  { month: '寅', stem: '戊', branch: '寅' },
  { month: '卯', stem: '甲', branch: '子' },
  { month: '辰', stem: '戊', branch: '寅' },
  { month: '巳', stem: '甲', branch: '午' },
  { month: '午', stem: '甲', branch: '午' },
  { month: '未', stem: '戊', branch: '申' },
  { month: '申', stem: '甲', branch: '午' },
  { month: '酉', stem: '戊', branch: '申' },
  { month: '戌', stem: '戊', branch: '申' },
  { month: '亥', stem: '甲', branch: '子' },
  { month: '子', stem: '甲', branch: '子' },
  { month: '丑', stem: '戊', branch: '寅' }
];

export function calcExtendedShenSha(pillars) {
  const result = [];
  const yearBranch = pillars.year.branch;
  const monthBranch = pillars.month.branch;
  const dayBranch = pillars.day.branch;
  const dayStem = pillars.day.stem;
  const pillarBranches = Object.values(pillars).map(p => p.branch);
  const pillarStems = Object.values(pillars).map(p => p.stem);

  // 天德贵人
  const tianDeStem = TIAN_DE[monthBranch];
  if (tianDeStem && pillarStems.includes(tianDeStem)) {
    result.push({ name: '天德贵人', stem: tianDeStem, type: '大吉', detail: `月支${monthBranch}见天德在${tianDeStem}干，逢凶化吉，福泽深厚` });
  }

  // 月德贵人
  const yueDeStem = YUE_DE[monthBranch];
  if (yueDeStem && pillarStems.includes(yueDeStem)) {
    result.push({ name: '月德贵人', stem: yueDeStem, type: '大吉', detail: `月支${monthBranch}见月德在${yueDeStem}干，福力仅次于天德，化险为夷` });
  }

  // 华盖
  const huaGaiBranch = HUA_GAI[dayBranch];
  if (huaGaiBranch && pillarBranches.includes(huaGaiBranch)) {
    result.push({ name: '华盖', branch: huaGaiBranch, type: '中性', detail: `日支${dayBranch}见华盖在${huaGaiBranch}，主聪慧孤高，艺术天赋，宜学术技艺` });
  }

  // 劫煞
  const jieShaBranch = JIE_SHA[dayBranch];
  if (jieShaBranch && pillarBranches.includes(jieShaBranch)) {
    result.push({ name: '劫煞', branch: jieShaBranch, type: '凶', detail: `日支${dayBranch}见劫煞在${jieShaBranch}，主破耗争夺，宜以印化或以官制` });
  }

  // 灾煞
  const zaiShaBranch = ZAI_SHA[dayBranch];
  if (zaiShaBranch && pillarBranches.includes(zaiShaBranch)) {
    result.push({ name: '灾煞', branch: zaiShaBranch, type: '凶', detail: `日支${dayBranch}见灾煞在${zaiShaBranch}，主意外灾祸，宜稳重保守` });
  }

  // 孤辰
  const guChenBranch = GU_CHEN[yearBranch];
  if (guChenBranch && pillarBranches.includes(guChenBranch)) {
    result.push({ name: '孤辰', branch: guChenBranch, type: '凶', detail: '主性格孤僻，六亲缘薄，宜培养社交' });
  }

  // 寡宿
  const guaSuBranch = GUA_SU[yearBranch];
  if (guaSuBranch && pillarBranches.includes(guaSuBranch)) {
    result.push({ name: '寡宿', branch: guaSuBranch, type: '凶', detail: '主孤独寡居，婚姻迟来，宜晚婚' });
  }

  // 亡神
  const wangShenBranch = WANG_SHEN[dayBranch];
  if (wangShenBranch && pillarBranches.includes(wangShenBranch)) {
    result.push({ name: '亡神', branch: wangShenBranch, type: '凶', detail: `日支${dayBranch}见亡神在${wangShenBranch}，主心神不宁，多口舌是非` });
  }

  // 金舆
  const jinYuBranch = JIN_YU[dayStem];
  if (jinYuBranch && pillarBranches.includes(jinYuBranch)) {
    result.push({ name: '金舆', branch: jinYuBranch, type: '吉', detail: `日干${dayStem}见金舆在${jinYuBranch}，主物质丰足，车马之福` });
  }

  // 学堂
  const xueTangBranch = XUE_TANG[dayStem];
  if (xueTangBranch && pillarBranches.includes(xueTangBranch)) {
    result.push({ name: '学堂', branch: xueTangBranch, type: '吉', detail: `日干${dayStem}见学堂在${xueTangBranch}，主学业优异，文采出众` });
  }

  // 红艳
  const hongYanBranch = HONG_YAN[dayStem];
  if (hongYanBranch && pillarBranches.includes(hongYanBranch)) {
    result.push({ name: '红艳', branch: hongYanBranch, type: '中性', detail: `日干${dayStem}见红艳在${hongYanBranch}，主异性缘佳，情感丰富，艺术气息` });
  }

  // 阴差阳错
  const yycBranch = YIN_YANG_CUO[dayBranch];
  if (yycBranch && pillarBranches.includes(yycBranch)) {
    result.push({ name: '阴差阳错', branch: yycBranch, type: '凶', detail: '主婚姻不顺，好事多磨，宜晚婚以化解' });
  }

  // 福星贵人
  const fuXingBranch = FU_XING[dayStem];
  if (fuXingBranch && pillarBranches.includes(fuXingBranch)) {
    result.push({ name: '福星贵人', branch: fuXingBranch, type: '吉', detail: `日干${dayStem}见福星在${fuXingBranch}，主福寿安康，衣食丰足` });
  }

  // 天赦日
  const monthBranchForCheck = monthBranch;
  const dayStemForCheck = dayStem;
  const dayBranchForCheck = dayBranch;
  const isTianShe = TIAN_SHE_DAYS.some(d => d.month === monthBranchForCheck && d.stem === dayStemForCheck && d.branch === dayBranchForCheck);
  if (isTianShe) {
    result.push({ name: '天赦日', branch: dayBranch, type: '大吉', detail: '命逢天赦，逢凶化吉，灾祸自消，百事顺遂' });
  }

  return result;
}

// 冲刑害合分析
export function calcBranchInteractions(pillars) {
  const branches = Object.values(pillars).map(p => ({ label: p.label, branch: p.branch }));
  const result = [];

  // 六冲
  for (let i = 0; i < branches.length; i++) {
    for (let j = i + 1; j < branches.length; j++) {
      if (BRANCH_CLASH[branches[i].branch] === branches[j].branch) {
        result.push({ type: '冲', from: branches[i], to: branches[j], detail: `${branches[i].label}${branches[i].branch}冲${branches[j].label}${branches[j].branch}，主动荡变动，逢冲则动` });
      }
    }
  }

  // 六合
  for (let i = 0; i < branches.length; i++) {
    for (let j = i + 1; j < branches.length; j++) {
      if (BRANCH_COMBINE[branches[i].branch] === branches[j].branch) {
        const sorted = [branches[i].branch, branches[j].branch];
        sorted.sort((a, b) => BRANCHES.indexOf(a) - BRANCHES.indexOf(b));
        const key = sorted.join('');
        const elem = BRANCH_COMBINE_ELEMENT[key] || '';
        result.push({ type: '合', from: branches[i], to: branches[j], detail: `${branches[i].label}${branches[i].branch}合${branches[j].label}${branches[j].branch}化${elem || '气'}，主和谐融合，贵人相助` });
      }
    }
  }

  // 相害
  for (let i = 0; i < branches.length; i++) {
    for (let j = i + 1; j < branches.length; j++) {
      if (BRANCH_HARM[branches[i].branch] === branches[j].branch) {
        result.push({ type: '害', from: branches[i], to: branches[j], detail: `${branches[i].label}${branches[i].branch}害${branches[j].label}${branches[j].branch}，主暗中妨害，口舌是非` });
      }
    }
  }

  // 相刑
  for (const group of BRANCH_PUNISH) {
    const found = branches.filter(b => group.includes(b.branch));
    if (found.length >= 2) {
      const labels = found.map(b => `${b.label}${b.branch}`).join('刑');
      result.push({ type: '刑', branches: found, detail: `${labels}，主刑罚官非，皮肉之苦，宜戒骄戒躁` });
    }
  }

  return result;
}

// 十二长生分析 (日干在四柱地支的十二运)
export function calcTwelveStages(pillars) {
  const dayStem = pillars.day.stem;
  const result = [];
  for (const pillar of Object.values(pillars)) {
    const stageInfo = getTwelveStage(dayStem, pillar.branch);
    if (stageInfo) {
      result.push({
        pillar: pillar.label,
        branch: pillar.branch,
        ...stageInfo
      });
    }
  }
  return result;
}
