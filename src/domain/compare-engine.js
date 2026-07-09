// Preference-weighted comparison engine for name comparison/ranking
// All functions are pure: input → output, no side effects

export function buildCompareSummary(original, targets, preference = 'balanced', secondaryPreference = 'none', preferenceMix = 70) {
  if (!targets?.length) return null;
  const showScenarios = targets.length > 4;
  const ranked = rankTargetsByPreference(targets, preference, secondaryPreference, preferenceMix);
  const preferenceModel = buildPreferenceModel(preference, secondaryPreference, preferenceMix);
  const preferenceScores = targets.map((name) => ({ name, value: preferenceModel.scorer(name) }));
  const maxPreferenceScore = Math.max(...preferenceScores.map((item) => item.value), 1);
  const fitByName = new Map(
    preferenceScores.map((item) => [item.name.fullName, Math.round((item.value / maxPreferenceScore) * 100)])
  );
  const fitDetailsByName = new Map(
    targets.map((name) => [name.fullName, buildPreferenceHitText(name, preferenceModel.merged)])
  );
  const topOverall = ranked[0];
  const topElement = [...targets].sort((a, b) => b.breakdown.element - a.breakdown.element || b.score - a.score)[0];
  const topPhonetic = [...targets].sort((a, b) => b.breakdown.phonetic - a.breakdown.phonetic || b.score - a.score)[0];
  const topStable = [...targets].sort((a, b) => (b.breakdown.strokes + b.breakdown.shape) - (a.breakdown.strokes + a.breakdown.shape) || b.score - a.score)[0];
  const dailyName = [...targets].sort((a, b) => (b.breakdown.phonetic + b.breakdown.shape) - (a.breakdown.phonetic + a.breakdown.shape) || b.score - a.score)[0];
  const businessName = [...targets].sort((a, b) => (b.breakdown.strokes + b.breakdown.phonetic + b.score) - (a.breakdown.strokes + a.breakdown.phonetic + a.score) || a.fullName.localeCompare(b.fullName, 'zh-Hans-CN'))[0];
  const highlights = dedupeHighlights([
    { label: '综合最强', name: topOverall, reason: `${topOverall.score}分，综合维度最完整。${fitDetailsByName.get(topOverall.fullName) || ''}` },
    { label: '最补命局', name: topElement, reason: `五行补益 ${topElement.breakdown.element} 分，更贴近当前命局。${fitDetailsByName.get(topElement.fullName) || ''}` },
    { label: '读感最顺', name: topPhonetic, reason: `音律 ${topPhonetic.breakdown.phonetic} 分，连读更顺。${fitDetailsByName.get(topPhonetic.fullName) || ''}` },
    { label: '数理更稳', name: topStable, reason: `数理与字形合计 ${topStable.breakdown.strokes + topStable.breakdown.shape} 分，落笔更稳。${fitDetailsByName.get(topStable.fullName) || ''}` }
  ]);
  const diff = original ? topOverall.score - original.score : null;
  const conclusion = original
    ? diff > 0
      ? `${topOverall.fullName} 当前比原名高 ${diff} 分，可优先进入最终筛选。`
      : diff === 0
        ? `${topOverall.fullName} 与原名总分接近，建议结合使用场景再定。`
        : `当前候选未明显超过原名，可继续保留原名或重新筛选。`
    : `${topOverall.fullName} 当前最值得优先细看。`;
  const scenarios = [
    { label: '日常使用', name: dailyName, reason: `读感顺、字形稳，适合高频使用与口头称呼。${fitDetailsByName.get(dailyName.fullName) || ''}` },
    { label: '商务气质', name: businessName, reason: `数理与读感都更端稳，适合正式场景与名片落款。${fitDetailsByName.get(businessName.fullName) || ''}` },
    { label: '稳妥优先', name: topStable, reason: `笔画与结构更稳，整体容错高，适合保守选择。${fitDetailsByName.get(topStable.fullName) || ''}` },
    { label: '补益优先', name: topElement, reason: `更贴近当前命局补益方向，适合重视命理补偏。${fitDetailsByName.get(topElement.fullName) || ''}` }
  ];
  const finalAdvice = buildFinalAdviceGroups(original, ranked, fitByName, fitDetailsByName);
  const weightModel = buildPreferenceWeightModel(preferenceModel.merged);
  return { highlights, scenarios, showScenarios, conclusion, finalAdvice, weightModel, weightHint: weightModel.text, preference, secondaryPreference, preferenceMix };
}

function dedupeHighlights(items) {
  const seen = new Set();
  const result = [];
  for (const item of items) {
    if (!item?.name?.fullName || seen.has(item.name.fullName)) continue;
    seen.add(item.name.fullName);
    result.push(item);
  }
  return result;
}

function buildFinalAdviceGroups(original, ranked, fitByName, fitDetailsByName) {
  const originalScore = original?.score ?? null;
  const best = ranked[0];
  const primary = best ? [{
    name: best,
    fit: fitByName.get(best.fullName) || 0,
    reason: `${buildFinalAdviceReason('首选', best, originalScore, ranked[1])}${fitDetailsByName.get(best.fullName) || ''}`
  }] : [];
  const secondary = ranked.slice(1, 3).map((name) => ({
    name,
    fit: fitByName.get(name.fullName) || 0,
    reason: `${buildFinalAdviceReason('次选', name, originalScore, best)}${fitDetailsByName.get(name.fullName) || ''}`
  }));
  const watch = ranked.slice(3, 6).map((name) => ({
    name,
    fit: fitByName.get(name.fullName) || 0,
    reason: `${buildFinalAdviceReason('保留观察', name, originalScore, best)}${fitDetailsByName.get(name.fullName) || ''}`
  }));
  return { primary, secondary, watch };
}

