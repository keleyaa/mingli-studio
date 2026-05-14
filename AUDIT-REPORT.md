# 明理起名工作台 — 第六轮深度审计报告

> **审计日期**: 2026-05-15
> **审计方法**: 逐函数逐行逻辑验证 + 跨模块契约检查 + 显示值与实际值对照
> **状态**: 🟡 69 测试全绿 / 发现 4 个真实问题 / 0 个阻塞

---

## 🔒 门禁状态

| 门禁 | 结果 |
|------|------|
| ① 静态检查 | ✅ git clean / 0 vulns |
| ② 单元测试 | ✅ 69/69 (9文件) |
| ③ 构建验证 | ✅ 196ms |
| ④ E2E 测试 | ✅ 3/3 (11.0s) |
| ⑤ 人工复核 | 🟡 发现 4 个问题 |

---

## 🐛 发现问题清单

### BUG-1: buildYongJiHit 显示值与实际评分不一致

| 属性 | 值 |
|------|-----|
| **文件** | `src/scoring.js` |
| **位置** | `buildYongJiHit` 函数（约第 220-230 行） vs `scoreYongJi` 函数（约第 133-141 行） |
| **严重度** | 🟡 中 — UI 显示误导用户，但不影响实际评分计算 |

**问题描述**：`buildYongJiHit` 生成的用户可见文本中的加减分数字与实际 `scoreYongJi` 计算逻辑不一致。

**证据**：

`scoreYongJi` (scoring.js:133-141) — 实际加减分：
```js
if (yongJi.yongShen?.includes(element)) score += 6;   // 用神命中 +6
if (yongJi.xiShen?.includes(element)) score += 4;       // 喜神命中 +4
if (yongJi.jiShen?.includes(element)) score -= 14;      // 忌神命中 -14
```

`buildYongJiHit` (scoring.js:~220) — 用户可见文本：
```js
if (result.yong.length) parts.push(`用神命中${...}(+14)`);  // 显示 +14，实际 +6
if (result.xi.length) parts.push(`喜神命中${...}(+8)`);     // 显示 +8，实际 +4
if (result.ji.length) parts.push(`⚠ 忌神${...}(-28)`);     // 显示 -28，实际 -14
```

**影响**：用户在"专业研判"中看到的加减分数字（+14/+8/-28）是实际计算值（+6/+4/-14）的约 2 倍，造成困惑。

**修复**：将显示文本改为实际值，或添加"per 字"说明。

---

### BUG-2: scoreElement 接受但未使用 yongJi 参数

| 属性 | 值 |
|------|-----|
| **文件** | `src/scoring.js` |
| **位置** | `scoreElement` 函数签名，第 ~106 行 |
| **严重度** | 🟢 低 — 死参数，不影响功能但降低代码可读性 |

**问题描述**：`scoreElement(elements, needs, yongJi)` 接受第三个参数 `yongJi`，但函数体内从未引用该参数。

**证据**：
```js
// scoring.js:106 — 函数签名
function scoreElement(elements, needs, yongJi) {
  const primary = needs[0];
  const secondary = needs[1];
  const tertiary = needs[2];
  // ... yongJi 从未出现在函数体中
}

// scoring.js:22 — 调用点
element: scoreElement(elements, analysis.needs, analysis.yongJi),
```

**影响**：无运行时影响。但会让读者误以为五行评分考虑了用神（实际用神影响通过独立的 `scoreYongJi` 加成实现）。

**修复**：移除 `yongJi` 参数，或添加注释说明有意分离。

---

### BUG-3: getSurnamePinyin 始终返回空字符串

| 属性 | 值 |
|------|-----|
| **文件** | `src/scoring.js` |
| **位置** | `getSurnamePinyin` 函数，约第 330 行 |
| **严重度** | 🟢 低 — 导致姓氏声调连读变调检测永久失效 |

**问题描述**：`getSurnamePinyin` 始终返回 `''`（代码注释写"extend later"），导致 `scorePhonetic` 中的姓氏声调沙地检测代码路径永久不触发。

**证据**：
```js
// scoring.js:~330
function getSurnamePinyin(text) {
  return ''; // Surname pinyin not tracked in current data; extend later
}

// scoring.js:~250 — 受影响的代码（永不执行）
const surnamePinyin = getSurnamePinyin(surnameText);
if (surnameText.length === 1 && surnamePinyin && tones[0] === 3) {
    const surnameTone = getPinyinTone(surnamePinyin);
    if (surnameTone === 3) score += 4;  // 此分支死代码
}
```

**影响**：姓氏为三声 + 名字首字为三声的"上声连读变调"（如 李(lǐ) + 婉(wǎn) → 实际读 líwǎn）的正向加分永远不会触发。后续的 `if (tones[0] === 3) score -= 4` 仍然会执行惩罚逻辑，但缺少了沙地加分。

**修复**：为 SURNAMES 数据添加 pinyin 字段，或暂时用简化逻辑。

---

### BUG-4: scoreTenGodCompatibility 的 clamp 下界不可达

| 属性 | 值 |
|------|-----|
| **文件** | `src/scoring.js` |
| **位置** | `scoreTenGodCompatibility` 函数，约第 168 行 |
| **严重度** | 🟢 极低 — 死代码，无功能影响 |

