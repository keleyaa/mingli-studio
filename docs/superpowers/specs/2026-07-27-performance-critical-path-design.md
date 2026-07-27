# 首屏关键路径与异步命名运行时设计

> 状态：已实施，并通过本地门禁、GitHub Actions 与 GitHub Pages 在线制品验证。
>
> 本文取代未合并分支 `codex/performance-and-surname-boundaries` 中的性能部分。姓氏边界与 GitHub Pages 权限已经在当前 `main` 独立完成，不属于本次实现范围。

## 背景

当前生产构建的首屏 JavaScript 约为：

| 分块 | 原始大小 | gzip 大小 | 当前首屏状态 |
| --- | ---: | ---: | --- |
| 入口 | 253.13 KB | 88.64 KB | 静态加载 |
| `lunar` | 305.94 KB | 101.18 KB | `modulepreload` |
| `data` | 2,200.53 KB | 506.79 KB | `modulepreload` |

首屏 JavaScript gzip 合计约 `696.61 KB`。其中 `data` 占约 72.7%，但首页挂载只需要 Vue 外壳、表单、持久化画像、农历日期控件和轻量展示常量。

`data` 被带入首屏不是单一导入造成的：

- `App.vue` 静态导入 `engine.js` 和 `domain/data.js`。
- `HomeView.vue` 静态导入 `engine.js`，并通过立即执行的 watcher 在挂载时运行分析。
- `useAppStore.js -> profile.js -> input-boundaries.js -> data.js` 使 store 初始化也依赖完整字库。
- `HomeView`、`CompareView`、`ElementBars`、`radar-svg` 和导出模块为了少量标签或颜色直接导入 `domain/data.js`。
- `bazi` 模块为了五行常量间接依赖完整数据文件。
- `vite.config.js` 使用 `id.includes('data.js')`，会把 `wuge-data.js` 错误归入 `data` 分块。

只把 `engine.js` 改成动态导入不能解决问题。必须先拆开轻量元数据、画像规范化、命局分析和完整命名运行时的依赖边界。

## 目标

1. 首屏和空闲状态不请求完整候选字库或笔画库。
2. 农历输入控件继续立即可用，明确保留 `lunar` 首屏加载。
3. 首页首次有效交互后继续提供 300 ms debounce 的实时命局预览，但预览不加载完整命名字库。
4. 生成、重新生成、数量变更和正式姓名对比通过同一个缓存命名运行时加载完整字库。
5. 保持同步 `engine.js` 的公开 API、返回结构和领域测试契约不变。
6. 用代码级、构建级和真实浏览器网络级门禁共同锁定加载边界。
7. 初始静态 JavaScript gzip 总量不高于 220 KiB。

## 非目标

- 不修改历法、真太阳时、八字、传统规则、评分、候选排序或导出内容。
- 不修改研究证据门禁、Q-01 至 Q-05 状态或计算核心 Alpha 状态。
- 不修改 GitHub Pages 权限模型或部署 job 拓扑。
- 不改变字库、姓氏资料、笔画资料或五格资料的内容与来源。
- 不进行路由级拆包、Web Worker、数据压缩、二进制编码或农历库替换。
- 不提高 `chunkSizeWarningLimit` 隐藏完整字库仍大于 500 KB 的警告。
- 不要求构建必须产生 `strokes` 分块；当前该模块可能继续被 tree-shaking 移除。

## 加载契约

