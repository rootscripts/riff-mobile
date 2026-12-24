(function () {
  'use strict';

  const DEFAULT_PORT = 48321;
  const PROBE_TIMEOUT_MS = 600;
  const SAVED_PING_TIMEOUT_MS = 1400;
  const ACTION_TIMEOUT_MS = 6000;
  const MERGE_TIMEOUT_MS = 18000;
  const KEY_LAST_IP = 'riff_lan_sync_last_ip';
  const KEY_SAVED_IPS = 'riff_lan_sync_saved_ips';
  const KEY_DEVICE_ID = 'riff_lan_sync_device_id';
  const FALLBACK_SUBNETS = ['192.168.1', '192.168.0', '192.168.43', '10.24.242', '10.0.0'];

  const ICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke-width="1.5" class="solar solar-monitor-smartphone-bold"><path d="M14 2H10C6.22876 2 4.34315 2 3.17157 3.17157C2 4.34315 2 6.22876 2 10V11C2 11.5516 2 12.0494 2.00652 12.5H12.6017C12.7054 11.8207 12.9376 11.1127 13.5251 10.5251C14.1432 9.90708 14.8946 9.68219 15.6056 9.5866C16.2512 9.4998 17.0449 9.49989 17.9105 9.49999H18.0895C18.9551 9.49989 19.7488 9.4998 20.3944 9.5866C20.9315 9.65881 21.4917 9.80481 22 10.1383V10C22 6.22876 22 4.34315 20.8284 3.17157C19.6569 2 17.7712 2 14 2Z" fill="currentColor"/><path d="M2.87868 16.1213C3.75736 17 5.17157 17 8 17H11.25V21H8C7.58579 21 7.25 21.3358 7.25 21.75C7.25 22.1642 7.58579 22.5 8 22.5H13.5505L13.5251 22.4749C12.9071 21.8568 12.6822 21.1054 12.5866 20.3944C12.4998 19.7488 12.4999 18.9551 12.5 18.0895V14.9105C12.4999 14.4116 12.4999 13.9365 12.5165 13.5H2.03835C2.10893 14.7579 2.30938 15.552 2.87868 16.1213Z" fill="currentColor"/><path d="M22 15V18C22 19.8856 22 20.8284 21.4142 21.4142C20.8284 22 19.8856 22 18 22C16.1144 22 15.1716 22 14.5858 21.4142C14 20.8284 14 19.8856 14 18V15C14 13.1144 14 12.1716 14.5858 11.5858C15.1716 11 16.1144 11 18 11C19.8856 11 20.8284 11 21.4142 11.5858C22 12.1716 22 13.1144 22 15ZM16.25 20C16.25 19.5858 16.5858 19.25 17 19.25H19C19.4142 19.25 19.75 19.5858 19.75 20C19.75 20.4142 19.4142 20.75 19 20.75H17C16.5858 20.75 16.25 20.4142 16.25 20Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor"/></svg>';
  const SPINNER_SVG = '<svg class="riff-g-spinner" viewBox="0 0 24 24" width="16" height="16" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="38 22"></circle></svg>';
  const CLOSE_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
  const ERR_SVG = '<svg class="lan-sync-error-icon" viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22ZM12 7.25C12.4142 7.25 12.75 7.58579 12.75 8V12.5C12.75 12.9142 12.4142 13.25 12 13.25C11.5858 13.25 11.25 12.9142 11.25 12.5V8C11.25 7.58579 11.5858 7.25 12 7.25ZM12 17C12.5523 17 13 16.5523 13 16C13 15.4477 12.5523 15 12 15C11.4477 15 11 15.4477 11 16C11 16.5523 11.4477 17 12 17Z"/></svg>';
  const OK_SVG = '<svg class="lan-sync-success-icon" viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22ZM16.0303 9.53033C16.3232 9.23744 16.3232 8.76256 16.0303 8.46967C15.7374 8.17678 15.2626 8.17678 14.9697 8.46967L10.75 12.6893L9.03033 10.9697C8.73744 10.6768 8.26256 10.6768 7.96967 10.9697C7.67678 11.2626 7.67678 11.7374 7.96967 12.0303L10.2197 14.2803C10.5126 14.5732 10.9874 14.5732 11.2803 14.2803L16.0303 9.53033Z"/></svg>';

  const devices = new Map();
  let activeDeviceKey = '';
  let syncStatus = 'idle';
  let scanRunId = 0;
  let isScanning = false;
  let ownLocalIp = '';
  let sheetBackdrop = null;
  let sheetEl = null;

  function tr(en, ru) {
    try {
      if (typeof window.t === 'function') {
        const probe = String(window.t('Settings') || '');
        if (/[а-яё]/i.test(probe)) return ru || en;
        const mapped = window.t(en);
        if (mapped && mapped !== en) return mapped;
      }
    } catch (_) {}
    return en;
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getDeviceId() {
    try {
      let id = localStorage.getItem(KEY_DEVICE_ID);
      if (!id) {
        id = 'mob_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
        localStorage.setItem(KEY_DEVICE_ID, id);
      }
      return id;
    } catch (_) {
      return 'mob_riff';
    }
  }

  function getDeviceName() {
    try {
      const nick = (localStorage.getItem('riff_user_nickname') || '').trim();
      if (nick && nick.toLowerCase() !== 'user') return nick + ' (Mobile)';
    } catch (_) {}
    return 'Riff Mobile';
  }

  function parseHostPort(raw) {
    let clean = String(raw || '').trim();
    clean = clean.replace(/^https?:\/\//i, '');
    clean = clean.split('/')[0].trim();
    if (!clean) return null;
    let ip = clean;
    let port = DEFAULT_PORT;
    const colon = clean.lastIndexOf(':');
    if (colon > 0) {
      const p = parseInt(clean.slice(colon + 1), 10);
      if (p > 0 && p <= 65535) {
        ip = clean.slice(0, colon);
        port = p;
      }
    }
    if (!ip || !/^[a-zA-Z0-9._-]+$/.test(ip)) return null;
    return { ip, port };
  }

  function formatHostPort(ip, port) {
    return Number(port) && Number(port) !== DEFAULT_PORT ? `${ip}:${port}` : ip;
  }

  function getSavedIps() {
    const out = [];
    const push = (val) => {
      const parsed = parseHostPort(val);
      if (!parsed) return;
      const key = `${parsed.ip}:${parsed.port}`;
      if (!out.some((x) => `${x.ip}:${x.port}` === key)) out.push(parsed);
    };
    try {
      const last = localStorage.getItem(KEY_LAST_IP);
      if (last) push(last);
      const raw = JSON.parse(localStorage.getItem(KEY_SAVED_IPS) || '[]');
      if (Array.isArray(raw)) raw.forEach(push);
    } catch (_) {}
    return out;
  }

  function rememberIp(ip, port) {
    const clean = formatHostPort(ip, port);
    try {
      localStorage.setItem(KEY_LAST_IP, clean);
      const list = getSavedIps().map((x) => formatHostPort(x.ip, x.port));
      const next = [clean, ...list.filter((x) => x !== clean)].slice(0, 8);
      localStorage.setItem(KEY_SAVED_IPS, JSON.stringify(next));
    } catch (_) {}
    syncIpInputs(clean);
  }

  function syncIpInputs(val) {
    const sheetInp = document.getElementById('lan-sheet-ip-input');
    const accInp = document.getElementById('lan-acc-ip-input');
    if (sheetInp && document.activeElement !== sheetInp) sheetInp.value = val;
    if (accInp && document.activeElement !== accInp) accInp.value = val;
  }

  function isPrivateIpv4(ip) {
    if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) return false;
    if (ip.startsWith('192.168.') || ip.startsWith('10.')) return true;
    return /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip);
  }

  function subnetPrefixOf(ip) {
    if (!isPrivateIpv4(ip)) return '';
    const parts = ip.split('.');
    return `${parts[0]}.${parts[1]}.${parts[2]}`;
  }

  let lanInfoPlugin = null;

  function getLanInfoPlugin() {
    const cap = window.Capacitor;
    if (!cap || typeof cap.isNativePlatform !== 'function' || !cap.isNativePlatform()) return null;
    if (lanInfoPlugin) return lanInfoPlugin;
    if (cap.Plugins && cap.Plugins.LanInfo) lanInfoPlugin = cap.Plugins.LanInfo;
    else if (typeof cap.registerPlugin === 'function') lanInfoPlugin = cap.registerPlugin('LanInfo');
    return lanInfoPlugin;
  }

  async function detectNativeLan() {
    try {
      const plugin = getLanInfoPlugin();
      if (!plugin || typeof plugin.getLocalIPv4 !== 'function') return [];
      let timer = null;
      const res = await Promise.race([
        plugin.getLocalIPv4().catch(() => null),
        new Promise((resolve) => { timer = setTimeout(() => resolve(null), 900); })
      ]);
      clearTimeout(timer);
      const list = res && Array.isArray(res.interfaces) ? res.interfaces : [];
      const score = (n) => {
        const name = String(n || '').toLowerCase();
        if (/^(rmnet|ccmni|pdp|tun|ppp|clat|v4-|dummy|ipsec|seth|qmi)/.test(name)) return 9;
        if (/^(wlan|wifi|wl|eth|en)/.test(name)) return 0;
        if (/^(ap|swlan|softap|p2p)/.test(name)) return 2;
        return 1;
      };
      return list
        .filter((x) => x && isPrivateIpv4(String(x.address || '')) && score(x.name) < 9)
        .sort((a, b) => score(a.name) - score(b.name));
    } catch (_) {
      return [];
    }
  }

  function prefixesForIface(addr, prefixLength) {
    const base = subnetPrefixOf(addr);
    if (!base) return [];
    const out = [base];
    const len = Number(prefixLength) || 24;
    if (len >= 24 || len < 16) return out;
    const parts = addr.split('.').map(Number);
    const span = Math.pow(2, 24 - len);
    const start = parts[2] - (parts[2] % span);
    const end = start + span - 1;
    for (let d = 1; d <= 2 && out.length < 5; d++) {
      if (parts[2] + d <= end) out.push(`${parts[0]}.${parts[1]}.${parts[2] + d}`);
      if (parts[2] - d >= start) out.push(`${parts[0]}.${parts[1]}.${parts[2] - d}`);
    }
    return out.slice(0, 5);
  }

  function detectWebRtcIp() {
    return new Promise((resolve) => {
      const RTCPeer = window.RTCPeerConnection || window.webkitRTCPeerConnection || window.mozRTCPeerConnection;
      if (!RTCPeer) return resolve('');
      let done = false;
      let pc = null;
      const finish = (ip) => {
        if (done) return;
        done = true;
        if (pc) {
          try { pc.onicecandidate = null; pc.close(); } catch (_) {}
        }
        resolve(ip || '');
      };
      const timer = setTimeout(() => finish(''), 480);
      try {
        pc = new RTCPeer({ iceServers: [] });
        pc.createDataChannel('riff-lan');
        pc.onicecandidate = (ev) => {
          const cand = ev && ev.candidate && ev.candidate.candidate;
          if (!cand) return;
          const m = cand.match(/\b(\d{1,3}(?:\.\d{1,3}){3})\b/);
          if (m && isPrivateIpv4(m[1])) {
            clearTimeout(timer);
            ownLocalIp = m[1];
            finish(m[1]);
          }
        };
        pc.createOffer()
          .then((offer) => pc.setLocalDescription(offer))
          .catch(() => {
            clearTimeout(timer);
            finish('');
          });
      } catch (_) {
        clearTimeout(timer);
        finish('');
      }
    });
  }

  async function lanRequest(ip, port, reqPath, method, bodyObj, timeoutMs) {
    const url = `http://${ip}:${Number(port) || DEFAULT_PORT}${reqPath}`;
    const m = (method || 'GET').toUpperCase();
    const headers = { Accept: 'application/json' };
    if (bodyObj !== null && bodyObj !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    const ms = Number(timeoutMs) || ACTION_TIMEOUT_MS;
    const cap = window.Capacitor;
    const capHttp = cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform() && cap.Plugins && cap.Plugins.CapacitorHttp;
    if (capHttp && typeof capHttp.request === 'function') {
      const reqOpts = {
        url,
        method: m,
        headers,
        connectTimeout: ms,
        readTimeout: ms,
        responseType: 'text'
      };
      if (bodyObj !== null && bodyObj !== undefined && m !== 'GET') {
        reqOpts.data = bodyObj;
      }
      let timer = null;
      const race = Promise.race([
        capHttp.request(reqOpts),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('Connection timed out')), ms + 320);
        })
      ]);
      try {
        const res = await race;
        const status = Number(res && res.status) || 0;
        let parsed = null;
        if (typeof res.data === 'string') {
          try { parsed = res.data ? JSON.parse(res.data) : {}; } catch (_) { parsed = null; }
        } else if (res && res.data && typeof res.data === 'object') {
          parsed = res.data;
        }
        if (status >= 200 && status < 300 && parsed !== null) return parsed;
        throw new Error((parsed && parsed.error) || (status ? `HTTP ${status}` : 'Device unreachable'));
      } finally {
        clearTimeout(timer);
      }
    }

    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    let timer = null;
    const fetchOpts = {
      method: m,
      headers,
      cache: 'no-store'
    };
    if (ctrl) fetchOpts.signal = ctrl.signal;
    if (bodyObj !== null && bodyObj !== undefined && m !== 'GET') {
      fetchOpts.body = JSON.stringify(bodyObj);
    }
    const race = Promise.race([
      fetch(url, fetchOpts),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          if (ctrl) try { ctrl.abort(); } catch (_) {}
          reject(new Error('Connection timed out'));
        }, ms);
      })
    ]);
    try {
      const res = await race;
      let parsed = null;
      try { parsed = await res.json(); } catch (_) { parsed = null; }
      if (res.ok && parsed !== null) return parsed;
      throw new Error((parsed && parsed.error) || `HTTP ${res.status || 0}`);
    } catch (err) {
      if (err && err.name === 'AbortError') throw new Error('Connection timed out');
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  async function pingHost(ip, port, timeoutMs) {
    const data = await lanRequest(ip, port, '/riff-sync/ping', 'GET', null, timeoutMs || PROBE_TIMEOUT_MS);
    if (!data || data.app !== 'riff') {
      throw new Error('Not a Riff desktop server');
    }
    const actualPort = Number(data.port) || Number(port) || DEFAULT_PORT;
    const key = `${ip}:${actualPort}`;
    const dev = {
      key,
      id: data.id || key,
      name: data.deviceName || data.name || ip,
      ip,
      port: actualPort,
      platform: data.platform || 'desktop',
      version: data.version || '',
      nowPlaying: data.nowPlaying || null,
      lastSeen: Date.now()
    };
    devices.set(key, dev);
    activeDeviceKey = key;
    return dev;
  }

  function setStatus(nextStatus) {
    syncStatus = nextStatus;
    const isConn = nextStatus === 'connected';
    const isErr = nextStatus === 'error';
    const targets = [
      document.getElementById('btn-tvk-lan-sync'),
      document.getElementById('lan-sheet-icon'),
      document.getElementById('lan-acc-icon')
    ];
    targets.forEach((node) => {
      if (!node) return;
      node.classList.toggle('is-connected', isConn);
      node.classList.toggle('is-error', isErr);
    });
    const tvkLabel = document.getElementById('tvk-lan-sync-label');
    if (tvkLabel) {
      const activeDev = activeDeviceKey ? devices.get(activeDeviceKey) : null;
      tvkLabel.textContent = isConn && activeDev ? activeDev.name : '';
    }
  }

  function setButtonLoading(btn, loading) {
    if (!btn) return;
    btn.classList.toggle('is-loading', Boolean(loading));
    btn.setAttribute('aria-busy', loading ? 'true' : 'false');
  }

  function showRowFeedback(errEl, okEl, kind, message) {
    if (errEl) {
      const txt = errEl.querySelector('.lan-sync-error-text');
      if (kind === 'error' && message) {
        if (txt) txt.textContent = message;
        errEl.classList.add('visible');
      } else {
        errEl.classList.remove('visible');
      }
    }
    if (okEl) {
      const txt = okEl.querySelector('.lan-sync-success-text');
      if (kind === 'success' && message) {
        if (txt) txt.textContent = message;
        okEl.classList.add('visible');
      } else {
        okEl.classList.remove('visible');
      }
    }
  }

  function setSheetFeedback(kind, msg) {
    showRowFeedback(
      document.getElementById('lan-sheet-error'),
      document.getElementById('lan-sheet-success'),
      kind,
      msg
    );
  }

  function setAccFeedback(kind, msg) {
    showRowFeedback(
      document.getElementById('lan-acc-error'),
      document.getElementById('lan-acc-success'),
      kind,
      msg
    );
  }

  function normalizeErr(err) {
    const raw = String((err && err.message) || err || '').trim();
    if (!raw || /failed to fetch|networkerror|load failed|err_connection|econnrefused|ehostunreach/i.test(raw)) {
      return tr('Cannot reach Desktop Riff. Check IP and Wi-Fi.', 'Не удалось подключиться к Riff на ПК. Проверьте IP и Wi-Fi.');
    }
    if (/timed?\s*out/i.test(raw)) {
      return tr('Connection timed out. Make sure Desktop Riff is open.', 'Время ожидания истекло. Убедитесь, что Riff открыт на ПК.');
    }
    if (/invalid ip/i.test(raw)) {
      return tr('Enter a valid IP address (e.g. 10.24.242.233)', 'Введите корректный IP-адрес (например, 10.24.242.233)');
    }
    return raw;
  }

  function getTrackKey(track) {
    if (!track) return '';
    try {
      if (typeof window.getTrackCanonicalId === 'function') {
        const cid = window.getTrackCanonicalId(track);
        if (cid) return cid;
      }
    } catch (_) {}
    if (track.id) return `${track.platform || 'yt'}:${track.id}`;
    const a = String(track.artist || '').toLowerCase().trim();
    const t = String(track.title || '').toLowerCase().trim();
    return a || t ? `${a}::${t}` : '';
  }

  function tracksMatch(a, b) {
    if (!a || !b) return false;
    try {
      if (typeof window.isSameTrack === 'function') return Boolean(window.isSameTrack(a, b));
    } catch (_) {}
    const ka = getTrackKey(a);
    const kb = getTrackKey(b);
    return Boolean(ka && kb && ka === kb);
  }

  function getLocalFavorites() {
    if (window.state && Array.isArray(window.state.favorites)) return window.state.favorites;
    try {
      const parsed = JSON.parse(localStorage.getItem('devsize_favorites') || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function getLocalPlaylists() {
    if (window.state && Array.isArray(window.state.playlists)) return window.state.playlists;
    try {
      const parsed = JSON.parse(localStorage.getItem('devsize_playlists') || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function applyAdditiveAccountMerge(remoteFavorites, remotePlaylists) {
    const localFavs = getLocalFavorites().slice();
    const localPls = getLocalPlaylists().map((pl) => ({
      ...pl,
      tracks: Array.isArray(pl && pl.tracks) ? pl.tracks.slice() : []
    }));

    let addedTracks = 0;
    let addedPlaylists = 0;

    if (Array.isArray(remoteFavorites)) {
      for (const trk of remoteFavorites) {
        if (!trk || !trk.title) continue;
        if (localFavs.some((existing) => tracksMatch(existing, trk))) continue;
        localFavs.push({ ...trk });
        addedTracks++;
      }
    }

    if (Array.isArray(remotePlaylists)) {
      for (const rpl of remotePlaylists) {
        if (!rpl || !rpl.name) continue;
        const rNameNorm = String(rpl.name).trim().toLowerCase();
        const rTracks = Array.isArray(rpl.tracks) ? rpl.tracks.filter((x) => x && x.title) : [];
        let target = localPls.find((p) => (rpl.id && p.id === rpl.id) || (p.name && String(p.name).trim().toLowerCase() === rNameNorm));
        if (target) {
          if (!target.cover && rpl.cover) target.cover = rpl.cover;
          for (const trk of rTracks) {
            if (target.tracks.some((existing) => tracksMatch(existing, trk))) continue;
            target.tracks.push({ ...trk });
            addedTracks++;
          }
        } else {
          const newPl = {
            id: rpl.id || ('pl_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7)),
            name: String(rpl.name).trim(),
            cover: rpl.cover || '',
            createdAt: rpl.createdAt || Date.now(),
            tracks: rTracks.map((x) => ({ ...x }))
          };
          localPls.push(newPl);
          addedPlaylists++;
          addedTracks += newPl.tracks.length;
        }
      }
    }

    if (window.state) {
      window.state.favorites = localFavs;
      window.state.playlists = localPls;
      if (typeof window.invalidateFavoritesIndex === 'function') window.invalidateFavoritesIndex();
    }
    try {
      localStorage.setItem('devsize_favorites', JSON.stringify(localFavs));
      localStorage.setItem('devsize_playlists', JSON.stringify(localPls));
    } catch (_) {}

    try { if (typeof window.updateFavoritesBadge === 'function') window.updateFavoritesBadge(); } catch (_) {}
    try { if (typeof window.updateFavoriteIcon === 'function') window.updateFavoriteIcon(); } catch (_) {}
    try { if (typeof window.updateRpSaveButton === 'function') window.updateRpSaveButton(); } catch (_) {}
    try { if (typeof window.renderPlaylistsList === 'function') window.renderPlaylistsList(); } catch (_) {}
    try { if (window.state && window.state.currentView === 'favorites' && typeof window.renderFavoritesView === 'function') window.renderFavoritesView(); } catch (_) {}
    try { if (typeof window.renderMobileLibraryView === 'function') window.renderMobileLibraryView(); } catch (_) {}
    try { if (typeof window.renderSidebarLibraryFeed === 'function') window.renderSidebarLibraryFeed(); } catch (_) {}
    try { if (typeof window.flushSync === 'function') window.flushSync(); } catch (_) {}

    return { addedTracks, addedPlaylists };
  }

  async function performAccountMerge(ip, port) {
    const payload = {
      id: getDeviceId(),
      deviceName: getDeviceName(),
      platform: 'mobile',
      ip: ownLocalIp || '',
      port: DEFAULT_PORT,
      favorites: getLocalFavorites(),
      playlists: getLocalPlaylists()
    };
    const res = await lanRequest(ip, port, '/riff-sync/merge-account', 'POST', payload, MERGE_TIMEOUT_MS);
    if (!res || res.ok === false) {
      throw new Error((res && res.error) || 'Account merge failed');
    }
    const localResult = applyAdditiveAccountMerge(res.favorites, res.playlists);
    const totalTracks = Math.max(localResult.addedTracks, Number(res.addedTracks) || 0);
    const totalPlaylists = Math.max(localResult.addedPlaylists, Number(res.addedPlaylists) || 0);
    rememberIp(ip, port);
    setStatus('connected');
    if (totalTracks > 0 || totalPlaylists > 0) {
      return tr(
        `Merged: +${totalTracks} tracks, +${totalPlaylists} playlists`,
        `Объединено: +${totalTracks} треков, +${totalPlaylists} плейлистов`
      );
    }
    return tr('Library synced. Everything is up to date.', 'Библиотека синхронизирована. Все треки уже актуальны.');
  }

  async function sendPlaybackToDevice(dev, btn) {
    const st = window.state || {};
    const track = st.currentTrack;
    if (!track) {
      setSheetFeedback('error', tr('No track is currently playing on mobile.', 'На телефоне сейчас ничего не играет.'));
      return;
    }
    setButtonLoading(btn, true);
    setSheetFeedback('', '');
    try {
      const audio = (window.el && window.el.nativeAudio) || document.getElementById('native-audio');
      const curTime = audio && Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
      const isPlaying = Boolean(st.isPlaying || (audio && !audio.paused && !audio.ended));
      const queue = Array.isArray(st.queue) && st.queue.length ? st.queue.slice(0, 100) : [track];
      const queueIndex = typeof st.queueIndex === 'number' && st.queueIndex >= 0 ? st.queueIndex : 0;
      const res = await lanRequest(dev.ip, dev.port, '/riff-sync/handoff', 'POST', {
        id: getDeviceId(),
        deviceName: getDeviceName(),
        platform: 'mobile',
        ip: ownLocalIp || '',
        port: DEFAULT_PORT,
        track,
        currentTime: curTime,
        isPlaying,
        queue,
        queueIndex,
        action: 'handoff',
        updatedAt: Date.now()
      }, ACTION_TIMEOUT_MS);
      if (!res || res.ok === false) throw new Error((res && res.error) || 'Transfer failed');
      if (typeof window.pauseSmooth === 'function') {
        try { window.pauseSmooth(); } catch (_) {}
      } else if (audio && !audio.paused) {
        try { audio.pause(); } catch (_) {}
      }
      rememberIp(dev.ip, dev.port);
      setStatus('connected');
      setSheetFeedback('success', tr(`Sent playback to ${dev.name}`, `Воспроизведение передано на ${dev.name}`));
    } catch (err) {
      setStatus('error');
      setSheetFeedback('error', normalizeErr(err));
    } finally {
      setButtonLoading(btn, false);
    }
  }

  async function pullPlaybackFromDevice(dev, btn) {
    setButtonLoading(btn, true);
    setSheetFeedback('', '');
    try {
      const data = await lanRequest(dev.ip, dev.port, '/riff-sync/state', 'GET', null, ACTION_TIMEOUT_MS);
      if (!data || !data.track) {
        setSheetFeedback('error', tr(`Nothing is playing on ${dev.name}.`, `На ${dev.name} сейчас ничего не играет.`));
        return;
      }
      const track = data.track;
      const queue = Array.isArray(data.queue) && data.queue.length ? data.queue : [track];
      const qIdx = typeof data.queueIndex === 'number' && data.queueIndex >= 0 && data.queueIndex < queue.length ? data.queueIndex : 0;
      const targetTime = Math.max(0, Number(data.currentTime) || 0);
      const shouldPlay = data.isPlaying !== false;
      const audio = (window.el && window.el.nativeAudio) || document.getElementById('native-audio');
      if (typeof window.playTrack === 'function') {
        const playPromise = window.playTrack(track, queue, qIdx);
        const applyTargetTime = () => {
          if (!audio) return;
          if (targetTime > 1) {
            try { audio.currentTime = targetTime; } catch (_) {}
          }
          if (!shouldPlay) {
            setTimeout(() => {
              if (typeof window.pauseSmooth === 'function') {
                try { window.pauseSmooth(); } catch (_) {}
              } else {
                try { audio.pause(); } catch (_) {}
              }
            }, 180);
          }
        };
        if (audio) {
          audio.addEventListener('loadedmetadata', applyTargetTime, { once: true });
          audio.addEventListener('canplay', () => {
            if (targetTime > 1 && Math.abs((audio.currentTime || 0) - targetTime) > 2.5) {
              try { audio.currentTime = targetTime; } catch (_) {}
            }
          }, { once: true });
        }
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {});
        }
      }
      rememberIp(dev.ip, dev.port);
      setStatus('connected');
      setSheetFeedback('success', tr(`Playing from ${dev.name}`, `Воспроизведение с ${dev.name}`));
    } catch (err) {
      setStatus('error');
      setSheetFeedback('error', normalizeErr(err));
    } finally {
      setButtonLoading(btn, false);
    }
  }

  async function mergeFromDevice(dev, btn) {
    setButtonLoading(btn, true);
    setSheetFeedback('', '');
    try {
      const msg = await performAccountMerge(dev.ip, dev.port);
      setSheetFeedback('success', msg);
    } catch (err) {
      setStatus('error');
      setSheetFeedback('error', normalizeErr(err));
    } finally {
      setButtonLoading(btn, false);
    }
  }

  function renderDeviceList() {
    const container = document.getElementById('lan-sheet-devices');
    if (!container) return;
    const list = Array.from(devices.values()).sort((a, b) => (b.lastSeen || 0) - (a.lastSeen || 0));
    if (!list.length) {
      container.innerHTML = `<div class="lan-devices-empty">${esc(isScanning ? tr('Searching local Wi-Fi network...', 'Поиск ПК в локальной сети Wi-Fi...') : tr('No desktop Riff found yet. Enter your PC IP above or tap Scan.', 'Десктопный Riff не найден. Введите IP ПК выше или нажмите «Поиск».'))}</div>`;
      return;
    }
    container.innerHTML = '';
    list.forEach((dev) => {
      const card = document.createElement('div');
      card.className = 'lan-device-card';
      const npText = dev.nowPlaying && dev.nowPlaying.title
        ? `${dev.nowPlaying.title}${dev.nowPlaying.artist ? ' — ' + dev.nowPlaying.artist : ''}`
        : '';
      card.innerHTML =
        `<div class="lan-device-top">` +
          `<span class="lan-sync-ico-wrap is-connected" aria-hidden="true">${ICON_SVG}</span>` +
          `<div class="lan-device-info">` +
            `<div class="lan-device-name">${esc(dev.name)}</div>` +
            `<div class="lan-device-sub">${esc(dev.ip)}:${esc(dev.port)}${dev.version ? ' • v' + esc(dev.version) : ''}</div>` +
            (npText ? `<div class="lan-device-np">${esc(npText)}</div>` : '') +
          `</div>` +
        `</div>` +
        `<div class="lan-device-actions">` +
          `<button type="button" class="lan-sync-btn lan-sync-btn-primary" data-lan-act="send">` +
            `<span class="lan-btn-spinner-wrap" aria-hidden="true">${SPINNER_SVG}</span>` +
            `<span class="lan-btn-label">${esc(tr('Send to PC', 'На ПК'))}</span>` +
          `</button>` +
          `<button type="button" class="lan-sync-btn lan-sync-btn-secondary" data-lan-act="pull">` +
            `<span class="lan-btn-spinner-wrap" aria-hidden="true">${SPINNER_SVG}</span>` +
            `<span class="lan-btn-label">${esc(tr('Play here', 'Сюда'))}</span>` +
          `</button>` +
          `<button type="button" class="lan-sync-btn lan-sync-btn-secondary" data-lan-act="merge">` +
            `<span class="lan-btn-spinner-wrap" aria-hidden="true">${SPINNER_SVG}</span>` +
            `<span class="lan-btn-label">${esc(tr('Merge', 'Слить'))}</span>` +
          `</button>` +
        `</div>`;

      const sendBtn = card.querySelector('[data-lan-act="send"]');
      const pullBtn = card.querySelector('[data-lan-act="pull"]');
      const mergeBtn = card.querySelector('[data-lan-act="merge"]');
      if (sendBtn) sendBtn.addEventListener('click', (e) => { e.stopPropagation(); sendPlaybackToDevice(dev, sendBtn); });
      if (pullBtn) pullBtn.addEventListener('click', (e) => { e.stopPropagation(); pullPlaybackFromDevice(dev, pullBtn); });
      if (mergeBtn) mergeBtn.addEventListener('click', (e) => { e.stopPropagation(); mergeFromDevice(dev, mergeBtn); });
      container.appendChild(card);
    });
  }

  async function scanSubnetPrefix(prefix, runId) {
    const hosts = [];
    for (let i = 1; i <= 254; i++) {
      const candidate = `${prefix}.${i}`;
      if (candidate === ownLocalIp) continue;
      hosts.push(candidate);
    }
    const BATCH = 24;
    let foundAny = false;
    for (let i = 0; i < hosts.length; i += BATCH) {
      if (runId !== scanRunId) return foundAny;
      const slice = hosts.slice(i, i + BATCH);
      const results = await Promise.allSettled(
        slice.map((ip) => pingHost(ip, DEFAULT_PORT, PROBE_TIMEOUT_MS))
      );
      if (runId !== scanRunId) return foundAny;
      let batchFound = false;
      for (const r of results) {
        if (r.status === 'fulfilled' && r.value) {
          batchFound = true;
          foundAny = true;
          rememberIp(r.value.ip, r.value.port);
          setStatus('connected');
        }
      }
      if (batchFound) renderDeviceList();
    }
    return foundAny;
  }

  async function runSmartDiscovery(forceFull) {
    const myRun = ++scanRunId;
    isScanning = true;
    const scanBtn = document.getElementById('btn-lan-sheet-scan');
    setButtonLoading(scanBtn, true);
    setSheetFeedback('', '');
    renderDeviceList();

    try {
      const savedList = getSavedIps();
      if (savedList.length > 0) {
        const savedChecks = await Promise.allSettled(
          savedList.map((entry) => pingHost(entry.ip, entry.port, SAVED_PING_TIMEOUT_MS))
        );
        if (myRun !== scanRunId) return;
        let hitSaved = false;
        for (const r of savedChecks) {
          if (r.status === 'fulfilled' && r.value) {
            hitSaved = true;
            rememberIp(r.value.ip, r.value.port);
            setStatus('connected');
          }
        }
        if (hitSaved) {
          renderDeviceList();
          if (!forceFull) return;
        }
      }

      const nativeIfaces = await detectNativeLan();
      if (myRun !== scanRunId) return;
      if (nativeIfaces.length > 0) ownLocalIp = nativeIfaces[0].address;
      const detectedIp = nativeIfaces.length > 0 ? nativeIfaces[0].address : await detectWebRtcIp();
      if (myRun !== scanRunId) return;

      const prefixes = [];
      const addPrefix = (p) => {
        if (p && !prefixes.includes(p)) prefixes.push(p);
      };
      nativeIfaces.forEach((x) => prefixesForIface(x.address, x.prefixLength).forEach(addPrefix));
      const nativeCount = prefixes.length;
      if (detectedIp) addPrefix(subnetPrefixOf(detectedIp));
      savedList.forEach((entry) => addPrefix(subnetPrefixOf(entry.ip)));
      FALLBACK_SUBNETS.forEach(addPrefix);

      const scanList = nativeCount > 0 ? prefixes.slice(0, Math.min(6, nativeCount + 1)) : (detectedIp ? prefixes.slice(0, 2) : prefixes.slice(0, 4));
      for (const prefix of scanList) {
        if (myRun !== scanRunId) return;
        const found = await scanSubnetPrefix(prefix, myRun);
        if (found && !forceFull) break;
      }
    } finally {
      if (myRun === scanRunId) {
        isScanning = false;
        setButtonLoading(scanBtn, false);
        renderDeviceList();
      }
    }
  }

  async function connectManualIp() {
    const inp = document.getElementById('lan-sheet-ip-input');
    const btn = document.getElementById('btn-lan-sheet-connect');
    const parsed = parseHostPort(inp ? inp.value : '');
    if (!parsed) {
      setStatus('error');
      setSheetFeedback('error', normalizeErr(new Error('Invalid IP')));
      return;
    }
    scanRunId++;
    isScanning = false;
    setButtonLoading(document.getElementById('btn-lan-sheet-scan'), false);
    setButtonLoading(btn, true);
    setSheetFeedback('', '');
    try {
      const dev = await pingHost(parsed.ip, parsed.port, 3500);
      rememberIp(dev.ip, dev.port);
      setStatus('connected');
      renderDeviceList();
      setSheetFeedback('success', tr(`Connected to ${dev.name}`, `Подключено к ${dev.name}`));
    } catch (err) {
      setStatus('error');
      setSheetFeedback('error', normalizeErr(err));
    } finally {
      setButtonLoading(btn, false);
    }
  }

  function ensureSheetDom() {
    if (sheetBackdrop && sheetEl && document.body.contains(sheetBackdrop)) return;
    sheetBackdrop = document.getElementById('lan-sync-sheet-backdrop');
    if (!sheetBackdrop) {
      sheetBackdrop = document.createElement('div');
      sheetBackdrop.id = 'lan-sync-sheet-backdrop';
      sheetBackdrop.innerHTML =
        `<div id="lan-sync-sheet" role="dialog" aria-modal="true" aria-label="Wi-Fi Sync">` +
          `<div class="lan-sheet-handle" id="lan-sheet-handle"></div>` +
          `<div class="lan-sheet-header">` +
            `<div class="lan-sheet-title-wrap">` +
              `<span class="lan-sync-ico-wrap" id="lan-sheet-icon" aria-hidden="true">${ICON_SVG}</span>` +
              `<span class="lan-sheet-title">${esc(tr('Wi-Fi Sync (LAN)', 'Wi-Fi синхронизация (LAN)'))}</span>` +
            `</div>` +
            `<button type="button" class="lan-sheet-close-btn" id="btn-close-lan-sync-sheet" aria-label="Close">${CLOSE_SVG}</button>` +
          `</div>` +
          `<div class="lan-sheet-ip-row">` +
            `<input type="text" id="lan-sheet-ip-input" class="lan-sync-input" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="10.24.242.233" aria-label="Desktop IP address" />` +
            `<button type="button" class="lan-sync-btn lan-sync-btn-primary" id="btn-lan-sheet-connect">` +
              `<span class="lan-btn-spinner-wrap" aria-hidden="true">${SPINNER_SVG}</span>` +
              `<span class="lan-btn-label">${esc(tr('Connect', 'Подключить'))}</span>` +
            `</button>` +
          `</div>` +
          `<div class="lan-sync-error-row" id="lan-sheet-error" aria-live="polite">${ERR_SVG}<span class="lan-sync-error-text"></span></div>` +
          `<div class="lan-sync-success-row" id="lan-sheet-success" aria-live="polite">${OK_SVG}<span class="lan-sync-success-text"></span></div>` +
          `<div class="lan-sheet-section-bar">` +
            `<span class="lan-sheet-section-title">${esc(tr('Desktop devices', 'Устройства на ПК'))}</span>` +
            `<button type="button" class="lan-sync-btn lan-sync-btn-secondary lan-scan-btn" id="btn-lan-sheet-scan">` +
              `<span class="lan-btn-spinner-wrap" aria-hidden="true">${SPINNER_SVG}</span>` +
              `<span class="lan-btn-label">${esc(tr('Scan', 'Поиск'))}</span>` +
            `</button>` +
          `</div>` +
          `<div class="lan-devices-list" id="lan-sheet-devices"></div>` +
        `</div>`;
      document.body.appendChild(sheetBackdrop);
    }
    sheetEl = document.getElementById('lan-sync-sheet');

    sheetBackdrop.addEventListener('click', (e) => {
      if (e.target === sheetBackdrop) closeLanSheet();
    });
    if (sheetEl) {
      sheetEl.addEventListener('click', (e) => e.stopPropagation());
    }

    const closeBtn = document.getElementById('btn-close-lan-sync-sheet');
    if (closeBtn) closeBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); closeLanSheet(); });

    const connectBtn = document.getElementById('btn-lan-sheet-connect');
    if (connectBtn) connectBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); connectManualIp(); });

    const scanBtn = document.getElementById('btn-lan-sheet-scan');
    if (scanBtn) scanBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); runSmartDiscovery(true); });

    const ipInput = document.getElementById('lan-sheet-ip-input');
    if (ipInput) {
      ipInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          connectManualIp();
        }
      });
      ipInput.addEventListener('input', () => {
        setSheetFeedback('', '');
      });
    }

    const handle = document.getElementById('lan-sheet-handle');
    if (sheetEl && handle) {
      let startY = 0;
      let dy = 0;
      let dragging = false;
      sheetEl.addEventListener('touchstart', (e) => {
        if (!e.touches || e.touches.length !== 1) return;
        if (sheetEl.scrollTop > 2) return;
        startY = e.touches[0].clientY;
        dy = 0;
        dragging = true;
      }, { passive: true });
      sheetEl.addEventListener('touchmove', (e) => {
        if (!dragging || !e.touches || e.touches.length !== 1) return;
        const delta = e.touches[0].clientY - startY;
        if (delta > 6) {
          dy = delta;
          sheetEl.style.setProperty('transition', 'none', 'important');
          sheetEl.style.setProperty('transform', `translate3d(0, ${Math.round(delta)}px, 0)`, 'important');
        }
      }, { passive: true });
      const endSwipe = () => {
        if (!dragging) return;
        dragging = false;
        sheetEl.style.removeProperty('transition');
        sheetEl.style.removeProperty('transform');
        if (dy > 72) closeLanSheet();
        dy = 0;
      };
      sheetEl.addEventListener('touchend', endSwipe, { passive: true });
      sheetEl.addEventListener('touchcancel', endSwipe, { passive: true });
    }
  }

  function openLanSheet() {
    ensureSheetDom();
    setSheetFeedback('', '');
    const saved = getSavedIps();
    const ipInput = document.getElementById('lan-sheet-ip-input');
    if (ipInput && !ipInput.value.trim() && saved.length > 0) {
      ipInput.value = formatHostPort(saved[0].ip, saved[0].port);
    }
    setStatus(syncStatus);
    renderDeviceList();
    requestAnimationFrame(() => {
      if (sheetBackdrop) sheetBackdrop.classList.add('open');
    });
    if (devices.size === 0) {
      runSmartDiscovery(false);
    } else {
      const existing = Array.from(devices.values());
      Promise.allSettled(existing.map((d) => pingHost(d.ip, d.port, SAVED_PING_TIMEOUT_MS)))
        .then(() => renderDeviceList())
        .catch(() => {});
    }
  }

  function closeLanSheet() {
    scanRunId++;
    isScanning = false;
    setButtonLoading(document.getElementById('btn-lan-sheet-scan'), false);
    if (sheetBackdrop) sheetBackdrop.classList.remove('open');
  }

  function bindTvkButton() {
    const tvSide = document.querySelector('#tv-karaoke .tv-side');
    let row = document.getElementById('tvk-mobile-bottom-actions');
    if (tvSide && !row) {
      row = document.createElement('div');
      row.id = 'tvk-mobile-bottom-actions';
      row.className = 'tvk-mobile-bottom-actions';
      row.innerHTML = `<button type="button" class="tvk-lan-sync-btn" id="btn-tvk-lan-sync" title="Wi-Fi Sync" aria-label="Wi-Fi Sync">${ICON_SVG}<span class="tvk-lan-sync-label" id="tvk-lan-sync-label"></span></button>`;
      tvSide.appendChild(row);
    }
    const btn = document.getElementById('btn-tvk-lan-sync');
    if (!btn || btn._lanSyncBound) return;
    btn._lanSyncBound = true;
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openLanSheet();
    });
  }

  function bindAccountCard() {
    const ipInput = document.getElementById('lan-acc-ip-input');
    const mergeBtn = document.getElementById('btn-lan-acc-merge');
    if (!ipInput || !mergeBtn || mergeBtn._lanSyncBound) return;
    mergeBtn._lanSyncBound = true;

    const saved = getSavedIps();
    if (!ipInput.value.trim() && saved.length > 0) {
      ipInput.value = formatHostPort(saved[0].ip, saved[0].port);
    }

    const runAccMerge = async () => {
      const parsed = parseHostPort(ipInput.value);
      if (!parsed) {
        setStatus('error');
        setAccFeedback('error', normalizeErr(new Error('Invalid IP')));
        return;
      }
      setButtonLoading(mergeBtn, true);
      setAccFeedback('', '');
      try {
        await pingHost(parsed.ip, parsed.port, 3500);
        const msg = await performAccountMerge(parsed.ip, parsed.port);
        setAccFeedback('success', msg);
      } catch (err) {
        setStatus('error');
        setAccFeedback('error', normalizeErr(err));
      } finally {
        setButtonLoading(mergeBtn, false);
      }
    };

    mergeBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      runAccMerge();
    });

    ipInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        runAccMerge();
      }
    });
    ipInput.addEventListener('input', () => {
      setAccFeedback('', '');
    });
  }

  function quietStartupProbe() {
    const saved = getSavedIps();
    if (!saved.length) return;
    pingHost(saved[0].ip, saved[0].port, 900)
      .then((dev) => {
        if (dev) setStatus('connected');
      })
      .catch(() => {});
  }

  function init() {
    try {
      bindTvkButton();
      bindAccountCard();
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && sheetBackdrop && sheetBackdrop.classList.contains('open')) {
          closeLanSheet();
        }
      });
      setTimeout(quietStartupProbe, 1500);
      window.RiffLanSync = {
        open: openLanSheet,
        close: closeLanSheet,
        scan: () => runSmartDiscovery(true)
      };
    } catch (_) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
