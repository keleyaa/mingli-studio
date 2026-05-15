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
require('cnchar-radical');
cnchar.use(require('cnchar-trad'));
cnchar.use(require('cnchar-info'));
cnchar.use(require('cnchar-radical'));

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

// ═══ 外部数据加载函数 ═══
// 通用规范汉字表 (国家标准 8105 字, 6,773 有五行)
function loadGscCsv() {
  const path = '/tmp/gsc_pinyin.csv';
  if (!fs.existsSync(path)) { console.log('  GSC CSV: not found, skipping'); return null; }
  const csv = fs.readFileSync(path, 'utf8');
  const lines = csv.split('\n');
  const map = new Map(); // char → { strokes, element, radical }
  let count = 0;
  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split(',');
    if (parts.length < 7) continue;
    const char = parts[1], wuxing = parts[5], strokes = parseInt(parts[4]) || 0, radical = parts[3];
    if (!char || char.length !== 1) continue;
    const validElements = new Set(['金','木','水','火','土']);
    const elem = validElements.has(wuxing) ? wuxing : '';
    map.set(char, { strokes, element: elem, radical });
    if (elem) count++;
  }
  console.log(`  GSC CSV: ${map.size} chars (${count} with 五行)`);
  return map;
}

// mapull 汉语大辞典 (21,041 字, 含康熙+说文专业释义)
function loadMapullDict() {
  const detailPath = '/tmp/char_detail.jsonl';
  if (!fs.existsSync(detailPath)) { console.log('  mapull dict: not found, skipping'); return null; }
  const data = fs.readFileSync(detailPath, 'utf8');
  const fixed = '[' + data.replace(/},\s*$/, '}') + ']';
  const entries = JSON.parse(fixed);
  const map = new Map(); // char → { meaning, citations }
  for (const e of entries) {
    if (!e.char || e.char.length !== 1) continue;
    const p0 = e.pronunciations?.[0];
    const expls = p0?.explanations || [];
    if (!expls.length) continue;
    // Primary meaning: first explanation content
    const primary = expls[0].content?.replace(/[\(（].*?[\)）]/g, '').trim() || '';
    // Citations: collect from all explanations
    const citations = [];
    for (const expl of expls) {
      for (const d of expl.detail || []) {
        if (d.text && d.book) citations.push({ text: d.text.substring(0, 40), book: d.book });
      }
    }
    map.set(e.char, { primary, citations: citations.slice(0, 3) });
  }
  console.log(`  mapull dict: ${map.size} chars with professional meanings`);
  return map;
}

function loadWuxingDict() {
  const path = '/tmp/qiming-data/data/wuxing_dict_fanti.json';
  if (!fs.existsSync(path)) { console.log('  wuxing_dict: not found, skipping'); return null; }
  const raw = JSON.parse(fs.readFileSync(path, 'utf8'));
  const map = new Map(); // char → { element, strokes }
  for (const [elem, strokeMap] of Object.entries(raw)) {
    for (const [strokes, chars] of Object.entries(strokeMap)) {
      for (const char of chars) map.set(char, { element: elem, strokes: parseInt(strokes) });
    }
  }
  console.log(`  wuxing_dict: ${map.size} chars loaded`);
  return map;
}

