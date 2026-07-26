import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const LIGHTWEIGHT_RUNTIME_MODULE_PATHS = [
  '../src/domain/profile.js',
  '../src/domain/input-boundaries.js',
  '../src/domain/bazi/pillars.js',
  '../src/domain/bazi/energy.js',
  '../src/domain/supported-character-index.js'
];

const DATA_MODULE_REFERENCE = /(?:['"]data\.js|\/data\.js)(?:[?#]|['"])/;
const INPUT_BOUNDARIES_REFERENCE = /(?:['"]input-boundaries\.js|\/input-boundaries\.js)(?:[?#]|['"])/;

async function readSource(relativePath) {
  return readFile(new URL(relativePath, import.meta.url), 'utf8');
}

describe('runtime module boundaries', () => {
  it.each(LIGHTWEIGHT_RUNTIME_MODULE_PATHS)('%s does not import the heavy data module', async (relativePath) => {
    const source = await readSource(relativePath);

    expect(source).not.toMatch(DATA_MODULE_REFERENCE);
  });

  it('keeps profile normalization independent from analysis input boundaries', async () => {
    const source = await readSource('../src/domain/profile.js');

    expect(source).not.toMatch(INPUT_BOUNDARIES_REFERENCE);
  });
});
