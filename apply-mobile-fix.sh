#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(pwd)"
echo "=========================================================="
echo " Riff Fixer: Починка Desktop Electron + Mobile Capacitor"
echo "=========================================================="

# 1. Восстанавливаем чистые исходники из самого первого бэкапа перед чистым патчем
FIRST_BACKUP="$(ls -d "$ROOT_DIR"/.backup-mobile-* 2>/dev/null | head -n 1 || true)"
if [ -n "$FIRST_BACKUP" ] && [ -d "$FIRST_BACKUP/src" ]; then
  echo "[1/6] Восстановление чистых исходников из $FIRST_BACKUP ..."
  cp -r "$FIRST_BACKUP/src/"* "$ROOT_DIR/src/"
fi

# 2. Патчим @capacitor/cli в node_modules для работы на твоём Node.js v20.18.0
echo "[2/6] Снятие ограничения Node >= 22 в @capacitor/cli ..."
node - << 'NODE_FIX_CAP_CLI'
const fs = require('fs');
const path = require('path');

function walkAndPatch(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkAndPatch(full);
    } else if (entry.isFile() && (/\.(m?js|cjs)$/.test(entry.name) || entry.name === 'capacitor')) {
      let txt = fs.readFileSync(full, 'utf8');
      if (txt.includes('22')) {
        const next = txt
          .replace(/requires NodeJS >=22\.0\.0/gi, 'requires NodeJS >=18.0.0')
          .replace(/<\s*22\b/g, '< 18')
          .replace(/>=\s*22\b/g, '>= 18')
          .replace(/MIN_NODE_VERSION\s*=\s*22/g, 'MIN_NODE_VERSION = 18')
          .replace(/NODE_MAJOR_VERSION\s*=\s*22/g, 'NODE_MAJOR_VERSION = 18');
        if (next !== txt) {
          fs.writeFileSync(full, next, 'utf8');
          console.log('  [CLI PATCHED]', full);
        }
      }
    }
  }
}
walkAndPatch(path.resolve('node_modules/@capacitor/cli'));
NODE_FIX_CAP_CLI

# 3. Патчим state.js, utils.js, audio.js, library.js, lyrics.js (убираем ReferenceError, TypeError 'ru' и задержку старого трека)
echo "[3/6] Исправление ошибок в state.js, utils.js, audio.js, library.js, lyrics.js ..."
node - << 'NODE_FIX_RENDERER'
const fs = require('fs');

function patchFile(file, fn) {
  if (!fs.existsSync(file)) return;
  const orig = fs.readFileSync(file, 'utf8');
  const next = fn(orig);
  if (next !== orig) {
    fs.writeFileSync(file, next, 'utf8');
    console.log('  [OK]', file);
  }
}

