# 明理起名工作台 — 代码审查闭环流程 v2.0

> **核心理念**: 每次变更都必须经过完整的五道质量门，所有门禁绿灯后才可合并/发布。
> **最后审查**: 2026-05-15 (第二轮深度审查)

---

## 🔄 闭环流程图

```
┌─────────────────────────────────────────────────────────┐
│                    代码变更 (PR/Commit)                    │
└─────────────────────┬───────────────────────────────────┘
                      ▼
          ╔═══════════════════════╗
          ║  门禁 ① 静态检查       ║
          ║  lint + 依赖审计       ║
          ╚═══════╤═══════════════╝
                  │ 通过
                  ▼
          ╔═══════════════════════╗
          ║  门禁 ② 单元测试       ║
          ║  vitest run (41项)    ║
          ╚═══════╤═══════════════╝
                  │ 全部通过
                  ▼
          ╔═══════════════════════╗
          ║  门禁 ③ 构建验证       ║
          ║  vite build           ║
          ╚═══════╤═══════════════╝
                  │ 无错误
                  ▼
          ╔═══════════════════════╗
          ║  门禁 ④ E2E 测试       ║
          ║  playwright test      ║
          ╚═══════╤═══════════════╝
                  │ 通过
                  ▼
          ╔═══════════════════════╗
          ║  门禁 ⑤ 人工复核       ║
          ║  代码审查清单          ║
          ╚═══════════════════════╝
                  │ 签字
                  ▼
             ✅ 合并/发布
```

---

## 门禁 ① — 静态检查

```bash
# 检查是否有未提交的变更
git status --porcelain

# 确认依赖无已知漏洞
npm audit --audit-level=moderate

# 检查数据文件一致性 (如果修改了 data.js 或 strokes.js)
node scripts/rebuild-data.cjs && node scripts/rebuild-strokes.cjs
```

**放行条件**:
- [ ] `git status` 显式确认变更范围
- [ ] `npm audit` 无 moderate 及以上级别漏洞
- [ ] 数据重建脚本无报错

---

## 门禁 ② — 单元测试 (41项)

```bash
npm test
```

**测试覆盖矩阵** (5个测试文件, 41个用例):

| 文件 | 用例数 | 覆盖模块 | 关键断言 |
|------|--------|---------|---------|
| `engine.test.js` | 19 | profile → bazi → generation → compare 全链路 | 确定性、去重、评分区间、八字完整 |
| `scoring.test.js` | 8 | 81数理吉凶 + 三才125配置 | 典型吉数/凶数、模运算、三才评分 |
| `shensha.test.js` | 8 | 20种神煞 + 冲刑害合 + 十二长生 | 结构化返回、多样性、元素有效性 |
| `strategy.test.js` | 3 | 4种起名策略 + 用神/大运加权 | 策略信息完整性、季节差异 |
| `storage.test.js` | 3 | localStorage持久化 | 读写一致性、去重、时制区分 |

**放行条件**:
- [ ] 全部 41 项测试通过 (绿色)
- [ ] 无 console.error 出现在测试输出
- [ ] `Math.max(...scores) - Math.min(...scores) >= 15` (评分区分度)
- [ ] `new Set(scores).size >= 10` (分数多样性)
- [ ] 复姓三字名数量 > 0 (三字名分支覆盖)

---

## 门禁 ③ — 生产构建验证

```bash
npm run build
```

**验证清单**:
- [ ] `dist/` 目录生成，包含 `index.html` + JS/CSS 资源
- [ ] 无构建错误或警告 (chunk size 警告可忽略，data.js 1MB 为正常)
- [ ] `dist/index.html` 包含正确的 `<script type="module" src="...">` 引用
- [ ] CSS 打包正常 (`dist/assets/index-*.css`)

---

## 门禁 ④ — E2E 测试

```bash
npm run test:e2e
```

**验证场景** (`tests/e2e/app.spec.js`):
- [ ] 页面加载无 JS 错误 (pageerror 监听)
- [ ] 八字排盘面板显示四柱/纳音/十神/节气
- [ ] 大运流年面板渲染正常
- [ ] 起名工作台生成 20 个候选
- [ ] 筛选/排序/档位切换正常
- [ ] 名字卡片 data-name 属性有效
- [ ] 对比功能完整

---

## 门禁 ⑤ — 代码审查清单

### A. 核心引擎 (`src/bazi.js`, `src/shensha.js`)

