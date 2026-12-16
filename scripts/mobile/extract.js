const DESKTOP_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const VOS_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_7_3) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
const IOS_UA = 'com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)';
const ANDROID_VR_UA = 'com.google.android.apps.youtube.vr.oculus/1.61.48 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip';
const TV_UA = 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.5) AppleWebKit/537.36 (KHTML, like Gecko) 85.0.4183.93/6.5 TV Safari/537.36';
const YTM_CLIENT_VERSION = '1.20250101.01.00';
const YTM_SONGS_PARAMS = 'EgWKAQIIAWoMEA4QChADEAQQCRAF';
const SYNTHETIC_ID_RE = /^(cand_|dz_|it_|sp_|ym_|alb_|local_|track_|dz-|it-|sp-|sc_|sc-|gn_|lfm_|mb_|ia_|tt_|vk_|trk_|riff-|spotify:)/i;

const netFetch = (...a) => (globalThis.__riffFetch || globalThis.fetch)(...a);

let ytMod = null;
let ytPromise = null;
function yt() {
  if (!ytPromise) {
    ytPromise = Promise.resolve().then(() => {
      ytMod = require('youtubei.js/web');
      ytMod.Platform.shim.eval = async (data, env) => {
        const props = [];
        if (env.n) props.push(`n: exportedVars.nFunction(${JSON.stringify(env.n)})`);
        if (env.sig) props.push(`sig: exportedVars.sigFunction(${JSON.stringify(env.sig)})`);
        return new Function(`${data.output}\nreturn { ${props.join(', ')} }`)();
      };
      return ytMod.Innertube.create({ generate_session_locally: true, fetch: (...a) => netFetch(...a) });
    }).catch((e) => {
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

let visitorId = null;
let visitorAt = 0;
let visitorInflight = null;
const VISITOR_REFRESH_MS = 25 * 60 * 1000;
const visitorIsFresh = () => !!visitorId && Date.now() - visitorAt < VISITOR_REFRESH_MS;

const timeoutSig = (ms) => (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(ms) : undefined);

async function getVisitorId(force) {
  if (visitorId && !force && visitorIsFresh()) return visitorId;
  if (visitorInflight) return visitorInflight;
  visitorInflight = (async () => {
    const urls = [
      'https://www.youtube.com/watch?bpctr=9999999999&has_verified=1&v=dQw4w9WgXcQ',
      'https://www.youtube.com/',
    ];
    for (const u of urls) {
      try {
        const r = await netFetch(u, {
          headers: { 'User-Agent': DESKTOP_UA, 'Accept-Language': 'en-US,en;q=0.9' },
          signal: timeoutSig(4000)
        });
        if (!r.ok) continue;
        const html = await r.text();
        const m = html.match(/"visitorData"\s*:\s*"([^"]{80,})"/) || html.match(/"VISITOR_DATA"\s*:\s*"([^"]+)"/);
        if (m && m[1]) {
          visitorId = m[1];
          visitorAt = Date.now();
          return visitorId;
        }
      } catch (_) {}
    }
    return visitorId;
  })().finally(() => { visitorInflight = null; });
  return visitorInflight;
}

async function verifyDirectPlayable(streamUrl, ua) {
  if (!streamUrl || typeof streamUrl !== 'string') return false;
  if (streamUrl.includes('.m3u8')) return true;
  try {
    const parsed = new URL(streamUrl);
    const isGv = (parsed.hostname || '').toLowerCase().endsWith('googlevideo.com');
    const cParam = (parsed.searchParams.get('c') || '').toUpperCase();
    if (isGv && cParam === 'IOS') return false;
    const r = await netFetch(streamUrl, {
      method: 'GET',
      headers: { Range: 'bytes=0-1023', 'User-Agent': ua || VOS_UA, Accept: '*/*' },
      signal: timeoutSig(2200)
    });
    return r.status === 200 || r.status === 206;
  } catch (_) {
    return false;
  }
}

async function youtubeHlsAudio(id) {
  for (const force of [false, true]) {
    const visitor = await getVisitorId(force);
    const body = {
      context: { client: { clientName: 'VISIONOS', clientVersion: '1.02', deviceMake: 'Apple', deviceModel: 'RealityDevice17,1', userAgent: VOS_UA, osName: 'visionOS', osVersion: '26.5.23O471', hl: 'en', gl: 'US', timeZone: 'UTC', utcOffsetMinutes: 0, visitorData: visitor || undefined } },
      videoId: id, contentCheckOk: true, racyCheckOk: true,
    };
    const headers = {
      'User-Agent': VOS_UA,
      'Content-Type': 'application/json',
      'X-YouTube-Client-Name': '101',
      'X-YouTube-Client-Version': '1.02',
      'X-Goog-Api-Format-Version': '2',
      Origin: 'https://www.youtube.com',
    };
    if (visitor) headers['X-Goog-Visitor-Id'] = visitor;
    const j = await (await netFetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: timeoutSig(4000)
    })).json();
    const master = j.streamingData && j.streamingData.hlsManifestUrl;
    if (!master) {
      if (j.playabilityStatus && j.playabilityStatus.status === 'LOGIN_REQUIRED' && !force && !visitorIsFresh()) continue;
      throw new Error((j.playabilityStatus && j.playabilityStatus.reason) || 'no HLS stream');
    }
    const m3u = await (await netFetch(master, { headers: { 'User-Agent': VOS_UA }, signal: timeoutSig(4000) })).text();
    const pick = (itag) => (m3u.match(new RegExp(`#EXT-X-MEDIA:[^\\n]*URI="([^"]+/itag/${itag}/[^"]*)"`)) || [])[1];
    const playlist = pick(234) || pick(233);
    if (!playlist) throw new Error('no audio rendition');
    const d = j.videoDetails || {};
    const f251 = ((j.streamingData && j.streamingData.adaptiveFormats) || []).find((f) => f.itag === 251 && f.url && !f.signatureCipher && !f.cipher && Number(f.contentLength) > 0);
    const opus = f251 ? { url: f251.url, size: Number(f251.contentLength) } : null;
    return { kind: 'hls', url: playlist, headers: { 'User-Agent': VOS_UA }, ext: 'aac', opus, artist: stripTopic(d.author), title: d.title, duration: Number(d.lengthSeconds) || 0 };
  }
  throw new Error('YouTube refused the request');
}

async function rawYoutubeDirectAudio(id) {
  let vd = await getVisitorId(false);
  const visClient = { clientName: 'VISIONOS', clientVersion: '1.02', deviceMake: 'Apple', deviceModel: 'RealityDevice17,1', osName: 'visionOS', osVersion: '26.5.23O471', ua: VOS_UA, nameId: '101' };
  const vrClient = { clientName: 'ANDROID_VR', clientVersion: '1.61.48', deviceMake: 'Oculus', deviceModel: 'Quest 3', osName: 'Android', osVersion: '12L', androidSdkVersion: 32, ua: ANDROID_VR_UA, nameId: '28' };
  const tvClient = { clientName: 'TVHTML5_SIMPLY_EMBEDDED_PLAYER', clientVersion: '2.0', ua: TV_UA, nameId: '85', embedded: true };
  let ageGate = false;

  const queryClient = async (c, curVd) => {
    const clientPayload = {
      clientName: c.clientName,
      clientVersion: c.clientVersion,
      userAgent: c.ua,
      hl: 'en',
      gl: 'US',
    };
    if (curVd) clientPayload.visitorData = curVd;
    if (c.deviceMake) clientPayload.deviceMake = c.deviceMake;
    if (c.deviceModel) clientPayload.deviceModel = c.deviceModel;
    if (c.androidSdkVersion) clientPayload.androidSdkVersion = c.androidSdkVersion;
    if (c.osName) clientPayload.osName = c.osName;
    if (c.osVersion) clientPayload.osVersion = c.osVersion;

    const ctx = { client: clientPayload };
    if (c.embedded) ctx.thirdParty = { embedUrl: 'https://www.youtube.com/' };

    const headers = {
      'User-Agent': c.ua,
      'Content-Type': 'application/json',
      'X-YouTube-Client-Name': c.nameId,
      'X-YouTube-Client-Version': c.clientVersion,
      'X-Goog-Api-Format-Version': '2',
    };
    if (curVd) headers['X-Goog-Visitor-Id'] = curVd;

    const r = await netFetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
      method: 'POST',
      headers,
      body: JSON.stringify({ context: ctx, videoId: id, contentCheckOk: true, racyCheckOk: true }),
      signal: timeoutSig(3500)
    });
    if (!r.ok) throw new Error('status ' + r.status);
    const j = await r.json();
    if (j.playabilityStatus && j.playabilityStatus.status !== 'OK') {
      throw new Error('playability: ' + (j.playabilityStatus.status || 'UNPLAYABLE') + ' ' + (j.playabilityStatus.reason || ''));
    }
    const adaptive = (j.streamingData && j.streamingData.adaptiveFormats) || [];
    const muxed = (j.streamingData && j.streamingData.formats) || [];
    const formats = [...adaptive, ...muxed].filter((f) => f && f.url && !f.signatureCipher && !f.cipher && typeof f.mimeType === 'string' && f.mimeType.startsWith('audio/'));
    const isIos = typeof window !== 'undefined' && window.Capacitor && typeof window.Capacitor.getPlatform === 'function' && window.Capacitor.getPlatform() === 'ios';
    let pick = formats.filter((f) => /mp4|m4a/i.test(f.mimeType)).sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0))[0];
    if (!pick && !isIos) {
      pick = formats.filter((f) => /webm|opus/i.test(f.mimeType)).sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0))[0]
        || formats.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0))[0];
    }
    if (!pick) {
      pick = muxed.find((f) => f && f.itag === 18 && f.url && !f.signatureCipher && !f.cipher) || null;
    }
    if (!pick) throw new Error('no audio formats');
    const ok = await verifyDirectPlayable(pick.url, c.ua);
    if (!ok) throw new Error(c.clientName + ' 403');
    const d = j.videoDetails || {};
    return {
      url: pick.url,
      size: Number(pick.contentLength) || 0,
      headers: { 'User-Agent': c.ua },
      ext: /webm|opus/i.test(pick.mimeType || '') ? 'webm' : 'm4a',
      artist: stripTopic(d.author),
      title: d.title,
      duration: Number(d.lengthSeconds) || 0,
    };
  };

  try {
    const res = await queryClient(visClient, vd);
    if (res) return res;
  } catch (e) {
    const msg = String((e && e.message) || '');
    if (/age/i.test(msg)) {
      ageGate = true;
    } else if (/not a bot|LOGIN_REQUIRED/i.test(msg)) {
      vd = await getVisitorId(true);
      try {
        const retryRes = await queryClient(visClient, vd);
        if (retryRes) return retryRes;
      } catch (_) {}
    }
  }

  for (const c of (ageGate ? [tvClient, vrClient] : [vrClient, tvClient])) {
    try {
      const res = await queryClient(c, vd);
      if (res) return res;
    } catch (_) {}
  }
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

