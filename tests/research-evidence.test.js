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
  '一手来源',
  '访问日期',
  '原始 URL',
  '版本或快照',
  '许可证或使用条件',
  '可复现性',
  '独立性',
  '允许的当前用途',
  '不允许推论',
  '复核结论',
];
const DESCRIPTIVE_RECORD_FIELDS = [
  '一手来源',
  '版本或快照',
  '许可证或使用条件',
  '可复现性',
  '独立性',
  '允许的当前用途',
  '不允许推论',
  '复核结论',
];
const EXPLANATORY_RECORD_FIELDS = [
  '一手来源',
  '许可证或使用条件',
  '可复现性',
  '独立性',
  '允许的当前用途',
  '不允许推论',
  '复核结论',
];
const ALLOWED_RECORD_STATUSES = ['候选', '阻塞', '已确认', '有争议', '不可验证'];
const FORMAL_RECORD_VALUE_EXAMPLES = {
  状态: '阻塞',
  最后核验: '2026-07-25',
  证据等级: '一级：国家标准来源',
  一手来源: '示例来源发布机构',
  访问日期: '2026-07-25（UTC+08:00）',
  '原始 URL': 'https://example.com/primary-source',
  版本或快照: 'v1.0.0；2026-07-25 快照',
  许可证或使用条件: '许可证未公开；仅可用于研究核验',
  可复现性: '保留访问日期、路径与转换步骤',
  独立性: '尚未确认独立上游，保持阻塞',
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
const EVIDENCE_LEVEL_WITH_REASON_PATTERN =
  /^(?:一|二|三|四)级(?:[\t ]*[：:][\t ]*(.+)|[\t ]*[（(][\t ]*(.+?)[\t ]*[）)])$/u;
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ACCESS_DATE_PATTERN = /^(\d{4}-\d{2}-\d{2})(?:[\t ].+|[（(][^（）()\r\n]+[）)])?$/u;
const VERSION_OR_SNAPSHOT_PATTERN = /^v?\d+(?:\.\d+)+(?:[-+][0-9A-Za-z.-]+)?$/u;
const BARE_PLACEHOLDER_VALUE_PATTERN =
  /^(?:<[^>\r\n]*>|(?:TODO|TBD)(?:[\t ]*(?:[:：].*)?)?|N\/A|[-—–]+|未知|待(?:核验|补充|定)|不可得|无法取得|x+)$/iu;
const EXPLANATORY_FIELD_MINIMUM_LENGTHS = {
  一手来源: 3,
  许可证或使用条件: 3,
  可复现性: 4,
  独立性: 4,
  允许的当前用途: 4,
  不允许推论: 4,
  复核结论: 4,
};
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
  'xx',
  '--',
  '??',
  '不可得：x',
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

function blockquoteFenceContext(line) {
  const leadingSpaces = line.match(/^ {0,3}/)[0].length;
  let position = leadingSpaces;

  if (line[position] !== '>') return { content: line, quoteDepth: 0 };

  let quoteDepth = 0;
  while (line[position] === '>') {
    quoteDepth += 1;
    position += 1;

    const spacesStart = position;
    let nestedSpacing = 0;
    while (nestedSpacing < 4 && line[position] === ' ') {
      position += 1;
      nestedSpacing += 1;
    }

    if (line[position] === '>') continue;

    position = spacesStart + (nestedSpacing > 0 ? 1 : 0);
    break;
  }

  return { content: line.slice(position), quoteDepth };
}

function openingFence(line) {
  const context = blockquoteFenceContext(line);
  const match = context.content.match(/^(?: {0,3})(`{3,}|~{3,})/);
  if (!match) return null;

  return { marker: match[1][0], length: match[1].length, quoteDepth: context.quoteDepth };
}

function closesFence(line, fence) {
  const context = blockquoteFenceContext(line);
  const match = context.content.match(/^(?: {0,3})(`+|~+)[\t ]*$/);
  return Boolean(
    match &&
      context.quoteDepth === fence.quoteDepth &&
      match[1][0] === fence.marker &&
      match[1].length >= fence.length,
  );
}

function maskFencedCodeBlocks(content) {
  let activeFence = null;

  return content
    .split(/(?<=\n)/)
    .map((line) => {
      const lineBody = line.replace(/(?:\r\n|\n|\r)$/, '');

      if (activeFence) {
        const maskedLine = maskHiddenMarkdown(line);
        if (closesFence(lineBody, activeFence)) activeFence = null;
        return maskedLine;
      }

      const fence = openingFence(lineBody);
      if (!fence) return line;

      activeFence = fence;
      return maskHiddenMarkdown(line);
    })
    .join('');
}

function hasIndentedCodeBlock(line) {
  const { content } = blockquoteFenceContext(line);
  let indentationColumns = 0;

  for (const character of content) {
    if (character === ' ') {
      indentationColumns += 1;
    } else if (character === '\t') {
      indentationColumns += 4 - (indentationColumns % 4);
    } else {
      return indentationColumns >= 4;
    }

    if (indentationColumns >= 4) return true;
  }

  return false;
}

function maskIndentedCodeBlocks(content) {
  return content
    .split(/(?<=\n)/)
    .map((line) => {
      const lineBody = line.replace(/(?:\r\n|\n|\r)$/, '');
      return hasIndentedCodeBlock(lineBody) ? maskHiddenMarkdown(line) : line;
    })
    .join('');
}

function hasHiddenAttribute(attributes) {
  const attributePattern =
    /(?:^|[\t\n\f\r ])([^\t\n\f\r =/]+)(?:[\t\n\f\r ]*=[\t\n\f\r ]*(?:"[^"]*"|'[^']*'|[^\t\n\f\r "'=<>`]+))?/gu;

  return Array.from(attributes.matchAll(attributePattern), ([, name]) => name).some(
    (name) => name.toLowerCase() === 'hidden',
  );
}

function isHiddenHtmlContainer(tagName, attributes) {
  return ['template', 'script', 'style'].includes(tagName.toLowerCase()) || hasHiddenAttribute(attributes);
}

function isHtmlTagNameStart(character) {
  return Boolean(character && /[A-Za-z]/u.test(character));
}

function isHtmlTagNameCharacter(character) {
  return Boolean(character && /[A-Za-z0-9:-]/u.test(character));
}

function isHtmlWhitespace(character) {
  return [' ', '\t', '\n', '\f', '\r'].includes(character);
}

function readHtmlTag(content, start) {
  if (content[start] !== '<') return null;

  let index = start + 1;
  let isClosing = false;
  if (content[index] === '/') {
    isClosing = true;
    index += 1;
    while (isHtmlWhitespace(content[index])) index += 1;
  }

  if (!isHtmlTagNameStart(content[index])) return null;

  const nameStart = index;
  while (isHtmlTagNameCharacter(content[index])) index += 1;

  const tagName = content.slice(nameStart, index).toLowerCase();
  const attributesStart = index;
  let quote = null;

  while (index < content.length) {
    const character = content[index];
    if (quote) {
      if (character === quote) quote = null;
      index += 1;
      continue;
    }

    if (character === '"' || character === "'") {
      quote = character;
      index += 1;
      continue;
    }

    if (character === '>') {
      const attributes = content.slice(attributesStart, index);
      return {
        start,
        end: index + 1,
        tagName,
        isClosing,
        isSelfClosing: !isClosing && /\/[\t\n\f\r ]*$/u.test(attributes),
        attributes,
      };
    }

    index += 1;
  }

  return null;
}

function nextHtmlTag(content, start) {
  let candidate = content.indexOf('<', start);

  while (candidate !== -1) {
    const tag = readHtmlTag(content, candidate);
    if (tag) return tag;
    candidate = content.indexOf('<', candidate + 1);
  }

  return null;
}

function isRawTextOrRcdataContainer(tag) {
  return (
    !tag.isClosing &&
    !tag.isSelfClosing &&
    [
      'script',
      'style',
      'textarea',
      'title',
      'xmp',
      'iframe',
      'noembed',
      'noframes',
      'plaintext',
    ].includes(tag.tagName)
  );
}

function rawTextOrRcdataContainerEnd(content, openingTag) {
  if (openingTag.tagName === 'plaintext') return content.length;

  const closingTagPattern = new RegExp(
    `<\\/[\\t\\n\\f\\r ]*${openingTag.tagName}[\\t\\n\\f\\r ]*>`,
    'iu',
  );
  const closingTag = closingTagPattern.exec(content.slice(openingTag.end));

  return closingTag
    ? openingTag.end + closingTag.index + closingTag[0].length
    : content.length;
}

function hiddenHtmlContainerEnd(content, openingTag) {
  if (openingTag.isSelfClosing) return openingTag.end;
  if (isRawTextOrRcdataContainer(openingTag)) {
    return rawTextOrRcdataContainerEnd(content, openingTag);
  }

  let depth = 1;
  let cursor = openingTag.end;

  while (true) {
    const tag = nextHtmlTag(content, cursor);
    if (!tag) return content.length;

    if (isRawTextOrRcdataContainer(tag)) {
      const end = rawTextOrRcdataContainerEnd(content, tag);
      if (end === content.length) return content.length;
      cursor = end;
      continue;
    }

    if (tag.tagName === openingTag.tagName) {
      if (tag.isClosing) {
        depth -= 1;
        if (depth === 0) return tag.end;
      } else if (!tag.isSelfClosing) {
        depth += 1;
      }
    }

    cursor = tag.end;
  }
}

function maskHiddenHtmlContainers(content) {
  let result = '';
  let maskedThrough = 0;
  let tag = nextHtmlTag(content, 0);

  while (tag) {
    if (tag.isClosing || !isHiddenHtmlContainer(tag.tagName, tag.attributes)) {
      tag = nextHtmlTag(content, tag.end);
      continue;
    }

    const end = hiddenHtmlContainerEnd(content, tag);

    result += content.slice(maskedThrough, tag.start);
    result += maskHiddenMarkdown(content.slice(tag.start, end));
    maskedThrough = end;
    tag = nextHtmlTag(content, end);
  }

  return result + content.slice(maskedThrough);
}

function maskHtmlTags(content) {
  let result = '';
  let maskedThrough = 0;
  let tag = nextHtmlTag(content, 0);

  while (tag) {
    result += content.slice(maskedThrough, tag.start);
    result += maskHiddenMarkdown(content.slice(tag.start, tag.end));
    maskedThrough = tag.end;
    tag = nextHtmlTag(content, tag.end);
  }

  return result + content.slice(maskedThrough);
}

function maskHtmlComments(content) {
  let result = '';
  let index = 0;
  let inComment = false;

  while (index < content.length) {
    if (!inComment && content.startsWith('<!--', index)) {
      result += '    ';
      index += 4;
      inComment = true;
      continue;
    }

    if (inComment && content.startsWith('-->', index)) {
      result += '   ';
      index += 3;
      inComment = false;
      continue;
    }

    const character = content[index];
    result += inComment && character !== '\r' && character !== '\n' ? ' ' : character;
    index += 1;
  }

  return result;
}

function visibleMarkdown(content) {
  return maskHiddenHtmlContainers(
    maskHtmlComments(maskIndentedCodeBlocks(maskFencedCodeBlocks(content))),
  );
}

function backtickRunLength(content, start) {
  let end = start;
  while (content[end] === '`') end += 1;
  return end - start;
}

function maskInlineCodeSpans(content) {
  let result = '';
  let index = 0;

  while (index < content.length) {
    if (content[index] !== '`') {
      result += content[index];
      index += 1;
      continue;
    }

    const delimiterLength = backtickRunLength(content, index);
    let searchIndex = index + delimiterLength;
    let closingIndex = -1;

    while (searchIndex < content.length) {
      const nextBacktick = content.indexOf('`', searchIndex);
      if (nextBacktick === -1) break;

      const nextDelimiterLength = backtickRunLength(content, nextBacktick);
      if (nextDelimiterLength === delimiterLength) {
        closingIndex = nextBacktick;
        break;
      }

      searchIndex = nextBacktick + nextDelimiterLength;
    }

    if (closingIndex === -1) {
      result += content.slice(index, index + delimiterLength);
      index += delimiterLength;
      continue;
    }

    const end = closingIndex + delimiterLength;
    result += maskHiddenMarkdown(content.slice(index, end));
    index = end;
  }

  return result;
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
  const readableContent = maskInlineCodeSpans(maskHtmlTags(content));

  return Array.from(
    readableContent.matchAll(/(?<![!\\])\[[^\]\r\n]+\]\(([^)\s]+)\)/g),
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

function expectIndexContract(content) {
  expectIndexMarkdownLinks(content);
  expect(visibleMarkdown(content)).toContain(INDEX_BLOCKING_DECLARATION);
}

function expectBaselineExitContract(content) {
  const visibleContent = visibleMarkdown(content);

  expect(visibleContent).toMatch(/^状态：阻塞$/m);
  expect(visibleContent).toContain('不允许进入计算核心 Alpha');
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

function isValidAccessDate(value) {
  const match = value.match(ACCESS_DATE_PATTERN);
  return Boolean(match && isCalendarValidIsoDate(match[1]));
}

function compactValue(value) {
  return value.replace(/\s/gu, '');
}

function isExplanatoryValue(value, minimumLength) {
  const unavailableExplanation = value.match(/^不可得[：:][\t ]*(.+)$/u);
  if (unavailableExplanation) {
    return isExplanatoryValue(unavailableExplanation[1], minimumLength);
  }

  const compact = compactValue(value);
  return (
    compact.length >= minimumLength &&
    !BARE_PLACEHOLDER_VALUE_PATTERN.test(value) &&
    !/^(?:x+|[?？]+|[-—–_]+)$/iu.test(compact) &&
    !/^[\p{P}\p{S}]+$/u.test(compact)
  );
}

function isVersionOrSnapshot(value) {
  return (
    VERSION_OR_SNAPSHOT_PATTERN.test(value) ||
    isCalendarValidIsoDate(value) ||
    isExplanatoryValue(value, 4)
  );
}

function isEvidenceLevelWithReason(value) {
  const match = value.match(EVIDENCE_LEVEL_WITH_REASON_PATTERN);
  const reason = match?.[1] ?? match?.[2];

  return Boolean(reason && isExplanatoryValue(reason, 3));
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

  if (field === '访问日期') {
    expect(isValidAccessDate(value)).toBe(true);
    return;
  }

  if (field === '证据等级') {
    expect(isEvidenceLevelWithReason(value)).toBe(true);
    return;
  }

  if (field === '原始 URL') {
    expect(isHttpsUrl(value)).toBe(true);
    return;
  }

  if (field === '版本或快照') {
    expect(isVersionOrSnapshot(value)).toBe(true);
    return;
  }

  expect(isExplanatoryValue(value, EXPLANATORY_FIELD_MINIMUM_LENGTHS[field])).toBe(true);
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

function quoteMarkdownLines(content, prefix = '> ') {
  return content
    .split('\n')
    .map((line) => `${prefix}${line}`)
    .join('\n');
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

    expectIndexContract(index);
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

  it('requires an ISO access date with only an optional timezone explanation', () => {
    expect(() =>
      expectFormalRecordContract(
        substantiveFormalRecord({ 访问日期: '2026-07-25（Asia/Shanghai）' }),
      ),
    ).not.toThrow();

    for (const value of ['N/A', '2026-02-29', '2026-7-25', '未知', '']) {
      expect(() => expectFormalRecordContract(substantiveFormalRecord({ 访问日期: value }))).toThrow();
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

  it('requires an evidence level with a substantive applicability reason', () => {
    for (const value of [
      '一级：IANA 官方数据',
      '一级（IANA 官方数据）',
      '一级 （IANA 官方数据）',
      '二级：固定版本整理本',
    ]) {
      expect(() => expectFormalRecordContract(substantiveFormalRecord({ 证据等级: value }))).not.toThrow();
    }

    for (const value of ['一级', '一级：<待填写>', '一级：x', '一级（待补充）']) {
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

  it('rejects short pseudo-text in explanatory evidence fields', () => {
    for (const field of EXPLANATORY_RECORD_FIELDS) {
      for (const value of ['xx', '--', '??']) {
        expect(() => expectFormalRecordContract(substantiveFormalRecord({ [field]: value }))).toThrow();
      }
    }
  });

  it('accepts a version snapshot or a detailed unavailable explanation', () => {
    expect(() =>
      expectFormalRecordContract(substantiveFormalRecord({ '版本或快照': '17.0.0' })),
    ).not.toThrow();

    for (const field of DESCRIPTIVE_RECORD_FIELDS) {
      expect(() =>
        expectFormalRecordContract(
          substantiveFormalRecord({ [field]: '不可得：上游未公开，待取得正式版本或复现路径' }),
        ),
      ).not.toThrow();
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

  it('ignores titles and fields hidden by closed or unclosed template containers', () => {
    const fieldLines = substantiveFormalRecord().split('\n').slice(2).join('\n');

    for (const hiddenFields of [
      `# 可见标题\n\n<TEMPLATE>\n${fieldLines}`,
      `# 可见标题\n\n<template>\n${fieldLines}\n</TeMpLaTe>`,
    ]) {
      expect(visibleMarkdown(hiddenFields)).not.toContain('状态：阻塞');
      expect(() => expectFormalRecordContract(hiddenFields)).toThrow();
    }

    expect(visibleMarkdown('<template>\n# 隐藏标题\n</template>')).not.toContain('# 隐藏标题');
  });

  it('keeps fields hidden until an outer nested template closes', () => {
    const fieldLines = substantiveFormalRecord().split('\n').slice(2).join('\n');
    const hiddenFields = `# 可见标题\n\n<template data-note="inner > outer">\n<TEMPLATE>\n内部说明\n</template>\n${fieldLines}\n</TEMPLATE>`;

    expect(visibleMarkdown(hiddenFields)).not.toContain('状态：阻塞');
    expect(() => expectFormalRecordContract(hiddenFields)).toThrow();
  });

  it('keeps index links and declarations hidden when an outer template remains unclosed', () => {
    const hiddenIndex = `${substantiveIndexMarkdown()}\n\n${INDEX_BLOCKING_DECLARATION}`;
    const nestedTemplate = `<template>\n<template>\n内部说明\n</template>\n${hiddenIndex}`;

    expect(() => expectIndexContract(nestedTemplate)).toThrow();
  });

  it('keeps Alpha declarations hidden until an outer nested template closes', () => {
    expect(() =>
      expectBaselineExitContract(
        '# 退出报告\n\n状态：阻塞\n\n<template>\n<template>\n内部说明\n</template>\n不允许进入计算核心 Alpha\n</template>',
      ),
    ).toThrow();
  });

  it('keeps fields hidden after raw script text imitates an outer template close', () => {
    const fieldLines = substantiveFormalRecord().split('\n').slice(2).join('\n');
    const hiddenFields = `# 可见标题\n\n<template>\n<script>\nconst fakeClose = "</template>";\n</script>\n${fieldLines}\n</template>`;

    expect(visibleMarkdown(hiddenFields)).not.toContain('状态：阻塞');
    expect(() => expectFormalRecordContract(hiddenFields)).toThrow();
  });

  it('keeps index links and declarations hidden after raw style text imitates an outer close', () => {
    const hiddenIndex = `${substantiveIndexMarkdown()}\n\n${INDEX_BLOCKING_DECLARATION}`;
    const hiddenContainer = `<div hidden>\n<style>\n.example::after { content: "</div>"; }\n</style>\n${hiddenIndex}\n</div>`;

    expect(() => expectIndexContract(hiddenContainer)).toThrow();
  });

  it('keeps Alpha declarations hidden after raw style text imitates an outer close', () => {
    expect(() =>
      expectBaselineExitContract(
        '# 退出报告\n\n状态：阻塞\n\n<section hidden>\n<style>\n.example::after { content: "</section>"; }\n</style>\n不允许进入计算核心 Alpha\n</section>',
      ),
    ).toThrow();
  });

  it('masks a surrounding container through EOF when inner raw script text is unclosed', () => {
    const hiddenIndex = `${substantiveIndexMarkdown()}\n\n${INDEX_BLOCKING_DECLARATION}`;
    const unclosedScript = `<template>\n<script>\nconst fakeClose = "</template>";\n${hiddenIndex}`;

    expect(() => expectIndexContract(unclosedScript)).toThrow();
  });

  it('keeps standard RCDATA and raw-text container contents from closing an outer template', () => {
    const fieldLines = substantiveFormalRecord().split('\n').slice(2).join('\n');
    const hiddenIndex = `${substantiveIndexMarkdown()}\n\n${INDEX_BLOCKING_DECLARATION}`;
    const cases = [
      {
        content: `# 可见标题\n\n<template>\n<TeXtArEa>"</template>"</TEXTAREA>\n${fieldLines}\n</template>`,
        expectHidden: (content) => expect(() => expectFormalRecordContract(content)).toThrow(),
      },
      {
        content: `<template>\n<title>"</template>"</title>\n${hiddenIndex}\n</template>`,
        expectHidden: (content) => expect(() => expectIndexContract(content)).toThrow(),
      },
      {
        content: '# 退出报告\n\n状态：阻塞\n\n<template>\n<xmp>"</template>"</xmp>\n不允许进入计算核心 Alpha\n</template>',
        expectHidden: (content) => expect(() => expectBaselineExitContract(content)).toThrow(),
      },
      {
        content: `# 可见标题\n\n<template>\n<iframe>"</template>"</iframe>\n${fieldLines}\n</template>`,
        expectHidden: (content) => expect(() => expectFormalRecordContract(content)).toThrow(),
      },
      {
        content: `<template>\n<noembed>"</template>"</noembed>\n${hiddenIndex}\n</template>`,
        expectHidden: (content) => expect(() => expectIndexContract(content)).toThrow(),
      },
      {
        content: '# 退出报告\n\n状态：阻塞\n\n<template>\n<noframes>"</template>"</noframes>\n不允许进入计算核心 Alpha\n</template>',
        expectHidden: (content) => expect(() => expectBaselineExitContract(content)).toThrow(),
      },
    ];

    for (const { content, expectHidden } of cases) expectHidden(content);
  });

  it('masks a surrounding container through EOF after plaintext begins', () => {
    const hiddenIndex = `${substantiveIndexMarkdown()}\n\n${INDEX_BLOCKING_DECLARATION}`;
    const plaintext = `<template>\n<PLAINTEXT>\n"</template>"\n${hiddenIndex}`;

    expect(() => expectIndexContract(plaintext)).toThrow();
  });

  it('ignores index links and declarations hidden by script containers', () => {
    const hiddenIndex = `${substantiveIndexMarkdown()}\n\n${INDEX_BLOCKING_DECLARATION}`;

    expect(() => expectIndexContract(`<ScRiPt>\n${hiddenIndex}\n</sCrIpT>`)).toThrow();
  });

  it('ignores Alpha declarations hidden by simple hidden HTML containers', () => {
    expect(() =>
      expectBaselineExitContract(
        '# 退出报告\n\n状态：阻塞\n\n<section hidden>\n不允许进入计算核心 Alpha\n</section>',
      ),
    ).toThrow();
  });

  it('keeps ordinary visible HTML and Markdown content visible', () => {
    const visibleIndex = `<section>\n${substantiveIndexMarkdown()}\n${INDEX_BLOCKING_DECLARATION}\n</section>`;

    expect(() => expectIndexContract(visibleIndex)).not.toThrow();
  });

  it('keeps visible HTML whose attribute value mentions hidden', () => {
    const visibleIndex = `<section title="visible hidden prose">\n${substantiveIndexMarkdown()}\n${INDEX_BLOCKING_DECLARATION}\n</section>`;

    expect(() => expectIndexContract(visibleIndex)).not.toThrow();
  });

  it('does not count index targets or declarations embedded in HTML attributes', () => {
    const [primaryRecord, calendarRecord] = FORMAL_RECORD_LINKS;
    const hiddenIndex = `<section data-note="literal > text" data-primary="[正式记录](${primaryRecord.target})" data-calendar='[正式记录](${calendarRecord.target})' data-blocking="${INDEX_BLOCKING_DECLARATION}"></section>`;

    expect(() => expectIndexContract(hiddenIndex)).toThrow();
  });

  it('keeps tag-external Markdown links when HTML attributes are noisy', () => {
    const [primaryRecord, calendarRecord] = FORMAL_RECORD_LINKS;
    const visibleIndex = `可见正文\n<section data-note="literal > text" data-primary="[正式记录](${primaryRecord.target})" data-calendar='[正式记录](${calendarRecord.target})'></section>\n${substantiveIndexMarkdown()}\n\n${INDEX_BLOCKING_DECLARATION}`;

    expect(() => expectIndexContract(visibleIndex)).not.toThrow();
  });

  it('does not count index targets inside inline code spans', () => {
    const inlineCodeLinks = FORMAL_RECORD_LINKS.map(
      ({ target }) => `\`[正式记录](${target})\``,
    ).join('\n');

    expect(() =>
      expectIndexContract(`${inlineCodeLinks}\n\n${INDEX_BLOCKING_DECLARATION}`),
    ).toThrow();
  });

  it('does not count images as navigable index links', () => {
    const imageLinks = FORMAL_RECORD_LINKS.map(({ target }) => `![正式记录](${target})`).join('\n');

    expect(() => expectIndexContract(`${imageLinks}\n\n${INDEX_BLOCKING_DECLARATION}`)).toThrow();
  });

  it('does not count escaped index link text as navigable links', () => {
    const escapedLinks = FORMAL_RECORD_LINKS.map(({ target }) => `\\[正式记录](${target})`).join('\n');

    expect(() => expectIndexContract(`${escapedLinks}\n\n${INDEX_BLOCKING_DECLARATION}`)).toThrow();
  });

  it('keeps ordinary Markdown index links navigable', () => {
    expect(() =>
      expectIndexContract(`${substantiveIndexMarkdown()}\n\n${INDEX_BLOCKING_DECLARATION}`),
    ).not.toThrow();
  });

  it('ignores fields hidden by nested or unclosed fenced blocks and comments', () => {
    const fieldLines = substantiveFormalRecord().split('\n').slice(2).join('\n');

    for (const hiddenFields of [
      `# 可见标题\n\n\`\`\`\`markdown\n\`\`\`\n${fieldLines}\n\`\`\`\``,
      `# 可见标题\n\n~~~~markdown\n~~~\n${fieldLines}\n~~~~`,
      `# 可见标题\n\n\`\`\`markdown\n${fieldLines}`,
      `# 可见标题\n\n<!--\n${fieldLines}`,
    ]) {
      expect(() => expectFormalRecordContract(hiddenFields)).toThrow();
    }
  });

  it('ignores links hidden by nested or unclosed fenced blocks and comments', () => {
    const links = substantiveIndexMarkdown();

    for (const hiddenLinks of [
      `\`\`\`\`markdown\n\`\`\`\n${links}\n\`\`\`\``,
      `~~~~markdown\n~~~\n${links}\n~~~~`,
      `\`\`\`markdown\n${links}`,
      `<!--\n${links}`,
    ]) {
      expect(() => expectIndexMarkdownLinks(hiddenLinks)).toThrow();
    }
  });

  it('does not expose titles hidden by nested or unclosed fences and comments', () => {
    for (const hiddenTitle of [
      '\`\`\`\`markdown\n\`\`\`\n# 隐藏标题\n\`\`\`\`',
      '~~~~markdown\n~~~\n# 隐藏标题\n~~~~',
      '\`\`\`markdown\n# 隐藏标题',
      '<!--\n# 隐藏标题',
    ]) {
      expect(visibleMarkdown(hiddenTitle)).not.toMatch(FORMAL_RECORD_TITLE_PATTERN);
    }
  });

  it('ignores fields hidden by fenced code in root and nested blockquotes', () => {
    const fieldLines = substantiveFormalRecord().split('\n').slice(2).join('\n');

    for (const hiddenFields of [
      `# 可见标题\n\n> \`\`\`markdown\n${quoteMarkdownLines(fieldLines)}\n> \`\`\`\``,
      `# 可见标题\n\n> > \`\`\`\`markdown\n> > \`\`\`\n${quoteMarkdownLines(fieldLines, '> > ')}\n> > \`\`\`\``,
    ]) {
      expect(() => expectFormalRecordContract(hiddenFields)).toThrow();
    }
  });

  it('ignores index links and blocking declarations hidden by blockquote fences', () => {
    const hiddenIndex = `${substantiveIndexMarkdown()}\n\n${INDEX_BLOCKING_DECLARATION}`;

    for (const fencedIndex of [
      `> \`\`\`markdown\n${quoteMarkdownLines(hiddenIndex)}\n> \`\`\`\``,
      `> > \`\`\`\`markdown\n> > \`\`\`\n${quoteMarkdownLines(hiddenIndex, '> > ')}\n> > \`\`\`\``,
      `> \`\`\`markdown\n${quoteMarkdownLines(hiddenIndex)}`,
    ]) {
      expect(() => expectIndexContract(fencedIndex)).toThrow();
    }
  });

  it('ignores closed and unclosed spaced nested-blockquote fences', () => {
    const hiddenIndex = `${substantiveIndexMarkdown()}\n\n${INDEX_BLOCKING_DECLARATION}`;

    for (const fencedIndex of [
      `>  > \`\`\`markdown\n${quoteMarkdownLines(hiddenIndex, '>  > ')}\n>  > \`\`\``,
      `>  > \`\`\`markdown\n${quoteMarkdownLines(hiddenIndex, '>  > ')}`,
      `>    > \`\`\`markdown\n${quoteMarkdownLines(hiddenIndex, '>    > ')}\n>    > \`\`\``,
      `>    > \`\`\`markdown\n${quoteMarkdownLines(hiddenIndex, '>    > ')}`,
    ]) {
      expect(() => expectIndexContract(fencedIndex)).toThrow();
    }
  });

  it('ignores fields and Alpha declarations hidden by spaced nested-blockquote fences', () => {
    const fieldLines = substantiveFormalRecord().split('\n').slice(2).join('\n');

    expect(() =>
      expectFormalRecordContract(
        `# 可见标题\n\n>  > ~~~markdown\n${quoteMarkdownLines(fieldLines, '>  > ')}\n>  > ~~~`,
      ),
    ).toThrow();
    expect(() =>
      expectBaselineExitContract(
        '# 退出报告\n\n状态：阻塞\n\n>  > ~~~markdown\n>  > 不允许进入计算核心 Alpha\n>  > ~~~',
      ),
    ).toThrow();
    expect(() =>
      expectBaselineExitContract(
        '# 退出报告\n\n状态：阻塞\n\n>    > ~~~markdown\n>    > 不允许进入计算核心 Alpha\n>    > ~~~',
      ),
    ).toThrow();
  });

  it('ignores an Alpha declaration hidden by a blockquote fence', () => {
    expect(() =>
      expectBaselineExitContract(
        '# 退出报告\n\n状态：阻塞\n\n> ~~~markdown\n> 不允许进入计算核心 Alpha\n> ~~~',
      ),
    ).toThrow();
  });

  it('keeps ordinary non-fenced blockquote content visible', () => {
    for (const prefix of ['> ', '>  > ', '>    > ']) {
      const visibleIndex = `${quoteMarkdownLines(substantiveIndexMarkdown(), prefix)}\n\n${prefix}${INDEX_BLOCKING_DECLARATION}`;

      expect(() => expectIndexContract(visibleIndex)).not.toThrow();
    }
  });

  it('ignores fields and links inside root-level indented code blocks', () => {
    const fieldLines = substantiveFormalRecord().split('\n').slice(2).join('\n');
    const hiddenIndex = `${substantiveIndexMarkdown()}\n\n${INDEX_BLOCKING_DECLARATION}`;

    for (const prefix of ['    ', '\t', ' \t']) {
      const hiddenFields = `# 可见标题\n\n${quoteMarkdownLines(fieldLines, prefix)}`;

      expect(visibleMarkdown(hiddenFields)).not.toContain('状态：阻塞');
      expect(() => expectFormalRecordContract(hiddenFields)).toThrow();
      expect(() => expectIndexContract(quoteMarkdownLines(hiddenIndex, prefix))).toThrow();
    }
  });

  it('treats content after an over-indented quote marker as indented code', () => {
    const visibleIndex = `>     > \`\`\`markdown\n${quoteMarkdownLines(
      `${substantiveIndexMarkdown()}\n\n${INDEX_BLOCKING_DECLARATION}`,
      '>     > ',
    )}\n>     > \`\`\``;

    expect(() => expectIndexContract(visibleIndex)).toThrow();
  });

  it('ignores an Alpha declaration inside an over-indented quote marker', () => {
    expect(() =>
      expectBaselineExitContract(
        '# 退出报告\n\n状态：阻塞\n\n>     > 不允许进入计算核心 Alpha',
      ),
    ).toThrow();
  });

  it('does not count a hidden index blocking declaration', () => {
    const links = substantiveIndexMarkdown();

    for (const hiddenDeclaration of [
      `\`\`\`markdown\n${INDEX_BLOCKING_DECLARATION}\n\`\`\``,
      `<!-- ${INDEX_BLOCKING_DECLARATION} -->`,
    ]) {
      expect(() => expectIndexContract(`${links}\n\n${hiddenDeclaration}`)).toThrow();
    }
  });

  it('does not count hidden baseline-exit blocking statements', () => {
    const visibleStatus = '状态：阻塞';
    const visibleAlphaBoundary = '不允许进入计算核心 Alpha';

    for (const hide of [
      (text) => `\`\`\`markdown\n${text}\n\`\`\``,
      (text) => `<!-- ${text} -->`,
    ]) {
      expect(() =>
        expectBaselineExitContract(`# 退出报告\n\n${visibleStatus}\n\n${hide(visibleAlphaBoundary)}`),
      ).toThrow();
      expect(() =>
        expectBaselineExitContract(`# 退出报告\n\n${hide(visibleStatus)}\n\n${visibleAlphaBoundary}`),
      ).toThrow();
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

    expectBaselineExitContract(report);
  });
});
