# 首屏关键路径与异步命名运行时实现计划

> **面向 AI 代理的工作者：** 必需子技能：使用 superpowers:subagent-driven-development（推荐）或 superpowers:executing-plans 逐任务实现此计划。步骤使用复选框（`- [ ]` / `- [x]`）语法来跟踪进度。

**目标：** 将完整候选字库与命名计算移出首屏静态闭包，同时保留农历输入、300 ms 实时命局预览、同步引擎 API 和现有业务结果。

**架构：** 先把轻量元数据、姓氏目录、字符成员索引和画像结构边界从 `domain/data.js` 中拆出，再建立独立的 preview runtime 与 naming runtime。UI 通过带 document 生命周期失败锁存的异步服务加载运行时，并用 preview request id 与 explicit operation token 阻止迟到写入；Vite、产物审计脚本和真实浏览器网络测试共同锁定分块边界。

**技术栈：** Vue 3、Vite 8、Vitest 4、Playwright 1.60、Rollup `generateBundle`、Node.js `zlib`

---

## 文件职责

### 新增领域与应用模块

- `src/domain/naming-metadata.js`：轻量五行、颜色和风格标签。
- `src/domain/surnames.js`：99 个现有姓氏及成员判断。
- `src/domain/supported-character-index.js`：8,847 个现有命名字的紧凑成员索引。
- `src/domain/profile-boundaries.js`：不依赖目录数据的文本、时刻、经度和单汉字结构规则。
- `src/domain/analysis-key.js`：只投影影响命局或命局校验的画像字段。
- `src/application/preview-runtime.js`：薄包装 `calcBaziAnalysis()` 的轻量分析入口。
- `src/application/naming-runtime.js`：生成和正式对比的重型命名入口。
- `src/application/async-calculation-service.js`：动态导入、并发合并、成功缓存、错误分类、document 生命周期失败锁存和只读失败订阅。
- `src/application/preview-controller.js`：300 ms debounce、analysis key、request id 和卸载失效。
- `src/application/explicit-operation-controller.js`：全局显式动作 token、busy 和 `nextTick`/`requestAnimationFrame` 调度。

### 新增验证模块

- `tests/naming-data-boundaries.test.js`：元数据、姓氏和字符索引一致性。
- `tests/runtime-module-boundaries.test.js`：轻量静态依赖源文件边界。
- `tests/preview-runtime.test.js`：轻量分析运行时与现有同步行为一致。
- `tests/naming-runtime.test.js`：命名运行时与现有同步行为一致。
- `tests/async-calculation-service.test.js`：loader 缓存、错误分类和独立失败锁存。
- `tests/analysis-key.test.js`：key 投影与缓存复用规则。
- `tests/preview-controller.test.js`：非 key 编辑、乱序、卸载和失败锁存。
- `tests/explicit-operation-controller.test.js`：busy、可绘制帧、取消和迟到提交。
- `tests/vite-config.test.js`：跨平台分块分类与 bundle audit 输出。
- `tests/bundle-boundaries.test.js`：产物闭包辅助函数和错误报告。
- `scripts/verify-bundle-boundaries.mjs`：验证实际 `dist` 的静态闭包、动态可达性、源码归属和 gzip 预算。
- `tests/e2e/helpers/bundle.js`：从 manifest 与 audit 报告定位实际分块。
- `tests/e2e/performance-loading.spec.js`：真实网络加载时序、busy、取消及两类加载失败恢复。

### 修改现有模块

- `src/domain/data.js`：兼容 re-export 轻量元数据与姓氏，只继续持有重型命名资料。
- `src/domain/input-boundaries.js`：改用轻量姓氏和字符索引，并兼容 re-export 结构辅助函数。
- `src/domain/profile.js`、`src/domain/bazi/pillars.js`、`src/domain/bazi/energy.js`：切断对完整字库的静态路径。
- `src/domain/generation/characters.js`：姓氏改从轻量模块导入，字符资料继续来自重型数据。
- `src/App.vue`：成为六个显式计算入口、operation token、busy、失败镜像和一次性提交的唯一协调点。
- `src/views/HomeView.vue`：不在 mount 时导入分析运行时，改用异步预览控制器。
- `src/views/WorkshopView.vue`：增加本地数量草稿、busy 和 naming load-error 状态。
- `src/views/CompareView.vue`：增加 busy、load-error 与计算输入变更后的结果失效。
- `src/components/NameCard.vue`、`src/components/CompareResult.vue`：允许父视图在显式动作期间给结果操作真实 disabled 状态。
- `vite.config.js`：精确 `manualChunks`、manifest 和同制品 bundle audit。
- `package.json`、`.github/workflows/ci.yml`、`playwright.config.js`、`tests/release-gates.test.js`：固定 build、bundle、E2E 和上传顺序。
- `README.md`：同步 `verify:bundle` 和 `test:e2e` 语义。

## 任务 1：拆分轻量元数据、姓氏与画像结构边界

**文件：**

- 创建：`src/domain/naming-metadata.js`
- 创建：`src/domain/surnames.js`
- 创建：`src/domain/profile-boundaries.js`
- 修改：`src/domain/data.js:1-120`
- 修改：`src/domain/profile.js:1-52`
- 修改：`src/domain/input-boundaries.js:1-45`
- 修改：`src/domain/bazi/pillars.js:1-7`
- 修改：`src/domain/bazi/energy.js:1-2`
- 修改：`src/domain/generation/characters.js:1`
- 修改：`src/App.vue:87-97`
- 修改：`src/views/HomeView.vue:92-98`
- 修改：`src/views/CompareView.vue:130-138`
- 修改：`src/components/ElementBars.vue:18-20`
- 修改：`src/lib/export.js:1`
- 修改：`src/lib/radar-svg.js:1`
- 测试：`tests/naming-data-boundaries.test.js`
- 测试：`tests/profile-boundaries.test.js`

- [x] **步骤 1：编写失败的轻量导出测试**

新增 `tests/naming-data-boundaries.test.js`，先锁定新模块、兼容导出和值引用：

```js
import { describe, expect, it } from 'vitest';
import * as metadata from '../src/domain/naming-metadata.js';
import { SURNAMES, isSupportedSurname } from '../src/domain/surnames.js';
import {
  ELEMENTS as compatibleElements,
  ELEMENT_COLORS as compatibleColors,
  STYLE_LABELS as compatibleStyles,
  SURNAMES as compatibleSurnames
} from '../src/domain/data.js';

describe('lightweight naming data boundaries', () => {
  it('preserves metadata and surname compatibility exports', () => {
    expect(Object.keys(metadata).sort()).toEqual(['ELEMENTS', 'ELEMENT_COLORS', 'STYLE_LABELS']);
    expect(compatibleElements).toBe(metadata.ELEMENTS);
    expect(compatibleColors).toBe(metadata.ELEMENT_COLORS);
    expect(compatibleStyles).toBe(metadata.STYLE_LABELS);
    expect(compatibleSurnames).toBe(SURNAMES);
    expect(SURNAMES).toHaveLength(99);
    expect(new Set(SURNAMES.map(({ text }) => text)).size).toBe(99);
    expect(isSupportedSurname('李')).toBe(true);
    expect(isSupportedSurname('欧阳')).toBe(false);
  });
});
```

- [x] **步骤 2：扩充画像结构边界测试**

在 `tests/profile-boundaries.test.js` 直接测试将要迁移的公开函数：

