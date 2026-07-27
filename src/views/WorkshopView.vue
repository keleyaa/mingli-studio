<template>
  <section class="workspace">
    <div class="toolbar panel">
      <div>
        <h1>{{ profile.surname }}姓候选</h1>
      </div>
      <div class="toolbar-actions">
        <label class="inline-control">
          <span>数量</span>
          <select :value="draftCount" @change="changeCount"
            :disabled="operationBusy || !!namingLoadError" data-testid="workshop-count">
            <option value="20">20 个</option>
            <option value="40">40 个</option>
            <option value="80">80 个</option>
          </select>
        </label>
        <label class="search-control">
          <span>筛选</span>
          <input class="search" :value="search" @input="onSearch" :disabled="operationBusy"
            @compositionstart="onSearchCompositionStart" @compositionend="onSearchCompositionEnd"
            placeholder="输入名字或寓意" data-action="search" />
        </label>
        <label class="inline-control">
          <span>排序视角</span>
          <select :value="workshopSort" :disabled="operationBusy"
            @change="e => $emit('update:workshopSort', e.target.value)" data-testid="workshop-sort">
            <option value="overall">综合优先</option>
            <option value="element">五行补益</option>
            <option value="strokes">数理稳度</option>
            <option value="phonetic">音律顺口</option>
            <option value="shape">字形书写</option>
            <option value="meaning">寓意表达</option>
          </select>
        </label>
        <label class="inline-control">
          <span>候选档位</span>
          <select :value="workshopGrade" :disabled="operationBusy"
            @change="e => $emit('update:workshopGrade', e.target.value)" data-testid="workshop-grade">
            <option value="all">全部</option>
            <option value="top">只看优选</option>
            <option value="steady">稳妥及以上</option>
            <option value="usable">可用及以上</option>
          </select>
        </label>
        <button type="button" @click="$emit('compare-selected')"
          :disabled="operationBusy || !selectedNames.length" data-testid="compare-selected">
          对比已选 {{ selectedNames.length }}
        </button>
        <button type="button" @click="shortlistVisible"
          :disabled="operationBusy || !filtered.length" data-testid="shortlist-visible">
          精选 6 个
        </button>
        <button type="button" @click="doExport"
          :disabled="operationBusy || !filtered.length" data-testid="export-visible">
          导出结果
        </button>
        <button class="primary" type="button" @click="$emit('generate')"
          :disabled="operationBusy || !!namingLoadError" data-testid="generate">生成名字</button>
      </div>
    </div>
    <div v-if="namingLoadError" class="runtime-load-error" role="alert">
      <p>{{ namingLoadError }}</p>
      <button type="button" data-testid="reload-naming-runtime" @click="$emit('reload-page')">重新加载页面</button>
    </div>
    <!-- 筛选条 -->
    <section v-if="analysis" class="workshop-filters">
      <label class="inline-control">
        <span>用神契合</span>
        <select :value="workshopYongJi" :disabled="operationBusy"
          @change="e => $emit('update:workshopYongJi', e.target.value)" data-testid="workshop-yongji">
          <option value="all">全部</option>
          <option value="yong">只看用神命中</option>
          <option value="no-ji">排除忌神</option>
        </select>
      </label>
      <label class="inline-control">
        <span>命局补益</span>
        <select :value="workshopNeed" :disabled="operationBusy"
          @change="e => $emit('update:workshopNeed', e.target.value)" data-testid="workshop-need">
          <option value="all">全部补益</option>
          <option v-for="(el, i) in analysis.needs.slice(0, 5)" :key="el" :value="el">
            {{ i < 2 ? `优先补${el}` : `兼看${el}` }}
          </option>
        </select>
      </label>
      <label class="inline-control">
        <span>三才等级</span>
        <select :value="workshopSancai" :disabled="operationBusy"
          @change="e => $emit('update:workshopSancai', e.target.value)" data-testid="workshop-sancai">
          <option value="all">全部等级</option>
          <option value="great">大吉优先</option>
          <option value="good">吉及以上</option>
          <option value="safe">平及以上</option>
        </select>
      </label>
      <label class="inline-control">
        <span>估算字</span>
        <select :value="workshopEstimated" :disabled="operationBusy"
          @change="e => $emit('update:workshopEstimated', e.target.value)" data-testid="workshop-estimated">
          <option value="all">全部保留</option>
          <option value="exclude">排除估算字</option>
        </select>
      </label>
      <label class="inline-control">
        <span>名字字数</span>
        <select :value="workshopLength" :disabled="operationBusy"
          @change="e => $emit('update:workshopLength', e.target.value)" data-testid="workshop-length">
          <option value="all">单双都看</option>
          <option value="double">只看双名</option>
          <option value="single">只看单名</option>
        </select>
      </label>
    </section>
    <AnalysisStrip v-if="analysis" :analysis="analysis" />
    <div class="result-meta" data-testid="result-count">共 {{ filtered.length }} 个结果</div>
    <div v-if="filtered.length" class="name-grid">
      <NameCard
        v-for="name in filtered"
        :key="name.fullName"
        :name="name"
        :is-favorite="isFavorite(name)"
        :is-selected="isSelected(name)"
        :disabled="operationBusy"
        @toggle-favorite="$emit('toggle-favorite', $event)"
        @toggle-select="$emit('toggle-select', $event)"
        @use-compare="$emit('use-compare', $event)"
      />
    </div>
    <div v-else class="empty panel">当前没有可展示的名字。</div>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import NameCard from '../components/NameCard.vue';
