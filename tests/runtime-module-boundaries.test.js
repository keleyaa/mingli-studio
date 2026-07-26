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
const PREVIEW_BAZI_REFERENCE = /from\s+['"]\.\.\/domain\/bazi\/index\.js['"]/;
const NAMING_WORKFLOW_REFERENCE = /from\s+['"]\.\/naming-workflow\.js['"]/;
const HEAVY_NAMING_REFERENCES = [
  /naming-workflow/,
  /generation/,
  /scoring/,
  /domain\/data/,
  /strokes/
];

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

  it('keeps the preview runtime on the bazi analysis boundary', async () => {
    const source = await readSource('../src/application/preview-runtime.js');

    expect(source).toMatch(PREVIEW_BAZI_REFERENCE);
    for (const heavyReference of HEAVY_NAMING_REFERENCES) {
      expect(source).not.toMatch(heavyReference);
    }
  });

  it('routes the naming runtime through the naming workflow', async () => {
    const source = await readSource('../src/application/naming-runtime.js');

    expect(source).toMatch(NAMING_WORKFLOW_REFERENCE);
  });
});
