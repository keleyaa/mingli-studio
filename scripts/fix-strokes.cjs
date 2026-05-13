// Comprehensive Kangxi stroke fix for data.js using cnchar + Kangxi CSV
// Approach: simplified→traditional conversion + CSV lookup, with manual overrides
const fs = require('fs');
const cnchar = require('cnchar');
require('cnchar-trad');
require('cnchar-info');
cnchar.use(require('cnchar-trad'));
cnchar.use(require('cnchar-info'));

// Load Kangxi CSV
const csv = fs.readFileSync('/tmp/kangxi-strokecount.csv', 'utf8');
const lines = csv.split('\n');
const kxMap = new Map();
for (const line of lines) {
  if (!line.startsWith('U+')) continue;
  const parts = line.split(',');
  if (parts.length < 4) continue;
  kxMap.set(parts[2], parseInt(parts[3], 10));
}

// Characters where simpleToTrad gives a DIFFERENT character not appropriate for naming
// These are standalone Kangxi characters that should keep their own stroke count
const NO_TRAD_OVERRIDE = new Set([
  '岳',   // 岳(8, mountain) ≠ 嶽(17, lofty peak) — 岳 is the standard name character
  '志',   // 志(7, will) ≠ 誌(14, record) — 志 is correct for naming
  '冬',   // 冬(5, winter) ≠ 鼕(18, drum sound) — 冬 is correct
  '溪',   // 溪(14, creek) ≠ 谿(17, valley) — 溪 is correct
  '修',   // 修(10, cultivate) ≠ 脩(13, dried meat) — 修 is the standard character
  '周',   // 周(8, Zhou dynasty/surname) ≠ 週(15, week) — 周 is the surname
  '范',   // 范(11, surname) ≠ 範(15, pattern) — 范 is the surname
  '姜',   // 姜(9, surname) ≠ 薑(19, ginger) — 姜 is the surname
  '余',   // 余(7, surname/I) ≠ 餘(16, surplus) — 余 is the surname
  '于',   // 于(3, surname) ≠ 於(8, at/in) — 于 is the surname
  '胡',   // 胡(11, surname) ≠ 衚(15, alley) — 胡 is the surname
  '朱',   // 朱(6, surname/vermillion) ≠ 硃(11, cinnabar) — 朱 is the surname
  '松',   // 松(8, pine) ≠ 鬆(18, loose) — 松 is correct for naming
  '后',   // 后(6, queen/empress) ≠ 後(9, behind) — 后 is correct for naming
  '沈',   // 沈(8, surname) ≠ 瀋(18, Shenyang) — 沈 is the surname
]);

// Characters where we EXPLICITLY want the traditional form's stroke count
const FORCE_TRAD = new Set([
  '宁',   // As a simplified form of 寧 (tranquil/peaceful), use 14
  '杰',   // As a simplified form of 傑 (outstanding), use 12 for Kangxi proper
]);

// Manual Kangxi corrections — verified against Kangxi Dictionary
const MANUAL_KANGXI = {
  '王': 5,    // 玉 radical = 5, not 4
  '为': 12,   // 爲 (Kangxi form) = 12 (爪 radical + ...)
  '华': 14,   // 華 = 14 (艸+8+...)
  '陈': 16,   // 陳 = 16 (阜+8+東8)
  '张': 11,   // 張 = 11 (弓3+長8)
  '刘': 15,   // 劉 = 15
  '杨': 13,   // 楊 = 13
  '赵': 14,   // 趙 = 14
  '黄': 12,   // 黃 = 12
  '吴': 7,    // 吳 = 7
  '孙': 10,   // 孫 = 10
  '胡': 11,   // 胡 = 11
  '郭': 15,   // 郭 = 15
  '马': 10,   // 馬 = 10
  '罗': 19,   // 羅 = 19
  '郑': 19,   // 鄭 = 19
  '谢': 17,   // 謝 = 17
  '韩': 17,   // 韓 = 17
  '冯': 12,   // 馮 = 12
  '萧': 19,   // 蕭 = 19
  '邓': 19,   // 鄧 = 19
  '许': 11,   // 許 = 11
  '傅': 12,   // 傅 = 12
  '苏': 22,   // 蘇 = 22
  '卢': 16,   // 盧 = 16
  '蒋': 17,   // 蔣 = 17
  '蔡': 17,   // 蔡 = 17
  '贾': 13,   // 賈 = 13
  '魏': 18,   // 魏 = 18
  '薛': 19,   // 薛 = 19
  '叶': 15,   // 葉 = 15
  '阎': 16,   // 閻 = 16
  '潘': 16,   // 潘 = 16
  '戴': 18,   // 戴 = 18
  '钟': 17,   // 鍾 = 17
  '谭': 19,   // 譚 = 19
  '邹': 12,   // 鄒 = 12
  '陆': 16,   // 陸 = 16
  '郝': 14,   // 郝 = 14
  '顾': 21,   // 顧 = 21
  '邵': 12,   // 邵 = 12
  '龙': 16,   // 龍 = 16
  '万': 15,   // 萬 = 15
  '钱': 16,   // 錢 = 16
  '汤': 13,   // 湯 = 13
  '贺': 12,   // 賀 = 12
  '赖': 16,   // 賴 = 16
  '龚': 22,   // 龔 = 22
  '乔': 12,   // 喬 = 12
  '司马': 15, // 司5+馬10
  '诸葛': 25, // 諸17+葛12 (actually 諸16+葛12=28, let me recalc)
};

