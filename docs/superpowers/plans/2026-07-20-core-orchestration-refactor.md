# 核心编排重构 实现计划

> **历史计划：** 本文记录 2026-07-20 的 legacy 工程改造计划；复选框不是当前任务状态，也不授权新研究测试版采用 legacy 算法或数据。当前重建路线以 [成人姓名系统重建设计](../specs/2026-07-24-professional-adult-naming-rebuild-design.md) 为准。

> 面向 AI 代理的工作者：必需子技能：使用 superpowers:subagent-driven-development（推荐）或 superpowers:executing-plans 逐任务实现此计划。步骤使用 - [ ] 语法跟踪进度。

**目标：** 让一次起名或对比操作只创建一次画像分析上下文，同时保留现有 engine.js 调用契约与用户可见输出。

**架构：** 新增 src/application/naming-workflow.js，集中规范化、排盘和命名策略推导；domain/generation.js 改为接收已创建的上下文，仅负责候选名与比较计算。engine.js 保持 facade，App.vue 改为直接消费操作结果，避免预检后重复排盘。

**技术栈：** Vue 3、原生 ES Modules、Vitest、Vite、Playwright。

---

## 文件结构

- 创建：src/application/naming-workflow.js。创建和复用 { rawInput, input, analysis } 命名上下文，并暴露兼容入口。
- 修改：src/domain/generation.js。从“输入到结果”的混合函数改为“上下文到结果”的纯领域操作。
- 修改：src/engine.js。保留当前公开导出，改为委托编排层，并直接引用目录入口。
- 修改：src/App.vue。移除生成和对比前的重复分析调用，统一检查结果中的分析错误。
- 修改：src/domain/profile.js。限制显式经度范围，并以本地日历键驱动今日农历缓存。
- 删除：src/domain/bazi.js、src/domain/scoring.js。移除无消费者的一行内部转发壳。
- 修改：README.md。校正目录说明，区分应用 facade 与测试兼容转发文件。
- 创建：tests/naming-workflow.test.js。覆盖上下文复用、生成、对比和错误契约。
- 创建：tests/profile-boundaries.test.js。覆盖经度边界与本地日历键。

### 任务 1：建立隔离工作区与干净基线

**文件：**
- 修改：无
- 测试：现有全部测试

- [ ] **步骤 1：检测当前检出是否已是 linked worktree**

运行：

    git rev-parse --git-dir
    git rev-parse --git-common-dir
    git rev-parse --show-superproject-working-tree

预期：普通仓库检出时前两个路径表示同一个 Git 公共目录；不存在 superproject 输出。

- [ ] **步骤 2：在用户同意后建立项目本地隔离工作树**

运行：

    git check-ignore -q .worktrees
    git worktree add .worktrees/codex/core-orchestration -b codex/core-orchestration

预期：新工作树位于 .worktrees/codex/core-orchestration，分支为 codex/core-orchestration。

- [ ] **步骤 3：运行基线单元测试**

运行：

    npm test -- --reporter=dot

预期：当前 19 个测试文件、153 个测试全部通过；若基线失败，停止实现并先报告。

### 任务 2：先用测试锁定输入边界

**文件：**
- 创建：tests/profile-boundaries.test.js
- 修改：src/domain/profile.js

- [ ] **步骤 1：编写失败的边界测试**

    import { describe, expect, it } from 'vitest';
    import { getLocalCalendarKey, normalizeProfile } from '../src/domain/profile.js';

    describe('profile boundaries', () => {
      it('uses local date parts for its daily cache key', () => {
        const localMidnight = {
          getFullYear: () => 2026,
          getMonth: () => 6,
          getDate: () => 21
        };

        expect(getLocalCalendarKey(localMidnight)).toBe('2026-07-21');
      });

      it('falls back to the selected city for an out-of-range longitude', () => {
        const profile = normalizeProfile({
          birthProvince: '新疆维吾尔自治区',
          birthCity: '乌鲁木齐市',
          birthLongitude: 999
        });

        expect(profile.birthLongitude).toBe(87.6);
      });
    });

- [ ] **步骤 2：运行测试验证失败**

运行：

    npx vitest run tests/profile-boundaries.test.js --reporter=dot

预期：FAIL，提示 getLocalCalendarKey 未导出，且越界经度当前保留为 999。

