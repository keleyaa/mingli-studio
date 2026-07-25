# 数据与历法证据闭合第一阶段实现计划

> **历史状态（2026-07-26）：** 本计划所述研究与门禁产物已合并到本地 `main`。下方未勾选复选框保留原始执行顺序，不是实时任务面板；Q-01 至 Q-04 仍为 `blocked`，计算核心 Alpha 仍为 `denied`，以 [证据闭合索引门禁](../../research/evidence/2026-07-25-evidence-closure-index.gate.md) 为准。

> **面向 AI 代理的工作者：** 必需子技能：使用 superpowers:subagent-driven-development（推荐）或 superpowers:executing-plans 逐任务实现此计划。步骤使用复选框（`- [ ]`）语法来跟踪进度。

**目标：** 为成人姓名研究测试版补齐可审计的一手数据来源证据与历法独立输出可行性记录，明确哪些输入可继续研究、哪些风险面仍必须阻塞。

**架构：** 新证据记录只放在 `docs/research/evidence/`，每条结论附原始 URL、访问日期、版本或快照标识、允许用途与未能证明的边界。现有来源目录、许可证台账、历法黄金样例和退出报告只在完整证据合同满足时才改变状态；否则保留 `阻塞`。

**技术栈：** Markdown、JSON、Node.js ESM、Vitest、直接 HTTPS 一手来源；不下载、提交或再分发受版权保护的字典全文、个人信息或商业产品结果。

---

## 计划边界

本计划不实现新的 `calendar`、`bazi` 或候选生成代码，不把传统规则、单源农历结果或开源实现升级为生产真值，也不解除计算核心 Alpha 的阻塞。它只完成下一轮可复核的来源研究与证据门禁：一手数据来源能否合法、固定且可复现地用于后续数据管线，以及每个历法风险面是否已有独立输出获取路径。

## 文件结构

- 创建：`docs/research/evidence/README.md`，定义证据记录的元数据、来源边界和状态术语。
- 创建：`docs/research/evidence/2026-07-25-primary-data-source-verification.md`，记录 IANA、Unicode Unihan、CC-CEDICT、GeoNames 与行政区候选的一手核验结果。
- 创建：`docs/research/evidence/2026-07-25-calendar-source-verification.md`，记录 HKO、IANA、天文机构及候选独立输出端点对黄金样例的可比性结果。
- 创建：`docs/research/evidence/2026-07-25-evidence-closure-index.md`，汇总两份记录、不可解除的阻塞和下一项精确行动。
- 创建：`tests/research-evidence.test.js`，验证证据记录的可追溯字段、禁止性边界和退出报告仍保持阻塞。
- 修改：`docs/research/README.md`，链接证据目录并说明它不自动改变生产状态。
- 修改：`docs/research/source-catalog.md`、`docs/research/data-license-ledger.md`、`docs/research/calendar-cross-validation.md`、`research/calendar-golden-cases.json`、`docs/research/open-questions.md`，**仅当**对应记录具备完整合同；否则不修改其生产状态。

### 任务 1：建立证据记录协议与失败门禁

**文件：**
- 创建：`docs/research/evidence/README.md`
- 创建：`tests/research-evidence.test.js`

- [ ] **步骤 1：编写失败的证据记录测试**

在 `tests/research-evidence.test.js` 添加两个记录的最小契约：每份文件必须有 `#` 标题、`状态：`、`最后核验：`、`证据等级：`，并包含“原始 URL”“版本或快照”“许可证或使用条件”“允许的当前用途”“不允许推论”“复核结论”。索引文件必须链接两份记录，且写明“不会自动解除阻塞”。退出报告必须仍包含 `状态：阻塞` 与 `不允许进入计算核心 Alpha`。

```js
const evidence = await read('docs/research/evidence/2026-07-25-primary-data-source-verification.md');
for (const field of ['原始 URL', '版本或快照', '许可证或使用条件', '允许的当前用途', '不允许推论', '复核结论']) {
  expect(evidence).toContain(field);
}
```

- [ ] **步骤 2：运行测试验证失败**

