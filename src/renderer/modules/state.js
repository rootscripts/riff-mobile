
'use strict';

const RIFF_NATIVE_LS_GET = Storage.prototype.getItem;
const RIFF_NATIVE_LS_SET = Storage.prototype.setItem;
const RIFF_NATIVE_LS_REMOVE = Storage.prototype.removeItem;
const RIFF_NATIVE_LS_KEY = Storage.prototype.key;
const RIFF_PROTECTED_ARRAY_KEYS = new Set([
  'devsize_favorites', 'devsize_playlists', 'devsize_history',
  'riff_local_tracks', 'devsize_local_tracks',
  'riff_favorite_artists', 'devsize_custom_presets', 'riff_pinned_playlists',
  'riff_sidebar_pinned_tracks', 'riff_search_history_v2'
]);
const RIFF_IMMEDIATE_FLUSH_KEYS = new Set([
  'devsize_favorites', 'devsize_playlists', 'riff_saved_albums', 'riff_playlist_folders',
  'riff_user_nickname', 'riff_user_avatar'
]);

function isDefaultNicknameVal(str) {
  const s = String(str || '').trim().toLowerCase();
  return !s || s === 'user' || s === 'me';
}

function isNonEmptyArrayJsonStr(str) {
  if (!str || typeof str !== 'string') return false;
  const len = str.length;
  if (len < 3) return false;
  let start = 0;
  let end = len - 1;
  while (start < len && str.charCodeAt(start) <= 32) start++;
  while (end > start && str.charCodeAt(end) <= 32) end--;
  if (end - start < 2 || str.charCodeAt(start) !== 91 || str.charCodeAt(end) !== 93) return false;
  for (let i = start + 1; i < end; i++) {
    if (str.charCodeAt(i) > 32) return true;
  }
  return false;
}

const _riffPendingStorageWrites = new Map();

function cancelPendingStorageWrite(key) {
  const k = String(key);
  const existing = _riffPendingStorageWrites.get(k);
  if (existing) {
    if (existing.timer) clearTimeout(existing.timer);
    _riffPendingStorageWrites.delete(k);
  }
}

function materializePendingStorageWrite(key) {
  const k = String(key);
  const entry = _riffPendingStorageWrites.get(k);
  if (!entry) return undefined;
  if (entry.timer) clearTimeout(entry.timer);
  _riffPendingStorageWrites.delete(k);
  let str = '';
  try {
    const val = typeof entry.factory === 'function' ? entry.factory() : entry.factory;
    str = typeof val === 'string' ? val : JSON.stringify(val);
  } catch (_) {
    return undefined;
  }
  const prevAllow = window.__riffAllowEmptyClear;
  if (entry.allowEmpty) window.__riffAllowEmptyClear = true;
  try {
    window.localStorage.setItem(k, str);
  } catch (_) {
  } finally {
    window.__riffAllowEmptyClear = prevAllow;
  }
  return str;
}

function flushPendingStorageWritesSync() {
  if (_riffPendingStorageWrites.size === 0) return;
  const keys = Array.from(_riffPendingStorageWrites.keys());
  for (let i = 0; i < keys.length; i++) {
    materializePendingStorageWrite(keys[i]);
  }
}

function scheduleStorageWrite(key, valueOrFactory, opts) {
  const k = String(key);
  const prev = _riffPendingStorageWrites.get(k);
  if (prev && prev.timer) clearTimeout(prev.timer);
  const immediate = Boolean(opts && opts.immediate);
  const delay = immediate ? 0 : (opts && typeof opts.delay === 'number' ? Math.max(0, opts.delay) : 750);
  const entry = {
    factory: valueOrFactory,
    allowEmpty: Boolean(opts && opts.allowEmpty),
    timer: null
  };
  entry.timer = setTimeout(() => {
    entry.timer = null;
    materializePendingStorageWrite(k);
  }, delay);
  _riffPendingStorageWrites.set(k, entry);
}

window.scheduleStorageWrite = scheduleStorageWrite;
window.flushPendingStorageWritesSync = flushPendingStorageWritesSync;

