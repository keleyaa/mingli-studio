# 2026-07-26 历法时间边界支持性审计

状态：阻塞（Q-03、Q-04 不变）

最后核验：2026-07-26（UTC+08:00）

范围：子初换日、1986–1991 年中国夏令时、真太阳时和未知出生时刻的民用时间输入、传统规则边界、外部来源、可重放输出与当前运行时降级。

状态权威：本文件是支持性审计记录，不是 Evidence Gate。现有 [历法来源门禁](./2026-07-25-calendar-source-verification.gate.md) 的 `Q-03: blocked`、`Q-04: blocked`、`production-input: denied`、`candidate-generation: denied` 和 `computational-alpha: denied` 继续生效。本文件不修改 [结构化黄金案例](../../../research/calendar-golden-cases.json)，不把任何现有库输出或外部网页升格为传统规则真值。

## 结论

本轮没有形成任何风险面的两条独立、同输入、同输出、时标与精度可比较的证据。因此没有风险面满足 `cross-validated` 合同，Q-03/Q-04 必须保持阻塞。

已获得的事实只支持以下较窄结论：

1. IANA `tzdata2026c` 可版本化、可重放地给出 `Asia/Shanghai` 的 PRC 规则行；其许可证为 public domain，但 IANA 自己明确说明 tzdb 并非权威，也不能替代政府原始公告或传统排盘规则。
2. 1987 年国务院公报 PDF 的直接入口可取得，但在当前环境中是扫描 PDF，无法直接抽取或逐页核读其正文；1986 年浙江省政府公报入口返回 HTTP 403。它们不能在本轮被计为独立输出。
3. NOAA 直接公开 Equation of Time 与真太阳时计算路径，但现行页面声明该工具不再主动维护；HKO 的太阳中天 XML 只给香港固定地点的分钟级中天时刻，且 XML 未声明坐标参考系或时标。两者不能对同一任意地点、同一 UTC 瞬间给出可比较的真太阳时输出。
4. 当前运行时已对未知出生时刻实施 fail-closed 的部分结果、时柱不可用、候选和对比禁用；对输入为子时 `23:00-00:59` 或真太阳时校正后落入该时段的已知时刻，也停止完整排盘、评分、候选和对比。该产品安全边界是已验证的代码行为，不是外部历法或传统规则验证。
5. 已知时刻的 `23:00` 边界仍存在未闭合的约定问题：底层代码取非 `Exact` 日柱，却由依赖库以 `Exact` 日干计算时干。实测可见日柱与时柱的日界约定混合；运行时拒绝该边界的完整结果，但此事实不裁决哪一种传统约定正确。

## 来源、版本与可重放边界

### IANA tzdb 2026c

