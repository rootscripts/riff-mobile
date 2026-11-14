const AUDIO_EXTS = ['.webm', '.opus', '.m4a', '.mp3', '.aac'];
const NOISE_RE = /\b(karaoke|instrumental|8d|slowed|reverb|nightcore|sped up|pitched|cover|tribute|reaction|tutorial)\b/i;

function sanitizeId(raw) {
  return String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '');
}

function normText(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\((?:official|audio|video|lyric|lyrics|hd|hq|4k|explicit|clean)[^)]*\)/gi, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function ytVideoId(u) {
  const m = String(u || '').match(/(?:v=|youtu\.be\/|\/shorts\/|^)([\w-]{11})(?:[&?#]|$)/);
  return m ? m[1] : null;
}

function abortError() {
  return new DOMException('The operation was aborted.', 'AbortError');
}

function scoreCandidate(item, title, artist, duration, wantNoise) {
  let score = 0;
  const candTitle = normText(item.title || '');
  const wantTitle = normText(title);
  const candArtist = normText(item.uploader || item.channel || (Array.isArray(item.artists) ? item.artists.join(' ') : ''));
  const wantArtist = normText(artist);

  if (wantTitle && candTitle.includes(wantTitle)) score += 40;
  else if (wantTitle) {
    const words = wantTitle.split(' ').filter(Boolean);
    const hits = words.filter((w) => candTitle.includes(w)).length;
    if (words.length) score += Math.round((hits / words.length) * 30);
  }
  if (wantArtist && (candArtist.includes(wantArtist) || candTitle.includes(wantArtist))) score += 25;
  if (!wantNoise && NOISE_RE.test(item.title || '')) score -= 50;
  if (duration > 0 && item.duration > 0) {
    const diff = Math.abs(item.duration - duration);
    if (diff <= 3) score += 25;
    else if (diff <= 10) score += 15;
    else if (diff <= 20) score += 5;
    else if (diff > 45) score -= 30;
  }
  return score;
}

function pickBest(items, title, artist, duration, query) {
  if (!Array.isArray(items) || !items.length) return null;
  const wantNoise = NOISE_RE.test(query || '') || NOISE_RE.test(title || '');
  let best = items[0];
  let bestScore = -Infinity;
  for (const item of items) {
    const url = item && item.webpage_url;
    if (!url) continue;
    const s = scoreCandidate(item, title, artist, duration, wantNoise);
    if (s > bestScore) {
      bestScore = s;
      best = item;
    }
  }
  return best;
}

module.exports = function createStreamResolver({ fs, childProcess, extract, crypto, port }) {
  const inflight = new Map();

  function findCachedTrackPath(trackId) {
    const clean = sanitizeId(trackId);
    if (!clean) return null;
    for (const ext of AUDIO_EXTS) {
      const p = `/data/tracks/${clean}${ext}`;
      if (fs.existsSync(p)) {
        try {
          if (fs.statSync(p).size > 0) return { path: p, id: clean };
        } catch (_) {}
      }
    }
    return null;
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

  function findCachedByMeta(meta, id, url, title, artist) {
    const direct = findCachedTrackPath(id);
    if (direct) return { ...direct, entry: meta[direct.id] || null };

    const yid = ytVideoId(url);
    if (yid) {
      const byYt = findCachedTrackPath(yid);
      if (byYt) return { ...byYt, entry: meta[byYt.id] || null };
    }

    const wantKey = title ? `${normText(artist)}|${normText(title)}` : '';
    for (const [k, v] of Object.entries(meta)) {
      if (!v || typeof v !== 'object') continue;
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

  function buildSuccess(cachedId, resolvedId, sourceMeta) {
    return jsonResponse({
      success: true,
      isLocal: true,
      cachedId,
      resolvedId,
      sourceMeta,
      streamUrl: `http://127.0.0.1:${port}/api/local-track?id=${encodeURIComponent(cachedId)}`,
    });
  }

  async function resolveTarget(params) {
    const url = params.get('url') || '';
    const id = params.get('id') || '';
    const platform = (params.get('platform') || '').toLowerCase();
    const title = params.get('title') || '';
    const artist = params.get('artist') || '';
    const duration = Number(params.get('duration') || 0) || 0;
    const q = params.get('q') || '';
    const searchQuery = q || [artist, title].filter(Boolean).join(' - ') || title || id;

    if (platform === 'soundcloud' || /soundcloud\.com/i.test(url)) {
      if (/soundcloud\.com/i.test(url)) return { target: url, resolvedId: sanitizeId(id) || crypto.createHash('md5').update(url).digest('hex').slice(0, 12), platform: 'soundcloud' };
      const scHits = await extract.soundcloudSearch(searchQuery, 5).catch(() => []);
      const pick = pickBest(scHits, title, artist, duration, searchQuery);
      if (pick && pick.webpage_url) return { target: pick.webpage_url, resolvedId: sanitizeId(pick.id) || sanitizeId(id), platform: 'soundcloud', match: pick };
    }

    const ytIdFromInput = ytVideoId(url) || (/^(youtube|ytmusic|yt|)$/i.test(platform) && /^[\w-]{11}$/.test(id) ? id : null);
    if (ytIdFromInput) {
      return {
        target: `https://www.youtube.com/watch?v=${ytIdFromInput}`,
        resolvedId: ytIdFromInput,
        platform: platform || 'youtube',
      };
    }

    if (searchQuery) {
      const ytmHits = await extract.ytMusicSearch(searchQuery, 5).catch(() => []);
      const ytmPick = pickBest(ytmHits, title, artist, duration, searchQuery);
      if (ytmPick && ytmPick.webpage_url) {
        return {
          target: ytmPick.webpage_url,
          resolvedId: ytmPick.id || sanitizeId(id),
          platform: 'ytmusic',
          match: ytmPick,
        };
      }
      const ytHits = await extract.youtubeSearch(searchQuery, 5).catch(() => []);
      const ytPick = pickBest(ytHits, title, artist, duration, searchQuery);
      if (ytPick && ytPick.webpage_url) {
        return {
          target: ytPick.webpage_url,
          resolvedId: ytPick.id || sanitizeId(id),
          platform: 'youtube',
          match: ytPick,
        };
      }
      const scHits = await extract.soundcloudSearch(searchQuery, 5).catch(() => []);
      const scPick = pickBest(scHits, title, artist, duration, searchQuery);
      if (scPick && scPick.webpage_url) {
        return {
          target: scPick.webpage_url,
          resolvedId: sanitizeId(scPick.id) || sanitizeId(id),
          platform: 'soundcloud',
          match: scPick,
        };
      }
    }

    throw new Error('No playable stream found for track');
  }

  return async function resolveStreamInfo(urlPath, init = {}) {
    const parsed = new URL(urlPath, `http://127.0.0.1:${port}`);
    const params = parsed.searchParams;
    if (params.get('forShare') === '1') return null;

    if (init.signal && init.signal.aborted) throw abortError();

    const url = params.get('url') || '';
    const rawId = params.get('id') || '';
    const platform = params.get('platform') || '';
    const title = params.get('title') || '';
    const artist = params.get('artist') || '';
    const duration = Number(params.get('duration') || 0) || 0;
    const thumbnail = params.get('thumbnail') || '';
    const q = params.get('q') || '';

    const meta = readMeta();
    const cached = findCachedByMeta(meta, rawId, url, title, artist);
    if (cached) {
      fs._register(cached.path, fs.statSync(cached.path).size);
      const sourceMeta = cached.entry || { id: cached.id, resolvedId: cached.id, title, artist, duration, thumbnail, platform, url };
      return buildSuccess(cached.id, sourceMeta.resolvedId || cached.id, sourceMeta);
    }

    const dedupeKey = sanitizeId(rawId) || ytVideoId(url) || crypto.createHash('md5').update(`${platform}:${url}:${q}:${artist}:${title}`).digest('hex').slice(0, 16);
    if (inflight.has(dedupeKey)) {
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
      const resolved = await resolveTarget(params);
      if (init.signal && init.signal.aborted) throw abortError();

      const cachedId = sanitizeId(rawId) || sanitizeId(resolved.resolvedId) || dedupeKey;
      const existingAfterResolve = findCachedTrackPath(cachedId);
      if (existingAfterResolve) {
        const sourceMeta = { id: cachedId, resolvedId: resolved.resolvedId || cachedId, title, artist, duration, thumbnail, platform: resolved.platform || platform, url: resolved.target };
        return buildSuccess(cachedId, sourceMeta.resolvedId, sourceMeta);
      }

      const template = `/data/tracks/${cachedId}.%(ext)s`;
      const dl = await childProcess.downloadAudioToTemplate(template, resolved.target, init.signal);
      if (init.signal && init.signal.aborted) throw abortError();

      const resolvedTitle = title || (dl.audio && dl.audio.title) || (resolved.match && resolved.match.title) || '';
      const resolvedArtist = artist || (dl.audio && dl.audio.artist) || (resolved.match && resolved.match.uploader) || '';
      const resolvedDuration = duration || (dl.audio && dl.audio.duration) || (resolved.match && resolved.match.duration) || 0;
      const sourceMeta = {
        id: cachedId,
        resolvedId: resolved.resolvedId || cachedId,
        title: resolvedTitle,
        artist: resolvedArtist,
        duration: resolvedDuration,
        thumbnail,
        platform: resolved.platform || platform || 'youtube',
        url: resolved.target,
        cachedAt: Date.now(),
      };

      const freshMeta = readMeta();
      freshMeta[cachedId] = sourceMeta;
      writeMeta(freshMeta);

      return buildSuccess(cachedId, sourceMeta.resolvedId, sourceMeta);
    })().finally(() => {
      inflight.delete(dedupeKey);
    });

    inflight.set(dedupeKey, job);
    return job;
  };
};