function refreshHydratedUiState(mapSource) {
  if (!window.state) return;
  const readKey = (k) => {
    if (mapSource && typeof mapSource === 'object' && typeof mapSource[k] === 'string') return mapSource[k];
    try { return window.localStorage.getItem(k); } catch (_) { return null; }
  };
  const parseArr = (k) => {
    try {
      const raw = readKey(k);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  };
  try {
    let changedFavs = false;
    let changedPls = false;
    if ((!Array.isArray(window.state.favorites) || window.state.favorites.length === 0) && isNonEmptyArrayJsonStr(readKey('devsize_favorites'))) {
      const favs = parseArr('devsize_favorites');
      if (favs.length > 0) {
        window.state.favorites = favs;
        changedFavs = true;
      }
    }
    if ((!Array.isArray(window.state.playlists) || window.state.playlists.length === 0) && isNonEmptyArrayJsonStr(readKey('devsize_playlists'))) {
      const pls = parseArr('devsize_playlists');
      if (pls.length > 0) {
        window.state.playlists = pls;
        changedPls = true;
      }
    }
    if ((!Array.isArray(window.state.history) || window.state.history.length === 0) && isNonEmptyArrayJsonStr(readKey('devsize_history'))) {
      const hist = parseArr('devsize_history');
      if (hist.length > 0) {
        window.state.history = hist;
      }
    }
    if ((!Array.isArray(window.state.localTracks) || window.state.localTracks.length === 0) && isNonEmptyArrayJsonStr(readKey('riff_local_tracks'))) {
      const loc = parseArr('riff_local_tracks');
      if (loc.length > 0) {
        window.state.localTracks = loc;
      }
    }
    if (typeof window.updateFavoritesBadge === 'function') window.updateFavoritesBadge();
    if (typeof window.updateFavoriteIcon === 'function') window.updateFavoriteIcon();
    if (typeof window.updateRpSaveButton === 'function') window.updateRpSaveButton();
    if (changedPls && typeof window.renderPlaylistsList === 'function') window.renderPlaylistsList();
    if ((changedFavs || changedPls) && typeof window.renderSidebarLibraryFeed === 'function') window.renderSidebarLibraryFeed();
    if ((changedFavs || changedPls) && typeof window.renderMobileLibraryView === 'function') window.renderMobileLibraryView();
    if (changedFavs && typeof window.renderFavoritesView === 'function' && window.state.currentView === 'favorites') window.renderFavoritesView();
    if (typeof window.hydrateMobileAccountUI === 'function') window.hydrateMobileAccountUI();
  } catch (_) {}
}

function attachMobileDurableStorage() {
  if (window.__riffMobileDurableAttached) return;
  window.__riffMobileDurableAttached = true;

  const SNAPSHOT_KEY = '__riff_mobile_durable_snapshot_v1__';
  const IDB_NAME = 'riff_mobile_durable_db_v1';
  const IDB_STORE = 'kv';
  let idbPromise = null;

  function openIdb() {
    if (idbPromise) return idbPromise;
    idbPromise = new Promise((resolve) => {
      try {
        if (typeof indexedDB === 'undefined') return resolve(null);
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          try {
            const db = req.result;
            if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
          } catch (_) {}
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
    return idbPromise;
  }

  function getCapPrefs() {
    const cap = window.Capacitor;
    if (!cap || !cap.Plugins) return null;
    return cap.Plugins.Preferences || cap.Plugins.Storage || null;
  }

  function collectLocalStorageSnapshot() {
    const snap = {};
    if (window.__RIFF_STORAGE_MAP__ && typeof window.__RIFF_STORAGE_MAP__ === 'object') {
      for (const [k, v] of Object.entries(window.__RIFF_STORAGE_MAP__)) {
        if (!k || k === SNAPSHOT_KEY || k === 'undefined' || k === 'null' || typeof v !== 'string') continue;
        if (RIFF_PROTECTED_ARRAY_KEYS.has(k) && (v === '[]' || v === '') && window.__riffHydrationComplete !== true) continue;
        snap[k] = v;
      }
    }
    try {
      const len = RIFF_NATIVE_LS_GET ? window.localStorage.length : 0;
      for (let i = 0; i < len; i++) {
        const k = RIFF_NATIVE_LS_KEY.call(window.localStorage, i);
        if (!k || k === SNAPSHOT_KEY || k === 'undefined' || k === 'null') continue;
        const v = RIFF_NATIVE_LS_GET.call(window.localStorage, k);
        if (v !== null) {
          if (RIFF_PROTECTED_ARRAY_KEYS.has(k) && (v === '[]' || v === '')) {
            if (isNonEmptyArrayJsonStr(snap[k]) || window.__riffHydrationComplete !== true) continue;
          }
          if (!Object.prototype.hasOwnProperty.call(snap, k) || isNonEmptyArrayJsonStr(v)) {
            snap[k] = v;
          }
        }
      }
    } catch (_) {}
    return snap;
  }

  let saveTimer = null;
  let saveTimerFast = false;
  function flushMobileDurableNow() {
    flushPendingStorageWritesSync();
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
      saveTimerFast = false;
    }
    const snap = collectLocalStorageSnapshot();
    if (Object.keys(snap).length === 0) return;
    const raw = JSON.stringify(snap);
    const prefs = getCapPrefs();
    if (prefs && typeof prefs.set === 'function') {
      try { prefs.set({ key: SNAPSHOT_KEY, value: raw }); } catch (_) {}
    }
    openIdb().then((db) => {
      if (!db) return;
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(raw, SNAPSHOT_KEY);
      } catch (_) {}
    });
  }

  function scheduleMobileDurableFlush(fast) {
    const wantFast = Boolean(fast);
    if (saveTimer) {
      if (!wantFast || saveTimerFast) return;
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    saveTimerFast = wantFast;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      saveTimerFast = false;
      flushMobileDurableNow();
    }, wantFast ? 250 : 850);
  }

  function restoreSnapshotToLocalStorage(snap) {
    if (!snap || typeof snap !== 'object') return false;
    let restoredAny = false;
    const diskMap = window.__RIFF_STORAGE_MAP__;
    for (const [k, v] of Object.entries(snap)) {
      if (!k || k === SNAPSHOT_KEY || k === 'undefined' || k === 'null' || typeof v !== 'string') continue;
      const curNative = RIFF_NATIVE_LS_GET.call(window.localStorage, k);
      const curMap = diskMap && typeof diskMap === 'object' ? diskMap[k] : null;
      const cur = curMap !== undefined && curMap !== null ? curMap : curNative;
      if (RIFF_PROTECTED_ARRAY_KEYS.has(k)) {
        if (!isNonEmptyArrayJsonStr(cur) && isNonEmptyArrayJsonStr(v)) {
          try { RIFF_NATIVE_LS_SET.call(window.localStorage, k, v); } catch (_) {}
          if (diskMap && typeof diskMap === 'object') diskMap[k] = v;
          restoredAny = true;
        }
      } else if (k === 'riff_user_nickname') {
        if (isDefaultNicknameVal(cur) && !isDefaultNicknameVal(v)) {
          try { RIFF_NATIVE_LS_SET.call(window.localStorage, k, v); } catch (_) {}
          if (diskMap && typeof diskMap === 'object') diskMap[k] = v;
          restoredAny = true;
        }
      } else if ((cur === null || cur === undefined) && v !== null) {
        try { RIFF_NATIVE_LS_SET.call(window.localStorage, k, v); } catch (_) {}
        if (diskMap && typeof diskMap === 'object') diskMap[k] = v;
        restoredAny = true;
      }
    }
    if (restoredAny) {
      if (diskMap && window.electronAPI && typeof window.electronAPI.storageSaveSync === 'function') {
        try { window.electronAPI.storageSaveSync(diskMap); } catch (_) {}
      }
      refreshHydratedUiState(diskMap || snap);
    }
    return restoredAny;
  }

  (async () => {
    let snap = null;
    const prefs = getCapPrefs();
    if (prefs && typeof prefs.get === 'function') {
      try {
        const res = await prefs.get({ key: SNAPSHOT_KEY });
        if (res && res.value) snap = JSON.parse(res.value);
      } catch (_) {}
    }
    if (!snap) {
      const db = await openIdb();
      if (db) {
        snap = await new Promise((resolve) => {
          try {
            const tx = db.transaction(IDB_STORE, 'readonly');
            const req = tx.objectStore(IDB_STORE).get(SNAPSHOT_KEY);
            req.onsuccess = () => {
              try { resolve(req.result ? JSON.parse(req.result) : null); } catch (_) { resolve(null); }
            };
            req.onerror = () => resolve(null);
          } catch (_) {
            resolve(null);
          }
        });
      }
    }
    if (snap) restoreSnapshotToLocalStorage(snap);
    window.__riffHydrationComplete = true;
    flushMobileDurableNow();
  })();

  Storage.prototype.getItem = function(key) {
    if (this === window.localStorage) {
      const k = String(key);
      if (_riffPendingStorageWrites.has(k)) {
        const mat = materializePendingStorageWrite(k);
        if (mat !== undefined) return mat;
      }
    }
    return RIFF_NATIVE_LS_GET.call(this, key);
  };

  Storage.prototype.setItem = function(key, val) {
    const k = String(key);
    const v = String(val);
    if (this === window.localStorage) {
      cancelPendingStorageWrite(k);
      if (k === 'riff_user_nickname' && isDefaultNicknameVal(v) && window.__riffAllowEmptyClear !== true) {
        const prev = RIFF_NATIVE_LS_GET.call(window.localStorage, k);
        if (!isDefaultNicknameVal(prev)) {
          return;
        }
      }
      if ((v === '[]' || v === '') && window.__riffAllowEmptyClear !== true) {
        if (RIFF_PROTECTED_ARRAY_KEYS.has(k)) {
          const prev = RIFF_NATIVE_LS_GET.call(window.localStorage, k);
          if (isNonEmptyArrayJsonStr(prev) || window.__riffHydrationComplete !== true) {
            return;
          }
        } else if (RIFF_IMMEDIATE_FLUSH_KEYS.has(k) && window.__riffHydrationComplete !== true) {
          const prev = RIFF_NATIVE_LS_GET.call(window.localStorage, k);
          if (isNonEmptyArrayJsonStr(prev)) {
            return;
          }
        }
      }
    }
    RIFF_NATIVE_LS_SET.call(this, k, v);
    if (this === window.localStorage) {
      scheduleMobileDurableFlush(RIFF_IMMEDIATE_FLUSH_KEYS.has(k));
    }
  };

  Storage.prototype.removeItem = function(key) {
    if (this === window.localStorage) cancelPendingStorageWrite(key);
    RIFF_NATIVE_LS_REMOVE.call(this, key);
    if (this === window.localStorage) scheduleMobileDurableFlush(false);
  };

  window.__flushMobileDurableNow = flushMobileDurableNow;
  window.__scheduleMobileDurableFlush = scheduleMobileDurableFlush;
  window.flushAsync = scheduleMobileDurableFlush;
  window.flushSync = flushMobileDurableNow;
  window.addEventListener('beforeunload', flushMobileDurableNow);
  window.addEventListener('pagehide', flushMobileDurableNow);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushMobileDurableNow();
  });
}

