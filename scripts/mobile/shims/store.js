const path = require('path');
const { Filesystem, Directory, Encoding } = require('@capacitor/filesystem');
const { Capacitor } = require('@capacitor/core');

const ROOT = 'Riff';
const ANDROID = Capacitor.getPlatform() === 'android';
const DIR = ANDROID ? Directory.Data : Directory.Documents;
const DOWNLOADS = '/data/Downloads';

const toReal = (vpath) => ROOT + String(vpath || '').replace(/^\/data/, '');
const toVirtual = (rpath) => '/data' + String(rpath || '').slice(ROOT.length);
const where = (vpath) => ({ path: toReal(vpath), directory: DIR });

function errText(e) {
  if (!e) return '';
  return `${e.code || ''} ${e.message || e}`;
}

function isAlreadyExistsErr(e) {
  return /OS-PLUG-FILE-0010|already exists|EEXIST/i.test(errText(e));
}

function isNotFoundErr(e) {
  return /OS-PLUG-FILE-0008|does not exist|not found|ENOENT/i.test(errText(e));
}

async function ensureDir(rpath, directory) {
  if (!rpath || rpath === '.' || rpath === '/') return;
  try {
    const st = await Filesystem.stat({ path: rpath, directory });
    if (st && st.type === 'directory') return;
  } catch (_) {}
  try {
    await Filesystem.mkdir({ path: rpath, directory, recursive: true });
  } catch (e) {
    if (!isAlreadyExistsErr(e)) throw e;
  }
}

function b64FromBytes(bytes) {
  let s = '';
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return btoa(s);
}

const PIECE = 3 * 256 * 1024;

async function writeInPieces(vpath, size, piece) {
  const loc = where(vpath);
  await ensureDir(path.dirname(loc.path), loc.directory);
  let at = 0;
  try {
    do {
      const data = b64FromBytes(await piece(at, Math.min(size, at + PIECE)));
      if (at === 0) await Filesystem.writeFile({ ...loc, data, recursive: true });
      else await Filesystem.appendFile({ ...loc, data });
      at += PIECE;
    } while (at < size);
  } catch (e) {
    try { await Filesystem.deleteFile(loc); } catch (_) {}
    throw e;
  }
}

async function walk(rpath, directory, toV, out) {
  let res;
  try { res = await Filesystem.readdir({ path: rpath, directory }); } catch (e) { return; }
  for (const f of res.files) {
    const child = `${rpath}/${f.name}`;
    const isDir = f.type === 'directory';
    out.push({ vpath: toV(child), rpath: child, isDir, size: f.size || 0, mtimeMs: Number(f.mtime) || Date.now() });
    if (isDir) await walk(child, directory, toV, out);
  }
}

