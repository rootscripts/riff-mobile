
if (typeof navigator !== 'undefined' && /Electron/i.test(navigator.userAgent || '')) {
  module.exports = {};
  return;
}
if (typeof Number !== 'undefined' && !Number.prototype.unref) {
  Object.defineProperty(Number.prototype, 'unref', { value: function () { return this; }, configurable: true });
  Object.defineProperty(Number.prototype, 'ref', { value: function () { return this; }, configurable: true });
}

if (typeof Number !== 'undefined' && !Number.prototype.unref) {
  Object.defineProperty(Number.prototype, 'unref', { value: function () { return this; }, configurable: true });
  Object.defineProperty(Number.prototype, 'ref', { value: function () { return this; }, configurable: true });
}

const { Capacitor, CapacitorHttp } = require('@capacitor/core');
const store = require('./shims/store');
const http = require('./shims/http');
const fs = require('./shims/fs');
const crypto = require('./shims/crypto');
const childProcess = require('./shims/child_process');
const extract = require('./extract');
const createStreamResolver = require('./stream-resolver');
const createElectronAPI = require('./electron-api');
const attachMediaControls = require('./media-controls');

const logBuffer = [];
const MAX_LOGS = 250;

function addLog(level, ...args) {
  const ts = new Date().toISOString().slice(11, 19);
  const text = args.map(a => (typeof a === 'object' ? (a && a.stack ? a.stack : JSON.stringify(a)) : String(a))).join(' ');
  logBuffer.push(`[${ts}] [${level.toUpperCase()}] ${text}`);
  if (logBuffer.length > MAX_LOGS) logBuffer.shift();
}

window.RiffLog = {
  add(level, message) { addLog(level, message); },
  getRecent(n = 100) { return logBuffer.slice(-n); },
};

const origWarn = console.warn.bind(console);
console.warn = (...args) => {
  addLog('warn', ...args);
  origWarn(...args);
};

const origError = console.error.bind(console);
console.error = (...args) => {
  addLog('error', ...args);
  origError(...args);
};

if (Capacitor.getPlatform() === 'android') {
  globalThis.__riffPlaysOpus = true;
}

const PORT = 38472;
const BASE = `http://127.0.0.1:${PORT}/`;
const ALT_BASE = `http://localhost:${PORT}/`;
const AUDIO_EXTS = ['.webm', '.opus', '.m4a', '.mp3', '.aac', '.flac', '.wav', '.ogg'];

const MIME = {
  '.m4a': 'audio/mp4',
  '.mp3': 'audio/mpeg',
  '.opus': 'audio/ogg',
  '.webm': 'audio/webm',
  '.flac': 'audio/flac',
  '.wav': 'audio/wav',
  '.aac': 'audio/aac',
  '.ogg': 'audio/ogg',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
};
const mimeOf = (p) => MIME[(String(p || '').match(/\.[a-z0-9]+$/i) || [''])[0].toLowerCase()];

const pageFetch = window.fetch.bind(window);
const plainHeaders = (h) => (h instanceof Headers ? Object.fromEntries(h.entries()) : { ...(h || {}) });

async function toPlain(input, init = {}) {
  if (typeof Request !== 'undefined' && input instanceof Request) {
    const body = init.body !== undefined
      ? init.body
      : ['GET', 'HEAD'].includes(input.method) ? undefined : await input.clone().text();
    return [
      input.url,
      {
        method: init.method || input.method,
        headers: { ...plainHeaders(input.headers), ...plainHeaders(init.headers) },
        body,
        signal: init.signal || input.signal,
      },
    ];
  }
  return [String(input), { ...init, headers: plainHeaders(init.headers) }];
}

const REQUEST_DEADLINE_MS = 30000;
const IS_IOS = Capacitor.getPlatform() === 'ios';

