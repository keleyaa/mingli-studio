import { reactive, readonly } from 'vue';
import { loadState, saveState } from '../infrastructure/browser-storage.js';
import { normalizeProfile } from '../domain/profile.js';

function createInitialState() {
  const persisted = loadState();
  return {
    profile: normalizeProfile(persisted.profile),
    favorites: persisted.favorites,
    recent: persisted.recent,
    // analysis results
    analysis: null,
    names: [],
    compareResult: null,
    // workshop filters
    search: '',
    workshopSort: 'overall',
    workshopGrade: 'all',
    workshopNeed: 'all',
    workshopSancai: 'all',
    workshopEstimated: 'all',
    workshopLength: 'all',
    workshopYongJi: 'all',
    // compare preferences
    comparePreference: 'balanced',
    compareSecondaryPreference: 'none',
    comparePreferenceMix: 70,
    selectedName: null,
    selectedNames: [],
    manualCompareNames: '',
    // ui
    toast: ''
  };
}

const state = reactive(createInitialState());
let toastTimer = null;

function persist() {
  saveState({
    profile: state.profile,
    favorites: state.favorites,
    recent: state.recent
  });
}

export function useAppStore() {
  function patch(updates) {
    Object.assign(state, updates);
    if (['profile', 'favorites', 'recent'].some((key) => key in updates)) persist();

    if ('toast' in updates) {
      if (toastTimer) window.clearTimeout(toastTimer);
      if (updates.toast) {
        toastTimer = window.setTimeout(() => {
          toastTimer = null;
          state.toast = '';
        }, 2400);
      }
    }
  }

  return { state: readonly(state), patch };
}