- [ ] **步骤 3：实现本地日期键和经度范围检查**

在 src/domain/profile.js 中使用以下实现替换 UTC 缓存键并收紧显式经度条件：

    export function getLocalCalendarKey(date = new Date()) {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return [year, month, day].join('-');
    }

    function getTodayLunar() {
      const calDate = getLocalCalendarKey();
      if (_cacheDate !== calDate) {
        const lunar = Solar.fromDate(new Date()).getLunar();
        _cachedToday = formatLunarInput(lunar.getYear(), lunar.getMonth(), lunar.getDay());
        _cacheDate = calDate;
      }
      return _cachedToday;
    }

    const parsedLongitude = Number(input.birthLongitude);
    const hasExplicitLongitude = input.birthLongitude !== null
      && input.birthLongitude !== undefined
      && String(input.birthLongitude).trim() !== ''
      && Number.isFinite(parsedLongitude)
      && parsedLongitude >= -180
      && parsedLongitude <= 180;
    const birthLongitude = hasExplicitLongitude
      ? parsedLongitude
      : getCityLongitude(birthCity, birthProvince);

- [ ] **步骤 4：运行测试验证通过**

运行：

    npx vitest run tests/profile-boundaries.test.js tests/review-report-regressions.test.js --reporter=dot

预期：所有 profile 边界和历史经度回归断言通过。

- [ ] **步骤 5：提交输入边界改动**

    git add src/domain/profile.js tests/profile-boundaries.test.js
    git commit -m "fix(画像): 校验经度并使用本地日期缓存"

### 任务 3：抽出命名上下文并让领域生成接受上下文

**文件：**
- 创建：src/application/naming-workflow.js
- 修改：src/domain/generation.js
- 创建：tests/naming-workflow.test.js

- [ ] **步骤 1：编写失败的上下文契约测试**

    import { describe, expect, it } from 'vitest';
    import {
      compareNameFromContext,
      createNamingContext,
      generateNamesFromContext
    } from '../src/application/naming-workflow.js';

    const PROFILE = {
      surname: '李',
      gender: 'neutral',
      birthDate: '2024-05-20',
      birthHour: 9,
      count: 20
    };

    describe('naming workflow', () => {
      it('reuses one analysis object for generation and comparison', () => {
        const comparisonInput = {
          ...PROFILE,
          originalName: '李若曦',
          compareTargetNames: ['李清言']
        };
        const context = createNamingContext(comparisonInput);
        const generated = generateNamesFromContext(context);
        const compared = compareNameFromContext(context);

        expect(generated.analysis).toBe(context.analysis);
        expect(compared.analysis).toBe(context.analysis);
        expect(generated.names).toHaveLength(20);
        expect(compared.alternatives.length).toBeGreaterThan(0);
      });

      it('preserves the existing invalid-analysis result shapes', () => {
        const context = createNamingContext({ ...PROFILE, birthDate: '1899-12-01' });

        expect(generateNamesFromContext(context)).toEqual({
          analysis: context.analysis,
          names: []
        });
        expect(compareNameFromContext(context, PROFILE).verdict).toContain('排盘失败');
      });
    });

- [ ] **步骤 2：运行测试验证失败**

运行：

    npx vitest run tests/naming-workflow.test.js --reporter=dot

预期：FAIL，提示 src/application/naming-workflow.js 不存在。

- [ ] **步骤 3：创建应用编排模块**

在 src/application/naming-workflow.js 写入：

    import { calcBaziAnalysis } from '../domain/bazi/index.js';
    import { deriveNamingStrategy } from '../domain/strategy.js';
    import {
      compareNameForAnalysis,
      generateNamesForAnalysis
    } from '../domain/generation.js';
    import { normalizeProfile } from '../domain/profile.js';

    export function createNamingContext(rawInput = {}) {
      const input = normalizeProfile(rawInput);
      const analysis = { input, ...calcBaziAnalysis(input) };
      if (!analysis.error) {
        analysis.namingStrategy = deriveNamingStrategy(
          analysis.bazi?.dayStrength,
          analysis.yongJi,
          analysis.energy,
          analysis.bazi?.pillars
        );
      }
      return { rawInput, input, analysis };
    }

    export function analyzeProfile(rawInput = {}) {
      return createNamingContext(rawInput).analysis;
    }

    export function generateNamesFromContext(context) {
      return generateNamesForAnalysis(context.input, context.analysis);
    }

    export function compareNameFromContext(context, rawInput = context.rawInput) {
      return compareNameForAnalysis(context.input, context.analysis, rawInput);
    }

    export function generateNames(rawInput = {}) {
      return generateNamesFromContext(createNamingContext(rawInput));
    }

    export function compareName(rawInput = {}) {
      return compareNameFromContext(createNamingContext(rawInput), rawInput);
    }