async function iosNativeFetch(url, opts, ctrl) {
  const riffMedia = (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.RiffMedia) || null;
  if (!riffMedia || typeof riffMedia.httpRequest !== 'function') return null;
  if (ctrl.signal.aborted) throw abortError();
  const method = String(opts.method || 'GET').toUpperCase();
  const headers = {};
  for (const [k, v] of Object.entries(plainHeaders(opts.headers))) {
    if (v != null) headers[k] = String(v);
  }
  let bodyStr;
  if (method !== 'GET' && method !== 'HEAD' && opts.body !== undefined && opts.body !== null) {
    if (typeof opts.body === 'string') bodyStr = opts.body;
    else if (typeof URLSearchParams !== 'undefined' && opts.body instanceof URLSearchParams) bodyStr = opts.body.toString();
    else if (ArrayBuffer.isView(opts.body) || opts.body instanceof ArrayBuffer) bodyStr = new TextDecoder().decode(opts.body);
    else bodyStr = String(opts.body);
  }
  const res = await new Promise((resolve, reject) => {
    let settled = false;
    const onAbort = () => {
      if (settled) return;
      settled = true;
      reject(abortError());
    };
    if (ctrl.signal.aborted) return onAbort();
    ctrl.signal.addEventListener('abort', onAbort, { once: true });
    riffMedia.httpRequest({
      url,
      method,
      headers,
      body: bodyStr,
      responseType: 'auto',
      timeoutMs: 15000,
    }).then((val) => {
      ctrl.signal.removeEventListener('abort', onAbort);
      if (!settled) { settled = true; resolve(val); }
    }).catch((err) => {
      ctrl.signal.removeEventListener('abort', onAbort);
      if (!settled) { settled = true; reject(err); }
    });
  });
  const status = Math.min(599, Math.max(200, Number(res && res.status) || 200));
  const safeHeaders = {};
  if (res && res.headers && typeof res.headers === 'object') {
    for (const [k, v] of Object.entries(res.headers)) {
      const lk = String(k || '').toLowerCase();
      if (!lk || lk === 'content-encoding' || lk === 'transfer-encoding') continue;
      if (/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(lk) && v != null && typeof v !== 'object') {
        safeHeaders[lk] = String(v);
      }
    }
  }
  let body = null;
  if (status !== 204 && status !== 304 && method !== 'HEAD') {
    if (res && res.isBase64) {
      const bin = atob(String(res.data || ''));
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      body = out;
    } else {
      body = (res && res.data != null) ? String(res.data) : '';
    }
  }
  const resp = new Response(body, { status, headers: safeHeaders });
  if (res && res.url) {
    try { Object.defineProperty(resp, 'url', { value: res.url }); } catch (_) {}
  }
  return resp;
}

globalThis.__riffFetch = async (input, init) => {
  const [url, opts] = await toPlain(input, init);
  const ctrl = new AbortController();
  const prevSignal = opts.signal;
  let onPrevAbort = null;
  if (prevSignal) {
    if (prevSignal.aborted) {
      ctrl.abort();
    } else {
      onPrevAbort = () => ctrl.abort();
      prevSignal.addEventListener('abort', onPrevAbort, { once: true });
    }
  }
  opts.signal = ctrl.signal;
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => {
      ctrl.abort();
      reject(new Error(`request timed out: ${url.slice(0, 80)}`));
    }, REQUEST_DEADLINE_MS);
  });
  try {
    if (IS_IOS && /^https?:\/\//i.test(url) && !/^https?:\/\/(?:127\.0\.0\.1|localhost)(?::|\/|$)/i.test(url)) {
      const nativePromise = iosNativeFetch(url, opts, ctrl);
      const res = await Promise.race([nativePromise, deadline]);
      if (res) return res;
    }
    return await Promise.race([pageFetch(url, opts), deadline]);
  } finally {
    clearTimeout(timer);
    if (prevSignal && onPrevAbort) {
      try { prevSignal.removeEventListener('abort', onPrevAbort); } catch (_) {}
    }
  }
};

let server = null;
let api = null;
const ready = (async () => {
  await fs.init();
  if (api && typeof api._markFsReady === 'function') {
    api._markFsReady();
  }
  if (typeof window.__attachRiffStorageDaemon === 'function') {
    try { window.__attachRiffStorageDaemon(); } catch (_) {}
  }
  server = require('../../src/server/server.js');
  server.startServer(PORT);
  if (api && server && typeof server.getServerToken === 'function') {
    api.serverToken = server.getServerToken();
  }
})();

if (window.state && !window.state.serverPort) {
  window.state.serverPort = PORT;
}

const fileUrls = new Map();
async function fileUrlFor(vpath) {
  if (!fileUrls.has(vpath)) {
    await fs._flush();
    fileUrls.set(vpath, store.fileUrl(vpath, mimeOf(vpath)));
  }
  return fileUrls.get(vpath);
}

const streamResolver = createStreamResolver({
  fs,
  childProcess,
  extract,
  crypto,
  port: PORT,
  onCacheInvalidate(vpath) {
    if (vpath) fileUrls.delete(vpath);
    else fileUrls.clear();
  },
});

