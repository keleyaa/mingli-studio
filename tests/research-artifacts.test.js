import { readFile } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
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
const CALENDAR_GOLDEN_CASES_PATH = 'research/calendar-golden-cases.json';
const CALENDAR_CASE_STATUSES = ['cross-validated', 'blocked'];
const CALENDAR_MAX_VERIFIED_DATE = '2026-07-24';
const CALENDAR_REQUIRED_COVERAGE = [
  '春节',
  '闰月',
  '节气交界',
  '子初换日',
  '夏令时',
  '真太阳时',
  '未知出生时间',
];
const CALENDAR_DST_TIME_ZONE = 'Asia/Shanghai';
const CALENDAR_DST_TZDB_VERSION = '2026c';
const CALENDAR_FROZEN_DST_TRANSITIONS = [
  ['1986-05-04', 'spring', 'spring-forward', 28800, '03:00:00', 32400],
  ['1986-09-14', 'autumn', 'autumn-backward', 32400, '01:00:00', 28800],
  ['1987-04-12', 'spring', 'spring-forward', 28800, '03:00:00', 32400],
  ['1987-09-13', 'autumn', 'autumn-backward', 32400, '01:00:00', 28800],
  ['1988-04-17', 'spring', 'spring-forward', 28800, '03:00:00', 32400],
  ['1988-09-11', 'autumn', 'autumn-backward', 32400, '01:00:00', 28800],
  ['1989-04-16', 'spring', 'spring-forward', 28800, '03:00:00', 32400],
  ['1989-09-17', 'autumn', 'autumn-backward', 32400, '01:00:00', 28800],
  ['1990-04-15', 'spring', 'spring-forward', 28800, '03:00:00', 32400],
  ['1990-09-16', 'autumn', 'autumn-backward', 32400, '01:00:00', 28800],
  ['1991-04-14', 'spring', 'spring-forward', 28800, '03:00:00', 32400],
  ['1991-09-15', 'autumn', 'autumn-backward', 32400, '01:00:00', 28800],
].map(([civilDate, season, transitionDirection, beforeOffsetSeconds, afterTime, afterOffsetSeconds]) => ({
  year: Number(civilDate.slice(0, 4)),
  season,
  transitionDirection,
  transitionLocalBoundary: `${civilDate}T02:00:00`,
  before: {
    localDateTime: `${civilDate}T01:59:59`,
    utcOffsetSeconds: beforeOffsetSeconds,
  },
  after: {
    localDateTime: `${civilDate}T${afterTime}`,
    utcOffsetSeconds: afterOffsetSeconds,
  },
}));
const CALENDAR_TRUE_SOLAR_FROZEN_CONTEXT = {
  timeZone: 'Asia/Shanghai',
  tzdbVersion: '2026c',
  coordinateReferenceSystem: 'WGS 84 declared synthetic test input',
  calculationModel: 'not-yet-frozen',
};
const CALENDAR_TRUE_SOLAR_REQUIRED_PROBES = [
  {
    ...CALENDAR_TRUE_SOLAR_FROZEN_CONTEXT,
    longitudeDegreesEast: 120,
    longitudeCoverage: 'standard-meridian-control',
    equationOfTimeExtremeProbe: 'none-control',
    civilDateTime: '2024-06-21T12:00:00',
  },
  {
    ...CALENDAR_TRUE_SOLAR_FROZEN_CONTEXT,
    longitudeDegreesEast: 73.5,
    longitudeCoverage: 'western-china-mainland',
    equationOfTimeExtremeProbe: 'february-negative-extreme',
    civilDateTime: '2024-02-11T12:00:00',
  },
  {
    ...CALENDAR_TRUE_SOLAR_FROZEN_CONTEXT,
    longitudeDegreesEast: 134.8,
    longitudeCoverage: 'eastern-china-mainland',
    equationOfTimeExtremeProbe: 'november-positive-extreme',
    civilDateTime: '2024-11-03T12:00:00',
  },
];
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
const LEGACY_DEPENDENCY_AUDIT = {
  'lunar-javascript': [
    'src/domain/bazi/pillars.js:1',
    'src/domain/bazi/fortune.js:1',
    'src/domain/profile.js:1',
    'src/lib/format.js:1',
  ],
  cnchar: [
    'scripts/rebuild-data.cjs:16',
    'scripts/rebuild-strokes.cjs:6',
  ],
  'cnchar-info': ['scripts/rebuild-data.cjs:18-21'],
  'cnchar-radical': ['scripts/rebuild-data.cjs:19-22'],
  'cnchar-trad': [
    'scripts/rebuild-data.cjs:17-20',
    'scripts/rebuild-strokes.cjs:7-8',
  ],
};
const DEPENDENCY_AUDIT_FIELDS = [
  '当前职责与可观察输出',
  '依赖入口',
  '来源或许可证未知',
  '为何不得直接继承',
  '可保留的测试或差分样例',
  '风险等级',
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
const ADR_DECISION_CONTRACTS = [
  {
    id: 'ADR-0001-D01',
    terms: ['成人', '正式中文姓名', '单字姓氏', '中国大陆'],
  },
  {
    id: 'ADR-0001-D02',
    terms: ['时间未知', '三柱', '禁用所有依赖时柱'],
  },
  {
    id: 'ADR-0001-D03',
    terms: ['本地优先', '敏感数据不得离开设备', '无账号', '运行时 AI'],
  },
  {
    id: 'ADR-0001-D04',
    terms: ['传统解释层', '独立取证', '独立启用', '不透明综合吉凶分', '公开各维度原始结果'],
  },
  {
    id: 'ADR-0001-D05',
    terms: ['规则版本', '数据版本', '证据 ID', '来源不明', '不得进入候选生成'],
  },
  {
    id: 'ADR-0001-D06',
    terms: ['新核心不得通过 facade 或兼容导入依赖 legacy 领域模块'],
  },
];
const TITLE_PATTERN = /^#[ \t]+\S[^\r\n]*$/m;
const EVIDENCE_LEVEL_PATTERN = /^证据等级：[ \t]*\S[^\r\n]*$/m;

async function read(path) {
  return readFile(new URL(`../${path}`, import.meta.url), 'utf8');
}

async function readCalendarGoldenCases(path = CALENDAR_GOLDEN_CASES_PATH) {
  return JSON.parse(await read(path));
}

function dependencyAuditSection(audit, dependency) {
  const heading = `### \`${dependency}\``;
  const start = audit.indexOf(heading);
  if (start === -1) return '';
  const remainder = audit.slice(start + heading.length);
  const end = remainder.search(/\n#{2,3} /);
  return end === -1 ? remainder : remainder.slice(0, end);
}

function topLevelMarkdownSection(markdown, title) {
  const lines = markdown.split(/\r?\n/);
  const escapedTitle = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const headingPattern = new RegExp(`^##[ \\t]+${escapedTitle}[ \\t]*$`);
  const start = lines.findIndex((line) => headingPattern.test(line));
  if (start === -1) return '';
  const relativeEnd = lines.slice(start + 1).findIndex((line) => /^##[ \t]+/.test(line));
  const end = relativeEnd === -1 ? lines.length : start + 1 + relativeEnd;
  return lines.slice(start + 1, end).join('\n');
}

function adrDecisionBlock(decisions, id) {
  const lines = decisions.split(/\r?\n/);
  const headingPattern = new RegExp(`^###[ \\t]+${id}(?:[ \\t]+.*)?[ \\t]*$`);
  const start = lines.findIndex((line) => headingPattern.test(line));
  if (start === -1) return '';
  const relativeEnd = lines.slice(start + 1).findIndex((line) => /^#{2,3}[ \t]+/.test(line));
  const end = relativeEnd === -1 ? lines.length : start + 1 + relativeEnd;
  return lines.slice(start, end).join('\n');
}

function adrDecisionTitleIds(decisions) {
  return decisions
    .split(/\r?\n/)
    .map((line) => line.match(/^###[ \t]+(ADR-0001-D\d{2})(?:[ \t]+.*)?[ \t]*$/)?.[1])
    .filter(Boolean);
}

function adrDecisionContractViolations(markdown) {
  const violations = [];
  const decisions = topLevelMarkdownSection(markdown, '决定');
  const ids = adrDecisionTitleIds(decisions);

  if (!decisions) violations.push('missing exact ## 决定 section');

  if (ids.length !== ADR_DECISION_CONTRACTS.length) {
    violations.push(`expected ${ADR_DECISION_CONTRACTS.length} decision IDs, found ${ids.length}`);
  }
  if (new Set(ids).size !== ids.length) {
    violations.push('decision IDs must be unique');
  }

  for (const { id, terms } of ADR_DECISION_CONTRACTS) {
    const block = adrDecisionBlock(decisions, id);
    if (!block) {
      violations.push(`${id}: missing decision block`);
      continue;
    }
    for (const term of terms) {
      if (!block.includes(term)) violations.push(`${id}: missing ${term}`);
    }
  }

  return violations;
}

function adrDecisionFixture({
  d01Heading = 'ADR-0001-D01',
  d01TermsLocation = 'own',
  duplicateD01 = false,
} = {}) {
  const [d01, ...otherContracts] = ADR_DECISION_CONTRACTS;
  const d01Terms = d01.terms.join('；');
  const d01Block = [`### ${d01Heading} 决定`];
  const otherBlocks = otherContracts.map(({ id, terms }) => [
    `### ${id} 决定`,
    terms.join('；'),
  ].join('\n'));

  if (d01TermsLocation === 'own') d01Block.push(d01Terms);

  const decisionBlocks = d01TermsLocation === 'next-top'
    ? [...otherBlocks, d01Block.join('\n')]
    : [d01Block.join('\n'), ...otherBlocks];

  if (d01TermsLocation === 'next-third') {
    decisionBlocks.splice(1, 0, ['### 相邻三级标题', d01Terms].join('\n'));
  }

  if (duplicateD01) {
    decisionBlocks.splice(1, 0, [`### ${d01.id} 重复决定`, d01Terms].join('\n'));
  }

  const trailingSections = d01TermsLocation === 'next-top'
    ? ['## 后果', d01Terms]
    : [];

  return [
    '# ADR fixture',
    '## 决定',
    ...decisionBlocks,
    ...trailingSections,
  ].join('\n\n');
}

const ADR_DECISION_BOUNDARY_CASES = [
  {
    name: 'rejects an ASCII suffix after D01',
    fixture: () => adrDecisionFixture({ d01Heading: 'ADR-0001-D01X' }),
    expectedViolations: [
      'expected 6 decision IDs, found 5',
      'ADR-0001-D01: missing decision block',
    ],
  },
  {
    name: 'rejects a numeric suffix after D01',
    fixture: () => adrDecisionFixture({ d01Heading: 'ADR-0001-D010' }),
    expectedViolations: [
      'expected 6 decision IDs, found 5',
      'ADR-0001-D01: missing decision block',
    ],
  },
  {
    name: 'rejects a full-width colon after D01',
    fixture: () => adrDecisionFixture({ d01Heading: 'ADR-0001-D01：标题' }),
    expectedViolations: [
      'expected 6 decision IDs, found 5',
      'ADR-0001-D01: missing decision block',
    ],
  },
  {
    name: 'rejects Chinese text directly appended to D01',
    fixture: () => adrDecisionFixture({ d01Heading: 'ADR-0001-D01标题' }),
    expectedViolations: [
      'expected 6 decision IDs, found 5',
      'ADR-0001-D01: missing decision block',
    ],
  },
  {
    name: 'rejects duplicate exact D01 headings',
    fixture: () => adrDecisionFixture({ duplicateD01: true }),
    expectedViolations: [
      'expected 6 decision IDs, found 7',
      'decision IDs must be unique',
    ],
  },
  {
    name: 'does not absorb D01 constraints after the next third-level heading',
    fixture: () => adrDecisionFixture({ d01TermsLocation: 'next-third' }),
    expectedViolations: [
      'ADR-0001-D01: missing 成人',
      'ADR-0001-D01: missing 正式中文姓名',
      'ADR-0001-D01: missing 单字姓氏',
      'ADR-0001-D01: missing 中国大陆',
    ],
  },
  {
    name: 'does not absorb D01 constraints after the next top-level heading',
    fixture: () => adrDecisionFixture({ d01TermsLocation: 'next-top' }),
    expectedViolations: [
      'ADR-0001-D01: missing 成人',
      'ADR-0001-D01: missing 正式中文姓名',
      'ADR-0001-D01: missing 单字姓氏',
      'ADR-0001-D01: missing 中国大陆',
    ],
  },
];

const RESEARCH_SOURCE_CATALOG_HEADERS = [
  '来源类别', '来源名称', '来源拥有方', '版本或日期', '直接 URL',
  '证据等级', '许可证/使用条件', '候选用途', '状态',
];
const RESEARCH_SOURCE_CATEGORIES = ['历法', '时区', '行政区', '经纬度', '汉字', '拼音', '笔画', '字义', '传统规则'];
const RESEARCH_LEDGER_HEADERS = [
  '资产/依赖', '来源拥有方', '版本或日期', '直接 URL', '证据等级',
  '许可证/使用条件', '血缘结论', '处置', '状态',
];
const RESEARCH_REQUIRED_LEDGER_ASSETS = ['lunar-javascript', 'cnchar', '当前字库', '当前经纬度数据'];
const RESEARCH_IMPLEMENTATION_CANDIDATES = ['lunar-javascript', 'cnchar'];
const RESEARCH_BLOCKED_ASSETS = ['当前字库', '当前经纬度数据'];
const RESEARCH_QUESTION_CONTRACTS = [
  { id: 'Q-01', title: '当前字库、笔画、字义、五行与拼音链路' },
  { id: 'Q-02', title: '行政区与经纬度' },
  { id: 'Q-03', title: '历法边界与传统规则文本' },
  { id: 'Q-04', title: '历法与时间 golden case 的独立输出与安全降级' },
  { id: 'Q-05', title: '传统文本与规则取证' },
  { id: 'Q-06', title: '同类产品公开声明与隐私证据限制' },
];
const RESEARCH_QUESTION_FIELDS = [
  '直接证据', '版本或日期', '缺口', '替代获取路径', '验证方法', '关闭条件',
];
const BLOCKED_CLOSE_DECISION_LINE = '- 关闭判定：不得关闭。';
const TRADITIONAL_RULE_MODULES = ['子平八字', '五格', '三才', '生肖', '神煞', '大运', '流年'];
const TRADITIONAL_RULE_HEADERS = [
  '模块', '来源候选/缺口', '直接 URL', '版本/位置', '流派', '所需证据等级',
  '证据边界', '与姓名选择的关系', '生产状态', '争议', 'Alpha 决定', '产品显示约束',
];
const TRADITIONAL_STRUCTURED_RULE_HEADERS = [...TRADITIONAL_RULE_HEADERS];
const TRADITIONAL_EVIDENCE_BOUNDARIES = new Map(TRADITIONAL_RULE_MODULES.map((module) => [
  module,
  module === '生肖' ? '无可核验来源，不证明规则' : '仅书目/影像入口，不证明规则',
]));
const TRADITIONAL_SOURCE_DESCRIPTIONS = new Map([
  ['子平八字', '国立国会图书馆《三命通會12卷》书目与早稻田《窮通宝鑑欄江綱》影像入口；具体规则、页码和版本对读仍有缺口'],
  ['五格', '国立国会图书馆有熊崎健翁 1929 年《姓名の神秘：運命判斷》书目线索；未核读正文，五格公式、笔画口径及中文传播链有缺口'],
  ['三才', '与五格共用的熊崎式书目线索不能证明三才定义、表格或与五格的独立关系；规则级来源缺口'],
  ['生肖', '未取得可引用的“生肖—姓名用字”规则文本、固定版本、流派和规则级位置，存在明确来源缺口'],
  ['神煞', '《三命通会》书目只能作为后续定位线索；本轮未核读神煞原文、页码和计算前提，规则级来源有缺口'],
  ['大运', '国立国会图书馆《淵海子平》版本书目可作文本定位线索；顺逆、起运、历法和时刻精度规则尚未定位'],
  ['流年', '《三命通会》与《渊海子平》书目仅为后续检索线索；逐年规则、与大运交互及规则位置均有缺口'],
]);
const TRADITIONAL_RULE_ALLOWED_STATUS = new Map([
  ['子平八字', '研究候选'],
  ['五格', '阻塞'],
  ['三才', '阻塞'],
  ['生肖', '阻塞'],
  ['神煞', '阻塞'],
  ['大运', '阻塞'],
  ['流年', '阻塞'],
]);
const TRADITIONAL_VERIFIED_SOURCE_URLS = {
  sanming: 'https://ndlsearch.ndl.go.jp/books/R100000002-I000007566935',
  yuanhai: 'https://ndlsearch.ndl.go.jp/books/R100000136-I1970304959960398639',
  kumasaki: 'https://ndlsearch.ndl.go.jp/books/R100000002-I000000791028',
  qiongtong: 'https://www.wul.waseda.ac.jp/kotenseki/html/bunko19/bunko19_f0111/',
};
const TRADITIONAL_VERSION_CONTRACTS = new Map([
  ['子平八字', 'NDLBibID 000007566935，1735，12 册；早稻田文庫19 F0111 为另一版本线索'],
  ['五格', 'NDLBibID 000000791028，實業之日本社，1929-06；未取得可引用规则位置'],
  ['三才', '同一书目记录，不是第二条独立证据；正文和规则位置未核读'],
  ['生肖', '未定位版本或位置'],
  ['神煞', 'NDLBibID 000007566935；仅书目元数据，未定位具体卷页'],
  ['大运', '《新刊合併官板音義評註淵海子平》5 卷，千頃堂書局，[19--]；无可引用规则页'],
  ['流年', '仅书目层核验；没有冻结卷页、公式或版本对读'],
]);
const TRADITIONAL_ROW_URL_SET_CONTRACTS = new Map([
  ['子平八字', [
    [TRADITIONAL_VERIFIED_SOURCE_URLS.sanming],
    [TRADITIONAL_VERIFIED_SOURCE_URLS.qiongtong],
  ]],
  ['五格', [[TRADITIONAL_VERIFIED_SOURCE_URLS.kumasaki]]],
  ['三才', [[TRADITIONAL_VERIFIED_SOURCE_URLS.kumasaki]]],
  ['生肖', [[]]],
  ['神煞', [[TRADITIONAL_VERIFIED_SOURCE_URLS.sanming]]],
  ['大运', [[TRADITIONAL_VERIFIED_SOURCE_URLS.yuanhai]]],
  ['流年', [[TRADITIONAL_VERIFIED_SOURCE_URLS.sanming]]],
]);
const Q05_DIRECT_EVIDENCE_CONTRACT = '传统模块矩阵 `docs/research/traditional-rule-matrix.md`；国立国会图书馆《三命通會12卷》书目 https://ndlsearch.ndl.go.jp/books/R100000002-I000007566935 、《新刊合併官板音義評註淵海子平》书目 https://ndlsearch.ndl.go.jp/books/R100000136-I1970304959960398639 、熊崎健翁《姓名の神秘：運命判斷》书目 https://ndlsearch.ndl.go.jp/books/R100000002-I000000791028 ；早稻田大学《窮通宝鑑欄江綱》馆藏与影像入口 https://www.wul.waseda.ac.jp/kotenseki/html/bunko19/bunko19_f0111/ 。';
const Q05_VERSION_CONTRACT = '上述直接页面于 2026-07-25 核验；NDL 的《三命通會12卷》记录为 1735、12 册，《淵海子平》候选记录年代为 `[19--]`，《姓名の神秘：運命判斷》记录为 1929-06；早稻田页面馆藏号为“文庫19 F0111”且出版地、出版者不明。中文维基文库 API 同日两次 SSL 连接超时，未取得页面修订 ID。';
const Q05_CLOSE_CONTRACT = '每个拟启用模块都逐条具备固定文本版本、规则级位置、可复查引文、流派与前提、可执行公式、版本差异、争议、许可/展示边界、规则级冻结黄金样例和独立测试；黄金样例还须与正例、反例和边界测试分别登记，模块可以单独关闭和撤回。未满足前，子平八字最多保持研究候选，其他模块保持阻塞，Alpha 全部不启用。';
const TRADITIONAL_MODULE_SOURCE_CONTRACTS = new Map([
  ['子平八字', {
    allowedSources: [
      { url: TRADITIONAL_VERIFIED_SOURCE_URLS.sanming },
      { url: TRADITIONAL_VERIFIED_SOURCE_URLS.qiongtong },
    ],
  }],
  ['五格', {
    allowedSources: [
      { url: TRADITIONAL_VERIFIED_SOURCE_URLS.kumasaki },
    ],
  }],
  ['三才', {
    allowedSources: [
      { url: TRADITIONAL_VERIFIED_SOURCE_URLS.kumasaki },
    ],
  }],
  ['生肖', {
    explicitGap: '缺口：尚无可核验直接 URL',
  }],
  ['神煞', {
    allowedSources: [
      { url: TRADITIONAL_VERIFIED_SOURCE_URLS.sanming },
    ],
  }],
  ['大运', {
    allowedSources: [
      { url: TRADITIONAL_VERIFIED_SOURCE_URLS.yuanhai },
    ],
  }],
  ['流年', {
    allowedSources: [
      { url: TRADITIONAL_VERIFIED_SOURCE_URLS.sanming },
    ],
  }],
]);
const TRADITIONAL_REQUIRED_EVIDENCE_PATTERNS = [
  /(固定版本|版本明确|可引用版本)/,
  /规则级/,
  /(前提|适用条件)/,
  /(公式|算法|逐条规则|可执行.{0,8}规则)/,
  /(争议|差异|冲突|口径)/,
  /许可/,
  /测试/,
];
const TRADITIONAL_OVERSTATEMENT_PATTERN = /(已证明.{0,24}(公式|规则).{0,12}(正确)?|无需更多证据|生产可用|已确认|缺口.{0,8}(已关闭|已解决|不存在|已消除)|(?:没有|不存在|不再有|已经没有|已无).{0,8}缺口)/;
const TRADITIONAL_PRODUCT_BOUNDARIES = [
  '传统解释是文化解释。',
  '每个模块独立取证、独立关闭。',
  '不得输出不透明综合吉凶分。',
  '不得作确定性改命或科学预测承诺。',
  'Alpha 当前不得启用任何未关闭规则。',
  '子平八字的“研究候选”不等于生产规则。',
  '成人改名与新生儿场景不得混用。',
];
const TRADITIONAL_GOLDEN_CASE_REQUIREMENT = '每条拟启用规则还必须建立规则级冻结黄金样例；黄金样例不能由正例、反例、边界测试或独立测试替代。';
const COMPETITOR_AUDIT_HEADERS = [
  '产品/页面', '直接 URL', '访问日期', '可观察流程', '公开来源/声明', '隐私观察',
  '可解释性', '可借鉴边界', '禁止复制内容', '证据状态',
];
const COMPETITOR_AUDIT_STATUSES = ['已核验公开页', '入口候选（未核验）'];
const COMPETITOR_VERIFIED_PAGE_CONTRACTS = [
  {
    productPage: '起名网/姓名大全与测名入口',
    url: 'https://www.yw11.com/ceming/',
  },
  {
    productPage: '美名腾/智能起名官网首页',
    url: 'https://www.meimingteng.com/',
  },
  {
    productPage: '卜易居/姓名测试入口',
    url: 'https://xm.buyiju.com/',
  },
];
const Q06_DIRECT_EVIDENCE_CONTRACT = '同类产品审计 `docs/research/competitor-audit.md`；起名网姓名测试公开页 https://www.yw11.com/ceming/ 、美名腾公开首页 https://www.meimingteng.com/ 、卜易居姓名测试公开页 https://xm.buyiju.com/ ，三处均只按公开可见页面记录。';
const Q06_CLOSE_CONTRACT = '产品流程层面的审计只有在相应第一方页面、访问日期、可见事实和隐私/声明边界均可复查时才可关闭；无法观察的后台事实必须永久标作未知。即使此问题关闭，同类产品仍只用于界面与风险提示借鉴，永远不得作为传统规则、评分、字库或准确性真值来源。';
const COMPETITOR_AUDIT_BOUNDARIES = [
  '不得复制评分。',
  '不得复制字库。',
  '不得复制文案。',
  '不爬取。',
  '不批量采集。',
  '不把商业结论作规则真值。',
];
const COMPETITOR_MAX_VISIT_DATE = '2026-07-25';

function markdownTable(headers, rows) {
  return [
    `| ${headers.join(' | ')} |`,
    `| ${headers.map(() => '---').join(' | ')} |`,
    ...rows.map((row) => `| ${row.join(' | ')} |`),
  ].join('\n');
}

function sourceCatalogFixture({ sectionTitle = '目录记录', rows = sourceCatalogRows(), appendix = '' } = {}) {
  return [
    '# 来源目录',
    `## ${sectionTitle}`,
    markdownTable(RESEARCH_SOURCE_CATALOG_HEADERS, rows),
    appendix,
  ].filter(Boolean).join('\n\n');
}

function sourceCatalogRows() {
  return RESEARCH_SOURCE_CATEGORIES.map((category) => [
    category, `${category} 来源`, '具名拥有方', '2026-07-24', `https://example.test/${category}`,
    '一级', '明确使用条件', '研究候选', '候选',
  ]);
}

function ledgerFixture({ rows = ledgerRows(), sectionTitle = '台账记录', appendix = '' } = {}) {
  return [
    '# 数据与许可证台账',
    `## ${sectionTitle}`,
    markdownTable(RESEARCH_LEDGER_HEADERS, rows),
    appendix,
  ].filter(Boolean).join('\n\n');
}

function ledgerRows() {
  return [
    ['lunar-javascript', '6tail', '1.7.7', 'https://example.test/lunar', '第四级', 'MIT 仅包代码', '实现候选', '差分验证', '候选'],
    ['cnchar', 'theajack', '3.2.6', 'https://example.test/cnchar', '第四级', 'MIT 仅包代码', '实现候选', '差分验证', '候选'],
    ['当前字库', '未知', '2026-07-24', 'https://example.test/glyphs', '第四级', '许可证边界未闭合', '血缘结论未闭合', '禁止生产', '阻塞'],
    ['当前经纬度数据', '未知', '2026-07-24', 'https://example.test/places', '第四级', '许可证边界未闭合', '血缘结论未闭合', '禁止生产', '阻塞'],
  ];
}

function traditionalRuleRows() {
  const sources = new Map([
    ['子平八字', {
      url: TRADITIONAL_VERIFIED_SOURCE_URLS.sanming,
    }],
    ['五格', {
      url: TRADITIONAL_VERIFIED_SOURCE_URLS.kumasaki,
    }],
    ['三才', {
      url: TRADITIONAL_VERIFIED_SOURCE_URLS.kumasaki,
    }],
    ['生肖', {
      url: '缺口：尚无可核验直接 URL',
    }],
    ['神煞', {
      url: TRADITIONAL_VERIFIED_SOURCE_URLS.sanming,
    }],
    ['大运', {
      url: TRADITIONAL_VERIFIED_SOURCE_URLS.yuanhai,
    }],
    ['流年', {
      url: TRADITIONAL_VERIFIED_SOURCE_URLS.sanming,
    }],
  ]);
  return TRADITIONAL_RULE_MODULES.map((module) => [
    module,
    TRADITIONAL_SOURCE_DESCRIPTIONS.get(module),
    sources.get(module).url,
    TRADITIONAL_VERSION_CONTRACTS.get(module),
    `${module}流派`,
    '至少二级可引用版本与规则级文本，补齐前提、公式、争议、许可和独立测试',
    TRADITIONAL_EVIDENCE_BOUNDARIES.get(module),
    '只提供独立文化解释，不自动决定姓名选择',
    TRADITIONAL_RULE_ALLOWED_STATUS.get(module),
    '存在口径与流派争议',
    'Alpha 不启用',
    '独立显示来源、争议与限制',
  ]);
}

function traditionalRuleFixture({
  rows = traditionalRuleRows(),
  sectionTitle = '模块记录',
  productBoundaries = TRADITIONAL_PRODUCT_BOUNDARIES,
  appendix = '',
} = {}) {
  return [
    '# 传统规则矩阵',
    `## ${sectionTitle}`,
    markdownTable(TRADITIONAL_RULE_HEADERS, rows),
    '## 产品边界',
    productBoundaries.join('\n'),
    appendix,
  ].filter(Boolean).join('\n\n');
}

function competitorAuditRows() {
  return COMPETITOR_VERIFIED_PAGE_CONTRACTS.map(({ productPage, url }) => [
    productPage,
    url,
    '2026-07-25',
    '公开页面可观察到输入、处理与结果入口',
    '只记录页面公开声明，不作传统事实来源',
    '只记录页面可见的收集声明，未测试后台行为',
    '记录是否逐项解释以及未观察到的内容',
    '只借鉴信息分层与风险提示',
    '不得复制评分、字库、文案、报告模板或营销内容',
    '已核验公开页',
  ]);
}

function competitorAuditFixture({
  rows = competitorAuditRows(),
  sectionTitle = '公开页面记录',
  auditBoundaries = COMPETITOR_AUDIT_BOUNDARIES,
  appendix = '',
} = {}) {
  return [
    '# 同类产品审计',
    `## ${sectionTitle}`,
    markdownTable(COMPETITOR_AUDIT_HEADERS, rows),
    '## 审计边界',
    auditBoundaries.join('\n'),
    appendix,
  ].filter(Boolean).join('\n\n');
}

function researchQuestionSemanticFieldValues(id) {
  if (id === 'Q-05') {
    return {
      直接证据: Q05_DIRECT_EVIDENCE_CONTRACT,
      版本或日期: Q05_VERSION_CONTRACT,
      缺口: '缺少规则级位置、公式、流派、许可边界和冻结黄金样例。',
      替代获取路径: '取得公共馆藏固定影像或固定版次，建立规则登记且不复制整部正文。',
      验证方法: '固定底本后完成版本对读，并为规则建立样例、反例、边界测试和独立测试。',
      关闭条件: Q05_CLOSE_CONTRACT,
    };
  }
  if (id === 'Q-06') {
    return {
      直接证据: Q06_DIRECT_EVIDENCE_CONTRACT,
      版本或日期: '2026-07-25 单次只读请求返回 HTTP 200；未登录且未提交资料。',
      缺口: '后台算法与隐私处理保持未知，不能证明保存期限、共享或删除机制。',
      替代获取路径: '只核验第一方公开页面，并且不提交真实敏感资料；不用搜索摘要替代。',
      验证方法: '区分已观察、未观察到、未核验，并检查不复制评分、字库或文案。',
      关闭条件: Q06_CLOSE_CONTRACT,
    };
  }
  return {};
}

function openQuestionsFixture({ q01Title = '当前字库、笔画、字义、五行与拼音链路', q02Title = '行政区与经纬度', q01Status = '阻塞', q02Status = '阻塞', q01Fields = RESEARCH_QUESTION_FIELDS, q02Fields = RESEARCH_QUESTION_FIELDS, questionOverrides = {}, appendix = '' } = {}) {
  const section = (id, title, status, fields, fieldValues = {}, closeDecision = null) => [
    `### ${id}：${title}`,
    `状态：${status}。`,
    ...fields.map((field) => `- ${field}：${fieldValues[field] ?? `${id} 的值`}`),
    closeDecision === null ? null : `- 关闭判定：${closeDecision}`,
  ].filter(Boolean).join('\n\n');
  const sections = RESEARCH_QUESTION_CONTRACTS.map(({ id, title }) => {
    const override = questionOverrides[id] ?? {};
    const defaultFieldValues = researchQuestionSemanticFieldValues(id);
    if (id === 'Q-01') {
      return section(id, override.title ?? q01Title, override.status ?? q01Status, override.fields ?? q01Fields, override.fieldValues ?? defaultFieldValues);
    }
    if (id === 'Q-02') {
      return section(id, override.title ?? q02Title, override.status ?? q02Status, override.fields ?? q02Fields, override.fieldValues ?? defaultFieldValues);
    }
    const closeDecision = id === 'Q-05' || id === 'Q-06'
      ? (override.closeDecision === undefined ? '不得关闭。' : override.closeDecision)
      : null;
    return section(id, override.title ?? title, override.status ?? '阻塞', override.fields ?? RESEARCH_QUESTION_FIELDS, override.fieldValues ?? defaultFieldValues, closeDecision);
  });
  return [
    '# 开放问题',
    ...sections,
    appendix,
  ].filter(Boolean).join('\n\n');
}

function uniqueExactHeading(lines, heading) {
  const headingIndexes = lines.reduce((indexes, line, index) => {
    if (line === heading) indexes.push(index);
    return indexes;
  }, []);
  if (headingIndexes.length === 0) return { error: `missing exact ${heading} section` };
  if (headingIndexes.length > 1) {
    const lineNumbers = headingIndexes.map((index) => index + 1).join(', ');
    return { error: `duplicate exact ${heading} section: found ${headingIndexes.length} at lines ${lineNumbers}` };
  }
  return { index: headingIndexes[0] };
}

function exactMarkdownSection(markdown, heading) {
  const lines = markdown.split(/\r?\n/);
  const headingMatch = uniqueExactHeading(lines, heading);
  if (headingMatch.error) return headingMatch;
  const sectionStart = headingMatch.index;

  const sectionEndOffset = lines.slice(sectionStart + 1).findIndex((line) => /^#{1,2}[ \t]+/.test(line));
  const sectionEnd = sectionEndOffset === -1 ? lines.length : sectionStart + 1 + sectionEndOffset;
  return { lines: lines.slice(sectionStart + 1, sectionEnd) };
}

function exactTableRecords(markdown, sectionHeading, headers, label) {
  const section = exactMarkdownSection(markdown, sectionHeading);
  if (section.error) return { error: section.error, records: [] };
  const sectionLines = section.lines;

  const header = `| ${headers.join(' | ')} |`;
  const divider = `| ${headers.map(() => '---').join(' | ')} |`;
  let index = 0;

  while (sectionLines[index]?.trim() === '') index += 1;
  if (sectionLines[index] !== header || sectionLines[index + 1] !== divider) {
    return { error: `${label}: missing exact target table`, records: [] };
  }

  const records = [];
  for (const line of sectionLines.slice(index + 2)) {
    if (!line.startsWith('|')) break;
    const cells = line.split('|').slice(1, -1).map((cell) => cell.trim());
    if (cells.length !== headers.length) {
      return { error: `${label}: expected ${headers.length} cells, found ${cells.length}`, records: [] };
    }
    records.push(cells);
  }
  return { records };
}

function catalogRecords(markdown) {
  return exactTableRecords(markdown, '## 目录记录', RESEARCH_SOURCE_CATALOG_HEADERS, '目录记录');
}

function ledgerRecords(markdown) {
  return exactTableRecords(markdown, '## 台账记录', RESEARCH_LEDGER_HEADERS, '台账记录');
}

function traditionalRuleRecords(markdown) {
  return exactTableRecords(markdown, '## 模块记录', TRADITIONAL_RULE_HEADERS, '模块记录');
}

function competitorAuditRecords(markdown) {
  return exactTableRecords(markdown, '## 公开页面记录', COMPETITOR_AUDIT_HEADERS, '公开页面记录');
}

function exactSectionLineViolations(markdown, heading, requiredLines, label) {
  const section = exactMarkdownSection(markdown, heading);
  if (section.error) return [section.error];
  const violations = [];
  for (const requiredLine of requiredLines) {
    const count = section.lines.filter((line) => line === requiredLine).length;
    if (count !== 1) violations.push(`${label}: expected exactly one line: ${requiredLine}`);
  }
  return violations;
}

function traditionalRuleContractViolations(markdown) {
  const { error, records } = traditionalRuleRecords(markdown);
  if (error) return [error];
  const violations = [];
  const moduleSection = exactMarkdownSection(markdown, '## 模块记录');
  const nonEmptyModuleLines = moduleSection.error
    ? []
    : moduleSection.lines.filter((line) => line.trim() !== '');

  if (!moduleSection.error && nonEmptyModuleLines.length !== records.length + 2) {
    violations.push('模块记录: unexpected content outside the exact table');
  }

  if (records.length !== TRADITIONAL_RULE_MODULES.length) {
    violations.push(`模块记录: expected exactly ${TRADITIONAL_RULE_MODULES.length} rows, found ${records.length}`);
  }
  for (const module of TRADITIONAL_RULE_MODULES) {
    const matchingRecords = records.filter(([recordedModule]) => recordedModule === module);
    if (matchingRecords.length !== 1) {
      violations.push(`${module}: expected exactly one module record, found ${matchingRecords.length}`);
      continue;
    }
    const record = matchingRecords[0];
    for (const [fieldIndex, field] of TRADITIONAL_RULE_HEADERS.entries()) {
      if (fieldIndex > 0 && !record[fieldIndex]) violations.push(`${module}: missing ${field}`);
    }
    if (!normalizeDirectHttpUrl(record[2]) && !`${record[1]} ${record[2]}`.includes('缺口')) {
      violations.push(`${module}: requires a direct HTTP(S) URL or an explicit source gap`);
    }
    const sourceContract = TRADITIONAL_MODULE_SOURCE_CONTRACTS.get(module);
    const evidenceRequirement = record[5] ?? '';
    if (record[1] !== TRADITIONAL_SOURCE_DESCRIPTIONS.get(module)) {
      violations.push(`${module}: 来源候选/缺口 must match the frozen research description`);
    }
    if (record[3] !== TRADITIONAL_VERSION_CONTRACTS.get(module)) {
      violations.push(`${module}: 版本/位置 must match the frozen research version`);
    }
    const observedRowUrls = normalizedHttpUrlsInText(record.join(' '));
    const rowUrlSetMatches = TRADITIONAL_ROW_URL_SET_CONTRACTS.get(module).some((expectedUrls) => {
      const normalizedExpectedUrls = new Set(
        expectedUrls.map((url) => normalizeDirectHttpUrl(url)).filter(Boolean),
      );
      return observedRowUrls.size === normalizedExpectedUrls.size
        && [...normalizedExpectedUrls].every((url) => observedRowUrls.has(url));
    });
    if (!rowUrlSetMatches) {
      violations.push(`${module}: row URL set must match the frozen source set`);
    }
    if (!TRADITIONAL_REQUIRED_EVIDENCE_PATTERNS.every((pattern) => pattern.test(evidenceRequirement))) {
      violations.push(`${module}: 所需证据等级 must require unresolved rule-level evidence`);
    }
    if (record[6] !== TRADITIONAL_EVIDENCE_BOUNDARIES.get(module)) {
      violations.push(`${module}: 证据边界 must match the frozen machine value`);
    }
    if (TRADITIONAL_OVERSTATEMENT_PATTERN.test(record.join(' '))) {
      violations.push(`${module}: must not overstate bibliography/image evidence as confirmed or production-ready`);
    }
    if (sourceContract.explicitGap) {
      if (record[2] !== sourceContract.explicitGap) {
        violations.push(`${module}: direct URL is not an approved verified bibliography/image entry or explicit gap`);
      }
    } else {
      const normalizedUrl = normalizeDirectHttpUrl(record[2]);
      const allowedSource = sourceContract.allowedSources.find(({ url }) => (
        normalizeDirectHttpUrl(url) === normalizedUrl
      ));
      if (!allowedSource) {
        violations.push(`${module}: direct URL is not an approved verified bibliography/image entry or explicit gap`);
      }
    }
    const expectedStatus = TRADITIONAL_RULE_ALLOWED_STATUS.get(module);
    if (record[8] !== expectedStatus) {
      violations.push(`${module}: expected 生产状态为${expectedStatus}`);
    }
    if (record[10] !== 'Alpha 不启用') {
      violations.push(`${module}: Alpha 决定必须明确不启用`);
    }
    if (/生产启用|已确认/.test(record.join(' '))) {
      violations.push(`${module}: must not claim production enablement or confirmation`);
    }
  }
  for (const [rowIndex, [module]] of records.entries()) {
    if (!TRADITIONAL_RULE_MODULES.includes(module)) {
      violations.push(`模块记录 row ${rowIndex + 1}: unexpected module ${module || '(empty)'}`);
    }
  }
  violations.push(...exactSectionLineViolations(
    markdown,
    '## 产品边界',
    TRADITIONAL_PRODUCT_BOUNDARIES,
    '产品边界',
  ));
  return violations;
}

function competitorAuditContractViolations(markdown) {
  const { error, records } = competitorAuditRecords(markdown);
  if (error) return [error];
  const violations = [];

  if (records.length < 3 || records.length > 5) {
    violations.push(`公开页面记录: expected 3 to 5 rows, found ${records.length}`);
  }
  const labels = records.map(([label]) => label);
  for (const label of new Set(labels.filter(Boolean))) {
    const count = labels.filter((candidate) => candidate === label).length;
    if (count !== 1) violations.push(`${label}: expected a unique product/page record, found ${count}`);
  }
  const normalizedUrls = new Map();
  for (const [rowIndex, cells] of records.entries()) {
    const label = cells[0] || `row ${rowIndex + 1}`;
    for (const [fieldIndex, field] of COMPETITOR_AUDIT_HEADERS.entries()) {
      if (!cells[fieldIndex]) violations.push(`${label}: missing ${field}`);
    }
    const normalizedUrl = normalizeDirectHttpUrl(cells[1]);
    if (!normalizedUrl) {
      violations.push(`${label}: invalid 直接 URL`);
    } else {
      const existingLabel = normalizedUrls.get(normalizedUrl);
      if (existingLabel) {
        violations.push(`${label}: duplicate direct URL already used by ${existingLabel}`);
      } else {
        normalizedUrls.set(normalizedUrl, label);
      }
    }
    if (!isValidIsoCalendarDate(cells[2])) {
      violations.push(`${label}: invalid 访问日期`);
    } else if (cells[2] > COMPETITOR_MAX_VISIT_DATE) {
      violations.push(`${label}: 访问日期 must not be later than ${COMPETITOR_MAX_VISIT_DATE}`);
    }
    if (cells[9] && !COMPETITOR_AUDIT_STATUSES.includes(cells[9])) {
      violations.push(`${label}: invalid 证据状态`);
    }
    if (cells[8] && !/不得复制/.test(cells[8])) {
      violations.push(`${label}: 禁止复制内容 must explicitly prohibit copying`);
    }
  }
  for (const { productPage, url } of COMPETITOR_VERIFIED_PAGE_CONTRACTS) {
    const normalizedExpectedUrl = normalizeDirectHttpUrl(url);
    const matchingRecords = records.filter((record) => (
      record[0] === productPage
      && normalizeDirectHttpUrl(record[1]) === normalizedExpectedUrl
      && record[9] === '已核验公开页'
    ));
    if (matchingRecords.length !== 1) {
      violations.push(`${productPage}: expected exactly one frozen verified page record, found ${matchingRecords.length}`);
    }
  }
  violations.push(...exactSectionLineViolations(
    markdown,
    '## 审计边界',
    COMPETITOR_AUDIT_BOUNDARIES,
    '审计边界',
  ));
  return violations;
}

function implementationCandidateContractViolations(asset, record) {
  const evidenceLevel = record[4];
  const license = record[5];
  const disposition = record[7];
  const status = record[8];
  const hasLicenseBoundary = license.includes('MIT')
    && (license.includes('仅覆盖包代码') || /不覆盖.{0,40}(数据|字库|事实|内容)/.test(license));
  const limitsToImplementation = /(仅作|仅限).{0,40}(实现|差分验证)/.test(disposition);
  const excludesFactSource = /(不作为|不得作为|不能作为).{0,80}事实来源/.test(disposition);
  const excludesNewCore = /(不作为|不得作为|不能作为).{0,80}新核心依赖/.test(disposition);
  const violations = [];

  if (!evidenceLevel.startsWith('第四级')) violations.push(`${asset}: expected 第四级证据等级`);
  if (status !== '候选') violations.push(`${asset}: expected 状态为候选`);
  if (!hasLicenseBoundary) violations.push(`${asset}: missing MIT package-code/data boundary`);
  if (!limitsToImplementation) violations.push(`${asset}: 处置必须仅限实现/差分验证`);
  if (!excludesFactSource || !excludesNewCore) {
    violations.push(`${asset}: 处置必须排除事实来源和新核心依赖`);
  }
  return violations;
}

function sourceCatalogContractViolations(markdown) {
  const { error, records } = catalogRecords(markdown);
  if (error) return [error];
  if (records.length === 0) return ['目录记录: no data rows'];

  const violations = [];
  for (const category of RESEARCH_SOURCE_CATEGORIES) {
    if (!records.some(([sourceCategory]) => sourceCategory === category)) {
      violations.push(`missing source category: ${category}`);
    }
  }

  for (const [rowIndex, cells] of records.entries()) {
    const label = cells[0] || `row ${rowIndex + 1}`;
    for (const [fieldIndex, field] of RESEARCH_SOURCE_CATALOG_HEADERS.entries()) {
      if (!cells[fieldIndex]) violations.push(`${label}: missing ${field}`);
    }
    if (cells[4] && !cells[4].startsWith('https://')) {
      violations.push(`${label}: invalid 直接 URL`);
    }
    if (cells[8] && !['已核验可用', '候选', '阻塞'].includes(cells[8])) {
      violations.push(`${label}: invalid 状态`);
    }
  }
  return violations;
}

function ledgerContractViolations(markdown) {
  const { error, records } = ledgerRecords(markdown);
  if (error) return [error];

  const violations = [];
  for (const asset of RESEARCH_REQUIRED_LEDGER_ASSETS) {
    const matchingRecords = records.filter(([recordedAsset]) => recordedAsset === asset);
    if (matchingRecords.length !== 1) {
      violations.push(`${asset}: expected exactly one asset record, found ${matchingRecords.length}`);
      continue;
    }

    const record = matchingRecords[0];
    for (const [fieldIndex, field] of RESEARCH_LEDGER_HEADERS.entries()) {
      if (fieldIndex > 0 && !record[fieldIndex]) violations.push(`${asset}: missing ${field}`);
    }
    const status = record[8];
    if (status && !['已核验可用', '候选', '阻塞'].includes(status)) {
      violations.push(`${asset}: invalid 状态`);
    }
    if (RESEARCH_IMPLEMENTATION_CANDIDATES.includes(asset)) {
      violations.push(...implementationCandidateContractViolations(asset, record));
    }
    if (RESEARCH_BLOCKED_ASSETS.includes(asset) && status !== '阻塞') {
      violations.push(`${asset}: expected 状态为阻塞`);
    }
  }
  return violations;
}

function exactQuestionSection(markdown, id, title) {
  const lines = markdown.split(/\r?\n/);
  const heading = `### ${id}：${title}`;
  const headingMatch = uniqueExactHeading(lines, heading);
  if (headingMatch.error) return headingMatch;
  const start = headingMatch.index;

  const endOffset = lines.slice(start + 1).findIndex((line) => /^#{1,3}[ \t]+/.test(line));
  const end = endOffset === -1 ? lines.length : start + 1 + endOffset;
  return { lines: lines.slice(start, end) };
}

function exactQuestionFieldValue(sectionLines, field) {
  const prefix = `- ${field}：`;
  const lines = sectionLines.filter((line) => line.startsWith(prefix));
  if (lines.length !== 1) return null;
  const value = lines[0].slice(prefix.length).trim();
  return value || null;
}

function replaceExactQuestionFieldValue(markdown, id, title, field, transform) {
  const section = exactQuestionSection(markdown, id, title);
  if (section.error) throw new Error(section.error);
  const value = exactQuestionFieldValue(section.lines, field);
  if (!value) throw new Error(`${id}：${title}: missing ${field}`);
  const originalLine = `- ${field}：${value}`;
  const replacementLine = `- ${field}：${transform(value)}`;
  return markdown.replace(originalLine, replacementLine);
}

function containsValidIsoCalendarDate(value) {
  const dates = value?.match(/\d{4}-\d{2}-\d{2}/g) ?? [];
  return dates.some((date) => isValidIsoCalendarDate(date));
}

function normalizedHttpUrlsInText(value) {
  const urls = value?.match(/https?:\/\/[^\s；，。、“”‘’（）()<>]+/g) ?? [];
  return new Set(urls.map((url) => normalizeDirectHttpUrl(url)).filter(Boolean));
}

function questionSemanticContractViolations(id, label, sectionLines) {
  const fields = Object.fromEntries(RESEARCH_QUESTION_FIELDS.map((field) => [
    field,
    exactQuestionFieldValue(sectionLines, field),
  ]));
  const validators = {};

  if (id === 'Q-05') {
    validators['直接证据'] = (value) => {
      const artifactReference = /(^|[\s`；，。])docs\/research\/traditional-rule-matrix\.md(?=$|[\s`；，。])/;
      const observedUrls = normalizedHttpUrlsInText(value);
      const expectedUrls = Object.values(TRADITIONAL_VERIFIED_SOURCE_URLS)
        .map((url) => normalizeDirectHttpUrl(url));
      return value === Q05_DIRECT_EVIDENCE_CONTRACT
        && artifactReference.test(value)
        && observedUrls.size === expectedUrls.length
        && expectedUrls.every((url) => observedUrls.has(url));
    };
    validators['版本或日期'] = (value) => value === Q05_VERSION_CONTRACT;
    validators['缺口'] = (value) => value?.includes('规则级')
      && /(位置|卷页)/.test(value)
      && value.includes('公式')
      && value.includes('流派')
      && /(许可|使用边界)/.test(value)
      && value.includes('黄金样例');
    validators['替代获取路径'] = (value) => value?.includes('固定')
      && /(公共馆藏|固定影像|固定版次)/.test(value)
      && value.includes('规则登记')
      && value.includes('不复制');
    validators['验证方法'] = (value) => value?.includes('固定')
      && value.includes('对读')
      && value.includes('测试');
    validators['关闭条件'] = (value) => value === Q05_CLOSE_CONTRACT;
  }

  if (id === 'Q-06') {
    validators['直接证据'] = (value) => {
      const artifactReference = /(^|[\s`；，。])docs\/research\/competitor-audit\.md(?=$|[\s`；，。])/;
      const observedUrls = normalizedHttpUrlsInText(value);
      const expectedUrls = COMPETITOR_VERIFIED_PAGE_CONTRACTS
        .map(({ url }) => normalizeDirectHttpUrl(url));
      return value === Q06_DIRECT_EVIDENCE_CONTRACT
        && artifactReference.test(value)
        && observedUrls.size === expectedUrls.length
        && expectedUrls.every((url) => observedUrls.has(url));
    };
    validators['版本或日期'] = (value) => containsValidIsoCalendarDate(value)
      && value.includes('2026-07-25')
      && value.includes('只读')
      && value.includes('HTTP 200')
      && /(未|没有).{0,20}(登录|提交)/.test(value);
    validators['缺口'] = (value) => value?.includes('后台')
      && value.includes('隐私')
      && /(未知|不能证明|无法观察)/.test(value);
    validators['替代获取路径'] = (value) => /(第一方|产品自有)/.test(value)
      && value.includes('不提交真实敏感资料')
      && value.includes('不用搜索摘要');
    validators['验证方法'] = (value) => value?.includes('已观察')
      && value.includes('未观察到')
      && value.includes('未核验')
      && /(不复制|没有保存或复述)/.test(value);
    validators['关闭条件'] = (value) => value === Q06_CLOSE_CONTRACT;
  }

  const violations = [];
  for (const [field, validator] of Object.entries(validators)) {
    if (!validator(fields[field])) {
      violations.push(`${label}: ${field} semantic contract failed`);
    }
  }
  return violations;
}

function openQuestionsContractViolations(markdown) {
  const violations = [];
  for (const { id, title } of RESEARCH_QUESTION_CONTRACTS) {
    const label = `${id}：${title}`;
    const question = exactQuestionSection(markdown, id, title);
    if (question.error) {
      violations.push(question.error);
      continue;
    }
    const section = question.lines;

    const statusLines = section.filter((line) => /^状态：/.test(line));
    if (statusLines.length !== 1 || statusLines[0] !== '状态：阻塞。') {
      violations.push(`${label}: expected 状态为阻塞`);
    }
    for (const field of RESEARCH_QUESTION_FIELDS) {
      const fieldPrefix = `- ${field}：`;
      const matchingFields = section.filter((line) => line.startsWith(fieldPrefix));
      if (matchingFields.length !== 1 || !matchingFields[0].slice(fieldPrefix.length).trim()) {
        violations.push(`${label}: missing ${field}`);
      }
    }
    if (id === 'Q-05' || id === 'Q-06') {
      const expectedHeading = `### ${id}：${title}`;
      const unexpectedLines = section.filter((line) => line.trim() !== ''
        && line !== expectedHeading
        && line !== '状态：阻塞。'
        && !RESEARCH_QUESTION_FIELDS.some((field) => line.startsWith(`- ${field}：`))
        && !line.startsWith('- 关闭判定：'));
      if (unexpectedLines.length > 0) {
        violations.push(`${label}: unexpected line outside frozen fields`);
      }
      const closeDecisionLines = section.filter((line) => line.startsWith('- 关闭判定：'));
      if (closeDecisionLines.length !== 1 || closeDecisionLines[0] !== BLOCKED_CLOSE_DECISION_LINE) {
        violations.push(`${label}: expected 关闭判定为不得关闭`);
      }
      violations.push(...questionSemanticContractViolations(id, label, section));
    }
  }
  return violations;
}

function traditionalGoldenCaseContractViolations(matrix, questions) {
  const violations = exactSectionLineViolations(
    matrix,
    '## 证据范围',
    [TRADITIONAL_GOLDEN_CASE_REQUIREMENT],
    '传统规则证据范围',
  );
  const question = exactQuestionSection(questions, 'Q-05', '传统文本与规则取证');
  if (question.error) return [...violations, question.error];
  const closeConditionPrefix = '- 关闭条件：';
  const closeConditionLines = question.lines.filter((line) => line.startsWith(closeConditionPrefix));
  if (closeConditionLines.length !== 1
    || !closeConditionLines[0].slice(closeConditionPrefix.length).includes('规则级冻结黄金样例')) {
    violations.push('Q-05：传统文本与规则取证: 关闭条件缺少规则级冻结黄金样例');
  }
  return violations;
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function normalizeIndependenceGroup(value) {
  return isNonEmptyString(value) ? value.trim() : null;
}

function isValidIsoCalendarDate(value) {
  if (!isNonEmptyString(value) || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime())
    && parsed.getUTCFullYear() === year
    && parsed.getUTCMonth() + 1 === month
    && parsed.getUTCDate() === day;
}

function isPositiveInteger(value) {
  return Number.isInteger(value) && value > 0;
}

function isNonNegativeInteger(value) {
  return Number.isInteger(value) && value >= 0;
}

function isValidIsoLocalDateTime(value) {
  if (!isNonEmptyString(value)) return false;
  const match = value.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})$/);
  if (!match) return false;
  const [, civilDate, hour, minute, second] = match;
  return isValidIsoCalendarDate(civilDate)
    && Number(hour) <= 23
    && Number(minute) <= 59
    && Number(second) <= 59;
}

function utcEpochFromLocalOffset(localDateTime, utcOffsetSeconds) {
  if (!isValidIsoLocalDateTime(localDateTime)
    || !Number.isInteger(utcOffsetSeconds)
    || Math.abs(utcOffsetSeconds) > 14 * 3600
    || utcOffsetSeconds % 60 !== 0) {
    return Number.NaN;
  }
  const offset = Math.abs(utcOffsetSeconds);
  const hours = String(Math.floor(offset / 3600)).padStart(2, '0');
  const minutes = String((offset % 3600) / 60).padStart(2, '0');
  const sign = utcOffsetSeconds >= 0 ? '+' : '-';
  return Date.parse(`${localDateTime}${sign}${hours}:${minutes}`);
}

function isOneSecondDstTransition(probe) {
  const before = utcEpochFromLocalOffset(probe?.before?.localDateTime, probe?.before?.utcOffsetSeconds);
  const after = utcEpochFromLocalOffset(probe?.after?.localDateTime, probe?.after?.utcOffsetSeconds);
  return Number.isFinite(before) && Number.isFinite(after) && after - before === 1000;
}

function jsonValueType(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'number' && !Number.isFinite(value)) return 'invalid';
  return typeof value;
}

function normalizeDirectHttpUrl(value) {
  if (!isNonEmptyString(value)) return null;
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)
      || !url.hostname
      || url.username
      || url.password) {
      return null;
    }
    const hostname = url.hostname.endsWith('.') ? url.hostname.slice(0, -1) : url.hostname;
    if (!hostname) return null;
    url.hostname = hostname;
    url.hash = '';
    return url.href;
  } catch {
    return null;
  }
}

function crossValidationContractViolations(calendarCase, label) {
  const violations = [];
  const crossValidation = calendarCase.crossValidation;
  if (!isRecord(crossValidation)) {
    return [`${label}: cross-validated case requires crossValidation object`];
  }

  if (!isDeepStrictEqual(crossValidation.frozenInput, calendarCase.input)) {
    violations.push(`${label}: crossValidation.frozenInput must equal input`);
  }
  if (crossValidation.comparisonConclusion !== 'match') {
    violations.push(`${label}: crossValidation.comparisonConclusion must be match`);
  }
  if (!Array.isArray(crossValidation.observations) || crossValidation.observations.length < 2) {
    violations.push(`${label}: crossValidation requires at least two observations`);
    return violations;
  }

  const sourcesById = new Map();
  for (const source of Array.isArray(calendarCase.sources) ? calendarCase.sources : []) {
    if (!isRecord(source) || !isNonEmptyString(source.id)) continue;
    const matchingSources = sourcesById.get(source.id) ?? [];
    matchingSources.push(source);
    sourcesById.set(source.id, matchingSources);
  }
  const participatingSourceByUrl = new Map();
  const observedGroups = new Set();
  const comparableOutputs = [];
  const expectedOutputFields = Array.isArray(calendarCase.expectedOutputFields)
    ? calendarCase.expectedOutputFields
    : [];
  const expectedOutputFieldSet = new Set(expectedOutputFields);
  const normalization = crossValidation.normalization;
  const fieldContracts = isRecord(normalization?.fieldContracts)
    ? normalization.fieldContracts
    : {};
  const normalizedPrecisionSeconds = normalization?.precisionSeconds;

  if (!isRecord(normalization)) {
    violations.push(`${label}: crossValidation requires normalization object`);
  } else {
    if (normalization.timeScale !== 'UTC') {
      violations.push(`${label}: crossValidation normalization timeScale must be UTC`);
    }
    if (!isPositiveInteger(normalizedPrecisionSeconds)) {
      violations.push(`${label}: crossValidation normalization precisionSeconds must be a positive integer`);
    } else if (normalizedPrecisionSeconds !== 1) {
      violations.push(`${label}: crossValidation normalization precisionSeconds must be 1`);
    }
    if (!isNonNegativeInteger(normalization.toleranceSeconds)) {
      violations.push(`${label}: crossValidation normalization toleranceSeconds must be a non-negative integer`);
    } else if (normalization.toleranceSeconds !== 0) {
      violations.push(`${label}: crossValidation normalization toleranceSeconds must be 0 for exact comparisons`);
    }
    if (!isRecord(normalization.fieldContracts)) {
      violations.push(`${label}: crossValidation normalization requires fieldContracts object`);
    } else {
      for (const field of Object.keys(normalization.fieldContracts)) {
        if (!expectedOutputFieldSet.has(field)) {
          violations.push(`${label}: crossValidation fieldContracts has unexpected field ${field}`);
        }
      }
    }
  }

  const validFieldContracts = new Map();
  for (const field of expectedOutputFields) {
    const contract = fieldContracts[field];
    if (!isRecord(contract)) {
      violations.push(`${label}: crossValidation normalization missing field contract for ${field}`);
      continue;
    }
    if (!['string', 'number', 'boolean', 'object', 'array', 'null'].includes(contract.type)) {
      violations.push(`${label}: crossValidation field contract ${field} has invalid type`);
      continue;
    }
    if (contract.comparison !== 'exact') {
      violations.push(`${label}: crossValidation field contract ${field} must use exact comparison`);
      continue;
    }
    if (!['discrete', 'instant'].includes(contract.valueKind)) {
      violations.push(`${label}: crossValidation field contract ${field} has invalid valueKind`);
      continue;
    }
    if (contract.valueKind === 'instant') {
      if (contract.timeScale !== 'UTC') {
        violations.push(`${label}: crossValidation instant field contract ${field} timeScale must be UTC`);
        continue;
      }
      if (!isPositiveInteger(contract.maximumPrecisionSeconds)) {
        violations.push(
          `${label}: crossValidation instant field contract ${field} requires maximumPrecisionSeconds`,
        );
        continue;
      }
      if (isPositiveInteger(normalizedPrecisionSeconds)
        && normalizedPrecisionSeconds > contract.maximumPrecisionSeconds) {
        violations.push(`${label}: crossValidation normalized precision is inadequate for ${field}`);
        continue;
      }
    }
    validFieldContracts.set(field, contract);
  }

  for (const [index, observation] of crossValidation.observations.entries()) {
    const observationLabel = `${label}: crossValidation observation ${index + 1}`;
    if (!isRecord(observation)) {
      violations.push(`${observationLabel}: expected observation object`);
      continue;
    }

    const matchingSources = isNonEmptyString(observation.sourceId)
      ? sourcesById.get(observation.sourceId)
      : null;
    if (!isNonEmptyString(observation.sourceId)) {
      violations.push(`${observationLabel} missing sourceId`);
    } else if (!matchingSources) {
      violations.push(`${observationLabel} references an unknown source`);
    } else if (matchingSources.length !== 1) {
      violations.push(`${observationLabel} references ambiguous duplicate source id ${observation.sourceId}`);
    } else {
      const [source] = matchingSources;
      const normalizedUrl = normalizeDirectHttpUrl(source.url);
      if (!normalizedUrl) {
        violations.push(
          `${observationLabel} source ${observation.sourceId} requires a parseable HTTP(S) direct URL`,
        );
      } else {
        const existingSourceId = participatingSourceByUrl.get(normalizedUrl);
        if (existingSourceId && existingSourceId !== observation.sourceId) {
          violations.push(
            `${label}: crossValidation participating sources ${existingSourceId} and ${observation.sourceId} resolve to the same normalized URL`,
          );
        } else {
          participatingSourceByUrl.set(normalizedUrl, observation.sourceId);
          const independenceGroup = normalizeIndependenceGroup(source.independenceGroup);
          if (independenceGroup) {
            observedGroups.add(independenceGroup);
          }
        }
      }
    }

    if (!isRecord(observation.output)) {
      violations.push(`${observationLabel} output must be an object`);
    } else {
      const missingFields = expectedOutputFields
        .filter((field) => !Object.hasOwn(observation.output, field));
      const unexpectedFields = Object.keys(observation.output)
        .filter((field) => !expectedOutputFieldSet.has(field));
      for (const field of missingFields) {
        violations.push(`${observationLabel} output missing ${field}`);
      }
      for (const field of unexpectedFields) {
        violations.push(`${observationLabel} output has unexpected field ${field}`);
      }
      for (const field of expectedOutputFields) {
        const contract = validFieldContracts.get(field);
        if (contract && Object.hasOwn(observation.output, field)
          && jsonValueType(observation.output[field]) !== contract.type) {
          violations.push(`${observationLabel} output ${field} must have type ${contract.type}`);
        }
      }
      if (missingFields.length === 0 && unexpectedFields.length === 0) {
        comparableOutputs.push(observation.output);
      }
    }
    if (!isNonEmptyString(observation.timeScale)) {
      violations.push(`${observationLabel} missing timeScale`);
    } else if (observation.timeScale !== 'UTC') {
      violations.push(`${observationLabel} timeScale must equal normalized UTC`);
    }
    if (!isPositiveInteger(observation.precisionSeconds)) {
      violations.push(`${observationLabel} missing precisionSeconds`);
    } else if (isPositiveInteger(normalizedPrecisionSeconds)
      && observation.precisionSeconds !== normalizedPrecisionSeconds) {
      violations.push(
        `${observationLabel} precisionSeconds must equal normalized precision ${normalizedPrecisionSeconds}`,
      );
    }
  }

  if (observedGroups.size < 2) {
    violations.push(`${label}: crossValidation observations require two independent source groups`);
  }

  if (comparableOutputs.length >= 2) {
    for (const field of expectedOutputFields) {
      const expected = comparableOutputs[0][field];
      if (comparableOutputs.some((output) => !isDeepStrictEqual(output[field], expected))) {
        violations.push(`${label}: crossValidation output mismatch for ${field}`);
      }
    }
  }
  return violations;
}

function calendarBoundaryCoverageViolations(document) {
  const violations = [];
  const calendarCases = document.cases.filter(isRecord);
  const dstCases = calendarCases
    .filter((calendarCase) => (
      Array.isArray(calendarCase.coverage) && calendarCase.coverage.includes('夏令时')
    ));

  for (const calendarCase of dstCases) {
    const label = isNonEmptyString(calendarCase.id) ? calendarCase.id : 'DST case';
    if (calendarCase.input?.timeZone !== CALENDAR_DST_TIME_ZONE) {
      violations.push(`${label}: DST input timeZone must be ${CALENDAR_DST_TIME_ZONE}`);
    }
    if (calendarCase.input?.tzdbVersion !== CALENDAR_DST_TZDB_VERSION) {
      violations.push(`${label}: DST input tzdbVersion must be ${CALENDAR_DST_TZDB_VERSION}`);
    }
  }

  const dstProbes = dstCases.flatMap((calendarCase) => (
    Array.isArray(calendarCase.input?.transitionProbes) ? calendarCase.input.transitionProbes : []
  ));
  if (dstProbes.length !== CALENDAR_FROZEN_DST_TRANSITIONS.length) {
    violations.push(`DST probes must contain exactly ${CALENDAR_FROZEN_DST_TRANSITIONS.length} frozen transitions`);
  }
  for (const expectedProbe of CALENDAR_FROZEN_DST_TRANSITIONS) {
    const matchingProbe = dstProbes.find((probe) => (
      probe?.year === expectedProbe.year && probe?.season === expectedProbe.season
    ));
    if (!matchingProbe) {
      violations.push(`missing DST transition probe: ${expectedProbe.year} ${expectedProbe.season}`);
    } else if (!isDeepStrictEqual(matchingProbe, expectedProbe) || !isOneSecondDstTransition(matchingProbe)) {
      violations.push(
        `DST transition probe ${expectedProbe.year} ${expectedProbe.season} must match frozen IANA 2026c transition`,
      );
    }
  }

  const trueSolarCases = calendarCases
    .filter((calendarCase) => (
      Array.isArray(calendarCase.coverage) && calendarCase.coverage.includes('真太阳时')
    ));
  for (const probe of CALENDAR_TRUE_SOLAR_REQUIRED_PROBES) {
    const match = trueSolarCases.some((calendarCase) => (
      Object.entries(probe).every(([field, value]) => (
        isDeepStrictEqual(calendarCase.input?.[field], value)
      ))
    ));
    if (!match) {
      violations.push(
        `missing true solar time probe: ${probe.longitudeCoverage} ${probe.equationOfTimeExtremeProbe}`,
      );
    }
  }
  return violations;
}

function calendarGoldenCasesContractViolations(document) {
  if (!isRecord(document)) return ['golden cases: expected a JSON object'];
  if (!Array.isArray(document.cases)) return ['golden cases: missing cases array'];
  if (document.cases.length === 0) return ['golden cases: cases array must not be empty'];

  const violations = [];
  if (!isNonEmptyString(document.lastVerified)) {
    violations.push('golden cases: missing lastVerified');
  } else if (!isValidIsoCalendarDate(document.lastVerified)) {
    violations.push('golden cases: invalid lastVerified ISO calendar date');
  } else if (document.lastVerified > CALENDAR_MAX_VERIFIED_DATE) {
    violations.push(`golden cases: lastVerified must not be later than ${CALENDAR_MAX_VERIFIED_DATE}`);
  }
  const covered = new Set();

  for (const [index, calendarCase] of document.cases.entries()) {
    const label = isNonEmptyString(calendarCase?.id) ? calendarCase.id : `case ${index + 1}`;

    if (!isRecord(calendarCase)) {
      violations.push(`${label}: expected case object`);
      continue;
    }
    if (!isNonEmptyString(calendarCase.id)) violations.push(`${label}: missing id`);
    if (!isRecord(calendarCase.input) || Object.keys(calendarCase.input).length === 0) {
      violations.push(`${label}: missing input object`);
    }
    if (!Array.isArray(calendarCase.coverage) || calendarCase.coverage.length === 0) {
      violations.push(`${label}: missing coverage`);
    } else {
      for (const coverage of calendarCase.coverage) {
        if (!isNonEmptyString(coverage)) {
          violations.push(`${label}: coverage must contain non-empty strings`);
        } else {
          covered.add(coverage);
        }
      }
    }
    if (!Array.isArray(calendarCase.expectedOutputFields) || calendarCase.expectedOutputFields.length === 0) {
      violations.push(`${label}: missing expectedOutputFields`);
    } else if (!calendarCase.expectedOutputFields.every(isNonEmptyString)) {
      violations.push(`${label}: expectedOutputFields must contain non-empty strings`);
    } else if (new Set(calendarCase.expectedOutputFields).size !== calendarCase.expectedOutputFields.length) {
      violations.push(`${label}: expectedOutputFields must be unique`);
    }
    if (!CALENDAR_CASE_STATUSES.includes(calendarCase.status)) {
      violations.push(`${label}: invalid status ${String(calendarCase.status)}`);
    }
    if (calendarCase.status === 'blocked' && !isNonEmptyString(calendarCase.blockReason)) {
      violations.push(`${label}: blocked case requires blockReason`);
    }

    if (calendarCase.status === 'cross-validated') {
      violations.push(...crossValidationContractViolations(calendarCase, label));
    }

    if (!Array.isArray(calendarCase.sources) || calendarCase.sources.length < 2) {
      violations.push(`${label}: expected at least two sources`);
    } else {
      const independenceGroups = new Set();
      for (const [sourceIndex, source] of calendarCase.sources.entries()) {
        const sourceLabel = `${label}: source ${sourceIndex + 1}`;
        if (!isRecord(source)) {
          violations.push(`${sourceLabel}: expected source object`);
          continue;
        }
        if (!isNonEmptyString(source.name)) {
          violations.push(`${sourceLabel}: missing name`);
        }
        if (!normalizeDirectHttpUrl(source.url)) {
          violations.push(`${sourceLabel}: missing traceable url`);
        }
        if (!isNonEmptyString(source.verifiedAt)) {
          violations.push(`${sourceLabel}: missing verification date`);
        } else if (!isValidIsoCalendarDate(source.verifiedAt)) {
          violations.push(`${sourceLabel}: invalid verification date ISO calendar date`);
        } else if (source.verifiedAt > CALENDAR_MAX_VERIFIED_DATE) {
          violations.push(`${sourceLabel}: verification date must not be later than ${CALENDAR_MAX_VERIFIED_DATE}`);
        }
        if (!isNonEmptyString(source.purpose)) {
          violations.push(`${sourceLabel}: missing purpose`);
        }
        const independenceGroup = normalizeIndependenceGroup(source.independenceGroup);
        if (!independenceGroup) {
          violations.push(`${sourceLabel}: missing independenceGroup`);
        } else {
          independenceGroups.add(independenceGroup);
        }
      }
      if (calendarCase.status === 'cross-validated' && independenceGroups.size < 2) {
        violations.push(`${label}: cross-validated case requires two independent source groups`);
      }
    }
  }

  for (const coverage of CALENDAR_REQUIRED_COVERAGE) {
    if (!covered.has(coverage)) violations.push(`missing required coverage: ${coverage}`);
  }
  violations.push(...calendarBoundaryCoverageViolations(document));
  return violations;
}

function calendarGoldenCasesFixture() {
  const fixture = {
    schemaVersion: '1.0.0',
    lastVerified: CALENDAR_MAX_VERIFIED_DATE,
    cases: CALENDAR_REQUIRED_COVERAGE.map((coverage, index) => ({
      id: `fixture-${coverage}`,
      input: { civilDate: `2024-01-${String(index + 1).padStart(2, '0')}` },
      coverage: [coverage],
      expectedOutputFields: ['sampleField'],
      sources: [
        {
          id: `fixture-source-a-${index}`,
          name: `fixture source A ${index}`,
          url: `https://source-a.example.test/${index}`,
          verifiedAt: '2026-07-24',
          purpose: 'first independent verification source',
          independenceGroup: 'source-a',
        },
        {
          id: `fixture-source-b-${index}`,
          name: `fixture source B ${index}`,
          url: `https://source-b.example.test/${index}`,
          verifiedAt: '2026-07-24',
          purpose: 'second independent verification source',
          independenceGroup: 'source-b',
        },
      ],
      status: 'blocked',
      blockReason: 'fixture records a deliberately unresolved research question',
    })),
  };

  const dstCase = fixture.cases.find((calendarCase) => calendarCase.coverage.includes('夏令时'));
  dstCase.input = {
    timeZone: CALENDAR_DST_TIME_ZONE,
    tzdbVersion: CALENDAR_DST_TZDB_VERSION,
    transitionProbes: calendarDstTransitionProbes(),
  };

  const trueSolarCase = fixture.cases.find((calendarCase) => calendarCase.coverage.includes('真太阳时'));
  trueSolarCase.input = calendarTrueSolarInput(CALENDAR_TRUE_SOLAR_REQUIRED_PROBES[0]);

  for (const [index, probe] of CALENDAR_TRUE_SOLAR_REQUIRED_PROBES.slice(1).entries()) {
    fixture.cases.push({
      id: `fixture-真太阳时-${probe.longitudeCoverage}`,
      input: calendarTrueSolarInput(probe),
      coverage: ['真太阳时'],
      expectedOutputFields: ['sampleField'],
      sources: [
        {
          id: `fixture-true-solar-source-a-${index}`,
          name: `fixture true solar source A ${index}`,
          url: `https://true-solar-source-a.example.test/${index}`,
          verifiedAt: '2026-07-24',
          purpose: 'first independent verification source',
          independenceGroup: 'source-a',
        },
        {
          id: `fixture-true-solar-source-b-${index}`,
          name: `fixture true solar source B ${index}`,
          url: `https://true-solar-source-b.example.test/${index}`,
          verifiedAt: '2026-07-24',
          purpose: 'second independent verification source',
          independenceGroup: 'source-b',
        },
      ],
      status: 'blocked',
      blockReason: 'fixture records a deliberately unresolved research question',
    });
  }

  return fixture;
}

function calendarDstTransitionProbes() {
  return JSON.parse(JSON.stringify(CALENDAR_FROZEN_DST_TRANSITIONS));
}

function calendarTrueSolarInput(probe) {
  return { ...probe };
}

function crossValidatedCalendarGoldenCasesFixture() {
  const fixture = calendarGoldenCasesFixture();
  const calendarCase = fixture.cases[0];
  calendarCase.status = 'cross-validated';
  calendarCase.crossValidation = {
    frozenInput: JSON.parse(JSON.stringify(calendarCase.input)),
    comparisonConclusion: 'match',
    normalization: {
      timeScale: 'UTC',
      precisionSeconds: 1,
      toleranceSeconds: 0,
      fieldContracts: {
        sampleField: {
          valueKind: 'discrete',
          type: 'string',
          comparison: 'exact',
        },
      },
    },
    observations: calendarCase.sources.map((source) => ({
      sourceId: source.id,
      output: { sampleField: 'matching fixture output' },
      timeScale: 'UTC',
      precisionSeconds: 1,
    })),
  };
  return fixture;
}

describe('professional rebuild research artifacts', () => {
  it('loads a structured calendar golden-case dataset with the required coverage', async () => {
    const goldenCases = await readCalendarGoldenCases();
    expect(calendarGoldenCasesContractViolations(goldenCases)).toEqual([]);
  });

  it('keeps every current real calendar case blocked until comparable independent outputs exist', async () => {
    const goldenCases = await readCalendarGoldenCases();

    expect(goldenCases.cases.every((calendarCase) => calendarCase.status === 'blocked')).toBe(true);
  });

  it('fails when the calendar golden-case file is absent', async () => {
    await expect(readCalendarGoldenCases('research/does-not-exist-calendar-golden-cases.json'))
      .rejects.toThrow(/ENOENT/);
  });

  it('rejects a calendar case with missing required fields', () => {
    const fixture = calendarGoldenCasesFixture();
    delete fixture.cases[0].input;
    delete fixture.cases[0].expectedOutputFields;

    expect(calendarGoldenCasesContractViolations(fixture)).toEqual(expect.arrayContaining([
      'fixture-春节: missing input object',
      'fixture-春节: missing expectedOutputFields',
    ]));
  });

  it('reports a non-record calendar case exactly once', () => {
    const fixture = calendarGoldenCasesFixture();
    fixture.cases[0] = null;

    const violations = calendarGoldenCasesContractViolations(fixture);
    expect(violations.filter((violation) => violation === 'case 1: expected case object')).toHaveLength(1);
  });

  it('requires two traceable named sources with verification dates and purposes per calendar case', () => {
    const fixture = calendarGoldenCasesFixture();
    fixture.cases[0].sources = [fixture.cases[0].sources[0]];
    delete fixture.cases[1].sources[1].name;
    delete fixture.cases[1].sources[1].verifiedAt;
    delete fixture.cases[2].sources[1].purpose;

    expect(calendarGoldenCasesContractViolations(fixture)).toEqual(expect.arrayContaining([
      'fixture-春节: expected at least two sources',
      'fixture-闰月: source 2: missing name',
      'fixture-闰月: source 2: missing verification date',
      'fixture-节气交界: source 2: missing purpose',
    ]));
  });

  it('rejects top-level and source verification dates later than the frozen baseline', () => {
    const fixture = calendarGoldenCasesFixture();
    fixture.lastVerified = '2026-07-25';
    fixture.cases[0].sources[0].verifiedAt = '2026-07-25';

    expect(calendarGoldenCasesContractViolations(fixture)).toEqual(expect.arrayContaining([
      `golden cases: lastVerified must not be later than ${CALENDAR_MAX_VERIFIED_DATE}`,
      `fixture-春节: source 1: verification date must not be later than ${CALENDAR_MAX_VERIFIED_DATE}`,
    ]));
  });

  it('rejects impossible Gregorian verification dates before comparing the frozen baseline', () => {
    const fixture = calendarGoldenCasesFixture();
    fixture.lastVerified = '2025-99-99';
    fixture.cases[0].sources[0].verifiedAt = '2025-02-30';

    expect(calendarGoldenCasesContractViolations(fixture)).toEqual(expect.arrayContaining([
      'golden cases: invalid lastVerified ISO calendar date',
      'fixture-春节: source 1: invalid verification date ISO calendar date',
    ]));
  });

  it('does not accept a cross-validated case solely because its sources have separate groups', () => {
    const fixture = calendarGoldenCasesFixture();
    fixture.cases[0].status = 'cross-validated';

    expect(calendarGoldenCasesContractViolations(fixture)).toContain(
      'fixture-春节: cross-validated case requires crossValidation object',
    );
  });

  it('requires frozen input, traceable comparable observations, and an explicit match conclusion', () => {
    const fixture = crossValidatedCalendarGoldenCasesFixture();
    const calendarCase = fixture.cases[0];
    calendarCase.crossValidation.frozenInput.civilDate = '2024-01-02';
    calendarCase.crossValidation.comparisonConclusion = 'unresolved';
    calendarCase.crossValidation.observations[0].sourceId = 'unknown-source';
    delete calendarCase.crossValidation.observations[0].output.sampleField;
    calendarCase.crossValidation.observations[0].timeScale = '';
    calendarCase.crossValidation.observations[1].precisionSeconds = null;

    expect(calendarGoldenCasesContractViolations(fixture)).toEqual(expect.arrayContaining([
      'fixture-春节: crossValidation.frozenInput must equal input',
      'fixture-春节: crossValidation.comparisonConclusion must be match',
      'fixture-春节: crossValidation observation 1 references an unknown source',
      'fixture-春节: crossValidation observation 1 output missing sampleField',
      'fixture-春节: crossValidation observation 1 missing timeScale',
      'fixture-春节: crossValidation observation 2 missing precisionSeconds',
    ]));
  });

  it('requires UTC-normalized observations with the frozen precision and field comparability contract', () => {
    const fixture = crossValidatedCalendarGoldenCasesFixture();
    const calendarCase = fixture.cases[0];
    calendarCase.crossValidation.observations[1].timeScale = 'Asia/Shanghai';
    calendarCase.crossValidation.observations[1].precisionSeconds = 86400;
    delete calendarCase.crossValidation.normalization.fieldContracts.sampleField;

    expect(calendarGoldenCasesContractViolations(fixture)).toEqual(expect.arrayContaining([
      'fixture-春节: crossValidation observation 2 timeScale must equal normalized UTC',
      'fixture-春节: crossValidation observation 2 precisionSeconds must equal normalized precision 1',
      'fixture-春节: crossValidation normalization missing field contract for sampleField',
    ]));
  });

  it('rejects a uniformly declared but day-level cross-validation precision', () => {
    const fixture = crossValidatedCalendarGoldenCasesFixture();
    const calendarCase = fixture.cases[0];
    calendarCase.crossValidation.normalization.precisionSeconds = 86400;
    calendarCase.crossValidation.normalization.fieldContracts.sampleField.maximumPrecisionSeconds = 86400;
    for (const observation of calendarCase.crossValidation.observations) {
      observation.precisionSeconds = 86400;
    }

    expect(calendarGoldenCasesContractViolations(fixture)).toContain(
      'fixture-春节: crossValidation normalization precisionSeconds must be 1',
    );
  });

  it('rejects an observation whose output does not match the declared field type', () => {
    const fixture = crossValidatedCalendarGoldenCasesFixture();
    fixture.cases[0].crossValidation.observations[1].output.sampleField = 42;

    expect(calendarGoldenCasesContractViolations(fixture)).toContain(
      'fixture-春节: crossValidation observation 2 output sampleField must have type string',
    );
  });

  it('accepts a discrete field contract without artificial time precision', () => {
    const fixture = crossValidatedCalendarGoldenCasesFixture();
    const contract = fixture.cases[0].crossValidation.normalization.fieldContracts.sampleField;
    contract.valueKind = 'discrete';
    delete contract.maximumPrecisionSeconds;

    expect(calendarGoldenCasesContractViolations(fixture)).toEqual([]);
  });

  it('requires an instant field contract to declare maximum precision in seconds', () => {
    const fixture = crossValidatedCalendarGoldenCasesFixture();
    const contract = fixture.cases[0].crossValidation.normalization.fieldContracts.sampleField;
    contract.valueKind = 'instant';
    contract.timeScale = 'UTC';
    delete contract.maximumPrecisionSeconds;

    expect(calendarGoldenCasesContractViolations(fixture)).toContain(
      'fixture-春节: crossValidation instant field contract sampleField requires maximumPrecisionSeconds',
    );
  });

  it('requires an instant field contract to use UTC', () => {
    const fixture = crossValidatedCalendarGoldenCasesFixture();
    const contract = fixture.cases[0].crossValidation.normalization.fieldContracts.sampleField;
    contract.valueKind = 'instant';
    contract.timeScale = 'TAI';

    expect(calendarGoldenCasesContractViolations(fixture)).toContain(
      'fixture-春节: crossValidation instant field contract sampleField timeScale must be UTC',
    );
  });

  it('requires expected output field names to be unique', () => {
    const fixture = crossValidatedCalendarGoldenCasesFixture();
    fixture.cases[0].expectedOutputFields.push('sampleField');

    expect(calendarGoldenCasesContractViolations(fixture)).toContain(
      'fixture-春节: expectedOutputFields must be unique',
    );
  });

  it('rejects undeclared observation outputs and field contracts', () => {
    const fixture = crossValidatedCalendarGoldenCasesFixture();
    const calendarCase = fixture.cases[0];
    calendarCase.crossValidation.normalization.fieldContracts.uncontracted = {
      valueKind: 'discrete',
      type: 'string',
      comparison: 'exact',
    };
    calendarCase.crossValidation.observations[0].output.uncontracted = 'A';
    calendarCase.crossValidation.observations[1].output.uncontracted = 'B';

    expect(calendarGoldenCasesContractViolations(fixture)).toEqual(expect.arrayContaining([
      'fixture-春节: crossValidation fieldContracts has unexpected field uncontracted',
      'fixture-春节: crossValidation observation 1 output has unexpected field uncontracted',
      'fixture-春节: crossValidation observation 2 output has unexpected field uncontracted',
    ]));
  });

  it('rejects cross-validation output disagreements and requires observations from separate groups', () => {
    const fixture = crossValidatedCalendarGoldenCasesFixture();
    const calendarCase = fixture.cases[0];
    calendarCase.crossValidation.observations[1].sourceId = calendarCase.sources[0].id;
    calendarCase.crossValidation.observations[1].output.sampleField = 'different fixture output';

    expect(calendarGoldenCasesContractViolations(fixture)).toEqual(expect.arrayContaining([
      'fixture-春节: crossValidation observations require two independent source groups',
      'fixture-春节: crossValidation output mismatch for sampleField',
    ]));
  });

  it('normalizes independence groups before every source count', () => {
    const fixture = crossValidatedCalendarGoldenCasesFixture();
    const calendarCase = fixture.cases[0];
    calendarCase.sources[0].independenceGroup = 'source-a';
    calendarCase.sources[1].independenceGroup = ' source-a ';

    expect(calendarGoldenCasesContractViolations(fixture)).toEqual(expect.arrayContaining([
      'fixture-春节: crossValidation observations require two independent source groups',
      'fixture-春节: cross-validated case requires two independent source groups',
    ]));
  });

  it('rejects participating sources whose direct URLs normalize to the same resource', () => {
    const fixture = crossValidatedCalendarGoldenCasesFixture();
    const calendarCase = fixture.cases[0];
    calendarCase.sources[1].url = 'https://SOURCE-A.EXAMPLE.TEST:443/0#duplicate-fragment';

    expect(calendarGoldenCasesContractViolations(fixture)).toContain(
      'fixture-春节: crossValidation participating sources fixture-source-a-0 and fixture-source-b-0 resolve to the same normalized URL',
    );
  });

  it('normalizes a DNS root dot before comparing participating source URLs', () => {
    const fixture = crossValidatedCalendarGoldenCasesFixture();
    const calendarCase = fixture.cases[0];
    calendarCase.sources[1].url = 'https://SOURCE-A.EXAMPLE.TEST.:443/0#root-dot';

    expect(calendarGoldenCasesContractViolations(fixture)).toContain(
      'fixture-春节: crossValidation participating sources fixture-source-a-0 and fixture-source-b-0 resolve to the same normalized URL',
    );
  });

  it('preserves query strings and potentially meaningful path trailing slashes during URL comparison', () => {
    const queryFixture = crossValidatedCalendarGoldenCasesFixture();
    queryFixture.cases[0].sources[0].url = 'https://source-a.example.test/0?variant=a';
    queryFixture.cases[0].sources[1].url = 'https://source-a.example.test/0?variant=b';
    expect(calendarGoldenCasesContractViolations(queryFixture)).toEqual([]);

    const pathFixture = crossValidatedCalendarGoldenCasesFixture();
    pathFixture.cases[0].sources[0].url = 'https://source-a.example.test/0';
    pathFixture.cases[0].sources[1].url = 'https://source-a.example.test/0/';
    expect(calendarGoldenCasesContractViolations(pathFixture)).toEqual([]);
  });

  it('accepts a unique HTTP(S) source after standard URL normalization', () => {
    const fixture = crossValidatedCalendarGoldenCasesFixture();
    fixture.cases[0].sources[1].url = 'HTTPS://SOURCE-B.EXAMPLE.TEST:443/0#source-fragment';

    expect(calendarGoldenCasesContractViolations(fixture)).toEqual([]);
  });

  it('rejects duplicate source ids that make observation references ambiguous', () => {
    const fixture = crossValidatedCalendarGoldenCasesFixture();
    const calendarCase = fixture.cases[0];
    calendarCase.sources[1].id = calendarCase.sources[0].id;
    calendarCase.crossValidation.observations[1].sourceId = calendarCase.sources[0].id;

    expect(calendarGoldenCasesContractViolations(fixture)).toContain(
      'fixture-春节: crossValidation observation 1 references ambiguous duplicate source id fixture-source-a-0',
    );
  });

  it('requires a non-empty source id for every cross-validation observation', () => {
    const fixture = crossValidatedCalendarGoldenCasesFixture();
    const calendarCase = fixture.cases[0];
    calendarCase.sources[1].id = '';
    calendarCase.crossValidation.observations[1].sourceId = '';

    expect(calendarGoldenCasesContractViolations(fixture)).toContain(
      'fixture-春节: crossValidation observation 2 missing sourceId',
    );
  });

  it('requires each participating source to expose a parseable HTTP(S) direct URL', () => {
    const fixture = crossValidatedCalendarGoldenCasesFixture();
    fixture.cases[0].sources[1].url = 'https://%';

    expect(calendarGoldenCasesContractViolations(fixture)).toContain(
      'fixture-春节: crossValidation observation 2 source fixture-source-b-0 requires a parseable HTTP(S) direct URL',
    );
  });

  it('accepts a complete comparable-output contract for a cross-validated case', () => {
    const fixture = crossValidatedCalendarGoldenCasesFixture();

    expect(calendarGoldenCasesContractViolations(fixture)).toEqual([]);
  });

  it('requires per-case and aggregate coverage of every frozen calendar risk', () => {
    const missingCaseCoverage = calendarGoldenCasesFixture();
    missingCaseCoverage.cases[0].coverage = [];
    expect(calendarGoldenCasesContractViolations(missingCaseCoverage))
      .toContain('fixture-春节: missing coverage');

    const missingAggregateCoverage = calendarGoldenCasesFixture();
    missingAggregateCoverage.cases = missingAggregateCoverage.cases
      .filter((calendarCase) => !calendarCase.coverage.includes('夏令时'));
    expect(calendarGoldenCasesContractViolations(missingAggregateCoverage))
      .toContain('missing required coverage: 夏令时');
  });

  it('reports non-array coverage without crashing and continues collecting violations', () => {
    const fixture = calendarGoldenCasesFixture();
    fixture.cases[0].coverage = { bad: true };
    fixture.cases[1].expectedOutputFields = [];

    expect(calendarGoldenCasesContractViolations(fixture)).toEqual(expect.arrayContaining([
      'fixture-春节: missing coverage',
      'fixture-闰月: missing expectedOutputFields',
      'missing required coverage: 春节',
    ]));
  });

  it('requires frozen spring and autumn DST probes for every year from 1986 through 1991', () => {
    const fixture = calendarGoldenCasesFixture();
    const dstCase = fixture.cases.find((calendarCase) => calendarCase.coverage.includes('夏令时'));
    dstCase.input.transitionProbes = dstCase.input.transitionProbes
      .filter(({ year, season }) => year !== 1988 || season !== 'autumn');

    expect(calendarGoldenCasesContractViolations(fixture)).toContain(
      'missing DST transition probe: 1988 autumn',
    );
  });

  it('requires each DST probe to retain its frozen local times and offsets', () => {
    const fixture = calendarGoldenCasesFixture();
    const dstCase = fixture.cases.find((calendarCase) => calendarCase.coverage.includes('夏令时'));
    dstCase.input.transitionProbes[0].before.localDateTime = 'not-a-local-date-time';

    expect(calendarGoldenCasesContractViolations(fixture)).toContain(
      'DST transition probe 1986 spring must match frozen IANA 2026c transition',
    );
  });

  it('requires the frozen Asia/Shanghai tzdata2026c context for the historical DST probes', () => {
    const fixture = calendarGoldenCasesFixture();
    const dstCase = fixture.cases.find((calendarCase) => calendarCase.coverage.includes('夏令时'));
    dstCase.input.timeZone = 'Asia/Tokyo';
    dstCase.input.tzdbVersion = '2026b';
    dstCase.input.transitionProbes = JSON.parse(JSON.stringify(CALENDAR_FROZEN_DST_TRANSITIONS));

    expect(calendarGoldenCasesContractViolations(fixture)).toEqual(expect.arrayContaining([
      'fixture-夏令时: DST input timeZone must be Asia/Shanghai',
      'fixture-夏令时: DST input tzdbVersion must be 2026c',
    ]));
  });

  it('rejects a well-formed but non-frozen DST transition and arbitrary direction label', () => {
    const fixture = calendarGoldenCasesFixture();
    const dstCase = fixture.cases.find((calendarCase) => calendarCase.coverage.includes('夏令时'));
    dstCase.input.transitionProbes = JSON.parse(JSON.stringify(CALENDAR_FROZEN_DST_TRANSITIONS));
    dstCase.input.transitionProbes[0] = {
      ...dstCase.input.transitionProbes[0],
      transitionDirection: 'arbitrary-direction',
      transitionLocalBoundary: '1986-05-04T01:00:00',
      before: {
        localDateTime: '1986-05-04T00:59:59',
        utcOffsetSeconds: 28800,
      },
      after: {
        localDateTime: '1986-05-04T01:00:00',
        utcOffsetSeconds: 28800,
      },
    };

    expect(calendarGoldenCasesContractViolations(fixture)).toContain(
      'DST transition probe 1986 spring must match frozen IANA 2026c transition',
    );
  });

  it('requires the standard meridian control plus western and eastern Equation of Time extreme probes', () => {
    const fixture = calendarGoldenCasesFixture();
    fixture.cases = fixture.cases.filter((calendarCase) => (
      calendarCase.input.equationOfTimeExtremeProbe !== 'november-positive-extreme'
    ));

    expect(calendarGoldenCasesContractViolations(fixture)).toContain(
      'missing true solar time probe: eastern-china-mainland november-positive-extreme',
    );
  });

  it('requires the frozen time-zone context for every true solar time probe', () => {
    const fixture = calendarGoldenCasesFixture();
    const westernProbe = fixture.cases.find((calendarCase) => (
      calendarCase.input?.longitudeCoverage === 'western-china-mainland'
    ));
    westernProbe.input.timeZone = 'Asia/Tokyo';

    expect(calendarGoldenCasesContractViolations(fixture)).toContain(
      'missing true solar time probe: western-china-mainland february-negative-extreme',
    );
  });

  it('requires the frozen coordinate reference system for every true solar time probe', () => {
    const fixture = calendarGoldenCasesFixture();
    const westernProbe = fixture.cases.find((calendarCase) => (
      calendarCase.input?.longitudeCoverage === 'western-china-mainland'
    ));
    delete westernProbe.input.coordinateReferenceSystem;

    expect(calendarGoldenCasesContractViolations(fixture)).toContain(
      'missing true solar time probe: western-china-mainland february-negative-extreme',
    );
  });

  it('labels HKO evidence in Q-03 as single-source and requires comparable independent outputs to close it', async () => {
    const questions = await read('docs/research/open-questions.md');
    const question = exactQuestionSection(questions, 'Q-03', '历法边界与传统规则文本');
    const section = question.lines.join('\n');

    expect(section).toContain('HKO 农历 API 的单源观测');
    expect(section).not.toMatch(/HKO[^\n]*交叉核验/);
    expect(section).toContain('至少两条独立来源');
    expect(section).toContain('同一冻结输入');
    expect(section).toContain('逐字段');
    expect(section).toContain('可比较时标和精度');
    expect(section).toContain('一致比较结论');
  });

  it('rejects calendar cases with an illegal status', () => {
    const fixture = calendarGoldenCasesFixture();
    fixture.cases[0].status = 'pending-review';

    expect(calendarGoldenCasesContractViolations(fixture))
      .toContain('fixture-春节: invalid status pending-review');
  });

  it('reports a cross-validated case with missing expected fields instead of throwing', () => {
    const fixture = crossValidatedCalendarGoldenCasesFixture();
    delete fixture.cases[0].expectedOutputFields;

    expect(calendarGoldenCasesContractViolations(fixture)).toEqual(expect.arrayContaining([
      'fixture-春节: missing expectedOutputFields',
    ]));
  });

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

  it('audits every legacy dependency with the same reviewable fields and known entries', async () => {
    const audit = await read('docs/research/legacy-audit.md');

    for (const [dependency, entries] of Object.entries(LEGACY_DEPENDENCY_AUDIT)) {
      const heading = `### \`${dependency}\``;
      const section = dependencyAuditSection(audit, dependency);

      expect(audit).toContain(heading);
      for (const field of DEPENDENCY_AUDIT_FIELDS) {
        expect(section).toContain(`**${field}：**`);
      }
      for (const entry of entries) {
        expect(section).toContain(entry);
      }
    }
  });

  it('anchors critical ADR constraints inside unique decision blocks', async () => {
    const adr = await read('docs/adr/0001-adult-naming-rebuild-boundaries.md');

    expect(adrDecisionContractViolations(adr)).toEqual([]);
  });

  it('rejects critical ADR text and IDs that exist only under alternatives', () => {
    const misplaced = [
      '# ADR fixture',
      '## 决定',
      '这里没有带 ID 的关键决定。',
      '## 替代方案',
      ...ADR_DECISION_CONTRACTS.flatMap(({ id, terms }) => [
        `### ${id} 仅出现在替代方案`,
        terms.join('；'),
      ]),
    ].join('\n\n');

    const violations = adrDecisionContractViolations(misplaced);
    for (const { id } of ADR_DECISION_CONTRACTS) {
      expect(violations).toContain(`${id}: missing decision block`);
    }
  });

  it('rejects a decision-like top-level heading with appended text', () => {
    const misleadingSection = [
      '# ADR fixture',
      '## 决定性说明',
      ...ADR_DECISION_CONTRACTS.flatMap(({ id, terms }) => [
        `### ${id} 伪决定`,
        terms.join('；'),
      ]),
    ].join('\n\n');

    expect(adrDecisionContractViolations(misleadingSection))
      .toContain('missing exact ## 决定 section');
  });

  for (const { name, fixture, expectedViolations } of ADR_DECISION_BOUNDARY_CASES) {
    it(name, () => {
      expect(adrDecisionContractViolations(fixture())).toEqual(expectedViolations);
    });
  }

  it('rejects source catalog records outside the exact target table', () => {
    expect(sourceCatalogContractViolations(sourceCatalogFixture({ rows: [] })))
      .toContain('目录记录: no data rows');
    expect(sourceCatalogContractViolations(sourceCatalogFixture({ sectionTitle: '附录' })))
      .toContain('missing exact ## 目录记录 section');

    const missingCategoryRows = sourceCatalogRows().filter(([category]) => category !== '传统规则');
    expect(sourceCatalogContractViolations(sourceCatalogFixture({ rows: missingCategoryRows })))
      .toContain('missing source category: 传统规则');

    const missingFieldRows = sourceCatalogRows();
    missingFieldRows[0][4] = '';
    expect(sourceCatalogContractViolations(sourceCatalogFixture({ rows: missingFieldRows })))
      .toContain('历法: missing 直接 URL');
  });

  it('rejects a duplicate exact source-catalog heading', () => {
    const duplicateCatalog = sourceCatalogFixture({
      appendix: `## 目录记录\n\n${markdownTable(RESEARCH_SOURCE_CATALOG_HEADERS, sourceCatalogRows())}`,
    });

    expect(sourceCatalogContractViolations(duplicateCatalog).join('\n'))
      .toContain('duplicate exact ## 目录记录 section: found 2');
  });

  it('rejects a duplicate exact ledger heading', () => {
    const duplicateLedger = ledgerFixture({
      appendix: `## 台账记录\n\n${markdownTable(RESEARCH_LEDGER_HEADERS, ledgerRows())}`,
    });

    expect(ledgerContractViolations(duplicateLedger).join('\n'))
      .toContain('duplicate exact ## 台账记录 section: found 2');
  });

  it('rejects duplicate exact open-question headings', () => {
    const duplicateQuestions = `${openQuestionsFixture()}\n\n${openQuestionsFixture()}`;
    const violations = openQuestionsContractViolations(duplicateQuestions);

    for (const { id, title } of RESEARCH_QUESTION_CONTRACTS) {
      expect(violations.join('\n')).toContain(`duplicate exact ### ${id}：${title} section: found 2`);
    }
  });

  it('rejects ledger blocker claims that only occur outside their asset records', () => {
    for (const asset of RESEARCH_BLOCKED_ASSETS) {
      const wrongStatusRows = ledgerRows();
      wrongStatusRows.find(([entry]) => entry === asset)[8] = '候选';
      expect(ledgerContractViolations(ledgerFixture({
        rows: wrongStatusRows,
        appendix: `## 附录\n\n${asset} 状态：阻塞；许可证边界；血缘结论`,
      }))).toContain(`${asset}: expected 状态为阻塞`);
    }

    const missingBoundaryRows = ledgerRows();
    const glyphRecord = missingBoundaryRows.find(([asset]) => asset === '当前字库');
    glyphRecord[5] = '';
    glyphRecord[6] = '';
    const violations = ledgerContractViolations(ledgerFixture({
      rows: missingBoundaryRows,
      appendix: '## 附录\n\n许可证边界与血缘结论只在这里出现。',
    }));
    expect(violations).toContain('当前字库: missing 许可证/使用条件');
    expect(violations).toContain('当前字库: missing 血缘结论');

    expect(ledgerContractViolations(ledgerFixture({ sectionTitle: '附录' })))
      .toContain('missing exact ## 台账记录 section');
  });

  it('requires every frozen ledger asset in the exact ledger table', () => {
    const rowsWithoutPackages = ledgerRows()
      .filter(([asset]) => !['lunar-javascript', 'cnchar'].includes(asset));
    const violations = ledgerContractViolations(ledgerFixture({ rows: rowsWithoutPackages }));

    expect(violations).toContain('lunar-javascript: expected exactly one asset record, found 0');
    expect(violations).toContain('cnchar: expected exactly one asset record, found 0');
  });

  it('requires implementation-candidate ledger records to retain concrete fields', () => {
    const rows = ledgerRows();
    rows.find(([asset]) => asset === 'lunar-javascript')[5] = '';
    rows.find(([asset]) => asset === 'cnchar')[8] = '';
    const violations = ledgerContractViolations(ledgerFixture({ rows }));

    expect(violations).toContain('lunar-javascript: missing 许可证/使用条件');
    expect(violations).toContain('cnchar: missing 状态');
  });

  it('locks implementation-candidate evidence levels and statuses', () => {
    const rows = ledgerRows();
    rows.find(([asset]) => asset === 'lunar-javascript')[4] = '一级（错误提升）';
    rows.find(([asset]) => asset === 'cnchar')[8] = '已核验可用';
    const violations = ledgerContractViolations(ledgerFixture({ rows }));

    expect(violations).toContain('lunar-javascript: expected 第四级证据等级');
    expect(violations).toContain('cnchar: expected 状态为候选');
  });

  it('locks implementation-candidate disposition and MIT data boundaries', () => {
    const rows = ledgerRows();
    rows.find(([asset]) => asset === 'lunar-javascript')[5] = 'MIT';
    rows.find(([asset]) => asset === 'cnchar')[7] = '可作为事实来源和新核心依赖';
    const violations = ledgerContractViolations(ledgerFixture({ rows }));

    expect(violations).toContain('lunar-javascript: missing MIT package-code/data boundary');
    expect(violations).toContain('cnchar: 处置必须仅限实现/差分验证');
    expect(violations).toContain('cnchar: 处置必须排除事实来源和新核心依赖');
  });

  it('rejects open-question evidence that only occurs in another question or appendix', () => {
    const q01WithoutRoute = RESEARCH_QUESTION_FIELDS.filter((field) => field !== '替代获取路径');
    expect(openQuestionsContractViolations(openQuestionsFixture({
      q01Fields: q01WithoutRoute,
      appendix: '## 附录\n\n- 替代获取路径：散落文本不能关闭 Q-01',
    }))).toContain('Q-01：当前字库、笔画、字义、五行与拼音链路: missing 替代获取路径');
    expect(openQuestionsContractViolations(openQuestionsFixture({ q02Title: '错误问题区段' })))
      .toContain('missing exact ### Q-02：行政区与经纬度 section');
    expect(openQuestionsContractViolations(openQuestionsFixture({
      q01Status: '候选',
      appendix: '## 附录\n\n状态：阻塞；直接证据；替代获取路径；验证方法；关闭条件。',
    }))).toContain('Q-01：当前字库、笔画、字义、五行与拼音链路: expected 状态为阻塞');
  });

  it('requires a seven-module traditional-rule matrix with frozen research statuses', async () => {
    const matrix = await read('docs/research/traditional-rule-matrix.md');

    expect(traditionalRuleContractViolations(matrix)).toEqual([]);
  });

  it('uses an exact machine-readable evidence boundary for every traditional module', async () => {
    const matrix = await read('docs/research/traditional-rule-matrix.md');
    const { error, records } = exactTableRecords(
      matrix,
      '## 模块记录',
      TRADITIONAL_STRUCTURED_RULE_HEADERS,
      '结构化模块记录',
    );

    expect(error).toBeUndefined();
    for (const [module, boundary] of TRADITIONAL_EVIDENCE_BOUNDARIES) {
      expect(records.filter((record) => record[0] === module && record[6] === boundary)).toHaveLength(1);
    }
  });

  it('rejects a source description that contradicts the structured evidence boundary', () => {
    const rows = traditionalRuleRows();
    rows.find(([module]) => module === '子平八字')[1] = '规则级证据全部齐备';

    expect(traditionalRuleContractViolations(traditionalRuleFixture({ rows })))
      .toContain('子平八字: 来源候选/缺口 must match the frozen research description');
  });

  it('rejects supplemental claims outside the exact traditional module table', () => {
    const matrix = traditionalRuleFixture().replace(
      '## 产品边界',
      '补充判定：规则均已确认。\n\n## 产品边界',
    );

    expect(traditionalRuleContractViolations(matrix))
      .toContain('模块记录: unexpected content outside the exact table');
  });

  it('requires rule-level frozen golden cases in the exact traditional evidence and Q-05 closure fields', async () => {
    const [matrix, questions] = await Promise.all([
      read('docs/research/traditional-rule-matrix.md'),
      read('docs/research/open-questions.md'),
    ]);

    expect(traditionalGoldenCaseContractViolations(matrix, questions)).toEqual([]);
  });

  it('does not accept traditional golden-case requirements moved to appendices', () => {
    const matrix = [
      '# 传统规则矩阵 fixture',
      '## 证据范围',
      '只有一般证据说明。',
      '## 附录',
      TRADITIONAL_GOLDEN_CASE_REQUIREMENT,
    ].join('\n\n');
    const questions = [
      '# 开放问题 fixture',
      '### Q-05：传统文本与规则取证',
      '状态：阻塞。',
      '- 关闭条件：只有一般关闭条件。',
      '## 附录',
      '- 关闭条件：规则级冻结黄金样例。',
    ].join('\n\n');

    expect(traditionalGoldenCaseContractViolations(matrix, questions)).toEqual([
      `传统规则证据范围: expected exactly one line: ${TRADITIONAL_GOLDEN_CASE_REQUIREMENT}`,
      'Q-05：传统文本与规则取证: 关闭条件缺少规则级冻结黄金样例',
    ]);
  });

  it('rejects duplicate, extra, enabled, or untraceable traditional module records', () => {
    const rows = traditionalRuleRows();
    rows.push([...rows.find(([module]) => module === '五格')]);
    rows.find(([module]) => module === '子平八字')[8] = '已确认';
    rows.find(([module]) => module === '生肖')[2] = '';
    rows.find(([module]) => module === '生肖')[1] = '只有���糊来源线索';

    const violations = traditionalRuleContractViolations(traditionalRuleFixture({ rows }));
    expect(violations).toEqual(expect.arrayContaining([
      '模块记录: expected exactly 7 rows, found 8',
      '五格: expected exactly one module record, found 2',
      '子平八字: expected 生产状态为研究候选',
      '子平八字: must not claim production enablement or confirmation',
      '生肖: missing 直接 URL',
      '生肖: requires a direct HTTP(S) URL or an explicit source gap',
    ]));
  });

  it('rejects placeholder or non-collection URLs as traditional evidence', () => {
    const rows = traditionalRuleRows();
    for (const [index, row] of rows.entries()) {
      row[2] = `https://example.test/traditions/${index}`;
      row[3] = '固定版本第 1 页';
    }
    rows[0][2] = 'https://blog.example.test/post';
    rows[1][2] = 'https://www.yw11.com/ceming/';
    const violations = traditionalRuleContractViolations(traditionalRuleFixture({ rows }));

    for (const module of TRADITIONAL_RULE_MODULES) {
      expect(violations).toContain(`${module}: direct URL is not an approved verified bibliography/image entry or explicit gap`);
    }
  });

  it('rejects an approved traditional URL paired with a fabricated page marker', () => {
    const rows = traditionalRuleRows();
    rows.find(([module]) => module === '子平八字')[3] = '固定版本第 1 页';

    expect(traditionalRuleContractViolations(traditionalRuleFixture({ rows })))
      .toContain('子平八字: 版本/位置 must match the frozen research version');
  });

  it('rejects fabricated version positions and extra URLs hidden elsewhere in a traditional row', () => {
    const rows = traditionalRuleRows();
    rows.find(([module]) => module === '子平八字')[3] = 'NDLBibID 000007566935；伪造页码第 999 页；额外来源 https://example.test/unverified';

    expect(traditionalRuleContractViolations(traditionalRuleFixture({ rows }))).toEqual(expect.arrayContaining([
      '子平八字: 版本/位置 must match the frozen research version',
      '子平八字: row URL set must match the frozen source set',
    ]));
  });

  it('rejects valid traditional version markers extended with fabricated digits', () => {
    const cases = [
      ['五格', 'NDLBibID 0000007910289'],
      ['大运', '书目年代 [19--]0，规则页未定位'],
    ];

    for (const [module, fabricatedVersion] of cases) {
      const rows = traditionalRuleRows();
      rows.find(([recordedModule]) => recordedModule === module)[3] = fabricatedVersion;
      expect(traditionalRuleContractViolations(traditionalRuleFixture({ rows })), module)
        .toContain(`${module}: 版本/位置 must match the frozen research version`);
    }
  });

  it('does not let an approved bibliography URL overstate rule evidence', () => {
    const rows = traditionalRuleRows();
    const ziping = rows.find(([module]) => module === '子平八字');
    ziping[1] = '该书目已证明本模块公式正确';
    ziping[5] = '无需更多证据';

    expect(traditionalRuleContractViolations(traditionalRuleFixture({ rows }))).toEqual(expect.arrayContaining([
      '子平八字: 所需证据等级 must require unresolved rule-level evidence',
      '子平八字: must not overstate bibliography/image evidence as confirmed or production-ready',
    ]));
  });

  it('requires premises and executable rules instead of accepting the word rule-level alone', () => {
    const rows = traditionalRuleRows();
    const sancai = rows.find(([module]) => module === '三才');
    sancai[5] = '至少二级可引用版本的规则级文本，补齐定义、版本差异、争议、许可和独立测试';

    expect(traditionalRuleContractViolations(traditionalRuleFixture({ rows })))
      .toContain('三才: 所需证据等级 must require unresolved rule-level evidence');
  });

  it('rejects closed-gap claims and overstatement hidden outside source fields', () => {
    const rows = traditionalRuleRows();
    rows.find(([module]) => module === '子平八字')[1] = '书目候选仅作线索；规则缺口已关闭';
    rows.find(([module]) => module === '五格')[3] += '；该书目已证明公式正确';
    rows.find(([module]) => module === '三才')[9] = '无需更多证据';
    rows.find(([module]) => module === '生肖')[4] = '生产可用';
    rows.find(([module]) => module === '神煞')[1] = '书目候选仅作线索；规则已经没有缺口';
    const violations = traditionalRuleContractViolations(traditionalRuleFixture({ rows }));

    for (const module of ['子平八字', '五格', '三才', '生肖', '神煞']) {
      expect(violations).toContain(`${module}: must not overstate bibliography/image evidence as confirmed or production-ready`);
    }
  });

  it('accepts the verified Waseda image entry only with its frozen collection marker', () => {
    const rows = traditionalRuleRows();
    const ziping = rows.find(([module]) => module === '子平八字');
    ziping[2] = TRADITIONAL_VERIFIED_SOURCE_URLS.qiongtong;

    expect(traditionalRuleContractViolations(traditionalRuleFixture({ rows }))).toEqual([]);
  });

  it('accepts an explicit source gap but does not accept product boundaries moved to an appendix', () => {
    const rows = traditionalRuleRows();
    const zodiac = rows.find(([module]) => module === '生肖');
    zodiac[2] = '缺口：尚无可核验直接 URL';
    expect(traditionalRuleContractViolations(traditionalRuleFixture({ rows }))).toEqual([]);

    const requiredBoundary = TRADITIONAL_PRODUCT_BOUNDARIES[0];
    const misplaced = traditionalRuleFixture({
      productBoundaries: TRADITIONAL_PRODUCT_BOUNDARIES.slice(1),
      appendix: `## 附录\n\n${requiredBoundary}`,
    });
    expect(traditionalRuleContractViolations(misplaced))
      .toContain(`产品边界: expected exactly one line: ${requiredBoundary}`);
  });

  it('requires 3 to 5 traceable first-party competitor-page observations', async () => {
    const audit = await read('docs/research/competitor-audit.md');

    expect(competitorAuditContractViolations(audit)).toEqual([]);
  });

  it('rejects duplicate competitor pages, incomplete rows, invalid dates, and unsupported statuses', () => {
    const rows = competitorAuditRows();
    rows[1][0] = rows[0][0];
    rows[1][1] = rows[0][1];
    rows[1][5] = '';
    rows[1][9] = '已确认真值';
    rows[2][2] = '2026-02-30';
    rows[2][8] = '可以学习内容';

    const violations = competitorAuditContractViolations(competitorAuditFixture({ rows }));
    expect(violations).toEqual(expect.arrayContaining([
      '起名网/姓名大全与测名入口: expected a unique product/page record, found 2',
      '起名网/姓名大全与测名入口: duplicate direct URL already used by 起名网/姓名大全与测名入口',
      '起名网/姓名大全与测名入口: missing 隐私观察',
      '起名网/姓名大全与测名入口: invalid 证据状态',
      '卜易居/姓名测试入口: invalid 访问日期',
      '卜易居/姓名测试入口: 禁止复制内容 must explicitly prohibit copying',
    ]));
  });

  it('does not allow unverified or arbitrary pages to replace the three frozen competitor observations', () => {
    const rows = competitorAuditRows().map((row) => [...row]);
    for (const row of rows) row[9] = '入口候选（未核验）';

    expect(competitorAuditContractViolations(competitorAuditFixture({ rows }))).toEqual(expect.arrayContaining(
      COMPETITOR_VERIFIED_PAGE_CONTRACTS.map(({ productPage }) => (
        `${productPage}: expected exactly one frozen verified page record, found 0`
      )),
    ));
  });

  it('rejects a changed domain, downgraded status, or reused page in a frozen competitor record', () => {
    const changedDomainRows = competitorAuditRows();
    changedDomainRows[0][1] = 'https://www.yw11.example.test/ceming/';
    expect(competitorAuditContractViolations(competitorAuditFixture({ rows: changedDomainRows })))
      .toContain('起名网/姓名大全与测名入口: expected exactly one frozen verified page record, found 0');

    const downgradedRows = competitorAuditRows();
    downgradedRows[1][9] = '入口候选（未核验）';
    expect(competitorAuditContractViolations(competitorAuditFixture({ rows: downgradedRows })))
      .toContain('美名腾/智能起名官网首页: expected exactly one frozen verified page record, found 0');

    const reusedPageRows = competitorAuditRows();
    reusedPageRows[2][1] = reusedPageRows[0][1];
    expect(competitorAuditContractViolations(competitorAuditFixture({ rows: reusedPageRows })))
      .toContain('卜易居/姓名测试入口: expected exactly one frozen verified page record, found 0');
  });

  it('rejects competitor audit principles that exist only in an appendix or wrong section', () => {
    const requiredBoundary = COMPETITOR_AUDIT_BOUNDARIES[0];
    const misplaced = competitorAuditFixture({
      auditBoundaries: COMPETITOR_AUDIT_BOUNDARIES.slice(1),
      appendix: `## 附录\n\n${requiredBoundary}`,
    });
    expect(competitorAuditContractViolations(misplaced))
      .toContain(`审计边界: expected exactly one line: ${requiredBoundary}`);

    expect(competitorAuditContractViolations(competitorAuditFixture({ sectionTitle: '附录' })))
      .toContain('missing exact ## 公开页面记录 section');
  });

  it('locks Q-05 and Q-06 to exact headings, fields, and blocked status', async () => {
    const questions = await read('docs/research/open-questions.md');
    const violations = openQuestionsContractViolations(questions);

    expect(violations).not.toContain('missing exact ### Q-05：传统文本与规则取证 section');
    expect(violations).not.toContain('missing exact ### Q-06：同类产品公开声明与隐私证据限制 section');
    expect(violations.filter((violation) => /Q-0[56]/.test(violation))).toEqual([]);
  });

  it('requires every frozen Q-05 evidence entry and version marker', async () => {
    const questions = await read('docs/research/open-questions.md');
    const q05 = { id: 'Q-05', title: '传统文本与规则取证' };
    const requiredEvidence = [
      'docs/research/traditional-rule-matrix.md',
      ...Object.values(TRADITIONAL_VERIFIED_SOURCE_URLS),
    ];
    const requiredVersions = [
      '2026-07-25', '1735', '12 册', '[19--]', '1929-06', '文庫19 F0111',
      'SSL 连接超时', '未取得页面修订 ID',
    ];

    for (const token of requiredEvidence) {
      const mutated = replaceExactQuestionFieldValue(
        questions, q05.id, q05.title, '直接证据', (value) => value.replace(token, ''),
      );
      expect(openQuestionsContractViolations(mutated), token)
        .toContain('Q-05：传统文本与规则取证: 直接证据 semantic contract failed');
    }
    for (const token of requiredVersions) {
      const mutated = replaceExactQuestionFieldValue(
        questions, q05.id, q05.title, '版本或日期', (value) => value.replace(token, ''),
      );
      expect(openQuestionsContractViolations(mutated), token)
        .toContain('Q-05：传统文本与规则取证: 版本或日期 semantic contract failed');
    }
  });

  it('does not accept Q-05 URL prefixes or numeric version prefixes', async () => {
    const questions = await read('docs/research/open-questions.md');
    const q05 = { id: 'Q-05', title: '传统文本与规则取证' };
    for (const url of Object.values(TRADITIONAL_VERIFIED_SOURCE_URLS)) {
      const mutated = replaceExactQuestionFieldValue(
        questions, q05.id, q05.title, '直接证据', (value) => value.replace(url, `${url}fabricated`),
      );
      expect(openQuestionsContractViolations(mutated), url)
        .toContain('Q-05：传统文本与规则取证: 直接证据 semantic contract failed');
    }
    for (const [marker, fabricated] of [['1735', '17350'], ['12 册', '112 册'], ['1929-06', '1929-060']]) {
      const mutated = replaceExactQuestionFieldValue(
        questions, q05.id, q05.title, '版本或日期', (value) => value.replace(marker, fabricated),
      );
      expect(openQuestionsContractViolations(mutated), fabricated)
        .toContain('Q-05：传统文本与规则取证: 版本或日期 semantic contract failed');
    }
  });

  it('rejects extra Q-05/Q-06 evidence URLs and negated Q-05 version facts', async () => {
    const questions = await read('docs/research/open-questions.md');
    const extraUrl = replaceExactQuestionFieldValue(
      questions,
      'Q-05',
      '传统文本与规则取证',
      '直接证据',
      (value) => `${value}；https://example.test/unverified`,
    );
    expect(openQuestionsContractViolations(extraUrl))
      .toContain('Q-05：传统文本与规则取证: 直接证据 semantic contract failed');

    const extraCompetitorUrl = replaceExactQuestionFieldValue(
      questions,
      'Q-06',
      '同类产品公开声明与隐私证据限制',
      '直接证据',
      (value) => `${value}；https://example.test/unverified`,
    );
    expect(openQuestionsContractViolations(extraCompetitorUrl))
      .toContain('Q-06：同类产品公开声明与隐私证据限制: 直接证据 semantic contract failed');

    const negatedVersions = replaceExactQuestionFieldValue(
      questions,
      'Q-05',
      '传统文本与规则取证',
      '版本或日期',
      () => '2026-07-25；并非 1735；并非 12 册；并非 [19--]；并非 1929-06；并非文庫19 F0111；未发生 SSL 连接超时；并非“未取得页面修订 ID”。',
    );
    expect(openQuestionsContractViolations(negatedVersions))
      .toContain('Q-05：传统文本与规则取证: 版本或日期 semantic contract failed');
  });

  it('rejects a rule-proof claim appended to the frozen Q-05 direct evidence', async () => {
    const questions = await read('docs/research/open-questions.md');
    const overstated = replaceExactQuestionFieldValue(
      questions,
      'Q-05',
      '传统文本与规则取证',
      '直接证据',
      (value) => `${value} 上述书目已证明规则正确。`,
    );

    expect(openQuestionsContractViolations(overstated))
      .toContain('Q-05：传统文本与规则取证: 直接证据 semantic contract failed');
  });

  it('requires the complete Q-05 rule-level closure contract', async () => {
    const questions = await read('docs/research/open-questions.md');
    const q05 = { id: 'Q-05', title: '传统文本与规则取证' };
    const requiredTerms = [
      '固定文本版本', '规则级位置', '可复查引文', '流派与前提', '可执行公式',
      '版本差异', '争议', '许可/展示边界', '独立测试', '规则级冻结黄金样例',
      '单独关闭', '撤回', '未满足前', 'Alpha 全部不启用',
    ];

    for (const token of requiredTerms) {
      const mutated = replaceExactQuestionFieldValue(
        questions, q05.id, q05.title, '关闭条件', (value) => value.replace(token, ''),
      );
      expect(openQuestionsContractViolations(mutated), token)
        .toContain('Q-05：传统文本与规则取证: 关闭条件 semantic contract failed');
    }
  });

  it('requires the complete Q-06 observable-evidence and permanent-exclusion contract', async () => {
    const questions = await read('docs/research/open-questions.md');
    const q06 = { id: 'Q-06', title: '同类产品公开声明与隐私证据限制' };
    const requiredTerms = [
      '相应第一方页面', '访问日期', '可见事实', '隐私/声明边界', '永久标作未知',
      '传统规则', '评分', '字库', '准确性真值',
    ];

    for (const token of requiredTerms) {
      const mutated = replaceExactQuestionFieldValue(
        questions, q06.id, q06.title, '关闭条件', (value) => value.replace(token, ''),
      );
      expect(openQuestionsContractViolations(mutated), token)
        .toContain('Q-06：同类产品公开声明与隐私证据限制: 关闭条件 semantic contract failed');
    }
  });

  it('keeps Q-05 and Q-06 blocked with an exact machine-readable close decision', async () => {
    const questions = await read('docs/research/open-questions.md');
    for (const { id, title } of RESEARCH_QUESTION_CONTRACTS.filter(({ id }) => id === 'Q-05' || id === 'Q-06')) {
      const section = exactQuestionSection(questions, id, title);
      expect(section.error).toBeUndefined();
      expect(section.lines.filter((line) => line === '- 关闭判定：不得关闭。')).toHaveLength(1);
    }
  });

  it('rejects a missing or relaxed Q-05/Q-06 machine close decision', () => {
    const fixture = openQuestionsFixture({
      questionOverrides: {
        'Q-05': { closeDecision: '可以关闭。' },
        'Q-06': { closeDecision: null },
      },
    });
    const violations = openQuestionsContractViolations(fixture);

    expect(violations).toContain('Q-05：传统文本与规则取证: expected 关闭判定为不得关闭');
    expect(violations).toContain('Q-06：同类产品公开声明与隐私证据限制: expected 关闭判定为不得关闭');
  });

  it('rejects unknown supplemental lines in the frozen Q-05/Q-06 sections', () => {
    const fixture = openQuestionsFixture().replace(
      BLOCKED_CLOSE_DECISION_LINE,
      `${BLOCKED_CLOSE_DECISION_LINE}\n\n- 补充判定：可以关闭，Alpha 可启用。`,
    );

    expect(openQuestionsContractViolations(fixture))
      .toContain('Q-05：传统文本与规则取证: unexpected line outside frozen fields');
  });

  it('rejects negated Q-05 requirements and partial Q-06 exclusions', async () => {
    const questions = await read('docs/research/open-questions.md');
    const negatedQ05 = replaceExactQuestionFieldValue(
      questions,
      'Q-05',
      '传统文本与规则取证',
      '关闭条件',
      (value) => value.replace('每个拟启用模块都逐条具备', '每个拟启用模块无需逐条具备'),
    );
    expect(openQuestionsContractViolations(negatedQ05))
      .toContain('Q-05：传统文本与规则取证: 关闭条件 semantic contract failed');

    const partialQ06 = replaceExactQuestionFieldValue(
      questions,
      'Q-06',
      '同类产品公开声明与隐私证据限制',
      '关闭条件',
      (value) => value.replace(
        '永远不得作为传统规则、评分、字库或准确性真值来源',
        '永远不得作为传统规则；评分、字库或准确性真值允许作为来源',
      ),
    );
    expect(openQuestionsContractViolations(partialQ06))
      .toContain('Q-06：同类产品公开声明与隐私证据限制: 关闭条件 semantic contract failed');
  });

  it('rejects compliant closure text followed by a contradictory override', async () => {
    const questions = await read('docs/research/open-questions.md');
    const overriddenQ05 = replaceExactQuestionFieldValue(
      questions,
      'Q-05',
      '传统文本与规则取证',
      '关闭条件',
      (value) => `${value} 以上要求均已废止，Alpha 可以启用。`,
    );
    expect(openQuestionsContractViolations(overriddenQ05))
      .toContain('Q-05：传统文本与规则取证: 关闭条件 semantic contract failed');

    const overriddenQ06 = replaceExactQuestionFieldValue(
      questions,
      'Q-06',
      '同类产品公开声明与隐私证据限制',
      '关闭条件',
      (value) => `${value} 以上限制已经废止，同类产品可以作为准确性真值来源。`,
    );
    expect(openQuestionsContractViolations(overriddenQ06))
      .toContain('Q-06：同类产品公开声明与隐私证据限制: 关闭条件 semantic contract failed');
  });

  it('rejects Q-05/Q-06 evidence moved to an appendix, duplicate fields, or non-blocked status', () => {
    const q05Fields = RESEARCH_QUESTION_FIELDS.filter((field) => field !== '缺口');
    const fixture = openQuestionsFixture({
      questionOverrides: {
        'Q-05': { fields: [...q05Fields, '直接证据'] },
        'Q-06': { status: '研究候选' },
      },
      appendix: '## 附录\n\n- 缺口：散落文字不能补齐 Q-05。',
    });
    const violations = openQuestionsContractViolations(fixture);

    expect(violations).toContain('Q-05：传统文本与规则取证: missing 直接证据');
    expect(violations).toContain('Q-05：传统文本与规则取证: missing 缺口');
    expect(violations).toContain('Q-06：同类产品公开声明与隐私证据限制: expected 状态为阻塞');
  });

  it('rejects non-empty placeholder text that lacks Q-05/Q-06 evidence semantics', () => {
    const placeholders = (id) => Object.fromEntries(
      RESEARCH_QUESTION_FIELDS.map((field) => [field, `${id} 的值`]),
    );
    const violations = openQuestionsContractViolations(openQuestionsFixture({
      questionOverrides: {
        'Q-05': { fieldValues: placeholders('Q-05') },
        'Q-06': { fieldValues: placeholders('Q-06') },
      },
    }));

    expect(violations).toEqual(expect.arrayContaining([
      'Q-05：传统文本与规则取证: 直接证据 semantic contract failed',
      'Q-05：传统文本与规则取证: 版本或日期 semantic contract failed',
      'Q-05：传统文本与规则取证: 缺口 semantic contract failed',
      'Q-05：传统文本与规则取证: 替代获取路径 semantic contract failed',
      'Q-05：传统文本与规则取证: 验证方法 semantic contract failed',
      'Q-05：传统文本与规则取证: 关闭条件 semantic contract failed',
      'Q-06：同类产品公开声明与隐私证据限制: 直接证据 semantic contract failed',
      'Q-06：同类产品公开声明与隐私证据限制: 版本或日期 semantic contract failed',
      'Q-06：同类产品公开声明与隐私证据限制: 缺口 semantic contract failed',
      'Q-06：同类产品公开声明与隐私证据限制: 替代获取路径 semantic contract failed',
      'Q-06：同类产品公开声明与隐私证据限制: 验证方法 semantic contract failed',
      'Q-06：同类产品公开声明与隐私证据限制: 关闭条件 semantic contract failed',
    ]));
  });

  it('does not accept valid Q-05 version semantics moved to an appendix', () => {
    const q05FieldValues = researchQuestionSemanticFieldValues('Q-05');
    q05FieldValues['版本或日期'] = '2026-02-30；没有真实版本标识';
    const fixture = openQuestionsFixture({
      questionOverrides: { 'Q-05': { fieldValues: q05FieldValues } },
      appendix: '## 附录\n\n- 版本或日期：2026-07-25；NDLBibID 000007566935',
    });

    expect(openQuestionsContractViolations(fixture))
      .toContain('Q-05：传统文本与规则取证: 版本或日期 semantic contract failed');
  });

  it('keeps source records traceable and blocks opaque legacy datasets', async () => {
    const [catalog, ledger, questions] = await Promise.all([
      read('docs/research/source-catalog.md'),
      read('docs/research/data-license-ledger.md'),
      read('docs/research/open-questions.md'),
    ]);
    expect(sourceCatalogContractViolations(catalog)).toEqual([]);
    expect(ledgerContractViolations(ledger)).toEqual([]);
    expect(openQuestionsContractViolations(questions)).toEqual([]);
  });

  it('records the verified CC-CEDICT license without overstating its readiness', async () => {
    const catalog = await read('docs/research/source-catalog.md');
    const record = catalogRecords(catalog).records
      .find(([, sourceName]) => sourceName.includes('CC-CEDICT'));

    expect(record).toBeDefined();
    expect(record?.[4]).toBe('https://www.mdbg.net/chinese/dictionary?page=cc-cedict');
    expect(record?.[5]).toMatch(/^第四级/);
    expect(record?.[6]).toContain('Creative Commons Attribution-Share Alike 3.0 License');
    expect(record?.[6]).toContain('https://cc-cedict.org/wiki/');
    expect(record?.[8]).toBe('阻塞');
  });

});
