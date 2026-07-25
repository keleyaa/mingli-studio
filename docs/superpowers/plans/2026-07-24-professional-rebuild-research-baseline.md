# 成人八字姓名系统研究基线实现计划

> **历史状态（2026-07-26）：** 本计划所述研究产物已合并到本地 `main`。下方未勾选复选框保留原始执行顺序，不是实时任务面板；研究基线的当前机器状态仍以 [证据闭合索引门禁](../../research/evidence/2026-07-25-evidence-closure-index.gate.md) 为准，计算核心 Alpha 为 `denied`。

> **面向 AI 代理的工作者：** 必需子技能：使用 `superpowers:subagent-driven-development` 逐任务实现此计划。步骤使用复选框（`- [ ]`）语法跟踪进度。

**目标：** 在重写任何历法、命理或姓名算法之前，建立可审查、可测试的研究与证据基线，确认新计算核心可以安全开始。

**架构：** 现有 `src/` 是 legacy 参考而不是新核心依赖。研究产物放在 `docs/research/` 和 `docs/adr/`，结构化黄金样例放在 `research/`，验证脚本放在 `tests/research-artifacts.test.js`。测试只验证研究产物的结构、引用和发布状态，不能把未验证的传统结论误报为已确认事实。

**技术栈：** Node.js ESM、Vitest、Markdown、JSON、GitHub Actions；资料检索仅使用可追溯的公开来源。

---

## 计划边界

本计划完成后，仓库将拥有进入计算核心 Alpha 的证据门槛，但不会修改用户界面、替换 `src/`、选择最终八字算法、发布新站或声称专家审校。规则和数据只在来源、许可证和交叉验证完成后才允许进入下一份“计算核心 Alpha”计划。

## 文件结构

- 创建：`docs/research/README.md`，定义研究产物、证据等级、状态机和引用格式。
- 创建：`docs/research/legacy-audit.md`，盘点当前实现、算法混用、数据入口、风险和不可继承项。
- 创建：`docs/research/source-catalog.md`，记录每个候选来源的拥有方、版本、URL、用途、证据等级和状态。
- 创建：`docs/research/data-license-ledger.md`，记录当前与候选数据的许可证、再分发限制和替换决定。
- 创建：`docs/research/calendar-cross-validation.md`，定义历法/时区/真太阳时的独立交叉验证方法与验收规则。
- 创建：`docs/research/traditional-rule-matrix.md`，记录传统规则候选、流派、冲突、证据与生产状态。
- 创建：`docs/research/competitor-audit.md`，审计同类产品的可借鉴流程、不可复制内容和合规风险。
- 创建：`docs/research/open-questions.md`，登记阻塞计算核心的具体问题、证据缺口和决策出口。
- 创建：`docs/research/baseline-exit-report.md`，汇总研究阶段的量化门槛与通过/阻塞结论。
- 创建：`docs/adr/0001-adult-naming-rebuild-boundaries.md`，锁定成人、单字姓氏、中国大陆、本地优先、双层解释和 legacy 隔离决策。
- 创建：`research/calendar-golden-cases.json`，保存具有来源的历法与时区黄金样例。
- 创建：`tests/research-artifacts.test.js`，验证研究产物的目录、元数据、引用和黄金样例 schema。
- 修改：`README.md`，增加“研究测试版重建中”说明和研究规范入口，不改变 legacy 应用的运行说明。

### 任务 1：建立研究产物协议与自动门禁

**文件：**
- 创建：`docs/research/README.md`
- 创建：`tests/research-artifacts.test.js`

- [ ] **步骤 1：编写失败的研究产物结构测试**

在 `tests/research-artifacts.test.js` 创建下列测试。测试要求所有研究文档均存在、包含 `# ` 标题、`状态：`、`最后核验：` 和 `证据等级：` 字段；黄金样例文件必须是数组，且每个样例具有 `id`、`input`、`coverage`、`sources` 与 `status`。

