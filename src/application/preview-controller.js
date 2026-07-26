import { createAnalysisKey, analysisMatchesProfile } from '../domain/analysis-key.js';
import { RuntimeLoadError } from './async-calculation-service.js';

const DEFAULT_ERROR_MESSAGE = '命局信息暂时无法解析。';

function getErrorMessage(error, fallback = DEFAULT_ERROR_MESSAGE) {
  if (typeof error?.message === 'string' && error.message) return error.message;
  if (typeof error === 'string' && error) return error;
  return fallback;
}

function snapshotRawProfile(profile) {
  return profile && typeof profile === 'object' && !Array.isArray(profile)
    ? { ...profile }
    : profile;
}

export function createPreviewController({
  analyzeProfileAsync,
  getRuntimeLoadFailure = () => null,
  onState = () => {},
  setTimer = globalThis.setTimeout,
  clearTimer = globalThis.clearTimeout,
  debounceMs = 300
} = {}) {
  let disposed = false;
  let currentKey = null;
  let requestId = 0;
  let timerId;
  let hasPendingTimer = false;
  let state = {
    phase: 'idle',
    analysis: null,
    error: '',
    key: currentKey,
    requestId
  };

  function getState() {
    return { ...state };
  }

  function publish(updates) {
    state = {
      ...state,
      ...updates,
      key: currentKey,
      requestId
    };
    const snapshot = getState();
    try {
      onState(snapshot);
    } catch {
      // Observers must not interrupt controller state transitions.
    }
    return snapshot;
  }

  function invalidatePending() {
    const hadPendingTimer = hasPendingTimer;
    const scheduledTimerId = timerId;
    requestId += 1;
    hasPendingTimer = false;
    timerId = undefined;

    if (hadPendingTimer) {
      try {
        clearTimer(scheduledTimerId);
      } catch {
        // The request token still makes a callback from a failed clear stale.
      }
    }

    return hadPendingTimer;
  }

  function isCurrent(expectedRequestId, expectedKey) {
    return !disposed
      && requestId === expectedRequestId
      && currentKey === expectedKey;
  }

  function initialize(profile, cachedAnalysis) {
    if (disposed) return getState();

    const loadFailure = getRuntimeLoadFailure('analysis');
    invalidatePending();
    currentKey = createAnalysisKey(profile);

    if (loadFailure) {
      return publish({
        phase: 'load-error',
        analysis: null,
        error: getErrorMessage(loadFailure)
      });
    }

    if (analysisMatchesProfile(cachedAnalysis, profile)) {
      return publish({
        phase: 'ready',
        analysis: cachedAnalysis,
        error: ''
      });
    }

    return publish({
      phase: 'idle',
      analysis: null,
      error: ''
    });
  }

  function schedule(profile) {
    if (disposed) return false;

    const nextKey = createAnalysisKey(profile);
    if (nextKey === currentKey) return false;

    invalidatePending();
    currentKey = nextKey;
    const profileSnapshot = snapshotRawProfile(profile);
    const loadFailure = getRuntimeLoadFailure('analysis');

    if (loadFailure) {
      publish({
        phase: 'load-error',
        analysis: null,
        error: getErrorMessage(loadFailure)
      });
      return true;
    }

    publish({
      phase: 'idle',
      analysis: null,
      error: ''
    });

    const scheduledRequestId = requestId;
    let timerFired = false;
    hasPendingTimer = true;
    timerId = undefined;
    const scheduledTimerId = setTimer(() => {
      timerFired = true;
      if (!isCurrent(scheduledRequestId, nextKey)) return;

      hasPendingTimer = false;
      timerId = undefined;
      publish({
        phase: 'loading',
        analysis: null,
        error: ''
      });

      let analysisPromise;
      try {
        analysisPromise = analyzeProfileAsync(profileSnapshot);
      } catch (error) {
        commitFailure(error, scheduledRequestId, nextKey);
        return;
      }

      Promise.resolve(analysisPromise).then(
        (analysis) => commitAnalysis(analysis, scheduledRequestId, nextKey),
        (error) => commitFailure(error, scheduledRequestId, nextKey)
      );
    }, debounceMs);

    if (!timerFired && isCurrent(scheduledRequestId, nextKey)) {
      timerId = scheduledTimerId;
    }

    return true;
  }

  function commitAnalysis(analysis, expectedRequestId, expectedKey) {
    if (!isCurrent(expectedRequestId, expectedKey)) return;

    if (analysis?.status === 'blocked') {
      publish({
        phase: 'domain-error',
        analysis,
        error: getErrorMessage(analysis.error || analysis.limitation)
      });
      return;
    }

    publish({
      phase: 'ready',
      analysis,
      error: ''
    });
  }

  function commitFailure(error, expectedRequestId, expectedKey) {
    if (!isCurrent(expectedRequestId, expectedKey)) return;

    publish({
      phase: error instanceof RuntimeLoadError ? 'load-error' : 'domain-error',
      analysis: null,
      error: getErrorMessage(error)
    });
  }

  function cancelPending() {
    if (disposed) return getState();

    const wasLoading = state.phase === 'loading';
    const hadPendingTimer = invalidatePending();

    if (hadPendingTimer || wasLoading) {
      return publish({
        phase: 'idle',
        analysis: null,
        error: ''
      });
    }

    return publish({});
  }

  function dispose() {
    if (disposed) return getState();
    const snapshot = cancelPending();
    disposed = true;
    return snapshot;
  }

  return {
    initialize,
    schedule,
    cancelPending,
    dispose,
    getState
  };
}
