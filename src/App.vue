<template>
  <div class="shell">
    <aside class="sidebar">
      <div class="brand">
        <div class="seal" aria-hidden="true">明</div>
        <div>
          <strong>明理起名</strong>
          <span>姓名推演工作台</span>
        </div>
      </div>
      <nav class="nav" aria-label="主导航">
        <button v-for="item in navItems" :key="item.route" type="button"
          :class="{ active: route === item.route }" @click="navigate(item.route)">{{ item.label }}</button>
      </nav>
      <div class="side-block">
        <div class="side-title">
          <h2>最近推演</h2>
          <button v-if="state.recent.length" type="button" @click="clearRecent">清除</button>
        </div>
        <div v-if="!state.recent.length" class="muted" style="padding:8px 0;font-size:13px">暂无记录</div>
        <div v-else class="recent-list">
          <button v-for="item in state.recent" :key="item.key" type="button" @click="loadRecent(item)">
            <span>{{ item.profile.surname }} · {{ styleLabel(item.profile.style) }}</span>
            <small>{{ formatLunarInputDisplay(item.profile.birthDate) }}</small>
          </button>
        </div>
      </div>
    </aside>
    <main class="main" id="main-content" tabindex="-1" ref="mainRef">
      <div v-if="state.toast" class="toast" role="status">{{ state.toast }}</div>
      <HomeView v-if="route === 'home'" :profile="state.profile"
        @submit="onHomeSubmit" @quick-compare="onQuickCompare" />
      <WorkshopView v-else-if="route === 'workshop'"
        :profile="state.profile" :analysis="state.analysis" :names="state.names"
        :favorites="state.favorites" :selected-names="state.selectedNames"
        :search="state.search"
        :workshop-sort="state.workshopSort" :workshop-grade="state.workshopGrade"
        :workshop-need="state.workshopNeed" :workshop-sancai="state.workshopSancai"
        :workshop-estimated="state.workshopEstimated" :workshop-length="state.workshopLength"
        :workshop-yong-ji="state.workshopYongJi"
        @update:search="v => patch({ search: v })"
        @update:workshopSort="v => patch({ workshopSort: v })"
        @update:workshopGrade="v => patch({ workshopGrade: v })"
        @update:workshopNeed="v => patch({ workshopNeed: v })"
        @update:workshopSancai="v => patch({ workshopSancai: v })"
        @update:workshopEstimated="v => patch({ workshopEstimated: v })"
        @update:workshopLength="v => patch({ workshopLength: v })"
        @update:workshopYongJi="v => patch({ workshopYongJi: v })"
        @generate="onGenerate"
        @compare-selected="onCompareSelected"
        @shortlist="onShortlist"
        @change-count="onChangeCount"
        @toggle-favorite="onToggleFavorite"
        @toggle-select="onToggleSelect"
        @use-compare="onUseCompare"
        @toast="v => patch({ toast: v })"
      />
      <CompareView v-else-if="route === 'compare'"
        :profile="state.profile" :analysis="state.analysis"
        :favorites="state.favorites" :selected-names="state.selectedNames"
        :manual-compare-names="state.manualCompareNames"
        :compare-result="state.compareResult"
        :compare-error="compareError"
        :compare-preference="state.comparePreference"
        :compare-secondary-preference="state.compareSecondaryPreference"
        :compare-preference-mix="state.comparePreferenceMix"
        @submit="onCompareSubmit"
        @update:manualCompareNames="v => patch({ manualCompareNames: v })"
        @update:comparePreference="v => patch({ comparePreference: v })"
        @update:compareSecondaryPreference="v => patch({ compareSecondaryPreference: v })"
        @update:comparePreferenceMix="v => patch({ comparePreferenceMix: v })"
        @toggle-favorite="onToggleFavorite"
        @toggle-select="onToggleSelect"
        @use-compare="onUseCompare"
        @remove-selected="onRemoveSelected"
        @toast="v => patch({ toast: v })"
      />
      <FavoritesView v-else-if="route === 'favorites'" :favorites="state.favorites"
        @clear-favorites="patch({ favorites: [], toast: '收藏已清空' })"
        @toggle-favorite="onToggleFavorite"
        @remove-favorite="name => patch({ favorites: state.favorites.filter(f => f.name.fullName !== name.fullName), toast: '已移除' })"
      />
    </main>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRouter } from './router.js';
