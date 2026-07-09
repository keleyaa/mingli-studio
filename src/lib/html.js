import { BRANCH_ELEMENTS, ELEMENT_CYCLE, STEM_ELEMENTS, TEN_GOD_TERMS, elementForTenGod } from '../domain/constants.js';

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function escapeAttr(value) {
  return escapeHtml(value);
}

export function elementBadge(element, tag = 'span') {
  const safe = escapeHtml(element);
  return `<${tag} class="element element-${safe}">${safe}</${tag}>`;
}

export function coloredText(text, element, tag = 'span') {
  return `<${tag} class="element element-${escapeHtml(element)}">${escapeHtml(text)}</${tag}>`;
}

function detectElementFromNaYin(text) {
  const value = String(text || '');
  const match = value.match(/[木火土金水](?!.*[木火土金水])/);
  return match ? match[0] : '';
}

export function renderNaYinHtml(text) {
  const naYin = String(text || '').trim();
  const element = detectElementFromNaYin(naYin);
  if (!element) return escapeHtml(naYin);
  return coloredText(naYin, element);
}

export function renderPillarInlineHtml(pillar) {
  return `${coloredText(pillar.stem, pillar.stemElement)}${coloredText(pillar.branch, pillar.branchElement)}`;
}

export function renderGanZhiHtml(item) {
  return `${coloredText(item.stem, item.stemElement)}${coloredText(item.branch, item.branchElement)}`;
}

export function branchElement(branch) {
  return BRANCH_ELEMENTS[String(branch || '')] || '';
}

const NA_YIN_TERMS = [
  '海中金','炉中火','大林木','路旁土','剑锋金','山头火','涧下水','城头土','白蜡金','杨柳木',
  '泉中水','屋上土','霹雳火','松柏木','长流水','砂中金','山下火','平地木','壁上土','金箔金',
  '覆灯火','天河水','大驿土','钗钏金','桑柘木','大溪水','沙中土','天上火','石榴木','大海水'
].sort((a, b) => b.length - a.length);

const TEN_GOD_PATTERN = [...TEN_GOD_TERMS].sort((a, b) => b.length - a.length).join('|');

export function colorElementsInText(text, analysis = null) {
  const dayElement = analysis?.bazi?.dayElement || '';
  const source = String(text ?? '');
  if (!source) return '';
  const placeholders = [];
  const mark = (html) => {
    const token = `@@C${placeholders.length}@@`;
    placeholders.push({ token, html });
    return token;
  };

  let t = source;

  for (const term of NA_YIN_TERMS) {
    const element = detectElementFromNaYin(term);
    if (element) t = t.replaceAll(term, mark(coloredText(term, element)));
  }

  t = t.replace(/([甲乙丙丁戊己庚辛壬癸])([金木水火土])/g, (_, stem, el) =>
    mark(coloredText(`${stem}${el}`, el))
  );

  t = t.replace(/([子丑寅卯辰巳午未申酉戌亥])时/g, (_, branch) => {
    const el = BRANCH_ELEMENTS[branch];
    return el ? mark(coloredText(`${branch}时`, el)) : `${branch}时`;
  });

  t = t.replace(/(年支|月支|日支|时支)([子丑寅卯辰巳午未申酉戌亥])/g, (_, prefix, branch) => {
    const el = BRANCH_ELEMENTS[branch];
    return el ? `${prefix}${mark(coloredText(branch, el))}` : `${prefix}${branch}`;
  });

  t = t.replace(
    /(宜取|调候宜取)(\s*)([甲乙丙丁戊己庚辛壬癸](?:[、，\/+＋\s]+[甲乙丙丁戊己庚辛壬癸])+)/g,
    (_, prefix, space, sequence) => {
      const html = [...sequence].map(c => {
        const el = STEM_ELEMENTS[c];
        return el ? coloredText(c, el) : escapeHtml(c);
      }).join('');
      return `${prefix}${space}${mark(`<span class="element-seq">${html}</span>`)}`;
    }
  );

  t = t.replace(
    /(日干|日主为|日主|年干|月干|时干|主气|宜取|调候宜取)(\s*)([甲乙丙丁戊己庚辛壬癸])/g,
    (_, prefix, space, stem) => {
      const el = STEM_ELEMENTS[stem];
      return el ? `${prefix}${space}${mark(coloredText(stem, el))}` : `${prefix}${space}${stem}`;
    }
  );

  t = t.replace(/[金木水火土](?:[、，\/+＋\s]+[金木水火土])+/g, segment => {
    const html = [...segment].map(c => '金木水火土'.includes(c) ? elementBadge(c) : escapeHtml(c)).join('');
    return mark(`<span class="element-seq">${html}</span>`);
  });

  if (dayElement) {
    t = t.replace(new RegExp(`(${TEN_GOD_PATTERN})`, 'g'), term => {
      const el = elementForTenGod(term, dayElement);
      return el ? mark(coloredText(term, el)) : term;
    });
  }

  t = t.replace(
    /(局势偏向|偏向|需补|喜|忌|用神取|用神|调候宜取|调候取|已取|属|优先补益)(\s*)([金木水火土])(?=[，。、；：,\s]|$)/g,
    (_, prefix, space, el) => mark(coloredText(`${prefix}${space}${el}`, el))
  );

  let result = escapeHtml(t);
  for (const { token, html } of placeholders) {
    result = result.replaceAll(token, html);
  }
  return result;
}
