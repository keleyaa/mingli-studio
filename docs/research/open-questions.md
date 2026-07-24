# 开放问题

状态：暂定
最后核验：2026-07-24
证据等级：按来源目录的一级至四级证据等级记录；未知许可或血缘不得降级为可用

## 用途

登记进入计算核心前尚未关闭的事实、许可证、版本、验证与产品边界问题，并给出不依赖 legacy 的替代获取路径。

## 证据范围

每个问题要记录直接 URL、版本或日期、验证方法、关闭条件和状态。问题未关闭时，相关数据不进入成人正式中文姓名与改名辅助的候选生成；传统材料只能作为有争议的文化解释，不输出确定性改命或科学预测承诺。

## 当前结论

当前字库与当前经纬度数据均为阻塞项。仅凭脚本注释、GitHub 仓库、商业页面、AI 输出、包级 MIT 或一次成功的构建，均不能关闭它们的来源、许可证或可复现性缺口。

### Q-01：当前字库、笔画、字义、五行与拼音链路

状态：阻塞。

- 直接证据：`src/domain/data.js`、`src/domain/strokes.js`、`scripts/rebuild-data.cjs`、`scripts/rebuild-strokes.cjs` 的审计记录；公开定位 URL 为 https://github.com/keleyaa/mingli-studio/blob/main/src/domain/data.js 。
- 版本或日期：2026-07-24 审计；没有可重复取得的输入版本、校验和或许可证清单。
- 缺口：脚本摄取未版本化的 `/tmp/gsc_pinyin.csv`、`/tmp/char_detail.jsonl`、`/tmp/naming-chars-array.json` 等输入；`gsc_pinyin.csv` 的“五行”列没有原始出处，不能称为国家标准。脚本输出路径与运行时 `src/domain/` 产物脱节，故脚本能运行也不能证明当前产物可复现。
- 替代获取路径：以固定版本的 Unicode Unihan 作为字符范围、`kMandarin` 与现代笔画候选输入；另行取得可再分发的现代汉语字典/释义许可、明确的笔画口径与版本化多音字规则。每个字段保存来源 ID、版本、转换脚本、校验和和许可证文本。
- 验证方法：在干净环境从锁定输入重建，逐字段抽样与两个独立资料比对；对简繁、异体、多音字和笔画口径建立差异清单。
- 关闭条件：所有候选字段均有可再分发许可、固定版本和可复现转换链；新产物不再依赖任何未版本化 `/tmp` 输入，且不使用 legacy 输出作真值。

### Q-02：行政区与经纬度

状态：阻塞。

- 直接证据：民政部行政区划代码栏目 https://www.mca.gov.cn/n156/n186/index.html 与 legacy 生成脚本 https://github.com/keleyaa/mingli-studio/blob/main/scripts/build-places.cjs 。
- 版本或日期：两处于 2026-07-24 核验；legacy 表没有上游数据版次、坐标基准、坐标精度或再分发许可。
- 缺口：当前表为手工近似值，脚本只称来自“public geographic reference data”，且 `china-division` 未被声明/锁定；未识别城市会回退北京经度。行政区、经纬度与真太阳时的口径因此无法审计。
- 替代获取路径：取得带版本、坐标基准（WGS84）、精度、许可和校验和的行政区/地名/坐标数据；优先使用有明确再分发条件的一手政府发布，不能取得时只接受用户显式输入的 WGS84 坐标及其来源说明作为单次输入，不建立隐式共享查表。
- 验证方法：对省、市、边界名称变更和极端经度地点做来源间比对；输入未知地点必须返回未知/拒绝，不能回退北京。
- 关闭条件：数据包与转换链可从固定来源重建，许可允许预期的本地分发，且地点查询没有静默坐标回退。

### Q-03：历法边界与传统规则文本

状态：阻塞。

