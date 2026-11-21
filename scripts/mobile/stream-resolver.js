const AUDIO_EXTS = ['.webm', '.opus', '.m4a', '.mp3', '.aac'];
const SYNTHETIC_ID_RE = /^(cand_|dz_|it_|sp_|ym_|alb_|local_|track_|dz-|it-|gn_|lfm_|mb_|ia_|tt_|vk_|trk_)/i;
const MUSICAL_BRACKET_TAG_RE = /^(?:(?:feat\.?|ft\.?|featuring|prod\.?|produced\s+by|with|w\/|vs\.?)\b.*|(?:[\w\s.&'-]+\s+)?(?:remix|mix|edit|version|ver\.?|vip|dub|bootleg|mashup|rework|flip|refix)|live(?:\s+at\b.*|\s+from\b.*|\s+\d{4})?|acoustic|unplugged|demo|piano|guitar|orchestral|instrumental|karaoke|a\s*cappella|acapella|slowed(?:\s*\+?\s*reverb)?|reverb|sped\s+up|speed\s+up|nightcore|daycore|bass\s+boosted|8d|remaster(?:ed)?(?:\s+\d{4})?|deluxe|bonus(?:\s+track)?|extended|radio|club|original|short|full|explicit|clean|censored|uncensored|mono|stereo|ost\b.*|soundtrack|theme|(?:part|pt\.?|vol\.?|ch\.?|chapter|act|ep\.?)\s*[\d\w]+|v\d+(?:\.\d+)?|\d{4})$/i;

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

function makeCleanSearchQuery(artist, title) {
  const cleanA = String(artist || '')
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/\bVEVO$/i, '')
    .split(/[,;&\/]|feat\.?|ft\.?/i)[0]
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const cleanT = stripBracketTranslation(String(title || ''))
    .replace(/\s*[\(\[]\s*(?:feat\.?|ft\.?|prod\.?|featuring)[^)]*[\)\]]/gi, '')
    .replace(/\s*[\(\[]\s*(?:official\s*(?:music\s*)?(?:video|audio|lyric\s*video|visualizer)|lyrics?\s*video|lyrics?|visualizer|hd|hq|4k|mv|clip)\s*[\)\]]/gi, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return `${cleanA} ${cleanT}`.trim();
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

function extractYtId(urlOrId) {
  const s = String(urlOrId || '').trim();
  if (!s || SYNTHETIC_ID_RE.test(s)) return '';
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
  const m = s.match(/(?:v=|youtu\.be\/|\/embed\/|\/v\/|\/shorts\/)([a-zA-Z0-9_-]{11})/);
  return (m && !SYNTHETIC_ID_RE.test(m[1])) ? m[1] : '';
}

function abortError() {
  return new DOMException('The operation was aborted.', 'AbortError');
}

function scoreImportedCandidate(targetTitle, targetArtist, targetDur, cand) {
  if (!cand || !cand.title) return -999;
  const norm = (s) => String(s || '').toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const candArtistRaw = cand.artist || cand.uploader || cand.channel || (Array.isArray(cand.artists) ? cand.artists.join(', ') : '');
  const tTitle = norm(targetTitle);
  const cTitle = norm(cand.title);
  const tArtist = norm(String(targetArtist || '').split(/[,;&\/]|feat\.?|ft\.?/i)[0] || targetArtist);
  const cArtist = norm(stripYoutubeTopic(candArtistRaw));
  const cFull = `${cArtist} ${cTitle}`;

  if (!tTitle || !cTitle) return -999;

  let score = 0;
  if (cTitle === tTitle) score += 55;
  else if (cTitle.includes(tTitle) || tTitle.includes(cTitle)) score += 35;
  else {
    const tWords = tTitle.split(' ').filter((w) => w.length > 1);
    if (tWords.length > 0) {
      const hits = tWords.filter((w) => cTitle.includes(w)).length;
      const ratio = hits / tWords.length;
      if (ratio < 0.45) return -500;
      score += ratio * 28;
    }
  }

  if (tArtist && tArtist !== 'unknown artist') {
    if (cArtist === tArtist || cArtist.includes(tArtist) || tArtist.includes(cArtist)) {
      score += 45;
    } else if (cFull.includes(tArtist)) {
      score += 32;
    } else {
      score -= 35;
    }
  }

  const modifiers = ['slowed', 'reverb', 'sped up', 'speed up', 'nightcore', 'hardstyle', 'remix', 'bootleg', 'mashup', '8d', 'karaoke', 'instrumental', 'cover', 'live', 'tribute', 'bass boosted', 'phonk remix', 'edit'];
  for (const mod of modifiers) {
    const inTarget = tTitle.includes(mod) || norm(targetArtist).includes(mod);
    const inCand = cFull.includes(mod);
    if (inCand && !inTarget) score -= 95;
    else if (inCand && inTarget) score += 22;
  }

  const tDur = Number(targetDur) || 0;
  const cDur = Number(cand.duration) || 0;
  if (tDur > 30 && cDur > 30) {
    const diff = Math.abs(tDur - cDur);
    if (diff <= 3) score += 35;
    else if (diff <= 8) score += 20;
    else if (diff <= 15) score += 8;
    else if (diff > 45) score -= 35;
  }
  if (tDur > 45 && cDur > 0 && cDur < 35) return -500;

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

  function buildSuccess(cachedId, resolvedId, sourceMeta, title = '', artist = '') {
    return jsonResponse({
      success: true,
      isLocal: true,
      cachedId,
      resolvedId,
      sourceMeta,
      streamUrl: `http://127.0.0.1:${port}/api/local-track?id=${encodeURIComponent(cachedId)}&title=${encodeURIComponent(title || '')}&artist=${encodeURIComponent(artist || '')}`,
    });
  }

  async function resolveCandidates({ url, rawId, platform, title, artist, duration, q, exact, forceReset, bust, blockedIds, meta }) {
    const cleanRawId = sanitizeId(rawId);
    const ytExactId = extractYtId(rawId) || extractYtId(url);
    const isSc = platform === 'soundcloud' || /soundcloud\.com/i.test(url);
    const hasNativeSc = Boolean(isSc && ((url && /^https?:\/\//i.test(url) && /soundcloud\.com/i.test(url)) || /^\d{6,}$/.test(cleanRawId)));
    const hasNativeYt = Boolean(!isSc && ytExactId);
    const hasExactId = hasNativeSc || hasNativeYt;
    const exactMetaKey = metaKey(artist, title);

    const candidates = [];
    const seenTargets = new Set();
    const pushCand = (cand) => {
      if (!cand || !cand.target || seenTargets.has(cand.target)) return;
      if (cand.resolvedId && blockedIds.has(String(cand.resolvedId))) return;
      if (blockedIds.has(cand.target)) return;
      seenTargets.add(cand.target);
      candidates.push(cand);
    };

    if (!forceReset && hasExactId && !blockedIds.has(ytExactId || cleanRawId) && !blockedIds.has(url)) {
      if (hasNativeSc) {
        const scTarget = url || `https://api.soundcloud.com/tracks/${cleanRawId}`;
        pushCand({
          target: scTarget,
          resolvedId: cleanRawId || crypto.createHash('md5').update(scTarget).digest('hex').slice(0, 12),
          platform: 'soundcloud',
        });
      } else if (hasNativeYt) {
        pushCand({
          target: `https://www.youtube.com/watch?v=${ytExactId}`,
          resolvedId: ytExactId,
          platform: platform === 'ytmusic' ? 'ytmusic' : 'youtube',
        });
      }
      return { candidates, hasExactId: true, fallbackScQuery: '' };
    }

    if (!forceReset && !bust && exactMetaKey) {
      const savedSrc = getSavedTrackSource(meta, artist, title);
      if (savedSrc) {
        const savedId = String(savedSrc.resolvedId || '').trim();
        const savedUrl = normalizeSoundCloudUrl(String(savedSrc.url || '').trim());
        if (savedSrc.platform === 'soundcloud' && (savedUrl || savedId) && !blockedIds.has(savedId) && !blockedIds.has(savedUrl)) {
          pushCand({
            target: savedUrl || `https://api.soundcloud.com/tracks/${savedId}`,
            resolvedId: savedId || cleanRawId,
            platform: 'soundcloud',
            savedSourceMeta: savedSrc.sourceMeta || null,
          });
        } else {
          const savedYt = extractYtId(savedId) || extractYtId(savedUrl);
          if (savedYt && !blockedIds.has(savedYt)) {
            pushCand({
              target: `https://www.youtube.com/watch?v=${savedYt}`,
              resolvedId: savedYt,
              platform: savedSrc.platform || 'ytmusic',
              savedSourceMeta: savedSrc.sourceMeta || null,
            });
          }
        }
      }
    }

    const qJoined = ((artist ? artist + ' - ' : '') + (title || '')).trim() || q;
    const searchQ = makeCleanSearchQuery(artist, title) || qJoined || cleanRawId;

    if (isSc && searchQ) {
      const scHits = await extract.soundcloudSearch(searchQ, 8).catch(() => []);
      const rankedSc = (scHits || [])
        .filter((item) => item && item.webpage_url && !blockedIds.has(String(item.id || '')) && !blockedIds.has(item.webpage_url))
        .map((item) => ({ item, score: scoreImportedCandidate(title || searchQ, artist, duration, item) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 3);
      for (const { item } of rankedSc) {
        pushCand({
          target: item.webpage_url,
          resolvedId: sanitizeId(item.id) || cleanRawId,
          platform: 'soundcloud',
          match: item,
        });
      }
      return { candidates, hasExactId: exact, fallbackScQuery: '' };
    }

    if (searchQ) {
      const ytmHits = await extract.ytMusicSearch(searchQ, 8).catch(() => []);
      const ytHits = (ytmHits && ytmHits.length >= 2)
        ? []
        : await extract.youtubeSearch(searchQ, 10).catch(() => []);
      const merged = new Map();
      for (const item of [...(ytmHits || []), ...(ytHits || [])]) {
        const vid = item && extractYtId(item.id || item.webpage_url);
        if (!vid || blockedIds.has(vid) || merged.has(vid)) continue;
        merged.set(vid, { ...item, id: vid, webpage_url: item.webpage_url || `https://www.youtube.com/watch?v=${vid}` });
      }
      const rankedYt = Array.from(merged.values())
        .map((item) => ({ item, score: scoreImportedCandidate(title || searchQ, artist, duration, item) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 3);
      for (const { item } of rankedYt) {
        pushCand({
          target: item.webpage_url,
          resolvedId: item.id,
          platform: ytmHits && ytmHits.some((x) => x && x.id === item.id) ? 'ytmusic' : 'youtube',
          match: item,
        });
      }
    }

    return { candidates, hasExactId: exact, fallbackScQuery: exact ? '' : (qJoined || searchQ) };
  }

  return async function resolveStreamInfo(urlPath, init = {}) {
    const parsed = new URL(urlPath, `http://127.0.0.1:${port}`);
    const params = parsed.searchParams;
    if (params.get('forShare') === '1') return null;

    if (init.signal && init.signal.aborted) throw abortError();

    let url = normalizeSoundCloudUrl(params.get('url') || '');
    const rawId = params.get('id') || '';
    let platform = (params.get('source') || params.get('platform') || 'ytmusic').toLowerCase();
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
    const forceReset = params.get('resetSource') === '1';
    const bust = Boolean(params.get('bust')) || params.get('forceYtDlp') === '1';
    const blockedIds = new Set(String(params.get('blocked') || '').split(',').map((s) => s.trim()).filter(Boolean));

    const ytFromInput = extractYtId(rawId) || extractYtId(url);
    if (!ytFromInput && url && /cand_|dz_|it_|sp_|ym_|gn_|lfm_|mb_|ia_|tt_|vk_|youtube\.com\/results/i.test(url)) {
      url = '';
    }
    if ((platform === 'soundcloud' || /soundcloud\.com/i.test(url)) && !title && !artist && url) {
      const slugMatch = url.match(/soundcloud\.com\/[^/]+\/([^/?#]+)/);
      if (slugMatch && slugMatch[1] && slugMatch[1] !== 'sets') {
        title = slugMatch[1].replace(/[-_]+/g, ' ').trim();
      }
    }

    const meta = readMeta();
    const exactMetaKey = metaKey(artist, title);
    const metaCacheId = getMetaCacheId(artist, title);
    if (!forceReset && !bust) {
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
        return buildSuccess(cached.id, sourceMeta.resolvedId || cached.id, sourceMeta, title, artist);
      }
    } else {
      removeCachedTrackFiles(rawId);
      if (metaCacheId) removeCachedTrackFiles(metaCacheId);
    }

    const dedupeBase = sanitizeId(rawId) || ytFromInput || metaCacheId || crypto.createHash('md5').update(`${platform}:${url}:${q}:${artist}:${title}`).digest('hex').slice(0, 16);
    const dedupeKey = `${dedupeBase}:${forceReset ? 'r' : ''}:${bust ? 'b' : ''}:${blockedIds.size}`;
    if (!forceReset && !bust && inflight.has(dedupeKey)) {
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
      const { candidates, hasExactId, fallbackScQuery } = await resolveCandidates({
        url, rawId, platform, title, artist, duration, q, exact, forceReset, bust, blockedIds, meta,
      });
      if (init.signal && init.signal.aborted) throw abortError();

      const tryList = [...candidates];
      let lastErr = null;
      let scFallbackTried = false;

      while (true) {
        if (tryList.length === 0) {
          if (!scFallbackTried && fallbackScQuery) {
            scFallbackTried = true;
            const scHits = await extract.soundcloudSearch(fallbackScQuery, 5).catch(() => []);
            const scPick = (scHits || [])
              .filter((item) => item && item.webpage_url && !blockedIds.has(String(item.id || '')) && !blockedIds.has(item.webpage_url))
              .map((item) => ({ item, score: scoreImportedCandidate(title || fallbackScQuery, artist, duration, item) }))
              .sort((a, b) => b.score - a.score)[0];
            if (scPick && scPick.item) {
              tryList.push({
                target: scPick.item.webpage_url,
                resolvedId: sanitizeId(scPick.item.id) || sanitizeId(rawId),
                platform: 'soundcloud',
                match: scPick.item,
              });
              continue;
            }
          }
          break;
        }

        const cand = tryList.shift();
        const cachedId = sanitizeId(rawId) || sanitizeId(cand.resolvedId) || dedupeBase;
        if (!forceReset && !bust) {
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
            return buildSuccess(cachedId, sourceMeta.resolvedId, sourceMeta, title, artist);
          }
        } else {
          removeCachedTrackFiles(cachedId);
        }

        try {
          const template = `/data/tracks/${cachedId}.%(ext)s`;
          const dl = await childProcess.downloadAudioToTemplate(template, cand.target, init.signal);
          if (init.signal && init.signal.aborted) throw abortError();

          const matchThumb = cand.match && Array.isArray(cand.match.thumbnails) && cand.match.thumbnails.length
            ? cand.match.thumbnails[cand.match.thumbnails.length - 1].url
            : '';
          const resolvedTitle = title || (dl.audio && dl.audio.title) || (cand.match && cand.match.title) || '';
          const resolvedArtist = artist || (dl.audio && dl.audio.artist) || (cand.match && (cand.match.uploader || (Array.isArray(cand.match.artists) ? cand.match.artists.join(', ') : ''))) || '';
          const resolvedDuration = duration || (dl.audio && dl.audio.duration) || (cand.match && cand.match.duration) || 0;
          const resolvedId = cand.resolvedId || cachedId;
          const resolvedPlatform = cand.platform || platform || 'ytmusic';
          const sourceMeta = cand.savedSourceMeta || {
            id: resolvedId,
            resolvedId,
            title: (cand.match && cand.match.title) || resolvedTitle,
            artist: (cand.match && (cand.match.uploader || (Array.isArray(cand.match.artists) ? cand.match.artists.join(', ') : ''))) || resolvedArtist,
            duration: resolvedDuration,
            thumbnail: thumbnail || matchThumb || (/^[a-zA-Z0-9_-]{11}$/.test(resolvedId) ? `https://i.ytimg.com/vi/${resolvedId}/hqdefault.jpg` : ''),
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

          return buildSuccess(cachedId, resolvedId, sourceMeta, resolvedTitle, resolvedArtist);
        } catch (err) {
          if ((err && err.name === 'AbortError') || (init.signal && init.signal.aborted)) throw abortError();
          lastErr = err;
        }
      }

      if (hasExactId) {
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
