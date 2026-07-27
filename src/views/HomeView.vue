<template>
  <section class="workspace home-workspace">
    <form class="panel form-panel" @submit.prevent="submit" @change="schedulePreview" @input="schedulePreview" ref="formRef" data-action="submit-profile">
      <fieldset :disabled="operationBusy">
        <div class="section-title"><h1>基础信息</h1></div>
        <div class="form-grid">
        <label for="hv-surname">
          <span>姓氏</span>
          <input id="hv-surname" name="surname" v-model="surname" required aria-required="true" />
        </label>
        <label for="hv-gender">
          <span>性别偏向</span>
          <select id="hv-gender" name="gender" v-model="gender">
            <option value="neutral">中性</option>
            <option value="male">男名</option>
            <option value="female">女名</option>
          </select>
        </label>
        <div role="group" aria-labelledby="hv-birthdate-label">
          <span id="hv-birthdate-label">出生日期（农历）</span>
          <div class="date-selects" v-html="birthDateSelectsHtml" ref="dateSelectsRef"></div>
        </div>
        <label for="hv-birthHour">
          <span>出生时段</span>
          <select id="hv-birthHour" name="birthHour" v-model="birthHour">
            <option v-for="[value, label] in HOUR_OPTIONS" :key="value" :value="String(value)">{{ label }}</option>
          </select>
        </label>
        <label for="hv-timeMode">
          <span>排盘时制</span>
          <select id="hv-timeMode" name="useTrueSolarTime" v-model="useTrueSolarTime">
            <option value="true">真太阳时（按经度校正）</option>
            <option value="false">标准时（按输入时段）</option>
          </select>
        </label>
        <div role="group" aria-labelledby="hv-birthplace-label">
          <span id="hv-birthplace-label">出生地</span>
          <div class="place-selects">
            <select name="birthProvince" aria-label="省份" v-model="selectedProvince" @change.stop="onProvinceChange">
              <option value="">选择省份</option>
              <option v-for="p in PROVINCE_CITY_DATA" :key="p.name" :value="p.name">{{ p.name }}</option>
            </select>
            <select name="birthCity" aria-label="城市" v-model="selectedCity" @change.stop="onCityChange">
              <option value="">选择城市</option>
              <option v-for="c in cities" :key="c.name" :value="c.name">{{ c.name }}</option>
            </select>
          </div>
        </div>
        <label for="hv-birthLongitude">
          <span>出生地经度</span>
          <input id="hv-birthLongitude" name="birthLongitude" type="number" step="0.0001" v-model="birthLongitude" placeholder="真太阳时必填" />
        </label>
        <label for="hv-style">
          <span>名字风格</span>
          <select id="hv-style" name="style" v-model="style">
            <option v-for="[value, label] in styleEntries" :key="value" :value="value">{{ label }}</option>
          </select>
        </label>
        <label for="hv-genChar">
          <span>字辈字</span>
          <input id="hv-genChar" name="generationChar" v-model="generationChar" placeholder="可空" />
        </label>
        <label for="hv-ancestorNames">
          <span>避讳长辈名</span>
          <input id="hv-ancestorNames" name="ancestorNames" v-model="ancestorNames" placeholder="多个用逗号分隔，可空" />
        </label>
        <label for="hv-count">
          <span>推荐数量</span>
          <select id="hv-count" name="count" v-model="count" data-testid="count-select">
            <option value="20">20 个</option>
            <option value="40">40 个</option>
            <option value="80">80 个</option>
          </select>
        </label>
        <label for="hv-originalName">
          <span>原名</span>
          <input id="hv-originalName" name="originalName" v-model="originalName" placeholder="用于对比，可空" />
        </label>
        </div>
        <div class="actions">
          <button class="primary" type="submit" data-testid="submit-profile"
            :disabled="operationBusy || !!namingLoadError">推演到工作台</button>
          <button type="button" data-testid="quick-compare" @click="quickCompare"
            :disabled="operationBusy || !!analysisLoadError || previewPhase === 'load-error'">直接对比</button>
        </div>
      </fieldset>
      <div v-if="namingLoadError" class="runtime-load-error" role="alert">
        <p>{{ namingLoadError }}</p>
        <button type="button" data-testid="reload-naming-runtime" @click="reloadPage">重新加载页面</button>
      </div>
    </form>
    <section class="panel insight-panel" data-testid="analysis-preview"
      :data-preview-phase="displayPreviewPhase"
      :aria-busy="displayPreviewPhase === 'loading' ? 'true' : 'false'">
      <div class="section-title"><h2>命局概览</h2></div>
      <div v-if="displayPreviewPhase === 'load-error'" class="runtime-load-error" role="alert">
        <p>{{ displayPreviewError }}</p>
        <button type="button" data-testid="reload-runtime" @click="reloadPage">重新加载页面</button>
      </div>
      <div v-else-if="displayPreviewPhase === 'loading'" class="empty preview-status">命局计算中…</div>
      <div v-else-if="displayPreviewPhase === 'domain-error'" class="empty error">{{ displayPreviewError }}</div>
      <AnalysisPanel v-else-if="displayPreviewPhase === 'ready' && previewAnalysis" :analysis="previewAnalysis" />
      <div v-else class="empty preview-status">修改出生资料后查看命局概览。</div>
    </section>
  </section>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue';
