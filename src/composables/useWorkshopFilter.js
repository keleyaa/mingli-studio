import { computed } from 'vue';

function filterNames(names, keyword) {
  const value = String(keyword || '').trim();
  if (!value) return names;
  return names.filter(item =>
    item.fullName.includes(value) || item.meaning.includes(value) || item.elements.includes(value)
  );
}

function matchGradeFilter(item, f) {
  if (f === 'top') return item.grade === '优选';
  if (f === 'steady') return item.grade === '优选' || item.grade === '稳妥';
  if (f === 'usable') return item.grade !== '备选';
  return true;
}
function matchNeedFilter(item, f) {
  if (!f || f === 'all') return true;
  return item.elements.includes(f);
}
function matchSancaiFilter(item, f) {
  const label = item.sancaiEval?.label || '';
  if (!f || f === 'all') return true;
  if (f === 'great') return label === '大吉';
  if (f === 'good') return label === '大吉' || label === '吉';
  if (f === 'safe') return ['大吉', '吉', '半吉', '平'].includes(label);
  return true;
}
function matchEstimatedFilter(item, f) {
  if (!f || f === 'all') return true;
  if (f === 'exclude') return !item.estimatedChars?.length;
  return true;
}
function matchLengthFilter(item, f) {
  const length = [...item.givenName].length;
  if (!f || f === 'all') return true;
  if (f === 'double') return length === 2;
  if (f === 'single') return length === 1;
  return true;
}
function matchYongJiFilter(item, f) {
  if (!f || f === 'all') return true;
  const hit = item.yongJiHit;
  if (!hit) return true;
  if (f === 'yong') return hit.yong?.length > 0;
  if (f === 'no-ji') return !hit.ji?.length;
  return true;
}

const SORT_KEY = { element: 'element', strokes: 'strokes', phonetic: 'phonetic', shape: 'shape', meaning: 'meaning' };

export function useWorkshopFilter(names, filters) {
  return computed(() => {
    const { keyword, sortMode, gradeFilter, needFilter, sancaiFilter, estimatedFilter, lengthFilter, yongJiFilter } = filters.value;
    let result = filterNames(names.value, keyword)
      .filter(item => matchGradeFilter(item, gradeFilter))
      .filter(item => matchNeedFilter(item, needFilter))
      .filter(item => matchSancaiFilter(item, sancaiFilter))
      .filter(item => matchEstimatedFilter(item, estimatedFilter))
      .filter(item => matchLengthFilter(item, lengthFilter))
      .filter(item => matchYongJiFilter(item, yongJiFilter));
    const key = SORT_KEY[sortMode];
    if (key) {
      result = [...result].sort((a, b) =>
        (b.breakdown[key] - a.breakdown[key]) || (b.score - a.score) ||
        a.fullName.localeCompare(b.fullName, 'zh-Hans-CN')
      );
    }
    return result;
  });
}
