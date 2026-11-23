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
  { key: 'remix', re: /\b(?:remix|rmx)\b|リミックス/i },
  { key: 'instrumental', re: /\b(?:instrumental|off[\s-]*vocal|backing\s*track|minus\s*one)\b|\(\s*inst\.?\s*\)|\[\s*inst\.?\s*\]|オフボーカル|インスト/i },
  { key: 'karaoke', re: /\bkaraoke\b|カラオケ/i },
  { key: 'sped up', re: /\b(?:sped\s*up|speed\s*up|spedups?)\b/i },
  { key: 'slowed', re: /\bslowed\b/i },
  { key: 'reverb', re: /\breverb\b/i },
  { key: 'nightcore', re: /\b(?:nightcore|daycore)\b/i },
  { key: 'cover', re: /\b(?:cover|tribute)\b|歌ってみた|弾いてみた|カバー/i },
  { key: 'live', re: /\blive\b/i },
  { key: 'acoustic', re: /\b(?:acoustic|unplugged)\b/i },
  { key: '8d', re: /\b8d\b/i },
  { key: 'bass boosted', re: /\bbass\s*boost(?:ed)?\b/i },
  { key: 'mashup', re: /\b(?:mashup|bootleg)\b/i },
  { key: 'lofi', re: /\blo[\s-]*fi\b/i },
  { key: 'type beat', re: /\btype\s*beat\b/i },
  { key: 'hardstyle', re: /\bhardstyle\b/i }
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