- [ ] **步骤 4：将领域生成函数改为上下文驱动**

在 src/domain/generation.js 删除对 normalizeProfile、calcBaziAnalysis 和 deriveNamingStrategy 的导入，并使用目录评分入口。将两个公开操作替换为以下签名和前置分支；候选字、避讳、去重、排序和比较文本解析的现有函数体保持原样：

    import { scoreName, hasBadWord, buildCompareVerdict } from './scoring/index.js';

    export function generateNamesForAnalysis(input, analysis) {
      if (analysis.error) return { analysis, names: [] };

      const surname = getSurname(input.surname);
      const allChars = getCandidateChars(input);
      const [primary, secondary, tertiary] = analysis.needs;
      const priorityElements = [...new Set([
        primary,
        secondary,
        tertiary,
        ...(analysis.yongJi?.yongShen || []),
        ...(analysis.yongJi?.xiShen || [])
      ])];
      // 保留现有候选组合、评分、避讳、去重和 diversifyTopNames 流程。
    }

    export function compareNameForAnalysis(input, analysis, rawInput = {}) {
      if (analysis.error) {
        return {
          analysis,
          original: null,
          target: null,
          targets: [],
          alternatives: [],
          verdict: '排盘失败，无法对比。请检查出生日期。'
        };
      }

      // 保留现有原名、目标名和 verdict 计算；仅将备选项改为：
      const generated = generateNamesForAnalysis(
        { ...input, count: Math.max(input.count, 20) },
        analysis
      ).names;
      // 用 generated 过滤已比较名字并返回现有结构。
    }

- [ ] **步骤 5：运行上下文与生成回归测试**

运行：

    npx vitest run tests/naming-workflow.test.js tests/engine.test.js tests/generation-helpers.test.js tests/generation-pipeline.test.js --reporter=dot

预期：新上下文契约与现有生成、对比测试全部通过。

- [ ] **步骤 6：提交上下文重构**

    git add src/application/naming-workflow.js src/domain/generation.js tests/naming-workflow.test.js
    git commit -m "refactor(编排): 复用命名分析上下文"

### 任务 4：迁移 facade 与 Vue 事件处理

**文件：**
- 修改：src/engine.js
- 修改：src/App.vue
- 修改：tests/engine.test.js

- [ ] **步骤 1：编写失败的 facade 断言**

在 tests/engine.test.js 增加：

    it('keeps facade generation results compatible with the workflow', async () => {
      const { generateNames: generateFromWorkflow } = await import('../src/application/naming-workflow.js');
      const input = {
        surname: '李',
        birthDate: '2024-05-20',
        birthHour: 9,
        count: 20
      };

      expect(generateNames(input).names.map((item) => item.fullName))
        .toEqual(generateFromWorkflow(input).names.map((item) => item.fullName));
    });

- [ ] **步骤 2：运行测试验证失败**

运行：

    npx vitest run tests/engine.test.js --reporter=dot

预期：FAIL，工作流导入不存在或 facade 仍导出旧实现。

- [ ] **步骤 3：将 facade 委托给应用编排层**

在 src/engine.js 使用以下导出替换直接生成/比较导出与本地 analyzeProfile 实现：

    export { normalizeProfile } from './domain/profile.js';
    export { calcBaziAnalysis, calcPillars } from './domain/bazi/index.js';
    export {
      calcWuge,
      calcSancai,
      evaluateSancai,
      numberElement,
      countLuckyWuge,
      getNumberMeaning,
      getSancaiConfig
    } from './domain/wuge.js';
    export { scoreName, hasBadWord, buildVerdict, buildCompareVerdict } from './domain/scoring/index.js';
    export { getSurname, findOrCreateChar, kangxiStrokes, estimateStrokesRaw } from './domain/generation.js';
    export { analyzeProfile, compareName, generateNames } from './application/naming-workflow.js';
    export { getZodiacNamingAdvice, checkZodiacChar } from './domain/zodiac.js';

