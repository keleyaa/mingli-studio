# 结构化证据门禁补救实现计划

> **历史状态（2026-07-26）：** 本计划所述结构化门禁已合并到本地 `main`。下方未勾选复选框保留原始执行顺序，不是实时任务面板；当前 Q-01 至 Q-04 仍为 `blocked`，计算核心 Alpha 仍为 `denied`，以 [证据闭合索引门禁](../../research/evidence/2026-07-25-evidence-closure-index.gate.md) 为准。文末“不合并、不修改 `main`”仅是当时的隔离执行边界，后续本地合并由 2026-07-26 用户指令授权。

> **面向 AI 代理的工作者：** 必需子技能：使用 superpowers:subagent-driven-development（推荐）或 superpowers:executing-plans 逐任务实现此计划。步骤使用复选框（`- [ ]`）语法来跟踪进度。

**目标：** 用严格、可见、fail-closed 的证据门禁记录替换对自由 Markdown/HTML/CSS “可见性”的推断，使 Q-01 至 Q-04、候选输入和计算核心 Alpha 的阻塞状态无法由格式化文本伪造。

**架构：** 每份长篇研究说明仍保留在现有 `.md` 路径，承担来源、解释和审计笔记职责；相邻的 `.gate.md` 是唯一可机器判定的状态源。`scripts/evidence-gate.mjs` 只接受固定标题、固定 section 和 `- ascii-key: value` 行，不渲染或模拟任意 Markdown；它对未知行、HTML、实体、格式化、重复字段、未知字段和不满足 schema 的记录一律失败。测试只经由该模块验证真实 gate bundle 与对抗性 fixture。

**技术栈：** Node.js ESM、内置 `URL`、Vitest、Markdown 受限行语法；不新增 Markdown/HTML parser、schema 库或运行时依赖。

---

## 先决结论与范围

- 旧 `tests/research-evidence.test.js` 的 `visibleMarkdown()` 已模拟 fenced code、HTML、CSS 和 raw-text container，但无法可靠表达浏览器可见性或自由文本的业务语义。它不能再作为权威状态解析器。
- 本补救不增加 `calendar`、`bazi`、候选生成或传统规则代码，也不把任何研究结果从 `blocked` 升级。
- 当前真实事实保持不变：Q-01 至 Q-04 为 `blocked`；五个 primary candidate 为 `blocked`；七个 calendar risk 仅可为 `blocked` 或 `research-continue`；未知出生时间不产生时柱结论；计算核心 Alpha 为 `denied`。
- 所有 gate 文件是 UTF-8、LF 换行且不含 HTML、实体、Markdown 格式化、代码块、表格、引用、图片、控制字符或 Bidi 控制字符。解析器不尝试“净化”这些输入，发现即拒绝。

## 文件结构

- 创建：`scripts/evidence-gate.mjs` — 受限行解析器与跨文件 bundle 校验的唯一 Node/CI 接口。
- 创建：`docs/research/evidence/GATE-FORMAT-v1.md` — 冻结 grammar、section 顺序、字段、枚举、链接约束和唯一状态源规则。
- 创建：`docs/research/evidence/2026-07-25-primary-data-source-verification.gate.md` — Q-01/Q-02 与五个 primary candidate 的权威状态。
- 创建：`docs/research/evidence/2026-07-25-calendar-source-verification.gate.md` — Q-03/Q-04、七个风险面与未知时刻安全边界的权威状态。
- 创建：`docs/research/evidence/2026-07-25-evidence-closure-index.gate.md` — 跨记录索引、禁止自动解除和 Alpha 拒绝的权威状态。
- 创建：`docs/research/evidence/2026-07-25-evidence-closure-index.md` — 面向人的说明索引，链接三份 gate 和两份来源说明，明确不会自动解除阻塞。
- 修改：`docs/research/evidence/README.md` — 将既有长篇记录重新定位为支持说明，明确 `.gate.md` 是唯一状态源并链接格式规范。
- 修改：`docs/research/README.md` — 链接证据门禁目录，说明研究说明不会自行改变生产或 Alpha 状态。
- 修改：`tests/research-evidence.test.js` — 删除浏览器可见性模拟，改为表驱动的 parser/schema/bundle 测试和真实 gate 快照断言。
- 修改：`package.json` — 加入可复现的 `test:evidence` 定向命令。

