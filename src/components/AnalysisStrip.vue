<template>
  <section class="analysis-strip panel">
    <div><span>农历</span><strong>{{ analysis.bazi.lunarDateLabel }}</strong></div>
    <div><span>换算公历</span><strong>{{ analysis.bazi.solarDateLabel || '' }}</strong></div>
    <div><span>生肖</span><strong>{{ analysis.bazi.zodiac }}</strong></div>
    <div><span>输入时辰</span><strong class="inline-elements" v-html="inputHourHtml"></strong></div>
    <div><span>时辰</span><strong class="inline-elements" v-html="hourHtml"></strong></div>
    <div><span>时制</span><strong>{{ analysis.bazi.timeModeLabel }}</strong></div>
    <div><span>日元</span><strong class="inline-elements" v-html="dayMasterHtml"></strong></div>
    <div><span>格局</span><strong>{{ analysis.bazi.pattern?.pattern || '未判' }}</strong></div>
    <div><span>旺衰</span><strong>{{ analysis.bazi.dayStrength?.level || '未判' }}</strong></div>
    <div><span>四柱</span><strong class="inline-elements" v-html="pillarsHtml"></strong></div>
    <div><span>节令</span><strong>{{ analysis.bazi.solarTerms.prevJie.name }} → {{ analysis.bazi.solarTerms.nextJie.name }}</strong></div>
    <div><span>纳音</span><strong class="inline-elements" v-html="naYinHtml"></strong></div>
    <div><span>优先补益</span><strong class="inline-elements" v-html="topNeedsHtml"></strong></div>
  </section>
</template>

<script setup>
import { computed } from 'vue';
import { coloredText, elementBadge, renderNaYinHtml, renderPillarInlineHtml, branchElement } from '../lib/html.js';

const props = defineProps({ analysis: { type: Object, required: true } });
const b = computed(() => props.analysis.bazi);

const inputHourHtml = computed(() => coloredText(b.value.inputHourBranch, branchElement(b.value.inputHourBranch)));
const hourHtml = computed(() => coloredText(b.value.hourBranch, b.value.hourElement));
const pillarsHtml = computed(() =>
  ['year', 'month', 'day', 'hour'].map(k => renderPillarInlineHtml(b.value.pillars[k])).join(' ')
);
const naYinHtml = computed(() =>
  ['year', 'month', 'day', 'hour'].map(k => renderNaYinHtml(b.value.pillars[k].naYin)).join(' · ')
);
const topNeedsHtml = computed(() =>
  (props.analysis.needs || []).slice(0, 2).map(el => elementBadge(el)).join('、')
);
const dayMasterHtml = computed(() => {
  const stem = b.value?.dayStem || '';
  const element = b.value?.pillars?.day?.stemElement || '';
  if (!stem || !element) return b.value?.dayMaster || '';
  return `${coloredText(stem, element)}${elementBadge(element)}`;
});
</script>
