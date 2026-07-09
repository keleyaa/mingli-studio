import { clampInt } from '../constants.js';

const BAD_HOMOPHONES = new Set([
  'si','shasi','wang','bing','jiong','qiong','jian','yin',
  'yao','gui','shang','ku','kuqi','gudu','zhong','liu',
  'chu','cu','qian','xia','gou','zhu','sha','di'
]);

export function scorePhonetic(surnameText, givenChars) {
  const tones = givenChars.map(item => item.tone);
  const pinyins = givenChars.map(item => item.pinyin || '');
  let score = 52;
  if (tones.length === 1) {
    score += tones[0] === 4 ? 4 : 12;
    if (surnameText.length === 1 && tones[0] === 3) score -= 10;
    if (pinyins[0] && isBadHomophone(pinyins[0])) score -= 16;
    return clampInt(score, 0, 24, 94);
  }
  if (tones[0] !== tones[1]) score += 18; else score -= 8;
  if (new Set(tones).size === tones.length) score += 6;
  score -= tones.filter(t => t === 4).length * 4;
  if (surnameText.length === 1 && tones[0] === 3) score -= 4;
  else if (surnameText.length === 1) score += 6;

  if (pinyins.every(p => p)) {
    if (tones.length === 2 && tones[0] === 3 && tones[1] === 3) score += 6;
    const initials = pinyins.map(getInitial);
    if (initials[0] && initials[1] && initials[0] === initials[1])
      score -= initials[0].length <= 1 ? 10 : 4;
    const finals = pinyins.map(getFinal);
    if (finals[0] && finals[1] && finals[0] === finals[1]) score += 6;
    const zeCount = tones.filter(t => t === 3 || t === 4).length;
    if (tones.length === 2 && zeCount === 1) score += 8;
    if (finals.filter(f => /[nŋ]/.test(f) || /[aeo]ng/.test(f)).length >= 1) score += 4;
    const harsh = ['zh','ch','sh','z','c','s','r'];
    if (harsh.includes(initials[0]) && harsh.includes(initials[1])) score -= 4;
    const wuyin = initials.map(getWuYin);
    if (wuyin[0] && wuyin[1] && wuyin[0] !== wuyin[1]) score += 4;
    if (isBadHomophone(pinyins.join(''))) score -= 12;
  }
  return clampInt(score, 0, 24, 96);
}

function getWuYin(initial) {
  return {
    g:'宫',k:'宫',h:'宫',
    zh:'商',ch:'商',sh:'商',r:'商',z:'商',c:'商',s:'商',
    j:'角',q:'角',x:'角',y:'角',
    d:'徵',t:'徵',n:'徵',l:'徵',
    b:'羽',p:'羽',m:'羽',f:'羽',w:'羽'
  }[initial] || '';
}

function isBadHomophone(pinyin) {
  return BAD_HOMOPHONES.has(pinyin.toLowerCase().replace(/[^a-z]/g, ''));
}

function getInitial(pinyin) {
  if (!pinyin) return '';
  for (const i of ['zh','ch','sh','b','p','m','f','d','t','n','l','g','k','h','j','q','x','r','z','c','s','y','w']) {
    if (pinyin.startsWith(i)) return i;
  }
  return '';
}

function getFinal(pinyin) {
  if (!pinyin) return '';
  pinyin = pinyin.replace(/v/g, 'ü');
  const initials = ['zh','ch','sh','b','p','m','f','d','t','n','l','g','k','h','j','q','x','r','z','c','s'];
  let rem = pinyin;
  const matched = initials.find(i => rem.startsWith(i));
  if (matched) rem = rem.slice(matched.length);
  if (pinyin.startsWith('y')) {
    const after = rem.slice(1);
    if (/^[iīíǐì]/.test(after)) rem = after;
    else if (/^[uūúǔù]/.test(after)) { const tm = {u:'ü',ū:'ǖ',ú:'ǘ',ǔ:'ǚ',ù:'ǜ'}; rem = (tm[after[0]] || 'ü') + after.slice(1); }
    else rem = 'i' + after;
  } else if (pinyin.startsWith('w')) {
    const after = rem.slice(1);
    if (/^[uūúǔù]/.test(after)) rem = after; else rem = 'u' + after;
  }
  if (/^[jqx]/.test(pinyin) && /^[uūúǔù]/.test(rem)) {
    const tm = {u:'ü',ū:'ǖ',ú:'ǘ',ǔ:'ǚ',ù:'ǜ'};
    rem = rem.replace(/^[uūúǔù]/, m => tm[m] || 'ü');
  }
  return rem || pinyin;
}

export function buildToneText(givenChars) {
  const tones = givenChars.map(item => item.tone);
  const pinyins = givenChars.map(item => item.pinyin || '');
  if (tones.length < 2) return `声调为${tones.join('、') || '未定'}，单字名以姓氏衔接为主`;
  const parts = [];
  parts.push(tones[0] === tones[1] ? `两字声调同为${tones[0]}声` : `两字声调为${tones.join('、')}声，起伏较清楚`);
  const zeCount = tones.filter(t => t === 3 || t === 4).length;
  if (zeCount === 1) parts.push('平仄相间'); else if (zeCount === 0) parts.push('全平声'); else parts.push('全仄声');
  if (pinyins.every(p => p)) {
    const initials = pinyins.map(getInitial), finals = pinyins.map(getFinal);
    if (initials[0] && initials[1] && initials[0] === initials[1]) parts.push('双声（同声母）');
    if (finals[0] && finals[1] && finals[0] === finals[1]) parts.push('叠韵（同韵母）');
    const wuyin = initials.map(getWuYin);
    if (wuyin[0] && wuyin[1]) parts.push(`五音${wuyin[0]}·${wuyin[1]}${wuyin[0] !== wuyin[1] ? '相协' : '同调'}`);
  }
  return parts.join('，');
}
