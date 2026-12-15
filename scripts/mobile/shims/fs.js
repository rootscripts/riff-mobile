const path = require('path');
const { EventEmitter } = require('events');
const store = require('./store');

const TEXT_EXT = /\.(json|lrc|txt)$/i;
const nodes = new Map();
let chain = Promise.resolve();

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

const persist = (fn) => {
  chain = chain.then(fn).catch((e) => {
    if (isAlreadyExistsErr(e) || isNotFoundErr(e)) return;
    console.warn('[fs] persist failed', e);
    try { window.dispatchEvent(new CustomEvent('riff:storage-error', { detail: String((e && e.message) || e) })); } catch (_) {}
  });
  return chain;
};

const norm = (p) => path.resolve('/', String(p).replace(/\\/g, '/'));
const err = (code, p) => Object.assign(new Error(`${code}: ${p}`), { code, path: p });

function ensureParents(p) {
  let dir = path.dirname(p);
  while (dir && dir !== '/' && !nodes.has(dir)) {
    nodes.set(dir, { isDir: true, size: 0, mtimeMs: Date.now() });
    dir = path.dirname(dir);
  }
}

function makeStat(n) {
  return {
    size: n.size, mtimeMs: n.mtimeMs, mtime: new Date(n.mtimeMs), atimeMs: n.mtimeMs, ctimeMs: n.mtimeMs,
    isFile: () => !n.isDir, isDirectory: () => n.isDir,
  };
}

function childrenOf(dir) {
  const prefix = dir === '/' ? '/' : dir + '/';
  const out = [];
  for (const [p, n] of nodes) {
    if (p.startsWith(prefix) && !p.slice(prefix.length).includes('/') && p !== dir) out.push([path.basename(p), n]);
  }
  return out;
}

function toText(data) {
  if (typeof data === 'string') return data;
  if (data instanceof Uint8Array) return new TextDecoder().decode(data);
  return String(data);
}

function bytesOf(data) {
  if (typeof data === 'string') return new TextEncoder().encode(data);
  if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  return new Uint8Array(data);
}

function writeSyncImpl(p, data) {
  p = norm(p);
  ensureParents(p);
  const isText = TEXT_EXT.test(p) || typeof data === 'string';
  const bytes = bytesOf(data);
  nodes.set(p, { isDir: false, size: bytes.length, mtimeMs: Date.now(), text: isText ? toText(data) : undefined });
  return persist(() => (isText ? store.writeText(p, toText(data)) : store.writeBytes(p, bytes)));
}

function writeAsyncStrict(p, data) {
  p = norm(p);
  ensureParents(p);
  const isText = TEXT_EXT.test(p) || typeof data === 'string';
  const bytes = bytesOf(data);
  nodes.set(p, { isDir: false, size: bytes.length, mtimeMs: Date.now(), text: isText ? toText(data) : undefined });
  const job = chain.then(() => (isText ? store.writeText(p, toText(data)) : store.writeBytes(p, bytes)));
  chain = job.catch((e) => {
    if (isAlreadyExistsErr(e) || isNotFoundErr(e)) return;
    console.warn('[fs] persist failed', e);
    try { window.dispatchEvent(new CustomEvent('riff:storage-error', { detail: String((e && e.message) || e) })); } catch (_) {}
  });
  return job;
}

function removeTree(p) {
  for (const k of [...nodes.keys()]) if (k === p || k.startsWith(p + '/')) nodes.delete(k);
}

function chunkToBytes(chunk, encoding) {
  if (chunk == null) return new Uint8Array(0);
  if (typeof chunk === 'string') {
    if (encoding === 'base64') {
      const bin = atob(chunk);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    return new TextEncoder().encode(chunk);
  }
  if (ArrayBuffer.isView(chunk)) {
    return new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength);
  }
  if (chunk instanceof ArrayBuffer) {
    return new Uint8Array(chunk);
  }
  return new TextEncoder().encode(String(chunk));
}

