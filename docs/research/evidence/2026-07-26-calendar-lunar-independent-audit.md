# 2026-07-26 农历、闰月与节气交界独立来源审计

状态：阻塞（Q-03、Q-04 不变）

最后核验：2026-07-26（UTC+08:00）

范围：只审计 `research/calendar-golden-cases.json` 中的春节、闰月和春分节气交界。本文不修改 Evidence Gate、golden case、生产代码或任何发布权限。

状态权威：本文件不是机器状态源。[历法来源门禁](./2026-07-25-calendar-source-verification.gate.md) 的 `Q-03: blocked`、`Q-04: blocked`、`production-input: denied`、`candidate-generation: denied` 和 `computational-alpha: denied` 保持不变。

## 结论

本轮取得了韩国天文研究院（KASI）不同于 HKO 的、无需认证的农历转换直接输出；对 `2024-02-10` 与 `2023-03-22`，其农历年/月/日和闰月标记与 HKO 单次响应的可解释字段一致。对 `2024-03-20` 春分，HKO XML 给出 `11:06`（HKT），日本国立天文台（NAOJ）月历给出 `12:06`；若后者确以日本标准时显示，两者会归一到同一 UTC 分钟。

这些是有价值的差分观察，不是可写入 `cross-validated` 的验证结果：KASI 没有公开该直接端点的历法算法、上游数据、时区/日界、版本或不可变快照；NAOJ 月历输出只到分钟，月历响应本身没有把时间字段绑定到时标或算法/星历版本；HKO 明示其节气数据来自 HM Nautical Almanac Office 与 United States Naval Observatory。因此本轮不能证明两条独立编算链，也不能提供门禁要求的 UTC、秒级、零容差的同一输出合同。

结论：三个相关 golden case 与 Q-03/Q-04 均继续 `blocked`。本记录不授权将任何观察值导入排盘、候选生成、传统规则或计算核心 Alpha。

## 验收边界

[历法与时间交叉验证](../calendar-cross-validation.md) 要求同一案例至少两条不同拥有方且不同编算链的输出，冻结输入、时标、精度和字段契约；来源目录、说明页、同机构页面或共享上游不算独立来源。标记为 `cross-validated` 的结构化案例还必须归一为 UTC、`precisionSeconds: 1`、`toleranceSeconds: 0`，并有每个输出字段的精确比较合同。

本审计保持下列区分：

- 不同机构域名或不同显示语言，只能证明候选拥有方不同，不能证明算法、星历、基础表或转抄链独立。
- 两个日历页面显示相同的公历日、农历日或分钟，只是观察；若输入日期的时区/日界、输出的时标或算法版本未冻结，不能升格为同一冻结瞬间的比较。
- 页面、实时接口和公共数据目录的 URL 不同，不自动说明它们由同一服务实现，也不自动把目录中的许可证覆盖到另一个实时端点。

## 来源与访问边界

### HKO 农历和节气基线

