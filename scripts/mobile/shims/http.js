const { EventEmitter } = require('events');
const https = require('./https');

let handler = null;

function dispatch({ url, method = 'GET', headers = {}, body = '', signal }) {
  if (!handler) {
    return Promise.resolve({ status: 503, headers: {}, body: 'server not ready' });
  }
  return new Promise((resolve) => {
    const req = new EventEmitter();
    req.url = url;
    req.method = method.toUpperCase();
    req.headers = {
      host: '127.0.0.1:38472',
      origin: 'http://127.0.0.1:38472',
      ...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])),
    };
    const toReqChunk = () => {
      if (body == null || body === '') return null;
      if (ArrayBuffer.isView(body)) {
        if (body.byteLength === 0) return null;
        return typeof Buffer !== 'undefined' ? Buffer.from(body.buffer, body.byteOffset, body.byteLength) : new Uint8Array(body.buffer, body.byteOffset, body.byteLength);
      }
      if (body instanceof ArrayBuffer) {
        if (body.byteLength === 0) return null;
        return typeof Buffer !== 'undefined' ? Buffer.from(body) : new Uint8Array(body);
      }
      const str = String(body);
      if (!str) return null;
      return typeof Buffer !== 'undefined' ? Buffer.from(str) : str;
    };
    req.pipe = (dest) => { const chunk = toReqChunk(); if (chunk) dest.write(chunk); dest.end(); return dest; };
    req.resume = () => req;
    req.destroy = () => req;

    const res = new EventEmitter();
    const rawChunks = [];
    let hasBinary = false;
    let done = false;
    let onAbort = null;
    const buildBody = () => {
      if (!hasBinary) return rawChunks.join('');
      const parts = rawChunks.map((part) => (typeof part === 'string' ? new TextEncoder().encode(part) : part));
      const total = parts.reduce((sum, p) => sum + p.byteLength, 0);
      const out = new Uint8Array(total);
      let offset = 0;
      for (const p of parts) {
        out.set(p, offset);
        offset += p.byteLength;
      }
      return out;
    };
    const finish = (extra) => {
      if (done) return;
      done = true;
      res.writableEnded = true;
      if (signal && onAbort) {
        try { signal.removeEventListener('abort', onAbort); } catch (_) {}
      }
      if (!extra || !extra.aborted) res.emit('finish');
      res.emit('close');
      resolve({ status: res.statusCode, headers: res._headers, body: buildBody(), ...extra });
    };
    Object.assign(res, {
      statusCode: 200,
      _headers: {},
      headersSent: false,
      writableEnded: false,
      setHeader(k, v) { this._headers[k.toLowerCase()] = v; },
      getHeader(k) { return this._headers[k.toLowerCase()]; },
      writeHead(status, h) {
        this.statusCode = status;
        if (h) for (const [k, v] of Object.entries(h)) this.setHeader(k, v);
        this.headersSent = true;
        return this;
      },
      write(c) {
        if (c == null || done) return true;
        if (typeof c === 'string') {
          rawChunks.push(c);
        } else if (ArrayBuffer.isView(c)) {
          hasBinary = true;
          rawChunks.push(new Uint8Array(c.buffer, c.byteOffset, c.byteLength));
        } else if (c instanceof ArrayBuffer) {
          hasBinary = true;
          rawChunks.push(new Uint8Array(c));
        } else {
          rawChunks.push(String(c));
        }
        return true;
      },
      end(c) { if (c) this.write(c); finish(); },
      destroy() { finish(); },
      __pipeFile(vpath) { finish({ file: vpath }); },
    });

    if (signal) {
      onAbort = () => {
        if (done) return;
        req.emit('aborted');
        req.emit('close');
        finish({ status: 499, aborted: true });
      };
      if (signal.aborted) setTimeout(onAbort, 0); else signal.addEventListener('abort', onAbort, { once: true });
    }
    Promise.resolve(handler(req, res)).catch((e) => {
      if (!res.headersSent) res.writeHead(500);
      res.end(String((e && e.message) || e));
    });
    setTimeout(() => {
      if (done) return;
      const chunk = toReqChunk();
      if (chunk) req.emit('data', chunk);
      req.emit('end');
    }, 0);
  });
}

class Agent {
  constructor(opts = {}) {
    this.options = { ...opts };
    this.defaultPort = 80;
    this.protocol = 'http:';
    this.maxSockets = opts.maxSockets || Infinity;
    this.maxFreeSockets = opts.maxFreeSockets || 256;
    this.keepAlive = !!opts.keepAlive;
  }
  destroy() {}
}

const globalAgent = new Agent();

const STATUS_CODES = {
  100: 'Continue',
  101: 'Switching Protocols',
  200: 'OK',
  201: 'Created',
  202: 'Accepted',
  204: 'No Content',
  206: 'Partial Content',
  301: 'Moved Permanently',
  302: 'Found',
  304: 'Not Modified',
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  405: 'Method Not Allowed',
  408: 'Request Timeout',
  409: 'Conflict',
  416: 'Range Not Satisfiable',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  502: 'Bad Gateway',
  503: 'Service Unavailable',
  504: 'Gateway Timeout'
};

const METHODS = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'];

module.exports = {
  createServer(h) {
    handler = h;
    const server = new EventEmitter();
    server.listening = false;
    server.listen = (port, host, cb) => { server.listening = true; server._port = port; if (cb) setTimeout(cb, 0); return server; };
    server.address = () => ({ port: server._port });
    server.close = (cb) => { server.listening = false; if (cb) setTimeout(cb, 0); };
    return server;
  },
  request: https.request,
  get: https.get,
  dispatch,
  Agent,
  globalAgent,
  STATUS_CODES,
  METHODS,
};

