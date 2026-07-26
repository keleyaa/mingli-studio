import { STYLE_LABELS } from '../domain/naming-metadata.js';
import { buildCompareSummary } from '../domain/compare-engine.js';
import { escapeHtml } from './html.js';
import { formatLunarInputDisplay, timeModeLabel } from './format.js';
import { workshopSortLabel, workshopGradeLabel, workshopNeedLabel, workshopSancaiLabel, workshopEstimatedLabel, workshopLengthLabel, comparePreferenceComboLabel } from './labels.js';

function triggerDownload(text, filename) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function signed(value) { return value > 0 ? `+${value}` : `${value}`; }

function assertExportableAnalysis(analysis) {
  if (analysis?.status && analysis.status !== 'complete') {
    throw new RangeError('当前结果未完成，无法导出。');
  }
}

function assertExportableNames(names) {
  const list = Array.isArray(names) ? names : [];
  if (list.some(name => Array.isArray(name?.estimatedChars) && name.estimatedChars.length > 0)) {
    throw new RangeError('包含未收录字的历史估算结果，无法导出。');
  }
}

function buildExportBaziMetaLines(profile, analysis) {
  const lines = [`出生（农历输入）：${formatLunarInputDisplay(profile.birthDate)} ${profile.birthHour}时`];
  if (!analysis?.bazi) { lines.push(`时制：${timeModeLabel(profile.useTrueSolarTime)}`); return lines; }
  if (analysis.bazi.lunarDateLabel) lines.push(`排盘农历：${analysis.bazi.lunarDateLabel}`);
  if (analysis.bazi.solarDateLabel) lines.push(`换算公历：${analysis.bazi.solarDateLabel}`);
  const ih = analysis.bazi.inputHourBranch ? `${analysis.bazi.inputHourBranch}时` : '';
  const ch = analysis.bazi.hourBranch ? `${analysis.bazi.hourBranch}时` : '';
  if (ih || ch) lines.push(`时辰：输入${ih || '未定'} / 排盘${ch || '未定'}`);
  lines.push(`时制：${analysis.bazi.timeModeLabel || timeModeLabel(profile.useTrueSolarTime)}`);
  return lines;
}

