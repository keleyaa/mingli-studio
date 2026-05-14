// Generate complete character database from Kangxi dictionary
// Filters: Kangxi CSV + cnchar fiveElement + cnchar pinyin + strokes 1-35 + not bad word
// Keeps existing manual meanings for previously curated chars
const fs = require('fs');
const { execSync } = require('child_process');

const CSV_PATH = '/tmp/kangxi-strokecount.csv';
const CSV_URL = 'https://raw.githubusercontent.com/breezyreeds/kangxi-strokecount/master/kangxi-strokecount.csv';

function ensureCsv() {
  if (fs.existsSync(CSV_PATH)) return;
  console.log(`Downloading Kangxi stroke data from ${CSV_URL}...`);
  execSync(`curl -sL "${CSV_URL}" -o "${CSV_PATH}"`, { stdio: 'inherit' });
  console.log('Downloaded.');
}
const cnchar = require('cnchar');
require('cnchar-trad');
require('cnchar-info');
cnchar.use(require('cnchar-trad'));
cnchar.use(require('cnchar-info'));

// ── Load Kangxi CSV with corrected strokes ──
ensureCsv();
console.log('Loading Kangxi CSV...');
const csv = fs.readFileSync(CSV_PATH, 'utf8');
const lines = csv.split('\n');
const kxMap = new Map(); // char → strokes
for (const line of lines) {
  if (!line.startsWith('U+')) continue;
  const parts = line.split(',');
  if (parts.length < 4) continue;
  kxMap.set(parts[2], parseInt(parts[3], 10));
}
console.log(`  ${kxMap.size} entries`);

// ── Stroke correction (same as rebuild-strokes.cjs) ──
const NO_TRAD = new Set(['岳','志','冬','溪','修','周','范','姜','余','于','胡','朱','松','后','沈']);
const FORCE_TRAD = new Set(['宁','杰']);
const MANUAL = { '王': 5 };

function correctKangxiStroke(char, rawStrokes) {
  if (MANUAL[char]) return MANUAL[char];
  if (NO_TRAD.has(char)) return rawStrokes;
  if (FORCE_TRAD.has(char)) {
    const trad = cnchar.convert.simpleToTrad(char);
    if (trad !== char && kxMap.get(trad)) return kxMap.get(trad);
  }
  const trad = cnchar.convert.simpleToTrad(char);
  if (trad !== char) {
    const tv = kxMap.get(trad);
    if (tv && tv > rawStrokes) return tv;
  }
  return rawStrokes;
}

// ── Load existing manual meanings from git ──
console.log('Loading existing manual meanings...');
const manualMeanings = new Map();
const manualGenders = new Map();
const manualTags = new Map();
const meaningsPath = '/tmp/manual-meanings.json';
if (fs.existsSync(meaningsPath)) {
  const saved = JSON.parse(fs.readFileSync(meaningsPath, 'utf8'));
  for (const [char, data] of Object.entries(saved)) {
    manualMeanings.set(char, data.meaning);
    manualGenders.set(char, data.gender);
    manualTags.set(char, data.tags);
  }
}
console.log(`  ${manualMeanings.size} manual meanings preserved`);

// ── Common naming characters (from national baby name statistics) ──
// These get auto-promoted to 'balanced' tag for naming suitability
const NAMING_CHARS_PATH = '/tmp/naming-chars-array.json';
let NAMING_CHARS = new Set();
if (fs.existsSync(NAMING_CHARS_PATH)) {
  NAMING_CHARS = new Set(JSON.parse(fs.readFileSync(NAMING_CHARS_PATH, 'utf8')));
  console.log(`  ${NAMING_CHARS.size} common naming chars loaded`);
} else {
  console.log(`  ${NAMING_CHARS_PATH} not found — skipping naming chars promotion`);
}
console.log(`  ${manualMeanings.size} manual meanings preserved`);

