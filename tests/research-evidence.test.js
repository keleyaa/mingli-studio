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
const DESCRIPTIVE_RECORD_FIELDS = [
  '版本或快照',
  '许可证或使用条件',
  '允许的当前用途',
  '不允许推论',
  '复核结论',
];
const ALLOWED_RECORD_STATUSES = ['候选', '阻塞', '已确认', '有争议', '不可验证'];
const FORMAL_RECORD_VALUE_EXAMPLES = {
  状态: '阻塞',
  最后核验: '2026-07-25',
  证据等级: '一级：国家标准来源',
  '原始 URL': 'https://example.com/primary-source',
  版本或快照: 'v1.0.0；2026-07-25 快照',
  许可证或使用条件: '许可证未公开；仅可用于研究核验',
  允许的当前用途: '仅用于来源核验和差异复核',
  不允许推论: '不得推论生产可用性或独立性',
  复核结论: '来源仍待独立复核，保持阻塞',
};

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
const EVIDENCE_LEVEL_PATTERN = /^(?:一|二|三|四)级/u;
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const NON_SUBSTANTIVE_VALUE_PATTERN =
  /^(?:<[^>\r\n]*>|(?:TODO|TBD)(?:[\t ]*(?:[:：].*)?)?|N\/A|[-—–]|未知|待(?:核验|补充|定)|不可得|无法取得|x)$/iu;
const DESCRIPTIVE_FIELD_PLACEHOLDERS = [
  'N/A',
  '—',
  '未知',
  '待核验',
  'x',
  'TODO',
  'TBD',
  '<待填写>',
  '不可得',
  '无法取得',
];

async function readMarkdown(path) {
  return readFile(new URL(`../${path}`, import.meta.url), 'utf8');
}

function projectFileUrl(path) {
  return new URL(`../${path}`, import.meta.url);
}

function maskHiddenMarkdown(content) {
  return content.replace(/[^\r\n]/g, ' ');
}

function visibleMarkdown(content) {
  return content
    .replace(/```[\s\S]*?```/g, maskHiddenMarkdown)
    .replace(/~~~[\s\S]*?~~~/g, maskHiddenMarkdown)
    .replace(/<!--[\s\S]*?-->/g, maskHiddenMarkdown);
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
  const targets = markdownLinkTargets(visibleMarkdown(content));

  for (const { path, target } of FORMAL_RECORD_LINKS) {
    expect(targets).toContain(target);
    expect(new URL(target, projectFileUrl(EVIDENCE_CLOSURE_INDEX_PATH)).href).toBe(
      projectFileUrl(path).href,
    );
  }
}

function isCalendarValidIsoDate(value) {
  const match = value.match(ISO_DATE_PATTERN);
  if (!match) return false;

  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const isLeapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

  return year >= 1 && month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth[month - 1];
}

