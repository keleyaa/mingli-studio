import { countLuckyWuge, elementRelation } from '../wuge.js';
import { checkZodiacChar, getZodiacPrefs } from '../zodiac.js';
import { getGlyphDescription } from '../glyph.js';
import { buildToneText } from './phonetic.js';

export function buildAssessment(givenChars, analysis, breakdown, wuge, sancai, score) {
  const nameElements = givenChars.map(item => item.element);
  const needs = analysis.needs.slice(0, 2);
  const matchedNeeds = needs.filter(el => nameElements.includes(el));
  const lucky = countLuckyWuge(wuge);
  const daYun = scoreDaYunCompatibility(nameElements, analysis.bazi.fortunes);
  const zodiacCompat = buildZodiacAssessment(givenChars, analysis.bazi.zodiac);
  const yongJiHit = buildYongJiHit(nameElements, analysis.yongJi);

  const strengths = [
    buildElementAssessment(matchedNeeds, needs, nameElements),
    buildScoreAssessment('数理', breakdown.wuge, `${lucky.lucky}/${lucky.total} 个五格落在吉数区间`),
    buildScoreAssessment('音律', breakdown.phonetic, buildToneText(givenChars)),
    buildScoreAssessment('字形', breakdown.shape, getGlyphDescription(givenChars))
  ];
  if (yongJiHit.text) strengths.splice(1, 0, `用神：${yongJiHit.text}。`);
  if (daYun.strength) strengths.splice(2, 0, daYun.strength);
  if (zodiacCompat.strength) strengths.push(zodiacCompat.strength);

  const cautions = [...buildCautions(givenChars, matchedNeeds, needs, lucky, breakdown, score)];
  if (yongJiHit.ji.length) cautions.push(`⚠ 忌神警告：名中取${yongJiHit.ji.join('、')}为忌神元素，建议替换为用神${analysis.yongJi?.yongShen?.join('、') || '未定'}。`);
  if (daYun.caution) cautions.push(daYun.caution);
  if (zodiacCompat.caution) cautions.push(zodiacCompat.caution);

  const quantModel = buildQuantModel(matchedNeeds, needs, breakdown, score);
  return {
    level: getLevel(score, cautions.length),
    focus: matchedNeeds.length
      ? `命局优先补${needs.join('、')}，名中已取${matchedNeeds.join('、')}。`
      : `命局优先补${needs.join('、')}，名中补益不够直接。`,
    quantModel,
    quantHint: `量化口径：命局命中${quantModel.elementHit}% / 数理${quantModel.math} / 音律${quantModel.phonetic} / 寓意${quantModel.meaning} / 综合${quantModel.score}`,
    strengths, cautions,
    advice: buildAdvice(score, matchedNeeds, needs, breakdown, sancai, daYun)
  };
}

export function diagnoseBingYao(elements, analysis) {
  const diseases = [], remedies = [];
  if (!analysis) return { diseases, remedies, score_penalty: 0 };
  const { level } = analysis.bazi?.dayStrength || {};
  if (level === '偏旺') diseases.push({ type: '扶抑', severity: 2, desc: '日主偏旺，气势过强需泄耗' });
  else if (level === '偏弱') diseases.push({ type: '扶抑', severity: 2, desc: '日主偏弱，根基不足需生扶' });
  const urgency = analysis.yongJi?.climateUrgency || 0;
  if (urgency >= 3) diseases.push({ type: '调候', severity: urgency, desc: urgency >= 4 ? '极端气候，调候为急' : '气候失调，需优先调候' });
  const pq = analysis.bazi?.pattern?.quality;
  if (pq === '破格') diseases.push({ type: '格局', severity: 3, desc: `格局被${analysis.bazi.pattern.breaking}所破` });
  else if (pq === '待救应') diseases.push({ type: '格局', severity: 1, desc: '格局待救应' });
  if (analysis.yongJi?.yongShen?.length) {
    const hits = elements.filter(e => analysis.yongJi.yongShen.includes(e)).length;
    remedies.push({ type: '用神', desc: `名字中${hits}个字取中用神`, effective: hits >= 1 });
  }
  if (pq === '破格' && analysis.yongJi?.patternYongShen?.length) {
    const phits = elements.filter(e => analysis.yongJi.patternYongShen.includes(e)).length;
    remedies.push({ type: '救应', desc: `名字中${phits}个字取中救应元素`, effective: phits >= 1 });
  }
  const score_penalty = diseases.reduce((s, d) => s + d.severity * 2, 0) - remedies.filter(r => r.effective).length * 6;
  return { diseases, remedies, score_penalty: Math.max(0, score_penalty) };
}

