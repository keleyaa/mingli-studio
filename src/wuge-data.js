// 81灵动数详解 — 传统姓名学五格剖象法
// Reference: 熊崎健翁 五格剖象法 (standard Chinese naming numerology)
// Each entry: { number, lucky: boolean, meaning: short label, detail: full interpretation }

export const NUMBER_MEANINGS = {
  1: { lucky: true, meaning: '繁荣发达', detail: '天地开泰，万物资始，信用得固，名誉四方，可获成功。主健康、长寿、福德。' },
  2: { lucky: false, meaning: '动荡不安', detail: '根基不固，摇摇欲坠，一盛一衰，劳而无功。主分离、破败、多灾。' },
  3: { lucky: true, meaning: '天赐吉祥', detail: '阴阳和合，贵人相助，进取向上，智达明敏，功名显达。主才艺、聪慧、人缘。' },
  4: { lucky: false, meaning: '前途坎坷', detail: '日被云遮，苦难折磨，非有毅力，难望成功。主挫折、病弱、孤独。' },
  5: { lucky: true, meaning: '福寿圆满', detail: '阴阳交感，和合完璧，福禄寿长，一门兴隆。主福德、圆满、富贵。' },
  6: { lucky: true, meaning: '天降幸运', detail: '万宝集门，福自天来，立志奋发，得成大功。主财产、富裕、安稳。' },
  7: { lucky: true, meaning: '刚毅果断', detail: '精力旺盛，头脑明敏，排除万难，必获成功。主意志、独立、进取。' },
  8: { lucky: true, meaning: '努力发达', detail: '意志坚定，贯彻志望，不忘进退，成功可期。主坚毅、开拓、发达。' },
  9: { lucky: false, meaning: '怀才不遇', detail: '虽抱奇才，有才无命，独营无力，财利难望。主失意、破财、孤寡。' },
  10: { lucky: false, meaning: '乌云遮月', detail: '暗淡无光，空费心力，徒劳无功，多招非议。主不安、离散、凶祸。' },
  11: { lucky: true, meaning: '稳健着实', detail: '草木逢春，枝叶沾露，挽回家运，必得人望。主新运、再兴、得助。' },
  12: { lucky: false, meaning: '薄弱无力', detail: '独木难支，孤立无援，外祥内苦，谋事难成。主薄弱、挫折、孤独。' },
  13: { lucky: true, meaning: '智略超群', detail: '天赋吉运，能得人望，善用智慧，必获成功。主才智、学识、多能。' },
  14: { lucky: false, meaning: '浮沉不定', detail: '忍得苦难，必有后福，是成是败，惟靠坚毅。主破败、离散、浮沉。' },
  15: { lucky: true, meaning: '福寿双全', detail: '谦恭做事，外得人和，大事成就，一门兴隆。主福德、圆满、慈祥。' },
  16: { lucky: true, meaning: '德高望重', detail: '能获众望，成就大业，名利双收，盟主四方。主首领、贵人、兴家。' },
  17: { lucky: true, meaning: '刚健有力', detail: '排除万难，有贵人助，把握时机，可得成功。主权威、突破、刚强。' },
  18: { lucky: true, meaning: '顺利昌隆', detail: '经商做事，顺利昌隆，如能慎始，百事亨通。主信用、务实、发达。' },
  19: { lucky: false, meaning: '成功多厄', detail: '成功虽早，慎防亏空，内外不和，障碍重重。主挫折、疾苦、不顺。' },
  20: { lucky: false, meaning: '进退两难', detail: '智高志大，历尽艰难，焦心忧劳，进退失据。主困苦、孤独、多难。' },
  21: { lucky: true, meaning: '先苦后甘', detail: '先历困苦，后得幸福，霜雪梅花，春来怒放。主独立、晚成、再兴。' },
  22: { lucky: false, meaning: '秋草逢霜', detail: '怀才不遇，忧愁怨苦，事不如意，一生多难。主挫折、孤独、病弱。' },
  23: { lucky: true, meaning: '旭日东升', detail: '旭日升天，名显四方，渐次进展，终成大业。主首领、昌隆、壮大。' },
  24: { lucky: true, meaning: '锦绣前程', detail: '须靠自力，多用智谋，能奏大功，家门余庆。主白手起家、才略、富贵。' },
  25: { lucky: true, meaning: '资性英敏', detail: '天时地利，只欠人和，讲信修睦，即可成功。主才学、诚信、和平。' },
  26: { lucky: false, meaning: '波澜起伏', detail: '千变万化，凌驾万难，英雄豪杰，必可成功。主变怪、出奇、多难。' },
  27: { lucky: false, meaning: '一盛一衰', detail: '一成一败，一盛一衰，惟靠谨慎，可守成功。主浮沉、刑罚、孤寡。' },
  28: { lucky: false, meaning: '漂泊无依', detail: '鱼临旱地，难逃厄运，此数大凶，不如更名。主离乱、灾祸、败家。' },
  29: { lucky: true, meaning: '如龙得水', detail: '如龙得云，青云直上，智谋奋进，才略奏功。主才智、成就、领袖。' },
  30: { lucky: false, meaning: '吉凶参半', detail: '吉凶相伴，得失相随，投机取巧，如赌一运。主浮沉、侥幸、多厄。' },
  31: { lucky: true, meaning: '名利双收', detail: '此数大吉，名利双收，渐进向上，大业成就。主首领、贵人、大成。' },
  32: { lucky: true, meaning: '风云际会', detail: '池中之龙，风云际会，一跃上天，成功可望。主贵人、机缘、骤发。' },
  33: { lucky: true, meaning: '意气风发', detail: '意气用事，人和待修，如能慎始，必可昌隆。主才艺、刚强、谨慎。' },
  34: { lucky: false, meaning: '灾难不绝', detail: '灾难不绝，难望成功，此数大凶，不如更名。主破家、亡身、大凶。' },
  35: { lucky: true, meaning: '温和平安', detail: '中吉之数，进退保守，生意安稳，成就可期。主温和、安稳、渐进。' },
  36: { lucky: false, meaning: '波澜重叠', detail: '波澜重叠，常陷穷困，动不如静，有才无命。主厄难、浮沉、病弱。' },
  37: { lucky: true, meaning: '逢凶化吉', detail: '吉人天相，以德取众，逢凶化吉，必成大功。主忠信、人缘、转机。' },
  38: { lucky: false, meaning: '名实不符', detail: '名虽可得，利则难获，艺界发展，可望成功。主薄弱、孤独、怀才。' },
  39: { lucky: true, meaning: '光明坦途', detail: '云开见月，虽有劳碌，光明坦途，指日可期。主富贵、荣华、长寿。' },
  40: { lucky: false, meaning: '浮沉不定', detail: '一盛一衰，浮沉不定，知难而退，自获天佑。主浮沉、退守、谨慎。' },
  41: { lucky: true, meaning: '德望兼备', detail: '天赋吉运，德望兼备，继续努力，前途无限。主首领、事业、大成。' },
  42: { lucky: false, meaning: '事业不专', detail: '事业不专，十九不成，专心进取，可望成功。主散漫、挫折、波折。' },
  43: { lucky: false, meaning: '外祥内苦', detail: '雨夜之花，外祥内苦，忍耐自重，转凶化吉。主薄弱、散财、虚华。' },
  44: { lucky: false, meaning: '事难遂愿', detail: '虽用心计，事难遂愿，贪功好进，必招失败。主破败、狂乱、灾祸。' },
  45: { lucky: true, meaning: '乘风破浪', detail: '杨柳遇春，绿叶发枝，冲破难关，一举成名。主新生、突破、兴盛。' },
  46: { lucky: false, meaning: '坎坷不平', detail: '坎坷不平，艰难重重，若无耐心，难望有成。主困苦、孤寡、多难。' },
  47: { lucky: true, meaning: '贵人相助', detail: '有贵人助，可成大业，若遇不幸，浮沉不大。主首领、权威、人缘。' },
  48: { lucky: true, meaning: '鹤立鸡群', detail: '美化丰实，才德兼备，名利俱全，繁荣富贵。主才艺、富贵、圆满。' },
  49: { lucky: false, meaning: '遇凶则凶', detail: '遇吉则吉，遇凶则凶，惟靠谨慎，逢凶化吉。主多变、浮沉、谨慎。' },
  50: { lucky: false, meaning: '吉凶互见', detail: '一成一败，吉凶互见，先得庇荫，后遭凄凉。主浮沉、离合、多变。' },
  51: { lucky: false, meaning: '盛衰不常', detail: '一盛一衰，浮沉不常，自重自处，可保平安。主浮沉、起伏、守成。' },
  52: { lucky: true, meaning: '先见之明', detail: '雨过天晴，即获成功，先见之明，智谋超群。主才智、眼光、突破。' },
  53: { lucky: false, meaning: '内忧外患', detail: '盛衰参半，外祥内苦，先吉后凶，先凶后吉。主浮沉、忧苦、不安。' },
  54: { lucky: false, meaning: '徒劳无功', detail: '虽倾全力，难望成功，此数大凶，最好改名。主破败、困苦、病弱。' },
  55: { lucky: false, meaning: '外美内苦', detail: '外观昌隆，内隐祸患，克服难关，开出泰运。主浮沉、虚华、多厄。' },
  56: { lucky: false, meaning: '事与愿违', detail: '事与愿违，终难成功，欲速不达，有始无终。主挫折、散漫、无成。' },
  57: { lucky: true, meaning: '时来运转', detail: '努力经营，时来运转，枯木逢春，花开结果。主转机、复苏、奋斗。' },
  58: { lucky: false, meaning: '浮沉多端', detail: '半凶半吉，浮沉多端，始凶终吉，能保成功。主浮沉、多变、晚成。' },
  59: { lucky: false, meaning: '犹疑不决', detail: '遇事犹疑，难望成事，大刀阔斧，始可有成。主犹豫、挫折、半途。' },
  60: { lucky: false, meaning: '黑暗无光', detail: '心迷意乱，出尔反尔，难定方针，一事无成。主不安、混乱、无成。' },
  61: { lucky: true, meaning: '名利双收', detail: '云遮半月，内隐风波，应自谨慎，始保平安。主谨慎、守成、稳健。' },
  62: { lucky: false, meaning: '事业难展', detail: '烦闷懊恼，事业难展，自防灾祸，始免困境。主薄弱、困苦、孤独。' },
  63: { lucky: true, meaning: '万物化育', detail: '繁荣之象，专心一意，善用智慧，始能成功。主才智、圆满、成就。' },
  64: { lucky: false, meaning: '见异思迁', detail: '十九不成，徒劳无功，此数大凶，不如更名。主散漫、破败、无成。' },
  65: { lucky: true, meaning: '吉运自来', detail: '吉运自来，能享盛名，把握机会，必获成功。主富贵、长寿、圆满。' },
  66: { lucky: false, meaning: '进退维谷', detail: '黑夜漫长，内外不和，信用缺乏，事事难成。主破败、离乱、孤独。' },
  67: { lucky: true, meaning: '万事如意', detail: '时来运转，事事如意，功成名就，富贵自来。主通达、成功、富贵。' },
  68: { lucky: true, meaning: '思虑周详', detail: '计划力行，不失先机，智虑周密，可望成功。主才智、计划、成功。' },
  69: { lucky: false, meaning: '常陷逆境', detail: '动摇不安，常陷逆境，不得时运，难得利润。主困苦、病弱、失意。' },
  70: { lucky: false, meaning: '残菊逢霜', detail: '面临苦难，难免贫困，此数不吉，最好改名。主困苦、孤独、破败。' },
  71: { lucky: false, meaning: '徒劳无功', detail: '石上栽花，沉沦逆境，难得幸福，一生困苦。主困苦、无成、虚花。' },
  72: { lucky: false, meaning: '阴阳失调', detail: '劳苦相伴，此数不吉，最好更名，以求化解。主困苦、病弱、孤独。' },
  73: { lucky: true, meaning: '守成保业', detail: '盛衰交加，无谓辛苦，守成保业，可得平安。主知足、守成、安稳。' },
  74: { lucky: false, meaning: '残菊经霜', detail: '智能不足，沉沦逆境，此数大凶，不如更名。主困苦、病弱、无成。' },
  75: { lucky: false, meaning: '退守保安', detail: '妄动招灾，此数不吉，保守为宜，安分守己。主退守、多灾、不安。' },
  76: { lucky: false, meaning: '倾覆离散', detail: '虽劳无功，此数大凶，不如更名，以免灾祸。主破败、离散、困苦。' },
  77: { lucky: false, meaning: '乐极生悲', detail: '家庭缘薄，劳而无功，此数不吉，守之不安。主孤寡、离散、失意。' },
  78: { lucky: false, meaning: '身疲力尽', detail: '辛苦不绝，中年凄凉，晚景尚可，守之则安。主困苦、劳碌、晚安。' },
  79: { lucky: false, meaning: '前途无望', detail: '云头望月，身疲力尽，此数不吉，不宜使用。主困苦、失意、无成。' },
  80: { lucky: false, meaning: '辛苦不绝', detail: '早期困苦，晚景尚佳，守之则安，不可强求。主劳碌、晚成、守分。' },
  81: { lucky: true, meaning: '还元复始', detail: '万物回春，还元复始，积极奋发，可得成功。主圆满、更新、大吉。' }
};