```js
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const DOCUMENTS = [
  'docs/research/README.md',
  'docs/research/legacy-audit.md',
  'docs/research/source-catalog.md',
  'docs/research/data-license-ledger.md',
  'docs/research/calendar-cross-validation.md',
  'docs/research/traditional-rule-matrix.md',
  'docs/research/competitor-audit.md',
  'docs/research/open-questions.md',
  'docs/research/baseline-exit-report.md'
];

async function read(path) {
  return readFile(new URL(`../${path}`, import.meta.url), 'utf8');
}

describe('professional rebuild research artifacts', () => {
  it('keeps every required research document traceable', async () => {
    for (const path of DOCUMENTS) {
      const content = await read(path);
      expect(content).toMatch(/^# .+/m);
      expect(content).toMatch(/^状态：.+$/m);
      expect(content).toMatch(/^最后核验：.+$/m);
      expect(content).toMatch(/^证据等级：.+$/m);
    }
  });
});
```

- [ ] **步骤 2：运行测试确认正确失败**

运行：`npx vitest run tests/research-artifacts.test.js`

预期：FAIL，错误指出 `docs/research/README.md` 或其他研究文件不存在。

- [ ] **步骤 3：实现研究协议说明**

创建 `docs/research/README.md`，包含：证据等级 1 至 4 的定义、允许状态 `已确认`/`暂定`/`有争议`/`不可验证`/`阻塞`、每类文档职责、来源 URL 与版本要求、禁止把商业网站或 AI 输出单独作为生产证据的规则，以及“研究文件不是生产规则”的声明。文档元数据使用：

```markdown
# 研究产物规范

状态：已确认
最后核验：2026-07-24
证据等级：一级到四级的治理规范
```

- [ ] **步骤 4：补齐其余空壳文档的可追溯元数据**

创建任务列表中的其余八份研究文档，每份先写标题、三个元数据字段、用途、证据范围和“当前结论”章节。`baseline-exit-report.md` 初始状态为 `阻塞`，其余研究文档初始状态为 `暂定`，不得写入虚构来源或算法结论。

- [ ] **步骤 5：运行结构测试确认通过**

运行：`npx vitest run tests/research-artifacts.test.js`

预期：PASS，研究文档均具备最小可追溯元数据。

- [ ] **步骤 6：提交任务 1**

```bash
git add docs/research tests/research-artifacts.test.js
git commit -m "docs: 建立专业重建研究产物协议"
```

### 任务 2：冻结 legacy 行为与边界决策

**文件：**
- 创建：`docs/adr/0001-adult-naming-rebuild-boundaries.md`
- 修改：`docs/research/legacy-audit.md`
- 修改：`tests/research-artifacts.test.js`

- [ ] **步骤 1：扩展失败的审计与 ADR 测试**

在 `tests/research-artifacts.test.js` 添加断言：legacy 审计必须列出 `src/domain/bazi`、`src/domain/scoring`、`src/domain/generation`、`src/domain/wuge`、`src/domain/zodiac`、`lunar-javascript` 和 `cnchar`；ADR 必须明确包含 `成人`、`单字姓氏`、`中国大陆`、`本地优先` 和 `legacy`。

```js
it('records the legacy surface and frozen product boundaries', async () => {
  const audit = await read('docs/research/legacy-audit.md');
  const adr = await read('docs/adr/0001-adult-naming-rebuild-boundaries.md');
  for (const token of ['src/domain/bazi', 'src/domain/scoring', 'src/domain/generation', 'src/domain/wuge', 'src/domain/zodiac', 'lunar-javascript', 'cnchar']) {
    expect(audit).toContain(token);
  }
  for (const token of ['成人', '单字姓氏', '中国大陆', '本地优先', 'legacy']) {
    expect(adr).toContain(token);
  }
});
```

- [ ] **步骤 2：运行测试确认正确失败**

运行：`npx vitest run tests/research-artifacts.test.js`