async function youtubeAudio(id) {
  const isIos = typeof window !== 'undefined' && window.Capacitor && typeof window.Capacitor.getPlatform === 'function' && window.Capacitor.getPlatform() === 'ios';
  const nativeRes = await nativeIosResolve(`https://www.youtube.com/watch?v=${id}`);
  if (nativeRes) return nativeRes;
  if (isIos) {
    const directIos = await rawYoutubeDirectAudio(id);
    if (directIos) return directIos;
  }
  try { return await youtubeHlsAudio(id); } catch (e) { console.warn('[riff-mobile] HLS route failed, trying direct', e.message); }
  if (!isIos) {
    const direct = await rawYoutubeDirectAudio(id);
    if (direct) return direct;
  }
  const y = await yt();
  let lastErr = null;
  for (const client of ['IOS', 'MWEB', 'TV']) {
    try {
      const info = await y.getBasicInfo(id, { client });
      const formats = (info.streaming_data && info.streaming_data.adaptive_formats || []).filter((f) => f.has_audio && !f.has_video);
      const mp4Pick = formats.filter((f) => /mp4/.test(f.mime_type)).sort((a, b) => b.bitrate - a.bitrate)[0];
      const pick = mp4Pick || (!isIos ? formats.sort((a, b) => b.bitrate - a.bitrate)[0] : null);
      if (!pick) throw new Error('no audio format');
      const url = pick.url || await pick.decipher(y.session.player);
      const ua = (ytMod && ytMod.Constants.CLIENTS[client] && ytMod.Constants.CLIENTS[client].USER_AGENT) || 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
      return { url, size: Number(pick.content_length) || 0, headers: { 'User-Agent': ua }, ext: /mp4/.test(pick.mime_type) ? 'm4a' : 'webm', artist: text(info.basic_info.author).replace(/\s*-\s*Topic$/i, ''), title: info.basic_info.title, duration: info.basic_info.duration };
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('could not extract audio stream');
}

let scClientId = '7TU25ksePHAUljYcNwlDpH2HcSuW6ILQ';
let scClientIdTs = 0;
let scClientIdInflight = null;
async function scId(force) {
  if (!force && scClientId && scClientIdTs > 0 && (Date.now() - scClientIdTs < 30 * 60 * 1000)) return scClientId;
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

async function scApi(path) {
  for (const force of [false, true]) {
    const id = await scId(force);
    const r = await netFetch(`https://api-v2.soundcloud.com${path}${path.includes('?') ? '&' : '?'}client_id=${id}`, {
      headers: { 'User-Agent': DESKTOP_UA },
      signal: AbortSignal.timeout(4000)
    });
    if (r.status === 401 || r.status === 403) continue;
    if (!r.ok) throw new Error(`SoundCloud ${r.status}`);
    return r.json();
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
  const kind = (x) => {
    const p = proto(x);
    const m = mime(x);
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

async function soundcloudAudio(pageUrl) {
  const norm = normalizeScUrl(String(pageUrl || '').trim());
  const nativeRes = await nativeIosResolve(norm);
  if (nativeRes) return nativeRes;
  const apiIdMatch = norm.match(/(?:^https?:\/\/api(?:-v2)?\.soundcloud\.com\/tracks\/|^)(\d{6,})(?:[/?#]|$)/i);
  const t = apiIdMatch && apiIdMatch[1]
    ? await scApi(`/tracks/${apiIdMatch[1]}`)
    : await scApi(`/resolve?url=${encodeURIComponent(await scCanonicalUrl(norm))}`);
  if (isPreview(t)) throw new Error('SoundCloud only has a 30-second preview of this song');
  const list = (t.media && t.media.transcodings) || [];
  if (!list.length) throw new Error('no SoundCloud stream');
  const candidates = scCandidates(list);
  if (!candidates.length) throw new Error('SoundCloud only offers this song encrypted (DRM), it can\'t be played here');
  const auth = t.track_authorization ? `?track_authorization=${encodeURIComponent(t.track_authorization)}` : '';
  const info = {
    artist: (t.user && (t.user.username || t.user.name)) || (t.publisher_metadata && t.publisher_metadata.artist) || '',
    title: t.title,
    duration: Math.round((t.full_duration || t.duration || 0) / 1000),
  };
  let lastErr = null;
  for (const c of candidates) {
    try {
      const { url } = await scApi(c.tc.url.replace('https://api-v2.soundcloud.com', '') + auth);
      if (!url || url.includes('/preview/') || url.includes('cf-preview-media') || /cbc-encrypted/i.test(url)) throw new Error('no SoundCloud stream URL');
      const headers = { 'User-Agent': DESKTOP_UA };
      return c.kind === 'hls' ? { kind: 'hls', container: c.container, url, headers, ext: c.ext, ...info } : { url, headers, ext: c.ext, ...info };
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('no SoundCloud stream');
}

async function resolveAudio(target) {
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
    return resolveAudio(hit.webpage_url);
  }
  if (/soundcloud\.com/i.test(s) || /^\d{6,}$/.test(s)) return soundcloudAudio(s);
  const id = ytId(s);
  if (id) return youtubeAudio(id);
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

module.exports = { youtubeSearch, ytMusicSearch, soundcloudSearch, youtubeAudio, youtubeHlsAudio, soundcloudAudio, resolveAudio, playlist, scCandidates, scCanonicalUrl, isPlayable, ytId };