export function getNumberMeaning(num) {
  const n = ((num - 1) % 81) + 1;
  return NUMBER_MEANINGS[n] || { lucky: false, meaning: '未定', detail: '数理待查。' };
}

// 三才配置吉凶表 — 基于天格·人格·地格五行组合的125种定级
// Key format: "天天天" where each 天 is one of 木火土金水
// Reference: 传统姓名学三才配置表

const ELEMENT_KEY = ['木', '火', '土', '金', '水'];

function buildSancaiTable() {
  const table = {};

  for (const tian of ELEMENT_KEY) {
    for (const ren of ELEMENT_KEY) {
      for (const di of ELEMENT_KEY) {
        const key = `${tian}${ren}${di}`;
        const tr = relationLabel(tian, ren);
        const rd = relationLabel(ren, di);
        const td = relationLabel(tian, di);
        const { label, score } = evaluateTriple(tr, rd, td);
        table[key] = {
          label,
          score,
          tianRen: describeRelation('长辈运', '祖荫', tian, ren, tr),
          renDi: describeRelation('基础运', '事业', ren, di, rd),
          tianDi: describeRelation('成功运', '晚景', tian, di, td),
          summary: buildSancaiSummary(tian, ren, di, tr, rd, label)
        };
      }
    }
  }
  return table;
}