## 受限格式合同

所有 gate 的第一行必须为 `# Evidence Gate v1`。之后只允许空行、精确 `## Document`/`## Question <id>`/`## Candidate <id>`/`## Risk <id>` 标题和单层字段行。字段行必须恰好是 `- ascii-key: value`；不存在折行、缩进、引用、表格或自由文本段落。

`Document` section 固定字段顺序为：

```markdown
## Document
- schema: evidence-gate/v1
- kind: primary-data
- id: primary-data-2026-07-25
- current-status: blocked
- verified-on: 2026-07-25
- notes-link: [Primary data verification notes](./2026-07-25-primary-data-source-verification.md)
- production-input: denied
- candidate-generation: denied
- computational-alpha: denied
```

`primary-data` 必有两个 Question section（`Q-01`、`Q-02`）和五个按顺序的 Candidate section（`iana-tzdb`、`unicode-unihan`、`cc-cedict`、`geonames`、`china-administrative-division`）。每个候选字段顺序固定为：

```markdown
## Candidate iana-tzdb
- current-status: blocked
- primary-link: [IANA releases](https://data.iana.org/time-zones/releases/)
- source-owner: iana
- source-chain: tzdb
- version: 2026c
- license-status: incomplete
- reproducibility-status: incomplete
- independence-status: unverified
- allowed-use: research-only
- conclusion-status: blocked
```

`calendar` 必有 `Q-03`、`Q-04` 和七个按顺序的 Risk section：`spring-festival`、`leap-month`、`solar-term-boundary`、`zi-hour-day-rollover`、`daylight-saving-time`、`true-solar-time`、`unknown-birth-time`。每个风险字段顺序固定为：

```markdown
## Risk spring-festival
- current-status: blocked
- primary-link: [HKO lunar date](https://data.weather.gov.hk/weatherAPI/opendata/lunardate.php?date=2026-02-17)
- independent-link: unavailable
- frozen-input: gregorian-2026-02-17
- comparison: not-comparable
- time-scale: unresolved
- precision: unresolved
- source-owner: hko
- source-chain: hko-lunar-api
- independent-owner: unavailable
- independent-chain: unavailable
- independence: unverified
- next-step: obtain-independent-comparable-output
```

只有 `current-status: cross-validated` 的风险允许使用非 `unavailable` 的 `independent-link`。该状态还必须同时满足：`comparison: match`、`time-scale: utc-comparable`、`precision: comparable`、`independence: verified`、两条不同规范化 HTTPS URL、不同 `source-owner` 和 `source-chain`、不同 `independent-owner` 和 `independent-chain`，以及都不是 `unavailable` 的独立链字段。当前真实风险不得使用该状态。

`unknown-birth-time` 在上述字段之后还必须恰好增加：

```markdown
- hour-pillar: unavailable
- candidate-hour: denied
- hour-dependent-conclusion: denied
```

`closure-index` 的 Document section 以两个固定 `*-gate-link` 指向 primary/calendar gate，并包含 `auto-unblock: denied` 和 `computational-alpha: denied`；其 Q-01 至 Q-04 section 仅可为 `blocked`。所有 Q section 仅含 `- current-status: blocked`。

## 任务 1：冻结格式与长篇说明的职责边界

**文件：**
- 创建：`docs/research/evidence/GATE-FORMAT-v1.md`
- 修改：`docs/research/evidence/README.md`
- 修改：`docs/research/README.md`

- [ ] **步骤 1：写下格式文档的失败验收断言**

