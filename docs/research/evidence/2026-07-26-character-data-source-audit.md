# 2026-07-26 字库字段来源与可重放审计

状态：阻塞
最后核验：2026-07-26
证据等级：本记录中的本地结论来自当前受版本控制的运行时代码和生成脚本；外部结论只来自来源拥有方直接发布的固定发行物、许可证页、项目 Wiki 或下载页。网页可访问、一次下载或包级许可证都不自动授权候选生成、传统评分或关闭 Q-01。
范围：字符范围、笔画、字义、五行和拼音的数据血缘、许可证、版本与可重放性。本文件是支持性研究记录，不修改 [Q-01 门禁](./2026-07-25-primary-data-source-verification.gate.md) 的 `blocked`、`denied` 或 `research-only` 值。

## 当前结论

当前运行时的 8,847 个候选字和 8,990 个笔画表项仍不能作为可重放、可再分发的字段数据包。它们的生成链混用了无版本 `/tmp` 输入、`cnchar` 的实现输出、手工修正和按部首/五行生成的文案；生成脚本写入的路径与实际运行时导入路径也不一致。即使脚本运行成功，也不能从干净环境得到当前 `src/domain/` 产物。

Unicode Unihan 17.0.0 是可固定、许可证明确的候选输入，但只覆盖字符范围及有限字段，不能补齐姓名语境的多音字、康熙笔画、中文释义、字符五行、性别、风格或适名性。CC-CEDICT 与教育部词典均提供了进一步取证线索，但当前许可证或字段适配条件不能让它们关闭 Q-01。

## 本地链路核验

### 运行时实际读取

- [src/domain/data.js](../../../src/domain/data.js) 导出 8,847 个 `CHARACTERS` 和 99 个 `SURNAMES`；每个候选字都带有 `strokes`、`element`、`tone`、`pinyin`、`gender`、`tags`、`meaning` 和 `tier`。本轮以 Node ESM 读取模块所得分层为：`manual` 172、`enriched` 6,378、`radical` 1,031、`kangxi` 1,266；这些层级是仓库字段，不是外部来源等级。
- [src/domain/strokes.js](../../../src/domain/strokes.js) 注释称为康熙笔画，含 8,990 项，并声明来自 `breezyreeds/kangxi-strokecount` 与 `cnchar-trad` 修正；本轮没有发现该注释所称原始 CSV、版本、校验和或许可工件被纳入本仓库。
- [src/domain/generation/characters.js](../../../src/domain/generation/characters.js) 从同目录的 `../data.js` 和 `../strokes.js` 导入，即实际读取 `src/domain/data.js` 与 `src/domain/strokes.js`；[src/domain/scoring/core.js](../../../src/domain/scoring/core.js) 也直接以这些字段进入拼音、字义、笔画和五行评分。

### 生成链未闭合

| 字段或衍生项 | 已观察到的当前来源/行为 | 未关闭的血缘或可重放缺口 |
| --- | --- | --- |
| 字符范围、笔画 | [rebuild-data.cjs](../../../scripts/rebuild-data.cjs) 与 [rebuild-strokes.cjs](../../../scripts/rebuild-strokes.cjs) 从未版本化的 `/tmp/kangxi-strokecount.csv` 读取，必要时从 GitHub raw URL 下载 | 未保存原始 CSV、提交 ID、内容哈希或许可文本；简繁转换例外和 `王` 等手工修正没有字段级出处。 |
| 拼音、声调 | `rebuild-data.cjs` 调用 `cnchar.spell(char, 'tone')`，只保留一个输出 | 没有多音字、姓氏读音、词语语境或选音规则的版本化来源与决策记录。 |
| 五行 | `cnchar.info(...).fiveElement` 是硬过滤条件；可选 `/tmp/gsc_pinyin.csv` 还会覆盖它，脚本却称其为“国标五行优先” | 现有输入没有来源、流派、版次、许可证或冲突登记；“通用规范汉字表”本身不能证明字符五行映射。 |
| 字义、例证 | `/tmp/char_detail.jsonl`、`/tmp/hanzi-db.sql`、`/tmp/manual-meanings.json` 可能覆盖；否则按部首、五行、码位、声调套用模板 | 输入没有获取记录或许可；模板并非字典释义，`tier` 也不是可审计的资料质量标记。 |
| 姓名适配、性别、风格、坏字 | 手工集合、部首/五行规则和 `/tmp/naming-chars-array.json` | 没有可重放来源、版本、许可或独立验证；不能由字符资料反推这些结论。 |