function normalizeLocalUrl(rawUrl) {
  if (!rawUrl) return null;
  const s = String(rawUrl);
  if (s.startsWith(BASE)) return s.slice(BASE.length - 1);
  if (s.startsWith(ALT_BASE)) return s.slice(ALT_BASE.length - 1);
  const m = s.match(/^https?:\/\/(?:127\.0\.0\.1|localhost)(?::(?:\d+|undefined|null))?(\/api\/.*)$/i);
  if (m) return m[1];
  if (s.startsWith('/api/')) return s;
  return null;
}

async function toRequestBody(rawBody) {
  if (rawBody == null || rawBody === '') return '';
  if (typeof rawBody === 'string') return rawBody;
  if (typeof Blob !== 'undefined' && rawBody instanceof Blob) {
    return new Uint8Array(await rawBody.arrayBuffer());
  }
  if (rawBody instanceof ArrayBuffer) {
    return new Uint8Array(rawBody);
  }
  if (ArrayBuffer.isView(rawBody)) {
    return new Uint8Array(rawBody.buffer, rawBody.byteOffset, rawBody.byteLength);
  }
  return String(rawBody);
}

async function call(urlPath, init = {}) {
  const [, body] = await Promise.all([ready, toRequestBody(init.body)]);
  return http.dispatch({
    url: urlPath,
    method: init.method || 'GET',
    headers: {
      ...plainHeaders(init.headers),
      host: `127.0.0.1:${PORT}`,
      origin: `http://127.0.0.1:${PORT}`,
      'x-riff-token': server.getServerToken(),
    },
    body,
    signal: init.signal,
  });
}

async function fetchVirtualFile(vpath, init = {}) {
  await fs._flush();
  const method = String(init.method || 'GET').toUpperCase();
  const ct = mimeOf(vpath) || 'application/octet-stream';
  if (method === 'HEAD') {
    return new Response(null, { status: 200, headers: { 'content-type': ct } });
  }
  const url = await fileUrlFor(vpath);
  const webFetch = typeof window.CapacitorWebFetch === 'function'
    ? window.CapacitorWebFetch.bind(window)
    : (!Capacitor.isNativePlatform() ? pageFetch : null);
  if (webFetch) {
    try {
      const res = await webFetch(url, init.signal ? { signal: init.signal } : undefined);
      if (res && (res.ok || res.status === 200 || res.status === 206)) {
        return res;
      }
    } catch (err) {
      if ((err && err.name === 'AbortError') || (init.signal && init.signal.aborted)) throw err;
    }
  }
  const bytes = await store.readBytes(vpath);
  return new Response(bytes, {
    status: 200,
    headers: {
      'content-type': ct,
      'content-length': String(bytes.byteLength),
    },
  });
}

const abortError = () => new DOMException('The operation was aborted.', 'AbortError');

function fallbackLocalFile(urlPath) {
  try {
    const parsed = new URL(urlPath, BASE);
    if (parsed.pathname !== '/api/local-track' && parsed.pathname !== '/api/library-file') return null;
    const rawId = parsed.searchParams.get('id') || '';
    const ids = Array.from(new Set([
      rawId.replace(/[^a-zA-Z0-9_-]/g, ''),
      rawId.replace(/[^a-zA-Z0-9_-]/g, '_'),
    ].filter(Boolean)));
    if (!ids.length) return null;
    for (const cleanId of ids) {
      for (const dir of ['/data/tracks', '/data/library']) {
        for (const ext of AUDIO_EXTS) {
          const candidate = `${dir}/${cleanId}${ext}`;
          if (fs.existsSync(candidate)) return candidate;
        }
      }
    }
  } catch (_) {}
  return null;
}

const blobUrls = new Map();
const MAX_BLOB_URLS = 150;
function cacheBlobUrl(key, blobUrl) {
  if (blobUrls.has(key)) {
    const old = blobUrls.get(key);
    blobUrls.delete(key);
    if (old && old !== blobUrl) {
      try { URL.revokeObjectURL(old); } catch (_) {}
    }
  }
  blobUrls.set(key, blobUrl);
  while (blobUrls.size > MAX_BLOB_URLS) {
    const oldestKey = blobUrls.keys().next().value;
    const oldestVal = blobUrls.get(oldestKey);
    blobUrls.delete(oldestKey);
    if (oldestVal) {
      try { URL.revokeObjectURL(oldestVal); } catch (_) {}
    }
  }
  return blobUrl;
}