import AnalysisStrip from '../components/AnalysisStrip.vue';
import { useWorkshopFilter } from '../composables/useWorkshopFilter.js';
import { exportWorkshopNames } from '../lib/export.js';

const props = defineProps({
  profile: { type: Object, required: true },
  analysis: { type: Object, default: null },
  names: { type: Array, default: () => [] },
  favorites: { type: Array, default: () => [] },
  selectedNames: { type: Array, default: () => [] },
  search: { type: String, default: '' },
  workshopSort: { type: String, default: 'overall' },
  workshopGrade: { type: String, default: 'all' },
  workshopNeed: { type: String, default: 'all' },
  workshopSancai: { type: String, default: 'all' },
  workshopEstimated: { type: String, default: 'all' },
  workshopLength: { type: String, default: 'all' },
  workshopYongJi: { type: String, default: 'all' },
  operationBusy: { type: Boolean, default: false },
  namingLoadError: { type: String, default: '' }
});

const emit = defineEmits([
  'update:search', 'update:workshopSort', 'update:workshopGrade',
  'update:workshopNeed', 'update:workshopSancai', 'update:workshopEstimated',
  'update:workshopLength', 'update:workshopYongJi',
  'generate', 'compare-selected', 'shortlist', 'export',
  'toggle-favorite', 'toggle-select', 'use-compare',
  'change-count', 'toast', 'reload-page'
]);

const draftCount = ref(String(props.profile.count));

watch(() => props.profile.count, (count) => {
  draftCount.value = String(count);
});

watch(() => props.operationBusy, (busy, wasBusy) => {
  if (wasBusy && !busy) draftCount.value = String(props.profile.count);
});

const filters = computed(() => ({
  keyword: props.search,
  sortMode: props.workshopSort,
  gradeFilter: props.workshopGrade,
  needFilter: props.workshopNeed,
  sancaiFilter: props.workshopSancai,
  estimatedFilter: props.workshopEstimated,
  lengthFilter: props.workshopLength,
  yongJiFilter: props.workshopYongJi
}));

const filtered = useWorkshopFilter(computed(() => props.names), filters);

function isFavorite(name) { return props.favorites.some(f => f.name.fullName === name.fullName); }
function isSelected(name) { return props.selectedNames.some(s => s.fullName === name.fullName); }

// Guard against CJK IME composition: while the user is composing pinyin
// into characters, the native input value is a transient, unfinished
// string (e.g. "bu" before it resolves to a character) — filtering on it
// would flash a "no results" state mid-typing. Suppress updates until
// composition ends, then emit the final composed value.
let isComposing = false;

function onSearch(e) {
  if (isComposing) return;
  emit('update:search', e.target.value);
}

function onSearchCompositionStart() {
  isComposing = true;
}

function onSearchCompositionEnd(e) {
  isComposing = false;
  emit('update:search', e.target.value);
}

function changeCount(e) {
  draftCount.value = e.target.value;
  emit('change-count', draftCount.value);
}

function shortlistVisible() {
  emit('shortlist', filtered.value.slice(0, 6));
}

function doExport() {
  if (!filtered.value.length) { emit('toast', '当前没有可导出的名字'); return; }
  exportWorkshopNames(props.profile, props.analysis, filtered.value, {
    sort: props.workshopSort, grade: props.workshopGrade, need: props.workshopNeed,
    sancai: props.workshopSancai, estimated: props.workshopEstimated, length: props.workshopLength
  });
  emit('toast', `已导出 ${filtered.value.length} 个候选名`);
}
</script>
