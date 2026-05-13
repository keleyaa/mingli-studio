// Find Kangxi stroke discrepancies in built-in character database
const fs = require('fs');
const cnchar = require('cnchar');
const trad = require('cnchar-trad');
cnchar.use(trad);

// Load Kangxi CSV
const csv = fs.readFileSync('/tmp/kangxi-strokecount.csv', 'utf8');
const lines = csv.split('\n');
const kangxiMap = new Map();
for (const line of lines) {
  if (!line.startsWith('U+')) continue;
  const parts = line.split(',');
  if (parts.length < 4) continue;
  kangxiMap.set(parts[2], parseInt(parts[3], 10));
}

function trueKangxi(char) {
  // Convert to traditional, then lookup
  const trad = cnchar.convert?.simpleToTrad?.(char) || char;
  return kangxiMap.get(trad) || kangxiMap.get(char) || null;
}

// Read data.js to extract characters
const dataJs = fs.readFileSync('src/data.js', 'utf8');

// Extract SURNAMES strokes
const surnamePattern = /\{ text: '(.+?)', strokes: (\d+)/g;
let match;
console.log('=== SURNAME DISCREPANCIES ===');
let surnameFixes = [];
while ((match = surnamePattern.exec(dataJs)) !== null) {
  const text = match[1];
  const currentStrokes = parseInt(match[2]);
  const expected = trueKangxi(text);
  if (expected !== null && currentStrokes !== expected) {
    // For compound surnames, check each char
    const chars = [...text];
    let expectedTotal = 0;
    for (const c of chars) {
      const es = trueKangxi(c);
      if (es !== null) expectedTotal += es;
      else expectedTotal += currentStrokes; // fallback
    }
    if (currentStrokes !== expectedTotal) {
      console.log(`  ${text}: current=${currentStrokes}, correct=${expectedTotal}`);
      surnameFixes.push({ text, currentStrokes, correct: expectedTotal });
    }
  }
}

// Extract CHARACTERS strokes
const charPattern = /\{ char: '(.+?)', strokes: (\d+)/g;
console.log('\n=== CHARACTER DISCREPANCIES ===');
let charFixes = [];
while ((match = charPattern.exec(dataJs)) !== null) {
  const char = match[1];
  const currentStrokes = parseInt(match[2]);
  const expected = trueKangxi(char);
  if (expected !== null && currentStrokes !== expected) {
    console.log(`  ${char}: current=${currentStrokes}, correct=${expected}`);
    charFixes.push({ char, currentStrokes, correct: expected });
  }
}

console.log(`\nTotal: ${surnameFixes.length} surname fixes, ${charFixes.length} character fixes`);
