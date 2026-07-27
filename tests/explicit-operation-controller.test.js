import { describe, expect, it, vi } from 'vitest';
import {
  createOperationController,
  waitForPaint
} from '../src/application/explicit-operation-controller.js';

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });

  return { promise, reject, resolve };
}

async function flushMicrotasks() {
  await Promise.resolve();
  await Promise.resolve();
}

function createCallbacks(overrides = {}) {
  return {
    kind: 'generate',
    runtime: 'naming',
    before: vi.fn(),
    calculate: vi.fn(() => 'result'),
    commit: vi.fn(),
    fail: vi.fn(),
    ...overrides
  };
}

describe('waitForPaint', () => {
  it('waits for nextTick and two animation frames before resolving', async () => {
    const events = [];
    const nextTickDeferred = createDeferred();
    const frameCallbacks = [];
    let frameNumber = 0;
    const nextTickFn = vi.fn(() => {
      events.push('nextTick');
      return nextTickDeferred.promise;
    });
    const requestAnimationFrameFn = vi.fn((callback) => {
      frameNumber += 1;
      events.push(`raf${frameNumber}:scheduled`);
      frameCallbacks.push(callback);
    });

    const painted = waitForPaint({ nextTickFn, requestAnimationFrameFn }).then(() => {
      events.push('painted');
    });

    expect(events).toEqual(['nextTick']);
    expect(requestAnimationFrameFn).not.toHaveBeenCalled();

    nextTickDeferred.resolve();
    await flushMicrotasks();

    expect(events).toEqual(['nextTick', 'raf1:scheduled']);

    events.push('raf1:callback');
    frameCallbacks.shift()();
    await flushMicrotasks();

    expect(events).toEqual([
      'nextTick',
      'raf1:scheduled',
      'raf1:callback',
      'raf2:scheduled'
    ]);

    events.push('raf2:callback');
    frameCallbacks.shift()();
    await painted;

    expect(events).toEqual([
      'nextTick',
      'raf1:scheduled',
      'raf1:callback',
      'raf2:scheduled',
      'raf2:callback',
      'painted'
    ]);
  });
});