在 `tests/research-evidence.test.js` 创建一个最小失败测试，要求格式文档声明 gate 是唯一状态源，要求三个 gate 路径、明确禁止 HTML/实体/格式化和 `cross-validated` 的完整条件。

```js
expect(format).toContain('唯一状态源');
expect(format).toContain('2026-07-25-primary-data-source-verification.gate.md');
expect(format).toContain('HTML');
expect(format).toContain('cross-validated');
```

- [ ] **步骤 2：运行失败测试**

运行：`npx vitest run tests/research-evidence.test.js --maxWorkers=1`

预期：FAIL，原因是 format 文件及 gate 文件尚不存在，或 `scripts/evidence-gate.mjs` 尚未导出测试需要的接口。

- [ ] **步骤 3：编写格式文档与职责说明**

在 `GATE-FORMAT-v1.md` 逐字冻结本计划的 grammar、全部字段集合、字段顺序、枚举、链接 target 规则、bundle 交叉约束、禁止字节和权威关系。把 `docs/research/evidence/README.md` 改为导航与职责说明：长篇 `.md` 是引用/解释笔记，只有 `.gate.md` 的枚举字段可表达当前状态；不得从长篇文字或索引推断解锁。更新 `docs/research/README.md` 的文档职责列表和当前结论链接。

- [ ] **步骤 4：重新运行格式验收**

运行：`npx vitest run tests/research-evidence.test.js --maxWorkers=1`

预期：格式文本断言通过；尚未实现的 parser/gate 断言继续正确失败。

- [ ] **步骤 5：提交任务 1**

```bash
git add docs/research/evidence/GATE-FORMAT-v1.md docs/research/evidence/README.md docs/research/README.md tests/research-evidence.test.js
git commit -m "docs: 定义结构化证据门禁格式"
```

## 任务 2：以 TDD 实现 fail-closed gate parser

**文件：**
- 创建：`scripts/evidence-gate.mjs`
- 修改：`tests/research-evidence.test.js`

- [ ] **步骤 1：编写 parser 的失败测试**

测试直接导入尚不存在的模块，只验证公开接口，不复制实现细节：

```js
import { parseGateDocument, validateEvidenceBundle } from '../scripts/evidence-gate.mjs';

it('rejects markup and an unknown field before it can become state', () => {
  expect(() => parseGateDocument('# Evidence Gate v1\n\n<details>', 'fixture.gate.md')).toThrow();
  expect(() => parseGateDocument(validPrimary.replace('current-status', 'status'), 'fixture.gate.md')).toThrow();
});
```

再用表驱动 fixture 覆盖：缺少/重复 Document 字段；重复或未知 section；HTML entity；强调、inline code、fence、缩进、blockquote、表格、HTML/comment、控制/Bidi 字符；非 canonical link；错误字段顺序；错误 kind/id；重复 Q；五个候选或七个风险的缺失/乱序；Q/current status 不一致；以及历史 section 伪造 current status。

- [ ] **步骤 2：运行失败测试**

运行：`npx vitest run tests/research-evidence.test.js --maxWorkers=1`

预期：FAIL，错误应为 `Cannot find module '../scripts/evidence-gate.mjs'`，证明测试先于实现存在。

- [ ] **步骤 3：编写最小 parser 实现**

在 `scripts/evidence-gate.mjs` 导出下列精确 API：

```js
export function parseGateDocument(text, sourcePath) {
  // 返回 { sourcePath, kind, id, document, sections }，或抛出带 sourcePath/line 的 Error。
}

export function validateEvidenceBundle(bundle) {
  // bundle 为 { primaryData, calendar, closureIndex } 三个 parseGateDocument 返回值。
  // 返回 { ok: boolean, diagnostics: string[], records: bundle }，不写文件也不发网络请求。
}
```

