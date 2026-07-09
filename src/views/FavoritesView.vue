<template>
  <section class="workspace">
    <div class="toolbar panel">
      <div><h1>收藏名字</h1></div>
      <button type="button" @click="$emit('clear-favorites')">清空收藏</button>
    </div>
    <div v-if="favorites.length" class="name-grid">
      <NameCard
        v-for="item in favorites"
        :key="item.name.fullName"
        :name="item.name"
        :from-favorite="true"
        :is-favorite="true"
        @toggle-favorite="$emit('toggle-favorite', $event)"
        @remove-favorite="$emit('remove-favorite', $event)"
      />
    </div>
    <div v-else class="empty panel">还没有收藏。</div>
  </section>
</template>

<script setup>
import NameCard from '../components/NameCard.vue';
defineProps({ favorites: { type: Array, default: () => [] } });
defineEmits(['clear-favorites', 'toggle-favorite', 'remove-favorite']);
</script>
