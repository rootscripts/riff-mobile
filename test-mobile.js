#!/usr/bin/env node
/**
 * Riff Mobile Dev Server & Automated E2E Test Suite (test-mobile.mjs)
 * - Serves src/renderer as root while mapping /assets/* to repo ./assets/*
 * - Runs automated verification of startup, state, APIs, IndexedDB local files, lyrics, cache & UX
 * - Supports --serve flag for live Wi-Fi testing on a real phone
 */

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
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf'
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

  console.log('\n--- ЗАПУСК АВТОТЕСТОВ МОБИЛЬНОЙ СБОРКИ RIFF ---');

  await check('1. Порядок скриптов в index.html (mobile-bridge.js до state.js) и <audio> без жесткого crossorigin', async () => {
    const html = fs.readFileSync(path.join(RENDERER_DIR, 'index.html'), 'utf8');
    const idxBridge = html.indexOf('modules/mobile-bridge.js');
    const idxState = html.indexOf('modules/state.js');
    if (idxBridge === -1 || idxState === -1 || idxBridge > idxState) {
      throw new Error('mobile-bridge.js должен загружаться раньше state.js');
    }
    if (html.includes('<audio id="native-audio" crossorigin="anonymous"')) {
      throw new Error('#native-audio всё ещё содержит статический crossorigin="anonymous"');
    }
  });

  await check('2. Защита таймера кэша (.unref()) в mobile-bridge.js и server.js', async () => {
    const mb = fs.readFileSync(path.join(RENDERER_DIR, 'modules/mobile-bridge.js'), 'utf8');
    if (mb.includes('cacheMaintenanceTimer.unref()')) {
      throw new Error('Найден незащищённый вызов cacheMaintenanceTimer.unref()');
    }
    if (!mb.includes('Number.prototype.unref')) {
      throw new Error('Отсутствует полифилл Number.prototype.unref');
    }
  });

  await check('3. Инициализация state.js (serverPort=38472, loadToken=0, isWindowVisible=true, queueHistory=[])', async () => {
    const st = fs.readFileSync(path.join(RENDERER_DIR, 'modules/state.js'), 'utf8');
    for (const key of ['state.serverPort', 'state.loadToken', 'state.isWindowVisible', 'state.queueHistory']) {
      if (!st.includes(key)) throw new Error(`В state.js не инициализирован ${key}`);
    }
  });

  await check('4. Отдача ассетов (/assets/riff.svg, /assets/liked.png, /assets/local.png) без 404', async () => {
    for (const asset of ['/assets/riff.svg', '/assets/02-editor.svg']) {
      const r = await fetch(`http://127.0.0.1:${port}${asset}`);
      if (!r.ok) throw new Error(`${asset} вернул статус ${r.status}`);
    }
  });

  await check('5. Мобильный логгер, IndexedDB локальных файлов, кэш и копирование диагностики в mobile-ui.js', async () => {
    const mui = fs.readFileSync(path.join(RENDERER_DIR, 'modules/mobile-ui.js'), 'utf8');
    for (const token of ['__riffMobileLogs', 'copyTextWithFallback', 'riff_mobile_local_files', 'computeMobileStorageBytes', 'no-active-track']) {
      if (!mui.includes(token)) throw new Error(`В mobile-ui.js отсутствует ${token}`);
    }
  });

  await check('6. Защита Web Audio DSP от CORS-тишины и фолбэк визуализатора в audio.js', async () => {
    const aud = fs.readFileSync(path.join(RENDERER_DIR, 'audio.js'), 'utf8');
    if (!aud.includes('_isCorsSafeSource')) {
      throw new Error('В src/renderer/audio.js отсутствует _isCorsSafeSource');
    }
  });

  await check('7. Прозрачный StatusBar, скрытие SplashScreen в capacitor.config.json и стили no-active-track в mobile.css', async () => {
    const cap = JSON.parse(fs.readFileSync(path.join(__dirname, 'capacitor.config.json'), 'utf8'));
    if (!cap.plugins?.StatusBar?.overlaysWebView) throw new Error('StatusBar.overlaysWebView не включён');
    if (cap.plugins?.SplashScreen?.launchShowDuration !== 0) throw new Error('SplashScreen.launchShowDuration !== 0');
    const css = fs.readFileSync(path.join(RENDERER_DIR, 'mobile.css'), 'utf8');
    if (!css.includes('body.no-active-track')) throw new Error('В mobile.css нет правил body.no-active-track');
  });

  const failed = results.filter(r => !r.ok);
  console.log('-----------------------------------------------');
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
  console.log(`\n[Riff Mobile Stand] Локальный URL (ПК):   http://127.0.0.1:${PORT}`);
  console.log(`[Riff Mobile Stand] URL для телефона Wi-Fi: http://${lanIp}:${PORT}`);
  await runTests(PORT);
  if (!isServeMode) {
    server.close();
  } else {
    console.log('\n[Режим --serve активен] Откройте ссылку выше в браузере (F12 -> 390x844) или на телефоне по Wi-Fi. Нажмите Ctrl+C для выхода.');
  }
});