预期：FAIL，指出审计或 ADR 尚未列出规定 token。

- [ ] **步骤 3：写入 ADR 和 legacy 审计**

`docs/adr/0001-adult-naming-rebuild-boundaries.md` 记录背景、决定、后果、不可做事项和替代方案。`legacy-audit.md` 逐项列出上述模块的当前职责、可观察输出、数据入口、来源/许可证未知处、为什么不得直接继承、可保留的测试样例与风险等级。审计必须标识当前不透明综合评分、默认出生时间、复姓截断、估算字和传统模块混合等风险是否存在。

- [ ] **步骤 4：运行测试确认通过**

运行：`npx vitest run tests/research-artifacts.test.js`

预期：PASS，审计与 ADR 满足冻结边界。

- [ ] **步骤 5：提交任务 2**

```bash
git add docs/adr/0001-adult-naming-rebuild-boundaries.md docs/research/legacy-audit.md tests/research-artifacts.test.js
git commit -m "docs: 冻结成人姓名系统重建边界"
```

### 任务 3：建立来源目录与许可证台账

**文件：**
- 修改：`docs/research/source-catalog.md`
- 修改：`docs/research/data-license-ledger.md`
- 修改：`docs/research/open-questions.md`
- 修改：`tests/research-artifacts.test.js`

- [ ] **步骤 1：编写失败的来源字段测试**

在测试中要求来源目录至少覆盖 `历法`、`时区`、`行政区`、`经纬度`、`汉字`、`拼音`、`笔画`、`字义` 和 `传统规则` 九类，并且每个 Markdown 表格行必须包含来源拥有方、版本或日期、URL、证据等级、许可证/使用条件与状态。许可证台账必须出现 `lunar-javascript`、`cnchar`、当前字库和当前经纬度数据。

```js
it('tracks source ownership, versions, and licenses before reuse', async () => {
  const catalog = await read('docs/research/source-catalog.md');
  const ledger = await read('docs/research/data-license-ledger.md');
  for (const category of ['历法', '时区', '行政区', '经纬度', '汉字', '拼音', '笔画', '字义', '传统规则']) {
    expect(catalog).toContain(category);
  }
  for (const dependency of ['lunar-javascript', 'cnchar', '当前字库', '当前经纬度数据']) {
    expect(ledger).toContain(dependency);
  }
});
```

- [ ] **步骤 2：运行测试确认正确失败**

运行：`npx vitest run tests/research-artifacts.test.js`

预期：FAIL，说明来源目录或许可证台账缺少规定分类。

- [ ] **步骤 3：完成高可信来源研究**

使用独立研究任务分别核验：IANA 时区数据库与其许可、Unicode/Unihan 数据、国家或权威公开行政区资料、所用开源库的官方仓库与许可证、传统典籍可公开核验的版本。对每个来源记录直接 URL、检索日期、版本、允许用途、候选用途、证据等级和状态。

商业起名网站、无署名转载、论坛和 AI 输出只记录为线索；它们不得标为生产来源。无法确认许可证的 legacy 数据必须在许可证台账标为 `阻塞` 并在 `open-questions.md` 写明替代获取路径。

- [ ] **步骤 4：运行测试确认通过**

运行：`npx vitest run tests/research-artifacts.test.js`

预期：PASS，来源分类与许可证盘点完整，未知项保持阻塞状态而非被错误批准。

- [ ] **步骤 5：提交任务 3**

```bash
git add docs/research/source-catalog.md docs/research/data-license-ledger.md docs/research/open-questions.md tests/research-artifacts.test.js
git commit -m "docs: 建立规则与数据来源许可证台账"
```

### 任务 4：定义历法与时间交叉验证基准

**文件：**
- 创建：`research/calendar-golden-cases.json`
- 修改：`docs/research/calendar-cross-validation.md`
- 修改：`docs/research/open-questions.md`
- 修改：`tests/research-artifacts.test.js`

