<template>
  <section v-if="strategy?.primary" class="strategy-strip" data-testid="strategy-strip">
    <div class="strategy-head">
      <strong>起名策略：{{ strategy.primary.name }}</strong>
      <span>{{ strategy.summary }}</span>
    </div>
    <div class="strategy-targets">
      <span>目标元素：<span v-html="targetsHtml"></span></span>
      <i v-if="strategy.primary.yongJiAlign === 'aligned'" class="strategy-aligned">✓ 与用神一致</i>
    </div>
    <div v-if="strategy.alternatives?.length" class="strategy-alt">
      备选策略：
      <em v-for="s in strategy.alternatives" :key="s.name">{{ s.name }}（{{ s.reasoning }}）</em>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue';
import { elementBadge } from '../lib/html.js';

const props = defineProps({ strategy: { type: Object, required: true } });
const targetsHtml = computed(() =>
  (props.strategy.primary?.targetElements || []).map(e => elementBadge(e)).join(' ')
);
</script>
