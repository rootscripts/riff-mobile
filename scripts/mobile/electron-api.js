const crypto = require('./shims/crypto');
const store = require('./shims/store');
const { Capacitor } = require('@capacitor/core');
const { Share } = require('@capacitor/share');
const { Filesystem, Directory, Encoding } = require('@capacitor/filesystem');

function pickFiles(accept, multiple) {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.multiple = !!multiple;
    input.style.display = 'none';
    input.addEventListener('change', () => { resolve([...input.files]); input.remove(); }, { once: true });
    input.addEventListener('cancel', () => { resolve([]); input.remove(); }, { once: true });
    document.body.appendChild(input);
    input.click();
  });
}

const extOf = (name) => (String(name || '').match(/\.([a-z0-9]+)$/i) || [, 'bin'])[1].toLowerCase();
const noop = () => {};
const asyncNoop = async () => {};
const MOB_THEMES_KEY = 'riff_mobile_themes';
const MOB_PLUGINS_KEY = 'riff_mobile_plugins';
const STORAGE_VPATH = '/data/riff_storage.json';
const LEGACY_STORAGE_VPATH = '/riff_storage.json';

function readStoredList(key) {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch (_) {
    return [];
  }
}

function writeStoredList(key, arr) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, JSON.stringify(Array.isArray(arr) ? arr : []));
  } catch (_) {}
}