// ── BAD_WORDS ──
const BAD = new Set([
  // 传统凶字
  '病','贫','孤','凶','怨','厄','灾','衰','祸','殇',
  '丧','亡','死','绝','陷','困','囚','刑','残',
  '恨','怒','悲','愁','耻','辱','贱','恶','毒','疾',
  '败','破','损','耗','散','离','弃','废','堕',
  '暴','戾','虐','邪','妖','魔','鬼','冥','腐','朽',
  '兇','贼','奸','奴','屠','娼','妓','丐','骗','霸',
  '淫','赌','偷','盗','叛','逆','诈','伪','懦','蠢',
  '瘤','瘟','癞','疯','瘫','盲','聋','哑','跛',
  '坟','墓','棺','尸','殓','殡','奠','祭','祀',
  // 身体器官/排泄/医学
  '肛','肝','脾','肺','肾','肠','胃','胆',
  '股','肱','胫','趾','踝','颅','骸','腕','肘',
  '娠','孕','娩','胎','产','淋','痣',
  '尿','屎','屁','血','脓','痰','咳','呕','吐','泻',
  '疹','疮','癣',
  // 建筑/器物/用具
  '凳','椅','桌','柜','床','灶','厕','坑','茅',
  '桶','锅','碗','盆','壶','缸','罐','筷','勺','铲','锤',
  // 动物名(作人名不雅)
  '猪','狗','猫','鼠','蛇','蝇','蚊','虫','蛛','蜗',
  '蛤','螺','蟹','鳖','驴','骡','畜','禽','兽',
  '鸡','鸭','鹅','牛','羊','马',
  // 自然灾害/负面状态
  '凋','冻','旱','涝','蝗','饥','馑',
  '烬','灭','熄','淹','塌','崩','裂','碎',
  '污','浊','腥','臭',
  // 生僻/方言/不雅字
  '睏','尜','酐','餼','錁','艟','臬','颯','錘',
  '咯','呱','哽','嘟','嗝','嗷','嗖','嗡','嘻','嘿',
  '哺','伕','佧','妗','哏','呣','嗒','呗','嗦',
  '吼','喘','嗑','嗔','嗲','嗳','嘁','嘬',
  '嘭','嗤','嘀','嘹','嘛','嗍','嘚','嘣',
  // 负面/不雅含义
  '负','赖','懒','笨','傻','呆','粗','俗',
  '吵','闹','打','骂','哭','叫','喊',
  '偏','歪','斜','倒','反','乱','浑',
  '降','遣','別','蔽','汹','裹','犇','孿',
  // 方位/数量词
  '东','西','南','北','中','上','下','左','右',
  '一','二','三','四','五','六','七','八','九','十',
  '百','千','万','亿',
  // 过于口语化
  '啥','咋','呢','哦','嗯','啊','唉',
  '嗨','噢','哇','咦','呦','喏','嗬'
]);

// ── Tone from pinyin ──
function toneFromPinyin(s) {
  if (!s) return 0;
  for (const ch of s) {
    if ('āēīōūǖ'.includes(ch)) return 1;
    if ('áéíóúǘ'.includes(ch)) return 2;
    if ('ǎěǐǒǔǚ'.includes(ch)) return 3;
    if ('àèìòùǜ'.includes(ch)) return 4;
  }
  return 5; // neutral tone
}

const VALID_ELEMENTS = new Set(['木', '火', '土', '金', '水']);

// ── Auto-generate meaning text ──
const MEANING_TEMPLATES = {
  '木': ['生机盎然','欣欣向荣','枝繁叶茂','挺拔向上','春华秋实','根深叶茂','苍翠挺拔','荣华丰茂'],
  '火': ['光明向上','朝气蓬勃','热情明朗','辉光日新','明德惟馨','灿若星河','旭日东升','赫赫之光'],
  '土': ['稳重厚实','厚德载物','安如泰山','敦厚温良','脚踏实地','坤厚载物','沉稳有度','根基稳固'],
  '金': ['刚健清正','金声玉振','铮铮有声','坚毅果敢','清正廉洁','锐意进取','金玉其质','刚柔并济'],
  '水': ['智慧流通','源远流长','润泽万物','清澈明净','海纳百川','川流不息','涵养深厚','柔中带刚']
};

function autoMeaning(element, strokes, tone) {
  const templates = MEANING_TEMPLATES[element] || MEANING_TEMPLATES['木'];
  return templates[(strokes + tone) % templates.length];
}

// ── Process all unique chars from Kangxi CSV ──
console.log('Processing characters (this may take a minute)...');
const allChars = [...new Set(kxMap.keys())].sort();
const total = allChars.length;
const results = [];
let processed = 0;
let skippedNoElement = 0;
let skippedNoTone = 0;
let skippedBadWord = 0;
let skippedStrokeRange = 0;

