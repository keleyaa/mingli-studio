# 明理起名工作台

本地运行的中文起名工作台，涵盖八字排盘、用神推导、多重命名策略、原名对比、收藏和最近推演记录。

## 开发命令

```bash
npm install
npm run dev          # 开发服务器 (localhost:5173)
npm test             # 单元测试 (vitest, 69项)
npm run build        # 生产构建
npm run test:e2e     # E2E 测试 (playwright)
npm run build-data   # 从康熙CSV重建字库和笔画数据
npm run build:full   # 重建数据 + 生产构建
```

## 核心功能

### 八字排盘
- 四柱命盘（年/月/日/时），含天干地支、十神、纳音、空亡、藏干
- 真太阳时校正（均时差公式，按经度调整）
- 节气换年换月，节令边界展示
- 日主旺衰判断（得令/得地/得生）
- 格局判定：8种正格 + 建禄/月刃 + 5种专旺格 + 5种从格 + 化气格
- 用神/喜神/忌神推导（含《穷通宝鉴》调候）
- 20种神煞（天乙贵人、文昌、禄神、羊刃、桃花、驿马、天德、月德、华盖等）
- 地支冲刑害合分析 + 十二长生运
- 大运流年（6步大运 + 10年流年详批）

### 起名生成
- 四种起名策略：补益 / 克泄 / 调候 / 通关，根据日主强弱自动选择
- 支持双字名和三字名
- 字辈字固定（辈分字）
- 避讳检查（祖先名同字/同音过滤）
- 十神契合度评分（名字五行与日主十神关系 × 格局匹配）
- 六维评分：五行(28%) / 音律(14%) / 数理(28%) / 寓意(12%) / 字形(8%) / 三才(10%)

### 专业分析维度
- 五格三才：81数理详解 + 125种三才配置吉凶表
- 音律分析：声调变化、双声叠韵、平仄、五音(宫商角徵羽)、近音词库
- 字形分析：结构互补评分、笔画繁度、部首分类
- 卦象：六十四卦（总格 mod 64），含彖辞和吉凶
- 生肖喜忌：12生肖宜用/忌用偏旁部首
- 大运加权：名字五行与当前+未来2步大运(30年)的契合度
- TTS朗读：Web Speech API 中文语音朗读名字

### 用户体验
- 暗色模式（prefers-color-scheme: dark 自动切换）
- 移动端响应式布局
- 对比雷达图（原名 vs 推荐名 五维SVG）
- 打印专业报告（浏览器另存为PDF）
- 名字朗读（🔊按钮）
- 键盘导航 + 跳过导航链接
- WCAG AA 色彩对比度

## 数据源

- **康熙笔画**：breezyreeds/kangxi-strokecount (MIT License) — 63,696字
- **五行分类**：康熙字典214部首五行正统分类
- **部首/结构**：cnchar-radical + Unicode Unihan kRSUnicode 双重覆盖
- **字库规模**：9,074字（含379字手工精选 + 8,695字康熙部首智能释义）
- **笔画校正**：简体→传统转换 + 手动修正（含15个NO_TRAD白名单 + 王=5等手动覆盖）

## 目录结构

```text
src/
  app.js         # 页面渲染和交互 (2,700行)
  engine.js      # 公共API桶文件
  compare-engine.js # 对比偏好加权引擎
  constants.js   # 共享常量和查找表
  profile.js     # 用户输入规范化
  bazi.js        # 八字排盘、格局、用神 (600行)
  shensha.js     # 神煞、冲刑害合、十二长生
  strategy.js    # 多策略命名框架
  generation.js  # 起名生成、对比管道
  scoring.js     # 评分引擎 (六维+用神+十神+大运)
  wuge.js        # 五格三才计算
  wuge-data.js   # 81数理详解 + 125三才配置表
  hexagram.js    # 六十四卦卦象
  zodiac.js      # 生肖喜忌
  glyph.js       # 字形分析
  data.js        # 字库(9074字)、姓氏(129个)、五行基础数据
  strokes.js     # 康熙笔画映射
  places.js      # 中国省市区划数据
  storage.js     # localStorage持久化
  style.css      # 响应式界面样式 (含暗色模式)
  main.js        # 入口
scripts/
  rebuild-data.cjs      # 从康熙CSV重建data.js
  rebuild-strokes.cjs   # 从康熙CSV重建strokes.js
  fix-strokes.cjs       # 笔画校正工具
  enrich-v2.cjs         # 字库语义增强工具
  curated-meanings.json # 手工精选字义字典
tests/
  engine.test.js     # 引擎核心测试 (19项)
  wuge.test.js       # 五格三才测试 (9项)
  scoring.test.js    # 评分测试 (8项)
  shensha.test.js    # 神煞/用神/格局测试 (8项)
  glyph.test.js      # 字形分析测试 (7项)
  zodiac.test.js     # 生肖喜忌测试 (7项)
  hexagram.test.js   # 六十四卦测试 (5项)
  strategy.test.js   # 策略测试 (3项)
  storage.test.js    # 持久化测试 (3项)
  e2e/app.spec.js    # E2E测试 (3项)
```

## 技术栈

- Vite 8 + Rolldown
- Vitest 4（69项单元测试）
- Playwright 1.60（E2E测试）
- lunar-javascript 1.7.7（农历计算）
- cnchar 系列（构建时数据生成）
- 原生 Web Speech API（TTS朗读）