module.exports = function createElectronAPI({ ready, port, fs, fileUrlFor }) {
  const visibilityListeners = new Set();
  const mediaCommandListeners = new Set();
  const mediaControlListeners = new Set();
  let fsReady = false;

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      const visible = !document.hidden;
      visibilityListeners.forEach((cb) => { try { cb(visible); } catch (_) {} });
    });
  }

  const platform = Capacitor.getPlatform();

  const api = {
    isWindows: false,
    isMac: false,
    isLinux: false,
    isMobile: true,
    platform,
    serverToken: '',

    minimizeWindow: noop,
    maximizeWindow: noop,
    closeWindow: noop,
    isMaximized: async () => false,
    onWindowStateChange: () => noop,
    onWindowVisibility: (cb) => {
      if (typeof cb !== 'function') return noop;
      visibilityListeners.add(cb);
      return () => visibilityListeners.delete(cb);
    },
    setZoomFactor: noop,
    getZoomFactor: () => 1,
    getServerPort: () => ready.then(() => port),
    getGpuCompositing: async () => 'enabled',
    setHwAccel: noop,
    getHwAccel: async () => true,
    trimMemory: noop,
    setTrayOnClose: noop,
    getTrayOnClose: async () => false,
    toggleMiniWindow: async () => false,
    isMiniWindow: async () => false,
    setAlwaysOnTop: noop,
    setMiniLyrics: noop,
    setWindowButtonsVisible: noop,
    setMediaKeys: noop,
    mediaKeysActive: noop,

    onMediaCommand: (cb) => {
      if (typeof cb !== 'function') return noop;
      mediaCommandListeners.add(cb);
      return () => mediaCommandListeners.delete(cb);
    },
    onMediaControl: (cb) => {
      if (typeof cb !== 'function') return noop;
      mediaControlListeners.add(cb);
      return () => mediaControlListeners.delete(cb);
    },
    _emitMediaCommand: (cmd) => {
      mediaCommandListeners.forEach((cb) => { try { cb(cmd); } catch (_) {} });
    },
    _emitMediaControl: (cmd) => {
      mediaControlListeners.forEach((cb) => { try { cb(cmd); } catch (_) {} });
    },

    welcomeFinish: noop,
    onWelcomeResult: () => noop,
    getLauncherInfo: async () => ({ platform, canInstall: false, installed: true }),
    getPlatformInfo: async () => ({ platform, arch: 'arm64', isMobile: true }),
    restartApp: () => location.reload(),
    quitApp: noop,
    getAppVersion: async () => '0.1.2',
    openExternal: async (url) => {
      if (url && /^https?:\/\//i.test(url)) window.open(url, '_blank', 'noopener');
      return true;
    },

    openAuthWindow: asyncNoop,
    youtubeLogin: async () => ({ success: false }),
    youtubeLogout: async () => ({ success: true }),
    spotifyLogin: async () => ({ success: false }),
    lastfmAuth: async () => ({ success: false }),
    googleAuthStatus: async () => ({ loggedIn: false }),
    googleLogin: async () => ({ success: false }),
    googleLogout: async () => ({ success: true }),
    googleImportLibrary: async () => ({ success: false }),
    youtubePlaybackStatus: async () => ({ loggedIn: false }),
    youtubePlaybackLogout: async () => ({ success: true }),
    onYoutubePlaybackAuth: () => noop,
    onDeepLink: () => noop,

    installUpdate: async () => false,
    checkForUpdates: async () => ({ available: false }),
    onUpdateStatus: () => noop,
    installLauncher: async () => false,
    installUpdateNow: async () => false,
    updateAction: async () => false,

    async pickMedia() {
      const [file] = await pickFiles('image/*,video/mp4,video/webm,.gif', false);
      if (!file) return null;
      await ready;
      const vpath = `/data/backgrounds/bg_${Date.now()}.${extOf(file.name)}`;
      await fs._writeBlob(vpath, file);
      if (!fs.existsSync(vpath)) return null;
      return fileUrlFor(vpath);
    },

    async pickLocalFiles() {
      const files = await pickFiles('audio/*,.mp3,.m4a,.flac,.wav,.aac,.ogg,.opus,.webm', true);
      if (!files || files.length === 0) return [];
      await ready;
      const tracks = [];
      const itemsToAdd = [];

      for (const f of files) {
        const ext = extOf(f.name);
        const hash = crypto._sha1(f.name + f.size).slice(0, 12);
        const id = 'local_' + hash;
        const file = `${id}.${ext}`;
        const target = `/data/library/${file}`;

        if (!fs.existsSync(target) || fs.statSync(target).size !== f.size) {
          await fs._writeBlob(target, f);
        }
        if (!fs.existsSync(target)) continue;

        let rawName = f.name.replace(/\.[^.]+$/, '').trim();
        let cleanName = rawName.replace(/^\d+(?:[.\s-]+)\s*/, '').trim() || rawName || 'Untitled';
        let artist = 'Unknown Artist';
        let title = cleanName;
        const dashIdx = cleanName.indexOf(' - ');
        if (dashIdx !== -1) {
          artist = cleanName.slice(0, dashIdx).trim() || 'Unknown Artist';
          title = cleanName.slice(dashIdx + 3).trim() || cleanName;
        }

        itemsToAdd.push({ id, file, ext, name: rawName });

        const trackUrl = `http://127.0.0.1:${port}/api/library-file?id=${encodeURIComponent(id)}`;
        tracks.push({
          id,
          title,
          artist,
          album: '',
          trackNumber: 0,
          duration: 0,
          path: target,
          filePath: target,
          url: trackUrl,
          thumbnail: '',
          cover: '',
          platform: 'local',
          isLocal: true,
        });
      }

      await fs._flush();

      if (itemsToAdd.length > 0) {
        try {
          await fetch(`http://127.0.0.1:${port}/api/library-add`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-riff-token': api.serverToken || '' },
            body: JSON.stringify({ items: itemsToAdd }),
          });
        } catch (e) {
          console.warn('[pickLocalFiles] Failed to register with library index:', e);
        }
      }

      return tracks;
    },

    async pickLocalFolder() {
      return api.pickLocalFiles();
    },

    async rescanLocalMetadata(paths = []) {
      return [];
    },

    async importAudioFiles() {
      const tracks = await api.pickLocalFiles();
      return tracks.map((t) => ({
        id: t.id,
        file: `${t.id}.${extOf(t.path)}`,
        ext: extOf(t.path),
        name: t.title,
      }));
    },

    async getCacheSize() {
      await ready;
      let audio = 0;
      try {
        for (const n of fs.readdirSync('/data/tracks')) audio += fs.statSync(`/data/tracks/${n}`).size;
      } catch (_) {}
      return { audio, web: 0, total: audio };
    },

    async clearCache() {
      await ready;
      try {
        await fetch(`http://127.0.0.1:${port}/api/clear-offline-library`, {
          method: 'POST',
          headers: { 'x-riff-token': api.serverToken || '' },
        });
      } catch (_) {}
      await fs._flush();
      return true;
    },

    getDataDir: async () => ({ dir: '/data', defaultDir: '/data', isCustom: false }),
    pickDataDir: async () => null,
    setDataDir: async () => ({ success: false, error: 'Storage folder is fixed on Android' }),
    openDataDir: asyncNoop,

    async getDownloadDir() {
      await ready;
      const folder = store.downloadsFolder();
      return { dir: folder && String(folder).startsWith('/data') ? folder : '/data/Downloads', isCustom: false };
    },
    pickDownloadDir: async () => null,
    setDownloadDir: async () => ({ success: false }),
    resetDownloadDir: async () => ({ success: true }),
    openDownloadDir: asyncNoop,

    fileUrl: async (vpath) => {
      await ready;
      return fs.existsSync(vpath) ? fileUrlFor(vpath) : null;
    },

    readCacheFile: async () => null,
    writeCacheFile: async () => true,

    getAudioOutputInfo: async () => ({ device: 'default', sampleRate: 44100, channels: 2 }),
    getGlobalShortcuts: async () => [],
    setGlobalShortcuts: async () => true,
    getMultiInstance: async () => false,
    setMultiInstance: noop,
    setAppProxy: async () => ({ success: true }),

    discordRpcClear: noop,
    discordRpcReconnect: noop,
    discordRpcSetEnabled: noop,
    discordRpcUpdate: noop,

    listPlugins: async () => readStoredList(MOB_PLUGINS_KEY),
    listThemes: async () => readStoredList(MOB_THEMES_KEY),
    installThemeRaw: async (entry) => {
      if (!entry || typeof entry !== 'object') return null;
      const list = readStoredList(MOB_THEMES_KEY);
      const id = entry.id || `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      const next = { ...entry, id };
      const idx = list.findIndex((x) => x && (x.id === id || (next.mktId && x.mktId === next.mktId)));
      if (idx >= 0) list[idx] = next; else list.push(next);
      writeStoredList(MOB_THEMES_KEY, list);
      return next;
    },
    installPluginRaw: async (entry) => {
      if (!entry || typeof entry !== 'object' || !entry.file) return null;
      const list = readStoredList(MOB_PLUGINS_KEY);
      const next = { ...entry };
      const idx = list.findIndex((x) => x && (x.file === next.file || (next.mktId && x.mktId === next.mktId)));
      if (idx >= 0) list[idx] = next; else list.push(next);
      writeStoredList(MOB_PLUGINS_KEY, list);
      return next;
    },
    disableAllPlugins: () => {
      const list = readStoredList(MOB_PLUGINS_KEY);
      list.forEach((x) => { if (x) x.enabled = false; });
      writeStoredList(MOB_PLUGINS_KEY, list);
    },
    disableAllThemes: () => {
      const list = readStoredList(MOB_THEMES_KEY);
      list.forEach((x) => { if (x) x.enabled = false; });
      writeStoredList(MOB_THEMES_KEY, list);
    },
    removePlugin: (file) => {
      writeStoredList(MOB_PLUGINS_KEY, readStoredList(MOB_PLUGINS_KEY).filter((x) => x && x.file !== file));
    },
    removeTheme: (id) => {
      writeStoredList(MOB_THEMES_KEY, readStoredList(MOB_THEMES_KEY).filter((x) => x && x.id !== id));
    },
    setPluginEnabled: (file, enabled) => {
      const list = readStoredList(MOB_PLUGINS_KEY);
      list.forEach((x) => { if (x && x.file === file) x.enabled = !!enabled; });
      writeStoredList(MOB_PLUGINS_KEY, list);
    },
    setThemeEnabled: (id, enabled) => {
      const list = readStoredList(MOB_THEMES_KEY);
      list.forEach((x) => { if (x && x.id === id) x.enabled = !!enabled; });
      writeStoredList(MOB_THEMES_KEY, list);
    },
    async importThemes() {
      const files = await pickFiles('.css,text/css', true);
      if (!files || !files.length) return [];
      const list = readStoredList(MOB_THEMES_KEY);
      const added = [];
      for (const f of files) {
        try {
          const css = await f.text();
          if (!css || css.length > 2 * 1024 * 1024) continue;
          const pick = (k) => {
            const m = css.match(new RegExp('@' + k + '[ \\t]+([^\\r\\n*]+)'));
            return m ? m[1].trim() : '';
          };
          const entry = {
            id: `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
            name: pick('name') || f.name.replace(/\.css$/i, ''),
            author: pick('author'),
            description: pick('description'),
            enabled: false,
            css,
          };
          list.push(entry);
          added.push(entry);
        } catch (_) {}
      }
      if (added.length) writeStoredList(MOB_THEMES_KEY, list);
      return added;
    },
    accountExport: async () => ({ success: false }),
    accountImport: async () => ({ success: false }),

    async getDiagnostics() {
      await ready;
      const w = typeof window !== 'undefined' ? window : {};
      const nav = typeof navigator !== 'undefined' ? navigator : { userAgent: 'unknown' };
      const mem = typeof performance !== 'undefined' && performance.memory
        ? `JSHeap: ${Math.round(performance.memory.usedJSHeapSize / 1048576)}MB / ${Math.round(performance.memory.jsHeapSizeLimit / 1048576)}MB`
        : 'N/A';
      const lines = [
        `=== Riff Mobile Diagnostics ===`,
        `App Version: 0.1.2 (Mobile build)`,
        `Platform: ${platform} (${Capacitor.isNativePlatform() ? 'Native' : 'Web'})`,
        `User-Agent: ${nav.userAgent}`,
        `Screen: ${w.innerWidth || 0}x${w.innerHeight || 0} (DPR: ${w.devicePixelRatio || 1})`,
        `Memory: ${mem}`,
        `Virtual Server: http://127.0.0.1:${port} (ready)`,
        `=== Recent Logs ===`,
        ...(w.RiffLog ? w.RiffLog.getRecent(100) : ['No logs recorded']),
      ];
      return lines.join('\n');
    },

    async openLogsFolder() {
      const diag = await api.getDiagnostics();
      try {
        await navigator.clipboard.writeText(diag);
      } catch (_) {}
      if (Capacitor.isNativePlatform()) {
        try {
          await Share.share({ title: 'Riff Mobile Diagnostics & Logs', text: diag, dialogTitle: 'Share Riff Logs' });
        } catch (_) {}
      }
      try {
        if (typeof showToast === 'function') {
          showToast('Logs and diagnostics copied to clipboard!', 'info');
        } else if (typeof window.showToast === 'function') {
          window.showToast('Logs and diagnostics copied to clipboard!', 'info');
        }
      } catch (_) {}
      return diag;
    },

    async copyLogs() {
      return api.openLogsFolder();
    },

    logError(data) {
      if (window.RiffLog) {
        window.RiffLog.add('error', typeof data === 'object' ? JSON.stringify(data) : String(data));
      }
    },

    async saveTextFile({ defaultName, content } = {}) {
      if (typeof content !== 'string') return { success: false, error: 'Nothing to save' };
      const name = String(defaultName || 'riff.json')
        .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_')
        .replace(/^\.+/, '')
        .slice(0, 120) || 'riff.json';
      if (!Capacitor.isNativePlatform()) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
        a.download = name;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
        return { success: true };
      }
      const loc = { path: `exports/${name}`, directory: Directory.Cache };
      try {
        await Filesystem.writeFile({ ...loc, data: content, encoding: Encoding.UTF8, recursive: true });
        const { uri } = await Filesystem.getUri(loc);
        await Share.share({ title: name, files: [uri], dialogTitle: name });
        return { success: true };
      } catch (e) {
        if (e && /cancel/i.test(String(e.message || e))) return { canceled: true };
        return { success: false, error: 'Failed to export file' };
      } finally {
        setTimeout(() => { Filesystem.deleteFile(loc).catch(() => {}); }, 60000);
      }
    },

    async savePlaylistsJson(playlists) {
      return api.saveTextFile({
        defaultName: 'playlists.json',
        content: JSON.stringify(playlists, null, 2),
      });
    },

    async shareText(title, text) {
      try {
        await Share.share({ title, text, dialogTitle: title });
        return 'shared';
      } catch (e) {
        if (e && /cancel/i.test(String(e.message || e))) return 'cancelled';
        try { await navigator.clipboard.writeText(text); return 'copied'; } catch (_) { return 'failed'; }
      }
    },

    _markFsReady() {
      fsReady = true;
    },

    storageInitSync() {
      try {
        if (fs && typeof fs.readFileSync === 'function') {
          const targetPath = fs.existsSync(STORAGE_VPATH)
            ? STORAGE_VPATH
            : (fs.existsSync(LEGACY_STORAGE_VPATH) ? LEGACY_STORAGE_VPATH : '');
          if (targetPath) {
            const raw = fs.readFileSync(targetPath, 'utf8');
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') return parsed;
          }
        }
      } catch (_) {}
      return {};
    },

    storageSaveSync(data) {
      if (!fsReady) return;
      try {
        if (fs && typeof fs.writeFileSync === 'function') {
          fs.writeFileSync(STORAGE_VPATH, JSON.stringify(data || {}), 'utf8');
        }
      } catch (_) {}
    },

    storageSaveBatch(data) {
      api.storageSaveSync(data);
    },

    async parseBraccatoLyrics(payload) {
      try {
        const raw = payload && typeof payload.raw === 'string' ? payload.raw : '';
        const durationMs = payload && Number.isFinite(Number(payload.durationMs)) && Number(payload.durationMs) > 0
          ? Number(payload.durationMs)
          : 0;
        if (!raw.trim()) {
          return { success: false, format: 'plain', lyrics: [], songwriters: [] };
        }
        const mod = typeof window !== 'undefined' ? window.__riffBraccatoParsers : null;
        if (!mod) {
          return { success: false, format: 'plain', lyrics: [], songwriters: [] };
        }
        const format = typeof mod.detectFormat === 'function' ? mod.detectFormat(raw) : 'plain';
        let lyrics = [];
        let songwriters = [];
        const opts = durationMs > 0
          ? { songDurationMs: durationMs, instrumentalGapMs: 5000 }
          : { instrumentalGapMs: 5000 };
        if (format === 'ttml' && typeof mod.parseTTMLContent === 'function') {
          const parsed = mod.parseTTMLContent(raw, opts);
          lyrics = Array.isArray(parsed && parsed.lyrics) ? parsed.lyrics : [];
          songwriters = Array.isArray(parsed && parsed.songwriters) ? parsed.songwriters : [];
        } else if (format === 'lrc' && typeof mod.parseLRC === 'function') {
          const parsed = mod.parseLRC(raw, opts);
          lyrics = Array.isArray(parsed) ? parsed : (Array.isArray(parsed && parsed.lyrics) ? parsed.lyrics : []);
          songwriters = Array.isArray(parsed && parsed.songwriters) ? parsed.songwriters : [];
        } else if (typeof mod.detectParser === 'function') {
          const parser = mod.detectParser(raw);
          if (parser && typeof parser.parse === 'function') {
            const parsed = parser.parse(raw, opts);
            lyrics = Array.isArray(parsed) ? parsed : (Array.isArray(parsed && parsed.lyrics) ? parsed.lyrics : []);
            songwriters = Array.isArray(parsed && parsed.songwriters) ? parsed.songwriters : [];
          }
        }
        return {
          success: lyrics.length > 0,
          format,
          lyrics,
          songwriters,
        };
      } catch (_) {
        return { success: false, format: 'plain', lyrics: [], songwriters: [] };
      }
    },
  };

  return api;
};