for (const char of allChars) {
  processed++;
  if (processed % 5000 === 0) {
    console.log(`  ${processed}/${total} (${results.length} kept)...`);
  }

  // Only basic CJK Unified Ideographs (U+4E00-U+9FFF)
  // Exclude extension blocks (rare chars, not practical for naming)
  const cp = char.codePointAt(0);
  if (cp < 0x4E00 || cp > 0x9FFF) continue;

  // Stroke range check: names rarely use chars outside 3-30
  const rawStrokes = kxMap.get(char);
  if (rawStrokes < 3 || rawStrokes > 30) { skippedStrokeRange++; continue; }

  // Bad word check
  if (BAD.has(char)) { skippedBadWord++; continue; }

  // Get element — must be one of the five valid elements
  let element = '';
  try {
    const info = cnchar.info(char);
    const raw = info?.[0]?.fiveElement;
    if (raw && VALID_ELEMENTS.has(raw)) {
      element = raw;
    }
  } catch {}
  if (!element) { skippedNoElement++; continue; }

  // Get tone and pinyin — exclude neutral tone (particles, rare readings)
  let tone = 0;
  let pinyin = '';
  try {
    const spell = cnchar.spell(char, 'tone');
    tone = toneFromPinyin(spell);
    pinyin = String(spell).replace(/\d$/, '');
  } catch {}
  if (tone === 0 || tone === 5) { skippedNoTone++; continue; }

  // Correct Kangxi stroke
  const strokes = correctKangxiStroke(char, rawStrokes);

  // Use manual meaning if available, else auto-generate
  const meaning = manualMeanings.get(char) || autoMeaning(element, strokes, tone);
  const gender = manualGenders.get(char) || 'neutral';
  const existingTags = manualTags.get(char);
  let tags;
  if (existingTags) {
    tags = existingTags;
  } else if (NAMING_CHARS.has(char)) {
    tags = ['balanced', 'kangxi'];
  } else {
    tags = ['kangxi'];
  }

  results.push({ char, strokes, element, tone, pinyin, gender, tags, meaning });
}

console.log(`\nDone processing.`);
console.log(`  Total kept: ${results.length}`);
console.log(`  Skipped: noElement=${skippedNoElement}, noTone=${skippedNoTone}, badWord=${skippedBadWord}, strokeRange=${skippedStrokeRange}`);

// ── Count stats ──
const elemCounts = {}, toneCounts = {}, genderCounts = {};
for (const c of results) {
  elemCounts[c.element] = (elemCounts[c.element] || 0) + 1;
  toneCounts[c.tone] = (toneCounts[c.tone] || 0) + 1;
  genderCounts[c.gender] = (genderCounts[c.gender] || 0) + 1;
}
console.log('Elements:', elemCounts);
console.log('Tones:', toneCounts);
console.log('Gender:', genderCounts);

// ── Generate data.js ──
console.log('\nGenerating src/data.js...');

// SURNAMES (keep existing logic)
const SINGLE_SURNAMES = [
  '李','王','张','刘','陈','杨','赵','黄','周','吴','徐','孙','胡','朱','高','林','何','郭','马','罗',
  '梁','宋','郑','谢','韩','唐','冯','于','董','萧','程','曹','袁','邓','许','傅','沈','曾','彭','吕',
  '苏','卢','蒋','蔡','贾','丁','魏','薛','叶','阎','余','潘','杜','戴','夏','钟','汪','田','任','姜',
  '范','方','石','姚','谭','廖','邹','熊','金','陆','郝','孔','白','崔','康','毛','邱','秦','江','史',
  '顾','侯','邵','孟','龙','万','段','雷','钱','汤','尹','易','常','武','乔','贺','赖','龚','文'
];

const COMPOUND_SURNAMES = [
  '欧阳','司马','上官','诸葛','慕容','令狐','司徒','宇文','长孙','独孤'
];

function fmt(arr) { return `[${arr.map(s => `'${s}'`).join(', ')}]`; }

let output = `export const ELEMENTS = ['木', '火', '土', '金', '水'];

export const ELEMENT_COLORS = {
  木: '#2f855a',
  火: '#c2410c',
  土: '#6f4a1f',
  金: '#b7791f',
  水: '#2563eb'
};

export const STYLE_LABELS = {
  balanced: '端正平衡',
  bright: '明朗清越',
  classic: '典雅含蓄',
  modern: '现代简洁',
  poetic: '诗意舒展'
};

export const SURNAMES = [
  // 单姓 (Kangxi strokes verified)
`;

