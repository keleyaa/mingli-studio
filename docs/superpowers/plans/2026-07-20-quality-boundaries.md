# 质量边界重构 实现计划

> **历史计划：** 本文记录 2026-07-20 的 legacy 工程改造计划；复选框不是当前任务状态，也不授权新研究测试版采用 legacy 算法或数据。当前重建路线以 [成人姓名系统重建设计](../specs/2026-07-24-professional-adult-naming-rebuild-design.md) 为准。

> **面向 AI 代理的工作者：** 必需子技能：使用 superpowers:subagent-driven-development（推荐）或 superpowers:executing-plans 逐任务实现此计划。步骤使用复选框（`- [ ]`）语法来跟踪进度。

**目标：** 建立可信的 E2E 发布门禁，将浏览器持久化与领域规则分层，并拆分生成和评分模块，同时保持现有行为、公开导入与返回结构。

**架构：** CI 在同一工作流中串联测试和 Pages 部署；Playwright 每次验证当前生产构建。存储由纯领域清洗模块和浏览器适配器组成，根 facade 保持兼容。生成与评分分别拆成单一职责叶子模块，旧文件继续作为稳定 facade 或编排入口。

**技术栈：** Vue 3、原生 ES Modules、Vitest 4、Vite 8、Playwright、GitHub Actions。

---

## 已确认基线

- 分支：`codex/quality-boundaries`
- worktree：`.worktrees/codex/quality-boundaries`
- 起点：`e666972`
- 单元测试：22 个文件、163 项测试通过
- 主工作区已有的 `CODE_REVIEW_REPORT.md` 删除不属于本分支，任何任务都不得恢复、暂存或提交它。

## 文件结构

- 创建：`tests/release-gates.test.js`，验证本地 E2E、CI 和 Pages 部署的 fail-closed 关系。
- 修改：`package.json`、`playwright.config.js`、`.github/workflows/ci.yml`；删除 `.github/workflows/deploy.yml`。
- 创建：`tests/e2e/helpers/app.js`，封装重复的表单、候选读取、下载读取和浏览器错误收集。
- 创建：`tests/e2e/naming-workflow.spec.js`、`compare-export.spec.js`、`accessibility.spec.js`、`lunar-input.spec.js`；删除 `tests/e2e/app.spec.js`。
- 修改：`src/domain/storage.js`，只保留默认状态、清洗、收藏和最近记录规则。
- 创建：`src/infrastructure/browser-storage.js`，负责 localStorage、JSON 和降级。
- 修改：`src/storage.js`、`src/store/useAppStore.js`、`README.md`，保持 facade 并显式连接适配器。
- 创建：`src/domain/generation/characters.js`、`candidates.js`、`comparison.js`；将 `src/domain/generation.js` 变为 re-export facade。
- 创建：`tests/generation-module-boundaries.test.js`，锁定新叶子模块和旧 facade。
- 创建：`src/domain/scoring/components.js`；缩减 `src/domain/scoring/core.js` 为评分编排和公开结论入口。
- 创建：`tests/scoring-core-characterization.test.js`、`tests/scoring-components.test.js`，锁定评分结构和组件结果。

### 任务 1：关闭 E2E 与发布门禁的 fail-open 路径

**文件：**
- 创建：`tests/release-gates.test.js`
- 修改：`package.json`
- 修改：`playwright.config.js`
- 修改：`.github/workflows/ci.yml`
- 删除：`.github/workflows/deploy.yml`

- [ ] **步骤 1：编写失败的发布门禁测试**

创建 `tests/release-gates.test.js`：

```js
import { access, readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import playwrightConfig from '../playwright.config.js';

const rootFile = (path) => new URL(`../${path}`, import.meta.url);
const readRootFile = (path) => readFile(rootFile(path), 'utf8');

describe('release gates', () => {
  it('builds the current source before every E2E run', async () => {
    const pkg = JSON.parse(await readRootFile('package.json'));
    expect(pkg.scripts['test:e2e']).toBe('npm run build && playwright test');
  });

  it('never reuses an unknown preview server', () => {
    expect(playwrightConfig.webServer.reuseExistingServer).toBe(false);
    expect(playwrightConfig.webServer.command).toContain('--strictPort');
  });

  it('blocks Pages deployment on the test-and-build job', async () => {
    const ci = await readRootFile('.github/workflows/ci.yml');
    expect(ci).not.toContain('continue-on-error: true');
    expect(ci).toMatch(/\n  deploy:\n/);
    expect(ci).toMatch(/deploy:\n[\s\S]*needs: test-and-build/);
    expect(ci).toContain('actions/upload-pages-artifact@v3');
    expect(ci).toContain('actions/deploy-pages@v4');
    await expect(access(rootFile('.github/workflows/deploy.yml'))).rejects.toThrow();
  });
});
```