先做字节/行级 allowlist：只读 UTF-8 文本，拒绝 CR、空白行外的未知行、HTML/实体/格式化/代码/表格/引用/图片、控制或 Bidi 字符。然后逐 section 解析固定 header 和字段行，要求顺序、唯一性和字段集合精确匹配；link 字段仅接受一个 canonical Markdown link，HTTPS link 通过 `new URL()` 并禁止 credentials/fragments，内部 link 只能是预定义相邻 `.gate.md` target。最后在 `validateEvidenceBundle()` 绑定三份文档的 kind/id/Q 状态、候选与风险状态、cross-validation 语义、未知出生时间三项拒绝值、closure 的 gate links、`auto-unblock: denied` 和 `computational-alpha: denied`。

- [ ] **步骤 4：运行 parser 测试验证通过**

运行：`npx vitest run tests/research-evidence.test.js --maxWorkers=1`

预期：所有纯 fixture 的 parser/schema/bundle 测试通过；真实文件测试仍因 gate 文件尚不存在而失败。

- [ ] **步骤 5：提交任务 2**

```bash
git add scripts/evidence-gate.mjs tests/research-evidence.test.js
git commit -m "test: 添加严格证据门禁解析器"
```

## 任务 3：把已核验的保守事实编码到 gate bundle

**文件：**
- 创建：`docs/research/evidence/2026-07-25-primary-data-source-verification.gate.md`
- 创建：`docs/research/evidence/2026-07-25-calendar-source-verification.gate.md`
- 创建：`docs/research/evidence/2026-07-25-evidence-closure-index.gate.md`
- 创建：`docs/research/evidence/2026-07-25-evidence-closure-index.md`
- 修改：`tests/research-evidence.test.js`

- [ ] **步骤 1：编写真实 bundle 的失败测试**

让测试从磁盘读取三份 `.gate.md`、传给 `parseGateDocument()` 和 `validateEvidenceBundle()`，并断言真实 snapshot：

```js
expect(validation.ok).toBe(true);
expect(primary.sections.questions).toEqual({ 'Q-01': 'blocked', 'Q-02': 'blocked' });
expect(calendar.sections.risks['unknown-birth-time'].fields).toMatchObject({
  'hour-pillar': 'unavailable',
  'candidate-hour': 'denied',
  'hour-dependent-conclusion': 'denied',
});
expect(closure.document['computational-alpha']).toBe('denied');
```

再以每次仅变异一个值的测试证明：任意 primary candidate 变成 `production`/`allowed`、任意 Q 从 `blocked` 改为其他值、`auto-unblock` 变为 `allowed`、双重否定文本、伪独立 owner/chain、不同冻结输入或不绑定 URL 的 `cross-validated` 均被拒绝。

- [ ] **步骤 2：运行失败测试**

运行：`npx vitest run tests/research-evidence.test.js --maxWorkers=1`

预期：FAIL，报错指出三份 `.gate.md` 尚不存在；不是因为真实研究说明中的 Markdown 排版。

- [ ] **步骤 3：创建三个严格 gate 文件**

仅从当前两份研究说明提取已核验、保守事实，不提升任何状态：

- primary gate：Document/Q-01/Q-02 都为 `blocked`；五个候选都为 `blocked`，`production-input`、`candidate-generation`、`computational-alpha` 全为 `denied`。
- calendar gate：Document/Q-03/Q-04 都为 `blocked`；七个风险保留现有 `blocked` 或 `research-continue`，没有 `cross-validated`；`unknown-birth-time` 有且只有三项安全拒绝字段。
- closure gate：链接前两份 gate；Q-01 至 Q-04 全为 `blocked`；`auto-unblock` 与 `computational-alpha` 均为 `denied`。

建立长篇 closure index：链接三个 gate 和两份说明，解释只有通过 parser 的 gate 能表达状态、此索引不会自动解除阻塞，也不创建 Alpha 授权。不要把长篇 index 放入 parser 输入。

- [ ] **步骤 4：运行真实 bundle 测试验证通过**

运行：`npx vitest run tests/research-evidence.test.js --maxWorkers=1`