function attachRiffStorageDaemon() {
  if (!window.electronAPI || typeof window.electronAPI.storageInitSync !== 'function') {
    attachMobileDurableStorage();
    return;
  }
  attachMobileDurableStorage();

  let diskMap = window.__RIFF_STORAGE_MAP__;
  if (!diskMap || typeof diskMap !== 'object') {
    diskMap = {};
    window.__RIFF_STORAGE_MAP__ = diskMap;
  }

  let loadedFromDisk = null;
  try {
    loadedFromDisk = window.electronAPI.storageInitSync();
  } catch (_) {}

  let migrated = false;
  if (loadedFromDisk && typeof loadedFromDisk === 'object') {
    for (const [k, v] of Object.entries(loadedFromDisk)) {
      if (!k || k === 'undefined' || k === 'null' || typeof v !== 'string') continue;
      const cur = diskMap[k];
      if (RIFF_PROTECTED_ARRAY_KEYS.has(k)) {
        if (!isNonEmptyArrayJsonStr(cur) && isNonEmptyArrayJsonStr(v)) {
          diskMap[k] = v;
          try { RIFF_NATIVE_LS_SET.call(window.localStorage, k, v); } catch (_) {}
        } else if (isNonEmptyArrayJsonStr(cur) && !isNonEmptyArrayJsonStr(v)) {
          migrated = true;
        }
      } else if (k === 'riff_user_nickname') {
        if (isDefaultNicknameVal(cur) && !isDefaultNicknameVal(v)) {
          diskMap[k] = v;
          try { RIFF_NATIVE_LS_SET.call(window.localStorage, k, v); } catch (_) {}
        } else if (!isDefaultNicknameVal(cur) && isDefaultNicknameVal(v)) {
          migrated = true;
        }
      } else if (cur === undefined || cur === null) {
        diskMap[k] = v;
        try { RIFF_NATIVE_LS_SET.call(window.localStorage, k, v); } catch (_) {}
      }
    }
  }

  try {
    const len = RIFF_NATIVE_LS_GET ? window.localStorage.length : 0;
    for (let i = 0; i < len; i++) {
      const k = RIFF_NATIVE_LS_KEY.call(window.localStorage, i);
      if (!k || k === '__riff_mobile_durable_snapshot_v1__' || k === 'undefined' || k === 'null') continue;
      const v = RIFF_NATIVE_LS_GET.call(window.localStorage, k);
      if (v === null) continue;
      if (RIFF_PROTECTED_ARRAY_KEYS.has(k)) {
        if (!isNonEmptyArrayJsonStr(diskMap[k]) && isNonEmptyArrayJsonStr(v)) {
          diskMap[k] = v;
          migrated = true;
        }
      } else if (k === 'riff_user_nickname') {
        if (isDefaultNicknameVal(diskMap[k]) && !isDefaultNicknameVal(v)) {
          diskMap[k] = v;
          migrated = true;
        }
      } else if (!Object.prototype.hasOwnProperty.call(diskMap, k)) {
        diskMap[k] = v;
        migrated = true;
      }
    }
  } catch (_) {}

  if (diskMap['undefined']) {
    delete diskMap['undefined'];
    migrated = true;
  }
  if (diskMap['null']) {
    delete diskMap['null'];
    migrated = true;
  }

  window.__riffHydrationComplete = true;

  if (migrated && Object.keys(diskMap).length > 0) {
    try { window.electronAPI.storageSaveSync(diskMap); } catch (_) {}
  }

  refreshHydratedUiState(diskMap);

  if (window.__riffStorageDaemonAttached) return;
  window.__riffStorageDaemonAttached = true;

  let flushTimer = null;
  let flushTimerFast = false;
  function flushAsync(fast) {
    const wantFast = Boolean(fast);
    if (typeof window.__scheduleMobileDurableFlush === 'function') {
      window.__scheduleMobileDurableFlush(wantFast);
    }
    if (flushTimer) {
      if (!wantFast || flushTimerFast) return;
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    flushTimerFast = wantFast;
    flushTimer = setTimeout(() => {
      flushTimer = null;
      flushTimerFast = false;
      flushPendingStorageWritesSync();
      if (window.electronAPI && typeof window.electronAPI.storageSaveBatch === 'function') {
        window.electronAPI.storageSaveBatch(diskMap);
      }
    }, wantFast ? 250 : 850);
  }

  function flushSync() {
    flushPendingStorageWritesSync();
    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
      flushTimerFast = false;
    }
    try {
      if (window.electronAPI && typeof window.electronAPI.storageSaveSync === 'function') {
        window.electronAPI.storageSaveSync(diskMap);
      }
    } catch (_) {}
    try {
      if (typeof window.__flushMobileDurableNow === 'function') {
        window.__flushMobileDurableNow();
      }
    } catch (_) {}
  }

  window.flushAsync = flushAsync;
  window.flushSync = flushSync;

  window.addEventListener('beforeunload', flushSync);
  window.addEventListener('pagehide', flushSync);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushSync();
  });

  Storage.prototype.getItem = function(key) {
    if (this === window.localStorage) {
      const k = String(key);
      if (_riffPendingStorageWrites.has(k)) {
        const mat = materializePendingStorageWrite(k);
        if (mat !== undefined) return mat;
      }
      if (Object.prototype.hasOwnProperty.call(diskMap, k)) return diskMap[k];
      const nativeVal = RIFF_NATIVE_LS_GET.call(window.localStorage, k);
      if (nativeVal !== null) {
        diskMap[k] = nativeVal;
        return nativeVal;
      }
      return null;
    }
    return RIFF_NATIVE_LS_GET.call(this, key);
  };

  Storage.prototype.setItem = function(key, val) {
    if (this === window.localStorage) {
      const k = String(key);
      const v = String(val);
      cancelPendingStorageWrite(k);
      if (k === 'riff_user_nickname' && isDefaultNicknameVal(v) && window.__riffAllowEmptyClear !== true) {
        const prev = diskMap[k] || RIFF_NATIVE_LS_GET.call(window.localStorage, k);
        if (!isDefaultNicknameVal(prev)) {
          return;
        }
      }
      if (RIFF_PROTECTED_ARRAY_KEYS.has(k) && (v === '[]' || v === '') && window.__riffAllowEmptyClear !== true) {
        const prev = diskMap[k] || RIFF_NATIVE_LS_GET.call(window.localStorage, k);
        if (isNonEmptyArrayJsonStr(prev)) {
          return;
        }
      }
      try { RIFF_NATIVE_LS_SET.call(window.localStorage, k, v); } catch (_) {}
      if (diskMap[k] === v) return;
      diskMap[k] = v;
      flushAsync(RIFF_IMMEDIATE_FLUSH_KEYS.has(k));
      return;
    }
    RIFF_NATIVE_LS_SET.call(this, key, val);
  };

  Storage.prototype.removeItem = function(key) {
    if (this === window.localStorage) {
      const k = String(key);
      cancelPendingStorageWrite(k);
      try { RIFF_NATIVE_LS_REMOVE.call(window.localStorage, k); } catch (_) {}
      if (Object.prototype.hasOwnProperty.call(diskMap, k)) {
        delete diskMap[k];
        flushAsync(false);
      }
      return;
    }
    RIFF_NATIVE_LS_REMOVE.call(this, key);
  };

  Storage.prototype.key = function(index) {
    if (this === window.localStorage) {
      const keys = Object.keys(diskMap);
      return keys[index] !== undefined ? keys[index] : null;
    }
    return RIFF_NATIVE_LS_KEY.call(this, index);
  };

  try {
    Object.defineProperty(Storage.prototype, 'length', {
      configurable: true,
      get: function() {
        if (this === window.localStorage) return Object.keys(diskMap).length;
        return 0;
      }
    });
  } catch (_) {}
}

