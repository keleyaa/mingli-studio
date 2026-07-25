<template>
  <div v-if="analysis.status === 'blocked' || analysis.error" class="empty error">{{ analysis.error }}</div>
  <div v-else-if="analysis.status === 'partial'" class="reading partial-reading">
    <p>{{ analysis.limitation }}</p>
    <BaziChart :analysis="analysis" />
  </div>
  <div v-else class="reading">
    <p v-html="colorElementsInText(analysis.summary, analysis)"></p>
    <p v-if="hourBasis" class="hour-basis">{{ hourBasis }}</p>
    <div class="pill-row">
      <span>生肖 {{ analysis.bazi.zodiac }}</span>
      <span>输入<span v-html="coloredText(analysis.bazi.inputHourBranch, branchEl(analysis.bazi.inputHourBranch))"></span>时</span>
      <span><span v-html="coloredText(analysis.bazi.hourBranch, analysis.bazi.hourElement)"></span>时</span>
      <span>{{ analysis.bazi.timeModeLabel }}</span>
      <span>日主 <span v-html="dayMasterHtml"></span></span>
      <span>{{ analysis.bazi.pattern?.pattern || '' }}</span>
      <span v-if="patternQualityBadge" :class="['quality-badge', patternQualityClass]">{{ patternQualityBadge }}</span>
      <span>旺衰 {{ analysis.bazi.dayStrength?.level || '未判' }}</span>
      <span>需补 <span v-html="topNeedsHtml"></span></span>
    </div>
    <div v-if="analysis.bazi.pattern" class="pattern-strip">
      <p v-html="colorElementsInText(analysis.bazi.pattern.detail, analysis)"></p>
    </div>
    <div v-if="analysis.yongJi" class="yongji-strip" data-testid="yongji-strip">
      <p v-html="colorElementsInText(analysis.bazi.dayStrength?.detail || '', analysis)"></p>
      <p v-html="colorElementsInText(analysis.yongJi.summary, analysis)"></p>
      <div class="yongji-badges">
        <span><i>用</i><span v-html="badgesHtml(analysis.yongJi.yongShen)"></span></span>
        <span><i>喜</i><span v-html="badgesHtml(analysis.yongJi.xiShen) || '—'"></span></span>
        <span><i>忌</i><span v-html="badgesHtml(analysis.yongJi.jiShen) || '—'"></span></span>
      </div>
    </div>
    <StrategyStrip v-if="analysis.namingStrategy" :strategy="analysis.namingStrategy" />
    <BaziChart :analysis="analysis" />
    <div class="energy-viz-row">
      <ElementBars :energy="analysis.energy" />
      <div v-html="radarHtml"></div>
    </div>
    <ZodiacAdvice :analysis="analysis" />
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { colorElementsInText, coloredText, elementBadge, branchElement } from '../lib/html.js';
import { renderElementRadar } from '../lib/radar-svg.js';
import BaziChart from './BaziChart.vue';
import ElementBars from './ElementBars.vue';
import StrategyStrip from './StrategyStrip.vue';
import ZodiacAdvice from './ZodiacAdvice.vue';

const props = defineProps({ analysis: { type: Object, required: true } });

const hourBasis = computed(() => {
  const b = props.analysis?.bazi;
  if (!b?.inputHourBranch || !b?.hourBranch) return '';
  if (b.useTrueSolarTime) {
    const solarHour = Number(b.trueSolarHour);
    const timeText = Number.isFinite(solarHour) ? `${solarHour.toFixed(2)}时` : '已校正时刻';
    if (b.inputHourBranch !== b.hourBranch)
      return `按真太阳时校正：输入${b.inputHourBranch}时，换算${timeText}，时柱按${b.hourBranch}时起。`;
    return `按真太阳时校正：输入${b.inputHourBranch}时，换算${timeText}，时柱与输入一致。`;
  }
  return `按标准时排盘：时柱按输入${b.inputHourBranch}时起。`;
});

const dayMasterHtml = computed(() => {
  const stem = props.analysis?.bazi?.dayStem || '';
  const element = props.analysis?.bazi?.pillars?.day?.stemElement || '';
  if (!stem || !element) return props.analysis?.bazi?.dayMaster || '';
  return `${coloredText(stem, element)}${elementBadge(element)}`;
});

const topNeedsHtml = computed(() =>
  (props.analysis.needs || []).slice(0, 2).map(el => elementBadge(el)).join('、')
);

const radarHtml = computed(() => renderElementRadar(props.analysis.energy));

const patternQualityBadge = computed(() => {
  const q = props.analysis.bazi?.pattern?.quality;
  if (q === '破格') return '破格';
  if (q === '待救应') return '待救应';
  return '';
});

const patternQualityClass = computed(() => {
  const q = props.analysis.bazi?.pattern?.quality;
  if (q === '破格') return 'badge-danger';
  if (q === '待救应') return 'badge-warn';
  return '';
});

function branchEl(branch) { return branchElement(branch); }

function badgesHtml(arr) {
  return arr?.map(el => elementBadge(el)).join('') || '';
}
</script>