- [ ] `calcPillars` 四柱计算正确: 年柱立春换年、月柱节气换月
- [ ] `calcTrueSolarHour` 均时差公式入参正确 (dayOfYear, B弧度, eot分钟)
- [ ] `calcTenGod` 十神逻辑: 同我→比劫, 我生→食伤, 生我→印星, 我克→财星, 克我→官杀
- [ ] `determinePattern` 格局判定优先级: 建禄/月刃 > 月支主气十神 > 特殊格局
- [ ] 20种神煞 (`calcShenSha` + `calcExtendedShenSha`) 查表正确
- [ ] 冲刑害合 (`calcBranchInteractions`) 六冲/六合/三刑/六害双向匹配
- [ ] 十二长生 (`calcTwelveStages`) 日干在各柱地支的十二运
- [ ] `deriveYongJi` 用神推导: 身旺→克泄耗, 身弱→生扶
- [ ] `deriveClimateNeeds` 调候: `DIAO_HOU_FLAT` 键格式 `{日干}-{月支}`

### B. 起名引擎 (`src/generation.js`, `src/strategy.js`)

- [ ] 字辈字固定 (`generationChar`) 逻辑: fixed char + 优先五行匹配
- [ ] 避讳检查: 同字 + 同音 (pinyin) 过滤
- [ ] 三字名生成仅对复姓展开 (单姓跳过)
- [ ] `diversifyTopNames` 三轮去重: 首字/次字/五行模式限制
- [ ] `selectTopCandidates` 精英池 + 多样性采样 (步长采样)
- [ ] 四种策略推导 (`deriveNamingStrategy`): 补益/克泄/调候/通关
- [ ] 通关策略仅当最强元素克最弱元素时触发

### C. 评分引擎 (`src/scoring.js`)

- [ ] 六维权重总和 = 100%: 五行28% + 音律14% + 数理28% + 寓意12% + 字形8% + 三才10%
- [ ] `scoreElement` 补益评分: 主要+24, 次要+16, 再次+8, 生主要+4
- [ ] `scoreWuge` 五格吉数: 基础24 + lucky×11
- [ ] `scorePhonetic` 声调多样性: 不同调+18, 平仄相间+8
- [ ] 用神命中+6, 喜神+4, 忌神-14
- [ ] 十神契合度 per 格局 favorable tenGods (+8 per hit)
- [ ] 大运加权: current+next 2大运 (30年窗口), 生出+5, 生入+4
- [ ] 置信度扣分: estimated char × 14
- [ ] 加成衰减: `bonusFactor = max(0.4, 1 - baseScore/150)`

### D. 五格三才 (`src/wuge.js`, `src/wuge-data.js`)

- [ ] 天格 = 姓+1 (单姓)
- [ ] 人格 = 姓 + 名1
- [ ] 地格: 单名=名1+1, 双名=名1+名2, 三名=名1+名2+名3
- [ ] 外格: 单名=1, 双名=名2+1, 三名=名3+1
- [ ] 总格 = 姓 + 名1 + 名2 (+名3)
- [ ] `numberElement` 个位数映射: 1,2→木, 3,4→火, 5,6→土, 7,8→金, 9,0→水
- [ ] 81数理 `getNumberMeaning(n)` 模81运算 (`(n-1)%81+1`)
- [ ] 125种三才配置表完整性

### E. 数据层 (`src/data.js`, `src/strokes.js`, `src/places.js`)

- [ ] CHARACTERS 数组 > 9000条, 每条含 char/strokes/element/tone/gender/tags/meaning/radical/structure
- [ ] SURNAMES 129个, element 与 CHARACTERS 中同字 element 一致
- [ ] BAD_WORDS 过滤列表完整 (传统凶字/器官/器物/动物等)
- [ ] strokes.js 8998条, 手动覆盖 (王=5等) 正确
- [ ] `estimateStrokesRaw` 32桶预计算, Unicode范围 0x4E00-0x9FFF
- [ ] `getCityLongitude` 三级回退: city → province → 116.4 (北京)

### F. 前端 (`src/app.js`, `src/style.css`)

- [ ] 暗色模式 `prefers-color-scheme: dark` 自动切换
- [ ] 跳过导航链接 `.skip-link` 存在且功能正常
- [ ] 键盘导航: Tab/Enter 可操作所有交互元素
- [ ] WCAG AA 色彩对比度: 正文 4.5:1, 大文本 3:1
- [ ] 移动端响应式 (@media 断点)
- [ ] toast 消息自动消失 (2400ms)
- [ ] 打印样式 (`@media print`)
- [ ] 拼音朗读按钮 (Web Speech API)

### G. 存储 (`src/storage.js`)

- [ ] `loadState` 缺失 key → 返回默认值
- [ ] JSON 解析失败 → 降级到默认值 (不抛异常)
- [ ] `setItem` 失败 → 静默降级
- [ ] `upsertRecent` 去重 key: 姓氏|日期|时辰|时制|城市|性别|风格|字辈
- [ ] recent 最大保留 6 条
- [ ] 真太阳时/标准时 视为不同记录

---

## 🚨 问题清单 (累计)

