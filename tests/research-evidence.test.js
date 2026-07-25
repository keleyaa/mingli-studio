import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  parseGateDocument,
  validateEvidenceBundle,
} from '../scripts/evidence-gate.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const EVIDENCE_DIR = join(ROOT, 'docs/research/evidence');
const PRIMARY = '2026-07-25-primary-data-source-verification.gate.md';
const CALENDAR = '2026-07-25-calendar-source-verification.gate.md';
const CLOSURE = '2026-07-25-evidence-closure-index.gate.md';

function gatePath(file) {
  return join(EVIDENCE_DIR, file);
}

function readGate(file) {
  return readFileSync(gatePath(file), 'utf8');
}

function parseGate(file, text = readGate(file)) {
  return parseGateDocument(text, gatePath(file));
}

function replaceOnce(text, expected, replacement) {
  expect(text).toContain(expected);
  return text.replace(expected, replacement);
}

function removeSection(text, heading) {
  const start = text.indexOf(heading);
  expect(start).toBeGreaterThanOrEqual(0);
  const end = text.indexOf('\n## ', start + heading.length);
  return text.slice(0, start) + (end === -1 ? '' : text.slice(end + 1));
}

function swapSectionHeadings(text, first, second) {
  const marker = '## Swapped section marker';
  return replaceOnce(
    replaceOnce(
      replaceOnce(text, first, marker),
      second,
      first,
    ),
    marker,
    second,
  );
}

function replaceSectionField(text, heading, field, value) {
  const start = text.indexOf(heading);
  expect(start).toBeGreaterThanOrEqual(0);
  const end = text.indexOf('\n## ', start + heading.length);
  const section = text.slice(start, end === -1 ? text.length : end);
  const fieldLine = new RegExp('^- ' + field + ': .+$', 'm');
  expect(section).toMatch(fieldLine);
  const replacement = section.replace(fieldLine, '- ' + field + ': ' + value);
  return text.slice(0, start) + replacement + (end === -1 ? '' : text.slice(end));
}

function parseActualBundle() {
  return [PRIMARY, CALENDAR, CLOSURE].map((file) => parseGate(file));
}

function gateSummary(record) {
  return {
    kind: record.kind,
    id: record.id,
    document: {
      currentStatus: record.document['current-status'],
      productionInput: record.document['production-input'],
      candidateGeneration: record.document['candidate-generation'],
      computationalAlpha: record.document['computational-alpha'],
    },
    sections: record.sections.map((section) =>
      [section.type, section.id, section.fields['current-status']].join(':'),
    ),
  };
}

const springRisk = [
  '## Risk spring-festival',
  '- current-status: blocked',
  '- primary-link: [HKO lunar date](https://data.weather.gov.hk/weatherAPI/opendata/lunardate.php?date=2026-02-17)',
  '- independent-link: unavailable',
  '- frozen-input: gregorian-2026-02-17',
  '- comparison: not-compared',
  '- time-scale: unresolved',
  '- precision: unresolved',
  '- source-owner: hko',
  '- source-chain: hko-lunar-api',
  '- independent-owner: unavailable',
  '- independent-chain: unavailable',
  '- independence: unverified',
  '- next-step: obtain-independent-lunar-output',
].join('\n');

function crossValidatedCalendar(overrides = {}) {
  const input = overrides.input ?? 'gregorian-2026-02-17';
  const primaryUrl = overrides.primaryUrl
    ?? 'https://primary.example.test/lunar?frozen-input=gregorian-2026-02-17';
  const independentUrl = overrides.independentUrl
    ?? 'https://independent.example.test/lunar?frozen-input=gregorian-2026-02-17';
  const independentOwner = overrides.independentOwner ?? 'naoj';
  const independentChain = overrides.independentChain ?? 'naoj-lunar';
  const replacement = [
    '## Risk spring-festival',
    '- current-status: cross-validated',
    '- primary-link: [Primary lunar output](' + primaryUrl + ')',
    '- independent-link: [Independent lunar output](' + independentUrl + ')',
    '- frozen-input: ' + input,
    '- comparison: match',
    '- time-scale: utc-comparable',
    '- precision: comparable',
    '- source-owner: hko',
    '- source-chain: hko-lunar-api',
    '- independent-owner: ' + independentOwner,
    '- independent-chain: ' + independentChain,
    '- independence: verified',
    '- next-step: retain-cross-validation-evidence',
  ].join('\n');
  return replaceOnce(readGate(CALENDAR), springRisk, replacement);
}

