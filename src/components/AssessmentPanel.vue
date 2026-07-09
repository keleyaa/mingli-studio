<template>
  <section v-if="name.assessment" class="assessment" data-testid="assessment">
    <div class="assessment-head">
      <strong>专业研判</strong>
      <span>{{ name.assessment.level }}</span>
    </div>
    <p v-html="colorElementsInText(name.assessment.focus)"></p>
    <div v-if="name.assessment.quantModel" class="assessment-quant">
      <span>量化口径：</span>
      <div class="weight-chip-row">
        <span v-for="[label, value, tip] in quantChips" :key="label" class="weight-chip" :title="tip">{{ label }}{{ value }}</span>
      </div>
    </div>
    <p v-else-if="name.assessment.quantHint" class="assessment-quant">{{ name.assessment.quantHint }}</p>
    <div class="assessment-grid">
      <span v-for="item in name.assessment.strengths" :key="item" v-html="colorElementsInText(item)"></span>
    </div>
    <div v-if="name.assessment.cautions.length" class="assessment-cautions">
      <span v-for="item in name.assessment.cautions" :key="item">风险提示：<span v-html="colorElementsInText(item)"></span></span>
    </div>
    <p class="assessment-advice">适用建议：<span v-html="colorElementsInText(name.assessment.advice)"></span></p>
  </section>
</template>

<script setup>
import { computed } from 'vue';
import { colorElementsInText } from '../lib/html.js';

const props = defineProps({ name: { type: Object, required: true } });

const quantChips = computed(() => {
  const m = props.name.assessment?.quantModel;
  if (!m) return [];
  return [
    ['命局', `${m.elementHit}%`, '当前名字对命局优先补益的命中比例'],
    ['数理', m.math, '数理与字形的综合稳度'],
    ['音律', m.phonetic, '名字连读与声调节奏评分'],
    ['寓意', m.meaning, '字义和风格匹配评分'],
    ['综合', m.score, '该名字最终综合评分']
  ];
});
</script>