function clearBlobUrls() {
  for (const val of blobUrls.values()) {
    try { URL.revokeObjectURL(val); } catch (_) {}
  }
  blobUrls.clear();
}

async function resolveLocalUrl(u) {
  const urlPath = normalizeLocalUrl(u);
  if (!urlPath) return u;
  if (blobUrls.has(urlPath)) return blobUrls.get(urlPath);
  const r = await call(urlPath);
  if (r.file) return fileUrlFor(r.file);
  if ((r.status === 301 || r.status === 302 || r.status === 307 || r.status === 308) && r.headers && r.headers.location) {
    return r.headers.location;
  }
  if (r.status >= 200 && r.status < 300 && r.body && (r.body.byteLength > 0 || r.body.length > 0)) {
    const rawCt = r.headers && r.headers['content-type'];
    const ct = typeof rawCt === 'string' && rawCt && !rawCt.includes('[object Promise]') ? rawCt : 'application/octet-stream';
    const blobUrl = URL.createObjectURL(new Blob([r.body], { type: ct }));
    return cacheBlobUrl(urlPath, blobUrl);
  }
  const fallback = fallbackLocalFile(urlPath);
  if (fallback) return fileUrlFor(fallback);
  throw new Error(`no file behind ${u} (${r.status})`);
}

