import { describe, expect, it, vi } from 'vitest';
import { RuntimeLoadError } from '../src/application/async-calculation-service.js';
import { createPreviewController } from '../src/application/preview-controller.js';
import { createAnalysisKey } from '../src/domain/analysis-key.js';

const BASE_PROFILE = {
  surname: '李',
  gender: 'female',
  birthDate: '1992-08-16',
  birthHour: 9,
  useTrueSolarTime: true,
  birthLongitude: 116.4,
  style: 'balanced',
  generationChar: '',
  count: 20,
  originalName: '李明月',
  ancestorNames: ''
};

function completeAnalysis(input = BASE_PROFILE, marker = 'complete') {
  return { status: 'complete', input: { ...input }, marker };
}

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, reject, resolve };
}

function createTimerHarness() {
  let nextId = 1;
  const pending = new Map();
  const setTimer = vi.fn((callback, delay) => {
    const id = nextId++;
    pending.set(id, { callback, delay });
    return id;
  });
  const clearTimer = vi.fn((id) => pending.delete(id));

  function runNext() {
    const entry = pending.entries().next().value;
    if (!entry) throw new Error('No pending timer');
    const [id, { callback }] = entry;
    pending.delete(id);
    callback();
  }

  return { clearTimer, pending, runNext, setTimer };
}

function createHarness({
  analyzeProfileAsync = vi.fn(),
  getRuntimeLoadFailure = vi.fn(() => null),
  debounceMs,
  observeState = vi.fn(),
  timers = createTimerHarness()
} = {}) {
  const snapshots = [];
  const onState = vi.fn((state) => {
    snapshots.push(state);
    observeState(state);
  });
  const options = {
    analyzeProfileAsync,
    getRuntimeLoadFailure,
    onState,
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer
  };
  if (debounceMs !== undefined) options.debounceMs = debounceMs;

  return {
    analyzeProfileAsync,
    controller: createPreviewController(options),
    getRuntimeLoadFailure,
    onState,
    snapshots,
    timers
  };
}

async function flushMicrotasks() {
  await Promise.resolve();
  await Promise.resolve();
}

describe('createPreviewController initialization', () => {
  it('initializes ready from a matching complete cache without loading', () => {
    const cachedAnalysis = completeAnalysis();
    const harness = createHarness();

    harness.controller.initialize(BASE_PROFILE, cachedAnalysis);

    expect(harness.controller.getState()).toMatchObject({
      phase: 'ready',
      analysis: cachedAnalysis,
      error: '',
      key: createAnalysisKey(BASE_PROFILE)
    });
    expect(harness.timers.setTimer).not.toHaveBeenCalled();
    expect(harness.analyzeProfileAsync).not.toHaveBeenCalled();
  });

  it('initializes idle when a cache does not match the profile', () => {
    const harness = createHarness();
    const cachedAnalysis = completeAnalysis({ ...BASE_PROFILE, birthHour: 10 });

    harness.controller.initialize(BASE_PROFILE, cachedAnalysis);

    expect(harness.controller.getState()).toMatchObject({
      phase: 'idle',
      analysis: null,
      error: '',
      key: createAnalysisKey(BASE_PROFILE)
    });
    expect(harness.analyzeProfileAsync).not.toHaveBeenCalled();
  });

  it('gives a runtime failure latch priority over a matching cache', () => {
    const failure = new RuntimeLoadError('analysis', new Error('chunk failed'));
    const harness = createHarness({
      getRuntimeLoadFailure: vi.fn(() => failure)
    });

    harness.controller.initialize(BASE_PROFILE, completeAnalysis());

    expect(harness.controller.getState()).toMatchObject({
      phase: 'load-error',
      analysis: null,
      error: failure.message,
      key: createAnalysisKey(BASE_PROFILE)
    });
    expect(harness.timers.setTimer).not.toHaveBeenCalled();
    expect(harness.analyzeProfileAsync).not.toHaveBeenCalled();
  });

  it('reads the runtime failure latch before invalidating pending work', () => {
    let failure = null;
    const getRuntimeLoadFailure = vi.fn(() => failure);
    const harness = createHarness({ getRuntimeLoadFailure });
    harness.controller.schedule(BASE_PROFILE);
    failure = new RuntimeLoadError('analysis', new Error('chunk failed'));
    getRuntimeLoadFailure.mockClear();
    harness.timers.clearTimer.mockClear();

    harness.controller.initialize({ ...BASE_PROFILE, surname: '王' }, null);

    expect(getRuntimeLoadFailure).toHaveBeenCalledWith('analysis');
    expect(harness.timers.clearTimer).toHaveBeenCalledTimes(1);
    expect(getRuntimeLoadFailure.mock.invocationCallOrder[0]).toBeLessThan(
      harness.timers.clearTimer.mock.invocationCallOrder[0]
    );
  });
});