- [ ] **步骤 4：移除 App 中生成和对比前的重复分析**

在 src/App.vue 使用单一检查函数，并在生成、改数量、对比和载入最近记录路径中先调用相应操作再检查结果：

    function assertSuccessfulAnalysis(analysis) {
      if (analysis?.error) throw new RangeError(analysis.error);
      return analysis;
    }

    function validateAndGenerate(profile) {
      const result = generateNames(profile);
      assertSuccessfulAnalysis(result.analysis);
      return result;
    }

    function onCompareSubmit({ profile, manualCompareNames, comparePreference, compareSecondaryPreference, comparePreferenceMix }) {
      try {
        const selectedNames = state.selectedNames.length
          ? state.selectedNames
          : state.selectedName
            ? [state.selectedName]
            : [];
        const result = compareName({
          ...profile,
          compareTargetNames: [...selectedNames.map((name) => name.fullName), manualCompareNames]
        });
        assertSuccessfulAnalysis(result.analysis);
        // 保留现有 patch 字段和值，只使用 result.analysis 和 result。
      } catch (e) {
        patch({ toast: e instanceof Error ? e.message : '出生日期无效，请重新选择。' });
      }
    }

onQuickCompare 仍可调用 analyzeProfile，因为该路径只验证画像后跳转、不会立即生成或对比。

- [ ] **步骤 5：运行 facade、生成与应用构建验证**

运行：

    npx vitest run tests/engine.test.js tests/naming-workflow.test.js tests/generation-helpers.test.js --reporter=dot
    npm run build

预期：测试通过，Vite 生产构建无导入或模板错误。

- [ ] **步骤 6：提交 UI 与 facade 迁移**

    git add src/engine.js src/App.vue tests/engine.test.js
    git commit -m "refactor(界面): 统一命名操作错误处理"

### 任务 5：删除内部转发壳、校正文档并完整验证

**文件：**
- 删除：src/domain/bazi.js
- 删除：src/domain/scoring.js
- 修改：README.md
- 测试：全部单元与 E2E 测试

- [ ] **步骤 1：确认不存在内部转发壳消费者**

运行：

    rg -n "domain/(bazi|scoring)\.js" src tests

预期：没有输出；所有内部调用已改为目录 index.js。

- [ ] **步骤 2：删除内部壳并校正目录说明**

删除两个仅包含 re-export 的文件。在 README 的 src 目录块中新增：

    application/
      naming-workflow.js # 一次性创建画像分析并编排生成/对比

    engine.js            # UI 与测试使用的应用 facade
    data.js / wuge.js / glyph.js / zodiac.js / hexagram.js / storage.js
                         # 保留给旧测试的根级转发壳

并移除对不存在的 src/bazi.js 与 src/scoring.js 的描述。

- [ ] **步骤 3：运行导入和文档关联测试**

运行：

    npx vitest run tests/engine.test.js tests/review-report-regressions.test.js --reporter=dot
    npm run build

预期：所有入口可解析，构建成功。

- [ ] **步骤 4：提交入口清理**

    git add README.md src/domain/bazi.js src/domain/scoring.js
    git commit -m "refactor(领域): 清理内部转发入口"

- [ ] **步骤 5：检查变更格式与工作树状态**

运行：

    git diff --check main...HEAD
    git status --short

预期：无空白错误；除本轮预期变更外没有未提交文件。

- [ ] **步骤 6：运行完整单元测试和生产构建**

运行：

    npm test -- --reporter=dot
    npm run build

预期：所有单元测试通过，生产构建完成。

- [ ] **步骤 7：构建后运行 E2E 测试**

运行：

    npm run test:e2e

预期：Playwright 使用刚构建的 dist 启动预览服务，全部 E2E 测试通过。

- [ ] **步骤 8：进行规格合规与代码质量两阶段审查**

审查要点：

    1. 生成和对比的公开返回对象字段与现有测试保持兼容。
    2. 同一上下文的 analysis 对象被生成、对比和备选项复用。
    3. App 不再在生成或对比前额外调用 analyzeProfile。
    4. 领域计算、评分规则和候选字筛选行为没有被改变。
    5. 不存在对已删除内部转发壳的导入。
