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
          <button v-for="item in state.recent" :key="item.key" type="button"
            :disabled="operationBusy || !!namingLoadError" @click="loadRecent(item)">
            <span>{{ item.profile.surname }} · {{ styleLabel(item.profile.style) }}</span>
            <small>{{ formatLunarInputDisplay(item.profile.birthDate) }}</small>
          </button>
        </div>
      </div>
    </aside>
    <main class="main" id="main-content" tabindex="-1" ref="mainRef"
      :inert="operationBusy ? '' : null" :aria-busy="operationBusy ? 'true' : 'false'">
      <div v-if="state.toast" class="toast" role="status">{{ state.toast }}</div>
      <HomeView v-if="route === 'home'"
        :profile="state.profile"
        :analysis="state.analysis"
        :operation-busy="operationBusy"
        :analysis-load-error="analysisLoadError"
        :naming-load-error="namingLoadError"
        :preview-cancellation-epoch="previewCancellationEpoch"
        @submit="onHomeSubmit"
        @quick-compare="onQuickCompare"
        @reload-page="reloadPage"
      />
      <WorkshopView v-else-if="route === 'workshop'"
        :profile="state.profile" :analysis="state.analysis" :names="state.names"
        :favorites="state.favorites" :selected-names="state.selectedNames"
        :search="state.search"
        :workshop-sort="state.workshopSort" :workshop-grade="state.workshopGrade"
        :workshop-need="state.workshopNeed" :workshop-sancai="state.workshopSancai"
        :workshop-estimated="state.workshopEstimated" :workshop-length="state.workshopLength"
        :workshop-yong-ji="state.workshopYongJi"
        :operation-busy="operationBusy"
        :naming-load-error="namingLoadError"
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
        @reload-page="reloadPage"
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
        :operation-busy="operationBusy"
        :naming-load-error="namingLoadError"
        @submit="onCompareSubmit"
        @update:manualCompareNames="onManualCompareNamesChange"
        @update:comparePreference="v => patch({ comparePreference: v })"
        @update:compareSecondaryPreference="v => patch({ compareSecondaryPreference: v })"
        @update:comparePreferenceMix="v => patch({ comparePreferenceMix: v })"
        @toggle-favorite="onToggleFavorite"
        @toggle-select="onToggleSelect"
        @use-compare="onUseCompare"
        @remove-selected="onRemoveSelected"
        @toast="v => patch({ toast: v })"
        @invalidate-result="clearCompareResult"
        @reload-page="reloadPage"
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
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue';
import { useRouter } from './router.js';
import { useAppStore } from './store/useAppStore.js';
import {
  RuntimeLoadError,
  analyzeProfileAsync,
  compareNameAsync,
  generateNamesAsync,
  getRuntimeLoadFailure,
  subscribeRuntimeLoadFailures
} from './application/async-calculation-service.js';
import { createOperationController } from './application/explicit-operation-controller.js';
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
const operationKind = ref(null);
const operationBusy = computed(() => operationKind.value !== null);
const previewCancellationEpoch = ref(0);
const analysisRuntimeFailure = shallowRef(null);
const namingRuntimeFailure = shallowRef(null);
const analysisLoadError = computed(() => analysisRuntimeFailure.value?.message || '');
const namingLoadError = computed(() => namingRuntimeFailure.value?.message || '');
let compareResultInputKey = null;

const unsubscribeRuntimeLoadFailures = subscribeRuntimeLoadFailures(({ analysis, naming }) => {
  analysisRuntimeFailure.value = analysis;
  namingRuntimeFailure.value = naming;
});

const operationController = createOperationController({
  setBusy(kind) {
    operationKind.value = kind;
  },
  getRuntimeLoadFailure
});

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
  operationController.cancel();
  unsubscribeRuntimeLoadFailures();
});

const navItems = computed(() => [
  { route: 'home', label: '录入' },
  { route: 'workshop', label: '工作台' },
  { route: 'compare', label: '对比' },
  { route: 'favorites', label: `收藏 ${state.favorites.length}` }
]);

function styleLabel(style) { return STYLE_LABELS[style] || style || ''; }
function reloadPage() { window.location.reload(); }

watch(route, (target) => {
  operationController.cancel();
  previewCancellationEpoch.value += 1;
  if (target !== 'compare') compareError.value = '';
}, { flush: 'sync' });

// ── Event handlers ──────────────────────────────────────────

function assertSuccessfulAnalysis(analysis) {
  if (analysis?.status !== 'complete') {
    throw new RangeError(analysis?.limitation || analysis?.error || '当前出生信息不支持候选生成或姓名对比。');
  }
  return analysis;
}

