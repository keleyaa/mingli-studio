# CI 权限边界设计

状态：已实施并完成在线验证

确认日期：2026-07-27

## 目标

让 pull request 与普通测试流程只获得读取仓库所需的最小权限，并把 GitHub Pages 发布权限限制在通过测试后的专用部署 job。部署必须继续使用测试 job 构建并上传的同一份 `dist`，不得在部署阶段重新构建。

## 实施前问题

`.github/workflows/ci.yml` 在工作流顶层声明 `pages: write` 与 `id-token: write`。因此 `test-and-build` 在 push 和 pull request 中都会继承发布权限，超出运行审计、单元测试、构建和 E2E 所需的范围。

实施前 `Configure Pages` 步骤位于 `test-and-build`，但其输出未被后续步骤或 `vite.config.js` 使用。Vite 的 `base` 固定为 `/`，Pages 制品由 `actions/upload-pages-artifact@v3` 直接打包上传。

## 选定方案

1. 删除工作流顶层 `permissions`。
2. 在 `test-and-build` job 上显式声明 `contents: read`。
3. 保留测试、构建、E2E 与 `actions/upload-pages-artifact@v3` 在同一个 job 中，且制品上传只在 `main` push 时运行。
4. 删除未被消费的 `actions/configure-pages@v4` 步骤。
5. 保留独立 `deploy` job，并仅在该 job 上授予 `pages: write` 与 `id-token: write`。该 job 依赖 `test-and-build`，只部署前一 job 上传的 `github-pages` 制品。

`actions/deploy-pages@v4` 的官方说明要求部署 job 至少拥有 `pages: write` 与 `id-token: write`，并建议使用依赖构建 job 的专用部署 job。本设计遵循该边界，不向测试 job 暴露发布权限。

## 测试边界

`tests/release-gates.test.js` 增加结构性合同，分别提取 `test-and-build` 与 `deploy` 的 YAML job 块，并验证：

- 工作流没有顶层 `permissions`。
- `test-and-build` 只有 `contents: read`，不含 Pages/OIDC 写权限。
- `test-and-build` 不再运行 `actions/configure-pages@v4`，但仍上传已测试的 Pages 制品。
- `deploy` 仍依赖 `test-and-build`，且拥有部署所需的两项写权限。

该测试只锁定权限和制品流，不尝试实现通用 YAML 解析器，也不改变现有构建、发布触发器、研究 Gate 或运行时代码。

## 在线发布校验补充

2026-07-27 首次推送后的 `test-and-build` 与 Pages 制品上传成功，但 `github-pages` 环境只允许旧 `gh-pages` 分支，拒绝由 `main` 触发的 deploy。仓库环境策略已切换为只允许 `main`，同一次 Actions 运行的失败 job 重跑后成功部署。

部署后的真实入口进一步暴露了项目站点路径问题：`base: '/'` 使 `/mingli-studio/index.html` 请求 `https://keleyaa.github.io/assets/`，而制品实际位于 `/mingli-studio/assets/`。最终改用可移植的 `base: './'`，由 `tests/vite-config.test.js` 锁定；本地预览、CI 和 Pages 继续使用同一份 `dist`，没有在 deploy job 中重新构建。

最终发布修复提交 `6ecdc83` 对应的 [Actions 运行 30236230461](https://github.com/keleyaa/mingli-studio/actions/runs/30236230461) 中，`test-and-build` 与 `deploy` 均成功。在线入口、预览和生成阶段分别验证了轻量首屏、analysis runtime 与 naming runtime/data 的按需加载，全部资源返回 200，浏览器没有错误或警告。

## 非目标与残余问题

- 不修改依赖版本、`package-lock.json` 或现有 `npm audit` 门禁。
- 不处理首屏代码拆分或约 `2.2 MB` 的 legacy 数据块。
- 本权限边界变更本身不合并 `codex/performance-and-surname-boundaries` 的旧设计提交；该分支随后由新的性能规格明确取代并清理。
- 设计批准时不预先声明 GitHub 工作流已运行；实际远端结果以本节在线发布校验补充和最终性能计划记录为准。