import { useAppStore } from './store/useAppStore.js';
import { generateNames, compareName } from './engine.js';
import { analyzeProfile } from './engine.js';
import { normalizeProfile } from './domain/profile.js';
import { createFavorite, upsertRecent } from './domain/storage.js';
import { normalizePreferenceMix } from './domain/compare-engine.js';
import { STYLE_LABELS } from './domain/naming-metadata.js';
import { formatLunarInputDisplay } from './lib/format.js';
import HomeView from './views/HomeView.vue';
import WorkshopView from './views/WorkshopView.vue';
import CompareView from './views/CompareView.vue';
import FavoritesView from './views/FavoritesView.vue';

const { route, navigate } = useRouter();
const { state, patch } = useAppStore();
const compareError = ref('');

// The "跳到主要内容" skip link only changes the URL hash, which does not by
// itself move keyboard focus (hash-linking to a non-anchor element is not
// reliably focused by browsers). Explicitly focus <main> whenever the hash
// points at it, both on initial load (deep link) and on subsequent activations.
const mainRef = ref(null);

function focusMainIfSkipped() {
  if (window.location.hash === '#main-content') {
    mainRef.value?.focus();
  }
}

onMounted(() => {
  focusMainIfSkipped();
  window.addEventListener('hashchange', focusMainIfSkipped);
});

onUnmounted(() => {
  window.removeEventListener('hashchange', focusMainIfSkipped);
});

const navItems = computed(() => [
  { route: 'home', label: '录入' },
  { route: 'workshop', label: '工作台' },
  { route: 'compare', label: '对比' },
  { route: 'favorites', label: `收藏 ${state.favorites.length}` }
]);

function styleLabel(style) { return STYLE_LABELS[style] || style || ''; }

watch(route, (target) => {
  if (target !== 'compare') compareError.value = '';
});

// ── Event handlers ──────────────────────────────────────────

function assertSuccessfulAnalysis(analysis) {
  if (analysis?.status !== 'complete') {
    throw new RangeError(analysis?.limitation || analysis?.error || '当前出生信息不支持候选生成或姓名对比。');
  }
  return analysis;
}

function validateAndGenerate(profile) {
  const result = generateNames(profile);
  assertSuccessfulAnalysis(result.analysis);
  return result;
}

function onHomeSubmit(profile) {
  try {
    const result = validateAndGenerate(profile);
    const normalizedProfile = result.analysis.input;
    const next = upsertRecent(state, normalizedProfile);
    compareError.value = '';
    patch({ profile: normalizedProfile, analysis: result.analysis, names: result.names, compareResult: null, recent: next.recent, search: '', toast: `已生成 ${result.names.length} 个候选名` });
    navigate('workshop');
  } catch (e) {
    compareError.value = '';
    patch({ compareResult: null, toast: e instanceof Error ? e.message : '出生日期无效，请重新选择。' });
  }
}

function onQuickCompare(profile) {
  try {
    const analysis = assertSuccessfulAnalysis(analyzeProfile(profile));
    compareError.value = '';
    patch({ profile: analysis.input, compareResult: null });
    navigate('compare');
  } catch (e) {
    compareError.value = '';
    patch({ compareResult: null, toast: e instanceof Error ? e.message : '出生日期无效，请重新选择。' });
  }
}

function onGenerate() {
  try {
    const profile = normalizeProfile(state.profile);
    const result = validateAndGenerate(profile);
    const normalizedProfile = result.analysis.input;
    const next = upsertRecent(state, normalizedProfile);
    patch({ profile: normalizedProfile, analysis: result.analysis, names: result.names, recent: next.recent, search: '', toast: `已重新生成 ${result.names.length} 个候选名` });
  } catch (e) {
    patch({ toast: e instanceof Error ? e.message : '出生日期无效，请重新选择。' });
  }
}

