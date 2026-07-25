const BASE_DOCUMENT_FIELDS = [
  'schema',
  'kind',
  'id',
  'current-status',
  'verified-on',
  'notes-link',
  'production-input',
  'candidate-generation',
  'computational-alpha',
];

const QUESTION_FIELDS = ['current-status'];
const CANDIDATE_FIELDS = [
  'current-status',
  'primary-link',
  'source-owner',
  'source-chain',
  'version',
  'license-status',
  'reproducibility-status',
  'independence-status',
  'allowed-use',
  'conclusion-status',
];
const RISK_FIELDS = [
  'current-status',
  'primary-link',
  'independent-link',
  'frozen-input',
  'comparison',
  'time-scale',
  'precision',
  'source-owner',
  'source-chain',
  'independent-owner',
  'independent-chain',
  'independence',
  'next-step',
];
const UNKNOWN_BIRTH_TIME_FIELDS = [
  ...RISK_FIELDS,
  'hour-pillar',
  'candidate-hour',
  'hour-dependent-conclusion',
];

const CONFIGS = {
  'primary-data-source-verification': {
    filename: '2026-07-25-primary-data-source-verification.gate.md',
    id: '2026-07-25-primary-data-source-verification',
    notesTarget: './2026-07-25-primary-data-source-verification.md',
    documentFields: BASE_DOCUMENT_FIELDS,
    sections: [
      ['Question', 'Q-01', QUESTION_FIELDS],
      ['Question', 'Q-02', QUESTION_FIELDS],
      ['Candidate', 'iana-tzdb', CANDIDATE_FIELDS],
      ['Candidate', 'unicode-unihan', CANDIDATE_FIELDS],
      ['Candidate', 'cc-cedict', CANDIDATE_FIELDS],
      ['Candidate', 'geonames', CANDIDATE_FIELDS],
      ['Candidate', 'china-administrative-division', CANDIDATE_FIELDS],
    ],
  },
  'calendar-source-verification': {
    filename: '2026-07-25-calendar-source-verification.gate.md',
    id: '2026-07-25-calendar-source-verification',
    notesTarget: './2026-07-25-calendar-source-verification.md',
    documentFields: BASE_DOCUMENT_FIELDS,
    sections: [
      ['Question', 'Q-03', QUESTION_FIELDS],
      ['Question', 'Q-04', QUESTION_FIELDS],
      ['Risk', 'spring-festival', RISK_FIELDS],
      ['Risk', 'leap-month', RISK_FIELDS],
      ['Risk', 'solar-term-boundary', RISK_FIELDS],
      ['Risk', 'zi-hour-day-rollover', RISK_FIELDS],
      ['Risk', 'daylight-saving-time', RISK_FIELDS],
      ['Risk', 'true-solar-time', RISK_FIELDS],
      ['Risk', 'unknown-birth-time', UNKNOWN_BIRTH_TIME_FIELDS],
    ],
  },
  'evidence-closure-index': {
    filename: '2026-07-25-evidence-closure-index.gate.md',
    id: '2026-07-25-evidence-closure-index',
    notesTarget: './2026-07-25-evidence-closure-index.md',
    documentFields: [
      ...BASE_DOCUMENT_FIELDS,
      'primary-gate-link',
      'calendar-gate-link',
      'auto-unblock',
    ],
    sections: [
      ['Question', 'Q-01', QUESTION_FIELDS],
      ['Question', 'Q-02', QUESTION_FIELDS],
      ['Question', 'Q-03', QUESTION_FIELDS],
      ['Question', 'Q-04', QUESTION_FIELDS],
    ],
  },
};