async function validateAndGenerateAsync(profile) {
  const result = await generateNamesAsync(profile);
  assertSuccessfulAnalysis(result.analysis);
  return result;
}

function beginExplicitOperation(invalidateCompareResult = false) {
  previewCancellationEpoch.value += 1;
  compareError.value = '';
  if (invalidateCompareResult && state.compareResult !== null) {
    clearCompareResult();
  }
}

function clearCompareResult(updates = {}) {
  compareResultInputKey = null;
  compareError.value = '';
  patch({ ...updates, compareResult: null });
}

function onManualCompareNamesChange(value) {
  clearCompareResult({ manualCompareNames: value });
}

function compareResultMatchesProfile(profile) {
  return state.compareResult !== null
    && state.compareResult.analysis?.status === 'complete'
    && createCalculationProfileKey(state.compareResult.analysis.input) === createCalculationProfileKey(profile);
}

function createCalculationProfileKey(profile) {
  return JSON.stringify(normalizeProfile(profile));
}

function createCompareResultInputKey(profile, selectedNames, manualNames) {
  return JSON.stringify([
    createCalculationProfileKey(profile),
    selectedNames.map((name) => name.fullName),
    String(manualNames ?? '').trim()
  ]);
}

function mirrorRuntimeFailure(error) {
  if (!(error instanceof RuntimeLoadError)) return false;

  if (error.runtime === 'analysis') analysisRuntimeFailure.value = error;
  if (error.runtime === 'naming') namingRuntimeFailure.value = error;
  return true;
}

function failWithToast(error, fallback) {
  mirrorRuntimeFailure(error);
  patch({ toast: error instanceof Error ? error.message : fallback });
}

function onHomeSubmit(profile) {
  const profileSnapshot = { ...profile };
  const invalidateCompareResult = state.compareResult !== null
    && !compareResultMatchesProfile(profileSnapshot);
  return operationController.run({
    kind: 'home-generate',
    runtime: 'naming',
    before: () => beginExplicitOperation(invalidateCompareResult),
    calculate: () => validateAndGenerateAsync(profileSnapshot),
    commit(result) {
      const normalizedProfile = result.analysis.input;
      const next = upsertRecent(state, normalizedProfile);
      compareResultInputKey = null;
      patch({
        profile: normalizedProfile,
        analysis: result.analysis,
        names: result.names,
        compareResult: null,
        recent: next.recent,
        search: '',
        toast: `已生成 ${result.names.length} 个候选名`
      });
      navigate('workshop');
    },
    fail(error) {
      failWithToast(error, '出生日期无效，请重新选择。');
    }
  });
}

function onQuickCompare(profile) {
  const profileSnapshot = { ...profile };
  const invalidateCompareResult = state.compareResult !== null
    && !compareResultMatchesProfile(profileSnapshot);
  return operationController.run({
    kind: 'quick-compare',
    runtime: 'analysis',
    before: () => beginExplicitOperation(invalidateCompareResult),
    async calculate() {
      return assertSuccessfulAnalysis(await analyzeProfileAsync(profileSnapshot));
    },
    commit(analysis) {
      compareResultInputKey = null;
      patch({ profile: analysis.input, analysis, compareResult: null });
      navigate('compare');
    },
    fail(error) {
      failWithToast(error, '出生日期无效，请重新选择。');
    }
  });
}

function onGenerate() {
  const profileSnapshot = normalizeProfile({ ...state.profile });
  const invalidateCompareResult = state.compareResult !== null
    && !compareResultMatchesProfile(profileSnapshot);
  return operationController.run({
    kind: 'workshop-generate',
    runtime: 'naming',
    before: () => beginExplicitOperation(invalidateCompareResult),
    calculate: () => validateAndGenerateAsync(profileSnapshot),
    commit(result) {
      const normalizedProfile = result.analysis.input;
      const next = upsertRecent(state, normalizedProfile);
      patch({
        profile: normalizedProfile,
        analysis: result.analysis,
        names: result.names,
        recent: next.recent,
        search: '',
        toast: `已重新生成 ${result.names.length} 个候选名`
      });
    },
    fail(error) {
      failWithToast(error, '出生日期无效，请重新选择。');
    }
  });
}

function onChangeCount(count) {
  const profileSnapshot = normalizeProfile({ ...state.profile, count });
  const invalidateCompareResult = state.compareResult !== null
    && !compareResultMatchesProfile(profileSnapshot);
  return operationController.run({
    kind: 'change-count',
    runtime: 'naming',
    before: () => beginExplicitOperation(invalidateCompareResult),
    calculate: () => validateAndGenerateAsync(profileSnapshot),
    commit(result) {
      patch({
        profile: result.analysis.input,
        analysis: result.analysis,
        names: result.names,
        search: ''
      });
    },
    fail(error) {
      failWithToast(error, '出生日期无效，请重新选择。');
    }
  });
}

