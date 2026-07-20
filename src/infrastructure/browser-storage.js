import { createDefaultState, sanitizeState } from '../domain/storage.js';

const KEY = 'mingli-studio-v1';

function resolveStorage(storage) {
  return storage === undefined ? globalThis.localStorage : storage;
}

export function loadState(storage) {
  try {
    const target = resolveStorage(storage);
    if (!target) return createDefaultState();
    const serialized = target.getItem(KEY);
    return serialized ? sanitizeState(JSON.parse(serialized)) : createDefaultState();
  } catch {
    return createDefaultState();
  }
}

export function saveState(state, storage) {
  try {
    const target = resolveStorage(storage);
    if (!target) return;
    target.setItem(KEY, JSON.stringify(sanitizeState(state)));
  } catch {
    // Storage access, serialization, and quota failures intentionally degrade silently.
  }
}
