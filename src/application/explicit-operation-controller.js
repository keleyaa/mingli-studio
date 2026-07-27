import { nextTick } from 'vue';

function callSynchronous(label, callback, ...args) {
  const result = callback(...args);
  if (result === null || (typeof result !== 'object' && typeof result !== 'function')) {
    return result;
  }

  const then = result.then;
  if (typeof then !== 'function') return result;

  try {
    then.call(result, undefined, () => {});
  } catch {
    // The synchronous contract error remains the public failure for thenables.
  }
  throw new TypeError(`${label} must be synchronous`);
}

export async function waitForPaint({
  nextTickFn = nextTick,
  requestAnimationFrameFn = globalThis.requestAnimationFrame
} = {}) {
  await nextTickFn();
  await new Promise((resolve) => requestAnimationFrameFn(resolve));
  await new Promise((resolve) => requestAnimationFrameFn(resolve));
}

export function createOperationController({
  setBusy,
  waitForPaintFn = waitForPaint,
  getRuntimeLoadFailure = () => null
} = {}) {
  let active = false;
  let token = 0;

  function isCurrent(operationToken) {
    return active && token === operationToken;
  }

  async function run({ kind, runtime, before, calculate, commit, fail }) {
    const runtimeLoadFailure = callSynchronous(
      'getRuntimeLoadFailure',
      getRuntimeLoadFailure,
      runtime
    );
    if (runtimeLoadFailure) {
      callSynchronous('fail', fail, runtimeLoadFailure);
      return false;
    }

    if (active) return false;

    const operationToken = ++token;
    active = true;

    try {
      callSynchronous('setBusy', setBusy, kind);
      let result;
      try {
        callSynchronous('before', before);
        await waitForPaintFn();
        if (!isCurrent(operationToken)) return true;
        result = await calculate();
      } catch (error) {
        if (isCurrent(operationToken)) callSynchronous('fail', fail, error);
        return true;
      }

      if (isCurrent(operationToken)) callSynchronous('commit', commit, result);
      return true;
    } finally {
      if (isCurrent(operationToken)) {
        active = false;
        callSynchronous('setBusy', setBusy, null);
      }
    }
  }

  function cancel() {
    token += 1;
    active = false;
    callSynchronous('setBusy', setBusy, null);
  }

  return { run, cancel };
}
