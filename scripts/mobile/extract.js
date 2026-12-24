const DESKTOP_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const VOS_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_7_3) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
const IOS_UA = 'com.google.ios.youtube/20.11.6 (iPhone10,4; U; CPU iOS 16_7_7 like Mac OS X)';
const IOS_PRODUCER_UA = 'com.google.ios.youtubeproducer/0.10 (iPhone16,2; U; CPU iOS 18_6_2 like Mac OS X;)';
const ANDROID_VR_UA = 'com.google.android.apps.youtube.vr.oculus/1.65.10 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip';
const ANDROID_KIDS_UA = 'com.google.android.apps.youtube.kids/7.36.1 (Linux; U; Android 11) gzip';
const TV_UA = 'Mozilla/5.0 (ChromiumStylePlatform) Cobalt/25.lts.30.1034943-gold (unlike Gecko), Unknown_TV_Unknown_0/Unknown (Unknown, Unknown)';
const YTM_CLIENT_VERSION = '1.20250101.01.00';
const YTM_SONGS_PARAMS = 'EgWKAQIIAWoMEA4QChADEAQQCRAF';
const SYNTHETIC_ID_RE = /^(cand_|dz_|it_|sp_|ym_|alb_|local_|track_|dz-|it-|sp-|sc_|sc-|gn_|lfm_|mb_|ia_|tt_|vk_|trk_|riff-|spotify:)/i;

const netFetch = (...a) => (globalThis.__riffFetch || globalThis.fetch)(...a);

const diagLog = (level, msg) => {
  try {
    if (typeof window !== 'undefined' && window.RiffLog && typeof window.RiffLog.add === 'function') {
      window.RiffLog.add(level, `[riff-mobile] ${msg}`);
    }
  } catch (_) {}
};

const abortErr = () => (typeof DOMException !== 'undefined'
  ? new DOMException('The operation was aborted.', 'AbortError')
  : Object.assign(new Error('The operation was aborted.'), { name: 'AbortError' }));

const isAbortErr = (e) => !!(e && (e.name === 'AbortError' || /operation was aborted|download cancelled/i.test(String(e.message || ''))));

function linkSignal(extSignal, timeoutMs) {
  const ctrl = new AbortController();
  let timer = null;
  const onAbort = () => {
    if (!ctrl.signal.aborted) ctrl.abort(extSignal && extSignal.reason);
  };
  if (extSignal) {
    if (extSignal.aborted) onAbort();
    else extSignal.addEventListener('abort', onAbort, { once: true });
  }
  if (timeoutMs > 0) {
    timer = setTimeout(() => {
      if (!ctrl.signal.aborted) ctrl.abort(new Error(`timeout after ${timeoutMs}ms`));
    }, timeoutMs);
  }
  return {
    signal: ctrl.signal,
    cleanup() {
      if (timer) { clearTimeout(timer); timer = null; }
      if (extSignal) {
        try { extSignal.removeEventListener('abort', onAbort); } catch (_) {}
      }
    },
  };
}

function raceAbort(promise, signal) {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(abortErr());
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(abortErr());
    signal.addEventListener('abort', onAbort, { once: true });
    Promise.resolve(promise).then(
      (val) => { signal.removeEventListener('abort', onAbort); resolve(val); },
      (err) => { signal.removeEventListener('abort', onAbort); reject(err); }
    );
  });
}

let ytMod = null;
let ytPromise = null;
function yt() {
  if (!ytPromise) {
    ytPromise = (async () => {
      try {
        ytMod = require('youtubei.js/web');
      } catch (e) {
        if (e && e.code === 'ERR_REQUIRE_ESM') {
          ytMod = await (new Function('m', 'return import(m)'))('youtubei.js/web');
        } else {
          throw e;
        }
      }
      if (ytMod.Log && typeof ytMod.Log.setLevel === 'function' && ytMod.Log.Level) {
        ytMod.Log.setLevel(ytMod.Log.Level.ERROR);
      }
      ytMod.Platform.shim.eval = async (data, env) => {
        const props = [];
        if (env.n) props.push(`n: exportedVars.nFunction(${JSON.stringify(env.n)})`);
        if (env.sig) props.push(`sig: exportedVars.sigFunction(${JSON.stringify(env.sig)})`);
        return new Function(`${data.output}\nreturn { ${props.join(', ')} }`)();
      };
      const boundedFetch = async (input, init) => {
        const link = linkSignal(init && init.signal, 5000);
        try {
          return await netFetch(input, { ...(init || {}), signal: link.signal });
        } finally {
          link.cleanup();
        }
      };
      return ytMod.Innertube.create({
        client_type: ytMod.ClientType.VISIONOS,
        generate_session_locally: false,
        fetch: boundedFetch,
      }).catch(() => ytMod.Innertube.create({
        generate_session_locally: true,
        fetch: boundedFetch,
      }));
    })().catch((e) => {
      ytPromise = null;
      throw e;
    });
  }
  return ytPromise;
}