const PARSED_RECORDS = new WeakSet();
const TOKEN = /^[a-z0-9][a-z0-9-]*$/;
const VERSION = /^[A-Za-z0-9][A-Za-z0-9.-]*$/;
const CONTROL_OR_BIDI = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/;
const LINK = /^\[([A-Za-z][A-Za-z0-9 .,'/-]*)\]\(([^()\s]+)\)$/;

function fail(sourcePath, line, message) {
  throw new Error(sourcePath + ':' + String(line) + ': ' + message);
}

function own(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function basename(sourcePath) {
  return sourcePath.replace(/\\/g, '/').split('/').pop();
}

function lineForIndex(text, index) {
  return text.slice(0, index).split('\n').length;
}

function assertEnum(value, values, sourcePath, line, field) {
  if (!values.includes(value)) {
    fail(sourcePath, line, 'field ' + field + ' must be ' + values.join(' or ') + '.');
  }
}

function assertToken(value, sourcePath, line, field) {
  if (!TOKEN.test(value)) {
    fail(sourcePath, line, 'field ' + field + ' must be a lowercase token.');
  }
}

function assertVersion(value, sourcePath, line) {
  if (!VERSION.test(value)) {
    fail(sourcePath, line, 'field version must be a compact version token.');
  }
}

function parseMarkdownLink(value, sourcePath, line, field) {
  const match = LINK.exec(value);
  if (!match) {
    fail(sourcePath, line, 'field ' + field + ' must be a canonical Markdown link.');
  }
  return { label: match[1], target: match[2] };
}

function assertCanonicalHttpsLink(value, sourcePath, line, field) {
  const link = parseMarkdownLink(value, sourcePath, line, field);
  let url;
  try {
    url = new URL(link.target);
  } catch {
    fail(sourcePath, line, 'field ' + field + ' must contain a canonical HTTPS URL.');
  }
  if (
    url.protocol !== 'https:'
    || url.username
    || url.password
    || url.hash
    || url.hostname !== url.hostname.toLowerCase()
    || url.href !== link.target
  ) {
    fail(sourcePath, line, 'field ' + field + ' must contain a canonical HTTPS URL.');
  }
  return { ...link, url };
}

function assertRelativeLink(value, sourcePath, line, field, label, target) {
  const link = parseMarkdownLink(value, sourcePath, line, field);
  if (link.label !== label || link.target !== target) {
    fail(sourcePath, line, 'field ' + field + ' must link only to ' + target + '.');
  }
  return link;
}

function assertFields(block, expected, sourcePath, name) {
  const actual = Object.keys(block.fields);
  const lastLine = block.line;
  if (actual.length !== expected.length) {
    const line = actual.length > expected.length
      ? block.lines[actual[expected.length]]
      : lastLine;
    fail(sourcePath, line, name + ' has missing or unknown fields.');
  }
  for (let index = 0; index < expected.length; index += 1) {
    if (actual[index] === expected[index]) {
      continue;
    }
    const line = block.lines[actual[index]] ?? lastLine;
    if (!expected.includes(actual[index])) {
      fail(sourcePath, line, name + ' has unknown field ' + actual[index] + '.');
    }
    fail(sourcePath, line, name + ' fields are out of order; expected ' + expected[index] + '.');
  }
}

function field(block, name) {
  return block.fields[name];
}

function fieldLine(block, name) {
  return block.lines[name];
}

function assertQuestion(section, sourcePath) {
  assertEnum(
    field(section, 'current-status'),
    ['blocked'],
    sourcePath,
    fieldLine(section, 'current-status'),
    'current-status',
  );
}

function assertCandidate(section, sourcePath) {
  const fields = section.fields;
  assertEnum(fields['current-status'], ['blocked'], sourcePath, fieldLine(section, 'current-status'), 'current-status');
  assertCanonicalHttpsLink(fields['primary-link'], sourcePath, fieldLine(section, 'primary-link'), 'primary-link');
  assertToken(fields['source-owner'], sourcePath, fieldLine(section, 'source-owner'), 'source-owner');
  assertToken(fields['source-chain'], sourcePath, fieldLine(section, 'source-chain'), 'source-chain');
  assertVersion(fields.version, sourcePath, fieldLine(section, 'version'));
  assertEnum(fields['license-status'], ['incomplete'], sourcePath, fieldLine(section, 'license-status'), 'license-status');
  assertEnum(fields['reproducibility-status'], ['incomplete'], sourcePath, fieldLine(section, 'reproducibility-status'), 'reproducibility-status');
  assertEnum(fields['independence-status'], ['unverified'], sourcePath, fieldLine(section, 'independence-status'), 'independence-status');
  assertEnum(fields['allowed-use'], ['research-only'], sourcePath, fieldLine(section, 'allowed-use'), 'allowed-use');
  assertEnum(fields['conclusion-status'], ['blocked'], sourcePath, fieldLine(section, 'conclusion-status'), 'conclusion-status');
}

function isMirror(value) {
  return value === 'mirror'
    || value.startsWith('mirror-')
    || value.endsWith('-mirror')
    || value.includes('-mirror-');
}

function assertCrossValidation(section, sourcePath) {
  const fields = section.fields;
  const primary = assertCanonicalHttpsLink(
    fields['primary-link'],
    sourcePath,
    fieldLine(section, 'primary-link'),
    'primary-link',
  );
  const independent = assertCanonicalHttpsLink(
    fields['independent-link'],
    sourcePath,
    fieldLine(section, 'independent-link'),
    'independent-link',
  );
  const frozenInput = fields['frozen-input'];
  if (
    primary.url.href === independent.url.href
    || primary.url.searchParams.get('frozen-input') !== frozenInput
    || independent.url.searchParams.get('frozen-input') !== frozenInput
  ) {
    fail(
      sourcePath,
      fieldLine(section, 'independent-link'),
      'cross-validation links must be different and bind the same frozen-input.',
    );
  }
  if (
    fields['source-owner'] === 'unavailable'
    || fields['independent-owner'] === 'unavailable'
    || fields['source-owner'] === fields['independent-owner']
    || isMirror(fields['source-owner'])
    || isMirror(fields['independent-owner'])
  ) {
    fail(
      sourcePath,
      fieldLine(section, 'independent-owner'),
      'cross-validation requires a distinct non-mirror independent owner.',
    );
  }
  if (
    fields['source-chain'] === 'unavailable'
    || fields['independent-chain'] === 'unavailable'
    || fields['source-chain'] === fields['independent-chain']
    || isMirror(fields['source-chain'])
    || isMirror(fields['independent-chain'])
  ) {
    fail(
      sourcePath,
      fieldLine(section, 'independent-chain'),
      'cross-validation requires a distinct non-mirror independent chain.',
    );
  }
  assertEnum(fields.comparison, ['match'], sourcePath, fieldLine(section, 'comparison'), 'comparison');
  assertEnum(fields['time-scale'], ['utc-comparable'], sourcePath, fieldLine(section, 'time-scale'), 'time-scale');
  assertEnum(fields.precision, ['comparable'], sourcePath, fieldLine(section, 'precision'), 'precision');
  assertEnum(fields.independence, ['verified'], sourcePath, fieldLine(section, 'independence'), 'independence');
}

function assertRisk(section, sourcePath) {
  const fields = section.fields;
  const status = fields['current-status'];
  assertEnum(
    status,
    ['blocked', 'research-continue', 'cross-validated'],
    sourcePath,
    fieldLine(section, 'current-status'),
    'current-status',
  );
  assertCanonicalHttpsLink(fields['primary-link'], sourcePath, fieldLine(section, 'primary-link'), 'primary-link');
  if (fields['independent-link'] !== 'unavailable') {
    assertCanonicalHttpsLink(
      fields['independent-link'],
      sourcePath,
      fieldLine(section, 'independent-link'),
      'independent-link',
    );
  }
  assertToken(fields['frozen-input'], sourcePath, fieldLine(section, 'frozen-input'), 'frozen-input');
  assertEnum(
    fields.comparison,
    ['not-compared', 'not-comparable', 'no-output', 'match'],
    sourcePath,
    fieldLine(section, 'comparison'),
    'comparison',
  );
  assertEnum(
    fields['time-scale'],
    ['unresolved', 'unavailable', 'local-civil', 'utc-candidate', 'utc-comparable'],
    sourcePath,
    fieldLine(section, 'time-scale'),
    'time-scale',
  );
  assertEnum(
    fields.precision,
    ['unresolved', 'unavailable', 'minute-unresolved', 'comparable'],
    sourcePath,
    fieldLine(section, 'precision'),
    'precision',
  );
  assertToken(fields['source-owner'], sourcePath, fieldLine(section, 'source-owner'), 'source-owner');
  assertToken(fields['source-chain'], sourcePath, fieldLine(section, 'source-chain'), 'source-chain');
  assertToken(fields['independent-owner'], sourcePath, fieldLine(section, 'independent-owner'), 'independent-owner');
  assertToken(fields['independent-chain'], sourcePath, fieldLine(section, 'independent-chain'), 'independent-chain');
  assertEnum(fields.independence, ['unverified', 'verified'], sourcePath, fieldLine(section, 'independence'), 'independence');
  assertToken(fields['next-step'], sourcePath, fieldLine(section, 'next-step'), 'next-step');

  if (fields['independent-link'] === 'unavailable') {
    if (fields['independent-owner'] !== 'unavailable' || fields['independent-chain'] !== 'unavailable') {
      fail(
        sourcePath,
        fieldLine(section, 'independent-link'),
        'unavailable independent-link requires unavailable owner and chain.',
      );
    }
  }
  if (status !== 'cross-validated' && fields.comparison === 'match') {
    fail(
      sourcePath,
      fieldLine(section, 'comparison'),
      'comparison match requires cross-validated status.',
    );
  }
  if (status === 'cross-validated') {
    assertCrossValidation(section, sourcePath);
  }
}

function assertUnknownBirthTimeSafety(section, sourcePath) {
  assertEnum(
    field(section, 'hour-pillar'),
    ['unavailable'],
    sourcePath,
    fieldLine(section, 'hour-pillar'),
    'hour-pillar',
  );
  assertEnum(
    field(section, 'candidate-hour'),
    ['denied'],
    sourcePath,
    fieldLine(section, 'candidate-hour'),
    'candidate-hour',
  );
  assertEnum(
    field(section, 'hour-dependent-conclusion'),
    ['denied'],
    sourcePath,
    fieldLine(section, 'hour-dependent-conclusion'),
    'hour-dependent-conclusion',
  );
}

function assertDocument(document, config, sourcePath) {
  assertFields(document, config.documentFields, sourcePath, 'Document');
  const fields = document.fields;
  const kind = Object.keys(CONFIGS).find((name) => CONFIGS[name] === config);
  assertEnum(fields.schema, ['evidence-gate/v1'], sourcePath, fieldLine(document, 'schema'), 'schema');
  assertEnum(fields.kind, [kind], sourcePath, fieldLine(document, 'kind'), 'kind');
  assertEnum(fields.id, [config.id], sourcePath, fieldLine(document, 'id'), 'id');
  assertEnum(fields['current-status'], ['blocked'], sourcePath, fieldLine(document, 'current-status'), 'current-status');
  assertEnum(fields['verified-on'], ['2026-07-25'], sourcePath, fieldLine(document, 'verified-on'), 'verified-on');
  assertRelativeLink(
    fields['notes-link'],
    sourcePath,
    fieldLine(document, 'notes-link'),
    'notes-link',
    'Supporting notes',
    config.notesTarget,
  );
  assertEnum(fields['production-input'], ['denied'], sourcePath, fieldLine(document, 'production-input'), 'production-input');
  assertEnum(fields['candidate-generation'], ['denied'], sourcePath, fieldLine(document, 'candidate-generation'), 'candidate-generation');
  assertEnum(fields['computational-alpha'], ['denied'], sourcePath, fieldLine(document, 'computational-alpha'), 'computational-alpha');

  if (config === CONFIGS['evidence-closure-index']) {
    assertRelativeLink(
      fields['primary-gate-link'],
      sourcePath,
      fieldLine(document, 'primary-gate-link'),
      'primary-gate-link',
      'Primary gate',
      './2026-07-25-primary-data-source-verification.gate.md',
    );
    assertRelativeLink(
      fields['calendar-gate-link'],
      sourcePath,
      fieldLine(document, 'calendar-gate-link'),
      'calendar-gate-link',
      'Calendar gate',
      './2026-07-25-calendar-source-verification.gate.md',
    );
    assertEnum(fields['auto-unblock'], ['denied'], sourcePath, fieldLine(document, 'auto-unblock'), 'auto-unblock');
  }
}

function assertSections(sections, config, sourcePath) {
  if (sections.length !== config.sections.length) {
    const line = sections.at(-1)?.line ?? 1;
    fail(sourcePath, line, 'gate has missing or unknown sections.');
  }
  for (let index = 0; index < config.sections.length; index += 1) {
    const [expectedType, expectedId, expectedFields] = config.sections[index];
    const section = sections[index];
    if (section.type !== expectedType || section.id !== expectedId) {
      const known = config.sections.some(
        ([type, id]) => type === section.type && id === section.id,
      );
      if (known) {
        fail(sourcePath, section.line, 'section is out of order: ' + section.type + ' ' + section.id + '.');
      }
      fail(sourcePath, section.line, 'unknown section: ' + section.type + ' ' + section.id + '.');
    }
    assertFields(section, expectedFields, sourcePath, section.type + ' ' + section.id);
    if (section.type === 'Question') {
      assertQuestion(section, sourcePath);
    } else if (section.type === 'Candidate') {
      assertCandidate(section, sourcePath);
    } else {
      assertRisk(section, sourcePath);
      if (section.id === 'unknown-birth-time') {
        assertUnknownBirthTimeSafety(section, sourcePath);
      }
    }
  }
}

function validateSyntax(text, sourcePath) {
  if (text.includes('\r')) {
    fail(sourcePath, lineForIndex(text, text.indexOf('\r')), 'CR characters are forbidden.');
  }
  const control = CONTROL_OR_BIDI.exec(text);
  if (control) {
    fail(sourcePath, lineForIndex(text, control.index), 'control and bidirectional characters are forbidden.');
  }
}

function validateLineSyntax(line, sourcePath, lineNumber) {
  if (line.includes('<!--')) {
    fail(sourcePath, lineNumber, 'HTML comments are forbidden.');
  }
  if (line.startsWith('>')) {
    fail(sourcePath, lineNumber, 'blockquote syntax is forbidden.');
  }
  if (line.includes('<') || line.includes('>')) {
    fail(sourcePath, lineNumber, 'HTML syntax is forbidden.');
  }
  if (line.includes('&')) {
    fail(sourcePath, lineNumber, 'HTML entities are forbidden.');
  }
  if (line.includes(String.fromCharCode(96))) {
    fail(sourcePath, lineNumber, 'code syntax is forbidden.');
  }
  const contentOutsideLinkTargets = line.replace(/\]\([^)]*\)/g, '');
  if (contentOutsideLinkTargets.includes('*') || contentOutsideLinkTargets.includes('_')) {
    fail(sourcePath, lineNumber, 'Markdown emphasis is forbidden.');
  }
  if (line.includes(String.fromCharCode(92))) {
    fail(sourcePath, lineNumber, 'escape syntax is forbidden.');
  }
  if (/^\s/.test(line)) {
    fail(sourcePath, lineNumber, 'indentation is forbidden.');
  }
  if (line.startsWith('|')) {
    fail(sourcePath, lineNumber, 'table syntax is forbidden.');
  }
  if (line.startsWith('!')) {
    fail(sourcePath, lineNumber, 'image syntax is forbidden.');
  }
}

function publicBlock(block) {
  return Object.freeze({
    type: block.type,
    id: block.id,
    fields: Object.freeze({ ...block.fields }),
  });
}

/**
 * Parses gate text into a record eligible for bundle validation.
 * Bundle validation also re-checks the record so later mutation cannot bypass this parse.
 */
export function parseGateDocument(text, sourcePath) {
  const path = typeof sourcePath === 'string' && sourcePath.length > 0
    ? sourcePath
    : '<unknown gate>';
  if (typeof text !== 'string') {
    fail(path, 1, 'gate text must be a string.');
  }
  validateSyntax(text, path);
  const lines = text.split('\n');
  if (lines[0] !== '# Evidence Gate v1') {
    fail(path, 1, 'first line must be exactly # Evidence Gate v1.');
  }

  const blocks = [];
  let current;
  const sectionKeys = new Set();
  for (let index = 1; index < lines.length; index += 1) {
    const line = lines[index];
    const lineNumber = index + 1;
    if (line === '') {
      continue;
    }
    validateLineSyntax(line, path, lineNumber);
    if (line === '## Document') {
      if (sectionKeys.has('Document')) {
        fail(path, lineNumber, 'duplicate section: Document.');
      }
      current = { type: 'Document', id: null, line: lineNumber, fields: {}, lines: {} };
      blocks.push(current);
      sectionKeys.add('Document');
      continue;
    }
    const heading = /^## ([A-Za-z]+) ([A-Za-z0-9-]+)$/.exec(line);
    if (heading) {
      const key = heading[1] + ':' + heading[2];
      if (sectionKeys.has(key)) {
        fail(path, lineNumber, 'duplicate section: ' + heading[1] + ' ' + heading[2] + '.');
      }
      current = { type: heading[1], id: heading[2], line: lineNumber, fields: {}, lines: {} };
      blocks.push(current);
      sectionKeys.add(key);
      continue;
    }
    const fieldMatch = /^- ([a-z][a-z0-9-]*): (.+)$/.exec(line);
    if (!fieldMatch) {
      fail(path, lineNumber, 'unexpected syntax.');
    }
    if (!current) {
      fail(path, lineNumber, 'field appears before a section.');
    }
    const key = fieldMatch[1];
    const value = fieldMatch[2];
    if (value.trim() !== value) {
      fail(path, lineNumber, 'field values cannot have leading or trailing whitespace.');
    }
    if (own(current.fields, key)) {
      fail(path, lineNumber, 'duplicate field: ' + key + '.');
    }
    current.fields[key] = value;
    current.lines[key] = lineNumber;
  }

  const document = blocks[0];
  if (!document || document.type !== 'Document') {
    fail(path, 1, 'Document must be the first section.');
  }
  const kind = document.fields.kind;
  const config = own(CONFIGS, kind) ? CONFIGS[kind] : undefined;
  if (!config) {
    fail(path, document.lines.kind ?? document.line, 'Document kind is unknown.');
  }
  if (basename(path) !== config.filename) {
    fail(path, document.lines.kind, 'Document kind does not match this gate filename.');
  }
  assertDocument(document, config, path);
  assertSections(blocks.slice(1), config, path);

  const record = Object.freeze({
    sourcePath: path,
    kind,
    id: document.fields.id,
    document: Object.freeze({ ...document.fields }),
    sections: Object.freeze(blocks.slice(1).map(publicBlock)),
  });
  PARSED_RECORDS.add(record);
  return record;
}

function bundleRecords(bundle) {
  if (Array.isArray(bundle)) {
    return bundle;
  }
  if (bundle && typeof bundle === 'object' && typeof bundle.kind === 'string') {
    return [bundle];
  }
  if (bundle && typeof bundle === 'object' && Array.isArray(bundle.records)) {
    return bundle.records;
  }
  if (bundle && typeof bundle === 'object') {
    return Object.values(bundle);
  }
  return [];
}

function findSection(sections, type, id) {
  if (!Array.isArray(sections)) {
    return undefined;
  }
  return Array.prototype.find.call(
    sections,
    (section) => section.type === type && section.id === id,
  );
}

function sectionOf(record, type, id) {
  return findSection(record?.sections, type, id);
}

function statusOf(record, type, id) {
  return sectionOf(record, type, id)?.fields?.['current-status'];
}

function linkTarget(value) {
  const match = typeof value === 'string' ? LINK.exec(value) : undefined;
  return match?.[2];
}

function addDiagnostic(diagnostics, condition, message) {
  if (!condition) {
    diagnostics.push(message);
  }
}

function isRecordObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function hasExactKeys(value, expected) {
  if (!isRecordObject(value)) {
    return false;
  }
  const actual = Object.keys(value);
  return actual.length === expected.length
    && expected.every((key, index) => actual[index] === key);
}

function hasStringFields(value, expected) {
  return expected.every((key) => typeof value[key] === 'string');
}

function recordShapeError(record, config) {
  const kind = Object.keys(CONFIGS).find((name) => CONFIGS[name] === config);
  if (!hasExactKeys(record, ['sourcePath', 'kind', 'id', 'document', 'sections'])) {
    return 'has an incomplete record envelope.';
  }
  if (
    record.kind !== kind
    || record.id !== config.id
    || typeof record.sourcePath !== 'string'
    || basename(record.sourcePath) !== config.filename
  ) {
    return 'is not bound to its expected gate identity and source path.';
  }
  if (!hasExactKeys(record.document, config.documentFields)) {
    return 'has incomplete or reordered Document fields.';
  }
  if (!hasStringFields(record.document, config.documentFields)) {
    return 'has non-string Document field values.';
  }
  if (!Array.isArray(record.sections) || record.sections.length !== config.sections.length) {
    return 'has missing or unknown sections.';
  }
  for (let index = 0; index < config.sections.length; index += 1) {
    const [type, id, fields] = config.sections[index];
    const section = record.sections[index];
    if (!hasExactKeys(section, ['type', 'id', 'fields'])) {
      return 'has an incomplete section record.';
    }
    if (section.type !== type || section.id !== id) {
      return 'has missing, unknown, or reordered sections.';
    }
    if (!hasExactKeys(section.fields, fields)) {
      return 'has incomplete or reordered fields in ' + type + ' ' + id + '.';
    }
    if (!hasStringFields(section.fields, fields)) {
      return 'has non-string field values in ' + type + ' ' + id + '.';
    }
  }
  return undefined;
}

function serializeGateRecord(record, config) {
  const lines = ['# Evidence Gate v1', '', '## Document'];
  for (const name of config.documentFields) {
    lines.push('- ' + name + ': ' + record.document[name]);
  }
  for (const [type, id, fields] of config.sections) {
    lines.push('', '## ' + type + ' ' + id);
    const section = findSection(record.sections, type, id);
    for (const name of fields) {
      lines.push('- ' + name + ': ' + section.fields[name]);
    }
  }
  return lines.join('\n');
}

function validateRecordShape(record, config, diagnostics) {
  const kind = Object.keys(CONFIGS).find((name) => CONFIGS[name] === config);
  addDiagnostic(diagnostics, record?.kind === kind, 'missing or mismatched ' + config.id + ' kind.');
  addDiagnostic(diagnostics, record?.id === config.id, 'missing or mismatched ' + config.id + ' id.');
  addDiagnostic(
    diagnostics,
    isRecordObject(record) && PARSED_RECORDS.has(record),
    config.id + ' must be returned directly by parseGateDocument; hand-built or copied records are rejected.',
  );
  const shapeError = recordShapeError(record, config);
  if (shapeError) {
    diagnostics.push(config.id + ' ' + shapeError);
    return;
  }
  parseGateDocument(serializeGateRecord(record, config), record.sourcePath);
}

function validateQuestionBindings(primary, calendar, closure, diagnostics) {
  const bindings = [
    [primary, closure, 'Q-01'],
    [primary, closure, 'Q-02'],
    [calendar, closure, 'Q-03'],
    [calendar, closure, 'Q-04'],
  ];
  for (const [source, index, id] of bindings) {
    const sourceStatus = statusOf(source, 'Question', id);
    const indexStatus = statusOf(index, 'Question', id);
    addDiagnostic(diagnostics, sourceStatus === 'blocked', id + ' source status must remain blocked.');
    addDiagnostic(diagnostics, indexStatus === 'blocked', id + ' closure status must remain blocked.');
    addDiagnostic(diagnostics, sourceStatus === indexStatus, id + ' closure status is not bound to its source gate.');
  }
}

function validatePrimaryCandidates(primary, diagnostics) {
  for (const [, id] of CONFIGS['primary-data-source-verification'].sections.slice(2)) {
    const section = sectionOf(primary, 'Candidate', id);
    addDiagnostic(diagnostics, section?.fields?.['current-status'] === 'blocked', id + ' candidate status must remain blocked.');
    addDiagnostic(diagnostics, section?.fields?.['conclusion-status'] === 'blocked', id + ' conclusion status must remain blocked.');
  }
}

function validateUnknownBirthTime(calendar, diagnostics) {
  const section = sectionOf(calendar, 'Risk', 'unknown-birth-time');
  addDiagnostic(diagnostics, section?.fields?.['current-status'] === 'blocked', 'unknown-birth-time must remain blocked.');
  addDiagnostic(diagnostics, section?.fields?.['hour-pillar'] === 'unavailable', 'unknown-birth-time hour-pillar must remain unavailable.');
  addDiagnostic(diagnostics, section?.fields?.['candidate-hour'] === 'denied', 'unknown-birth-time candidate-hour must remain denied.');
  addDiagnostic(
    diagnostics,
    section?.fields?.['hour-dependent-conclusion'] === 'denied',
    'unknown-birth-time hour-dependent-conclusion must remain denied.',
  );
}

function validateEvidenceBundleUnchecked(bundle) {
  const records = bundleRecords(bundle);
  const diagnostics = [];
  const byKind = new Map();
  for (const record of records) {
    const kind = record?.kind;
    if (!own(CONFIGS, kind)) {
      diagnostics.push('bundle contains an unknown gate kind.');
      continue;
    }
    if (byKind.has(kind)) {
      diagnostics.push('bundle contains duplicate ' + kind + ' gates.');
      continue;
    }
    byKind.set(kind, record);
  }
  if (records.length !== 3) {
    diagnostics.push('bundle must contain exactly three gates.');
  }

  const primary = byKind.get('primary-data-source-verification');
  const calendar = byKind.get('calendar-source-verification');
  const closure = byKind.get('evidence-closure-index');
  for (const [kind, config] of Object.entries(CONFIGS)) {
    const record = byKind.get(kind);
    if (!record) {
      diagnostics.push('bundle is missing ' + kind + '.');
      continue;
    }
    validateRecordShape(record, config, diagnostics);
  }
  if (!primary || !calendar || !closure) {
    return { ok: false, diagnostics, records };
  }

  addDiagnostic(
    diagnostics,
    linkTarget(closure.document?.['primary-gate-link']) === './2026-07-25-primary-data-source-verification.gate.md',
    'closure primary-gate-link is not bound to the primary gate.',
  );
  addDiagnostic(
    diagnostics,
    linkTarget(closure.document?.['calendar-gate-link']) === './2026-07-25-calendar-source-verification.gate.md',
    'closure calendar-gate-link is not bound to the calendar gate.',
  );
  addDiagnostic(diagnostics, closure.document?.['auto-unblock'] === 'denied', 'closure auto-unblock must remain denied.');
  validateQuestionBindings(primary, calendar, closure, diagnostics);
  validatePrimaryCandidates(primary, diagnostics);
  validateUnknownBirthTime(calendar, diagnostics);

  return { ok: diagnostics.length === 0, diagnostics, records };
}

export function validateEvidenceBundle(bundle) {
  try {
    return validateEvidenceBundleUnchecked(bundle);
  } catch {
    return {
      ok: false,
      diagnostics: ['bundle validation failed closed: untrusted input.'],
      records: [],
    };
  }
}
