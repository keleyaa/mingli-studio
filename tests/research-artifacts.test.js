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
const BASELINE_EXIT_GATE_HEADERS = [
  '门槛', '证据文件', '状态', '阻塞原因或结论', '负责人', '解除条件',
  '是否允许进入计算核心 Alpha',
];
const BASELINE_EXIT_GATES = [
  'legacy 审计',
  '来源目录',
  '许可证台账',
  '历法黄金样例',
  '传统规则矩阵',
  '竞品审计',
  '未决问题',
  '下一阶段许可',
];
const BASELINE_EXIT_REPORT_STATES = ['阻塞', '通过'];
const BASELINE_EXIT_GATE_STATES = ['阻塞', '通过'];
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
const TASK5_LAST_VERIFIED_DATE = '2026-07-25';
const TRADITIONAL_RULE_HEADERS = [
  '模块', '来源候选/缺口', '直接 URL', '版本/位置', '流派', '所需证据等级',
  '证据边界', '与姓名选择的关系', '生产状态', '争议', 'Alpha 决定', '产品显示约束',
];
const TRADITIONAL_STRUCTURED_RULE_HEADERS = [...TRADITIONAL_RULE_HEADERS];
const TRADITIONAL_VERIFIED_SOURCE_URLS = {
  sanming: 'https://ndlsearch.ndl.go.jp/books/R100000002-I000007566935',
  yuanhai: 'https://ndlsearch.ndl.go.jp/books/R100000136-I1970304959960398639',
  kumasaki: 'https://ndlsearch.ndl.go.jp/books/R100000002-I000000791028',
  qiongtong: 'https://www.wul.waseda.ac.jp/kotenseki/html/bunko19/bunko19_f0111/',
};
// This is the machine-enforced projection of the reviewed research document. A legitimate
// research update must review both this contract and the human-readable document diff.
const TASK5_TRADITIONAL_ROWS = [
  [
    '子平八字',
    '国立国会图书馆《三命通會12卷》书目与早稻田《窮通宝鑑欄江綱》影像入口；具体规则、页码和版本对读仍有缺口',
    TRADITIONAL_VERIFIED_SOURCE_URLS.sanming,
    'NDLBibID 000007566935，1735，12 册；早稻田文庫19 F0111 为另一版本线索',
    '子平法内部流派尚未冻结',
    '至少二级固定或可引用版本的规则级文本，完成规则级位置、前提、公式、争议、许可与独立测试',
    '仅书目/影像入口，不证明规则',
    '关闭后也只能提供出生资料相关的独立文化解释，不得自动把所谓喜忌或五行映射成用字决定',
    '研究候选',
    '版本、格局、强弱、用神、换日和时刻口径可能分歧，尚未形成规则清单',
    'Alpha 不启用',
    '独立显示来源、版本、流派、证据状态、争议和限制；不得伪装为科学结论',
  ],
  [
    '五格',
    '国立国会图书馆有熊崎健翁 1929 年《姓名の神秘：運命判斷》书目线索；未核读正文，五格公式、笔画口径及中文传播链有缺口',
    TRADITIONAL_VERIFIED_SOURCE_URLS.kumasaki,
    'NDLBibID 000000791028，實業之日本社，1929-06；未取得可引用规则位置',
    '熊崎式姓名判断只是待证来源线索，未冻结为本项目流派',
    '至少二级可引用版本的规则级文本，补齐适用前提、公式原文、页码、笔画字表口径、传播链、版本差异、争议、许可和独立测试',
    '仅书目/影像入口，不证明规则',
    '即使关闭也只能作为与现代姓名质量分离的附加解释，不能主导姓名选择',
    '阻塞',
    '简繁与新旧字形的笔画口径、公式版本和跨语言移植均未解决',
    'Alpha 不启用',
    '必须独立显示口径和争议；不得把数字结果合并为综合吉凶分',
  ],
  [
    '三才',
    '与五格共用的熊崎式书目线索不能证明三才定义、表格或与五格的独立关系；规则级来源缺口',
    TRADITIONAL_VERIFIED_SOURCE_URLS.kumasaki,
    '同一书目记录，不是第二条独立证据；正文和规则位置未核读',
    '熊崎式相关线索，具体派别与中文版本未确认',
    '至少二级可引用版本的规则级文本，补齐适用前提、三才定义、可执行组合规则、组合表来源、版本差异、争议、许可和独立测试',
    '仅书目/影像入口，不证明规则',
    '只能作为单独附加解释，不得借五格已计算而自动启用，也不得决定候选排序',
    '阻塞',
    '组合表、吉凶映射、与五格的依赖边界及中文版本来源均不明',
    'Alpha 不启用',
    '与五格分栏显示来源和证据状态；不得共用一个不透明分数',
  ],
  [
    '生肖',
    '未取得可引用的“生肖—姓名用字”规则文本、固定版本、流派和规则级位置，存在明确来源缺口',
    '缺口：尚无可核验直接 URL',
    '未定位版本或位置',
    '未确认；不得把民俗汇编默认为统一流派',
    '至少二级固定或版本明确的规则级原始/可靠整理文本，并有逐条规则、前提、反例、争议、许可和独立测试',
    '无可核验来源，不证明规则',
    '即使关闭也只能作为可选择的民俗附加解释，不能排除常用字或覆盖成人现实偏好',
    '阻塞',
    '不同民俗资料的宜忌对应、地域和时代差异尚无可审计边界',
    'Alpha 不启用',
    '默认不显示；以后若启用须明确称为民俗解释并允许完全关闭',
  ],
  [
    '神煞',
    '《三命通会》书目只能作为后续定位线索；本轮未核读神煞原文、页码和计算前提，规则级来源有缺口',
    TRADITIONAL_VERIFIED_SOURCE_URLS.sanming,
    'NDLBibID 000007566935；仅书目元数据，未定位具体卷页',
    '子平文献内神煞系统，名称与取法的流派差异未冻结',
    '至少二级固定版本的规则级引文，记录前提、算法、冲突、许可和独立测试',
    '仅书目/影像入口，不证明规则',
    '与姓名选择没有已证明的直接关系；不得借神煞标签自动加减姓名分数',
    '阻塞',
    '同名神煞的取法、重要性和解释常有差异，且容易被包装为确定性事件预测',
    'Alpha 不启用',
    '若未来研究展示，只能逐项说明来源与不确定性，不显示灾祸或必然结果',
  ],
  [
    '大运',
    '国立国会图书馆《淵海子平》版本书目可作文本定位线索；顺逆、起运、历法和时刻精度规则尚未定位',
    TRADITIONAL_VERIFIED_SOURCE_URLS.yuanhai,
    '《新刊合併官板音義評註淵海子平》5 卷，千頃堂書局，[19--]；无可引用规则页',
    '子平大运法；性别、阴阳、顺逆和起运口径未冻结',
    '至少二级固定版本的规则级文本，补齐前提、算法、版本差异、口径争议、许可、独立历法/时区证据、可复现计算和边界测试',
    '仅书目/影像入口，不证明规则',
    '属于时间变化解释，不是姓名质量事实；不得用于宣称某名字会改变人生阶段',
    '阻塞',
    '性别输入、顺逆、起运时点、节气精度、未知出生时间和流派差异均未关闭',
    'Alpha 不启用',
    '不展示时间预测；未知出生时间不得补默认时刻或启用依赖时柱的结论',
  ],
  [
    '流年',
    '《三命通会》与《渊海子平》书目仅为后续检索线索；逐年规则、与大运交互及规则位置均有缺口',
    TRADITIONAL_VERIFIED_SOURCE_URLS.sanming,
    '仅书目层核验；没有冻结卷页、公式或版本对读',
    '子平流年法；与大运、命局交互口径未冻结',
    '至少二级固定版本的规则级文本，补齐前提、可执行交互规则、版本差异、口径争议、许可、固定历法输入和独立测试',
    '仅书目/影像入口，不证明规则',
    '不能据此为姓名设置年度吉凶，也不能把改名与未来事件作因果绑定',
    '阻塞',
    '流年边界、交互权重、事件化解释和确定性表述风险均未解决',
    'Alpha 不启用',
    '不展示年度运势或事件预测；未来研究也必须与姓名建议完全分层',
  ],
];
const TRADITIONAL_RULE_MODULES = TASK5_TRADITIONAL_ROWS.map(([module]) => module);
const TRADITIONAL_EVIDENCE_BOUNDARIES = new Map(
  TASK5_TRADITIONAL_ROWS.map((row) => [row[0], row[6]]),
);
const Q05_DIRECT_EVIDENCE_CONTRACT = '传统模块矩阵 `docs/research/traditional-rule-matrix.md`；国立国会图书馆《三命通會12卷》书目 https://ndlsearch.ndl.go.jp/books/R100000002-I000007566935 、《新刊合併官板音義評註淵海子平》书目 https://ndlsearch.ndl.go.jp/books/R100000136-I1970304959960398639 、熊崎健翁《姓名の神秘：運命判斷》书目 https://ndlsearch.ndl.go.jp/books/R100000002-I000000791028 ；早稻田大学《窮通宝鑑欄江綱》馆藏与影像入口 https://www.wul.waseda.ac.jp/kotenseki/html/bunko19/bunko19_f0111/ 。';
const Q05_VERSION_CONTRACT = `上述直接页面于 ${TASK5_LAST_VERIFIED_DATE} 核验；`
  + 'NDL 的《三命通會12卷》记录为 1735、12 册，《淵海子平》候选记录年代为 `[19--]`，《姓名の神秘：運命判斷》记录为 1929-06；早稻田页面馆藏号为“文庫19 F0111”且出版地、出版者不明。中文维基文库 API 同日两次 SSL 连接超时，未取得页面修订 ID。';