此外，`rebuild-data.cjs` 写入 `src/data.js`；`src/data.js` 只是 `src/domain/data.js` 的转发层。`rebuild-strokes.cjs` 写入 `src/strokes.js`；`src/strokes.js` 当前不存在。运行时不读取这两个过时输出路径，因此该构建路径不能复现当前数据包。

## 一手候选来源

### Unicode Unihan 17.0.0

- 发行与快照：Unicode 将 [Unicode 17.0.0](https://www.unicode.org/versions/Unicode17.0.0/) 标为 2025-09-09 的版本，并在版本目录发布固定路径 [Unihan.zip](https://www.unicode.org/Public/17.0.0/ucd/Unihan.zip)。UAX #38 说明该 ZIP 是该 Unicode 版本发布日期的公开内容快照，文件使用 UTF-8、制表符三列记录；交互查询页可落后于 ZIP，不应作为同一快照替代。[【UAX #38】](https://www.unicode.org/reports/tr38/)
- 本轮重放：2026-07-26 下载该固定 ZIP，SHA-256 为 `f7a48b2b545acfaa77b2d607ae28747404ce02baefee16396c5d2d7a8ef34b5e`。归档包含 `Unihan_Readings.txt`、`Unihan_DictionaryLikeData.txt`、`Unihan_IRGSources.txt` 等八个文件；后续导入必须重新取得同一 URL 并比对该摘要，再记录解析器和字段白名单。
- 许可：Unicode License V3 明确允许使用、复制、修改、合并、发布、分发和销售数据文件或软件，但必须随副本或文档保留版权和许可声明。[【Unicode License V3】](https://www.unicode.org/license.txt)
- 可用字段边界：`kMandarin` 是信息性字段，定义为该字最常用的拼音；两值时才按简体中国／繁体台湾偏好排序，且 Unicode 明确说明该字段为 CLDR 排序与转写稳定性而设，未必与字典首选读法一致。[【kMandarin】](https://www.unicode.org/reports/tr38/#kMandarin) 本轮样本 `行`、`重`、`长` 分别只给出 `xíng`、`zhòng`、`zhǎng`，说明它不能单独处理姓名或词语语境的多音字。
- 笔画边界：`kTotalStrokes` 是信息性字段，定义为按 IRG 笔画计算惯例得到的总画数（含部首），并非康熙笔画口径。[【kTotalStrokes】](https://www.unicode.org/reports/tr38/#kTotalStrokes) 因此它可作为现代字符笔画的版本化候选输入，不能静默替换五格/康熙数理所称的笔画。
- 字义边界：`kDefinition` 是信息性、英文、单字释义；Unicode 明确将其称为现代书面汉语的英文定义，并标示该属性为 provisional。[【kDefinition】](https://www.unicode.org/reports/tr38/#kDefinition) 它不能充当当前中文姓名寓意文案或古典出处。
- 五行边界：本轮对该固定 ZIP 中全部字段名检索 `fiveElement`、`wuxing` 与“五行”均无结果。Unihan 未提供本项目所需的字符五行映射；不得从部首、笔画、拼音或 Unicode 码位推导该字段。

**可行性结论：** Unihan 可作为字符范围、`kMandarin`、`kTotalStrokes` 和英文 `kDefinition` 的受许可、固定版本候选输入。它仍需字段白名单、简繁/异体规则、多音字策略、笔画口径声明和独立抽样；它不能补齐五行或姓名适配，故不足以关闭 Q-01。

### CC-CEDICT

- [CC-CEDICT Wiki](https://cc-cedict.org/wiki/) 将项目描述为协作维护的可下载汉英词典，并标示 CC BY-SA 3.0；同页把下载指向 MDBG。
- [MDBG 下载页](https://www.mdbg.net/chinese/dictionary?page=cc-cedict) 则在本轮显示 CC BY-SA 4.0、`latest release` 为 2026-07-25T21:43:10Z、124,733 条，并公开 `cedict_1_0_ts_utf-8_mdbg.zip`。本轮下载的 ZIP SHA-256 为 `b6345556b31b465913a6efa6a0f856812b2581e780b730c1993ac76529644115`；内含文件头同样标示 CC BY-SA 4.0、该时间和条目数。
- 该发行 URL 与 Wiki 的最新版本路径会变化，且两份项目直接页面给出不同许可版本。即使将本轮 ZIP 以 SHA-256 固定为研究快照，也应先取得项目维护方对适用许可版本、署名文本和 ShareAlike 履行方式的可归档澄清。
- 数据以词条、词语拼音和英文释义为单位。它适合在取得上述澄清后作为词语级多音字/英文释义差分候选，但不能直接变成单字姓名读音、中文寓意或适名性结论；转换规则必须独立版本化和验证。

**可行性结论：** 许可版本冲突、mutable latest 发行和字段单位不匹配均未闭合。当前仅可研究取证，不能导入生产字库或用于候选生成。

### 教育部《重编国语辞典修订本》与《国语辞典简编本》

- 教育部 [国语辞典公众授权网](https://language.moe.gov.tw/001/Upload/Files/site_content/M0001/respub/index.html) 直接提供版本号与资料下载；本轮页面显示《重编国语辞典修订本》文字资料 `dict_revised_2015_20260625`，其 [下载页](https://language.moe.gov.tw/001/Upload/Files/site_content/M0001/respub/dict_reviseddict_download.html) 给出带版本名 ZIP。该站也说明简编本的字音参照教育部公布的《国语一字多音审订表》。
- 同一授权页及下载页声明这些辞典资料采用 CC BY-ND 3.0 台湾。该许可允许分享，但不允许分发重混、转换或基于素材建立的改作。[【CC BY-ND 3.0 TW】](https://creativecommons.org/licenses/by-nd/3.0/tw/deed.zh-hant)

**可行性结论：** 该来源由教育部直接发布、可取得版本化原始资料，适合作为受控核验和抽样对读线索。项目预期会解析、筛选、字段映射并随本地应用分发数据包；在未取得权利人对该转换与分发是否允许的书面澄清前，不能把 CC BY-ND 原始资料作为该衍生数据包的来源。它也主要面向台湾国语，不能自动等同中国大陆姓名拼音规范。

## 字段级替代路径

| 目标字段 | 可继续推进的受控来源 | 仍需补齐后才可使用 |
| --- | --- | --- |
| 字符范围 | 固定 Unihan ZIP，加 Unicode License V3 与 SHA-256 | 明确项目支持的字符集、简繁及异体归并策略，不能从 legacy 列表继承。 |
| 常用拼音 | 固定 Unihan `kMandarin`；可用 CC-CEDICT 仅做词语级差分 | 姓名/姓氏/词语语境的多音字选择规则、版本、反例和独立对读。 |
| 现代笔画 | 固定 Unihan `kTotalStrokes` | 写明 IRG 口径；若仍要五格康熙笔画，须另行取得可再分发、版本化的康熙口径来源，二者不得混用。 |
| 字义 | Unihan 英文 `kDefinition` 可做有限检索；教育部与 CC-CEDICT仅可做受限对读 | 可分发的中文释义来源、短引文边界、出处/词义消歧与中文文案生成政策。 |
| 五行 | 本轮没有满足“来源、流派、版本、许可、公式/映射、冲突处理”的候选 | 在具备上述全部证据前，字段应保持未知并阻断五行相关评分、筛选和文案；不能使用 `cnchar` 或 legacy 表作真值。 |
| 性别、风格、姓名适配、坏字 | 无 | 必须单独定义产品偏好模型和证据/人工复核机制，不能冒充字典事实或传统定论。 |

## 最小可重放导入合同

后续任务只有同时满足以下条件，才可以提出修改 Q-01 状态的独立审查：

1. 每个输入文件使用固定 HTTPS URL、发行版本、获取日期、SHA-256、许可证文本和必需署名；动态 `latest` 只能作为发现入口。
2. 转换器在干净环境从原始输入生成新的、与 legacy 路径隔离的数据包，并保存字段白名单、过滤条件、简繁/异体规则和输出摘要。
3. 每个输出字段保存来源 ID、原始值、转换版本和许可证归属；没有来源的值必须为 `unknown`，不能用模板、默认值或估算填补。
4. 拼音、笔画和字义至少分别与独立资料作抽样差异表；多音字、简繁异体、姓氏读音和笔画口径必须有正例、反例和边界测试。
5. 五行映射须单独具备固定流派/文本版本、逐字映射或可执行规则、再分发许可、争议说明和独立测试；否则所有相关计算保持禁用。
6. 许可证审核必须覆盖混合、转换、随应用分发、归属和 ShareAlike/NoDerivatives 后果；包代码的 MIT、网页可访问或本地 SHA-256 均不能替代该审核。

## 明确结论

Q-01 **继续阻塞**。本轮确认了 Unicode Unihan 的可重放、可再分发窄字段候选，并记录了 CC-CEDICT 与教育部词典的具体许可/版本边界；但没有获得覆盖字库、姓名拼音、笔画、中文释义和五行的完整字段链，也没有完成干净重建、许可审核或独立抽样。当前字库及其 `element`、`meaning`、`gender`、`tags` 和 `tier` 不得作为新计算核心、候选生成或传统评分真值。
