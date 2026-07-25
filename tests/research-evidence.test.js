import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const EVIDENCE_PROTOCOL_PATH = 'docs/research/evidence/README.md';
const PRIMARY_DATA_RECORD_PATH =
  'docs/research/evidence/2026-07-25-primary-data-source-verification.md';
const CALENDAR_RECORD_PATH =
  'docs/research/evidence/2026-07-25-calendar-source-verification.md';
const EVIDENCE_CLOSURE_INDEX_PATH =
  'docs/research/evidence/2026-07-25-evidence-closure-index.md';
const BASELINE_EXIT_REPORT_PATH = 'docs/research/baseline-exit-report.md';

const FORMAL_RECORD_FIELDS = [
  '状态',
  '最后核验',
  '证据等级',
  '原始 URL',
  '版本或快照',
  '许可证或使用条件',
  '允许的当前用途',
  '不允许推论',
  '复核结论',
];

const FORMAL_RECORD_PATHS = [PRIMARY_DATA_RECORD_PATH, CALENDAR_RECORD_PATH];
const INDEX_BLOCKING_DECLARATION = '不会自动解除阻塞';
const PROTOCOL_REQUIREMENTS = [
  '一手来源、访问日期、版本或快照、许可证或使用条件、可复现性、独立性',
  '缺完整合同只能是候选或阻塞',
  '网页可访问性、包级许可证、书目或单源 API 观测均不得作为生产证据',
  ...FORMAL_RECORD_PATHS,
  EVIDENCE_CLOSURE_INDEX_PATH,
  INDEX_BLOCKING_DECLARATION,
];

async function readMarkdown(path) {
  return readFile(new URL(`../${path}`, import.meta.url), 'utf8');
}

function expectFormalRecordContract(content) {
  expect(content).toMatch(/^#[ \t]+\S/m);

  for (const field of FORMAL_RECORD_FIELDS) {
    expect(content).toContain(`${field}：`);
  }
}

describe('research evidence closure gate', () => {
  it('requires the dated primary-data source verification record', async () => {
    expectFormalRecordContract(await readMarkdown(PRIMARY_DATA_RECORD_PATH));
  });

  it('requires the dated calendar source verification record', async () => {
    expectFormalRecordContract(await readMarkdown(CALENDAR_RECORD_PATH));
  });

  it('requires the dated evidence-closure index to link both formal records', async () => {
    const index = await readMarkdown(EVIDENCE_CLOSURE_INDEX_PATH);

    for (const recordPath of FORMAL_RECORD_PATHS) {
      expect(index).toContain(recordPath);
    }
    expect(index).toContain(INDEX_BLOCKING_DECLARATION);
  });

  it('keeps the protocol explicit without fabricating a source conclusion', async () => {
    const protocol = await readMarkdown(EVIDENCE_PROTOCOL_PATH);

    expect(protocol).toMatch(/^#[ \t]+\S/m);
    for (const requirement of PROTOCOL_REQUIREMENTS) {
      expect(protocol).toContain(requirement);
    }
  });

  it('keeps the baseline exit report blocked from computational-core Alpha', async () => {
    const report = await readMarkdown(BASELINE_EXIT_REPORT_PATH);

    expect(report).toMatch(/^状态：阻塞$/m);
    expect(report).toContain('不允许进入计算核心 Alpha');
  });
});
