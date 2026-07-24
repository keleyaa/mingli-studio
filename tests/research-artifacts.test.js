import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const DOCUMENTS = [
  'docs/research/README.md',
  'docs/research/legacy-audit.md',
  'docs/research/source-catalog.md',
  'docs/research/data-license-ledger.md',
  'docs/research/calendar-cross-validation.md',
  'docs/research/traditional-rule-matrix.md',
  'docs/research/competitor-audit.md',
  'docs/research/open-questions.md',
  'docs/research/baseline-exit-report.md',
];

async function read(path) {
  return readFile(new URL(`../${path}`, import.meta.url), 'utf8');
}

describe('professional rebuild research artifacts', () => {
  it('keeps every required research document traceable', async () => {
    for (const path of DOCUMENTS) {
      const content = await read(path);
      expect(content).toMatch(/^# .+/m);
      expect(content).toMatch(/^状态：.+$/m);
      expect(content).toMatch(/^最后核验：.+$/m);
      expect(content).toMatch(/^证据等级：.+$/m);
    }
  });
});
