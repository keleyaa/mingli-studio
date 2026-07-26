const DEFAULT_STATE = {
  profile: {
    surname: '李',
    gender: 'neutral',
    birthDate: '2024-05-20',
    birthHour: 9,
    useTrueSolarTime: false,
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

export function createDefaultState() {
  return {
    profile: { ...DEFAULT_STATE.profile },
    favorites: [],
    recent: []
  };
}

export function sanitizeState(value) {
  const base = createDefaultState();
  const record = isRecord(value) ? value : {};
  const hasPersistedProfile = isRecord(record.profile);
  const profile = hasPersistedProfile ? record.profile : {};
  const sanitizedProfile = { ...base.profile, ...profile };
  if (hasPersistedProfile && !Object.hasOwn(profile, 'surname')) {
    sanitizedProfile.surname = '';
  }

  return {
    profile: sanitizedProfile,
    favorites: Array.isArray(record.favorites) ? record.favorites.filter(isValidFavorite) : [],
    recent: Array.isArray(record.recent) ? record.recent.filter(isValidRecentEntry) : []
  };
}

export function createFavorite(name) {
  if (hasEstimatedCharacters(name)) {
    throw new RangeError('含未知字的历史评分不能收藏。');
  }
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

function isRecord(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

// Guards against malformed-but-syntactically-valid persisted entries (e.g. a
// stray `null` in the array) reaching components that assume `.name.fullName`
// / `.profile` exist, which would otherwise throw during render and blank
// the whole app.
function isValidFavorite(item) {
  return !!item && typeof item === 'object'
    && !!item.name && typeof item.name === 'object'
    && typeof item.name.fullName === 'string' && item.name.fullName.length > 0
    && !hasEstimatedCharacters(item.name);
}

function hasEstimatedCharacters(name) {
  return Array.isArray(name?.estimatedChars) && name.estimatedChars.length > 0;
}

function isValidRecentEntry(item) {
  return !!item && typeof item === 'object'
    && typeof item.key === 'string' && item.key.length > 0
    && !!item.profile && typeof item.profile === 'object';
}
