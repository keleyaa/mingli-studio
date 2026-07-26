# 数据与许可证台账

状态：暂定
最后核验：2026-07-26
证据等级：许可证、数据血缘与事实证据分别核验；开源或授权不自动提高证据等级

## 用途

记录候选数据、开源依赖和 legacy 产物的许可证、使用范围、再分发限制、血缘边界与替换决定。台账不把包许可证延伸为包内数据、上游数据或本仓库生成产物的许可证。

## 证据范围

每项均有来源拥有方、版本或日期、直接 URL、证据等级、许可证或使用条件、血缘结论、处置与状态。`阻塞` 项不得进入候选生成、传统排序或生产数据包；`候选` 项仅可用于取证、差分或验证；`已核验可用` 也只在记录的窄用途内成立。已存在相应 `.gate.md` 时，gate 的 `blocked`、`denied` 与 `research-only` 限制优先于本台账的许可证观察。

## 当前结论

`lunar-javascript` 与 `cnchar` 的包级 MIT 声明已核验，但它们都是第四级实现候选，不能证明历法、汉字、拼音、笔画、字义或传统规则的事实来源。IANA 的固定发行入口与许可证摘要已经记录，但 [一手数据来源门禁](./evidence/2026-07-25-primary-data-source-verification.gate.md) 仍将其限制为 `research-only`，不授权生产输入。当前字库和当前经纬度数据的许可证及血缘均不完整，保持阻塞；字段级证据见 [2026-07-26 字库字段来源与可重放审计](./evidence/2026-07-26-character-data-source-audit.md) 和 [2026-07-26 行政区与经纬度数据源审计](./evidence/2026-07-26-geodata-source-audit.md)。

许可证边界：包级 MIT、Unicode License v3 或 IANA 的 Public Domain 声明，只覆盖其明确指向的包或数据发行物；它们不自动覆盖 legacy 的混合输入、生成产物、商业站内容、传统文本或规则结论。

## 台账记录

| 资产/依赖 | 来源拥有方 | 版本或日期 | 直接 URL | 证据等级 | 许可证/使用条件 | 血缘结论 | 处置 | 状态 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| IANA tzdb | Internet Assigned Numbers Authority（IANA） | tzdata2026c；2026-07-08 | https://data.iana.org/time-zones/releases/tzdata2026c.tar.gz | 一级（IANA 官方数据） | 压缩包 LICENSE：时区代码与数据为 Public Domain，个别 BSD 文件例外须保留；完整生产许可与可复现链仍未闭合 | 可追到固定发行包；仅证明时区数据取得条件，不证明历法或排盘结论 | 仅作 `Asia/Shanghai` 时区规则的研究与差分验证候选；历史边界仍做独立交叉验证，不进入生产输入 | 候选 |
| Unicode Unihan | Unicode, Inc. | Unicode 17.0.0；2025-09-09 | https://www.unicode.org/Public/17.0.0/ucd/Unihan.zip | 一级（Unicode 官方数据） | Unicode License v3；保留许可证与版权声明 | 可追到固定发行包；字段选择、简繁映射、多音字与笔画口径尚未决定 | 仅作新字库方案的受许可候选输入，不直接生成姓名候选 | 候选 |
| lunar-javascript | 6tail | lock 为 1.7.7；`package.json` 声明 `^1.7.7` | https://registry.npmjs.org/lunar-javascript/1.7.7 | 第四级（GitHub/npm 实现候选） | npm 版本清单声明 MIT；该声明仅覆盖包代码 | 可追到包版本，但不证明农历边界、DST、换日约定或传统规则的数据血缘 | 仅作差分验证实现候选，不作为历法事实来源或新核心依赖 | 候选 |
| cnchar | theajack | lock 为 3.2.6；`package.json` 声明 `^3.2.6` | https://registry.npmjs.org/cnchar/3.2.6 | 第四级（GitHub/npm 实现候选） | npm 版本清单声明 MIT；不覆盖由它处理或生成的字库内容 | 可追到包版本，但不能把包级 MIT 延伸为拼音、笔画、部首、字义或当前字库的许可 | 仅作实现差分验证候选，不作为汉字、拼音、笔画、字义或传统规则的事实来源或新核心依赖；不得为 legacy 字库背书 | 候选 |
| 当前字库 | legacy 仓库贡献者；原始输入拥有方未知 | `src/domain/data.js` 与 `src/domain/strokes.js` 审计于 2026-07-24 | https://github.com/keleyaa/mingli-studio/blob/main/src/domain/data.js | 第四级（GitHub 与 legacy 产物） | 未见字段级来源、版本、获取记录或数据许可证；`cnchar` 的 MIT 不适用 | `rebuild-data.cjs` 与 `rebuild-strokes.cjs` 读取未版本化 `/tmp` 输入；所谓 `gsc_pinyin.csv` 的“五行”无原始来源，不得称为国家标准；脚本写入 `src/data.js` 与 `src/strokes.js`，运行时却导入 `src/domain/data.js` 与 `src/domain/strokes.js`，无法复现 | 禁止用于候选生成、笔画、字义、五行或拼音；转入替代获取路径 | 阻塞 |
| 当前经纬度数据 | legacy 仓库贡献者；原始地理数据拥有方未知 | `src/domain/places.js` 与 `scripts/build-places.cjs` 审计于 2026-07-26 | https://github.com/keleyaa/mingli-studio/blob/main/scripts/build-places.cjs | 第四级（GitHub 与 legacy 自述） | “public geographic reference data”注释不是许可证；未见坐标版本、基准、再分发许可；`china-division` 未声明或锁定 | 手工近似城市/省级表没有可追溯上游。历史 legacy 曾对未知城市回退北京经度；当前真太阳时要求显式有效经度，标准时不虚构坐标，但这不证明行政区或坐标正确性 | 禁止进入真太阳时、排盘或候选生成；转入版本化行政区和 WGS84 坐标替代路径 | 阻塞 |
