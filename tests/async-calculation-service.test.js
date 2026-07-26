import { describe, expect, it, vi } from 'vitest';
import * as asyncCalculationServiceModule from '../src/application/async-calculation-service.js';
import {
  RuntimeLoadError,
  createAsyncCalculationService,
  createCachedImporter
} from '../src/application/async-calculation-service.js';

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });

  return { promise, reject, resolve };
}

describe('RuntimeLoadError', () => {
  it.each([
    ['analysis', '命局分析运行时加载失败，请重新加载页面。'],
    ['naming', '命名计算运行时加载失败，请重新加载页面。']
  ])('preserves the %s runtime and cause', (runtime, message) => {
    const cause = new Error('import failed');

    const error = new RuntimeLoadError(runtime, cause);

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('RuntimeLoadError');
    expect(error.message).toBe(message);
    expect(error.runtime).toBe(runtime);
    expect(error.cause).toBe(cause);
  });
});

describe('createCachedImporter', () => {
  it('reuses one in-flight and successful promise', async () => {
    const deferred = createDeferred();
    const runtime = { analyzeProfile: vi.fn() };
    const importer = vi.fn(() => deferred.promise);
    const cachedImporter = createCachedImporter(importer);

    const first = cachedImporter();
    const concurrent = cachedImporter();

    expect(concurrent).toBe(first);
    await Promise.resolve();
    expect(importer).toHaveBeenCalledTimes(1);

    deferred.resolve(runtime);

    await expect(first).resolves.toBe(runtime);
    expect(cachedImporter()).toBe(first);
    expect(importer).toHaveBeenCalledTimes(1);
  });

  it('clears a rejected promise so the next call can retry', async () => {
    const cause = new Error('temporary import failure');
    const runtime = { analyzeProfile: vi.fn() };
    const importer = vi
      .fn()
      .mockRejectedValueOnce(cause)
      .mockResolvedValueOnce(runtime);
    const cachedImporter = createCachedImporter(importer);

    const failedPromise = cachedImporter();

    await expect(failedPromise).rejects.toBe(cause);

    const retriedPromise = cachedImporter();

    expect(retriedPromise).not.toBe(failedPromise);
    await expect(retriedPromise).resolves.toBe(runtime);
    expect(importer).toHaveBeenCalledTimes(2);
  });

  it('shares one cached promise when the importer throws synchronously', async () => {
    const cause = new Error('synchronous import failure');
    const importer = vi.fn(() => {
      throw cause;
    });
    const cachedImporter = createCachedImporter(importer);

    const first = cachedImporter();
    const concurrent = cachedImporter();

    expect(concurrent).toBe(first);
    expect(importer).not.toHaveBeenCalled();

    const [firstResult, concurrentResult] = await Promise.allSettled([first, concurrent]);

    expect(firstResult).toEqual({ status: 'rejected', reason: cause });
    expect(concurrentResult).toEqual({ status: 'rejected', reason: cause });
    expect(importer).toHaveBeenCalledTimes(1);
  });

  it('returns the cached promise when the importer reenters', async () => {
    const runtime = { analyzeProfile: vi.fn() };
    let cachedImporter;
    let reenteredPromise;
    const importer = vi.fn(() => {
      reenteredPromise = cachedImporter();
      return runtime;
    });
    cachedImporter = createCachedImporter(importer);

    const first = cachedImporter();

    await expect(first).resolves.toBe(runtime);
    expect(reenteredPromise).toBe(first);
    expect(importer).toHaveBeenCalledTimes(1);
  });
});

