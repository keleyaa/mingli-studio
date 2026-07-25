<template>
  <section class="bazi-chart" data-testid="bazi-chart">
    <div class="bazi-title">
      <h3>{{ isPartialPillar ? (pillars.length === 3 ? '三柱信息' : '可确认柱信息') : '四柱命盘' }}</h3>
      <span>{{ analysis.bazi.calculationNote }}</span>
      <span v-if="isPartialPillar">时柱不可用</span>
      <span v-if="unavailablePillarLabels">{{ unavailablePillarLabels }}不可用</span>
    </div>
    <div v-if="!isPartialPillar" class="solar-term-strip">
      <span>上一节：{{ analysis.bazi.solarTerms.prevJie.name }} {{ analysis.bazi.solarTerms.prevJie.at }}</span>
      <span>下一节：{{ analysis.bazi.solarTerms.nextJie.name }} {{ analysis.bazi.solarTerms.nextJie.at }}</span>
      <span v-if="analysis.bazi.solarTerms.current">当日节气：{{ analysis.bazi.solarTerms.current }}</span>
    </div>
    <div v-if="pillars.length" class="pillar-grid-traditional">
      <article v-for="pillar in pillars" :key="pillar.label" class="pillar-card-traditional">
        <span class="pillar-label">{{ pillar.label }}</span>
        <div class="pillar-row pillar-row-stem">
          <strong v-html="coloredText(pillar.stem, pillar.stemElement)"></strong>
        </div>
        <div class="pillar-row pillar-row-god">
          <span>{{ pillar.tenGod }}</span>
        </div>
        <div class="pillar-row pillar-row-branch">
          <strong v-html="coloredText(pillar.branch, pillar.branchElement)"></strong>
        </div>
        <div class="pillar-row pillar-row-stage">
          <span class="pillar-stage">{{ stageFor(pillar.label) || ' ' }}</span>
        </div>
        <div class="pillar-meta">
          <small>纳音<span v-html="renderNaYinHtml(pillar.naYin)"></span></small>
          <small>空{{ pillar.xunKong?.join('') || '' }}</small>
          <small>藏<span v-html="hiddenStemsHtml(pillar)"></span></small>
        </div>
      </article>
    </div>
    <p v-else class="pillars-unavailable">年、月、日柱在当前未知时刻下均不可确认。</p>
    <!-- 核心神煞 -->
    <section v-if="analysis.bazi.shenSha?.length" class="shensha-panel" data-testid="shensha-panel">
      <div class="shensha-title"><h4>核心神煞</h4></div>
      <div class="shensha-grid">
        <div v-for="item in analysis.bazi.shenSha" :key="item.name" :class="`shensha-card shensha-${item.type}`">
          <strong>{{ item.name }}</strong>
          <em>{{ item.branch }}</em>
          <span>{{ item.detail }}</span>
        </div>
      </div>
    </section>
    <!-- 扩展神煞 -->
    <section v-if="analysis.bazi.extendedShenSha?.length" class="shensha-panel shensha-extended" data-testid="shensha-extended">
      <div class="shensha-title"><h4>扩展神煞 (25+)</h4></div>
      <div class="shensha-grid">
        <div v-for="item in analysis.bazi.extendedShenSha" :key="item.name" :class="`shensha-card shensha-${item.type}`">
          <strong>{{ item.name }}</strong>
          <em v-if="item.branch">{{ item.branch }}</em>
          <em v-else-if="item.stem">{{ item.stem }}</em>
          <span>{{ item.detail }}</span>
        </div>
      </div>
    </section>
    <!-- 地支关系 + 十二运 -->
    <section v-if="hasBranchData" class="branch-interactions" data-testid="branch-interactions">
      <template v-if="analysis.bazi.branchInteractions?.length">
        <div class="shensha-title"><h4>地支关系</h4></div>
        <div class="interaction-grid">
          <div v-for="item in analysis.bazi.branchInteractions" :key="item.detail"
            :class="`interaction-card interaction-${item.type}`">
            <strong>{{ interactionIcon(item.type) }} {{ item.type }}</strong>
            <span>{{ item.detail }}</span>
          </div>
        </div>
      </template>
      <template v-if="analysis.bazi.twelveStages?.length">
        <div class="shensha-title"><h4>十二运（日干长生）</h4></div>
        <div class="twelve-stage-grid">
          <div v-for="item in analysis.bazi.twelveStages" :key="`${item.pillar}${item.branch}`"
            :class="`stage-card stage-${item.type}`">
            <strong>{{ item.pillar }}{{ item.branch }}</strong>
            <em>{{ item.stage }}</em>
            <span :class="`stage-type stage-type-${item.type}`">{{ item.type }}</span>
          </div>
        </div>
      </template>
    </section>
    <FortunePanel v-if="!isPartialPillar" :fortunes="analysis.bazi.fortunes" />
  </section>
</template>

<script setup>
import { computed } from 'vue';
import { coloredText, renderNaYinHtml } from '../lib/html.js';
import FortunePanel from './FortunePanel.vue';

const props = defineProps({ analysis: { type: Object, required: true } });

const isPartialPillar = computed(() => props.analysis?.status === 'partial');
const pillars = computed(() =>
  ['year', 'month', 'day', 'hour'].map(k => props.analysis.bazi.pillars[k]).filter(Boolean)
);
const unavailablePillarLabels = computed(() => {
  const labels = { year: '年柱', month: '月柱', day: '日柱' };
  return (props.analysis?.bazi?.unavailablePillars || [])
    .filter(key => key !== 'hour')
    .map(key => labels[key])
    .filter(Boolean)
    .join('、');
});

function stageFor(label) {
  return (props.analysis.bazi.twelveStages || []).find(s => s.pillar === label)?.stage || '';
}

function hiddenStemsHtml(pillar) {
  return (pillar.hiddenStems || []).map(h => coloredText(h.stem, h.element)).join('');
}

const hasBranchData = computed(() =>
  props.analysis.bazi.branchInteractions?.length || props.analysis.bazi.twelveStages?.length
);

function interactionIcon(type) {
  return { '冲': '⚡', '合': '🤝', '害': '⚠', '刑': '⚖' }[type] || '';
}
</script>