for (const text of SINGLE_SURNAMES) {
  const s = results.find(c => c.char === text);
  if (s) {
    output += `  { text: '${text}', strokes: ${s.strokes}, element: '${s.element}' },\n`;
  } else {
    // Fallback compute
    const rawS = kxMap.get(text) || 8;
    const corrS = correctKangxiStroke(text, rawS);
    let elem = '木';
    try { const info = cnchar.info(text); const raw = info?.[0]?.fiveElement; if (raw && VALID_ELEMENTS.has(raw)) elem = raw; } catch {}
    output += `  { text: '${text}', strokes: ${corrS}, element: '${elem}' },\n`;
  }
}

output += `
  // 复姓 (Kangxi strokes verified)
`;

for (const text of COMPOUND_SURNAMES) {
  let totalStrokes = 0;
  let elem = '';
  for (const c of [...text]) {
    totalStrokes += correctKangxiStroke(c, kxMap.get(c) || 8);
  }
  try { const info = cnchar.info(text[0]); const raw = info?.[0]?.fiveElement; elem = (raw && VALID_ELEMENTS.has(raw)) ? raw : '木'; } catch { elem = '木'; }
  output += `  { text: '${text}', strokes: ${totalStrokes}, element: '${elem}' },\n`;
}

output += `];

export const CHARACTERS = [
`;

// Sort: manual chars first, then by element, then by strokes
const manualOut = results.filter(c => manualMeanings.has(c.char));
const autoOut = results.filter(c => !manualMeanings.has(c.char));

// Write manual chars first
output += `  // === 手工精选字 (${manualOut.length}字) ===\n`;
for (const c of manualOut) {
  output += `  { char: '${c.char}', strokes: ${c.strokes}, element: '${c.element}', tone: ${c.tone}, pinyin: '${c.pinyin}', gender: '${c.gender}', tags: ${fmt(c.tags)}, meaning: '${c.meaning}' },\n`;
}

// Write auto-generated chars grouped by element
for (const elem of ['木','火','土','金','水']) {
  const group = autoOut.filter(c => c.element === elem);
  output += `\n  // === 康熙字库 · ${elem} (${group.length}字) ===\n`;
  for (const c of group) {
    output += `  { char: '${c.char}', strokes: ${c.strokes}, element: '${c.element}', tone: ${c.tone}, pinyin: '${c.pinyin}', gender: '${c.gender}', tags: ${fmt(c.tags)}, meaning: '${c.meaning}' },\n`;
  }
}

output += `];

export const BAD_WORDS = [
  '病', '贫', '孤', '凶', '怨', '厄', '灾', '衰', '祸', '殇',
  '丧', '亡', '死', '绝', '陷', '困', '囚', '刑', '残',
  '恨', '怒', '悲', '愁', '耻', '辱', '贱', '恶', '毒', '疾',
  '败', '破', '损', '耗', '散', '离', '弃', '废', '堕',
  '暴', '戾', '虐', '邪', '妖', '魔', '鬼', '冥', '腐', '朽',
  '兇', '贼', '奸', '奴', '屠', '娼', '妓', '丐', '骗', '霸',
  '淫', '赌', '偷', '盗', '叛', '逆', '诈', '伪', '懦', '蠢',
  '瘤', '瘟', '癞', '疯', '瘫', '盲', '聋', '哑', '跛',
  '坟', '墓', '棺', '尸', '殓', '殡', '奠', '祭', '祀',
  '肛', '肝', '脾', '肺', '肾', '肠', '胃', '胆',
  '股', '肱', '胫', '趾', '踝', '颅', '骸', '腕', '肘',
  '娠', '孕', '娩', '胎', '产', '淋', '痣',
  '凳', '椅', '桌', '柜', '床', '灶', '厕', '坑', '茅',
  '凋', '冻', '旱', '涝', '蝗', '饥', '馑',
  '睏', '尜', '酐', '餼', '錁', '艟', '臬', '颯', '錘'
];
`;

fs.writeFileSync('src/data.js', output, 'utf8');
const size = (fs.statSync('src/data.js').size / 1024).toFixed(1);
console.log(`Generated src/data.js: ${size} KB`);
console.log(`Total characters: ${results.length} (manual: ${manualOut.length}, auto: ${autoOut.length})`);
