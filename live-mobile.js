#!/usr/bin/env node
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');

const PORT_LIVE = parseInt(process.env.PORT || '8080', 10);
const RENDERER_DIR = path.join(__dirname, 'src/renderer');
const ASSETS_DIR = path.join(__dirname, 'assets');

(async () => {
  const backend = require('./src/server/server.js');
  const apiPort = await backend.startServer(38472);
  const getToken = () => (typeof backend.getServerToken === 'function' ? backend.getServerToken() : '');

  const sseClients = new Set();
  fs.watch(RENDERER_DIR, { recursive: true }, (eventType, filename) => {
    if (!filename) return;
    const msg = filename.endsWith('.css') ? 'css' : 'reload';
    for (const res of sseClients) {
      try { res.write(`data: ${msg}\n\n`); } catch (_) {}
    }
  });

  const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf'
  };

  const LIVE_INJECT_SCRIPT = `<script>
(function() {
  window.__IS_NATIVE_ELECTRON__ = true;
  window.Capacitor = { getPlatform: () => 'android', isNativePlatform: () => true, Plugins: {} };
  window.electronAPI = {
    getServerPort: async () => window.location.port ? parseInt(window.location.port, 10) : (window.location.protocol === 'https:' ? 443 : 80),
    storageInitSync: () => ({}),
    storageSaveSync: () => {},
    storageSaveBatch: () => {},
    discordRpcSetEnabled: () => {},
    discordRpcUpdate: () => {},
    discordRpcClear: () => {}
  };

  const rewriteUrl = (u) => {
    if (typeof u !== 'string') return u;
    return u.replace(/^https?:\\/\\/(?:127\\.0\\.0\\.1|localhost)(?::(?:\\d+|undefined|null))?\\//i, window.location.origin + '/');
  };

  const origFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    if (typeof input === 'string') input = rewriteUrl(input);
    return origFetch(input, init);
  };

  const audioSrcDesc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src');
  if (audioSrcDesc && audioSrcDesc.set) {
    Object.defineProperty(HTMLMediaElement.prototype, 'src', {
      configurable: true,
      get() { return audioSrcDesc.get.call(this); },
      set(v) { audioSrcDesc.set.call(this, rewriteUrl(String(v))); }
    });
  }

  const es = new EventSource('/__live_reload');
  es.onmessage = (e) => {
    if (e.data === 'css') {
      document.querySelectorAll('link[rel="stylesheet"]').forEach(l => {
        const u = new URL(l.href, location.origin);
        u.searchParams.set('_t', Date.now());
        l.href = u.toString();
      });
    } else if (e.data === 'reload') {
      location.reload();
    }
  };
})();
</script>`;

  const PHONE_FRAME_HTML = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Riff Mobile Live Preview</title>
  <style>
    body { margin: 0; background: #09090b; color: #fff; font-family: system-ui, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; overflow: hidden; }
    .toolbar { display: flex; gap: 12px; align-items: center; margin-bottom: 10px; font-size: 13px; color: #a1a1aa; }
    .toolbar a { color: #fff; background: #27272a; padding: 5px 12px; border-radius: 999px; text-decoration: none; font-weight: 500; }
    .phone { width: 412px; height: 892px; max-height: calc(100vh - 54px); border-radius: 36px; border: 8px solid #27272a; overflow: hidden; box-shadow: 0 25px 60px rgba(0,0,0,0.75); background: #000; }
    iframe { width: 100%; height: 100%; border: none; display: block; }
    @media (max-width: 768px) {
      .toolbar { display: none; }
      .phone { width: 100vw; height: 100dvh; max-height: none; border: none; border-radius: 0; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span>📱 Riff Mobile Live (412×892)</span>
    <a href="/app">Открыть на весь экран</a>
  </div>
  <div class="phone">
    <iframe src="/app"></iframe>
  </div>
</body>
</html>`;

  const server = http.createServer((req, res) => {
    const parsed = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
    let pathname = decodeURIComponent(parsed.pathname);

    if (pathname === '/__live_reload') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive'
      });
      res.write(':\n\n');
      sseClients.add(res);
      req.on('close', () => sseClients.delete(res));
      return;
    }

    if (pathname.startsWith('/api/')) {
      const proxyReq = http.request({
        hostname: '127.0.0.1',
        port: apiPort,
        path: req.url,
        method: req.method,
        headers: {
          ...req.headers,
          host: `127.0.0.1:${apiPort}`,
          origin: `http://127.0.0.1:${apiPort}`,
          'x-riff-token': getToken()
        }
      }, (proxyRes) => {
        res.writeHead(proxyRes.statusCode || 200, proxyRes.headers);
        proxyRes.pipe(res);
      });
      proxyReq.on('error', (e) => {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: e.message }));
      });
      req.pipe(proxyReq);
      return;
    }

    if (pathname === '/') {
      const ua = req.headers['user-agent'] || '';
      if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) {
        res.writeHead(302, { Location: '/app' });
        res.end();
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(PHONE_FRAME_HTML);
      return;
    }

    if (pathname === '/app' || pathname === '/index.html') {
      let html = fs.readFileSync(path.join(RENDERER_DIR, 'index.html'), 'utf8');
      html = html.replace(/<script src="modules\/mobile-bridge\.js"><\/script>/, '');
      html = html.replace('</head>', `${LIVE_INJECT_SCRIPT}\n</head>`);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(html);
      return;
    }

    let filePath;
    if (pathname.startsWith('/assets/')) {
      const rel = pathname.slice('/assets/'.length);
      const inRenderer = path.join(RENDERER_DIR, 'assets', rel);
      const inRoot = path.join(ASSETS_DIR, rel);
      filePath = fs.existsSync(inRenderer) ? inRenderer : inRoot;
    } else {
      filePath = path.join(RENDERER_DIR, pathname);
    }

    if (!filePath || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    fs.createReadStream(filePath).pipe(res);
  });

  server.listen(PORT_LIVE, '0.0.0.0', () => {
    console.log('\n==============================================================');
    console.log(` 🚀 RIFF LIVE SERVER ЗАПУЩЕН (Бэкенд порт: ${apiPort})`);
    console.log('==============================================================');
    console.log(` 💻 На ПК в браузере:  http://127.0.0.1:${PORT_LIVE}`);
    console.log(` 🏠 По IP:             http://10.24.242.233:${PORT_LIVE}`);
    console.log(' 🌐 Создаю прямую HTTPS-ссылку для Samsung...');
    console.log('==============================================================\n');

    const ssh = spawn('ssh', [
      '-i', '/tmp/riff_tunnel_key',
      '-o', 'StrictHostKeyChecking=no',
      '-o', 'UserKnownHostsFile=/dev/null',
      '-o', 'ServerAliveInterval=30',
      '-R', `80:127.0.0.1:${PORT_LIVE}`,
      'nokey@localhost.run'
    ], { stdio: ['ignore', 'pipe', 'pipe'] });

    let printed = false;
    const onTunnelOut = (chunk) => {
      const text = chunk.toString();
      const m = text.match(/https:\/\/[a-z0-9-]+\.lhr\.life/i);
      if (m && !printed) {
        printed = true;
        console.log('\n==============================================================');
        console.log(` 📱 ОТКРОЙ НА SAMSUNG ЭТУ ССЫЛКУ:  ${m[0]}`);
        console.log('==============================================================\n');
      }
    };
    ssh.stdout.on('data', onTunnelOut);
    ssh.stderr.on('data', onTunnelOut);
  });
})();