- [ ] **步骤 2：运行测试并确认 RED**

运行：

```bash
npx vitest run tests/release-gates.test.js --reporter=dot
```

预期：3 项失败；错误分别指出旧 `test:e2e`、`reuseExistingServer`、CI fail-open 或独立部署工作流。

- [ ] **步骤 3：修改本地 E2E 配置**

将 `package.json` 脚本和 `playwright.config.js` 的 webServer 改为：

```json
"test:e2e": "npm run build && playwright test"
```

```js
webServer: {
  command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
  url: 'http://127.0.0.1:4173',
  reuseExistingServer: false
}
```

- [ ] **步骤 4：把 Pages 部署并入 CI**

删除 Gate ④ 的 `continue-on-error`。在工作流触发器之后保留 Pages 所需权限：

```yaml
permissions:
  contents: read
  pages: write
  id-token: write
```

在 Gate ④ 之后上传通过测试的 Pages 构建物，并新增依赖测试 job 的 deploy job：

```yaml
      - name: Gate ④ E2E tests
        run: |
          npx playwright install --with-deps chromium
          npm run test:e2e

      - name: Configure Pages
        if: github.event_name == 'push' && github.ref == 'refs/heads/main'
        uses: actions/configure-pages@v4

      - name: Upload Pages artifact
        if: github.event_name == 'push' && github.ref == 'refs/heads/main'
        uses: actions/upload-pages-artifact@v3
        with:
          path: dist

  deploy:
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    needs: test-and-build
    runs-on: ubuntu-latest
    concurrency:
      group: pages
      cancel-in-progress: true
    permissions:
      pages: write
      id-token: write
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@v4
```

保留 CI 的 `push`/`pull_request` 触发器，并删除 `.github/workflows/deploy.yml`，避免第二条独立发布链路。

- [ ] **步骤 5：运行 GREEN 验证**

运行：

```bash
npx vitest run tests/release-gates.test.js --reporter=dot
npm run build
git diff --check
```

预期：发布门禁测试 3 项通过，生产构建退出码 0，diff 检查无输出。

- [ ] **步骤 6：提交发布门禁**

```bash
git add tests/release-gates.test.js package.json playwright.config.js .github/workflows/ci.yml .github/workflows/deploy.yml
git commit -m "ci: 让浏览器测试阻断发布"
```

### 任务 2：将 E2E 拆成独立用户旅程

**文件：**
- 创建：`tests/e2e/helpers/app.js`
- 创建：`tests/e2e/naming-workflow.spec.js`
- 创建：`tests/e2e/compare-export.spec.js`
- 创建：`tests/e2e/accessibility.spec.js`
- 创建：`tests/e2e/lunar-input.spec.js`
- 删除：`tests/e2e/app.spec.js`

- [ ] **步骤 1：记录现有场景基线**

运行：

```bash
npx playwright test --list
```

预期：列出 `app.spec.js` 的 4 个测试：完整命名流程、手工外部名字、跳转链接、农历日期钳制。

- [ ] **步骤 2：创建只封装重复操作的 helper**

创建 `tests/e2e/helpers/app.js`，保持如下接口：