```js
import {
  UNKNOWN_BIRTH_HOUR,
  isKnownBirthHour,
  isSingleHanCharacter,
  isValidLongitude,
  normalizeBirthHour,
  normalizeBirthLongitude,
  normalizeText
} from '../src/domain/profile-boundaries.js';

expect(normalizeText('  李  ')).toBe('李');
expect(normalizeText(null)).toBe('');
expect(isSingleHanCharacter('李')).toBe(true);
expect(isSingleHanCharacter('欧阳')).toBe(false);
expect(normalizeBirthHour('9')).toBe(9);
expect(normalizeBirthHour('09x')).toBe(UNKNOWN_BIRTH_HOUR);
expect(isKnownBirthHour(23)).toBe(true);
expect(normalizeBirthLongitude('116.4')).toBe(116.4);
expect(normalizeBirthLongitude('116x')).toBeNull();
expect(isValidLongitude(-180)).toBe(true);
```

- [x] **步骤 3：运行聚焦测试验证 RED**

运行：

```bash
npx vitest run tests/naming-data-boundaries.test.js tests/profile-boundaries.test.js --maxWorkers=1 --reporter=dot
```

预期：FAIL，原因是三个轻量模块尚不存在。

- [x] **步骤 4：实现结构边界模块**

创建 `src/domain/profile-boundaries.js`：

```js
export const UNKNOWN_BIRTH_HOUR = 'unknown';

export function normalizeText(value) {
  return String(value ?? '').trim();
}

function strictNumber(value, pattern) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const normalized = value.trim();
  if (!pattern.test(normalized)) return null;
  const numeric = Number(normalized);
  return Number.isFinite(numeric) ? numeric : null;
}

export function isSingleHanCharacter(value) {
  const normalized = normalizeText(value);
  return [...normalized].length === 1 && /^\p{Script=Han}$/u.test(normalized);
}

export function normalizeBirthHour(value) {
  if (value === UNKNOWN_BIRTH_HOUR || value === null || value === undefined || normalizeText(value) === '') {
    return UNKNOWN_BIRTH_HOUR;
  }
  const hour = strictNumber(value, /^\d{1,2}$/);
  return Number.isInteger(hour) && hour >= 0 && hour < 24 ? hour : UNKNOWN_BIRTH_HOUR;
}

export function normalizeBirthLongitude(value) {
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) return null;
  const longitude = strictNumber(value, /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/);
  return Number.isFinite(longitude) && longitude >= -180 && longitude <= 180 ? longitude : null;
}

export function isKnownBirthHour(value) {
  return Number.isInteger(value) && value >= 0 && value < 24;
}

export function isValidLongitude(value) {
  return Number.isFinite(value) && value >= -180 && value <= 180;
}
```

- [x] **步骤 5：迁移元数据和姓氏原值**

把 `src/domain/data.js` 当前第 1-17 行原样移动到 `naming-metadata.js`。把当前第 19-120 行的 99 项 `SURNAMES` 原样移动到 `surnames.js`，并增加：

```js
const supportedSurnames = new Set(SURNAMES.map(({ text }) => text));

export function isSupportedSurname(value) {
  return supportedSurnames.has(String(value ?? '').trim());
}
```

`data.js` 顶部改为：

```js
export { ELEMENTS, ELEMENT_COLORS, STYLE_LABELS } from './naming-metadata.js';
export { SURNAMES } from './surnames.js';
```

- [x] **步骤 6：切换所有轻量调用方导入**

执行以下精确替换：

- `profile.js` 从 `naming-metadata.js` 和 `profile-boundaries.js` 导入，不再导入 `input-boundaries.js` 或 `data.js`。
- `input-boundaries.js` 从 `profile-boundaries.js` 导入并 re-export 既有结构 API，姓氏暂改从 `surnames.js` 导入。
- `pillars.js`、`energy.js`、`ElementBars.vue`、`radar-svg.js` 从 `naming-metadata.js` 导入五行数据。
- `App.vue`、`HomeView.vue`、`CompareView.vue`、`export.js` 从 `naming-metadata.js` 导入风格标签。
- `generation/characters.js` 分别从 `surnames.js` 与 `data.js` 导入姓氏和字符资料。

- [x] **步骤 7：运行聚焦回归验证 GREEN**

运行：

```bash
npx vitest run tests/naming-data-boundaries.test.js tests/profile-boundaries.test.js tests/input-safety.test.js tests/bazi-internals.test.js --maxWorkers=1 --reporter=dot
```

预期：全部通过，领域错误文案和规范化结果不变。

- [x] **步骤 8：提交轻量元数据边界**

```bash
git add src/domain/naming-metadata.js src/domain/surnames.js src/domain/profile-boundaries.js src/domain/data.js src/domain/profile.js src/domain/input-boundaries.js src/domain/bazi/pillars.js src/domain/bazi/energy.js src/domain/generation/characters.js src/App.vue src/views/HomeView.vue src/views/CompareView.vue src/components/ElementBars.vue src/lib/export.js src/lib/radar-svg.js tests/naming-data-boundaries.test.js tests/profile-boundaries.test.js
git commit -m "refactor(边界): 拆分轻量命名元数据"
```

## 任务 2：建立受支持字符索引并切断预览重依赖

**文件：**

- 创建：`src/domain/supported-character-index.js`
- 修改：`src/domain/input-boundaries.js`
- 创建：`tests/runtime-module-boundaries.test.js`
- 修改：`tests/naming-data-boundaries.test.js`

- [x] **步骤 1：先写字符集合一致性测试**

在 `tests/naming-data-boundaries.test.js` 增加：

```js
import { CHARACTERS } from '../src/domain/data.js';
import {
  SUPPORTED_CHARACTER_TEXT,
  isSupportedCharacter
} from '../src/domain/supported-character-index.js';

it('keeps the lightweight character index identical to the full data set', () => {
  const indexed = [...SUPPORTED_CHARACTER_TEXT];
  const canonical = CHARACTERS.map(({ char }) => char);
  expect(indexed).toHaveLength(8847);
  expect(new Set(indexed).size).toBe(8847);
  expect([...indexed].sort()).toEqual([...canonical].sort());
  expect(isSupportedCharacter('丹')).toBe(true);
  expect(isSupportedCharacter('𠮷')).toBe(false);
});
```

- [x] **步骤 2：先写静态源码边界测试**

新增 `tests/runtime-module-boundaries.test.js`，读取轻量路径源码并断言：

```js
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const readSource = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

describe('runtime module boundaries', () => {
  it('keeps the profile and bazi path independent from full naming data', async () => {
    const sources = await Promise.all([
      readSource('src/domain/profile.js'),
      readSource('src/domain/input-boundaries.js'),
      readSource('src/domain/bazi/pillars.js'),
      readSource('src/domain/bazi/energy.js')
    ]);
    for (const source of sources) {
      expect(source).not.toMatch(/from ['"][^'"]*data\.js['"]/);
    }
    expect(sources[0]).not.toContain('input-boundaries.js');
  });
});
```

- [x] **步骤 3：运行测试验证 RED**

```bash
npx vitest run tests/naming-data-boundaries.test.js tests/runtime-module-boundaries.test.js --maxWorkers=1 --reporter=dot
```

预期：FAIL，原因是字符索引尚不存在，`input-boundaries.js` 仍依赖完整 `CHARACTERS`。