function isHttpsUrl(value) {
  if (!/^https:\/\//iu.test(value)) return false;

  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

function expectFieldValueContract(field, value) {
  if (field === '状态') {
    expect(ALLOWED_RECORD_STATUSES).toContain(value);
    return;
  }

  if (field === '最后核验') {
    expect(isCalendarValidIsoDate(value)).toBe(true);
    return;
  }

  if (field === '证据等级') {
    expect(EVIDENCE_LEVEL_PATTERN.test(value)).toBe(true);
    return;
  }

  if (field === '原始 URL') {
    expect(isHttpsUrl(value)).toBe(true);
    return;
  }

  expect(value.length).toBeGreaterThanOrEqual(2);
  expect(NON_SUBSTANTIVE_VALUE_PATTERN.test(value)).toBe(false);
}

function expectFormalRecordContract(content) {
  const visibleContent = visibleMarkdown(content);

  expect(visibleContent).toMatch(FORMAL_RECORD_TITLE_PATTERN);

  for (const field of FORMAL_RECORD_FIELDS) {
    const value = fieldValue(visibleContent, field);

    expectFieldValueContract(field, value);
  }
}

function substantiveFormalRecord(overrides = {}) {
  return [
    '# 示例正式记录',
    '',
    ...FORMAL_RECORD_FIELDS.map(
      (field) => `${field}：${overrides[field] ?? FORMAL_RECORD_VALUE_EXAMPLES[field]}`,
    ),
  ].join('\n');
}

function substantiveIndexMarkdown() {
  return FORMAL_RECORD_LINKS.map(({ target }) => `- [正式记录](${target})`).join('\n');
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

  it('does not let a hidden preamble move a title to the start of the file', () => {
    expect(() =>
      expectFormalRecordContract(`<!-- 内部说明 -->${substantiveFormalRecord()}`),
    ).toThrow();
  });

  it('rejects blank and placeholder values for every formal-record field', () => {
    for (const field of FORMAL_RECORD_FIELDS) {
      for (const value of ['', '<待填写>', 'TODO', '待补充']) {
        expect(() => expectFormalRecordContract(substantiveFormalRecord({ [field]: value }))).toThrow();
      }
    }
  });

  it('accepts field-specific substantive values', () => {
    expect(() => expectFormalRecordContract(substantiveFormalRecord())).not.toThrow();
  });

  it('accepts only canonical record statuses', () => {
    for (const status of [...ALLOWED_RECORD_STATUSES, 'x', '未知', '']) {
      const expectation = expect(() =>
        expectFormalRecordContract(substantiveFormalRecord({ 状态: status })),
      );

      if (ALLOWED_RECORD_STATUSES.includes(status)) {
        expectation.not.toThrow();
      } else {
        expectation.toThrow();
      }
    }
  });

  it('requires a calendar-valid ISO last-verification date', () => {
    expect(() =>
      expectFormalRecordContract(substantiveFormalRecord({ 最后核验: '2024-02-29' })),
    ).not.toThrow();

    for (const value of ['N/A', '—', '未知', '待核验', '2026-02-29', '2026-2-03', '']) {
      expect(() => expectFormalRecordContract(substantiveFormalRecord({ 最后核验: value }))).toThrow();
    }
  });

  it('requires an HTTPS original URL', () => {
    expect(() =>
      expectFormalRecordContract(
        substantiveFormalRecord({ '原始 URL': 'https://example.com/original' }),
      ),
    ).not.toThrow();

    for (const value of ['x', 'http://example.com/original', 'https:example.com', 'https://', '']) {
      expect(() => expectFormalRecordContract(substantiveFormalRecord({ '原始 URL': value }))).toThrow();
    }
  });

  it('requires an explicit evidence level', () => {
    for (const value of ['一级：直接来源', '二级：整理本', '三级：公开著作', '四级：研究线索']) {
      expect(() => expectFormalRecordContract(substantiveFormalRecord({ 证据等级: value }))).not.toThrow();
    }

    for (const value of ['x', '未知', 'N/A', '']) {
      expect(() => expectFormalRecordContract(substantiveFormalRecord({ 证据等级: value }))).toThrow();
    }
  });

  it('rejects bare placeholders in descriptive evidence fields', () => {
    for (const field of DESCRIPTIVE_RECORD_FIELDS) {
      for (const value of DESCRIPTIVE_FIELD_PLACEHOLDERS) {
        expect(() => expectFormalRecordContract(substantiveFormalRecord({ [field]: value }))).toThrow();
      }
    }
  });

  it('allows a descriptive unavailable explanation with a reason', () => {
    for (const field of DESCRIPTIVE_RECORD_FIELDS) {
      expect(() =>
        expectFormalRecordContract(
          substantiveFormalRecord({ [field]: '不可得：来源未公开，待补充可复现的取得路径' }),
        ),
      ).not.toThrow();
    }
  });

  it('ignores titles and fields hidden in fenced code blocks or HTML comments', () => {
    const record = substantiveFormalRecord();
    const fieldLines = record.split('\n').slice(2).join('\n');

    for (const hiddenRecord of [`\`\`\`markdown\n${record}\n\`\`\``, `<!--\n${record}\n-->`]) {
      expect(() => expectFormalRecordContract(hiddenRecord)).toThrow();
    }

    for (const hiddenFields of [
      `# 可见标题\n\n\`\`\`markdown\n${fieldLines}\n\`\`\``,
      `# 可见标题\n\n<!--\n${fieldLines}\n-->`,
    ]) {
      expect(() => expectFormalRecordContract(hiddenFields)).toThrow();
    }
  });

  it('ignores Markdown links hidden in fenced code blocks or HTML comments', () => {
    const links = substantiveIndexMarkdown();

    for (const hiddenLinks of [`\`\`\`markdown\n${links}\n\`\`\``, `<!--\n${links}\n-->`]) {
      expect(() => expectIndexMarkdownLinks(hiddenLinks)).toThrow();
    }
  });

  it('keeps the protocol explicit without fabricating a source conclusion', async () => {
    const protocol = visibleMarkdown(await readMarkdown(EVIDENCE_PROTOCOL_PATH));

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