```js
import { readFile } from 'node:fs/promises';
import { expect } from '@playwright/test';

export const DEFAULT_PROFILE = {
  surname: '李',
  gender: 'neutral',
  birthYear: '2024',
  birthMonth: '05',
  birthDay: '20',
  birthProvince: '北京市',
  birthHour: '9',
  style: 'balanced',
  originalName: '李若曦'
};

export function trackBrowserErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

export async function fillProfile(page, overrides = {}) {
  const profile = { ...DEFAULT_PROFILE, ...overrides };
  await page.locator('input[name="surname"]').fill(profile.surname);
  await page.locator('select[name="gender"]').selectOption(profile.gender);
  await page.locator('select[name="birthYear"]').selectOption(profile.birthYear);
  await page.locator('select[name="birthMonth"]').selectOption(profile.birthMonth);
  await page.locator('select[name="birthDay"]').selectOption(profile.birthDay);
  await page.locator('select[name="birthProvince"]').selectOption(profile.birthProvince);
  await page.locator('select[name="birthHour"]').selectOption(profile.birthHour);
  await page.locator('select[name="style"]').selectOption(profile.style);
  await page.locator('input[name="originalName"]').fill(profile.originalName);
}

export async function openWorkshop(page, overrides = {}) {
  await page.goto('/');
  await fillProfile(page, overrides);
  await page.getByTestId('submit-profile').click();
  await expect(page).toHaveURL(/#workshop/);
}

export async function readCardName(card) {
  const name = await card.getAttribute('data-name');
  expect(name).toBeTruthy();
  return name;
}

export async function downloadText(page, testInfo, testId, artifactName) {
  const downloadPromise = page.waitForEvent('download');
  await page.getByTestId(testId).click();
  const download = await downloadPromise;
  const path = testInfo.outputPath(artifactName);
  await download.saveAs(path);
  return { filename: download.suggestedFilename(), text: await readFile(path, 'utf8') };
}
```

- [ ] **步骤 3：迁移命名工作流断言**

在 `naming-workflow.spec.js` 创建一个独立测试，调用 `trackBrowserErrors()`、`fillProfile()`，并从旧测试逐句迁移以下断言，不能缩减：

```text
首页无英文泄漏；默认数量；四柱/年柱/日主/上一节/纳音/大运流年；
提交后 workshop URL、真太阳时、20 条结果；优选有结果或空态两分支；
shape/overall、木补益、single/all 过滤；五格、三才、专业研判；
无 [object Object] 和原始字典噪声；IME composition；普通搜索焦点；
重新生成 toast 与搜索复位；精选 6 个；收藏；清除最近记录；
最后 expect(errors).toEqual([])。
```

- [ ] **步骤 4：运行命名场景**

运行：

```bash
npm run test:e2e -- tests/e2e/naming-workflow.spec.js --workers=1
```

预期：生产构建成功，命名工作流 1 项通过。

- [ ] **步骤 5：迁移对比与三类导出断言**

在 `compare-export.spec.js` 创建两个独立测试：

1. 从自己的 `openWorkshop()` 开始，选择两个动态候选，验证 80/20 偏好、排名、决策总结、权重口径、首选/次选/偏好命中；再验证单候选对比、六候选场景建议、推荐替代、候选/对比/最终建议三类下载的原有文件名和正文断言。
2. 从首页基础画像开始点击“直接对比”，输入 `李建华\n李俊玗(玙)`，验证 `李建华`、`李若曦`、`李俊玗`、`李俊玙` 都进入结果。

动态候选必须通过 `readCardName()` 捕获；下载必须通过 `downloadText()` 写入 `testInfo.outputPath()`。两个测试各自收集错误并以以下断言结束：

```js
expect(errors).toEqual([]);
```

候选导出至少保留以下断言；对比报告与最终建议单逐句迁移旧 spec 中的全部正文断言：

```js
const { filename, text } = await downloadText(page, testInfo, 'export-visible', 'candidates.txt');
expect(filename).toContain('李-2024-05-20-候选名.txt');
expect(text).toContain('明理起名工作台候选导出');
expect(text).toContain('出生（农历输入）：');
expect(text).toContain('排盘农历：');
expect(text).toContain('换算公历：');
expect(text).toContain('时辰：输入');
expect(text).toContain('时制：真太阳时');
```

- [ ] **步骤 6：迁移无障碍与农历输入断言**

`accessibility.spec.js` 原样保留 `/#workshop -> #main-content`、候选标题不丢失、`main#main-content` 获焦。

`lunar-input.spec.js` 提取文件内私有 helper，对 HomeView 和 `/#compare` 各运行一项测试；使用确定的 2023 闰二月，不允许条件跳过：

```js
async function expectLeapSecondMonthClamp(page) {
  await page.locator('select[name="birthYear"]').selectOption('2023');
  await page.locator('select[name="birthMonth"]').selectOption('02');
  await page.locator('select[name="birthDay"]').selectOption('30');
  await expect(page.locator('select[name="birthMonth"] option[value="L02"]')).toHaveCount(1);
  await page.locator('select[name="birthMonth"]').selectOption('L02');
  await expect(page.locator('select[name="birthDay"]')).toHaveValue('29');
}
```