- [x] **步骤 4：生成并写入精确的 8,847 字符索引**

先运行只读命令取得 canonical 顺序和分行文本：

```bash
node --input-type=module -e "import('./src/domain/data.js').then(({CHARACTERS}) => { const text = CHARACTERS.map(({char}) => char).join(''); const points = [...text]; for (let i = 0; i < points.length; i += 120) console.log(JSON.stringify(points.slice(i, i + 120).join('')) + ','); console.error('count=' + points.length); })"
```

预期 stderr：`count=8847`。使用命令输出的全部字符串行创建 `supported-character-index.js`；提交前文件中必须包含全部 8,847 个 code point，不得截断。模块尾部固定为：

```js
export const SUPPORTED_CHARACTER_TEXT = SUPPORTED_CHARACTER_CHUNKS.join('');
const supportedCharacters = new Set(SUPPORTED_CHARACTER_TEXT);

export function isSupportedCharacter(value) {
  return supportedCharacters.has(String(value ?? '').trim());
}
```

- [x] **步骤 5：让输入边界使用两个轻量谓词**

`input-boundaries.js` 改为：

```js
import { isSupportedSurname } from './surnames.js';
import { isSupportedCharacter } from './supported-character-index.js';
import {
  UNKNOWN_BIRTH_HOUR,
  isKnownBirthHour,
  isSingleHanCharacter,
  isValidLongitude,
  normalizeBirthHour,
  normalizeBirthLongitude,
  normalizeText
} from './profile-boundaries.js';

export {
  UNKNOWN_BIRTH_HOUR,
  isKnownBirthHour,
  isValidLongitude,
  normalizeBirthHour,
  normalizeBirthLongitude
} from './profile-boundaries.js';
```

校验分支分别调用 `isSupportedSurname(surname)` 与 `isSupportedCharacter(generationChar)`，原状态、错误 code 和中文文案保持不变。

- [x] **步骤 6：运行集合、输入与命局回归**

```bash
npx vitest run tests/naming-data-boundaries.test.js tests/runtime-module-boundaries.test.js tests/input-safety.test.js tests/bazi-internals.test.js tests/true-solar-time.test.js --maxWorkers=1 --reporter=dot
```

预期：全部通过。

- [x] **步骤 7：提交字符索引边界**

```bash
git add src/domain/supported-character-index.js src/domain/input-boundaries.js tests/naming-data-boundaries.test.js tests/runtime-module-boundaries.test.js
git commit -m "refactor(边界): 隔离命局预览数据依赖"
```

## 任务 3：建立独立 preview 与 naming runtimes

**文件：**

- 创建：`src/application/preview-runtime.js`
- 创建：`src/application/naming-runtime.js`
- 创建：`tests/preview-runtime.test.js`
- 创建：`tests/naming-runtime.test.js`
- 修改：`tests/runtime-module-boundaries.test.js`
- 修改：`tests/engine.test.js`

- [x] **步骤 1：写 preview runtime 一致性测试**

用一个完整输入和六个变体比较 `preview-runtime.analyzeProfile` 与现有同步 `naming-workflow.analyzeProfile`：未知时刻、23 点子时、真太阳时缺经度、复姓、未知姓氏和未知字辈。断言模块精确只导出 `analyzeProfile`，每个结果深度相等且不含 `namingStrategy`。

```js
const BASE_PROFILE = {
  surname: '李',
  gender: 'neutral',
  birthDate: '2024-05-20',
  birthHour: 9,
  useTrueSolarTime: true,
  birthLongitude: 116.4,
  style: 'balanced',
  generationChar: '',
  count: 20,
  originalName: '李若曦',
  ancestorNames: ''
};
```

- [x] **步骤 2：写 naming runtime 一致性测试**

断言模块只导出 `compareName` 与 `generateNames`；代表性生成和带 `compareTargetNames: ['李清言']` 的比较结果分别与 `engine.js` 同步 API 深度相等。

- [x] **步骤 3：写源码依赖边界测试**

在 `runtime-module-boundaries.test.js` 增加：

```js
const previewSource = await readSource('src/application/preview-runtime.js');
expect(previewSource).toContain('../domain/bazi/index.js');
expect(previewSource).not.toMatch(/naming-workflow|generation|scoring|domain\/data|strokes/);
```

- [x] **步骤 4：运行测试验证 RED**

```bash
npx vitest run tests/preview-runtime.test.js tests/naming-runtime.test.js tests/runtime-module-boundaries.test.js --maxWorkers=1 --reporter=dot
```

预期：FAIL，原因是两个 runtime 尚不存在。

- [x] **步骤 5：实现两个薄运行时**

`preview-runtime.js`：

```js
export { calcBaziAnalysis as analyzeProfile } from '../domain/bazi/index.js';
```

`naming-runtime.js`：

```js
export { compareName, generateNames } from './naming-workflow.js';
```

- [x] **步骤 6：锁定同步引擎公开面**

在 `tests/engine.test.js` 增加 `Object.keys(engine).sort()` 精确列表，保持当前 23 个同步导出；不得把 Promise API 加入 `engine.js`。

- [x] **步骤 7：运行 runtime 与同步回归**

```bash
npx vitest run tests/preview-runtime.test.js tests/naming-runtime.test.js tests/runtime-module-boundaries.test.js tests/engine.test.js tests/naming-workflow.test.js tests/generation-pipeline.test.js --maxWorkers=1 --reporter=dot
```

预期：全部通过。

- [x] **步骤 8：提交运行时边界**

```bash
git add src/application/preview-runtime.js src/application/naming-runtime.js tests/preview-runtime.test.js tests/naming-runtime.test.js tests/runtime-module-boundaries.test.js tests/engine.test.js
git commit -m "refactor(运行时): 拆分分析与命名入口"
```

## 任务 4：实现异步计算服务与失败锁存

**文件：**

- 创建：`src/application/async-calculation-service.js`
- 创建：`tests/async-calculation-service.test.js`

- [x] **步骤 1：先写 loader 和错误契约测试**

测试至少覆盖：同 runtime 并发导入一次、成功后复用、底层 cached importer 拒绝后清空 Promise 并允许下一次注入成功、并发 importer 拒绝时两个调用与 getter 得到同一个错误实例、analysis importer 拒绝后同 document 不再调用且 naming 仍可加载、naming importer 拒绝后 analysis 仍可加载、新 factory 代表新 document 可重试、失败订阅收到锁存快照、领域函数抛出的 `RangeError` 原样透传。

```js
const service = createAsyncCalculationService({
  importAnalysisRuntime: vi.fn(async () => ({ analyzeProfile: vi.fn(() => ({ status: 'complete' })) })),
  importNamingRuntime: vi.fn(async () => ({
    generateNames: vi.fn(() => ({ analysis: { status: 'complete' }, names: [] })),
    compareName: vi.fn(() => ({ analysis: { status: 'complete' } }))
  }))
});
```

- [x] **步骤 2：运行测试验证 RED**

```bash
npx vitest run tests/async-calculation-service.test.js --maxWorkers=1 --reporter=dot
```

预期：FAIL，服务模块尚不存在。

- [x] **步骤 3：实现 RuntimeLoadError 与 cached importer**