| 阶段 | 允许加载 | 禁止加载 | 用户可见行为 |
| --- | --- | --- | --- |
| 首次进入或直接打开 `/#compare` | Vue 外壳、store、画像、轻量元数据、地区、`lunar` | 完整 `data`、`strokes`、分析运行时、命名运行时 | 表单与农历控件立即可用；首页预览处于 idle |
| 首页首次 `input` / `change` 后 300 ms | 分析运行时、轻量姓氏目录、受支持字索引 | 完整 `data`、`strokes`、命名运行时 | 显示与最新表单一致的命局预览 |
| 首页“直接对比” | 已缓存或首次加载的分析运行时 | 完整 `data`、`strokes` | 验证出生资料，成功后携带新 profile 与 analysis 进入对比页 |
| 首页生成、工作台重新生成、数量变更、最近记录重算 | 命名运行时、完整 `data` 及实际需要的评分依赖 | 不相关模块 | 生成结果与现有同步流程一致 |
| 正式对比提交 | 命名运行时、完整 `data` 及实际需要的评分依赖 | 不相关模块 | 对比、替代名和导出结果与现有流程一致 |
| 偏好、权重和纯展示筛选 | 已有结果的轻量展示逻辑 | 分析运行时、命名运行时的新调用 | 不重新计算命名结果 |

初次挂载不再自动计算命局。返回首页时，如果 store 已有与当前 profile 对应的成功 analysis，可以直接展示该缓存结果。只有会改变 analysis key 的表单编辑才立即使旧预览失效，并在 debounce 后计算新预览；不改变 analysis key 的字段编辑保留当前预览状态，不递增 request id，也不调用 loader。

对应关系使用稳定 analysis key 判断。对 profile 与 `analysis.input` 分别规范化后，只序列化实际影响命局或其输入校验的字段：`surname`、`gender`、`birthDate`、`birthHour`、`useTrueSolarTime`、`birthLongitude`、`generationChar`。key 不一致时不得展示缓存 analysis。

## 模块边界

### 1. 轻量命名元数据

新增 `src/domain/naming-metadata.js`，只容纳：

- `ELEMENTS`
- `ELEMENT_COLORS`
- `STYLE_LABELS`

所有 UI、画像、命局、雷达图和导出模块改从该文件导入。`src/domain/data.js` 为兼容既有公开导出，可以 re-export 这些常量，但轻量调用方不得再导入 `data.js`。

### 2. 轻量姓氏与受支持字索引

新增：

- `src/domain/surnames.js`：现有姓氏元数据与查询集合。
- `src/domain/supported-character-index.js`：只包含完整字库中可参与评分字符的紧凑索引，不包含笔画、读音、释义或评分资料。

预览继续保持当前姓氏和字辈字校验语义，因此不把单字字辈的“是否收录”延后到生成阶段。索引与完整 `CHARACTERS` 的集合一致性必须由自动化测试锁定，避免双份目录漂移。

`src/domain/data.js` 继续保存完整 `CHARACTERS`、`BAD_WORDS` 和其他重型命名资料，并兼容 re-export `SURNAMES`。

### 3. 画像结构边界

新增 `src/domain/profile-boundaries.js`，容纳不依赖目录数据的结构规则：

- 出生时刻规范化与已知时刻判断。
- 经度规范化与有效性判断。
- 单汉字结构判断。
- 通用文本与严格数字规范化辅助。

`profile.js` 只依赖 `lunar`、轻量元数据和该结构边界，不再通过 `input-boundaries.js` 导入完整字库。

`input-boundaries.js` 继续提供完整分析与命名校验，但其目录依赖改为 `surnames.js` 和 `supported-character-index.js`。这样同步引擎与轻量预览使用同一套成员资格判断。

### 4. 轻量命局入口

不搬迁现有排盘核心。`src/domain/bazi/index.js` 继续负责阻断、部分结果、完整结果、真太阳时、子时边界、四柱、旺衰、格局、用神、神煞和大运计算。

在轻量元数据、画像结构边界和目录索引拆分完成后，`bazi/index.js` 的静态依赖闭包不再包含候选生成、评分、`domain/data.js` 或 `strokes.js`，因此可以直接作为分析运行时的领域入口。

现有 `calcBaziAnalysis()` 导出、同步签名、analysis 对象结构和中文错误信息全部保持不变。这样避免在性能任务中搬迁已经受大量回归测试保护的排盘主体。

### 5. 分析运行时

新增 `src/application/preview-runtime.js`，只导出：

```js
analyzeProfile(rawInput): Analysis
```

