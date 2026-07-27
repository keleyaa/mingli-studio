<template>
  <section class="workspace compare-workspace">
    <div class="compare-layout">
      <form class="panel form-panel compare-form" @submit.prevent="submit"
        @input="onCalculationInput" @change="onCalculationInput">
        <fieldset :disabled="operationBusy">
          <div class="section-title"><h1>原名对比</h1></div>
          <div class="form-grid">
          <label for="cv-surname"><span>姓氏</span><input id="cv-surname" name="surname" v-model="surname" required aria-required="true" /></label>
          <label for="cv-original"><span>原名</span><input id="cv-original" name="originalName" v-model="originalName" placeholder="填写当前使用名" required aria-required="true" /></label>
          <div role="group" aria-labelledby="cv-birthdate-label">
            <span id="cv-birthdate-label">出生日期（农历）</span>
            <div class="date-selects" v-html="birthDateSelectsHtml" ref="dateSelectsRef"></div>
          </div>
          <label for="cv-birthHour">
            <span>出生时段</span>
            <select id="cv-birthHour" name="birthHour" v-model="birthHour">
              <option v-for="[value, label] in HOUR_OPTIONS" :key="value" :value="String(value)">{{ label }}</option>
            </select>
          </label>
          <label for="cv-timeMode">
            <span>排盘时制</span>
            <select id="cv-timeMode" name="useTrueSolarTime" v-model="useTrueSolarTime">
              <option value="true">真太阳时（按经度校正）</option>
              <option value="false">标准时（按输入时段）</option>
            </select>
          </label>
          <div role="group" aria-labelledby="cv-birthplace-label">
            <span id="cv-birthplace-label">出生地</span>
            <div class="place-selects">
              <select name="birthProvince" aria-label="省份" v-model="selectedProvince" @change="onProvinceChange">
                <option value="">选择省份</option>
                <option v-for="p in PROVINCE_CITY_DATA" :key="p.name" :value="p.name">{{ p.name }}</option>
              </select>
              <select name="birthCity" aria-label="城市" v-model="selectedCity" @change="onCityChange">
                <option value="">选择城市</option>
                <option v-for="c in cities" :key="c.name" :value="c.name">{{ c.name }}</option>
              </select>
            </div>
          </div>
          <label for="cv-birthLongitude"><span>出生地经度</span><input id="cv-birthLongitude" name="birthLongitude" type="number" step="0.0001" v-model="birthLongitude" placeholder="真太阳时必填" /></label>
          <label for="cv-gender">
            <span>性别偏向</span>
            <select id="cv-gender" name="gender" v-model="gender">
              <option value="neutral">中性</option>
              <option value="male">男名</option>
              <option value="female">女名</option>
            </select>
          </label>
          <label for="cv-style">
            <span>名字风格</span>
            <select id="cv-style" name="style" v-model="style">
              <option v-for="[value, label] in styleEntries" :key="value" :value="value">{{ label }}</option>
            </select>
          </label>
          <label for="cv-pref">
            <span>决策偏好</span>
            <select id="cv-pref" name="comparePreference" :value="comparePreference" @change="e => $emit('update:comparePreference', e.target.value)" data-testid="compare-preference">
              <option value="balanced">综合平衡</option>
              <option value="steady">偏稳妥</option>
              <option value="element">偏补命局</option>
              <option value="daily">偏日常顺口</option>
              <option value="business">偏商务正式</option>
            </select>
          </label>
          <label for="cv-sec-pref">
            <span>次偏好</span>
            <select id="cv-sec-pref" name="compareSecondaryPreference" :value="compareSecondaryPreference" @change="e => $emit('update:compareSecondaryPreference', e.target.value)" data-testid="compare-secondary-preference">
              <option value="none">不叠加</option>
              <option value="steady">偏稳妥</option>
              <option value="element">偏补命局</option>
              <option value="daily">偏日常顺口</option>
              <option value="business">偏商务正式</option>
            </select>
          </label>
          <label for="cv-mix">
            <span>偏好权重</span>
            <div class="mix-control">
              <strong data-testid="compare-preference-mix-label">主/次 {{ normalizedMix }}/{{ 100 - normalizedMix }}</strong>
              <input id="cv-mix" type="range" min="50" max="90" step="10" name="comparePreferenceMix"
                :value="comparePreferenceMix"
                @input="e => $emit('update:comparePreferenceMix', normalizePreferenceMix(e.target.value))"
                @change="e => $emit('update:comparePreferenceMix', normalizePreferenceMix(e.target.value))"
                data-testid="compare-preference-mix" />
            </div>
          </label>
          </div>
          <!-- Selected names from workshop -->
          <section v-if="selectedNames.length" class="selected-compare" data-testid="selected-compare">
            <span>待对比推荐名</span>
            <div class="selected-name-list">
              <div v-for="name in selectedNames" :key="name.fullName">
                <strong>{{ name.fullName }}</strong>
                <button type="button" @click="$emit('remove-selected', name)">移除</button>
              </div>
            </div>
          </section>
          <label for="cv-manual" class="manual-compare">
            <span>外部名字</span>
            <textarea id="cv-manual" name="manualCompareNames" :value="manualCompareNames"
              @input="e => $emit('update:manualCompareNames', e.target.value)"
              data-testid="manual-compare-names"
              placeholder="输入待验证名字，可一行一个；括号内备用字会自动展开"></textarea>
          </label>
          <div class="actions">
            <button class="primary" type="submit" :disabled="operationBusy || !!namingLoadError"
              data-testid="compare-button">开始对比</button>
          </div>
        </fieldset>
        <div v-if="namingLoadError" class="runtime-load-error" role="alert">
          <p>{{ namingLoadError }}</p>
          <button type="button" data-testid="reload-naming-runtime" @click="$emit('reload-page')">重新加载页面</button>
        </div>
      </form>
      <section class="panel compare-output" data-testid="compare-output">
        <CompareResult v-if="compareResult" :result="enrichedResult" :disabled="operationBusy"
          @print="doPrint" @export="doExport" @export-final="doExportFinal" />
        <div v-else class="empty">{{ compareError || '填写原名后开始对比。' }}</div>
      </section>
    </div>
    <section v-if="compareResult?.alternatives?.length" class="panel compare-alternatives" data-testid="compare-alternatives">
      <div class="section-title"><h2>推荐替代</h2></div>
      <div class="name-grid">
        <NameCard
          v-for="name in compareResult.alternatives"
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
    </section>
  </section>
