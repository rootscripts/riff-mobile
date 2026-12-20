const { EventEmitter } = require('events');
const fs = require('./fs');
const store = require('./store');
const ex = require('../extract');
const { segmentsToAac, stripId3 } = require('../ts2aac');
const { enforceCacheLimit } = require('../cache-limit');

function fakeProcess(work) {
  const p = new EventEmitter();
  p.stdout = new EventEmitter();
  p.stderr = new EventEmitter();
  p.stdout.resume = () => p.stdout;
  p.stderr.resume = () => p.stderr;
  p.killed = false;
  const ac = new AbortController();
  p.kill = () => {
    if (p.killed) return;
    p.killed = true;
    ac.abort();
    setTimeout(() => p.emit('close', null), 0);
  };
  setTimeout(async () => {
    try {
      const out = await work(ac.signal);
      if (p.killed) return;
      if (out) p.stdout.emit('data', out);
      p.emit('close', 0);
    } catch (e) {
      if (p.killed) return;
      p.stderr.emit('data', `ERROR: ${(e && e.message) || e}`);
      p.emit('close', 1);
    }
  }, 0);
  return p;
}

const opt = (args, name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };

async function searchJson(target, limit) {
  let entries;
  let m = target.match(/^(yt|sc)search(\d*):(.*)$/);
  if (m) {
    const n = Number(m[2]) || limit || 20;
    entries = m[1] === 'sc' ? await ex.soundcloudSearch(m[3], n) : await ex.youtubeSearch(m[3], n);
  } else if ((m = target.match(/music\.youtube\.com\/search\?q=([^#&]+)/))) {
    entries = await ex.ytMusicSearch(decodeURIComponent(m[1].replace(/\+/g, ' ')), limit || 20);
  } else if (/^https?:\/\//.test(target)) {
    const pl = await ex.playlist(target, limit || 500);
    return JSON.stringify({ title: pl.title, entries: pl.entries });
  } else {
    throw new Error(`unsupported search target ${target}`);
  }
  return JSON.stringify({ entries });
}

function joinSegments(parts, container) {
  if (container === 'aac' || !container) return segmentsToAac(parts);
  return concat(container === 'mp3' ? parts.map(stripId3) : parts);
}

function concat(pieces) {
  const out = new Uint8Array(pieces.reduce((n, x) => n + x.length, 0));
  let o = 0;
  for (const x of pieces) { out.set(x, o); o += x.length; }
  return out;
}

async function fetchAll(urls, headers, signal) {
  const parts = new Array(urls.length);
  const localCtrl = new AbortController();
  const onExtAbort = () => {
    if (!localCtrl.signal.aborted) localCtrl.abort();
  };
  if (signal) {
    if (signal.aborted) throw new Error('download cancelled');
    signal.addEventListener('abort', onExtAbort, { once: true });
  }
  let next = 0;
  let failed = null;
  const worker = async () => {
    while (next < urls.length && !failed) {
      if (localCtrl.signal.aborted) throw (failed = failed || new Error('download cancelled'));
      const i = next++;
      for (let attempt = 0; ; attempt++) {
        try {
          const r = await globalThis.__riffFetch(urls[i], { headers, signal: localCtrl.signal });
          if (!r.ok) {
            const err = Object.assign(new Error(`segment ${i} failed: ${r.status}`), { status: r.status });
            throw err;
          }
          parts[i] = new Uint8Array(await r.arrayBuffer());
          break;
        } catch (e) {
          const isClientErr = e && e.status >= 400 && e.status < 500;
          if (attempt >= 2 || failed || localCtrl.signal.aborted || isClientErr) {
            if (!failed) {
              failed = e;
              if (!localCtrl.signal.aborted) localCtrl.abort();
            }
            throw failed;
          }
          await new Promise((res) => setTimeout(res, 250 * (attempt + 1)));
        }
      }
    }
  };
  try {
    await Promise.all(Array.from({ length: Math.min(4, urls.length) }, worker));
    return parts;
  } finally {
    if (signal) {
      try { signal.removeEventListener('abort', onExtAbort); } catch (_) {}
    }
  }
}

async function downloadHls(playlistUrl, headers, signal, container) {
  const m3uRes = await globalThis.__riffFetch(playlistUrl, { headers, signal });
  if (!m3uRes.ok) throw Object.assign(new Error(`HLS playlist failed: ${m3uRes.status}`), { status: m3uRes.status });
  const m3u = await m3uRes.text();
  const lines = m3u.split('\n').map((l) => l.trim());
  const key = lines.find((l) => l.startsWith('#EXT-X-KEY') && !/METHOD=NONE/.test(l));
  if (key) throw new Error('this song is only available encrypted (DRM)');
  const urls = lines.filter((l) => l && !l.startsWith('#')).map((l) => new URL(l, playlistUrl).href);
  const map = lines.map((l) => l.startsWith('#EXT-X-MAP') && (l.match(/URI="([^"]+)"/) || [])[1]).find(Boolean);
  if (map) urls.unshift(new URL(map, playlistUrl).href);
  if (!urls.length) throw new Error('empty HLS playlist');
  return joinSegments(await fetchAll(urls, headers, signal), container);
}

async function downloadRanges(url, headers, signal, size) {
  const step = 1 << 20;
  const cleanUrl = String(url || '').replace(/([?&])range=[^&]*/gi, '$1').replace(/\?&/, '?').replace(/&&+/, '&').replace(/[?&]$/, '');
  const sep = cleanUrl.includes('?') ? '&' : '?';
  const urls = [];
  for (let a = 0; a < size; a += step) urls.push(`${cleanUrl}${sep}range=${a}-${Math.min(size, a + step) - 1}`);
  const bytes = concat(await fetchAll(urls, headers, signal));
  if (bytes.length !== size) throw new Error(`incomplete download: ${bytes.length} of ${size} bytes`);
  return bytes;
}

const playsOpus = () => !!globalThis.__riffPlaysOpus && !(typeof ex.isOpusBlocked === 'function' && ex.isOpusBlocked());

async function downloadAudioToTemplate(template, target, signal) {
  const audio = await ex.resolveAudio(target, signal);
  if (signal && signal.aborted) throw new Error('download cancelled');
  const named = (ext) => (template.includes('%(ext)s') ? template.replace('%(ext)s', ext) : template);
  let out = named(audio.ext);
  let size;
  let ext = audio.ext;
  const opus = audio.opus && playsOpus() ? await downloadRanges(audio.opus.url, audio.opus.headers || audio.headers, signal, audio.opus.size).catch((e) => {
    if (signal && signal.aborted) throw e;
    if ((e && (e.status === 403 || e.status === 404)) || /\b(?:403|404)\b/.test(String((e && e.message) || ''))) {
      if (typeof ex.noteOpusBlocked === 'function') ex.noteOpusBlocked();
    }
    console.warn('[riff-mobile] Opus download failed, using AAC', e && e.message);
    return null;
  }) : null;
  if (opus) {
    ext = 'webm';
    out = named('webm');
    await store.writeBytes(out, opus);
    size = opus.length;
  } else if (audio.kind === 'hls') {
    const bytes = await downloadHls(audio.url, audio.headers, signal, audio.container);
    await store.writeBytes(out, bytes);
    size = bytes.length;
  } else {
    let rangedBytes = null;
    let rangedFatalErr = null;
    if (audio.size > 0 && /googlevideo\.com/i.test(String(audio.url || ''))) {
      rangedBytes = await downloadRanges(audio.url, audio.headers || { 'User-Agent': 'Mozilla/5.0' }, signal, audio.size).catch((e) => {
        if (signal && signal.aborted) throw e;
        if ((e && (e.status === 403 || e.status === 404)) || /\b(?:403|404)\b/.test(String((e && e.message) || ''))) {
          rangedFatalErr = e;
        }
        return null;
      });
    }
    if (rangedBytes) {
      await store.writeBytes(out, rangedBytes);
      size = rangedBytes.length;
    } else {
      try {
        if (rangedFatalErr) throw rangedFatalErr;
        size = await store.download(audio.url, out, audio.headers || { 'User-Agent': 'Mozilla/5.0' }, { size: audio.size || 0, signal });
      } catch (e) {
        if (signal && signal.aborted) throw e;
        if (typeof ex.invalidateAudioCache === 'function') ex.invalidateAudioCache(target);
        const yid = typeof ex.ytId === 'function' ? ex.ytId(target) : null;
        if (!yid || typeof ex.youtubeHlsAudio !== 'function' || (typeof ex.isHlsBlocked === 'function' && ex.isHlsBlocked())) throw e;
        const hlsAudio = await ex.youtubeHlsAudio(yid, { signal });
        const bytes = await downloadHls(hlsAudio.url, hlsAudio.headers, signal, hlsAudio.container);
        ext = hlsAudio.ext || 'aac';
        out = named(ext);
        await store.writeBytes(out, bytes);
        size = bytes.length;
      }
    }
  }
  fs._register(out, size);
  enforceCacheLimit();
  return { out, ext, size, audio };
}

function spawn(bin, args) {
  args = args || [];
  const target = [...args].reverse().find((a) => /^(yt|sc)search\d*:|^https?:\/\//.test(a)) || args[args.length - 1];
  const limit = Number(opt(args, '--playlist-end')) || undefined;

  if (args.includes('--simulate')) return fakeProcess(async () => '');
  if (args.includes('-g')) return fakeProcess(async () => `${(await ex.resolveAudio(target)).url}\n`);
  if (args.includes('--dump-single-json') || args.includes('-J')) return fakeProcess(() => searchJson(target, limit));
  if (args.includes('--print')) return fakeProcess(async () => `${(await ex.resolveAudio(target)).artist || 'NA'}\n`);
  if (args.includes('-x')) return fakeProcess(async (signal) => { await downloadAudioToTemplate(opt(args, '-o'), target, signal); return ''; });
  return fakeProcess(async () => { throw new Error(`unsupported yt-dlp call: ${args.join(' ')}`); });
}

module.exports = {
  joinSegments,
  downloadHls,
  downloadRanges,
  downloadAudioToTemplate,
  spawn,
  execFile: () => { throw new Error('execFile is not available on Android'); },
};
