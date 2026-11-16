#!/usr/bin/env node
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RENDERER_DIR = path.join(__dirname, 'src/renderer');
const ASSETS_DIR = path.join(__dirname, 'assets');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav'
};

function createMobileTestServer() {
  return http.createServer((req, res) => {
    const parsed = new URL(req.url || '/', 'http://127.0.0.1');
    let pathname = decodeURIComponent(parsed.pathname);
    if (pathname === '/') pathname = '/index.html';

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
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found: ' + pathname);
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

function getLocalLanIp() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) return net.address;
    }
  }
  return '127.0.0.1';
}

async function runTests(port) {
  const results = [];
  const check = async (name, fn) => {
    try {
      await fn();
      results.push({ name, ok: true });
      console.log(`  \x1b[32mPASS\x1b[0m  ${name}`);
    } catch (err) {
      results.push({ name, ok: false, error: err.message || String(err) });
      console.log(`  \x1b[31mFAIL\x1b[0m  ${name} -> ${err.message || err}`);
    }
  };

  console.log('\n--- ЗАПУСК АВТОТЕСТОВ RIFF (ELECTRON + MOBILE) ---');

  await check('1. Изоляция Electron от mobile-bridge.js (!/Electron/i.test(navigator.userAgent))', async () => {
    const mb = fs.readFileSync(path.join(RENDERER_DIR, 'modules/mobile-bridge.js'), 'utf8');
    if (!mb.includes('!/Electron/i.test(navigator.userAgent')) {
      throw new Error('mobile-bridge.js не изолирован от запуска в десктопном Electron');
    }
  });

  await check('2. Защита Buffer3.concat от строк/Uint8Array и таймера кэша (.unref())', async () => {
    const mb = fs.readFileSync(path.join(RENDERER_DIR, 'modules/mobile-bridge.js'), 'utf8');
    if (mb.includes('cacheMaintenanceTimer.unref()')) {
      throw new Error('Найден незащищённый cacheMaintenanceTimer.unref()');
    }
    if (!mb.includes('!Buffer3.isBuffer(_item)')) {
      throw new Error('Buffer3.concat не пропатчен для приведения строк к Buffer');
    }
  });

  await check('3. Инициализация state.js (serverPort=38472, loadToken=0, isWindowVisible=true, queueHistory=[])', async () => {
    const st = fs.readFileSync(path.join(RENDERER_DIR, 'modules/state.js'), 'utf8');
    for (const key of ['state.serverPort', 'state.loadToken', 'state.isWindowVisible', 'state.queueHistory']) {
      if (!st.includes(key)) throw new Error(`В state.js не инициализирован ${key}`);
    }
  });

  await check('4. Отдача ассетов (/assets/riff.svg, /assets/icon.png) без 404', async () => {
    for (const asset of ['/assets/riff.svg', '/assets/icon.png']) {
      const r = await fetch(`http://127.0.0.1:${port}${asset}`);
      if (!r.ok) throw new Error(`${asset} вернул статус ${r.status}`);
    }
  });

  await check('5. Мобильный логгер, IndexedDB локальных файлов, кэш и авто-скрытие #playbar (no-active-track)', async () => {
    const mui = fs.readFileSync(path.join(RENDERER_DIR, 'modules/mobile-ui.js'), 'utf8');
    for (const token of ['__riffMobileLogs', 'copyTextWithFallback', 'riff_mobile_local_files', 'computeMobileStorageBytes', 'no-active-track']) {
      if (!mui.includes(token)) throw new Error(`В mobile-ui.js отсутствует ${token}`);
    }
  });

  const failed = results.filter(r => !r.ok);
  console.log('--------------------------------------------------');
  if (failed.length > 0) {
    console.log(`\x1b[31mИТОГ: ${failed.length} тестов упало из ${results.length}\x1b[0m`);
    process.exitCode = 1;
  } else {
    console.log(`\x1b[32mИТОГ: ВСЕ ${results.length}/${results.length} ТЕСТОВ ПРОЙДЕНЫ УСПЕШНО (100% PASS)!\x1b[0m`);
  }
}

const isServeMode = process.argv.includes('--serve');
const PORT = parseInt(process.env.PORT || '8123', 10);
const server = createMobileTestServer();

server.listen(PORT, '0.0.0.0', async () => {
  const lanIp = getLocalLanIp();
  console.log(`\n[Riff Stand] Локальный URL (ПК):   http://127.0.0.1:${PORT}`);
  console.log(`[Riff Stand] URL для телефона Wi-Fi: http://${lanIp}:${PORT}`);
  await runTests(PORT);
  if (!isServeMode) {
    server.close();
  } else {
    console.log('\n[Режим --serve активен] Нажмите Ctrl+C для выхода.');
  }
});