describe('createPreviewController scheduling', () => {
  it('leaves ready state, request id, timers, and loader untouched for the same key', () => {
    const harness = createHarness();
    harness.controller.initialize(BASE_PROFILE, completeAnalysis());
    const before = harness.controller.getState();
    const publishCount = harness.onState.mock.calls.length;

    const scheduled = harness.controller.schedule({
      ...BASE_PROFILE,
      style: 'classic',
      count: 40,
      originalName: '李清照'
    });

    expect(scheduled).toBe(false);
    expect(harness.controller.getState()).toEqual(before);
    expect(harness.onState).toHaveBeenCalledTimes(publishCount);
    expect(harness.timers.clearTimer).not.toHaveBeenCalled();
    expect(harness.timers.setTimer).not.toHaveBeenCalled();
    expect(harness.analyzeProfileAsync).not.toHaveBeenCalled();
  });

  it('debounces changed keys and uses a shallow snapshot of the last raw profile', () => {
    const harness = createHarness({ debounceMs: 25 });
    harness.controller.initialize(BASE_PROFILE, null);
    const firstProfile = { ...BASE_PROFILE, surname: '王' };
    const lastProfile = { ...BASE_PROFILE, surname: '张' };

    expect(harness.controller.schedule(firstProfile)).toBe(true);
    expect(harness.controller.schedule(lastProfile)).toBe(true);
    lastProfile.surname = '赵';

    expect(harness.timers.clearTimer).toHaveBeenCalledTimes(1);
    expect(harness.timers.pending.size).toBe(1);
    expect([...harness.timers.pending.values()][0].delay).toBe(25);

    harness.timers.runNext();

    expect(harness.analyzeProfileAsync).toHaveBeenCalledTimes(1);
    expect(harness.analyzeProfileAsync).toHaveBeenCalledWith({
      ...BASE_PROFILE,
      surname: '张'
    });
    expect(harness.analyzeProfileAsync.mock.calls[0][0]).not.toBe(lastProfile);
  });

  it('uses a 300 ms debounce by default', () => {
    const harness = createHarness();

    harness.controller.schedule(BASE_PROFILE);

    expect(harness.timers.setTimer).toHaveBeenCalledTimes(1);
    expect(harness.timers.setTimer.mock.calls[0][1]).toBe(300);
  });

  it('allows only the latest key and request id to commit out-of-order promises', async () => {
    const first = createDeferred();
    const latest = createDeferred();
    const analyzeProfileAsync = vi
      .fn()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(latest.promise);
    const harness = createHarness({ analyzeProfileAsync });
    const firstProfile = { ...BASE_PROFILE, surname: '王' };
    const latestProfile = { ...BASE_PROFILE, surname: '张' };

    harness.controller.schedule(firstProfile);
    harness.timers.runNext();
    harness.controller.schedule(latestProfile);
    harness.timers.runNext();
    const latestLoadingState = harness.controller.getState();

    first.resolve(completeAnalysis(firstProfile, 'stale'));
    await flushMicrotasks();
    expect(harness.controller.getState()).toEqual(latestLoadingState);

    const latestAnalysis = completeAnalysis(latestProfile, 'latest');
    latest.resolve(latestAnalysis);
    await flushMicrotasks();

    expect(harness.controller.getState()).toMatchObject({
      phase: 'ready',
      analysis: latestAnalysis,
      error: '',
      key: createAnalysisKey(latestProfile)
    });
  });

  it('keeps a latched load error across changed keys without scheduling the loader', () => {
    let failure = null;
    const harness = createHarness({
      getRuntimeLoadFailure: vi.fn(() => failure)
    });
    harness.controller.initialize(BASE_PROFILE, completeAnalysis());
    failure = new RuntimeLoadError('analysis', new Error('chunk failed'));

    expect(harness.controller.schedule({ ...BASE_PROFILE, surname: '王' })).toBe(true);
    const firstFailureState = harness.controller.getState();
    expect(firstFailureState).toMatchObject({
      phase: 'load-error',
      analysis: null,
      error: failure.message
    });

    expect(harness.controller.schedule({ ...BASE_PROFILE, surname: '张' })).toBe(true);
    expect(harness.controller.getState()).toMatchObject({
      phase: 'load-error',
      analysis: null,
      error: failure.message
    });
    expect(harness.timers.setTimer).not.toHaveBeenCalled();
    expect(harness.analyzeProfileAsync).not.toHaveBeenCalled();
  });

  it('continues scheduling when the idle state observer throws', async () => {
    const observerError = new Error('idle observer failed');
    const analysis = completeAnalysis();
    const observeState = vi
      .fn()
      .mockImplementationOnce(() => {
        throw observerError;
      });
    const harness = createHarness({
      analyzeProfileAsync: vi.fn().mockResolvedValue(analysis),
      observeState
    });

    expect(() => harness.controller.schedule(BASE_PROFILE)).not.toThrow();
    expect(harness.timers.pending.size).toBe(1);
    expect(harness.controller.schedule({ ...BASE_PROFILE, style: 'classic' })).toBe(false);

    harness.timers.runNext();
    await flushMicrotasks();

    expect(harness.analyzeProfileAsync).toHaveBeenCalledTimes(1);
    expect(harness.controller.getState()).toMatchObject({
      phase: 'ready',
      analysis
    });
  });

  it('starts and completes analysis when the loading state observer throws', async () => {
    const observerError = new Error('loading observer failed');
    const analysis = completeAnalysis();
    const harness = createHarness({
      analyzeProfileAsync: vi.fn().mockResolvedValue(analysis),
      observeState: vi.fn((state) => {
        if (state.phase === 'loading') throw observerError;
      })
    });
    harness.controller.schedule(BASE_PROFILE);

    expect(() => harness.timers.runNext()).not.toThrow();
    await flushMicrotasks();

    expect(harness.analyzeProfileAsync).toHaveBeenCalledTimes(1);
    expect(harness.controller.getState()).toMatchObject({
      phase: 'ready',
      analysis
    });
  });
});