**问题描述**：`clampInt(score, -4, -4, 8)` 的 min=-4 永远不可达，因为函数体内只有 `score += 8` 操作（只增不减）。

**证据**：
```js
function scoreTenGodCompatibility(elements, dayStem, dayElement, pattern) {
  if (!dayStem || !dayElement || !pattern) return 0;
  let score = 0;
  for (const e of elements) {
    const tg = getTenGod(dayElement, e, dayStem);
    const favorable = getFavorableTenGods(pattern.pattern);
    if (favorable.includes(tg)) score += 8;  // 只能增加，不会减少
  }
  return clampInt(score, -4, -4, 8);  // min=-4 不可达 → 死代码
}
```

**影响**：无。但暗示设计者可能原计划有扣分逻辑但未实现。

---

## 📊 其他审查发现（非 Bug）

### 设计观察

| # | 描述 | 类型 |
|---|------|------|
| O-1 | `deriveYongJi` 身旺分支的 `xiShen` 计算在过滤后必然为空（因 wealth/restrainer 已被包含在 yongShen 中），仅通过调候补充 | 设计意图明确，但可加注释 |
| O-2 | `scoreDaYunBonus` 的 `relevantDaYun` 收集逻辑在第一条件不匹配时（如新生儿），纯靠第二条件收集未来大运 | 边界情况处理正确 |
| O-3 | `selectTopCandidates` 在 `rest.length < (limit - eliteCount)` 时，`Math.floor` 得 0→`Math.max(1,0)`=1，全量采样 | 边界处理正确 |
| O-4 | `estimateStrokesRaw` 已有 `cp == null` 守卫（line 12），空串安全返回 8 | 之前误报已纠正 |
| O-5 | `getCandidateChars` 过滤后若为空，`generateNames` 返回 0 个候选，UI 显示"当前没有可展示的名字" | 降级处理正确 |
| O-6 | `getFavorableTenGods` 使用的十神类别（'比劫'/'食伤'等）与 `getTenGod` 返回值一致 | 契约匹配正确 |

---

## 🧪 测试覆盖完整度

| 模块 | 直接测试 | 间接测试 | 缺口 |
|------|---------|---------|------|
| bazi.js | engine.test.js (19) | shensha.test.js (8) | 均太阳时/节气边界单独测试 |
| scoring.js | scoring.test.js (8) | engine.test.js | BUG-1/2/3/4 无测试覆盖 |
| generation.js | engine.test.js (19) | strategy.test.js (3) | 空字符集降级路径无测试 |
| wuge.js | wuge.test.js (9) | scoring.test.js | 充分 |
| hexagram.js | hexagram.test.js (5) | — | 充分 |
| zodiac.js | zodiac.test.js (7) | — | 充分 |
| glyph.js | glyph.test.js (7) | — | 充分 |
| storage.js | storage.test.js (3) | — | 充分 |
| app.js | e2e/app.spec.js (3) | — | 错误状态渲染无测试 |

---

## 🔧 修复优先级

| 优先级 | Bug | 修复工作量 |
|--------|-----|-----------|
| P1 中 | BUG-1: buildYongJiHit 显示值 ≠ 实际值 | 改 3 个字符串 (~1分钟) |
| P3 低 | BUG-2: scoreElement 死参数 | 删 1 个参数 (~30秒) |
| P3 低 | BUG-3: getSurnamePinyin 返回空 | 需补充数据或简化逻辑 (~30分钟) |
| P4 极低 | BUG-4: clamp 下界不可达 | 改 1 个参数或加注释 (~10秒) |

---

## 🟢 已验证正确的关键算法

| 算法 | 验证方法 |
|------|---------|
| 四柱计算（立春换年/节气换月） | 单元测试 + 代码审查 |
| 十神推导（10种） | `calcTenGod` 五行+阴阳双维度验证 |
| 空亡计算（旬首+10/+11） | 公式验证：[支-干] mod 12 → 旬首 |
| 真太阳时（均时差+经度校正） | 公式与天文学标准一致 |
| 格局判定（正格→建禄月刃→特殊→杂格） | 优先级链验证 |
| 用神推导（身旺克泄耗/身弱生扶+调候） | 五行关系链验证 |
| 六维评分权重（Σ=1.00） | 算术求和 = 0.28+0.14+0.28+0.12+0.08+0.10 = 1.00 |
| 五格公式（单/双/三名） | 9 个单元测试覆盖 |
| 81 数理模运算 `(n-1)%81+1` | 测试覆盖 82≡1, 162≡81 |
| 125 三才自动生成 `5³=125` | 运行时验证 |
| 64 卦唯一性 | 64 个 getHexagram(n) 返回不重复卦名 |
| 六冲关系验证 | zodiac.test.js 验证 6 对 |

---

## 复验命令

```bash
cd /Users/li/Desktop/MingLiStudio
npx vitest run                          # 69 passed
npx vite build                          # built in XXXms
npx playwright test --reporter=list     # 3 passed
```

---

> **报告生成**: GitHub Copilot (DeepSeek V4 Pro)
> **审计轮次**: 第 6 轮（深度逻辑 + 显示值对照）
> **结论**: 4 个非阻塞问题 / 核心算法正确 / 69 测试全绿