function onChangeCount(count) {
  try {
    const profile = normalizeProfile({ ...state.profile, count });
    const result = validateAndGenerate(profile);
    patch({ profile: result.analysis.input, analysis: result.analysis, names: result.names, search: '' });
  } catch (e) {
    patch({ toast: e instanceof Error ? e.message : '出生日期无效，请重新选择。' });
  }
}

function onCompareSubmit({ profile, manualCompareNames, comparePreference, compareSecondaryPreference, comparePreferenceMix }) {
  try {
    const selectedNames = state.selectedNames.length ? state.selectedNames : state.selectedName ? [state.selectedName] : [];
    const result = compareName({ ...profile, compareTargetNames: [...selectedNames.map(n => n.fullName), manualCompareNames] });
    assertSuccessfulAnalysis(result.analysis);
    compareError.value = '';
    patch({
      profile: result.analysis.input,
      comparePreference,
      compareSecondaryPreference,
      comparePreferenceMix: normalizePreferenceMix(comparePreferenceMix),
      selectedName: selectedNames[0] || result.target,
      selectedNames,
      manualCompareNames,
      compareResult: result,
      analysis: result.analysis,
      toast: '对比完成'
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : '出生日期无效，请重新选择。';
    compareError.value = message;
    patch({ compareResult: null, toast: message });
  }
}

function onCompareSelected() {
  if (!state.selectedNames.length) return;
  compareError.value = '';
  patch({ selectedName: state.selectedNames[0], compareResult: null, toast: `已带入 ${state.selectedNames.length} 个名字` });
  navigate('compare');
}

function onShortlist(names) {
  patch({ selectedName: names[0] || null, selectedNames: names, toast: names.length ? `已精选 ${names.length} 个名字` : '当前没有可精选的名字' });
}

function onToggleFavorite(name) {
  const exists = state.favorites.some(f => f.name.fullName === name.fullName);
  const favorites = exists
    ? state.favorites.filter(f => f.name.fullName !== name.fullName)
    : [createFavorite(name), ...state.favorites].slice(0, 40);
  patch({ favorites, toast: exists ? '已取消收藏' : '已收藏' });
}

function onToggleSelect(name) {
  const exists = state.selectedNames.some(s => s.fullName === name.fullName);
  if (!exists && state.selectedNames.length >= 6) { patch({ toast: '最多同时选择 6 个名字' }); return; }
  const selectedNames = exists
    ? state.selectedNames.filter(s => s.fullName !== name.fullName)
    : [...state.selectedNames, name];
  patch({ selectedName: selectedNames[0] || null, selectedNames, toast: selectedNames.length ? `已选择 ${selectedNames.length} 个名字` : '已清空待对比名字' });
}

function onUseCompare(name) {
  compareError.value = '';
  patch({ selectedName: name, selectedNames: [name], compareResult: null, toast: `已选择 ${name.fullName} 作为推荐名` });
  navigate('compare');
}

function onRemoveSelected(name) {
  const selectedNames = state.selectedNames.filter(s => s.fullName !== name.fullName);
  patch({ selectedName: selectedNames[0] || null, selectedNames, compareResult: null, toast: selectedNames.length ? '已移除待对比名字' : '已清空待对比名字' });
}

function clearRecent() { patch({ recent: [], toast: '最近推演已清除' }); }

function loadRecent(item) {
  try {
    const profile = normalizeProfile(item.profile);
    const result = validateAndGenerate(profile);
    compareError.value = '';
    patch({ profile: result.analysis.input, analysis: result.analysis, names: result.names, compareResult: null, search: '', toast: '已载入最近推演' });
    navigate('workshop');
  } catch (e) {
    compareError.value = '';
    patch({ compareResult: null, toast: e instanceof Error ? e.message : '最近记录中的日期无效。' });
  }
}
</script>