window.__attachRiffStorageDaemon = attachRiffStorageDaemon;
attachRiffStorageDaemon();

  var currentSidebarLibFilter = 'playlists';
  var SIDEBAR_PINNED_TRACKS_KEY = 'riff_sidebar_pinned_tracks';
  var SIDEBAR_LIBRARY_TRACKS_KEY = 'riff_sidebar_library_tracks';
  var PINNED_PLAYLISTS_KEY = 'riff_pinned_playlists';
  var playlistRecsCache = new Map();
  var manualLyricsOffset = 0, manualLyricsTargetOffset = 0, wheelRafId = 0, wheelReturnTimer = null;
  var cachedActiveGapEl = null, cachedTvkScrubber = null, cachedLyricsValidLines = null, cachedLyricsRef = null;

  var state = {
    serverPort: 38472,
    loadToken: 0,
    isWindowVisible: true,
    queueHistory: [],
    vibeTracks: [],
    _autoplayAnchorSeeds: [],
    _autoplayPool: [],
    isLoadingLyrics: false,
    lyricsLoaded: false,
    audioSettings: { speed: 1.0, speedPitch: 1.0, pitch: 0, reverb: 0, distortion: 0, volume: 1.0, echo: 0, eq: { low: 0, mid: 0, high: 0 }, eqBands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    hqSettings: { engine: 'hqmusic-3', preset: 'studio', vocal: 0, air: 0, bass: 0 },
    playlists: [],
    favorites: [],
    localTracks: [],
    history: [],
    queue: [],
    queueIndex: -1,
    currentTrack: null,
    isPlaying: false,
    isShuffle: false
  };
  state.serverPort = state.serverPort || 38472;
  state.loadToken = Number.isFinite(state.loadToken) ? state.loadToken : 0;
  state.isWindowVisible = true;
  state.queueHistory = Array.isArray(state.queueHistory) ? state.queueHistory : [];
  var myWaveCurrentTracks = [];
  var maybeShowYtAuthSheet = async function() {};
  window.maybeShowYtAuthSheet = maybeShowYtAuthSheet;
  window.beginBusy = window.beginBusy || function() {};
  window.endBusy = window.endBusy || function() {};
  try { localStorage.removeItem('riff_stats'); } catch (e) {}

(async () => {
  try {
    if (window.HomeCache && typeof window.HomeCache.init === 'function') {
      await window.HomeCache.init();
      const cachedVibe = window.HomeCache.get('home_vibe') || safeJson('riff_my_wave_cache', []);
      if (cachedVibe && cachedVibe.length > 0) {
        state.vibeTracks = cachedVibe;
        myWaveCurrentTracks = cachedVibe;
      }
      const cachedMixes = window.HomeCache.get('daily_mixes', 24 * 3600 * 1000) || safeJson('riff_daily_mixes', null);
      if (cachedMixes && Array.isArray(cachedMixes.mixes) && cachedMixes.mixes.length > 0) {
        try {
          localStorage.setItem('riff_daily_mixes', JSON.stringify(cachedMixes));
        } catch (_) {}
      }
    }
  } catch (err) {
    console.warn('HomeCache init error:', err);
  }
})();
  var lyricsScrollRaf = 0;
  var gradientRaf = 0;
  var cacheRafId = 0;
  var cacheModal = null;
  var syncState = { active: false, canTap: false, track: null, lines: [], currentIndex: 0 };
  var isDraggingTvkSeek = false;
  var m3c = { canvas: null, ctx: null, img: new Image(), imgReady: false, from: 0, to: 0, start: 0, raf: 0, last: 0, phase: 0, hoverProgress: 0, isHovered: false, rotation: 0, rotRate: 0.25, targetRate: 0.25 };

  var defaultPresets = [
    { id: 'p_default', name: 'Default', settings: { speed: 1.0, speedPitch: 1.0, pitch: 0, reverb: 0, distortion: 0, volume: 1.0, echo: 0, eq: { low: 0, mid: 0, high: 0 }, eqBands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] } },
    { id: 'p_speedup', name: 'Speed up (orig pitch)', settings: { speed: 1.35, speedPitch: 1.0, pitch: 0, reverb: 0, distortion: 0, volume: 1.0, echo: 0, eq: { low: 0, mid: 0, high: 0 }, eqBands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] } },
    { id: 'p_speedup_pitch', name: 'Speed up', settings: { speed: 1.0, speedPitch: 1.30, pitch: 0, reverb: 0, distortion: 0, volume: 1.0, echo: 0, eq: { low: 0, mid: 0, high: 0 }, eqBands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] } },
    { id: 'p_slowed', name: 'Slowed + reverb', settings: { speed: 1.0, speedPitch: 0.82, pitch: 0, reverb: 65, distortion: 0, volume: 1.0, echo: 15, eq: { low: 0, mid: 0, high: 0 }, eqBands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] } },
    { id: 'p_nightcore', name: 'Nightcore', settings: { speed: 1.0, speedPitch: 1.25, pitch: 0, reverb: 20, distortion: 0, volume: 1.0, echo: 0, eq: { low: 0, mid: 0, high: 0 }, eqBands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] } },
    { id: 'p_distortion', name: 'Distortion', settings: { speed: 1.0, speedPitch: 1.0, pitch: 0, reverb: 0, distortion: 75, volume: 1.25, echo: 0, eq: { low: 0, mid: 0, high: 0 }, eqBands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] } }
  ];

  var defaultVfx = {
    ambientGlow: true,
    bassPulse: false,
    vinylSpin: false,
    soundwaveRings: false,
    borderGlow: false,
    particles: false,
    backdropBlur: false,
    crt: false,
    grain: false,
    lyricsSpotlight: false
  };

  function normalizePreset(p) {
    if (!p) return null;
    const s = p.settings || p.values || {};
    const eq = s.eq || {};
    return {
      id: p.id,
      name: p.name || 'preset',
      settings: {
        speed: typeof s.speed === 'number' ? s.speed : 1.0,
        speedPitch: typeof s.speedPitch === 'number' ? s.speedPitch : 1.0,
        pitch: typeof s.pitch === 'number' ? s.pitch : (typeof s.pitchSemitones === 'number' ? s.pitchSemitones : 0),
                          reverb: typeof s.reverb === 'number' ? s.reverb : 0,
                          distortion: typeof s.distortion === 'number' ? s.distortion : 0,
                          volume: typeof s.volume === 'number' ? s.volume : (typeof s.gain === 'number' ? s.gain : 1.0),
                          echo: typeof s.echo === 'number' ? s.echo : 0,
                          eq: {
                            low: typeof eq.low === 'number' ? eq.low : 0,
                            mid: typeof eq.mid === 'number' ? eq.mid : 0,
                            high: typeof eq.high === 'number' ? eq.high : 0
                          },
                          eqBands: Array.isArray(s.eqBands) && s.eqBands.length === 10 ? s.eqBands.map(v => typeof v === 'number' ? v : 0) : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
      }
    };
  }

  function safeJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function safeArray(key) {
    const value = safeJson(key, []);
    return Array.isArray(value) ? value : [];
  }

  var rawCustomPresets = safeArray('devsize_custom_presets');
  var normalizedCustomPresets = rawCustomPresets.map(normalizePreset).filter(Boolean);
