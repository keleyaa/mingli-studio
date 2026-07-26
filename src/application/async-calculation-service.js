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
  const importers = {
    analysis: createCachedImporter(importAnalysisRuntime),
    naming: createCachedImporter(importNamingRuntime)
  };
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
    listeners.forEach((listener) => listener(snapshot));
  }

  async function loadRuntime(runtime) {
    if (failures[runtime] !== null) {
      throw failures[runtime];
    }

    try {
      return await importers[runtime]();
    } catch (cause) {
      const isFirstFailure = failures[runtime] === null;
      const failure = (failures[runtime] ??=
        cause instanceof RuntimeLoadError ? cause : new RuntimeLoadError(runtime, cause));

      if (isFirstFailure) {
        notifyFailureListeners();
      }

      throw failure;
    }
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
    listener(getFailureSnapshot());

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
