# 质量边界重构设计

> **历史文档：** 本文记录 2026-07-20 的 legacy 工程重构设计，不定义当前成人正式姓名研究测试版的证据、历法或发布状态。当前重建路线以 [成人姓名系统重建设计](2026-07-24-professional-adult-naming-rebuild-design.md) 为准。

## 目标

在不改变命名、对比、评分与界面行为的前提下，收紧三条工程边界：让浏览器回归成为可信的发布门禁，让持久化 I/O 与领域规则分层，让生成与评分大文件按职责拆分。

本轮继续保留所有现有公开函数名、导入路径和返回对象结构。重构的成功标准是调用方无需迁移、现有断言完整保留，并新增对配置边界和失败降级的自动化覆盖。

## 当前问题

### E2E 与发布

- `npm run test:e2e` 只启动 Playwright，不保证先生成当前提交的 `dist`。
- Playwright 本地允许复用 `4173` 端口上的已有服务，`vite preview` 又可能读取旧构建，因此通过结果不一定对应当前源码。
- CI 将 E2E 标记为允许失败；Pages 部署与 CI 都由 `main` push 独立触发，测试失败仍可能发布。
- `tests/e2e/app.spec.js` 的主流程跨越输入、工作台、筛选、对比、三种导出、收藏、搜索和清理，失败定位与复用成本过高。

### 持久化

- `src/domain/storage.js` 同时拥有默认状态、清洗规则、收藏/最近记录规则、`localStorage` 访问和 JSON 序列化。
- `useAppStore` 直接依赖领域模块中的浏览器 I/O，领域层因而不能保持纯净。
- 默认参数在函数进入 `try` 前读取 `globalThis.localStorage`；若访问器本身抛错，现有降级逻辑无法接住。

### 领域模块

- `src/domain/generation.js` 同时处理字符与姓氏资料、候选组合、排序去重和姓名对比文本解析。
- `src/domain/scoring/core.js` 同时编排完整评分对象并实现全部评分组件，公开契约与内部计算细节耦合在一个文件中。
- 两个文件都已有稳定调用方，直接改路径或返回结构会造成不必要的迁移风险。

## 设计

### 1. 可信的 E2E 与发布门禁

`package.json` 的 `test:e2e` 先执行生产构建，再运行 Playwright。`playwright.config.js` 始终启动新的 preview 服务，禁用 `reuseExistingServer`，并以严格端口启动；如果 `4173` 已被占用，测试应明确失败，而不是连接未知服务。

CI 的 E2E 步骤成为阻断步骤。Pages 上传与部署合并进同一个 CI 工作流：测试 job 只有在 E2E 通过后才上传当前构建物，部署 job 通过 `needs` 依赖测试 job，并且只在 `main` push 时运行。独立的部署工作流被删除，使构建、浏览器验证和最终部署天然指向同一次工作流中的同一提交。

现有浏览器断言按用户旅程拆成四组：

- `tests/e2e/naming-workflow.spec.js`：画像输入、命盘展示、生成、筛选、搜索、收藏和最近记录。
- `tests/e2e/compare-export.spec.js`：批量/手工姓名对比、偏好权重、候选/对比/最终建议导出内容。
- `tests/e2e/accessibility.spec.js`：中文界面基线、跳转链接、路由保持与主内容聚焦。
- `tests/e2e/lunar-input.spec.js`：农历月份、闰月和日期上限收敛。

`tests/e2e/helpers/app.js` 只封装重复的页面打开、错误收集、基础画像填写、提交和卡片名称读取。产品断言仍留在各场景中，避免 helper 隐藏行为。每个场景获得独立页面和独立错误收集器，不依赖前一个测试留下的状态。

### 2. 持久化分层

`src/domain/storage.js` 变为纯领域模块，负责：

- 创建全新的默认状态副本；
- 将任意输入清洗为合法的 profile、favorites、recent 结构；
- `createFavorite()` 与 `upsertRecent()` 的领域规则。

新增 `src/infrastructure/browser-storage.js`，负责存储键、浏览器存储解析、JSON 读写和失败降级。它不在模块加载时读取 `localStorage`；未显式传入存储对象时，在函数内部的 `try` 中读取 `globalThis.localStorage`。缺少存储、访问器抛错、`getItem`/`setItem` 抛错、坏 JSON 或坏结构均不得使应用启动失败：读取返回新的默认状态，写入静默放弃并保持现有 `undefined` 返回语义。