它以薄包装或别名方式复用 `calcBaziAnalysis()`，不复制排盘逻辑，也不导入 `naming-workflow.js`、generation、scoring、`domain/data.js` 或 `strokes.js`。

### 6. 命名运行时

新增 `src/application/naming-runtime.js`，只导出：

```js
generateNames(rawInput): GenerationResult
compareName(rawInput): CompareResult
```

它复用现有 `naming-workflow.js`、generation、scoring 和完整数据。同步 `engine.js` 继续按当前方式导出同步 API，单元测试和非 UI 调用方无需迁移为 Promise。

### 7. 异步计算服务

新增 `src/application/async-calculation-service.js`。该模块向 UI 暴露：

```js
analyzeProfileAsync(rawInput): Promise<Analysis>
generateNamesAsync(rawInput): Promise<GenerationResult>
compareNameAsync(rawInput): Promise<CompareResult>
getRuntimeLoadFailure(runtime): RuntimeLoadError | null
```

内部维护两个独立 loader：

- analysis loader 动态导入 `preview-runtime.js`。
- naming loader 动态导入 `naming-runtime.js`。

每个 loader 必须：

1. 合并并发导入并缓存成功 Promise。
2. 导入失败后清空应用层 Promise，避免永久保留 rejected Promise；但不承诺同一文档内可以重新获取相同模块 URL。
3. 不吞掉领域异常，不把领域校验错误包装成网络加载错误。
4. 提供可注入 loader 的 factory，便于在 Vitest 中稳定测试并发、缓存和失败分类。

analysis loader 与 naming loader 不共享粗粒度 `engine.js` namespace，避免实时预览再次把完整字库带入网络关键路径。

动态 import 拒绝必须包装为专用 `RuntimeLoadError`，至少包含 `runtime: 'analysis' | 'naming'` 与原始 `cause`。只有 importer 拒绝会转换成该类型；模块成功加载后由 `analyzeProfile`、`generateNames` 或 `compareName` 抛出的领域异常保持原类型和原文案。UI 以该类型区分 `load-error` 与领域错误。

Chromium 会在当前文档的 module map 中缓存失败的模块 URL。清空底层 loader 的 rejected Promise 后再次执行相同 `import()` 仍可能不发起网络请求，因此 `RuntimeLoadError` 的恢复命令固定为重新加载页面，不实现 cache-busted URL 或同页重试。重新加载会放弃尚未成功提交的表单草稿；不得为了隐藏这一限制而把无效输入写入持久化 profile。

清空 rejected Promise 只属于底层 loader 的资源释放与可注入测试契约。`async-calculation-service.js` 还必须维护 analysis 与 naming 两个互相独立、持续到当前 document 结束的失败锁存。首次 importer 拒绝时保存对应 `RuntimeLoadError`；此后同一 runtime 的异步入口立即拒绝该锁存错误，不再次调用 importer。`getRuntimeLoadFailure(runtime)` 向 UI 暴露锁存状态，整页重新加载是清除状态的唯一方式。领域异常不得写入锁存。

analysis 锁存只阻断实时预览和首页直接对比，命名生成与正式对比仍可尝试 naming runtime。naming 锁存只阻断首页生成、工作台重新生成、数量变更、最近记录重算和正式对比，已经可用的 analysis 预览仍可继续更新。当前视图和之后挂载的相关视图都必须读取锁存状态，显示持久化加载错误与“重新加载页面”命令，并禁用受影响入口；另一个 runtime 的入口不得被连带禁用。

## 静态导入切断清单

实现必须切断以下路径：

- `App.vue -> engine.js`
- `App.vue -> domain/data.js`
- `HomeView.vue -> engine.js`
- `HomeView.vue -> domain/data.js`
- `CompareView.vue -> domain/data.js`
- `profile.js -> domain/data.js`
- `profile.js -> input-boundaries.js`
- `bazi/pillars.js -> domain/data.js`
- `bazi/energy.js -> domain/data.js`
- `ElementBars.vue -> domain/data.js`
- `radar-svg.js -> domain/data.js`
- `export.js -> domain/data.js`