const isValidYtId = (v) => {
  const s = String(v || '').trim();
  return s.length === 11 && !SYNTHETIC_ID_RE.test(s) && !/^\d{11}$/.test(s) && /^[a-zA-Z0-9_-]{11}$/.test(s);
};
const ytId = (u) => {
  const s = String(u || '').trim();
  if (!s || SYNTHETIC_ID_RE.test(s)) return null;
  if (isValidYtId(s)) return s;
  const m = s.match(/(?:youtube\.com\/(?:watch\?[^#\s]*v=|embed\/|v\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return m && isValidYtId(m[1]) ? m[1] : null;
};
const stripTopic = (s) => String(s || '').replace(/\s*-\s*Topic$/i, '').trim();
const thumbs = (arr) => (arr || []).map((t) => ({ url: t.url, width: t.width, height: t.height })).sort((a, b) => (a.width || 0) - (b.width || 0));
const text = (t) => (t == null ? '' : typeof t === 'string' ? t : t.text || (Array.isArray(t.runs) ? t.runs.map((r) => r.text || '').join('') : t.simpleText || t.toString()));
const parseDur = (s) => String(s || '').split(':').map(Number).reduce((acc, n) => acc * 60 + (Number.isFinite(n) ? n : 0), 0);

function walkObjects(root, visit) {
  const stack = [root];
  while (stack.length) {
    const cur = stack.pop();
    if (!cur || typeof cur !== 'object') continue;
    visit(cur);
    if (Array.isArray(cur)) {
      for (let i = cur.length - 1; i >= 0; i--) stack.push(cur[i]);
    } else {
      for (const k of Object.keys(cur)) stack.push(cur[k]);
    }
  }
}

function normalizeSearchQuery(raw) {
  return String(raw || '')
    .replace(/[\u2018\u2019\u02bc\u2032]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

async function rawYoutubeSearch(query, limit) {
  const cleanQ = normalizeSearchQuery(query) || String(query || '').trim();
  const r = await netFetch('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
    method: 'POST',
    headers: { 'User-Agent': DESKTOP_UA, 'Content-Type': 'application/json', Origin: 'https://www.youtube.com' },
    body: JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion: '2.20250101.00.00', hl: 'en', gl: 'US' } }, query: cleanQ, params: 'EgIQAQ%3D%3D' }),
  });
  const j = await r.json();
  const out = [];
  const seen = new Set();
  walkObjects(j, (o) => {
    const v = o && o.videoRenderer;
    if (!v || !v.videoId || seen.has(v.videoId)) return;
    seen.add(v.videoId);
    const rawAuthor = text(v.ownerText || v.longBylineText || v.shortBylineText);
    const isTopic = /\s*-\s*Topic$/i.test(rawAuthor);
    const isOfficialArtist = Boolean(v.ownerBadges && v.ownerBadges.some((b) => {
      const mb = b && b.metadataBadgeRenderer;
      return mb && (/VERIFIED_ARTIST/i.test(mb.style || '') || /Official Artist Channel/i.test(mb.tooltip || ''));
    }));
    const author = stripTopic(rawAuthor);
    const browse = v.ownerText && v.ownerText.runs && v.ownerText.runs[0] && v.ownerText.runs[0].navigationEndpoint && v.ownerText.runs[0].navigationEndpoint.browseEndpoint;
    out.push({
      id: v.videoId,
      title: text(v.title),
      artist: author,
      uploader: author,
      channel: author,
      channel_id: (browse && browse.browseId) || undefined,
      duration: parseDur(text(v.lengthText)),
      thumbnails: thumbs(v.thumbnail && v.thumbnail.thumbnails),
      webpage_url: `https://www.youtube.com/watch?v=${v.videoId}`,
      isTopic,
      isOfficialArtist,
      isOfficialSong: isTopic,
    });
  });
  return out.slice(0, limit);
}

async function rawYtMusicSearch(query, limit) {
  const cleanQ = normalizeSearchQuery(query) || String(query || '').trim();
  const r = await netFetch('https://music.youtube.com/youtubei/v1/search?prettyPrint=false', {
    method: 'POST',
    headers: {
      'User-Agent': DESKTOP_UA,
      'Content-Type': 'application/json',
      Origin: 'https://music.youtube.com',
      Referer: 'https://music.youtube.com/',
      'X-YouTube-Client-Name': '67',
      'X-YouTube-Client-Version': YTM_CLIENT_VERSION,
    },
    body: JSON.stringify({
      context: { client: { clientName: 'WEB_REMIX', clientVersion: YTM_CLIENT_VERSION, hl: 'en', gl: 'US' } },
      query: cleanQ,
      params: YTM_SONGS_PARAMS,
    }),
  });
  const j = await r.json();
  const out = [];
  const seen = new Set();
  const tabs = (j && j.contents && j.contents.tabbedSearchResultsRenderer && j.contents.tabbedSearchResultsRenderer.tabs) || [];
  const sections = (tabs[0] && tabs[0].tabRenderer && tabs[0].tabRenderer.content && tabs[0].tabRenderer.content.sectionListRenderer && tabs[0].tabRenderer.content.sectionListRenderer.contents) || [];
  for (const section of sections) {
    const card = section && section.musicCardShelfRenderer;
    if (card) {
      const cardVid = (card.onTap && card.onTap.watchEndpoint && card.onTap.watchEndpoint.videoId)
        || (card.thumbnailOverlay && card.thumbnailOverlay.musicItemThumbnailOverlayRenderer && card.thumbnailOverlay.musicItemThumbnailOverlayRenderer.content && card.thumbnailOverlay.musicItemThumbnailOverlayRenderer.content.musicPlayButtonRenderer && card.thumbnailOverlay.musicItemThumbnailOverlayRenderer.content.musicPlayButtonRenderer.playNavigationEndpoint && card.thumbnailOverlay.musicItemThumbnailOverlayRenderer.content.musicPlayButtonRenderer.playNavigationEndpoint.watchEndpoint && card.thumbnailOverlay.musicItemThumbnailOverlayRenderer.content.musicPlayButtonRenderer.playNavigationEndpoint.watchEndpoint.videoId);
      if (cardVid && /^[\w-]{11}$/.test(cardVid) && !seen.has(cardVid)) {
        seen.add(cardVid);
        const cardTitle = text(card.title).trim();
        const subRuns = (card.subtitle && card.subtitle.runs) || [];
        const segs = [];
        let cur = [];
        for (const run of subRuns) {
          if (run.text === ' • ') { segs.push(cur.join('').trim()); cur = []; } else cur.push(run.text);
        }
        segs.push(cur.join('').trim());
        const clean = segs.filter((s) => s && !/^(?:song|video|песня|трек|видео|曲)$/i.test(s) && !/plays?|views?|прослуш|просмотр/i.test(s));
        let duration = 0;
        if (clean.length && /^\d+(:\d{1,2}){1,2}$/.test(clean[clean.length - 1])) duration = parseDur(clean.pop());
        const rawArtist = clean[0] || '';
        const isTopic = /\s*-\s*Topic$/i.test(rawArtist);
        const artist = stripTopic(rawArtist);
        const rawThumbs = thumbs(card.thumbnail && card.thumbnail.musicThumbnailRenderer && card.thumbnail.musicThumbnailRenderer.thumbnail && card.thumbnail.musicThumbnailRenderer.thumbnail.thumbnails)
          .map((t) => ({ ...t, url: String(t.url || '').replace(/=w\d+-h\d+[^&]*$/, '=w544-h544') }));
        if (cardTitle && (!duration || duration >= 30)) {
          out.push({
            id: cardVid,
            title: cardTitle,
            artist,
            uploader: artist,
            artists: artist ? [artist] : [],
            duration,
            thumbnails: rawThumbs,
            webpage_url: `https://www.youtube.com/watch?v=${cardVid}`,
            isYtmSong: true,
            isOfficialSong: true,
            isTopResult: true,
            isTopic,
            ytmRank: out.length,
          });
        }
      }
    }
    const shelfItems = (section && section.musicShelfRenderer && section.musicShelfRenderer.contents)
      || (section && section.itemSectionRenderer && section.itemSectionRenderer.contents)
      || [];
    for (const o of shelfItems) {
      const item = o && o.musicResponsiveListItemRenderer;
      if (!item) continue;
      const vid = (item.playlistItemData && item.playlistItemData.videoId)
        || (item.overlay && item.overlay.musicItemThumbnailOverlayRenderer && item.overlay.musicItemThumbnailOverlayRenderer.content && item.overlay.musicItemThumbnailOverlayRenderer.content.musicPlayButtonRenderer && item.overlay.musicItemThumbnailOverlayRenderer.content.musicPlayButtonRenderer.playNavigationEndpoint && item.overlay.musicItemThumbnailOverlayRenderer.content.musicPlayButtonRenderer.playNavigationEndpoint.watchEndpoint && item.overlay.musicItemThumbnailOverlayRenderer.content.musicPlayButtonRenderer.playNavigationEndpoint.watchEndpoint.videoId);
      if (!vid || !/^[\w-]{11}$/.test(vid) || seen.has(vid)) continue;
      seen.add(vid);
      const cols = item.flexColumns || [];
      const runsOf = (idx) => (cols[idx] && cols[idx].musicResponsiveListItemFlexColumnRenderer && cols[idx].musicResponsiveListItemFlexColumnRenderer.text && cols[idx].musicResponsiveListItemFlexColumnRenderer.text.runs) || [];
      const title = runsOf(0).map((x) => x.text).join('').trim();
      const secRuns = runsOf(1);
      const segments = [];
      let cur = [];
      for (const run of secRuns) {
        if (run.text === ' • ') { segments.push(cur.join('').trim()); cur = []; } else cur.push(run.text);
      }
      segments.push(cur.join('').trim());
      const clean = segments.filter((s) => s && !/^(?:song|video|песня|трек|видео|曲)$/i.test(s) && !/plays?|views?|прослуш|просмотр/i.test(s));
      let duration = 0;
      if (clean.length && /^\d+(:\d{1,2}){1,2}$/.test(clean[clean.length - 1])) {
        duration = parseDur(clean.pop());
      }
      const rawArtist = clean[0] || '';
      const isTopic = /\s*-\s*Topic$/i.test(rawArtist);
      const artist = stripTopic(rawArtist);
      const chId = (secRuns[0] && secRuns[0].navigationEndpoint && secRuns[0].navigationEndpoint.browseEndpoint && secRuns[0].navigationEndpoint.browseEndpoint.browseId) || undefined;
      const rawThumbs = thumbs(item.thumbnail && item.thumbnail.musicThumbnailRenderer && item.thumbnail.musicThumbnailRenderer.thumbnail && item.thumbnail.musicThumbnailRenderer.thumbnail.thumbnails)
        .map((t) => ({ ...t, url: String(t.url || '').replace(/=w\d+-h\d+[^&]*$/, '=w544-h544') }));
      if (!title || (duration && duration < 30)) continue;
      out.push({
        id: vid,
        title,
        artist,
        uploader: artist,
        artists: artist ? [artist] : [],
        channel_id: chId,
        duration,
        thumbnails: rawThumbs,
        webpage_url: `https://www.youtube.com/watch?v=${vid}`,
        isYtmSong: true,
        isOfficialSong: true,
        isTopResult: false,
        isTopic,
        ytmRank: out.length,
      });
    }
  }
  return out.slice(0, limit);
}

async function youtubeSearch(query, limit) {
  const cleanQ = normalizeSearchQuery(query) || String(query || '').trim();
  try {
    const fast = await rawYoutubeSearch(cleanQ, limit);
    if (fast && fast.length) return fast;
  } catch (_) {}
  try {
    const r = await (await yt()).search(cleanQ, { type: 'video' });
    const list = (r.videos || []).filter((v) => v.id).slice(0, limit).map((v) => {
      const rawAuthor = text(v.author && v.author.name);
      const isTopic = /\s*-\s*Topic$/i.test(rawAuthor);
      const author = stripTopic(rawAuthor);
      return {
        id: v.id,
        title: text(v.title),
        artist: author,
        uploader: author,
        channel: author,
        channel_id: v.author && v.author.id,
        duration: (v.duration && v.duration.seconds) || 0,
        thumbnails: thumbs(v.thumbnails),
        webpage_url: `https://www.youtube.com/watch?v=${v.id}`,
        isTopic,
        isOfficialSong: isTopic,
      };
    });
    if (list.length) return list;
  } catch (_) {}
  return [];
}

async function ytMusicSearch(query, limit) {
  const cleanQ = normalizeSearchQuery(query) || String(query || '').trim();
  try {
    const fast = await rawYtMusicSearch(cleanQ, limit);
    if (fast && fast.length) return fast;
  } catch (_) {}
  try {
    const r = await (await yt()).music.search(cleanQ, { type: 'song' });
    const items = (r.contents || []).flatMap((c) => c.contents || []).filter((x) => x.id);
    const list = items.slice(0, limit).map((s, idx) => {
      const artist = stripTopic((s.artists || []).map((a) => a.name).filter(Boolean).join(', '));
      return {
        id: s.id,
        title: text(s.title || s.name),
        artist,
        uploader: artist,
        artists: (s.artists || []).map((a) => stripTopic(a.name)).filter(Boolean),
        channel_id: (s.artists || []).map((a) => a.channel_id).find(Boolean),
        duration: (s.duration && s.duration.seconds) || 0,
        thumbnails: thumbs(s.thumbnails || (s.thumbnail && s.thumbnail.contents)),
        webpage_url: `https://www.youtube.com/watch?v=${s.id}`,
        isYtmSong: true,
        isOfficialSong: true,
        isTopResult: false,
        ytmRank: idx,
      };
    });
    if (list.length) return list;
  } catch (_) {}
  return [];
}

let cachedYtSts = 20800;
let cachedYtStsTs = 0;
let ytStsInflight = null;
let cachedYtSession = null;
let cachedYtSessionTs = 0;
let lastSessionForceRefreshTs = 0;
let ytSessionInflight = null;
const VISITOR_REFRESH_MS = 20 * 60 * 1000;
const SESSION_REFRESH_COOLDOWN_MS = 30 * 1000;
const sessionIsFresh = () => !!(cachedYtSession && cachedYtSession.visitorData && (Date.now() - cachedYtSessionTs < VISITOR_REFRESH_MS));

const timeoutSig = (ms) => (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(ms) : undefined);

function readPersistedSts() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem('riff_yt_sts_v1');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Number(parsed.sts) > 19000 && Number(parsed.ts) > 0) return parsed;
  } catch (_) {}
  return null;
}

