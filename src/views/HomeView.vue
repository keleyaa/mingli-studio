<template>
  <section class="workspace home-workspace">
    <form class="panel form-panel" @submit.prevent="submit" @change="schedulePreview" @input="schedulePreview" ref="formRef" data-action="submit-profile">
      <div class="section-title"><h1>基础信息</h1></div>
      <div class="form-grid">
        <label for="hv-surname">
          <span>姓氏</span>
          <input id="hv-surname" name="surname" :value="profile.surname" maxlength="2" required aria-required="true" />
        </label>
        <label for="hv-gender">
          <span>性别偏向</span>
          <select id="hv-gender" name="gender" :value="profile.gender">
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
          <select id="hv-birthHour" name="birthHour">
            <option v-for="[value, label] in HOUR_OPTIONS" :key="value" :value="String(value)" :selected="String(profile.birthHour) === String(value)">{{ label }}</option>
          </select>
        </label>
        <label for="hv-timeMode">
          <span>排盘时制</span>
          <select id="hv-timeMode" name="useTrueSolarTime">
            <option value="true" :selected="profile.useTrueSolarTime !== false">真太阳时（按经度校正）</option>
            <option value="false" :selected="profile.useTrueSolarTime === false">标准时（按输入时段）</option>
          </select>
        </label>
        <div role="group" aria-labelledby="hv-birthplace-label">
          <span id="hv-birthplace-label">出生地</span>
          <div class="place-selects">
            <select name="birthProvince" aria-label="省份" @change="onProvinceChange">
              <option v-for="p in PROVINCE_CITY_DATA" :key="p.name" :value="p.name" :selected="profile.birthProvince === p.name">{{ p.name }}</option>
            </select>
            <select name="birthCity" aria-label="城市">
              <option value="">选择城市</option>
              <option v-for="c in cities" :key="c.name" :value="c.name" :selected="profile.birthCity === c.name">{{ c.name }}</option>
            </select>
          </div>
        </div>
        <label for="hv-style">
          <span>名字风格</span>
          <select id="hv-style" name="style">
            <option v-for="[value, label] in styleEntries" :key="value" :value="value" :selected="profile.style === value">{{ label }}</option>
          </select>
        </label>
        <label for="hv-genChar">
          <span>字辈字</span>
          <input id="hv-genChar" name="generationChar" :value="profile.generationChar" maxlength="1" placeholder="可空" />
        </label>
        <label for="hv-ancestorNames">
          <span>避讳长辈名</span>
          <input id="hv-ancestorNames" name="ancestorNames" :value="profile.ancestorNames" placeholder="多个用逗号分隔，可空" />
        </label>
        <label for="hv-count">
          <span>推荐数量</span>
          <select id="hv-count" name="count" data-testid="count-select">
            <option value="20" :selected="String(profile.count) === '20'">20 个</option>
            <option value="40" :selected="String(profile.count) === '40'">40 个</option>
            <option value="80" :selected="String(profile.count) === '80'">80 个</option>
          </select>
        </label>
        <label for="hv-originalName">
          <span>原名</span>
          <input id="hv-originalName" name="originalName" :value="profile.originalName" placeholder="用于对比，可空" />
        </label>
      </div>
      <div class="actions">
        <button class="primary" type="submit" data-testid="submit-profile">推演到工作台</button>
        <button type="button" @click="quickCompare">直接对比</button>
      </div>
    </form>
    <section class="panel insight-panel">
      <div class="section-title"><h2>命局概览</h2></div>
      <div v-if="previewError" class="empty">{{ previewError }}</div>
      <AnalysisPanel v-else-if="previewAnalysis" :analysis="previewAnalysis" />
    </section>
  </section>
</template>

<script setup>
import { ref, computed, watch, onMounted, nextTick } from 'vue';
import { STYLE_LABELS } from '../domain/data.js';
import { PROVINCE_CITY_DATA } from '../domain/places.js';
import { analyzeProfile } from '../engine.js';
import { normalizeProfile } from '../domain/profile.js';
import { parseLunarInputDate, formatLunarMonthValue, getLunarMonthOptions, daysInLunarMonth } from '../lib/format.js';
import AnalysisPanel from '../components/AnalysisPanel.vue';