</template>

<script setup>
import { ref, computed, onMounted, watch, nextTick } from 'vue';
import { STYLE_LABELS } from '../domain/naming-metadata.js';
import { PROVINCE_CITY_DATA } from '../domain/places.js';
import { normalizePreferenceMix } from '../domain/compare-engine.js';
import { parseLunarInputDate, formatLunarMonthValue, getLunarMonthOptions, daysInLunarMonth, renderDayOptions } from '../lib/format.js';
import { printReport, exportCompareReport, exportFinalAdvice } from '../lib/export.js';
import NameCard from '../components/NameCard.vue';
import CompareResult from '../components/CompareResult.vue';

const props = defineProps({
  profile: { type: Object, required: true },
  analysis: { type: Object, default: null },
  favorites: { type: Array, default: () => [] },
  selectedNames: { type: Array, default: () => [] },
  manualCompareNames: { type: String, default: '' },
  compareResult: { type: Object, default: null },
  compareError: { type: String, default: '' },
  comparePreference: { type: String, default: 'balanced' },
  compareSecondaryPreference: { type: String, default: 'none' },
  comparePreferenceMix: { type: Number, default: 70 },
  operationBusy: { type: Boolean, default: false },
  namingLoadError: { type: String, default: '' }
});

const emit = defineEmits([
  'submit', 'update:manualCompareNames',
  'update:comparePreference', 'update:compareSecondaryPreference', 'update:comparePreferenceMix',
  'toggle-favorite', 'toggle-select', 'use-compare', 'remove-selected', 'toast',
  'invalidate-result', 'reload-page'
]);

const CALCULATION_INPUTS = new Set([
  'surname', 'originalName', 'birthYear', 'birthMonth', 'birthDay', 'birthHour',
  'useTrueSolarTime', 'birthProvince', 'birthCity', 'birthLongitude', 'gender',
  'style', 'manualCompareNames'
]);

function onCalculationInput(event) {
  if (CALCULATION_INPUTS.has(event.target?.name)) emit('invalidate-result');
}

