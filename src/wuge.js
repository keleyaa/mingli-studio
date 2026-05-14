import { ELEMENT_CYCLE, ELEMENT_RESTRAINT, LUCKY_WUGE_REMAINDERS } from './constants.js';
import { getNumberMeaning, getSancaiConfig } from './wuge-data.js';

export { getNumberMeaning, getSancaiConfig };

export function calcWuge(surnameStrokes, givenStrokes) {
  const first = givenStrokes[0] ?? 1;
  const second = givenStrokes[1] ?? 0;
  const third = givenStrokes[2] ?? 0;
  const len = givenStrokes.length;
  const isSingle = len < 2;
  const isTriple = len >= 3;
  return {
    tiange: surnameStrokes + 1,
    renge: surnameStrokes + first,
    dige: isSingle ? first + 1 : isTriple ? first + second + third : first + second,
    waige: isSingle ? 1 : isTriple ? third + 1 : second + 1,
    zongge: surnameStrokes + first + (isSingle ? 0 : second) + third
  };
}

export function calcSancai(wuge) {
  return {
    text: [numberElement(wuge.tiange), numberElement(wuge.renge), numberElement(wuge.dige)].join(''),
    tiange: numberElement(wuge.tiange),
    renge: numberElement(wuge.renge),
    dige: numberElement(wuge.dige)
  };
}

export function evaluateSancai(sancai) {
  const { tiange, renge, dige } = sancai;
  const config = getSancaiConfig(tiange, renge, dige);
  const rel1 = elementRelation(tiange, renge);
  const rel2 = elementRelation(renge, dige);
  const rel3 = elementRelation(tiange, dige);

  return {
    score: config.score,
    label: config.label,
    relations: { tianRen: rel1, renDi: rel2, tianDi: rel3 },
    tianRen: config.tianRen,
    renDi: config.renDi,
    tianDi: config.tianDi,
    detail: config.summary
  };
}

export function elementRelation(from, to) {
  if (from === to) return '比和';
  if (ELEMENT_CYCLE[from] === to) return '生出';
  if (ELEMENT_CYCLE[to] === from) return '生入';
  if (ELEMENT_RESTRAINT[from] === to) return '克出';
  if (ELEMENT_RESTRAINT[to] === from) return '克入';
  return '比和';
}

export function numberElement(value) {
  const digit = value % 10;
  if (digit === 1 || digit === 2) return '木';
  if (digit === 3 || digit === 4) return '火';
  if (digit === 5 || digit === 6) return '土';
  if (digit === 7 || digit === 8) return '金';
  return '水';
}

export function countLuckyWuge(wuge) {
  const values = Object.values(wuge);
  return {
    lucky: values.filter((value) => LUCKY_WUGE_REMAINDERS.has(value % 81 || 81)).length,
    total: values.length
  };
}
