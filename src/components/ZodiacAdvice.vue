<template>
  <section v-if="advice" class="zodiac-advice mingli-paper" data-testid="zodiac-advice">
    <div class="paper-title"><span>生肖{{ zodiac }} · 起名喜忌</span></div>
    <div class="zodiac-advice-body">
      <div class="zodiac-likes">
        <strong>宜用偏旁</strong>
        <span>{{ advice.likesWhy }}</span>
        <p class="zodiac-rads">
          <i v-for="c in [...advice.likes]" :key="c">{{ c }}</i>
        </p>
      </div>
      <div class="zodiac-dislikes">
        <strong>忌用偏旁</strong>
        <span>{{ advice.dislikesWhy }}</span>
        <p class="zodiac-rads">
          <i v-for="c in [...advice.dislikes]" :key="c">{{ c }}</i>
        </p>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue';
import { getZodiacNamingAdvice } from '../domain/zodiac.js';

const props = defineProps({ analysis: { type: Object, required: true } });
const zodiac = computed(() => props.analysis.bazi?.zodiac);
const advice = computed(() => zodiac.value ? getZodiacNamingAdvice(zodiac.value) : null);
</script>
