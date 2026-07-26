const RUNTIME_LOAD_MESSAGES = {
  analysis: '命局分析运行时加载失败，请重新加载页面。',
  naming: '命名计算运行时加载失败，请重新加载页面。'
};

export class RuntimeLoadError extends Error {
  constructor(runtime, cause) {
    super(RUNTIME_LOAD_MESSAGES[runtime], { cause });
    this.name = 'RuntimeLoadError';
    this.runtime = runtime;
  }
}

export function createCachedImporter(importer) {
  let cachedPromise = null;

  return function importRuntime() {
    if (cachedPromise === null) {
      cachedPromise = Promise.resolve()
        .then(importer)
        .catch((error) => {
          cachedPromise = null;
          throw error;
        });
    }

    return cachedPromise;
  };
}

export function createAsyncCalculationService({
  importAnalysisRuntime = () => import('./preview-runtime.js'),
  importNamingRuntime = () => import('./naming-runtime.js')
} = {}) {
  const failures = {
    analysis: null,
    naming: null
  };
  const listeners = new Set();

  function getFailureSnapshot() {
    return {
      analysis: failures.analysis,
      naming: failures.naming
    };
  }

  function notifyFailureListeners() {
    const snapshot = getFailureSnapshot();
    const subscribedListeners = [...listeners];

    subscribedListeners.forEach((listener) => {
      try {
        listener(snapshot);
      } catch {
        // A subscriber must not replace the runtime failure seen by callers.
      }
    });
  }

  function latchRuntimeLoadFailure(runtime, cause) {
    const isFirstFailure = failures[runtime] === null;
    const failure = (failures[runtime] ??=
      cause instanceof RuntimeLoadError ? cause : new RuntimeLoadError(runtime, cause));

    if (isFirstFailure) {
      notifyFailureListeners();
    }

    return failure;
  }

  function createLatchingImporter(runtime, importer) {
    return () => {
      try {
        return Promise.resolve(importer()).catch((cause) => {
          throw latchRuntimeLoadFailure(runtime, cause);
        });
      } catch (cause) {
        throw latchRuntimeLoadFailure(runtime, cause);
      }
    };
  }

  const importers = {
    analysis: createCachedImporter(createLatchingImporter('analysis', importAnalysisRuntime)),
    naming: createCachedImporter(createLatchingImporter('naming', importNamingRuntime))
  };

  async function loadRuntime(runtime) {
    if (failures[runtime] !== null) {
      throw failures[runtime];
    }

    return importers[runtime]();
  }

  async function analyzeProfileAsync(rawInput) {
    const runtime = await loadRuntime('analysis');
    return runtime.analyzeProfile(rawInput);
  }

  async function generateNamesAsync(rawInput) {
    const runtime = await loadRuntime('naming');
    return runtime.generateNames(rawInput);
  }

  async function compareNameAsync(rawInput) {
    const runtime = await loadRuntime('naming');
    return runtime.compareName(rawInput);
  }

  function getRuntimeLoadFailure(runtime) {
    return failures[runtime] ?? null;
  }

  function subscribeRuntimeLoadFailures(listener) {
    listeners.add(listener);

    try {
      listener(getFailureSnapshot());
    } catch (error) {
      listeners.delete(listener);
      throw error;
    }

    return () => {
      listeners.delete(listener);
    };
  }

  return {
    analyzeProfileAsync,
    compareNameAsync,
    generateNamesAsync,
    getRuntimeLoadFailure,
    subscribeRuntimeLoadFailures
  };
}

const defaultService = createAsyncCalculationService();

export const analyzeProfileAsync = defaultService.analyzeProfileAsync;
export const generateNamesAsync = defaultService.generateNamesAsync;
export const compareNameAsync = defaultService.compareNameAsync;
export const getRuntimeLoadFailure = defaultService.getRuntimeLoadFailure;
export const subscribeRuntimeLoadFailures = defaultService.subscribeRuntimeLoadFailures;