- 直接证据：IANA tzdb 固定发行包 https://data.iana.org/time-zones/releases/tzdata2026c.tar.gz 、香港天文台农历接口 https://data.weather.gov.hk/weatherAPI/opendata/lunardate.php?date=2024-02-10 与 https://data.weather.gov.hk/weatherAPI/opendata/lunardate.php?date=2023-03-22 ，以及 legacy 规则目录 https://github.com/keleyaa/mingli-studio/tree/main/src/domain/bazi 。
- 版本或日期：tzdata2026c 发布于 2026-07-08；HKO 农历 API 的单源观测为 2024-02-10 和 2023-03-22，不是交叉验证；legacy 规则于 2026-07-24 审计。
- 缺口：历法仍需对春节、闰月、节气、23:00 换日、子时、1986 至 1991 夏令时及西东经度和 Equation of Time 极值进行独立输出验证。传统模块没有固定版本原文、页码、公式、流派、争议或文本许可。
- 替代获取路径：历法采用固定版本时区数据和至少一份可核验日历资料进行黄金样例验证；传统模块逐条取得可引用且使用条件明确的版本化原文/整理本，登记出处、适用前提、公式、争议和是否允许展示或再分发。
- 验证方法：每个历法黄金样例记录至少两条独立来源对同一冻结输入的输出，逐字段比较并记录可比较时标和精度；传统规则只显示为可关闭的文化解释，不进入单一综合吉凶分或自动改名结论。
- 关闭条件：每个历法风险面均有至少两条独立来源对同一冻结输入给出逐字段、可比较时标和精度的输出，并形成一致比较结论；无未解释差异的历法黄金样例达到发布门禁；每条启用传统规则具有固定文本版本、公式、争议说明、许可边界与独立测试。

### Q-04：历法与时间 golden case 的独立输出与安全降级

状态：阻塞。

- 直接证据：结构化案例 `research/calendar-golden-cases.json`；HKO 农历 API（https://data.weather.gov.hk/weatherAPI/opendata/lunardate.php?date=2024-02-10 与 https://data.weather.gov.hk/weatherAPI/opendata/lunardate.php?date=2023-03-22）；HKO 节气说明 https://www.hko.gov.hk/en/gts/time/24solarterms.htm；国家标准公开目录 GB/T 33661-2017 https://openstd.samr.gov.cn/bzgk/gb/newGbInfo?hcno=E107EA4DE9725EDF819F33C60A44B296；IANA 2026c `asia` https://data.iana.org/time-zones/tzdb-2026c/asia；NOAA Solar Calculator https://gml.noaa.gov/grad/solcalc/；国务院公报 1986 年目录入口 https://www.gov.cn/gongbao/shuju/1986/（本次访问 HTTP 403，未作为公告内容证据）。
- 版本或日期：上述直接入口于 2026-07-24 核验；IANA 使用 tzdata2026c；GB/T 33661-2017 公开目录列 2017-05-12 发布、2017-09-01 实施。HKO 的两条农历响应、HKO 节气方法、IANA PRC 规则和 NOAA 工具可直接复查，但它们尚不能组成每个案例的独立同输出验证。
- 缺口：春节、闰月、节气交界、子初换日、1986–1991 夏令时、真太阳时和未知出生时间的七个风险面当前共有九个案例，且都为 `blocked`。HKO API 与 HKO 说明页同属一个来源组；标准目录不输出具体日期；IANA 的 1986–1991 PRC 规则尚无第二个可读的独立公告/历史资料；NOAA 页面声明工具不再主动维护；子初换日缺固定传统文本、流派和页码；真太阳时缺受许可版本化坐标、冻结公式与秒级重放；未知出生时间缺明确结果类型和禁用时柱结论的回归门禁。
- 替代获取路径：为每项取得两个拥有方或编算链独立、可重放且能解释同一冻结输出的来源；冻结原始 URL、版本、SHA-256、时标、IANA zone、转换库和输出精度。标准或政府资料若没有明确再分发条件，只以核验方式使用。传统规则单独取得版本化、可引用的文本与争议记录；未知时刻在核心中实现显式 `unavailable` 时柱和三柱降级，不用默认时刻填补。
- 验证方法：按 `calendar-cross-validation.md` 把同一输入归一到 UTC，逐字段比较农历输出；节气和真太阳时记录秒并比较 `Δt`，超过 60 秒、跨日、时标不明或精度不足均阻断；DST 比较 UTC、偏移和本地时间消歧；对子初 23:00 / 民用 00:00 分别运行有引文的规则。IANA/public data 只验证输入，不能验证八字或传统规则。
- 关闭条件：每个覆盖面至少有一个案例由至少两条独立来源对同一冻结输入给出逐字段、可比较时标和精度的输出，并记录一致比较结论为 `match`；或对未知时刻落实并测试唯一允许的安全无结果行为；所有来源、版本、许可边界和差异解释可审计；没有 `blocked`、未解释差异、静默地点/时刻回退或依赖时柱的确定性结论。关闭后仍不得把传统文化解释表述为科学预测或决定性命运承诺。