const BINARY_IMAGE_URL_RE = /\.(?:jpe?g|png|webp|gif|avif|bmp|ico)(?:[?#]|$)|(?:^https?:\/\/(?:[^/]+\.)?(?:ytimg\.com|googleusercontent\.com|ggpht\.com|sndcdn\.com|dzcdn\.net|mzstatic\.com|scdn\.co|yandex\.net)\/)/i;

function isBinaryImageRequest(url, init, headers) {
  if (init && init._binary) return true;
  const acc = (headers && (headers.Accept || headers.accept)) || '';
  if (typeof acc === 'string' && /image\//i.test(acc)) return true;
  return typeof url === 'string' && BINARY_IMAGE_URL_RE.test(url);
}

function decodeBase64Bytes(raw) {
  const s = String(raw || '');
  const cleaned = s.includes(',') && /^data:/i.test(s) ? s.slice(s.indexOf(',') + 1) : s;
  const bin = atob(cleaned.replace(/\s+/g, ''));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function nativeHttpFetch(url, init = {}) {
  const capHttp = CapacitorHttp || (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.CapacitorHttp);
  if (!capHttp || typeof capHttp.request !== 'function') throw new Error('CapacitorHttp unavailable');
  if (init.signal && init.signal.aborted) throw abortError();
  const method = (init.method || 'GET').toUpperCase();
  const headers = plainHeaders(init.headers);
  const wantBinary = method !== 'HEAD' && isBinaryImageRequest(url, init, headers);
  const reqOpts = {
    url,
    method,
    headers,
    responseType: wantBinary ? 'arraybuffer' : 'text',
    connectTimeout: 15000,
    readTimeout: 15000,
  };
  if (method !== 'GET' && method !== 'HEAD' && init.body !== undefined) {
    reqOpts.data = init.body;
  }
  const res = await capHttp.request(reqOpts);
  if (init.signal && init.signal.aborted) throw abortError();
  const status = Number(res && res.status) || 200;
  const safeHeaders = {};
  if (res && res.headers && typeof res.headers === 'object') {
    for (const [k, v] of Object.entries(res.headers)) {
      if (k && /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(k) && v != null && typeof v !== 'object') {
        safeHeaders[k] = String(v);
      }
    }
  }
  let body = null;
  if (status !== 204 && status !== 304 && method !== 'HEAD') {
    if (wantBinary && typeof res.data === 'string' && res.data.length > 0) {
      try {
        body = decodeBase64Bytes(res.data);
      } catch (_) {
        body = res.data;
      }
    } else if (typeof res.data === 'string') {
      body = res.data;
    } else if (res.data != null) {
      body = JSON.stringify(res.data);
    } else {
      body = '';
    }
  }
  return new Response(body, { status, headers: safeHeaders });
}

async function fetchExternal(input, init = {}) {
  const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input && input.url;
  try {
    return await pageFetch(input, init);
  } catch (firstErr) {
    if ((firstErr && firstErr.name === 'AbortError') || (init && init.signal && init.signal.aborted)) {
      throw firstErr;
    }
    if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) throw firstErr;
    if (Capacitor && typeof Capacitor.isNativePlatform === 'function' && Capacitor.isNativePlatform()) {
      try {
        return await nativeHttpFetch(rawUrl, init);
      } catch (_) {}
    }
    if (typeof window.CapacitorWebFetch === 'function') {
      try {
        const cleanInit = { ...(init || {}) };
        delete cleanInit.cache;
        return await window.CapacitorWebFetch(rawUrl, cleanInit);
      } catch (_) {}
    }
    throw firstErr;
  }
}

window.fetch = async (input, init = {}) => {
  const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input && input.url;
  const urlPath = normalizeLocalUrl(rawUrl);
  if (!urlPath) return fetchExternal(input, init);
  if (init.signal && init.signal.aborted) throw abortError();

  if (urlPath.startsWith('/api/stream-info')) {
    if (!urlPath.includes('cacheOnly=1')) {
      window.dispatchEvent(new Event('riff:mobile-loading'));
    }
    const isExactReq = /(?:[?&])exact=(?:1|true)(?:&|$)/i.test(urlPath);
    const started = Date.now();
    await ready;
    for (let attempt = 0; attempt < (isExactReq ? 1 : 2); attempt++) {
      try {
        const res = await streamResolver(urlPath, init);
        if (init.signal && init.signal.aborted) throw abortError();
        if (res) return new Response(res.body, { status: res.status, headers: res.headers });
        break;
      } catch (e) {
        if ((e && e.name === 'AbortError') || (init.signal && init.signal.aborted)) throw abortError();
        const msg = String((e && e.message) || '');
        const nonRetryable = (typeof extract.isYtBotError === 'function' && extract.isYtBotError(e)) || /No playable stream found|encrypted \(DRM\)|30-second preview|unavailable|removed|private/i.test(msg);
        if (!isExactReq && !nonRetryable && attempt === 0 && Date.now() - started < 6000) {
          await new Promise((resolve, reject) => {
            const t = setTimeout(() => {
              if (init.signal) try { init.signal.removeEventListener('abort', onAbort); } catch (_) {}
              resolve();
            }, 1200);
            const onAbort = () => {
              clearTimeout(t);
              reject(abortError());
            };
            if (init.signal) {
              if (init.signal.aborted) { clearTimeout(t); return reject(abortError()); }
              init.signal.addEventListener('abort', onAbort, { once: true });
            }
          });
          if (init.signal && init.signal.aborted) throw abortError();
          continue;
        }
        return new Response(
          JSON.stringify({ success: false, ...(isExactReq ? { exact: true } : {}), error: msg || 'Stream extraction failed' }),
          { status: isExactReq ? 502 : 500, headers: { 'content-type': 'application/json; charset=utf-8' } }
        );
      }
    }
  }

  const r = await call(urlPath, init);
  if (r.aborted || (init.signal && init.signal.aborted)) throw abortError();
  if (urlPath.startsWith('/api/offline-delete') || urlPath.startsWith('/api/clear-offline-library') || urlPath.startsWith('/api/save-track-source')) {
    fileUrls.clear();
    clearBlobUrls();
  }
  if (r.file) return fetchVirtualFile(r.file, init);
  if (r.status === 404) {
    const fallback = fallbackLocalFile(urlPath);
    if (fallback) return fetchVirtualFile(fallback, init);
  }
  const safeHeaders = {};
  if (r.headers) {
    for (const [k, v] of Object.entries(r.headers)) {
      if (v != null && typeof v !== 'object') safeHeaders[k] = String(v);
    }
  }
  return new Response(r.status === 204 ? null : r.body, { status: r.status, headers: safeHeaders });
};

function patchSrc(proto) {
  const desc = Object.getOwnPropertyDescriptor(proto, 'src');
  Object.defineProperty(proto, 'src', {
    configurable: true,
    get() {
      return this.__riffSrc !== undefined ? this.__riffSrc : desc.get.call(this);
    },
    set(v) {
      v = String(v);
      if (!normalizeLocalUrl(v)) {
        this.__riffSrc = undefined;
        this.__riffPending = null;
        desc.set.call(this, v);
        return;
      }
      this.__riffSrc = v;
      this.__riffPending = resolveLocalUrl(v)
        .then((real) => {
          if (this.__riffSrc === v) desc.set.call(this, real);
        })
        .catch(() => {
          if (this.__riffSrc === v) this.dispatchEvent(new Event('error'));
        });
    },
  });
}

patchSrc(HTMLMediaElement.prototype);
patchSrc(HTMLImageElement.prototype);

const realRemoveAttribute = Element.prototype.removeAttribute;
Element.prototype.removeAttribute = function (name) {
  if (this.__riffSrc !== undefined && String(name).toLowerCase() === 'src') {
    this.__riffSrc = undefined;
    this.__riffPending = null;
  }
  return realRemoveAttribute.call(this, name);
};

const realPlay = HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play = function () {
  return this.__riffPending ? this.__riffPending.then(() => realPlay.call(this)) : realPlay.call(this);
};

const syncAddedImgNode = (img) => {
  if (img && img.tagName === 'IMG' && img.__riffSrc === undefined) {
    const raw = img.getAttribute('src') || '';
    if (raw && normalizeLocalUrl(raw)) img.src = raw;
  }
};

new MutationObserver((muts) => {
  for (let i = 0; i < muts.length; i++) {
    const m = muts[i];
    if (m.type === 'attributes') {
      syncAddedImgNode(m.target);
      continue;
    }
    const added = m.addedNodes;
    for (let j = 0; j < added.length; j++) {
      const n = added[j];
      if (!n || n.nodeType !== 1) continue;
      if (n.tagName === 'IMG') {
        syncAddedImgNode(n);
      } else if (n.getElementsByTagName) {
        const imgs = n.getElementsByTagName('img');
        for (let k = 0; k < imgs.length; k++) {
          syncAddedImgNode(imgs[k]);
        }
      }
    }
  }
}).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['src'] });

if (Capacitor.getPlatform() === 'android' && !window.__riffAndroidBackBound) {
  window.__riffAndroidBackBound = true;
  try {
    const { App } = require('@capacitor/app');
    const visible = (el) => el && !el.classList.contains('hidden') && typeof getComputedStyle === 'function' && getComputedStyle(el).display !== 'none';
    if (App && typeof App.addListener === 'function') {
      const p = App.addListener('backButton', () => {
        if (typeof window.__riffHandleMobileBack === 'function') {
          try {
            if (window.__riffHandleMobileBack()) return;
          } catch (_) {}
        } else {
          const cellularModal = document.getElementById('mobile-cellular-modal');
          if (visible(cellularModal)) {
            if (typeof window.setCellularStreamingPolicy === 'function') window.setCellularStreamingPolicy('deny');
            if (typeof window.closeCellularWarningModal === 'function') window.closeCellularWarningModal(false);
            else cellularModal.classList.add('hidden');
            return;
          }
          const modal = [...document.querySelectorAll('.modal-backdrop, .modal-overlay, .modal')]
            .reverse()
            .find((m) => visible(m));
          if (modal) {
            const closeBtn = modal.querySelector('[id^="btn-close"], [id^="btn-cancel"], .modal-close');
            if (closeBtn) closeBtn.click();
            else modal.classList.add('hidden');
            return;
          }
        }
        try {
          const audioEl = document.getElementById('native-audio');
          const isPlaying = Boolean(audioEl && !audioEl.paused && !audioEl.ended);
          if (isPlaying && typeof App.minimizeApp === 'function') {
            App.minimizeApp();
          } else if (typeof App.exitApp === 'function') {
            App.exitApp();
          } else if (typeof App.minimizeApp === 'function') {
            App.minimizeApp();
          }
        } catch (_) {}
      });
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  } catch (_) {}
}

api = createElectronAPI({ ready, port: PORT, fs, fileUrlFor });
window.electronAPI = api;
if (server && typeof server.getServerToken === 'function') {
  api.serverToken = server.getServerToken();
}
if (typeof window.__attachRiffStorageDaemon === 'function') {
  try { window.__attachRiffStorageDaemon(); } catch (_) {}
}
try {
  const { App } = require('@capacitor/app');
  if (App && typeof App.addListener === 'function') {
    App.addListener('appStateChange', (state) => {
      if (!state.isActive) {
        if (typeof window.flushPendingStorageWritesSync === 'function') {
          try { window.flushPendingStorageWritesSync(); } catch (_) {}
        }
        if (typeof window.flushSync === 'function') {
          window.flushSync();
        }
      }
    });
  }
} catch (_) {}
attachMediaControls(api);
require('./background-audio')();
document.documentElement.classList.add('is-mobile');