- [ ] **步骤 1：编写失败的黄金样例 schema 与覆盖测试**

在测试中加载 `research/calendar-golden-cases.json`，验证每个条目有字符串 `id`、对象 `input`、非空数组 `coverage`、至少两个 `sources`、状态为 `cross-validated` 或 `blocked`。总体 coverage 必须包含 `春节`、`闰月`、`节气交界`、`子初换日`、`夏令时`、`真太阳时` 与 `未知出生时间`。

```js
it('keeps source-backed calendar golden cases across all risk boundaries', async () => {
  const cases = JSON.parse(await read('research/calendar-golden-cases.json'));
  const coverage = new Set(cases.flatMap((item) => item.coverage));
  for (const item of cases) {
    expect(item.id).toEqual(expect.any(String));
    expect(item.input).toEqual(expect.any(Object));
    expect(item.sources.length).toBeGreaterThanOrEqual(2);
    expect(['cross-validated', 'blocked']).toContain(item.status);
  }
  for (const area of ['春节', '闰月', '节气交界', '子初换日', '夏令时', '真太阳时', '未知出生时间']) {
    expect(coverage).toContain(area);
  }
});
```

- [ ] **步骤 2：运行测试确认正确失败**

运行：`npx vitest run tests/research-artifacts.test.js`

预期：FAIL，指出黄金样例文件不存在。

- [ ] **步骤 3：收集并录入交叉验证样例**

创建 JSON 数组。每项输入至少包含中国大陆地点、当地日期、时间精度和经纬度依据；每项结果记录两个互不依赖的来源 URL、核验日期、期望输出字段和状态。对当前无法通过两个来源验证的争议项使用 `blocked`，并在 `open-questions.md` 写入明确的解决条件。

`calendar-cross-validation.md` 必须定义：两个来源何时算独立、如何比较分钟/秒级差异、何种差异阻止发布、IANA 历史时区如何固定版本、1986 至 1991 夏令时和子初换日如何分别处理。

- [ ] **步骤 4：运行测试确认通过**

运行：`npx vitest run tests/research-artifacts.test.js`

预期：PASS，所有必需风险面有至少一个来源明确的样例，争议项被标记而不是被伪造为通过。

- [ ] **步骤 5：提交任务 4**

```bash
git add research/calendar-golden-cases.json docs/research/calendar-cross-validation.md docs/research/open-questions.md tests/research-artifacts.test.js
git commit -m "test: 建立历法时间交叉验证黄金样例"
```

### 任务 5：建立传统规则矩阵与同类产品审计

**文件：**
- 修改：`docs/research/traditional-rule-matrix.md`
- 修改：`docs/research/competitor-audit.md`
- 修改：`docs/research/open-questions.md`
- 修改：`tests/research-artifacts.test.js`

- [ ] **步骤 1：编写失败的传统规则隔离测试**

在测试中要求规则矩阵包含 `子平八字`、`五格`、`三才`、`生肖`、`神煞`、`大运`、`流年`，并且每个模块带有 `来源`、`流派`、`生产状态` 和 `争议` 字段。竞争审计必须包含“不得复制评分”“不得复制字库”“不得复制文案”三条原则。

```js
it('keeps traditional modules separate and prevents opaque copying', async () => {
  const matrix = await read('docs/research/traditional-rule-matrix.md');
  const competitors = await read('docs/research/competitor-audit.md');
  for (const module of ['子平八字', '五格', '三才', '生肖', '神煞', '大运', '流年']) {
    expect(matrix).toContain(module);
  }
  for (const field of ['来源', '流派', '生产状态', '争议']) {
    expect(matrix).toContain(field);
  }
  for (const policy of ['不得复制评分', '不得复制字库', '不得复制文案']) {
    expect(competitors).toContain(policy);
  }
});
```

- [ ] **步骤 2：运行测试确认正确失败**

运行：`npx vitest run tests/research-artifacts.test.js`

