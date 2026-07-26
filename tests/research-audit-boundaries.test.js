import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const researchReadmeUrl = new URL('../docs/research/README.md', import.meta.url);
const evidenceReadmeUrl = new URL('../docs/research/evidence/README.md', import.meta.url);
const rootReadmeUrl = new URL('../README.md', import.meta.url);

const SUPPORTING_AUDITS = [
  {
    filename: '2026-07-26-calendar-lunar-independent-audit.md',
    status: '状态：阻塞（Q-03、Q-04 不变）',
    boundary: '本文件不是机器状态源',
    gate: 'computational-alpha: denied',
  },
  {
    filename: '2026-07-26-calendar-time-boundary-audit.md',
    status: '状态：阻塞（Q-03、Q-04 不变）',
    boundary: '本文件是支持性审计记录，不是 Evidence Gate',
    gate: 'computational-alpha: denied',
  },
  {
    filename: '2026-07-26-dst-primary-source-reconnaissance.md',
    status: '状态：阻塞（Q-04 不变）',
    boundary: '本文件是支持性取证记录，不是 Evidence Gate',
    gate: 'computational-alpha: denied',
  },
  {
    filename: '2026-07-26-zi-hour-rule-source-reconnaissance.md',
    status: '状态：阻塞（Q-03、Q-05 不变）',
    boundary: '本文是支持性侦察记录，不是 Evidence Gate',
    gate: 'computational-alpha: denied',
  },
  {
    filename: '2026-07-26-traditional-rule-source-audit.md',
    status: '状态：阻塞（Q-05 不变）',
    boundary: '本文件是支持性取证记录',
    gate: '计算核心 Alpha',
  },
];

describe('supporting research audit boundaries', () => {
  it('keeps the new calendar and traditional audits indexed and non-authoritative', async () => {
    const [rootReadme, researchReadme, evidenceReadme] = await Promise.all([
      readFile(rootReadmeUrl, 'utf8'),
      readFile(researchReadmeUrl, 'utf8'),
      readFile(evidenceReadmeUrl, 'utf8'),
    ]);

    for (const { filename, status, boundary, gate } of SUPPORTING_AUDITS) {
      const auditUrl = new URL(`../docs/research/evidence/${filename}`, import.meta.url);
      const audit = await readFile(auditUrl, 'utf8');

      expect(rootReadme).toContain(filename);
      expect(researchReadme).toContain(filename);
      expect(evidenceReadme).toContain(filename);
      expect(audit).toContain(status);
      expect(audit).toContain(boundary);
      expect(audit).toContain(gate);
    }
  });

  it('keeps the time-boundary reproduction explicit about the runtime hour precision', async () => {
    const auditUrl = new URL(
      '../docs/research/evidence/2026-07-26-calendar-time-boundary-audit.md',
      import.meta.url,
    );
    const audit = await readFile(auditUrl, 'utf8');

    expect(audit).toContain('[[0,0,0],[22,59,59],[23,0,0]]');
    expect(audit).toContain('runtimeAtWholeHour');
    expect(audit).toContain('"runtimeAtWholeHour":"2024-02-10T22:00:00"');
    expect(audit).toContain('标准时用户输入在当前模型中只保留整点 `birthHour`');
    expect(audit).toContain('真太阳时路径可向 `calcPillars` 传入浮点小时');
  });
});