function parseAndValidateCalendar(calendarText) {
  return validateEvidenceBundle([
    parseGate(PRIMARY),
    parseGate(CALENDAR, calendarText),
    parseGate(CLOSURE),
  ]);
}

function rejectionOutcome(action) {
  try {
    return action();
  } catch (error) {
    return { ok: false, diagnostics: [error.message] };
  }
}

function blockingDocument(extra = {}) {
  return {
    schema: 'evidence-gate/v1',
    'current-status': 'blocked',
    'verified-on': '2026-07-25',
    'production-input': 'denied',
    'candidate-generation': 'denied',
    'computational-alpha': 'denied',
    ...extra,
  };
}

function blockedSection(type, id, fields = {}) {
  return {
    type,
    id,
    fields: {
      'current-status': 'blocked',
      ...fields,
    },
  };
}

function handcraftedMinimalBundle() {
  return [
    {
      kind: 'primary-data-source-verification',
      id: '2026-07-25-primary-data-source-verification',
      document: blockingDocument(),
      sections: [
        blockedSection('Question', 'Q-01'),
        blockedSection('Question', 'Q-02'),
        ...[
          'iana-tzdb',
          'unicode-unihan',
          'cc-cedict',
          'geonames',
          'china-administrative-division',
        ].map((id) => blockedSection('Candidate', id, { 'conclusion-status': 'blocked' })),
      ],
    },
    {
      kind: 'calendar-source-verification',
      id: '2026-07-25-calendar-source-verification',
      document: blockingDocument(),
      sections: [
        blockedSection('Question', 'Q-03'),
        blockedSection('Question', 'Q-04'),
        blockedSection('Risk', 'unknown-birth-time', {
          'hour-pillar': 'unavailable',
          'candidate-hour': 'denied',
          'hour-dependent-conclusion': 'denied',
        }),
      ],
    },
    {
      kind: 'evidence-closure-index',
      id: '2026-07-25-evidence-closure-index',
      document: blockingDocument({
        'primary-gate-link': '[Primary gate](./2026-07-25-primary-data-source-verification.gate.md)',
        'calendar-gate-link': '[Calendar gate](./2026-07-25-calendar-source-verification.gate.md)',
        'auto-unblock': 'denied',
      }),
      sections: ['Q-01', 'Q-02', 'Q-03', 'Q-04'].map((id) => blockedSection('Question', id)),
    },
  ];
}