function writePersistedSts(sts, ts) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('riff_yt_sts_v1', JSON.stringify({ sts, ts }));
    }
  } catch (_) {}
}

(function initPersistedSts() {
  const saved = readPersistedSts();
  if (saved) {
    cachedYtSts = Number(saved.sts) || cachedYtSts;
    cachedYtStsTs = Number(saved.ts) || 0;
  }
})();

async function fetchFreshYtSts() {
  if (ytStsInflight) return ytStsInflight;
  ytStsInflight = (async () => {
    try {
      const iframeResp = await netFetch('https://www.youtube.com/iframe_api', {
        headers: { 'User-Agent': DESKTOP_UA },
        signal: timeoutSig(2500),
      });
      if (iframeResp.ok) {
        const iframeText = await iframeResp.text();
        const verMatch = iframeText.match(/player\\\/([a-zA-Z0-9_-]+)/);
        if (verMatch && verMatch[1]) {
          const jsResp = await netFetch(`https://www.youtube.com/s/player/${verMatch[1]}/player_ias.vflset/en_US/base.js`, {
            headers: { 'User-Agent': DESKTOP_UA },
            signal: timeoutSig(3500),
          });
          if (jsResp.ok) {
            const baseJs = await jsResp.text();
            const stsMatch = baseJs.match(/signatureTimestamp[:=]\s*(\d+)/);
            if (stsMatch && stsMatch[1]) {
              const parsedSts = parseInt(stsMatch[1], 10);
              if (parsedSts > 19000) {
                cachedYtSts = parsedSts;
                cachedYtStsTs = Date.now();
                writePersistedSts(cachedYtSts, cachedYtStsTs);
                return cachedYtSts;
              }
            }
          }
        }
      }
    } catch (_) {}
    return cachedYtSts || 20800;
  })().finally(() => { ytStsInflight = null; });
  return ytStsInflight;
}

async function getYtSts(force = false) {
  const age = cachedYtStsTs > 0 ? (Date.now() - cachedYtStsTs) : Infinity;
  if (!force && cachedYtSts && age < 12 * 60 * 60 * 1000) {
    if (age >= 2 * 60 * 60 * 1000) fetchFreshYtSts().catch(() => {});
    return cachedYtSts;
  }
  return fetchFreshYtSts();
}

async function getYtSessionData(force = false, signal = undefined) {
  if (signal && signal.aborted) throw abortErr();
  const canForce = force && (Date.now() - lastSessionForceRefreshTs >= SESSION_REFRESH_COOLDOWN_MS);
  if (!canForce && sessionIsFresh()) return cachedYtSession;
  if (force && !canForce && cachedYtSession) return cachedYtSession;
  if (ytSessionInflight) return raceAbort(ytSessionInflight, signal);
  if (canForce) lastSessionForceRefreshTs = Date.now();
  ytSessionInflight = (async () => {
    const stsPromise = getYtSts(force).catch(() => cachedYtSts || 20800);
    let swSession = null;
    try {
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
      let randId = '';
      for (let i = 0; i < 11; i++) randId += chars[Math.floor(Math.random() * chars.length)];
      const swRes = await netFetch('https://www.youtube.com/sw.js_data', {
        headers: {
          'Accept-Language': 'en-US',
          'User-Agent': DESKTOP_UA,
          Accept: '*/*',
          Referer: 'https://www.youtube.com/sw.js',
          Cookie: `PREF=tz=Europe.Paris;VISITOR_INFO1_LIVE=${randId};`,
        },
        signal: timeoutSig(2800),
      });
      if (swRes.ok) {
        const swText = await swRes.text();
        if (swText && swText.startsWith(")]}'")) {
          const data = JSON.parse(swText.slice(5));
          const ytcfg = data && data[0] && data[0][2];
          const devInfo = ytcfg && ytcfg[0] && ytcfg[0][0];
          const visitorData = String((devInfo && devInfo[13]) || '').trim();
          if (devInfo && visitorData) {
            const cfgArr = Array.isArray(devInfo[61]) ? devInfo[61] : [];
            const appInstallData = cfgArr.length ? cfgArr[cfgArr.length - 1] : undefined;
            const swClient = {
              hl: 'en',
              gl: devInfo[1] || 'US',
              remoteHost: devInfo[3] || undefined,
              screenDensityFloat: 1,
              screenHeightPoints: 1440,
              screenPixelDensity: 1,
              screenWidthPoints: 2560,
              visitorData,
              osName: devInfo[17] || 'Windows',
              osVersion: devInfo[18] || '10.0',
              userAgent: DESKTOP_UA,
              platform: 'DESKTOP',
              clientFormFactor: 'UNKNOWN_FORM_FACTOR',
              userInterfaceTheme: 'USER_INTERFACE_THEME_LIGHT',
              timeZone: devInfo[79] || 'UTC',
              originalUrl: 'https://www.youtube.com',
              deviceMake: '',
              deviceModel: '',
              browserName: devInfo[86] || 'Chrome',
              browserVersion: devInfo[87] || '131.0.0.0',
              utcOffsetMinutes: 60,
              memoryTotalKbytes: '8000000',
              ...(devInfo[107] ? { rolloutToken: devInfo[107] } : {}),
              ...(devInfo[103] ? { deviceExperimentId: devInfo[103] } : {}),
              mainAppWebInfo: {
                graftUrl: 'https://www.youtube.com',
                pwaInstallabilityStatus: 'PWA_INSTALLABILITY_STATUS_UNKNOWN',
                webDisplayMode: 'WEB_DISPLAY_MODE_BROWSER',
                isWebNativeShareAvailable: true,
              },
              ...(appInstallData ? { configInfo: { appInstallData } } : {}),
            };
            try {
              const cfgRes = await netFetch('https://www.youtube.com/youtubei/v1/config?prettyPrint=false', {
                method: 'POST',
                headers: {
                  'Accept-Language': 'en',
                  Accept: '*/*',
                  Referer: 'https://www.youtube.com',
                  Origin: 'https://www.youtube.com',
                  'User-Agent': DESKTOP_UA,
                  'X-Goog-Visitor-Id': visitorData,
                  'X-Youtube-Client-Version': '1.02',
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  context: {
                    client: { ...swClient, clientName: 'VISIONOS', clientVersion: '1.02', deviceMake: 'Apple' },
                  },
                }),
                signal: timeoutSig(3000),
              });
              if (cfgRes.ok) {
                const cfgJson = await cfgRes.json().catch(() => null);
                const gcg = cfgJson && cfgJson.responseContext && cfgJson.responseContext.globalConfigGroup;
                if (gcg) {
                  swClient.configInfo = Object.assign(
                    {},
                    swClient.configInfo || {},
                    gcg.rawColdConfigGroup && gcg.rawColdConfigGroup.configData ? { coldConfigData: gcg.rawColdConfigGroup.configData } : {},
                    gcg.coldHashData ? { coldHashData: gcg.coldHashData } : {},
                    gcg.hotHashData ? { hotHashData: gcg.hotHashData } : {}
                  );
                }
              }
            } catch (_) {}
            swSession = {
              visitorData,
              gl: swClient.gl || 'US',
              swClient,
              sts: await stsPromise,
              registered: true,
            };
          }
        }
      }
    } catch (_) {}

    if (!swSession) {
      let vd = (cachedYtSession && cachedYtSession.visitorData) || '';
      const urls = [
        'https://www.youtube.com/watch?bpctr=9999999999&has_verified=1&v=dQw4w9WgXcQ',
        'https://www.youtube.com/',
      ];
      for (const u of urls) {
        try {
          const r = await netFetch(u, {
            headers: { 'User-Agent': DESKTOP_UA, 'Accept-Language': 'en-US,en;q=0.9' },
            signal: timeoutSig(4000),
          });
          if (!r.ok) continue;
          const html = await r.text();
          const m = html.match(/"visitorData"\s*:\s*"([^"]{15,})"/) || html.match(/"VISITOR_DATA"\s*:\s*"([^"]+)"/);
          if (m && m[1]) {
            vd = m[1];
            break;
          }
        } catch (_) {}
      }
      swSession = {
        visitorData: vd,
        gl: 'US',
        swClient: null,
        sts: await stsPromise,
        registered: false,
      };
    }

    cachedYtSession = swSession;
    cachedYtSessionTs = Date.now();
    return cachedYtSession;
  })().finally(() => { ytSessionInflight = null; });
  return raceAbort(ytSessionInflight, signal);
}

async function getVisitorId(force) {
  const s = await getYtSessionData(force);
  return (s && s.visitorData) || null;
}

function getGvUa(rawUrl, fallbackUa) {
  try {
    const parsed = new URL(String(rawUrl || ''));
    const c = (parsed.searchParams.get('c') || '').toUpperCase();
    if (c === 'VISIONOS') return VOS_UA;
    if (c === 'ANDROID_VR') return ANDROID_VR_UA;
    if (c === 'ANDROID_KIDS') return ANDROID_KIDS_UA;
    if (c.startsWith('TVHTML5')) return TV_UA;
    if (c === 'IOS_PRODUCER') return IOS_PRODUCER_UA;
    if (c === 'IOS') return IOS_UA;
    if (c === 'WEB' || c === 'WEB_REMIX' || c === 'MWEB') return DESKTOP_UA;
  } catch (_) {}
  return fallbackUa || VOS_UA;
}