- 直接农历输出：[2024-02-10](https://data.weather.gov.hk/weatherAPI/opendata/lunardate.php?date=2024-02-10)、[2023-03-22](https://data.weather.gov.hk/weatherAPI/opendata/lunardate.php?date=2023-03-22)。拥有方：香港天文台（HKO）。
- 直接节气工件：[2024 XML](https://www.hko.gov.hk/en/gts/astronomy/data/files/24SolarTerms_2024.xml)，本轮响应的 `Last-Modified` 为 `2023-12-06T08:30:09Z`、ETag 为 `"65703111-49c"`；该工件的 SHA-256 为 `faf1fce249e06a472dc8fb17d42294fc49306f6e5ade4d58379891dad9b2e202`。
- 时标和链路说明：[HKO 节气页面](https://www.hko.gov.hk/en/gts/astronomy/Solar_Term.htm) 明示节气时间为 HKT（UTC+08:00），且天文资料基于 HM Nautical Almanac Office（英国）和 United States Naval Observatory（美国）提供的数据。因此 USNO 或 HMNAO 的同一类结果是 HKO 的已声明上游，不能作为 HKO 的独立交叉验证来源。
- 许可证边界：[HKO 网站使用说明](https://www.hko.gov.hk/en/readme/readme.htm) 说明非商业使用须遵守网站条件；商业使用须满足条件并取得事先书面授权。本记录不推断可将 API/XML 内容打包、再分发或作为产品数据表的许可。
- 农历 API 的响应没有版本标识、时区字段、UTC 日界、精度或内部算法/上游说明；本轮只记录其单次响应与内容哈希，不能从 URL 推断这些元数据。

### KASI 直接农历转换候选

- 服务入口：[KASI 音阳历转换页面](https://astro.kasi.re.kr/life/pageView/8)。该页公开以 `GET /life/solc?yyyy=...&mm=...&dd=...` 将公历日期转换为农历字段。
- 直接输出：[2024-02-10](https://astro.kasi.re.kr/life/solc?yyyy=2024&mm=02&dd=10)、[2023-03-22](https://astro.kasi.re.kr/life/solc?yyyy=2023&mm=03&dd=22)、[2026-02-17](https://astro.kasi.re.kr/life/solc?yyyy=2026&mm=02&dd=17)、[2025-07-25](https://astro.kasi.re.kr/life/solc?yyyy=2025&mm=07&dd=25)。
- 候选拥有方：KASI。韩国公共数据目录的 [KASI 音阳历信息元数据](https://www.data.go.kr/catalog/15012679/openapi.json) 将创建方写为 `한국천문연구원`，修改日为 `2022-10-29`，并列出农历年/月/日、闰月、干支等字段。该目录证明这是 KASI 发布的同类数据服务元数据，但没有声明实时 `astro.kasi.re.kr/life/solc` 与目录 API 是同一实现或同一数据快照。
- 许可证边界：上述目录将其 REST/XML 数据集标为“利用许可范围限制 없음”（无使用范围限制）。该元数据没有把许可文本、版本化工件或端点绑定关系附到本轮 `life/solc` 响应，因此本记录不把它外推为该实时端点的本地打包/再分发许可。
- 版本和可复放性：四次 `life/solc` 响应均为 HTTP 200、`Cache-Control: no-store`，没有 ETag、`Last-Modified`、响应版本或算法版本。对两个 golden 输入立即重放一次，字节完全相同；这仅证明本轮可再次取得相同实时响应，不能保证未来服务、历史表或算法不变。
- 时标和精度：输入与输出只有日期字段；响应没有 `timeZone`、UTC 偏移、历法日界、时标、天文瞬间或秒级精度。转换页面说明公历/儒略历信息和日期范围，却未给出该服务的农历算法、星历、上游表、时区或版本。
- 独立性：HKO 与 KASI 的机构拥有方不同，但 KASI 没有公开可审计的编算链，不能排除共享天文表、转抄或同一上游。因此独立拥有方为“候选”，独立编算链仍为 `unverified`。

### NAOJ 节气月历候选

- 直接输出端点：[NAOJ 月历 CGI](https://eco.mtk.nao.ac.jp/cgi-bin/koyomi/monthly_pc.cgi)，本轮以 `POST` 正文 `year=2024&month=3` 取得 2024 年 3 月表；响应 SHA-256 为 `20eb418f730ceba59a08792da88fedc5ae2146958d6027098f7a5c6bb58e6240`。表中春分为 `20 日 12:06`，只显示到分钟。
- 拥有方：日本国立天文台（NAOJ）的 Ephemeris Computation Office。其 [说明页](https://eco.mtk.nao.ac.jp/koyomi/about.html.en) 表示该机构基于国际标准估算天文现象并编纂历书；这没有给出本次月历输出所用星历、软件、模型或输入版本。
- 时间说明：[NAOJ 时间术语页](https://eco.mtk.nao.ac.jp/koyomi/faq/time.html.en) 定义 JST 为 UTC+09:00。月历 CGI 的实际时间列只写“时：分”，没有在响应中把该列明确绑定为 JST；将 `12:06` 减九小时得到 `03:06 UTC` 是与 NAOJ 地域语境一致的候选换算，不是该响应附带的字段契约。
- 许可证：NAOJ 的 [使用条款](https://eco.mtk.nao.ac.jp/koyomi/site/index.html.en) 说明网站内容可在标注 `(c) NAOJ` 的条件下再发布或再利用。该条款不提供本次 CGI 输出的固定发行版本、哈希、算法或天文输入血缘。
- 独立性：NAOJ 与 HKO 是不同机构，且 HKO 已声明 HMNAO/USNO 为自身来源；但 NAOJ 只说明“国际标准”，未公开其具体上游。机构不同不能消除可能共享星历或计算链，故 `independence: unverified`。

## 现场输出与字段比较

所有以下响应均于 2026-07-26 UTC+08:00 取得。哈希仅固定本轮得到的字节，不是发布方版本号，也不表示可再分发。

### 春节：`spring-festival-2024-hko-observation`

冻结输入：`2024-02-10`、`Asia/Shanghai`、`tzdbVersion: 2026c`。

| 来源 | 直接输出 | 本轮 SHA-256 | 可解释的字段 |
| --- | --- | --- | --- |
| HKO | `LunarYear: 甲辰年，龍`；`LunarDate: 正月初一` | `47181726c021bc4a06b349feecf2063123ee34c936ac4e704b949fe0d7ac647f` | 干支年 `甲辰`；月 `1`、日 `1` |
| KASI | `LUNC_YYYY: 2024`；`LUNC_MM: 01`；`LUNC_DD: 01`；`LUNC_LEAP_MM: 평`；`LUNC_PRCN: 갑진(甲辰)` | `a4ca0ff0b696cfa23595f927a624b7a06042b532c00a04667c8462895698d24b` | 年 `2024`、月 `1`、日 `1`、非闰月、干支年 `甲辰` |

按显示语义，两个响应对年/月/日、非闰月和干支年一致。二者均不直接输出 `isSpringFestival` 布尔值；将“正月初一”转换为该布尔值需要另行固定字段映射，不能在本记录中当作来源已经给出的同字段结果。更关键的是，HKO 与 KASI 均未为这个日期输出冻结的 UTC 日界或时标，KASI 也未公开编算链。因此此观察不满足该 case 的独立交叉验证合同，状态继续 `blocked`。

### 闰月：`leap-month-2023-hko-observation`

冻结输入：`2023-03-22`、`Asia/Shanghai`、`tzdbVersion: 2026c`。

| 来源 | 直接输出 | 本轮 SHA-256 | 可解释的字段 |
| --- | --- | --- | --- |
| HKO | `LunarYear: 癸卯年，兔`；`LunarDate: 閏二月初一` | `44a21f5941419088610a3b58ddf01fe9c4c1e638f52c9e095b997e76b405d86b` | 干支年 `癸卯`；闰二月、日 `1` |
| KASI | `LUNC_YYYY: 2023`；`LUNC_MM: 02`；`LUNC_DD: 01`；`LUNC_LEAP_MM: 윤`；`LUNC_PRCN: 계묘(癸卯)` | `5dfb2d602b261e4e464eff3bd975a156aec3598b682bf1889e64e4021edaa700` | 年 `2023`、闰月、月 `2`、日 `1`、干支年 `癸卯` |

按显示语义，两个响应对闰月、月序、日序和干支年一致。KASI 使用韩国语值 `윤`，HKO 用繁体中文 `閏`；这是人工词义映射，不是已冻结的 machine field contract。日期日界、KASI 编算链与版本仍缺失，故这一匹配也只能作为支持性观察，状态继续 `blocked`。

为检验这不是只针对两个旧日期的偶然页面行为，本轮还复放了既有门禁说明中的两项辅助探针：

| 公历输入 | HKO | KASI | 结果 |
| --- | --- | --- | --- |
| `2026-02-17` | `丙午年／正月初一` | `2026-01-01`、`평`、`丙午` | 显示语义一致；非 `calendar-golden-cases.json` 的春节 case |
| `2025-07-25` | `乙巳年／闰六月初一` | `2025-06-01`、`윤`、`乙巳` | 显示语义一致；非 `calendar-golden-cases.json` 的闰月 case |

它们的 KASI 响应哈希依次为 `0c2f00ffa093aaf7a2170d318e8bbb26743f2789f4e17294aca7cf18272c4f16` 与 `37f5365013ab13e6f1e053c37321bc3fabdcf7d972b215e0143423f33c7325f2`。这些额外观察不补足时标、版本和独立链缺口。

### 节气交界：`solar-term-boundary-vernal-equinox-2024`

冻结风险输入要求太阳黄经 `0°` 的春分瞬间，并要求 UTC、`Asia/Shanghai`、太阳黄经、来源时标和秒级精度。

| 来源 | 原始显示 | 时标与归一化 | 精度 | 可比较性 |
| --- | --- | --- | --- | --- |
| HKO 2024 XML | `03-20 11:06` | HKO 页面明确 HKT = UTC+08:00，因此候选为 `2024-03-20T03:06:00Z` | 分钟 | XML 没有秒、太阳黄经或生成版本 |
| NAOJ 2024 月历 | `03-20 12:06` | NAOJ 时间术语说明 JST = UTC+09:00；若月历列采用 JST，则候选为 `2024-03-20T03:06:00Z` | 分钟 | CGI 响应本身未标明 JST、秒、太阳黄经、星历或模型版本 |

两行在“NAOJ 月历采用 JST”的假设下同到 UTC 分钟，`Δt` 只能记为未知的秒级区间，不能记为 `0` 秒。HKO 的 24 节气说明与 NAOJ 的节气术语页都把春分关联到太阳黄经 `0°`，但该说明不是两个版本化的、同输入的瞬时输出。HKO 又明确共享 HMNAO/USNO 上游；NAOJ 的具体上游未公开。因此这不是可写入 `match` 的独立同输出比较，状态继续 `blocked`。

## 对九个 golden case 的影响

| golden case | 本轮影响 | 结论 |
| --- | --- | --- |
| `spring-festival-2024-hko-observation` | KASI 给出显示语义一致的农历年/月/日和非闰月输出；缺 UTC 日界、版本和独立编算链 | `blocked` |
| `leap-month-2023-hko-observation` | KASI 给出显示语义一致的闰二月初一输出；缺 UTC 日界、版本和独立编算链 | `blocked` |
| `solar-term-boundary-vernal-equinox-2024` | HKO/NAOJ 在 JST 假设下同到 UTC 分钟；两方只到分钟，且链路/时标/模型不闭合 | `blocked` |
| `zi-hour-day-rollover-2024-02-10` | 没有新增传统日界规则文本或日柱输出 | `blocked` |
| `china-dst-1986-1991-asia-shanghai` | 没有新增独立官方 DST 公告或逐边界输出 | `blocked` |
| `true-solar-time-synthetic-longitude-120e` | 没有新增同一 WGS84 输入的独立真太阳时输出 | `blocked` |
| `true-solar-time-synthetic-western-china-73-5e-february` | 没有新增同一 WGS84 输入的独立真太阳时输出 | `blocked` |
| `true-solar-time-synthetic-eastern-china-134-8e-november` | 没有新增同一 WGS84 输入的独立真太阳时输出 | `blocked` |
| `unknown-birth-time-three-pillars-boundary` | 没有新增未知时刻的传统规则或外部可比较输出；运行时安全降级不等于历法验证 | `blocked` |

## 未关闭条件

在任何状态提升前，至少还需要：

1. 对 KASI 或另一独立发布方取得可审计的历法方法、上游数据/星历、适用时区和日界、版本/发布日期、固定工件与许可证；并证明它不只是 HKO、HMNAO、USNO 或同一未核验库的重发布。
2. 为春节和闰月将两方输出显式映射到相同字段合同，包括农历年、月、日、闰标记、春节标记、输入民用日期的时区和 UTC 日界；保存两个来源的原始输出、版本和内容哈希。
3. 为春分取得两个已证明不共享编算链的、同一输入的秒级 UTC 瞬时输出，明确太阳黄经定义、星历/算法版本、时间尺度和 `precisionSeconds: 1`；分钟表和候选时区换算不能替代该工件。
4. 由既有独立退出流程审核这些工件和差异，而不是由本文、URL 数量或人工读数自动修改 gate。

上述缺口未关闭前，Q-03/Q-04 保持 `blocked`，生产输入、候选生成与计算核心 Alpha 保持 `denied`。
