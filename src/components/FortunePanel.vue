<template>
  <section v-if="fortunes?.profiles?.length" class="fortune-panel" data-testid="fortune-panel">
    <button type="button" class="fortune-toggle" @click="toggle" :aria-expanded="String(open)">
      <div class="fortune-title">
        <h4>大运流年</h4>
        <span>{{ modeLabel }}</span>
      </div>
      <span class="fortune-arrow" aria-hidden="true">{{ open ? '▼' : '▶' }}</span>
    </button>
    <div v-show="open" class="fortune-body">
      <div class="fortune-grid">
        <article v-for="profile in fortunes.profiles" :key="profile.label" class="fortune-card">
          <div class="fortune-card-head">
            <strong>{{ profile.label }}</strong>
            <span>{{ profile.forward ? '顺行' : '逆行' }} · 起运 {{ profile.startAgeText }}</span>
          </div>
          <p>起运时间：{{ profile.startAt }}</p>
          <p v-if="profile.currentFlow">
            当前流年：{{ profile.currentFlow.year }}
            <span v-html="ganZhiHtml(profile.currentFlow)"></span>
            （<span v-html="renderNaYinHtml(profile.currentFlow.naYin)"></span>）
          </p>
          <div class="dayun-list">
            <div v-for="item in profile.daYun.slice(0, 4)" :key="item.startAge">
              <span>{{ item.startAge }}-{{ item.endAge }}岁</span>
              <strong v-html="ganZhiHtml(item)"></strong>
              <em>{{ item.startYear }}-{{ item.endYear }}</em>
              <small>纳音<span v-html="renderNaYinHtml(item.naYin)"></span></small>
            </div>
          </div>
          <div class="flow-year-list">
            <span v-for="item in profile.nextFlowYears" :key="item.year">
              {{ item.year }} <span v-html="ganZhiHtml(item)"></span>
            </span>
          </div>
          <div v-if="profile.tenYearForecast?.length" class="ten-year-forecast">
            <strong>十年流年详批</strong>
            <div class="ten-year-grid">
              <div v-for="item in profile.tenYearForecast.slice(0, 10)" :key="item.year" class="ten-year-card">
                <span>{{ item.year }}</span>
                <strong v-html="ganZhiHtml(item)"></strong>
                <small>{{ item.naYin || '' }}</small>
                <em>{{ item.age }}岁</em>
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, computed } from 'vue';
import { renderNaYinHtml, renderGanZhiHtml } from '../lib/html.js';

const props = defineProps({ fortunes: { type: Object, default: null } });
const open = ref(false);

const modeLabel = computed(() =>
  props.fortunes?.mode === 'dual'
    ? '当前为中性偏向，暂列男命/女命两套参考。'
    : '按当前性别偏向排布。'
);

function toggle() { open.value = !open.value; }
function ganZhiHtml(item) { return renderGanZhiHtml(item); }
</script>