window.normalizePreset = normalizePreset;
window.safeJson = safeJson;
window.safeArray = safeArray;

  var savedVolumeRaw = parseFloat(localStorage.getItem('riff_volume'));
  var savedVolume = Number.isFinite(savedVolumeRaw) ? Math.max(0, Math.min(1, savedVolumeRaw)) : 0.85;

  var DEFAULT_AUDIO_SETTINGS = { speed: 1.0, speedPitch: 1.0, pitch: 0, reverb: 0, distortion: 0, volume: 1.0, echo: 0, eq: { low: 0, mid: 0, high: 0 }, eqBands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] };
  var DEFAULT_HQ_SETTINGS = { engine: 'hqmusic-3', preset: 'studio', vocal: 0, air: 0, bass: 0 };
  var soundPersistenceEnabled = localStorage.getItem('riff_persist_sound_settings') === '1';

  function loadSoundSettings() {
    if (!soundPersistenceEnabled) {
      return {
        audioSettings: { ...DEFAULT_AUDIO_SETTINGS, eq: { ...DEFAULT_AUDIO_SETTINGS.eq }, eqBands: [...DEFAULT_AUDIO_SETTINGS.eqBands] },
        hqEnabled: false,
        hqSettings: { ...DEFAULT_HQ_SETTINGS }
      };
    }
    const savedAudio = safeJson('riff_audio_settings', null);
    const savedHq = safeJson('riff_hq_settings', null);
    const audioObj = savedAudio && typeof savedAudio === 'object' ? savedAudio : {};
    const hqObj = savedHq && typeof savedHq === 'object' ? savedHq : {};
    return {
      audioSettings: {
        ...DEFAULT_AUDIO_SETTINGS,
        ...audioObj,
        eq: { ...DEFAULT_AUDIO_SETTINGS.eq, ...(audioObj.eq && typeof audioObj.eq === 'object' ? audioObj.eq : {}) },
        eqBands: Array.isArray(audioObj.eqBands) && audioObj.eqBands.length === 10 ? audioObj.eqBands.map(v => typeof v === 'number' ? v : 0) : [...DEFAULT_AUDIO_SETTINGS.eqBands]
      },
      hqEnabled: localStorage.getItem('riff_hq_enabled') === '1',
      hqSettings: { ...DEFAULT_HQ_SETTINGS, ...hqObj }
    };
  }

  var savedSound = loadSoundSettings();

  var el = {
    btnMinimize: document.getElementById('btn-minimize'),
                          btnMaximize: document.getElementById('btn-maximize'),
                          btnClose: document.getElementById('btn-close'),

                          searchInput: document.getElementById('search-input'),
                          searchClearBtn: document.getElementById('search-clear-btn'),
                          searchIconBtn: document.getElementById('search-icon-btn'),
                          platformYt: document.getElementById('platform-yt'),
                          platformYtm: document.getElementById('platform-ytm'),
                          platformSc: document.getElementById('platform-sc'),

                          navActiveIndicator: document.getElementById('nav-active-indicator'),
                          navDiscover: document.getElementById('nav-discover'),
                          navFavorites: document.getElementById('nav-favorites'),
                          navAlbums: document.getElementById('nav-albums'),
                          navLocal: document.getElementById('nav-local'),
                          navHistory: document.getElementById('nav-history'),
                          navQueue: document.getElementById('nav-queue'),
                          navSettings: document.getElementById('nav-settings'),
                          favoritesCount: document.getElementById('favorites-count'),
                          albumsCount: document.getElementById('albums-count'),
                          localCount: document.getElementById('local-count'),
                          queueCount: document.getElementById('queue-count'),
                          historyCount: document.getElementById('history-count'),

                          presetsContainer: document.getElementById('presets-container'),
                          btnSavePresetDialog: document.getElementById('btn-save-preset-dialog'),
                          savePresetModal: document.getElementById('save-preset-modal'),
                          newPresetName: document.getElementById('new-preset-name'),
                          btnCancelPreset: document.getElementById('btn-cancel-preset'),
                          btnConfirmSavePreset: document.getElementById('btn-confirm-save-preset'),

                          renamePresetModal: document.getElementById('rename-preset-modal'),
                          renamePresetName: document.getElementById('rename-preset-name'),
                          btnCancelRenamePreset: document.getElementById('btn-cancel-rename-preset'),
                          btnConfirmRenamePreset: document.getElementById('btn-confirm-rename-preset'),

                          playlistsList: document.getElementById('playlists-list'),
                          btnNewPlaylist: document.getElementById('btn-new-playlist'),

                          viewDiscover: document.getElementById('view-discover'),
                          viewFavorites: document.getElementById('view-favorites'),
                          viewAlbums: document.getElementById('view-albums'),
                          savedAlbumsGrid: document.getElementById('saved-albums-grid'),
                          viewLocal: document.getElementById('view-local'),
                          viewHistory: document.getElementById('view-history'),
                          viewQueue: document.getElementById('view-queue'),
                          viewPlaylistDetail: document.getElementById('view-playlist-detail'),
                          viewAlbum: document.getElementById('view-album'),
                          viewArtist: document.getElementById('view-artist'),
                          viewSettings: document.getElementById('view-settings'),

                          btnBackAlbum: document.getElementById('btn-back-album'),
                          btnSaveAlbum: document.getElementById('btn-save-album'),
                          albumDetailCover: document.getElementById('album-detail-cover'),
                          albumDetailTitle: document.getElementById('album-detail-title'),
                          albumDetailArtist: document.getElementById('album-detail-artist'),
                          albumDetailCount: document.getElementById('album-detail-count'),
                          btnPlayAlbum: document.getElementById('btn-play-album'),
                          albumTracksList: document.getElementById('album-tracks-list'),

                          btnBackArtist: document.getElementById('btn-back-artist'),
                          artistHeroImg: document.getElementById('artist-hero-img'),
                          artistFansLine: document.getElementById('artist-fans-line'),
                          artistVerifiedBadge: document.getElementById('artist-verified-badge'),
                          artistProfileName: document.getElementById('artist-profile-name'),
                          artistProfileBio: document.getElementById('artist-profile-bio'),
                          btnPlayArtistTracks: document.getElementById('btn-play-artist-tracks'),
                          artistTracksCount: document.getElementById('artist-tracks-count'),
                          artistTracksList: document.getElementById('artist-tracks-list'),

                          discoverEmpty: document.getElementById('discover-empty'),
                          discoverHome: document.getElementById('discover-home'),
                          searchResultsContainer: document.getElementById('search-results-container'),
                          searchResults: document.getElementById('search-results-container'),
                          searchTracksList: document.getElementById('search-tracks-list'),
                          mainContent: document.getElementById('main-content') || document.querySelector('.main-content'),
                          suggestionChips: document.getElementById('suggestion-chips'),

                          favoritesTracksList: document.getElementById('favorites-tracks-list'),
                          favoritesSearchInput: document.getElementById('favorites-search-input'),
                          favoritesSort: document.getElementById('favorites-sort'),
                          localSort: document.getElementById('local-sort'),
                          playlistSearchInput: document.getElementById('playlist-search-input'),
                          playlistSort: document.getElementById('playlist-sort'),
                          favoritesSubtitle: document.getElementById('favorites-subtitle'),
                          localTracksList: document.getElementById('local-tracks-list'),
                          localSearchInput: document.getElementById('local-search-input'),
                          localSubtitle: document.getElementById('local-subtitle'),
                          btnPlayLocal: document.getElementById('btn-play-local'),
                          btnShuffleLocal: document.getElementById('btn-shuffle-local'),
                          btnAddLocal: document.getElementById('btn-add-local') || document.getElementById('btn-add-local-files'),
                          btnAddLocalFiles: document.getElementById('btn-add-local') || document.getElementById('btn-add-local-files'),
                          btnAddLocalFolder: document.getElementById('btn-add-local-folder'),
                          btnAddLocalFilesEmpty: document.getElementById('btn-add-local-files-empty'),
                          localAlbumsRow: document.getElementById('local-albums-row'),
                          historyTracksList: document.getElementById('history-tracks-list'),
                          btnClearHistory: document.getElementById('btn-clear-history'),
                          queueTracksList: document.getElementById('queue-tracks-list'),
                          btnClearQueue: document.getElementById('btn-clear-queue'),
                          playlistTracksList: document.getElementById('playlist-tracks-list'),
                          playlistDetailTitle: document.getElementById('playlist-detail-title'),
                          btnEditPlaylistTitle: document.getElementById('btn-edit-playlist-title'),
                          playlistDetailCount: document.getElementById('playlist-detail-count'),
                          btnBackPlaylists: document.getElementById('btn-back-playlists'),
                          btnPlayPlaylist: document.getElementById('btn-play-playlist'),
                          btnDeletePlaylist: document.getElementById('btn-delete-playlist'),

                          rightPanel: document.getElementById('right-panel'),
                          btnCloseRightPanel: document.getElementById('btn-close-right-panel'),
                          btnToggleLyricsPanel: document.getElementById('btn-toggle-lyrics-panel'),
                          btnPlaybarKaraoke: document.getElementById('btn-playbar-karaoke'),
                          btnLyricsMode: document.getElementById('btn-lyrics-mode'),
                          coverContainer: document.getElementById('cover-container'),
                          rightPanelArtworkBox: document.getElementById('right-panel-artwork-box'),
                          rightPanelCover: document.getElementById('right-panel-cover'),
                          rightPanelFallback: document.getElementById('right-panel-fallback'),
                          rightPanelTitle: document.getElementById('right-panel-title'),
                          rightPanelArtist: document.getElementById('right-panel-artist'),
                          lyricsStatus: document.getElementById('lyrics-status'),
                          lyricsContainer: document.getElementById('lyrics-container'),
                          lyricsHint: document.getElementById('lyrics-hint'),
                          btnTranslateLyrics: document.getElementById('btn-translate-lyrics'),
                          btnTrEnabled: document.getElementById('btn-tr-enabled'),
                          selectTrLang: document.getElementById('select-tr-lang'),
                          btnTrAuto: document.getElementById('btn-tr-auto'),
                          btnTvKaraoke: document.getElementById('btn-tv-karaoke'),
                          tvKaraoke: document.getElementById('tv-karaoke'),
                          tvBg: document.getElementById('tv-bg'),
                          tvCover: document.getElementById('tv-cover'),
                          tvKaraokeContent: document.getElementById('tv-karaoke-content'),
                          tvKaraokeClose: document.getElementById('btn-close-tv-karaoke'),
                          tvKaraokeTitle: document.getElementById('tv-karaoke-title'),
                          tvKaraokeArtist: document.getElementById('tv-karaoke-artist'),
                          tvkTimeCurrent: document.getElementById('tvk-time-current'),
                          tvkTimeDuration: document.getElementById('tvk-time-duration'),
                          tvkSeekSlider: document.getElementById('tvk-seek-slider'),

                          playbar: document.getElementById('playbar'),
                          playbarArtwork: document.getElementById('playbar-artwork'),
                          artworkFallback: document.getElementById('artwork-fallback'),
                          playbarTitle: document.getElementById('playbar-title'),
                          playbarArtist: document.getElementById('playbar-artist'),
                          btnToggleFav: document.getElementById('btn-toggle-fav'),
                          favIcon: document.getElementById('fav-icon'),
                          btnShuffle: document.getElementById('btn-shuffle'),
                          btnPrev: document.getElementById('btn-prev'),
                          btnPlayPause: document.getElementById('btn-play-pause'),
                          playIcon: document.getElementById('play-icon'),
                          pauseIcon: document.getElementById('pause-icon'),
                          playbarSpinner: document.getElementById('playbar-spinner'),
                          btnNext: document.getElementById('btn-next'),
                          btnRepeat: document.getElementById('btn-repeat'),

                          timeCurrent: document.getElementById('time-current'),
                          timeDuration: document.getElementById('time-duration'),
                          scrubberTrack: document.getElementById('scrubber-track'),
                          progressEl: document.getElementById('scrubber-track'),
                          scrubberCanvas: document.getElementById('squiggly-canvas'),
                          ccPlayhead: document.getElementById('cc-playhead'),

                          visualizerCanvas: document.getElementById('visualizer-canvas'),
                          btnOpenSettings: document.getElementById('btn-open-settings'),
                          btnOpenVisualSettings: document.getElementById('btn-open-visual-settings'),
                          settingsModifiedDot: document.getElementById('settings-modified-dot'),
                          btnVolumeMute: document.getElementById('btn-volume-mute'),
                          volumeIcon: document.getElementById('volume-icon'),
                          volumeMutedIcon: document.getElementById('volume-muted-icon'),
                          volumeSlider: document.getElementById('volume-slider'),

                          downloadModal: document.getElementById('download-modal'),
                          btnCloseDownloadModal: document.getElementById('btn-close-download-modal'),
                          btnCancelDownload: document.getElementById('btn-cancel-download'),
                          btnConfirmDownload: document.getElementById('btn-confirm-download'),
                          downloadSpinner: document.getElementById('download-spinner'),
                          downloadBtnText: document.getElementById('download-btn-text'),
                          downloadPreviewThumb: document.getElementById('download-preview-thumb'),
                          downloadPreviewFallback: document.getElementById('download-preview-fallback'),
                          downloadPreviewTitle: document.getElementById('download-preview-title'),
                          downloadPreviewArtist: document.getElementById('download-preview-artist'),
                          btnPlaybarMore: document.getElementById('btn-playbar-more'),
                          btnPlaybarShare: document.getElementById('btn-playbar-share'),

                          audioSettingsModal: document.getElementById('audio-settings-modal'),
                          btnCloseSettings: document.getElementById('btn-close-settings'),
                          sleepTimerStatus: document.getElementById('sleep-timer-status'),

                          btnToggleHqAudio: document.getElementById('toggle-hq-audio'),
                          hqEnhancerCard: document.querySelector('.hq-enhancer-card'),
                          hqPanelWrapper: document.getElementById('hq-panel-wrapper'),
                          hqEngineSelect: document.getElementById('hq-engine-select'),
                          sliderHqVocal: document.getElementById('slider-hq-vocal'),
                          valHqVocal: document.getElementById('val-hq-vocal'),
                          sliderHqAir: document.getElementById('slider-hq-air'),
                          valHqAir: document.getElementById('val-hq-air'),
                          sliderHqBass: document.getElementById('slider-hq-bass'),
                          valHqBass: document.getElementById('val-hq-bass'),
                          hqPresetChips: document.querySelectorAll('.hq-preset-chip'),

                          sliderSpeed: document.getElementById('slider-speed'),
                          valSpeed: document.getElementById('val-speed'),
                          sliderSpeedPitch: document.getElementById('slider-speed-pitch'),
                          valSpeedPitch: document.getElementById('val-speed-pitch'),
                          sliderPitch: document.getElementById('slider-pitch'),
                          valPitch: document.getElementById('val-pitch'),
                          sliderReverb: document.getElementById('slider-reverb'),
                          valReverb: document.getElementById('val-reverb'),
                          sliderDistortion: document.getElementById('slider-distortion'),
                          valDistortion: document.getElementById('val-distortion'),
                          sliderGain: document.getElementById('slider-gain'),
                          valGain: document.getElementById('val-gain'),
                          sliderEcho: document.getElementById('slider-echo'),
                          valEcho: document.getElementById('val-echo'),
                          sliderEqLow: document.getElementById('slider-eq-low'),
                          valEqLow: document.getElementById('val-eq-low'),
                          sliderEqMid: document.getElementById('slider-eq-mid'),
                          valEqMid: document.getElementById('val-eq-mid'),
                          sliderEqHigh: document.getElementById('slider-eq-high'),
                          valEqHigh: document.getElementById('val-eq-high'),
                          eqBands: document.getElementById('eq-bands'),
                          btnResetEqBands: document.getElementById('btn-reset-eq-bands'),
                          btnResetAudio: document.getElementById('btn-reset-audio'),

                          sliderScale: document.getElementById('settings-slider-scale') || document.getElementById('slider-scale'),
                          valScale: document.getElementById('settings-val-scale') || document.getElementById('val-scale'),
                          sliderFontScale: document.getElementById('slider-font-scale'),
                          valFontScale: document.getElementById('val-font-scale'),
                          sliderCornerRadius: document.getElementById('slider-corner-radius'),
                          valCornerRadius: document.getElementById('val-corner-radius'),
                          sliderUiAlpha: document.getElementById('slider-ui-alpha'),
                          valUiAlpha: document.getElementById('val-ui-alpha'),
                          btnResetUiAlpha: document.getElementById('btn-reset-ui-alpha'),
                          sliderPanelBlur: document.getElementById('slider-panel-blur'),
                          valPanelBlur: document.getElementById('val-panel-blur'),
                          btnResetPanelBlur: document.getElementById('btn-reset-panel-blur'),
                          btnPlayBtnBg: document.getElementById('btn-play-btn-bg'),
                          themeModeBtns: document.querySelectorAll('.theme-mode-btn[data-theme-mode]'),
                          themeSwatches: document.querySelectorAll('.theme-swatch'),
                          customColorInput: document.getElementById('settings-custom-color-input'),
                          sliderHue: document.getElementById('slider-theme-hue'),
                          valHue: document.getElementById('val-theme-hue'),
                          sliderIntensity: document.getElementById('slider-theme-intensity'),
                          valIntensity: document.getElementById('val-theme-intensity'),
                          sliderBrightness: document.getElementById('slider-theme-brightness'),
                          valBrightness: document.getElementById('val-theme-brightness'),

                          visualSettingsModal: document.getElementById('visual-settings-modal'),
                          btnCloseVisualSettings: document.getElementById('btn-close-visual-settings'),
                          btnResetVfx: document.getElementById('btn-reset-vfx'),

                          createPlaylistModal: document.getElementById('create-playlist-modal'),
                          newPlaylistInput: document.getElementById('new-playlist-input'),
                          btnCancelNewPlaylist: document.getElementById('btn-cancel-new-playlist'),
                          btnConfirmNewPlaylist: document.getElementById('btn-confirm-new-playlist'),

                          addToPlaylistModal: document.getElementById('add-to-playlist-modal'),
                          playlistPickList: document.getElementById('playlist-pick-list'),
                          btnCancelAddPlaylist: document.getElementById('btn-cancel-add-playlist'),
                          linkImportModal: document.getElementById('link-import-modal'),

                          nativeAudio: document.getElementById('native-audio'),
                          trackLoadingOverlay: document.getElementById('track-loading-overlay'),
                          trackLoadingTitle: document.getElementById('track-loading-title'),
                          trackLoadingSub: document.getElementById('track-loading-sub'),

                          btnAddCustomLyrics: document.getElementById('btn-add-custom-lyrics'),
                          btnSyncLyrics: document.getElementById('btn-sync-lyrics'),
                          btnTvkEditLyrics: document.getElementById('btn-tvk-edit-lyrics'),
                          btnTvkSyncLyrics: document.getElementById('btn-tvk-sync-lyrics'),
                          customLyricsModal: document.getElementById('custom-lyrics-modal'),
                          customLyricsTextarea: document.getElementById('custom-lyrics-textarea'),
                          customLyricsTrackTitle: document.getElementById('custom-lyrics-track-title'),
                          customLyricsTrackArtist: document.getElementById('custom-lyrics-track-artist'),
                          btnCloseCustomLyrics: document.getElementById('btn-close-custom-lyrics'),
                          btnCancelCustomLyrics: document.getElementById('btn-cancel-custom-lyrics'),
                          btnSaveCustomLyrics: document.getElementById('btn-save-custom-lyrics'),
                          syncModeOverlay: document.getElementById('sync-mode-overlay'),
                          syncModeLyrics: document.getElementById('sync-mode-lyrics'),
                          syncProgressText: document.getElementById('sync-progress-text'),
                          btnRestartSync: document.getElementById('btn-restart-sync'),
                          btnSaveSync: document.getElementById('btn-save-sync'),
                          btnCancelSync: document.getElementById('btn-cancel-sync'),

                          btnEditCurrentTrack: document.getElementById('btn-edit-current-track'),
                          renameTrackModal: document.getElementById('rename-track-modal'),
                          inputRenameTitle: document.getElementById('rename-track-title'),
                          inputRenameArtist: document.getElementById('rename-track-artist'),
                          inputRenameAlbum: document.getElementById('rename-track-album'),
                          inputRenameUrl: document.getElementById('rename-track-url'),
                          renameTitleInput: document.getElementById('rename-track-title'),
                          renameArtistInput: document.getElementById('rename-track-artist'),
                          renameAlbumInput: document.getElementById('rename-track-album'),
                          renameUrlInput: document.getElementById('rename-track-url'),
                          btnCancelRenameTrack: document.getElementById('btn-cancel-rename-track'),
                          btnConfirmRenameTrack: document.getElementById('btn-confirm-rename-track'),

                          btnRefreshVibe: document.getElementById('btn-refresh-vibe')
  };

