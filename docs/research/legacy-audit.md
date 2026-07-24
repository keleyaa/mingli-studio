# Legacy 实现审计

状态：暂定
最后核验：2026-07-24
证据等级：第四级（线索）；代码事实已复核，算法与数据正确性尚未独立验证

## 用途

记录当前 legacy 实现的职责、可观察输出、数据入口、依赖、风险和不可直接继承项。本文只为独立重建提供行为样例、问题清单和来源线索，不把 legacy 代码、注释、测试快照或生成数据认定为新核心的算法依据。

## 证据范围

- 审计基线：分支 `codex/professional-rebuild-plan`，提交 `a779861ff4719238cee3ea1ff3629df5f0a02ca9`。
- 代码事实：以当前提交中的实现、导入、返回结构、锁文件和直接运行输出为证据；引用均使用仓库相对路径与行号。
- 来源事实：代码注释只记录为“实现自述”，不证明传统规则、字典内容、经纬度或历法结果正确，也不证明上游数据允许再分发。
- 许可证事实：本次只记录 `package-lock.json` 中可见的包版本与许可证字段，不替代后续对官方仓库、依赖数据和再分发条件的核验。
- 行为复核：直接运行 `normalizeProfile({ surname: '欧阳', originalName: '欧阳明', birthDate: '1990-05-15' })` 得到姓氏 `欧`、原名 `欧明`、出生小时 `9`；`findOrCreateChar('龘')` 得到 `source: 'estimated'`、`strokes: 20`、`element: '木'` 和固定释义 `字形稳正`。
- 未执行全量 legacy 正确性验证。凡需外部历法、字典、传统文献或真实产品运行对照才能判断者，均标为“待运行时验证”或“待来源核验”。

风险等级定义：`严重` 表示会产生用户可见但无充分依据的确定性结果，或会直接污染新核心；`高` 表示来源、模型边界或复现链存在阻塞；`中` 表示行为可作线索，但迁移前必须重新设计和验证。

## 当前结论

legacy 是一个从输入归一化、八字排盘、传统规则、候选生成到综合评分的耦合流水线。代码确认存在默认出生时间、复姓静默截断、未知字笔画与五行估算、不透明综合评分、多个传统模块混入同一分数等行为。新核心不得直接继承这些实现；可保留的只有输入样例、输出形状和风险回归样例，且必须重新取得来源、许可证、规则版本和独立验证证据。

## Legacy 表面清单

### `src/domain/bazi/`

- **当前职责与输出：** `calcBaziAnalysis` 把归一化输入串联到农历解析、真太阳时、四柱、节气、能量、格局、喜忌、神煞、大运和流年，返回 `bazi`、`energy`、`needs`、`yongJi` 与自然语言 `summary`（`src/domain/bazi/index.js:16-79`）。`calcPillars` 始终构造年、月、日、时四柱（`src/domain/bazi/pillars.js:137-153`），没有三柱返回分支。
- **数据入口与依赖：** `pillars.js` 和 `fortune.js` 直接导入 `lunar-javascript`（`src/domain/bazi/pillars.js:1`、`src/domain/bazi/fortune.js:1`）；锁文件固定安装版本 `1.7.7`、许可证字段为 MIT（`package-lock.json:1155-1160`）。能量权重、藏干权重、格局、调候、喜忌和神煞表来自仓库内常量与手写规则，例如能量基值和加权在 `src/domain/bazi/energy.js:21-64`，神煞解释在 `src/domain/bazi/shensha-core.js:10-41`。
- **来源或许可证未知处：** 包许可证字段已找到，但其历法边界、时区/DST、换日约定和 API 结果尚未与独立资料核验。手写传统规则没有逐条来源 ID、版本、流派、争议和许可证；代码中的书名或“依据”注释不算事实来源。
- **为何不得直接继承：** 模块只接受完整时刻并持续计算时柱依赖项；未知时间无法降级为三柱。客观历法、传统规则和自然语言断言在同一个返回对象内，且缺少 `ruleVersion`、`dataVersion`、`evidenceIds`、`confidence` 与 `limitations`。
- **可保留的测试样例：** 可保留 `tests/true-solar-time.test.js:9-57` 的 120°、126°、87° 输入和跨时辰观察，以及 `tests/bazi-internals.test.js:10-129` 的结构/不变量样例；在独立来源确认前，不保留它们为算法正确性的黄金期望。
- **风险等级：严重。** 算法与传统断言耦合，未知出生时间会被上游默认值掩盖，且完整时柱结果会继续流入评分。