describe('createPreviewController results and failures', () => {
  it('publishes a blocked result as a domain error', async () => {
    const blocked = {
      status: 'blocked',
      input: { ...BASE_PROFILE },
      error: '出生资料无法排盘'
    };
    const harness = createHarness({
      analyzeProfileAsync: vi.fn().mockResolvedValue(blocked)
    });

    harness.controller.schedule(BASE_PROFILE);
    harness.timers.runNext();
    await flushMicrotasks();

    expect(harness.controller.getState()).toMatchObject({
      phase: 'domain-error',
      analysis: blocked,
      error: blocked.error
    });
  });

  it.each([
    ['Error', new Error('命局计算失败')],
    ['RangeError', new RangeError('出生时刻超出范围')]
  ])('publishes an ordinary %s rejection as a domain error without a latch', async (_name, error) => {
    const getRuntimeLoadFailure = vi.fn(() => null);
    const harness = createHarness({
      analyzeProfileAsync: vi.fn().mockRejectedValue(error),
      getRuntimeLoadFailure
    });

    harness.controller.schedule(BASE_PROFILE);
    harness.timers.runNext();
    await flushMicrotasks();

    expect(harness.controller.getState()).toMatchObject({
      phase: 'domain-error',
      analysis: null,
      error: error.message
    });
    expect(harness.controller.getState().phase).not.toBe('loading');
    expect(getRuntimeLoadFailure('analysis')).toBeNull();
  });

  it('publishes a RuntimeLoadError rejection as a load error', async () => {
    const failure = new RuntimeLoadError('analysis', new Error('chunk failed'));
    const harness = createHarness({
      analyzeProfileAsync: vi.fn().mockRejectedValue(failure)
    });

    harness.controller.schedule(BASE_PROFILE);
    harness.timers.runNext();
    await flushMicrotasks();

    expect(harness.controller.getState()).toMatchObject({
      phase: 'load-error',
      analysis: null,
      error: failure.message
    });
  });
});