### 第一轮审查 (已修复)
| # | 严重度 | 位置 | 描述 | 状态 |
|---|--------|------|------|------|
| 1 | 低 | README.md | 测试数量标注 40→41 (实际41项) | ✅ 已修复 |
| 2 | 低 | README.md | engine.test.js 标注 18→19 项 | ✅ 已修复 |
| 3 | 中 | `scoring.js:getFinal` | y/w 声母处理后未剥离首字符，导致韵母提取偏差 | ✅ 已修复 (已重写getFinal) |

### 第二轮深度审查 (2026-05-15)
| # | 严重度 | 位置 | 描述 | 状态 |
|---|--------|------|------|------|
| 4 | 低 | `app.js:1624` | `BRANCH_ELEMENT_MAP` 与 `constants.js:BRANCH_ELEMENTS` 重复定义，违反 DRY | ⚠ 建议修复 |
| 5 | 低 | `app.js:1633` | `ELEMENT_CYCLE_MAP` / `ELEMENT_RESTRAINT_MAP` 与 `constants.js` 中 `ELEMENT_CYCLE` / `ELEMENT_RESTRAINT` 重复 | ⚠ 建议修复 |
| 6 | 低 | `scoring.js:getFinal` | 不处理 `v→ü` 映射 (部分输入法用 v 替代 ü)，如 "nv" → 韵母提取为 "v" 而非 "ü" | ⚠ 低优先 |
| 7 | 建议 | `generation.js:78` | `estimateElement(strokes)` 使用 `positiveMod(strokes, 5)` 推算五行，对未收录字准确度有限 | ℹ 设计如此 |
| 8 | 建议 | `app.js` | 2700行单文件，按路由/功能拆分为 home/workshop/compare/favorites 模块 | ⚠ 后续重构 |
| 9 | 建议 | 全局 | 缺少 `.github/workflows/ci.yml` 自动化 CI，无法在 PR 阶段自动运行门禁②③ | ⚠ 建议新增 |
| 10 | 信息 | E2E | `app.spec.js` 偶发下载超时 (30s)，疑似 `page.waitForEvent('download')` 在 CI 环境下不稳定 | ⚠ 需观察 |
| 11 | 信息 | `scoring.js:34` | `baseScore` 公式 `50 + (coreWeighted - 70) * 1.6` 中 `coreWeighted` 范围约 18-100，`baseScore` clamp 到 30-88，评分尺度可进一步校准 | ℹ 设计审查 |
| 12 | 信息 | `bazi.js:detectSpecialPattern` | `STEM_COMBINE` / `STEM_COMBINE_ELEM` 局部重复定义，与 `shensha.js` 中同名变量冲突风险 (模块作用域隔离，实际安全) | ℹ 无运行时风险 |

### 架构层面观察

| 项目 | 评价 |
|------|------|
| 八字排盘引擎 | ✅ 逻辑完整：四柱/十神/纳音/空亡/藏干/节气/大运/流年 全链路覆盖 |
| 用神推导 | ✅ 身旺/身弱分支 + 调候(穷通宝鉴) + 格局联动 |
| 起名生成 | ✅ 4策略框架 + 字辈/避讳/三字名 + 去重多样化 pipeline |
| 评分引擎 | ✅ 6维加权 + 4项加成 + 置信度扣分 + 衰减因子 |
| 五格三才 | ✅ 81数理 + 125三才配置 + 模81运算 |
| 神煞系统 | ✅ 20种神煞(基础6+扩展14) + 冲刑害合 + 十二长生 |
| 音律分析 | ✅ 声调/平仄/双声叠韵/五音/近音词检测 (getFinal已重写修正) |
| 前端渲染 | ✅ SPA路由 + 暗色模式 + WCAG AA + 移动响应式 |
| 存储层 | ✅ localStorage + 默认降级 + 去重逻辑 |
| 测试覆盖 | ✅ 41项单元测试 (引擎19+评分8+神煞8+策略3+存储3) |
| 构建产出 | ✅ vite build 成功，chunk 拆分合理 (lunar/data/strokes 独立) |

---

## 📋 快速检查命令

```bash
# 一键全量验证 (本地开发)
npm test && npm run build && echo "✅ 门禁 ②③ 通过"

# 完整验证 (含 E2E)
npm test && npm run build && npm run test:e2e && echo "✅ 全部门禁通过"

# 数据重建 + 全量验证
npm run build:full && npm test && echo "✅ 数据 + 代码 全绿"
```

---

## 🔄 迭代纪律

1. **每次 commit 前**: 运行 `npm test` (门禁 ②)
2. **每次 PR 前**: 运行 `npm test && npm run build` (门禁 ②+③)
3. **每次发布前**: 运行全部五道门禁
4. **数据变更后** (`data.js`/`strokes.js` 修改): 运行 `npm run build:full`
5. **新增命名策略/评分维度**: 同步增加对应的 unit test
6. **修改八字/神煞逻辑**: 至少用 3 个不同日期验证结果多样性
