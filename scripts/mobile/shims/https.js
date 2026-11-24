const { EventEmitter } = require('events');

function normalizeArgs(a, b, c) {
  let url, opts = {}, cb;
  if (typeof a === 'string' || a instanceof URL) {
    url = String(a);
    if (typeof b === 'function') cb = b; else { opts = b || {}; cb = c; }
  } else {
    opts = a || {};
    cb = typeof b === 'function' ? b : c;
    url = `${opts.protocol || 'https:'}//${opts.hostname || opts.host}${opts.path || '/'}`;
  }
  return { url, opts, cb };
}

function request(a, b, c) {
  const { url, opts, cb } = normalizeArgs(a, b, c);
  const req = new EventEmitter();
  const ctrl = new AbortController();
  let body = '';
  let timer = null;
  let sent = false;
  let destroyed = false;
  const armTimeout = (ms) => {
    clearTimeout(timer);
    if (ms) {
      timer = setTimeout(() => {
        if (destroyed) return;
        req.emit('timeout');
        if (!destroyed && req.listenerCount('timeout') === 0) {
          req.destroy(new Error('ETIMEDOUT'));
        }
      }, ms);
    }
  };
  armTimeout(opts.timeout);

  req.setTimeout = (ms, fn) => { if (fn) req.on('timeout', fn); armTimeout(ms); return req; };
  req.write = (c) => { body += typeof c === 'string' ? c : new TextDecoder().decode(c); return true; };
  req.destroy = (e) => {
    if (destroyed) return req;
    destroyed = true;
    clearTimeout(timer);
    ctrl.abort();
    if (e || req.listenerCount('error') > 0) {
      req.emit('error', e || new Error('socket hang up'));
    }
    req.emit('close');
    return req;
  };
  req.end = (c) => {
    if (c) req.write(c);
    if (sent || destroyed) return req;
    sent = true;
    const headers = { ...(opts.headers || {}) };
    delete headers['Content-Length']; delete headers['content-length']; delete headers.host; delete headers.Host;
    const method = (opts.method || 'GET').toUpperCase();
    globalThis.__riffFetch(url, { method, headers, body: method === 'GET' || method === 'HEAD' ? undefined : body, signal: ctrl.signal })
      .then(async (r) => {
        const text = method === 'HEAD' ? '' : await r.text();
        clearTimeout(timer);
        if (destroyed) return;
        const res = new EventEmitter();
        let resDestroyed = false;
        res.statusCode = r.status;
        res.headers = Object.fromEntries([...r.headers.entries()].map(([k, v]) => [k.toLowerCase(), v]));
        res.setEncoding = () => res;
        res.resume = () => res;
        res.destroy = () => {
          if (resDestroyed) return res;
          resDestroyed = true;
          res.emit('close');
          return res;
        };
        res.pipe = (dest) => {
          if (text) dest.write(text);
          dest.end();
          return dest;
        };
        if (cb) cb(res);
        req.emit('response', res);
        setTimeout(() => {
          if (destroyed || resDestroyed) return;
          if (text) res.emit('data', typeof Buffer !== 'undefined' ? Buffer.from(text) : text);
          res.emit('end');
          res.emit('close');
        }, 0);
      })
      .catch((e) => {
        clearTimeout(timer);
        if (destroyed) return;
        if (e && e.name !== 'AbortError' && req.listenerCount('error') > 0) req.emit('error', e);
      });
    return req;
  };
  return req;
}

function get(a, b, c) {
  const req = request(a, b, c);
  req.end();
  return req;
}

class Agent {
  constructor(opts = {}) {
    this.options = { ...opts };
    this.defaultPort = 443;
    this.protocol = 'https:';
    this.maxSockets = opts.maxSockets || Infinity;
    this.maxFreeSockets = opts.maxFreeSockets || 256;
    this.keepAlive = !!opts.keepAlive;
  }
  destroy() {}
}

const globalAgent = new Agent();

module.exports = { request, get, Agent, globalAgent };