- [ ] **步骤 7：逐文件验证后删除旧聚合 spec**

运行：

```bash
npm run test:e2e -- tests/e2e/compare-export.spec.js --workers=1
npm run test:e2e -- tests/e2e/accessibility.spec.js --workers=1
npm run test:e2e -- tests/e2e/lunar-input.spec.js --workers=1
```

预期：对比导出 2 项、无障碍 1 项、农历输入 2 项通过。随后删除 `tests/e2e/app.spec.js`，再运行：

```bash
npx playwright test --list
npm run test:e2e -- --workers=1
git diff --check
```

预期：仅列出新四个 spec 的 6 个独立测试；完整 E2E 6/6 通过，diff 检查无输出。

- [ ] **步骤 8：提交 E2E 场景拆分**

```bash
git add tests/e2e
git commit -m "test(e2e): 拆分独立用户旅程"
```

### 任务 3：分离纯存储规则与浏览器适配器

**文件：**
- 创建：`tests/storage-domain.test.js`
- 创建：`tests/browser-storage.test.js`
- 修改：`tests/storage.test.js`
- 修改：`src/domain/storage.js`
- 创建：`src/infrastructure/browser-storage.js`
- 修改：`src/storage.js`
- 修改：`src/store/useAppStore.js`
- 修改：`README.md`

- [ ] **步骤 1：为纯领域清洗编写失败测试**

创建 `tests/storage-domain.test.js`：

```js
import { describe, expect, it } from 'vitest';
import { createDefaultState, sanitizeState } from '../src/domain/storage.js';

describe('storage domain rules', () => {
  it('creates isolated default states', () => {
    const first = createDefaultState();
    const second = createDefaultState();
    first.profile.surname = '王';
    expect(second.profile.surname).toBe('李');
    expect(first.favorites).not.toBe(second.favorites);
  });

  it.each([null, 'bad', [], { profile: null }, { profile: [] }])(
    'sanitizes malformed state %#',
    (value) => {
      const state = sanitizeState(value);
      expect(state.profile.count).toBe(20);
      expect(state.profile.useTrueSolarTime).toBe(true);
      expect(state.favorites).toEqual([]);
      expect(state.recent).toEqual([]);
    }
  );

  it('keeps valid entries and drops malformed list members', () => {
    const state = sanitizeState({
      profile: { surname: '王', count: 30 },
      favorites: [null, { name: { fullName: '王清言' } }, { name: {} }],
      recent: [null, { key: 'valid', profile: { surname: '王' } }, { key: '', profile: {} }]
    });
    expect(state.profile).toMatchObject({ surname: '王', count: 30 });
    expect(state.favorites).toEqual([{ name: { fullName: '王清言' } }]);
    expect(state.recent).toEqual([{ key: 'valid', profile: { surname: '王' } }]);
  });
});
```

- [ ] **步骤 2：运行并确认领域测试 RED**

运行：

```bash
npx vitest run tests/storage-domain.test.js --reporter=dot
```

预期：FAIL，提示 `createDefaultState`/`sanitizeState` 尚未导出。

- [ ] **步骤 3：实现纯领域存储规则**

在 `src/domain/storage.js` 保留现有 `DEFAULT_STATE` 内容，移除存储键和 I/O，并实现：

```js
export function createDefaultState() {
  return JSON.parse(JSON.stringify(DEFAULT_STATE));
}

export function sanitizeState(value) {
  const base = createDefaultState();
  const record = isRecord(value) ? value : {};
  const profile = isRecord(record.profile) ? record.profile : {};
  return {
    profile: { ...base.profile, ...profile },
    favorites: Array.isArray(record.favorites)
      ? record.favorites.filter(isValidFavorite)
      : [],
    recent: Array.isArray(record.recent)
      ? record.recent.filter(isValidRecentEntry)
      : []
  };
}

function isRecord(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
```

`createFavorite()`、`upsertRecent()`、两个条目守卫保持现有逻辑与 6 条上限不变。

- [ ] **步骤 4：为浏览器适配器编写失败测试**

创建 `tests/browser-storage.test.js`，使用内存 storage，并覆盖缺失/抛错路径：