运行：`npx vitest run tests/research-evidence.test.js --maxWorkers=1`

预期：FAIL，报错指出证据记录文件不存在。

- [ ] **步骤 3：实现证据目录协议**

创建 `docs/research/evidence/README.md`，明确一手来源、访问日期、版本/快照、许可证、可复现性和独立性是彼此不同的字段；规定没有完整合同的记录只能为 `候选` 或 `阻塞`，不得将网页可访问性、包级许可证、书目或单一 API 观测写为生产证据。

- [ ] **步骤 4：运行测试验证协议门禁**

运行：`npx vitest run tests/research-evidence.test.js --maxWorkers=1`

预期：仍 FAIL，仅因两份一手来源记录和索引尚不存在。

- [ ] **步骤 5：提交任务 1**

```bash
git add docs/research/evidence/README.md tests/research-evidence.test.js
git commit -m "test: 建立证据闭合研究门禁"
```

### 任务 2：核验可复现数据来源的一手证据

**文件：**
- 创建：`docs/research/evidence/2026-07-25-primary-data-source-verification.md`
- 修改：`tests/research-evidence.test.js`

- [ ] **步骤 1：扩展失败的数据来源字段测试**

要求数据来源记录分别覆盖 `IANA tzdb`、`Unicode Unihan`、`CC-CEDICT`、`GeoNames` 与中国行政区候选。每条记录必须拥有可解析 HTTPS 原始 URL、访问日期、版本/不可得说明、许可证或使用条件、可复现固定步骤、允许用途和不允许推论。禁止记录将候选标成“生产可用”。

```js
for (const name of ['IANA tzdb', 'Unicode Unihan', 'CC-CEDICT', 'GeoNames', '中国行政区候选']) {
  expect(dataRecord).toContain(name);
}
expect(dataRecord).not.toContain('生产可用');
```

- [ ] **步骤 2：运行测试验证失败**

运行：`npx vitest run tests/research-evidence.test.js --maxWorkers=1`

预期：FAIL，指出数据来源记录或所需候选缺失。

- [ ] **步骤 3：仅从一手来源记录数据候选**

访问 IANA 发行包/LICENSE、Unicode 发布目录/License、CC-CEDICT 官方 wiki 或项目许可页、GeoNames 官方下载/许可页，以及可直接核验的中国行政区一手入口。为每条候选记录实际访问时间、版本或快照是否可锁定、校验和取得方式、许可边界、后续可复现步骤以及为什么它仍不能单独关闭 Q-01/Q-02。若入口不可达或许可不清，记录 `阻塞` 和精确替代路径，不以搜索摘要补全。

- [ ] **步骤 4：运行测试验证通过**

运行：`npx vitest run tests/research-evidence.test.js --maxWorkers=1`

预期：PASS；每个候选的证据边界可审计，且没有来源被虚假提升为生产可用。

- [ ] **步骤 5：提交任务 2**

```bash
git add docs/research/evidence/2026-07-25-primary-data-source-verification.md tests/research-evidence.test.js
git commit -m "docs: 核验数据来源一手证据"
```

### 任务 3：核验历法独立输出的可行性

**文件：**
- 创建：`docs/research/evidence/2026-07-25-calendar-source-verification.md`
- 修改：`tests/research-evidence.test.js`

- [ ] **步骤 1：扩展失败的历法来源矩阵测试**

要求历法记录逐项覆盖 `春节`、`闰月`、`节气交界`、`子初换日`、`夏令时`、`真太阳时`、`未知出生时间`，并对每项写明冻结输入、第一来源、候选独立来源、是否提供同一输出、时标/精度、独立性结论和状态。状态只允许 `可继续取证`、`阻塞` 或 `已交叉验证`；`已交叉验证` 必须同时包含两个拥有方/编算链不同的直接 URL、UTC/精度与逐字段 `match` 结论。

```js
for (const risk of ['春节', '闰月', '节气交界', '子初换日', '夏令时', '真太阳时', '未知出生时间']) {
  expect(calendarRecord).toContain(`风险面：${risk}`);
}
```