export function buildBingYaoNote(elements, analysis, breakdown, wuge, sancaiEval, score) {
  if (!analysis?.bazi) return '';
  const ds = analysis.bazi.dayStrength || {};
  const yj = analysis.yongJi || {};
  const pat = analysis.bazi.pattern || {};
  const yHits = elements.filter(e => yj.yongShen?.includes(e)).length;
  const parts = [
    `【八字】日主${ds.dayStem || ''}${ds.dayElement || ''}，${ds.level || '?'}`,
    `【用神】${yj.yongShen?.join('、') || '?'}` + (yj.qiShaPriority ? '（七杀优先）' : ''),
    `【格局】${pat.pattern || '?'}(${pat.quality || '?'})${yj.patternQuality === '破格' ? '-需救应' : ''}`,
  ];
  if (yj.climateUrgency >= 3) parts.push(`【调候】紧迫度${'🔥'.repeat(yj.climateUrgency-1)}，调候优先`);
  if (yHits >= 1) parts.push(`【命中】名中含${elements.filter(e => yj.yongShen?.includes(e)).join('、')}，用神${yHits >= elements.length ? '全' : '半'}中`);
  parts.push(`【品质】数理${breakdown.wuge}分，三才${sancaiEval?.label || '?'}，综合${score}分`);
  return parts.join('。\n');
}

function buildYongJiHit(elements, yongJi) {
  if (!yongJi) return { text: '', ji: [] };
  const hits = elements.filter(e => yongJi.yongShen?.includes(e));
  const ji = elements.filter(e => yongJi.jiShen?.includes(e));
  const text = hits.length ? `名中取${hits.join('、')}为用神，命局契合。` : '';
  return { text, ji };
}

function scoreDaYunCompatibility(nameElements, fortunes) {
  if (!fortunes?.profiles?.length) return {};
  const profile = fortunes.profiles[0];
  const daYun = profile.daYun?.find(d => d.startYear <= fortunes.currentYear && d.endYear >= fortunes.currentYear);
  if (!daYun && !profile.currentFlow) return {};
  const daYunElement = daYun?.stemElement;
  const flowElement = profile.currentFlow?.stemElement;
  let strength = '', caution = '';
  if (daYunElement) {
    const interactions = nameElements.flatMap(e => {
      const rel = elementRelation(daYunElement, e);
      if (rel === '生入') return [`${e}得${daYunElement}生`];
      if (rel === '生出') return [`${e}生${daYunElement}`];
      if (rel === '克入') return [`${e}受${daYunElement}克`];
      if (rel === '克出') return [`${e}克${daYunElement}`];
      return [];
    });
    const good = interactions.filter(i => i.includes('得') || i.includes('生')).length;
    const bad = interactions.filter(i => i.includes('受') || i.includes('克')).length;
    const label = `${profile.label}大运${daYun.ganZhi}`;
    if (good >= bad && interactions.length) strength = `大运契合：${label}(${daYun.naYin})，名中五行与运程有生扶呼应。`;
    else if (bad > good) caution = `大运留意：${label}(${daYun.naYin})，名中部分五行受运程克制，可观察流年转机。`;
  }
  if (flowElement && !strength && !caution) {
    const label = `${profile.currentFlow.year}年${profile.currentFlow.ganZhi}`;
    const matches = nameElements.filter(e => { const r = elementRelation(flowElement, e); return r === '生入' || r === '比和'; });
    if (matches.length) strength = `流年应合：${label}(${profile.currentFlow.naYin})，名中${matches.join('、')}得流年生扶，当年顺势。`;
  }
  return { strength, caution };
}