```js
import { readFile } from 'node:fs/promises';
import { afterEach, describe, expect, it } from 'vitest';
import { loadState, saveState } from '../src/infrastructure/browser-storage.js';

const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
const restoreLocalStorage = () => {
  if (originalDescriptor) Object.defineProperty(globalThis, 'localStorage', originalDescriptor);
  else delete globalThis.localStorage;
};

afterEach(restoreLocalStorage);

function memoryStorage(initial) {
  const data = new Map(initial ? [['mingli-studio-v1', initial]] : []);
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    read: () => data.get('mingli-studio-v1')
  };
}

describe('browser storage adapter', () => {
  it('round trips sanitized state under the existing key', () => {
    const storage = memoryStorage();
    saveState({ profile: { surname: '王' }, favorites: [null], recent: [] }, storage);
    expect(JSON.parse(storage.read()).favorites).toEqual([]);
    expect(loadState(storage).profile).toMatchObject({ surname: '王', count: 20 });
  });

  it('falls back for bad JSON and storage method errors', () => {
    expect(loadState(memoryStorage('{bad'))).toMatchObject({ favorites: [], recent: [] });
    expect(() => loadState({ getItem: () => { throw new Error('denied'); } })).not.toThrow();
    expect(() => saveState({}, { setItem: () => { throw new Error('quota'); } })).not.toThrow();
  });

  it('catches a throwing global localStorage getter', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() { throw new Error('SecurityError'); }
    });
    expect(loadState().profile.count).toBe(20);
    expect(() => saveState({})).not.toThrow();
  });

  it('degrades when localStorage is absent', () => {
    delete globalThis.localStorage;
    expect(loadState().profile.count).toBe(20);
    expect(() => saveState({})).not.toThrow();
  });

  it('makes the app store depend on the infrastructure adapter', async () => {
    const source = await readFile(new URL('../src/store/useAppStore.js', import.meta.url), 'utf8');
    expect(source).toContain("../infrastructure/browser-storage.js");
    expect(source).not.toContain("../domain/storage.js");
  });
});
```

- [ ] **步骤 5：运行并确认适配器测试 RED**

运行：

```bash
npx vitest run tests/browser-storage.test.js --reporter=dot
```

预期：FAIL，提示 `src/infrastructure/browser-storage.js` 不存在。

- [ ] **步骤 6：实现适配器、兼容 facade 和 store 依赖**

创建 `src/infrastructure/browser-storage.js`：

```js
import { createDefaultState, sanitizeState } from '../domain/storage.js';

const KEY = 'mingli-studio-v1';

function resolveStorage(storage) {
  return storage === undefined ? globalThis.localStorage : storage;
}

export function loadState(storage) {
  try {
    const target = resolveStorage(storage);
    if (!target) return createDefaultState();
    const serialized = target.getItem(KEY);
    return serialized ? sanitizeState(JSON.parse(serialized)) : createDefaultState();
  } catch {
    return createDefaultState();
  }
}

export function saveState(state, storage) {
  try {
    const target = resolveStorage(storage);
    if (!target) return;
    target.setItem(KEY, JSON.stringify(sanitizeState(state)));
  } catch {
    // Storage access, serialization and quota failures must not break the app.
  }
}
```

将 `src/storage.js` 改为精确兼容 facade：

```js
export { createFavorite, upsertRecent } from './domain/storage.js';
export { loadState, saveState } from './infrastructure/browser-storage.js';
```

将 `useAppStore.js` 的 I/O 导入改为：

```js
import { loadState, saveState } from '../infrastructure/browser-storage.js';
```

在 `tests/storage.test.js` 增加 facade 导出集合断言：

```js
it('keeps the root storage facade compatible', async () => {
  const storage = await import('../src/storage.js');
  expect(Object.keys(storage).sort()).toEqual([
    'createFavorite', 'loadState', 'saveState', 'upsertRecent'
  ]);
});
```

- [ ] **步骤 7：更新目录文档并运行 GREEN 验证**

在 README 的目录树中将 `domain/storage.js` 描述为默认状态与清洗规则，并增加：

```text
  infrastructure/
    browser-storage.js  # localStorage 读写、序列化与失败降级
```

运行：

```bash
npx vitest run tests/storage-domain.test.js tests/browser-storage.test.js tests/storage.test.js tests/review-report-regressions.test.js --reporter=dot
npm test
npm run build
git diff --check
```

预期：定向存储测试、22 个以上完整测试文件、生产构建全部通过；diff 检查无输出。

- [ ] **步骤 8：提交持久化分层**