const Q05_CLOSE_CONTRACT = '每个拟启用模块都逐条具备固定文本版本、规则级位置、可复查引文、流派与前提、可执行公式、版本差异、争议、许可/展示边界、规则级冻结黄金样例和独立测试；黄金样例还须与正例、反例和边界测试分别登记，模块可以单独关闭和撤回。未满足前，子平八字最多保持研究候选，其他模块保持阻塞，Alpha 全部不启用。';
const TRADITIONAL_PRODUCT_BOUNDARIES = [
  '传统解释是文化解释。',
  '每个模块独立取证、独立关闭。',
  '不得输出不透明综合吉凶分。',
  '不得作确定性改命或科学预测承诺。',
  'Alpha 当前不得启用任何未关闭规则。',
  '子平八字的“研究候选”不等于生产规则。',
  '成人改名与新生儿场景不得混用。',
  '即使未来某一模块关闭证据缺口，也只能单独启用和单独撤回；不能以一个模块的证据为另一个模块背书。成人改名需要同时展示保留原名、非证件使用和正式变更的现实成本，不得把新生儿命名的决策条件套用到成人。',
];
const TRADITIONAL_GOLDEN_CASE_REQUIREMENT = '每条拟启用规则还必须建立规则级冻结黄金样例；黄金样例不能由正例、反例、边界测试或独立测试替代。';
const COMPETITOR_AUDIT_HEADERS = [
  '产品/页面', '直接 URL', '访问日期', '可观察流程', '公开来源/声明', '隐私观察',
  '可解释性', '可借鉴边界', '禁止复制内容', '证据状态',
];
// Keep this explicit rather than hashing it so factual research changes remain reviewable.
const TASK5_COMPETITOR_ROWS = [
  [
    '起名网/姓名大全与测名入口',
    'https://www.yw11.com/ceming/',
    TASK5_LAST_VERIFIED_DATE,
    '无需登录可浏览；页面提供姓名、性别、出生时间输入，并从公开表单进入测名；导航另列成人改名与八字起名入口。本次未提交表单。',
    '页面自述为原起名网官网，并声明提供在线测名打分服务；这些均仅按页面公开声明记录，未独立验证。',
    '公开表单拟收集姓名、性别、出生时间；当前页未观察到就近说明处理用途、保存期限或删除路径，本次未核验后台行为。',
    '页面标出八字与测名等功能类别，但当前入口未公开完整规则、权重、版本、逐项来源或不确定性。',
    '只借鉴敏感字段分组、提交前提示与成人场景独立入口；本项目应本地优先、最小收集并显式处理未知出生时间，不承接其评分或效用声明。',
    '不得复制该页评分、字库、报告模板、流程文案或营销文案。',
    '已核验公开页',
  ],
  [
    '美名腾/智能起名官网首页',
    'https://www.meimingteng.com/',
    TASK5_LAST_VERIFIED_DATE,
    '无需登录可浏览首页；公开入口将自助起名改名、姓名测试、专家服务等分区，并提供登录、注册与会员入口。本次未登录、注册、付费或提交信息。',
    '页面宣称起名与测名会涉及五行、生肖、五格、诗词或字义等维度，并将部分方法表述为自有方法；这里只记录其自述，不视为有效性证据。',
    '首页可见账户登录、注册、会员入口及服务条款链接；本次页面范围内未观察到独立隐私政策入口，也未核验账户、支付或数据留存行为。',
    '页面列出若干分析维度和示例入口，但首页未给出完整计算规则、权重、版本化来源、争议处理或不确定性。',
    '只借鉴功能入口分层和把解释维度拆开呈现；不得沿用封闭评分、付费路径、专有方法或确定性效果表达。',
    '不得复制该页评分、字库、示例报告、界面文案或营销文案。',
    '已核验公开页',
  ],
  [
    '卜易居/姓名测试入口',
    'https://xm.buyiju.com/',
    TASK5_LAST_VERIFIED_DATE,
    '无需登录可浏览；表单将姓与名分开输入并提示使用简体汉字，提交后进入测试。本次未提交表单或打开具体测试结果。',
    '页面声明按五格八十一数理、周易五行和特定繁体笔画口径测算；这里只记录公开口径，不把其商业结论当作传统事实或生产规则。',
    '本次未提交个人信息；页面公开展示其他测试条目的姓名列表，但当前页未观察到展示授权、保存期限、删除路径或就近隐私说明。',
    '页面给出高层计算口径及少量部件笔画示例，但未给出完整公式、权重、字典版本、来源定位、争议或不确定性。',
    '只借鉴姓与名分栏、字符范围提示和异常反馈入口；本项目不得公开用户输入，不得暗中转换笔画，也不得继承其评分口径。',
    '不得复制该页评分、字库、公开姓名列表、报告模板或营销文案。',
    '已核验公开页',
  ],
];
const COMPETITOR_VERIFIED_PAGE_CONTRACTS = TASK5_COMPETITOR_ROWS.map(([productPage, url]) => ({
  productPage,
  url,
}));
const Q06_DIRECT_EVIDENCE_CONTRACT = '同类产品审计 `docs/research/competitor-audit.md`；起名网姓名测试公开页 https://www.yw11.com/ceming/ 、美名腾公开首页 https://www.meimingteng.com/ 、卜易居姓名测试公开页 https://xm.buyiju.com/ ，三处均只按公开可见页面记录。';
const Q06_CLOSE_CONTRACT = '产品流程层面的审计只有在相应第一方页面、访问日期、可见事实和隐私/声明边界均可复查时才可关闭；无法观察的后台事实必须永久标作未知。即使此问题关闭，同类产品仍只用于界面与风险提示借鉴，永远不得作为传统规则、评分、字库或准确性真值来源。';
const TASK5_QUESTION_FIELD_VALUES = {
  'Q-05': {
    直接证据: Q05_DIRECT_EVIDENCE_CONTRACT,
    版本或日期: Q05_VERSION_CONTRACT,
    缺口: '书目或影像入口存在不等于具体规则已定位。子平八字仍没有冻结算法；五格、三才只有现代书目线索且未核读正文；生肖没有可靠规则入口；神煞、大运、流年没有规则级卷页、前提、公式、流派对读、争议、许可边界、规则级冻结黄金样例或独立测试。任何 legacy 注释都不能填补这些缺口。',
    替代获取路径: '优先取得公共馆藏的固定原典影像、固定版次或使用条件明确的可靠整理本；逐条建立规则登记，保存书名、责任者、版次、馆藏号、卷页/影像序号、短引文校验值、流派、前提、公式、争议和允许展示范围。若公开数字版不可达，可通过图书馆书目与合法馆际/馆藏阅览取得版本，不复制受版权保护的整部正文。',
    验证方法: '以固定影像或固定版次为底本完成双人式流程的机器转写与逐页人工复核，再与另一版本对读并登记异文；将每条公式写成可执行样例、反例和边界测试。不同站点转载同一底本不算独立证据，书目元数据不能验证正文规则。',
    关闭条件: Q05_CLOSE_CONTRACT,
  },
  'Q-06': {
    直接证据: Q06_DIRECT_EVIDENCE_CONTRACT,
    版本或日期: `三处页面于 ${TASK5_LAST_VERIFIED_DATE} 以单次只读请求核验并返回 HTTP 200；审计没有登录、提交个人出生或姓名资料、生成完整报告、绕过 robots、爬取或批量采集。`,
    缺口: '公开入口只能证明页面当时可见的输入项、流程入口和营销/说明文字；后台算法与隐私处理保持未知，不能证明字库来源、评分真值、数据保存期限、第三方共享、删除机制或实际网络行为。页面未见的隐私内容只能记为“未观察到”，不能推断不存在；商业自述也不能成为传统规则的准确性证据。',
    替代获取路径: '只继续核验产品自有的公开功能说明、隐私政策和用户协议直接页面；需要理解数据处理时，以不提交真实敏感资料的最小测试和浏览器网络记录另立合规任务。找不到公开证据就保留缺口，不用搜索摘要、结果报告、公开姓名列表或逆向采集替代。',
    验证方法: '按固定表头人工复查直接 URL、访问日期、可见输入、页面声明、隐私链接和解释层级，并区分“已观察”“未观察到”“未核验”。抽查审计记录没有保存或复述他方评分、字库、报告模板、公开姓名列表和营销文案，也没有把不同产品结论合并为规则。',
    关闭条件: Q06_CLOSE_CONTRACT,
  },
};
const COMPETITOR_AUDIT_BOUNDARIES = [
  '不得复制评分。',
  '不得复制字库。',
  '不得复制文案。',
  '不爬取。',
  '不批量采集。',
  '不把商业结论作规则真值。',
  '本审计不绕过登录或 robots；只访问明确、无需认证的公开页面，不跟随采集结果页，也不保存评分、字库、报告正文、公开姓名列表或营销文案。',
];

