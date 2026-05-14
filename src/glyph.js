// Glyph/shape analysis for Chinese name characters
// Uses radical + structure data from cnchar-radical

const STRUCTURE_BALANCE = {
  '左右结构': { left: 0.5, right: 0.5, width: 'normal' },
  '上下结构': { top: 0.5, bottom: 0.5, width: 'normal' },
  '独体结构': { width: 'narrow', simplicity: 'high' },
  '半包围结构': { width: 'wide', complexity: 'medium' },
  '全包围结构': { width: 'wide', complexity: 'high' },
  '上中下结构': { width: 'normal', complexity: 'high' },
  '左中右结构': { width: 'wide', complexity: 'high' },
  '品字结构': { width: 'wide', complexity: 'high' },
  '镶嵌结构': { width: 'normal', complexity: 'medium' }
};

export function getGlyphInfo(charObj) {
  const strokes = charObj.strokes || 8;
  const radical = charObj.radical || '';
  const structure = charObj.structure || '';

  return {
    strokes,
    radical,
    structure,
    complexity: getComplexity(strokes, structure),
    balance: getStructureBalance(structure),
    writingEase: getWritingEase(strokes, structure)
  };
}

function getComplexity(strokes, structure) {
  if (strokes <= 5) return '简洁';
  if (strokes <= 10) return '适中';
  if (strokes <= 16) return '繁复';
  if (strokes <= 22) return '较繁';
  return '甚繁';
}

function getStructureBalance(structure) {
  return STRUCTURE_BALANCE[structure] || { width: 'normal' };
}

function getWritingEase(strokes, structure) {
  if (strokes <= 6) return '极易书写';
  if (strokes <= 10) return '容易书写';
  if (strokes <= 16) return '可以书写';
  if (strokes <= 22) return '稍难书写';
  return '较难书写';
}

// Score visual balance between two given-name characters
export function scoreGlyphBalance(givenChars) {
  if (!givenChars || givenChars.length < 2) return 50;

  const [a, b] = givenChars;
  const sa = a.strokes || 8;
  const sb = b.strokes || 8;
  const structA = a.structure || '';
  const structB = b.structure || '';

  let score = 50;

  // Stroke count difference
  const diff = Math.abs(sa - sb);
  if (diff <= 2) score += 24;
  else if (diff <= 5) score += 12;
  else if (diff <= 8) score += 0;
  else score -= 16;

  // Structure complementarity
  if (structA && structB) {
    // Different structures are more visually interesting
    if (structA !== structB) score += 8;

    // Avoid two highly complex structures together
    const complexTypes = ['上中下结构', '左中右结构', '品字结构', '全包围结构'];
    if (complexTypes.includes(structA) && complexTypes.includes(structB)) score -= 6;

    // Good pairs: 左右+左右, 上下+上下 (symmetrical but different shapes)
    if (structA === structB && (structA === '左右结构' || structA === '上下结构')) score += 4;
  }

  // Stroke range preference
  const bothIdeal = sa >= 5 && sa <= 22 && sb >= 5 && sb <= 22;
  if (bothIdeal) score += 4;

  return Math.max(0, Math.min(100, score));
}

export function getGlyphDescription(givenChars) {
  if (!givenChars || givenChars.length < 2) return '单字名以字形稳正为主。';

  const [a, b] = givenChars;
  const sa = a.strokes || 8;
  const sb = b.strokes || 8;
  const structA = a.structure || '';
  const structB = b.structure || '';

  const parts = [];

  const diff = Math.abs(sa - sb);
  if (diff <= 3) parts.push(`两字笔画差${diff}，视觉均衡`);
  else if (diff <= 7) parts.push(`两字笔画差${diff}，轻重有变化`);
  else parts.push(`两字笔画差${diff}，视觉轻重偏明显`);

  if (structA && structB) {
    if (structA === structB) parts.push(`同为${structA}，结构统一`);
    else parts.push(`${structA}配${structB}，结构互补`);
  }

  const easeA = getWritingEase(sa, structA);
  const easeB = getWritingEase(sb, structB);
  parts.push(`书写：首字${easeA}，次字${easeB}`);

  return parts.join('；') + '。';
}
