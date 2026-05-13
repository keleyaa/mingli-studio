// Rebuild strokes.js with proper Kangxi-corrected stroke data
// Uses cnchar-trad to convert simplified chars to traditional for correct lookup
const fs = require('fs');
const cnchar = require('cnchar');
require('cnchar-trad');
cnchar.use(require('cnchar-trad'));

console.log('Loading Kangxi CSV...');
const csv = fs.readFileSync('/tmp/kangxi-strokecount.csv', 'utf8');
const lines = csv.split('\n');
const kxMap = new Map();
for (const line of lines) {
  if (!line.startsWith('U+')) continue;
  const parts = line.split(',');
  if (parts.length < 4) continue;
  kxMap.set(parts[2], parseInt(parts[3], 10));
}
console.log(`Loaded ${kxMap.size} entries from CSV`);

// Characters where trad conversion gives wrong character for naming
const NO_TRAD = new Set(['岳','志','冬','溪','修','周','范','姜','余','于','胡','朱','松','后','沈']);
const FORCE_TRAD = new Set(['宁','杰']);
// Manual corrections
const MANUAL = { '王': 5 };

// Track fixes
let totalFixed = 0;
let totalKept = 0;

console.log('Building corrected strokes...');
const corrected = {};

for (const [char, strokes] of kxMap) {
  let correct = strokes;

  if (MANUAL[char]) {
    correct = MANUAL[char];
  } else if (!NO_TRAD.has(char)) {
    let forceFixed = false;

    if (FORCE_TRAD.has(char)) {
      const trad = cnchar.convert.simpleToTrad(char);
      if (trad !== char && kxMap.get(trad)) {
        correct = kxMap.get(trad);
        forceFixed = true;
      }
    }

    if (!forceFixed) {
      const trad = cnchar.convert.simpleToTrad(char);
      if (trad !== char) {
        const tradVal = kxMap.get(trad);
        if (tradVal && tradVal > strokes) {
          correct = tradVal;
        }
      }
    }
  }

  corrected[char] = correct;
  if (correct !== strokes) totalFixed++;
  else totalKept++;
}

console.log(`Fixed: ${totalFixed}, Kept: ${totalKept}`);

// Write output
const content = `// Kangxi radical-based stroke data — corrected with simplified→traditional lookup
// Source: breezyreeds/kangxi-strokecount (MIT License)
// Corrections: cnchar-trad simplified→traditional conversion for ${totalFixed} simplified chars
// Total entries: ${Object.keys(corrected).length}
export const STROKES = ${JSON.stringify(corrected)};\n`;

fs.writeFileSync('src/strokes.js', content, 'utf8');
const size = (fs.statSync('src/strokes.js').size / 1024).toFixed(1);
console.log(`Generated src/strokes.js: ${size} KB`);

// Verify
const tests = [
  ['王', 5], ['陈', 16], ['張', 11], ['张', 11], ['馬', 10], ['马', 10],
  ['为', 12], ['华', 14], ['明', 8], ['文', 4], ['李', 7], ['龙', 16],
  ['国', 11], ['伟', 11], ['晓', 16], ['泽', 17], ['书', 10], ['阳', 17],
  ['远', 17], ['灵', 24], ['宁', 14], ['杰', 12], ['枫', 13], ['洁', 16],
  ['岳', 8], ['志', 7], ['冬', 5], ['溪', 14], ['修', 10],
];
let ok = 0, fail = 0;
for (const [c, expected] of tests) {
  const got = corrected[c];
  const status = got === expected ? '✓' : `✗ expected ${expected}`;
  if (got === expected) ok++; else { fail++; console.log(`  FAIL: ${c}: ${got} ${status}`); }
}
console.log(`Verification: ${ok}/${tests.length} passed`);