describe('createOperationController sequencing', () => {
  it('sets busy and runs before before waiting for the paint boundary', async () => {
    const events = [];
    const setBusy = vi.fn((kind) => events.push(`busy:${kind}`));
    const nextTickFn = vi.fn(() => events.push('nextTick'));
    let frameNumber = 0;
    const requestAnimationFrameFn = vi.fn((callback) => {
      frameNumber += 1;
      events.push(`raf:${frameNumber}`);
      callback();
    });
    const controller = createOperationController({
      setBusy,
      waitForPaintFn: () => waitForPaint({ nextTickFn, requestAnimationFrameFn })
    });
    const callbacks = createCallbacks({
      before: vi.fn(() => events.push('before')),
      calculate: vi.fn(() => {
        events.push('calculate');
        return 'ready';
      }),
      commit: vi.fn(() => events.push('commit'))
    });

    await expect(controller.run(callbacks)).resolves.toBe(true);

    expect(events).toEqual([
      'busy:generate',
      'before',
      'nextTick',
      'raf:1',
      'raf:2',
      'calculate',
      'commit',
      'busy:null'
    ]);
  });

  it('does not run a synchronous hot-cache calculation until the second RAF callback', async () => {
    const events = [];
    const frameCallbacks = [];
    let frameNumber = 0;
    const controller = createOperationController({
      setBusy: (kind) => events.push(`busy:${kind}`),
      waitForPaintFn: () => waitForPaint({
        nextTickFn: () => events.push('nextTick'),
        requestAnimationFrameFn: (callback) => {
          frameNumber += 1;
          events.push(`raf${frameNumber}:scheduled`);
          frameCallbacks.push(callback);
        }
      })
    });
    const callbacks = createCallbacks({
      before: () => events.push('before'),
      calculate: () => {
        events.push('calculate:sync');
        return 'cached';
      },
      commit: (result) => events.push(`commit:${result}`)
    });

    const running = controller.run(callbacks);
    await flushMicrotasks();

    expect(events).toEqual([
      'busy:generate',
      'before',
      'nextTick',
      'raf1:scheduled'
    ]);

    events.push('raf1:callback');
    frameCallbacks.shift()();
    await flushMicrotasks();

    expect(events).toEqual([
      'busy:generate',
      'before',
      'nextTick',
      'raf1:scheduled',
      'raf1:callback',
      'raf2:scheduled'
    ]);

    events.push('raf2:callback');
    frameCallbacks.shift()();
    await expect(running).resolves.toBe(true);

    expect(events).toEqual([
      'busy:generate',
      'before',
      'nextTick',
      'raf1:scheduled',
      'raf1:callback',
      'raf2:scheduled',
      'raf2:callback',
      'calculate:sync',
      'commit:cached',
      'busy:null'
    ]);
  });

  it('commits a resolved calculation before clearing busy', async () => {
    const events = [];
    const calculation = createDeferred();
    const controller = createOperationController({
      setBusy: (kind) => events.push(`busy:${kind}`),
      waitForPaintFn: async () => events.push('paint')
    });

    const running = controller.run(createCallbacks({
      before: () => events.push('before'),
      calculate: () => {
        events.push('calculate');
        return calculation.promise;
      },
      commit: (result) => events.push(`commit:${result}`)
    }));
    await flushMicrotasks();

    expect(events).toEqual(['busy:generate', 'before', 'paint', 'calculate']);

    calculation.resolve('complete');
    await expect(running).resolves.toBe(true);

    expect(events).toEqual([
      'busy:generate',
      'before',
      'paint',
      'calculate',
      'commit:complete',
      'busy:null'
    ]);
  });

  it('reports a rejected calculation before clearing busy', async () => {
    const events = [];
    const failure = new Error('calculation failed');
    const controller = createOperationController({
      setBusy: (kind) => events.push(`busy:${kind}`),
      waitForPaintFn: async () => events.push('paint')
    });

    await expect(controller.run(createCallbacks({
      before: () => events.push('before'),
      calculate: () => {
        events.push('calculate');
        return Promise.reject(failure);
      },
      fail: (error) => events.push(`fail:${error.message}`)
    }))).resolves.toBe(true);

    expect(events).toEqual([
      'busy:generate',
      'before',
      'paint',
      'calculate',
      'fail:calculation failed',
      'busy:null'
    ]);
  });

  it('routes a synchronous before error to fail and clears busy without painting', async () => {
    const failure = new Error('before failed');
    const setBusy = vi.fn();
    const waitForPaintFn = vi.fn();
    const callbacks = createCallbacks({
      before: vi.fn(() => {
        throw failure;
      })
    });
    const controller = createOperationController({ setBusy, waitForPaintFn });

    await expect(controller.run(callbacks)).resolves.toBe(true);

    expect(callbacks.fail).toHaveBeenCalledOnce();
    expect(callbacks.fail).toHaveBeenCalledWith(failure);
    expect(waitForPaintFn).not.toHaveBeenCalled();
    expect(callbacks.calculate).not.toHaveBeenCalled();
    expect(callbacks.commit).not.toHaveBeenCalled();
    expect(setBusy.mock.calls).toEqual([['generate'], [null]]);
  });

  it('routes a synchronous calculate error to fail and clears busy', async () => {
    const failure = new Error('calculate failed');
    const setBusy = vi.fn();
    const waitForPaintFn = vi.fn().mockResolvedValue();
    const callbacks = createCallbacks({
      calculate: vi.fn(() => {
        throw failure;
      })
    });
    const controller = createOperationController({ setBusy, waitForPaintFn });

    await expect(controller.run(callbacks)).resolves.toBe(true);

    expect(callbacks.fail).toHaveBeenCalledOnce();
    expect(callbacks.fail).toHaveBeenCalledWith(failure);
    expect(waitForPaintFn).toHaveBeenCalledOnce();
    expect(callbacks.commit).not.toHaveBeenCalled();
    expect(setBusy.mock.calls).toEqual([['generate'], [null]]);
  });
});