function markdownTable(headers, rows) {
  return [
    `| ${headers.join(' | ')} |`,
    `| ${headers.map(() => '---').join(' | ')} |`,
    ...rows.map((row) => `| ${row.join(' | ')} |`),
  ].join('\n');
}

function baselineExitGateRows() {
  return BASELINE_EXIT_GATES.map((gate) => [
    gate,
    'docs/research/example.md',
    '阻塞',
    '仍有待关闭的研究证据缺口。',
    '项目维护者',
    '补齐可审计证据并复核。',
    '否',
  ]);
}

function baselineExitReportFixture({ status = '阻塞', rows = baselineExitGateRows() } = {}) {
  return [
    '# 研究基线退出报告',
    `状态：${status}`,
    '## 门槛清单',
    markdownTable(BASELINE_EXIT_GATE_HEADERS, rows),
  ].join('\n\n');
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
  return TASK5_TRADITIONAL_ROWS.map((row) => [...row]);
}

function traditionalRuleFixture({
  rows = traditionalRuleRows(),
  sectionTitle = '模块记录',
  productBoundaries = TRADITIONAL_PRODUCT_BOUNDARIES,
  appendix = '',
} = {}) {
  return [
    '# 传统规则矩阵',
    `最后核验：${TASK5_LAST_VERIFIED_DATE}`,
    `## ${sectionTitle}`,
    markdownTable(TRADITIONAL_RULE_HEADERS, rows),
    '## 产品边界',
    productBoundaries.join('\n'),
    appendix,
  ].filter(Boolean).join('\n\n');
}

function competitorAuditRows() {
  return TASK5_COMPETITOR_ROWS.map((row) => [...row]);
}

function competitorAuditFixture({
  rows = competitorAuditRows(),
  sectionTitle = '公开页面记录',
  auditBoundaries = COMPETITOR_AUDIT_BOUNDARIES,
  appendix = '',
} = {}) {
  return [
    '# 同类产品审计',
    `最后核验：${TASK5_LAST_VERIFIED_DATE}`,
    `## ${sectionTitle}`,
    markdownTable(COMPETITOR_AUDIT_HEADERS, rows),
    '## 审计边界',
    auditBoundaries.join('\n'),
    appendix,
  ].filter(Boolean).join('\n\n');
}

function researchQuestionSemanticFieldValues(id) {
  return { ...(TASK5_QUESTION_FIELD_VALUES[id] ?? {}) };
}

function openQuestionsFixture({ q01Title = '当前字库、笔画、字义、五行与拼音链路', q02Title = '行政区与经纬度', q01Status = '阻塞', q02Status = '阻塞', q01Fields = RESEARCH_QUESTION_FIELDS, q02Fields = RESEARCH_QUESTION_FIELDS, questionOverrides = {}, questionParent = '当前结论', appendix = '' } = {}) {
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
    `最后核验：${TASK5_LAST_VERIFIED_DATE}`,
    `## ${questionParent}`,
    ...sections,
    appendix,
  ].filter(Boolean).join('\n\n');
}

const MARKDOWN_INVISIBLE_BLOCK_BOUNDARY = '⟦不可见 Markdown 区块边界⟧';

function markdownOpeningFence(line) {
  return line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
}

function startsMarkdownHtmlCommentBlock(line) {
  return /^ {0,3}<!--/.test(line);
}

function isMarkdownParagraphBoundary(line) {
  return /^[ \t]*$/.test(line)
    || markdownOpeningFence(line) !== null
    || startsMarkdownHtmlCommentBlock(line);
}

function backtickRunLengthAt(line, index) {
  let runLength = 1;
  while (line[index + runLength] === '`') runLength += 1;
  return runLength;
}

function hasMatchingInlineCodeDelimiterWithinParagraph(
  lines,
  openingLineIndex,
  openingIndex,
  delimiterLength,
) {
  for (let lineIndex = openingLineIndex; lineIndex < lines.length; lineIndex += 1) {
    const line = lines[lineIndex];
    if (lineIndex > openingLineIndex && isMarkdownParagraphBoundary(line)) return false;

    let cursor = lineIndex === openingLineIndex
      ? openingIndex + delimiterLength
      : 0;
    while (cursor < line.length) {
      if (line[cursor] !== '`') {
        cursor += 1;
        continue;
      }

      const runLength = backtickRunLengthAt(line, cursor);
      if (runLength === delimiterLength) return true;
      cursor += runLength;
    }
  }
  return false;
}

