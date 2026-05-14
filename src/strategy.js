// Multi-strategy naming framework
// Four core strategies: 补益, 克泄, 调候, 通关
import { ELEMENT_CYCLE, ELEMENT_RESTRAINT } from './constants.js';

export function deriveNamingStrategy(dayStrength, yongJi, energy, pillars) {
  if (!dayStrength || !yongJi || !energy) return fallbackStrategy();

  const { level, dayElement } = dayStrength;
  const strategies = [];

  // Strategy 1: 补益 (Supplement) — always applicable
  const supplement = buildSupplementStrategy(energy, yongJi);
  strategies.push(supplement);

  // Strategy 2: 克泄 (Drain) — when 身旺
  if (level === '偏旺' || level === '中和偏旺') {
    const drain = buildDrainStrategy(dayElement, yongJi);
    strategies.push(drain);
  }

  // Strategy 3: 调候 (Climate) — when climate data exists
  if (yongJi.climate?.elements?.length) {
    const climate = buildClimateStrategy(yongJi);
    strategies.push(climate);
  }

  // Strategy 4: 通关 (Bridge) — when element clash detected
  const bridge = buildBridgeStrategy(energy, yongJi, pillars);
  if (bridge) strategies.push(bridge);

  // Select primary strategy based on day strength
  let primary;
  if (level === '偏旺' || level === '中和偏旺') {
    // Prefer drain over supplement, climate if available
    primary = strategies.find(s => s.id === 'climate') ||
              strategies.find(s => s.id === 'drain') ||
              strategies[0];
  } else if (level === '偏弱' || level === '中和偏弱') {
    // Prefer supplement
    primary = strategies.find(s => s.id === 'supplement') || strategies[0];
  } else {
    // 中和: prefer climate, then supplement
    primary = strategies.find(s => s.id === 'climate') ||
              strategies.find(s => s.id === 'supplement') || strategies[0];
  }

  return {
    primary,
    alternatives: strategies.filter(s => s.id !== primary.id),
    all: strategies,
    summary: buildStrategySummary(primary, level, dayElement)
  };
}

function buildSupplementStrategy(energy, yongJi) {
  const sorted = Object.entries(energy)
    .sort(([, a], [, b]) => a - b)
    .map(([e]) => e);

  return {
    id: 'supplement',
    name: '补益',
    description: '补命局最弱元素，增强日主根基',
    targetElements: sorted.slice(0, 3),
    weight: { primary: 5, secondary: 3, tertiary: 1 },
    reasoning: `命局${sorted[0]}最弱，优先补${sorted.slice(0, 2).join('、')}`,
    yongJiAlign: checkYongJiAlign(sorted.slice(0, 3), yongJi)
  };
}

function buildDrainStrategy(dayElement, yongJi) {
  // 身旺 → 泄 (用食伤=我生者) + 克 (用财星=我克者)
  const sheng = ELEMENT_CYCLE[dayElement]; // 食伤
  const ke = ELEMENT_RESTRAINT[dayElement]; // I restrain → 财星
  const targets = [sheng, ke].filter(Boolean);

  return {
    id: 'drain',
    name: '克泄',
    description: '身旺宜克泄耗，以食伤泄秀或财星耗身',
    targetElements: targets,
    weight: { primary: 5, secondary: 3, tertiary: 1 },
    reasoning: `日主${dayElement}偏旺，宜取${sheng}(泄秀)或${ke}(耗身)`,
    yongJiAlign: checkYongJiAlign(targets, yongJi)
  };
}

function buildClimateStrategy(yongJi) {
  const elements = yongJi.climate.elements || [];
  return {
    id: 'climate',
    name: '调候',
    description: '基于穷通宝鉴的季节性气候调整',
    targetElements: elements,
    weight: { primary: 5, secondary: 3, tertiary: 1 },
    reasoning: yongJi.climate.detail || '调候取用',
    yongJiAlign: checkYongJiAlign(elements, yongJi)
  };
}

function buildBridgeStrategy(energy, yongJi, pillars) {
  // Detect element clashes: find the two most extreme elements
  const sorted = Object.entries(energy).sort(([, a], [, b]) => b - a);
  const strongest = sorted[0][0];
  const weakest = sorted[4][0];

  // Check if strongest restrains weakest
  if (ELEMENT_RESTRAINT[strongest] !== weakest) return null;

  // Find bridge element: the one that strongest generates, which in turn generates weakest
  // Or: the one that generates weakest
  const sheng = ELEMENT_CYCLE[strongest]; // what strongest generates
  if (ELEMENT_CYCLE[sheng] === weakest || sheng === weakest) {
    return {
      id: 'bridge',
      name: '通关',
      description: `调和${strongest}克${weakest}的对抗关系`,
      targetElements: [sheng],
      weight: { primary: 5, secondary: 0, tertiary: 0 },
      reasoning: `${strongest}克${weakest}，取${sheng}通关（${strongest}→${sheng}→${weakest}），化解冲克`,
      yongJiAlign: checkYongJiAlign([sheng], yongJi)
    };
  }
  return null;
}

function checkYongJiAlign(elements, yongJi) {
  const hits = elements.filter(e => yongJi.yongShen?.includes(e));
  const conflicts = elements.filter(e => yongJi.jiShen?.includes(e));
  if (conflicts.length) return 'conflict';
  if (hits.length) return 'aligned';
  return 'neutral';
}

function buildStrategySummary(primary, level, dayElement) {
  if (primary.id === 'supplement') {
    return `日主${level}，${primary.reasoning}。采用「补益」策略，从弱需扶。`;
  }
  if (primary.id === 'drain') {
    return `日主${level}${dayElement}，${primary.reasoning}。采用「克泄」策略，旺者宜泄。`;
  }
  if (primary.id === 'climate') {
    return `日主${level}，${primary.reasoning}。采用「调候」策略，顺天时应节气。`;
  }
  if (primary.id === 'bridge') {
    return `${primary.reasoning}。采用「通关」策略，化解对抗。`;
  }
  return `日主${level}，综合补益调和。`;
}

function fallbackStrategy() {
  return {
    primary: {
      id: 'supplement',
      name: '补益',
      description: '默认补弱策略',
      targetElements: ['木', '火', '土'],
      weight: { primary: 5, secondary: 3, tertiary: 1 },
      reasoning: '无法确定用神，按默认五行补弱',
      yongJiAlign: 'neutral'
    },
    alternatives: [],
    all: [],
    summary: '当前排盘数据不足，按默认补益策略起名。'
  };
}