const props = defineProps({ profile: { type: Object, required: true } });
const emit = defineEmits(['submit', 'quick-compare']);

const styleEntries = computed(() => Object.entries(STYLE_LABELS));

// Province/city reactive state
const selectedProvince = ref(props.profile.birthProvince || '北京市');
const cities = computed(() => {
  const prov = PROVINCE_CITY_DATA.find(p => p.name === selectedProvince.value);
  return prov?.cities || [];
});
function onProvinceChange(e) { selectedProvince.value = e.target.value; }

// Live analysis preview — updates as the user changes any form field
const previewAnalysis = ref(null);
const previewError = ref('');
const formRef = ref(null);

function runPreview(profile) {
  try {
    previewAnalysis.value = analyzeProfile(profile);
    previewError.value = '';
  } catch (e) {
    previewAnalysis.value = null;
    previewError.value = e instanceof Error ? e.message : '命局信息暂时无法解析。';
  }
}

// Initial preview from stored profile
watch(() => props.profile, runPreview, { immediate: true });

// Debounced real-time preview triggered by form input events
let previewTimer = null;
function schedulePreview() {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(() => {
    const form = formRef.value;
    if (!form) return;
    try { runPreview(readForm(form)); } catch { /* ignore mid-edit errors */ }
  }, 300);
}

// Birth date selects — rendered as HTML string for lunar calendar complexity
const HOUR_OPTIONS = [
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
  const clampedDay = Math.min(Number(day) || 1, maxDay);
  const days = Array.from({ length: maxDay }, (_, i) => i + 1);
  return `
    <select name="birthYear" data-action="sync-birth-date">${years.map(v => opt(String(v), `${v}年`, String(year))).join('')}</select>
    <select name="birthMonth" data-action="sync-birth-date">${monthOptions.map(m => opt(m.value, m.label, monthValue)).join('')}</select>
    <select name="birthDay">${days.map(d => opt(String(d).padStart(2, '0'), `${d}日`, String(clampedDay).padStart(2, '0'))).join('')}</select>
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
    const days = Array.from({ length: max }, (_, i) => i + 1);
    const opt = (d) => {
      const v = String(d).padStart(2, '0');
      return `<option value="${v}"${v === prev ? ' selected' : ''}>${d}日</option>`;
    };
    daySel.innerHTML = days.map(opt).join('');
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
watch(birthDateSelectsHtml, () => nextTick(bindDateSync));

// Form read helper
function readForm(form) {
  const data = new FormData(form);
  const year = data.get('birthYear') || '2024';
  const monthRaw = String(data.get('birthMonth') || '05').toUpperCase();
  const month = monthRaw.startsWith('L') ? `L${monthRaw.slice(1).padStart(2, '0')}` : monthRaw.padStart(2, '0');
  const day = String(data.get('birthDay') || '20').padStart(2, '0');
  return normalizeProfile({
    ...props.profile,
    surname: data.get('surname'),
    gender: data.get('gender'),
    birthDate: `${year}-${month}-${day}`,
    birthHour: data.get('birthHour'),
    useTrueSolarTime: data.get('useTrueSolarTime') !== 'false',
    birthProvince: data.get('birthProvince') || props.profile.birthProvince || '',
    birthCity: data.get('birthCity') || props.profile.birthCity || '',
    style: data.get('style'),
    generationChar: data.get('generationChar'),
    count: data.get('count') || props.profile.count || 20,
    originalName: data.get('originalName') || props.profile.originalName || '',
    ancestorNames: data.get('ancestorNames') || props.profile.ancestorNames || ''
  });
}

function submit(e) { emit('submit', readForm(e.target)); }
function quickCompare(e) {
  const form = e.target.closest('form');
  emit('quick-compare', form ? readForm(form) : props.profile);
}
</script>