function buildZodiacAssessment(givenChars, zodiac) {
  if (!zodiac) return {};
  const results = givenChars.map(c => ({ char: c.char, ...checkZodiacChar(zodiac, c) }));
  const liked = results.filter(r => r.liked), blocked = results.filter(r => !r.ok);
  if (blocked.length) return { caution: `生肖注意：${blocked.map(r => r.char).join('、')}与生肖${zodiac}不太适配（${getZodiacPrefs(zodiac)?.dislikesWhy || '冲克'}），可考虑替换。` };
  if (liked.length) return { strength: `生肖契合：${liked.map(r => r.char).join('、')}偏旁与生肖${zodiac}喜好相合，传统命名中视为吉利。` };
  return {};
}

function buildElementAssessment(matchedNeeds, needs, nameElements) {
  if (matchedNeeds.length >= 2) return `五行补益贴合：优先所需${needs.join('、')}均有承接。`;
  if (matchedNeeds.length === 1) return `五行补益可用：已补${matchedNeeds[0]}，另一重点可由搭配或后续候选补足。`;
  return `五行补益偏弱：名中取${nameElements.join('、') || '未定'}，与优先所需${needs.join('、')}距离较远。`;
}

function buildScoreAssessment(label, value, detail) {
  return `${label}${value >= 88 ? '佳' : value >= 78 ? '稳' : '需斟酌'}：${detail}。`;
}

function buildCautions(givenChars, matchedNeeds, needs, lucky, breakdown, score) {
  const c = [];
  const est = givenChars.filter(item => item.source === 'estimated').map(item => item.char);
  if (est.length) c.push(`含${est.join('、')}等外部字，笔画参照Unihan标准，五行建议人工复核。`);
  if (!matchedNeeds.length) c.push(`未直接补到优先所需${needs.join('、')}，命局贴合度偏保守。`);
  if (lucky.lucky < 3) c.push('五格吉数不足三项，数理层面不宜作为优先选择。');
  if (breakdown.phonetic < 78) c.push('音律分偏低，需留意连读是否顺口。');
  if (breakdown.shape < 78) c.push('字形轻重差较明显，书写视觉需再确认。');
  if (score < 74) c.push('综合分偏低，更适合作为参考而非首选。');
  return c;
}

function buildAdvice(score, matchedNeeds, needs, breakdown, sancai, daYun) {
  const note = daYun?.caution ? ` ${daYun.caution}` : daYun?.strength ? ` 当前大运与名字五行有呼应之势。` : '';
  if (score >= 90 && matchedNeeds.length >= 1) return `可作为优先方案，后续重点复核读音、家族偏好与证件用字便利性。${note}`;
  if (breakdown.element < 78) return `若继续优化，建议优先补${needs.join('、')}，再兼顾三才${sancai.text}的协调度。${note}`;
  if (breakdown.wuge < 78) return `若继续优化，建议保留寓意和音律，替换笔画数理更稳的同意象字。${note}`;
  return `整体可进入备选池，最终宜结合读写便利、长辈偏好和实际使用场景取舍。${note}`;
}

function getLevel(score, cautionCount) {
  if (score >= 90 && cautionCount <= 1) return '优先';
  if (score >= 82) return '可选';
  if (score >= 74) return '备选';
  return '谨慎';
}

function buildQuantModel(matchedNeeds, needs, breakdown, score) {
  const needCount = Math.max(1, needs.length);
  return {
    elementHit: Math.round((matchedNeeds.length / needCount) * 100),
    math: Math.round((breakdown.wuge + breakdown.shape) / 2),
    phonetic: breakdown.phonetic, meaning: breakdown.meaning, score
  };
}