### `src/domain/scoring/`

- **当前职责与输出：** `scoreName` 计算 10 个维度，将用神、五行、格局、通关、调候、五格、音律、三才、寓意、字形加权，再叠加神煞、卦象、大运、生肖、置信度和“病药”惩罚，输出 `score`、`grade`、`breakdown`、`scoringModel`、`assessment` 等字段（`src/domain/scoring/core.js:26-125`）。权重是仓库内固定常量（`src/domain/constants.js:72-85`）。
- **可观察输出：** legacy 会据总分给出“可以保留”“建议优先参考替代方案”等决策文案（`src/domain/scoring/core.js:132-151`），比较引擎再用综合分和偏好权重排序并输出“综合最强”“可优先定稿”等结论（`src/domain/compare-engine.js:17-45`、`src/domain/compare-engine.js:132-158`）。
- **数据入口与依赖：** 输入来自八字分析、姓名字库、五格/三才、卦象和生肖模块；评分函数通过导入把这些传统体系接入一个结果（`src/domain/scoring/core.js:1-24`）。
- **来源或许可证未知处：** 没有找到各权重、阈值、加减分、坏谐音集合或决策文案的独立来源、版本与校准数据。`tests/scoring-core-characterization.test.js:19-72` 固定了 `李清言` 的当前分解结果，但它只是实现快照，不是正确性证据。
- **为何不得直接继承：** 用户看见单一 `score` 和明确排序，但分数把客观/传统/现代/产品偏好混成同一量纲；即使返回 breakdown，也没有来源、流派、争议或权重治理记录。新系统禁止不透明综合吉凶分。
- **可保留的测试样例：** `李清言` 的输入和字段形状可作为 legacy 差分样例；基础加权分 `baseScore: 68`、各维度数值及阈值不得复制为新规则。该测试只约束最终 `score` 位于 `20–98`，不固定最终总分。
- **风险等级：严重。** 这是不透明综合评分和传统模块混合的主要汇合点。

### `src/domain/generation/`

- **当前职责与输出：** 候选模块从 `CHARACTERS` 过滤字库，按八字需要/用神预选，组合单字或双字名，调用 `scoreName` 排序，返回 `{ analysis, names }`（`src/domain/generation/candidates.js:7-96`）。比较模块剥离姓氏、限制名字最多两字、评分原名/候选并生成替代项（`src/domain/generation/comparison.js:7-41`）。`src/domain/generation.js:1-3` 只是导出入口。
- **数据入口与依赖：** 直接依赖 `src/domain/data.js`、legacy 八字分析和评分结果。未知姓氏或汉字通过 `kangxiStrokes`、`estimateStrokesRaw` 和按笔画取模的五行估算被合成为可评分对象（`src/domain/generation/characters.js:11-55`）。
- **来源或许可证未知处：** 候选适用性、性别、风格、释义、避讳、元素和排序阈值没有逐项来源与版本。未知字固定补出“字形稳正”而非返回未知（`src/domain/generation/characters.js:30-43`）。
- **为何不得直接继承：** 生成器直接继承不透明评分和未审计字库，且估算值能进入候选/原名评分。它无法满足“未知数据停止相关维度”和分层可解释排序。
- **可保留的测试样例：** `tests/generation-helpers.test.js` 中候选首字与五行组合多样性、固定辈分字、多候选解析和替代项可保留为工作流样例；当前候选、分数、五行命中率和排序不得作为新核心期望。
- **风险等级：严重。** 未审计数据和估算结果会经排序直接影响用户选择。

### `src/domain/wuge/` 与实际五格文件

- **路径核验：未发现。** 当前提交不存在 `src/domain/wuge/` 目录；实际实现是 `src/domain/wuge.js` 与 `src/domain/wuge-data.js`。
- **当前职责与输出：** `calcWuge` 从姓氏及一至三字名字笔画返回天格、人格、地格、外格、总格；`calcSancai` 和 `evaluateSancai` 返回三才五行、分数、标签和关系解释（`src/domain/wuge.js:6-46`）。`countLuckyWuge` 将五格值映射为吉数数量（`src/domain/wuge.js:67-72`）。
- **数据入口与依赖：** 输入是 legacy 康熙笔画；数理与三才文案来自 `src/domain/wuge-data.js`。该文件开头只有笼统“传统姓名学/熊崎健翁”注释，没有版本、页码、直接来源或许可证（`src/domain/wuge-data.js:1-2`、`src/domain/wuge-data.js:96`）。
- **来源或许可证未知处：** 81 数理、三才配置、吉凶标签、适用的简繁/康熙笔画口径均未完成来源核验。注释不能证明内容可用于生产或再分发。
- **为何不得直接继承：** 五格/三才应是可关闭的独立传统附加模块，不应进入八字或现代姓名质量总分；当前实现还接受三字名字，超出冻结的一或二字名边界（`src/domain/wuge.js:7-18`）。
- **可保留的测试样例：** `tests/wuge.test.js:5-29` 的 `7 + [6]`、`7 + [6, 9]` 和三字输入可分别作为单/双字行为样例与范围拒绝反例；数理吉凶期望须重新取证。
- **风险等级：高。** 公式行为可复现，但来源、适用范围和输出语义未验证。