describe('evidence gate bundle', () => {
  it('parses the three real gates into a stable structured snapshot', () => {
    const records = parseActualBundle();
    const expectedStructuredSnapshot = [
      {
        kind: 'primary-data-source-verification',
        id: '2026-07-25-primary-data-source-verification',
        document: {
          currentStatus: 'blocked',
          productionInput: 'denied',
          candidateGeneration: 'denied',
          computationalAlpha: 'denied',
        },
        sections: [
          'Question:Q-01:blocked',
          'Question:Q-02:blocked',
          'Candidate:iana-tzdb:blocked',
          'Candidate:unicode-unihan:blocked',
          'Candidate:cc-cedict:blocked',
          'Candidate:geonames:blocked',
          'Candidate:china-administrative-division:blocked',
        ],
      },
      {
        kind: 'calendar-source-verification',
        id: '2026-07-25-calendar-source-verification',
        document: {
          currentStatus: 'blocked',
          productionInput: 'denied',
          candidateGeneration: 'denied',
          computationalAlpha: 'denied',
        },
        sections: [
          'Question:Q-03:blocked',
          'Question:Q-04:blocked',
          'Risk:spring-festival:blocked',
          'Risk:leap-month:blocked',
          'Risk:solar-term-boundary:research-continue',
          'Risk:zi-hour-day-rollover:blocked',
          'Risk:daylight-saving-time:research-continue',
          'Risk:true-solar-time:research-continue',
          'Risk:unknown-birth-time:blocked',
        ],
      },
      {
        kind: 'evidence-closure-index',
        id: '2026-07-25-evidence-closure-index',
        document: {
          currentStatus: 'blocked',
          productionInput: 'denied',
          candidateGeneration: 'denied',
          computationalAlpha: 'denied',
        },
        sections: [
          'Question:Q-01:blocked',
          'Question:Q-02:blocked',
          'Question:Q-03:blocked',
          'Question:Q-04:blocked',
        ],
      },
    ];

    expect(records.map(gateSummary)).toEqual(expectedStructuredSnapshot);

    const result = validateEvidenceBundle(records);
    expect(result).toMatchObject({ ok: true, diagnostics: [] });
    expect(result.records).toHaveLength(3);
  });

  it('deep-freezes parsed records so method and nested-field spoofing cannot bypass validation', () => {
    const records = parseActualBundle();
    const calendar = records.find((record) => record.kind === 'calendar-source-verification');
    const safeSections = [...calendar.sections];

    for (const record of records) {
      expect(Object.isFrozen(record)).toBe(true);
      expect(Object.isFrozen(record.document)).toBe(true);
      expect(Object.isFrozen(record.sections)).toBe(true);
      for (const section of record.sections) {
        expect(Object.isFrozen(section)).toBe(true);
        expect(Object.isFrozen(section.fields)).toBe(true);
      }
    }

    const mutationErrors = [];
    for (const mutation of [
      () => {
        calendar.sections.find = (predicate) => Array.prototype.find.call(safeSections, predicate);
      },
      () => {
        calendar.sections[8].fields['candidate-hour'] = 'allowed';
      },
    ]) {
      try {
        mutation();
      } catch (error) {
        mutationErrors.push(error);
      }
    }

    if (mutationErrors.length > 0) {
      for (const error of mutationErrors) {
        expect(error).toBeInstanceOf(TypeError);
      }
    } else {
      const result = validateEvidenceBundle(records);

      expect(result.ok).toBe(false);
      expect(result.diagnostics).not.toHaveLength(0);
    }
  });

  it('fails closed when a hostile record Proxy throws from its kind getter', () => {
    const hostileRecord = new Proxy({}, {
      get(_, key) {
        if (key === 'kind') {
          throw new Error('getter executed');
        }
        return undefined;
      },
    });

    let result;
    expect(() => {
      result = validateEvidenceBundle([hostileRecord]);
    }).not.toThrow();

    expect(result).toMatchObject({
      ok: false,
      diagnostics: ['bundle validation failed closed: untrusted input.'],
      records: [],
    });
  });

  it('rejects handcrafted plain records because only parsed gate records are authoritative', () => {
    const result = validateEvidenceBundle(handcraftedMinimalBundle());

    expect(result.ok).toBe(false);
    expect(result.diagnostics).not.toHaveLength(0);
    expect(result.diagnostics.join('\n')).toMatch(/parseGateDocument|parsed|authoritative|trusted/i);
  });

  it('keeps a parsed record mutation from entering invalid cross-validation state', () => {
    const records = parseActualBundle();
    const calendar = records.find((record) => record.kind === 'calendar-source-verification');
    const springFestival = calendar.sections.find((section) => section.id === 'spring-festival');
    let mutationError;
    try {
      springFestival.fields['current-status'] = 'cross-validated';
    } catch (error) {
      mutationError = error;
    }

    if (mutationError) {
      expect(mutationError).toBeInstanceOf(TypeError);
    } else {
      const result = validateEvidenceBundle(records);

      expect(result.ok).toBe(false);
      expect(result.diagnostics).not.toHaveLength(0);
      expect(result.diagnostics.join('\n')).toMatch(/calendar|cross-validation|independent-link|canonical/i);
    }
  });

  it('does not let the closure index route Q-03 to a different status', () => {
    const records = JSON.parse(JSON.stringify(parseActualBundle()));
    const closure = records.find((record) => record.kind === 'evidence-closure-index');
    const question = closure.sections.find((section) => section.id === 'Q-03');
    question.fields['current-status'] = 'research-continue';

    const result = validateEvidenceBundle(records);

    expect(result).toMatchObject({
      ok: false,
      diagnostics: ['bundle validation failed closed: untrusted input.'],
      records: [],
    });
  });
});