const hydratedFavorites = safeArray('devsize_favorites');
const hydratedPlaylists = safeArray('devsize_playlists');
const hydratedLocalTracks = safeArray('riff_local_tracks');
const hydratedLegacyLocal = safeArray('devsize_local_tracks');
const hydratedHistory = safeArray('devsize_history');
const hydratedQueueState = safeJson('riff_queue_state', null);
const hydratedVfx = safeJson('devsize_vfx', null);

state.audioSettings = (savedSound && savedSound.audioSettings) ? savedSound.audioSettings : (state.audioSettings || { ...DEFAULT_AUDIO_SETTINGS });
state.hqEnabled = Boolean(savedSound && savedSound.hqEnabled);
state.hqSettings = (savedSound && savedSound.hqSettings) ? savedSound.hqSettings : (state.hqSettings || { ...DEFAULT_HQ_SETTINGS });
state.volume = savedVolume;
state.playlists = hydratedPlaylists.length > 0 ? hydratedPlaylists : (Array.isArray(state.playlists) ? state.playlists : []);
state.favorites = hydratedFavorites.length > 0 ? hydratedFavorites : (Array.isArray(state.favorites) ? state.favorites : []);
state.localTracks = hydratedLocalTracks.length > 0 ? hydratedLocalTracks : (hydratedLegacyLocal.length > 0 ? hydratedLegacyLocal : (Array.isArray(state.localTracks) ? state.localTracks : []));
state.history = hydratedHistory.length > 0 ? hydratedHistory : (Array.isArray(state.history) ? state.history : []);
state.customPresets = Array.isArray(normalizedCustomPresets) ? normalizedCustomPresets : [];
state.vfx = (hydratedVfx && typeof hydratedVfx === 'object') ? { ...defaultVfx, ...hydratedVfx } : (state.vfx || { ...defaultVfx });
state.queue = (hydratedQueueState && Array.isArray(hydratedQueueState.queue) && hydratedQueueState.queue.length > 0) ? hydratedQueueState.queue : (Array.isArray(state.queue) ? state.queue : []);
if (hydratedQueueState && Number.isInteger(hydratedQueueState.queueIndex)) state.queueIndex = hydratedQueueState.queueIndex;
state.isShuffle = localStorage.getItem('riff_shuffle') === '1';
state.repeatMode = parseInt(localStorage.getItem('riff_repeat') || '0', 10) || 0;
state.platform = localStorage.getItem('riff_platform') || 'ytmusic';
state.riffFont = localStorage.getItem('riff_font') || 'sf';
state.fontScale = parseInt(localStorage.getItem('riff_font_scale') || '106', 10) || 106;