import { STYLE_LABELS } from '../domain/naming-metadata.js';
import { PROVINCE_CITY_DATA } from '../domain/places.js';
import { analyzeProfileAsync, getRuntimeLoadFailure } from '../application/async-calculation-service.js';
import { createPreviewController } from '../application/preview-controller.js';
import { parseLunarInputDate, formatLunarMonthValue, getLunarMonthOptions, daysInLunarMonth, renderDayOptions } from '../lib/format.js';
import AnalysisPanel from '../components/AnalysisPanel.vue';

const props = defineProps({
  profile: { type: Object, required: true },
  analysis: { type: Object, default: null },
  operationBusy: { type: Boolean, default: false },
  analysisLoadError: { type: String, default: '' },
  namingLoadError: { type: String, default: '' },
  previewCancellationEpoch: { type: Number, default: 0 }
});
const emit = defineEmits(['submit', 'quick-compare', 'reload-page']);

const styleEntries = computed(() => Object.entries(STYLE_LABELS));

// Province/city reactive state
const surname = ref(props.profile.surname);
const gender = ref(props.profile.gender);
const birthHour = ref(String(props.profile.birthHour));
const useTrueSolarTime = ref(String(props.profile.useTrueSolarTime === true));
const selectedProvince = ref(props.profile.birthProvince || '');
const selectedCity = ref(props.profile.birthCity || '');
const birthLongitude = ref(props.profile.birthLongitude === null ? '' : String(props.profile.birthLongitude));
const style = ref(props.profile.style);
const generationChar = ref(props.profile.generationChar);
const ancestorNames = ref(props.profile.ancestorNames);
const count = ref(String(props.profile.count));
const originalName = ref(props.profile.originalName);
const cities = computed(() => {
  const prov = PROVINCE_CITY_DATA.find(p => p.name === selectedProvince.value);
  return prov?.cities || [];
});
function onProvinceChange() {
  selectedCity.value = '';
  birthLongitude.value = '';
  nextTick(schedulePreview);
}

function onCityChange() {
  birthLongitude.value = '';
  nextTick(schedulePreview);
}

// Live analysis preview is isolated behind the async preview controller.
const previewPhase = ref('idle');
const previewAnalysis = ref(null);
const previewError = ref('');
const formRef = ref(null);
const displayPreviewPhase = computed(() => props.analysisLoadError ? 'load-error' : previewPhase.value);
const displayPreviewError = computed(() => props.analysisLoadError || previewError.value);

const previewController = createPreviewController({
  analyzeProfileAsync,
  getRuntimeLoadFailure,
  onState(nextState) {
    previewPhase.value = nextState.phase;
    previewAnalysis.value = nextState.analysis;
    previewError.value = nextState.error;
  }
});

// Keep the editable form and preview synchronized with successful profile loads.
watch(() => props.profile, (profile) => {
  surname.value = profile.surname;
  gender.value = profile.gender;
  birthHour.value = String(profile.birthHour);
  useTrueSolarTime.value = String(profile.useTrueSolarTime === true);
  selectedProvince.value = profile.birthProvince || '';
  selectedCity.value = profile.birthCity || '';
  birthLongitude.value = profile.birthLongitude === null ? '' : String(profile.birthLongitude);
  style.value = profile.style;
  generationChar.value = profile.generationChar;
  ancestorNames.value = profile.ancestorNames;
  count.value = String(profile.count);
  originalName.value = profile.originalName;
  previewController.initialize(profile, props.analysis);
}, { immediate: true });

function schedulePreview() {
  const form = formRef.value;
  if (!form) return;

  try {
    previewController.schedule(readForm(form));
  } catch (error) {
    previewPhase.value = 'domain-error';
    previewAnalysis.value = null;
    previewError.value = error instanceof Error ? error.message : '命局信息暂时无法解析。';
  }
}