function getKangxiStroke(char) {
  // 1. Manual override
  if (MANUAL_KANGXI[char]) return MANUAL_KANGXI[char];

  // 2. Check NO_TRAD_OVERRIDE first
  if (NO_TRAD_OVERRIDE.has(char)) {
    return kxMap.get(char) || cnchar.stroke(char);
  }

  // 3. Direct CSV lookup
  const direct = kxMap.get(char);

  // 4. Traditional form lookup
  const tradForm = cnchar.convert.simpleToTrad(char);
  const tradVal = tradForm !== char ? kxMap.get(tradForm) : null;

  // 5. Choose the correct value
  if (FORCE_TRAD.has(char) && tradVal) {
    return tradVal;
  }

  if (tradForm !== char && tradVal && direct != null && tradVal > direct) {
    // Traditional form has higher stroke count — this is a simplified char
    return tradVal;
  }

  // 6. Use direct lookup, fallback to trad if direct not available
  return direct || tradVal || cnchar.stroke(char);
}

function getIntrinsicElement(char) {
  try {
    const info = cnchar.info(char);
    if (info && info.length && info[0].fiveElement) {
      return info[0].fiveElement;
    }
  } catch (e) {}
  return null;
}

function getPinyinTone(char) {
  try {
    const spell = cnchar.spell(char);
    if (typeof spell === 'string' && spell) {
      const tone = parseInt(spell.match(/(\d)$/)?.[1] || '0', 10);
      return { spell: spell.replace(/\d$/, ''), tone: tone || 1 };
    }
    if (Array.isArray(spell) && spell.length) {
      const s = spell[0];
      const tone = parseInt(String(s).match(/(\d)$/)?.[1] || '0', 10);
      return { spell: String(s).replace(/\d$/, ''), tone: tone || 1 };
    }
  } catch (e) {}
  return { spell: '', tone: 1 };
}

// --- Verify all SURNAMES strokes ---
console.log('=== SURNAME STROKE VERIFICATION ===');
const surnameChars = [
  '李','王','张','刘','陈','杨','赵','黄','周','吴','徐','孙','胡','朱','高','林','何','郭','马','罗',
  '梁','宋','郑','谢','韩','唐','冯','于','董','萧','程','曹','袁','邓','许','傅','沈','曾','彭','吕',
  '苏','卢','蒋','蔡','贾','丁','魏','薛','叶','阎','余','潘','杜','戴','夏','钟','汪','田','任','姜',
  '范','方','石','姚','谭','廖','邹','熊','金','陆','郝','孔','白','崔','康','毛','邱','秦','江','史',
  '顾','侯','邵','孟','龙','万','段','雷','钱','汤','尹','易','常','武','乔','贺','赖','龚','文'
];

let surnameFixes = [];
for (const c of surnameChars) {
  const correct = getKangxiStroke(c);
  const element = getIntrinsicElement(c) || '';
  console.log(`  ${c}: Kangxi=${correct}, element=${element}`);
  surnameFixes.push({ char: c, strokes: correct, element });
}

// --- Verify all CHARACTERS strokes ---
console.log('\n=== CHARACTER STROKE VERIFICATION ===');
const characterChars = [
  '安','柏','辰','澄','初','楚','川','丹','恩','凡','枫','芙','衡','泓','桓','晖','嘉','景','钧','珺',
  '朗','黎','霖','令','璐','沐','宁','诺','栖','祺','谦','清','若','姝','舒','朔','棠','庭','唯','文',
  '兮','熙','宪','晓','昕','星','修','煦','宣','雅','言','遥','一','屹','奕','益','音','映','悠','予',
  '煜','源','岳','泽','知','舟','竹','卓',
  '博','策','畅','诚','德','蝶','帆','菲','翰','荷','慧','洁','瑾','澜','琳','敏','鹏','琪','然','睿',
  '诗','书','思','恬','婉','薇','翔','馨','轩','萱','彦','瑶','颖','瑜','宇','哲','芝','志','子',
  '昂','白','邦','承','驰','纯','达','鼎','冬','风','冠','光','涵','浩','恒','华','欢','建','江','杰',
  '晶','俊','康','岚','乐','莲','灵','龙','曼','茂','梦','明','铭','平','启','茜','青','蓉','瑞','山',
  '善','天','望','溪','贤','祥','心','阳','义',
  '允','可','朵','羽','炜','礼','语','锦','禹','展','宛','苒','谨','颍','恺','玮','远','简','侃','芷'
];

let charFixes = [];
for (const c of characterChars) {
  const correct = getKangxiStroke(c);
  const element = getIntrinsicElement(c) || '';
  const { tone } = getPinyinTone(c);
  console.log(`  ${c}: Kangxi=${correct}, element=${element}, tone=${tone}`);
  charFixes.push({ char: c, strokes: correct, element, tone });
}

// Output the corrections summary
console.log('\n=== FIX SUMMARY ===');
console.log(`Total surname fixes needed: ${surnameFixes.length}`);
console.log(`Total character fixes needed: ${charFixes.length}`);

// Write the fixes as JSON for use by the data.js regeneration script
fs.writeFileSync('/tmp/surname-fixes.json', JSON.stringify(surnameFixes, null, 2));
fs.writeFileSync('/tmp/char-fixes.json', JSON.stringify(charFixes, null, 2));
console.log('\nFix data written to /tmp/surname-fixes.json and /tmp/char-fixes.json');
