# 明理起名工作台

本地运行的中文起名工作台，涵盖八字排盘、用神推导、多重命名策略、原名对比、收藏和最近推演记录。基于 Vue 3 构建的单页应用。

## 专业重建中

面向成人正式中文姓名与改名辅助的研究测试版正在依据 [设计规格](docs/superpowers/specs/2026-07-24-professional-adult-naming-rebuild-design.md) 重建；请参阅 [研究目录](docs/research/README.md)、[研究基线退出报告](docs/research/baseline-exit-report.md) 与 [证据闭合索引门禁](docs/research/evidence/2026-07-25-evidence-closure-index.gate.md)。

当前机器权威状态以闭合索引门禁为准：Q-01 至 Q-04 仍为 `blocked`，生产输入、候选生成和计算核心 Alpha 均为 `denied`。研究说明和退出报告只能帮助人工审查，不能解除这些限制。

下方功能和数据说明仅描述 legacy 参考应用，不是新研究测试版，未按新证据门槛确认。它不宣称专家认证、准确预测或科学预测，也不把 legacy 算法或数据作为新研究基线背书。

### 当前运行时输入边界（legacy）

- 复姓和未收录姓氏会被拒绝，不会截断、改写或替换为默认姓氏。
- 出生时刻为 `unknown` 时进入部分结果：标准时只显示全天计算结果一致的年、月、日柱；真太阳时时不显示确定柱；时柱、候选生成和姓名对比均不可用。
- 真太阳时必须提供显式、有效的经度；标准时不会虚构地点经度。
- 未收录字符不会进入评分、收藏或导出；历史估算结果同样会被拒绝。

这些运行时保护不改变上方的 `blocked`／`denied` 门禁，也不构成历法、地理数据、传统规则或计算核心 Alpha 的验证。

## 开发命令

```bash
npm install
npm run dev          # 开发服务器 (localhost:5173)
npm test             # 运行 Vitest 单元测试
npm run test:evidence # 校验证据门禁
npm run build        # 生产构建
npm run test:e2e     # E2E 测试 (playwright)
npm run build-data   # 从康熙CSV重建字库和笔画数据
npm run build:full   # 重建数据 + 生产构建
```

## 核心功能

### 八字排盘

- 四柱命盘（年/月/日/时），含天干地支、十神、纳音、空亡、藏干（主气/中气/余气加权）
- 真太阳时校正（均时差公式，按经度调整，分钟级精度）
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

## 数据源

- **康熙笔画**：breezyreeds/kangxi-strokecount (MIT License) — 63,696字
- **五行分类**：康熙字典214部首五行正统分类 + 通用规范汉字表国标五行
- **释义**：mapull 汉语大辞典（21,041字专业释义，含《说文》《楚辞》《左传》《史记》等典籍原文引用）
- **部首/结构**：cnchar-radical + Unicode Unihan kRSUnicode 双重覆盖
- **字库规模**：8,847字（manual 172 精选 + enriched 6,378 专业释义 + radical 1,031 + kangxi 1,266）
- **笔画校正**：简体→传统转换 + 手动修正（含15个NO_TRAD白名单 + 王=5等手动覆盖）
- **地理数据**：中国省市经度表，用于真太阳时校正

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
    strokes.js              # 康熙笔画映射
    profile.js               # 用户输入规范化
    places.js                  # 中国省市区划 + 经度数据
    storage.js                  # 默认状态、清洗及收藏/最近记录规则
    constants.js                 # 共享常量和查找表
    data.js                       # 字库(8,847字)、姓氏、五行基础数据

  application/     # 应用层编排
    naming-workflow.js  # 一次性创建画像分析并编排生成/对比

  engine.js        # UI 与测试使用的应用 facade
  data.js / wuge.js / glyph.js / zodiac.js / hexagram.js / storage.js
                    # 旧测试兼容转发壳

scripts/
  rebuild-data.cjs      # 从康熙CSV重建 domain/data.js
  rebuild-strokes.cjs   # 从康熙CSV重建 domain/strokes.js
  build-places.cjs      # 生成省市经度表（真太阳时用）
  curated-meanings.json # 手工精选字义字典（数据构建输入）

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
- cnchar 系列（构建时数据生成）
- 原生 Web Speech API（TTS朗读）
