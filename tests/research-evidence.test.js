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
const FORMAL_RECORD_LINKS = [
  {
    path: PRIMARY_DATA_RECORD_PATH,
    target: './2026-07-25-primary-data-source-verification.md',
  },
  {
    path: CALENDAR_RECORD_PATH,
    target: './2026-07-25-calendar-source-verification.md',
  },
];
const INDEX_BLOCKING_DECLARATION = '不会自动解除阻塞';
const PROTOCOL_REQUIREMENTS = [
  '一手来源、访问日期、版本或快照、许可证或使用条件、可复现性、独立性',
  '缺完整合同只能是候选或阻塞',
  '网页可访问性、包级许可证、书目或单源 API 观测均不得作为生产证据',
  ...FORMAL_RECORD_PATHS,
  EVIDENCE_CLOSURE_INDEX_PATH,
  INDEX_BLOCKING_DECLARATION,
];
const FORMAL_RECORD_TITLE_PATTERN = /^#[ \t]+\S[^\r\n]*(?:\r?\n|$)/;
const PLACEHOLDER_FIELD_VALUE_PATTERN =
  /^(?:<[^>\r\n]*>|(?:TODO|TBD)(?:[\t ]*(?:[:：].*)?)?|待(?:补充|定)(?:[\t ]*(?:[:：].*)?)?)$/iu;

async function readMarkdown(path) {
  return readFile(new URL(`../${path}`, import.meta.url), 'utf8');
}

function projectFileUrl(path) {
  return new URL(`../${path}`, import.meta.url);
}

function fieldValue(content, field) {
  const escapedField = field.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = content.match(
    new RegExp(`^${escapedField}：[\\t ]*([^\\r\\n]*?)[\\t ]*$`, 'm'),
  );

  expect(match).not.toBeNull();
  return match?.[1].trim() ?? '';
}

function markdownLinkTargets(content) {
  return Array.from(
    content.matchAll(/\[[^\]\r\n]+\]\(([^)\s]+)\)/g),
    ([, target]) => target,
  );
}

function expectIndexMarkdownLinks(content) {
  const targets = markdownLinkTargets(content);

  for (const { path, target } of FORMAL_RECORD_LINKS) {
    expect(targets).toContain(target);
    expect(new URL(target, projectFileUrl(EVIDENCE_CLOSURE_INDEX_PATH)).href).toBe(
      projectFileUrl(path).href,
    );
  }
}

function expectFormalRecordContract(content) {
  expect(content).toMatch(FORMAL_RECORD_TITLE_PATTERN);

  for (const field of FORMAL_RECORD_FIELDS) {
    const value = fieldValue(content, field);

    expect(value).not.toBe('');
    expect(PLACEHOLDER_FIELD_VALUE_PATTERN.test(value)).toBe(false);
  }
}

function substantiveFormalRecord(overrides = {}) {
  return [
    '# 示例正式记录',
    '',
    ...FORMAL_RECORD_FIELDS.map(
      (field) => `${field}：${overrides[field] ?? `${field} 的已核验说明`}`,
    ),
  ].join('\n');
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

    expectIndexMarkdownLinks(index);
    expect(index).toContain(INDEX_BLOCKING_DECLARATION);
  });

  it('requires the protocol index template to use resolving same-directory Markdown links', async () => {
    expectIndexMarkdownLinks(await readMarkdown(EVIDENCE_PROTOCOL_PATH));
  });

  it('rejects a formal-record title that is not at the start of the file', () => {
    expect(() => expectFormalRecordContract(`说明\n${substantiveFormalRecord()}`)).toThrow();
  });

  it('rejects blank and placeholder values for every formal-record field', () => {
    for (const field of FORMAL_RECORD_FIELDS) {
      for (const value of ['', '<待填写>', 'TODO', '待补充']) {
        expect(() => expectFormalRecordContract(substantiveFormalRecord({ [field]: value }))).toThrow();
      }
    }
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
