<template>
  <div>
    <div class="section-title"><h2>对比结果</h2></div>
    <p class="verdict">{{ result.verdict }}</p>
    <div v-if="result.original && targets.length" v-html="radarHtml"></div>
    <div v-if="summary" class="compare-summary" data-testid="compare-summary">
      <div class="compare-summary-head">
        <strong>决策总结</strong>
        <span>当前按{{ preferenceLabel }}视角给出建议。{{ summary.conclusion }}</span>
      </div>
      <!-- Preference weights -->
      <div v-if="summary.weightModel" class="preference-weights">
        <span>权重口径：</span>
        <div class="weight-chip-row">
          <span v-for="[label, value, tip] in weightChips" :key="label" class="weight-chip" :title="tip">{{ label }}{{ value }}%</span>
        </div>
      </div>
      <p v-else class="preference-weights">权重口径：{{ summary.weightHint || '' }}</p>
      <!-- Highlights -->
      <div class="compare-summary-grid">
        <article v-for="item in summary.highlights" :key="item.label">
          <span>{{ item.label }}</span>
          <strong>{{ item.name.fullName }}</strong>
          <p>{{ item.reason }}</p>
        </article>
      </div>
      <!-- Scenarios -->
      <template v-if="summary.showScenarios">
        <div class="compare-summary-head scenario-head">
          <strong>场景建议</strong>
          <span>按不同使用侧重点给出更直接的选择建议。</span>
        </div>
        <div class="compare-summary-grid">
          <article v-for="item in summary.scenarios" :key="item.label">
            <span>{{ item.label }}</span>
            <strong>{{ item.name.fullName }}</strong>
            <p>{{ item.reason }}</p>
          </article>
        </div>
      </template>
      <!-- Final advice board -->
      <div class="compare-summary-head scenario-head">
        <strong>最终建议</strong>
        <span>把当前候选直接分成首选、次选和保留观察，方便最后拍板。</span>
      </div>
      <div class="final-advice-board" data-testid="final-advice-board">
        <FinalAdviceColumn label="首选" :items="summary.finalAdvice.primary" />
        <FinalAdviceColumn label="次选" :items="summary.finalAdvice.secondary" />
        <FinalAdviceColumn label="保留观察" :items="summary.finalAdvice.watch" />
      </div>
    </div>
    <!-- Action buttons -->
    <div class="actions compare-actions">
      <button type="button" :disabled="disabled" @click="$emit('print')" data-testid="print-report">打印专业报告</button>
      <button type="button" :disabled="disabled" @click="$emit('export')" data-testid="export-compare">导出文本报告</button>
      <button v-if="targets.length >= 1" type="button" :disabled="disabled"
        @click="$emit('export-final')" data-testid="export-final-advice">导出最终建议单</button>
    </div>
    <!-- Ranking -->
    <div v-if="targets.length > 1" class="compare-ranking" data-testid="compare-ranking">
      <div v-for="(name, index) in sortedTargets" :key="name.fullName" class="rank-row">
        <b>{{ index + 1 }}</b>
        <strong>{{ name.fullName }}</strong>
        <span>{{ name.score }}分</span>
        <span>{{ result.original ? (name.score - result.original.score >= 0 ? '+' : '') + (name.score - result.original.score) : '' }}</span>
        <span class="inline-elements" v-html="elementsHtml(name)"></span>
        <span>{{ name.sancai?.text }}</span>
      </div>
    </div>
    <!-- Compare pairs -->
    <div class="compare-pair">
      <CompareNameResult v-if="result.original" label="用户原名" :name="result.original" :analysis="result.analysis" />
      <CompareNameResult
        v-for="(target, i) in targets" :key="target.fullName"
        :label="i === 0 ? '当前推荐名' : `推荐名 ${i + 1}`"
        :name="target"
        :analysis="result.analysis"
        :baseline="result.original"
      />
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { buildCompareSummary, buildPreferenceWeightModel } from '../domain/compare-engine.js';
import { comparePreferenceComboLabel } from '../lib/labels.js';
import { renderCompareRadar } from '../lib/radar-svg.js';
import { elementBadge } from '../lib/html.js';
import FinalAdviceColumn from './FinalAdviceColumn.vue';
import CompareNameResult from './CompareNameResult.vue';

const props = defineProps({
  result: { type: Object, required: true },
  disabled: { type: Boolean, default: false }
});
defineEmits(['print', 'export', 'export-final']);

const targets = computed(() => {
  const r = props.result;
  return r.targets?.length ? r.targets : r.target ? [r.target] : [];
});

const summary = computed(() => buildCompareSummary(
  props.result.original, targets.value,
  props.result.preference || 'balanced',
  props.result.secondaryPreference || 'none',
  Number.isFinite(Number(props.result.preferenceMix)) ? Number(props.result.preferenceMix) : 70
));

const preferenceLabel = computed(() =>
  comparePreferenceComboLabel(props.result.preference, props.result.secondaryPreference, props.result.preferenceMix)
);

const weightChips = computed(() => {
  const m = summary.value?.weightModel;
  if (!m) return [];
  return [
    ['综合分', m.total, '当前偏好下，最终总分在排序中的权重占比'],
    ['命局', m.element, '五行补益在排序中的权重占比'],
    ['数理', m.math, '数理与字形在排序中的合并权重占比'],
    ['音律', m.phonetic, '音律读感在排序中的权重占比'],
    ['寓意', m.meaning, '寓意表达在排序中的权重占比']
  ];
});

const radarHtml = computed(() =>
  targets.value.length ? renderCompareRadar(props.result.original, targets.value[0]) : ''
);

const sortedTargets = computed(() =>
  [...targets.value].sort((a, b) => b.score - a.score || a.fullName.localeCompare(b.fullName, 'zh-Hans-CN'))
);

function elementsHtml(name) {
  return name.elements.map(el => elementBadge(el)).join(' / ');
}
</script>