`preview-runtime.js` 的完整静态依赖闭包不得包含：

- `src/domain/data.js`
- `src/domain/strokes.js`
- generation 目录
- scoring 目录

## UI 状态与并发

### 实时预览

首页预览状态为：

```text
idle -> loading -> ready | domain-error | load-error
```

- 初始状态为 idle，不在 mount 时动态导入分析运行时。
- 只有 analysis key 与当前规范化 profile 一致时，才能用 store 中的 analysis 初始化 ready 状态。
- 保留 300 ms debounce。
- 每次表单事件先派生新的 analysis key；style、count、originalName 和 ancestorNames 等不影响命局的字段不改变 key，必须保留当前 `ready`、`domain-error` 或 `load-error` 状态，不重置 timer、request id 或 loader。
- key 发生变化时才清除旧预览和旧领域错误、取消既有 timer、递增 request id 并启动新的 debounce。若 analysis runtime 已锁存失败，则保持 `load-error`，不得调度或调用 loader。
- 只有最新 request id 可以写入 `previewAnalysis` 或 `previewError`。
- 组件卸载时清除 timer，并使所有未完成请求失效。
- 预览加载不锁定表单，只在命局概览区域设置 `aria-busy`。
- 动态导入失败后写入 analysis 锁存，显示持久化内联错误和明确的“重新加载页面”命令；toast 只作为辅助反馈。后续 key 变化不清除该错误，也不再次调用 importer。
- 重新加载通过新文档重新获取模块，不在同一页面再次调用失败的 runtime loader。

### 生成与对比

显式计算动作共享一个 operation token 和 busy 状态：

- 首页生成。
- 首页直接对比。
- 工作台重新生成。
- 工作台数量变更。
- 最近记录重算。
- 对比页正式提交。

同一时刻只允许一个当前有效的显式计算动作。相关按钮和侧栏“最近推演”等其他计算入口必须 disabled，并通过 `aria-busy` 暴露等待状态。已经被取消但仍在网络层完成的旧请求只允许被忽略。迟到结果只有在 operation token 仍为当前值时才能提交到 store。

busy 只描述当前动作是否进行中，不能代替 runtime 失败锁存。捕获 `RuntimeLoadError` 后必须清除 busy，但对应 runtime 的所有计算入口继续 disabled；再次触发动作的 guard 必须在写入 busy 前读取 `getRuntimeLoadFailure(runtime)`，不得再次调用 importer。另一个 runtime 未失败的入口保持可用。

显式动作开始后，当前视图中所有会改变该动作输入或结果目标的控件均 disabled。侧边导航继续可用；任何路由变化必须递增 operation token、清除当前 busy 状态并使迟到结果失效。组件卸载也必须执行相同的逻辑取消，虽然已经开始的动态 import 或同步计算不要求物理中止。

设置 busy 后，调用运行时前必须等待 Vue `nextTick()` 并让出至少一个 `requestAnimationFrame`。这样运行时已经缓存时，同步 CPU 计算开始前也有机会绘制 disabled 与 `aria-busy` 状态。该让步通过可注入 scheduler 的单元测试锁定。

任何动作开始时：

- 使未完成预览失效。
- 清除与新输入不再一致的 `compareResult`。
- 不提前写入 profile、recent、names 或导航状态。

成功时一次性提交规范化 profile、analysis 和业务结果。领域失败继续使用现有内联错误、compareError 或 toast；`RuntimeLoadError` 必须写入对应 document 生命周期锁存，并保存为当前操作区的持久化错误，提供“重新加载页面”命令，toast 只作辅助。不论哪种失败，都不写入 profile、recent、names、compareResult，也不导航。

快速对比成功时必须同时写入新 analysis，避免 profile 已更新但全局 analysis 仍来自旧输入。