```bash
git add src/domain/storage.js src/infrastructure/browser-storage.js src/storage.js src/store/useAppStore.js tests/storage-domain.test.js tests/browser-storage.test.js tests/storage.test.js README.md
git commit -m "refactor(存储): 分离浏览器持久化适配器"
```

### 任务 4：拆分字符、候选与姓名对比模块

**文件：**
- 创建：`tests/generation-module-boundaries.test.js`
- 创建：`src/domain/generation/characters.js`
- 创建：`src/domain/generation/candidates.js`
- 创建：`src/domain/generation/comparison.js`
- 修改：`src/domain/generation.js`
- 修改：`README.md`

- [ ] **步骤 1：编写失败的模块边界测试**

创建 `tests/generation-module-boundaries.test.js`：

```js
import { describe, expect, it } from 'vitest';
import * as facade from '../src/domain/generation.js';
import * as characters from '../src/domain/generation/characters.js';
import { generateNamesForAnalysis } from '../src/domain/generation/candidates.js';
import { compareNameForAnalysis } from '../src/domain/generation/comparison.js';

describe('generation module boundaries', () => {
  it('keeps the facade export set and direct function identities', () => {
    expect(Object.keys(facade).sort()).toEqual([
      'compareNameForAnalysis',
      'estimateStrokesRaw',
      'findOrCreateChar',
      'generateNamesForAnalysis',
      'getSurname',
      'kangxiStrokes'
    ]);
    expect(facade.estimateStrokesRaw).toBe(characters.estimateStrokesRaw);
    expect(facade.findOrCreateChar).toBe(characters.findOrCreateChar);
    expect(facade.getSurname).toBe(characters.getSurname);
    expect(facade.kangxiStrokes).toBe(characters.kangxiStrokes);
    expect(facade.generateNamesForAnalysis).toBe(generateNamesForAnalysis);
    expect(facade.compareNameForAnalysis).toBe(compareNameForAnalysis);
  });

  it('preserves character and surname fallback shapes', () => {
    expect(characters.getSurname('欧阳')).toMatchObject({ text: '欧阳' });
    expect(characters.kangxiStrokes('')).toBe(8);
    expect(characters.findOrCreateChar('𠮷')).toMatchObject({
      char: '𠮷', tone: 0, gender: 'neutral', source: 'estimated'
    });
  });
});
```

- [ ] **步骤 2：运行并确认 RED**

运行：

```bash
npx vitest run tests/generation-module-boundaries.test.js --reporter=dot
```

预期：FAIL，提示三个 `generation/` 叶子模块不存在。

- [ ] **步骤 3：移动字符和姓氏职责**

创建 `generation/characters.js`，将原文件的 `charMap` 初始化和以下函数体原样移入：`kangxiStrokes`、`getSurname`、`findOrCreateChar`、`resolveElementForText`、`estimateElement`。使用直接父级导入：

```js
import { ELEMENTS, SURNAMES, CHARACTERS } from '../data.js';
import { STROKES, estimateStrokesRaw } from '../strokes.js';
import { positiveMod } from '../constants.js';

export { estimateStrokesRaw };
```

`charMap` 只在该文件初始化一次；其他生成模块只导入这里的函数。

- [ ] **步骤 4：移动候选生成职责**

创建 `generation/candidates.js`，原样移入 `generateNamesForAnalysis`、`getCandidateChars`、`selectTopCandidates`、`diversifyTopNames`、`getSwappedPairName`，并使用：

```js
import { CHARACTERS } from '../data.js';
import { clampInt } from '../constants.js';
import { isProfessionalMeaning } from '../meaning.js';
import { hasBadWord, scoreName } from '../scoring/index.js';
import { findOrCreateChar, getSurname } from './characters.js';
```

保持候选排序比较器、多样化三轮计数、颠倒名排除、避讳过滤顺序和 `analysis` 对象引用不变。

- [ ] **步骤 5：移动姓名对比职责并建立 facade**

创建 `generation/comparison.js`，原样移入 `compareNameForAnalysis` 和所有目标名解析 helper，使用单向依赖：

```js
import { buildCompareVerdict, scoreName } from '../scoring/index.js';
import { findOrCreateChar, getSurname } from './characters.js';
import { generateNamesForAnalysis } from './candidates.js';

const MAX_GIVEN_CHARS = 2;
```

将 `src/domain/generation.js` 完整替换为：