function preprocessMarkdown(markdown) {
  const lines = typeof markdown === 'string' ? markdown.split(/\r?\n/) : [];
  const visibleLines = [];
  let openFence = null;
  let openHtmlComment = null;
  let inlineCodeDelimiterLength = null;

  for (const [index, line] of lines.entries()) {
    if (openFence) {
      const closingFence = line.match(/^ {0,3}(`+|~+)[ \t]*$/);
      if (closingFence
        && closingFence[1][0] === openFence.character
        && closingFence[1].length >= openFence.length) {
        openFence = null;
      }
      continue;
    }

    if (!openHtmlComment) {
      if (/^[ \t]*$/.test(line) || startsMarkdownHtmlCommentBlock(line)) {
        inlineCodeDelimiterLength = null;
      }

      const openingFence = markdownOpeningFence(line);
      if (openingFence) {
        openFence = {
          character: openingFence[1][0],
          length: openingFence[1].length,
          line: index + 1,
        };
        inlineCodeDelimiterLength = null;
        visibleLines.push(MARKDOWN_INVISIBLE_BLOCK_BOUNDARY);
        continue;
      }
    }

    let visibleLine = '';
    let cursor = 0;
    while (cursor < line.length) {
      if (openHtmlComment) {
        const closeIndex = line.indexOf('-->', cursor);
        if (closeIndex === -1) break;
        openHtmlComment = null;
        cursor = closeIndex + 3;
        continue;
      }

      if (line[cursor] === '`') {
        const runLength = backtickRunLengthAt(line, cursor);
        visibleLine += '`'.repeat(runLength);
        if (inlineCodeDelimiterLength === null
          && !isEscapedCharacterAt(line, cursor)
          && hasMatchingInlineCodeDelimiterWithinParagraph(
            lines,
            index,
            cursor,
            runLength,
          )) {
          inlineCodeDelimiterLength = runLength;
        } else if (inlineCodeDelimiterLength !== null
          && runLength === inlineCodeDelimiterLength) {
          inlineCodeDelimiterLength = null;
        }
        cursor += runLength;
        continue;
      }

      if (inlineCodeDelimiterLength === null && line.startsWith('<!--', cursor)) {
        visibleLine += MARKDOWN_INVISIBLE_BLOCK_BOUNDARY;
        openHtmlComment = { line: index + 1 };
        cursor += 4;
        continue;
      }

      visibleLine += line[cursor];
      cursor += 1;
    }
    visibleLines.push(visibleLine);
  }

  if (openFence) {
    return {
      error: `Markdown: unclosed fenced code block at line ${openFence.line}`,
      lines: visibleLines,
    };
  }
  if (openHtmlComment) {
    return {
      error: `Markdown: unclosed HTML comment at line ${openHtmlComment.line}`,
      lines: visibleLines,
    };
  }
  return { lines: visibleLines };
}

function visibleTopLevelMarkdownSection(markdown, title) {
  const document = preprocessMarkdown(markdown);
  if (document.error) return '';
  return topLevelMarkdownSection(document.lines.join('\n'), title);
}

function task5LastVerifiedViolations(markdown, label) {
  const document = preprocessMarkdown(markdown);
  if (document.error) return [document.error];
  const entries = document.lines
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => line.startsWith('最后核验：'));
  const firstSubheadingIndex = document.lines.findIndex((line) => /^#{2,6}[ \t]+/.test(line));
  if (entries.length !== 1
    || (firstSubheadingIndex !== -1 && entries[0].index > firstSubheadingIndex)) {
    return [`${label}: expected exactly one top-level 最后核验`];
  }

  const verifiedAt = entries[0].line.slice('最后核验：'.length).trim();
  if (verifiedAt !== TASK5_LAST_VERIFIED_DATE || !isValidIsoCalendarDate(verifiedAt)) {
    return [`${label}: 最后核验 must equal ${TASK5_LAST_VERIFIED_DATE} and be a valid ISO date`];
  }
  return [];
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
  const document = preprocessMarkdown(markdown);
  if (document.error) return { error: document.error };
  const { lines } = document;
  const headingMatch = uniqueExactHeading(lines, heading);
  if (headingMatch.error) return headingMatch;
  const sectionStart = headingMatch.index;

  const sectionEndOffset = lines.slice(sectionStart + 1).findIndex((line) => /^#{1,2}[ \t]+/.test(line));
  const sectionEnd = sectionEndOffset === -1 ? lines.length : sectionStart + 1 + sectionEndOffset;
  return { lines: lines.slice(sectionStart + 1, sectionEnd) };
}

function isEscapedCharacterAt(value, index) {
  let precedingBackslashes = 0;
  for (let cursor = index - 1; cursor >= 0 && value[cursor] === '\\'; cursor -= 1) {
    precedingBackslashes += 1;
  }
  return precedingBackslashes % 2 === 1;
}

function splitMarkdownTableRow(line) {
  if (typeof line !== 'string') {
    return { error: 'Markdown table row: expected a string', cells: [] };
  }

  const cells = [];
  let currentCell = '';
  let hasOpeningPipe = false;
  let inlineCodeDelimiterLength = null;

  for (let index = 0; index < line.length;) {
    const character = line[index];
    if (character === '`') {
      let runLength = 1;
      while (line[index + runLength] === '`') runLength += 1;
      currentCell += '`'.repeat(runLength);
      if (inlineCodeDelimiterLength === null && !isEscapedCharacterAt(line, index)) {
        inlineCodeDelimiterLength = runLength;
      } else if (inlineCodeDelimiterLength !== null
        && runLength === inlineCodeDelimiterLength) {
        inlineCodeDelimiterLength = null;
      }
      index += runLength;
      continue;
    }

    if (character === '|' && inlineCodeDelimiterLength === null) {
      if (isEscapedCharacterAt(line, index)) {
        currentCell += character;
        index += 1;
        continue;
      }

      if (!hasOpeningPipe) {
        if (currentCell.trim() !== '') {
          return { error: 'Markdown table row: content before opening pipe', cells: [] };
        }
        hasOpeningPipe = true;
      } else {
        cells.push(currentCell.trim());
      }
      currentCell = '';
      index += 1;
      continue;
    }

    currentCell += character;
    index += 1;
  }

  if (inlineCodeDelimiterLength !== null) {
    return { error: 'Markdown table row: unclosed inline code span', cells: [] };
  }
  if (!hasOpeningPipe) {
    return { error: 'Markdown table row: missing opening pipe', cells: [] };
  }
  if (currentCell.trim() !== '') {
    return { error: 'Markdown table row: missing closing pipe', cells: [] };
  }
  return { cells };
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
  let cursor = index + 2;
  for (; cursor < sectionLines.length; cursor += 1) {
    const line = sectionLines[cursor];
    if (!line.startsWith('|')) break;
    const parsedRow = splitMarkdownTableRow(line);
    if (parsedRow.error) {
      return { error: `${label}: ${parsedRow.error}`, records: [] };
    }
    const { cells } = parsedRow;
    if (cells.length !== headers.length) {
      return { error: `${label}: expected ${headers.length} cells, found ${cells.length}`, records: [] };
    }
    records.push(cells);
  }
  if (sectionLines.slice(cursor).some((line) => line.trim() !== '')) {
    return { error: `${label}: unexpected content outside the exact table`, records };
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

function baselineExitGateRecords(markdown) {
  return exactTableRecords(markdown, '## 门槛清单', BASELINE_EXIT_GATE_HEADERS, '退出门槛');
}

function baselineExitReportStatus(markdown) {
  const document = preprocessMarkdown(markdown);
  if (document.error) return { error: document.error };
  const firstSectionIndex = document.lines.findIndex((line) => /^#{2,6}[ \t]+/.test(line));
  const metadataLines = document.lines.slice(0, firstSectionIndex === -1 ? document.lines.length : firstSectionIndex);
  const statusLines = metadataLines.filter((line) => line.startsWith('状态：'));
  if (statusLines.length !== 1) {
    return { error: `退出报告: expected exactly one top-level 状态 line, found ${statusLines.length}` };
  }
  const status = statusLines[0].trim().slice('状态：'.length).trim();
  if (!status) return { error: '退出报告: top-level 状态 must not be empty' };
  return { status };
}

function baselineExitGateContractViolations(markdown) {
  const violations = [];
  const reportStatus = baselineExitReportStatus(markdown);
  if (reportStatus.error) violations.push(reportStatus.error);
  else if (!BASELINE_EXIT_REPORT_STATES.includes(reportStatus.status)) {
    violations.push(`退出报告: invalid top-level 状态 ${reportStatus.status}`);
  }

  const { error, records } = baselineExitGateRecords(markdown);
  if (error) return [...violations, error];
  if (records.length !== BASELINE_EXIT_GATES.length) {
    violations.push(`退出门槛: expected exactly ${BASELINE_EXIT_GATES.length} rows, found ${records.length}`);
  }

  for (const gate of BASELINE_EXIT_GATES) {
    const count = records.filter(([recordedGate]) => recordedGate === gate).length;
    if (count !== 1) violations.push(`退出门槛: expected exactly one ${gate} record, found ${count}`);
  }

  for (const record of records) {
    const [gate, evidence, status, conclusion, owner, closeCondition, alphaAllowed] = record;
    for (const [field, value] of [
      ['门槛', gate],
      ['证据文件', evidence],
      ['状态', status],
      ['阻塞原因或结论', conclusion],
      ['负责人', owner],
      ['解除条件', closeCondition],
      ['是否允许进入计算核心 Alpha', alphaAllowed],
    ]) {
      if (!value) violations.push(`${gate || '退出门槛'}: ${field} must not be empty`);
    }
    if (owner && owner !== '项目维护者') {
      violations.push(`${gate}: 负责人 must be 项目维护者`);
    }
    if (status && !BASELINE_EXIT_GATE_STATES.includes(status)) {
      violations.push(`${gate}: invalid 状态 ${status}`);
    }
    if (status === '阻塞' && alphaAllowed !== '否') {
      violations.push(`${gate}: 阻塞 gate must not allow calculation core Alpha`);
    }
  }

  if (reportStatus.status === '通过' && records.some(([, , status]) => status === '阻塞')) {
    violations.push('状态：通过 cannot coexist with 阻塞 gate records');
  }
  return violations;
}

function exactSectionLineViolations(markdown, heading, requiredLines, label, { exact = false } = {}) {
  const section = exactMarkdownSection(markdown, heading);
  if (section.error) return [section.error];
  const violations = [];
  const normalizedLines = section.lines.map((line) => line.trim()).filter(Boolean);
  const normalizedRequiredLines = requiredLines.map((line) => line.trim());
  for (const requiredLine of normalizedRequiredLines) {
    const count = normalizedLines.filter((line) => line === requiredLine).length;
    if (count !== 1) violations.push(`${label}: expected exactly one line: ${requiredLine}`);
  }
  if (exact) {
    for (const line of normalizedLines) {
      if (!normalizedRequiredLines.includes(line)) {
        violations.push(`${label}: unexpected line: ${line}`);
      }
    }
    if (normalizedLines.length === normalizedRequiredLines.length
      && normalizedLines.some((line, index) => line !== normalizedRequiredLines[index])) {
      violations.push(`${label}: line order must match the frozen line set`);
    }
  }
  return violations;
}

function frozenTableRowViolations(records, headers, frozenRows, {
  tableLabel,
  rowNoun,
  mismatchLabel,
}) {
  const violations = [];
  if (records.length !== frozenRows.length) {
    violations.push(`${tableLabel}: expected exactly ${frozenRows.length} rows, found ${records.length}`);
  }

  for (const expectedRecord of frozenRows) {
    const label = expectedRecord[0];
    const matchingRecords = records.filter(([recordedLabel]) => recordedLabel === label);
    if (matchingRecords.length !== 1) {
      violations.push(`${label}: expected exactly one ${rowNoun} record, found ${matchingRecords.length}`);
      continue;
    }
    for (const [fieldIndex, field] of headers.entries()) {
      if (matchingRecords[0][fieldIndex] !== expectedRecord[fieldIndex]) {
        violations.push(`${label}: ${field} must match the frozen ${mismatchLabel} row`);
      }
    }
  }

  const frozenLabels = new Set(frozenRows.map(([label]) => label));
  for (const [rowIndex, [label]] of records.entries()) {
    if (!frozenLabels.has(label)) {
      violations.push(`${tableLabel} row ${rowIndex + 1}: unexpected ${rowNoun} ${label || '(empty)'}`);
    }
  }
  return violations;
}

function traditionalRuleContractViolations(markdown) {
  const metadataViolations = task5LastVerifiedViolations(markdown, '传统规则矩阵');
  if (metadataViolations.some((violation) => violation.startsWith('Markdown:'))) {
    return metadataViolations;
  }
  const { error, records } = traditionalRuleRecords(markdown);
  if (error) return [...metadataViolations, error];
  const violations = [
    ...metadataViolations,
    ...frozenTableRowViolations(records, TRADITIONAL_RULE_HEADERS, TASK5_TRADITIONAL_ROWS, {
      tableLabel: '模块记录',
      rowNoun: 'module',
      mismatchLabel: 'research',
    }),
  ];
  violations.push(...exactSectionLineViolations(
    markdown,
    '## 产品边界',
    TRADITIONAL_PRODUCT_BOUNDARIES,
    '产品边界',
    { exact: true },
  ));
  return violations;
}

function competitorAuditContractViolations(markdown) {
  const metadataViolations = task5LastVerifiedViolations(markdown, '同类产品审计');
  if (metadataViolations.some((violation) => violation.startsWith('Markdown:'))) {
    return metadataViolations;
  }
  const { error, records } = competitorAuditRecords(markdown);
  if (error) return [...metadataViolations, error];
  const violations = [
    ...metadataViolations,
    ...frozenTableRowViolations(records, COMPETITOR_AUDIT_HEADERS, TASK5_COMPETITOR_ROWS, {
      tableLabel: '公开页面记录',
      rowNoun: 'product/page',
      mismatchLabel: 'audit',
    }),
  ];
  violations.push(...exactSectionLineViolations(
    markdown,
    '## 审计边界',
    COMPETITOR_AUDIT_BOUNDARIES,
    '审计边界',
    { exact: true },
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
  const document = preprocessMarkdown(markdown);
  if (document.error) return { error: document.error };
  const { lines } = document;
  const heading = `### ${id}：${title}`;
  const headingMatch = uniqueExactHeading(lines, heading);
  if (headingMatch.error) return headingMatch;
  const start = headingMatch.index;

  if (id === 'Q-05' || id === 'Q-06') {
    let parentHeading = null;
    for (let index = start - 1; index >= 0; index -= 1) {
      if (/^#{1,2}[ \t]+/.test(lines[index])) {
        parentHeading = lines[index];
        break;
      }
    }
    if (parentHeading !== '## 当前结论') {
      return { error: `${heading}: expected direct parent ## 当前结论` };
    }
  }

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

function isoDatesInText(value) {
  return value?.match(/\d{4}-\d{2}-\d{2}/g) ?? [];
}

function questionSemanticContractViolations(id, label, sectionLines, documentLines) {
  const fields = Object.fromEntries(RESEARCH_QUESTION_FIELDS.map((field) => [
    field,
    exactQuestionFieldValue(sectionLines, field),
  ]));
  const violations = [];
  const expectedFields = TASK5_QUESTION_FIELD_VALUES[id];
  for (const field of RESEARCH_QUESTION_FIELDS) {
    if (expectedFields && fields[field] !== expectedFields[field]) {
      violations.push(`${label}: ${field} semantic contract failed`);
    }
  }

  if (id === 'Q-06') {
    const versionDates = isoDatesInText(fields['版本或日期']);
    for (const date of versionDates) {
      if (!isValidIsoCalendarDate(date)) {
        violations.push(`${label}: 版本或日期 contains invalid ISO date ${date}`);
      }
    }
    const lastVerifiedDates = documentLines
      .filter((line) => line.startsWith('最后核验：'))
      .flatMap((line) => isoDatesInText(line));
    const expectedDates = new Set([
      ...TASK5_COMPETITOR_ROWS.map((row) => row[2]),
      ...lastVerifiedDates,
    ]);
    const observedDates = new Set(versionDates);
    if (lastVerifiedDates.length !== 1
      || !lastVerifiedDates.every((date) => isValidIsoCalendarDate(date))
      || observedDates.size !== expectedDates.size
      || [...expectedDates].some((date) => !observedDates.has(date))) {
      violations.push(`${label}: 版本或日期 set must match competitor visits and document last verification`);
    }
  }
  return violations;
}

function openQuestionsContractViolations(markdown) {
  const document = preprocessMarkdown(markdown);
  if (document.error) return [document.error];
  const violations = task5LastVerifiedViolations(markdown, '开放问题');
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
      violations.push(...questionSemanticContractViolations(id, label, section, document.lines));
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

  it('keeps all baseline exit gates in one auditable table and blocks calculation core Alpha', async () => {
    const report = await read('docs/research/baseline-exit-report.md');
    const { error, records } = baselineExitGateRecords(report);

    expect(error).toBeUndefined();
    expect(records.map(([gate]) => gate)).toEqual(BASELINE_EXIT_GATES);
    expect(records.every(([, evidence, status, conclusion, owner, closeCondition, alphaAllowed]) => (
      evidence && status && conclusion && owner === '项目维护者' && closeCondition && alphaAllowed === '否'
    ))).toBe(true);
    expect(baselineExitGateContractViolations(report)).toEqual([]);
  });

  it('rejects a passed exit report when its formal gate table retains a blocker', () => {
    const passedWithBlocker = baselineExitReportFixture({ status: '通过' });

    expect(baselineExitGateContractViolations(passedWithBlocker))
      .toContain('状态：通过 cannot coexist with 阻塞 gate records');
  });

  it('rejects a decorated blocked status outside the frozen exit-gate enum', () => {
    const rows = baselineExitGateRows().map((row) => [
      ...row.slice(0, 2),
      '通过',
      ...row.slice(3),
    ]);
    rows[0][2] = '阻塞（待核验）';
    const passedWithDecoratedBlocker = baselineExitReportFixture({ status: '通过', rows });

    expect(baselineExitGateContractViolations(passedWithDecoratedBlocker))
      .toContain('legacy 审计: invalid 状态 阻塞（待核验）');
  });

  it('does not use an indented code-block status as top-level exit-report metadata', () => {
    const rows = baselineExitGateRows().map((row) => [
      ...row.slice(0, 2),
      '通过',
      ...row.slice(3),
    ]);
    const indentedStatus = baselineExitReportFixture({ status: '通过', rows })
      .replace('状态：通过', '    状态：通过');

    expect(baselineExitGateContractViolations(indentedStatus))
      .toContain('退出报告: expected exactly one top-level 状态 line, found 0');
  });

  it('does not use a status nested below an earlier third-level heading as top-level metadata', () => {
    const rows = baselineExitGateRows().map((row) => [
      ...row.slice(0, 2),
      '通过',
      ...row.slice(3),
    ]);
    const nestedStatus = baselineExitReportFixture({ status: '通过', rows })
      .replace('状态：通过', '### 伪状态\n状态：通过');

    expect(baselineExitGateContractViolations(nestedStatus))
      .toContain('退出报告: expected exactly one top-level 状态 line, found 0');
  });

  it('does not accept a professional rebuild entry hidden in a fenced code block', () => {
    const hiddenEntry = [
      '```markdown',
      '## 专业重建中',
      '[设计规格](docs/superpowers/specs/2026-07-24-professional-adult-naming-rebuild-design.md)',
      '[研究目录](docs/research/README.md)',
      '[研究基线退出报告](docs/research/baseline-exit-report.md)',
      '```',
    ].join('\n');

    expect(visibleTopLevelMarkdownSection(hiddenEntry, '专业重建中')).toBe('');
  });

  it('does not accept a professional rebuild entry hidden in an HTML comment', () => {
    const hiddenEntry = [
      '<!--',
      '## 专业重建中',
      '[设计规格](docs/superpowers/specs/2026-07-24-professional-adult-naming-rebuild-design.md)',
      '[研究目录](docs/research/README.md)',
      '[研究基线退出报告](docs/research/baseline-exit-report.md)',
      '-->',
    ].join('\n');

    expect(visibleTopLevelMarkdownSection(hiddenEntry, '专业重建中')).toBe('');
  });

  it('adds a professional rebuild entry that limits the current README to the legacy reference app', async () => {
    const readme = await read('README.md');
    const rebuilding = visibleTopLevelMarkdownSection(readme, '专业重建中');

    expect(rebuilding).not.toBe('');
    expect(rebuilding).toContain('(docs/superpowers/specs/2026-07-24-professional-adult-naming-rebuild-design.md)');
    expect(rebuilding).toContain('(docs/research/README.md)');
    expect(rebuilding).toContain('(docs/research/baseline-exit-report.md)');
    expect(rebuilding).toContain('legacy');
    expect(rebuilding).toContain('不是新研究测试版');
    expect(rebuilding).toContain('未按新证据门槛确认');
    expect(rebuilding).toContain('不宣称专家认证、准确预测或科学预测');
    expect(readme).not.toContain('改名改变命运');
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

  it('splits escaped pipes and pipes inside simple inline code spans as cell content', () => {
    const markdown = [
      '# 表格 fixture',
      '## 记录',
      markdownTable(['字段一', '字段二'], [['甲\\|乙', '`丙 | 丁`']]),
    ].join('\n\n');

    expect(exactTableRecords(markdown, '## 记录', ['字段一', '字段二'], '记录')).toEqual({
      records: [['甲\\|乙', '`丙 | 丁`']],
    });
  });

  it('returns table-row parse errors instead of throwing on malformed input', () => {
    expect(() => splitMarkdownTableRow(null)).not.toThrow();
    expect(splitMarkdownTableRow(null)).toEqual({
      error: 'Markdown table row: expected a string',
      cells: [],
    });
    expect(splitMarkdownTableRow('| 甲 | `未闭合 |')).toEqual({
      error: 'Markdown table row: unclosed inline code span',
      cells: [],
    });
  });

  it('does not open an inline code span on a backslash-escaped backtick', () => {
    expect(splitMarkdownTableRow('| 甲\\`乙 | 丁 |')).toEqual({
      cells: ['甲\\`乙', '丁'],
    });
  });

  it('closes an inline code span with a matching backtick even after a backslash', () => {
    expect(splitMarkdownTableRow('| `甲\\` | 丁 |')).toEqual({
      cells: ['`甲\\`', '丁'],
    });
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

  it('ignores complete research contracts inside closed Markdown fences', () => {
    const fencedMatrix = `\`\`\`markdown\n${traditionalRuleFixture()}\n\`\`\``;
    const fencedAudit = `\`\`\`markdown\n${competitorAuditFixture()}\n\`\`\``;
    const fencedQuestions = `\`\`\`markdown\n${openQuestionsFixture()}\n\`\`\``;

    expect(traditionalRuleContractViolations(fencedMatrix))
      .toContain('missing exact ## 模块记录 section');
    expect(competitorAuditContractViolations(fencedAudit))
      .toContain('missing exact ## 公开页面记录 section');
    expect(openQuestionsContractViolations(fencedQuestions))
      .toContain('missing exact ### Q-05：传统文本与规则取证 section');
  });

  it('ignores complete research contracts inside closed HTML comments', () => {
    const commentedMatrix = `<!--\n${traditionalRuleFixture()}\n-->`;
    const commentedAudit = `<!--\n${competitorAuditFixture()}\n-->`;
    const commentedQuestions = `<!--\n${openQuestionsFixture()}\n-->`;

    expect(traditionalRuleContractViolations(commentedMatrix))
      .toContain('missing exact ## 模块记录 section');
    expect(competitorAuditContractViolations(commentedAudit))
      .toContain('missing exact ## 公开页面记录 section');
    expect(openQuestionsContractViolations(commentedQuestions))
      .toContain('missing exact ### Q-05：传统文本与规则取证 section');
  });

  it('keeps HTML-comment blocks hidden after unmatched code delimiters', () => {
    const cases = [
      {
        markdown: `\`未匹配行内代码\n\n<!--\n${traditionalRuleFixture()}\n# -->`,
        validate: traditionalRuleContractViolations,
        expected: 'missing exact ## 模块记录 section',
      },
      {
        markdown: `\`\`未匹配行内代码\n<!--\n${competitorAuditFixture()}\n# -->`,
        validate: competitorAuditContractViolations,
        expected: 'missing exact ## 公开页面记录 section',
      },
      {
        markdown: `\`未匹配行内代码\n   <!--\n${openQuestionsFixture()}\n# -->`,
        validate: openQuestionsContractViolations,
        expected: 'missing exact ### Q-05：传统文本与规则取证 section',
      },
    ];

    expect(cases.map(({ markdown, validate }) => validate(markdown))).toEqual(
      cases.map(({ expected }) => expect.arrayContaining([expected])),
    );
  });

  it('preflights inline code delimiters within the modeled Markdown paragraph', () => {
    const hasMatch = (markdown, delimiterLength = 1) => {
      const lines = markdown.split('\n');
      return hasMatchingInlineCodeDelimiterWithinParagraph(
        lines,
        0,
        0,
        delimiterLength,
      );
    };

    expect(hasMatch('`首行\n续行`')).toBe(true);
    expect(hasMatch('``首行\n续行``', 2)).toBe(true);
    expect(hasMatch('`首行\n续行\\`')).toBe(true);
    expect(hasMatch('`首行\n\n续行`')).toBe(false);
    expect(hasMatch('`首行\n```text\n续行`')).toBe(false);
    expect(hasMatch('`首行\n   <!-- 隐藏 -->\n续行`')).toBe(false);
  });

  it('preserves same-line and cross-line HTML comments as visible block boundaries', () => {
    expect(preprocessMarkdown('前文 <!-- 隐藏 --> 后文')).toEqual({
      lines: ['前文 ⟦不可见 Markdown 区块边界⟧ 后文'],
    });
    expect(preprocessMarkdown('前文\n<!-- 隐藏\n仍然隐藏 -->\n后文')).toEqual({
      lines: ['前文', '⟦不可见 Markdown 区块边界⟧', '', '后文'],
    });
  });

  it('keeps HTML-comment markers literal inside matched inline code spans', () => {
    for (const markdown of [
      '前 `<!-- -->` 后',
      '前 `<!--` 后',
      '前 ``跨行\n续 <!-- -->`` 后',
    ]) {
      expect(preprocessMarkdown(markdown), markdown).toEqual({
        lines: markdown.split('\n'),
      });
    }
  });

  it('reports an unclosed Markdown fence as a violation without throwing', () => {
    const unclosed = `\`\`\`markdown\n${traditionalRuleFixture()}`;

    expect(() => traditionalRuleContractViolations(unclosed)).not.toThrow();
    expect(traditionalRuleContractViolations(unclosed))
      .toContain('Markdown: unclosed fenced code block at line 1');
  });

  it('reports an unclosed HTML comment as a violation without throwing', () => {
    const unclosed = `<!--\n${traditionalRuleFixture()}`;

    expect(() => traditionalRuleContractViolations(unclosed)).not.toThrow();
    expect(traditionalRuleContractViolations(unclosed))
      .toContain('Markdown: unclosed HTML comment at line 1');
  });

  it('does not join table headers to separators across fenced block boundaries', () => {
    const withBoundary = (fixture, headers) => {
      const [header, separator] = markdownTable(headers, []).split('\n');
      return fixture.replace(
        `${header}\n${separator}`,
        `${header}\n\`\`\`text\n不可见内容\n\`\`\`\n${separator}`,
      );
    };

    expect(traditionalRuleContractViolations(withBoundary(
      traditionalRuleFixture(),
      TRADITIONAL_RULE_HEADERS,
    ))).toContain('模块记录: missing exact target table');
    expect(competitorAuditContractViolations(withBoundary(
      competitorAuditFixture(),
      COMPETITOR_AUDIT_HEADERS,
    ))).toContain('公开页面记录: missing exact target table');
  });

  it('requires Q-05 and Q-06 to be direct children of the current-conclusion section', () => {
    const misplaced = openQuestionsFixture({ questionParent: '附录' });
    const violations = openQuestionsContractViolations(misplaced);

    expect(violations).toContain(
      '### Q-05：传统文本与规则取证: expected direct parent ## 当前结论',
    );
    expect(violations).toContain(
      '### Q-06：同类产品公开声明与隐私证据限制: expected direct parent ## 当前结论',
    );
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

  it('requires one valid frozen top-level last-verified date in all three task-5 documents', async () => {
    const documents = [
      {
        label: '传统规则矩阵',
        markdown: await read('docs/research/traditional-rule-matrix.md'),
        validate: traditionalRuleContractViolations,
      },
      {
        label: '同类产品审计',
        markdown: await read('docs/research/competitor-audit.md'),
        validate: competitorAuditContractViolations,
      },
      {
        label: '开放问题',
        markdown: await read('docs/research/open-questions.md'),
        validate: openQuestionsContractViolations,
      },
    ];

    for (const { label, markdown, validate } of documents) {
      for (const replacement of ['最后核验：2026-02-30', '最后核验：2026-07-24']) {
        const mutated = markdown.replace('最后核验：2026-07-25', replacement);
        expect(validate(mutated), `${label} ${replacement}`).toContain(
          `${label}: 最后核验 must equal 2026-07-25 and be a valid ISO date`,
        );
      }
      const duplicate = markdown.replace(
        '最后核验：2026-07-25',
        '最后核验：2026-07-25\n最后核验：2026-07-25',
      );
      expect(validate(duplicate), `${label} duplicate`).toContain(
        `${label}: expected exactly one top-level 最后核验`,
      );
    }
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
      .toContain('子平八字: 来源候选/缺口 must match the frozen research row');
  });

  it('rejects placeholders in every frozen traditional interpretation field', () => {
    const rows = traditionalRuleRows();
    const ziping = rows.find(([module]) => module === '子平八字');
    for (const fieldIndex of [4, 7, 9, 11]) ziping[fieldIndex] = '占位';

    expect(traditionalRuleContractViolations(traditionalRuleFixture({ rows }))).toEqual(
      expect.arrayContaining([
        '子平八字: 流派 must match the frozen research row',
        '子平八字: 与姓名选择的关系 must match the frozen research row',
        '子平八字: 争议 must match the frozen research row',
        '子平八字: 产品显示约束 must match the frozen research row',
      ]),
    );
  });

  it('rejects supplemental claims outside the exact traditional module table', () => {
    const matrix = traditionalRuleFixture().replace(
      '## 产品边界',
      '补充判定：规则均已确认。\n\n## 产品边界',
    );

    expect(traditionalRuleContractViolations(matrix))
      .toContain('模块记录: unexpected content outside the exact table');
  });

  it('requires product boundaries to contain only the frozen line set', () => {
    const matrix = traditionalRuleFixture({
      productBoundaries: [...TRADITIONAL_PRODUCT_BOUNDARIES, '允许复制'],
    });

    expect(traditionalRuleContractViolations(matrix))
      .toContain('产品边界: unexpected line: 允许复制');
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
      '## 当前结论',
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
      '子平八字: 生产状态 must match the frozen research row',
      '生肖: 来源候选/缺口 must match the frozen research row',
      '生肖: 直接 URL must match the frozen research row',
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
      expect(violations).toContain(`${module}: 直接 URL must match the frozen research row`);
    }
  });

  it('rejects an approved traditional URL paired with a fabricated page marker', () => {
    const rows = traditionalRuleRows();
    rows.find(([module]) => module === '子平八字')[3] = '固定版本第 1 页';

    expect(traditionalRuleContractViolations(traditionalRuleFixture({ rows })))
      .toContain('子平八字: 版本/位置 must match the frozen research row');
  });

  it('rejects fabricated version positions and extra URLs hidden elsewhere in a traditional row', () => {
    const rows = traditionalRuleRows();
    rows.find(([module]) => module === '子平八字')[3] = 'NDLBibID 000007566935；伪造页码第 999 页；额外来源 https://example.test/unverified';

    expect(traditionalRuleContractViolations(traditionalRuleFixture({ rows })))
      .toContain('子平八字: 版本/位置 must match the frozen research row');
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
        .toContain(`${module}: 版本/位置 must match the frozen research row`);
    }
  });

  it('does not let an approved bibliography URL overstate rule evidence', () => {
    const rows = traditionalRuleRows();
    const ziping = rows.find(([module]) => module === '子平八字');
    ziping[1] = '该书目已证明本模块公式正确';
    ziping[5] = '无需更多证据';

    expect(traditionalRuleContractViolations(traditionalRuleFixture({ rows }))).toEqual(expect.arrayContaining([
      '子平八字: 来源候选/缺口 must match the frozen research row',
      '子平八字: 所需证据等级 must match the frozen research row',
    ]));
  });

  it('requires premises and executable rules instead of accepting the word rule-level alone', () => {
    const rows = traditionalRuleRows();
    const sancai = rows.find(([module]) => module === '三才');
    sancai[5] = '至少二级可引用版本的规则级文本，补齐定义、版本差异、争议、许可和独立测试';

    expect(traditionalRuleContractViolations(traditionalRuleFixture({ rows })))
      .toContain('三才: 所需证据等级 must match the frozen research row');
  });

  it('rejects closed-gap claims and overstatement hidden outside source fields', () => {
    const rows = traditionalRuleRows();
    rows.find(([module]) => module === '子平八字')[1] = '书目候选仅作线索；规则缺口已关闭';
    rows.find(([module]) => module === '五格')[3] += '；该书目已证明公式正确';
    rows.find(([module]) => module === '三才')[9] = '无需更多证据';
    rows.find(([module]) => module === '生肖')[4] = '生产可用';
    rows.find(([module]) => module === '神煞')[1] = '书目候选仅作线索；规则已经没有缺口';
    const violations = traditionalRuleContractViolations(traditionalRuleFixture({ rows }));

    for (const [module, field] of [
      ['子平八字', '来源候选/缺口'],
      ['五格', '版本/位置'],
      ['三才', '争议'],
      ['生肖', '流派'],
      ['神煞', '来源候选/缺口'],
    ]) {
      expect(violations).toContain(`${module}: ${field} must match the frozen research row`);
    }
  });

  it('keeps the Waseda image entry in Q-05 without substituting it for the frozen row URL', () => {
    const rows = traditionalRuleRows();
    const ziping = rows.find(([module]) => module === '子平八字');
    ziping[2] = TRADITIONAL_VERIFIED_SOURCE_URLS.qiongtong;

    expect(traditionalRuleContractViolations(traditionalRuleFixture({ rows })))
      .toContain('子平八字: 直接 URL must match the frozen research row');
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

  it('requires exactly three frozen first-party competitor-page observations', async () => {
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
      '起名网/姓名大全与测名入口: expected exactly one product/page record, found 2',
      '美名腾/智能起名官网首页: expected exactly one product/page record, found 0',
      '卜易居/姓名测试入口: 访问日期 must match the frozen audit row',
      '卜易居/姓名测试入口: 禁止复制内容 must match the frozen audit row',
    ]));
  });

  it('does not allow unverified or arbitrary pages to replace the three frozen competitor observations', () => {
    const rows = competitorAuditRows().map((row) => [...row]);
    for (const row of rows) row[9] = '入口候选（未核验）';

    expect(competitorAuditContractViolations(competitorAuditFixture({ rows }))).toEqual(expect.arrayContaining(
      COMPETITOR_VERIFIED_PAGE_CONTRACTS.map(({ productPage }) => (
        `${productPage}: 证据状态 must match the frozen audit row`
      )),
    ));
  });

  it('rejects placeholders in every frozen competitor observation field', () => {
    const rows = competitorAuditRows();
    const yw11 = rows[0];
    for (const fieldIndex of [3, 4, 5, 6, 7]) yw11[fieldIndex] = '占位';

    expect(competitorAuditContractViolations(competitorAuditFixture({ rows }))).toEqual(
      expect.arrayContaining([
        '起名网/姓名大全与测名入口: 可观察流程 must match the frozen audit row',
        '起名网/姓名大全与测名入口: 公开来源/声明 must match the frozen audit row',
        '起名网/姓名大全与测名入口: 隐私观察 must match the frozen audit row',
        '起名网/姓名大全与测名入口: 可解释性 must match the frozen audit row',
        '起名网/姓名大全与测名入口: 可借鉴边界 must match the frozen audit row',
      ]),
    );
  });

  it('rejects a changed domain, downgraded status, or reused page in a frozen competitor record', () => {
    const changedDomainRows = competitorAuditRows();
    changedDomainRows[0][1] = 'https://www.yw11.example.test/ceming/';
    expect(competitorAuditContractViolations(competitorAuditFixture({ rows: changedDomainRows })))
      .toContain('起名网/姓名大全与测名入口: 直接 URL must match the frozen audit row');

    const downgradedRows = competitorAuditRows();
    downgradedRows[1][9] = '入口候选（未核验）';
    expect(competitorAuditContractViolations(competitorAuditFixture({ rows: downgradedRows })))
      .toContain('美名腾/智能起名官网首页: 证据状态 must match the frozen audit row');

    const reusedPageRows = competitorAuditRows();
    reusedPageRows[2][1] = reusedPageRows[0][1];
    expect(competitorAuditContractViolations(competitorAuditFixture({ rows: reusedPageRows })))
      .toContain('卜易居/姓名测试入口: 直接 URL must match the frozen audit row');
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

  it('rejects text after the competitor table and extra audit-boundary claims', () => {
    const textAfterTable = competitorAuditFixture().replace(
      '## 审计边界',
      '补充判定：科学验证。\n\n## 审计边界',
    );
    expect(competitorAuditContractViolations(textAfterTable))
      .toContain('公开页面记录: unexpected content outside the exact table');

    for (const extraLine of ['科学验证', '商业结论作真值']) {
      const audit = competitorAuditFixture({
        auditBoundaries: [...COMPETITOR_AUDIT_BOUNDARIES, extraLine],
      });
      expect(competitorAuditContractViolations(audit), extraLine)
        .toContain(`审计边界: unexpected line: ${extraLine}`);
    }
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

  it('rejects every invalid ISO date embedded in the Q-06 version field', () => {
    const questions = openQuestionsFixture();
    const invalidDate = replaceExactQuestionFieldValue(
      questions,
      'Q-06',
      '同类产品公开声明与隐私证据限制',
      '版本或日期',
      (value) => `${value}；2026-02-30`,
    );

    expect(openQuestionsContractViolations(invalidDate)).toContain(
      'Q-06：同类产品公开声明与隐私证据限制: 版本或日期 contains invalid ISO date 2026-02-30',
    );
  });

  it('requires Q-06 dates to match competitor visits and the document last-verified date', () => {
    const staleMetadata = openQuestionsFixture().replace(
      '最后核验：2026-07-25',
      '最后核验：2026-07-24',
    );

    expect(openQuestionsContractViolations(staleMetadata)).toContain(
      'Q-06：同类产品公开声明与隐私证据限制: 版本或日期 set must match competitor visits and document last verification',
    );

    const missingMetadata = openQuestionsFixture().replace('最后核验：2026-07-25\n\n', '');
    expect(openQuestionsContractViolations(missingMetadata)).toContain(
      'Q-06：同类产品公开声明与隐私证据限制: 版本或日期 set must match competitor visits and document last verification',
    );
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