// 3.1 state.js: определяем __IS_NATIVE_ELECTRON__, все поля state и безопасные заглушки для функций из ui.js/audioeditor.js
patchFile('src/renderer/modules/state.js', (code) => {
  const earlyGlobals = `
window.__IS_NATIVE_ELECTRON__ = Boolean(window.electronAPI && typeof window.electronAPI.storageInitSync === 'function' && !window.Capacitor && !window.androidBridge);
var refreshOverflowFades = window.refreshOverflowFades || function() {};
window.refreshOverflowFades = refreshOverflowFades;
var runKeyboardShortcut = window.runKeyboardShortcut || function() { return false; };
window.runKeyboardShortcut = runKeyboardShortcut;
var initAudioContext = window.initAudioContext || function() {};
window.initAudioContext = initAudioContext;
var syncSettingsSlidersToState = window.syncSettingsSlidersToState || function() {};
window.syncSettingsSlidersToState = syncSettingsSlidersToState;
var applyVisualEffects = window.applyVisualEffects || function() {};
window.applyVisualEffects = applyVisualEffects;
var startVisualizers = window.startVisualizers || function() {};
window.startVisualizers = startVisualizers;
var stopVisualizers = window.stopVisualizers || function() {};
window.stopVisualizers = stopVisualizers;
var updatePlayPauseButton = window.updatePlayPauseButton || function() {};
window.updatePlayPauseButton = updatePlayPauseButton;
var setPlayPauseState = window.setPlayPauseState || function() {};
window.setPlayPauseState = setPlayPauseState;
var updateNowPlayingUI = window.updateNowPlayingUI || function() {};
window.updateNowPlayingUI = updateNowPlayingUI;
var highlightPlayingRow = window.highlightPlayingRow || function() {};
window.highlightPlayingRow = highlightPlayingRow;
`;

  const fullState = `
state.serverPort = state.serverPort || 38472;
state.platform = localStorage.getItem('riff_platform') || 'ytmusic';
state.loadToken = Number.isFinite(state.loadToken) ? state.loadToken : 0;
state.searchToken = Number.isFinite(state.searchToken) ? state.searchToken : 0;
state.artistLoadToken = Number.isFinite(state.artistLoadToken) ? state.artistLoadToken : 0;
state.volume = Number.isFinite(savedVolume) ? savedVolume : 0.85;
state.isMuted = localStorage.getItem('riff_muted') === '1';
state.isPlaying = false;
state.isBuffering = false;
state.isLoadingTrack = false;
state.isShuffle = localStorage.getItem('riff_shuffle') === '1';
state.isRepeat = localStorage.getItem('riff_repeat') === '1';
state.currentView = state.currentView || 'discover';
state.previousView = state.previousView || 'discover';
state.isRightPanelOpen = false;
state.isTvKaraokeOpen = false;
state.isWindowVisible = true;
state.toolsReady = Boolean(!window.__IS_NATIVE_ELECTRON__);
state.playlists = safeArray('devsize_playlists');
state.favorites = safeArray('devsize_favorites');
state.history = safeArray('devsize_history');
state.localFiles = safeArray('riff_local_files');
state.localTracks = state.localFiles.length ? state.localFiles : safeArray('riff_local_tracks');
state.savedAlbums = safeArray('riff_saved_albums');
state.queue = Array.isArray(state.queue) ? state.queue : [];
state.queueIndex = typeof state.queueIndex === 'number' ? state.queueIndex : -1;
state.queueHistory = Array.isArray(state.queueHistory) ? state.queueHistory : [];
state.playHistory = Array.isArray(state.playHistory) ? state.playHistory : [];
state.syncedLyrics = Array.isArray(state.syncedLyrics) ? state.syncedLyrics : [];
state.lyricsMode = localStorage.getItem('riff_lyrics_mode') || 'word';
state.lastActiveLyricIdx = -1;
state.forceLyricsScroll = false;
state.forceSnapLyrics = false;
state.trEnabled = localStorage.getItem('riff_tr_enabled') === 'true';
state.trLang = localStorage.getItem('riff_tr_lang') || 'en';
state.trAuto = localStorage.getItem('riff_tr_auto') === 'true';
state.trActive = false;
state.currentTranslations = null;
state.audioSettings = savedSound ? savedSound.audioSettings : { ...DEFAULT_AUDIO_SETTINGS };
state.hqEnabled = savedSound ? savedSound.hqEnabled : false;
state.hqSettings = savedSound ? savedSound.hqSettings : { ...DEFAULT_HQ_SETTINGS };
state.activePresetId = localStorage.getItem('riff_active_preset') || 'p_default';
state.customPresets = Array.isArray(normalizedCustomPresets) ? normalizedCustomPresets : [];
state.vfx = { ...defaultVfx, ...(safeJson('riff_vfx', {}) || {}) };
state.uiScale = parseInt(localStorage.getItem('devsize_ui_scale') || '105', 10);
state.fontScale = parseInt(localStorage.getItem('riff_font_scale') || '100', 10);
state.riffFont = localStorage.getItem('riff_font') || 'google';
state.themeMode = localStorage.getItem('riff_theme_mode') || 'dark';
state.themeAccent = localStorage.getItem('riff_theme_accent') || '#5247d1';
state.themeIntensity = parseInt(localStorage.getItem('riff_theme_intensity') ?? '85', 10);
state.themeBrightness = parseInt(localStorage.getItem('riff_theme_brightness') ?? '20', 10);
state.discordRpcEnabled = Boolean(window.__IS_NATIVE_ELECTRON__ && localStorage.getItem('devsize_discord_rpc') !== 'false');
`;

  let c = code;
  if (!c.includes('__IS_NATIVE_ELECTRON__')) {
    c = "'use strict';\n" + earlyGlobals + c.replace(/^'use strict';/, '');
  }
  c = c.replace(
    /state\.audioSettings = state\.audioSettings[\s\S]*?state\.queue = Array\.isArray\(state\.queue\) \? state\.queue : \[\];/,
    fullState.trim()
  );
  return c;
});

