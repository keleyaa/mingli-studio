import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const DOCUMENT_STATES = {
  'docs/research/README.md': '已确认',
  'docs/research/legacy-audit.md': '暂定',
  'docs/research/source-catalog.md': '暂定',
  'docs/research/data-license-ledger.md': '暂定',
  'docs/research/calendar-cross-validation.md': '暂定',
  'docs/research/traditional-rule-matrix.md': '暂定',
  'docs/research/competitor-audit.md': '暂定',
  'docs/research/open-questions.md': '暂定',
  'docs/research/baseline-exit-report.md': '阻塞',
};

const SKELETON_DOCUMENTS = Object.keys(DOCUMENT_STATES)
  .filter((path) => path !== 'docs/research/README.md');

const REQUIRED_SECTIONS = ['用途', '证据范围', '当前结论'];
const ALLOWED_STATUSES = ['已确认', '暂定', '有争议', '不可验证', '阻塞'];
const EVIDENCE_LEVEL_ALIGNMENT = [
  '二级：版本明确的传统典籍、可靠整理本、学术论文和研究机构资料。',
  '第四级（线索）：博客、论坛、商业网站、GitHub 项目和 AI 输出。',
  '来源权威性与证据等级、可复现与独立交叉验证状态、许可证与允许用途是不同维度。',
  '开源或已授权不自动提升证据等级。',
  '开源实现可作为实现或差分验证候选，但不替代独立事实来源。',
];
const LEGACY_AUDIT_TARGETS = [
  'src/domain/bazi',
  'src/domain/scoring',
  'src/domain/generation',
  'src/domain/wuge',
  'src/domain/zodiac',
  'lunar-javascript',
  'cnchar',
];
const ADR_BOUNDARY_TERMS = ['成人', '单字姓氏', '中国大陆', '本地优先', 'legacy'];
const ADR_REQUIRED_SECTIONS = [
  '背景',
  '决定',
  '后果',
  '明确不做事项',
  '替代方案',
  'legacy 隔离与不继承',
  '后续条件',
];
const TITLE_PATTERN = /^#[ \t]+\S[^\r\n]*$/m;
const EVIDENCE_LEVEL_PATTERN = /^证据等级：[ \t]*\S[^\r\n]*$/m;

async function read(path) {
  return readFile(new URL(`../${path}`, import.meta.url), 'utf8');
}

describe('professional rebuild research artifacts', () => {
  it('keeps every required research document traceable', async () => {
    for (const [path, expectedStatus] of Object.entries(DOCUMENT_STATES)) {
      const content = await read(path);
      expect(content).toMatch(TITLE_PATTERN);
      expect(content).toMatch(new RegExp(`^状态：${expectedStatus}$`, 'm'));
      expect(content).toMatch(/^最后核验：\d{4}-\d{2}-\d{2}$/m);
      expect(content).toMatch(EVIDENCE_LEVEL_PATTERN);
    }
  });

  it('rejects a title whose value only begins on the next line', () => {
    expect('#   \n状态：已确认').not.toMatch(TITLE_PATTERN);
  });

  it('rejects an evidence level whose value only begins on the next line', () => {
    expect('证据等级：   \n## 用途').not.toMatch(EVIDENCE_LEVEL_PATTERN);
  });

  it('keeps every research skeleton document auditable', async () => {
    for (const path of SKELETON_DOCUMENTS) {
      const content = await read(path);
      for (const section of REQUIRED_SECTIONS) {
        expect(content).toContain(`## ${section}`);
      }
    }
  });

  it('preserves the research governance boundaries', async () => {
    const readme = await read('docs/research/README.md');
    for (const status of ALLOWED_STATUSES) {
      expect(readme).toMatch(new RegExp(`^- ${status}：`, 'm'));
    }
    expect(readme).toContain('商业网站或 AI 输出不得单独作为生产证据');
    expect(readme).toContain('研究文件不是生产规则');
  });

  it('aligns evidence levels with the frozen research design', async () => {
    const readme = await read('docs/research/README.md');
    for (const requirement of EVIDENCE_LEVEL_ALIGNMENT) {
      expect(readme).toContain(requirement);
    }
  });

  it('audits legacy inputs and freezes the adult rebuild boundary', async () => {
    const [audit, adr] = await Promise.all([
      read('docs/research/legacy-audit.md'),
      read('docs/adr/0001-adult-naming-rebuild-boundaries.md'),
    ]);

    for (const target of LEGACY_AUDIT_TARGETS) {
      expect(audit).toContain(target);
    }
    for (const term of ADR_BOUNDARY_TERMS) {
      expect(adr).toContain(term);
    }
    for (const section of ADR_REQUIRED_SECTIONS) {
      expect(adr).toContain(`## ${section}`);
    }
    expect(adr).toMatch(/^状态：[ \t]*\S[^\r\n]*$/m);
    expect(adr).toMatch(/^最后核验：\d{4}-\d{2}-\d{2}$/m);
    expect(adr).toMatch(EVIDENCE_LEVEL_PATTERN);
    expect(adr).toMatch(/不得.{0,40}(facade|兼容导入).{0,40}legacy 领域模块/);
  });
});
