const DESKTOP_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const VOS_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_7_3) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
const IOS_UA = 'com.google.ios.youtube/19.29.1 (iPhone16,2; U; CPU iOS 17_5_1 like Mac OS X;)';
const ANDROID_VR_UA = 'com.google.android.apps.youtube.vr.oculus/1.57.29 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip';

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

const ytId = (u) => {
  const m = String(u).match(/(?:v=|youtu\.be\/|\/shorts\/|^)([\w-]{11})(?:[&?#]|$)/);
  return m ? m[1] : null;
};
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

async function rawYoutubeSearch(query, limit) {
  const r = await netFetch('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
    method: 'POST',
    headers: { 'User-Agent': DESKTOP_UA, 'Content-Type': 'application/json', Origin: 'https://www.youtube.com' },
    body: JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion: '2.20240726.00.00', hl: 'en', gl: 'US' } }, query, params: 'EgIQAQ%3D%3D' }),
  });
  const j = await r.json();
  const out = [];
  const seen = new Set();
  walkObjects(j, (o) => {
    const v = o && o.videoRenderer;
    if (!v || !v.videoId || seen.has(v.videoId)) return;
    seen.add(v.videoId);
    const author = text(v.ownerText || v.longBylineText || v.shortBylineText);
    const browse = v.ownerText && v.ownerText.runs && v.ownerText.runs[0] && v.ownerText.runs[0].navigationEndpoint && v.ownerText.runs[0].navigationEndpoint.browseEndpoint;
    out.push({
      id: v.videoId,
      title: text(v.title),
      uploader: author,
      channel: author,
      channel_id: (browse && browse.browseId) || undefined,
      duration: parseDur(text(v.lengthText)),
      thumbnails: thumbs(v.thumbnail && v.thumbnail.thumbnails),
      webpage_url: `https://www.youtube.com/watch?v=${v.videoId}`,
    });
  });
  return out.slice(0, limit);
}

async function rawYtMusicSearch(query, limit) {
  const r = await netFetch('https://music.youtube.com/youtubei/v1/search?prettyPrint=false', {
    method: 'POST',
    headers: { 'User-Agent': DESKTOP_UA, 'Content-Type': 'application/json', Origin: 'https://music.youtube.com', 'X-YouTube-Client-Name': '67', 'X-YouTube-Client-Version': '1.20240724.01.00' },
    body: JSON.stringify({ context: { client: { clientName: 'WEB_REMIX', clientVersion: '1.20240724.01.00', hl: 'en', gl: 'US' } }, query, params: 'EgWKAQIIAWoMEAMQBBAJEAoQBRAV' }),
  });
  const j = await r.json();
  const out = [];
  const seen = new Set();
  walkObjects(j, (o) => {
    const item = o && o.musicResponsiveListItemRenderer;
    if (!item) return;
    const vid = (item.playlistItemData && item.playlistItemData.videoId)
      || (item.overlay && item.overlay.musicItemThumbnailOverlayRenderer && item.overlay.musicItemThumbnailOverlayRenderer.content && item.overlay.musicItemThumbnailOverlayRenderer.content.musicPlayButtonRenderer && item.overlay.musicItemThumbnailOverlayRenderer.content.musicPlayButtonRenderer.playNavigationEndpoint && item.overlay.musicItemThumbnailOverlayRenderer.content.musicPlayButtonRenderer.playNavigationEndpoint.watchEndpoint && item.overlay.musicItemThumbnailOverlayRenderer.content.musicPlayButtonRenderer.playNavigationEndpoint.watchEndpoint.videoId);
    if (!vid || seen.has(vid)) return;
    seen.add(vid);
    const cols = item.flexColumns || [];
    const colText = (idx) => text(cols[idx] && cols[idx].musicResponsiveListItemFlexColumnRenderer && cols[idx].musicResponsiveListItemFlexColumnRenderer.text);
    const secRuns = (cols[1] && cols[1].musicResponsiveListItemFlexColumnRenderer && cols[1].musicResponsiveListItemFlexColumnRenderer.text && cols[1].musicResponsiveListItemFlexColumnRenderer.text.runs) || [];
    const durRun = [...secRuns].reverse().find((x) => /^\d+:\d{2}(:\d{2})?$/.test(String(x.text || '').trim()));
    const artistRuns = secRuns.filter((x) => x.navigationEndpoint || (x.text && !/^\s*[•·]\s*$/.test(x.text) && !/^\d+:\d{2}/.test(x.text)));
    const artists = artistRuns.slice(0, 1).map((x) => x.text).filter(Boolean);
    const chId = (secRuns[0] && secRuns[0].navigationEndpoint && secRuns[0].navigationEndpoint.browseEndpoint && secRuns[0].navigationEndpoint.browseEndpoint.browseId) || undefined;
    out.push({
      id: vid,
      title: colText(0),
      artists: artists.length ? artists : [colText(1).split('•')[0].trim()].filter(Boolean),
      channel_id: chId,
      duration: durRun ? parseDur(durRun.text.trim()) : 0,
      thumbnails: thumbs(item.thumbnail && item.thumbnail.musicThumbnailRenderer && item.thumbnail.musicThumbnailRenderer.thumbnail && item.thumbnail.musicThumbnailRenderer.thumbnail.thumbnails),
      webpage_url: `https://www.youtube.com/watch?v=${vid}`,
    });
  });
  return out.slice(0, limit);
}

