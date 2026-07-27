# 明理起名工作台

本地运行的中文起名工作台，涵盖八字排盘、用神推导、多重命名策略、原名对比、收藏和最近推演记录。基于 Vue 3 构建的单页应用。

## 专业重建中

面向成人正式中文姓名与改名辅助的研究测试版正在依据 [设计规格](docs/superpowers/specs/2026-07-24-professional-adult-naming-rebuild-design.md) 重建；请参阅 [研究目录](docs/research/README.md)、[研究基线退出报告](docs/research/baseline-exit-report.md) 与 [证据闭合索引门禁](docs/research/evidence/2026-07-25-evidence-closure-index.gate.md)。

当前机器权威状态以闭合索引门禁为准：Q-01 至 Q-04 仍为 `blocked`，生产输入、候选生成和计算核心 Alpha 均为 `denied`。Q-05 的传统规则文本也继续阻塞，且不由任何 gate 或研究说明自动放行。研究说明和退出报告只能帮助人工审查，不能解除这些限制。

下方功能和数据说明仅描述 legacy 参考应用，不是新研究测试版，未按新证据门槛确认。它不宣称专家认证、准确预测或科学预测，也不把 legacy 算法或数据作为新研究基线背书。

### 当前运行时输入边界（legacy）

- 空姓氏、非字符串姓氏、复姓和未收录姓氏会被拒绝，不会截断、强制转换、改写或替换为默认姓氏。
- 没有可用持久化 `profile`（包括首次进入或存储读取失败）时，legacy 表单仍以“李”为显式初始值；已有 `profile` 对象但缺失姓氏时则保持为空。
- 出生时刻为 `unknown` 时进入部分结果：标准时只显示全天计算结果一致的年、月、日柱；真太阳时时不显示确定柱；时柱、候选生成和姓名对比均不可用。
- 真太阳时必须提供显式、有效的经度；标准时不会虚构地点经度。
- 输入为子时 `23:00-00:59`，或真太阳时校正后落入该时段时，运行时停止完整排盘、评分、候选生成和姓名对比，避免在未取证的日界约定上输出结论。
- 未收录字符不会进入评分、收藏或导出；历史估算结果同样会被拒绝。

这些运行时保护不改变上方的 `blocked`／`denied` 门禁，也不构成历法、地理数据、传统规则或计算核心 Alpha 的验证。

## 开发命令

开发环境需要 Node.js `>=22.12.0`；CI 固定使用 Node.js 24。

```bash
npm install
npm run dev          # 开发服务器 (localhost:5173)
npm test             # 运行 Vitest 单元测试
npm run test:evidence # 校验证据门禁
npm run build         # 生产构建
npm run verify:bundle # 校验生产分块边界
npm run test:e2e      # 生产构建 → bundle gate → preview-only Playwright
```

`npm run verify:bundle` 只校验当前已有的 `dist`，本身不会重新构建。`npm run test:e2e` 会先执行生产构建和 bundle gate，再启动 Playwright；Playwright 只预览并测试这份现有 `dist`，确保本地测试、CI 门禁和 Pages 上传使用同一制品。

生产构建使用相对资源基址 `./`，同一份 `dist` 可同时从本地预览根路径和 GitHub Pages 项目子路径 `/mingli-studio/` 加载。改回根绝对路径 `/` 会使项目站点从 `https://keleyaa.github.io/assets/` 请求不存在的资源，因此必须由 `tests/vite-config.test.js` 和上线网络验证共同阻断。

当前未提供字库、笔画或地点数据的重建命令。`scripts/` 中的相关 legacy 脚本保留为审计证据，输入、许可证、坐标参考系和输出路径均未闭合；不得将其作为数据维护或发布流程。字段级结论见 [Q-01 字库审计](docs/research/evidence/2026-07-26-character-data-source-audit.md)、[Q-02 地理数据审计](docs/research/evidence/2026-07-26-geodata-source-audit.md)、[Q-03/Q-04 农历与节气审计](docs/research/evidence/2026-07-26-calendar-lunar-independent-audit.md)、[Q-03/Q-04 时间边界审计](docs/research/evidence/2026-07-26-calendar-time-boundary-audit.md)、[Q-04 中国 DST 一手来源侦察](docs/research/evidence/2026-07-26-dst-primary-source-reconnaissance.md)、[Q-05 传统文本审计](docs/research/evidence/2026-07-26-traditional-rule-source-audit.md) 和 [Q-03/Q-05 子初换日来源侦察](docs/research/evidence/2026-07-26-zi-hour-rule-source-reconnaissance.md)。

## 核心功能

### 八字排盘

- 四柱命盘（年/月/日/时），含天干地支、十神、纳音、空亡、藏干（主气/中气/余气加权）
- 真太阳时近似校正（legacy 公式，须显式经度；未完成外部交叉验证）
- 节气换年换月，节令边界展示
- 日主旺衰判断（得令/得地/得生）+ 通根校验
- 格局判定：8种正格 + 建禄/月刃 + 5种专旺格 + 5种从格 + 化气格（子平真诠体系）
- 用神/喜神/忌神推导（含《穷通宝鉴》调候，特殊格局免受调候干扰）
- 天干五合化气对命局能量的修正
- 20种神煞（天乙贵人、文昌、禄神、羊刃、桃花、驿马、天德、月德、华盖等）
- 地支冲刑害合分析 + 十二长生运
- 大运流年（6步大运 + 10年流年详批）

