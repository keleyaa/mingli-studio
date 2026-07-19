const KEY = 'mingli-studio-v1';

const DEFAULT_STATE = {
  profile: {
    surname: '李',
    gender: 'neutral',
    birthDate: '2024-05-20',
    birthHour: 9,
    useTrueSolarTime: true,
    birthProvince: '',
    birthCity: '',
    style: 'balanced',
    generationChar: '',
    count: 20,
    originalName: '',
    ancestorNames: '',
    birthLongitude: null
  },
  favorites: [],
  recent: []
};

export function loadState(storage = globalThis.localStorage) {
  if (!storage) return structuredCloneSafe(DEFAULT_STATE);
  try {
    const value = JSON.parse(storage.getItem(KEY) || 'null');
    return mergeState(value);
  } catch {
    return structuredCloneSafe(DEFAULT_STATE);
  }
}

export function saveState(state, storage = globalThis.localStorage) {
  if (!storage) return;
  try {
    storage.setItem(KEY, JSON.stringify(mergeState(state)));
  } catch {
    // Storage full or unavailable — silently degrade
  }
}

export function createFavorite(name) {
  return {
    id: `${name.fullName}-${Date.now()}`,
    savedAt: new Date().toISOString(),
    name
  };
}

export function upsertRecent(state, profile) {
  const key = [
    profile.surname,
    profile.birthDate,
    profile.birthHour,
    profile.useTrueSolarTime === false ? 'std' : 'true-solar',
    profile.birthCity,
    profile.gender,
    profile.style,
    profile.generationChar
  ].join('|');
  const entry = { key, profile: { ...profile }, at: new Date().toISOString() };
  return {
    ...state,
    recent: [entry, ...state.recent.filter((item) => item.key !== key)].slice(0, 6)
  };
}

function mergeState(value) {
  const base = structuredCloneSafe(DEFAULT_STATE);
  return {
    profile: { ...base.profile, ...(value?.profile || {}) },
    favorites: Array.isArray(value?.favorites) ? value.favorites.filter(isValidFavorite) : [],
    recent: Array.isArray(value?.recent) ? value.recent.filter(isValidRecentEntry) : []
  };
}

// Guards against malformed-but-syntactically-valid persisted entries (e.g. a
// stray `null` in the array) reaching components that assume `.name.fullName`
// / `.profile` exist, which would otherwise throw during render and blank
// the whole app.
function isValidFavorite(item) {
  return !!item && typeof item === 'object'
    && !!item.name && typeof item.name === 'object'
    && typeof item.name.fullName === 'string' && item.name.fullName.length > 0;
}

function isValidRecentEntry(item) {
  return !!item && typeof item === 'object'
    && typeof item.key === 'string' && item.key.length > 0
    && !!item.profile && typeof item.profile === 'object';
}

function structuredCloneSafe(value) {
  return JSON.parse(JSON.stringify(value));
}