根级 `src/storage.js` 继续作为兼容 facade，显式转出领域 API 与浏览器 I/O API。`src/store/useAppStore.js` 改为直接从基础设施适配器导入 `loadState`/`saveState`；`App.vue` 继续从领域层导入收藏和最近记录规则。

### 3. 生成模块拆分

在 `src/domain/generation/` 下新增三个单一职责模块：

- `characters.js`：字符索引、康熙笔画估算、姓氏解析和未知字符构造；
- `candidates.js`：候选字选择、组合、避讳、评分、去重、排序与多样化；
- `comparison.js`：原名/目标名规范化、括号变体解析、评分对比和替代名选择。

原 `src/domain/generation.js` 只保留 re-export facade。它继续导出 `estimateStrokesRaw`、`kangxiStrokes`、`getSurname`、`findOrCreateChar`、`generateNamesForAnalysis` 和 `compareNameForAnalysis`，因此 `naming-workflow`、测试和其他调用方无需修改导入路径。

依赖方向固定为 `comparison -> candidates -> characters`；候选模块和对比模块可依赖评分入口，但字符模块不依赖生成或评分，避免循环依赖。

### 4. 评分模块拆分

新增 `src/domain/scoring/components.js`，容纳评分分项与构建辅助函数，包括五行需求、用神、格局、通关、调候、五格、音形义、置信度和微加分计算。`src/domain/scoring/core.js` 保留 `scoreName()` 的结果编排，以及 `hasBadWord()`、`buildVerdict()`、`buildCompareVerdict()` 这组现有公开入口。

`src/domain/scoring/index.js` 的导出保持不变。`scoreName()` 继续返回同名字段、相同 breakdown/scoringModel 结构和相同分数边界；`buildVerdict()` 与比较结论文案保持现状。

## 数据流与错误处理

正常启动时，store 调用浏览器适配器；适配器读取并解析 JSON，再交给领域清洗函数，store 最终只接收合法状态。持久化时，适配器先用相同清洗函数归一化状态，再序列化写入。

生成路径继续由应用编排层传入规范化画像与分析结果。候选模块使用字符模块和评分 facade 生成名称；比较模块复用候选模块生成替代项。拆分只改变内部依赖，不重新排盘、不改变异常类型，也不吞掉姓名长度校验错误。

## 测试策略

- 增加发布配置测试，直接检查 `package.json`、Playwright 配置和 GitHub Actions 的阻断/部署关系；先看到旧配置失败，再修改配置。
- 拆分 E2E 时逐个迁移现有断言，旧 `app.spec.js` 仅在所有新场景可独立通过后删除；最终断言集合不得缩水。
- 为领域清洗和浏览器适配器分别测试，覆盖坏 JSON、坏结构、无 `localStorage`、访问器抛错和存储方法抛错。
- 为 generation facade 和 scoring facade 增加边界/特征测试，证明新模块导出与旧入口一致，并继续运行生成、对比、评分及历史回归套件。
- 每个子任务完成后运行定向测试和审查；最终运行完整 Vitest、生产构建、Playwright E2E 与 `git diff --check`。

## 非目标

- 不调整命理算法、字库、评分权重、分数或结论文案。
- 不改变 localStorage 键，不迁移或清空用户已有数据。
- 不新增 UI、路由或用户操作步骤。
- 不通过增加等待时间掩盖 E2E 时序问题，也不引入新的测试框架。
- 不处理现有依赖审计告警或升级 Vite/Vue 插件；它们与本轮边界重构分开处理。

## 风险与控制

最大风险是“只移动代码”时遗漏隐式导出或 E2E 断言。控制方式是先以失败测试锁定新边界，再机械迁移现有实现，保留 facade，并用返回结构与场景断言做双重回归。发布 job 与测试 job 位于同一工作流并显式依赖，避免跨工作流事件与提交错位。所有工作在 `codex/quality-boundaries` 隔离 worktree 中完成，主工作区的未提交改动不进入本分支。
