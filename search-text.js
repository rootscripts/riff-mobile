const NON_LATIN_SCRIPT_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af\u0400-\u04ff\u0600-\u06ff\u0590-\u05ff\u0e00-\u0e7f]/;

function normalizeSearch(value) {
  if (typeof value !== 'string') return '';
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f\u0591-\u05c7\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed]/g, '')
    .replace(/\u0640/g, '')
    .replace(/[\u06cc\u0649]/g, '\u064a')
    .replace(/\u06a9/g, '\u0643')
    .replace(/\u0629/g, '\u0647')
    .replace(/\u06c1/g, '\u0647')
    .replace(/[\u2018\u2019\u02bc\u2032]/g, "'")
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeInnertubeQuery(value) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u2018\u2019\u02bc\u2032]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function splitQueryDash(value) {
  if (typeof value !== 'string') return null;
  const cleaned = value
    .replace(/[\u2018\u2019\u02bc\u2032]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  const m = cleaned.match(/^(.+?)\s+[\u2010-\u2015\u2212-]\s+(.+)$/);
  if (!m) return null;
  const left = m[1].trim();
  const right = m[2].trim();
  if (!left || !right) return null;
  if (/^(?:topic|official|audio|video|lyrics?|single|ep|remix|instrumental|karaoke|cover|live|acoustic)$/i.test(right)) return null;
  return { left, right };
}

function hasNonLatinScript(value) {
  return typeof value === 'string' && NON_LATIN_SCRIPT_RE.test(value);
}

function tokenizeSearch(value) {
  const normalized = normalizeSearch(value)
    .normalize('NFC')
    .replace(/[\u2018\u2019\u02bc`´]/g, "'");
  if (!normalized) return [];
  return normalized
    .split(/[\s\u3010\u3011\u300e\u300f\u300c\u300d()\[\]\-_.,:;!?\/\\|"\u201c\u201d\u00ab\u00bb\u2013\u2014\u30fb\u3001\u3002]+/)
    .map(t => t.replace(/^'+|'+$/g, ''))
    .filter(Boolean);
}

if (typeof module !== 'undefined') module.exports = { normalizeSearch, normalizeInnertubeQuery, splitQueryDash, hasNonLatinScript, tokenizeSearch };