### `src/domain/zodiac/` 与实际生肖文件

- **路径核验：未发现。** 当前提交不存在 `src/domain/zodiac/` 目录；实际实现是 `src/domain/zodiac.js`。
- **当前职责与输出：** 文件内置十二生肖宜忌字符集合和解释，`checkZodiacChar` 返回 `{ ok, liked?, reason }`，`getZodiacNamingAdvice` 返回宜忌列表及原因（`src/domain/zodiac.js:4-123`）。
- **数据入口与依赖：** 输入是生肖和字/部首对象；没有外部运行时依赖。规则只由文件顶部“traditional Chinese naming conventions”自述说明（`src/domain/zodiac.js:1-2`）。
- **来源或许可证未知处：** 宜忌字符集合、部首匹配方式、三合/相冲解释没有具名版本、流派、直接来源或许可证。
- **为何不得直接继承：** 字符包含匹配会把字形、部首和字符文本混作一种关系（`src/domain/zodiac.js:83-111`），且该结果进入综合评分。新系统必须将生肖作为独立、可关闭、有来源和争议说明的附加模块。
- **可保留的测试样例：** `tests/zodiac.test.js:5-44` 的十二生肖覆盖、无效生肖、喜/忌/中性输入可保留为行为样例；“沛”“駿”等规则结果须在来源核验后才能成为生产期望。
- **风险等级：高。** 传统规则来源缺失且被用于评分。

### `src/domain/places.js`

- **当前职责与输出：** 导出省市层级、城市/省级经度，并由 `getCityLongitude` 依次使用城市值、省级值、最后默认北京经度 `116.4`（`src/domain/places.js:5-14`）。
- **数据入口与生成链：** `scripts/build-places.cjs` 手写近似经度，自述为“approximate”，并 `require('china-division')` 构建行政区（`scripts/build-places.cjs:1-3`、`scripts/build-places.cjs:55-79`）。未在 `package.json` 或 `package-lock.json` 发现 `china-division` 声明。
- **来源或许可证未知处：** 注释只写“public geographic reference data”，没有 URL、版本、坐标口径、日期或许可证；生成数据还含港澳台值，超出新产品范围。
- **为何不得直接继承：** 未识别地点会静默回退到 `116.4`，导致真太阳时使用错误经度而不报错。行政区与经度数据缺少可复现来源，生成脚本也写入 `src/places.js`，并非当前 `src/domain/places.js`（`scripts/build-places.cjs:83-87`）。
- **可保留的测试样例：** `tests/profile-boundaries.test.js:15-23` 的乌鲁木齐输入可作为查表行为样例；回退北京经度应改为“未知/拒绝”的反例。
- **风险等级：严重。** 静默位置回退会改变排盘时间。

### `src/domain/data.js`

