import { normalizePreferenceMix } from '../domain/compare-engine.js';

export function workshopSortLabel(value) {
  return {
    overall: '综合优先',
    element: '五行补益',
    strokes: '数理稳度',
    phonetic: '音律顺口',
    shape: '字形书写',
    meaning: '寓意表达'
  }[value] || '综合优先';
}

export function workshopGradeLabel(value) {
  return {
    all: '全部',
    top: '只看优选',
    steady: '稳妥及以上',
    usable: '可用及以上'
  }[value] || '全部';
}

export function workshopNeedLabel(value) {
  if (!value || value === 'all') return '全部补益';
  return value;
}

export function workshopSancaiLabel(value) {
  return {
    all: '全部等级',
    great: '大吉优先',
    good: '吉及以上',
    safe: '平及以上'
  }[value] || '全部等级';
}

export function workshopEstimatedLabel(value) {
  return {
    all: '全部保留',
    exclude: '排除估算字'
  }[value] || '全部保留';
}

export function workshopLengthLabel(value) {
  return {
    all: '单双都看',
    double: '只看双名',
    single: '只看单名'
  }[value] || '单双都看';
}

export function comparePreferenceLabel(value) {
  return {
    none: '不叠加',
    balanced: '综合平衡',
    steady: '偏稳妥',
    element: '偏补命局',
    daily: '偏日常顺口',
    business: '偏商务正式'
  }[value] || '综合平衡';
}

export function comparePreferenceComboLabel(primary, secondary, mix = 70) {
  const normalizedMix = normalizePreferenceMix(mix);
  if (!secondary || secondary === 'none' || secondary === primary) return comparePreferenceLabel(primary);
  return `${comparePreferenceLabel(primary)} + ${comparePreferenceLabel(secondary)}（${normalizedMix}/${100 - normalizedMix}）`;
}