预期：真实 gate bundle 与全部对抗性变异通过；所有真实 Q 和 Alpha 仍保持阻塞/拒绝。

- [ ] **步骤 5：提交任务 3**

```bash
git add docs/research/evidence/*.gate.md docs/research/evidence/2026-07-25-evidence-closure-index.md tests/research-evidence.test.js
git commit -m "docs: 固化保守证据门禁状态"
```

## 任务 4：移除旧可见性模拟并提供可复现入口

**文件：**
- 修改：`tests/research-evidence.test.js`
- 修改：`package.json`

- [ ] **步骤 1：写下入口的失败测试/命令预期**

将 `package.json` 读取为 JSON，并断言 `scripts['test:evidence']` 精确调用定向 Vitest 文件与单 worker；同时确认测试文件不再定义或调用 `visibleMarkdown`、`maskHiddenHtmlContainers`、`maskFencedCodeBlocks` 或 CSS 可见性模拟。

```js
expect(packageJson.scripts['test:evidence']).toBe(
  'vitest run tests/research-evidence.test.js --maxWorkers=1',
);
```

- [ ] **步骤 2：运行失败测试**

运行：`npx vitest run tests/research-evidence.test.js --maxWorkers=1`

预期：在删除旧模拟前，测试明确因遗留 helper/缺少 script 而失败。

- [ ] **步骤 3：以表驱动 parser 测试替换旧模拟**

删除仅用于模拟任意 Markdown/HTML/CSS 渲染的 helper 和对应测试。保留有价值的证据约束，但改为调用 parser 的小 fixture；测试总数以行为覆盖为准，不以旧行数或测试计数为目标。加入 `test:evidence`，不改变默认 `test`、构建或浏览器脚本。

- [ ] **步骤 4：运行定向回归**

运行：`npm run test:evidence`

预期：PASS；失败诊断包含 gate 路径和行号，且不会尝试浏览器渲染或网络请求。

- [ ] **步骤 5：提交任务 4**

```bash
git add tests/research-evidence.test.js package.json
git commit -m "test: 以结构化门禁替代可见性模拟"
```

## 任务 5：独立审查与验证

**文件：**
- 审查：任务 1 至任务 4 的完整差异和所有上述 gate 文件。

- [ ] **步骤 1：规格合规审查**

让独立审查上下文对照本计划和 `GATE-FORMAT-v1.md` 检查：唯一状态源、grammar 闭合、字段/顺序/重复检测、真实阻塞事实、cross-validation 绑定、未知时刻拒绝和不创建 Alpha 的范围约束。

- [ ] **步骤 2：修复所有 Critical 或 Important 反馈并复审**

每个成立反馈先新增一个失败的 parser 或真实 bundle 变异测试；确认红灯后以最小变更修复并让原审查者复审。不得通过放宽 grammar 或把自由文本重新设为状态源来“修复”测试。

- [ ] **步骤 3：代码质量审查**

让第二个独立审查上下文检查 parser 的错误信息、URL 规范化、枚举/字段的单一来源、测试是否真的变异输入，以及 documentation 是否与唯一状态源一致。

- [ ] **步骤 4：运行最终验证链**

运行：

```bash
npm run test:evidence
npx vitest run tests/research-artifacts.test.js --maxWorkers=1
npx vitest run --maxWorkers=1
npm run build
npm run test:e2e
git diff --check
```

预期：定向和研究工件门禁通过；全量单 worker、生产构建、浏览器测试和差异空白检查通过。若任何与本次无关的既有不稳定测试失败，按隔离复现记录而不修改超时或掩盖失败。

- [ ] **步骤 5：创建最终提交**

```bash
git add docs/research/evidence docs/research/README.md scripts/evidence-gate.mjs tests/research-evidence.test.js package.json
git commit -m "fix: 建立不可绕过的证据门禁"
```

不合并、不推送、不创建 PR，也不修改 `main`。
