# 明理起名工作台

本项目是一个本地运行的中文起名工作台，包含信息录入、命名生成、原名对比、收藏和最近推演记录。当前版本为从零重建后的原生 Vite 应用，不依赖旧实现中的 Alpine、Worker、IndexedDB 或 PWA 结构。

## 开发命令

```bash
npm install
npm run dev
npm test
npm run build
npm run test:e2e
```

## 设计取向

- 默认生成 20 个候选名。
- 所有推演都在浏览器本地完成。
- 核心算法以五行补益、音律、笔画数理、寓意和字形均衡为评分维度。
- 数据持久化使用 `localStorage`，避免异步数据库和 Worker 数据克隆问题。
- 端到端测试覆盖“录入到工作台、重新生成、收藏、原名对比”主路径。

## 目录

```text
src/
  app.js       # 页面渲染和交互
  data.js      # 字库、姓氏、风格和五行基础数据
  engine.js    # 分析、生成、评分、对比核心
  storage.js   # 本地持久化
  style.css    # 响应式界面样式
tests/
  engine.test.js
  storage.test.js
  e2e/app.spec.js
```