对比页出生资料、原名、外部名字或目标候选集合发生编辑时，旧对比结果和导出入口立即失效。目标集合变化包括 `selectedName`、`selectedNames`、精选、勾选、移除和替换。偏好与权重只影响已有结果的展示，不触发命名运行时。

## 构建分块

`vite.config.js` 增加可直接测试的分块分类函数。分类前先：

1. 将反斜杠统一为 `/`。
2. 移除查询参数。
3. 使用精确目录或文件尾匹配，不使用 `includes('data.js')`。

分类规则：

- `/node_modules/lunar-javascript/` -> `lunar`
- `/src/domain/strokes.js` -> `strokes`
- `/src/domain/data.js` -> `naming-data`

`wuge-data.js` 不得被归入 `naming-data`。`manualChunks` 只负责稳定命名和审计，不负责制造懒加载；真正的加载边界必须由动态 import 图保证。

构建开启 `build.manifest: true`，为构建验证脚本与 Playwright 提供不依赖哈希文件名的资源映射。

同时新增仅在构建期工作的 Vite 插件。插件在当前实际构建的 `generateBundle` 阶段读取 `OutputChunk.modules`，并输出 `dist/.vite/bundle-audit.json`。报告中的模块路径必须规范化为项目相对路径，且至少记录：

- `fileName`
- `name`
- `isEntry`
- `isDynamicEntry`
- `imports`
- `dynamicImports`
- `modules`

该报告来自随后被验证、运行 E2E 和上传的同一份 `dist`。不得通过第二次 `write: false` 构建代替它，否则源码归属检查和最终制品可能不是同一次构建。

## 自动化门禁

### 1. Vitest 契约

新增或更新测试，覆盖：

- 分块分类对 macOS、Linux、Windows 路径和查询参数一致。
- bundle audit 报告只写项目相对模块路径，不泄露构建机器绝对路径。
- `domain/data.js`、`strokes.js`、`wuge-data.js` 和 `lunar-javascript` 的分类结果正确。
- analysis 与 naming loader 的并发调用只执行一次动态导入。
- loader 成功后复用缓存；底层失败后清空 rejected Promise，但服务层分别锁存 analysis 与 naming 失败，同一 document 内后续调用不再次执行 importer，整页重新加载后才恢复。
- 动态 import 拒绝转换为带 runtime 标识的 `RuntimeLoadError`；领域异常原样透传。
- analysis key 只包含规定字段，并阻止不匹配 profile 复用旧 analysis；非 key 字段编辑保持 `ready` 且不重置 request id、不调用 loader。
- analysis 锁存不阻断 naming 入口，naming 锁存不阻断 analysis 入口；受影响动作在 busy 清除后仍保持 disabled。
- 显式动作在调用运行时前等待一次可绘制帧，路由取消后迟到结果不可提交。
- preview runtime 对完整、部分、子时阻断、真太阳时缺经度、复姓、未知姓氏和未知字辈字保持现有 analysis 语义。
- naming runtime 与同步 `engine.js` 对代表性生成和比较输入深度一致。
- 轻量姓氏目录、受支持字索引与完整数据集合一致。
- `engine.js` 的同步公开导出保持不变。

### 2. 构建产物验证

新增 `scripts/verify-bundle-boundaries.mjs` 和 `npm run verify:bundle`。脚本读取 `dist/.vite/manifest.json`、`dist/.vite/bundle-audit.json`、`dist/index.html` 和实际分块文件，执行以下断言：

1. 入口静态 imports 闭包不含 `naming-data` 或已生成的 `strokes`。
2. preview runtime 静态闭包不含 `naming-data`、`strokes`、generation 或 scoring。
3. `naming-data` 恰好存在一个，并能从入口通过 dynamic imports 到达。
4. `strokes` 可以不存在；存在时不得位于入口或 preview 静态闭包。
5. `index.html` 不包含 `naming-data` 或 `strokes` 的实际文件路径。
6. `lunar` 允许位于入口静态闭包。
7. 入口及其静态 JavaScript 闭包的 gzip 总量不高于 220 KiB。
8. `wuge-data.js` 不属于 `naming-data` 分块。
9. 入口与 preview 静态闭包的源码模块集合分别满足本规格的禁止导入清单；即使某个 runtime 被 Rollup 内联，也必须被模块归属报告识别并阻断。
10. `preview-runtime.js` 与 `naming-runtime.js` 各自只归属一个可从入口动态到达、但不在入口静态闭包中的分块；preview 分块的静态闭包不得包含 `naming-data`。