function relationLabel(from, to) {
  if (from === to) return '比和';
  // 生: 木→火→土→金→水→木
  const cycle = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  if (cycle[from] === to) return '生出';
  if (cycle[to] === from) return '生入';
  // 克: 木→土→水→火→金→木
  const restrain = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
  if (restrain[from] === to) return '克出';
  if (restrain[to] === from) return '克入';
  return '比和';
}

function evaluateTriple(tr, rd, td) {
  let score = 50;

  // 天格→人格（长辈→自己）
  if (tr === '生入') score += 20;
  else if (tr === '生出') score += 12;
  else if (tr === '比和') score += 16;
  else if (tr === '克入') score -= 10;
  else if (tr === '克出') score += 4;

  // 人格→地格（自己→晚辈/下属）
  if (rd === '生入') score += 22;
  else if (rd === '生出') score += 10;
  else if (rd === '比和') score += 18;
  else if (rd === '克入') score -= 12;
  else if (rd === '克出') score += 2;

  // 天格→地格（辅助参考）
  if (td === '生入' || td === '生出') score += 4;
  else if (td === '克入' || td === '克出') score -= 4;

  let label;
  if (score >= 90) label = '大吉';
  else if (score >= 78) label = '吉';
  else if (score >= 66) label = '半吉';
  else if (score >= 54) label = '平';
  else if (score >= 42) label = '半凶';
  else label = '凶';

  return { label, score: Math.max(0, Math.min(100, score)) };
}

