# CI 权限边界实现计划

> **面向 AI 代理的工作者：** 必需子技能：使用 superpowers:subagent-driven-development（推荐）或 superpowers:executing-plans 逐任务实现此计划。步骤使用复选框（`- [ ]`）语法来跟踪进度。

**目标：** 将 Pages/OIDC 写权限限制到部署 job，同时保留“已测试制品即部署制品”的发布链。

**架构：** `test-and-build` 仅使用 `contents: read`，完成审计、测试、构建、E2E 和 Pages 制品上传。`deploy` 依赖该 job，只持有 `pages: write` 与 `id-token: write`，并部署前一 job 的制品。

**技术栈：** GitHub Actions YAML、Vitest、Vite、Playwright

---

## 文件职责

- 修改：`tests/release-gates.test.js`，增加 job 级权限和制品流结构合同。
- 修改：`.github/workflows/ci.yml`，收紧测试 job 权限并删除未使用的 Pages 配置步骤。
- 参考：`docs/superpowers/specs/2026-07-27-ci-permission-boundaries-design.md`，记录批准后的架构与非目标。

### 任务 1：锁定最小权限结构

**文件：**

- 修改：`tests/release-gates.test.js`
- 测试：`tests/release-gates.test.js`

- [x] **步骤 1：新增 YAML job 块提取辅助函数**

在测试文件中增加以下函数，只识别当前工作流的两空格 job 缩进：

```js
function readJobBlock(ci, jobName) {
  const lines = ci.split('\n');
  const start = lines.indexOf(`  ${jobName}:`);
  if (start === -1) return '';

  const nextJobOffset = lines
    .slice(start + 1)
    .findIndex((line) => /^  [a-zA-Z0-9_-]+:$/.test(line));
  const end = nextJobOffset === -1 ? lines.length : start + 1 + nextJobOffset;
  return lines.slice(start, end).join('\n');
}
```

- [x] **步骤 2：编写失败的权限边界测试**

在现有 `blocks Pages deployment on the test-and-build job` 测试中读取两个 job 块，并增加以下断言：

```js
const testJob = readJobBlock(ci, 'test-and-build');
const deployJob = readJobBlock(ci, 'deploy');

expect(ci).not.toMatch(/^permissions:/m);
expect(testJob).toContain('    permissions:\n      contents: read');
expect(testJob).not.toContain('pages: write');
expect(testJob).not.toContain('id-token: write');
expect(testJob).not.toContain('actions/configure-pages@v4');
expect(testJob).toContain('actions/upload-pages-artifact@v3');
expect(deployJob).toContain('needs: test-and-build');
expect(deployJob).toContain('      pages: write');
expect(deployJob).toContain('      id-token: write');
expect(deployJob).toContain('actions/deploy-pages@v4');
```

- [x] **步骤 3：运行测试验证 RED**

运行：

```bash
npx vitest run tests/release-gates.test.js --maxWorkers=1 --reporter=dot
```

预期：权限边界测试失败，原因是当前工作流仍有顶层 `permissions`，且测试 job 仍包含 `actions/configure-pages@v4`。

### 任务 2：实施 job 级权限隔离

**文件：**

- 修改：`.github/workflows/ci.yml`
- 测试：`tests/release-gates.test.js`

- [x] **步骤 1：删除顶层发布权限并限制测试 job**

删除工作流顶层 `permissions`，在 `test-and-build` 下加入：

```yaml
    permissions:
      contents: read
```

- [x] **步骤 2：删除未使用的 Pages 配置步骤**

删除以下步骤，保留紧随其后的制品上传步骤及其 `main` push 条件：

```yaml
      - name: Configure Pages
        if: github.event_name == 'push' && github.ref == 'refs/heads/main'
        uses: actions/configure-pages@v4
```

`deploy` job 的 `needs: test-and-build`、`pages: write`、`id-token: write`、environment 与 `actions/deploy-pages@v4` 保持不变。

- [x] **步骤 3：运行聚焦测试验证 GREEN**

运行：

```bash
npx vitest run tests/release-gates.test.js --maxWorkers=1 --reporter=dot
```

预期：`tests/release-gates.test.js` 全部通过。

- [x] **步骤 4：提交实现**

```bash
git add .github/workflows/ci.yml tests/release-gates.test.js
git commit -m "ci: 收紧 Pages 发布权限"
```

### 任务 3：完整验证与交付

**文件：**

- 验证：`.github/workflows/ci.yml`
- 验证：`tests/release-gates.test.js`

- [x] **步骤 1：运行研究门禁与全量单元测试**

运行：

```bash
npm run test:evidence
npx vitest run --maxWorkers=1 --reporter=dot
```

预期：研究门禁和全部 Vitest 测试通过，现有 Gate 状态不变。

- [x] **步骤 2：运行构建与浏览器回归**

运行：

```bash
npm run build
npx playwright test --reporter=line
```

预期：Vite 构建退出码为 `0`，Playwright 全部通过；既有大数据块警告可以保留，但不得误报为已解决。

- [x] **步骤 3：检查 CI 审计现状与差异**

运行：

```bash
npm audit --audit-level=moderate
git diff --check
git status --short
```

本计划核验时，`npm audit` 因当时锁文件中的 `postcss` 与 Vite 漏洞返回非零，因此按原范围记录为独立阻塞项，没有在权限任务中夹带依赖升级。后续依赖修复已将 `@vitejs/plugin-vue` 升级到 `6.0.5`、Vite 升级到 `8.0.16`，并重新解析到 `postcss@8.5.23`；同时将已经停止维护的 Node 20 CI 运行时迁移到 Node 24，并在 `package.json` 声明 Node `>=22.12.0`。全新 `npm ci` 与 `npm audit --audit-level=moderate` 均通过，该阻塞不再是当前残余风险。

- [x] **步骤 4：请求规格合规与代码质量审查**

审查必须确认 job 权限隔离、同一制品链、无历史计划或研究 Gate 变更，且不存在未解决的高严重性问题。

实际结果：规格审查与代码质量审查均通过；研究门禁 `84/84`、全量 Vitest `432/432`、Vite 构建和 Playwright `15/15` 通过。构建仍保留约 `2.2 MB` 的 legacy 数据块警告，GitHub Pages 尚未在线运行验证。

- [x] **步骤 5：合并并清理**

在本分支验证与审查通过后，将其快进合并到本地 `main`，再次运行聚焦测试，并移除已完成的 worktree 与分支。不得删除仍未合并的 `codex/performance-and-surname-boundaries` worktree。

实际结果：`codex/ci-permission-boundaries` 已快进合并到本地 `main`；合并后的全量 Vitest `432/432` 通过。已移除并 prune 该 worktree，随后删除已合并分支；`codex/performance-and-surname-boundaries` worktree 保持不变。