async function youtubeSearch(query, limit) {
  try {
    const r = await (await yt()).search(query, { type: 'video' });
    const list = (r.videos || []).filter((v) => v.id).slice(0, limit).map((v) => ({
      id: v.id,
      title: text(v.title),
      uploader: text(v.author && v.author.name),
      channel: text(v.author && v.author.name),
      channel_id: v.author && v.author.id,
      duration: (v.duration && v.duration.seconds) || 0,
      thumbnails: thumbs(v.thumbnails),
      webpage_url: `https://www.youtube.com/watch?v=${v.id}`,
    }));
    if (list.length) return list;
  } catch (_) {}
  return rawYoutubeSearch(query, limit);
}

async function ytMusicSearch(query, limit) {
  try {
    const r = await (await yt()).music.search(query, { type: 'song' });
    const items = (r.contents || []).flatMap((c) => c.contents || []).filter((x) => x.id);
    const list = items.slice(0, limit).map((s) => ({
      id: s.id,
      title: text(s.title || s.name),
      artists: (s.artists || []).map((a) => a.name).filter(Boolean),
      channel_id: (s.artists || []).map((a) => a.channel_id).find(Boolean),
      duration: (s.duration && s.duration.seconds) || 0,
      thumbnails: thumbs(s.thumbnails || (s.thumbnail && s.thumbnail.contents)),
      webpage_url: `https://www.youtube.com/watch?v=${s.id}`,
    }));
    if (list.length) return list;
  } catch (_) {}
  return rawYtMusicSearch(query, limit);
}

let visitorId = null;
let visitorAt = 0;
const VISITOR_REFRESH_MS = 10 * 60 * 1000;
const visitorIsFresh = () => !!visitorId && Date.now() - visitorAt < VISITOR_REFRESH_MS;

async function getVisitorId(force) {
  if (visitorId && (!force || visitorIsFresh())) return visitorId;
  const html = await (await netFetch('https://www.youtube.com/', { headers: { 'User-Agent': VOS_UA, 'Accept-Language': 'en-US' } })).text();
  visitorId = (html.match(/"VISITOR_DATA":"([^"]+)"/) || [])[1] || null;
  visitorAt = Date.now();
  return visitorId;
}