- **当前职责与输出：** 导出五行、界面风格、姓氏表、8,847 个字符对象和坏字集合（`src/domain/data.js:1-19`、`src/domain/data.js:122`、`src/domain/data.js:8980`）。字符对象直接携带 `strokes`、`element`、`pinyin`、`gender`、`tags`、`meaning`、`tier` 和 `nameExamples` 等字段。
- **数据入口与生成链：** `scripts/rebuild-data.cjs` 混用 Kangxi CSV、`cnchar`、多个 `/tmp` 文件、手工内容和模板生成；外部输入包括 `/tmp/manual-meanings.json`、`/tmp/naming-chars-array.json`、`/tmp/gsc_pinyin.csv`、`/tmp/char_detail.jsonl`、`/tmp/qiming-data/...`、`/tmp/hanzi-db.sql`（`scripts/rebuild-data.cjs:58-180`）。脚本将输出写到 `src/data.js` 而不是当前 `src/domain/data.js`（`scripts/rebuild-data.cjs:548-663`）。
- **来源或许可证未知处：** `/tmp` 输入没有下载步骤、校验和、版本或许可证；“national baby name statistics”“GSC”“mapull”“CSDN”等仅是注释/标签。许多生成释义来自按部首/五行模板，不是字典原文。数据行没有稳定来源 ID。
- **为何不得直接继承：** 无法从生成文件追踪每个字段的来源、转换和使用许可；生成脚本与当前模块路径脱节，不能从干净环境复现同一文件。未知或缺失五行还存在默认 `木` 的分支（`scripts/rebuild-data.cjs:596-612`）。
- **可保留的测试样例：** 常用姓氏和字符可作为待核验抽样清单；现有释义、性别、标签、元素和“坏字”判断不得直接复制。
- **风险等级：严重。** 数据血缘、许可证和可复现性均阻塞直接复用。

### `src/domain/strokes.js`

- **当前职责与输出：** 导出当前字符笔画映射和 `estimateStrokesRaw`。未知基本汉字按 Unicode 码位分入 32 个桶估算；非基本汉字统一返回 `8`（`src/domain/strokes.js:7-15`）。
- **数据入口与生成链：** 文件注释声称来自 `breezyreeds/kangxi-strokecount` 并经过 `cnchar-trad` 修正（`src/domain/strokes.js:1-4`）。`scripts/rebuild-strokes.cjs` 从 GitHub `master` 下载未固定提交/校验和的 CSV，缺失时先用 `cnchar.stroke`，再退化为码位取模 `(codePoint % 17) + 3`（`scripts/rebuild-strokes.cjs:10-31`、`scripts/rebuild-strokes.cjs:89-104`）。
- **来源或许可证未知处：** 生成文件的 MIT 注释未在本任务独立核验；简繁转换例外集合和手工修正没有来源记录。脚本读取/写入 `src/data.js`、`src/strokes.js`，与当前 `src/domain/` 路径不一致（`scripts/rebuild-strokes.cjs:53-55`、`scripts/rebuild-strokes.cjs:126-150`）。
- **为何不得直接继承：** 估算笔画会继续推导五行、五格、三才和总分；这与“未知字符显示未知并停止相关维度”直接冲突。
- **可保留的测试样例：** 脚本列出的王、陈、张、宁、杰等样本可作为待独立字典核验的抽样集合（`scripts/rebuild-strokes.cjs:152-168`），不能直接当黄金值。
- **风险等级：严重。** 估算值伪装为确定笔画并影响下游结论。

## 生成脚本审计

| 路径 | 当前作用 | 复现与来源风险 | 结论 |
| --- | --- | --- | --- |
| `scripts/rebuild-data.cjs` | 混合笔画、`cnchar`、手工与 `/tmp` 字典，生成候选字库 | 多个外部文件无获取/版本/许可证；输出路径是旧的 `src/data.js` | 不继承；仅保留输入类型和转换步骤作为调查线索，风险严重 |
| `scripts/rebuild-strokes.cjs` | 下载 Kangxi CSV，简繁修正，生成笔画表与估算桶 | 跟随 `master`、无校验和、有两级估算兜底、输出路径过时 | 不继承；关键字符样本待独立核验，风险严重 |
| `scripts/build-places.cjs` | 结合手写经度与 `china-division` 生成地点模块 | 经纬度只有模糊来源说明；依赖未声明；输出路径过时 | 不继承；行政区名称可作覆盖线索，风险高 |

## 依赖审计

| 依赖 | 当前版本与许可证字段 | 当前用途 | 审计结论 |
| --- | --- | --- | --- |
| `lunar-javascript` | `1.7.7`、MIT（`package-lock.json:1155-1160`） | 公农历、干支、节气、大运/流年、纳音 | 包身份可追踪；算法约定、历史时区、DST、边界与新用途正确性待独立交叉验证，不得直接成为新核心依据 |
| `cnchar` | `3.2.6`、MIT（`package-lock.json:740-749`） | 构建时拼音、笔画及插件宿主 | 仅为 devDependency；包许可证不证明输出数据来源或再分发权，待核验 |
| `cnchar-info` | `3.2.6`、MIT（`package-lock.json:750-759`） | 构建时五行信息 | 五行字段的知识来源、流派和许可未从锁文件得知，不继承 |
| `cnchar-radical` | `3.2.6`、MIT（`package-lock.json:760-769`） | 构建时部首和模板释义 | 部首数据可作候选线索；模板释义不是可靠字义来源，不继承 |
| `cnchar-trad` | `3.2.6`、MIT（`package-lock.json:770-779`） | 构建时简繁转换与笔画修正 | 多对多异体与康熙字形口径尚未验证，不继承转换结果 |

