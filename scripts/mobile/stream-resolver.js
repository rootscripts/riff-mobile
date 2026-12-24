const { normalizeSearch, tokenizeSearch } = require('../../search-text');
const AUDIO_EXTS = ['.webm', '.opus', '.m4a', '.mp3', '.aac'];
const SYNTHETIC_ID_RE = /^(cand_|dz_|it_|sp_|ym_|alb_|local_|track_|dz-|it-|sp-|sc_|sc-|gn_|lfm_|mb_|ia_|tt_|vk_|trk_|riff-|spotify:)/i;
const FOREIGN_PLATFORM_SET = new Set(['spotify', 'soundcloud', 'local', 'deezer', 'apple', 'yandex', 'tiktok', 'vk']);
const FOREIGN_URL_RE = /(?:soundcloud\.com|spotify\.com|deezer\.com|apple\.com|yandex\.|tiktok\.com|vk\.com)/i;
const SOURCE_CYCLE = ['ytm', 'soundcloud', 'youtube'];
const MUSICAL_BRACKET_TAG_RE = /^(?:(?:feat\.?|ft\.?|featuring|prod\.?|produced\s+by|with|w\/|vs\.?)\b.*|(?:[\w\s.&'-]+\s+)?(?:remix|mix|edit|version|ver\.?|vip|dub|bootleg|mashup|rework|flip|refix)|live(?:\s+at\b.*|\s+from\b.*|\s+\d{4})?|acoustic|unplugged|demo|piano|guitar|orchestral|instrumental|karaoke|a\s*cappella|acapella|slowed(?:\s*\+?\s*reverb)?|reverb|sped\s+up|speed\s+up|nightcore|daycore|bass\s+boosted|8d|remaster(?:ed)?(?:\s+\d{4})?|deluxe|bonus(?:\s+track)?|extended|radio|club|original|short|full|explicit|clean|censored|uncensored|mono|stereo|ost\b.*|soundtrack|theme|(?:part|pt\.?|vol\.?|ch\.?|chapter|act|ep\.?)\s*[\d\w]+|v\d+(?:\.\d+)?|\d{4})$/i;
const NON_LATIN_SCRIPT_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af\u0400-\u04ff\u0600-\u06ff\u0590-\u05ff\u0e00-\u0e7f]/;
const SEARCH_STOPWORDS = new Set([
  'i', 'm', 'im', 'a', 'an', 'the', 'of', 'in', 'on', 'at', 'to', 'for',
  'by', 'with', 'and', 'or', 'is', 'it', 'my', 'me', 'be', 'am', 'are',
  'was', 'you', 'we', 'do', 'so', 'no', 'from', 'as', 'that', 'this'
]);
const VARIANT_MODIFIER_PATTERNS = [
  { key: 'remix', re: /\b(?:remix|rmx|ремикс)\b|リミックス/i },
  { key: 'instrumental', re: /\b(?:instrumental|off[\s-]*vocal|backing\s*track|minus\s*one|минус)\b|\bинструментал\b|\(\s*inst\.?\s*\)|\[\s*inst\.?\s*\]|オフボーカル|インスト/i },
  { key: 'karaoke', re: /\b(?:karaoke|караоке)\b|カラオケ/i },
  { key: 'sped up', re: /\b(?:sped\s*up|speed\s*up|spedups?|ускоренн\p{L}*|ускор\p{L}*)\b/iu },
  { key: 'slowed', re: /\b(?:slowed|slowed\s*down|замедленн\p{L}*|замедл\p{L}*)\b/iu },
  { key: 'reverb', re: /\b(?:reverb|реверб)\b/i },
  { key: 'nightcore', re: /\b(?:nightcore|daycore|найткор)\b/i },
  { key: 'cover', re: /\b(?:cover|tribute|кавер|трибьют|перевод|на\s+русском)\b|歌ってみた|弾いてみた|カバー/i },
  { key: 'live', re: /\b(?:live|concert|лайв|концерт)\b/i },
  { key: 'acoustic', re: /\b(?:acoustic|unplugged|акусти\p{L}*)\b/iu },
  { key: '8d', re: /\b8d\b/i },
  { key: 'bass boosted', re: /\bbass\s*boost(?:ed)?\b|\bбуст\b/i },
  { key: 'mashup', re: /\b(?:mashup|bootleg|megamix|мешап)\b/i },
  { key: 'lofi', re: /\blo[\s-]*fi\b/i },
  { key: 'type beat', re: /\btype\s*beat\b/i },
  { key: 'hardstyle', re: /\bhardstyle\b/i },
  { key: 'snippet', re: /\b(?:snippet|last\s*part|loop|teaser|отрывок|сниппет|слив)\b/i }
];
const CYR_LAT = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z',
  и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
  с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch',
  ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya', і: 'i', ї: 'i', є: 'e', ґ: 'g'
};

function sanitizeId(raw) {
  return String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '');
}

function cleanTrackId(raw) {
  return String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '_');
}

function stripYoutubeTopic(artist) {
  if (!artist || typeof artist !== 'string') return artist || '';
  return artist.endsWith(' - Topic') ? artist.slice(0, -8).trim() : artist;
}

function normalizeSoundCloudUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return rawUrl;
  try {
    const dec = decodeURIComponent(rawUrl);
    const m = dec.match(/soundcloud:tracks:(\d+)/i);
    if (m && m[1]) return 'https://api.soundcloud.com/tracks/' + m[1];
  } catch (_) {}
  return rawUrl;
}