预期：FAIL，矩阵与审计缺少规定模块或防复制原则。

- [ ] **步骤 3：完成规则与同类产品研究**

为每个传统模块记录其是否进入 Alpha、所需来源层级、主要流派、与姓名选择的直接关系、已知冲突、缺失的人工审校和产品显示约束。首个计算核心只能把 `子平八字` 标为“研究候选”；没有来源与黄金样例的模块必须标为 `阻塞`。

同类产品审计只记录可观察流程、声明、隐私方式、可解释性和公开数据来源，不爬取、不复制、不使用受版权保护的评分、字库、报告模板或营销文案。

- [ ] **步骤 4：运行测试确认通过**

运行：`npx vitest run tests/research-artifacts.test.js`

预期：PASS，传统模块相互隔离，竞争资料的可用边界明确。

- [ ] **步骤 5：提交任务 5**

```bash
git add docs/research/traditional-rule-matrix.md docs/research/competitor-audit.md docs/research/open-questions.md tests/research-artifacts.test.js
git commit -m "docs: 建立传统规则与同类产品审计矩阵"
```

### 任务 6：形成研究基线退出报告与项目入口说明

**文件：**
- 修改：`docs/research/baseline-exit-report.md`
- 修改：`README.md`
- 修改：`tests/research-artifacts.test.js`

- [ ] **步骤 1：编写失败的基线退出门禁测试**

在测试中要求退出报告列出下列门槛：legacy 审计、来源目录、许可证台账、历法黄金样例、传统规则矩阵、竞品审计、未决问题和下一阶段许可。测试还要求报告状态只在没有 `阻塞` 条目时才能为 `通过`。

```js
it('does not authorize the calculation core while evidence blockers remain', async () => {
  const report = await read('docs/research/baseline-exit-report.md');
  for (const gate of ['legacy 审计', '来源目录', '许可证台账', '历法黄金样例', '传统规则矩阵', '竞品审计', '未决问题', '下一阶段许可']) {
    expect(report).toContain(gate);
  }
  if (report.includes('状态：通过')) {
    expect(report).not.toContain('| 阻塞 |');
  }
});
```

- [ ] **步骤 2：运行测试确认正确失败**

运行：`npx vitest run tests/research-artifacts.test.js`

预期：FAIL，退出报告尚未包含门槛或 README 没有重建入口。

- [ ] **步骤 3：完成退出报告和 README 入口**

退出报告逐项列出证据文件、状态、阻塞原因、负责人为“项目维护者”、解除条件和是否允许进入计算核心 Alpha。README 增加“专业重建中”章节，链接设计规格与研究目录，明确当前 legacy 站不是新研究测试版，且不宣称专家认证或科学预测。

如果任何许可证、历法差异或主体系来源未解决，退出报告必须保持 `状态：阻塞`。只有所有强制项完成时才能改为 `状态：通过` 并开始第二份计算核心实施计划。

- [ ] **步骤 4：运行研究门禁与现有回归测试**

运行：

```bash
npx vitest run tests/research-artifacts.test.js
npx vitest run
git diff --check
```

预期：研究门禁和现有回归测试通过；退出报告的状态如实反映未解决阻塞。

- [ ] **步骤 5：提交任务 6**

```bash
git add README.md docs/research/baseline-exit-report.md tests/research-artifacts.test.js
git commit -m "docs: 发布专业重建研究基线报告"
```

## 执行后检查

研究基线完成后，必须由独立审查上下文验证：

1. 文档中的任何“已确认”结论均有直接来源与版本。
2. 未验证传统规则没有进入生产状态。
3. 黄金样例不存在单一来源伪交叉验证。
4. legacy 模块没有被新研究文件误标为可信。
5. README 不会把 legacy 应用宣传为专家审校或科学预测产品。
6. `baseline-exit-report.md` 的结论与实际阻塞项一致。

只有该审查通过后，才创建“计算核心 Alpha”实施计划。