function describeRelation(domain, aspect, from, to, rel) {
  const fromName = elementName(from);
  const toName = elementName(to);
  switch (rel) {
    case '生入': return `${toName}得${fromName}生，${domain}根基深厚，得长辈荫庇。`;
    case '生出': return `${fromName}生${toName}，${domain}付出有回，需持续经营。`;
    case '比和': return `${fromName}${toName}比和，${domain}平稳和谐，互助共进。`;
    case '克入': return `${toName}受${fromName}克，${domain}受压，需警惕外在制衡。`;
    case '克出': return `${fromName}克${toName}，${domain}可控有主见，但需防过度强势。`;
    default: return `${domain}关系中和，平稳无大碍。`;
  }
}

function elementName(e) {
  return { 木: '木性', 火: '火性', 土: '土性', 金: '金性', 水: '水性' }[e] || e;
}

function buildSancaiSummary(tian, ren, di, tr, rd, label) {
  if (label === '大吉' || label === '吉') {
    return `三才${tian}${ren}${di}配置${label}：天${describeSimple(tr, '上')}，人${describeSimple(rd, '中')}，基础稳固，发展顺遂，为优良配置。`;
  } else if (label === '半吉' || label === '平') {
    return `三才${tian}${ren}${di}配置${label}：天${describeSimple(tr, '上')}，人${describeSimple(rd, '中')}，吉凶参半，宜结合八字用神综合判断。`;
  } else {
    return `三才${tian}${ren}${di}配置${label}：天${describeSimple(tr, '上')}，人${describeSimple(rd, '中')}，配置偏弱，需优先考虑八字补救或调整笔画数理。`;
  }
}

function describeSimple(rel, pos) {
  switch (rel) {
    case '生入': return `${pos}得生`;
    case '生出': return `${pos}生出`;
    case '比和': return `${pos}比和`;
    case '克入': return `${pos}受克`;
    case '克出': return `${pos}克出`;
    default: return `${pos}中和`;
  }
}

export const SANCAI_TABLE = buildSancaiTable();

export function getSancaiConfig(tianElement, renElement, diElement) {
  const key = `${tianElement}${renElement}${diElement}`;
  return SANCAI_TABLE[key] || {
    label: '未定',
    score: 50,
    summary: '三才配置数据不足，请参考五行关系自行判断。'
  };
}
