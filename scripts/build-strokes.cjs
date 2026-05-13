// Build Kangxi stroke data from breezyreeds/kangxi-strokecount (MIT License)
// Download CSV from: https://raw.githubusercontent.com/breezyreeds/kangxi-strokecount/master/kangxi-strokecount.csv

const fs = require('fs');
const csvPath = process.argv[2] || '/tmp/kangxi-strokecount.csv';

if (!fs.existsSync(csvPath)) {
  console.error('CSV not found. Download from:');
  console.error('https://raw.githubusercontent.com/breezyreeds/kangxi-strokecount/master/kangxi-strokecount.csv');
  process.exit(1);
}

const csv = fs.readFileSync(csvPath, 'utf8');
const lines = csv.split('\n');
const map = new Map();
let count = 0;

for (const line of lines) {
  if (!line.startsWith('U+')) continue;
  const parts = line.split(',');
  if (parts.length < 4) continue;
  const char = parts[2];
  const strokes = parseInt(parts[3], 10);
  if (!char || isNaN(strokes) || strokes < 1) continue;
  map.set(char, strokes);
  count++;
}

// Compact object format
const obj = {};
for (const [char, strokes] of map) {
  obj[char] = strokes;
}
const content = `// Kangxi radical-based stroke data from breezyreeds/kangxi-strokecount (${count} chars, MIT License)\nexport const STROKES = ${JSON.stringify(obj)};\n`;
fs.writeFileSync('src/strokes.js', content, 'utf8');

console.log('Generated strokes.js with', count, 'Kangxi stroke entries');
console.log('Raw size:', (fs.statSync('src/strokes.js').size / 1024).toFixed(1), 'KB');

// Verify
const tests = [['王', 5], ['陈', 16], ['张', 11], ['马', 10], ['为', 12], ['华', 14], ['沐', 8], ['恬', 10], ['明', 8], ['文', 4], ['李', 7]];
let ok = 0;
for (const [c, expected] of tests) {
  const got = map.get(c);
  const status = got === expected ? '✓' : '✗ expected ' + expected;
  if (got === expected) ok++;
  console.log('  ' + c + ': ' + got + ' ' + status);
}
console.log('Verification: ' + ok + '/' + tests.length + ' passed');