describe('createOperationController guards and cancellation', () => {
  it.each(['analysis', 'naming'])(
    'guards a latched %s runtime failure without starting an operation',
    async (runtime) => {
      const failure = new Error(`${runtime} runtime failed`);
      const setBusy = vi.fn();
      const waitForPaintFn = vi.fn();
      const getRuntimeLoadFailure = vi.fn(() => failure);
      const callbacks = createCallbacks({ runtime });
      const controller = createOperationController({
        setBusy,
        waitForPaintFn,
        getRuntimeLoadFailure
      });

      await expect(controller.run(callbacks)).resolves.toBe(false);

      expect(getRuntimeLoadFailure).toHaveBeenCalledOnce();
      expect(getRuntimeLoadFailure).toHaveBeenCalledWith(runtime);
      expect(callbacks.fail).toHaveBeenCalledOnce();
      expect(callbacks.fail).toHaveBeenCalledWith(failure);
      expect(setBusy).not.toHaveBeenCalled();
      expect(callbacks.before).not.toHaveBeenCalled();
      expect(waitForPaintFn).not.toHaveBeenCalled();
      expect(callbacks.calculate).not.toHaveBeenCalled();
      expect(callbacks.commit).not.toHaveBeenCalled();
    }
  );

  it('allows only one active operation', async () => {
    const paint = createDeferred();
    const setBusy = vi.fn();
    const getRuntimeLoadFailure = vi.fn(() => null);
    const controller = createOperationController({
      setBusy,
      getRuntimeLoadFailure,
      waitForPaintFn: () => paint.promise
    });
    const firstCallbacks = createCallbacks();
    const blockedCallbacks = createCallbacks({ kind: 'compare' });

    const first = controller.run(firstCallbacks);
    await expect(controller.run(blockedCallbacks)).resolves.toBe(false);

    expect(getRuntimeLoadFailure).toHaveBeenCalledTimes(2);
    expect(setBusy).toHaveBeenCalledOnce();
    expect(setBusy).toHaveBeenCalledWith('generate');
    expect(blockedCallbacks.before).not.toHaveBeenCalled();
    expect(blockedCallbacks.calculate).not.toHaveBeenCalled();
    expect(blockedCallbacks.commit).not.toHaveBeenCalled();
    expect(blockedCallbacks.fail).not.toHaveBeenCalled();

    controller.cancel();
    paint.resolve();
    await expect(first).resolves.toBe(true);
  });

  it('cancels during paint waiting before calculate can start', async () => {
    const paint = createDeferred();
    const setBusy = vi.fn();
    const controller = createOperationController({
      setBusy,
      waitForPaintFn: () => paint.promise
    });
    const callbacks = createCallbacks();

    const running = controller.run(callbacks);
    expect(setBusy.mock.calls).toEqual([['generate']]);

    controller.cancel();

    expect(setBusy.mock.calls).toEqual([['generate'], [null]]);
    expect(callbacks.calculate).not.toHaveBeenCalled();

    paint.resolve();
    await expect(running).resolves.toBe(true);

    expect(callbacks.calculate).not.toHaveBeenCalled();
    expect(callbacks.commit).not.toHaveBeenCalled();
    expect(callbacks.fail).not.toHaveBeenCalled();
    expect(setBusy.mock.calls).toEqual([['generate'], [null]]);
  });

  it.each(['resolve', 'reject'])(
    'ignores a late calculate %s after cancellation',
    async (settlement) => {
      const calculation = createDeferred();
      const setBusy = vi.fn();
      const controller = createOperationController({
        setBusy,
        waitForPaintFn: vi.fn().mockResolvedValue()
      });
      const callbacks = createCallbacks({
        calculate: vi.fn(() => calculation.promise)
      });

      const running = controller.run(callbacks);
      await flushMicrotasks();
      expect(callbacks.calculate).toHaveBeenCalledOnce();

      controller.cancel();

      if (settlement === 'resolve') calculation.resolve('late result');
      else calculation.reject(new Error('late failure'));

      await expect(running).resolves.toBe(true);
      expect(callbacks.commit).not.toHaveBeenCalled();
      expect(callbacks.fail).not.toHaveBeenCalled();
      expect(setBusy.mock.calls).toEqual([['generate'], [null]]);
    }
  );

  it('does not let an old finally clear a new operation busy state', async () => {
    const firstCalculation = createDeferred();
    const nextCalculation = createDeferred();
    const setBusy = vi.fn();
    const controller = createOperationController({
      setBusy,
      waitForPaintFn: vi.fn().mockResolvedValue()
    });
    const firstCallbacks = createCallbacks({
      calculate: vi.fn(() => firstCalculation.promise)
    });
    const nextCallbacks = createCallbacks({
      kind: 'compare',
      calculate: vi.fn(() => nextCalculation.promise)
    });

    const first = controller.run(firstCallbacks);
    await flushMicrotasks();
    controller.cancel();
    const next = controller.run(nextCallbacks);
    await flushMicrotasks();

    expect(setBusy.mock.calls).toEqual([['generate'], [null], ['compare']]);

    firstCalculation.resolve('stale');
    await expect(first).resolves.toBe(true);

    expect(firstCallbacks.commit).not.toHaveBeenCalled();
    expect(setBusy.mock.calls).toEqual([['generate'], [null], ['compare']]);

    nextCalculation.resolve('current');
    await expect(next).resolves.toBe(true);

    expect(nextCallbacks.commit).toHaveBeenCalledWith('current');
    expect(setBusy.mock.calls).toEqual([
      ['generate'],
      [null],
      ['compare'],
      [null]
    ]);
  });
});

