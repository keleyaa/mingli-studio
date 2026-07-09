<template>
  <div class="wuge mingli-paper" data-testid="wuge">
    <div class="paper-title">
      <span>五格剖象 · 三才五行</span>
      <b>{{ name.score }}分</b>
    </div>
    <div class="paper-section">
      <div class="paper-section-title">姓名拆字</div>
      <div class="paper-char-grid">
        <div v-for="part in nameParts" :key="part.role" class="paper-char-cell">
          <span class="char-role">{{ part.role }}</span>
          <b class="char-glyph">{{ part.char }}</b>
          <span class="char-strokes">{{ part.strokes }}画</span>
          <span :class="`element element-${part.element}`">{{ part.element }}</span>
        </div>
      </div>
    </div>
    <div class="paper-section">
      <div class="paper-section-title">五格数理</div>
      <div v-for="[label, value, domain] in wugeRows" :key="label" class="paper-wuge-row">
        <div class="wuge-main">
          <span class="wuge-label">{{ label }}<em>{{ domain }}</em></span>
          <b class="wuge-num">{{ value }}</b>
          <em :class="`element element-${numberElement(value)}`">{{ numberElement(value) }}</em>
          <i :class="['num-tag', getNumberMeaning(value).lucky ? 'lucky' : 'unlucky']">
            {{ getNumberMeaning(value).lucky ? '吉' : '凶' }}
          </i>
        </div>
        <div class="wuge-detail">{{ getNumberMeaning(value).meaning }}</div>
      </div>
      <div class="wuge-summary">
        吉数{{ luckyCount }}/{{ name.wugeLucky?.total || 5 }} · 总格{{ name.wuge.zongge }}属<span :class="`element element-${numberElement(name.wuge.zongge)}`">{{ numberElement(name.wuge.zongge) }}</span>
      </div>
    </div>
    <div class="paper-section">
      <div class="paper-section-title">三才配置</div>
      <div class="paper-sancai">
        <span class="sancai-large" v-html="sancaiHtml"></span>
        <b class="sancai-label">{{ name.sancaiEval?.label || '—' }}</b>
        <span v-if="name.sancaiEval?.detail" class="sancai-detail">{{ name.sancaiEval.detail }}</span>
      </div>
    </div>
    <div v-if="name.hexagram" class="hexagram-strip">
      <b>{{ name.hexagram.symbol }} {{ name.hexagram.name }}</b>
      <span>{{ name.hexagram.judgment }}</span>
      <i :class="`hexagram-fortune hexagram-${name.hexagram.fortune}`">{{ name.hexagram.fortune }}</i>
      <p>{{ name.hexagram.detail }}</p>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { numberElement, getNumberMeaning } from '../domain/wuge.js';
import { elementBadge } from '../lib/html.js';

const props = defineProps({ name: { type: Object, required: true } });

const nameParts = computed(() => {
  const { name } = props;
  return [
    { role: '姓', char: name.surname, strokes: name.strokes.surname, element: numberElement(name.strokes.surname) },
    ...[...name.givenName].map((char, i) => ({
      role: i === 0 ? '名一' : i === 1 ? '名二' : '名三',
      char,
      strokes: name.strokes.given[i] || 1,
      element: name.elements[i] || numberElement(name.strokes.given[i] || 1)
    }))
  ];
});

const wugeRows = computed(() => [
  ['天格', props.name.wuge.tiange, '祖运'],
  ['人格', props.name.wuge.renge, '主运'],
  ['地格', props.name.wuge.dige, '前运'],
  ['外格', props.name.wuge.waige, '副运'],
  ['总格', props.name.wuge.zongge, '后运']
]);

const luckyCount = computed(() => props.name.wugeLucky?.lucky || 0);

const sancaiHtml = computed(() => {
  const text = props.name.sancai?.text;
  if (!text) return '未定';
  return [...text].map(el => elementBadge(el)).join('');
});
</script>
