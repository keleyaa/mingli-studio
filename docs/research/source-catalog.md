# 来源目录

状态：暂定
最后核验：2026-07-26
证据等级：一级至四级；来源权威性、可复现性与许可证是独立维度

## 用途

登记成人正式中文姓名与改名辅助所需的历法、时区、行政区、经纬度、汉字、拼音、笔画、字义与传统规则来源。目录只说明候选用途，不把传统解释包装成科学预测或确定性改命结论。

## 证据范围

每条记录均保留来源拥有方、版本或日期、直接 URL、证据等级、许可证或使用条件、候选用途与状态。`已核验可用` 仅表示在记录的窄用途内具备已核验的取得条件；`候选` 仍需范围、版本或交叉验证；`阻塞` 不得进入新核心或候选生成。若相应来源已被 `.gate.md` 覆盖，则 gate 的 `blocked`、`denied` 与 `research-only` 限制优先，来源目录不得把窄范围观察解释为生产授权。GitHub、社区、商业站和 AI 均保持第四级线索，不因开源或许可而提高证据等级。

## 当前结论

所有外部来源目前都只能用于研究、取证或差分验证，不能组成生产输入链。IANA 的发行入口和许可证摘要已经记录，但 [一手数据来源门禁](./evidence/2026-07-25-primary-data-source-verification.gate.md) 仍将 `iana-tzdb` 设为 `blocked`、`research-only`；它不授权生产输入、候选生成或计算核心 Alpha。legacy 仅作审计与差分线索，不能成为新核心依赖。

## 目录记录

| 来源类别 | 来源名称 | 来源拥有方 | 版本或日期 | 直接 URL | 证据等级 | 许可证/使用条件 | 候选用途 | 状态 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 历法 | 香港天文台农历日期 API | 香港特别行政区政府香港天文台 | 2024-01-01 响应；2026-07-24 核验 | https://data.weather.gov.hk/weatherAPI/opendata/lunardate.php?date=2024-01-01 | 一级（政府公开接口） | 本次未锁定可再分发条款；仅作交叉核验，不入库 | 农历日期差分验证 | 候选 |
| 时区 | IANA Time Zone Database | Internet Assigned Numbers Authority（IANA） | tzdata2026c；2026-07-08 发布 | https://data.iana.org/time-zones/releases/tzdata2026c.tar.gz | 一级（IANA 官方数据） | 压缩包 LICENSE 说明时区代码与数据为 Public Domain，个别 BSD 文件例外须保留；完整生产许可与可复现链仍未闭合 | `Asia/Shanghai` 时区规则与历史变更的研究、差分验证输入 | 候选 |
| 行政区 | 民政部行政区划代码栏目 | 中华人民共和国民政部 | 栏目 2026-07-24 核验；尚未锁定数据发布版 | https://www.mca.gov.cn/n156/n186/index.html | 一级（政府公开页面） | 未找到可复现下载、版本号与再分发许可；不得直接导入 | 行政区名称与代码的后续一手来源候选 | 候选 |
| 经纬度 | 当前 legacy 城市与省级近似经度表 | `keleyaa/mingli-studio` 贡献者；原始数据拥有方未知 | `scripts/build-places.cjs` 审计于 2026-07-24 | https://github.com/keleyaa/mingli-studio/blob/main/scripts/build-places.cjs | 第四级（GitHub 与 legacy 自述） | 注释“public geographic reference data”不是许可证；未见数据版次或再分发许可 | 仅定位审计风险与差分样例 | 阻塞 |
| 经纬度 | GeoNames 中国数据下载端点 | GeoNames | `CN.zip` 端点于 2026-07-24 核验；尚未锁定快照校验和 | https://download.geonames.org/export/dump/CN.zip | 第四级（商业数据服务线索） | GeoNames export 页面要求署名并声明 CC BY；实际使用前须锁定版本、校验和与署名方式 | WGS84 城市坐标的替代数据候选 | 候选 |
| 汉字 | Unicode Unihan Database | Unicode, Inc. | Unicode 17.0.0；2025-09-09 发布 | https://www.unicode.org/Public/17.0.0/ucd/Unihan.zip | 一级（Unicode 官方数据） | Unicode License v3；使用与再分发须保留许可证声明 | 简体汉字范围与 Unihan 字段研究候选 | 候选 |
| 拼音 | Unicode Unihan `kMandarin` 字段 | Unicode, Inc. | Unicode 17.0.0；2025-09-09 发布 | https://www.unicode.org/Public/17.0.0/ucd/Unihan.zip | 一级（Unicode 官方数据） | Unicode License v3；不解决多音字语境、姓名读音与国标口径 | 拼音候选与独立标准差分输入 | 候选 |
| 笔画 | Unicode Unihan `kTotalStrokes` 字段 | Unicode, Inc. | Unicode 17.0.0；2025-09-09 发布 | https://www.unicode.org/Public/17.0.0/ucd/Unihan.zip | 一级（Unicode 官方数据） | Unicode License v3；字段口径不等同康熙笔画 | 现代字符笔画候选与口径差分输入 | 候选 |
| 字义 | CC-CEDICT 社区词典下载入口 | CC-CEDICT 贡献者；下载服务由 MDBG 提供 | 2026-07-24 核验；下载为 mutable latest，未锁定发布快照或 hash | https://www.mdbg.net/chinese/dictionary?page=cc-cedict | 第四级（社区维护线索） | CC-CEDICT wiki（https://cc-cedict.org/wiki/）的 Downloads 段指向 MDBG 下载；wiki 明确 CC-CEDICT 使用 Creative Commons Attribution-Share Alike 3.0 License。许可证已核验；使用前仍须锁定下载快照/hash、保留归属与同方式共享条件 | 仅作字义数据范围、词义适用性与版本化导入的候选取证 | 阻塞 |
| 字义 | 当前 legacy 字库与释义 | `keleyaa/mingli-studio` 贡献者；原始数据拥有方未知 | `src/domain/data.js` 审计于 2026-07-24 | https://github.com/keleyaa/mingli-studio/blob/main/src/domain/data.js | 第四级（GitHub 与 legacy 产物） | 未见字段级来源、版本或数据许可证 | 仅审计既有字义、标签与估算风险 | 阻塞 |
| 传统规则 | 当前 legacy 八字与姓名规则实现 | `keleyaa/mingli-studio` 贡献者；原始典籍/整理者未逐条确认 | 目录 2026-07-24 审计；无规则版本 | https://github.com/keleyaa/mingli-studio/tree/main/src/domain/bazi | 第四级（GitHub 与 legacy 实现） | 代码注释不是典籍版本、公式出处或文本许可；不得提取、复制或生产使用 | 仅列出待取证的规则与争议 | 阻塞 |