const styleEntries = computed(() => Object.entries(STYLE_LABELS));

const surname = ref(props.profile.surname);
const originalName = ref(props.profile.originalName);
const birthHour = ref(String(props.profile.birthHour));
const useTrueSolarTime = ref(String(props.profile.useTrueSolarTime === true));
const selectedProvince = ref(props.profile.birthProvince || '');
const selectedCity = ref(props.profile.birthCity || '');
const birthLongitude = ref(props.profile.birthLongitude === null ? '' : String(props.profile.birthLongitude));
const gender = ref(props.profile.gender);
const style = ref(props.profile.style);
const cities = computed(() => {
  const prov = PROVINCE_CITY_DATA.find(p => p.name === selectedProvince.value);
  return prov?.cities || [];
});
function onProvinceChange() {
  selectedCity.value = '';
  birthLongitude.value = '';
}

function onCityChange() {
  birthLongitude.value = '';
}

watch(() => props.profile, (profile) => {
  surname.value = profile.surname;
  originalName.value = profile.originalName;
  birthHour.value = String(profile.birthHour);
  useTrueSolarTime.value = String(profile.useTrueSolarTime === true);
  selectedProvince.value = profile.birthProvince || '';
  selectedCity.value = profile.birthCity || '';
  birthLongitude.value = profile.birthLongitude === null ? '' : String(profile.birthLongitude);
  gender.value = profile.gender;
  style.value = profile.style;
});

const normalizedMix = computed(() => normalizePreferenceMix(props.comparePreferenceMix));

const enrichedResult = computed(() => props.compareResult ? {
  ...props.compareResult,
  preference: props.comparePreference,
  secondaryPreference: props.compareSecondaryPreference,
  preferenceMix: props.comparePreferenceMix
} : null);

function isFavorite(name) { return props.favorites.some(f => f.name.fullName === name.fullName); }
function isSelected(name) { return props.selectedNames.some(s => s.fullName === name.fullName); }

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
  yearSel.addEventListener('change', () => {
    const { year } = parseLunarInputDate(`${yearSel.value}-01-01`);
    const prev = monthSel.value;
    const opts = getLunarMonthOptions(year);
    monthSel.innerHTML = opts.map(m => `<option value="${m.value}"${m.value === prev ? ' selected' : ''}>${m.label}</option>`).join('');
    if (!monthSel.value) monthSel.value = opts[0]?.value || '01';
    syncDays();
  });
  monthSel.addEventListener('change', syncDays);
}
onMounted(bindDateSync);
watch(birthDateSelectsHtml, () => nextTick(bindDateSync));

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
    originalName: data.get('originalName'),
    ancestorNames: props.profile.ancestorNames || ''
  };
}

function submit(e) {
  const profile = readForm(e.target);
  emit('submit', {
    profile,
    manualCompareNames: e.target.elements.manualCompareNames?.value || '',
    comparePreference: e.target.elements.comparePreference?.value || props.comparePreference,
    compareSecondaryPreference: e.target.elements.compareSecondaryPreference?.value || props.compareSecondaryPreference,
    comparePreferenceMix: Number(e.target.elements.comparePreferenceMix?.value || props.comparePreferenceMix || 70)
  });
}

const prefPayload = computed(() => ({
  preference: props.comparePreference,
  secondaryPreference: props.compareSecondaryPreference,
  preferenceMix: props.comparePreferenceMix
}));

function doPrint() {
  if (!props.compareResult) return;
  const analysis = props.compareResult.analysis || props.analysis;
  const names = props.compareResult.targets?.length
    ? [props.compareResult.original, ...props.compareResult.targets].filter(Boolean)
    : [];
  printReport(props.profile, analysis, names);
}

function doExport() {
  if (!props.compareResult) { emit('toast', '当前还没有可导出的对比结果'); return; }
  exportCompareReport(props.profile, props.analysis, props.compareResult, prefPayload.value);
  emit('toast', '已导出对比报告');
}

function doExportFinal() {
  if (!props.compareResult) { emit('toast', '当前还没有可导出的最终建议'); return; }
  exportFinalAdvice(props.profile, props.analysis, props.compareResult, prefPayload.value);
  emit('toast', '已导出最终建议单');
}
</script>