export function buildPreferenceHitText(name, merged) {
  const weights = {
    element: merged.element || 0,
    phonetic: merged.phonetic || 0,
    math: (merged.strokes || 0) + (merged.shape || 0),
    meaning: merged.meaning || 0
  };
  const weighted = {
    element: name.breakdown.element * weights.element,
    phonetic: name.breakdown.phonetic * weights.phonetic,
    math: name.breakdown.strokes * (merged.strokes || 0) + name.breakdown.shape * (merged.shape || 0),
    meaning: name.breakdown.meaning * weights.meaning
  };
  const total = Object.values(weighted).reduce((sum, value) => sum + value, 0);
  if (!total) return '';
  const pct = (value) => Math.round((value / total) * 100);
  return ` 命中占比：命局${pct(weighted.element)}% / 数理${pct(weighted.math)}% / 音律${pct(weighted.phonetic)}% / 寓意${pct(weighted.meaning)}%。`;
}

export function buildPreferenceWeightModel(merged) {
  const weights = {
    total: merged.score || 0,
    element: merged.element || 0,
    math: (merged.strokes || 0) + (merged.shape || 0),
    phonetic: merged.phonetic || 0,
    meaning: merged.meaning || 0
  };
  const totalWeight = Object.values(weights).reduce((sum, value) => sum + value, 0) || 1;
  const pct = (value) => Math.round((value / totalWeight) * 100);
  const model = {
    total: pct(weights.total),
    element: pct(weights.element),
    math: pct(weights.math),
    phonetic: pct(weights.phonetic),
    meaning: pct(weights.meaning)
  };
  return {
    ...model,
    text: `综合分${model.total}% / 命局${model.element}% / 数理${model.math}% / 音律${model.phonetic}% / 寓意${model.meaning}%`
  };
}

export function rankTargetsByPreference(targets, preference, secondaryPreference = 'none', preferenceMix = 70) {
  const model = buildPreferenceModel(preference, secondaryPreference, preferenceMix);
  const scorer = model.scorer;
  return [...targets].sort((a, b) =>
    (scorer(b) - scorer(a)) ||
    (b.score - a.score) ||
    a.fullName.localeCompare(b.fullName, 'zh-Hans-CN')
  );
}

export function buildPreferenceModel(preference, secondaryPreference = 'none', preferenceMix = 70) {
  const weightMaps = {
    balanced: { score: 0.5, element: 0.2, phonetic: 0.1, strokes: 0.1, shape: 0.05, meaning: 0.05 },
    steady: { score: 0.15, element: 0.05, phonetic: 0.05, strokes: 0.5, shape: 0.2, meaning: 0.05 },
    element: { score: 0.15, element: 0.6, phonetic: 0.05, strokes: 0.15, shape: 0.03, meaning: 0.02 },
    daily: { score: 0.2, element: 0.05, phonetic: 0.55, strokes: 0.05, shape: 0.15, meaning: 0.0 },
    business: { score: 0.2, element: 0.05, phonetic: 0.3, strokes: 0.3, shape: 0.1, meaning: 0.05 }
  };
  const primary = weightMaps[preference] || weightMaps.balanced;
  const secondaryKey = secondaryPreference && secondaryPreference !== preference ? secondaryPreference : 'none';
  const secondary = secondaryKey !== 'none' ? (weightMaps[secondaryKey] || null) : null;
  const ratio = normalizePreferenceMix(preferenceMix);
  const primaryWeight = ratio / 100;
  const secondaryWeight = (100 - ratio) / 100;
  const merged = secondary ? mergeWeightMaps(primary, secondary, primaryWeight, secondaryWeight) : primary;
  return {
    merged,
    ratio,
    scorer: (name) => (
    name.score * merged.score +
    name.breakdown.element * merged.element +
    name.breakdown.phonetic * merged.phonetic +
    name.breakdown.strokes * merged.strokes +
    name.breakdown.shape * merged.shape +
    name.breakdown.meaning * merged.meaning
    )
  };
}

export function normalizePreferenceMix(value) {
  const mix = Number(value);
  if (!Number.isFinite(mix)) return 70;
  if (mix < 50) return 50;
  if (mix > 90) return 90;
  return Math.round(mix / 10) * 10;
}

function mergeWeightMaps(primary, secondary, primaryWeight, secondaryWeight) {
  const keys = ['score', 'element', 'phonetic', 'strokes', 'shape', 'meaning'];
  const merged = {};
  for (const key of keys) {
    merged[key] = (primary[key] || 0) * primaryWeight + (secondary[key] || 0) * secondaryWeight;
  }
  return merged;
}

function buildFinalAdviceReason(tier, name, originalScore, benchmark) {
  const diffOriginal = originalScore == null ? null : name.score - originalScore;
  const diffBest = benchmark ? benchmark.score - name.score : 0;
  if (tier === '首选') {
    if (diffOriginal != null && diffOriginal > 0) return `当前较原名高 ${diffOriginal} 分，综合表现最完整，可优先定稿。`;
    if (diffOriginal === 0) return '与原名总分接近，但综合表现更均衡，可优先细看。';
    return '当前综合维度最完整，适合作为第一备选。';
  }
  if (tier === '次选') {
    if (diffOriginal != null && diffOriginal >= 0) return `与原名相比不弱，且仅比首选低 ${diffBest} 分，可作为第二梯队。`;
    return `综合表现接近首选，保留作风格备选更合适。`;
  }
  return diffOriginal != null && diffOriginal >= 0
    ? `虽然排序靠后，但仍不弱于原名，适合继续观察使用场景。`
    : `当前分数略低，建议保留观察，不急于进入最终定稿。`;
}
