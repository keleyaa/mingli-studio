import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const packageJsonUrl = new URL('../package.json', import.meta.url);
const readmeUrl = new URL('../README.md', import.meta.url);
const characterAuditUrl = new URL(
  '../docs/research/evidence/2026-07-26-character-data-source-audit.md',
  import.meta.url,
);
const geodataAuditUrl = new URL(
  '../docs/research/evidence/2026-07-26-geodata-source-audit.md',
  import.meta.url,
);
const researchReadmeUrl = new URL('../docs/research/README.md', import.meta.url);
const evidenceReadmeUrl = new URL('../docs/research/evidence/README.md', import.meta.url);
const LEGACY_DATA_BUILD_SCRIPTS = [
  'scripts/rebuild-data.cjs',
  'scripts/rebuild-strokes.cjs',
  'scripts/build-places.cjs',
];

describe('legacy data build boundaries', () => {
  it('does not expose untraceable legacy data rebuilds as npm commands', async () => {
    const packageJson = JSON.parse(await readFile(packageJsonUrl, 'utf8'));

    expect(packageJson.scripts).not.toHaveProperty('build-data');
    expect(packageJson.scripts).not.toHaveProperty('build:full');

    for (const script of Object.values(packageJson.scripts)) {
      for (const legacyBuildScript of LEGACY_DATA_BUILD_SCRIPTS) {
        expect(script).not.toContain(legacyBuildScript);
      }
    }
  });

  it('directs readers to the Q-01 and Q-02 source audits', async () => {
    const [readme, characterAudit, geodataAudit, researchReadme, evidenceReadme] = await Promise.all([
      readFile(readmeUrl, 'utf8'),
      readFile(characterAuditUrl, 'utf8'),
      readFile(geodataAuditUrl, 'utf8'),
      readFile(researchReadmeUrl, 'utf8'),
      readFile(evidenceReadmeUrl, 'utf8'),
    ]);

    expect(readme).toContain('2026-07-26-character-data-source-audit.md');
    expect(readme).toContain('2026-07-26-geodata-source-audit.md');
    expect(readme).toContain('未提供字库、笔画或地点数据的重建命令');
    expect(readme).toContain('cnchar 系列（仅由保留的 legacy 审计脚本引用，非受支持的数据构建流程）');
    expect(readme).not.toContain('cnchar 系列（构建时数据生成）');
    expect(readme).toContain('未被当前脚本引用的 legacy 手工字义工件');
    expect(characterAudit).toContain('状态：阻塞');
    expect(characterAudit).toContain('本文件是支持性研究记录');
    expect(characterAudit).toContain('`src/data.js` 只是 `src/domain/data.js` 的转发层');
    expect(characterAudit).toContain('`src/strokes.js` 当前不存在');
    expect(geodataAudit).toContain('状态：阻塞');
    expect(geodataAudit).toContain('本文件是支持性审计记录');
    expect(researchReadme).toContain('2026-07-26-character-data-source-audit.md');
    expect(researchReadme).toContain('2026-07-26-geodata-source-audit.md');
    expect(evidenceReadme).toContain('2026-07-26-character-data-source-audit.md');
    expect(evidenceReadme).toContain('2026-07-26-geodata-source-audit.md');
  });
});