- 直接工件：[tzdata2026c.tar.gz](https://data.iana.org/time-zones/releases/tzdata2026c.tar.gz)、[2026c `asia` 源文件](https://data.iana.org/time-zones/tzdb-2026c/asia)、[理论与适用范围](https://data.iana.org/time-zones/tzdb-2026c/theory.html)、[数据说明与许可证](https://www.iana.org/time-zones/repository/tz-link.html)。
- 本轮固定：工件内 `version` 文件为 `2026c`；SHA-256 为 `e4a178a4477f3d0ea77cc31828ff72aa38feff8d61aa13e7e99e142e9d902be4`。同发行版 `NEWS` 记录其发布时间为 `2026-07-08 10:23:58 -0700`。
- 许可：发行版 `LICENSE` 明示除例外文件外代码与数据均为 public domain；本审计只使用 `asia` 的规则和注释，不复制其为产品数据表。
- 用途与精度：`asia` 是人类可读的民用时间规则源；PRC 行以本地 `2:00` 写出，文本未提供每一个输入本地时刻的 UTC 瞬间、非存在/重复时刻解析结果或秒级传统排盘输出。固定 tarball 加受控 tz 编译器可重放民用转换，但当前项目没有该转换链。
- 权威和独立性边界：IANA 理论页说明其目标是记录民用时间历史和预测，同时注明数据“by no means authoritative”。同一 tarball、`asia`、`theory.html`、`tz-link.html` 属于一个来源组，不能互相构成独立交叉验证。

### 国务院及地方政府公报候选

- IANA 2026c 的 PRC 注释列出下列原始公告线索：1986 年 [浙江省政府公报 PDF](http://www.zj.gov.cn/attach/zfgb/198608.pdf) 第 21–22 页；1987 年 [国务院公报第 3 期 PDF](https://www.gov.cn/gongbao/shuju/1987/gwyb198703.pdf) 第 114 页；1987 年 [国务院公报第 21 期 PDF](https://www.gov.cn/gongbao/shuju/1987/gwyb198721.pdf) 第 709 页；以及 1992 年 [国务院公报第 5 期 PDF](https://www.gov.cn/gongbao/shuju/1992/gwyb199205.pdf) 第 152 页。
- 本轮访问：两个 1987 年 HTTPS PDF 均返回 PDF 字节，SHA-256 分别为 `7c3d5d5b16a403a5ddcfbebff6dc31e3084569a711282bbb3bbc0b3b9c92fd5d` 与 `aaeaec958bd1ab24544aab6f4d522577c164d133ea09ffb21afa0b4160b52b7a`；1992 年 PDF SHA-256 为 `037250df90912d3c205ac78e38ca973d54b004d8afcd359cc68cd951176370ee`。1986 年 `zj.gov.cn` 入口在 HTTP 与 HTTPS 均返回 HTTP 403。
- 当前可用输出：没有。可取得 PDF 的文件为扫描内容，当前环境没有可验证的文字抽取或逐页 OCR；IANA 注释对其页码和内容的转述不能被反过来算作政府 PDF 已被本审计独立核读。
- 时标、精度、许可：未从公告正文核实。政府域名、PDF 可下载、IANA 注释或文件哈希都不等于公告的可再分发许可、逐项输出、时标或秒级精度。
- 独立性：政府公告拥有方可能独立于 IANA，但在取得可读正文、冻结页码/图像、逐项转换结果并与 IANA 相比前，`independence` 仍为 `unverified`。

### NOAA 与 HKO 天文候选

- NOAA 直接来源：[NOAA GML Solar Calculator](https://gml.noaa.gov/grad/solcalc/)、[旧版太阳位置计算器及源码](https://gml.noaa.gov/grad/solcalc/azel.html)。现行页面直接显示“no longer actively supported or maintained”；旧版源码注明旧表单的经度和时区均以向西为正，异于国际常用的向东为正。
- NOAA 可用输出：页面与源码含 `Equation of Time`、经纬度、时区、真太阳时和太阳位置计算路径。旧源码把 Equation of Time 显示为截断到 `0.01` 分钟，即显示粒度为 `0.6` 秒；这不是经外部校准后的不确定度声明。页面和源码均未给本审计可冻结的发布版本、工件哈希或明确的代码/数据再分发许可证。
- HKO 直接来源：[2026 年太阳中天 XML](https://www.hko.gov.hk/en/gts/astronomy/data/files/Sun_Transit_2026.xml)、[二十四节气说明](https://www.hko.gov.hk/en/gts/time/24solarterms.htm)。XML 给出每个月每天的 `hm`、方位和高度，例如 2026-02-11 为 `12:37`，粒度为分钟；二十四节气说明明示相邻节气太阳黄经间隔 15 度。
- HKO 可用输出边界：太阳中天 XML 没有任意用户地点、WGS84/其他 CRS、UTC/本地时标、Equation of Time 分量或秒级精度字段。它可用于发现天文差异，不能单独或与 NOAA 对同一任意地点的真太阳时作 `match`。本轮未在 XML 或关联页面中取得该数据文件的明确再分发许可证。
- 独立性：NOAA 与 HKO 拥有方不同，但没有给同一冻结经纬度、同一 UTC 瞬间和同一输出字段的结果，故独立性不足以形成交叉验证。

## 风险面一：子初换日

### 最小可复现输入与实际输出

冻结研究输入沿用 `zi-hour-day-rollover-2024-02-10`：`2024-02-10`、`Asia/Shanghai`、tzdb `2026c`，分别探测 `22:59:59`、`23:00:00` 和 `00:00:00`。当前运行时依赖 `lunar-javascript@1.7.7`（锁文件完整性值已固定，MIT 许可证），但该包是候选实现，不是传统规则来源。

以下命令不修改文件，使用 UTC 进程时区避免 JavaScript `Date` 的宿主时区影响。`Solar` 按 `libraryLocal` 的秒级输入调用；标准时用户输入在当前模型中只保留整点 `birthHour`，但真太阳时路径可向 `calcPillars` 传入浮点小时。这里为比较标准时边界而刻意传入整数 `h`，所以 `runtimeAtWholeHour` 明确标示本命令实际使用的整点，不能把该运行时结果误称为 `22:59:59` 的计算：

```sh
TZ=UTC node --input-type=module -e "import { Solar } from 'lunar-javascript'; import { calcPillars } from './src/domain/bazi/pillars.js'; for (const [h,m,s] of [[0,0,0],[22,59,59],[23,0,0]]) { const l=Solar.fromYmdHms(2024,2,10,h,m,s).getLunar(); const p=calcPillars(new Date(Date.UTC(2024,1,10)),h); console.log(JSON.stringify({libraryLocal:'2024-02-10T'+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0'),runtimeBirthHour:h,runtimeAtWholeHour:'2024-02-10T'+String(h).padStart(2,'0')+':00:00',library:{day:l.getDayInGanZhi(),exact:l.getDayInGanZhiExact(),exact2:l.getDayInGanZhiExact2(),time:l.getTimeInGanZhi()},runtime:{day:p.day.text,hour:p.hour.text}})); }"
```

本轮输出如下：

```json
{"libraryLocal":"2024-02-10T00:00:00","runtimeBirthHour":0,"runtimeAtWholeHour":"2024-02-10T00:00:00","library":{"day":"甲辰","exact":"甲辰","exact2":"甲辰","time":"甲子"},"runtime":{"day":"甲辰","hour":"甲子"}}
{"libraryLocal":"2024-02-10T22:59:59","runtimeBirthHour":22,"runtimeAtWholeHour":"2024-02-10T22:00:00","library":{"day":"甲辰","exact":"甲辰","exact2":"甲辰","time":"乙亥"},"runtime":{"day":"甲辰","hour":"乙亥"}}
{"libraryLocal":"2024-02-10T23:00:00","runtimeBirthHour":23,"runtimeAtWholeHour":"2024-02-10T23:00:00","library":{"day":"甲辰","exact":"乙巳","exact2":"甲辰","time":"丙子"},"runtime":{"day":"甲辰","hour":"丙子"}}
```

依赖库源码在 `23:00` 至 `23:59` 增加 `dayGanIndexExact`，并以该值推导时干；运行时代码则在 [pillars.js](../../../src/domain/bazi/pillars.js) 以 `getDayInGanZhi()` 生成日柱、以 `getTimeInGanZhi()` 生成时柱。因此整点 `23:00` 的实际输出是日柱 `甲辰` 与时柱 `丙子`，而同一库的 `Exact` 日柱为 `乙巳`。这只证明当前实现混合了两个库 API 的行为，**不**证明或选择「子初换日」或「民用零点换日」中的任何传统结论。

### 民用时间、传统规则与独立性

- IANA `Asia/Shanghai` 只提供民用时间规则，不定义六十甲子日柱、子初换日、时柱或流派。
- HKO 农历 API（[2024-02-10 查询](https://data.weather.gov.hk/weatherAPI/opendata/lunardate.php?date=2024-02-10)）输出「甲辰年，龍 / 正月初一」，可作为农历日观测锚点；它不输出传统日柱、子初规则文本或时干。
- `lunar-javascript@1.7.7` 的 MIT 只许可软件使用，不是传统文本、流派、页码或规则正确性的证明。该包自身的多种 `getDayInGanZhi*` API 更说明必须先显式选择约定，不能把 API 名称当成规则引文。
- 本轮没有找到可核读、版本化、页码定位且具有使用边界的传统原文来裁决该规则；不以二手解释、库实现、商业网站、IANA 或 HKO 推导传统结论。

### 已证实的保护与未关闭缺口

- 已证实：出生时刻未知时，运行时不静默填入 `23:00` 或 `00:00`；改走部分结果，时柱不可用，候选和对比禁用。详见下文「未知出生时刻」。
- 已证实：已知输入为子时 `23:00-00:59`，以及真太阳时校正后有效时刻落入 `[23, 24)` 时，`calcBaziAnalysis` 返回 `blocked`，`bazi` 为 `null`，候选、姓名对比和正常 UI 导出不可用。对比页提交失败会清空此前结果并显示阻断原因，避免旧结果被误认成当前输入的输出。
- 未关闭：仍没有 `dayBoundaryConvention`、`ruleCitation` 或 `ruleVersion`；底层 `calcPillars` 仍保留研究用的混合 API 行为。失败关闭只降低产品伤害，不提供传统规则结论，也不验证任何完整排盘。
- 关闭所需：固定传统文本或可靠整理本的版次、卷页/影像、流派、适用条件、明确公式和许可边界；分别实现民用 `00:00` 与子初 `23:00` 候选，不允许静默默认；对 `22:59:59`、`23:00:00`、`00:00:00` 建立两种约定的冻结正反例，并用不共享编算链的资料做逐字段复核。

## 风险面二：1986–1991 年夏令时

### IANA 的可重放民用规则

IANA 2026c `asia` 的 PRC 规则行是：

```text
Rule PRC 1986 only - May  4 2:00 1:00 D
Rule PRC 1986 1991 - Sep Sun>=11 2:00 0 S
Rule PRC 1987 1991 - Apr Sun>=11 2:00 1:00 D
```

这足以重放结构化黄金案例中的 12 个 IANA 单源边界探针。例如 1986 年春季的本地边界为 `1986-05-04T02:00:00`，其案例记录前一刻 `+08:00`、后一实际本地时刻 `03:00:00 +09:00`；但该结果仍是 IANA 单源编译/解释结果，不是政府公告和运行时转换的独立交叉验证。

### 时标、精度、许可与独立性

- 时标：规则的 `2:00` 是民用本地规则时刻；须与 IANA release、编译器、转换库版本和 UTC 归一化过程一并记录。当前项目没有这些运行时输入或转换结果。
- 精度：源文本只明示到分钟，不能把其改写为政府公告给出的秒级事实。结构化案例要求的 `utcInstant`、`utcOffsetSeconds`、`isDaylightSavingTime` 与重复/跳跃本地时间解析结果，都还没有第二来源逐项输出。
- 许可：IANA 源文件可按 public domain 使用；政府公报候选的内容使用/再分发条件本轮未核定。
- 独立性：政府公告若经逐页核读，可能成为 IANA 的独立拥有方来源；目前 IANA 注释只是指出入口，不等于该公告的独立重放输出已取得。两个来源尚未在同一 12 个 probe 上形成 `match`。

### 当前运行时与保护边界

- [profile.js](../../../src/domain/profile.js) 仅归一化农历日期、整点 `birthHour`、布尔 `useTrueSolarTime` 和经度；没有 IANA zone ID、分钟/秒、UTC instant、DST 标志或本地时间消歧输入。
- [pillars.js](../../../src/domain/bazi/pillars.js) 直接将年月日和小时传给 `Solar.fromYmdHms`；没有 tzdb 加载或历史 DST 转换。故当前运行时不能正确声明已解析 1986–1991 的跳跃/重复民用时刻。
- 已证实保护是输入缺失时的 fail-closed，而不是 DST 正确性：未知时刻禁用下游，真太阳时无显式有效经度时阻断。对于已给出的 1986–1991 整点输入，系统不会因 DST 证据未闭合而自动拒绝完整分析。
- 回归覆盖：`tests/input-safety.test.js` 验证未知时刻禁用生成及缺经度真太阳时阻断；它们不验证历史 DST 转换。

### 仍缺什么

1. 可读、固定、合法核验的政府公告页/影像及其逐页人工核读记录，至少覆盖 1986 首次实施、1987 具体日期、1988 以后通用规则和 1992 停止。
2. 独立于 IANA 的 12 个冻结 probe 输出：UTC 瞬间、偏移秒、DST 标志、前后本地时间及非存在/重复时间消歧。
3. 明确的民用输入模型：日期、小时、分钟、秒、出生地所用 IANA zone、tzdb 版本与 parser/converter 版本。未闭合前不能把本地整点自动解释为唯一 UTC 瞬间。
4. 将经验证的民用时间转换与传统日界规则分离；DST 正确不推出子初换日、日柱或时柱正确。

## 风险面三：真太阳时

### 最小研究输入和来源输出边界

现有黄金案例使用两个合成而非真实出生地点的输入：

| case | 冻结民用输入 | 坐标声明 | 可用外部输出 | 为什么不能比较 |
| --- | --- | --- | --- | --- |
| `true-solar-time-synthetic-longitude-120e` | `2024-06-21T12:00:00`, `Asia/Shanghai`, `2026c` | `120E`，显式标为合成 WGS 84 控制输入 | NOAA 可计算 Equation of Time/太阳位置；IANA 只给民用时区 | 没有冻结 NOAA 结果工件、版本、同一秒级输入或第二个同字段输出。 |
| `true-solar-time-synthetic-western-china-73-5e-february` | `2024-02-11T12:00:00`, `Asia/Shanghai`, `2026c` | `73.5E`，显式标为合成 WGS 84 覆盖输入 | NOAA 可计算候选；HKO XML 是香港固定地点的分钟级太阳中天 | HKO 不是同一地点/同一输出字段，73.5E 不是许可的真实地点数据。 |

当前运行时的实际公式位于 [pillars.js](../../../src/domain/bazi/pillars.js)：`(longitude - 120) * 4 + approxEquationOfTime(date)`。它只读取日历日期、整点与经度；不读取纬度、IANA zone、tzdb 版本、UTC instant、DST 或坐标的 CRS/来源/精度。`approxEquationOfTime` 是仓库中的简化公式，没有外部版本、误差上界或独立结果锚定。

### 已证实的运行时保护

- [input-boundaries.js](../../../src/domain/input-boundaries.js) 只在 `useTrueSolarTime` 为真且经度明确、有限并落在 `[-180, 180]` 时允许进入分析；未知/无效经度返回 `blocked`。
- [profile.js](../../../src/domain/profile.js) 保留 `null` 经度，不从省市或北京派生默认值；标准时允许经度保持未知。
- [index.js](../../../src/domain/bazi/index.js) 在真太阳时校正跨日时将整张图移动到校正后的日期，而不是只包装小时。`tests/review-report-regressions.test.js` 覆盖了跨日传播；这验证内部状态一致性，不验证公式、坐标、民用时间或传统结论的外部正确性。
- 出生时刻未知且选择真太阳时时，运行时不显示确定年、月、日柱，也不计算时柱、喜忌、神煞、大运或候选推荐。

### 许可证、独立性与未关闭条件

- IANA public-domain 数据只可提供民用时间输入；它不提供地点坐标、Equation of Time 或真太阳时公式。
- NOAA 页面未给本轮可核定的版本化再分发许可；即便未来许可可用，页面“不再主动维护”的声明意味着仍需冻结算法工件、输入与独立误差验证。
- HKO XML 本轮未发现明确数据再分发许可，并且不满足同地点、同字段输出条件。
- 真实地点必须另行取得有明确 `EPSG:4326`/WGS84、来源、精度、获取时间、版本和可用许可的坐标；合成 `120E`/`73.5E` 只能做控制或差分，不可变成用户地点。
- 关闭前需要同时固定：民用 UTC 转换、WGS84 坐标、经度修正秒数、Equation of Time 秒数、算法和版本、校正后时刻、跨日标志；再由独立拥有方/编算链在同一输入给出同字段结果。任一结果相差超过 60 秒、来源/时标/CRS 不明、跨日未解释或许可证不明都应继续阻断。

## 风险面四：未知出生时刻

### 外部事实与产品策略必须分开

IANA 和 HKO 可以描述已知民用日期或日历观测，不能从 `birthTime: null` 推导真实时刻、时柱、子初约定或传统结论。因此不存在“两个来源对未知时刻给出同一个时柱”的合格验证目标。正确的外部要求是先完成底层历法/民用时间验证；正确的产品要求是把时刻保持未知、限制输出并阻断时柱依赖链。

结构化案例 `unknown-birth-time-three-pillars-boundary` 仍是 `blocked`，本文件不改其状态或文字。该 JSON 是研究门禁记录，不能替代当前源码的运行时观察，也不因本轮观察而自动解除任何限制。

### 已证实的运行时安全降级

- [input-boundaries.js](../../../src/domain/input-boundaries.js) 将空、`null`、`undefined` 或无效小时归一为显式 `unknown`，并返回 `partial`、`birth-time-unknown`。
- [index.js](../../../src/domain/bazi/index.js) 的 `partialAnalysis` 在标准时比较当日 `00:00:00` 与 `23:59:59` 的年、月、日柱，只保留二者相同的柱；时柱始终为 `null`/`unavailable`。真太阳时因不能在未知时刻换算，年、月、日、时柱均不可用。
- [candidates.js](../../../src/domain/generation/candidates.js) 和 [comparison.js](../../../src/domain/generation/comparison.js) 都要求 `analysis.status === 'complete'` 与 `candidateGenerationAllowed`，因此部分结果不能进入候选或姓名对比。
- [input-safety.test.js](../../../tests/input-safety.test.js) 已覆盖未知时刻的 `partial`、三柱模式、时柱不可用、生成禁用，以及节气边界上不稳定月柱不显示；该覆盖只证明安全降级不回填未知值。

`calcStablePillarsForUnknownTime` 的两端调用没有传入小时，且 `rawPillars` 读取的是 `getDayInGanZhi()`；它因此只证明当前非 `Exact` 运行时日柱在 `00:00:00` 与 `23:59:59` 相同。它没有比较同一依赖库在 `23:00` 后的 `getDayInGanZhiExact()` 候选，不能据此宣称子初约定下的日柱也已确认。该限制不影响“禁止时柱依赖的下游链”这一保护事实，但会阻止把显示出的日柱升格为已关闭的传统边界真值。

### 未关闭条件

1. 三柱“全天一致”仅对当前 `lunar-javascript@1.7.7` 与当前运行时约定稳定，不证明农历、节气或干支结果是外部交叉验证后的真值。
2. 运行时在已知 `23:00` 的混合日界行为必须在选择传统文本/约定前保持研究风险；未知时刻降级不能替它作出隐式选择。
3. 必须持续回归验证：缺时刻、无效时刻、DST 跳跃/重复时刻、节气边界、真太阳时跨日，以及输入为 `23:00-00:59` 或校正后落入该时段时，都不能产生不带限制的时柱依赖结论。当前输入模型没有分钟/秒字段，因此 `22:59:59` 与 `00:00:00` 的产品级行为仍需在未来扩展输入模型后单独定义和验证。
4. 在 Q-03/Q-04 所有相关案例完成独立验证前，未知时刻安全边界只能降低产品伤害，不能成为计算核心 Alpha 或候选生成的许可。

## 交叉验证判定

| 风险面 | 两条独立、同输入、同输出来源 | 可比较时标和精度 | 当前运行时保护 | 状态 |
| --- | --- | --- | --- | --- |
| 子初换日 | 否。IANA/HKO 不输出传统日界；库不是传统来源。 | 否。传统文本、流派和字段契约均缺失。 | 未知时刻 fail-closed；已知子时 `23:00-00:59` 及校正后落入该时段的输入被拒绝，底层混合约定仍未解决。 | `blocked` |
| 1986–1991 DST | 否。IANA 可重放；政府 PDF 尚未独立核读。 | 否。缺第二来源的 UTC/偏移/消歧输出。 | 输入缺失 fail-closed；历史 DST 已知时刻未建模。 | `blocked` |
| 真太阳时 | 否。NOAA 与 HKO 不提供同地点同字段结果。 | 否。坐标、UTC、算法版本与秒级输出未冻结。 | 缺经度阻断、无默认地点、跨日内部传播。 | `blocked` |
| 未知出生时刻 | 不适用。外部来源不能推出缺失输入。 | 不适用。应验证的是底层历法与安全约束。 | `partial`、时柱 unavailable、候选/对比禁用。 | `blocked` |

## 后续最小工作包

1. **民用时间包：** 用固定 `tzdata2026c`、固定转换库及版本，生成 12 个 DST probe 的 UTC/偏移/本地解析工件；取得并人工核读政府公告的固定页影像，逐项比较，不把 IANA 注释当作第二来源。
2. **子初规则包：** 取得可合法核读的版本化传统文本或可靠整理本，登记卷页、流派、适用条件、公式、争议与许可；在代码之外先建立两种约定的输出契约和独立对读，再决定是否有任何实现变更。
3. **真太阳时包：** 固定受许可的 EPSG:4326 坐标、IANA 民用时间转换、可版本化天文模型与秒级结果；用独立天文来源比较 Equation of Time、经度修正、校正时刻和跨日标志。
4. **安全回归包：** 保留现有未知时刻降级与子时拒绝；当前已覆盖标准时边界、真太阳时进入/未进入边界和对比失败后的旧结果清理。扩展输入模型后，再补充围绕 `22:59:59`、`23:00:00`、DST 跳跃/重复和真太阳时跨日的 fail-closed 测试。任何未来实现变更都不得在规则/证据未关闭时让该边界进入完整评分或候选。

在上述工作包完成、独立审核并通过既有 gate 合同前，历法/传统输入继续只限研究，生产输入、候选生成和计算核心 Alpha 继续 `denied`。