### 起名生成

- 四种起名策略：补益 / 克泄 / 调候 / 通关，根据日主强弱自动选择
- 仅支持单字姓，生成单字名或双字名
- 字辈字固定（辈分字）
- 避讳检查（祖先名同字/同音过滤）
- 十神契合度评分（名字五行与日主十神关系 × 格局匹配，双极性精确匹配）
- 六维评分：用神契合 / 五行 / 音律 / 数理 / 寓意 / 字形，用神为核心加权维度

### 专业分析维度

- 五格三才：81数理详解 + 125种三才配置吉凶表
- 音律分析：声调变化、双声叠韵、平仄、五音(宫商角徵羽)、近音词库
- 字形分析：结构互补评分、笔画繁度、部首分类
- 卦象：六十四卦（总格 mod 64），含彖辞和吉凶
- 生肖喜忌：12生肖宜用/忌用偏旁部首
- 大运加权：名字五行与当前+未来2步大运(30年)的契合度
- TTS朗读：Web Speech API 中文语音朗读名字

### 用户体验

- 工作台用神筛选、多维度排序/过滤
- 暗色模式（prefers-color-scheme: dark 自动切换，CSS 设计 Token 统一管理）
- 移动端响应式布局
- 对比雷达图（原名 vs 推荐名 五维SVG）
- 打印专业报告（浏览器另存为PDF）
- 名字朗读（🔊按钮）
- 键盘导航 + 跳过导航链接 + 表单无障碍标注（id/for、role=group、aria-label）
- WCAG AA 色彩对比度

## Legacy 数据与构建边界

下列已提交数据仅服务于 legacy 参考应用，不构成新研究测试版的来源、许可证、准确性或传统规则背书：

- 当前字库、笔画、拼音、字义、五行、性别与适名性字段的血缘未闭合；不得进入新计算核心或候选生成。详见 [Q-01 字库审计](docs/research/evidence/2026-07-26-character-data-source-audit.md)。
- 当前省市树和经度表没有可审计的上游工件、坐标参考系、精度或再分发许可；不得作为真太阳时的默认输入。详见 [Q-02 地理数据审计](docs/research/evidence/2026-07-26-geodata-source-audit.md)。
- 农历、节气、子初、历史 DST、真太阳时和未知时刻的外部交叉验证尚未闭合；底层 legacy 在 `23:00` 的日柱/时柱仍混合日界约定。运行时已阻断该子时输入及真太阳时校正后落入该时段的完整分析，但这不选择或验证任何传统口径，不能作为新计算核心依据。详见 [Q-03/Q-04 农历与节气审计](docs/research/evidence/2026-07-26-calendar-lunar-independent-audit.md)、[Q-03/Q-04 时间边界审计](docs/research/evidence/2026-07-26-calendar-time-boundary-audit.md) 和 [Q-04 中国 DST 一手来源侦察](docs/research/evidence/2026-07-26-dst-primary-source-reconnaissance.md)。
- 传统文本目前只有馆藏候选，未取得规则级公式、页码、前提、许可、黄金样例或独立测试；不得进入新评分、候选或结论。详见 [Q-05 传统文本审计](docs/research/evidence/2026-07-26-traditional-rule-source-audit.md) 与 [Q-03/Q-05 子初换日来源侦察](docs/research/evidence/2026-07-26-zi-hour-rule-source-reconnaissance.md)。
- Unicode Unihan 与 GeoNames 仅是受限研究候选。引入任何字段前仍须固定工件、许可证、转换链、独立核验和新的版本化审批。
- 未知或来源不足的数据必须保持未知或被拒绝，不能用模板、默认值、城市中心点、北京经度或码位估算补齐。

## 目录结构