const fs = {
  constants: { F_OK: 0, R_OK: 4, W_OK: 2, X_OK: 1 },

  async init() {
    const entries = await store.list();
    nodes.set('/data', { isDir: true, size: 0, mtimeMs: Date.now() });
    for (const e of entries) nodes.set(e.vpath, { isDir: e.isDir, size: e.size, mtimeMs: e.mtimeMs });
    await Promise.all(entries.filter((e) => !e.isDir && TEXT_EXT.test(e.vpath)).map(async (e) => {
      try { nodes.get(e.vpath).text = await store.readText(e.vpath); } catch (x) {}
    }));
  },

  _register(p, size) {
    p = norm(p);
    ensureParents(p);
    nodes.set(p, { isDir: false, size, mtimeMs: Date.now() });
  },
  _flush: () => chain,
  _writeBlob(p, blob) {
    p = norm(p);
    ensureParents(p);
    nodes.set(p, { isDir: false, size: blob.size, mtimeMs: Date.now() });
    return persist(() => store.writeBlob(p, blob).catch((e) => { nodes.delete(p); throw e; }));
  },

  existsSync: (p) => nodes.has(norm(p)),
  accessSync: (p) => { if (!nodes.has(norm(p))) throw err('ENOENT', p); },
  chmodSync: () => {},

  mkdirSync(p) {
    p = norm(p);
    if (nodes.has(p)) return;
    ensureParents(p);
    nodes.set(p, { isDir: true, size: 0, mtimeMs: Date.now() });
    persist(() => store.mkdir(p).catch((e) => {
      if (!isAlreadyExistsErr(e)) throw e;
    }));
  },
  mkdtempSync(prefix) {
    const p = norm(prefix + Math.random().toString(36).slice(2, 8));
    fs.mkdirSync(p);
    return p;
  },

  readFileSync(p) {
    const n = nodes.get(norm(p));
    if (!n || n.isDir) throw err('ENOENT', p);
    if (n.text === undefined) throw err('EIO', p + ' (binary file not held in memory)');
    return n.text;
  },
  writeFileSync: (p, data) => { writeSyncImpl(p, data); },

  statSync(p) {
    const n = nodes.get(norm(p));
    if (!n) throw err('ENOENT', p);
    return makeStat(n);
  },
  readdirSync(p, opts) {
    p = norm(p);
    if (!nodes.has(p)) throw err('ENOENT', p);
    const kids = childrenOf(p);
    if (opts && opts.withFileTypes) return kids.map(([name, n]) => ({ name, isFile: () => !n.isDir, isDirectory: () => n.isDir }));
    return kids.map(([name]) => name);
  },
  unlinkSync(p) {
    p = norm(p);
    if (!nodes.has(p)) return;
    nodes.delete(p);
    persist(() => store.remove(p, false).catch((e) => {
      if (!isNotFoundErr(e)) throw e;
    }));
  },
  rmSync(p) {
    p = norm(p);
    const n = nodes.get(p);
    if (!n) return;
    removeTree(p);
    persist(() => store.remove(p, n.isDir).catch((e) => {
      if (!isNotFoundErr(e)) throw e;
    }));
  },
  renameSync(a, b) {
    a = norm(a); b = norm(b);
    const n = nodes.get(a);
    if (!n) throw err('ENOENT', a);
    nodes.delete(a);
    ensureParents(b);
    nodes.set(b, { ...n, mtimeMs: Date.now() });
    persist(() => store.rename(a, b));
  },
  copyFileSync(a, b) {
    a = norm(a); b = norm(b);
    const n = nodes.get(a);
    if (!n) throw err('ENOENT', a);
    ensureParents(b);
    nodes.set(b, { ...n, mtimeMs: Date.now() });
    persist(() => store.copy(a, b));
  },

  createReadStream(p) {
    const vpath = norm(p);
    return {
      __vpath: vpath,
      on() { return this; },
      once() { return this; },
      destroy() {},
      pipe(dest) { if (dest.__pipeFile) dest.__pipeFile(vpath); return dest; },
    };
  },
  createWriteStream(p) {
    const vpath = norm(p);
    const stream = new EventEmitter();
    const chunks = [];
    let totalBytes = 0;
    let ended = false;
    let destroyed = false;

    stream.path = vpath;
    stream.bytesWritten = 0;
    stream.writableEnded = false;
    stream.destroyed = false;

    stream.write = (chunk, encoding, cb) => {
      if (typeof encoding === 'function') {
        cb = encoding;
        encoding = undefined;
      }
      if (destroyed || ended) {
        if (typeof cb === 'function') cb();
        return false;
      }
      const u8 = chunkToBytes(chunk, encoding);
      if (u8.byteLength > 0) {
        chunks.push(u8);
        totalBytes += u8.byteLength;
        stream.bytesWritten = totalBytes;
      }
      if (typeof cb === 'function') cb();
      return true;
    };

    stream.end = (chunk, encoding, cb) => {
      if (typeof chunk === 'function') {
        cb = chunk;
        chunk = undefined;
        encoding = undefined;
      } else if (typeof encoding === 'function') {
        cb = encoding;
        encoding = undefined;
      }
      if (destroyed) {
        if (typeof cb === 'function') cb();
        return stream;
      }
      if (chunk !== undefined) {
        stream.write(chunk, encoding);
      }
      if (ended) {
        if (typeof cb === 'function') cb();
        return stream;
      }
      ended = true;
      stream.writableEnded = true;
      const combined = new Uint8Array(totalBytes);
      let offset = 0;
      for (const part of chunks) {
        combined.set(part, offset);
        offset += part.byteLength;
      }
      chunks.length = 0;
      writeAsyncStrict(vpath, combined)
        .then(() => {
          if (destroyed) return;
          stream.emit('finish');
          stream.emit('close');
          if (typeof cb === 'function') cb();
        })
        .catch((e) => {
          if (destroyed) return;
          nodes.delete(vpath);
          stream.emit('error', e);
          stream.emit('close');
          if (typeof cb === 'function') cb(e);
        });
      return stream;
    };

    stream.destroy = (errObj) => {
      if (destroyed) return stream;
      destroyed = true;
      stream.destroyed = true;
      chunks.length = 0;
      if (errObj) stream.emit('error', errObj);
      stream.emit('close');
      return stream;
    };

    return stream;
  },
};

fs.promises = {
  stat: async (p) => fs.statSync(p),
  readdir: async (p, opts) => fs.readdirSync(p, opts),
  readFile: async (p) => fs.readFileSync(p),
  writeFile: async (p, data) => { await writeSyncImpl(p, data); },
  unlink: async (p) => {
    try { fs.unlinkSync(p); } catch (e) { if (!isNotFoundErr(e)) throw e; }
  },
  rename: async (a, b) => {
    fs.renameSync(a, b);
    await chain;
  },
  copyFile: async (a, b) => {
    fs.copyFileSync(a, b);
    await chain;
  },
  mkdir: async (p) => {
    try { fs.mkdirSync(p); } catch (e) { if (!isAlreadyExistsErr(e)) throw e; }
  },
  rmdir: async (p) => fs.rmSync(p),
  rm: async (p) => fs.rmSync(p),
  utimes: async (p) => { const n = nodes.get(norm(p)); if (n) n.mtimeMs = Date.now(); },
};

module.exports = fs;