export function printReport(profile, analysis, names) {
  if (!analysis || !names.length) return;
  assertExportableAnalysis(analysis);
  assertExportableNames(names);
  const summary = analysis.namingStrategy?.summary || analysis.summary || '';
  const pattern = analysis.bazi?.pattern?.pattern || '';
  const zodiac = analysis.bazi?.zodiac || '';
  const elements = analysis.needs?.slice(0, 3).join('、') || '';

  const nameCards = names.slice(0, 5).map(n => {
    const hx = n.hexagram || {};
    return `
      <div class="print-name">
        <h3>${escapeHtml(n.fullName)} <span class="print-score">${n.score}分 · ${escapeHtml(n.grade || '')}</span></h3>
        <p>五行：${escapeHtml((n.elements || []).join(' / '))} | 三才：${escapeHtml(n.sancaiEval?.label || '')} | 五格吉数：${n.wugeLucky?.lucky || 0}/${n.wugeLucky?.total || 5}</p>
        <p>卦象：${escapeHtml(hx.symbol || '')} ${escapeHtml(hx.name || '')}（${escapeHtml(hx.fortune || '')}）— ${escapeHtml(hx.detail || '')}</p>
        <p>音律：${n.breakdown?.phonetic || ''}分 | 寓意：${escapeHtml(n.meaning || '')}</p>
        <p>评估：${escapeHtml(n.assessment?.focus || '')}</p>
      </div>`;
  }).join('');

  const html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>命名报告 — ${escapeHtml(names[0]?.fullName || '')}</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:"PingFang SC","Microsoft YaHei",sans-serif;color:#3a3226;line-height:1.8;padding:40px;max-width:800px;margin:0 auto}h1{font-size:22px;text-align:center;margin-bottom:8px;color:#185f67}h2{font-size:16px;border-bottom:2px solid #185f67;padding-bottom:4px;margin:24px 0 12px;color:#185f67}h3{font-size:18px}.print-score{font-size:14px;color:#185f67}.print-name{margin:12px 0;padding:12px;border:1px solid #d8cbb7;border-radius:6px}.print-name p{font-size:13px;color:#5a5145;margin:4px 0}.meta{text-align:center;font-size:12px;color:#8a7b63;margin-bottom:16px}.info-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px 24px;font-size:13px}.info-grid strong{color:#185f67}.print-pillars{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:8px 0}.print-pillar{text-align:center;padding:8px;border:1px solid #d8cbb7;border-radius:4px}.print-pillar strong{font-size:18px;display:block}.print-pillar span{font-size:11px;color:#8a7b63}@media print{body{padding:20px}}</style></head><body>
<h1>🎋 明历命名工作室 · 专业命名报告</h1>
<p class="meta">生成时间：${new Date().toLocaleString('zh-CN')} | 生肖：${zodiac} | 格局：${pattern}</p>
<h2>一、命局概要</h2>
<div class="info-grid">
  <div><strong>农历：</strong>${analysis.bazi?.lunarDateLabel || ''}</div>
  <div><strong>公历：</strong>${analysis.bazi?.solarDateLabel || ''}</div>
  <div><strong>日主：</strong>${analysis.bazi?.dayMaster || ''}（${analysis.bazi?.dayStrength?.level || ''}）</div>
  <div><strong>格局：</strong>${pattern} · ${analysis.bazi?.dayStrength?.detail || ''}</div>
  <div><strong>需补五行：</strong>${elements}</div>
  <div><strong>时制：</strong>${analysis.bazi?.timeModeLabel || ''}</div>
  <div><strong>起名策略：</strong>${summary}</div>
  <div><strong>用神：</strong>${analysis.yongJi?.yongShen?.join('、') || ''}</div>
</div>
<h2>二、四柱命盘</h2>
<div class="print-pillars">
  ${['year','month','day','hour'].map(k => {
    const p = analysis.bazi?.pillars?.[k];
    return p ? `<div class="print-pillar"><span>${p.label}</span><strong>${p.stem}${p.branch}</strong><span>${p.tenGod} · 纳音${p.naYin}</span></div>` : '';
  }).join('')}
</div>
<p style="font-size:12px;color:#8a7b63">${analysis.bazi?.calculationNote || ''}</p>
<h2>三、推荐名字（前5个）</h2>${nameCards}
<h2>四、综合建议</h2>
<p style="font-size:13px">以上名字均基于康熙字典笔画、八字命局分析和传统姓名学五格三才理论生成。建议最终选择时结合家族偏好、方言读音、书写便利性等因素综合考量。</p>
<p style="font-size:11px;color:#aaa;text-align:center;margin-top:24px">本报告由明历命名工作室自动生成 · 仅供参考</p>
</body></html>`;

  const w = window.open('', '_blank', 'width=800,height=700');
  if (!w) return;
  w.document.write(html);
  w.document.close();
  setTimeout(() => w.print(), 500);
}

export function exportWorkshopNames(profile, analysis, names, filters) {
  assertExportableAnalysis(analysis);
  assertExportableNames(names);
  const baziLines = buildExportBaziMetaLines(profile, analysis);
  const filterLines = [
    `排序视角：${workshopSortLabel(filters.sort)}`,
    `候选档位：${workshopGradeLabel(filters.grade)}`,
    `命局补益：${workshopNeedLabel(filters.need)}`,
    `三才等级：${workshopSancaiLabel(filters.sancai)}`,
    `估算字：${workshopEstimatedLabel(filters.estimated)}`,
    `名字字数：${workshopLengthLabel(filters.length)}`
  ];
  const lines = names.map((name, index) => [
    `${index + 1}. ${name.fullName}  ${name.score}分  ${name.grade}`,
    `   五行：${name.elements.join(' / ')}   三才：${name.sancaiEval?.label || '未定'}   五格吉数：${name.wugeLucky?.lucky || 0}/${name.wugeLucky?.total || 5}`,
    `   维度：五行${name.breakdown.element} / 音律${name.breakdown.phonetic} / 数理${name.breakdown.strokes} / 寓意${name.breakdown.meaning} / 字形${name.breakdown.shape}`,
    `   ${name.scoringModel?.note || ''}`,
    `   结论：${name.note}`
  ].join('\n'));
  const text = [
    '明理起名工作台候选导出',
    `姓氏：${profile.surname}`,
    ...baziLines,
    `风格：${STYLE_LABELS[profile.style] || profile.style}`,
    `当前筛选：${filterLines.join(' ｜ ')}`,
    `结果数量：${names.length}`,
    '',
    ...lines
  ].join('\n');
  triggerDownload(text, `${profile.surname}-${profile.birthDate}-候选名.txt`);
}

export function exportCompareReport(profile, analysis, result, pref) {
  const resultAnalysis = result.analysis || analysis;
  const targets = result.targets?.length ? result.targets : result.target ? [result.target] : [];
  assertExportableAnalysis(resultAnalysis);
  assertExportableNames([result.original, ...targets].filter(Boolean));
  const { preference, secondaryPreference, preferenceMix } = pref;
  const baziLines = buildExportBaziMetaLines(profile, resultAnalysis);
  const summary = buildCompareSummary(result.original, targets, preference, secondaryPreference, preferenceMix);
  const nameBlock = (title, name, baseline = null) => [
    `${title}：${name.fullName}  ${name.score}分  ${name.grade}`,
    `五行：${name.elements.join(' / ')}   三才：${name.sancaiEval?.label || '未定'}`,
    baseline ? `维度差值（相对原名）：总分${signed(name.score - baseline.score)} / 五行${signed(name.breakdown.element - baseline.breakdown.element)} / 音律${signed(name.breakdown.phonetic - baseline.breakdown.phonetic)} / 数理${signed(name.breakdown.strokes - baseline.breakdown.strokes)} / 寓意${signed(name.breakdown.meaning - baseline.breakdown.meaning)} / 字形${signed(name.breakdown.shape - baseline.breakdown.shape)}` : '',
    `结论：${name.note}`,
    `适用建议：${name.assessment?.advice || '未提供'}`
  ].filter(Boolean).join('\n');
  const text = [
    '明理起名工作台对比报告',
    `姓氏：${profile.surname}`,
    ...baziLines,
    `风格：${STYLE_LABELS[profile.style] || profile.style}`,
    `决策偏好：${comparePreferenceComboLabel(preference, secondaryPreference, preferenceMix)}`,
    summary?.weightHint ? `权重口径：${summary.weightHint}` : '',
    '',
    `总评：${result.verdict}`,
    summary ? `决策总结：${summary.conclusion}` : '',
    ...(summary?.highlights.map(item => `${item.label}：${item.name.fullName}｜${item.reason}`) || []),
    '',
    result.original ? nameBlock('用户原名', result.original) : '',
    ...targets.map((name, i) => nameBlock(i === 0 ? '当前推荐名' : `推荐名 ${i + 1}`, name, result.original))
  ].filter(Boolean).join('\n\n');
  triggerDownload(text, `${profile.surname}-${profile.birthDate}-对比报告.txt`);
}

export function exportFinalAdvice(profile, analysis, result, pref) {
  const resultAnalysis = result.analysis || analysis;
  const targets = result.targets?.length ? result.targets : result.target ? [result.target] : [];
  assertExportableAnalysis(resultAnalysis);
  assertExportableNames([result.original, ...targets].filter(Boolean));
  const { preference, secondaryPreference, preferenceMix } = pref;
  const baziLines = buildExportBaziMetaLines(profile, resultAnalysis);
  const summary = buildCompareSummary(result.original, targets, preference, secondaryPreference, preferenceMix);
  if (!summary) return;
  const text = [
    '明理起名工作台最终建议单',
    `姓氏：${profile.surname}`,
    ...baziLines,
    `风格：${STYLE_LABELS[profile.style] || profile.style}`,
    `决策偏好：${comparePreferenceComboLabel(preference, secondaryPreference, preferenceMix)}`,
    `权重口径：${summary.weightHint}`,
    '',
    `总建议：${summary.conclusion}`,
    '',
    ...summary.highlights.map(item => `${item.label}\n${item.name.fullName}\n${item.reason}`),
    '',
    ...(summary.showScenarios ? summary.scenarios.map(item => `${item.label}\n${item.name.fullName}\n${item.reason}`) : []),
    '',
    '首选',
    ...summary.finalAdvice.primary.map(item => `${item.name.fullName}\n${item.reason}`),
    '',
    '次选',
    ...(summary.finalAdvice.secondary.length ? summary.finalAdvice.secondary.map(item => `${item.name.fullName}\n${item.reason}`) : ['当前暂无建议。']),
    '',
    '保留观察',
    ...(summary.finalAdvice.watch.length ? summary.finalAdvice.watch.map(item => `${item.name.fullName}\n${item.reason}`) : ['当前暂无建议。'])
  ].filter(Boolean).join('\n\n');
  triggerDownload(text, `${profile.surname}-${profile.birthDate}-最终建议单.txt`);
}