describe('createAsyncCalculationService', () => {
  it('loads the analysis runtime once for concurrent calls and reuses it', async () => {
    const deferred = createDeferred();
    const analyzeProfile = vi.fn((input) => ({ analyzed: input.id }));
    const importAnalysisRuntime = vi.fn(() => deferred.promise);
    const importNamingRuntime = vi.fn();
    const service = createAsyncCalculationService({
      importAnalysisRuntime,
      importNamingRuntime
    });

    const first = service.analyzeProfileAsync({ id: 1 });
    const concurrent = service.analyzeProfileAsync({ id: 2 });

    await Promise.resolve();
    expect(importAnalysisRuntime).toHaveBeenCalledTimes(1);
    expect(importNamingRuntime).not.toHaveBeenCalled();

    deferred.resolve({ analyzeProfile });

    await expect(first).resolves.toEqual({ analyzed: 1 });
    await expect(concurrent).resolves.toEqual({ analyzed: 2 });
    await expect(service.analyzeProfileAsync({ id: 3 })).resolves.toEqual({ analyzed: 3 });
    expect(importAnalysisRuntime).toHaveBeenCalledTimes(1);
  });

  it('shares one naming runtime between concurrent generation and comparison calls', async () => {
    const deferred = createDeferred();
    const generateNames = vi.fn((input) => [`generated:${input.id}`]);
    const compareName = vi.fn((input) => ({ compared: input.id }));
    const importAnalysisRuntime = vi.fn();
    const importNamingRuntime = vi.fn(() => deferred.promise);
    const service = createAsyncCalculationService({
      importAnalysisRuntime,
      importNamingRuntime
    });

    const generation = service.generateNamesAsync({ id: 1 });
    const comparison = service.compareNameAsync({ id: 2 });

    await Promise.resolve();
    expect(importNamingRuntime).toHaveBeenCalledTimes(1);
    expect(importAnalysisRuntime).not.toHaveBeenCalled();

    deferred.resolve({ compareName, generateNames });

    await expect(generation).resolves.toEqual(['generated:1']);
    await expect(comparison).resolves.toEqual({ compared: 2 });
    await expect(service.generateNamesAsync({ id: 3 })).resolves.toEqual(['generated:3']);
    await expect(service.compareNameAsync({ id: 4 })).resolves.toEqual({ compared: 4 });
    expect(importNamingRuntime).toHaveBeenCalledTimes(1);
  });

  it('latches one RuntimeLoadError instance for concurrent import rejection', async () => {
    const deferred = createDeferred();
    const cause = new Error('analysis chunk unavailable');
    const importAnalysisRuntime = vi.fn(() => deferred.promise);
    const snapshots = [];
    const service = createAsyncCalculationService({
      importAnalysisRuntime,
      importNamingRuntime: vi.fn()
    });
    service.subscribeRuntimeLoadFailures((snapshot) => snapshots.push(snapshot));

    const first = service.analyzeProfileAsync({ id: 1 });
    const concurrent = service.analyzeProfileAsync({ id: 2 });
    deferred.reject(cause);

    const [firstResult, concurrentResult] = await Promise.allSettled([first, concurrent]);
    const failure = service.getRuntimeLoadFailure('analysis');

    expect(firstResult.status).toBe('rejected');
    expect(concurrentResult.status).toBe('rejected');
    expect(firstResult.reason).toBeInstanceOf(RuntimeLoadError);
    expect(firstResult.reason).toBe(concurrentResult.reason);
    expect(firstResult.reason).toBe(failure);
    expect(firstResult.reason.cause).toBe(cause);
    expect(snapshots).toHaveLength(2);
    expect(snapshots[1].analysis).toBe(failure);
    expect(importAnalysisRuntime).toHaveBeenCalledTimes(1);
  });

  it('latches an importer failure before the rejected cache can be retried', async () => {
    const deferred = createDeferred();
    const cause = new Error('analysis chunk unavailable');
    const importAnalysisRuntime = vi.fn(() => deferred.promise);
    const service = createAsyncCalculationService({
      importAnalysisRuntime,
      importNamingRuntime: vi.fn()
    });

    const firstCall = service.analyzeProfileAsync({ id: 1 }).catch((error) => error);
    await Promise.resolve();
    await Promise.resolve();
    expect(importAnalysisRuntime).toHaveBeenCalledTimes(1);

    let windowCall;
    deferred.promise.catch(() => {
      queueMicrotask(() => {
        windowCall = service.analyzeProfileAsync({ id: 2 }).catch((error) => error);
      });
    });
    deferred.reject(cause);

    const firstFailure = await firstCall;
    const windowFailure = await windowCall;

    expect(importAnalysisRuntime).toHaveBeenCalledTimes(1);
    expect(firstFailure).toBeInstanceOf(RuntimeLoadError);
    expect(windowFailure).toBe(firstFailure);
    expect(service.getRuntimeLoadFailure('analysis')).toBe(firstFailure);
  });

  it('latches an importer RuntimeLoadError without wrapping it again', async () => {
    const failure = new RuntimeLoadError('analysis', new Error('already wrapped'));
    const importAnalysisRuntime = vi.fn().mockRejectedValue(failure);
    const service = createAsyncCalculationService({
      importAnalysisRuntime,
      importNamingRuntime: vi.fn()
    });

    await expect(service.analyzeProfileAsync({})).rejects.toBe(failure);
    await expect(service.analyzeProfileAsync({})).rejects.toBe(failure);
    expect(service.getRuntimeLoadFailure('analysis')).toBe(failure);
    expect(importAnalysisRuntime).toHaveBeenCalledTimes(1);
  });

  it('keeps an analysis import failure latched while naming still succeeds', async () => {
    const cause = new Error('analysis import failed');
    const importAnalysisRuntime = vi.fn().mockRejectedValue(cause);
    const importNamingRuntime = vi.fn().mockResolvedValue({
      compareName: vi.fn(),
      generateNames: (input) => [`name:${input.id}`]
    });
    const service = createAsyncCalculationService({
      importAnalysisRuntime,
      importNamingRuntime
    });

    const firstFailure = await service.analyzeProfileAsync({}).catch((error) => error);
    const latchedFailure = await service.analyzeProfileAsync({}).catch((error) => error);

    expect(latchedFailure).toBe(firstFailure);
    expect(service.getRuntimeLoadFailure('analysis')).toBe(firstFailure);
    expect(importAnalysisRuntime).toHaveBeenCalledTimes(1);
    await expect(service.generateNamesAsync({ id: 7 })).resolves.toEqual(['name:7']);
    expect(importNamingRuntime).toHaveBeenCalledTimes(1);
    expect(service.getRuntimeLoadFailure('naming')).toBeNull();
  });

  it('keeps a naming import failure latched while analysis still succeeds', async () => {
    const cause = new Error('naming import failed');
    const importAnalysisRuntime = vi.fn().mockResolvedValue({
      analyzeProfile: (input) => ({ profile: input.id })
    });
    const importNamingRuntime = vi.fn().mockRejectedValue(cause);
    const service = createAsyncCalculationService({
      importAnalysisRuntime,
      importNamingRuntime
    });

    const firstFailure = await service.generateNamesAsync({}).catch((error) => error);
    const latchedFailure = await service.compareNameAsync({}).catch((error) => error);

    expect(latchedFailure).toBe(firstFailure);
    expect(service.getRuntimeLoadFailure('naming')).toBe(firstFailure);
    expect(importNamingRuntime).toHaveBeenCalledTimes(1);
    await expect(service.analyzeProfileAsync({ id: 8 })).resolves.toEqual({ profile: 8 });
    expect(importAnalysisRuntime).toHaveBeenCalledTimes(1);
    expect(service.getRuntimeLoadFailure('analysis')).toBeNull();
  });

  it('allows a new service factory to retry a failed runtime import', async () => {
    const cause = new Error('first document failed');
    const runtime = { analyzeProfile: (input) => ({ profile: input.id }) };
    const importAnalysisRuntime = vi
      .fn()
      .mockRejectedValueOnce(cause)
      .mockResolvedValueOnce(runtime);

    const firstDocument = createAsyncCalculationService({
      importAnalysisRuntime,
      importNamingRuntime: vi.fn()
    });
    await expect(firstDocument.analyzeProfileAsync({})).rejects.toBeInstanceOf(RuntimeLoadError);
    await expect(firstDocument.analyzeProfileAsync({})).rejects.toBe(
      firstDocument.getRuntimeLoadFailure('analysis')
    );

    const nextDocument = createAsyncCalculationService({
      importAnalysisRuntime,
      importNamingRuntime: vi.fn()
    });

    await expect(nextDocument.analyzeProfileAsync({ id: 9 })).resolves.toEqual({ profile: 9 });
    expect(importAnalysisRuntime).toHaveBeenCalledTimes(2);
    expect(nextDocument.getRuntimeLoadFailure('analysis')).toBeNull();
  });

  it('publishes an initial snapshot and only first failures until unsubscribe', async () => {
    const analysisCause = new Error('analysis failed');
    const namingCause = new Error('naming failed');
    const listener = vi.fn();
    const service = createAsyncCalculationService({
      importAnalysisRuntime: vi.fn().mockRejectedValue(analysisCause),
      importNamingRuntime: vi.fn().mockRejectedValue(namingCause)
    });

    const unsubscribe = service.subscribeRuntimeLoadFailures(listener);

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenLastCalledWith({ analysis: null, naming: null });

    await expect(service.analyzeProfileAsync({})).rejects.toBeInstanceOf(RuntimeLoadError);
    const analysisFailure = service.getRuntimeLoadFailure('analysis');
    expect(listener).toHaveBeenCalledTimes(2);
    expect(listener).toHaveBeenLastCalledWith({ analysis: analysisFailure, naming: null });

    await expect(service.analyzeProfileAsync({})).rejects.toBe(analysisFailure);
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
    await expect(service.generateNamesAsync({})).rejects.toBeInstanceOf(RuntimeLoadError);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('isolates listener errors and continues notifying later listeners', async () => {
    const listenerError = new Error('listener failed');
    const throwingListener = vi.fn((snapshot) => {
      if (snapshot.analysis !== null) {
        throw listenerError;
      }
    });
    const laterListener = vi.fn();
    const service = createAsyncCalculationService({
      importAnalysisRuntime: vi.fn().mockRejectedValue(new Error('analysis failed')),
      importNamingRuntime: vi.fn()
    });
    service.subscribeRuntimeLoadFailures(throwingListener);
    service.subscribeRuntimeLoadFailures(laterListener);

    const receivedError = await service.analyzeProfileAsync({}).catch((error) => error);
    const failure = service.getRuntimeLoadFailure('analysis');

    expect(receivedError).toBe(failure);
    expect(receivedError).not.toBe(listenerError);
    expect(throwingListener).toHaveBeenCalledTimes(2);
    expect(laterListener).toHaveBeenCalledTimes(2);
    expect(laterListener.mock.calls[1][0].analysis).toBe(failure);
  });

  it('does not notify a listener twice when it subscribes during failure notification', async () => {
    const lateListener = vi.fn();
    const service = createAsyncCalculationService({
      importAnalysisRuntime: vi.fn().mockRejectedValue(new Error('analysis failed')),
      importNamingRuntime: vi.fn()
    });
    service.subscribeRuntimeLoadFailures((snapshot) => {
      if (snapshot.analysis !== null) {
        service.subscribeRuntimeLoadFailures(lateListener);
      }
    });

    await expect(service.analyzeProfileAsync({})).rejects.toBeInstanceOf(RuntimeLoadError);

    expect(lateListener).toHaveBeenCalledTimes(1);
    expect(lateListener.mock.calls[0][0].analysis).toBe(
      service.getRuntimeLoadFailure('analysis')
    );
  });

  it('removes a listener whose initial snapshot callback throws', async () => {
    const listenerError = new Error('initial listener failed');
    const listener = vi.fn(() => {
      throw listenerError;
    });
    const service = createAsyncCalculationService({
      importAnalysisRuntime: vi.fn().mockRejectedValue(new Error('analysis failed')),
      importNamingRuntime: vi.fn()
    });

    expect(() => service.subscribeRuntimeLoadFailures(listener)).toThrow(listenerError);

    const receivedError = await service.analyzeProfileAsync({}).catch((error) => error);

    expect(receivedError).toBeInstanceOf(RuntimeLoadError);
    expect(receivedError).toBe(service.getRuntimeLoadFailure('analysis'));
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('passes through a domain RangeError without latching an analysis failure', async () => {
    const domainError = new RangeError('birth hour is invalid');
    const service = createAsyncCalculationService({
      importAnalysisRuntime: vi.fn().mockResolvedValue({
        analyzeProfile: () => {
          throw domainError;
        }
      }),
      importNamingRuntime: vi.fn()
    });

    await expect(service.analyzeProfileAsync({})).rejects.toBe(domainError);
    expect(service.getRuntimeLoadFailure('analysis')).toBeNull();
  });

  it('passes through ordinary domain errors without latching a naming failure', async () => {
    const generationError = new Error('generation rejected input');
    const comparisonError = new Error('comparison rejected input');
    const service = createAsyncCalculationService({
      importAnalysisRuntime: vi.fn(),
      importNamingRuntime: vi.fn().mockResolvedValue({
        generateNames: () => {
          throw generationError;
        },
        compareName: () => {
          throw comparisonError;
        }
      })
    });

    await expect(service.generateNamesAsync({})).rejects.toBe(generationError);
    await expect(service.compareNameAsync({})).rejects.toBe(comparisonError);
    expect(service.getRuntimeLoadFailure('naming')).toBeNull();
  });
});

describe('default async calculation service exports', () => {
  it('exposes the factory helpers and five forwarded operations', () => {
    expect(Object.keys(asyncCalculationServiceModule).sort()).toEqual([
      'RuntimeLoadError',
      'analyzeProfileAsync',
      'compareNameAsync',
      'createAsyncCalculationService',
      'createCachedImporter',
      'generateNamesAsync',
      'getRuntimeLoadFailure',
      'subscribeRuntimeLoadFailures'
    ]);
    expect(asyncCalculationServiceModule.getRuntimeLoadFailure('analysis')).toBeNull();
    expect(asyncCalculationServiceModule.getRuntimeLoadFailure('naming')).toBeNull();
  });
});