function loadCsdnDb() {
  const path = '/tmp/hanzi-db.sql';
  if (!fs.existsSync(path)) { console.log('  CSDN db: not found, skipping'); return null; }
  const sql = fs.readFileSync(path, 'utf8');
  const map = new Map(); // char → { meaning, fortune }
  const re = /VALUES\s*\((\d+),'([^']*)','([^']*)','([^']*)',(\d+),'([^']*)','([^']*)','([^']*)'/g;
  let m;
  while ((m = re.exec(sql)) !== null) {
    const meaning = m[7] || m[8] || '';
    if (meaning) map.set(m[2], { meaning, fortune: m[6] || '' });
  }
  console.log(`  CSDN db: ${map.size} chars loaded`);
  return map;
}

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

// ═══ 外部数据源加载 ═══
const gscMap = loadGscCsv();         // 通用规范汉字表: 6,773 五行
const mapullMap = loadMapullDict();  // 汉语大辞典: 21,041 专业释义
const csdnMap = loadCsdnDb();
const wuxingMap = loadWuxingDict();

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

// ── Radical-aware meaning generation (cnchar-radical) ──
const RADICAL_MEANING_MAP = {
  '氵': ['源远流长','清润明净','涵养深厚','川流不息','海纳百川','温润如水','泽润四方','澄明如镜'],
  '水': ['源远流长','清润明净','涵养深厚','川流不息','海纳百川','温润如水','泽润四方','澄明如镜'],
  '木': ['根深叶茂','挺拔向上','苍翠挺拔','春华秋实','枝繁叶茂','欣欣向荣','生机盎然','荣茂丰华'],
  '钅': ['金声玉振','刚柔并济','坚毅果敢','铮铮有声','金玉其质','清正刚健','锐意进取','璀璨光华'],
  '金': ['金声玉振','刚柔并济','坚毅果敢','铮铮有声','金玉其质','清正刚健','锐意进取','璀璨光华'],
  '日': ['旭日东升','光明磊落','辉光日新','明德惟馨','灿若星河','朝气蓬勃','赫赫之光','昭明远大'],
  '亻': ['才德出众','器宇不凡','仪表堂堂','仁德兼备','俊彦之士','品性端方','儒雅风流','出类拔萃'],
  '人': ['才德出众','器宇不凡','仪表堂堂','仁德兼备','俊彦之士','品性端方','儒雅风流','出类拔萃'],
  '王': ['美玉无瑕','温润如玉','晶莹剔透','金玉其质','琳琅满目','珍贵美好','瑾瑜光华','如圭如璋'],
  '玉': ['美玉无瑕','温润如玉','晶莹剔透','金玉其质','琳琅满目','珍贵美好','瑾瑜光华','如圭如璋'],
  '女': ['兰心蕙质','温婉动人','端庄雅致','秀外慧中','清丽脱俗','仪态万方','柔美娴静','花容月貌'],
  '艹': ['芳华正茂','清雅芬芳','幽香清远','芝兰玉树','馨香远播','生机盎然','郁郁芊芊','花繁叶茂'],
  '火': ['热情明朗','光焰万丈','朝气蓬勃','辉光日新','炽盛繁荣','灿烂辉煌','熠熠生辉','旭日东升'],
  '灬': ['热情明朗','光焰万丈','朝气蓬勃','辉光日新','炽盛繁荣','灿烂辉煌','熠熠生辉','旭日东升'],
  '土': ['稳重厚实','厚德载物','安如泰山','敦厚温良','脚踏实地','坤厚载物','根深基稳','地久天长'],
  '山': ['稳如泰山','巍然屹立','岳峙渊渟','高瞻远瞩','耸立挺拔','气势磅礴','崇高伟大','岿然不动'],
  '石': ['坚如磐石','岿然不动','刚正不阿','砥柱中流','坚实可靠','磊落光明','稳固如山','晶莹如玉'],
  '心': ['心怀天下','志向远大','心思缜密','仁心仁德','思虑深远','虚怀若谷','心明眼亮','深思远虑'],
  '忄': ['心怀天下','志向远大','心思缜密','仁心仁德','思虑深远','虚怀若谷','心明眼亮','深思远虑'],
  '言': ['一言九鼎','信实可靠','言出必行','见识卓越','语妙天下','言简意赅','诚信笃实','谈吐不凡'],
  '讠': ['一言九鼎','信实可靠','言出必行','见识卓越','语妙天下','言简意赅','诚信笃实','谈吐不凡'],
  '力': ['自强不息','功成名就','奋发有为','勇毅果敢','建功立业','坚韧不拔','锐意进取','卓尔不凡'],
  '刂': ['锋芒初露','锐不可当','刚正果断','刚毅果决','当机立断','勇往直前','锐气勃发','刻不容缓'],
  '宀': ['家道昌盛','安定从容','安居乐业','宜室宜家','宝宅安宁','家和万事','宅心仁厚','富贵荣华'],
  '辶': ['前程似锦','通达四方','远行千里','进取向上','步步高升','鹏程万里','一帆风顺','通衢广陌'],
  '走': ['前程似锦','通达四方','远行千里','进取向上','步步高升','鹏程万里','一帆风顺','通衢广陌'],
  '月': ['明月清风','冰清玉洁','皎洁明亮','月华如水','清辉遍洒','朗月清风','明净澄澈','皓月当空'],
  '纟': ['锦绣前程','精细入微','锦心绣口','经天纬地','华美绚烂','绵延不绝','细致周详','雅致秀丽'],
  '礻': ['祥瑞降临','福泽深厚','吉星高照','天赐祥瑞','神清气爽','瑞气祥和','福德深厚','紫气东来'],
  '弓': ['引而不发','志向高远','张弛有度','志存高远','弦歌不辍','展翅高飞','弓如满月','蓄势待发'],
  '舟': ['扬帆远航','乘风破浪','一帆风顺','舟行万里','同舟共济','千帆竞发','逆水行舟','轻舟已过'],
  '鸟': ['鹏程万里','鹤立鸡群','飞黄腾达','一飞冲天','翱翔天际','凤舞九天','鸿鹄之志','燕舞春风'],
  '鱼': ['如鱼得水','年年有余','鱼跃龙门','游刃有余','锦鳞游泳','自由自在','吉庆有余','富贵有余'],
  '雨': ['春风化雨','润泽万物','甘霖普降','雨露均沾','及时甘雨','惠风和畅','沛雨甘霖','雨过天青'],
  '马': ['马到成功','一马当先','龙马精神','千里骏马','策马扬鞭','快马加鞭','万马奔腾','骏马驰骋'],
  '车': ['车载斗量','满载而归','前程万里','并驾齐驱','学富五车','车载而归','轻车熟路','一日千里'],
  '禾': ['五谷丰登','硕果累累','丰衣足食','春华秋实','嘉禾瑞穗','丰收在望','硕果满枝','国泰民丰'],
  '竹': ['虚怀若竹','节节高升','挺拔不屈','坚韧有节','高风亮节','虚心劲节','青竹挺秀','竹报平安'],
  '田': ['良田沃土','根基稳固','耕读传家','田园丰饶','家业兴旺','厚土深耕','沃野千里','根深叶茂'],
  '贝': ['珍贵无双','价值连城','如获至宝','财富丰盈','宝贵珍奇','光耀门楣','品贵如金','才高八斗'],
  '足': ['脚踏实地','足智多谋','捷足先登','昂首阔步','健步如飞','稳步前进','立足高远','行稳致远'],
  '立': ['顶天立地','巍然屹立','卓立不群','独立不倚','建功立名','鹤立鸡群','昂然挺立','立身行道'],
  '羽': ['轻灵飘逸','羽翼渐丰','展翅高飞','轻如鸿羽','飘飘欲仙','羽化登仙','飘逸洒脱','扶摇直上'],
  '彡': ['轻灵飘逸','羽翼渐丰','展翅高飞','轻如鸿羽','飘飘欲仙','羽化登仙','飘逸洒脱','扶摇直上'],
  '犬': ['忠心耿耿','勇往直前','赤胆忠心','锐意进取','忠诚可靠','勇毅坚定','守信重义','赤诚待人'],
  '犭': ['忠心耿耿','勇往直前','赤胆忠心','锐意进取','忠诚可靠','勇毅坚定','守信重义','赤诚待人'],
  '门': ['门庭赫奕','光耀门楣','门第书香','匠门之后','开门见山','广开门路','龙门一跃','朱门绣户'],
  '口': ['出口成章','口若悬河','妙语连珠','金口玉言','语出惊人','谈笑风生','言为心声','和颜悦色'],
  '目': ['高瞻远瞩','目光如炬','明察秋毫','洞若观火','眼明心亮','一目了然','远见卓识','明辨是非'],
  '衣': ['衣锦荣归','华服盛装','仪表堂堂','文采华章','锦上添花','雍容华贵','风姿绰约','仪态万方'],
  '衤': ['衣锦荣归','华服盛装','仪表堂堂','文采华章','锦上添花','雍容华贵','风姿绰约','仪态万方'],
  '米': ['丰衣足食','五谷丰登','仓廪殷实','精粮满仓','国富民丰','积谷防饥','硕果满仓','春华秋实'],
  '巾': ['经纬天下','井然有序','条理分明','衣冠楚楚','井然不紊','有条不紊','文理密察','端正有序'],
  '广': ['胸怀广阔','广纳百川','宽厚大度','高堂广厦','博施济众','广阔天地','厚德广施','恩泽广被'],
  '龙': ['龙腾虎跃','龙马精神','气吞山河','龙飞凤舞','人中龙凤','云龙风虎','飞龙在天','龙凤呈祥'],
  '风': ['风华正茂','风度翩翩','风姿卓越','雷厉风行','春风化雨','云淡风轻','意气风发','风清气正'],
};

const RADICAL_GENDER_MAP = {
  '女': 'female', '艹': 'female', '纟': 'female', '月': 'female',
  '雨': 'female', '羽': 'female', '彡': 'female', '风': 'female',
  '钅': 'male', '刂': 'male', '力': 'male', '弓': 'male',
  '石': 'male', '山': 'male', '火': 'male', '龙': 'male',
  '马': 'male', '车': 'male', '犬': 'male', '犭': 'male',
  '贝': 'male', '门': 'male', '舟': 'male', '鸟': 'male',
};

const RADICAL_STYLE_MAP = {
  '氵': [['poetic','balanced'],['classic','poetic']],
  '水': [['poetic','balanced'],['classic','poetic']],
  '木': [['balanced','classic'],['poetic','balanced']],
  '钅': [['classic','modern'],['classic','balanced']],
  '金': [['classic','modern'],['classic','balanced']],
  '日': [['bright','classic'],['bright','balanced']],
  '亻': [['classic','balanced'],['balanced','modern']],
  '人': [['classic','balanced'],['balanced','modern']],
  '王': [['poetic','classic'],['classic','balanced']],
  '玉': [['poetic','classic'],['classic','balanced']],
  '女': [['poetic','bright'],['classic','poetic']],
  '艹': [['poetic','bright'],['bright','modern']],
  '火': [['bright','classic'],['bright','modern']],
  '灬': [['bright','classic'],['bright','modern']],
  '土': [['classic','balanced'],['balanced','modern']],
  '山': [['classic','balanced'],['poetic','classic']],
  '石': [['classic','balanced'],['classic','modern']],
  '心': [['classic','balanced'],['balanced','modern']],
  '忄': [['classic','balanced'],['balanced','modern']],
  '言': [['classic','balanced'],['classic','modern']],
  '讠': [['classic','balanced'],['classic','modern']],
  '力': [['classic','modern'],['balanced','modern']],
  '刂': [['classic','modern'],['classic','balanced']],
  '宀': [['classic','balanced'],['poetic','classic']],
  '辶': [['modern','balanced'],['classic','balanced']],
  '走': [['modern','balanced'],['classic','balanced']],
  '月': [['poetic','bright'],['classic','poetic']],
  '纟': [['poetic','classic'],['bright','poetic']],
  '礻': [['classic','poetic'],['classic','balanced']],
  '弓': [['classic','balanced'],['classic','modern']],
  '舟': [['modern','poetic'],['balanced','modern']],
  '鸟': [['poetic','classic'],['bright','poetic']],
  '鱼': [['poetic','balanced'],['classic','poetic']],
  '雨': [['poetic','bright'],['classic','poetic']],
  '马': [['classic','modern'],['balanced','modern']],
  '车': [['modern','balanced'],['classic','modern']],
  '禾': [['classic','balanced'],['balanced','modern']],
  '竹': [['poetic','classic'],['classic','balanced']],
  '田': [['classic','balanced'],['balanced','modern']],
  '贝': [['classic','modern'],['balanced','modern']],
  '足': [['modern','balanced'],['classic','balanced']],
  '立': [['classic','modern'],['balanced','modern']],
  '羽': [['poetic','bright'],['classic','poetic']],
  '彡': [['poetic','bright'],['classic','poetic']],
  '犬': [['classic','modern'],['balanced','modern']],
  '犭': [['classic','modern'],['balanced','modern']],
  '门': [['classic','balanced'],['classic','modern']],
  '口': [['balanced','modern'],['classic','balanced']],
  '目': [['classic','balanced'],['bright','classic']],
  '衣': [['classic','poetic'],['poetic','balanced']],
  '衤': [['classic','poetic'],['poetic','balanced']],
  '米': [['classic','balanced'],['balanced','modern']],
  '巾': [['classic','balanced'],['balanced','modern']],
  '广': [['classic','balanced'],['poetic','classic']],
  '龙': [['classic','bright'],['classic','poetic']],
  '风': [['poetic','bright'],['classic','poetic']],
};

const ELEMENT_STYLE_FALLBACK = {
  '木': [['balanced','classic'],['poetic','balanced']],
  '火': [['bright','classic'],['bright','modern']],
  '土': [['classic','balanced'],['balanced','modern']],
  '金': [['classic','modern'],['classic','balanced']],
  '水': [['poetic','balanced'],['classic','poetic']],
};

function generateRadicalMeaning(char, element, strokes, tone) {
  try {
    const ri = cnchar.radical(char);
    const radical = ri?.[0]?.radical;
    if (radical && RADICAL_MEANING_MAP[radical]) {
      const phrases = RADICAL_MEANING_MAP[radical];
      const cp = char.codePointAt(0);
      const elemIdx = ['木','火','土','金','水'].indexOf(element);
      const idx = Math.abs(cp + elemIdx * 31 + tone * 7 + strokes * 13) % phrases.length;
      return phrases[idx];
    }
  } catch {}
  return autoMeaning(element, strokes, tone);
}

function assignGender(radical, element) {
  if (radical && RADICAL_GENDER_MAP[radical]) return RADICAL_GENDER_MAP[radical];
  if (element === '火' || element === '金') return 'male';
  if (element === '水') return 'neutral';
  return 'neutral';
}

function assignTags(char, radical, element, tone) {
  const options = (radical && RADICAL_STYLE_MAP[radical])
    ? RADICAL_STYLE_MAP[radical]
    : (ELEMENT_STYLE_FALLBACK[element] || [['balanced','classic']]);
  const cp = char.codePointAt(0);
  const idx = Math.abs(cp + tone) % options.length;
  return options[idx];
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

  // Get radical for meaning generation
  let radical = '';
  try {
    const ri = cnchar.radical(char);
    radical = ri?.[0]?.radical || '';
  } catch {}

  // ═══ Quality tier assignment ═══
  let tier, meaning, nameExamples, tags, gender;
  if (manualMeanings.has(char)) {
    tier = 'manual';
    meaning = manualMeanings.get(char);
    gender = manualGenders.get(char);
    tags = manualTags.get(char);
  } else {
    gender = assignGender(radical, element);
    // Check GSC for element override (国标五行优先)
    const gsc = gscMap?.get(char);
    const elemFromGsc = gsc?.element;
    // If GSC has a different valid element, use it (overrides cnchar-info)
    if (elemFromGsc && elemFromGsc !== element && VALID_ELEMENTS.has(elemFromGsc)) {
      element = elemFromGsc; // override with national standard wuxing
    }
    tags = assignTags(char, radical, element, tone);

    // Quality tier: enriched (mapull/GSC) > radical > kangxi
    const mapull = mapullMap?.get(char);
    const csdn = csdnMap?.get(char);

    if (mapull?.primary && gsc?.element) {
      // Both mapull meaning + GSC wuxing = best quality
      tier = 'enriched';
      meaning = mapull.primary;
      if (mapull.citations?.length) {
        nameExamples = mapull.citations.map(c => `「${c.text}」—${c.book}`).join('; ');
      }
    } else if (mapull?.primary) {
      tier = 'enriched';
      meaning = mapull.primary;
    } else if (csdn?.meaning) {
      tier = 'enriched';
      meaning = csdn.meaning;
      if (csdn.fortune) nameExamples = csdn.fortune;
    } else if (gsc?.element || wuxingMap?.has(char)) {
      // Verified by external dictionary
      tier = 'radical';
      meaning = generateRadicalMeaning(char, element, strokes, tone);
    } else {
      // Default: use radical-aware meaning engine
      meaning = generateRadicalMeaning(char, element, strokes, tone);
      let hasRadicalMeaning = false;
      try {
        const ri = cnchar.radical(char);
        const r = ri?.[0]?.radical;
        if (r && RADICAL_MEANING_MAP[r]) hasRadicalMeaning = true;
      } catch {}
      tier = hasRadicalMeaning ? 'radical' : 'kangxi';
    }
  }

  results.push({ char, strokes, element, tone, pinyin, gender, tags, meaning, tier, nameExamples });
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
function esc(s) { return String(s || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'"); }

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

// Sort by tier: manual → enriched → radical → kangxi, grouped by element
const tierOrder = { manual: 0, enriched: 1, radical: 2, kangxi: 3 };
const tierLabels = { manual: '🥇 手工精选', enriched: '🥈 字典增强', radical: '🥉 部首释义', kangxi: '🏅 康熙基础' };

for (const tier of ['manual','enriched','radical','kangxi']) {
  const group = results.filter(c => c.tier === tier);
  if (group.length === 0) continue;
  output += `\n  // === ${tierLabels[tier]} (${group.length}字) ===\n`;
  for (const c of group) {
    const meaningStr = typeof c.meaning === 'string'
      ? `'${esc(c.meaning)}'`
      : `{ primary: '${esc(c.meaning?.primary||'')}', secondary: '${esc(c.meaning?.secondary||'')}', source: '${esc(c.meaning?.source||tier)}' }`;
    const examplesStr = c.nameExamples ? `'${esc(c.nameExamples)}'` : 'null';
    output += `  { char: '${esc(c.char)}', strokes: ${c.strokes}, element: '${esc(c.element)}', tone: ${c.tone}, pinyin: '${esc(c.pinyin)}', gender: '${esc(c.gender)}', tags: ${fmt(c.tags)}, meaning: ${meaningStr}, tier: '${esc(tier)}', nameExamples: ${examplesStr} },\n`;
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
const tierCounts = {}; results.forEach(c => tierCounts[c.tier] = (tierCounts[c.tier]||0)+1);
console.log(`Total characters: ${results.length} (${Object.entries(tierCounts).map(([t,n]) => `${t}=${n}`).join(', ')})`);