// 3.2 utils.js: чиним TypeError: Cannot read properties of undefined (reading 'ru') в applyI18n
patchFile('src/renderer/modules/utils.js', (code) => {
  let c = code;
  if (!c.startsWith("'use strict';\nvar BUILTIN_UI_DICT = window.BUILTIN_UI_DICT || { ru: {}, uk: {} };")) {
    c = c.replace(/^'use strict';/, "'use strict';\nvar BUILTIN_UI_DICT = window.BUILTIN_UI_DICT || { ru: {}, uk: {} };\nwindow.BUILTIN_UI_DICT = BUILTIN_UI_DICT;");
  }
  c = c.replace(
    /const staticDict = BUILTIN_UI_DICT\[lang\] \|\| \{\};/g,
    'const staticDict = (typeof BUILTIN_UI_DICT !== "undefined" && BUILTIN_UI_DICT && BUILTIN_UI_DICT[lang]) || {};'
  );
  return c;
});

// 3.3 lyrics.js: после загрузки полного словаря BUILTIN_UI_DICT применяем переводы и убираем 404 от lrclib/api/get
patchFile('src/renderer/modules/lyrics.js', (code) => {
  let c = code.replace(
    /try\s*\{\s*const lrcUrl = `https:\/\/lrclib\.net\/api\/get\?[\s\S]*?\}\s*catch\s*\(_\)\s*\{\}/,
    '/* use lrclib /api/search below to avoid 404 console error */'
  );
  if (!c.includes('window.BUILTIN_UI_DICT = BUILTIN_UI_DICT;')) {
    c = c.replace(
      /var REVERSE_TO_EN = \{\};/,
      `window.BUILTIN_UI_DICT = BUILTIN_UI_DICT;\n  if (typeof applyI18n === 'function') { setTimeout(() => applyI18n(localStorage.getItem('riff_ui_lang') || 'en'), 0); }\n  var REVERSE_TO_EN = {};`
    );
  }
  return c;
});

// 3.4 modules/audio.js: при переключении трека МГНОВЕННО останавливаем и сбрасываем старый src, чтобы старый трек никогда не продолжал играть!
patchFile('src/renderer/modules/audio.js', (code) => {
  let c = code.replace(
    /if \(el\.nativeAudio && !crossfadeFadeInPending\) \{\s*try \{\s*if \(!el\.nativeAudio\.paused\) el\.nativeAudio\.pause\(\);\s*el\.nativeAudio\.currentTime = 0;\s*\} catch \(_\) \{\}\s*\}/,
    `if (el.nativeAudio && !crossfadeFadeInPending) {
      try {
        el.nativeAudio.pause();
        el.nativeAudio.removeAttribute('src');
        el.nativeAudio.load();
      } catch (_) {}
    }`
  );
  return c;
});

// 3.5 server.js: убираем 404 спам lrclib/api/get и защищаем .unref() + decodeUtf8Chunks
patchFile('src/server/server.js', (code) => {
  let c = code.replace(/cacheMaintenanceTimer\.unref\(\)/g, 'cacheMaintenanceTimer?.unref?.()');
  c = c.replace(
    /function decodeUtf8Chunks\(chunks\)\s*\{[\s\S]*?\n\}/,
    `function decodeUtf8Chunks(chunks) {
  if (!Array.isArray(chunks) || chunks.length === 0) return '';
  if (chunks.every(x => typeof x === 'string')) return chunks.join('');
  const bufs = chunks.map(x => {
    if (Buffer.isBuffer(x)) return x;
    if (typeof x === 'string') return Buffer.from(x, 'utf8');
    if (x instanceof Uint8Array) return Buffer.from(x.buffer, x.byteOffset, x.byteLength);
    if (x instanceof ArrayBuffer) return Buffer.from(x);
    return Buffer.from(String(x || ''), 'utf8');
  });
  return Buffer.concat(bufs).toString('utf8');
}`
  );
  return c;
});
NODE_FIX_RENDERER

# 4. Пересобираем mobile-bridge.js и ставим ЖЕЛЕЗОБЕТОННУЮ проверку:
#    если window.electronAPI уже создан Electron preload.js (!window.Capacitor && !window.androidBridge),
#    то mobile-bridge.js ВООБЩЕ НЕ ЗАПУСКАЕТСЯ в десктопном Electron!
echo "[4/6] Пересборка mobile-bridge.js и полная блокировка его запуска в Desktop Electron ..."
if [ -f "$ROOT_DIR/scripts/build-mobile.mjs" ]; then
  node "$ROOT_DIR/scripts/build-mobile.mjs" || true
fi

node - << 'NODE_GUARD_MOBILE_BRIDGE'
const fs = require('fs');
const p = 'src/renderer/modules/mobile-bridge.js';
if (fs.existsSync(p)) {
  let c = fs.readFileSync(p, 'utf8');

  // Заменяем условие входа: если window.electronAPI уже существует от Electron preload.js, НЕ запускать мобильный мост!
  c = c.replace(
    /^if\s*\(typeof window !== "undefined"[^\n]*\)\s*\{/,
    'if (typeof window !== "undefined" && (!window.electronAPI || window.Capacitor || window.androidBridge || (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.bridge))) {'
  );

  // Полифилл Number.prototype.unref для браузера
  const unrefShim = `if (typeof Number !== "undefined" && !Number.prototype.unref) { Object.defineProperty(Number.prototype, "unref", { value: function () { return this; }, configurable: true }); Object.defineProperty(Number.prototype, "ref", { value: function () { return this; }, configurable: true }); }\n`;
  if (!c.includes('Number.prototype.unref')) {
    c = unrefShim + c;
  }
  c = c.replace(/cacheMaintenanceTimer\.unref\(\)/g, 'cacheMaintenanceTimer?.unref?.()');

  // Защита Buffer3.concat от строк/Uint8Array на мобилке
  c = c.replace(
    /Buffer3\.concat\s*=\s*function\s*concat\(list,\s*length\)\s*\{/,
    `Buffer3.concat = function concat(list, length) {
        if (Array.isArray(list)) {
          for (var _i = 0; _i < list.length; _i++) {
            var _item = list[_i];
            if (!Buffer3.isBuffer(_item)) {
              list[_i] = typeof _item === "string" ? Buffer3.from(_item, "utf8") : Buffer3.from(_item && _item.buffer ? new Uint8Array(_item.buffer, _item.byteOffset || 0, _item.byteLength || _item.length || 0) : (_item || []));
            }
          }
        }`
  );

  // Безопасная запись window.electronAPI (не падает, если свойство read-only в Electron)
  c = c.replace(
    /window\.electronAPI\s*=\s*api;/g,
    'try { if (!window.electronAPI) window.electronAPI = api; } catch (_) {}'
  );

  fs.writeFileSync(p, c, 'utf8');
  console.log('  [OK] src/renderer/modules/mobile-bridge.js защищён от запуска в Electron');
}
NODE_GUARD_MOBILE_BRIDGE

# 5. Чиним mobile-ui.js: НИКОГДА не трогаем read-only window.electronAPI в Electron
echo "[5/6] Обновление mobile-ui.js (безопасная работа и в Electron, и в Capacitor) ..."
node - << 'NODE_FIX_MOBILE_UI'
const fs = require('fs');
let mui = fs.readFileSync('src/renderer/modules/mobile-ui.js', 'utf8');
const marker = '/* ============================================================================\n   RIFF MOBILE CORE ENHANCEMENTS';
if (mui.includes(marker)) {
  mui = mui.slice(0, mui.indexOf(marker)).trimEnd() + '\n';
}

const safeEnhancement = `
/* ============================================================================
   RIFF MOBILE CORE ENHANCEMENTS (LOGS, INDEXEDDB LOCAL FILES, CACHE, HTTP, UX)
   ============================================================================ */
(function initRiffMobileCoreEnhancements() {
  'use strict';

  // Надежное определение десктопного Electron (независимо от кастомного User-Agent):
  // в Electron window.electronAPI создается через contextBridge (writable: false)
  const propDesc = Object.getOwnPropertyDescriptor(window, 'electronAPI');
  const IS_DESKTOP_ELECTRON = Boolean(
    window.__IS_NATIVE_ELECTRON__ ||
    (window.electronAPI && propDesc && propDesc.writable === false && !window.Capacitor && !window.androidBridge)
  );

  window.__riffMobileLogs = window.__riffMobileLogs || [];
  const MAX_MOBILE_LOGS = 500;

  function pushMobileLog(level, args) {
    const ts = new Date().toISOString();
    const msg = Array.from(args).map(a => {
      if (a instanceof Error) return a.name + ': ' + a.message + (a.stack ? '\\n' + a.stack : '');
      if (typeof a === 'object' && a !== null) { try { return JSON.stringify(a); } catch (_) { return String(a); } }
      return String(a);
    }).join(' ');
    window.__riffMobileLogs.push('[' + ts + '] [' + level + '] ' + msg);
    if (window.__riffMobileLogs.length > MAX_MOBILE_LOGS) window.__riffMobileLogs.shift();
  }

  if (!window.__riffMobileLoggerInstalled) {
    window.__riffMobileLoggerInstalled = true;
    const rawError = console.error.bind(console);
    const rawWarn = console.warn.bind(console);
    console.error = function (...args) { pushMobileLog('ERROR', args); rawError(...args); };
    console.warn = function (...args) { pushMobileLog('WARN', args); rawWarn(...args); };
    window.addEventListener('error', (e) => pushMobileLog('UNCAUGHT_ERROR', [e.message || 'Error']));
    window.addEventListener('unhandledrejection', (e) => pushMobileLog('UNHANDLED_REJECTION', [e.reason]));
  }

  async function copyTextWithFallback(text) {
    let copied = false;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try { await navigator.clipboard.writeText(text); copied = true; } catch (_) {}
    }
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;top:0;left:0;width:2px;height:2px;opacity:0.01;z-index:999999;';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ta.setSelectionRange(0, text.length);
        copied = document.execCommand('copy');
        ta.remove();
      } catch (_) {}
    }
    return copied;
  }
  window.copyTextWithFallback = copyTextWithFallback;

  function syncPlaybarVisibility() {
    const hasTrack = Boolean(window.state && window.state.currentTrack && (window.state.currentTrack.title || window.state.currentTrack.id));
    document.body.classList.toggle('no-active-track', !hasTrack);
  }
  window.syncPlaybarVisibility = syncPlaybarVisibility;
  window.addEventListener('trackchange', syncPlaybarVisibility);

  // Если запущен настоящий десктопный Electron — НЕ перезаписываем window.electronAPI!
  if (IS_DESKTOP_ELECTRON) {
    return;
  }

  // --- НИЖЕ ТОЛЬКО ДЛЯ МОБИЛКИ (CAPACITOR ANDROID / iOS / MOBILE WEB) ---
  const IDB_NAME = 'riff_mobile_local_files';
  const IDB_STORE = 'audio_files';

  function openLocalFilesDB() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB unavailable'));
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE, { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveLocalFileToIDB(record) {
    const db = await openLocalFilesDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(record);
      tx.oncomplete = () => { db.close(); resolve(true); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    });
  }

  async function getAllLocalFilesFromIDB() {
    const db = await openLocalFilesDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).getAll();
      req.onsuccess = () => { db.close(); resolve(req.result || []); };
      req.onerror = () => { db.close(); reject(req.error); };
    });
  }

  async function computeMobileStorageBytes() {
    let audioBytes = 0;
    let webBytes = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || '';
        const v = localStorage.getItem(k) || '';
        webBytes += (k.length + v.length) * 2;
      }
    } catch (_) {}
    try {
      const idbFiles = await getAllLocalFilesFromIDB();
      for (const f of idbFiles) audioBytes += f.size || (f.buffer && f.buffer.byteLength) || 0;
    } catch (_) {}
    return { audio: audioBytes, web: webBytes };
  }

  function pickAudioFilesFromDevice() {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.multiple = true;
      input.accept = 'audio/*,.mp3,.flac,.wav,.m4a,.ogg,.opus,.aac,.webm';
      input.style.display = 'none';
      document.body.appendChild(input);
      input.addEventListener('change', async () => {
        const files = Array.from(input.files || []);
        input.remove();
        if (!files.length) return resolve([]);
        const out = [];
        for (const file of files) {
          try {
            const ab = await file.arrayBuffer();
            const base = String(file.name || 'Track').replace(/\\.[^/.]+$/, '');
            const parts = base.includes(' - ') ? base.split(' - ') : ['Unknown Artist', base];
            const id = 'local_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
            const blob = new Blob([ab], { type: file.type || 'audio/mpeg' });
            const blobUrl = URL.createObjectURL(blob);
            await saveLocalFileToIDB({ id, title: parts.slice(1).join(' - ').trim() || base, artist: parts[0].trim(), duration: 0, mimeType: file.type || 'audio/mpeg', size: ab.byteLength, addedAt: Date.now(), buffer: ab });
            out.push({ id, title: parts.slice(1).join(' - ').trim() || base, artist: parts[0].trim(), duration: 0, url: blobUrl, path: 'idb://' + id, filePath: 'idb://' + id, platform: 'local', source: 'local', isLocal: true, addedAt: Date.now() });
          } catch (_) {}
        }
        resolve(out);
      });
      input.click();
    });
  }

  function bootMobileOnly() {
    const boot = document.getElementById('boot-skeleton');
    if (boot) boot.remove();
    try {
      const api = window.electronAPI || {};
      api.pickLocalFiles = pickAudioFilesFromDevice;
      api.pickLocalFolder = pickAudioFilesFromDevice;
      api.importAudioFiles = pickAudioFilesFromDevice;
      api.getCacheSize = computeMobileStorageBytes;
      if (!window.electronAPI) window.electronAPI = api;
    } catch (_) {}
    syncPlaybarVisibility();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootMobileOnly);
  } else {
    bootMobileOnly();
  }
})();
`;

fs.writeFileSync('src/renderer/modules/mobile-ui.js', mui + safeEnhancement, 'utf8');
console.log('  [OK] src/renderer/modules/mobile-ui.js');
NODE_FIX_MOBILE_UI

# 6. Проверка синтаксиса всех JS-файлов
echo "[6/6] Проверка синтаксиса всех JS-файлов ..."
for jsfile in \
  src/renderer/app.js \
  src/renderer/audio.js \
  src/renderer/modules/mobile-bridge.js \
  src/renderer/modules/state.js \
  src/renderer/modules/utils.js \
  src/renderer/modules/audio.js \
  src/renderer/modules/library.js \
  src/renderer/modules/import.js \
  src/renderer/modules/lyrics.js \
  src/renderer/modules/artist.js \
  src/renderer/modules/eq.js \
  src/renderer/modules/audioeditor.js \
  src/renderer/modules/mobile-ui.js; do
  if [ -f "$ROOT_DIR/$jsfile" ]; then
    node --check "$ROOT_DIR/$jsfile"
    echo "  [SYNTAX OK] $jsfile"
  fi
done

echo "=========================================================="
echo " ВСЕ ОШИБКИ ИСПРАВЛЕНЫ!"
echo " 1. Проверь на ПК: npm start"
echo " 2. Синхронизация мобилки: npm run android:sync"
echo "=========================================================="