function isUsableOpusFormat(f) {
  if (!f || f.itag !== 251 || !f.url || f.signatureCipher || f.cipher || !(Number(f.contentLength) > 0)) return false;
  try {
    const parsed = new URL(f.url);
    const isGv = (parsed.hostname || '').toLowerCase().endsWith('googlevideo.com');
    const cParam = (parsed.searchParams.get('c') || '').toUpperCase();
    if (isGv && cParam === 'IOS') return false;
  } catch (_) {
    return false;
  }
  return true;
}

async function verifyStreamRange(streamUrl, ua, rangeSpec, useQueryRange = false, signal = undefined) {
  if (signal && signal.aborted) return false;
  const link = linkSignal(signal, 1800);
  try {
    let reqUrl = streamUrl;
    const headers = { 'User-Agent': getGvUa(streamUrl, ua), Accept: '*/*' };
    if (useQueryRange) {
      const u = new URL(streamUrl);
      u.searchParams.set('range', rangeSpec);
      reqUrl = u.toString();
    } else {
      headers.Range = `bytes=${rangeSpec}`;
    }
    const r = await netFetch(reqUrl, {
      method: 'GET',
      headers,
      signal: link.signal,
    });
    const ok = r.status === 200 || r.status === 206;
    try {
      if (r.body && typeof r.body.cancel === 'function') await r.body.cancel();
    } catch (_) {}
    return ok;
  } catch (_) {
    return false;
  } finally {
    link.cleanup();
  }
}

async function verifyDirectPlayable(streamUrl, ua, knownSize = 0, signal = undefined) {
  if (!streamUrl || typeof streamUrl !== 'string') return false;
  if (signal && signal.aborted) return false;
  if (streamUrl.includes('.m3u8')) return true;
  try {
    const parsed = new URL(streamUrl);
    const isGv = (parsed.hostname || '').toLowerCase().endsWith('googlevideo.com');
    const cParam = (parsed.searchParams.get('c') || '').toUpperCase();
    if (isGv && cParam === 'IOS') return false;
    const clen = isGv ? (Number(parsed.searchParams.get('clen')) || Number(knownSize) || 0) : 0;
    const effUa = getGvUa(streamUrl, ua);
    if (isGv && clen > 131072) {
      const mid = Math.floor(clen / 2);
      const [qStart, qMid] = await Promise.all([
        verifyStreamRange(streamUrl, effUa, '0-1023', true, signal),
        verifyStreamRange(streamUrl, effUa, `${mid}-${mid + 1023}`, true, signal),
      ]);
      if (qStart && qMid) return true;
      if (!qStart && !qMid) {
        const [hStart, hMid] = await Promise.all([
          verifyStreamRange(streamUrl, effUa, '0-1023', false, signal),
          verifyStreamRange(streamUrl, effUa, `${mid}-${mid + 1023}`, false, signal),
        ]);
        return hStart && hMid;
      }
      return false;
    }
    if (isGv) {
      const q0 = await verifyStreamRange(streamUrl, effUa, '0-1023', true, signal);
      if (q0) return true;
    }
    return verifyStreamRange(streamUrl, effUa, '0-1023', false, signal);
  } catch (_) {
    return false;
  }
}

const YT_VIS_CLIENT = {
  nameId: '101',
  clientName: 'VISIONOS',
  clientVersion: '1.02',
  deviceMake: 'Apple',
  deviceModel: 'RealityDevice17,1',
  osName: 'visionOS',
  osVersion: '26.5.23O471',
  ua: VOS_UA,
  useSwSession: true,
  supportsHls: true,
};
const YT_KIDS_CLIENT = {
  nameId: '18',
  clientName: 'ANDROID_KIDS',
  clientVersion: '7.36.1',
  androidSdkVersion: 30,
  osName: 'Android',
  osVersion: '11',
  ua: ANDROID_KIDS_UA,
};
const YT_VR_CLIENT = {
  nameId: '28',
  clientName: 'ANDROID_VR',
  clientVersion: '1.65.10',
  deviceMake: 'Oculus',
  deviceModel: 'Quest 3',
  androidSdkVersion: 32,
  osName: 'Android',
  osVersion: '12L',
  ua: ANDROID_VR_UA,
};
const YT_IOS_CLIENT = {
  nameId: '5',
  clientName: 'iOS',
  clientVersion: '20.11.6',
  deviceMake: 'Apple',
  deviceModel: 'iPhone10,4',
  osName: 'iOS',
  osVersion: '16.7.7.20H330',
  ua: IOS_UA,
  useSwSession: true,
  supportsHls: true,
};
const YT_IOS_PRODUCER_CLIENT = {
  nameId: '92',
  clientName: 'IOS_PRODUCER',
  clientVersion: '0.10',
  deviceMake: 'Apple',
  deviceModel: 'iPhone16,2',
  osName: 'iPhone',
  osVersion: '18.6.2.22G100',
  ua: IOS_PRODUCER_UA,
  allowItag18: true,
};
const YT_TV_CLIENT = {
  nameId: '85',
  clientName: 'TVHTML5_SIMPLY_EMBEDDED_PLAYER',
  clientVersion: '2.0',
  ua: TV_UA,
  embedded: true,
};

async function postYtPlayer(id, c, curSession, qOpts = {}, signal = undefined) {
  if (signal && signal.aborted) throw abortErr();
  const curVd = (curSession && curSession.visitorData) || '';
  let clientPayload;
  if (c.useSwSession && curSession && curSession.swClient) {
    clientPayload = Object.assign({}, curSession.swClient, {
      clientName: c.clientName,
      clientVersion: c.clientVersion,
      deviceMake: c.deviceMake || curSession.swClient.deviceMake || '',
      ...(qOpts.gl ? { gl: qOpts.gl } : {}),
    });
  } else {
    clientPayload = {
      clientName: c.clientName,
      clientVersion: c.clientVersion,
      userAgent: c.ua,
      hl: 'en',
      gl: qOpts.gl || (curSession && curSession.gl) || 'US',
    };
    if (curVd) clientPayload.visitorData = curVd;
    if (c.deviceMake) clientPayload.deviceMake = c.deviceMake;
    if (c.deviceModel) clientPayload.deviceModel = c.deviceModel;
    if (c.androidSdkVersion) clientPayload.androidSdkVersion = c.androidSdkVersion;
    if (c.osName) clientPayload.osName = c.osName;
    if (c.osVersion) clientPayload.osVersion = c.osVersion;
  }

  const ctx = { client: clientPayload };
  if (c.embedded) ctx.thirdParty = { embedUrl: 'https://www.reddit.com/' };

  const sts = (curSession && curSession.sts) || cachedYtSts || 20800;
  const headers = {
    'User-Agent': c.ua,
    'Content-Type': 'application/json',
    Origin: 'https://www.youtube.com',
    'X-YouTube-Client-Name': c.nameId,
    'X-YouTube-Client-Version': c.clientVersion,
  };
  if (!c.useSwSession) headers['X-Goog-Api-Format-Version'] = '2';
  if (curVd) headers['X-Goog-Visitor-Id'] = curVd;

  const link = linkSignal(signal, 2600);
  try {
    const r = await netFetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false&alt=json', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        videoId: id,
        context: ctx,
        playbackContext: {
          contentPlaybackContext: {
            vis: 0,
            splay: false,
            lactMilliseconds: '-1',
            signatureTimestamp: sts,
          },
        },
        contentCheckOk: true,
        racyCheckOk: true,
      }),
      signal: link.signal,
    });
    if (!r.ok) throw new Error('status ' + r.status);
    const j = await r.json();
    if (j.playabilityStatus && j.playabilityStatus.status !== 'OK') {
      throw new Error('playability: ' + (j.playabilityStatus.status || 'UNPLAYABLE') + ' ' + (j.playabilityStatus.reason || ''));
    }
    return j;
  } finally {
    link.cleanup();
  }
}

let ytBotBlockedUntil = 0;
let hlsBlockedUntil = 0;
let opusBlockedUntil = 0;
const YT_BOT_COOLDOWN_MS = 180000;
const HLS_BOT_COOLDOWN_MS = 180000;
const OPUS_FAIL_COOLDOWN_MS = 300000;
function isYtBotBlocked() { return Date.now() < ytBotBlockedUntil; }
function noteYtBotBlocked() { ytBotBlockedUntil = Date.now() + YT_BOT_COOLDOWN_MS; }
function resetYtBotBlocked() { ytBotBlockedUntil = 0; }
function isHlsBlocked() { return Date.now() < hlsBlockedUntil; }
function noteHlsBlocked() { hlsBlockedUntil = Date.now() + HLS_BOT_COOLDOWN_MS; }
function resetHlsBlocked() { hlsBlockedUntil = 0; }
function isOpusBlocked() { return Date.now() < opusBlockedUntil; }
function noteOpusBlocked() { opusBlockedUntil = Date.now() + OPUS_FAIL_COOLDOWN_MS; }
function resetOpusBlocked() { opusBlockedUntil = 0; }
function resetNetworkCooldowns() {
  ytBotBlockedUntil = 0;
  hlsBlockedUntil = 0;
  opusBlockedUntil = 0;
  lastSessionForceRefreshTs = 0;
}
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function' && !window.__riffExtractOnlineBound) {
  window.__riffExtractOnlineBound = true;
  window.addEventListener('online', () => { resetNetworkCooldowns(); });
}
function isYtBotError(err) {
  const m = String((err && err.message) || err || '');
  return /not a bot|Sign in to confirm|LOGIN_REQUIRED/i.test(m);
}