```js
export {
  estimateStrokesRaw,
  findOrCreateChar,
  getSurname,
  kangxiStrokes
} from './generation/characters.js';
export { generateNamesForAnalysis } from './generation/candidates.js';
export { compareNameForAnalysis } from './generation/comparison.js';
```

叶子模块不得反向导入 facade。

- [ ] **步骤 6：更新文档并验证 GREEN**

在 README 的 domain 目录树中把 `generation.js` 标为兼容 facade，并列出 `generation/characters.js`、`candidates.js`、`comparison.js`。

运行：

```bash
npx vitest run tests/generation-module-boundaries.test.js tests/generation-helpers.test.js tests/generation-pipeline.test.js tests/naming-workflow.test.js tests/compare-engine.test.js tests/review-report-regressions.test.js --reporter=dot
npm test
npm run build
git diff --check
```

预期：边界测试和所有生成/对比回归通过，完整测试与构建通过，diff 检查无输出。

- [ ] **步骤 7：提交生成模块拆分**

```bash
git add src/domain/generation.js src/domain/generation tests/generation-module-boundaries.test.js README.md
git commit -m "refactor(生成): 拆分字符候选与对比模块"
```

### 任务 5：拆分评分组件与评分编排

**文件：**
- 创建：`tests/scoring-core-characterization.test.js`
- 创建：`tests/scoring-components.test.js`
- 创建：`src/domain/scoring/components.js`
- 修改：`src/domain/scoring/core.js`
- 修改：`README.md`

- [ ] **步骤 1：先用 characterization 锁定当前 scoreName 结构**

创建 `tests/scoring-core-characterization.test.js`：

```js
import { describe, expect, it } from 'vitest';
import { createNamingContext } from '../src/application/naming-workflow.js';
import { findOrCreateChar, getSurname } from '../src/domain/generation.js';
import { scoreName } from '../src/domain/scoring/core.js';

const PROFILE = {
  surname: '李', gender: 'male', birthDate: '1990-05-15', birthHour: 9,
  useTrueSolarTime: false, birthLongitude: 116, style: 'balanced', count: 20
};

describe('scoreName characterization', () => {
  it('preserves the public result shape and weighted breakdown', () => {
    const { analysis } = createNamingContext(PROFILE);
    const result = scoreName(
      getSurname('李'),
      ['清', '言'].map(findOrCreateChar),
      analysis
    );
    expect(Object.keys(result)).toEqual([
      'fullName', 'surname', 'givenName', 'baseScore', 'score',
      'confidence', 'confidencePenalty', 'grade', 'elements', 'strokes',
      'wuge', 'sancai', 'sancaiEval', 'wugeLucky', 'breakdown',
      'shenShaBonus', 'hexagramBonus', 'daYunBonus', 'zodiacBonus',
      'hexagram', 'yongJiHit', 'scoringModel', 'assessment',
      'estimatedChars', 'meaning', 'note'
    ]);
    expect(result.baseScore).toBe(68);
    expect(result.confidence).toBe(100);
    expect(result.breakdown).toEqual({
      yongJi: 100, element: 44, pattern: 53, bridge: 30,
      climate: 78, wuge: 58, phonetic: 86, sancai: 84,
      meaning: 54, shape: 66, strokes: 58
    });
    expect(result.breakdown.strokes).toBe(result.breakdown.wuge);
    expect(result.score).toBeGreaterThanOrEqual(20);
    expect(result.score).toBeLessThanOrEqual(98);
  });
});
```

- [ ] **步骤 2：运行 characterization 并确认旧实现 GREEN**

运行：

```bash
npx vitest run tests/scoring-core-characterization.test.js --reporter=dot
```

预期：1 项通过；如果数值与本计划不一致，先核验 fixture 和当前基线，不得直接修改期望迎合实现。

- [ ] **步骤 3：为新评分组件边界编写失败测试**

创建 `tests/scoring-components.test.js`：

```js
import { describe, expect, it } from 'vitest';
import {
  buildNote,
  calcNameConfidence,
  getGrade,
  scoreElement
} from '../src/domain/scoring/components.js';

describe('scoring components', () => {
  it('keeps representative component results stable', () => {
    expect(scoreElement(['木', '火'], ['木', '火', '水'])).toBe(90);
    expect(calcNameConfidence([{ source: 'estimated' }])).toBe(78);
    expect(getGrade(90)).toBe('优选');
    expect(getGrade(80)).toBe('稳妥');
    expect(buildNote([{ element: '木' }], ['木', '水'], 90))
      .toBe('补木、水，名中取木，综合优选。');
  });
});
```

