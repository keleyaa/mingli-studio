<template>
  <article class="compare-result-item">
    <div class="compare-name-head">
      <div>
        <span>{{ label }}</span>
        <h3>{{ name.fullName }}</h3>
      </div>
      <strong>{{ name.score }}</strong>
    </div>
    <div class="tags">
      <span>{{ name.grade }}</span>
      <span class="element-tag" v-html="elementsHtml"></span>
      <span>{{ name.strokes.given.join('+') }}画</span>
      <span v-if="showConfidence" class="confidence-tag">字库置信{{ name.confidence }}%</span>
    </div>
    <!-- Selection reasons -->
    <div class="reason-row">
      <span v-for="r in reasons" :key="r" class="reason-tag" v-html="colorElementsInText(r)"></span>
    </div>
    <!-- Delta vs baseline -->
    <div v-if="baseline" class="compare-delta">
      <span>维度差值（相对原名）</span>
      <div class="compare-delta-grid">
        <b v-for="[lbl, val] in deltaRows" :key="lbl">{{ lbl }}{{ sign(val) }}</b>
      </div>
    </div>
    <p class="meaning" v-html="colorElementsInText(name.meaning)"></p>
    <details class="name-details" open>
      <summary>五格三才与专业研判</summary>
      <WugePanel :name="name" />
      <AssessmentPanel :name="name" />
    </details>
  </article>
</template>

<script setup>
import { computed } from 'vue';
import { colorElementsInText, elementBadge } from '../lib/html.js';
import WugePanel from './WugePanel.vue';
import AssessmentPanel from './AssessmentPanel.vue';

const props = defineProps({
  label: { type: String, required: true },
  name: { type: Object, required: true },
  analysis: { type: Object, default: null },
  baseline: { type: Object, default: null }
});

const elementsHtml = computed(() => props.name.elements.map(el => elementBadge(el)).join(' / '));
const showConfidence = computed(() => Number.isFinite(Number(props.name?.confidence)) && props.name.confidence < 100);

const reasons = computed(() => {
  const r = [];
  const matched = props.analysis?.needs?.slice(0, 2).filter(el => props.name.elements.includes(el)) || [];
  if (matched.length) r.push(`命局补${matched.join('、')}`);
  if (props.name.sancaiEval?.label) r.push(`三才${props.name.sancaiEval.label}`);
  r.push(`五格吉数${props.name.wugeLucky?.lucky || 0}/${props.name.wugeLucky?.total || 5}`);
  if (props.name.confidence < 100) r.push(`字库置信${props.name.confidence}%`);
  if (props.name.estimatedChars?.length) r.push(`含估算字${props.name.estimatedChars.join('、')}`);
  return r;
});

const deltaRows = computed(() => {
  if (!props.baseline) return [];
  return [
    ['总分', props.name.score - props.baseline.score],
    ['五行', props.name.breakdown.element - props.baseline.breakdown.element],
    ['音律', props.name.breakdown.phonetic - props.baseline.breakdown.phonetic],
    ['数理', props.name.breakdown.strokes - props.baseline.breakdown.strokes],
    ['寓意', props.name.breakdown.meaning - props.baseline.breakdown.meaning],
    ['字形', props.name.breakdown.shape - props.baseline.breakdown.shape]
  ];
});

function sign(v) { return v > 0 ? `+${v}` : `${v}`; }
</script>
