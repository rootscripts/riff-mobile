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

module.exports = function createElectronAPI({ ready, port, fs, fileUrlFor }) {
  const visibilityListeners = new Set();
  const mediaCommandListeners = new Set();
  const mediaControlListeners = new Set();

  document.addEventListener('visibilitychange', () => {
    const visible = !document.hidden;
    visibilityListeners.forEach((cb) => { try { cb(visible); } catch (_) {} });
  });

  const platform = Capacitor.getPlatform();

  const api = {
    isWindows: false,
    isMac: false,
    isLinux: false,
    isMobile: true,
    platform,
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
    getAppVersion: async () => '0.7.6',
    openExternal: async (url) => {
      if (url && /^https?:\/\//i.test(url)) window.open(url, '_blank', 'noopener');
      return true;
    },
    openAuthWindow: asyncNoop,
    youtubeLogin: async () => ({ success: false }),
    youtubeLogout: async () => ({ success: true }),
    spotifyLogin: async () => ({ success: false }),
    lastfmAuth: async () => ({ success: false }),
    onDeepLink: () => noop,
    installUpdate: async () => false,
    checkForUpdates: async () => ({ available: false }),
    onUpdateStatus: () => noop,

    async pickMedia() {
      const [file] = await pickFiles('image/*,video/mp4,video/webm,.gif', false);
      if (!file) return null;
      await ready;
      const vpath = `/data/backgrounds/bg_${Date.now()}.${extOf(file.name)}`;
      await fs._writeBlob(vpath, file);
      if (!fs.existsSync(vpath)) return null;
      return fileUrlFor(vpath);
    },

    async importAudioFiles() {
      const files = await pickFiles('audio/*,.mp3,.m4a,.flac,.wav,.aac,.ogg,.opus,.webm', true);
      await ready;
      const out = [];
      for (const f of files) {
        const ext = extOf(f.name);
        const id = 'local_' + crypto._sha1(f.name + f.size).slice(0, 12);
        const file = `${id}.${ext}`;
        const target = `/data/library/${file}`;
        if (!fs.existsSync(target) || fs.statSync(target).size !== f.size) await fs._writeBlob(target, f);
        if (!fs.existsSync(target)) continue;
        out.push({ id, file, ext, name: f.name.replace(/\.[^.]+$/, '') });
      }
      await fs._flush();
      return out;
    },

    async getCacheSize() {
      await ready;
      let audio = 0;
      try { for (const n of fs.readdirSync('/data/tracks')) audio += fs.statSync(`/data/tracks/${n}`).size; } catch (_) {}
      return { audio, web: 0, total: audio };
    },

    async clearCache() {
      await ready;
      try { await fetch(`http://127.0.0.1:${port}/api/clear-offline-library`, { method: 'POST' }); } catch (_) {}
      await fs._flush();
      return true;
    },

    getDataDir: async () => ({ dir: '/data', defaultDir: '/data', isCustom: false }),
    pickDataDir: async () => null,
    setDataDir: async () => ({ success: false, error: 'Storage folder is fixed on Android' }),
    openDataDir: asyncNoop,

    async getDownloadDir() {
      await ready;
      return { dir: store.downloadsFolder() || '/data/Downloads', isCustom: false };
    },
    pickDownloadDir: async () => null,
    setDownloadDir: async () => ({ success: false }),
    resetDownloadDir: async () => ({ success: true }),
    openDownloadDir: asyncNoop,

    fileUrl: async (vpath) => {
      await ready;
      return fs.existsSync(vpath) ? fileUrlFor(vpath) : null;
    },

    async saveTextFile({ defaultName, content } = {}) {
      if (typeof content !== 'string') return { success: false, error: 'Nothing to save' };
      const name = String(defaultName || 'riff.json').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').replace(/^\.+/, '').slice(0, 120) || 'riff.json';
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

    async shareText(title, text) {
      try {
        await Share.share({ title, text, dialogTitle: title });
        return 'shared';
      } catch (e) {
        if (e && /cancel/i.test(String(e.message || e))) return 'cancelled';
        try { await navigator.clipboard.writeText(text); return 'copied'; } catch (_) { return 'failed'; }
      }
    },
  };

  return api;
};
