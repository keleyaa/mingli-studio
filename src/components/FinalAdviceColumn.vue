<template>
  <section class="final-advice-column">
    <strong>{{ label }}</strong>
    <article v-for="item in items" :key="item.name.fullName">
      <h4>{{ item.name.fullName }}</h4>
      <div class="fit-row">
        <span>偏好命中 {{ item.fit }}%</span>
        <i><b :style="{ width: item.fit + '%' }"></b></i>
      </div>
      <p>{{ item.reason }}</p>
    </article>
    <p v-if="!items.length" class="muted">当前暂无建议。</p>
  </section>
</template>

<script setup>
defineProps({ label: { type: String, required: true }, items: { type: Array, default: () => [] } });
</script>