describe('createOperationController synchronous callback contract', () => {
  it('rejects a promise-returning runtime failure getter without occupying the controller', async () => {
    let returnPromise = true;
    const getRuntimeLoadFailure = vi.fn(() => (
      returnPromise ? Promise.resolve(null) : null
    ));
    const setBusy = vi.fn();
    const controller = createOperationController({
      setBusy,
      getRuntimeLoadFailure,
      waitForPaintFn: vi.fn().mockResolvedValue()
    });

    await expect(controller.run(createCallbacks())).rejects.toThrow(
      'getRuntimeLoadFailure must be synchronous'
    );
    expect(setBusy).not.toHaveBeenCalled();

    returnPromise = false;
    await expect(controller.run(createCallbacks({ kind: 'compare' }))).resolves.toBe(true);
    expect(setBusy.mock.calls).toEqual([['compare'], [null]]);
  });

  it('rejects a promise-returning initial setBusy and releases active', async () => {
    let returnPromise = true;
    const setBusy = vi.fn((kind) => {
      if (returnPromise && kind === 'generate') return Promise.resolve();
      return undefined;
    });
    const controller = createOperationController({
      setBusy,
      waitForPaintFn: vi.fn().mockResolvedValue()
    });
    const failedCallbacks = createCallbacks();

    await expect(controller.run(failedCallbacks)).rejects.toThrow(
      'setBusy must be synchronous'
    );
    expect(failedCallbacks.before).not.toHaveBeenCalled();
    expect(setBusy.mock.calls).toEqual([['generate'], [null]]);

    returnPromise = false;
    await expect(controller.run(createCallbacks({ kind: 'compare' }))).resolves.toBe(true);
  });

  it('routes a promise-returning before callback to fail and releases active', async () => {
    const setBusy = vi.fn();
    const callbacks = createCallbacks({
      before: vi.fn(() => Promise.resolve())
    });
    const controller = createOperationController({
      setBusy,
      waitForPaintFn: vi.fn().mockResolvedValue()
    });

    await expect(controller.run(callbacks)).resolves.toBe(true);

    expect(callbacks.fail).toHaveBeenCalledOnce();
    expect(callbacks.fail.mock.calls[0][0]).toBeInstanceOf(TypeError);
    expect(callbacks.fail.mock.calls[0][0].message).toBe('before must be synchronous');
    expect(callbacks.calculate).not.toHaveBeenCalled();
    expect(callbacks.commit).not.toHaveBeenCalled();
    expect(setBusy.mock.calls).toEqual([['generate'], [null]]);

    await expect(controller.run(createCallbacks({ kind: 'compare' }))).resolves.toBe(true);
  });

  it('rejects a promise-returning commit and releases active', async () => {
    const setBusy = vi.fn();
    const controller = createOperationController({
      setBusy,
      waitForPaintFn: vi.fn().mockResolvedValue()
    });

    await expect(controller.run(createCallbacks({
      commit: vi.fn(() => Promise.resolve())
    }))).rejects.toThrow('commit must be synchronous');

    expect(setBusy.mock.calls).toEqual([['generate'], [null]]);
    await expect(controller.run(createCallbacks({ kind: 'compare' }))).resolves.toBe(true);
  });

  it('attaches a rejection handler to an async commit result', async () => {
    const deferredCommit = createDeferred();
    let rejectCommit;
    const commitResult = {
      then: vi.fn((onFulfilled, onRejected) => {
        expect(onFulfilled).toBeUndefined();
        rejectCommit = onRejected;
        return deferredCommit.promise.then(onFulfilled, onRejected);
      })
    };
    const setBusy = vi.fn();
    const controller = createOperationController({
      setBusy,
      waitForPaintFn: vi.fn().mockResolvedValue()
    });

    await expect(controller.run(createCallbacks({
      commit: vi.fn(() => commitResult)
    }))).rejects.toThrow('commit must be synchronous');

    expect(commitResult.then).toHaveBeenCalledOnce();
    expect(rejectCommit).toEqual(expect.any(Function));
    deferredCommit.reject(new Error('late commit rejection'));
    await flushMicrotasks();
    expect(setBusy.mock.calls).toEqual([['generate'], [null]]);
  });

  it('rejects a promise-returning fail callback and releases active', async () => {
    const calculationFailure = new Error('calculation failed');
    const setBusy = vi.fn();
    const controller = createOperationController({
      setBusy,
      waitForPaintFn: vi.fn().mockResolvedValue()
    });

    await expect(controller.run(createCallbacks({
      calculate: () => {
        throw calculationFailure;
      },
      fail: vi.fn(() => Promise.resolve())
    }))).rejects.toThrow('fail must be synchronous');

    expect(setBusy.mock.calls).toEqual([['generate'], [null]]);
    await expect(controller.run(createCallbacks({ kind: 'compare' }))).resolves.toBe(true);
  });

  it('rejects a promise-returning cleanup setBusy after releasing active', async () => {
    let returnPromiseForClear = true;
    const setBusy = vi.fn((kind) => {
      if (returnPromiseForClear && kind === null) return Promise.resolve();
      return undefined;
    });
    const controller = createOperationController({
      setBusy,
      waitForPaintFn: vi.fn().mockResolvedValue()
    });

    await expect(controller.run(createCallbacks())).rejects.toThrow(
      'setBusy must be synchronous'
    );

    returnPromiseForClear = false;
    await expect(controller.run(createCallbacks({ kind: 'compare' }))).resolves.toBe(true);
    expect(setBusy.mock.calls).toEqual([
      ['generate'],
      [null],
      ['compare'],
      [null]
    ]);
  });

  it('rejects a promise-returning cancel clear without leaving active', async () => {
    const calculation = createDeferred();
    let returnPromiseForClear = false;
    const setBusy = vi.fn((kind) => {
      if (returnPromiseForClear && kind === null) return Promise.resolve();
      return undefined;
    });
    const controller = createOperationController({
      setBusy,
      waitForPaintFn: vi.fn().mockResolvedValue()
    });
    const staleCallbacks = createCallbacks({
      calculate: vi.fn(() => calculation.promise)
    });

    const stale = controller.run(staleCallbacks);
    await flushMicrotasks();
    returnPromiseForClear = true;

    expect(() => controller.cancel()).toThrow('setBusy must be synchronous');

    returnPromiseForClear = false;
    await expect(controller.run(createCallbacks({ kind: 'compare' }))).resolves.toBe(true);
    calculation.resolve('stale');
    await expect(stale).resolves.toBe(true);
    expect(staleCallbacks.commit).not.toHaveBeenCalled();
  });
});

