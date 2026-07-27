import { nextTick } from 'vue';

export async function waitForPaint({
  nextTickFn = nextTick,
  requestAnimationFrameFn = globalThis.requestAnimationFrame
} = {}) {
  await nextTickFn();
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
    const runtimeLoadFailure = getRuntimeLoadFailure(runtime);
    if (runtimeLoadFailure) {
      fail(runtimeLoadFailure);
      return false;
    }

    if (active) return false;

    const operationToken = ++token;
    active = true;

    try {
      setBusy(kind);
      let result;
      try {
        before();
        await waitForPaintFn();
        if (!isCurrent(operationToken)) return true;
        result = await calculate();
      } catch (error) {
        if (isCurrent(operationToken)) fail(error);
        return true;
      }

      if (isCurrent(operationToken)) commit(result);
      return true;
    } finally {
      if (isCurrent(operationToken)) {
        active = false;
        setBusy(null);
      }
    }
  }

  function cancel() {
    token += 1;
    active = false;
    setBusy(null);
  }

  return { run, cancel };
}