验证失败必须以明确的分块名、模块路径或预算数值退出非零状态。

gzip 预算算法固定为：递归计算入口静态 imports 闭包并去重，只统计 `.js` 文件；每个 HTTP 分块分别使用 `gzipSync(content, { level: 9 })`，最后累加压缩字节数并与 `220 * 1024` 比较。不得先拼接多个分块再统一 gzip。

### 3. Playwright 资源时序

新增 `tests/e2e/performance-loading.spec.js`。每个资源阶段使用独立的新 BrowserContext，并在 `goto` 前读取 manifest 与 bundle audit 报告、安装请求监听和扩大 Resource Timing buffer。运行时资源通过审计报告中包含对应源码模块的 `fileName` 定位，重型数据资源通过 manifest 与审计报告交叉确认。

至少拆成五个独立场景：

1. 首页预览与生成：`page.goto('/', { waitUntil: 'networkidle' })` 后未请求 `naming-data` 或 `strokes`，农历控件可用；等待超过 preview debounce 后仍未请求分析运行时；修改有效输入并等待最新命局预览出现后，analysis runtime 已请求但 `naming-data` 仍未请求；提交生成并进入工作台后，`naming-data` 已请求且生成结果可用。
2. 首页“直接对比”：新上下文打开首页，完成首次有效编辑和预览后仍无 `naming-data`；点击“直接对比”进入对比页后仍无 `naming-data`；填写有效手工名字并正式提交后才加载 `naming-data`，且对比结果可见。
3. 对比页深链：新上下文直接打开 `/#compare`，初始不请求 `naming-data`；正式提交有效对比后才加载它。
4. 分析 chunk 恢复：新上下文首次请求 analysis runtime 时由 route 返回一次失败响应；页面显示持久化 load-error 与“重新加载页面”命令；触发重新加载后，新文档仍保持 idle，且在再次编辑前不得请求 analysis runtime、`naming-data` 或 `strokes`；用户再次完成有效编辑后，新文档才重新请求 analysis runtime 并成功显示预览，完整 `naming-data` 仍未请求。
5. 命名 chunk 恢复：新上下文先完成有效编辑和 analysis 预览，再让首次 naming runtime 请求失败；生成动作不得写入 profile、recent、names 或导航，busy 清除后所有 naming 入口仍 disabled 并显示持久化“重新加载页面”命令，继续修改 analysis key 仍可使用 analysis runtime 更新预览，且不得再次请求 naming runtime。整页重新加载后先保持 idle，再由用户重新填写有效输入并提交生成，新的 naming runtime 请求成功且结果可用。

另用可控的 route 延迟覆盖连续输入、busy 与卸载：请求开始和按钮 disabled 通过 `page.on('request')` 或 deferred route 判断；手工导航后释放响应，验证迟到结果不会写回或自动导航；释放响应后再用 Resource Timing 和 UI 结果验证完成状态。热缓存重新生成通过 scheduler 单元测试和浏览器 `aria-busy` 断言共同覆盖。正向等待使用 `expect.poll()`，固定等待只用于超过 300 ms debounce 的初始空闲负向检查。

测试通过 manifest 与 bundle audit 报告中的实际 `file` / `fileName` 字段定位资源，不匹配哈希文件名，也不断言浏览器请求次数恰好为 1。缓存去重由 Vitest 单独验证。

### 4. 既有回归

必须继续通过：

- 研究证据门禁。
- 全量 Vitest。
- 生产构建与 `verify:bundle`。
- 全量 Playwright E2E。
- 依赖审计与 `git diff --check`。