- [ ] **步骤 2：运行测试验证失败**

运行：`npx vitest run tests/research-evidence.test.js --maxWorkers=1`

预期：FAIL，指出历法来源记录和风险面矩阵不存在。

- [ ] **步骤 3：核验一手输出能力与独立性**

对 HKO 农历 API、IANA tzdb、可直接查询的独立天文/政府来源逐项读取并记录实际响应或公开说明。严格区分“方法说明”“书目/目录”“同机构不同页面”“可比较输出”。对每个黄金样例说明能否取得两个独立输出；仅在同一冻结输入已有逐字段、可重放、时标和精度可比较的输出时，才记录 `已交叉验证`。对子初换日和未知出生时间，若没有规则文本/安全结果契约，明确保持 `阻塞`。

- [ ] **步骤 4：运行测试验证通过**

运行：`npx vitest run tests/research-evidence.test.js --maxWorkers=1`

预期：PASS；每个风险面都有明确独立性和输出可比性结论，不能用单源或同源页面伪装通过。

- [ ] **步骤 5：提交任务 3**

```bash
git add docs/research/evidence/2026-07-25-calendar-source-verification.md tests/research-evidence.test.js
git commit -m "docs: 核验历法独立输出路径"
```

### 任务 4：形成证据闭合索引并维持真实退出状态

**文件：**
- 创建：`docs/research/evidence/2026-07-25-evidence-closure-index.md`
- 修改：`docs/research/README.md`
- 修改：`tests/research-evidence.test.js`

- [ ] **步骤 1：编写失败的索引与阻塞状态测试**

测试索引必须链接数据来源和历法来源记录，并逐项列出 `Q-01`、`Q-02`、`Q-03`、`Q-04` 的当前状态、证据结果和下一项精确行动。测试退出报告仍为 `状态：阻塞`，并禁止索引包含“允许进入计算核心 Alpha”或“已关闭所有阻塞”。

```js
const index = await read('docs/research/evidence/2026-07-25-evidence-closure-index.md');
expect(index).toContain('Q-01');
expect(index).toContain('Q-04');
expect(index).not.toContain('允许进入计算核心 Alpha');
```

- [ ] **步骤 2：运行测试验证失败**

运行：`npx vitest run tests/research-evidence.test.js --maxWorkers=1`

预期：FAIL，指出索引与 README 研究证据入口缺失。

- [ ] **步骤 3：实现保守的索引与入口**

创建索引，按 Q-01 至 Q-04 汇总真实证据结果。只有当某一项完整满足其既有关闭条件时，才在索引内标为“可申请复审”；没有满足时写明精确阻塞和后续一手来源请求。将证据目录链接加入 `docs/research/README.md`，声明研究记录不会自动修改数据台账、黄金样例或 Alpha 许可。

- [ ] **步骤 4：运行研究证据和既有门禁**

运行：

```bash
npx vitest run tests/research-evidence.test.js --maxWorkers=1
npx vitest run tests/research-artifacts.test.js --maxWorkers=1
git diff --check
```

预期：两个研究门禁通过；任何未能独立核验的资料保持候选或阻塞，退出报告保持阻塞。

- [ ] **步骤 5：提交任务 4**

```bash
git add docs/research/evidence docs/research/README.md tests/research-evidence.test.js
git commit -m "docs: 汇总数据与历法证据闭合进展"
```

## 执行后检查

完成本计划后，必须由独立审查上下文检查：

1. 每条“可继续取证”或“已交叉验证”结论都有直接一手 URL、访问日期、版本或可获得性说明。
2. 没有数据候选被错误表述为可进入候选生成或生产。
3. 没有同机构页面、镜像、目录元数据或单一实现被当成独立输出。
4. 任何 `已交叉验证` 都有同一冻结输入、两个独立输出、UTC/精度与逐字段 `match`。
5. `baseline-exit-report.md` 仍然如实为 `状态：阻塞`，除非原有所有退出门槛都完整关闭。
6. 未创建计算核心 Alpha 计划，也未更改 legacy 领域代码。