```js
export class RuntimeLoadError extends Error {
  constructor(runtime, cause) {
    const label = runtime === 'analysis' ? '命局分析' : '命名计算';
    super(`${label}运行时加载失败，请重新加载页面。`, { cause });
    this.name = 'RuntimeLoadError';
    this.runtime = runtime;
  }
}

export function createCachedImporter(importer) {
  let promise = null;
  return async function load() {
    if (!promise) {
      promise = Promise.resolve().then(importer).catch((error) => {
        promise = null;
        throw error;
      });
    }
    return promise;
  };
}
```

- [x] **步骤 4：实现独立 document 生命周期锁存**

`createAsyncCalculationService()` 内部保存 `{ analysis: null, naming: null }`。每个公开异步方法先检查对应锁存；只有 importer 拒绝才包装并锁存 `RuntimeLoadError`，模块导出函数抛出的领域错误直接透传。

```js
export function createAsyncCalculationService({
  importAnalysisRuntime = () => import('./preview-runtime.js'),
  importNamingRuntime = () => import('./naming-runtime.js')
} = {}) {
  const failures = { analysis: null, naming: null };
  const listeners = new Set();
  const loadAnalysis = createCachedImporter(importAnalysisRuntime);
  const loadNaming = createCachedImporter(importNamingRuntime);

  function notifyFailures() {
    const snapshot = { ...failures };
    for (const listener of listeners) listener(snapshot);
  }

  async function load(runtime, importer) {
    if (failures[runtime]) throw failures[runtime];
    try {
      return await importer();
    } catch (cause) {
      const hadFailure = Boolean(failures[runtime]);
      failures[runtime] ??= cause instanceof RuntimeLoadError
        ? cause
        : new RuntimeLoadError(runtime, cause);
      if (!hadFailure) notifyFailures();
      throw failures[runtime];
    }
  }

  return {
    async analyzeProfileAsync(rawInput) {
      const runtime = await load('analysis', loadAnalysis);
      return runtime.analyzeProfile(rawInput);
    },
    async generateNamesAsync(rawInput) {
      const runtime = await load('naming', loadNaming);
      return runtime.generateNames(rawInput);
    },
    async compareNameAsync(rawInput) {
      const runtime = await load('naming', loadNaming);
      return runtime.compareName(rawInput);
    },
    getRuntimeLoadFailure(runtime) {
      return failures[runtime] ?? null;
    },
    subscribeRuntimeLoadFailures(listener) {
      listeners.add(listener);
      listener({ ...failures });
      return () => listeners.delete(listener);
    }
  };
}
```

文件末尾创建默认 service，并转发三个异步方法、`getRuntimeLoadFailure()` 与 `subscribeRuntimeLoadFailures()`。订阅只通知首次锁存，不提供同页清除 API；route 变化不得清空镜像。

- [x] **步骤 5：运行服务测试验证 GREEN**

```bash
npx vitest run tests/async-calculation-service.test.js tests/preview-runtime.test.js tests/naming-runtime.test.js --maxWorkers=1 --reporter=dot
```

预期：全部通过。

- [x] **步骤 6：提交异步服务**

```bash
git add src/application/async-calculation-service.js tests/async-calculation-service.test.js
git commit -m "feat(运行时): 添加异步计算服务"
```

## 任务 5：实现 analysis key 与预览控制器

**文件：**

- 创建：`src/domain/analysis-key.js`
- 创建：`src/application/preview-controller.js`
- 创建：`tests/analysis-key.test.js`
- 创建：`tests/preview-controller.test.js`

- [x] **步骤 1：先写 analysis key 测试**

断言 key 只受 `surname`、`gender`、`birthDate`、`birthHour`、`useTrueSolarTime`、`birthLongitude`、`generationChar` 影响；`style`、`count`、`originalName`、`ancestorNames`、省市变化不改变 key；规范化前后等价输入产生同一 key；缓存 analysis 只有 key 相同时可复用。

- [x] **步骤 2：运行 key 测试验证 RED**

```bash
npx vitest run tests/analysis-key.test.js --maxWorkers=1 --reporter=dot
```

预期：FAIL，原因是 `analysis-key.js` 尚不存在。

- [x] **步骤 3：实现 analysis key**

```js
import { normalizeProfile } from './profile.js';

const ANALYSIS_FIELDS = [
  'surname',
  'gender',
  'birthDate',
  'birthHour',
  'useTrueSolarTime',
  'birthLongitude',
  'generationChar'
];

export function createAnalysisKey(rawInput) {
  const profile = normalizeProfile(rawInput);
  return JSON.stringify(ANALYSIS_FIELDS.map((field) => profile[field]));
}

export function analysisMatchesProfile(analysis, profile) {
  return analysis?.status === 'complete'
    && createAnalysisKey(analysis.input) === createAnalysisKey(profile);
}
```

- [x] **步骤 4：先写预览控制器测试**

使用可注入 timer、`analyzeProfileAsync` 和 `getRuntimeLoadFailure` 覆盖：

- 初始化时匹配缓存进入 `ready`，不匹配进入 `idle`。
- 非 key 字段编辑保持 `ready`、request id 和 loader 调用次数。
- 连续 key 编辑只允许最后一个 Promise 写入。
- `dispose()` 后迟到结果不写入。
- analysis 锁存后 key 编辑保持 `load-error` 且不调用 loader。
- `cancelPending()` 清 timer 并使 in-flight 失效；只把尚未完成的 debounce/loading 转回 idle，保留稳定的 `ready`、`domain-error` 与 `load-error`。
- `analyzeProfileAsync` 以普通 `Error` 或 `RangeError` 拒绝时发布 `domain-error` 和原始文案，不写 runtime 锁存，也不会停留在 `loading`。

- [x] **步骤 5：运行控制器测试验证 RED**

```bash
npx vitest run tests/preview-controller.test.js --maxWorkers=1 --reporter=dot
```

预期：FAIL，原因是 `preview-controller.js` 尚不存在。

- [x] **步骤 6：实现预览控制器固定接口**

```js
createPreviewController({
  analyzeProfileAsync,
  getRuntimeLoadFailure,
  onState,
  setTimer,
  clearTimer,
  debounceMs
})
```

返回：

```js
{
  initialize(profile, cachedAnalysis),
  schedule(profile),
  cancelPending(),
  dispose(),
  getState()
}
```

`initialize()` 先读取 analysis failure latch；存在时直接发布持久 `load-error`，不得展示缓存或调 loader。`schedule()` 必须先派生 key；相同则直接返回 `false`。key 改变时清 timer、递增 request id、清除旧领域结果；timer 触发后先发布 `loading`，异步返回时同时校验 request id、key 和 disposed 标志。blocked analysis 发布 `domain-error`，`RuntimeLoadError` 发布 `load-error`；其他异常发布 `domain-error` 和原始文案，不写失败锁存。所有成功与失败分支在写状态前都执行 request id、key 和 disposed 校验。

`cancelPending()` 清 timer、递增 request id 并使 in-flight Promise 失效。当前 phase 为 debounce 对应的 idle 或 `loading` 时回到干净 idle；已经稳定的 `ready`、`domain-error`、`load-error` 原样保留。`dispose()` 在此基础上设置 disposed。

- [x] **步骤 7：运行 key 与控制器测试**

```bash
npx vitest run tests/analysis-key.test.js tests/preview-controller.test.js tests/async-calculation-service.test.js --maxWorkers=1 --reporter=dot
```

预期：全部通过。

- [x] **步骤 8：提交预览协调层**