describe('createOperationController callback failures', () => {
  it('clears active when the initial busy callback throws', async () => {
    const callbackFailure = new Error('busy callback failed');
    const setBusy = vi.fn((kind) => {
      if (kind === 'generate') throw callbackFailure;
    });
    const controller = createOperationController({
      setBusy,
      waitForPaintFn: vi.fn().mockResolvedValue()
    });
    const failedCallbacks = createCallbacks();

    await expect(controller.run(failedCallbacks)).rejects.toBe(callbackFailure);

    expect(failedCallbacks.before).not.toHaveBeenCalled();
    expect(setBusy.mock.calls).toEqual([['generate'], [null]]);

    await expect(controller.run(createCallbacks({ kind: 'compare' }))).resolves.toBe(true);
    expect(setBusy.mock.calls).toEqual([
      ['generate'],
      [null],
      ['compare'],
      [null]
    ]);
  });

  it('clears active and busy when commit throws', async () => {
    const callbackFailure = new Error('commit callback failed');
    const setBusy = vi.fn();
    const controller = createOperationController({
      setBusy,
      waitForPaintFn: vi.fn().mockResolvedValue()
    });

    await expect(controller.run(createCallbacks({
      commit: () => {
        throw callbackFailure;
      }
    }))).rejects.toBe(callbackFailure);

    expect(setBusy.mock.calls).toEqual([['generate'], [null]]);

    await expect(controller.run(createCallbacks({ kind: 'compare' }))).resolves.toBe(true);
    expect(setBusy.mock.calls).toEqual([
      ['generate'],
      [null],
      ['compare'],
      [null]
    ]);
  });

  it('clears active and busy when fail throws', async () => {
    const calculationFailure = new Error('calculation failed');
    const callbackFailure = new Error('fail callback failed');
    const setBusy = vi.fn();
    const controller = createOperationController({
      setBusy,
      waitForPaintFn: vi.fn().mockResolvedValue()
    });

    await expect(controller.run(createCallbacks({
      calculate: () => {
        throw calculationFailure;
      },
      fail: () => {
        throw callbackFailure;
      }
    }))).rejects.toBe(callbackFailure);

    expect(setBusy.mock.calls).toEqual([['generate'], [null]]);

    await expect(controller.run(createCallbacks({ kind: 'compare' }))).resolves.toBe(true);
    expect(setBusy.mock.calls).toEqual([
      ['generate'],
      [null],
      ['compare'],
      [null]
    ]);
  });

  it('exposes only run and cancel', () => {
    const controller = createOperationController({ setBusy: vi.fn() });

    expect(Object.keys(controller).sort()).toEqual(['cancel', 'run']);
  });
});
