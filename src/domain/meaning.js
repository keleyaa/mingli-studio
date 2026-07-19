const META_CLAUSE = /^(?:——见|本义\s*[:：]|省声|同本义|形声(?:字)?|会意(?:字)?)/;
const MEANING_CONTENT = /[\p{Script=Han}A-Za-z0-9]/u;
const FALLBACK_MEANING = '字义需结合语境审慎考察';

function cleanMeaning(value) {
  return String(value || '')
    .split(/[。；;]+/)
    .map((clause) => clause.trim())
    .filter((clause) => clause && MEANING_CONTENT.test(clause) && !META_CLAUSE.test(clause))
    .join('；');
}

export function isProfessionalMeaning(value) {
  return cleanMeaning(value).length > 0;
}

export function formatProfessionalMeaning(value) {
  return cleanMeaning(value) || FALLBACK_MEANING;
}