watch(() => props.previewCancellationEpoch, () => {
  previewController.cancelPending();
});

// Birth date selects — rendered as HTML string for lunar calendar complexity
const HOUR_OPTIONS = [
  ['unknown', '出生时刻未知'],
  [23,'子时 23:00-00:59'],[1,'丑时 01:00-02:59'],[3,'寅时 03:00-04:59'],
  [5,'卯时 05:00-06:59'],[7,'辰时 07:00-08:59'],[9,'巳时 09:00-10:59'],
  [11,'午时 11:00-12:59'],[13,'未时 13:00-14:59'],[15,'申时 15:00-16:59'],
  [17,'酉时 17:00-18:59'],[19,'戌时 19:00-20:59'],[21,'亥时 21:00-22:59']
];

const dateSelectsRef = ref(null);

function buildDateSelectsHtml(dateStr) {
  const { year, month, day } = parseLunarInputDate(dateStr);
  const monthOptions = getLunarMonthOptions(year);
  const monthValue = formatLunarMonthValue(month);
  const years = [];
  for (let i = 2100; i >= 1900; i--) years.push(i);
  const opt = (v, l, sel) => `<option value="${v}"${String(v) === String(sel) ? ' selected' : ''}>${l}</option>`;
  const maxDay = daysInLunarMonth(year, monthValue);
  return `
    <select name="birthYear" data-action="sync-birth-date">${years.map(v => opt(String(v), `${v}年`, String(year))).join('')}</select>
    <select name="birthMonth" data-action="sync-birth-date">${monthOptions.map(m => opt(m.value, m.label, monthValue)).join('')}</select>
    <select name="birthDay">${renderDayOptions(day, maxDay)}</select>
  `;
}

const birthDateSelectsHtml = computed(() => buildDateSelectsHtml(props.profile.birthDate));

// Wire up date sync after DOM update
function bindDateSync() {
  if (!dateSelectsRef.value) return;
  const yearSel = dateSelectsRef.value.querySelector('select[name="birthYear"]');
  const monthSel = dateSelectsRef.value.querySelector('select[name="birthMonth"]');
  const daySel = dateSelectsRef.value.querySelector('select[name="birthDay"]');
  if (!yearSel || !monthSel || !daySel) return;

  const syncDays = () => {
    const prev = daySel.value;
    const max = daysInLunarMonth(yearSel.value, monthSel.value);
    daySel.innerHTML = renderDayOptions(prev, max);
  };

  const syncMonths = () => {
    const { year } = parseLunarInputDate(`${yearSel.value}-01-01`);
    const prev = monthSel.value;
    const monthOptions = getLunarMonthOptions(year);
    monthSel.innerHTML = monthOptions.map(m => `<option value="${m.value}"${m.value === prev ? ' selected' : ''}>${m.label}</option>`).join('');
    if (!monthSel.value) monthSel.value = monthOptions[0]?.value || '01';
    syncDays();
  };

  yearSel.addEventListener('change', () => { syncMonths(); });
  monthSel.addEventListener('change', syncDays);
}

onMounted(bindDateSync);
onUnmounted(() => previewController.dispose());
watch(birthDateSelectsHtml, () => nextTick(bindDateSync));

// Form read helper
function readForm(form) {
  const data = new FormData(form);
  const year = data.get('birthYear') || '2024';
  const monthRaw = String(data.get('birthMonth') || '05').toUpperCase();
  const month = monthRaw.startsWith('L') ? `L${monthRaw.slice(1).padStart(2, '0')}` : monthRaw.padStart(2, '0');
  const day = String(data.get('birthDay') || '20').padStart(2, '0');
  return {
    ...props.profile,
    surname: data.get('surname'),
    gender: data.get('gender'),
    birthDate: `${year}-${month}-${day}`,
    birthHour: data.get('birthHour'),
    useTrueSolarTime: data.get('useTrueSolarTime') !== 'false',
    birthProvince: data.get('birthProvince'),
    birthCity: data.get('birthCity'),
    birthLongitude: data.get('birthLongitude'),
    style: data.get('style'),
    generationChar: data.get('generationChar'),
    count: data.get('count'),
    originalName: data.get('originalName'),
    ancestorNames: data.get('ancestorNames')
  };
}

function submit(e) { emit('submit', readForm(e.target)); }
function quickCompare(e) {
  const form = e.target.closest('form');
  emit('quick-compare', form ? readForm(form) : props.profile);
}
function reloadPage() { emit('reload-page'); }
</script>
