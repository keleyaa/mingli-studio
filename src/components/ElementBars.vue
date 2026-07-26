<template>
  <section class="bars" aria-label="五行能量">
    <div class="bars-title">
      <h3>五行能量</h3>
      <span>结合四柱、季节与时辰估算</span>
    </div>
    <div v-for="element in ELEMENTS" :key="element" class="bar-row">
      <span>{{ element }}</span>
      <div class="bar-track">
        <i :style="{ width: barWidth(element) + '%', background: ELEMENT_COLORS[element] }"></i>
      </div>
      <b>{{ energy[element] }}</b>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue';
import { ELEMENTS, ELEMENT_COLORS } from '../domain/naming-metadata.js';

const props = defineProps({ energy: { type: Object, required: true } });
const max = computed(() => Math.max(...Object.values(props.energy)));
function barWidth(element) {
  return Math.round((props.energy[element] / max.value) * 100);
}
</script>