```bash
git add src/domain/analysis-key.js src/application/preview-controller.js tests/analysis-key.test.js tests/preview-controller.test.js
git commit -m "feat(预览): 添加键控异步协调器"
```

## 任务 6：实现显式动作 controller 与可绘制帧调度

**文件：**

- 创建：`src/application/explicit-operation-controller.js`
- 创建：`tests/explicit-operation-controller.test.js`

- [x] **步骤 1：写失败的 controller 测试**

测试必须证明：

- `setBusy(kind)` 发生在 `nextTickFn` 和 `requestAnimationFrameFn` 之前。
- 热缓存同步 calculate 也在一帧之后运行。
- `cancel()` 后迟到成功或失败都不调用 commit/fail。
- 已锁存 runtime 不进入 busy、不调用 calculate，只调用 fail。
- 同时只允许一个 active operation。

- [x] **步骤 2：运行 controller 测试验证 RED**

```bash
npx vitest run tests/explicit-operation-controller.test.js --maxWorkers=1 --reporter=dot
```

预期：FAIL，原因是 controller 尚不存在。

- [x] **步骤 3：实现 waitForPaint**

```js
import { nextTick } from 'vue';

export async function waitForPaint({
  nextTickFn = nextTick,
  requestAnimationFrameFn = globalThis.requestAnimationFrame
} = {}) {
  await nextTickFn();
  await new Promise((resolve) => requestAnimationFrameFn(resolve));
}
```

- [x] **步骤 4：实现 operation token**

创建 `createOperationController({ setBusy, waitForPaintFn, getRuntimeLoadFailure })`，返回 `run()` 与 `cancel()`。`run({ kind, runtime, before, calculate, commit, fail })` 的固定顺序为：锁存 guard、active guard、递增 token、写 busy、执行 before、等待可绘制帧、调用 calculate、仅当前 token commit/fail、仅当前 token 清 busy。

route 取消和组件卸载调用 `cancel()`；cancel 必须立即递增 token、清 active 和 busy，但不尝试中止已经开始的 import 或同步计算。

- [x] **步骤 5：运行 controller 测试**

```bash
npx vitest run tests/explicit-operation-controller.test.js --maxWorkers=1 --reporter=dot
```

预期：全部通过。

- [x] **步骤 6：提交显式动作协调层**

```bash
git add src/application/explicit-operation-controller.js tests/explicit-operation-controller.test.js
git commit -m "feat(交互): 添加显式动作协调器"
```

## 任务 7：接入首页异步预览与全局显式动作

**文件：**

- 修改：`src/App.vue`
- 修改：`src/views/HomeView.vue`
- 修改：`src/style.css`
- 测试：`tests/e2e/naming-workflow.spec.js`
- 测试：`tests/e2e/input-safety.spec.js`
- 创建：`tests/e2e/performance-loading.spec.js`

- [x] **步骤 1：先更新首页 E2E 预期**

在现有 E2E 中增加稳定 selector 和行为断言：初次挂载命局概览为 idle；完成有效编辑后才出现命局；非 key 的 style/count 编辑不清除已显示命局；显式动作期间主按钮 disabled 且页面主区域 `aria-busy="true"`。

同时先创建 `performance-loading.spec.js` 的行为版 RED：使用 fresh context 和 `page.on('request')`，以临时稳定前缀 `/assets/data-`、`/assets/preview-runtime-`、`/assets/naming-runtime-` 观察资源。先覆盖：首页初始无 data 且无自动预览、有效编辑后 preview 不带 data、生成才请求 data；analysis/naming chunk 首次 503 后出现持久 reload 命令；deferred runtime 请求期间 disabled/`aria-busy`，导航后迟到结果不提交。任务 11 再把临时前缀替换为 manifest + audit 精确定位。

- [x] **步骤 2：运行首页与网络测试验证 RED**

```bash
npm run build
npx playwright test tests/e2e/performance-loading.spec.js tests/e2e/naming-workflow.spec.js tests/e2e/input-safety.spec.js --workers=1 --reporter=line
```

预期：FAIL，至少因为当前首屏请求 data、mount 自动计算命局、没有独立 runtime chunk、没有持久 reload 命令和 busy 状态。失败必须来自这些缺失行为，而不是 selector 或语法错误。

- [x] **步骤 3：把 HomeView 改为控制器驱动**

修改 props：

```js
const props = defineProps({
  profile: { type: Object, required: true },
  analysis: { type: Object, default: null },
  operationBusy: { type: Boolean, default: false },
  analysisLoadError: { type: String, default: '' },
  namingLoadError: { type: String, default: '' },
  previewCancellationEpoch: { type: Number, default: 0 }
});
```

emits 增加 `reload-page`。删除静态 `engine.js` 导入和 mount 立即 `runPreview()`；创建 preview controller，将状态映射到 `previewPhase`、`previewAnalysis`、`previewError`。`watch(props.profile)` 只同步表单并调用 `initialize(profile, props.analysis)`；`onUnmounted()` 调用 `dispose()`；`previewCancellationEpoch` 变化调用 `cancelPending()`。

命局区域增加 `aria-busy`、idle 文案、持久 load-error 和 `data-testid="reload-runtime"` 的“重新加载页面”按钮。表单内容放入 `fieldset :disabled="operationBusy"`，首页生成按钮额外受 `namingLoadError` 禁用，直接对比额外受 `analysisLoadError || previewPhase === 'load-error'` 禁用。

- [x] **步骤 4：让 App 成为唯一显式动作协调点**

删除 `engine.js` 静态导入，改为：

```js
import {
  RuntimeLoadError,
  analyzeProfileAsync,
  compareNameAsync,
  generateNamesAsync,
  getRuntimeLoadFailure,
  subscribeRuntimeLoadFailures
} from './application/async-calculation-service.js';
import { createOperationController } from './application/explicit-operation-controller.js';
```

建立：

- `operationKind` ref，派生 `operationBusy`。
- `previewCancellationEpoch` ref。
- analysis/naming 两个 `shallowRef` 失败镜像；App setup 时订阅 service 锁存，订阅回调无条件更新镜像，因此被 route cancel 的迟到 importer 失败也会立即反映到当前或之后挂载的视图。guard 始终读取 service getter。
- route watcher 使用 `{ flush: 'sync' }` 取消 operation、递增 preview epoch、清理普通路由错误，但不得清除 runtime failure 镜像。
- App unmount 取消 operation 并注销失败订阅。

六个现有同步入口全部改为 `operationController.run()`：首页生成、直接对比、工作台重新生成、数量变更、最近记录重算、正式对比。所有 raw profile、selectedNames、manual names 和 preferences 必须在第一个 await 前快照。

- [x] **步骤 5：锁定一次性提交与失败行为**

每个动作的 `before` 都递增 `previewCancellationEpoch`，只取消尚未完成的 debounce/loading，并清除与新输入不一致的 `compareResult`；已经稳定的 ready/domain-error/load-error 不被无条件清空。calculate 阶段不得 patch store。成功 commit 一次性写入现有字段。快速对比成功必须同时 patch `analysis`：

```js
patch({
  profile: analysis.input,
  analysis,
  compareResult: null
});
```

`RuntimeLoadError` 只更新失败镜像、持久错误与辅助 toast；领域失败保持现有文案。不论哪种失败，都不得写入 profile、recent、names、compareResult 或导航。

- [x] **步骤 6：实现当前视图整体输入锁定**