const resolvedAudioCache = new Map();
const MAX_RESOLVED_CACHE = 100;
const DEFAULT_CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_TTL_MS = 15 * 60 * 1000;
const EXPIRY_BUFFER_MS = 120 * 1000;
function computeStreamExpiry(audio) {
  const now = Date.now();
  let expMs = now + DEFAULT_CACHE_TTL_MS;
  try {
    const parsed = new URL(String((audio && audio.url) || ''));
    const expSec = Number(parsed.searchParams.get('expire') || 0);
    if (expSec > 0) {
      expMs = Math.min(expSec * 1000 - EXPIRY_BUFFER_MS, now + MAX_CACHE_TTL_MS);
    }
  } catch (_) {}
  return expMs;
}
function getCachedAudio(key) {
  const entry = resolvedAudioCache.get(key);
  if (!entry) return null;
  if (Date.now() >= entry.expiresAt) {
    resolvedAudioCache.delete(key);
    return null;
  }
  if (entry.audio && entry.audio.opus && isOpusBlocked()) {
    return { ...entry.audio, opus: null };
  }
  return entry.audio;
}
function setCachedAudio(key, audio) {
  if (!key || !audio || !audio.url) return;
  const expiresAt = computeStreamExpiry(audio);
  if (expiresAt <= Date.now() + 5000) return;
  if (resolvedAudioCache.has(key)) resolvedAudioCache.delete(key);
  resolvedAudioCache.set(key, { audio, expiresAt });
  while (resolvedAudioCache.size > MAX_RESOLVED_CACHE) {
    resolvedAudioCache.delete(resolvedAudioCache.keys().next().value);
  }
}
function invalidateAudioCache(target) {
  const s = String(target || '');
  const id = ytId(s);
  if (id) resolvedAudioCache.delete(`yt:${id}`);
  if (s) resolvedAudioCache.delete(`sc:${normalizeScUrl(s)}`);
}

const audioInflight = new Map();
function dedupeAudio(key, signal, runner) {
  if (signal && signal.aborted) return Promise.reject(abortErr());
  let entry = audioInflight.get(key);
  if (!entry) {
    const ctrl = new AbortController();
    const promise = Promise.resolve()
      .then(() => runner(ctrl.signal))
      .finally(() => {
        if (audioInflight.get(key) === entry) audioInflight.delete(key);
      });
    entry = { ctrl, promise, refs: 0 };
    audioInflight.set(key, entry);
  }
  entry.refs++;
  let released = false;
  const release = (aborted) => {
    if (released) return;
    released = true;
    entry.refs--;
    if (aborted && entry.refs <= 0 && !entry.ctrl.signal.aborted) {
      entry.ctrl.abort(abortErr());
    }
  };
  if (!signal) {
    return entry.promise.finally(() => release(false));
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      release(true);
      reject(abortErr());
    };
    if (signal.aborted) return onAbort();
    signal.addEventListener('abort', onAbort, { once: true });
    entry.promise.then(
      (val) => { signal.removeEventListener('abort', onAbort); release(false); resolve(val); },
      (err) => { signal.removeEventListener('abort', onAbort); release(false); reject(err); }
    );
  });
}

async function youtubeHlsAudio(id, opts = {}) {
  const signal = opts && opts.signal;
  if (signal && signal.aborted) throw abortErr();
  if (!opts.ignoreCooldown && isHlsBlocked()) {
    throw new Error('HLS cooldown active after LOGIN_REQUIRED');
  }
  let session = await getYtSessionData(false, signal);
  let lastErr = null;
  let sawBotBlock = false;
  const tryHlsFromPlayer = async (c, qOpts = {}) => {
    if (signal && signal.aborted) throw abortErr();
    const j = await postYtPlayer(id, c, session, qOpts, signal);
    const master = j.streamingData && j.streamingData.hlsManifestUrl;
    if (!master) throw new Error('no HLS stream');
    const m3uLink = linkSignal(signal, 4000);
    let m3uRes;
    try {
      m3uRes = await netFetch(master, { headers: { 'User-Agent': c.ua }, signal: m3uLink.signal });
      if (!m3uRes.ok) throw new Error('HLS status ' + m3uRes.status);
      const m3u = await m3uRes.text();
      if (!m3u || !m3u.includes('#EXTM3U')) throw new Error('invalid HLS manifest');
      const pick = (itag) => (m3u.match(new RegExp(`#EXT-X-MEDIA:[^\\n]*URI="([^"]+/itag/${itag}/[^"]*)"`)) || [])[1];
      const playlist = pick(234) || pick(233);
      if (!playlist) throw new Error('no audio rendition');
      const d = j.videoDetails || {};
      const f251 = !isOpusBlocked()
        ? ((j.streamingData && j.streamingData.adaptiveFormats) || []).find(isUsableOpusFormat)
        : null;
      const opus = f251
        ? { url: f251.url, size: Number(f251.contentLength), headers: { 'User-Agent': getGvUa(f251.url, c.ua) } }
        : null;
      resetYtBotBlocked();
      resetHlsBlocked();
      return { kind: 'hls', url: playlist, headers: { 'User-Agent': c.ua }, ext: 'aac', opus, artist: stripTopic(d.author), title: d.title, duration: Number(d.lengthSeconds) || 0 };
    } finally {
      m3uLink.cleanup();
    }
  };

  if (!opts.skipVisClient) {
    try {
      return await tryHlsFromPlayer(YT_VIS_CLIENT);
    } catch (e) {
      if (isAbortErr(e) || (signal && signal.aborted)) throw abortErr();
      lastErr = e;
      const msg = String((e && e.message) || '');
      if (isYtBotError(msg)) {
        sawBotBlock = true;
        if (!opts.skipSessionRefresh && (Date.now() - lastSessionForceRefreshTs >= SESSION_REFRESH_COOLDOWN_MS)) {
          session = await getYtSessionData(true, signal);
          try {
            return await tryHlsFromPlayer(YT_VIS_CLIENT);
          } catch (e2) {
            if (isAbortErr(e2) || (signal && signal.aborted)) throw abortErr();
            lastErr = e2;
            if (isYtBotError(e2)) sawBotBlock = true;
            if (/country|uploader has not made|UNPLAYABLE|not available/i.test(String((e2 && e2.message) || ''))) {
              const altGl = (session && session.gl === 'US') ? 'DE' : 'US';
              try { return await tryHlsFromPlayer(YT_VIS_CLIENT, { gl: altGl }); } catch (e3) {
                if (isAbortErr(e3) || (signal && signal.aborted)) throw abortErr();
                lastErr = e3;
                if (isYtBotError(e3)) sawBotBlock = true;
              }
            }
          }
        }
      } else if (/country|uploader has not made|UNPLAYABLE|not available/i.test(msg)) {
        const altGl = (session && session.gl === 'US') ? 'DE' : 'US';
        try { return await tryHlsFromPlayer(YT_VIS_CLIENT, { gl: altGl }); } catch (e2) {
          if (isAbortErr(e2) || (signal && signal.aborted)) throw abortErr();
          lastErr = e2;
          if (isYtBotError(e2)) sawBotBlock = true;
        }
      }
    }
  }

  if (!opts.skipIosClient) {
    try {
      return await tryHlsFromPlayer(YT_IOS_CLIENT);
    } catch (e) {
      if (isAbortErr(e) || (signal && signal.aborted)) throw abortErr();
      if (isYtBotError(e)) sawBotBlock = true;
      lastErr = lastErr || e;
    }
  }
  if (sawBotBlock) noteHlsBlocked();
  throw lastErr || new Error('YouTube refused the request');
}

function firstResolved(items, fn, extSignal = undefined) {
  return new Promise((resolve) => {
    const list = Array.isArray(items) ? items : [];
    if (!list.length) return resolve({ value: null, errors: [] });
    if (extSignal && extSignal.aborted) return resolve({ value: null, errors: [abortErr()] });
    const raceCtrl = new AbortController();
    const onExtAbort = () => {
      if (!raceCtrl.signal.aborted) raceCtrl.abort(abortErr());
      if (!settled) {
        settled = true;
        resolve({ value: null, errors: [abortErr()] });
      }
    };
    if (extSignal) extSignal.addEventListener('abort', onExtAbort, { once: true });
    const done = (payload) => {
      if (settled) return;
      settled = true;
      if (extSignal) {
        try { extSignal.removeEventListener('abort', onExtAbort); } catch (_) {}
      }
      if (!raceCtrl.signal.aborted) raceCtrl.abort(abortErr());
      resolve(payload);
    };
    let pending = list.length;
    let settled = false;
    const errors = [];
    for (const item of list) {
      Promise.resolve().then(() => fn(item, raceCtrl.signal)).then((val) => {
        if (!settled && val) {
          done({ value: val, errors });
          return;
        }
        if (--pending === 0 && !settled) done({ value: null, errors });
      }).catch((err) => {
        errors.push(err);
        if (--pending === 0 && !settled) done({ value: null, errors });
      });
    }
  });
}