## 必查风险结论

### 不透明综合评分

**确认存在，风险严重。** 固定权重将 10 个不同性质维度相加（`src/domain/scoring/core.js:39-69`），又叠加神煞、卦象、大运、生肖和惩罚得到单一 `score`（`src/domain/scoring/core.js:71-95`）；随后以该分数排序并给出改名建议（`src/domain/scoring/core.js:132-151`）。虽然输出 breakdown，但没有逐规则来源、版本、争议、校准依据或用户可关闭边界，因此仍属不透明综合判断。

### 默认出生时间

**确认存在，风险严重。** `normalizeProfile` 在 `birthHour` 缺失或非数值时填 `9`（`src/domain/profile.js:51-53`），之后 `calcBaziAnalysis` 无差别计算完整时柱、神煞、大运和喜忌（`src/domain/bazi/index.js:24-75`）。直接运行也观察到缺失时间输出 `birthHour: 9`。**未发现**“时间未知”状态或三柱降级路径。

### 复姓截断

**确认存在，风险严重。** `normalizeProfile` 对姓氏取首个 Unicode 字符，并在原名以复姓开头时重写为单字姓氏（`src/domain/profile.js:30-35`）。直接运行 `欧阳/欧阳明` 得到 `欧/欧明`。新边界虽然不支持复姓，但必须明确拒绝，不能静默转换。

### 估算字笔画

**确认存在，风险严重。** 未知字会使用 32 桶码位估算或默认 `8`（`src/domain/strokes.js:7-15`），再按笔画取模估算五行并补固定释义（`src/domain/generation/characters.js:30-55`）；构建脚本另有 `cnchar.stroke` 后再按码位取模的兜底（`scripts/rebuild-strokes.cjs:89-95`）。直接运行 `龘` 得到估算的 20 画、木和固定释义。

### 传统模块混合

**确认存在，风险严重。** 八字管线同时生成格局、喜忌、神煞、大运/流年（`src/domain/bazi/index.js:37-49`）；姓名评分再把五格、三才、神煞、卦象、大运和生肖放进一个总分（`src/domain/scoring/core.js:34-83`）。**未发现**按传统体系隔离、独立启停、标注流派/争议或禁止跨模块汇总的结构。

## 未发现与待验证事项

- **未发现：** `src/domain/wuge/`、`src/domain/zodiac/` 两个目录；实际为单文件实现。
- **未发现：** 出生时间未知的显式输入状态、三柱输出和时柱依赖禁用机制。
- **未发现：** `china-division` 的包清单或锁文件记录，虽然 `scripts/build-places.cjs:55` 直接加载它。
- **未发现：** legacy 领域结果中的规则版本、数据版本、证据 ID、流派、争议和限制字段。
- **待来源核验：** `lunar-javascript` 与 `cnchar` 系列依赖的官方仓库、完整许可证文本、数据来源和再分发条件；锁文件中的 MIT 字段只证明当前包元数据。
- **待运行时验证：** 节气交界、23 点换日、传统时辰边界、1986 至 1991 中国夏令时、不同经度跨日与农历闰月结果。静态代码只能说明调用路径，不能证明结果正确。
- **待来源核验：** 五格、三才、生肖、神煞、格局、调候、喜忌、卦象和大运/流年规则的具体版本、流派和冲突。
- **待复现验证：** 三个生成脚本能否在干净环境生成当前 `src/domain/` 文件。静态路径显示它们写入旧的 `src/` 位置，当前不能视为可复现链。

## 隔离决定

1. legacy 模块不得由新核心通过 facade、重导出、兼容适配器或直接导入继续使用。
2. legacy 测试只可分类为行为快照、风险反例或待取证输入；没有独立来源的数值、吉凶和断语不得升级为黄金样例。
3. legacy 数据只可生成候选调查清单。任何字段进入新核心前，必须补齐来源、版本、许可证、转换、校验和与缺口处理。
4. 传统模块必须分开研究、分开启用、分开解释；现代姓名质量与现实改名成本不得被传统分数覆盖。
5. 未知时间、地点、字符或数据必须显式返回未知/不支持并禁用受影响结论，不得默认、截断或估算。