function foldArtistText(str) {
  return String(str || '').toLowerCase()
    .replace(/\s*-\s*topic$/i, '')
    .replace(/\bvevo$/i, '')
    .replace(/[\u2018\u2019\u02bc\u2032']/g, '')
    .replace(/\$/g, 's')
    .split('')
    .map((ch) => (CYR_LAT[ch] !== undefined ? CYR_LAT[ch] : ch))
    .join('')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function sameArtistName(a, b) {
  const fa = foldArtistText(a);
  const fb = foldArtistText(b);
  if (fa && fb) {
    if (fa === fb) return true;
    if (fa.replace(/\s+/g, '') === fb.replace(/\s+/g, '')) return true;
  }
  const ua = String(a || '').normalize('NFKC').toLowerCase().replace(/\s*-\s*topic$/i, '').replace(/[^\p{L}\p{N}]/gu, '');
  const ub = String(b || '').normalize('NFKC').toLowerCase().replace(/\s*-\s*topic$/i, '').replace(/[^\p{L}\p{N}]/gu, '');
  return Boolean(ua && ub && ua === ub);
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

function scoreImportedCandidate(targetTitle, targetArtist, targetDur, cand) {
  if (!cand || !cand.title) return -999;
  const norm = (s) => String(s || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bc\u2032']/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  let effTitleRaw = String(targetTitle || '').trim();
  let effArtistRaw = String(targetArtist || '').trim();
  const rawArtistList = [
    cand.artist,
    cand.uploader,
    cand.channel,
    Array.isArray(cand.artists) ? cand.artists.join(', ') : ''
  ].filter(Boolean);
  const rawCandArtistJoined = rawArtistList.join(' ');
  const candIsTopic = Boolean(cand.isTopic || /\s*-\s*Topic\b/i.test(rawCandArtistJoined));
  const candArtistRaw = stripYoutubeTopic(cand.artist || cand.uploader || cand.channel || (Array.isArray(cand.artists) ? cand.artists.join(', ') : ''));
  const candArtistAll = rawArtistList.map((a) => stripYoutubeTopic(String(a))).join(' ').trim();

  const cTitle = norm(cand.title);
  const cArtist = norm(candArtistAll || candArtistRaw);
  const cFull = `${cArtist} ${cTitle}`.trim();

  if (!effArtistRaw) {
    const dash = splitQueryDash(effTitleRaw);
    if (dash) {
      if (artistMatchesTarget(candArtistAll || candArtistRaw, dash.right)) {
        effArtistRaw = dash.right;
        effTitleRaw = dash.left;
      } else if (artistMatchesTarget(candArtistAll || candArtistRaw, dash.left)) {
        effArtistRaw = dash.left;
        effTitleRaw = dash.right;
      } else if (matchesArtistToken(cFull, norm(dash.right))) {
        effArtistRaw = dash.right;
        effTitleRaw = dash.left;
      } else if (matchesArtistToken(cFull, norm(dash.left))) {
        effArtistRaw = dash.left;
        effTitleRaw = dash.right;
      } else {
        effArtistRaw = dash.left;
        effTitleRaw = dash.right;
      }
    }
  }

  const tTitle = norm(effTitleRaw);
  const tArtistParts = String(effArtistRaw || '')
    .split(/[,;&\/×]|\s+(?:feat\.?|ft\.?|with|x)\s+/i)
    .map((s) => s.trim())
    .filter(Boolean);
  const tArtistPrim = tArtistParts[0] || effArtistRaw;
  const tArtist = norm(effArtistRaw);
  const tArtistPrimNorm = norm(tArtistPrim);

  if (!tTitle || !cTitle) return -999;

  const hasTargetArtist = Boolean(tArtist && tArtist !== 'unknown artist');
  const cArtistTokens = new Set(cArtist.split(' ').filter(Boolean));
  const cFullTokens = new Set(cFull.split(' ').filter(Boolean));
  const fCandArtist = foldArtistText(candArtistAll || candArtistRaw);
  const fCandFull = foldArtistText(`${candArtistAll || candArtistRaw} ${cand.title}`);
  const fCandArtistTokens = new Set(fCandArtist.split(' ').filter(Boolean));
  const fCandFullTokens = new Set(fCandFull.split(' ').filter(Boolean));

  const tArtistTokens = (tArtistPrimNorm || tArtist).split(' ').filter(Boolean);
  const fTargetArtistTokens = foldArtistText(tArtistPrim || effArtistRaw).split(' ').filter(Boolean);

  const artistDirectMatch = Boolean(
    hasTargetArtist && (
      artistMatchesTarget(candArtistRaw, effArtistRaw) ||
      artistMatchesTarget(candArtistAll, tArtistPrim) ||
      tArtistParts.some((p) => artistMatchesTarget(candArtistAll || candArtistRaw, p)) ||
      cArtist === tArtist ||
      cArtist === tArtistPrimNorm ||
      matchesArtistToken(cArtist, tArtist) ||
      matchesArtistToken(cArtist, tArtistPrimNorm)
    )
  );

  let artistTokenRatio = 0;
  if (hasTargetArtist && !artistDirectMatch) {
    if (tArtistTokens.length > 0) {
      const uHits = tArtistTokens.filter((w) => cArtistTokens.has(w) || (w.length >= 3 && cArtist.includes(w))).length;
      artistTokenRatio = Math.max(artistTokenRatio, uHits / tArtistTokens.length);
    }
    if (fTargetArtistTokens.length > 0) {
      const fHits = fTargetArtistTokens.filter((w) => fCandArtistTokens.has(w) || (w.length >= 3 && fCandArtist.includes(w))).length;
      artistTokenRatio = Math.max(artistTokenRatio, fHits / fTargetArtistTokens.length);
    }
  }

  const artistInTitle = Boolean(
    hasTargetArtist && !artistDirectMatch && artistTokenRatio < 0.5 && (
      matchesArtistToken(cTitle, tArtist) ||
      matchesArtistToken(cTitle, tArtistPrimNorm) ||
      tArtistParts.some((p) => {
        const np = norm(p);
        return np && (matchesArtistToken(cTitle, np) || (np.length >= 3 && cTitle.includes(np)));
      }) ||
      (tArtistTokens.length > 0 && tArtistTokens.every((w) => cFullTokens.has(w))) ||
      (fTargetArtistTokens.length > 0 && fTargetArtistTokens.every((w) => fCandFullTokens.has(w)))
    )
  );

  const artistMatchedInArtist = artistDirectMatch || artistTokenRatio >= 0.5;
  const artistMatched = artistMatchedInArtist || artistInTitle;

  const variantCheck = checkVariantFlags(`${effTitleRaw} ${effArtistRaw}`, cand.title, candArtistAll || candArtistRaw);
  const crossScript = isCrossScriptTitle(effTitleRaw, cand.title);
  const isOfficial = Boolean(
    cand.isYtmSong || cand.isOfficialSong || candIsTopic || cand.isOfficialArtist || cand.platform === 'ytmusic'
  );
  const ytmRank = (!cand.fromArtistCard && typeof cand.ytmRank === 'number') ? cand.ytmRank : 99;
  const tDur = Number(targetDur) || 0;
  const cDur = Number(cand.duration) || 0;
  const reasonableDur = !cDur || (cDur >= 45 && cDur <= 600);

  let score = 0;

  if (hasTargetArtist) {
    if (artistDirectMatch) score += 65;
    else if (artistTokenRatio >= 0.5) score += Math.round(artistTokenRatio * 50);
    else if (artistInTitle) score += 30;
    else score -= 100;
  }

  let cTitleClean = cTitle;
  if (hasTargetArtist && tArtistPrimNorm && cTitleClean !== tArtistPrimNorm) {
    if (cTitleClean.startsWith(`${tArtistPrimNorm} `)) cTitleClean = cTitleClean.slice(tArtistPrimNorm.length).trim();
    else if (cTitleClean.endsWith(` ${tArtistPrimNorm}`)) cTitleClean = cTitleClean.slice(0, -tArtistPrimNorm.length).trim();
  }

  const cTitleTokens = new Set(cTitleClean.split(' ').filter(Boolean));
  const tTitleTokens = tTitle.split(' ').filter(Boolean);
  const titleExact = cTitle === tTitle || cTitleClean === tTitle;
  const titleContained = titleExact
    || (` ${cTitleClean} `).includes(` ${tTitle} `)
    || (` ${tTitle} `).includes(` ${cTitleClean} `)
    || (NON_LATIN_SCRIPT_RE.test(tTitle) && tTitle.length >= 2 && (cTitleClean.includes(tTitle) || tTitle.includes(cTitleClean)));

  if (titleExact) {
    score += 65;
  } else if (titleContained) {
    score += 48;
  } else {
    let ratio = 0;
    if (tTitleTokens.length > 0) {
      const hits = tTitleTokens.filter((w) => cTitleTokens.has(w) || (w.length >= 3 && cTitleClean.includes(w))).length;
      ratio = hits / tTitleTokens.length;
    }
    if (ratio === 0 && NON_LATIN_SCRIPT_RE.test(tTitle) && NON_LATIN_SCRIPT_RE.test(cTitleClean)) {
      const tChars = Array.from(tTitle.replace(/\s+/g, ''));
      const cCharSet = new Set(Array.from(cTitleClean.replace(/\s+/g, '')));
      if (tChars.length > 0) {
        const cHits = tChars.filter((ch) => cCharSet.has(ch)).length;
        ratio = cHits / tChars.length;
      }
    }
    if (ratio >= 0.5) {
      score += Math.round(ratio * 45);
    } else if (ratio > 0) {
      score += Math.round(ratio * 18);
    } else if (crossScript && artistMatchedInArtist && isOfficial && !cand.fromArtistCard && reasonableDur && !variantCheck.unwanted) {
      if (cand.isTopResult || ytmRank === 0) score += 40;
      else if (ytmRank === 1 && (!tDur || (cDur > 30 && Math.abs(tDur - cDur) <= 10))) score += 25;
      else if (tDur > 30 && cDur > 30 && Math.abs(tDur - cDur) <= 5) score += 20;
      else score -= 50;
    } else {
      score -= 50;
    }
  }

  if (variantCheck.unwanted) score -= 60;
  else if (variantCheck.requestedMatched) score += 20;

  if (tDur > 45 && cDur > 0 && cDur < 30) {
    score -= 80;
  } else if (tDur > 0 && cDur > 0) {
    const diff = Math.abs(tDur - cDur);
    if (diff <= 5) score += 25;
    else if (diff <= 12) score += 10;
    else if (diff > 20) score -= 40;
  }

  if (cand.isYtmSong || cand.isOfficialSong || candIsTopic || cand.isOfficialArtist) {
    score += 20;
  }
  if (cand.isTopResult && !cand.fromArtistCard && (artistMatched || !hasTargetArtist)) {
    score += 10;
  }

  return score;
}

module.exports = function createStreamResolver({ fs, childProcess, extract, crypto, port, onCacheInvalidate }) {
  const inflight = new Map();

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

  function buildSuccess(cachedId, resolvedId, sourceMeta, title = '', artist = '', cacheBust = false) {
    const bustSuffix = cacheBust ? `&t=${Date.now()}` : '';
    return jsonResponse({
      success: true,
      isLocal: true,
      cachedId,
      resolvedId,
      sourceMeta,
      streamUrl: `http://127.0.0.1:${port}/api/local-track?id=${encodeURIComponent(cachedId)}&title=${encodeURIComponent(title || '')}&artist=${encodeURIComponent(artist || '')}${bustSuffix}`,
    });
  }

  async function searchProviderCandidates(prov, queries, { scoreTitleArg, artist, duration, blockedIds, triedTargets, cleanRawId }) {
    const merged = new Map();
    const addHits = (hits) => {
      for (const rawItem of (hits || [])) {
        if (!rawItem) continue;
        if (prov === 'soundcloud') {
          const tUrl = normalizeSoundCloudUrl(rawItem.webpage_url || '');
          const scId = sanitizeId(rawItem.id) || cleanRawId;
          if (!tUrl || blockedIds.has(String(rawItem.id || '')) || blockedIds.has(tUrl) || triedTargets.has(tUrl) || merged.has(tUrl)) continue;
          const item = { ...rawItem, id: scId, webpage_url: tUrl, platform: 'soundcloud' };
          merged.set(tUrl, {
            target: tUrl,
            resolvedId: scId,
            platform: 'soundcloud',
            match: item,
            score: scoreImportedCandidate(scoreTitleArg, artist, duration, item),
          });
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

    const runQuery = async (queryStr) => {
      if (!queryStr) return;
      if (prov === 'ytm') {
        const raw = await extract.ytMusicSearch(queryStr, 8).catch(() => []);
        addHits((raw || []).map((item, idx) => ({
          ...item,
          isYtmSong: true,
          isOfficialSong: true,
          ytmRank: typeof item.ytmRank === 'number' ? item.ytmRank : idx,
        })));
      } else if (prov === 'soundcloud') {
        const raw = await extract.soundcloudSearch(queryStr, 10).catch(() => []);
        addHits(raw);
      } else {
        const raw = await extract.youtubeSearch(queryStr, 12).catch(() => []);
        addHits(raw);
      }
    };

    if (queries[0]) await runQuery(queries[0]);
    let bestScore = -Infinity;
    for (const c of merged.values()) {
      if (c.score > bestScore) bestScore = c.score;
    }
    if (queries[1] && (merged.size < 2 || bestScore < 45)) {
      await runQuery(queries[1]);
    }

    const sorted = Array.from(merged.values()).sort((a, b) => b.score - a.score);
    return {
      good: sorted.filter((c) => c.score >= 25).slice(0, 3),
      reserve: sorted.filter((c) => c.score > -40 && c.score < 25).slice(0, 2),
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
      const cached = findCachedByMeta(meta, rawId, url, title, artist);
      if (cached) {
        fs._register(cached.path, fs.statSync(cached.path).size);
        const savedSrc = getSavedTrackSource(meta, artist, title);
        const sourceMeta = savedSrc?.sourceMeta || cached.entry || {
          id: savedSrc?.resolvedId || cached.id,
          resolvedId: savedSrc?.resolvedId || cached.id,
          title,
          artist,
          duration,
          thumbnail,
          platform: savedSrc?.platform || platform,
          url: savedSrc?.url || url,
        };
        return buildSuccess(cached.id, sourceMeta.resolvedId || cached.id, sourceMeta, title, artist, false);
      }
    } else {
      removeCachedTrackFiles(rawId);
      if (metaCacheId) removeCachedTrackFiles(metaCacheId);
    }

    if (params.get('cacheOnly') === '1') {
      return jsonResponse({ success: false, cached: false }, 200);
    }

    const dedupeBase = sanitizeId(rawId) || ytExactId || metaCacheId || crypto.createHash('md5').update(`${platform}:${url}:${q}:${artist}:${title}`).digest('hex').slice(0, 16);
    const dedupeKey = `${dedupeBase}:${forceReset ? 'r' : ''}:${bust ? 'b' : ''}:${forceProvider}:${blockedIds.size}`;
    if (!forceReset && !bust && !forceProvider && inflight.has(dedupeKey)) {
      const wait = inflight.get(dedupeKey);
      if (!init.signal) return wait;
      return Promise.race([
        wait,
        new Promise((_, reject) => {
          init.signal.addEventListener('abort', () => reject(abortError()), { once: true });
        }),
      ]);
    }

    const job = (async () => {
      fs.mkdirSync('/data/tracks', { recursive: true });
      const triedTargets = new Set();
      let lastErr = null;

      const tryDownloadCandidate = async (cand) => {
        const cachedId = (forceReset || forceProvider)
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
            return buildSuccess(cachedId, sourceMeta.resolvedId, sourceMeta, title, artist, false);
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
        if (exactMetaKey) {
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
        if (typeof onCacheInvalidate === 'function') {
          for (const ext of AUDIO_EXTS) {
            try { onCacheInvalidate(`/data/tracks/${cachedId}${ext}`); } catch (_) {}
          }
        }

        return buildSuccess(cachedId, resolvedId, sourceMeta, resolvedTitle, resolvedArtist, forceReset || bust || Boolean(forceProvider));
      };

      if (!forceReset && !forceProvider && hasExactId && !blockedIds.has(ytExactId || cleanRawId) && !blockedIds.has(url)) {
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
          if (directCand.resolvedId) blockedIds.add(String(directCand.resolvedId));
          blockedIds.add(directCand.target);
          if (exact) {
            return jsonResponse({ success: false, exact: true, error: (lastErr && lastErr.message) || 'could not extract exact audio stream' }, 502);
          }
        }
      }

      if (!forceReset && !bust && !forceProvider && exactMetaKey) {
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
          } else {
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
      if (queries.length > 0) {
        for (const prov of providerOrder) {
          if (init.signal && init.signal.aborted) throw abortError();
          const { good, reserve } = await searchProviderCandidates(prov, queries, {
            scoreTitleArg,
            artist,
            duration,
            blockedIds,
            triedTargets,
            cleanRawId,
          });
          if (reserve && reserve.length) reserveCandidates.push(...reserve);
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
            }
          }
        }

        const sortedReserve = reserveCandidates
          .filter((c) => c && c.target && !triedTargets.has(c.target))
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