async function rawYoutubeDirectAudio(id, opts = {}) {
  const signal = opts && opts.signal;
  const ctx = opts && opts.ctx;
  if (signal && signal.aborted) throw abortErr();
  if (!opts.ignoreCooldown && isYtBotBlocked()) {
    if (ctx) { ctx.sawBotBlock = true; ctx.visBotBlocked = true; }
    return null;
  }
  let session = await getYtSessionData(false, signal);
  let ageGate = false;
  let sawBotBlock = false;
  let kidsHint = false;
  let visBotBlocked = false;
  let iosFailed = false;
  let refreshedHere = false;

  const isIos = typeof window !== 'undefined' && window.Capacitor && typeof window.Capacitor.getPlatform === 'function' && window.Capacitor.getPlatform() === 'ios';

  const queryClient = async (c, curSession, qOpts = {}, qSignal = signal) => {
    const j = await postYtPlayer(id, c, curSession, qOpts, qSignal);
    const adaptive = (j.streamingData && j.streamingData.adaptiveFormats) || [];
    const muxed = (j.streamingData && j.streamingData.formats) || [];
    const formats = [...adaptive, ...muxed].filter((f) => f && f.url && !f.signatureCipher && !f.cipher && typeof f.mimeType === 'string' && f.mimeType.startsWith('audio/'));
    const mp4 = formats.filter((f) => /mp4|m4a/i.test(f.mimeType)).sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
    const webm = formats.filter((f) => /webm|opus/i.test(f.mimeType)).sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
    const candidates = isIos ? mp4 : (mp4.length ? [...mp4, ...webm] : (webm.length ? webm : formats.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0))));
    const itag18 = muxed.find((f) => f && f.itag === 18 && f.url && !f.signatureCipher && !f.cipher) || null;
    if ((formats.length === 0 || c.allowItag18) && itag18) candidates.push(itag18);
    if (!candidates.length) throw new Error('no audio formats');
    const d = j.videoDetails || {};
    for (const pick of candidates.slice(0, 2)) {
      if (qSignal && qSignal.aborted) throw abortErr();
      const size = Number(pick.contentLength) || 0;
      const effUa = getGvUa(pick.url, c.ua);
      const ok = await verifyDirectPlayable(pick.url, effUa, size, qSignal);
      if (ok) {
        resetYtBotBlocked();
        return {
          url: pick.url,
          size,
          headers: { 'User-Agent': effUa },
          ext: /webm|opus/i.test(pick.mimeType || '') ? 'webm' : 'm4a',
          artist: stripTopic(d.author),
          title: d.title,
          duration: Number(d.lengthSeconds) || 0,
        };
      }
    }
    throw new Error(c.clientName + ' 403');
  };

  try {
    const res = await queryClient(YT_VIS_CLIENT, session);
    if (res) return res;
  } catch (e) {
    if (isAbortErr(e) || (signal && signal.aborted)) throw abortErr();
    const msg = String((e && e.message) || '');
    if (isYtBotError(msg)) {
      sawBotBlock = true;
      visBotBlocked = true;
    }
    if (/age/i.test(msg)) {
      ageGate = true;
    } else if (/not a bot|LOGIN_REQUIRED/i.test(msg)) {
      if (Date.now() - lastSessionForceRefreshTs >= SESSION_REFRESH_COOLDOWN_MS) {
        refreshedHere = true;
        session = await getYtSessionData(true, signal);
        try {
          const retryRes = await queryClient(YT_VIS_CLIENT, session);
          if (retryRes) return retryRes;
        } catch (e2) {
          if (isAbortErr(e2) || (signal && signal.aborted)) throw abortErr();
          const m2 = String((e2 && e2.message) || '');
          if (isYtBotError(m2)) {
            sawBotBlock = true;
            visBotBlocked = true;
          }
          if (/country|uploader has not made|UNPLAYABLE|not available/i.test(m2)) kidsHint = true;
        }
      }
    } else if (/country|uploader has not made|UNPLAYABLE|not available/i.test(msg)) {
      kidsHint = true;
    }
  }

  if (kidsHint) {
    const altGl = (session && session.gl === 'US') ? 'DE' : 'US';
    const fastRace = await firstResolved(
      [
        { c: YT_VIS_CLIENT, qOpts: { gl: altGl } },
        { c: YT_KIDS_CLIENT, qOpts: {} },
      ],
      (entry, rSig) => queryClient(entry.c, session, entry.qOpts, rSig),
      signal
    );
    if (signal && signal.aborted) throw abortErr();
    if (fastRace.value) return fastRace.value;
    if (fastRace.errors.some(isYtBotError)) sawBotBlock = true;
  }

  const fallbackClients = ageGate
    ? [YT_TV_CLIENT, YT_IOS_PRODUCER_CLIENT, YT_VR_CLIENT, YT_IOS_CLIENT]
    : kidsHint
      ? [YT_VR_CLIENT, YT_IOS_CLIENT, YT_IOS_PRODUCER_CLIENT, YT_TV_CLIENT]
      : [YT_KIDS_CLIENT, YT_VR_CLIENT, YT_IOS_CLIENT, YT_IOS_PRODUCER_CLIENT, YT_TV_CLIENT];
  const race = await firstResolved(fallbackClients, (c, rSig) => queryClient(c, session, {}, rSig), signal);
  if (signal && signal.aborted) throw abortErr();
  if (race.value) return race.value;
  if (race.errors.some(isYtBotError)) sawBotBlock = true;
  if (fallbackClients.includes(YT_IOS_CLIENT)) iosFailed = true;
  if (ctx) {
    ctx.sawBotBlock = sawBotBlock;
    ctx.visBotBlocked = visBotBlocked;
    ctx.iosFailed = iosFailed;
    ctx.refreshedHere = refreshedHere;
    ctx.lastErr = race.errors.find(Boolean) || null;
  }
  if (sawBotBlock && !opts.deferBotBlock) noteYtBotBlocked();
  return null;
}

async function nativeIosResolve(target) {
  if (typeof window === 'undefined' || !window.Capacitor || typeof window.Capacitor.getPlatform !== 'function') return null;
  if (window.Capacitor.getPlatform() !== 'ios') return null;
  const plugin = window.Capacitor.Plugins && window.Capacitor.Plugins.RiffMedia;
  if (!plugin || typeof plugin.resolveStream !== 'function') return null;
  try {
    const res = await plugin.resolveStream({ target });
    if (res && res.url) return res;
  } catch (_) {}
  return null;
}

async function youtubeAudio(id, opts = {}) {
  const signal = opts && opts.signal;
  if (signal && signal.aborted) throw abortErr();
  if (!opts.ignoreCooldown && isYtBotBlocked()) {
    throw new Error('Sign in to confirm you’re not a bot');
  }
  const cacheKey = `yt:${id}`;
  if (!opts.ignoreCache) {
    const cached = getCachedAudio(cacheKey);
    if (cached) return cached;
  }
  return dedupeAudio(cacheKey, signal, async (innerSig) => {
    const started = Date.now();
    const isIos = typeof window !== 'undefined' && window.Capacitor && typeof window.Capacitor.getPlatform === 'function' && window.Capacitor.getPlatform() === 'ios';
    const nativeRes = await nativeIosResolve(`https://www.youtube.com/watch?v=${id}`);
    if (innerSig.aborted) throw abortErr();
    if (nativeRes) {
      setCachedAudio(cacheKey, nativeRes);
      diagLog('info', `resolved ${id} via ios-native in ${Date.now() - started}ms`);
      return nativeRes;
    }
    let lastErr = null;
    let sawBotErr = false;
    const directCtx = {};

    const direct = await rawYoutubeDirectAudio(id, { ...opts, signal: innerSig, deferBotBlock: true, ctx: directCtx });
    if (innerSig.aborted) throw abortErr();
    if (direct) {
      setCachedAudio(cacheKey, direct);
      diagLog('info', `resolved ${id} via direct in ${Date.now() - started}ms`);
      return direct;
    }
    if (directCtx.sawBotBlock) sawBotErr = true;
    if (directCtx.lastErr) lastErr = directCtx.lastErr;

    const skipHls = isHlsBlocked() || (directCtx.visBotBlocked && directCtx.iosFailed);
    if (!skipHls) {
      try {
        const hls = await youtubeHlsAudio(id, {
          signal: innerSig,
          skipVisClient: Boolean(directCtx.visBotBlocked),
          skipIosClient: Boolean(directCtx.iosFailed),
          skipSessionRefresh: Boolean(directCtx.refreshedHere),
        });
        if (innerSig.aborted) throw abortErr();
        setCachedAudio(cacheKey, hls);
        diagLog('info', `resolved ${id} via hls in ${Date.now() - started}ms`);
        return hls;
      } catch (e) {
        if (isAbortErr(e) || innerSig.aborted) throw abortErr();
        lastErr = e;
        if (isYtBotError(e)) {
          sawBotErr = true;
          noteHlsBlocked();
        }
        const msg = String((e && e.message) || e || '');
        if (!sawBotErr && /video is unavailable|has been removed|private video|account associated with this video has been terminated/i.test(msg)) {
          throw e;
        }
        console.warn('[riff-mobile] HLS route failed, trying Innertube fallback', msg);
      }
    } else if (directCtx.visBotBlocked && directCtx.iosFailed) {
      noteHlsBlocked();
    }

    if (innerSig.aborted) throw abortErr();
    const ytLink = linkSignal(innerSig, 4500);
    try {
      const y = await raceAbort(yt(), ytLink.signal);
      if (ytLink.signal.aborted) throw innerSig.aborted ? abortErr() : new Error('Innertube init timeout');
      const innertubeClients = ['ANDROID_VR', 'IOS', 'MWEB', 'TV', 'VISIONOS', 'KIDS'];
      const ytRace = await firstResolved(innertubeClients, async (client, rSig) => {
        const info = await raceAbort(y.getBasicInfo(id, { client }), rSig);
        if (rSig.aborted) throw abortErr();
        const formats = (info.streaming_data && info.streaming_data.adaptive_formats || []).filter((f) => f.has_audio && !f.has_video);
        const mp4Pick = formats.filter((f) => /mp4/.test(f.mime_type)).sort((a, b) => b.bitrate - a.bitrate)[0];
        const pick = mp4Pick || (!isIos ? formats.sort((a, b) => b.bitrate - a.bitrate)[0] : null);
        if (!pick) throw new Error('no audio format');
        const url = pick.url || await raceAbort(pick.decipher(y.session.player), rSig);
        if (rSig.aborted) throw abortErr();
        const fallbackUa = (ytMod && ytMod.Constants.CLIENTS[client] && ytMod.Constants.CLIENTS[client].USER_AGENT) || VOS_UA;
        const ua = getGvUa(url, fallbackUa);
        const size = Number(pick.content_length) || 0;
        const ok = await verifyDirectPlayable(url, ua, size, rSig);
        if (!ok) throw new Error(client + ' stream unplayable');
        resetYtBotBlocked();
        resetHlsBlocked();
        return { url, size, headers: { 'User-Agent': ua }, ext: /mp4/.test(pick.mime_type) ? 'm4a' : 'webm', artist: text(info.basic_info.author).replace(/\s*-\s*Topic$/i, ''), title: info.basic_info.title, duration: info.basic_info.duration };
      }, ytLink.signal);
      if (innerSig.aborted) throw abortErr();
      if (ytRace.value) {
        setCachedAudio(cacheKey, ytRace.value);
        diagLog('info', `resolved ${id} via innertube in ${Date.now() - started}ms`);
        return ytRace.value;
      }
      if (ytRace.errors.length) {
        lastErr = ytRace.errors.find((x) => !isAbortErr(x)) || lastErr;
        if (ytRace.errors.some(isYtBotError)) sawBotErr = true;
      }
    } catch (e) {
      if (isAbortErr(e) || innerSig.aborted) throw abortErr();
      if (isYtBotError(e)) sawBotErr = true;
      lastErr = lastErr || e;
    } finally {
      ytLink.cleanup();
    }
    if (sawBotErr) {
      noteYtBotBlocked();
      noteHlsBlocked();
    }
    diagLog('info', `failed ${id} in ${Date.now() - started}ms (${(lastErr && lastErr.message) || 'unknown'})`);
    throw lastErr || new Error('could not extract audio stream');
  });
}