describe('strict syntax and structure rejection', () => {
  const fence = String.fromCharCode(96).repeat(3);
  const inlineCode = String.fromCharCode(96);
  const cases = [
    {
      name: 'raw HTML',
      file: PRIMARY,
      text: (text) => text + '\n<section>hidden status</section>',
      message: /HTML|forbidden|unexpected/i,
    },
    {
      name: 'HTML entity',
      file: PRIMARY,
      text: (text) => text.replace('source-owner: iana', 'source-owner: iana&amp;'),
      message: /entity|forbidden/i,
    },
    {
      name: 'emphasis',
      file: PRIMARY,
      text: (text) => text.replace('current-status: blocked', 'current-status: **blocked**'),
      message: /emphasis|forbidden/i,
    },
    {
      name: 'HTML tag',
      file: PRIMARY,
      text: (text) => text + '\n<span>blocked</span>',
      message: /HTML|forbidden|unexpected/i,
    },
    {
      name: 'fenced code',
      file: PRIMARY,
      text: (text) => text + '\n' + fence + '\n- auto-unblock: allowed\n' + fence,
      message: /code|forbidden/i,
    },
    {
      name: 'inline code',
      file: PRIMARY,
      text: (text) => text + '\n' + inlineCode + 'current-status: allowed' + inlineCode,
      message: /code|forbidden/i,
    },
    {
      name: 'indented code',
      file: PRIMARY,
      text: (text) => text + '\n    - current-status: allowed',
      message: /indentation|forbidden/i,
    },
    {
      name: 'blockquote',
      file: PRIMARY,
      text: (text) => text + '\n> - current-status: allowed',
      message: /blockquote|forbidden/i,
    },
    {
      name: 'table',
      file: PRIMARY,
      text: (text) => text + '\n| current-status | allowed |',
      message: /table|forbidden/i,
    },
    {
      name: 'image',
      file: PRIMARY,
      text: (text) => text + '\n![hidden status](https://example.test/status.png)',
      message: /image|forbidden/i,
    },
    {
      name: 'control character',
      file: PRIMARY,
      text: (text) => text + '\u0007',
      message: /control|forbidden/i,
    },
    {
      name: 'bidirectional control',
      file: PRIMARY,
      text: (text) => text + '\u202e',
      message: /bidirectional|control|forbidden/i,
    },
    {
      name: 'HTML comment',
      file: PRIMARY,
      text: (text) => text + '\n<!-- current-status: allowed -->',
      message: /comment|HTML|forbidden/i,
    },
    {
      name: 'details container',
      file: PRIMARY,
      text: (text) => text + '\n<details>blocked</details>',
      message: /details|HTML|forbidden/i,
    },
    {
      name: 'historical section',
      file: PRIMARY,
      text: (text) => text + '\n## Historical archive\n- current-status: blocked',
      message: /section|unexpected|unknown/i,
    },
    {
      name: 'duplicate field',
      file: PRIMARY,
      text: (text) => text.replace('source-owner: iana', 'source-owner: iana\n- source-owner: iana'),
      message: /duplicate|order/i,
    },
    {
      name: 'unknown field',
      file: PRIMARY,
      text: (text) => text.replace('source-owner: iana', 'source-owner: iana\n- status-note: blocked'),
      message: /unknown|unexpected|order/i,
    },
    {
      name: 'out-of-order Document field',
      file: PRIMARY,
      text: (text) => replaceOnce(
        text,
        '- current-status: blocked\n- verified-on: 2026-07-25',
        '- verified-on: 2026-07-25\n- current-status: blocked',
      ),
      message: /order|Document/i,
    },
    {
      name: 'missing Document section',
      file: PRIMARY,
      text: (text) => replaceOnce(text, '## Document\n', ''),
      message: /Document|before a section/i,
    },
    {
      name: 'missing Document schema field',
      file: PRIMARY,
      text: (text) => replaceOnce(text, '- schema: evidence-gate/v1\n', ''),
      message: /Document|missing|field/i,
    },
    {
      name: 'duplicate Document schema field',
      file: PRIMARY,
      text: (text) => replaceOnce(
        text,
        '- schema: evidence-gate/v1',
        '- schema: evidence-gate/v1\n- schema: evidence-gate/v1',
      ),
      message: /duplicate|schema|field/i,
    },
    {
      name: 'duplicate Document section',
      file: PRIMARY,
      text: (text) => text + '\n## Document',
      message: /duplicate|Document/i,
    },
    {
      name: 'unknown Document kind',
      file: PRIMARY,
      text: (text) => text.replace(
        'kind: primary-data-source-verification',
        'kind: unsupported-evidence-gate',
      ),
      message: /kind|unknown/i,
    },
    {
      name: 'wrong Document id',
      file: PRIMARY,
      text: (text) => text.replace(
        'id: 2026-07-25-primary-data-source-verification',
        'id: 2026-07-25-wrong-id',
      ),
      message: /id|value/i,
    },
    {
      name: 'duplicate Question',
      file: PRIMARY,
      text: (text) => text + '\n## Question Q-01\n- current-status: blocked',
      message: /duplicate|Question/i,
    },
    {
      name: 'unknown section',
      file: PRIMARY,
      text: (text) => text + '\n## Question Q-99\n- current-status: blocked',
      message: /section|unknown|Question/i,
    },
    {
      name: 'missing candidate section',
      file: PRIMARY,
      text: (text) => removeSection(text, '## Candidate iana-tzdb'),
      message: /section|missing|unknown/i,
    },
    {
      name: 'out-of-order candidate section',
      file: PRIMARY,
      text: (text) => swapSectionHeadings(
        text,
        '## Candidate iana-tzdb',
        '## Candidate unicode-unihan',
      ),
      message: /section|order|Candidate/i,
    },
    {
      name: 'missing risk section',
      file: CALENDAR,
      text: (text) => removeSection(text, '## Risk spring-festival'),
      message: /section|missing|unknown/i,
    },
    {
      name: 'out-of-order risk section',
      file: CALENDAR,
      text: (text) => swapSectionHeadings(
        text,
        '## Risk spring-festival',
        '## Risk leap-month',
      ),
      message: /section|order|Risk/i,
    },
    {
      name: 'double-negation free prose',
      file: CLOSURE,
      text: (text) => text + '\nnot not allowed',
      message: /syntax|unexpected|free/i,
    },
    {
      name: 'non-canonical source URL',
      file: PRIMARY,
      text: (text) => text.replace(
        'https://data.iana.org/time-zones/releases/',
        'https://data.iana.org/time-zones/../time-zones/releases/',
      ),
      message: /canonical|URL/i,
    },
    {
      name: 'Q routed into the wrong gate',
      file: PRIMARY,
      text: (text) => text.replace('## Question Q-01', '## Question Q-03'),
      message: /section|Question|missing/i,
    },
  ];

  it.each(cases)('rejects $name with a file and line diagnostic', ({ file, text, message }) => {
    const sourcePath = gatePath(file);
    const malformed = text(readGate(file));

    expect(() => parseGateDocument(malformed, sourcePath)).toThrow(message);
    expect(() => parseGateDocument(malformed, sourcePath)).toThrow(
      new RegExp(sourcePath.replace(/[.*+?^$()|[\]\\]/g, '\\$&') + ':\\d+'),
    );
  });
});