async function youtubeHlsAudio(id) {
  for (const force of [false, true]) {
    const visitor = await getVisitorId(force);
    const body = {
      context: { client: { clientName: 'VISIONOS', clientVersion: '1.02', deviceMake: 'Apple', deviceModel: 'RealityDevice17,1', userAgent: VOS_UA, osName: 'visionOS', osVersion: '26.5.23O471', hl: 'en', timeZone: 'UTC', utcOffsetMinutes: 0, visitorData: visitor || undefined } },
      videoId: id, contentCheckOk: true, racyCheckOk: true,
    };
    const headers = { 'User-Agent': VOS_UA, 'Content-Type': 'application/json', 'X-Youtube-Client-Name': '101', 'X-Youtube-Client-Version': '1.02', Origin: 'https://www.youtube.com' };
    if (visitor) headers['X-Goog-Visitor-Id'] = visitor;
    const j = await (await netFetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', { method: 'POST', headers, body: JSON.stringify(body) })).json();
    const master = j.streamingData && j.streamingData.hlsManifestUrl;
    if (!master) {
      if (j.playabilityStatus && j.playabilityStatus.status === 'LOGIN_REQUIRED' && !force && !visitorIsFresh()) continue;
      throw new Error((j.playabilityStatus && j.playabilityStatus.reason) || 'no HLS stream');
    }
    const m3u = await (await netFetch(master, { headers: { 'User-Agent': VOS_UA } })).text();
    const pick = (itag) => (m3u.match(new RegExp(`#EXT-X-MEDIA:[^\\n]*URI="([^"]+/itag/${itag}/[^"]*)"`)) || [])[1];
    const playlist = pick(234) || pick(233);
    if (!playlist) throw new Error('no audio rendition');
    const d = j.videoDetails || {};
    const f251 = ((j.streamingData && j.streamingData.adaptiveFormats) || []).find((f) => f.itag === 251 && f.url && Number(f.contentLength) > 0);
    const opus = f251 ? { url: f251.url, size: Number(f251.contentLength) } : null;
    return { kind: 'hls', url: playlist, headers: { 'User-Agent': VOS_UA }, ext: 'aac', opus, artist: (d.author || '').replace(/\s*-\s*Topic$/i, ''), title: d.title, duration: Number(d.lengthSeconds) || 0 };
  }
  throw new Error('YouTube refused the request');
}

async function rawYoutubeDirectAudio(id) {
  const clients = [
    { clientName: 'IOS', clientVersion: '19.29.1', deviceMake: 'Apple', deviceModel: 'iPhone16,2', osName: 'iPhone', osVersion: '17.5.1.21F90', ua: IOS_UA, nameId: '5' },
    { clientName: 'ANDROID_VR', clientVersion: '1.57.29', deviceMake: 'Oculus', deviceModel: 'Quest 3', osName: 'Android', osVersion: '12L', androidSdkVersion: 32, ua: ANDROID_VR_UA, nameId: '28' },
  ];
  for (const c of clients) {
    try {
      const r = await netFetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
        method: 'POST',
        headers: { 'User-Agent': c.ua, 'Content-Type': 'application/json', 'X-Youtube-Client-Name': c.nameId, 'X-Youtube-Client-Version': c.clientVersion },
        body: JSON.stringify({
          context: { client: { clientName: c.clientName, clientVersion: c.clientVersion, deviceMake: c.deviceMake, deviceModel: c.deviceModel, osName: c.osName, osVersion: c.osVersion, androidSdkVersion: c.androidSdkVersion, hl: 'en', timeZone: 'UTC', utcOffsetMinutes: 0 } },
          videoId: id, contentCheckOk: true, racyCheckOk: true,
        }),
      });
      const j = await r.json();
      const formats = ((j.streamingData && j.streamingData.adaptiveFormats) || []).filter((f) => f.url && /audio\//i.test(f.mimeType || ''));
      const pick = formats.filter((f) => /mp4/i.test(f.mimeType || '')).sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0))[0]
        || formats.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0))[0];
      if (!pick) continue;
      const d = j.videoDetails || {};
      return {
        url: pick.url,
        headers: { 'User-Agent': c.ua },
        ext: /mp4/i.test(pick.mimeType || '') ? 'm4a' : 'webm',
        artist: String(d.author || '').replace(/\s*-\s*Topic$/i, ''),
        title: d.title,
        duration: Number(d.lengthSeconds) || 0,
      };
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
  const nativeRes = await nativeIosResolve(`https://www.youtube.com/watch?v=${id}`);
  if (nativeRes) return nativeRes;
  try { return await youtubeHlsAudio(id); } catch (e) { console.warn('[riff-mobile] HLS route failed, trying direct', e.message); }
  const direct = await rawYoutubeDirectAudio(id);
  if (direct) return direct;
  const y = await yt();
  let lastErr = null;
  for (const client of ['IOS', 'MWEB', 'TV']) {
    try {
      const info = await y.getBasicInfo(id, { client });
      const formats = (info.streaming_data && info.streaming_data.adaptive_formats || []).filter((f) => f.has_audio && !f.has_video);
      const pick = formats.filter((f) => /mp4/.test(f.mime_type)).sort((a, b) => b.bitrate - a.bitrate)[0] || formats.sort((a, b) => b.bitrate - a.bitrate)[0];
      if (!pick) throw new Error('no audio format');
      const url = pick.url || await pick.decipher(y.session.player);
      const ua = (ytMod && ytMod.Constants.CLIENTS[client] && ytMod.Constants.CLIENTS[client].USER_AGENT) || 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
      return { url, headers: { 'User-Agent': ua }, ext: /mp4/.test(pick.mime_type) ? 'm4a' : 'webm', artist: text(info.basic_info.author).replace(/\s*-\s*Topic$/i, ''), title: info.basic_info.title, duration: info.basic_info.duration };
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('could not extract audio stream');
}

let scClientId = null;
async function scId(force) {
  if (scClientId && !force) return scClientId;
  const html = await (await netFetch('https://soundcloud.com/', { headers: { 'User-Agent': DESKTOP_UA } })).text();
  const scripts = [...html.matchAll(/<script[^>]+src="(https:\/\/a-v2\.sndcdn\.com\/assets\/[^"]+\.js)"/g)].map((m) => m[1]).reverse();
  for (const s of scripts) {
    const m = (await (await netFetch(s)).text()).match(/client_id\s*[:=]\s*"([a-zA-Z0-9]{20,})"/);
    if (m) return (scClientId = m[1]);
  }
  throw new Error('SoundCloud client id not found');
}

async function scApi(path) {
  for (const force of [false, true]) {
    const id = await scId(force);
    const r = await netFetch(`https://api-v2.soundcloud.com${path}${path.includes('?') ? '&' : '?'}client_id=${id}`, { headers: { 'User-Agent': DESKTOP_UA } });
    if (r.status === 401 || r.status === 403) continue;
    if (!r.ok) throw new Error(`SoundCloud ${r.status}`);
    return r.json();
  }
  throw new Error('SoundCloud refused the request');
}

const scEntry = (t) => ({
  id: String(t.id),
  title: t.title,
  uploader: t.user && t.user.username,
  duration: Math.round((t.full_duration || t.duration || 0) / 1000),
  thumbnails: t.artwork_url ? [{ url: t.artwork_url.replace('-large.', '-t500x500.') }] : [],
  webpage_url: t.permalink_url,
});

const isPreview = (t) => t.policy === 'SNIP' || ((t.media && t.media.transcodings) || []).some((x) => x.snipped);
const isPlayable = (t) => !isPreview(t) && scCandidates((t.media && t.media.transcodings) || []).length > 0;

async function soundcloudSearch(query, limit) {
  const r = await scApi(`/search/tracks?q=${encodeURIComponent(query)}&limit=${Math.min(50, limit * 3)}`);
  return (r.collection || []).filter((t) => t.kind === 'track' && isPlayable(t)).slice(0, limit).map((t) => ({ ...scEntry(t), playable: true }));
}

async function scCanonicalUrl(pageUrl) {
  let u;
  try { u = new URL(String(pageUrl).trim()); } catch (_) { return String(pageUrl); }
  if (u.hostname === 'on.soundcloud.com') {
    const r = await netFetch(u.href, { headers: { 'User-Agent': DESKTOP_UA } });
    let target = r.url && !/^https?:\/\/on\.soundcloud\.com/.test(r.url) ? r.url : '';
    if (!target) {
      const html = await r.text().catch(() => '');
      target = (html.match(/<link[^>]+rel="canonical"[^>]+href="([^"]+)"/) || html.match(/property="og:url"[^>]+content="([^"]+)"/) || [])[1] || '';
    }
    if (!target) throw new Error('SoundCloud short link could not be opened');
    u = new URL(target);
  }
  if (/(^|\.)soundcloud\.com$/.test(u.hostname)) u.hostname = 'soundcloud.com';
  return `https://soundcloud.com${u.pathname.replace(/\/+$/, '')}`;
}

function scCandidates(list) {
  const mime = (x) => String((x.format && x.format.mime_type) || '').toLowerCase();
  const proto = (x) => String((x.format && x.format.protocol) || '');
  const kind = (x) => {
    if (proto(x) === 'progressive') return { rank: 0, ext: 'mp3' };
    if (proto(x) !== 'hls') return null;
    if (/audio\/mpeg(?!url)/.test(mime(x))) return { rank: 1, kind: 'hls', container: 'mp3', ext: 'mp3' };
    if (/audio\/mp4|mp4a|aac/.test(mime(x))) return { rank: 2, kind: 'hls', container: 'fmp4', ext: 'm4a' };
    return null;
  };
  return list
    .filter((x) => x && x.url && !x.snipped)
    .map((x) => ({ tc: x, ...kind(x) }))
    .filter((c) => c.rank !== undefined)
    .sort((a, b) => a.rank - b.rank);
}

async function soundcloudAudio(pageUrl) {
  const nativeRes = await nativeIosResolve(pageUrl);
  if (nativeRes) return nativeRes;
  const t = await scApi(`/resolve?url=${encodeURIComponent(await scCanonicalUrl(pageUrl))}`);
  if (isPreview(t)) throw new Error('SoundCloud only has a 30-second preview of this song');
  const list = (t.media && t.media.transcodings) || [];
  if (!list.length) throw new Error('no SoundCloud stream');
  const candidates = scCandidates(list);
  if (!candidates.length) throw new Error('SoundCloud only offers this song encrypted (DRM), it can\'t be played here');
  const auth = t.track_authorization ? `?track_authorization=${t.track_authorization}` : '';
  const info = { artist: t.user && t.user.username, title: t.title, duration: Math.round(t.duration / 1000) };
  let lastErr = null;
  for (const c of candidates) {
    try {
      const { url } = await scApi(c.tc.url.replace('https://api-v2.soundcloud.com', '') + auth);
      if (!url) throw new Error('no SoundCloud stream URL');
      const headers = { 'User-Agent': DESKTOP_UA };
      return c.kind === 'hls' ? { kind: 'hls', container: c.container, url, headers, ext: c.ext, ...info } : { url, headers, ext: c.ext, ...info };
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('no SoundCloud stream');
}

async function resolveAudio(target) {
  const s = String(target);
  let m = s.match(/^(yt|sc)search\d*:(.*)$/);
  if (m) {
    const hit = (m[1] === 'sc' ? await soundcloudSearch(m[2], 1) : await youtubeSearch(m[2], 1))[0];
    if (!hit) throw new Error('no search results');
    return resolveAudio(hit.webpage_url);
  }
  if (/soundcloud\.com/.test(s)) return soundcloudAudio(s);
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

module.exports = { youtubeSearch, ytMusicSearch, soundcloudSearch, youtubeAudio, soundcloudAudio, resolveAudio, playlist, scCandidates, scCanonicalUrl, isPlayable };