module.exports = {
  isNative: () => Capacitor.isNativePlatform(),

  async list() {
    try { await ensureDir(ROOT, DIR); } catch (_) {}
    const out = [];
    await walk(ROOT, DIR, toVirtual, out);
    return out;
  },

  downloadsFolder: () => DOWNLOADS,

  async readText(vpath) {
    const r = await Filesystem.readFile({ ...where(vpath), encoding: Encoding.UTF8 });
    return typeof r.data === 'string' ? r.data : await r.data.text();
  },

  async readBytes(vpath) {
    const r = await Filesystem.readFile(where(vpath));
    if (r.data instanceof Blob) {
      return new Uint8Array(await r.data.arrayBuffer());
    }
    const bin = atob(String(r.data || ''));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  },

  async writeText(vpath, text) {
    const loc = where(vpath);
    await ensureDir(path.dirname(loc.path), loc.directory);
    await Filesystem.writeFile({ ...loc, data: text, encoding: Encoding.UTF8, recursive: true });
  },

  writeBytes: (vpath, bytes) => writeInPieces(vpath, bytes.length, async (from, to) => bytes.subarray(from, to)),
  writeBlob: (vpath, blob) => writeInPieces(vpath, blob.size, async (from, to) => new Uint8Array(await blob.slice(from, to).arrayBuffer())),

  async remove(vpath, isDir) {
    const loc = where(vpath);
    try {
      if (isDir) await Filesystem.rmdir({ ...loc, recursive: true });
      else await Filesystem.deleteFile(loc);
    } catch (e) {
      if (!isNotFoundErr(e)) throw e;
    }
  },

  async mkdir(vpath) {
    const loc = where(vpath);
    try { await ensureDir(loc.path, loc.directory); } catch (e) {
      if (!isAlreadyExistsErr(e)) throw e;
    }
  },

  async rename(from, to) {
    const a = where(from);
    const b = where(to);
    await ensureDir(path.dirname(b.path), b.directory);
    try { await Filesystem.deleteFile(b); } catch (_) {}
    await Filesystem.rename({ from: a.path, directory: a.directory, to: b.path, toDirectory: b.directory });
  },

  async copy(from, to) {
    const a = where(from);
    const b = where(to);
    await ensureDir(path.dirname(b.path), b.directory);
    try { await Filesystem.deleteFile(b); } catch (_) {}
    await Filesystem.copy({ from: a.path, directory: a.directory, to: b.path, toDirectory: b.directory });
  },

  async download(url, vpath, headers = {}, opts = {}) {
    const signal = opts && opts.signal;
    if (signal && signal.aborted) throw new Error('download cancelled');
    const loc = where(vpath);
    await ensureDir(path.dirname(loc.path), loc.directory);
    let reqHeaders = { ...(headers || {}) };
    try {
      const parsedUrl = new URL(String(url || ''));
      const isGv = (parsedUrl.hostname || '').toLowerCase().endsWith('googlevideo.com');
      const hasRange = Object.keys(reqHeaders).some((k) => k.toLowerCase() === 'range');
      if (isGv && !hasRange) reqHeaders.Range = 'bytes=0-';
    } catch (_) {}
    if (!Capacitor.isNativePlatform()) {
      const r = await globalThis.__riffFetch(url, { headers: reqHeaders, signal });
      if (!r.ok) throw new Error(`download failed: ${r.status}`);
      const bytes = new Uint8Array(await r.arrayBuffer());
      await Filesystem.writeFile({ ...loc, data: b64FromBytes(bytes), recursive: true });
      return bytes.length;
    }
    if (Capacitor.getPlatform() === 'ios') {
      const riffMedia = typeof window !== 'undefined' && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.RiffMedia;
      if (riffMedia && typeof riffMedia.downloadFile === 'function') {
        const res = await riffMedia.downloadFile({
          url,
          path: loc.path,
          headers: reqHeaders,
          size: Number(opts && opts.size) || 0,
        });
        if (signal && signal.aborted) {
          try { await Filesystem.deleteFile(loc); } catch (_) {}
          throw new Error('download cancelled');
        }
        if (res && typeof res.size === 'number' && res.size > 0) return res.size;
        const st = await Filesystem.stat(loc);
        return st.size || 0;
      }
    }
    await Filesystem.downloadFile({ url, ...loc, recursive: true, headers: reqHeaders, connectTimeout: 8000, readTimeout: 12000 });
    if (signal && signal.aborted) {
      try { await Filesystem.deleteFile(loc); } catch (_) {}
      throw new Error('download cancelled');
    }
    const st = await Filesystem.stat(loc);
    return st.size || 0;
  },

  async fileUrl(vpath, mime) {
    const loc = where(vpath);
    if (Capacitor.isNativePlatform()) {
      const { uri } = await Filesystem.getUri(loc);
      return Capacitor.convertFileSrc(uri);
    }
    const r = await Filesystem.readFile(loc);
    const blob = r.data instanceof Blob ? r.data : await (await fetch(`data:${mime || 'application/octet-stream'};base64,${r.data}`)).blob();
    return URL.createObjectURL(blob);
  },
};