`<main>` 在 operation active 时设置 `inert` 与 `aria-busy="true"`，作为整体交互保险；它不能替代原生 disabled。Home fieldset 和两个命令按钮必须有真实 disabled 属性。sidebar nav 位于 main 外继续可用；最近推演按钮单独设置 `:disabled="operationBusy || Boolean(namingLoadError)"`。

- [x] **步骤 7：运行单元、构建与首页回归**

```bash
npx vitest run tests/analysis-key.test.js tests/preview-controller.test.js tests/explicit-operation-controller.test.js tests/async-calculation-service.test.js --maxWorkers=1 --reporter=dot
npm run build
npx playwright test tests/e2e/performance-loading.spec.js tests/e2e/naming-workflow.spec.js tests/e2e/input-safety.spec.js --workers=1
```

预期：全部通过；构建可以保留尚未加入正式 bundle gate 的大块警告。

- [x] **步骤 8：提交首页与全局异步流程**

```bash
git add src/App.vue src/views/HomeView.vue src/style.css tests/e2e/performance-loading.spec.js tests/e2e/naming-workflow.spec.js tests/e2e/input-safety.spec.js
git commit -m "feat(交互): 接入异步预览与命名动作"
```

## 任务 8：完善工作台、对比页和结果失效语义

**文件：**

- 修改：`src/views/WorkshopView.vue`
- 修改：`src/views/CompareView.vue`
- 修改：`src/components/NameCard.vue`
- 修改：`src/components/CompareResult.vue`
- 修改：`src/App.vue`
- 修改：`tests/e2e/compare-export.spec.js`
- 修改：`tests/e2e/naming-workflow.spec.js`
- 修改：`tests/e2e/performance-loading.spec.js`

- [x] **步骤 1：先写结果失效与数量草稿 E2E**

增加断言：

- 已完成对比后编辑出生资料、原名或外部名字，`compareResult` 与导出按钮立即消失。
- 改偏好和权重仍保留结果，只改变展示排序/文案。
- 精选、勾选、移除、替换 `selectedName`/`selectedNames` 均清除旧结果。
- 工作台数量改为 40 时，在异步动作期间 select 显示 40；领域失败和 naming load-error 后都恢复已提交数量，成功时最终显示 40。
- 在 fresh `/#compare` context、尚未加载 naming runtime 时修改主偏好、次偏好和权重，断言 naming runtime 与 naming-data 请求数仍为 0；只有点击正式提交后才加载。

- [x] **步骤 2：运行结果失效与数量测试验证 RED**

```bash
npm run build
npx playwright test tests/e2e/compare-export.spec.js tests/e2e/naming-workflow.spec.js tests/e2e/performance-loading.spec.js --workers=1 --reporter=line
```

预期：FAIL，原因是旧结果不会在全部输入/目标变化后失效、数量失败后没有显式恢复、忙时控件没有真实 disabled，或 fresh 深链行为不符合断言。

- [x] **步骤 3：实现 Workshop 本地 draftCount**

`WorkshopView.vue` 增加 `draftCount` ref，watch `props.profile.count` 同步成功提交值；另 watch `operationBusy` 的 `true -> false` 转换，并无条件把 draft 重置为当前 `props.profile.count`。这样成功时使用新 prop，领域失败或 load-error 时回滚到旧 prop。数量选择先更新 draft 再 emit。增加 `operationBusy`、`namingLoadError` props 和 reload emit；生成及数量入口显式 disabled。

- [x] **步骤 4：实现 Compare 输入分类与持久错误**

`CompareView.vue` 增加 `operationBusy`、`namingLoadError` props，以及 `invalidate-result`、`reload-page` emits。表单事件委托只对以下 name 清除结果：

```js
const CALCULATION_INPUTS = new Set([
  'surname',
  'originalName',
  'birthYear',
  'birthMonth',
  'birthDay',
  'birthHour',
  'useTrueSolarTime',
  'birthProvince',
  'birthCity',
  'birthLongitude',
  'gender',
  'style',
  'manualCompareNames'
]);
```

`comparePreference`、`compareSecondaryPreference`、`comparePreferenceMix` 不在集合中。它们的 handler 只 patch 展示偏好，不调用 operation controller；fresh 深链网络断言锁定这一点。Compare 表单内容放入 `fieldset :disabled="operationBusy"`；naming load-error 显示持久 reload 命令，并额外禁用正式提交。

- [x] **步骤 5：统一候选集合变化后的失效和真实 disabled**

App 的 `onShortlist`、`onToggleSelect`、`onUseCompare`、`onRemoveSelected`、`onCompareSelected` 及手工名字更新均 patch `compareResult: null` 并清空 `compareError`。

`NameCard.vue` 接受 `disabled` prop，并把它绑定到朗读、checkbox、收藏、移除和拿去对比的全部原生控件。Workshop 在 busy 时禁用数量、搜索、筛选、精选、导出、生成、对比已选以及所有 NameCard 操作；naming 锁存只禁用数量、生成和最近记录重算，不冻结已有结果筛选。`CompareResult.vue` 接受 `disabled` prop并绑定打印/导出按钮。保留 `<main inert>` 作为额外保险，但 E2E 必须用 `toBeDisabled()` 验证关键原生控件。

- [x] **步骤 6：运行对比与工作台回归**

```bash
npm run build
npx playwright test tests/e2e/compare-export.spec.js tests/e2e/naming-workflow.spec.js tests/e2e/input-safety.spec.js tests/e2e/performance-loading.spec.js --workers=1
```

预期：全部通过，旧结果不会在输入或目标变化后继续导出。

- [x] **步骤 7：提交异步页面状态**

```bash
git add src/App.vue src/views/WorkshopView.vue src/views/CompareView.vue src/components/NameCard.vue src/components/CompareResult.vue tests/e2e/compare-export.spec.js tests/e2e/naming-workflow.spec.js tests/e2e/input-safety.spec.js tests/e2e/performance-loading.spec.js
git commit -m "fix(交互): 锁定异步结果与失效边界"
```

## 任务 9：增加精确分块分类与 bundle audit

**文件：**

- 修改：`vite.config.js`
- 创建：`tests/vite-config.test.js`

- [x] **步骤 1：先写跨平台分块分类测试**

覆盖 POSIX、Windows、查询参数、`wuge-data.js` 排除和 lunar 包目录：

```js
expect(classifyManualChunk('/repo/src/domain/data.js')).toBe('naming-data');
expect(classifyManualChunk('C:\\repo\\src\\domain\\data.js?commonjs-proxy')).toBe('naming-data');
expect(classifyManualChunk('/repo/src/domain/wuge-data.js')).toBeUndefined();
expect(classifyManualChunk('/repo/src/domain/strokes.js')).toBe('strokes');
expect(classifyManualChunk('/repo/node_modules/lunar-javascript/index.js')).toBe('lunar');
```

用 synthetic `OutputChunk` 调用 plugin hook，断言 `.vite/bundle-audit.json` 只含项目相对模块路径，不含 `/Users/`、盘符或 `../`。

- [x] **步骤 2：运行测试验证 RED**

```bash
npx vitest run tests/vite-config.test.js --maxWorkers=1 --reporter=dot
```

预期：FAIL，当前 config 没有导出 helper，且分类仍会误命中 `wuge-data.js`。

- [x] **步骤 3：实现可测试 helper**