function stripBracketTranslation(title) {
  if (!title || typeof title !== 'string') return title || '';
  const baseWithoutBrackets = title.replace(/\s*\([^()]*\)/g, '').replace(/\s*\[[^\[\]]*\]/g, '').trim();
  if (!baseWithoutBrackets) return title.trim();
  const hasCyrillicBase = /[а-яёіїєґ]/i.test(baseWithoutBrackets);
  const hasNonLatinBase = hasCyrillicBase || /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/.test(baseWithoutBrackets);
  if (!hasNonLatinBase) return title.trim();

  const cyrSelfTags = {
    'интро': 'intro',
    'аутро': 'outro',
    'интерлюдия': 'interlude',
    'скит': 'skit',
    'фристайл': 'freestyle',
    'сниппет': 'snippet',
  };
  const normBaseLower = baseWithoutBrackets.toLowerCase().replace(/ё/g, 'е').trim();

  const filterBracket = (match, inner) => {
    const cleanInner = String(inner || '').trim();
    if (!cleanInner) return match;
    const hasLatin = /[a-zA-Z]/.test(cleanInner);
    const hasCyr = /[а-яёіїєґ]/i.test(cleanInner);
    if (!hasLatin || hasCyr) return match;
    const lowerInner = cleanInner.toLowerCase();
    if (cyrSelfTags[normBaseLower] === lowerInner) return '';
    if (/^(?:intro|outro|interlude|skit|freestyle|snippet)$/i.test(cleanInner)) return match;
    if (MUSICAL_BRACKET_TAG_RE.test(cleanInner)) return match;
    if (/\b(?:feat\.?|ft\.?|featuring|prod\.?|remix|slowed|reverb|sped\s+up|nightcore|live|version|edit|ost)\b/i.test(cleanInner)) return match;
    return '';
  };

  return title
    .replace(/\s*\(([^()]+)\)/g, filterBracket)
    .replace(/\s*\[([^\[\]]+)\]/g, filterBracket)
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function normalizeProvider(raw) {
  const p = String(raw || '').toLowerCase().trim();
  if (p === 'soundcloud' || p === 'sc') return 'soundcloud';
  if (p === 'youtube' || p === 'yt') return 'youtube';
  if (p === 'ytm' || p === 'ytmusic') return 'ytm';
  return '';
}

function normalizeInnertubeQuery(raw) {
  return String(raw || '')
    .replace(/[\u2018\u2019\u02bc\u2032]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function splitQueryDash(raw) {
  const cleaned = String(raw || '')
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

function foldText(str) {
  return String(str || '').toLowerCase()
    .replace(/\s*-\s*topic$/i, '')
    .replace(/\bvevo$/i, '')
    .replace(/[\u2018\u2019\u02bc\u2032']/g, '')
    .replace(/\$/g, 's')
    .split('')
    .map((ch) => (CYR_LAT[ch] !== undefined ? CYR_LAT[ch] : ch))
    .join('')
    .replace(/ks/g, 'x')
    .replace(/kh/g, 'h')
    .replace(/([a-z])1([a-z])/g, '$1i$2')
    .replace(/([a-z])0([a-z])/g, '$1o$2')
    .replace(/([a-z])3([a-z])/g, '$1e$2')
    .replace(/([a-z])4([a-z])/g, '$1a$2')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/(?:yi|yj|yy|iy|ij|ii)\b/g, 'y')
    .replace(/\s+/g, ' ')
    .trim();
}
const foldArtistText = foldText;

function editDist(a, b) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  if (Math.abs(m - n) > 2) return 9;
  const dp = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      dp[j] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[j], dp[j - 1]);
      prev = tmp;
    }
  }
  return dp[n];
}

function sameArtistName(a, b) {
  const fa = foldText(a);
  const fb = foldText(b);
  if (!fa || !fb) {
    const ua = String(a || '').normalize('NFKC').toLowerCase().replace(/\s*-\s*topic$/i, '').replace(/[^\p{L}\p{N}]/gu, '');
    const ub = String(b || '').normalize('NFKC').toLowerCase().replace(/\s*-\s*topic$/i, '').replace(/[^\p{L}\p{N}]/gu, '');
    return Boolean(ua && ub && ua === ub);
  }
  if (fa === fb) return true;
  const ca = fa.replace(/\s+/g, '');
  const cb = fb.replace(/\s+/g, '');
  if (ca === cb) return true;
  const maxD = Math.min(ca.length, cb.length) >= 5 ? 1 : 0;
  return maxD > 0 && editDist(ca, cb) <= maxD;
}

function artistMatchesTarget(trackArtist, targetArtist) {
  if (!trackArtist || !targetArtist) return false;
  if (sameArtistName(trackArtist, targetArtist)) return true;
  const parts = String(trackArtist).split(/[,;&\/×]|\s+(?:feat\.?|ft\.?|with|x)\s+/i).map((s) => s.trim()).filter(Boolean);
  return parts.some((p) => sameArtistName(p, targetArtist));
}

function matchesArtistToken(haystack, needle) {
  if (!haystack || !needle) return false;
  if (haystack === needle) return true;
  const hTokens = haystack.split(' ').filter(Boolean);
  const nTokens = needle.split(' ').filter(Boolean);
  if (!hTokens.length || !nTokens.length) return false;
  if (nTokens.length === 1) return hTokens.includes(nTokens[0]);
  return (` ${haystack} `).includes(` ${needle} `);
}

function isCrossScriptTitle(queryTitle, candTitle) {
  const q = String(queryTitle || '');
  const c = String(candTitle || '');
  if (!q || !c) return false;
  return !NON_LATIN_SCRIPT_RE.test(q) && NON_LATIN_SCRIPT_RE.test(c) && /[a-zA-Z]/.test(q);
}

function checkVariantFlags(queryText, candTitle, candArtist = '') {
  const q = String(queryText || '');
  const titleStr = String(candTitle || '');
  const artistStr = String(candArtist || '');
  let unwanted = false;
  let requestedMatched = false;
  for (const { key, re } of VARIANT_MODIFIER_PATTERNS) {
    const inQ = re.test(q);
    const inCand = re.test(titleStr) || ((key === 'karaoke' || key === 'instrumental' || key === 'cover' || key === 'remix') && re.test(artistStr));
    if (inCand && !inQ) unwanted = true;
    else if (inCand && inQ) requestedMatched = true;
  }
  return { unwanted, requestedMatched };
}

function makeCleanSearchQuery(artist, title) {
  const cleanA = normalizeInnertubeQuery(stripYoutubeTopic(String(artist || '')));
  const cleanT = normalizeInnertubeQuery(String(title || ''));
  if (cleanA && cleanT) return `${cleanA} - ${cleanT}`;
  return (cleanT || cleanA).trim();
}

function buildSearchQueries(artist, title, fallbackQ = '') {
  const cleanA = normalizeInnertubeQuery(stripYoutubeTopic(String(artist || '')));
  const cleanT = normalizeInnertubeQuery(String(title || ''));
  const cleanF = normalizeInnertubeQuery(String(fallbackQ || ''));
  const out = [];
  const pushQ = (v) => {
    if (v && !out.includes(v)) out.push(v);
  };
  if (cleanA && cleanT) {
    pushQ(`${cleanA} - ${cleanT}`);
    pushQ(`${cleanT} ${cleanA}`);
  } else if (cleanT) {
    pushQ(cleanT);
  } else if (cleanA) {
    pushQ(cleanA);
  }
  if (cleanF) pushQ(cleanF);
  return out;
}

function normText(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\((?:official|audio|video|lyric|lyrics|hd|hq|4k|explicit|clean)[^)]*\)/gi, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function metaKey(artist, title) {
  const a = typeof artist === 'string' ? artist.trim() : '';
  const t = typeof title === 'string' ? title.trim() : '';
  if (!a || !t) return '';
  return a + '\u0000' + t;
}

function matchMeta(a1, t1, a2, t2) {
  const k = metaKey(a1, t1);
  return Boolean(k && k === metaKey(a2, t2));
}

function isValidYtId(urlOrId) {
  const s = String(urlOrId || '').trim();
  if (!s || s.length !== 11 || SYNTHETIC_ID_RE.test(s) || /^\d{11}$/.test(s)) return false;
  return /^[a-zA-Z0-9_-]{11}$/.test(s);
}

function extractYtId(urlOrId) {
  const s = String(urlOrId || '').trim();
  if (!s || SYNTHETIC_ID_RE.test(s)) return '';
  if (isValidYtId(s)) return s;
  const m = s.match(/(?:youtube\.com\/(?:watch\?[^#\s]*v=|embed\/|v\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return (m && isValidYtId(m[1])) ? m[1] : '';
}

function abortError() {
  return new DOMException('The operation was aborted.', 'AbortError');
}

const STREAM_VARIANT_MARKERS = [
  ['slowed', 'slowed down', 'замедленная', 'замедл'],
  'reverb',
  'nightcore',
  ['sped up', 'speed up', 'ускоренная', 'ускор'],
  ['karaoke', 'караоке'],
  ['instrumental', 'минус'],
  'backing track',
  'off vocal',
  ['cover', 'кавер'],
  'tribute',
  '8d',
  ['lofi', 'lo-fi'],
  'chopped',
  'screwed',
  'bass boosted',
  ['mashup', 'мешап'],
  'megamix',
  ['live', 'лайв'],
  ['concert', 'концерт'],
  ['acoustic', 'акустика', 'акустическая'],
  'tiny desk',
  ['a capella', 'acapella'],
  ['snippet', 'сниппет', 'отрывок'],
  'last part',
  'extended',
  'sad version',
  'piano',
  'guitar',
  'violin',
  'music box',
  'chiptune',
  ['8-bit', '8bit'],
  'reaction',
  'review',
  'explained',
  'tutorial',
  'breakdown',
  '1 hour',
  '10 hours',
  'перевод',
  'на русском',
  ['ремикс', 'remix'],
  'буст',
  'слив',
  '歌ってみた',
  'リミックス'
];

const BAD_CHANNEL_MARKERS = [
  'karaoke', 'sing king', 'karafun', 'zzang', 'tribute', 'backing track',
  'instrumental', 'nightcore', '8d audio', 'piano cover', 'guitar cover',
  'lullaby', 'music box', 'караоке', 'минус', 'перевод', 'кавер'
];

const HARMLESS_TITLE_DECORATIONS = new Set([
  'official', 'audio', 'video', 'music', 'lyric', 'lyrics', 'visualizer', 'visualiser',
  'feat', 'ft', 'featuring', 'with', 'prod', 'by', 'explicit', 'clean', 'hq', 'hd', '4k',
  'uhd', 'remaster', 'remastered', 'version', 'ver', 'single', 'album', 'topic', 'vevo',
  'официальное', 'аудио', 'видео', 'клип', 'текст', 'слова'
]);

const STOPWORDS_MATCH = new Set(['a', 'an', 'the', 'of', 'in', 'on', 'to', 'for', 'by', 'is', 'it', 'and', 'or']);

function textHasSingleVariantMarker(normStr, tokens, marker) {
  if (!normStr || !marker) return false;
  if (/[^\x00-\x7f]/.test(marker) && !/[a-zа-яё]/i.test(marker)) {
    return normStr.includes(marker);
  }
  const padded = ' ' + tokens.join(' ') + ' ';
  const normMarker = normalizeSearch(marker).normalize('NFC').replace(/\s+/g, ' ').trim();
  const foldMarker = foldText(marker);
  if (normMarker && padded.includes(' ' + normMarker + ' ')) return true;
  if (foldMarker) {
    const foldPadded = ' ' + foldText(tokens.join(' ')) + ' ';
    if (foldPadded.includes(' ' + foldMarker + ' ')) return true;
  }
  return false;
}

function textHasVariantMarker(normStr, tokens, marker) {
  if (Array.isArray(marker)) return marker.some((m) => textHasSingleVariantMarker(normStr, tokens, m));
  return textHasSingleVariantMarker(normStr, tokens, marker);
}

function isVariantQualifierTail(tokens, idx) {
  const cur = tokens && tokens[idx];
  const prev = idx > 0 ? tokens[idx - 1] : '';
  return (cur === 'down' && prev === 'slowed') || (cur === 'up' && (prev === 'sped' || prev === 'speed'));
}

function scoreStreamCandidate(targetTitle, targetArtist, targetDur, cand) {
  if (!cand || !cand.title) return -999;

  const norm = (s) => String(s || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bc\u2032']/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const tokenizeFolded = (s) => foldText(s).split(' ').filter(Boolean);

  let rawTargetTitle = String(targetTitle || '').trim();
  let rawTargetArtist = stripYoutubeTopic(String(targetArtist || '').trim());

  const rawArtistList = [
    cand.artist,
    cand.author,
    cand.uploader,
    cand.channel,
    Array.isArray(cand.artists) ? cand.artists.join(', ') : ''
  ].filter(Boolean);
  const rawCandAuthor = String(cand.artist || cand.author || cand.uploader || cand.channel || (Array.isArray(cand.artists) ? cand.artists.join(', ') : '') || '').trim();
  const candArtistAll = rawArtistList.map((a) => stripYoutubeTopic(String(a))).join(' ').trim();
  const strippedCandAuthor = stripYoutubeTopic(candArtistAll || rawCandAuthor).replace(/\s*vevo$/i, '').trim();
  const candIsTopic = Boolean(cand.isTopic || /\s*-\s*Topic\b/i.test(rawArtistList.join(' ')));
  const candTitleRaw = String(cand.title || '').trim();

  if (!rawTargetArtist || /^unknown\s+artist$/i.test(rawTargetArtist)) {
    const dash = splitQueryDash(rawTargetTitle);
    if (dash) {
      const cFullSimple = norm(`${candArtistAll || rawCandAuthor} ${candTitleRaw}`);
      if (artistMatchesTarget(candArtistAll || rawCandAuthor, dash.right)) {
        rawTargetArtist = dash.right;
        rawTargetTitle = dash.left;
      } else if (artistMatchesTarget(candArtistAll || rawCandAuthor, dash.left)) {
        rawTargetArtist = dash.left;
        rawTargetTitle = dash.right;
      } else if (matchesArtistToken(cFullSimple, norm(dash.right))) {
        rawTargetArtist = dash.right;
        rawTargetTitle = dash.left;
      } else {
        rawTargetArtist = dash.left;
        rawTargetTitle = dash.right;
      }
    }
  }

  const targetTitleTokens = tokenizeSearch(rawTargetTitle);
  const candTitleTokens = tokenizeSearch(candTitleRaw);
  const targetTitleFold = tokenizeFolded(rawTargetTitle);
  const candTitleFold = tokenizeFolded(candTitleRaw);
  if ((!targetTitleTokens.length && !targetTitleFold.length) || (!candTitleTokens.length && !candTitleFold.length)) return -999;

  const isGenericTargetArtist = !rawTargetArtist || /^unknown\s+artist$/i.test(rawTargetArtist);
  const targetArtistTokens = isGenericTargetArtist ? [] : tokenizeSearch(rawTargetArtist);
  const targetArtistFold = isGenericTargetArtist ? [] : tokenizeFolded(rawTargetArtist);

  const candAuthorTokens = tokenizeSearch(strippedCandAuthor);
  const candAuthorFold = tokenizeFolded(strippedCandAuthor);
  const candAuthorJoinedNorm = candAuthorTokens.join(' ');
  const candAuthorFoldJoined = candAuthorFold.join(' ');
  const candTitleSet = new Set(candTitleTokens);
  const candTitleFoldSet = new Set(candTitleFold);
  const candAuthorSet = new Set(candAuthorTokens);
  const candAuthorFoldSet = new Set(candAuthorFold);

  const hasTitleToken = (tok, fTok) => candTitleSet.has(tok) || (fTok && candTitleFoldSet.has(fTok));
  const hasAuthorToken = (tok, fTok) => candAuthorSet.has(tok) || (fTok && candAuthorFoldSet.has(fTok));

  let score = 0;

  const reqFullText = `${rawTargetTitle} ${rawTargetArtist}`;
  const reqFullNorm = normalizeSearch(reqFullText).normalize('NFC');
  const reqFullTokens = [...targetTitleTokens, ...targetArtistTokens];
  const candFullText = `${candTitleRaw} ${strippedCandAuthor}`;
  const candFullNorm = normalizeSearch(candFullText).normalize('NFC');
  const candFullTokens = [...candTitleTokens, ...candAuthorTokens];
  const authorLower = `${rawArtistList.join(' ')} ${strippedCandAuthor}`.toLowerCase();

  for (const chMark of BAD_CHANNEL_MARKERS) {
    if (authorLower.includes(chMark) && !textHasVariantMarker(reqFullNorm, reqFullTokens, chMark)) {
      return -999;
    }
  }

  const candByArtistRe = /\(\s*by\s+[^)]+\)|\[\s*by\s+[^\]]+\]|\bmade\s+famous\s+by\b|\boriginally\s+performed\s+by\b/i;
  if (candByArtistRe.test(candTitleRaw) && !candByArtistRe.test(rawTargetTitle)) {
    score -= 160;
  }

  let artistMatchedInArtist = false;
  let artistMatched = !isGenericTargetArtist ? false : true;
  if (targetArtistTokens.length > 0 || targetArtistFold.length > 0) {
    const primaryPart = rawTargetArtist.split(/[,;&\/×]|\s+(?:feat\.?|ft\.?|with|x)\s+/i)[0] || rawTargetArtist;
    const primaryArtistTokens = tokenizeSearch(primaryPart);
    const primaryArtistFold = tokenizeFolded(primaryPart);
    const targetArtistJoined = targetArtistTokens.join(' ');
    const targetArtistFoldJoined = targetArtistFold.join(' ');
    const primaryArtistJoined = primaryArtistTokens.join(' ');
    const primaryArtistFoldJoined = primaryArtistFold.join(' ');
    const candAuthorParts = strippedCandAuthor
      .split(/[,;&\/×]|\s+(?:feat\.?|ft\.?|with|x)\s+/i)
      .map((p) => tokenizeSearch(p).join(' '))
      .filter(Boolean);
    const candAuthorFoldParts = strippedCandAuthor
      .split(/[,;&\/×]|\s+(?:feat\.?|ft\.?|with|x)\s+/i)
      .map((p) => tokenizeFolded(p).join(' '))
      .filter(Boolean);

    const isExactAuthor = Boolean(
      sameArtistName(strippedCandAuthor, rawTargetArtist) ||
      sameArtistName(strippedCandAuthor, primaryPart) ||
      artistMatchesTarget(strippedCandAuthor, rawTargetArtist) ||
      artistMatchesTarget(strippedCandAuthor, primaryPart) ||
      (candAuthorJoinedNorm && (candAuthorJoinedNorm === targetArtistJoined || (primaryArtistJoined && candAuthorJoinedNorm === primaryArtistJoined))) ||
      (candAuthorFoldJoined && (candAuthorFoldJoined === targetArtistFoldJoined || (primaryArtistFoldJoined && candAuthorFoldJoined === primaryArtistFoldJoined))) ||
      (primaryArtistJoined && candAuthorParts.includes(primaryArtistJoined)) ||
      (targetArtistJoined && candAuthorParts.includes(targetArtistJoined)) ||
      (primaryArtistFoldJoined && candAuthorFoldParts.includes(primaryArtistFoldJoined)) ||
      (targetArtistFoldJoined && candAuthorFoldParts.includes(targetArtistFoldJoined))
    );

    const authorHitCount = targetArtistTokens.filter((tok, idx) => hasAuthorToken(tok, targetArtistFold[idx] || foldText(tok))).length;
    const primaryAuthorAllMatched = primaryArtistTokens.length > 0 && primaryArtistTokens.every((tok, idx) => hasAuthorToken(tok, primaryArtistFold[idx] || foldText(tok)));
    const hasPartialAuthorMatch = Boolean(
      primaryAuthorAllMatched ||
      (targetArtistTokens.length >= 2 && authorHitCount >= 1 && (authorHitCount / targetArtistTokens.length) >= 0.5)
    );

    const titleArtistHits = targetArtistTokens.filter((tok, idx) => hasTitleToken(tok, targetArtistFold[idx] || foldText(tok))).length;
    const primaryTitleAllMatched = primaryArtistTokens.length > 0 && primaryArtistTokens.every((tok, idx) => hasTitleToken(tok, primaryArtistFold[idx] || foldText(tok)));
    const hasArtistPrefixSep = candTitleRaw.includes(' - ') || candTitleRaw.includes(' — ') || candTitleRaw.includes(' – ');
    const artistMatchedInTitle = Boolean(
      (targetArtistTokens.length > 0 && targetArtistTokens.every((tok, idx) => hasTitleToken(tok, targetArtistFold[idx] || foldText(tok)))) ||
      primaryTitleAllMatched ||
      (targetArtistTokens.length >= 2 && titleArtistHits / targetArtistTokens.length >= 0.65)
    );

    if (isExactAuthor) {
      score += 75;
      artistMatchedInArtist = true;
      artistMatched = true;
    } else if (hasPartialAuthorMatch) {
      score += 55;
      artistMatchedInArtist = true;
      artistMatched = true;
    } else if (artistMatchedInTitle) {
      score += hasArtistPrefixSep ? 40 : 20;
      artistMatched = true;
    } else {
      return -999;
    }
  }

  const tTokens = targetTitleTokens.length ? targetTitleTokens : targetTitleFold;
  const tFold = targetTitleFold.length ? targetTitleFold : tTokens.map(foldText);
  const meaningfulPairs = [];
  for (let i = 0; i < tTokens.length; i++) {
    const tok = tTokens[i];
    const fTok = tFold[i] || foldText(tok);
    if (isVariantQualifierTail(tTokens, i)) continue;
    if (!STOPWORDS_MATCH.has(tok) && (tok.length > 1 || /\d/.test(tok))) {
      meaningfulPairs.push({ tok, fTok });
    }
  }
  const activePairs = meaningfulPairs.length > 0
    ? meaningfulPairs
    : tTokens.map((tok, i) => ({ tok, fTok: tFold[i] || foldText(tok) }));

  const crossScript = isCrossScriptTitle(rawTargetTitle, candTitleRaw);
  const isOfficial = Boolean(
    cand.isYtmSong || cand.isOfficialSong || candIsTopic || cand.isOfficialArtist || cand.platform === 'ytmusic'
  );
  const ytmRank = (!cand.fromArtistCard && typeof cand.ytmRank === 'number') ? cand.ytmRank : 99;
  const tDur = Number(targetDur) || 0;
  const cDur = Number(cand.duration) || 0;
  const reasonableDur = !cDur || (cDur >= 45 && cDur <= 600);
  const variantCheck = checkVariantFlags(reqFullText, candTitleRaw, strippedCandAuthor);

  const titleHitCount = activePairs.filter(({ tok, fTok }) => (
    hasTitleToken(tok, fTok) ||
    (tok === 'sped' && hasTitleToken('speed', 'speed')) ||
    (tok === 'speed' && hasTitleToken('sped', 'sped'))
  )).length;
  if (titleHitCount === 0) {
    if (crossScript && !/[а-яё]/i.test(rawTargetTitle) && artistMatchedInArtist && isOfficial && !cand.fromArtistCard && reasonableDur && !variantCheck.unwanted && (cand.isTopResult || ytmRank === 0)) {
      score += 35;
    } else {
      return -999;
    }
  } else {
    const titleRatio = titleHitCount / activePairs.length;
    score += Math.round(titleRatio * 60);
    if (activePairs.length >= 2 && titleRatio < 0.5) {
      score -= 90;
    } else if (activePairs.length >= 3 && titleRatio < 0.7) {
      score -= 45;
    }
  }

  const targetCombinedSet = new Set([
    ...targetTitleTokens, ...targetTitleFold,
    ...targetArtistTokens, ...targetArtistFold
  ]);
  const candTitleNoParensFeat = candTitleRaw
    .replace(/\(\s*(?:feat\.?|ft\.?|featuring|with|prod\.?)[^)]*\)/gi, ' ')
    .replace(/\[\s*(?:feat\.?|ft\.?|featuring|with|prod\.?)[^\]]*\]/gi, ' ');
  const candCoreTitleTokens = tokenizeSearch(candTitleNoParensFeat);
  let extraTokens = 0;
  for (let ci = 0; ci < candCoreTitleTokens.length; ci++) {
    const tok = candCoreTitleTokens[ci];
    const fTok = foldText(tok);
    if (targetCombinedSet.has(tok) || (fTok && targetCombinedSet.has(fTok))) continue;
    if ((tok === 'sped' && targetCombinedSet.has('speed')) || (tok === 'speed' && targetCombinedSet.has('sped'))) continue;
    if (isVariantQualifierTail(candCoreTitleTokens, ci)) continue;
    if (HARMLESS_TITLE_DECORATIONS.has(tok) || (fTok && HARMLESS_TITLE_DECORATIONS.has(fTok))) continue;
    if (STOPWORDS_MATCH.has(tok)) continue;
    if (/^\d{4}$/.test(tok)) continue;
    extraTokens++;
  }
  if (extraTokens > 0) {
    score -= Math.min(extraTokens * 22, 88);
  }

  let variantPenalty = 0;
  let variantMatches = 0;
  for (const marker of STREAM_VARIANT_MARKERS) {
    const reqHasMarker = textHasVariantMarker(reqFullNorm, reqFullTokens, marker);
    const candHasMarker = textHasVariantMarker(candFullNorm, candFullTokens, marker);
    if (!reqHasMarker && candHasMarker) {
      variantPenalty += 120;
    } else if (reqHasMarker && candHasMarker) {
      variantMatches += 1;
    } else if (reqHasMarker && !candHasMarker) {
      score -= 60;
    }
  }
  if (!variantMatches && variantCheck.requestedMatched) variantMatches = 1;
  if (!variantPenalty && variantCheck.unwanted) variantPenalty = 120;
  score -= Math.min(variantPenalty, 240);
  if (variantMatches > 0) score += 30;

  if (cand.isYtmSong || cand.isOfficialSong || candIsTopic || cand.isOfficialArtist) {
    score += 20;
  }
  if (cand.isTopResult && !cand.fromArtistCard && artistMatched) {
    score += 12;
  }

  if (tDur > 45 && cDur > 0 && cDur < 30) {
    score -= 80;
  } else if (tDur > 0 && cDur > 0) {
    const diff = Math.abs(tDur - cDur);
    if (diff <= 5) score += 25;
    else if (diff <= 12) score += 10;
    else if (diff > 120 || (tDur > 30 && (cDur > tDur * 2.5 + 30 || tDur > cDur * 2.5 + 30))) score -= 220;
    else if (diff > 40) score -= 120;
    else if (diff > 20) score -= 45;
  }

  return score;
}

function scoreImportedCandidate(targetTitle, targetArtist, targetDur, cand) {
  return scoreStreamCandidate(targetTitle, targetArtist, targetDur, cand);
}

function scoreFallbackSoundCloud(targetTitle, targetArtist, targetDur, cand) {
  if (!cand) return -999;
  const tokenizeFolded = (s) => foldText(s).split(' ').filter(Boolean);
  let rawTargetTitle = String(targetTitle || '').trim();
  let rawTargetArtist = stripYoutubeTopic(String(targetArtist || '').trim());

  const candTitleRaw = String(cand.title || '').trim();
  const rawCandAuthor = String(cand.artist || cand.author || cand.uploader || cand.channel || '').trim();
  const strippedCandAuthor = stripYoutubeTopic(rawCandAuthor).replace(/\s*vevo$/i, '').trim();

  if (!rawTargetArtist || /^unknown\s+artist$/i.test(rawTargetArtist)) {
    const dash = splitQueryDash(rawTargetTitle);
    if (dash) {
      if (artistMatchesTarget(strippedCandAuthor, dash.right)) {
        rawTargetArtist = dash.right;
        rawTargetTitle = dash.left;
      } else {
        rawTargetArtist = dash.left;
        rawTargetTitle = dash.right;
      }
    }
  }

  const targetTitleTokens = tokenizeSearch(rawTargetTitle);
  const targetTitleFold = tokenizeFolded(rawTargetTitle);
  const candTitleTokens = tokenizeSearch(candTitleRaw);
  const candTitleFold = tokenizeFolded(candTitleRaw);
  if ((!targetTitleTokens.length && !targetTitleFold.length) || (!candTitleTokens.length && !candTitleFold.length)) {
    return -999;
  }

  const tDur = Number(targetDur) || 0;
  const cDur = Number(cand.duration) || 0;
  if (cDur > 0 && cDur < 25 && (!tDur || tDur >= 35)) return -999;

  const isGenericArtist = !rawTargetArtist || /^unknown\s+artist$/i.test(rawTargetArtist);
  const targetArtistTokens = isGenericArtist ? [] : tokenizeSearch(rawTargetArtist);
  const targetArtistFold = isGenericArtist ? [] : tokenizeFolded(rawTargetArtist);
  const reqFullNorm = normalizeSearch(`${rawTargetTitle} ${rawTargetArtist}`).normalize('NFC');
  const reqFullTokens = [...targetTitleTokens, ...targetArtistTokens];
  const authorLower = strippedCandAuthor.toLowerCase();

  for (const chMark of BAD_CHANNEL_MARKERS) {
    if (authorLower.includes(chMark) && !textHasVariantMarker(reqFullNorm, reqFullTokens, chMark)) {
      return -999;
    }
  }

  const candTitleSet = new Set(candTitleTokens);
  const candTitleFoldSet = new Set(candTitleFold);
  const tTokens = targetTitleTokens.length ? targetTitleTokens : targetTitleFold;
  const tFold = targetTitleFold.length ? targetTitleFold : tTokens.map(foldText);
  const meaningfulPairs = [];
  for (let i = 0; i < tTokens.length; i++) {
    const tok = tTokens[i];
    const fTok = tFold[i] || foldText(tok);
    if (isVariantQualifierTail(tTokens, i)) continue;
    if (!STOPWORDS_MATCH.has(tok) && (tok.length > 1 || /\d/.test(tok))) {
      meaningfulPairs.push({ tok, fTok });
    }
  }
  const activePairs = meaningfulPairs.length > 0
    ? meaningfulPairs
    : tTokens.map((tok, i) => ({ tok, fTok: tFold[i] || foldText(tok) }));

  const titleHitCount = activePairs.filter(({ tok, fTok }) => {
    if (candTitleSet.has(tok) || (fTok && candTitleFoldSet.has(fTok))) return true;
    if (tok === 'sped' && candTitleSet.has('speed')) return true;
    if (tok === 'speed' && candTitleSet.has('sped')) return true;
    return false;
  }).length;
  const ratio = activePairs.length > 0 ? (titleHitCount / activePairs.length) : 0;
  if (activePairs.length <= 2 ? titleHitCount < activePairs.length : ratio < 0.6) {
    return -999;
  }

  const candAuthorTokens = tokenizeSearch(strippedCandAuthor);
  const candAuthorFold = tokenizeFolded(strippedCandAuthor);
  const candCombinedSet = new Set([...candTitleTokens, ...candAuthorTokens]);
  const candCombinedFoldSet = new Set([...candTitleFold, ...candAuthorFold]);
  const artistMatched = !isGenericArtist && targetArtistTokens.length > 0 && (
    sameArtistName(strippedCandAuthor, rawTargetArtist) ||
    artistMatchesTarget(strippedCandAuthor, rawTargetArtist) ||
    targetArtistTokens.filter((tok, idx) => candCombinedSet.has(tok) || (targetArtistFold[idx] && candCombinedFoldSet.has(targetArtistFold[idx]))).length >= Math.ceil(targetArtistTokens.length * 0.5)
  );

  let score = Math.round(ratio * 100);
  if (artistMatched) score += 90;
  if (tDur > 0 && cDur > 0) {
    const diff = Math.abs(tDur - cDur);
    if (diff <= 15) score += 45;
    else if (diff <= 35) score += 35;
    else if (cDur > tDur * 2.8 + 45 || tDur > cDur * 2.8 + 45) score -= 45;
  }

  const combinedTargetSet = new Set([...targetTitleTokens, ...targetTitleFold, ...targetArtistTokens, ...targetArtistFold]);
  let extraWords = 0;
  for (let i = 0; i < candTitleTokens.length; i++) {
    const tok = candTitleTokens[i];
    const fTok = foldText(tok);
    if (combinedTargetSet.has(tok) || (fTok && combinedTargetSet.has(fTok)) || STOPWORDS_MATCH.has(tok)) continue;
    if (isVariantQualifierTail(candTitleTokens, i) && combinedTargetSet.has(candTitleTokens[i - 1])) continue;
    extraWords++;
  }
  if (activePairs.length === 1 && !artistMatched && extraWords > 0) {
    score -= 55;
  } else if (extraWords > 0) {
    score -= Math.min(extraWords * 5, 25);
  }

  const candFullLower = `${candTitleRaw} ${strippedCandAuthor}`.toLowerCase();
  const reqFullLower = `${rawTargetTitle} ${rawTargetArtist}`.toLowerCase();
  const hasUnrequested = (re) => re.test(candFullLower) && !re.test(reqFullLower);

  if (hasUnrequested(/\b(karaoke|snippet|explained|tutorial|reaction|караоке|сниппет|отрывок|обзор)\b/i)) {
    return score - 160;
  }
  if (hasUnrequested(/\b(instrumental|минус|a\s*capella|acapella)\b/i)) score -= 130;
  if (hasUnrequested(/\b(cover|live|acoustic|piano|guitar|кавер|лайв|акуст)\b/i)) score -= 85;
  if (hasUnrequested(/\b(remix|nightcore|bass\s*boost|reverb|edit|mashup|8d|lofi|lo-fi|ремикс|мешап)\b/i)) score -= 55;
  if (hasUnrequested(/(speed\s*up|sped\s*up|slowed|nightcore|ускорен|замедлен)/i)) score -= 35;

  return Math.max(10, score);
}

module.exports = function createStreamResolver({ fs, childProcess, extract, crypto, port, onCacheInvalidate }) {
  const inflight = new Map();
  if (extract && typeof extract.warmSession === 'function') {
    Promise.resolve().then(() => { try { extract.warmSession(); } catch (_) {} });
  }

  function getMetaCacheId(artist, title) {
    const key = metaKey(artist, title);
    if (!key) return '';
    return 'trk_' + crypto.createHash('sha1').update(key, 'utf8').digest('hex').slice(0, 12);
  }

  function findCachedTrackPath(trackId) {
    const candidates = Array.from(new Set([sanitizeId(trackId), cleanTrackId(trackId)].filter(Boolean)));
    for (const clean of candidates) {
      for (const ext of AUDIO_EXTS) {
        const p = `/data/tracks/${clean}${ext}`;
        if (fs.existsSync(p)) {
          try {
            if (fs.statSync(p).size > 0) return { path: p, id: clean };
          } catch (_) {}
        }
      }
    }
    return null;
  }

  function removeCachedTrackFiles(trackId) {
    const candidates = Array.from(new Set([sanitizeId(trackId), cleanTrackId(trackId)].filter(Boolean)));
    for (const clean of candidates) {
      for (const ext of AUDIO_EXTS) {
        const p = `/data/tracks/${clean}${ext}`;
        if (fs.existsSync(p)) {
          try { fs.unlinkSync(p); } catch (_) {}
          if (typeof onCacheInvalidate === 'function') {
            try { onCacheInvalidate(p); } catch (_) {}
          }
        }
      }
    }
  }

  function readMeta() {
    try {
      if (!fs.existsSync('/data/metadata.json')) return {};
      const parsed = JSON.parse(fs.readFileSync('/data/metadata.json', 'utf8'));
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function writeMeta(meta) {
    try {
      fs.mkdirSync('/data', { recursive: true });
      fs.writeFileSync('/data/metadata.json', JSON.stringify(meta, null, 2));
    } catch (_) {}
  }

  function getSavedTrackSource(meta, artist, title) {
    const key = metaKey(artist, title);
    if (!key || !meta || !meta.__sources || typeof meta.__sources !== 'object') return null;
    const direct = meta.__sources[key];
    if (direct && matchMeta(direct.artist, direct.title, artist, title)) return direct;
    for (const val of Object.values(meta.__sources)) {
      if (val && matchMeta(val.artist, val.title, artist, title)) return val;
    }
    return null;
  }

  function findCachedByMeta(meta, id, url, title, artist) {
    const direct = findCachedTrackPath(id);
    if (direct) return { ...direct, entry: meta[direct.id] || null };

    const yid = extractYtId(url);
    if (yid) {
      const byYt = findCachedTrackPath(yid);
      if (byYt) return { ...byYt, entry: meta[byYt.id] || null };
    }

    const metaCacheId = getMetaCacheId(artist, title);
    if (metaCacheId) {
      const byMetaId = findCachedTrackPath(metaCacheId);
      if (byMetaId) return { ...byMetaId, entry: meta[byMetaId.id] || null };
    }

    const savedSrc = getSavedTrackSource(meta, artist, title);
    if (savedSrc && savedSrc.resolvedId) {
      const bySaved = findCachedTrackPath(savedSrc.resolvedId);
      if (bySaved) return { ...bySaved, entry: meta[bySaved.id] || savedSrc.sourceMeta || null };
    }

    const wantKey = title ? `${normText(artist)}|${normText(title)}` : '';
    for (const [k, v] of Object.entries(meta)) {
      if (k === '__sources' || !v || typeof v !== 'object') continue;
      if ((url && v.url === url) || (wantKey && v.title && `${normText(v.artist)}|${normText(v.title)}` === wantKey)) {
        const hit = findCachedTrackPath(v.id || k);
        if (hit) return { ...hit, entry: v };
      }
    }
    return null;
  }

  function jsonResponse(payload, status = 200) {
    return {
      status,
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify(payload),
    };
  }

  function buildSuccess(cachedId, resolvedId, sourceMeta, title = '', artist = '', cacheBust = false, isExact = false) {
    const bustSuffix = cacheBust ? `&t=${Date.now()}` : '';
    const exactSuffix = isExact ? '&exact=1' : '';
    return jsonResponse({
      success: true,
      isLocal: true,
      cachedId,
      resolvedId,
      sourceMeta,
      streamUrl: `http://127.0.0.1:${port}/api/local-track?id=${encodeURIComponent(cachedId)}&title=${encodeURIComponent(title || '')}&artist=${encodeURIComponent(artist || '')}${exactSuffix}${bustSuffix}`,
    });
  }

  async function searchProviderCandidates(prov, queries, { scoreTitleArg, artist, duration, blockedIds, triedTargets, cleanRawId, prefetchedPrimary = null }) {
    const merged = new Map();
    const scLastResortMap = new Map();
    const searchedQueries = new Set();

    const addHits = (hits) => {
      for (const rawItem of (hits || [])) {
        if (!rawItem) continue;
        if (prov === 'soundcloud') {
          const tUrl = normalizeSoundCloudUrl(rawItem.webpage_url || '');
          const scId = sanitizeId(rawItem.id) || cleanRawId;
          if (!tUrl || blockedIds.has(String(rawItem.id || '')) || blockedIds.has(tUrl) || triedTargets.has(tUrl) || merged.has(tUrl)) continue;
          const item = { ...rawItem, id: scId, webpage_url: tUrl, platform: 'soundcloud' };
          const scScore = scoreImportedCandidate(scoreTitleArg, artist, duration, item);
          const candEntry = {
            target: tUrl,
            resolvedId: scId,
            platform: 'soundcloud',
            match: item,
            score: scScore,
          };
          merged.set(tUrl, candEntry);
          if (scScore < 25) {
            const fbScore = scoreFallbackSoundCloud(scoreTitleArg, artist, duration, item);
            if (fbScore >= 10) {
              const prevFb = scLastResortMap.get(tUrl);
              if (!prevFb || fbScore > prevFb.score) {
                scLastResortMap.set(tUrl, { ...candEntry, score: fbScore });
              }
            }
          }
        } else {
          const vid = extractYtId(rawItem.id || rawItem.webpage_url);
          const tUrl = vid ? `https://www.youtube.com/watch?v=${vid}` : '';
          if (!vid || blockedIds.has(vid) || blockedIds.has(tUrl) || triedTargets.has(tUrl) || merged.has(vid)) continue;
          const item = {
            ...rawItem,
            id: vid,
            webpage_url: tUrl,
            platform: prov === 'ytm' ? 'ytmusic' : 'youtube',
            isYtmSong: prov === 'ytm' ? true : Boolean(rawItem.isYtmSong),
            isOfficialSong: prov === 'ytm' ? true : Boolean(rawItem.isOfficialSong),
          };
          merged.set(vid, {
            target: tUrl,
            resolvedId: vid,
            platform: prov === 'ytm' ? 'ytmusic' : 'youtube',
            match: item,
            score: scoreImportedCandidate(scoreTitleArg, artist, duration, item),
          });
        }
      }
    };

    const runQuery = async (queryStr, isPrimary = false) => {
      if (!queryStr || searchedQueries.has(queryStr)) return;
      searchedQueries.add(queryStr);
      if (prov === 'ytm') {
        const raw = await extract.ytMusicSearch(queryStr, 8).catch(() => []);
        addHits((raw || []).map((item, idx) => ({
          ...item,
          isYtmSong: true,
          isOfficialSong: true,
          ytmRank: typeof item.ytmRank === 'number' ? item.ytmRank : idx,
        })));
      } else if (prov === 'soundcloud') {
        const raw = (isPrimary && prefetchedPrimary)
          ? await prefetchedPrimary.catch(() => [])
          : await extract.soundcloudSearch(queryStr, 25).catch(() => []);
        addHits(raw);
      } else {
        const raw = (isPrimary && prefetchedPrimary)
          ? await prefetchedPrimary.catch(() => [])
          : await extract.youtubeSearch(queryStr, 12).catch(() => []);
        addHits(raw);
      }
    };

    if (queries[0]) await runQuery(queries[0], true);
    let bestScore = -Infinity;
    for (const c of merged.values()) {
      if (c.score > bestScore) bestScore = c.score;
    }
    if (queries[1] && (merged.size < 2 || bestScore < 45)) {
      await runQuery(queries[1]);
      for (const c of merged.values()) {
        if (c.score > bestScore) bestScore = c.score;
      }
    }
    if (prov === 'soundcloud' && (!merged.size || bestScore < 55)) {
      const strippedTitle = normalizeInnertubeQuery(String(scoreTitleArg || '').replace(/\s*\([^)]*\)|\s*\[[^\]]*\]/g, '').trim());
      const dashParts = splitQueryDash(strippedTitle);
      const tertiaryQ = (dashParts && dashParts.right) ? dashParts.right : strippedTitle;
      if (tertiaryQ && !searchedQueries.has(tertiaryQ)) {
        await runQuery(tertiaryQ);
      }
    }

    const sorted = Array.from(merged.values()).sort((a, b) => b.score - a.score);
    const lastResort = Array.from(scLastResortMap.values()).sort((a, b) => b.score - a.score).slice(0, 4);
    return {
      good: sorted.filter((c) => c.score >= 55).slice(0, 3),
      reserve: sorted.filter((c) => c.score >= 25 && c.score < 55).slice(0, 2),
      lastResort,
    };
  }

  return async function resolveStreamInfo(urlPath, init = {}) {
    const parsed = new URL(urlPath, `http://127.0.0.1:${port}`);
    const params = parsed.searchParams;
    if (params.get('forShare') === '1') return null;

    if (init.signal && init.signal.aborted) throw abortError();

    let url = normalizeSoundCloudUrl(params.get('url') || '');
    const rawId = params.get('id') || '';
    const videoIdParam = params.get('videoId') || params.get('ytId') || '';
    let platform = (params.get('source') || params.get('platform') || 'ytmusic').toLowerCase();
    const forceProvider = normalizeProvider(params.get('forceProvider') || params.get('provider') || '');
    const exact = params.get('exact') === '1' || params.get('exact') === 'true';
    const exactSrc = (params.get('source') || '').toLowerCase();
    if (exact && ['youtube', 'ytmusic', 'soundcloud'].includes(exactSrc)) {
      platform = exactSrc;
    }
    let title = params.get('title') || '';
    const artist = stripYoutubeTopic(params.get('artist') || '');
    const duration = Number(params.get('duration') || 0) || 0;
    const thumbnail = params.get('thumbnail') || '';
    const q = (params.get('q') || '').trim();
    const forceReset = params.get('resetSource') === '1' || params.get('switchSource') === '1';
    const bust = Boolean(params.get('bust')) || params.get('forceYtDlp') === '1' || Boolean(forceProvider);
    const blockedIds = new Set(String(params.get('blocked') || '').split(',').map((s) => s.trim()).filter(Boolean));

    const cleanRawId = sanitizeId(rawId);
    const isForeignPlatform = FOREIGN_PLATFORM_SET.has(platform);
    const isForeignUrl = Boolean(url && FOREIGN_URL_RE.test(url));
    const ytExactId = (!isForeignPlatform && !isForeignUrl)
      ? (extractYtId(videoIdParam) || extractYtId(url) || ((platform === 'youtube' || platform === 'ytmusic') ? extractYtId(rawId) : ''))
      : '';
    if (!ytExactId && url && /cand_|dz_|it_|sp_|ym_|gn_|lfm_|mb_|ia_|tt_|vk_|youtube\.com\/results/i.test(url)) {
      url = '';
    }
    const isSc = platform === 'soundcloud' || /soundcloud\.com/i.test(url);
    if (isSc && !title && !artist && url) {
      const slugMatch = url.match(/soundcloud\.com\/[^/]+\/([^/?#]+)/);
      if (slugMatch && slugMatch[1] && slugMatch[1] !== 'sets') {
        title = slugMatch[1].replace(/[-_]+/g, ' ').trim();
      }
    }

    const hasNativeSc = Boolean(isSc && ((url && /^https?:\/\//i.test(url) && /soundcloud\.com/i.test(url)) || /^\d{6,}$/.test(cleanRawId)));
    const hasNativeYt = Boolean(!isSc && ytExactId);
    const hasExactId = hasNativeSc || hasNativeYt;

    const meta = readMeta();
    const exactMetaKey = metaKey(artist, title);
    const metaCacheId = getMetaCacheId(artist, title);
    if (!forceReset && !bust && !forceProvider) {
      const cached = exact
        ? (() => {
            const direct = findCachedTrackPath(rawId) || (!isSc && ytExactId ? findCachedTrackPath(ytExactId) : null);
            return direct ? { ...direct, entry: meta[direct.id] || null } : null;
          })()
        : findCachedByMeta(meta, rawId, url, title, artist);
      if (cached) {
        fs._register(cached.path, fs.statSync(cached.path).size);
        const savedSrc = exact ? null : getSavedTrackSource(meta, artist, title);
        const sourceMeta = (savedSrc && savedSrc.sourceMeta) || cached.entry || {
          id: (savedSrc && savedSrc.resolvedId) || cached.id,
          resolvedId: (savedSrc && savedSrc.resolvedId) || cached.id,
          title,
          artist,
          duration,
          thumbnail,
          platform: (savedSrc && savedSrc.platform) || platform,
          url: (savedSrc && savedSrc.url) || url,
        };
        return buildSuccess(cached.id, sourceMeta.resolvedId || cached.id, sourceMeta, title, artist, false, exact);
      }
    } else {
      removeCachedTrackFiles(rawId);
      if (!exact && metaCacheId) removeCachedTrackFiles(metaCacheId);
    }

    if (params.get('cacheOnly') === '1') {
      return jsonResponse({ success: false, cached: false }, 200);
    }

    const dedupeBase = sanitizeId(rawId) || ytExactId || metaCacheId || crypto.createHash('md5').update(`${platform}:${url}:${q}:${artist}:${title}`).digest('hex').slice(0, 16);
    const dedupeKey = `${dedupeBase}:${exact ? 'e' : ''}:${exactSrc}:${forceReset ? 'r' : ''}:${bust ? 'b' : ''}:${forceProvider}:${blockedIds.size}`;
    if (!forceReset && !bust && !forceProvider && inflight.has(dedupeKey)) {
      const wait = inflight.get(dedupeKey);
      if (!init.signal) return wait;
      if (init.signal.aborted) return Promise.reject(abortError());
      return new Promise((resolve, reject) => {
        const onAbort = () => reject(abortError());
        init.signal.addEventListener('abort', onAbort, { once: true });
        Promise.resolve(wait).then(
          (val) => { init.signal.removeEventListener('abort', onAbort); resolve(val); },
          (err) => { init.signal.removeEventListener('abort', onAbort); reject(err); }
        );
      });
    }

    const job = (async () => {
      fs.mkdirSync('/data/tracks', { recursive: true });
      const triedTargets = new Set();
      let lastErr = null;

      const tryDownloadCandidate = async (cand, dlOpts = {}) => {
        const isFallbackMatch = Boolean(dlOpts && dlOpts.isFallbackMatch);
        const cachedId = (!exact && (forceReset || forceProvider))
          ? (sanitizeId(cand.resolvedId) || sanitizeId(rawId) || dedupeBase)
          : (sanitizeId(rawId) || sanitizeId(cand.resolvedId) || dedupeBase);

        if (!forceReset && !bust && !forceProvider) {
          const existingAfterResolve = findCachedTrackPath(cachedId);
          if (existingAfterResolve) {
            const sourceMeta = cand.savedSourceMeta || {
              id: cachedId,
              resolvedId: cand.resolvedId || cachedId,
              title,
              artist,
              duration,
              thumbnail,
              platform: cand.platform || platform,
              url: cand.target,
            };
            return buildSuccess(cachedId, sourceMeta.resolvedId, sourceMeta, title, artist, false, exact);
          }
        } else {
          removeCachedTrackFiles(cachedId);
        }

        const template = `/data/tracks/${cachedId}.%(ext)s`;
        const dl = await childProcess.downloadAudioToTemplate(template, cand.target, init.signal);
        if (init.signal && init.signal.aborted) throw abortError();

        const matchThumb = cand.match && Array.isArray(cand.match.thumbnails) && cand.match.thumbnails.length
          ? cand.match.thumbnails[cand.match.thumbnails.length - 1].url
          : '';
        const resolvedTitle = title || (dl.audio && dl.audio.title) || (cand.match && cand.match.title) || '';
        const resolvedArtist = artist || (dl.audio && dl.audio.artist) || (cand.match && (cand.match.artist || cand.match.uploader || (Array.isArray(cand.match.artists) ? cand.match.artists.join(', ') : ''))) || '';
        const resolvedDuration = duration || (dl.audio && dl.audio.duration) || (cand.match && cand.match.duration) || 0;
        const resolvedId = cand.resolvedId || cachedId;
        const resolvedPlatform = cand.platform || platform || 'ytmusic';
        const sourceMeta = cand.savedSourceMeta || {
          id: resolvedId,
          resolvedId,
          title: (cand.match && cand.match.title) || resolvedTitle,
          artist: (cand.match && (cand.match.artist || cand.match.uploader || (Array.isArray(cand.match.artists) ? cand.match.artists.join(', ') : ''))) || resolvedArtist,
          duration: resolvedDuration,
          thumbnail: thumbnail || matchThumb || (isValidYtId(resolvedId) ? `https://i.ytimg.com/vi/${resolvedId}/hqdefault.jpg` : ''),
          platform: resolvedPlatform,
          url: cand.target,
          cachedAt: Date.now(),
        };

        const freshMeta = readMeta();
        freshMeta[cachedId] = {
          id: cachedId,
          resolvedId,
          title: resolvedTitle,
          artist: resolvedArtist,
          duration: resolvedDuration,
          thumbnail: thumbnail || sourceMeta.thumbnail || '',
          platform: resolvedPlatform,
          url: cand.target,
          sourceMeta,
          cachedAt: Date.now(),
        };
        if (!exact && exactMetaKey && !isFallbackMatch) {
          if (!freshMeta.__sources || typeof freshMeta.__sources !== 'object') freshMeta.__sources = {};
          freshMeta.__sources[exactMetaKey] = {
            resolvedId,
            url: cand.target,
            platform: resolvedPlatform,
            sourceMeta,
            artist: artist.trim(),
            title: title.trim(),
            updatedAt: Date.now(),
          };
        }
        writeMeta(freshMeta);
        if (typeof fs._flush === 'function') {
          try { await fs._flush(); } catch (_) {}
        }
        if (typeof onCacheInvalidate === 'function') {
          for (const ext of AUDIO_EXTS) {
            try { onCacheInvalidate(`/data/tracks/${cachedId}${ext}`); } catch (_) {}
          }
        }

        return buildSuccess(cachedId, resolvedId, sourceMeta, resolvedTitle, resolvedArtist, forceReset || bust || Boolean(forceProvider), exact);
      };

      if (forceProvider === 'ytm' || forceProvider === 'youtube') {
        if (typeof extract.resetNetworkCooldowns === 'function') extract.resetNetworkCooldowns();
        else if (typeof extract.resetYtBotBlocked === 'function') extract.resetYtBotBlocked();
      }
      let ytBotCheckHit = false;
      const isYtBotFailure = (err) => {
        if (typeof extract.isYtBotError === 'function' && extract.isYtBotError(err)) return true;
        return typeof extract.isYtBotBlocked === 'function' && extract.isYtBotBlocked();
      };

      if (!forceReset && !forceProvider && hasExactId) {
        if (!blockedIds.has(ytExactId || cleanRawId) && !blockedIds.has(url)) {
          const directCand = hasNativeSc
            ? {
                target: url || `https://api.soundcloud.com/tracks/${cleanRawId}`,
                resolvedId: cleanRawId || crypto.createHash('md5').update(url).digest('hex').slice(0, 12),
                platform: 'soundcloud',
              }
            : {
                target: `https://www.youtube.com/watch?v=${ytExactId}`,
                resolvedId: ytExactId,
                platform: platform === 'ytmusic' ? 'ytmusic' : 'youtube',
              };
          triedTargets.add(directCand.target);
          try {
            return await tryDownloadCandidate(directCand);
          } catch (err) {
            if ((err && err.name === 'AbortError') || (init.signal && init.signal.aborted)) throw abortError();
            lastErr = err;
            if (!hasNativeSc && isYtBotFailure(err)) ytBotCheckHit = true;
            if (directCand.resolvedId) blockedIds.add(String(directCand.resolvedId));
            blockedIds.add(directCand.target);
          }
        }
        if (exact) {
          return jsonResponse({ success: false, exact: true, error: (lastErr && lastErr.message) || 'could not extract exact audio stream' }, 502);
        }
      }

      if (!exact && !forceReset && !bust && !forceProvider && exactMetaKey) {
        const savedSrc = getSavedTrackSource(meta, artist, title);
        if (savedSrc) {
          const savedId = String(savedSrc.resolvedId || '').trim();
          const savedUrl = normalizeSoundCloudUrl(String(savedSrc.url || '').trim());
          let savedCand = null;
          if (savedSrc.platform === 'soundcloud' && (savedUrl || savedId) && !blockedIds.has(savedId) && !blockedIds.has(savedUrl)) {
            savedCand = {
              target: savedUrl || `https://api.soundcloud.com/tracks/${savedId}`,
              resolvedId: savedId || cleanRawId,
              platform: 'soundcloud',
              savedSourceMeta: savedSrc.sourceMeta || null,
            };
          } else if (!(ytBotCheckHit || (typeof extract.isYtBotBlocked === 'function' && extract.isYtBotBlocked()))) {
            const savedYt = extractYtId(savedId) || extractYtId(savedUrl);
            if (savedYt && !blockedIds.has(savedYt)) {
              savedCand = {
                target: `https://www.youtube.com/watch?v=${savedYt}`,
                resolvedId: savedYt,
                platform: savedSrc.platform || 'ytmusic',
                savedSourceMeta: savedSrc.sourceMeta || null,
              };
            }
          }
          if (savedCand && !triedTargets.has(savedCand.target)) {
            triedTargets.add(savedCand.target);
            try {
              return await tryDownloadCandidate(savedCand);
            } catch (err) {
              if ((err && err.name === 'AbortError') || (init.signal && init.signal.aborted)) throw abortError();
              lastErr = err;
              if (savedCand.platform !== 'soundcloud' && isYtBotFailure(err)) ytBotCheckHit = true;
              if (savedCand.resolvedId) blockedIds.add(String(savedCand.resolvedId));
              blockedIds.add(savedCand.target);
            }
          }
        }
      }

      const queries = buildSearchQueries(artist, title, q);
      const scoreTitleArg = title || q || queries[0] || '';
      let providerOrder = [...SOURCE_CYCLE];
      if (forceProvider) {
        const startIdx = SOURCE_CYCLE.indexOf(forceProvider);
        providerOrder = [
          SOURCE_CYCLE[startIdx],
          SOURCE_CYCLE[(startIdx + 1) % SOURCE_CYCLE.length],
          SOURCE_CYCLE[(startIdx + 2) % SOURCE_CYCLE.length],
        ];
      } else if (isSc && !forceReset) {
        providerOrder = ['soundcloud', 'ytm', 'youtube'];
      }

      const reserveCandidates = [];
      const scLastResortCandidates = [];
      if (!(exact && hasExactId) && queries.length > 0) {
        const primaryQ = queries[0];
        const canPrefetch = !forceProvider && primaryQ;
        const warmScPromise = (canPrefetch && providerOrder.includes('soundcloud'))
          ? extract.soundcloudSearch(primaryQ, 25).catch(() => [])
          : null;
        const warmYtPromise = (canPrefetch && providerOrder.includes('youtube') && !(ytBotCheckHit || (typeof extract.isYtBotBlocked === 'function' && extract.isYtBotBlocked())))
          ? extract.youtubeSearch(primaryQ, 12).catch(() => [])
          : null;
        for (const prov of providerOrder) {
          if (init.signal && init.signal.aborted) throw abortError();
          const isYtProv = prov === 'ytm' || prov === 'youtube';
          if (isYtProv && forceProvider !== prov && (ytBotCheckHit || (typeof extract.isYtBotBlocked === 'function' && extract.isYtBotBlocked()))) {
            continue;
          }
          const prefetchedPrimary = prov === 'soundcloud' ? warmScPromise : (prov === 'youtube' ? warmYtPromise : null);
          const { good, reserve, lastResort } = await searchProviderCandidates(prov, queries, {
            scoreTitleArg,
            artist,
            duration,
            blockedIds,
            triedTargets,
            cleanRawId,
            prefetchedPrimary,
          });
          if (reserve && reserve.length) reserveCandidates.push(...reserve);
          if (lastResort && lastResort.length) scLastResortCandidates.push(...lastResort);
          for (const cand of good) {
            if (init.signal && init.signal.aborted) throw abortError();
            if (triedTargets.has(cand.target)) continue;
            triedTargets.add(cand.target);
            try {
              return await tryDownloadCandidate(cand);
            } catch (err) {
              if ((err && err.name === 'AbortError') || (init.signal && init.signal.aborted)) throw abortError();
              lastErr = err;
              if (cand.resolvedId) blockedIds.add(String(cand.resolvedId));
              blockedIds.add(cand.target);
              if (isYtProv && isYtBotFailure(err)) {
                ytBotCheckHit = true;
                if (forceProvider !== prov) break;
              }
            }
          }
        }

        const sortedReserve = reserveCandidates
          .filter((c) => {
            if (!c || !c.target || triedTargets.has(c.target)) return false;
            if (c.platform !== 'soundcloud' && (ytBotCheckHit || (typeof extract.isYtBotBlocked === 'function' && extract.isYtBotBlocked()))) return false;
            return true;
          })
          .sort((a, b) => b.score - a.score)
          .slice(0, 2);
        for (const cand of sortedReserve) {
          if (init.signal && init.signal.aborted) throw abortError();
          triedTargets.add(cand.target);
          try {
            return await tryDownloadCandidate(cand);
          } catch (err) {
            if ((err && err.name === 'AbortError') || (init.signal && init.signal.aborted)) throw abortError();
            lastErr = err;
          }
        }

        if (!exact) {
          const sortedLastResort = scLastResortCandidates
            .filter((c) => c && c.target && !triedTargets.has(c.target))
            .sort((a, b) => b.score - a.score)
            .slice(0, 4);
          for (const cand of sortedLastResort) {
            if (init.signal && init.signal.aborted) throw abortError();
            triedTargets.add(cand.target);
            try {
              return await tryDownloadCandidate(cand, { isFallbackMatch: true });
            } catch (err) {
              if ((err && err.name === 'AbortError') || (init.signal && init.signal.aborted)) throw abortError();
              lastErr = err;
            }
          }
        }
      }

      if (exact && hasExactId) {
        return jsonResponse({ success: false, exact: true, error: (lastErr && lastErr.message) || 'could not extract exact audio stream' }, 502);
      }
      throw lastErr || new Error('No playable stream found for track');
    })().finally(() => {
      inflight.delete(dedupeKey);
    });

    inflight.set(dedupeKey, job);
    return job;
  };
};