function onCompareSubmit({ profile, manualCompareNames, comparePreference, compareSecondaryPreference, comparePreferenceMix }) {
  const profileSnapshot = { ...profile };
  const selectedNamesSnapshot = state.selectedNames.map((name) => ({ ...name }));
  const targetNamesSnapshot = selectedNamesSnapshot.map((name) => name.fullName);
  const manualNamesSnapshot = String(manualCompareNames ?? '');
  const primaryPreferenceSnapshot = comparePreference;
  const secondaryPreferenceSnapshot = compareSecondaryPreference;
  const preferenceMixSnapshot = normalizePreferenceMix(comparePreferenceMix);
  const nextCompareResultInputKey = createCompareResultInputKey(
    profileSnapshot,
    selectedNamesSnapshot,
    manualNamesSnapshot
  );
  const invalidateCompareResult = state.compareResult !== null
    && compareResultInputKey !== nextCompareResultInputKey;

  return operationController.run({
    kind: 'formal-compare',
    runtime: 'naming',
    before: () => beginExplicitOperation(invalidateCompareResult),
    async calculate() {
      const result = await compareNameAsync({
        ...profileSnapshot,
        compareTargetNames: [...targetNamesSnapshot, manualNamesSnapshot]
      });
      assertSuccessfulAnalysis(result.analysis);
      return result;
    },
    commit(result) {
      patch({
        profile: result.analysis.input,
        comparePreference: primaryPreferenceSnapshot,
        compareSecondaryPreference: secondaryPreferenceSnapshot,
        comparePreferenceMix: preferenceMixSnapshot,
        selectedName: selectedNamesSnapshot[0] || result.target,
        selectedNames: selectedNamesSnapshot,
        manualCompareNames: manualNamesSnapshot,
        compareResult: result,
        analysis: result.analysis,
        toast: '对比完成'
      });
      compareResultInputKey = nextCompareResultInputKey;
    },
    fail(error) {
      if (mirrorRuntimeFailure(error)) {
        patch({ toast: error.message });
        return;
      }
      const message = error instanceof Error ? error.message : '出生日期无效，请重新选择。';
      compareError.value = message;
      patch({ toast: message });
    }
  });
}

function onCompareSelected() {
  if (!state.selectedNames.length) return;
  clearCompareResult({
    selectedName: state.selectedNames[0],
    toast: `已带入 ${state.selectedNames.length} 个名字`
  });
  navigate('compare');
}

function onShortlist(names) {
  clearCompareResult({
    selectedName: names[0] || null,
    selectedNames: names,
    toast: names.length ? `已精选 ${names.length} 个名字` : '当前没有可精选的名字'
  });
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
  clearCompareResult({
    selectedName: selectedNames[0] || null,
    selectedNames,
    toast: selectedNames.length ? `已选择 ${selectedNames.length} 个名字` : '已清空待对比名字'
  });
}

function onUseCompare(name) {
  clearCompareResult({
    selectedName: name,
    selectedNames: [name],
    toast: `已选择 ${name.fullName} 作为推荐名`
  });
  navigate('compare');
}

function onRemoveSelected(name) {
  const selectedNames = state.selectedNames.filter(s => s.fullName !== name.fullName);
  clearCompareResult({
    selectedName: selectedNames[0] || null,
    selectedNames,
    toast: selectedNames.length ? '已移除待对比名字' : '已清空待对比名字'
  });
}

function clearRecent() { patch({ recent: [], toast: '最近推演已清除' }); }

function loadRecent(item) {
  const profileSnapshot = normalizeProfile({ ...item.profile });
  const invalidateCompareResult = state.compareResult !== null
    && !compareResultMatchesProfile(profileSnapshot);
  return operationController.run({
    kind: 'recent-generate',
    runtime: 'naming',
    before: () => beginExplicitOperation(invalidateCompareResult),
    calculate: () => validateAndGenerateAsync(profileSnapshot),
    commit(result) {
      compareResultInputKey = null;
      patch({
        profile: result.analysis.input,
        analysis: result.analysis,
        names: result.names,
        compareResult: null,
        search: '',
        toast: '已载入最近推演'
      });
      navigate('workshop');
    },
    fail(error) {
      failWithToast(error, '最近记录中的日期无效。');
    }
  });
}
</script>