var EQ_BAND_LABELS = ['32', '64', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'];
window.EQ_BAND_LABELS = EQ_BAND_LABELS;

var SF_FONT_STACK = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Helvetica Neue", sans-serif';
window.SF_FONT_STACK = SF_FONT_STACK;

var pluginListeners = [];
window.pluginListeners = pluginListeners;

var activeStreamRecovery = null;
window.activeStreamRecovery = activeStreamRecovery;

var audioEngine = window.audioEngine || (window.RiffAudioEngine ? new window.RiffAudioEngine() : null);
window.audioEngine = audioEngine;

var selectedFormat = localStorage.getItem('riff_download_format') || 'mp3';
window.selectedFormat = selectedFormat;
var downloadBatch = null;
window.downloadBatch = downloadBatch;
var selectedQuality = '0';
window.selectedQuality = selectedQuality;

window.state = state;

var isDraggingScrubber = false;
window.isDraggingScrubber = isDraggingScrubber;

var isHoveringScrubber = false;
window.isHoveringScrubber = isHoveringScrubber;

var isHoveringTvkScrubber = false;
window.isHoveringTvkScrubber = isHoveringTvkScrubber;

var isDraggingTvkScrubber = false;
window.isDraggingTvkScrubber = isDraggingTvkScrubber;

var isPauseFading = false;
window.isPauseFading = isPauseFading;

var frozenCurTime = 0;
window.frozenCurTime = frozenCurTime;

var trackToDownload = null;
window.trackToDownload = trackToDownload;

var trimDraft = null;
window.trimDraft = trimDraft;

var currentAudioOutputDeviceId = localStorage.getItem('riff_audio_output_device') || 'default';
window.currentAudioOutputDeviceId = currentAudioOutputDeviceId;

var currentWaveFocusedIndex = 0;
window.currentWaveFocusedIndex = currentWaveFocusedIndex;

var customThemes = [];
window.customThemes = customThemes;

var pluginsCache = [];
window.pluginsCache = pluginsCache;

var activeShortcuts = null;
window.activeShortcuts = activeShortcuts;

var streamPrefetchQueue = [];
window.streamPrefetchQueue = streamPrefetchQueue;

var cachedTrackIds = new Set();
window.cachedTrackIds = cachedTrackIds;

var hasDrawnPausedFrame = false;
window.hasDrawnPausedFrame = hasDrawnPausedFrame;

var homeMode = 'normal';
window.homeMode = homeMode;

var isExtendingMyWave = false;
window.isExtendingMyWave = isExtendingMyWave;

var jumpBackCurrentTracks = [];
window.jumpBackCurrentTracks = jumpBackCurrentTracks;

var shuffleProvider = null;
window.shuffleProvider = shuffleProvider;

var smoothFadeToken = 0;
window.smoothFadeToken = smoothFadeToken;

var isAppClosing = false;
window.isAppClosing = isAppClosing;

var isDisableAnimations = localStorage.getItem('riff_disable_animations') === '1';
window.isDisableAnimations = isDisableAnimations;

var scrubProgress = 0;
window.scrubProgress = scrubProgress;

window.el = el;
window.myWaveCurrentTracks = myWaveCurrentTracks;
window.syncState = syncState;
window.m3c = m3c;
window.defaultPresets = defaultPresets;
window.defaultVfx = defaultVfx;
window.DEFAULT_AUDIO_SETTINGS = DEFAULT_AUDIO_SETTINGS;
window.DEFAULT_HQ_SETTINGS = DEFAULT_HQ_SETTINGS;