const SC_CLIENT_ID_STORAGE_KEY = 'riff_sc_client_id_v1';
let scClientId = '7TU25ksePHAUljYcNwlDpH2HcSuW6ILQ';
let scClientIdTs = 0;
let scClientIdLoaded = false;
let scClientIdInflight = null;
function loadPersistedScId() {
  if (scClientIdLoaded) return;
  scClientIdLoaded = true;
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(SC_CLIENT_ID_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.id && parsed.ts && (Date.now() - Number(parsed.ts) < 24 * 60 * 60 * 1000)) {
          scClientId = String(parsed.id);
          scClientIdTs = Number(parsed.ts);
        }
      }
    }
  } catch (_) {}
}
async function scId(force) {
  loadPersistedScId();
  if (!force && scClientId && (scClientIdTs === 0 || Date.now() - scClientIdTs < 24 * 60 * 60 * 1000)) return scClientId;
  if (scClientIdInflight) return scClientIdInflight;
  scClientIdInflight = (async () => {
    try {
      const html = await (await netFetch('https://soundcloud.com/', {
        headers: { 'User-Agent': DESKTOP_UA },
        signal: AbortSignal.timeout(3500)
      })).text();
      const scripts = [...html.matchAll(/<script[^>]+src="(https:\/\/a-v2\.sndcdn\.com\/assets\/[^"]+\.js)"/g)].map((m) => m[1]);
      for (let i = scripts.length - 1; i >= Math.max(0, scripts.length - 8); i--) {
        try {
          const js = await (await netFetch(scripts[i], { signal: AbortSignal.timeout(3500) })).text();
          const m = js.match(/client_id\s*[:=]\s*["']([a-zA-Z0-9]{20,})["']/);
          if (m && m[1]) {
            scClientId = m[1];
            scClientIdTs = Date.now();
            try {
              if (typeof localStorage !== 'undefined') {
                localStorage.setItem(SC_CLIENT_ID_STORAGE_KEY, JSON.stringify({ id: scClientId, ts: scClientIdTs }));
              }
            } catch (_) {}
            return scClientId;
          }
        } catch (_) {}
      }
    } catch (_) {}
    if (scClientId) return scClientId;
    throw new Error('SoundCloud client id not found');
  })().finally(() => { scClientIdInflight = null; });
  return scClientIdInflight;
}

async function scApi(path, signal = undefined) {
  for (const force of [false, true]) {
    if (signal && signal.aborted) throw abortErr();
    const id = await raceAbort(scId(force), signal);
    const link = linkSignal(signal, 4000);
    let r;
    try {
      r = await netFetch(`https://api-v2.soundcloud.com${path}${path.includes('?') ? '&' : '?'}client_id=${id}`, {
        headers: { 'User-Agent': DESKTOP_UA },
        signal: link.signal,
      });
      if (r.status === 401 || r.status === 403) continue;
      if (!r.ok) throw new Error(`SoundCloud ${r.status}`);
      return await r.json();
    } catch (e) {
      if (isAbortErr(e) || (signal && signal.aborted)) throw abortErr();
      throw e;
    } finally {
      link.cleanup();
    }
  }
  throw new Error('SoundCloud refused the request');
}

function normalizeScUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return rawUrl;
  try {
    const dec = decodeURIComponent(rawUrl);
    const m = dec.match(/soundcloud:tracks:(\d+)/i);
    if (m && m[1]) return 'https://api.soundcloud.com/tracks/' + m[1];
  } catch (_) {}
  return rawUrl;
}

const scEntry = (t) => {
  const rawThumb = t.artwork_url || (t.user && t.user.avatar_url) || '';
  const thumb = rawThumb ? rawThumb.replace('-large', '-t500x500') : '';
  const scUploader = (t.user && (t.user.username || t.user.name)) || '';
  const scArtist = (t.publisher_metadata && t.publisher_metadata.artist) || scUploader;
  return {
    id: String(t.id),
    title: t.title,
    artist: scArtist,
    uploader: scUploader || scArtist,
    duration: Math.round((t.full_duration || t.duration || 0) / 1000),
    thumbnails: thumb ? [{ url: thumb }] : [],
    webpage_url: normalizeScUrl(t.permalink_url || (t.id ? `https://api.soundcloud.com/tracks/${t.id}` : '')),
    platform: 'soundcloud',
  };
};

const isPreview = (t) => !t || t.policy === 'SNIP' || t.policy === 'BLOCK' || t.snipped === true;
const isPlayable = (t) => !isPreview(t) && scCandidates((t.media && t.media.transcodings) || []).length > 0;

async function soundcloudSearch(query, limit) {
  const r = await scApi(`/search/tracks?q=${encodeURIComponent(query)}&limit=${Math.min(50, limit * 3)}`);
  return (r.collection || [])
    .filter((t) => t && t.kind === 'track' && (t.duration || t.full_duration || 0) >= 25000 && isPlayable(t))
    .slice(0, limit)
    .map((t) => ({ ...scEntry(t), playable: true }));
}

async function scCanonicalUrl(pageUrl) {
  const norm = normalizeScUrl(String(pageUrl || '').trim());
  let u;
  try { u = new URL(norm); } catch (_) { return norm; }
  if (u.hostname === 'on.soundcloud.com' || u.hostname === 'soundcloud.app.goo.gl') {
    const r = await netFetch(u.href, { headers: { 'User-Agent': DESKTOP_UA } });
    let target = r.url && !/^https?:\/\/(?:on\.soundcloud\.com|soundcloud\.app\.goo\.gl)/.test(r.url) ? r.url : '';
    if (!target) {
      const html = await r.text().catch(() => '');
      target = (html.match(/<link[^>]+rel="canonical"[^>]+href="([^"]+)"/) || html.match(/property="og:url"[^>]+content="([^"]+)"/) || [])[1] || '';
    }
    if (!target) throw new Error('SoundCloud short link could not be opened');
    u = new URL(target);
  }
  if (/^api(?:-v2)?\.soundcloud\.com$/i.test(u.hostname)) {
    return `${u.origin}${u.pathname.replace(/\/+$/, '')}`;
  }
  if (/(^|\.)soundcloud\.com$/.test(u.hostname)) u.hostname = 'soundcloud.com';
  return `https://soundcloud.com${u.pathname.replace(/\/+$/, '')}`;
}

function scCandidates(list) {
  const mime = (x) => String((x.format && x.format.mime_type) || '').toLowerCase();
  const proto = (x) => String((x.format && x.format.protocol) || '').toLowerCase();
  const preset = (x) => String(x.preset || '').toLowerCase();
  const kind = (x) => {
    const p = proto(x);
    const m = mime(x);
    const pr = preset(x);
    if (pr === 'abr_sq' || /audio\/mpegurl/.test(m)) return null;
    if (/encrypted|cbc|ctr|drm|fairplay/i.test(p) || /encrypted|cbc|ctr|drm|fairplay/i.test(m)) return null;
    if (p === 'progressive') return { rank: 0, ext: 'mp3' };
    if (p !== 'hls') return null;
    if (/audio\/mpeg(?!url)/.test(m)) return { rank: 1, kind: 'hls', container: 'mp3', ext: 'mp3' };
    if (/audio\/mp4|mp4a|aac/.test(m)) return { rank: 2, kind: 'hls', container: 'fmp4', ext: 'm4a' };
    return null;
  };
  return list
    .filter((x) => x && x.url && x.snipped !== true)
    .map((x) => ({ tc: x, ...kind(x) }))
    .filter((c) => c.rank !== undefined)
    .sort((a, b) => a.rank - b.rank);
}

async function soundcloudAudio(pageUrl, signal = undefined) {
  if (signal && signal.aborted) throw abortErr();
  const norm = normalizeScUrl(String(pageUrl || '').trim());
  const cacheKey = `sc:${norm}`;
  const cached = getCachedAudio(cacheKey);
  if (cached) return cached;
  return dedupeAudio(cacheKey, signal, async (innerSig) => {
    const started = Date.now();
    const nativeRes = await nativeIosResolve(norm);
    if (innerSig.aborted) throw abortErr();
    if (nativeRes) {
      setCachedAudio(cacheKey, nativeRes);
      diagLog('info', `resolved sc via ios-native in ${Date.now() - started}ms`);
      return nativeRes;
    }
    const apiIdMatch = norm.match(/(?:^https?:\/\/api(?:-v2)?\.soundcloud\.com\/tracks\/|^)(\d{6,})(?:[/?#]|$)/i);
    const t = apiIdMatch && apiIdMatch[1]
      ? await scApi(`/tracks/${apiIdMatch[1]}`, innerSig)
      : await scApi(`/resolve?url=${encodeURIComponent(await scCanonicalUrl(norm))}`, innerSig);
    if (innerSig.aborted) throw abortErr();
    if (isPreview(t)) throw new Error('SoundCloud only has a 30-second preview of this song');
    const list = (t.media && t.media.transcodings) || [];
    if (!list.length) throw new Error('no SoundCloud stream');
    const candidates = scCandidates(list);
    if (!candidates.length) throw new Error('SoundCloud only offers this song encrypted (DRM), it can\'t be played here');
    const info = {
      artist: (t.user && (t.user.username || t.user.name)) || (t.publisher_metadata && t.publisher_metadata.artist) || '',
      title: t.title,
      duration: Math.round((t.full_duration || t.duration || 0) / 1000),
    };
    let lastErr = null;
    for (const c of candidates) {
      if (innerSig.aborted) throw abortErr();
      try {
        const rawTcPath = c.tc.url.replace(/^https:\/\/api-v2\.soundcloud\.com/i, '');
        const tcPath = t.track_authorization
          ? `${rawTcPath}${rawTcPath.includes('?') ? '&' : '?'}track_authorization=${encodeURIComponent(t.track_authorization)}`
          : rawTcPath;
        const { url } = await scApi(tcPath, innerSig);
        if (!url || url.includes('/preview/') || url.includes('cf-preview-media') || /cbc-encrypted/i.test(url)) throw new Error('no SoundCloud stream URL');
        const headers = { 'User-Agent': DESKTOP_UA };
        if (c.kind === 'hls') {
          const m3uLink = linkSignal(innerSig, 3500);
          try {
            const m3uRes = await netFetch(url, { headers, signal: m3uLink.signal });
            if (!m3uRes.ok) throw new Error(`SoundCloud HLS ${m3uRes.status}`);
            const m3uTxt = await m3uRes.text();
            if (!m3uTxt || !m3uTxt.includes('#EXTM3U')) throw new Error('SoundCloud HLS invalid playlist');
            const out = { kind: 'hls', container: c.container, url, headers, ext: c.ext, ...info };
            setCachedAudio(cacheKey, out);
            diagLog('info', `resolved sc-hls in ${Date.now() - started}ms`);
            return out;
          } finally {
            m3uLink.cleanup();
          }
        }
        const ok = await verifyDirectPlayable(url, DESKTOP_UA, 0, innerSig);
        if (!ok) throw new Error('SoundCloud stream unplayable');
        const out = { url, headers, ext: c.ext, ...info };
        setCachedAudio(cacheKey, out);
        diagLog('info', `resolved sc-direct in ${Date.now() - started}ms`);
        return out;
      } catch (e) {
        if (isAbortErr(e) || innerSig.aborted) throw abortErr();
        lastErr = e;
      }
    }
    throw lastErr || new Error('no SoundCloud stream');
  });
}

async function resolveAudio(target, signal = undefined) {
  if (signal && signal.aborted) throw abortErr();
  const s = normalizeScUrl(String(target || ''));
  let m = s.match(/^(yt|sc)search\d*:(.*)$/);
  if (m) {
    const cleanQ = normalizeSearchQuery(m[2]) || m[2];
    let hit = null;
    if (m[1] === 'sc') {
      hit = (await soundcloudSearch(cleanQ, 1))[0];
    } else {
      hit = (await ytMusicSearch(cleanQ, 1).catch(() => []))[0]
        || (await soundcloudSearch(cleanQ, 1).catch(() => []))[0]
        || (await youtubeSearch(cleanQ, 1))[0];
    }
    if (!hit) throw new Error('no search results');
    return resolveAudio(hit.webpage_url, signal);
  }
  if (/soundcloud\.com/i.test(s) || /^\d{6,}$/.test(s)) return soundcloudAudio(s, signal);
  const id = ytId(s);
  if (id) return youtubeAudio(id, { signal });
  throw new Error(`unsupported target ${s}`);
}

async function youtubePlaylist(listId, limit) {
  const y = await yt();
  let page = await y.getPlaylist(listId);
  const title = text(page.info && page.info.title) || 'Playlist';
  const entries = [];
  const take = (p) => (p.videos || p.items || []).forEach((v) => {
    if (entries.length >= limit) return;
    if (v.type === 'LockupView') {
      if (v.content_type && v.content_type !== 'VIDEO') return;
      const md = v.metadata || {};
      const rows = (md.metadata && md.metadata.metadata_rows) || [];
      const channel = rows[0] && rows[0].metadata_parts && rows[0].metadata_parts[0] ? text(rows[0].metadata_parts[0].text) : '';
      const badge = ((v.content_image && v.content_image.overlays) || []).flatMap((o) => o.badges || [])[0];
      if (!v.content_id) return;
      entries.push({
        id: v.content_id, title: text(md.title), uploader: channel, channel,
        duration: parseDur(badge && badge.text), thumbnails: thumbs(v.content_image && v.content_image.image), webpage_url: `https://www.youtube.com/watch?v=${v.content_id}`,
      });
      return;
    }
    if (!v.id) return;
    entries.push({
      id: v.id, title: text(v.title), uploader: text(v.author && v.author.name), channel: text(v.author && v.author.name),
      duration: (v.duration && v.duration.seconds) || 0, thumbnails: thumbs(v.thumbnails), webpage_url: `https://www.youtube.com/watch?v=${v.id}`,
    });
  });
  take(page);
  while (entries.length < limit && page.has_continuation) {
    page = await page.getContinuation();
    take(page);
  }
  return { title, entries };
}

async function soundcloudPlaylist(pageUrl, limit) {
  const set = await scApi(`/resolve?url=${encodeURIComponent(await scCanonicalUrl(pageUrl))}`);
  if (set.kind === 'track') return { title: set.title, entries: [scEntry(set)] };
  const tracks = (set.tracks || []).slice(0, limit);
  const missing = tracks.filter((t) => !t.title).map((t) => t.id);
  const full = new Map(tracks.filter((t) => t.title).map((t) => [t.id, t]));
  for (let i = 0; i < missing.length; i += 50) {
    const batch = await scApi(`/tracks?ids=${missing.slice(i, i + 50).join(',')}`).catch(() => []);
    (batch || []).forEach((t) => full.set(t.id, t));
  }
  return { title: set.title || 'SoundCloud playlist', entries: tracks.map((t) => full.get(t.id)).filter(Boolean).map(scEntry) };
}

async function playlist(pageUrl, limit = 500) {
  const s = String(pageUrl);
  if (/soundcloud\.com/.test(s)) return soundcloudPlaylist(s, limit);
  const list = (s.match(/[?&]list=([\w-]+)/) || [])[1];
  if (list) return youtubePlaylist(list, limit);
  const id = ytId(s);
  if (id) {
    const a = await youtubeAudio(id);
    return { title: a.title, entries: [{ id, title: a.title, uploader: a.artist, duration: a.duration, thumbnails: [], webpage_url: `https://www.youtube.com/watch?v=${id}` }] };
  }
  throw new Error(`unsupported link ${s}`);
}

function warmSession() {
  return Promise.all([
    getYtSessionData(false).catch(() => null),
    scId(false).catch(() => null),
  ]).then((r) => r[0]);
}

module.exports = { youtubeSearch, ytMusicSearch, soundcloudSearch, youtubeAudio, youtubeHlsAudio, soundcloudAudio, resolveAudio, playlist, scCandidates, scCanonicalUrl, isPlayable, ytId, isYtBotBlocked, noteYtBotBlocked, resetYtBotBlocked, isHlsBlocked, noteHlsBlocked, resetHlsBlocked, isOpusBlocked, noteOpusBlocked, resetOpusBlocked, resetNetworkCooldowns, invalidateAudioCache, isYtBotError, warmSession };