- [ ] **步骤 4：运行并确认组件测试 RED**

运行：

```bash
npx vitest run tests/scoring-components.test.js --reporter=dot
```

预期：FAIL，提示 `src/domain/scoring/components.js` 不存在。

- [ ] **步骤 5：移动评分组件函数**

创建 `src/domain/scoring/components.js`，将以下现有函数定义整体移入且不修改函数体，并在文件末尾精确导出：

```js
export {
  buildNote,
  buildYongJiHit,
  calcNameConfidence,
  getGrade,
  scoreBridgeContribution,
  scoreClimateAlignment,
  scoreDaYunBonus,
  scoreElement,
  scoreMeaning,
  scorePatternAlignment,
  scoreShape,
  scoreShenShaBonus,
  scoreWuge,
  scoreYongJiCore,
  scoreZodiacBonus
};
```

`getTenGodPair` 与 `getFavorableTenGods` 随 `scorePatternAlignment` 移入但保持私有。组件模块直接依赖：

```js
import {
  BRANCH_ELEMENTS,
  ELEMENT_CYCLE,
  ELEMENT_RESTRAINT,
  STEM_COMBINE_ELEMENT,
  clampInt
} from '../constants.js';
import { scoreGlyphBalance } from '../glyph.js';
import { formatProfessionalMeaning } from '../meaning.js';
import { countLuckyWuge, elementRelation } from '../wuge.js';
import { getZodiacPrefs } from '../zodiac.js';
```

- [ ] **步骤 6：让 core 只负责编排和公开结论**

从 `components.js` 直接导入上述 15 个导出。`core.js` 保留 `scoreName`、`hasBadWord`、`buildVerdict`、`buildCompareVerdict`，以及编排所需的五格、卦象、音律、诊断和文案导入；删除未使用的 `STEM_YINYANG`、`STEM_ELEMENTS`、`elementForTenGod`、`checkZodiacChar`、`getGlyphDescription`、`buildToneText`。

`src/domain/scoring/index.js` 不修改，继续：

```js
export { scoreName, hasBadWord, buildVerdict, buildCompareVerdict } from './core.js';
```

组件模块不得导入 `core.js` 或 `scoring/index.js`。

- [ ] **步骤 7：更新文档并运行 GREEN 验证**

在 README 的 scoring 目录树中把 `core.js` 描述改为评分结果编排，并新增 `components.js` 评分组件说明。

运行：

```bash
npx vitest run tests/scoring-core-characterization.test.js tests/scoring-components.test.js tests/bug-fixes.test.js tests/yongji-advanced.test.js tests/strategy.test.js tests/domain-improvements.test.js --reporter=dot
npm test
npm run build
git diff --check
```

预期：评分定向测试、完整测试、生产构建全部通过；diff 检查无输出。

- [ ] **步骤 8：提交评分拆分**

```bash
git add src/domain/scoring/core.js src/domain/scoring/components.js tests/scoring-core-characterization.test.js tests/scoring-components.test.js README.md
git commit -m "refactor(评分): 分离评分组件与结果编排"
```

### 任务 6：整体验证与最终审查

**文件：**
- 修改：无；仅验证任务 1–5 的累计结果。

- [ ] **步骤 1：运行完整单元测试**

```bash
npm test
```

预期：所有测试文件与测试项通过，0 failures。

- [ ] **步骤 2：运行生产构建**

```bash
npm run build
```

预期：Vite 退出码 0；允许已记录的数据 chunk 大小警告，不允许编译错误。

- [ ] **步骤 3：运行可信 E2E 门禁**

```bash
npm run test:e2e -- --workers=1
```

预期：命令先成功重建 `dist`，再启动独占 preview，6/6 浏览器测试通过。

- [ ] **步骤 4：核验接口、工作树和 diff**

```bash
git diff --check
git status --short --branch
git log --oneline --decorate main..HEAD
```

预期：diff 检查无输出；分支为 `codex/quality-boundaries`；仅存在本计划提交且没有未提交文件。

- [ ] **步骤 5：请求最终代码审查**

审查范围使用 `main` 到 `HEAD`，逐项核对设计规格：E2E/发布 fail-closed、存储降级、generation facade、scoring 返回结构、README 和所有测试证据。任何 Critical 或 Important 问题必须修复并重新运行受影响验证后，才能进入分支收尾。