```text
src/
  main.js          # 入口，挂载 Vue 应用
  App.vue          # 根组件，导航壳
  router.js        # vue-router 路由表（起名/工作台/对比/收藏）
  style.css        # 响应式界面样式（含暗色模式 + CSS 设计 Token）

  views/           # 路由级页面
    HomeView.vue       # 起名（表单 + 实时预览排盘）
    WorkshopView.vue   # 候选名工作台（排序/筛选）
    CompareView.vue    # 原名 vs 推荐名对比
    FavoritesView.vue  # 收藏与最近记录

  components/      # 可复用展示组件
    AnalysisPanel.vue / AnalysisStrip.vue / AssessmentPanel.vue  # 八字分析展示
    BaziChart.vue        # 四柱命盘图
    FortunePanel.vue     # 大运流年
    ZodiacAdvice.vue      # 生肖宜忌
    NameCard.vue          # 候选名卡片（含用神命中 chips）
    WugePanel.vue          # 五格三才
    StrategyStrip.vue      # 命名策略条
    CompareResult.vue / CompareNameResult.vue  # 对比结果
    FinalAdviceColumn.vue # 最终建议单
    ElementBars.vue       # 五行能量条

  composables/
    useWorkshopFilter.js  # 工作台排序/筛选组合式函数

  store/
    useAppStore.js        # 全局响应式状态（画像、收藏、筛选条件等）

  lib/             # 无领域知识的纯工具函数
    format.js          # 农历日期格式化
    labels.js          # 展示文案映射
    export.js           # 对比结果导出
    html.js              # HTML 片段生成
    radar-svg.js          # 雷达图 SVG 渲染

  infrastructure/  # 浏览器与外部 I/O 适配器
    browser-storage.js  # localStorage/JSON 读写与失败降级

  domain/          # 领域逻辑（八字、评分、起名，均为纯函数）
    bazi/               # 排盘子模块
      pillars.js            # 四柱、真太阳时、藏干
      pattern.js             # 格局判定与成败评价
      yongji.js               # 用神/喜神/忌神推导
      energy.js                # 五行能量图（含合化修正）
      fortune.js                # 大运流年
      shensha-core.js            # 神煞、冲刑害合、十二长生
      index.js                    # calcBaziAnalysis 编排入口
    scoring/            # 评分子模块
      core.js               # 评分结果编排
      components.js         # 评分组件
      assessment.js          # 病药诊断、用神命中摘要
      phonetic.js             # 音律评分
      index.js                  # 评分入口
    generation.js       # 起名模块兼容 facade
    generation/
      characters.js       # 字符/姓氏
      candidates.js       # 候选与排序
      comparison.js       # 对比与目标名解析
    compare-engine.js   # 对比偏好加权引擎
    wuge.js / wuge-data.js  # 五格三才计算 + 81数理/125三才配置表
    hexagram.js          # 六十四卦卦象
    zodiac.js             # 生肖喜忌
    glyph.js               # 字形分析
    strokes.js              # legacy 笔画映射（Q-01 阻塞）
    profile.js               # 用户输入规范化
    places.js                  # legacy 省市区划与经度表（Q-02 阻塞）
    storage.js                  # 默认状态、清洗及收藏/最近记录规则
    constants.js                 # 共享常量和查找表
    data.js                       # legacy 字库与姓氏数据（Q-01 阻塞）

  application/     # 应用层编排
    naming-workflow.js  # 一次性创建画像分析并编排生成/对比

  engine.js        # UI 与测试使用的应用 facade
  data.js / wuge.js / glyph.js / zodiac.js / hexagram.js / storage.js
                    # 旧测试兼容转发壳

scripts/
  rebuild-data.cjs      # legacy 审计证据；输入和输出链不可重放
  rebuild-strokes.cjs   # legacy 审计证据；不可作为数据构建流程
  build-places.cjs      # legacy 审计证据；未锁定行政区或 WGS84 输入
  curated-meanings.json # 未被当前脚本引用的 legacy 手工字义工件；来源和许可证未闭合

tests/  # 研究门禁与 legacy 应用回归；完整列表以 npm test 为准
  research-artifacts.test.js    # 研究产物、来源与退出门槛契约
  research-evidence.test.js     # Evidence Gate 解析器、bundle 与对抗性测试

  # 以下为 legacy 应用测试示例
  engine.test.js              # 引擎核心测试 (19项)
  bazi-internals.test.js      # 排盘内部单元测试 (11项)
  domain-improvements.test.js # 领域逻辑改进测试 (11项)
  compare-engine.test.js      # 对比引擎测试 (11项)
  wuge.test.js                # 五格三才测试 (9项)
  generation-helpers.test.js  # 起名生成辅助测试 (9项)
  scoring.test.js             # 评分测试 (8项)
  shensha.test.js             # 神煞/用神/格局测试 (8项)
  yongji-advanced.test.js     # 用神进阶测试 (8项)
  glyph.test.js                # 字形分析测试 (7项)
  zodiac.test.js               # 生肖喜忌测试 (7项)
  true-solar-time.test.js      # 真太阳时测试 (7项)
  bug-fixes.test.js             # 历史 bug 回归测试 (7项)
  hexagram.test.js               # 六十四卦测试 (5项)
  generation-pipeline.test.js     # 起名管道测试 (5项)
  storage.test.js                  # 持久化测试 (3项)
  strategy.test.js                  # 策略测试 (3项)
  e2e/
    naming-workflow.spec.js           # 命名工作台流程 (1项)
    compare-export.spec.js            # 对比与导出流程 (2项)
    accessibility.spec.js             # 跳转链接无障碍 (1项)
    lunar-input.spec.js               # 农历输入边界 (2项，共 6 个 E2E 场景)
```

## 技术栈

- Vue 3.5（Composition API + `<script setup>`）+ vue-router
- Vite 8 + Rolldown
- Vitest 4（单元测试）
- Playwright 1.60（E2E测试）
- lunar-javascript 1.7.7（农历计算）
- cnchar 系列（仅由保留的 legacy 审计脚本引用，非受支持的数据构建流程）
- 原生 Web Speech API（TTS朗读）
