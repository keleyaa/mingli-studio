<template>
  <article class="name-card" :data-name="name.fullName">
    <div class="name-head">
      <div>
        <h2>
          {{ name.fullName }}
          <button type="button" class="speak-btn" @click="speak" :disabled="disabled"
            aria-label="朗读名字" title="朗读">🔊</button>
        </h2>
        <p v-html="colorElementsInText(name.note)"></p>
      </div>
      <strong class="score">{{ name.score }}</strong>
    </div>
    <div class="tags">
      <span>{{ name.grade }}</span>
      <span class="element-tag" v-html="elementsHtml"></span>
      <span>{{ name.strokes.given.join('+') }}画</span>
      <span v-if="showConfidence" class="confidence-tag">字库置信{{ confidenceValue }}%</span>
      <span v-else-if="name.confidence >= 100" class="confidence-tag">字库置信高</span>
    </div>
    <!-- 用神命中标记 -->
    <div v-if="yongJiChips.length" class="yongji-chips">
      <span v-for="chip in yongJiChips" :key="chip.text" :class="['yongji-chip', chip.type]">{{ chip.text }}</span>
    </div>
    <p class="meaning" v-html="colorElementsInText(name.meaning)"></p>
    <div class="metrics">
      <div title="用神契合度"><span>用神</span><b>{{ name.breakdown.yongJi }}</b></div>
      <div><span>五行</span><b>{{ name.breakdown.element }}</b></div>
      <div><span>音律</span><b>{{ name.breakdown.phonetic }}</b></div>
      <div><span>数理</span><b>{{ name.breakdown.strokes }}</b></div>
      <div><span>寓意</span><b>{{ name.breakdown.meaning }}</b></div>
    </div>
    <details class="name-details">
      <summary>五格三才与专业研判</summary>
      <WugePanel :name="name" />
      <AssessmentPanel :name="name" />
    </details>
    <p v-if="name.scoringModel?.note" class="score-model">{{ name.scoringModel.note }}</p>
    <div class="card-actions">
      <label v-if="!fromFavorite" class="select-name">
        <input type="checkbox" :checked="isSelected" :disabled="disabled" @change="$emit('toggle-select', name)" />
        <span>加入对比</span>
      </label>
      <button type="button" :disabled="disabled" @click="$emit('toggle-favorite', name)">
        {{ isFavorite ? '已收藏' : '收藏' }}
      </button>
      <button v-if="fromFavorite" type="button" :disabled="disabled" @click="$emit('remove-favorite', name)">移除</button>
      <button v-else type="button" :disabled="disabled" @click="$emit('use-compare', name)">拿去对比</button>
    </div>
  </article>
</template>

<script setup>
import { computed } from 'vue';
import { colorElementsInText, elementBadge } from '../lib/html.js';
import WugePanel from './WugePanel.vue';
import AssessmentPanel from './AssessmentPanel.vue';

const props = defineProps({
  name: { type: Object, required: true },
  isFavorite: { type: Boolean, default: false },
  isSelected: { type: Boolean, default: false },
  fromFavorite: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false }
});

defineEmits(['toggle-favorite', 'toggle-select', 'use-compare', 'remove-favorite']);

const elementsHtml = computed(() =>
  props.name.elements.map(el => elementBadge(el)).join(' / ')
);

const confidenceValue = computed(() => Number(props.name?.confidence));
const showConfidence = computed(() =>
  Number.isFinite(confidenceValue.value) && confidenceValue.value < 100
);

// 用神命中 chips
const yongJiChips = computed(() => {
  const hit = props.name.yongJiHit;
  if (!hit) return [];
  const chips = [];
  if (hit.yong?.length) chips.push({ text: `用✓ ${hit.yong.join('')}`, type: 'chip-yong' });
  if (hit.xi?.length) chips.push({ text: `喜 ${hit.xi.join('')}`, type: 'chip-xi' });
  if (hit.ji?.length) chips.push({ text: `忌✗ ${hit.ji.join('')}`, type: 'chip-ji' });
  return chips;
});

function speak() {
  if (props.disabled) return;
  const text = props.name.fullName;
  if (!text || typeof speechSynthesis === 'undefined') return;
  const utt = new SpeechSynthesisUtterance(text);
  utt.lang = 'zh-CN';
  utt.rate = 0.8;
  const voices = speechSynthesis.getVoices();
  const zhVoice = voices.find(v => v.lang.startsWith('zh')) || voices.find(v => v.lang === 'zh-CN');
  if (zhVoice) utt.voice = zhVoice;
  speechSynthesis.cancel();
  speechSynthesis.speak(utt);
}
</script>