describe('blocking value invariants', () => {
  const primaryQuestions = ['Q-01', 'Q-02'];
  const primaryCandidates = [
    'iana-tzdb',
    'unicode-unihan',
    'cc-cedict',
    'geonames',
    'china-administrative-division',
  ];
  const candidateStatusMutations = [
    ['current-status', 'research-continue'],
    ['license-status', 'complete'],
    ['reproducibility-status', 'complete'],
    ['independence-status', 'verified'],
    ['allowed-use', 'production'],
    ['conclusion-status', 'allowed'],
  ];
  const cases = [
    ...primaryQuestions.map((id) => ({
      name: 'primary Question ' + id + ' current-status',
      file: PRIMARY,
      text: (text) => replaceSectionField(
        text,
        '## Question ' + id,
        'current-status',
        'research-continue',
      ),
    })),
    ...primaryCandidates.flatMap((id) =>
      candidateStatusMutations.map(([field, value]) => ({
        name: 'primary Candidate ' + id + ' ' + field,
        file: PRIMARY,
        text: (text) => replaceSectionField(text, '## Candidate ' + id, field, value),
      }))),
    ...[
      ['computational-alpha', 'allowed'],
      ['auto-unblock', 'allowed'],
    ].map(([field, value]) => ({
      name: 'closure ' + field,
      file: CLOSURE,
      text: (text) => replaceSectionField(text, '## Document', field, value),
    })),
  ];

  it.each(cases)('rejects a one-value mutation of $name', ({ file, text }) => {
    expect(() => parseGate(file, text(readGate(file)))).toThrow();
  });
});