现有行为重点包括：

- 首页生成 20 个候选名并进入工作台。
- 复姓、空姓氏、非字符串姓氏、子时边界、未知时刻和真太阳时缺经度的阻断语义。
- 农历闰月和日期上限收敛。
- 工作台筛选、IME、收藏、导出、候选对比和手工名字对比。
- 失败提交不导航、不写入持久化状态并清除旧对比结果。
- profile、原名、外部名字或目标候选集合变化后，旧对比与导出入口立即失效。
- skip link、当前路由和焦点行为。

## CI 与同一制品

CI 不改变权限和 job 依赖，只调整测试 job 内部步骤：

1. 安装依赖与静态检查。
2. 全量 Vitest。
3. 生产构建。
4. `npm run verify:bundle`。
5. 安装 Chromium 后直接运行 `npx playwright test`，不再次构建。
6. 上传刚才通过 bundle 门禁和 E2E 的同一个 `dist`。

Playwright 的 `webServer.command` 必须保持为只启动既有制品的 `npm run preview -- --host 127.0.0.1 --port 4173 --strictPort`，不得包含 `build`、`test:e2e` 或其他会重写 `dist` 的命令。这样 Playwright 启动服务器时不会在 bundle 验证之后偷偷生成另一份制品。

本地 `npm run test:e2e` 调整为 `npm run build && npm run verify:bundle && playwright test`，防止开发者误测旧 `dist` 或绕过性能门禁。CI 因已经显式构建和验证，直接运行 Playwright 来保证上传制品没有在验证后被替换。

`tests/release-gates.test.js` 必须同步锁定新的 `test:e2e` 命令、bundle gate 位置和 CI 直接运行 Playwright 的顺序，同时断言 `webServer.command` 等于上述 preview-only 命令并明确排除 `build` 与 `test:e2e`，继续锁定现有权限与同一制品上传关系。

README 的开发命令同步加入 `npm run verify:bundle`，并说明 `test:e2e` 已包含生产构建与 bundle 门禁。历史计划文档保持历史状态，不回写为当前实现说明。

## 风险与控制

### 目录索引漂移

受支持字索引与完整字库形成两个表示。集合一致性测试必须逐项比较，任何新增、删除或重复字符都会阻断提交。

### 异步迟到写入

debounce、动态导入和路由切换可能产生乱序结果。preview request id 与全局 operation token 分别控制预览和显式动作，只允许当前请求写入。

### 用户在预览完成前提交

生成和对比不依赖预览缓存，直接使用 naming runtime 做完整规范化、校验和计算。analysis runtime 加载失败不能阻止用户直接尝试生成或正式对比；如果 naming runtime 自身加载失败，则必须重新加载页面后再试。

### 分块名字稳定但依赖仍静态

`manualChunks` 不能证明懒加载。manifest、bundle audit 静态闭包检查和浏览器真实网络断言共同防止“只是改名但仍首屏下载”。

### 动态字库仍然很大

本阶段接受命名动作时约 `506.79 KB gzip` 的字库下载和 2.2 MB 解析成本。数据压缩、分片或 Worker 化需要独立设计，不能与本次关键路径拆分混合。

## 完成标准

- 首屏和空闲状态不请求完整字库或笔画库。
- 首次有效输入后预览完成，完整字库仍未请求。
- 生成和正式对比首次需要时加载完整字库，结果与同步引擎一致。
- 初始静态 JavaScript gzip 不高于 220 KiB。
- `lunar` 保持首屏可用，农历 E2E 不回归。
- 同步 `engine.js` 与所有既有公开返回结构不变。
- 构建、真实网络和并发错误路径均有自动化门禁。
- CI 上传的 `dist` 与 bundle/E2E 验证的是同一份制品。
- README、package scripts、CI 和发布门禁测试对验证顺序的描述一致。
- 新实现合并到 `main` 后，删除已被取代的 `codex/performance-and-surname-boundaries` worktree 与本地分支。
