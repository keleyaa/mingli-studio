# 证据门禁

本目录中带 .gate.md 后缀的文件是唯一机器状态源。它们决定 Q-01 至 Q-04、生产输入、候选生成、计算核心 Alpha 与自动解除是否仍被阻塞。

当前 gate：

- [一手数据来源门禁](./2026-07-25-primary-data-source-verification.gate.md)
- [历法来源门禁](./2026-07-25-calendar-source-verification.gate.md)
- [证据闭合索引门禁](./2026-07-25-evidence-closure-index.gate.md)

格式、字段顺序、枚举和拒绝语法见 [Evidence Gate Format v1](./GATE-FORMAT-v1.md)。CI 或本地校验使用 npm run test:evidence。

相邻的长篇 Markdown 文件是支持说明，不是状态源：

- [一手数据来源核验说明](./2026-07-25-primary-data-source-verification.md)
- [历法来源核验说明](./2026-07-25-calendar-source-verification.md)
- [证据闭合索引说明](./2026-07-25-evidence-closure-index.md)
- [Q-01 字库字段来源与可重放审计](./2026-07-26-character-data-source-audit.md)
- [Q-02 行政区与经纬度数据源审计](./2026-07-26-geodata-source-audit.md)
- [Q-03/Q-04 农历、闰月与节气交界独立来源审计](./2026-07-26-calendar-lunar-independent-audit.md)
- [Q-03/Q-04 历法时间边界支持性审计](./2026-07-26-calendar-time-boundary-audit.md)
- [Q-04 中国历史 DST 一手来源侦察](./2026-07-26-dst-primary-source-reconnaissance.md)
- [Q-05 传统文本与规则来源审计](./2026-07-26-traditional-rule-source-audit.md)
- [Q-03/Q-05 子初换日规则来源侦察](./2026-07-26-zi-hour-rule-source-reconnaissance.md)

长篇说明可以记录来源背景、访问观察、许可缺口和下一步，但不能以自然语言、表格、链接存在或索引存在自动解除阻塞。若 gate 与说明存在表述差异，以 gate 为准；说明不得覆盖 gate 的 denied 或 blocked 值。

所有 gate 使用受限的可见文本子集，不是通用 Markdown。HTML、注释、实体、格式化文本、代码、历史章节、隐藏容器、自由正文、未知字段、重复字段与乱序字段均会使解析失败。解析器不模拟 CSS 或浏览器可见性。