describe('cross-validation bindings', () => {
  it('accepts a fully bound, independently cross-validated risk record', () => {
    const record = parseGate(CALENDAR, crossValidatedCalendar());
    const risk = record.sections.find((section) => section.id === 'spring-festival');

    expect(risk.fields['current-status']).toBe('cross-validated');
  });

  it('rejects mirror-hko owner and chain despite distinct frozen canonical URLs', () => {
    const result = rejectionOutcome(() => parseAndValidateCalendar(crossValidatedCalendar({
      primaryUrl: 'https://hko.example.test/lunar?frozen-input=gregorian-2026-02-17',
      independentUrl: 'https://mirror-hko.example.test/lunar?frozen-input=gregorian-2026-02-17',
      independentOwner: 'mirror-hko',
      independentChain: 'mirror-hko-lunar-api',
    })));

    expect(result.ok).toBe(false);
    expect(result.diagnostics.join('\n')).toMatch(/mirror/i);
  });

  const mirrorTokenCases = [
    {
      name: 'bare mirror owner',
      overrides: { independentOwner: 'mirror' },
    },
    {
      name: 'mirror-prefixed owner',
      overrides: { independentOwner: 'mirror-hko' },
    },
    {
      name: 'mirror-suffixed owner',
      overrides: { independentOwner: 'hko-mirror' },
    },
    {
      name: 'bare mirror chain',
      overrides: { independentChain: 'mirror' },
    },
    {
      name: 'mirror-prefixed chain',
      overrides: { independentChain: 'mirror-hko-lunar-api' },
    },
    {
      name: 'mirror-suffixed chain',
      overrides: { independentChain: 'hko-lunar-api-mirror' },
    },
  ];

  it.each(mirrorTokenCases)('rejects $name', ({ overrides }) => {
    const result = rejectionOutcome(() => parseAndValidateCalendar(
      crossValidatedCalendar(overrides),
    ));

    expect(result.ok).toBe(false);
    expect(result.diagnostics.join('\n')).toMatch(/mirror/i);
  });

  const cases = [
    {
      name: 'the same source and independent chain',
      overrides: { independentChain: 'hko-lunar-api' },
      message: /chain|independent/i,
    },
    {
      name: 'a different frozen input in the independent URL',
      overrides: {
        independentUrl: 'https://independent.example.test/lunar?frozen-input=gregorian-2026-02-18',
      },
      message: /frozen-input|binding/i,
    },
    {
      name: 'the same normalized URL on both sides',
      overrides: {
        independentUrl: 'https://primary.example.test/lunar?frozen-input=gregorian-2026-02-17',
      },
      message: /different|URL|independent/i,
    },
  ];

  it.each(cases)('rejects $name while claiming cross-validation', ({ overrides, message }) => {
    expect(() => parseGate(CALENDAR, crossValidatedCalendar(overrides))).toThrow(message);
  });
});