```js
export function normalizeModuleId(id) {
  return id.replaceAll('\\', '/').split('?')[0];
}

export function classifyManualChunk(id) {
  const value = normalizeModuleId(id);
  if (value.includes('/node_modules/lunar-javascript/')) return 'lunar';
  if (value.endsWith('/src/domain/strokes.js')) return 'strokes';
  if (value.endsWith('/src/domain/data.js')) return 'naming-data';
}
```

实现 `projectRelativeId()` 和 `createBundleAuditPlugin()`；`generateBundle` 输出每个 chunk 的 `fileName`、`name`、`isEntry`、`isDynamicEntry`、`imports`、`dynamicImports`、`modules`。

- [x] **步骤 4：启用 manifest 与同制品 audit**

`vite.config.js` 设置：

```js
plugins: [vue(), createBundleAuditPlugin()],
build: {
  manifest: true,
  rollupOptions: {
    output: { manualChunks: classifyManualChunk }
  }
}
```

- [x] **步骤 5：运行 config 测试与构建**

```bash
npx vitest run tests/vite-config.test.js --maxWorkers=1 --reporter=dot
npm run build
test -f dist/.vite/manifest.json
test -f dist/.vite/bundle-audit.json
```

预期：全部退出 0，audit 不泄露绝对路径。

- [x] **步骤 6：提交构建审计配置**

```bash
git add vite.config.js tests/vite-config.test.js
git commit -m "build(分块): 输出同制品依赖审计"
```

## 任务 10：实现 bundle gate 并固定 CI 同一制品

**文件：**

- 创建：`scripts/verify-bundle-boundaries.mjs`
- 创建：`tests/bundle-boundaries.test.js`
- 修改：`package.json`
- 修改：`.github/workflows/ci.yml`
- 修改：`tests/release-gates.test.js`
- 验证：`playwright.config.js`
- 修改：`README.md`

- [x] **步骤 1：先写闭包 helper 与 release gate 测试**

`tests/bundle-boundaries.test.js` 用 synthetic chunk 图测试静态闭包去重、动态可达和逐文件 gzip 求和。`release-gates.test.js` 先改为期望：

```js
expect(pkg.scripts['verify:bundle']).toBe('node scripts/verify-bundle-boundaries.mjs');
expect(pkg.scripts['test:e2e']).toBe('npm run build && npm run verify:bundle && playwright test');
expect(playwrightConfig.webServer.command)
  .toBe('npm run preview -- --host 127.0.0.1 --port 4173 --strictPort');
expect(playwrightConfig.webServer.command).not.toMatch(/\bbuild\b|test:e2e/);
```

CI 期望顺序为 build、bundle、直接 `npx playwright test`、upload。

- [x] **步骤 2：运行测试验证 RED**

```bash
npx vitest run tests/bundle-boundaries.test.js tests/release-gates.test.js --maxWorkers=1 --reporter=dot
```

预期：FAIL，脚本、package 命令和 bundle CI step 尚不存在。

- [x] **步骤 3：实现实际 dist 验证器**

脚本读取：

```text
dist/.vite/manifest.json
dist/.vite/bundle-audit.json
dist/index.html
dist/assets/*
```

导出可单测的 `collectStaticClosure()`、`collectDynamicReachable()`、`sumGzipBytes()` 和 `verifyBundleBoundaries()`。实际验证必须逐项执行规格第 291-306 行的十项断言：入口闭包无 naming-data/strokes；preview 闭包无 data/strokes/generation/scoring；两个 runtime 各归属一个动态 chunk；naming-data 恰好一个且动态可达；wuge-data 不被归入；HTML 无重型实际路径；lunar 允许首屏；入口静态 JS 每文件 `gzipSync(content, { level: 9 })` 后求和不高于 `220 * 1024`。

脚本使用 `pathToFileURL(resolve(process.argv[1])).href === import.meta.url` 作为 CLI main guard；Vitest 导入 helper 时不得自动读取 `dist`，只有 `node scripts/verify-bundle-boundaries.mjs` 直接执行时才调用 `verifyBundleBoundaries()` 并设置退出码。

每个失败消息必须包含实际 chunk、模块路径或字节数；成功打印入口 gzip 字节数和 runtime/data chunk 文件名。

- [x] **步骤 4：更新 package、CI 和 release gate**

package scripts：

```json
"verify:bundle": "node scripts/verify-bundle-boundaries.mjs",
"test:e2e": "npm run build && npm run verify:bundle && playwright test"
```

CI：

```yaml
      - name: Gate ③ Build
        run: npm run build

      - name: Gate ④ Bundle boundaries
        run: npm run verify:bundle

      - name: Gate ⑤ E2E tests
        run: |
          npx playwright install --with-deps chromium
          npx playwright test
```

保留现有权限、job 依赖和 upload 条件不变。

- [x] **步骤 5：同步 README 命令语义**

在开发命令中加入 `npm run verify:bundle`，并说明 `npm run test:e2e` 会先生产构建、执行 bundle gate，再启动 preview-only Playwright。不要把历史计划改写成当前实现说明。

- [x] **步骤 6：运行 build 与 bundle gate**

```bash
npx vitest run tests/bundle-boundaries.test.js tests/release-gates.test.js tests/vite-config.test.js --maxWorkers=1 --reporter=dot
npm run build
npm run verify:bundle
```

预期：全部通过，入口静态 gzip 不高于 220 KiB；完整 naming-data 动态 chunk 的大块警告可以保留。

- [x] **步骤 7：提交 bundle 与 CI 门禁**

```bash
git add scripts/verify-bundle-boundaries.mjs tests/bundle-boundaries.test.js package.json .github/workflows/ci.yml tests/release-gates.test.js README.md
git commit -m "test(性能): 锁定首屏分块边界"
```

## 任务 11：增加真实浏览器资源时序与失败恢复测试

**文件：**

- 创建：`tests/e2e/helpers/bundle.js`
- 修改：`tests/e2e/performance-loading.spec.js`
- 修改：`tests/e2e/helpers/app.js`

- [x] **步骤 1：实现制品定位 helper**

helper 在测试模块初始化时读取 manifest 和 audit，通过源码模块精确定位：

- `src/application/preview-runtime.js`
- `src/application/naming-runtime.js`
- `src/domain/data.js`
- 可选 `src/domain/strokes.js`

对外提供 `bundleAssets`、`trackAssetRequests(page)`、`resourceWasRequested(page, fileName)` 和 `routeFirstFailure(page, fileName)`。请求监听必须在 `goto` 前安装，Resource Timing buffer 扩大到 2,000。

- [x] **步骤 2：把首页行为断言改为制品精确断言**

显式创建新 BrowserContext。断言 networkidle 和超过 300 ms 后仍无 analysis/naming-data/strokes；有效编辑后 analysis runtime 到达且命局可见，仍无 naming-data；提交生成后 naming runtime 与 naming-data 到达且工作台结果可用。

- [x] **步骤 3：精确化首页直接对比和深链场景**

第二个 context 覆盖首页有效编辑、直接对比、正式对比；进入对比页前无 naming-data，正式提交后才加载。第三个 context 直接打开 `/#compare`，初始无 naming-data，正式提交后加载。

- [x] **步骤 4：精确化 analysis 失败锁存与 reload 场景**

首次 analysis chunk route 返回 503。断言持久 reload 命令、继续 key 编辑不产生第二个 analysis 请求、直接对比 disabled、生成入口未被连带禁用。点击 reload 后，新 document 在再次编辑前保持 idle 且无 analysis/naming-data/strokes；再次有效编辑后预览成功。