describe('createPreviewController cancellation', () => {
  it('clears a pending debounce and publishes a clean idle state', () => {
    const harness = createHarness();
    harness.controller.schedule(BASE_PROFILE);
    const scheduledRequestId = harness.controller.getState().requestId;

    harness.controller.cancelPending();

    expect(harness.timers.clearTimer).toHaveBeenCalledTimes(1);
    expect(harness.timers.pending.size).toBe(0);
    expect(harness.controller.getState()).toMatchObject({
      phase: 'idle',
      analysis: null,
      error: '',
      requestId: scheduledRequestId + 1
    });
    expect(harness.analyzeProfileAsync).not.toHaveBeenCalled();
  });

  it('invalidates an in-flight request and ignores its late result', async () => {
    const deferred = createDeferred();
    const harness = createHarness({
      analyzeProfileAsync: vi.fn(() => deferred.promise)
    });
    harness.controller.schedule(BASE_PROFILE);
    harness.timers.runNext();

    harness.controller.cancelPending();
    const cancelledState = harness.controller.getState();
    expect(cancelledState.phase).toBe('idle');

    deferred.resolve(completeAnalysis());
    await flushMicrotasks();

    expect(harness.controller.getState()).toEqual(cancelledState);
  });

  it('preserves stable ready, domain-error, and load-error states while updating request ids', async () => {
    const readyHarness = createHarness();
    readyHarness.controller.initialize(BASE_PROFILE, completeAnalysis());

    const blocked = { status: 'blocked', input: BASE_PROFILE, error: 'blocked input' };
    const domainHarness = createHarness({
      analyzeProfileAsync: vi.fn().mockResolvedValue(blocked)
    });
    domainHarness.controller.schedule(BASE_PROFILE);
    domainHarness.timers.runNext();
    await flushMicrotasks();

    const failure = new RuntimeLoadError('analysis', new Error('chunk failed'));
    const loadHarness = createHarness({
      getRuntimeLoadFailure: vi.fn(() => failure)
    });
    loadHarness.controller.initialize(BASE_PROFILE, null);

    for (const harness of [readyHarness, domainHarness, loadHarness]) {
      const before = harness.controller.getState();
      harness.controller.cancelPending();
      const after = harness.controller.getState();

      expect(after).toEqual({ ...before, requestId: before.requestId + 1 });
    }
  });

  it.each(['resolve', 'reject'])('ignores a late %s after dispose', async (outcome) => {
    const deferred = createDeferred();
    const harness = createHarness({
      analyzeProfileAsync: vi.fn(() => deferred.promise)
    });
    harness.controller.schedule(BASE_PROFILE);
    harness.timers.runNext();

    harness.controller.dispose();
    const disposedState = harness.controller.getState();
    const publishCount = harness.onState.mock.calls.length;

    if (outcome === 'resolve') {
      deferred.resolve(completeAnalysis());
    } else {
      deferred.reject(new Error('late failure'));
    }
    await flushMicrotasks();

    expect(harness.controller.getState()).toEqual(disposedState);
    expect(harness.onState).toHaveBeenCalledTimes(publishCount);
  });

  it('finishes disposal and ignores a late result when the state observer throws', async () => {
    const deferred = createDeferred();
    let throwOnState = false;
    const harness = createHarness({
      analyzeProfileAsync: vi.fn(() => deferred.promise),
      observeState: vi.fn(() => {
        if (throwOnState) throw new Error('dispose observer failed');
      })
    });
    harness.controller.schedule(BASE_PROFILE);
    harness.timers.runNext();
    throwOnState = true;

    expect(() => harness.controller.dispose()).not.toThrow();
    const disposedState = harness.controller.getState();
    expect(disposedState.phase).toBe('idle');
    expect(harness.controller.schedule({ ...BASE_PROFILE, surname: '王' })).toBe(false);

    deferred.resolve(completeAnalysis());
    await flushMicrotasks();

    expect(harness.controller.getState()).toEqual(disposedState);
  });

  it('invalidates a pending callback before a throwing clearTimer can interrupt cancellation', () => {
    const timers = createTimerHarness();
    const harness = createHarness({ timers });
    harness.controller.schedule(BASE_PROFILE);
    const staleCallback = [...timers.pending.values()][0].callback;
    timers.clearTimer.mockImplementation(() => {
      staleCallback();
      throw new Error('clear timer failed');
    });
    const scheduledRequestId = harness.controller.getState().requestId;

    expect(() => harness.controller.cancelPending()).not.toThrow();
    const cancelledState = harness.controller.getState();
    expect(cancelledState).toMatchObject({
      phase: 'idle',
      requestId: scheduledRequestId + 1
    });

    timers.runNext();

    expect(harness.analyzeProfileAsync).not.toHaveBeenCalled();
    expect(harness.controller.getState()).toEqual(cancelledState);
  });

  it('finishes disposal when clearTimer throws and rejects old callbacks and promises', async () => {
    const first = createDeferred();
    const timers = createTimerHarness();
    let staleCallback;
    timers.clearTimer.mockImplementation(() => {
      staleCallback();
      throw new Error('clear timer failed');
    });
    const harness = createHarness({
      analyzeProfileAsync: vi.fn(() => first.promise),
      timers
    });
    harness.controller.schedule(BASE_PROFILE);
    timers.runNext();
    harness.controller.schedule({ ...BASE_PROFILE, surname: '王' });
    staleCallback = [...timers.pending.values()][0].callback;

    expect(() => harness.controller.dispose()).not.toThrow();
    const disposedState = harness.controller.getState();
    expect(harness.controller.schedule({ ...BASE_PROFILE, surname: '张' })).toBe(false);

    timers.runNext();
    first.resolve(completeAnalysis(BASE_PROFILE, 'late'));
    await flushMicrotasks();

    expect(harness.analyzeProfileAsync).toHaveBeenCalledTimes(1);
    expect(harness.controller.getState()).toEqual(disposedState);
  });

  it('lets initialize invalidate an older request before publishing a load latch', async () => {
    const deferred = createDeferred();
    let failure = null;
    const harness = createHarness({
      analyzeProfileAsync: vi.fn(() => deferred.promise),
      getRuntimeLoadFailure: vi.fn(() => failure)
    });
    harness.controller.schedule(BASE_PROFILE);
    harness.timers.runNext();
    failure = new RuntimeLoadError('analysis', new Error('chunk failed'));

    harness.controller.initialize(BASE_PROFILE, completeAnalysis());
    const initializedState = harness.controller.getState();
    expect(initializedState.phase).toBe('load-error');

    deferred.resolve(completeAnalysis(BASE_PROFILE, 'stale'));
    await flushMicrotasks();

    expect(harness.controller.getState()).toEqual(initializedState);
  });

  it('publishes and returns independent top-level state snapshots', () => {
    const harness = createHarness();
    harness.controller.initialize(BASE_PROFILE, completeAnalysis());
    harness.controller.schedule({ ...BASE_PROFILE, surname: '王' });

    expect(harness.snapshots[0]).not.toBe(harness.snapshots[1]);
    const exposed = harness.controller.getState();
    exposed.phase = 'mutated';
    harness.snapshots.at(-1).phase = 'also-mutated';

    expect(harness.controller.getState().phase).toBe('idle');
  });
});