- [x] **步骤 5：精确化 naming 失败锁存与 reload 场景**

先成功预览，再让首次 naming runtime 请求失败。断言 profile/recent/names/route 不变、busy 清除、naming 入口继续 disabled、analysis key 编辑仍能更新预览、同 document 不再请求 naming runtime。reload 后重新填写并生成成功。

- [x] **步骤 6：精确化 deferred route 的 busy、取消和迟到失败场景**

延迟 runtime 请求，使用 `page.on('request')` 判断请求开始和按钮 disabled；通过 sidebar 导航后释放成功响应，断言迟到结果不写 store、不自动导航。另一路由取消场景在导航后让 importer 返回失败，断言 service 订阅仍使之后挂载的相关视图立即显示持久错误并禁用入口、同 runtime 不产生第二次 importer 请求、另一个 runtime 仍可用。热缓存动作断言主区域至少一个动画帧保持 `aria-busy="true"`。

- [x] **步骤 7：运行聚焦性能 E2E**

```bash
npm run build
npm run verify:bundle
npx playwright test tests/e2e/performance-loading.spec.js --workers=1 --reporter=line
```

预期：五个资源阶段和 deferred route 场景全部通过。

- [x] **步骤 8：提交真实网络门禁**

```bash
git add tests/e2e/helpers/bundle.js tests/e2e/helpers/app.js tests/e2e/performance-loading.spec.js
git commit -m "test(性能): 覆盖运行时加载时序"
```

## 任务 12：完整验证、审查、合并与清理

**文件：**

- 验证：所有本计划文件
- 更新：`docs/superpowers/plans/2026-07-27-performance-critical-path.md`
- 清理：`.worktrees/codex/performance-and-surname-boundaries`

- [x] **步骤 1：运行研究门禁与全量 Vitest**

```bash
npm run test:evidence
npx vitest run --maxWorkers=1 --reporter=dot
```

预期：研究证据门禁状态不变，全部 Vitest 通过。

- [x] **步骤 2：构建并验证 bundle**

```bash
npm run build
npm run verify:bundle
```

预期：构建和十项 bundle 断言通过；入口静态 gzip 不高于 220 KiB，完整动态字库警告明确保留。

- [x] **步骤 3：运行完整浏览器回归**

```bash
npx playwright test --reporter=line
```

预期：全部 Playwright 测试通过，包含既有命名、比较、导出、农历、输入安全、可访问性和新的性能网络场景。

- [x] **步骤 4：运行依赖与差异检查**

```bash
npm audit --audit-level=moderate
git diff --check
git status --short
```

预期：audit 和 diff check 退出 0；工作树只有计划勾选或明确待提交的文档更新。

- [x] **步骤 5：请求两阶段独立审查**

第一轮按规格逐条检查加载契约、runtime 独立性、失败锁存、同一制品和非目标；第二轮按代码质量检查竞态、迟到写入、错误分类、测试误报和绝对路径泄露。Critical 或 Important 必须修复并重新执行受影响验证。

- [x] **步骤 6：记录实际结果并提交计划状态**

把每项任务复选框和最终命令结果更新到本计划，提交：

```bash
git add docs/superpowers/plans/2026-07-27-performance-critical-path.md
git commit -m "docs(性能): 记录关键路径验证结果"
```

### 验证与本地集成结果

- 研究证据门禁：`84/84` 通过。
- 全量 Vitest：43 个测试文件、最终 `590/590` 通过。
- 生产构建与 bundle gate：通过；Pages 相对基址修复后的入口静态闭包 gzip 为 `173,785` 字节，低于 `225,280` 字节预算。
- 全量 Playwright：`31/31` 通过，包含 12 个真实制品加载时序与失败恢复场景。
- 依赖与差异检查：`npm audit --audit-level=moderate` 为 0 个漏洞，`git diff --check` 通过。
- 两阶段审查：质量审查未发现 Critical/Important；规格审查发现省市清空经度后旧预览未失效，已由 `56806ac` 修复并增加省份、城市两条 E2E，增量规格与质量复审均为 PASS。
- 非目标保持不变：本次验证不证明历法或传统规则正确，不解除 `baseline-exit-report`，也不实现 legacy-independent Alpha 核心、字库压缩/分片、Worker 或路由拆包。
- 本地 `main` 已从 `f453646` 快进到 `37f062a`；合并后 3 个发布/分块测试文件 `23/23` 通过，生产构建与 bundle gate 再次通过，入口静态闭包 gzip 仍为 `173,774` 字节。
- 已移除合并完成的 `codex/performance-critical-path` worktree/分支，以及被当前规格取代的 `codex/performance-and-surname-boundaries` worktree/分支；`git worktree list --porcelain` 仅保留主工作树。
- 首次远端运行 `30235529404` 的 `test-and-build` 成功，但 deploy 被仅允许旧 `gh-pages` 的环境策略拒绝；策略切换为只允许 `main` 后，attempt 2 的 deploy 成功。
- 首次上线入口暴露 `base: '/'` 会从错误的 `https://keleyaa.github.io/assets/` 加载资源；`6ecdc83` 改用 `base: './'` 并增加发布门禁，完整 Vitest、bundle、Playwright 与 audit 重新通过。
- 最终 [Actions 运行 30236230461](https://github.com/keleyaa/mingli-studio/actions/runs/30236230461) 的 `test-and-build` 与 `deploy` 均成功。在线首屏只加载入口、CSS、`lunar`；有效编辑后只新增 preview runtime 与 `bazi`；生成后才新增 naming runtime 与 naming-data，工作台显示 20 个结果，全部请求为 200，浏览器错误和警告均为 0。
- 任务 12 的九个步骤全部完成；保留的发布地址为 `https://keleyaa.github.io/mingli-studio/`。

- [x] **步骤 7：合并到本地 main 并复验**

确认 `main` 没有意外工作树改动后执行快进合并；在 main 至少重新运行：

```bash
npx vitest run tests/release-gates.test.js tests/vite-config.test.js tests/bundle-boundaries.test.js --maxWorkers=1 --reporter=dot
npm run build
npm run verify:bundle
```

- [x] **步骤 8：清理已取代的旧性能工作树**

仅在新实现已合并且旧分支没有独立需要保留的提交后，移除：

```text
.worktrees/codex/performance-and-surname-boundaries
codex/performance-and-surname-boundaries
```

保留主仓库的 `.claude/`、`node_modules/` 和其他未合并 worktree。随后运行 `git worktree prune` 和 `git worktree list --porcelain` 验证。

- [x] **步骤 9：推送并验证 Pages 在线制品**

推送 `main` 后检查 GitHub Actions 的 test-and-build 与 deploy job 均成功，再以线上页面验证初始、预览和生成三个网络阶段。在线验证不能替代本地 bundle gate；任何远端失败都记录实际 job、步骤和日志证据。

## 计划自检映射

- 规格“加载契约”：任务 1-8、11。
- 规格“模块边界与静态导入切断”：任务 1-5、9-10。
- 规格“UI 状态、并发和失败锁存”：任务 4-8、11。
- 规格“构建分块与同一制品”：任务 9-10。
- 规格“Vitest、bundle、Playwright、CI”：任务 1-12。
- 规格“同步 API、业务结果和研究非目标”：任务 3、12。
- 规格“旧 worktree 清理”：任务 12。
