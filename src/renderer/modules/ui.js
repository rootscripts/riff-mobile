
'use strict';

var pluginsCache = window.pluginsCache || [];
window.pluginsCache = pluginsCache;
var activeShortcuts = window.activeShortcuts || null;
window.activeShortcuts = activeShortcuts;
var currentWaveFocusedIndex = window.currentWaveFocusedIndex || 0;
window.currentWaveFocusedIndex = currentWaveFocusedIndex;
var currentAudioOutputDeviceId = window.currentAudioOutputDeviceId || 'default';
window.currentAudioOutputDeviceId = currentAudioOutputDeviceId;
var trackToDownload = window.trackToDownload || null;
window.trackToDownload = trackToDownload;
var trimDraft = window.trimDraft || null;
window.trimDraft = trimDraft;
var customThemes = window.customThemes || [];
window.customThemes = customThemes;
var exactRef = null;
var searchSet = new WeakSet();
window.searchSet = searchSet;

function markSearch(list) {
  if (!Array.isArray(list)) return;
  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    if (t && typeof t === 'object') {
      searchSet.add(t);
      try { Object.defineProperty(t, '_fromSearch', { value: true, enumerable: false, configurable: true, writable: true }); } catch (_) { t._fromSearch = true; }
      if (hasNativeId(t.id, t.url, t.source || t.platform)) {
        t.exact = true;
        if (!t.source && t.platform) t.source = t.platform;
      }
    }
  }
}

function setExact(track) {
  if (!track) {
    exactRef = null;
    if (typeof state !== 'undefined' && state && state.currentTrackContext === 'search') {
      state.currentTrackContext = null;
    }
    return;
  }
  if (!hasNativeId(track.id, track.url, track.source || track.platform)) {
    exactRef = null;
    return;
  }
  exactRef = {
    exact: true,
    id: String(track.id || ''),
    url: String(track.url || ''),
    source: String(track.source || track.platform || (typeof state !== 'undefined' && state.platform) || 'ytmusic'),
    ts: Date.now()
  };
}

function hasNativeId(id, url, plat) {
  const s = String(id || '').trim();
  const u = String(url || '').trim();
  const p = String(plat || '').toLowerCase();
  if (p === 'soundcloud' || /soundcloud\.com/i.test(u)) {
    return /^https?:\/\/.*soundcloud\.com/i.test(u) || /^\d{6,}$/.test(s);
  }
  if (/^(cand_|dz_|it_|sp_|ym_|alb_|local_|track_|dz-|it-|sp-|sc_|sc-|gn_|lfm_|mb_|ia_|tt_|vk_|trk_|riff-|spotify:)/i.test(s)) return false;
  return /^[a-zA-Z0-9_-]{11}$/.test(s) || /(?:v=|youtu\.be\/|\/embed\/|\/v\/)([a-zA-Z0-9_-]{11})/.test(u);
}

if (!window._riffExactFetch && typeof window.fetch === 'function') {
  window._riffExactFetch = true;
  const origFetch = window.fetch.bind(window);
  window.fetch = function(input, init) {
    try {
      const raw = typeof input === 'string' ? input : (input && input.url ? input.url : '');
      if (raw && raw.includes('/api/stream-info')) {
        const u = new URL(raw, window.location.href);
        if (u.searchParams.get('resetSource') !== '1' && u.searchParams.get('switchSource') !== '1') {
          const reqId = u.searchParams.get('id') || '';
          const reqUrl = u.searchParams.get('url') || '';
          const reqPlat = u.searchParams.get('source') || u.searchParams.get('platform') || '';
          const ctx = typeof state !== 'undefined' && state ? state.currentTrackContext : null;
          if (exactRef && ctx && ctx !== 'search') exactRef = null;
          const allowExactCtx = !ctx || ctx === 'search' || ctx === 'queue';
          const cur = typeof state !== 'undefined' && state ? state.currentTrack : null;
          const pool = [cur, ...(typeof state !== 'undefined' && state && Array.isArray(state.queue) ? state.queue : [])];
          const hit = pool.find(t => t && ((t.id && reqId === String(t.id)) || (t.url && reqUrl === String(t.url))));
          const isExplicitExact = Boolean(
            u.searchParams.get('exact') === '1' ||
            u.searchParams.get('exact') === 'true'
          );
          let meta = null;
          if (allowExactCtx) {
            const hitFromSearch = Boolean(hit && (hit._fromSearch === true || searchSet.has(hit)));
            if (exactRef && ctx === 'search' && (Date.now() - exactRef.ts < 8000) && (!reqId || reqId === exactRef.id)) {
              meta = exactRef;
            } else if (hit && ((ctx === 'queue' && hit.exact === true && hitFromSearch) || (ctx === 'search' && (hit.exact === true || hitFromSearch || hasNativeId(hit.id, hit.url, hit.source || hit.platform))))) {
              meta = {
                exact: true,
                id: String(hit.id || reqId),
                url: String(hit.url || reqUrl),
                source: String(hit.source || hit.platform || reqPlat || (state && state.platform) || 'ytmusic')
              };
            } else if ((isExplicitExact || ctx === 'search') && hasNativeId(reqId, reqUrl, reqPlat)) {
              meta = { exact: true, id: reqId, url: reqUrl, source: reqPlat };
            }
          } else {
            u.searchParams.delete('exact');
          }
          if (meta && meta.exact) {
            u.searchParams.set('exact', '1');
            if (meta.id) u.searchParams.set('id', meta.id);
            if (meta.url) u.searchParams.set('url', meta.url);
            if (meta.source) {
              u.searchParams.set('source', meta.source);
              u.searchParams.set('platform', meta.source);
            }
            const nextUrl = u.toString();
            input = typeof input === 'string' ? nextUrl : new Request(nextUrl, input);
          }
        }
      }
    } catch (_) {}
    return origFetch(input, init);
  };
}

  var LiquidMotion = {
    setAnchor(element, triggerEl, axis = 'x') {
      if (!element) return;
      if (triggerEl) {
        const rect = triggerEl.getBoundingClientRect();
        const parentRect = element.parentElement ? element.parentElement.getBoundingClientRect() : { top: 0, left: 0 };
        if (axis === 'x') {
          const anchorY = (rect.top + rect.height / 2) - parentRect.top;
          element.style.setProperty('--liquid-anchor-y', `${anchorY}px`);
          element.style.setProperty('--liquid-anchor-x', '0px');
          element.style.transformOrigin = `0px ${anchorY}px`;
        } else {
          const anchorX = (rect.left + rect.width / 2) - parentRect.left;
          element.style.setProperty('--liquid-anchor-x', `${anchorX}px`);
          element.style.setProperty('--liquid-anchor-y', '0px');
          element.style.transformOrigin = `${anchorX}px 0px`;
        }
      } else {
        if (axis === 'x') {
          element.style.setProperty('--liquid-anchor-y', '50%');
          element.style.setProperty('--liquid-anchor-x', '0px');
          element.style.transformOrigin = '0px 50%';
        } else {
          element.style.setProperty('--liquid-anchor-x', '50%');
          element.style.setProperty('--liquid-anchor-y', '0px');
          element.style.transformOrigin = '50% 0px';
        }
      }
    },
    open(element, triggerEl, axis = 'x', onDone) {
      if (!element) return;
      this.setAnchor(element, triggerEl, axis);
      element.classList.remove('liquid-closing');
      element.classList.add('liquid-surface', `liquid-${axis}`, 'liquid-open');
      if (onDone) setTimeout(onDone, 480);
    },
    close(element, onDone) {
      if (!element) return;
      element.classList.add('liquid-closing');
      element.classList.remove('liquid-open');
      setTimeout(() => {
        element.classList.remove('liquid-closing', 'liquid-open');
        if (onDone) onDone();
      }, 300);
    }
  };
  window.LiquidMotion = LiquidMotion;

  function injectM3Shapes() {
    const defs = document.getElementById('m3-dynamic-defs');
    if (!defs) return;

    const formulas = {
      'm3-cookie-4': (a) => 40 + 6 * Math.cos(4 * a),
      'm3-cookie-8': (a) => 42 + 4 * Math.cos(8 * a),
      'm3-diamond-puffy': (a) => 36 + 10 * Math.cos(4 * a),
      'm3-flower': (a) => 28 + 18 * Math.abs(Math.cos(4 * a)),
      'm3-poly-6': (a) => {
        let t = a % (2 * Math.PI / 6);
        if (t < 0) t += 2 * Math.PI / 6;
        return 36 / Math.cos(t - Math.PI / 6);
      },
      'm3-leaf-4': (a) => 40 + 6 * Math.cos(4 * a)
    };

    let html = '';
    for (const [id, formula] of Object.entries(formulas)) {
      let path = '';
      const res = 120;
      for (let i = 0; i <= res; i++) {
        const angle = (i / res) * 2 * Math.PI;
        const r = formula(angle);
        const x = 0.5 + (r * Math.cos(angle)) / 100;
        const y = 0.5 + (r * Math.sin(angle)) / 100;
        path += `${i === 0 ? 'M' : 'L'} ${x.toFixed(4)},${y.toFixed(4)} `;
      }
      path += 'Z';
      html += `<clipPath id="${id}" clipPathUnits="objectBoundingBox"><path d="${path}" /></clipPath>`;
    }
    if (!defs.querySelector('#m3-hero-shape')) {
      html += '<clipPath id="m3-hero-shape" clipPathUnits="objectBoundingBox"><path id="m3-hero-shape-path" d=""/></clipPath>';
    }
    defs.insertAdjacentHTML('beforeend', html);
  }
  injectM3Shapes();

  const isMobilePlatform = window.innerWidth <= 768 || Boolean(window.Capacitor) || Boolean(window.electronAPI && window.electronAPI.isMobile) || !window.electronAPI;
  var savedScale = parseFloat(localStorage.getItem('devsize_ui_scale') || '105');
  applyScale(savedScale);

  function applyScale(scalePercent) {
    const isMob = (typeof window.isMobile === 'function' && window.isMobile())
      || window.innerWidth <= 768
      || Boolean(window.Capacitor)
      || Boolean(window.electronAPI && window.electronAPI.isMobile)
      || !window.electronAPI;
    if (isMob) {
      document.documentElement.style.setProperty('--app-scale', '1');
      document.documentElement.style.setProperty('--ui-scale', '1');
      document.documentElement.style.zoom = '';
      if (document.body) document.body.style.zoom = '';
      const rawFs = parseFloat(localStorage.getItem('riff_font_scale') || '106');
      const clampedFs = Number.isFinite(rawFs) ? Math.max(100, Math.min(160, rawFs)) : 106;
      const effectiveFontScale = Math.abs(clampedFs - 106) < 0.6 ? 1.0625 : (clampedFs / 100);
      document.documentElement.style.setProperty('--font-scale', effectiveFontScale.toString(), 'important');
      if (document.body) document.body.style.setProperty('--font-scale', effectiveFontScale.toString(), 'important');
      return;
    }
    const factor = (scalePercent / 100);
    document.documentElement.style.setProperty('--app-scale', (factor * 0.90).toString());
    document.documentElement.style.setProperty('--ui-scale', factor.toString());
    if (window.electronAPI && window.electronAPI.setZoomFactor && !window.Capacitor) {
      window.electronAPI.setZoomFactor(factor * 0.90);
    } else {
      document.body.style.zoom = factor * 0.90;
    }
  }

  window.addEventListener('scroll', () => {
    if (window.scrollY !== 0 || window.scrollX !== 0) {
      window.scrollTo(0, 0);
    }
  }, { passive: true });

  var SF_FONT_STACK = `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Helvetica Neue", sans-serif`;

  function ensureSfFontLoaded() {
    if (!document.getElementById('font-sf-pro')) {
      const link = document.createElement('link');
      link.id = 'font-sf-pro';
      link.rel = 'stylesheet';
      link.href = 'https://fonts.cdnfonts.com/css/sf-pro-display';
      document.head.appendChild(link);
    }
  }

  function ensureInterFontLoaded() {
    if (!document.getElementById('font-inter')) {
      const link = document.createElement('link');
      link.id = 'font-inter';
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@300..700&display=swap';
      document.head.appendChild(link);
    }
  }

  function ensureUbuntuFontLoaded() {
    if (!document.getElementById('font-ubuntu')) {
      const link = document.createElement('link');
      link.id = 'font-ubuntu';
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Ubuntu:wght@400;500;700&display=swap';
      document.head.appendChild(link);
    }
  }

  function applyFont(font) {
    const f = (typeof font === 'string' && font) ? font : (localStorage.getItem('riff_font') || 'google');
    if (typeof state !== 'undefined' && state) {
      state.riffFont = f;
    }
    if (f === 'inter') {
      ensureInterFontLoaded();
      document.documentElement.style.setProperty('--font-family', "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif");
    } else if (f === 'ubuntu') {
      ensureUbuntuFontLoaded();
      document.documentElement.style.setProperty('--font-family', "'Ubuntu', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif");
    } else if (f === 'sf') {
      ensureSfFontLoaded();
      document.documentElement.style.setProperty('--font-family', SF_FONT_STACK);
    } else if (f === 'system') {
      document.documentElement.style.setProperty('--font-family', 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif');
    } else {
      document.documentElement.style.removeProperty('--font-family');
    }
    const fontToggle = document.getElementById('font-toggle');
    if (fontToggle) {
      fontToggle.querySelectorAll('.theme-mode-btn').forEach(b => b.classList.toggle('active', b.dataset.font === f));
    } else {
      const fontOptGoogle = document.getElementById('font-opt-google');
      const fontOptSf = document.getElementById('font-opt-sf');
      const fontOptUbuntu = document.getElementById('font-opt-ubuntu');
      const fontOptSystem = document.getElementById('font-opt-system');
      const fontOptInter = document.getElementById('font-opt-inter');
      if (fontOptGoogle) fontOptGoogle.classList.toggle('active', f === 'google');
      if (fontOptSf) fontOptSf.classList.toggle('active', f === 'sf');
      if (fontOptUbuntu) fontOptUbuntu.classList.toggle('active', f === 'ubuntu');
      if (fontOptSystem) fontOptSystem.classList.toggle('active', f === 'system');
      if (fontOptInter) fontOptInter.classList.toggle('active', f === 'inter');
    }
  }

  Object.assign(state, {
    selectedTracks: new Map(),
    lastClickedTrackRow: null,
    platform: localStorage.getItem('riff_platform') || 'ytmusic',
    currentView: 'discover',
    previousView: 'discover',
    currentPlaylistId: null,
    currentArtistData: null,
    searchQuery: '',
    searchResults: [],
    queue: [],
    queueIndex: -1,
    queueHistory: [],
    currentTrack: null,
    currentTrackContext: null,
    currentTrackIndexInContext: -1,
    isPlaying: false,
    toolsReady: false,
    isMuted: localStorage.getItem('riff_muted') === '1',
    volume: savedVolume,
    isRepeat: localStorage.getItem('riff_repeat') === '1',
    isShuffle: localStorage.getItem('riff_shuffle') === '1',
    isAutoRemix: false,
    myWaveActive: false,
    isRadioQueue: false,
    _waveReplenishBusy: false,
    vibeTracks: (Array.isArray(state.vibeTracks) && state.vibeTracks.length > 0) ? state.vibeTracks : [],
    _isNaturalEnding: false,
    _skipRecordedFor: null,
    isRightPanelOpen: true,
    lyricsMode: 'word',
    uiScale: savedScale,
    activePresetId: soundPersistenceEnabled ? (localStorage.getItem('riff_active_preset') || 'p_default') : 'p_default',
    themeMode: ['light', 'dark', 'auto'].includes(localStorage.getItem('riff_theme_mode')) ? localStorage.getItem('riff_theme_mode') : 'dark',
    paletteStyle: localStorage.getItem('riff_palette_style') || 'classic',
    meshBrightness: parseInt(localStorage.getItem('riff_mesh_brightness') || '100', 10),
    themeAccent: localStorage.getItem('riff_theme_accent') || '#5247d1',
    themeIntensity: parseInt(localStorage.getItem('riff_theme_intensity') || '85', 10),
    themeBrightness: parseInt(localStorage.getItem('riff_theme_brightness') || '20', 10),
    monoBrightness: parseInt(localStorage.getItem('riff_theme_mono_brightness') || '100', 10),
    trEnabled: localStorage.getItem('riff_tr_enabled') === 'true',
    trLang: localStorage.getItem('riff_tr_lang') || 'en',
    lyricsTranslationLang: localStorage.getItem('riff_tr_lang') || 'en',
    trAuto: localStorage.getItem('riff_tr_auto') === 'true',
    trActive: false,
    currentTranslations: null,
    isTvKaraokeOpen: false,
    tvkFg: '#ffffff',
                          audioSettings: savedSound.audioSettings,
                          hqEnabled: savedSound.hqEnabled,
                          hqSettings: savedSound.hqSettings,
                          vfx: { ...defaultVfx, ...safeJson('devsize_vfx', {}), bassPulse: false, particles: false, soundwaveRings: false, borderGlow: false, backdropBlur: false, crt: false, grain: false, lyricsSpotlight: false },
                          favorites: safeArray('devsize_favorites').length > 0 ? safeArray('devsize_favorites') : (Array.isArray(state.favorites) ? state.favorites : []),
                          history: safeArray('devsize_history').length > 0 ? safeArray('devsize_history') : (Array.isArray(state.history) ? state.history : []),
                          playlists: safeArray('devsize_playlists').length > 0 ? safeArray('devsize_playlists') : (Array.isArray(state.playlists) ? state.playlists : []),
                          customPresets: normalizedCustomPresets,
                          localTracks: (safeArray('riff_local_tracks').length > 0 ? safeArray('riff_local_tracks') : safeArray('devsize_local_tracks')).filter(t => {
                            const b = safeJson('riff_removed_local_paths', []);
                            const p = String(t?.path || t?.filePath || t?.url || '');
                            const id = String(t?.id || '');
                            return (!p || !b.includes(p)) && (!id || !b.includes(id));
                          }),
                          localFiles: (safeArray('riff_local_files').length > 0 ? safeArray('riff_local_files') : safeArray('devsize_local_files')).filter(t => {
                            const b = safeJson('riff_removed_local_paths', []);
                            const p = String(t?.path || t?.filePath || t?.url || '');
                            const id = String(t?.id || '');
                            return (!p || !b.includes(p)) && (!id || !b.includes(id));
                          }),
                          syncedLyrics: [],
                          glitchTimes: [],
                          lastGlitchedIndex: -1,
                          isGlitching: false,
                          isWindowVisible: true,
                          loadToken: 0,
                          isLoadingLyrics: false,
                          lyricsLoaded: false,
                          audioDurationStale: false,
                          currentAbortController: null,
                          presetToRenameId: null,
                          serverPort: 38472,
                          discordRpcEnabled: safeJson('devsize_discord_rpc', true),
                          lastBroadcastStateKey: null,
                          syncTimeout: null,
                          scrubberDragTargetTime: undefined,
                          riffFont: localStorage.getItem('riff_font') || 'google'
  });

  if (el.nativeAudio) el.nativeAudio.preload = 'auto';

  if (el.viewSettings) {
    document.body.appendChild(el.viewSettings);
    const sv = el.viewSettings.querySelector('.settings-view');
    if (sv && !document.getElementById('btn-close-settings-modal')) {
      const closeWrap = document.createElement('button');
      closeWrap.type = 'button';
      closeWrap.id = 'btn-close-settings-modal';
      closeWrap.className = 'settings-modal-close-btn';
      closeWrap.title = 'Close Settings (Esc)';
      closeWrap.innerHTML = `<span class="settings-close-circle"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></span><span class="settings-close-esc">ESC</span>`;
      closeWrap.addEventListener('click', () => closeSettingsModal());
      sv.appendChild(closeWrap);
    }
    el.viewSettings.addEventListener('mousedown', (e) => {
      if (e.target === el.viewSettings && (!window.innerWidth || window.innerWidth > 768)) closeSettingsModal();
    });
  }

  const isMobDefaultFont = window.innerWidth <= 768 || Boolean(window.Capacitor) || Boolean(window.electronAPI && window.electronAPI.isMobile) || !window.electronAPI;
  if (isMobDefaultFont && localStorage.getItem('riff_mobile_font_scale_106_v1') !== '1') {
    localStorage.setItem('riff_mobile_font_scale_106_v1', '1');
    const prevFs = localStorage.getItem('riff_font_scale');
    const prevNum = parseFloat(prevFs || '');
    if (!prevFs || !Number.isFinite(prevNum) || prevNum < 100 || prevFs === '100' || prevFs === '105' || prevFs === '110' || prevFs === '120') {
      localStorage.setItem('riff_font_scale', '106');
    }
  }
  var savedFontScale = localStorage.getItem('riff_font_scale') || (isMobDefaultFont ? '106' : '100');
  var parsedFontVal = parseInt(savedFontScale, 10);
  var fontVal = isMobDefaultFont
    ? (Number.isFinite(parsedFontVal) ? Math.max(100, Math.min(160, parsedFontVal)) : 106)
    : (Number.isFinite(parsedFontVal) ? parsedFontVal : 100);
  if (el.sliderFontScale) {
    if (isMobDefaultFont) el.sliderFontScale.min = '100';
    el.sliderFontScale.value = fontVal.toString();
  }
  if (el.valFontScale) el.valFontScale.textContent = `${fontVal}%`;
  var initFontRatio = isMobDefaultFont
    ? (Math.abs(fontVal - 106) < 0.6 ? 1.0625 : (fontVal / 100))
    : (fontVal / 100);
  document.documentElement.style.setProperty('--font-scale', initFontRatio.toString(), 'important');
  if (document.body) document.body.style.setProperty('--font-scale', initFontRatio.toString(), 'important');

  var savedRadius = localStorage.getItem('riff_corner_radius') || '16';
  if (el.sliderCornerRadius) el.sliderCornerRadius.value = savedRadius;
  if (el.valCornerRadius) el.valCornerRadius.textContent = savedRadius === '16' ? 'Default' : `${savedRadius}px`;
  document.documentElement.style.setProperty('--md-shape-corner-l', `${savedRadius}px`);
  document.documentElement.style.setProperty('--md-shape-corner-m', `${Math.max(0, parseInt(savedRadius) - 4)}px`);

  const SETTINGS_SEG_PRESETS = {
    'slider-font-weight': { step: 25, unit: '', keepStep: true },
    'settings-slider-scale': { step: 5, unit: '%' },
    'slider-font-scale': { step: 5, unit: '%' },
    'slider-corner-radius': { step: 4, unit: 'px' },
    'slider-ui-alpha': { step: 5, unit: '%' },
    'slider-panel-blur': { step: 4, unit: 'px' },
    'slider-bar-viz-opacity': { step: 5, unit: '%' },
    'slider-bar-viz-sens': { step: 10, unit: '%' },
    'slider-bar-viz-smooth': { step: 5, unit: '%' },
    'slider-tvk-vis-opacity-setting': { step: 5, unit: '%' },
    'slider-tvk-bg-blur-setting': { step: 4, unit: 'px' },
    'slider-viz-smooth': { step: 5, unit: '%' },
    'slider-viz-sens': { step: 10, unit: '%' },
    'slider-theme-intensity': { step: 5, unit: '%' },
    'slider-theme-brightness': { step: 5, unit: '%' },
    'slider-theme-mono-brightness': { step: 5, unit: '%' },
    'slider-mesh-brightness': { step: 5, unit: '%' },
    'slider-cover-bg-brightness': { step: 5, unit: '%' },
    'slider-cover-bg-blur': { step: 4, unit: 'px' },
    'slider-cover-bg-speed': { step: 4, unit: 's' },
    'slider-bg-blur': { step: 2, unit: 'px' },
    'slider-bg-opacity': { step: 5, unit: '%' },
    'slider-banner-blur': { step: 1, unit: 'px' },
    'slider-banner-opacity': { step: 5, unit: '%' },
    'slider-banner-fade': { step: 5, unit: '%' },
    'slider-crossfade': { step: 1, unit: 's' },
    'slider-stream-timeout': { step: 1, unit: 's' },
    'slider-lyrics-speed': { step: 1, unit: 'x', displayScale: 0.1, decimals: 1 },
    'slider-lyrics-tightness': { step: 2, unit: '%' },
    'slider-track-row-height': { step: 4, unit: 'px' }
  };

  function inferRangePresets(rangeEl, hostItem) {
    const id = rangeEl.id || '';
    if (SETTINGS_SEG_PRESETS[id]) return SETTINGS_SEG_PRESETS[id];
    const min = parseFloat(rangeEl.min);
    const max = parseFloat(rangeEl.max);
    const safeMin = Number.isFinite(min) ? min : 0;
    const safeMax = Number.isFinite(max) ? max : 100;
    const span = safeMax - safeMin;
    const p1 = Math.round(safeMin + span * 0.33);
    const p2 = Math.round(safeMin + span * 0.66);
    const rawList = [safeMin, p1, p2, safeMax].filter((v, i, arr) => arr.indexOf(v) === i);
    let unit = '';
    const valEl = hostItem ? hostItem.querySelector('.setting-value, .setting-val') : null;
    if (valEl && valEl.textContent) {
      const m = valEl.textContent.trim().match(/(%|px|ms|s|x|°)$/);
      if (m) unit = m[1];
    }
    return { presets: rawList, unit };
  }

  function upgradeSettingsRangeSlider(rangeEl) {
    if (!rangeEl || rangeEl._segUpgraded) return;
    if (rangeEl.id === 'slider-theme-hue' || rangeEl.classList.contains('theme-hue-slider')) return;
    if (rangeEl.closest('.hue-seg')) return;
    const hostItem = rangeEl.closest('.setting-subitem') || rangeEl.closest('.setting-item');
    if (!hostItem) return;

    rangeEl._segUpgraded = true;
    const cfg = inferRangePresets(rangeEl, hostItem);
    const displayScale = cfg.displayScale || 1;
    const decimals = cfg.decimals || 0;
    const unit = cfg.unit || '';
    const minVal = Number.isFinite(parseFloat(rangeEl.min)) ? parseFloat(rangeEl.min) : 0;
    const maxVal = Number.isFinite(parseFloat(rangeEl.max)) ? parseFloat(rangeEl.max) : 100;
    const origStep = Number.isFinite(parseFloat(rangeEl.step)) && parseFloat(rangeEl.step) > 0 ? parseFloat(rangeEl.step) : 1;

    if (!cfg.keepStep && origStep > 1) {
      rangeEl.step = '1';
    }

    rangeEl.classList.add('sl-done', 'seg-range-hidden');
    const slParent = rangeEl.parentElement;
    if (slParent && slParent.classList.contains('sl') && !slParent.classList.contains('hue-seg')) {
      slParent.classList.add('seg-range-hidden');
    }
    hostItem.classList.add('has-seg-control');
    hostItem.querySelectorAll('.setting-hints, .slider-ticks').forEach((node) => {
      if ((node.closest('.setting-subitem') || node.closest('.setting-item')) === hostItem) {
        node.classList.add('seg-range-hidden');
      }
    });

    const formatDisplay = (raw) => {
      const scaled = raw * displayScale;
      if (decimals > 0) return scaled.toFixed(decimals);
      return String(Math.round(scaled));
    };

    const wrap = document.createElement('div');
    wrap.className = 'setting-seg-wrap';
    wrap.dataset.forSlider = rangeEl.id || '';

    const track = document.createElement('div');
    track.className = 'setting-seg-track';
    track.setAttribute('role', 'radiogroup');
    track.style.setProperty('--seg-count', String(cfg.presets.length));

    const indicator = document.createElement('div');
    indicator.className = 'setting-seg-indicator no-anim';
    track.appendChild(indicator);

    const buttons = cfg.presets.map((presetVal, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'setting-seg-btn';
      btn.dataset.segVal = String(presetVal);
      btn.dataset.segIdx = String(idx);
      btn.textContent = `${formatDisplay(presetVal)}${unit}`;
      track.appendChild(btn);
      return btn;
    });

    const customWrap = document.createElement('label');
    customWrap.className = unit ? 'setting-seg-custom' : 'setting-seg-custom no-unit';

    const customInput = document.createElement('input');
    customInput.type = 'text';
    customInput.inputMode = decimals > 0 ? 'decimal' : 'numeric';
    customInput.autocomplete = 'off';
    customInput.spellcheck = false;
    customInput.className = 'setting-seg-input';
    customInput.setAttribute('aria-label', 'Custom value');
    customWrap.appendChild(customInput);

    if (unit) {
      const unitSpan = document.createElement('span');
      unitSpan.className = 'setting-seg-unit';
      unitSpan.textContent = unit;
      customWrap.appendChild(unitSpan);
    }

    wrap.appendChild(track);
    wrap.appendChild(customWrap);
    hostItem.appendChild(wrap);

    const valueDesc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    const getRawValue = () => {
      const raw = parseFloat(valueDesc && valueDesc.get ? valueDesc.get.call(rangeEl) : rangeEl.value);
      return Number.isFinite(raw) ? raw : minVal;
    };
    const setRawNative = (v) => {
      if (valueDesc && valueDesc.set) {
        valueDesc.set.call(rangeEl, String(v));
      } else {
        rangeEl.value = String(v);
      }
    };

    let internalSync = false;

    const syncUI = (rawVal, updateInputText) => {
      const num = Number.isFinite(rawVal) ? rawVal : getRawValue();
      const matchIdx = cfg.presets.findIndex((p) => Math.abs(p - num) < 0.001);
      if (matchIdx >= 0) {
        track.classList.remove('is-custom');
        track.style.setProperty('--seg-idx', String(matchIdx));
        customWrap.classList.remove('is-custom-active');
        buttons.forEach((b, i) => {
          const active = i === matchIdx;
          b.classList.toggle('active', active);
          b.setAttribute('aria-checked', active ? 'true' : 'false');
        });
      } else {
        track.classList.add('is-custom');
        customWrap.classList.add('is-custom-active');
        buttons.forEach((b) => {
          b.classList.remove('active');
          b.setAttribute('aria-checked', 'false');
        });
      }
      if (updateInputText) {
        customInput.value = formatDisplay(num);
      }
    };

    const syncFromRange = (updateInputText) => {
      if (internalSync) return;
      syncUI(getRawValue(), updateInputText);
    };

    const applyValue = (rawVal, updateInputText) => {
      let clamped = Math.min(maxVal, Math.max(minVal, rawVal));
      if (cfg.keepStep && origStep > 1) {
        clamped = Math.min(maxVal, Math.max(minVal, Math.round(clamped / origStep) * origStep));
      } else {
        clamped = Math.round(clamped);
      }
      internalSync = true;
      setRawNative(clamped);
      syncUI(clamped, updateInputText);
      internalSync = false;
      rangeEl.dispatchEvent(new Event('input', { bubbles: true }));
      rangeEl.dispatchEvent(new Event('change', { bubbles: true }));
    };

    if (valueDesc && valueDesc.get && valueDesc.set && !rangeEl._segValueHooked) {
      rangeEl._segValueHooked = true;
      Object.defineProperty(rangeEl, 'value', {
        configurable: true,
        enumerable: true,
        get() {
          return valueDesc.get.call(this);
        },
        set(v) {
          valueDesc.set.call(this, v);
          syncFromRange(document.activeElement !== customInput);
        }
      });
    }

    buttons.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        applyValue(cfg.presets[idx], true);
      });
    });

    customInput.addEventListener('focus', () => {
      customInput.select();
    });

    customInput.addEventListener('input', () => {
      const cleaned = customInput.value.replace(',', '.').replace(/[^0-9.\-]/g, '');
      const parsed = parseFloat(cleaned);
      if (!Number.isFinite(parsed)) return;
      const rawCandidate = parsed / displayScale;
      if (rawCandidate >= minVal && rawCandidate <= maxVal) {
        applyValue(rawCandidate, false);
      }
    });

    const commitFromInput = () => {
      const cleaned = customInput.value.replace(',', '.').replace(/[^0-9.\-]/g, '');
      const parsed = parseFloat(cleaned);
      if (!Number.isFinite(parsed)) {
        syncFromRange(true);
        return;
      }
      applyValue(parsed / displayScale, true);
    };

    customInput.addEventListener('change', commitFromInput);
    customInput.addEventListener('blur', commitFromInput);
    customInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitFromInput();
        customInput.blur();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        syncFromRange(true);
        customInput.blur();
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        const delta = (e.key === 'ArrowUp' ? 1 : -1) * (cfg.keepStep ? origStep : 1);
        applyValue(getRawValue() + delta, true);
      }
    });

    rangeEl.addEventListener('input', () => syncFromRange(document.activeElement !== customInput));
    rangeEl.addEventListener('change', () => syncFromRange(document.activeElement !== customInput));

    syncFromRange(true);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        indicator.classList.remove('no-anim');
      });
    });
  }

  function resolveStepperConfig(rangeEl, hostItem) {
    const id = rangeEl.id || '';
    if (SETTINGS_SEG_PRESETS[id]) return SETTINGS_SEG_PRESETS[id];
    const attrStep = parseFloat(rangeEl.step);
    const step = Number.isFinite(attrStep) && attrStep > 0 ? attrStep : 1;
    let unit = '';
    const valEl = hostItem ? hostItem.querySelector('.setting-value, .setting-val') : null;
    if (valEl && valEl.textContent) {
      const m = valEl.textContent.trim().match(/(%|px|ms|s|x|°)$/);
      if (m) unit = m[1];
    }
    return { step, unit };
  }

  function upgradeSettingsStepper(rangeEl) {
    if (!rangeEl || rangeEl._stepperUpgraded) return;
    if (rangeEl.id === 'slider-theme-hue' || rangeEl.classList.contains('theme-hue-slider')) return;
    if (rangeEl.closest('.hue-seg')) return;
    const hostItem = rangeEl.closest('.setting-subitem') || rangeEl.closest('.setting-item');
    if (!hostItem) return;

    rangeEl._stepperUpgraded = true;
    rangeEl._segUpgraded = true;
    const cfg = resolveStepperConfig(rangeEl, hostItem);
    const displayScale = cfg.displayScale || 1;
    const decimals = cfg.decimals || 0;
    const unit = cfg.unit || '';
    const minVal = Number.isFinite(parseFloat(rangeEl.min)) ? parseFloat(rangeEl.min) : 0;
    const maxVal = Number.isFinite(parseFloat(rangeEl.max)) ? parseFloat(rangeEl.max) : 100;
    const attrStep = Number.isFinite(parseFloat(rangeEl.step)) && parseFloat(rangeEl.step) > 0 ? parseFloat(rangeEl.step) : 1;
    const stepDelta = Number.isFinite(cfg.step) && cfg.step > 0 ? cfg.step : attrStep;

    if (!cfg.keepStep && attrStep > 1) {
      rangeEl.step = '1';
    }

    rangeEl.classList.add('sl-done', 'seg-range-hidden');
    const slParent = rangeEl.parentElement;
    if (slParent && slParent.classList.contains('sl') && !slParent.classList.contains('hue-seg')) {
      slParent.classList.add('seg-range-hidden');
    }
    hostItem.classList.add('has-seg-control');
    hostItem.querySelectorAll('.setting-hints, .slider-ticks').forEach((node) => {
      if ((node.closest('.setting-subitem') || node.closest('.setting-item')) === hostItem) {
        node.classList.add('seg-range-hidden');
      }
    });
    hostItem.querySelectorAll(':scope > .setting-seg-wrap, :scope > .setting-stepper').forEach((old) => old.remove());

    const formatDisplay = (raw) => {
      const scaled = raw * displayScale;
      if (decimals > 0) return scaled.toFixed(decimals);
      return String(Math.round(scaled));
    };

    const stepper = document.createElement('div');
    stepper.className = 'setting-stepper';
    stepper.dataset.forSlider = rangeEl.id || '';

    const decBtn = document.createElement('button');
    decBtn.type = 'button';
    decBtn.className = 'setting-stepper-btn';
    decBtn.setAttribute('aria-label', 'Decrease');
    decBtn.textContent = '\u2212';

    const valLabel = document.createElement('label');
    valLabel.className = 'setting-stepper-val';

    const valInput = document.createElement('input');
    valInput.type = 'text';
    valInput.inputMode = decimals > 0 ? 'decimal' : 'numeric';
    valInput.autocomplete = 'off';
    valInput.spellcheck = false;
    valInput.className = 'setting-stepper-input';
    valInput.setAttribute('aria-label', 'Value');
    valLabel.appendChild(valInput);

    if (unit) {
      const unitSpan = document.createElement('span');
      unitSpan.className = 'setting-stepper-unit';
      unitSpan.textContent = unit;
      valLabel.appendChild(unitSpan);
    }

    const incBtn = document.createElement('button');
    incBtn.type = 'button';
    incBtn.className = 'setting-stepper-btn';
    incBtn.setAttribute('aria-label', 'Increase');
    incBtn.textContent = '+';

    stepper.appendChild(decBtn);
    stepper.appendChild(valLabel);
    stepper.appendChild(incBtn);
    hostItem.appendChild(stepper);

    const valueDesc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    const getRawValue = () => {
      const raw = parseFloat(valueDesc && valueDesc.get ? valueDesc.get.call(rangeEl) : rangeEl.value);
      return Number.isFinite(raw) ? raw : minVal;
    };
    const setRawNative = (v) => {
      if (valueDesc && valueDesc.set) {
        valueDesc.set.call(rangeEl, String(v));
      } else {
        rangeEl.value = String(v);
      }
    };

    const resizeInput = (text) => {
      const len = Math.max(1, Math.min(5, String(text || '').length));
      valInput.style.width = `${len + 0.35}ch`;
    };

    let internalSync = false;

    const syncUI = (rawVal, updateInputText) => {
      const num = Number.isFinite(rawVal) ? rawVal : getRawValue();
      decBtn.disabled = num <= minVal + 0.0001;
      incBtn.disabled = num >= maxVal - 0.0001;
      if (updateInputText) {
        const formatted = formatDisplay(num);
        valInput.value = formatted;
        resizeInput(formatted);
      }
    };

    const syncFromRange = (updateInputText) => {
      if (internalSync) return;
      syncUI(getRawValue(), updateInputText);
    };

    const applyValue = (rawVal, updateInputText) => {
      let clamped = Math.min(maxVal, Math.max(minVal, rawVal));
      if (cfg.keepStep && attrStep > 1) {
        clamped = Math.min(maxVal, Math.max(minVal, Math.round(clamped / attrStep) * attrStep));
      } else {
        clamped = Math.round(clamped);
      }
      internalSync = true;
      setRawNative(clamped);
      syncUI(clamped, updateInputText);
      internalSync = false;
      rangeEl.dispatchEvent(new Event('input', { bubbles: true }));
      rangeEl.dispatchEvent(new Event('change', { bubbles: true }));
    };

    if (valueDesc && valueDesc.get && valueDesc.set && !rangeEl._segValueHooked) {
      rangeEl._segValueHooked = true;
      Object.defineProperty(rangeEl, 'value', {
        configurable: true,
        enumerable: true,
        get() {
          return valueDesc.get.call(this);
        },
        set(v) {
          valueDesc.set.call(this, v);
          syncFromRange(document.activeElement !== valInput);
        }
      });
    }

    decBtn.addEventListener('click', () => {
      applyValue(getRawValue() - stepDelta, true);
    });

    incBtn.addEventListener('click', () => {
      applyValue(getRawValue() + stepDelta, true);
    });

    valInput.addEventListener('focus', () => {
      valInput.select();
    });

    valInput.addEventListener('input', () => {
      resizeInput(valInput.value);
      const cleaned = valInput.value.replace(',', '.').replace(/[^0-9.\-]/g, '');
      const parsed = parseFloat(cleaned);
      if (!Number.isFinite(parsed)) return;
      const rawCandidate = parsed / displayScale;
      if (rawCandidate >= minVal && rawCandidate <= maxVal) {
        applyValue(rawCandidate, false);
      }
    });

    const commitFromInput = () => {
      const cleaned = valInput.value.replace(',', '.').replace(/[^0-9.\-]/g, '');
      const parsed = parseFloat(cleaned);
      if (!Number.isFinite(parsed)) {
        syncFromRange(true);
        return;
      }
      applyValue(parsed / displayScale, true);
    };

    valInput.addEventListener('change', commitFromInput);
    valInput.addEventListener('blur', commitFromInput);
    valInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitFromInput();
        valInput.blur();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        syncFromRange(true);
        valInput.blur();
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        const delta = (e.key === 'ArrowUp' ? 1 : -1) * stepDelta;
        applyValue(getRawValue() + delta, true);
      }
    });

    rangeEl.addEventListener('input', () => syncFromRange(document.activeElement !== valInput));
    rangeEl.addEventListener('change', () => syncFromRange(document.activeElement !== valInput));

    syncFromRange(true);
  }

  function hideLeftoverRangeArtifacts(scopeRoot) {
    const root = scopeRoot || document.getElementById('view-settings');
    if (!root) return;
    const hosts = [];
    if (root.matches && root.matches('.has-seg-control')) hosts.push(root);
    if (root.querySelectorAll) {
      root.querySelectorAll('.has-seg-control').forEach((h) => hosts.push(h));
    }
    hosts.forEach((host) => {
      Array.from(host.children).forEach((child) => {
        if (!child || !child.matches) return;
        if (child.matches('input[type="range"], .pill-range, .sl:not(.hue-seg), .setting-hints, .slider-ticks')) {
          child.classList.add('seg-range-hidden');
        }
      });
    });
  }

  function initSettingsSegmentedControls(scopeRoot) {
    const root = scopeRoot || document.getElementById('view-settings');
    if (!root) return;
    root.querySelectorAll('input[type="range"]').forEach((rangeEl) => {
      upgradeSettingsStepper(rangeEl);
    });
    hideLeftoverRangeArtifacts(root);
  }
  window.initSettingsSegmentedControls = initSettingsSegmentedControls;

  initSettingsSegmentedControls();
  setTimeout(() => initSettingsSegmentedControls(), 0);
  setTimeout(() => initSettingsSegmentedControls(), 350);
  setTimeout(() => initSettingsSegmentedControls(), 900);

  const settingsViewNode = document.getElementById('view-settings');
  if (settingsViewNode && !settingsViewNode._segObserver) {
    const segObserver = new MutationObserver((mutations) => {
      let needsArtifactSweep = false;
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (!node || node.nodeType !== 1) continue;
          if (node.matches && node.matches('input[type="range"]')) {
            upgradeSettingsStepper(node);
            needsArtifactSweep = true;
          } else if (node.matches && node.matches('.sl:not(.hue-seg), .slider-ticks, .setting-hints')) {
            needsArtifactSweep = true;
          } else if (node.querySelectorAll) {
            const ranges = node.querySelectorAll('input[type="range"]');
            if (ranges.length) {
              ranges.forEach((r) => upgradeSettingsStepper(r));
              needsArtifactSweep = true;
            }
          }
        }
      }
      if (needsArtifactSweep) hideLeftoverRangeArtifacts(settingsViewNode);
    });
    segObserver.observe(settingsViewNode, { childList: true, subtree: true });
    settingsViewNode._segObserver = segObserver;
  }

  function isLyricsFullscreenOnly() {
    return localStorage.getItem('riff_lyrics_fullscreen_only') !== '0';
  }
  window.isLyricsFullscreenOnly = isLyricsFullscreenOnly;
  document.body.classList.toggle('lyrics-fullscreen-only', isLyricsFullscreenOnly());

  applyReducedMotionSetting();
  document.body.classList.toggle('hide-titlebar', !!getAdv('hide_titlebar', false));
  document.body.classList.toggle('keep-bar-timestamps', !getAdv('autohide_timestamps', true));
  document.body.classList.toggle('classic-sidebar', !!getAdv('classic_sidebar', false));
  document.body.classList.toggle('classic-track-rows', localStorage.getItem('riff_classic_track_rows') === '1');
  document.body.classList.toggle('hide-sp-table-cols', localStorage.getItem('riff_sp_table_cols') === '0');
  document.body.classList.toggle('show-source-logo', localStorage.getItem('riff_show_source_logo') === '1');
  document.body.classList.toggle('art-font-on', localStorage.getItem('riff_art_font') !== '0');
  var npAlignInit = localStorage.getItem('riff_np_align') || 'left';
  document.body.classList.toggle('np-align-left', npAlignInit === 'left');
  document.body.classList.toggle('np-align-center', npAlignInit === 'center');
  document.body.classList.toggle('track-rows-compact', localStorage.getItem('riff_track_row_style') === 'compact');

  const applyShowScrollbarsState = (enabled) => {
    const isOn = Boolean(enabled);
    document.documentElement.classList.toggle('show-scrollbars', isOn);
    document.documentElement.classList.toggle('hide-scrollbars', !isOn);
    document.body.classList.toggle('show-scrollbars', isOn);
    document.body.classList.toggle('hide-scrollbars', !isOn);
    const btnShowScrollbars = document.getElementById('btn-show-scrollbars');
    if (btnShowScrollbars) {
      btnShowScrollbars.classList.toggle('active', isOn);
      btnShowScrollbars.setAttribute('aria-pressed', isOn ? 'true' : 'false');
    }
    const toggle = document.getElementById('toggle-show-scrollbars');
    if (toggle) {
      if (toggle.type === 'checkbox') {
        toggle.checked = isOn;
      } else {
        toggle.classList.toggle('active', isOn);
        toggle.setAttribute('aria-pressed', isOn ? 'true' : 'false');
      }
    }
  };
  window.applyShowScrollbarsState = applyShowScrollbarsState;
  applyShowScrollbarsState(localStorage.getItem('riff_show_scrollbars') === '1');

  (function initShowScrollbarsToggle() {
    const isOn = localStorage.getItem('riff_show_scrollbars') === '1';
    applyShowScrollbarsState(isOn);
    const btnShowScrollbars = document.getElementById('btn-show-scrollbars');
    if (btnShowScrollbars && !btnShowScrollbars._scrollbarsBound) {
      btnShowScrollbars._scrollbarsBound = true;
      btnShowScrollbars.addEventListener('click', () => {
        const next = !document.documentElement.classList.contains('show-scrollbars');
        localStorage.setItem('riff_show_scrollbars', next ? '1' : '0');
        applyShowScrollbarsState(next);
      });
    }
    const toggle = document.getElementById('toggle-show-scrollbars');
    if (toggle && !toggle._scrollbarsBound) {
      toggle._scrollbarsBound = true;
      if (toggle.type === 'checkbox') {
        toggle.addEventListener('change', () => {
          const enabled = Boolean(toggle.checked);
          localStorage.setItem('riff_show_scrollbars', enabled ? '1' : '0');
          applyShowScrollbarsState(enabled);
        });
      } else {
        toggle.addEventListener('click', () => {
          const enabled = !document.documentElement.classList.contains('show-scrollbars');
          localStorage.setItem('riff_show_scrollbars', enabled ? '1' : '0');
          applyShowScrollbarsState(enabled);
        });
      }
    }
  })();

  var titlebarRevealHideTimer = null;
  var pointerY = Infinity;
  var titlebar = document.querySelector('.titlebar');
  var clearTitlebarRevealHideTimer = () => {
    if (titlebarRevealHideTimer) {
      clearTimeout(titlebarRevealHideTimer);
      titlebarRevealHideTimer = null;
    }
  };
  var scheduleTitlebarRevealHide = (delay = 350) => {
    clearTitlebarRevealHideTimer();
    titlebarRevealHideTimer = setTimeout(() => {
      titlebarRevealHideTimer = null;
      if (pointerY > 48 || pointerY === Infinity) {
        document.body.classList.remove('titlebar-reveal');
      }
    }, delay);
  };
  window.addEventListener('pointermove', (event) => {
    pointerY = event.clientY;
    if (!document.body.classList.contains('hide-titlebar')) {
      document.body.classList.remove('titlebar-reveal');
      clearTitlebarRevealHideTimer();
      return;
    }
    if (pointerY <= 16) {
      clearTitlebarRevealHideTimer();
      document.body.classList.add('titlebar-reveal');
    } else if (document.body.classList.contains('titlebar-reveal')) {
      if (pointerY <= 48) {
        clearTitlebarRevealHideTimer();
      } else if (!titlebarRevealHideTimer) {
        scheduleTitlebarRevealHide(350);
      }
    }
  });
  if (titlebar) {
    titlebar.addEventListener('pointerenter', clearTitlebarRevealHideTimer);
    titlebar.addEventListener('pointermove', clearTitlebarRevealHideTimer);
    titlebar.addEventListener('pointerleave', (event) => {
      if (document.body.classList.contains('hide-titlebar') && event.clientY > 40) {
        scheduleTitlebarRevealHide(350);
      }
    });
  }
  document.addEventListener('mouseleave', (event) => {
    if (!document.body.classList.contains('hide-titlebar')) return;
    if (event.clientY > 0 && event.clientY <= 48) {
      return;
    }
    pointerY = Infinity;
    scheduleTitlebarRevealHide(600);
  });
  window.addEventListener('blur', () => {
    if (!document.body.classList.contains('hide-titlebar')) return;
    pointerY = Infinity;
    scheduleTitlebarRevealHide(200);
  });

  if (window.electronAPI && window.electronAPI.platform === 'darwin' && window.electronAPI.setWindowButtonsVisible) {
    let macButtonsVisible = null;
    const syncMacWindowButtons = () => {
      const cls = document.body.classList;
      const visible = !cls.contains('hide-titlebar') || cls.contains('titlebar-reveal');
      if (visible === macButtonsVisible) return;
      macButtonsVisible = visible;
      window.electronAPI.setWindowButtonsVisible(visible);
    };
    new MutationObserver(syncMacWindowButtons).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    syncMacWindowButtons();
  }

  var railDrawer = document.getElementById('rail-drawer');
  var sidebarEl = document.querySelector('.sidebar');
  var btnTogglePresets = document.getElementById('btn-toggle-presets-drawer');
  var btnTogglePlaylists = document.getElementById('btn-toggle-playlists-drawer');
  var btnCloseDrawer = document.getElementById('btn-close-rail-drawer');
  var sectionPresets = document.getElementById('drawer-section-presets');
  var sectionPlaylists = document.getElementById('drawer-section-playlists');
  var drawerTitle = document.getElementById('rail-drawer-title');

  var openDrawerState = null;
  var activeDrawerMode = null;
  var railDrawerCloseTimeout = null;

  function applyDrawerState(triggerBtn) {
    if (!railDrawer) return;
    if ((typeof window.isMobile === 'function' ? window.isMobile() : window.innerWidth <= 768) && railDrawer.parentElement !== document.body) {
      document.body.appendChild(railDrawer);
    }

    const btnSbP = document.getElementById('btn-sb-presets');
    if (btnSbP) btnSbP.classList.toggle('active', openDrawerState === 'presets');

    if (!openDrawerState) {
      if (activeDrawerMode !== null) {
        if (sidebarEl) sidebarEl.classList.remove('has-drawer-open');
        if (btnTogglePresets) btnTogglePresets.classList.remove('active');
        if (btnTogglePlaylists) btnTogglePlaylists.classList.remove('active');
        activeDrawerMode = null;
        if (railDrawerCloseTimeout) {
          clearTimeout(railDrawerCloseTimeout);
          railDrawerCloseTimeout = null;
        }
        railDrawer.classList.remove('open');
        railDrawerCloseTimeout = setTimeout(() => {
          railDrawer.classList.add('hidden');
          railDrawerCloseTimeout = null;
        }, 200);
      }
    } else {
      const isPresets = openDrawerState === 'presets';
      const trigger = triggerBtn || (isPresets ? btnTogglePresets : btnTogglePlaylists);

      if (btnTogglePresets) btnTogglePresets.classList.toggle('active', isPresets);
      if (btnTogglePlaylists) btnTogglePlaylists.classList.toggle('active', !isPresets);
      railDrawer.classList.toggle('drawer-presets-mode', isPresets);

      if (activeDrawerMode === null) {
        activeDrawerMode = openDrawerState;
        if (railDrawerCloseTimeout) {
          clearTimeout(railDrawerCloseTimeout);
          railDrawerCloseTimeout = null;
        }
        railDrawer.classList.remove('hidden');
        void railDrawer.offsetWidth;
        railDrawer.classList.add('open');
        if (sectionPresets) sectionPresets.style.display = isPresets ? 'flex' : 'none';
        if (sectionPlaylists) sectionPlaylists.style.display = isPresets ? 'none' : 'flex';
        if (drawerTitle) drawerTitle.textContent = isPresets ? 'Presets' : 'Playlists';
        if (el.btnSavePresetDialog) el.btnSavePresetDialog.style.display = isPresets ? 'inline-flex' : 'none';
        if (el.btnNewPlaylist) el.btnNewPlaylist.style.display = isPresets ? 'none' : 'inline-flex';
        if (sidebarEl) sidebarEl.classList.add('has-drawer-open');
        if (isPresets) {
          renderPresets();
          requestAnimationFrame(updatePresetsFade);
        } else {
          renderPlaylistsList();
        }
      } else if (activeDrawerMode !== openDrawerState) {
        activeDrawerMode = openDrawerState;
        const outgoing = isPresets ? sectionPlaylists : sectionPresets;
        const incoming = isPresets ? sectionPresets : sectionPlaylists;

        if (outgoing) outgoing.classList.add('section-switching-out');
        setTimeout(() => {
          if (outgoing) {
            outgoing.style.display = 'none';
            outgoing.classList.remove('section-switching-out');
          }
          if (drawerTitle) drawerTitle.textContent = isPresets ? 'Presets' : 'Playlists';
          railDrawer.classList.toggle('drawer-presets-mode', isPresets);
          if (el.btnSavePresetDialog) el.btnSavePresetDialog.style.display = isPresets ? 'inline-flex' : 'none';
          if (el.btnNewPlaylist) el.btnNewPlaylist.style.display = isPresets ? 'none' : 'inline-flex';
          if (!isPresets && typeof hideInlinePresetSaveRow === 'function') hideInlinePresetSaveRow();
          if (incoming) {
            incoming.style.display = 'flex';
            incoming.classList.add('section-switching-in');
            setTimeout(() => incoming.classList.remove('section-switching-in'), 200);
            if (isPresets) {
              renderPresets();
              requestAnimationFrame(updatePresetsFade);
            } else {
              renderPlaylistsList();
            }
          }
        }, 120);
      }
    }
  }

  function openDrawer(mode, triggerBtn) {
    openDrawerState = mode;
    applyDrawerState(triggerBtn);
  }

  function closeDrawer() {
    openDrawerState = null;
    if (typeof hideInlinePresetSaveRow === 'function') hideInlinePresetSaveRow();
    applyDrawerState();
  }

  if (btnTogglePresets) {
    btnTogglePresets.addEventListener('click', (e) => {
      e.stopPropagation();
      openDrawerState = openDrawerState === 'presets' ? null : 'presets';
      applyDrawerState(btnTogglePresets);
    });
  }

  if (btnTogglePlaylists) {
    btnTogglePlaylists.addEventListener('click', (e) => {
      e.stopPropagation();
      openDrawerState = openDrawerState === 'playlists' ? null : 'playlists';
      applyDrawerState(btnTogglePlaylists);
    });
  }

  if (btnCloseDrawer) {
    btnCloseDrawer.addEventListener('click', () => closeDrawer());
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && openDrawerState) closeDrawer();
  });



  var rpMarqueeRaf = 0;

  function updateRightPanelTitleMarquee() {
    if (rpMarqueeRaf) return;
    rpMarqueeRaf = requestAnimationFrame(() => {
      rpMarqueeRaf = 0;
      if (!state.isRightPanelOpen || state.isTvKaraokeOpen) return;
      const titleEl = el.rightPanelTitle || document.getElementById('right-panel-title');
      if (!titleEl) return;
      let inner = titleEl.querySelector('.rp-title-inner');
      if (!inner) {
        const txt = titleEl.textContent || '';
        titleEl.textContent = '';
        inner = document.createElement('span');
        inner.className = 'rp-title-inner';
        inner.textContent = txt;
        titleEl.appendChild(inner);
      }
      const curText = inner.textContent || '';
      const boxW = titleEl.clientWidth;
      if (boxW <= 20) return;
      if (titleEl._lastMarqueeText === curText && titleEl._lastMarqueeBoxW === boxW) return;
      const textW = inner.scrollWidth;
      titleEl._lastMarqueeText = curText;
      titleEl._lastMarqueeBoxW = boxW;
      if (textW > boxW + 2) {
        const dist = Math.ceil(textW - boxW + 16);
        const dur = Math.max(7, Math.min(20, 5 + dist / 24));
        const distStr = '-' + dist + 'px';
        const durStr = dur.toFixed(1) + 's';
        if (titleEl.style.getPropertyValue('--rp-marquee-dist') !== distStr) {
          titleEl.style.setProperty('--rp-marquee-dist', distStr);
        }
        if (titleEl.style.getPropertyValue('--rp-marquee-dur') !== durStr) {
          titleEl.style.setProperty('--rp-marquee-dur', durStr);
        }
        if (!titleEl.classList.contains('is-marquee')) {
          titleEl.classList.add('is-marquee');
        }
        if (titleEl.classList.contains('fade-end')) {
          titleEl.classList.remove('fade-end');
        }
      } else if (titleEl.classList.contains('is-marquee') || titleEl.classList.contains('fade-end')) {
        titleEl.classList.remove('is-marquee', 'fade-end');
        titleEl.style.removeProperty('--rp-marquee-dist');
        titleEl.style.removeProperty('--rp-marquee-dur');
      }
    });
  }

  function riffSlotReducedMotion() {
    const cls = document.body && document.body.classList;
    if (cls && (cls.contains('disable-animations') || cls.contains('force-reduced-motion') || cls.contains('perf'))) return true;
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function riffSlotSwap(hostEl, renderFn, textKey, dir) {
    if (!hostEl) return;
    const key = String(textKey == null ? '' : textKey);
    hostEl.classList.add('riff-slot-viewport');
    hostEl.style.setProperty('position', 'relative', 'important');
    hostEl.style.setProperty('display', 'block', 'important');
    hostEl.style.setProperty('overflow', 'hidden', 'important');
    const slotH = hostEl.id === 'tv-karaoke-artist'
      ? 'max(1.36em, 24px)'
      : (hostEl.id === 'playbar-artist' ? 'max(1.36em, 20px)' : '1.36em');
    hostEl.style.setProperty('height', slotH, 'important');
    hostEl.style.setProperty('line-height', slotH, 'important');
    hostEl.style.setProperty('min-width', '0', 'important');

    if (hostEl.id === 'tv-karaoke-title' && typeof window.stopTvkTitleMarquee === 'function') {
      window.stopTvkTitleMarquee(true);
    }

    const prevKey = hostEl._slotKey;
    const existingIn = hostEl.querySelector(':scope > .riff-slot-in');
    if (prevKey === key && existingIn) {
      if (hostEl.id === 'tv-karaoke-title' && typeof window.updateTvkTitleMarquee === 'function') {
        requestAnimationFrame(() => window.updateTvkTitleMarquee(true));
      }
      return;
    }
    if (hostEl._slotTimer) {
      clearTimeout(hostEl._slotTimer);
      hostEl._slotTimer = 0;
    }
    if (hostEl._slotOutAnim && typeof hostEl._slotOutAnim.cancel === 'function') {
      try { hostEl._slotOutAnim.cancel(); } catch (_) {}
      hostEl._slotOutAnim = null;
    }
    if (hostEl._slotInAnim && typeof hostEl._slotInAnim.cancel === 'function') {
      try { hostEl._slotInAnim.cancel(); } catch (_) {}
      hostEl._slotInAnim = null;
    }
    hostEl.querySelectorAll(':scope > .riff-slot-out').forEach((n) => n.remove());
    const token = (hostEl._slotToken || 0) + 1;
    hostEl._slotToken = token;
    hostEl._slotKey = key;

    const applyLayerBase = (node, z) => {
      node.style.position = 'absolute';
      node.style.left = '0';
      node.style.right = '0';
      node.style.top = '0';
      node.style.bottom = '0';
      node.style.display = 'block';
      node.style.width = '100%';
      node.style.height = '100%';
      node.style.lineHeight = 'inherit';
      node.style.whiteSpace = 'nowrap';
      node.style.overflow = 'hidden';
      node.style.textOverflow = 'clip';
      node.style.zIndex = String(z);
      node.style.willChange = 'transform, opacity';
    };

    const inSpan = document.createElement('span');
    inSpan.className = 'riff-slot-item riff-slot-in';
    applyLayerBase(inSpan, 2);
    renderFn(inSpan);

    const syncInnerOverflow = () => {
      if (!inSpan.isConnected) return;
      if (hostEl.id === 'tv-karaoke-title') {
        if (inSpan._lastOverflowState !== false) {
          inSpan._lastOverflowState = false;
          inSpan.classList.remove('is-overflowing', 'fade-end');
        }
        return;
      }
      const cw = inSpan.clientWidth;
      if (cw <= 0) return;
      const innerChild = inSpan.firstElementChild;
      const measuredW = Math.max(inSpan.scrollWidth, innerChild ? innerChild.scrollWidth : 0);
      const isOver = measuredW > cw + 1;
      if (inSpan._lastOverflowState !== isOver) {
        inSpan._lastOverflowState = isOver;
        inSpan.classList.toggle('is-overflowing', isOver);
        inSpan.classList.toggle('fade-end', isOver);
      }
    };

    const notifySettled = () => {
      syncInnerOverflow();
      if (hostEl.id === 'tv-karaoke-title' && typeof window.updateTvkTitleMarquee === 'function') {
        requestAnimationFrame(() => window.updateTvkTitleMarquee(true));
      }
    };

    const isMobSlot = Boolean(typeof window.isMobile === 'function' && window.isMobile());
    if (isMobSlot || prevKey === undefined || !existingIn || riffSlotReducedMotion()) {
      hostEl.textContent = '';
      inSpan.style.transform = '';
      inSpan.style.opacity = '1';
      inSpan.style.willChange = 'auto';
      hostEl.appendChild(inSpan);
      requestAnimationFrame(notifySettled);
      return;
    }

    const outSpan = existingIn;
    if (typeof outSpan.getAnimations === 'function') {
      outSpan.getAnimations().forEach((a) => { try { a.cancel(); } catch (_) {} });
    }
    outSpan.classList.remove('riff-slot-in', 'slot-in-up', 'slot-in-down');
    outSpan.classList.add('riff-slot-out');
    applyLayerBase(outSpan, 1);
    outSpan.style.pointerEvents = 'none';

    const ease = 'cubic-bezier(0.22, 1, 0.36, 1)';
    const dur = 220;
    const outToY = dir < 0 ? '100%' : '-100%';
    const inFromY = dir < 0 ? '-100%' : '100%';

    outSpan.style.transform = 'translate3d(0, 0, 0)';
    outSpan.style.opacity = '1';
    inSpan.style.transform = `translate3d(0, ${inFromY}, 0)`;
    inSpan.style.opacity = '0';

    hostEl.textContent = '';
    hostEl.appendChild(outSpan);
    hostEl.appendChild(inSpan);
    requestAnimationFrame(syncInnerOverflow);

    if (typeof outSpan.animate === 'function' && typeof inSpan.animate === 'function') {
      hostEl._slotOutAnim = outSpan.animate(
        [
          { transform: 'translate3d(0, 0, 0)', opacity: 1 },
          { transform: `translate3d(0, ${outToY}, 0)`, opacity: 0 }
        ],
        { duration: dur, easing: ease, fill: 'both' }
      );
      hostEl._slotInAnim = inSpan.animate(
        [
          { transform: `translate3d(0, ${inFromY}, 0)`, opacity: 0 },
          { transform: 'translate3d(0, 0, 0)', opacity: 1 }
        ],
        { duration: dur, easing: ease, fill: 'both' }
      );
      hostEl._slotInAnim.onfinish = () => {
        if (hostEl._slotToken !== token) return;
        if (hostEl._slotTimer) { clearTimeout(hostEl._slotTimer); hostEl._slotTimer = 0; }
        if (hostEl._slotOutAnim) { try { hostEl._slotOutAnim.cancel(); } catch (_) {} hostEl._slotOutAnim = null; }
        if (hostEl._slotInAnim) { try { hostEl._slotInAnim.cancel(); } catch (_) {} hostEl._slotInAnim = null; }
        if (outSpan.parentNode === hostEl) outSpan.remove();
        inSpan.classList.remove('slot-in-up', 'slot-in-down');
        inSpan.style.transform = '';
        inSpan.style.opacity = '';
        inSpan.style.willChange = 'auto';
        notifySettled();
      };
    } else {
      void inSpan.offsetHeight;
      outSpan.classList.add(dir < 0 ? 'slot-out-down' : 'slot-out-up');
      inSpan.classList.add(dir < 0 ? 'slot-in-down' : 'slot-in-up');
    }

    hostEl._slotTimer = setTimeout(() => {
      if (hostEl._slotToken !== token) return;
      hostEl._slotTimer = 0;
      hostEl._slotOutAnim = null;
      hostEl._slotInAnim = null;
      if (outSpan.parentElement === hostEl) outSpan.remove();
      inSpan.classList.remove('slot-in-up', 'slot-in-down');
      inSpan.style.transform = '';
      inSpan.style.opacity = '';
      inSpan.style.willChange = 'auto';
      notifySettled();
    }, dur + 20);
  }
  window.riffSlotSwap = riffSlotSwap;

  (function initMobileDropdownZIndexElevation() {
    const parentSelector = '.settings-card, .settings-row, .setting-item, .setting-row, .setting-collapse, .settings-group-collapse, .m3-group, .settings-section, .tvk-row, .hq-control-group';
    const openState = new WeakMap();
    const closeTimers = new WeakMap();
    const closeTokens = new WeakMap();
    const closeHandlers = new WeakMap();
    let hasElevatedParent = false;

    const prefersReducedMotion = () => {
      if (document.body && (document.body.classList.contains('disable-animations') || document.body.classList.contains('perf') || document.body.classList.contains('force-reduced-motion'))) {
        return true;
      }
      return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    };

    const getMenuForDropdown = (dd) => {
      if (!dd) return null;
      if (dd.matches && dd.matches('.m3-dropdown-menu, .sp-chart-country-menu')) return dd;
      return dd.querySelector(':scope > .m3-dropdown-menu, :scope > .sp-chart-country-menu');
    };

    const getDropdownForMenu = (menu) => {
      if (!menu) return null;
      return menu.closest('.m3-dropdown, .sp-chart-country-wrap') || menu;
    };

    const syncDropdownElevation = () => {
      document.querySelectorAll('.dropdown-parent-open, .is-dropdown-open').forEach((node) => {
        node.classList.remove('dropdown-parent-open', 'is-dropdown-open');
      });
      const openDropdowns = document.querySelectorAll('.m3-dropdown.open, .m3-dropdown.is-closing, .sp-chart-country-wrap.open, .sp-chart-country-wrap.is-closing, .m3-dropdown-menu.open, .m3-dropdown-menu.visible, .m3-dropdown-menu.is-closing');
      hasElevatedParent = openDropdowns.length > 0;
      openDropdowns.forEach((node) => {
        let cur = node.parentElement;
        while (cur && cur !== document.body) {
          if (cur.matches && cur.matches(parentSelector)) {
            cur.classList.add('dropdown-parent-open', 'is-dropdown-open');
          }
          cur = cur.parentElement;
        }
      });
    };

    const cancelPendingClose = (dd) => {
      closeTokens.set(dd, (closeTokens.get(dd) || 0) + 1);
      const tId = closeTimers.get(dd);
      if (tId) {
        clearTimeout(tId);
        closeTimers.delete(dd);
      }
      const prevHandler = closeHandlers.get(dd);
      const menu = getMenuForDropdown(dd);
      if (prevHandler && menu) {
        menu.removeEventListener('transitionend', prevHandler);
      }
      closeHandlers.delete(dd);
      dd.classList.remove('is-closing');
      if (menu) menu.classList.remove('is-closing');
    };

    const startClosing = (dd) => {
      const menu = getMenuForDropdown(dd);
      if (!menu) {
        syncDropdownElevation();
        return;
      }
      cancelPendingClose(dd);
      const token = (closeTokens.get(dd) || 0) + 1;
      closeTokens.set(dd, token);
      if (prefersReducedMotion()) {
        dd.classList.remove('is-closing', 'flip-up');
        menu.classList.remove('is-closing');
        syncDropdownElevation();
        return;
      }
      dd.classList.add('is-closing');
      menu.classList.add('is-closing');
      syncDropdownElevation();

      const finish = () => {
        if (closeTokens.get(dd) !== token) return;
        const tId = closeTimers.get(dd);
        if (tId) {
          clearTimeout(tId);
          closeTimers.delete(dd);
        }
        menu.removeEventListener('transitionend', onEnd);
        closeHandlers.delete(dd);
        dd.classList.remove('is-closing');
        menu.classList.remove('is-closing');
        if (!dd.classList.contains('open')) {
          dd.classList.remove('flip-up');
        }
        syncDropdownElevation();
      };
      const onEnd = (ev) => {
        if (ev.target !== menu) return;
        if (ev.propertyName !== 'opacity' && ev.propertyName !== 'transform') return;
        finish();
      };
      closeHandlers.set(dd, onEnd);
      menu.addEventListener('transitionend', onEnd);
      closeTimers.set(dd, setTimeout(finish, 200));
    };

    const handleDropdownClassChange = (node) => {
      if (!node || !node.matches) return;
      const isMenuOnly = node.matches('.m3-dropdown-menu, .sp-chart-country-menu');
      const dd = isMenuOnly ? getDropdownForMenu(node) : node;
      if (!dd) return;
      const isOpen = isMenuOnly
        ? (node.classList.contains('open') || node.classList.contains('visible') || dd.classList.contains('open'))
        : dd.classList.contains('open');
      const wasOpen = Boolean(openState.get(dd));
      if (isOpen === wasOpen) return;
      openState.set(dd, isOpen);
      if (isOpen) {
        cancelPendingClose(dd);
        syncDropdownElevation();
      } else {
        startClosing(dd);
      }
    };

    let elevationRaf = 0;
    const scheduleDropdownElevation = () => {
      if (elevationRaf) return;
      elevationRaf = requestAnimationFrame(() => {
        elevationRaf = 0;
        syncDropdownElevation();
      });
    };
    document.addEventListener('click', (ev) => {
      const target = ev && ev.target;
      const nearDropdown = Boolean(target && target.closest && target.closest('.m3-dropdown, .m3-dropdown-menu, .m3-dropdown-trigger, .sp-chart-country-wrap'));
      if (!nearDropdown && !hasElevatedParent) return;
      scheduleDropdownElevation();
    }, true);
    if (typeof MutationObserver !== 'undefined') {
      const obs = new MutationObserver((mutations) => {
        let sawDrop = false;
        for (let i = 0; i < mutations.length; i++) {
          const tNode = mutations[i].target;
          if (tNode && tNode.matches && tNode.matches('.m3-dropdown, .m3-dropdown-menu, .sp-chart-country-wrap, .sp-chart-country-menu')) {
            handleDropdownClassChange(tNode);
            sawDrop = true;
          }
        }
        if (sawDrop) scheduleDropdownElevation();
      });
      const attach = () => {
        document.querySelectorAll('.m3-dropdown, .m3-dropdown-menu, .sp-chart-country-wrap, .sp-chart-country-menu').forEach((node) => {
          obs.observe(node, { attributes: true, attributeFilter: ['class'] });
        });
      };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', attach, { once: true });
      else attach();
    }
  })();

  function updateNowPlayingUI(track) {
    if (!track) return;
    const slotTrackTitle = track.title || 'Untitled';
    const slotTrackArtist = track.artist || '';
    const slotTitleKey = String(track.id || '') + '|' + slotTrackTitle;
    const slotArtistKey = String(track.id || '') + '|' + slotTrackArtist;
    const combinedTrackKey = slotTitleKey + '||' + slotArtistKey;
    const isSameTrackMeta = window._lastNowPlayingTrackKey === combinedTrackKey;

    const curSlotIdx = (typeof state.queueIndex === 'number') ? state.queueIndex : -1;
    const prevSlotIdx = (typeof window._prevSlotQueueIdx === 'number') ? window._prevSlotQueueIdx : curSlotIdx;
    const slotDir = isSameTrackMeta
      ? 1
      : ((typeof window._lastSkipDir === 'number' && window._lastSkipDir !== 0)
        ? window._lastSkipDir
        : (curSlotIdx >= 0 && prevSlotIdx >= 0 && curSlotIdx < prevSlotIdx ? -1 : 1));
    if (!isSameTrackMeta) {
      window._lastNowPlayingTrackKey = combinedTrackKey;
      window._prevSlotQueueIdx = curSlotIdx;
      window._lastSkipDir = 0;
    }

    if (el.playbarTitle) {
      if (!(el.playbarTitle._slotKey === slotTitleKey && el.playbarTitle.querySelector(':scope > .riff-slot-in'))) {
        riffSlotSwap(el.playbarTitle, (s) => { s.textContent = slotTrackTitle; }, slotTitleKey, slotDir);
      }
      el.playbarTitle.dataset.origTitle = track.title || '';
    }
    if (el.playbarArtist) {
      if (!(el.playbarArtist._slotKey === slotArtistKey && el.playbarArtist.querySelector(':scope > .riff-slot-in'))) {
        riffSlotSwap(el.playbarArtist, (s) => {
          renderClickableArtists(s, track.artist, track);
          s.insertAdjacentHTML('afterbegin', getTrackSourceBadgeHtml(track));
          const expNode = typeof window.createExplicitBadgeNode === 'function'
            ? window.createExplicitBadgeNode(track)
            : (typeof isTrackExplicit === 'function' && isTrackExplicit(track) ? (() => { const b = document.createElement('span'); b.className = 'explicit-badge'; b.title = 'Explicit'; b.textContent = 'E'; return b; })() : null);
          if (expNode) s.prepend(expNode);
        }, slotArtistKey, slotDir);
      }
      if (typeof window.applyArtistAvatar === 'function') {
        window.applyArtistAvatar(el.playbarArtist, track.artist, track, 18);
      }
    }

    const artWrap = document.getElementById('playbar-artwork-wrapper');
    const thumb = getTrackThumbUrl(track);
    if (thumb) {
      if (artWrap) artWrap.classList.add('has-artwork');
      if (el.playbarArtwork) {
        if (el.playbarArtwork.dataset.loadedThumb !== thumb) {
          el.playbarArtwork.dataset.loadedThumb = thumb;
          el.playbarArtwork.onload = () => {
            if (state.currentTrack && 'mediaSession' in navigator && navigator.mediaSession.metadata) {
              const curThumb = (typeof getTrackThumbUrl === 'function' ? getTrackThumbUrl(state.currentTrack) : '') || state.currentTrack.thumbnail || '';
              const art = getMediaArtwork(curThumb);
              if (art.length > 0) {
                navigator.mediaSession.metadata.artwork = art;
              }
            }
          };
          el.playbarArtwork.referrerPolicy = 'no-referrer';
          el.playbarArtwork.decoding = 'sync';
          el.playbarArtwork.src = thumb;
          if (typeof m3cSetImage === 'function') m3cSetImage(thumb);
          if (Array.isArray(state.queue) && state.queueIndex >= 0) {
            requestAnimationFrame(() => {
              [state.queueIndex - 1, state.queueIndex + 1, state.queueIndex + 2].forEach((qi) => {
                const qt = state.queue[qi];
                if (!qt) return;
                const qu = getTrackThumbUrl(qt);
                if (qu) {
                  const pre = new Image();
                  pre.referrerPolicy = 'no-referrer';
                  pre.decoding = 'async';
                  pre.src = qu;
                  if (typeof pre.decode === 'function') pre.decode().catch(() => {});
                }
              });
            });
          }
        }
        el.playbarArtwork.style.display = 'block';
        el.playbarArtwork.onerror = () => {
          if (state.currentTrack && getTrackArt(state.currentTrack).cover) {
            setTrackArt(state.currentTrack, { cover: undefined });
            const defThumb = state.currentTrack.thumbnail || '';
            el.playbarArtwork.src = defThumb;
            if (typeof m3cSetImage === 'function') m3cSetImage(defThumb);
            if (el.rightPanelCover) el.rightPanelCover.src = defThumb;
            updateRightPanelBanner(defThumb);
            updateThemeFromState();
            return;
          }
          if (artWrap) artWrap.classList.remove('has-artwork');
          el.playbarArtwork.removeAttribute('src');
          el.playbarArtwork.style.display = 'none';
          if (el.artworkFallback) el.artworkFallback.style.display = 'flex';
        };
      }
      if (el.artworkFallback) el.artworkFallback.style.display = 'none';
      if (el.rightPanelCover) {
        if (el.rightPanelCover.dataset.loadedThumb !== thumb) {
          el.rightPanelCover.dataset.loadedThumb = thumb;
          el.rightPanelCover.referrerPolicy = 'no-referrer';
          el.rightPanelCover.decoding = 'sync';
          el.rightPanelCover.src = thumb;
        }
        el.rightPanelCover.style.display = 'block';
        el.rightPanelCover.onerror = () => {
          if (state.currentTrack && getTrackArt(state.currentTrack).cover) {
            setTrackArt(state.currentTrack, { cover: undefined });
            const defThumb = state.currentTrack.thumbnail || '';
            el.rightPanelCover.src = defThumb;
            if (el.playbarArtwork) {
              el.playbarArtwork.src = defThumb;
              if (typeof m3cSetImage === 'function') m3cSetImage(defThumb);
            }
            updateRightPanelBanner(defThumb);
            updateThemeFromState();
            return;
          }
          el.rightPanelCover.style.display = 'none';
          if (el.rightPanelFallback) el.rightPanelFallback.style.display = 'flex';
          el.rightPanelArtworkBox?.classList.remove('has-cover');
        };
      }
      if (el.rightPanelFallback) el.rightPanelFallback.style.display = 'none';
      el.rightPanelArtworkBox?.classList.add('has-cover');
    } else {
      if (artWrap) artWrap.classList.remove('has-artwork');
      if (el.playbarArtwork) {
        el.playbarArtwork.removeAttribute('src');
        el.playbarArtwork.style.display = 'none';
      }
      if (typeof m3cSetImage === 'function') m3cSetImage('');
      if (el.artworkFallback) el.artworkFallback.style.display = 'flex';
      if (el.rightPanelCover) {
        el.rightPanelCover.removeAttribute('src');
        el.rightPanelCover.style.display = 'none';
      }
      if (el.rightPanelFallback) el.rightPanelFallback.style.display = 'flex';
      el.rightPanelArtworkBox?.classList.remove('has-cover');
    }

    if (el.rightPanelTitle) {
      if (!(el.rightPanelTitle._slotKey === slotTitleKey && el.rightPanelTitle.querySelector(':scope > .riff-slot-in'))) {
        riffSlotSwap(el.rightPanelTitle, (s) => {
          s.innerHTML = '<span class="rp-title-inner">' + escapeHtml(slotTrackTitle) + '</span>';
        }, slotTitleKey, slotDir);
        requestAnimationFrame(updateRightPanelTitleMarquee);
      }
    }
    if (el.rightPanelArtist) {
      if (!(el.rightPanelArtist._slotKey === slotArtistKey && el.rightPanelArtist.querySelector(':scope > .riff-slot-in'))) {
        riffSlotSwap(el.rightPanelArtist, (s) => {
          renderClickableArtists(s, track.artist, track);
          const expNode = typeof window.createExplicitBadgeNode === 'function'
            ? window.createExplicitBadgeNode(track)
            : (typeof isTrackExplicit === 'function' && isTrackExplicit(track) ? (() => { const b = document.createElement('span'); b.className = 'explicit-badge'; b.title = 'Explicit'; b.textContent = 'E'; return b; })() : null);
          if (expNode) s.prepend(expNode);
        }, slotArtistKey, slotDir);
      }
    }

    if (el.btnPlaybarMore) el.btnPlaybarMore.style.display = '';
    if (track && track.duration) {
      const formattedDur = formatDuration(track.duration);
      if (el.timeDuration) el.timeDuration.textContent = formattedDur;
      if (el.tvkTimeDuration) el.tvkTimeDuration.textContent = formattedDur;
    }

    updateFavoriteIcon();
    if (typeof updateRpSaveButton === 'function') updateRpSaveButton();
    highlightPlayingRow();
    requestAnimationFrame(() => {
      updateMediaSession();
      updateRightPanelBanner(thumb);
    });
    if (window._npAccentDeferTimer) {
      clearTimeout(window._npAccentDeferTimer);
      window._npAccentDeferTimer = 0;
    }
    if (window._npAccentDeferRaf) {
      cancelAnimationFrame(window._npAccentDeferRaf);
      window._npAccentDeferRaf = 0;
    }
    window._npAccentDeferTimer = setTimeout(() => {
      window._npAccentDeferTimer = 0;
      window._npAccentDeferRaf = requestAnimationFrame(() => {
        window._npAccentDeferRaf = 0;
        if (state.currentTrack !== track) return;
        updateRightPanelGradientColor(thumb);
        refreshMeshCover();
        updateActiveCoverBg();
        if (state.isTvKaraokeOpen) {
          syncTvkAmbientBg();
        }
        applyVisualEffects();
        if (state.themeMode === 'auto') {
          updateThemeFromState();
        }
      });
    }, 64);
    if (state.isTvKaraokeOpen) {
      const tvkTitleEl = document.getElementById('tv-karaoke-title');
      const tvkArtistEl = document.getElementById('tv-karaoke-artist');
      const tvCoverSync = document.getElementById('tv-cover');
      const prevTvkTitleIn = tvkTitleEl ? tvkTitleEl.querySelector(':scope > .riff-slot-in') : null;
      const prevTvkArtistIn = tvkArtistEl ? tvkArtistEl.querySelector(':scope > .riff-slot-in') : null;
      const prevTvkTitleKey = tvkTitleEl ? tvkTitleEl._slotKey : undefined;
      const prevTvkArtistKey = tvkArtistEl ? tvkArtistEl._slotKey : undefined;
      const sameTvkTitle = Boolean(tvkTitleEl && prevTvkTitleKey === slotTitleKey && prevTvkTitleIn);
      const sameTvkArtist = Boolean(tvkArtistEl && prevTvkArtistKey === slotArtistKey && prevTvkArtistIn);

      if (!sameTvkTitle || !sameTvkArtist) {
        const prevTvkTitleHtml = prevTvkTitleIn ? prevTvkTitleIn.innerHTML : (tvkTitleEl ? tvkTitleEl.innerHTML : '');
        const prevTvkArtistHtml = prevTvkArtistIn ? prevTvkArtistIn.innerHTML : (tvkArtistEl ? tvkArtistEl.innerHTML : '');
        const prevTvkTitleText = (prevTvkTitleIn ? prevTvkTitleIn.textContent : (tvkTitleEl ? tvkTitleEl.textContent : '') || '').trim();
        const prevTvkArtistText = (prevTvkArtistIn ? prevTvkArtistIn.textContent : (tvkArtistEl ? tvkArtistEl.textContent : '') || '').trim();

        updateTvKaraokeMeta({ skipText: true, immediate: true });

        if (tvCoverSync && thumb && tvCoverSync.dataset.loadedThumb !== thumb) {
          tvCoverSync.dataset.loadedThumb = thumb;
          const isLocalThumb = /^(data:|blob:|file:|capacitor:|_capacitor_file_)/i.test(thumb);
          if (!isLocalThumb) tvCoverSync.referrerPolicy = 'no-referrer';
          else tvCoverSync.removeAttribute('referrerpolicy');
          const artReady = Boolean(el.playbarArtwork && el.playbarArtwork.complete && el.playbarArtwork.naturalWidth > 0 && el.playbarArtwork.getAttribute('src') === thumb);
          if (artReady) {
            tvCoverSync.decoding = 'sync';
            tvCoverSync.src = thumb;
          } else {
            const pre = new Image();
            if (!isLocalThumb) pre.referrerPolicy = 'no-referrer';
            pre.decoding = 'async';
            const applyDecodedCover = () => {
              if (tvCoverSync.dataset.loadedThumb !== thumb) return;
              tvCoverSync.src = thumb;
            };
            pre.onload = () => {
              if (typeof pre.decode === 'function') pre.decode().then(applyDecodedCover, applyDecodedCover);
              else applyDecodedCover();
            };
            pre.src = thumb;
          }
        } else if (tvCoverSync && !thumb) {
          delete tvCoverSync.dataset.loadedThumb;
        }
        if (typeof window.syncTvkHeroArt === 'function' && thumb) {
          window.syncTvkHeroArt(thumb);
        }

        if (tvkTitleEl) {
          if (sameTvkTitle) {
            if (!tvkTitleEl.querySelector(':scope > .riff-slot-in') && prevTvkTitleHtml) {
              const restored = document.createElement('span');
              restored.className = 'riff-slot-item riff-slot-in';
              restored.innerHTML = prevTvkTitleHtml;
              tvkTitleEl.textContent = '';
              tvkTitleEl.appendChild(restored);
              tvkTitleEl._slotKey = prevTvkTitleKey;
            }
          } else {
            if (!tvkTitleEl.querySelector(':scope > .riff-slot-in') && prevTvkTitleHtml && prevTvkTitleText && prevTvkTitleText !== slotTrackTitle) {
              const restored = document.createElement('span');
              restored.className = 'riff-slot-item riff-slot-in';
              restored.innerHTML = prevTvkTitleHtml;
              tvkTitleEl.textContent = '';
              tvkTitleEl.appendChild(restored);
              tvkTitleEl._slotKey = prevTvkTitleKey !== undefined ? prevTvkTitleKey : ('seed|' + prevTvkTitleText);
            }
            const nextHtml = '<span class="tvk-title-inner">' + escapeHtml(slotTrackTitle) + '</span>';
            riffSlotSwap(tvkTitleEl, (s) => { s.innerHTML = nextHtml; }, slotTitleKey, slotDir);
          }
        }
        if (tvkArtistEl) {
          if (sameTvkArtist) {
            if (!tvkArtistEl.querySelector(':scope > .riff-slot-in') && prevTvkArtistHtml) {
              const restored = document.createElement('span');
              restored.className = 'riff-slot-item riff-slot-in';
              restored.innerHTML = prevTvkArtistHtml;
              tvkArtistEl.textContent = '';
              tvkArtistEl.appendChild(restored);
              tvkArtistEl._slotKey = prevTvkArtistKey;
            }
          } else {
            if (!tvkArtistEl.querySelector(':scope > .riff-slot-in') && prevTvkArtistHtml && prevTvkArtistText && prevTvkArtistText !== slotTrackArtist) {
              const restored = document.createElement('span');
              restored.className = 'riff-slot-item riff-slot-in';
              restored.innerHTML = prevTvkArtistHtml;
              tvkArtistEl.textContent = '';
              tvkArtistEl.appendChild(restored);
              tvkArtistEl._slotKey = prevTvkArtistKey !== undefined ? prevTvkArtistKey : ('seed|' + prevTvkArtistText);
            }
            riffSlotSwap(tvkArtistEl, (s) => {
              renderClickableArtists(s, track.artist, track);
              const expNode = typeof window.createExplicitBadgeNode === 'function'
                ? window.createExplicitBadgeNode(track)
                : (typeof isTrackExplicit === 'function' && isTrackExplicit(track) ? (() => { const b = document.createElement('span'); b.className = 'explicit-badge'; b.title = 'Explicit'; b.textContent = 'E'; return b; })() : null);
              if (expNode) s.prepend(expNode);
            }, slotArtistKey, slotDir);
          }
          if (typeof window.applyArtistAvatar === 'function') {
            window.applyArtistAvatar(tvkArtistEl, track.artist, track, 20);
          }
        }
      } else if (tvCoverSync && thumb && tvCoverSync.dataset.loadedThumb !== thumb) {
        tvCoverSync.dataset.loadedThumb = thumb;
        tvCoverSync.referrerPolicy = 'no-referrer';
        tvCoverSync.decoding = 'sync';
        tvCoverSync.src = thumb;
      }
    } else {
      const tvCoverSync = document.getElementById('tv-cover');
      if (tvCoverSync && thumb && tvCoverSync.dataset.loadedThumb !== thumb) {
        tvCoverSync.dataset.loadedThumb = thumb;
        tvCoverSync.referrerPolicy = 'no-referrer';
        tvCoverSync.decoding = 'async';
        tvCoverSync.src = thumb;
      }
    }
    updateRightPanelCredits(track);
    requestAnimationFrame(() => {
      const pick = (n) => (n && (n.querySelector(':scope > .riff-slot-in') || n));
      updateTextFade(pick(el.rightPanelTitle));
      updateTextFade(pick(el.rightPanelArtist));
      updateTextFade(pick(el.playbarTitle));
      updateTextFade(pick(el.playbarArtist));
      updateTextFade(pick(document.getElementById('tv-karaoke-artist')));
    });
  }

  function updateRightPanelGradientColor(thumbUrl) {
    const panel = el.rightPanel || document.getElementById('right-panel');
    const tvk = el.tvKaraoke || document.getElementById('tv-karaoke');
    const setNeutralGray = () => {
      const defTop = 'rgba(165, 175, 190, 0.32)';
      const defMid = 'rgba(120, 130, 145, 0.12)';
      if (panel) {
        panel.style.setProperty('--rp-grad-top', 'rgba(165, 175, 190, 0.22)');
        panel.style.setProperty('--rp-grad-mid', 'rgba(120, 130, 145, 0.08)');
      }
      if (tvk) {
        tvk.style.setProperty('--rp-grad-top', defTop);
        tvk.style.setProperty('--rp-grad-mid', defMid);
      }
      if (document.documentElement && document.documentElement.style.getPropertyValue('--playbar-cover-tint')) {
        document.documentElement.style.removeProperty('--playbar-cover-tint');
      }
    };
    if (!thumbUrl) {
      setNeutralGray();
      return;
    }
    analyzeCover(thumbUrl).then(analysis => {
      if (!analysis) {
        setNeutralGray();
        return;
      }
      let c = hexToRgb(analysis.accent || '#4a5568');
      if (!c) c = { r: 165, g: 175, b: 190 };
      const brightness = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
      const isDark = brightness < 32 || (c.r < 25 && c.g < 25 && c.b < 25);
      const maxDiff = Math.max(Math.abs(c.r - c.g), Math.abs(c.g - c.b), Math.abs(c.r - c.b));
      const isGrayscale = maxDiff < 12;

      let topColor, midColor, panelTop, panelMid;
      if (isDark || isGrayscale) {
        topColor = 'rgba(165, 175, 190, 0.32)';
        midColor = 'rgba(120, 130, 145, 0.12)';
        panelTop = 'rgba(165, 175, 190, 0.22)';
        panelMid = 'rgba(120, 130, 145, 0.08)';
      } else {
        const topAlpha = 0.46;
        const midAlpha = 0.18;
        topColor = 'rgba(' + c.r + ', ' + c.g + ', ' + c.b + ', ' + topAlpha + ')';
        midColor = 'rgba(' + c.r + ', ' + c.g + ', ' + c.b + ', ' + midAlpha + ')';
        panelTop = 'rgba(' + c.r + ', ' + c.g + ', ' + c.b + ', 0.28)';
        panelMid = 'rgba(' + c.r + ', ' + c.g + ', ' + c.b + ', 0.10)';
      }

      if (panel) {
        panel.style.setProperty('--rp-grad-top', panelTop);
        panel.style.setProperty('--rp-grad-mid', panelMid);
      }
      if (tvk) {
        tvk.style.setProperty('--rp-grad-top', topColor);
        tvk.style.setProperty('--rp-grad-mid', midColor);
      }
      if (document.documentElement) {
        if (isDark || isGrayscale) {
          if (document.documentElement.style.getPropertyValue('--playbar-cover-tint')) {
            document.documentElement.style.removeProperty('--playbar-cover-tint');
          }
        } else {
          const nextTint = 'rgb(' + c.r + ', ' + c.g + ', ' + c.b + ')';
          if (document.documentElement.style.getPropertyValue('--playbar-cover-tint') !== nextTint) {
            document.documentElement.style.setProperty('--playbar-cover-tint', nextTint);
          }
        }
      }
    }).catch(() => setNeutralGray());
  }
  window.updateRightPanelGradientColor = updateRightPanelGradientColor;

  function updateRightPanelBanner(thumbUrl) {
    const banner = document.getElementById('right-panel-banner');
    if (!banner) return;
    const trackArt = state.currentTrack ? getTrackArt(state.currentTrack) : {};
    const trackBanner = trackArt.banner || null;
    const hasPerTrackBanner = !!trackBanner;
    if ((!getAdv('banners', true) || !getAdv('track_banners', false)) && !hasPerTrackBanner) {
      banner.style.display = 'none';
      if (state.isTvKaraokeOpen) syncTvBanner();
      return;
    }
    banner.style.display = '';
    const bannerImg = banner.querySelector('.banner-image') || banner;
    const globalMedia = localStorage.getItem('riff_banner_media');
    const mediaToUse = trackBanner || globalMedia || thumbUrl;

    const hasCustomFx = !!(trackArt.bannerCustomFx || (trackArt.bannerFx && trackArt.bannerFx.enabled));
    if (hasCustomFx) {
      const isPerf = document.body.classList.contains('perf');
      const bBlur = isPerf ? 0 : (trackArt.bannerBlur !== undefined ? trackArt.bannerBlur : (trackArt.bannerFx && trackArt.bannerFx.blur !== undefined ? trackArt.bannerFx.blur : 3));
      const bOpacity = trackArt.bannerOpacity !== undefined ? (trackArt.bannerOpacity / 100) : (trackArt.bannerFx && trackArt.bannerFx.opacity !== undefined ? (trackArt.bannerFx.opacity / 100) : 1);
      const bFade = trackArt.bannerFade !== undefined ? trackArt.bannerFade : (trackArt.bannerFx && trackArt.bannerFx.fade !== undefined ? trackArt.bannerFx.fade : 100);
      banner.style.setProperty('--banner-blur', `${bBlur}px`);
      banner.style.setProperty('--banner-opacity', `${bOpacity}`);
      banner.style.setProperty('--banner-fade-base', `${bFade}%`);
      banner.style.setProperty('--banner-fade-end', `${bFade}%`);
    } else {
      banner.style.removeProperty('--banner-blur');
      banner.style.removeProperty('--banner-opacity');
      banner.style.removeProperty('--banner-fade-base');
      banner.style.removeProperty('--banner-fade-end');
    }

    if (!mediaToUse) {
      banner.classList.add('fading-out');
      setTimeout(() => {
        bannerImg.style.backgroundImage = 'none';
        const vid = banner.querySelector('video.banner-video');
        if (vid) vid.remove();
        banner.style.opacity = '0';
        banner.classList.remove('fading-out');
        if (state.isTvKaraokeOpen) syncTvBanner();
      }, 300);
      if (state.isTvKaraokeOpen) syncTvBanner();
      return;
    }

    const isVideo = /\.(mp4|webm)($|\?)/i.test(mediaToUse);
    if (isVideo) {
      bannerImg.style.backgroundImage = 'none';
      let vid = banner.querySelector('video.banner-video');
      if (!vid) {
        vid = document.createElement('video');
        vid.className = 'banner-video';
        vid.autoplay = true;
        vid.loop = true;
        vid.muted = true;
        vid.playsInline = true;
        banner.appendChild(vid);
      }
      vid.onerror = () => {
        if (trackBanner && state.currentTrack) {
          setTrackArt(state.currentTrack, { banner: undefined });
          updateRightPanelBanner(thumbUrl);
        } else {
          banner.style.opacity = '0';
          if (state.isTvKaraokeOpen) syncTvBanner();
        }
      };
      if (vid.src !== mediaToUse) {
        vid.src = mediaToUse;
        vid.play().catch(() => {});
      }
      banner.style.opacity = '1';
      if (state.isTvKaraokeOpen) syncTvBanner();
      return;
    }

    const vid = banner.querySelector('video.banner-video');
    if (vid) vid.remove();

    if (banner.dataset.currentBannerUrl === mediaToUse && banner.style.opacity === '1') {
      return;
    }
    banner.dataset.currentBannerUrl = mediaToUse;

    const img = new Image();
    img.src = mediaToUse;
    img.onload = () => {
      banner.classList.add('fading-out');
      setTimeout(() => {
        bannerImg.style.backgroundImage = `url("${mediaToUse}")`;
        banner.classList.remove('fading-out');
        banner.style.opacity = '1';
        if (state.isTvKaraokeOpen) syncTvBanner();
      }, 150);
    };
    img.onerror = () => {
      if (trackBanner && state.currentTrack) {
        setTrackArt(state.currentTrack, { banner: undefined });
        updateRightPanelBanner(thumbUrl);
      } else {
        banner.style.opacity = '0';
        if (state.isTvKaraokeOpen) syncTvBanner();
      }
    };
    if (state.isTvKaraokeOpen) syncTvBanner();
  }

  function getTrackPlatformInfo(track) {
    if (isStaticTikTokTrack(track) || (track && track.platform === 'tiktok')) {
      return {
        id: 'tiktok',
        name: 'TikTok',
        svg: '<svg width="16" height="16" viewBox="0 0 24 24"><path fill="#25F4EE" d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.24 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" transform="translate(1, 1)"/><path fill="#FE2C55" d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.24 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" transform="translate(-1, -1)"/><path fill="#FFFFFF" d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.24 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/></svg>'
      };
    }
    let p = (track && track.platform) || (state && state.platform) || 'ytmusic';
    if (track && (track.platform === 'local' || track.isLocal || String(track.id || '').startsWith('local_') || (track.url && (track.url.startsWith('file:') || track.url.startsWith('/'))))) {
      p = 'local';
    } else if (track && track.url) {
      if (track.url.includes('soundcloud.com')) p = 'soundcloud';
      else if (track.url.includes('music.youtube.com')) p = 'ytmusic';
      else if (track.url.includes('youtube.com') || track.url.includes('youtu.be')) p = (track.platform === 'youtube') ? 'youtube' : (p === 'youtube' ? 'youtube' : 'ytmusic');
    }
    if (p === 'soundcloud') {
      return {
        id: 'soundcloud',
        name: 'SoundCloud',
        svg: '<svg width="16" height="16" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#FF5500"/><path fill="#FFFFFF" d="M11.5 15.5c0 .3-.2.5-.5.5s-.5-.2-.5-.5v-5c0-.3.2-.5.5-.5s.5.2.5.5v5zm-2.2 0c0 .3-.2.5-.5.5s-.5-.2-.5-.5v-3.5c0-.3.2-.5.5-.5s.5.2.5.5v3.5zm-2.2 0c0 .3-.2.5-.5.5s-.5-.2-.5-.5v-2c0-.3.2-.5.5-.5s.5.2.5.5v2zm11.9-.5c0 1.7-1.3 3-3 3h-3.5v-6.8c.6-.5 1.4-.9 2.3-.9 1.9 0 3.5 1.4 3.8 3.3.3-.1.6-.2.9-.2 1.2 0 2.2 1 2.2 2.2z" transform="translate(-1,-1)"/></svg>'
      };
    }
    if (p === 'youtube') {
      return {
        id: 'youtube',
        name: 'YouTube',
        svg: '<svg width="16" height="16" viewBox="0 0 24 24"><path fill="#FF0033" d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2C0 8.1 0 12 0 12s0 3.9.5 5.8a3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8z"/><polygon fill="#FFFFFF" points="9.5,15.5 15.8,12 9.5,8.5"/></svg>'
      };
    }
    if (p === 'local') {
      return {
        id: 'local',
        name: 'Local file',
        svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="#6DD58C"><path d="M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z"/></svg>'
      };
    }
    return {
      id: 'ytmusic',
      name: 'YouTube Music',
      svg: '<svg width="16" height="16" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#FF0033"/><circle cx="12" cy="12" r="7.2" fill="none" stroke="#FFFFFF" stroke-width="1.5"/><polygon fill="#FFFFFF" points="10.2,15 15.2,12 10.2,9"/></svg>'
    };
  }

  function getTrackSourceBadgeHtml(track) {
    const info = getTrackPlatformInfo(track);
    return `<span class="track-source-logo-badge" title="${escapeHtml(info.name)}">${info.svg}</span>`;
  }

  var currentCreditsToken = 0;

  function flipAnimate(elements, mutateFn, duration = 380) {
    const validElements = (elements || []).filter(item => item && item.getBoundingClientRect);
    const firstRects = new Map();
    validElements.forEach(item => {
      firstRects.set(item, item.getBoundingClientRect());
    });

    validElements.forEach(item => {
      item.style.transition = 'none';
      item.style.transform = 'none';
    });

    if (typeof mutateFn === 'function') {
      mutateFn();
    }

    const animatingElements = [];
    validElements.forEach(item => {
      const first = firstRects.get(item);
      const last = item.getBoundingClientRect();
      if (!first || !last) return;
      if ((first.width === 0 && first.height === 0) || (last.width === 0 && last.height === 0)) return;

      const dx = first.left - last.left;
      const dy = first.top - last.top;

      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        item.style.transform = `translate(${dx}px, ${dy}px)`;
        animatingElements.push(item);
      } else {
        item.style.transform = '';
        item.style.transition = '';
      }
    });

    if (animatingElements.length === 0) return;

    animatingElements.forEach(item => item.offsetHeight);

    requestAnimationFrame(() => {
      animatingElements.forEach(item => {
        item.style.transition = `transform ${duration}ms cubic-bezier(0.2, 0, 0, 1)`;
        item.style.transform = '';

        let cleaned = false;
        const cleanUp = () => {
          if (cleaned) return;
          cleaned = true;
          item.removeEventListener('transitionend', onEnd);
          item.style.transition = '';
          item.style.transform = '';
        };
        const onEnd = (e) => {
          if (e.target !== item || e.propertyName !== 'transform') return;
          cleanUp();
        };
        item.addEventListener('transitionend', onEnd);
        setTimeout(cleanUp, duration + 50);
      });
    });
  }

function closeSbInlinePresets() {
  const sheet = document.getElementById('sb-inline-presets-sheet');
  if (sheet) sheet.classList.remove('open');
  const btn = document.getElementById('btn-sb-presets');
  if (btn) btn.classList.remove('active');
}
window.closeSbInlinePresets = closeSbInlinePresets;

function ensureUiPackStyles() {}
window.ensureUiPackStyles = ensureUiPackStyles;
function ensureAboutSupportStyles() {}
window.ensureAboutSupportStyles = ensureAboutSupportStyles;

  function updateRowFade(row) {
    if (!row) return;
    const maxScroll = Math.max(0, row.scrollWidth - row.clientWidth);
    const hasLeft = row.scrollLeft > 4;
    const hasRight = maxScroll > 4 && row.scrollLeft < maxScroll - 4;
    row.classList.toggle('fade-left', hasLeft);
    row.classList.toggle('fade-right', hasRight);
  }
  window.updateRowFade = updateRowFade;

  var HORIZONTAL_CAROUSEL_SEL = '.sp-row, .hd-row, .comm-row, .sp-chart-row, .sp-trend-row, .sp-fresh-row, .hd-artist-row, .search-albums-row, .search-playlists-row, .fav-artists-row, .horizontal-scroll, .shelf-row, .artist-shelf, .discover-row, #sp-community, #sp-similar-artists, #sp-made, #sp-chart, #sp-trend, #sp-something-new, #sp-artists, #saved-albums-grid, #artist-albums-grid, #artist-albums-shelf, .artist-albums-shelf, #search-albums-container .search-albums-row, #search-playlists-container .search-playlists-row';

  function bindHorizontalWheel(row) {
    if (!row || row._wheelBound) return;
    row._wheelBound = true;
    row.style.scrollBehavior = 'auto';

    let fadeRaf = 0;
    const scheduleRowFade = () => {
      if (fadeRaf) return;
      fadeRaf = requestAnimationFrame(() => {
        fadeRaf = 0;
        updateRowFade(row);
      });
    };
    row.addEventListener('scroll', scheduleRowFade, { passive: true });
    if (typeof ResizeObserver === 'function') {
      new ResizeObserver(scheduleRowFade).observe(row);
    }
    if (typeof MutationObserver === 'function') {
      new MutationObserver(scheduleRowFade).observe(row, { childList: true });
    }
    scheduleRowFade();

    let isDown = false;
    let startX = 0;
    let scrollStart = 0;
    let dragged = false;

    row.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) {
        e.preventDefault();
        row.scrollLeft += (e.deltaX || e.deltaY);
      }
    }, { passive: false });

    row.addEventListener('dragstart', (e) => e.preventDefault());

    const onMouseMove = (e) => {
      if (!isDown) return;
      const walk = e.pageX - startX;
      if (Math.abs(walk) > 3) {
        dragged = true;
      }
      row.style.scrollBehavior = 'auto';
      row.scrollLeft = scrollStart - walk;
    };

    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      isDown = false;
      setTimeout(() => { dragged = false; }, 50);
    };

    row.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      isDown = true;
      dragged = false;
      startX = e.pageX;
      scrollStart = row.scrollLeft;
      row.style.scrollBehavior = 'auto';
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    });

    row.addEventListener('click', (e) => {
      if (dragged) {
        e.preventDefault();
        e.stopPropagation();
        dragged = false;
      }
    }, true);
  }
  window.bindHorizontalWheel = bindHorizontalWheel;

  if (!window._horizontalFadeDelegated) {
    window._horizontalFadeDelegated = true;
    document.addEventListener('touchstart', (e) => {
      const row = e.target && e.target.closest ? e.target.closest(HORIZONTAL_CAROUSEL_SEL) : null;
      if (row && !row._wheelBound) bindHorizontalWheel(row);
    }, { capture: true, passive: true });
  }

  function attachAllHorizontalScroll(root = document) {
    (root || document).querySelectorAll(HORIZONTAL_CAROUSEL_SEL).forEach(bindHorizontalWheel);
  }
  window.attachAllHorizontalScroll = attachAllHorizontalScroll;

  var DEFAULT_SPINNER_SHAPE_PATH = 'M-148.0,-0.0L-142.9,-10.0L-138.6,-19.5L-136.1,-28.9L-135.0,-38.7L-135.3,-49.2L-135.0,-60.1L-132.9,-70.7L-129.1,-80.7L-123.7,-89.9L-116.8,-98.0L-108.6,-104.9L-99.4,-110.3L-89.2,-114.2L-78.5,-116.4L-68.6,-118.8L-59.7,-122.4L-51.5,-127.4L-43.5,-134.0L-35.1,-140.7L-25.7,-145.9L-15.7,-149.4L-5.3,-151.1L5.3,-151.1L15.7,-149.4L25.7,-145.9L35.1,-140.7L43.5,-134.0L51.5,-127.4L59.7,-122.4L68.6,-118.8L78.5,-116.4L89.2,-114.2L99.4,-110.3L108.6,-104.9L116.8,-98.0L123.7,-89.9L129.1,-80.7L132.9,-70.7L135.0,-60.1L135.3,-49.2L135.0,-38.7L136.1,-28.9L138.6,-19.5L142.9,-10.0L148.0,0.0L151.6,10.6L153.1,21.5L152.8,32.5L150.6,43.2L146.6,53.4L140.9,62.8L133.6,71.1L124.9,78.1L116.5,84.6L109.6,92.0L103.9,100.4L99.3,110.3L94.2,120.6L87.6,129.8L79.4,137.6L70.1,143.7L59.9,148.2L49.0,150.7L37.7,151.3L26.4,149.8L15.4,146.9L5.1,145.2L-5.1,145.2L-15.4,146.9L-26.4,149.8L-37.7,151.3L-49.0,150.7L-59.9,148.2L-70.1,143.7L-79.4,137.6L-87.6,129.8L-94.2,120.6L-99.3,110.3L-103.9,100.4L-109.6,92.0L-116.5,84.6L-124.9,78.1L-133.6,71.1L-140.9,62.8L-146.6,53.4L-150.6,43.2L-152.8,32.5L-153.1,21.5L-151.6,10.6Z';

  async function fetchAlbumsForSearch(query, token) {
    let container = document.getElementById('search-albums-container');
    if (!container) {
      const artistContainer = document.getElementById('search-artist-card-container');
      if (artistContainer && artistContainer.parentNode) {
        container = document.createElement('div');
        container.id = 'search-albums-container';
        artistContainer.parentNode.insertBefore(container, artistContainer.nextSibling);
      }
    }
    if (!container) return;

    try {
      const res = await fetch(`http://127.0.0.1:${state.serverPort}/api/albums/search?q=${encodeURIComponent(query)}`);
      const data = await res.json();
      if (state.searchToken !== token) return;
      if (!data || !data.success || !Array.isArray(data.albums) || data.albums.length === 0) {
        container.innerHTML = '';
        return;
      }

      const albums = data.albums;
      container.innerHTML = `
        <div class="search-albums-section">
          <div class="section-sub-header">
            <h3 data-i18n>${typeof t === 'function' ? t('Albums') : 'Albums'}</h3>
          </div>
          <div class="search-albums-row">
            ${albums.map(album => {
              const sub = album.year ? `${escapeHtml(album.artist)} · ${escapeHtml(album.year)}` : escapeHtml(album.artist || '');
              return `
                <div class="search-album-card" role="button" tabindex="0">
                  ${album.cover ? `<img class="search-album-cover" src="${escapeHtml(album.cover)}" alt="${escapeHtml(album.title)}" loading="lazy" decoding="async" onerror="this.style.display='none'" />` : '<div class="search-album-cover" style="display:flex;align-items:center;justify-content:center;background:var(--md-sys-color-surface-container-high);"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="color:var(--md-sys-color-outline);"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg></div>'}
                  <div class="search-album-info">
                    <span class="search-album-title" title="${escapeHtml(album.title)}">${escapeHtml(album.title)}</span>
                    <span class="search-album-sub" title="${sub}">${sub}</span>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;

      const row = container.querySelector('.search-albums-row');
      if (row) {
        bindHorizontalWheel(row);
        requestAnimationFrame(() => updateRowFade(row));
      }

      const cards = container.querySelectorAll('.search-album-card');
      cards.forEach((card, idx) => {
        const album = albums[idx];
        if (!album) return;
        card.addEventListener('click', () => openAlbum(album));
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            openAlbum(album);
          }
        });
      });
      if (typeof applySearchFilter === 'function') applySearchFilter(currentSearchFilter);
    } catch (e) {
      if (state.searchToken === token && container) {
        container.innerHTML = '';
      }
    }
  }

  async function fetchPlaylistsForSearch(query, token) {
    let container = document.getElementById('search-playlists-container');
    if (!container) {
      const albumsContainer = document.getElementById('search-albums-container');
      if (albumsContainer && albumsContainer.parentNode) {
        container = document.createElement('div');
        container.id = 'search-playlists-container';
        albumsContainer.parentNode.insertBefore(container, albumsContainer.nextSibling);
      }
    }
    if (!container) return;

    try {
      const res = await fetch(`http://127.0.0.1:${state.serverPort}/api/playlists/search?q=${encodeURIComponent(query)}`);
      const data = await res.json();
      if (state.searchToken !== token) return;
      if (!data || !data.success || !Array.isArray(data.playlists) || data.playlists.length === 0) {
        container.innerHTML = '';
        return;
      }

      const playlists = data.playlists;
      container.innerHTML = `
        <div class="search-albums-section search-playlists-section">
          <div class="section-sub-header">
            <h3 data-i18n>${typeof t === 'function' ? t('Playlists') : 'Playlists'}</h3>
          </div>
          <div class="search-albums-row search-playlists-row">
            ${playlists.map((pl, idx) => {
              const sub = pl.author ? `By ${escapeHtml(pl.author)}` : (pl.trackCount ? `${pl.trackCount} songs` : 'Playlist');
              const isSaved = Array.isArray(state.playlists) && state.playlists.some(p => (pl.url && p.syncUrl === pl.url) || (p.name && p.name.toLowerCase() === (pl.title || '').toLowerCase() && p.tracks && p.tracks.length > 0));
              const addTitle = isSaved ? (typeof t === 'function' ? t('Added to library') : 'Added to library') : (typeof t === 'function' ? t('Add to library') : 'Add to library');
              return `
                <div class="search-album-card search-playlist-card" role="button" tabindex="0">
                  <div class="search-playlist-cover-wrap">
                    ${pl.cover ? `<img class="search-album-cover" src="${escapeHtml(pl.cover)}" alt="${escapeHtml(pl.title)}" loading="lazy" decoding="async" onerror="this.style.display='none'" />` : '<div class="search-album-cover" style="display:flex;align-items:center;justify-content:center;background:var(--md-sys-color-surface-container-high);"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="color:var(--md-sys-color-outline);"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg></div>'}
                    <button class="search-playlist-add-btn${isSaved ? ' saved' : ''}" type="button" title="${escapeHtml(addTitle)}" aria-label="${escapeHtml(addTitle)}">
                      ${isSaved ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>' : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>'}
                    </button>
                  </div>
                  <div class="search-album-info">
                    <span class="search-album-title" title="${escapeHtml(pl.title)}">${escapeHtml(pl.title)}</span>
                    <span class="search-album-sub" title="${sub}">${sub}</span>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;

      const row = container.querySelector('.search-playlists-row');
      if (row) {
        bindHorizontalWheel(row);
        requestAnimationFrame(() => updateRowFade(row));
      }

      const cards = container.querySelectorAll('.search-playlist-card');
      cards.forEach((card, idx) => {
        const pl = playlists[idx];
        if (!pl) return;

        const addBtn = card.querySelector('.search-playlist-add-btn');
        if (addBtn) {
          addBtn.addEventListener('click', async (e) => {
            e.stopPropagation();
            e.preventDefault();
            if (addBtn.classList.contains('saved') || addBtn.disabled) return;
            addBtn.disabled = true;
            addBtn.style.opacity = '1';
            addBtn.innerHTML = `<span class="riff-dots-loader sm" aria-hidden="true"><i></i><i></i><i></i></span>`;
            try {
              const pRes = await fetch(`http://127.0.0.1:${state.serverPort}/api/playlist-import?url=${encodeURIComponent(pl.url)}`);
              const pData = await pRes.json();
              if (pData && pData.success && Array.isArray(pData.tracks) && pData.tracks.length > 0) {
                createPlaylist(pData.name || pl.title || 'Playlist', pData.tracks, pData.cover || pl.cover || '', {
                  syncEnabled: false,
                  importedPlatform: 'spotify',
                  importedAt: Date.now(),
                  skipOpen: true
                });
                addBtn.classList.add('saved');
                addBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
                const doneTitle = typeof t === 'function' ? t('Added to library') : 'Added to library';
                addBtn.title = doneTitle;
                addBtn.setAttribute('aria-label', doneTitle);
              } else {
                addBtn.disabled = false;
                addBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>';
                showToast(pData?.error || 'Could not import playlist');
              }
            } catch (err) {
              addBtn.disabled = false;
              addBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>';
              showToast('Failed to import playlist');
            }
          });
        }

        const clickHandler = async () => {
          try {
            const pRes = await fetch(`http://127.0.0.1:${state.serverPort}/api/playlist-import?url=${encodeURIComponent(pl.url)}`);
            const pData = await pRes.json();
            if (pData && pData.success && Array.isArray(pData.tracks) && pData.tracks.length > 0) {
              openAlbum({
                id: pl.id,
                title: pl.title,
                artist: pl.author || 'Public Playlist',
                cover: pl.cover || pData.cover || '',
                trackCount: pData.tracks.length,
                tracks: pData.tracks,
                type: 'Playlist'
              });
            } else {
              showToast(pData?.error || 'Could not load playlist');
            }
          } catch (err) {
            showToast('Failed to open playlist');
          }
        };
        card.addEventListener('click', clickHandler);
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            clickHandler();
          }
        });
      });
      if (typeof applySearchFilter === 'function') applySearchFilter(currentSearchFilter);
    } catch (e) {
      if (state.searchToken === token && container) {
        container.innerHTML = '';
      }
    }
  }

  function easeInOutCubicFn(x) {
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }

  function renderM3SearchLoader(container, size = 96) {
    if (!container) return;
    container.innerHTML = `
      <div class="m3-search-loader-wrap">
        <div class="m3-search-shape-stage" style="display:flex;align-items:center;justify-content:center;">
          <span class="riff-dots-loader lg" aria-hidden="true"><i></i><i></i><i></i></span>
          <div class="m3-search-error-icon">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          </div>
        </div>
        <div class="m3-search-error-slot"></div>
      </div>
    `;
    if (typeof refreshCachedSpinners === 'function') refreshCachedSpinners();
    const stage = container.querySelector('.m3-search-shape-stage');
    const stateObj = {
      stopping: false,
      stopStart: 0,
      stopped: false
    };
    container._m3LoaderState = stateObj;

    stateObj.triggerGearStop = () => {
      if (stateObj.stopping) return;
      stateObj.stopping = true;
      stateObj.stopStart = performance.now();
      if (stage) stage.classList.add('is-error');
    };
  }

  var cachedSpinners = [];
  function refreshCachedSpinners() {
    const nodes = document.querySelectorAll('.m3-btn-shape-spinner');
    cachedSpinners = [];
    const defaultD = (function() {
      const S = window.RiffShapes;
      if (S && typeof S.ready === 'function' && S.ready()) {
        const a = S.spinnerProfile ? S.spinnerProfile(0) : S.profile(0);
        const K = S.K || 360;
        let d = '';
        for (let k = 0; k < K; k += 4) {
          const th = -Math.PI + (Math.PI * 2 * k) / K;
          const r = a[k];
          d += `${k === 0 ? 'M' : 'L'}${(Math.cos(th) * r).toFixed(1)},${(Math.sin(th) * r).toFixed(1)}`;
        }
        return d + 'Z';
      }
      return DEFAULT_SPINNER_SHAPE_PATH;
    })();

    for (let i = 0; i < nodes.length; i++) {
      const svg = nodes[i];
      const path = svg.querySelector('path') || svg.firstElementChild;
      if (path && !path.getAttribute('d')) {
        path.setAttribute('d', defaultD);
      }
      cachedSpinners.push({ svg, path });
    }
  }
  window.refreshCachedSpinners = refreshCachedSpinners;

  function startButtonShapeSpinners() {

    refreshCachedSpinners();
  }
  startButtonShapeSpinners();

  function stopM3SearchLoaderWithError(container, errMessage) {
    if (!container) return;
    if (!container.querySelector('.m3-search-loader-wrap')) {
      renderM3SearchLoader(container, 96);
    }
    const st = container._m3LoaderState;
    if (st && typeof st.triggerGearStop === 'function') {
      st.triggerGearStop();
    }
    const slot = container.querySelector('.m3-search-error-slot');
    if (!slot) return;
    const cleanErr = String(errMessage || 'Unknown network or extractor error').trim();
    slot.innerHTML = `
      <div class="m3-search-error-box">
        <div class="m3-search-error-title">Error while fetching tracks. Please report this to GitHub WITH logs / diagnostics.</div>
        <div class="m3-search-error-detail">${escapeHtml(cleanErr)}</div>
        <div style="display:flex;gap:8px;margin-top:4px;">
          <button type="button" class="btn-pill-primary" id="btn-copy-search-err" style="height:34px;padding:0 16px;font-size:12.5px;">Copy error & diagnostics</button>
        </div>
      </div>
    `;
    const copyBtn = slot.querySelector('#btn-copy-search-err');
    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        let diag = '';
        try {
          if (window.electronAPI && typeof window.electronAPI.getDiagnostics === 'function') {
            diag = await window.electronAPI.getDiagnostics();
          }
        } catch (_) {}
        const fullReport = `Search Error: ${cleanErr}\nQuery: ${state.searchQuery || ''}\nPlatform: ${state.platform || ''}\n\n${diag}`.trim();
        try {
          await navigator.clipboard.writeText(fullReport);
        } catch (_) {}
      });
    }
  }

  function ensureSearchLayoutDOM() {
    const root = document.getElementById('search-results-container');
    if (!root) return null;

    let spotifyTop = document.getElementById('search-spotify-top');
    if (!spotifyTop) {
      spotifyTop = document.createElement('div');
      spotifyTop.id = 'search-spotify-top';
      spotifyTop.className = 'search-spotify-top-section';
      spotifyTop.innerHTML = `
        <div class="search-top-result-col" id="search-top-result-col"></div>
        <div class="search-top-songs-col" id="search-top-songs-col">
          <div class="section-sub-header"><h3 data-i18n>${typeof t === 'function' ? t('Songs') : 'Songs'}</h3></div>
          <div class="search-top-songs-list" id="search-top-songs-list"></div>
        </div>
      `;
    }

    const chips = document.getElementById('search-filter-chips');
    const tracksList = document.getElementById('search-tracks-list');
    let albums = document.getElementById('search-albums-container');
    if (!albums) {
      albums = document.createElement('div');
      albums.id = 'search-albums-container';
    }
    let playlists = document.getElementById('search-playlists-container');
    if (!playlists) {
      playlists = document.createElement('div');
      playlists.id = 'search-playlists-container';
    }

    if (chips && chips.nextSibling !== spotifyTop) {
      chips.parentNode.insertBefore(spotifyTop, chips.nextSibling);
    }
    if (spotifyTop && tracksList && spotifyTop.nextSibling !== tracksList) {
      spotifyTop.parentNode.insertBefore(tracksList, spotifyTop.nextSibling);
    }
    if (tracksList && albums && tracksList.nextSibling !== albums) {
      tracksList.parentNode.insertBefore(albums, tracksList.nextSibling);
    }
    if (albums && playlists && albums.nextSibling !== playlists) {
      albums.parentNode.insertBefore(playlists, albums.nextSibling);
    }

    return { root, spotifyTop, tracksList, albums, playlists };
  }

  function renderSpotifySearchResults(tracks, query, searchToken) {
    if (state.searchToken !== searchToken) return;
    const dom = ensureSearchLayoutDOM();
    if (!dom || !Array.isArray(tracks) || tracks.length === 0) {
      if (el.searchTracksList) renderTracks(el.searchTracksList, tracks || [], 'search');
      return;
    }

    const topTrack = tracks[0];
    const topCol = document.getElementById('search-top-result-col');
    if (topCol) {
      const topThumb = getTrackThumbUrl(topTrack);
      topCol.innerHTML = `
        <div class="section-sub-header">
          <h3 data-i18n>${typeof t === 'function' ? t('Top result') : 'Top result'}</h3>
        </div>
        <div class="search-top-result-card" id="search-top-result-card" role="button" tabindex="0">
          <img class="search-top-result-cover" src="${escapeHtml(topThumb)}" alt="${escapeHtml(topTrack.title || '')}" decoding="async" onerror="this.style.display='none'" />
          <span class="search-top-result-title" title="${escapeHtml(topTrack.title || '')}">${escapeHtml(topTrack.title || 'untitled')}</span>
          <div class="search-top-result-meta">
            <span class="search-top-result-artist">${escapeHtml(String(topTrack.artist || 'Unknown Artist').replace(/^(?:song|video|песня|видео|трек)\s*[·•]\s*/i, '').trim())}</span>
          </div>
          <button type="button" class="search-top-result-play-btn" aria-label="Play">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="#000000"><path d="M8 5.25C7 4.22 8.13 3.59 9.01 4.14L18.8 10.89C19.6 11.39 19.6 12.61 18.8 13.11L9.01 19.86C8.13 20.41 7 19.78 7 18.75V5.25Z" fill="#000000"/></svg>
          </button>
        </div>
      `;
      const card = document.getElementById('search-top-result-card');
      if (card) {
        if (topThumb && typeof getCoverDominantColors === 'function') {
          getCoverDominantColors(topThumb).then((colors) => {
            const currentCard = document.getElementById('search-top-result-card');
            const c1 = colors && colors[0];
            if (currentCard && c1) {
              currentCard.style.background = `radial-gradient(circle at 100% 100%, color-mix(in srgb, ${c1} 38%, var(--md-sys-color-surface-container, #1e1e1e)) 0%, var(--md-sys-color-surface-container, #1e1e1e) 65%)`;
            }
          }).catch(() => {});
        }
        card.addEventListener('click', () => {
          setExact(topTrack);
          playTrack(topTrack, tracks, 0, 'search');
        });
      }
    }

    const topSongsList = document.getElementById('search-top-songs-list');
    if (topSongsList) {
      topSongsList.innerHTML = '';
      const top4 = tracks.slice(0, 4);
      const frag = document.createDocumentFragment();
      const currentCanonicalId = state.currentTrack ? (getTrackCanonicalId(state.currentTrack) || state.currentTrack.id) : null;
      top4.forEach((t, i) => {
        const row = createTrackRow(t, i, currentCanonicalId, 'search', tracks, topSongsList);
        frag.appendChild(row);
      });
      topSongsList.appendChild(frag);
    }

    if (el.searchTracksList) {
      const restTracks = tracks.length > 4 ? tracks.slice(4) : tracks;
      renderTracks(el.searchTracksList, restTracks, 'search');
    }

    if (typeof applySearchFilter === 'function') applySearchFilter(currentSearchFilter);
  }

  async function performSearch(query) {
    if (!query || !query.trim()) return;

    clearQueuedStreamPrefetch();
    if (state._searchAbort) {
      try { state._searchAbort.abort(); } catch (_) {}
    }
    const searchCtrl = typeof AbortController === 'function' ? new AbortController() : null;
    state._searchAbort = searchCtrl;
    const searchToken = (state.searchToken || 0) + 1;
    state.searchToken = searchToken;

    state.searchQuery = query;
    state.searchOffset = 0;
    state.searchHasMore = false;
    state.searchLoadingMore = false;
    switchView('discover');

    if (el.discoverEmpty) el.discoverEmpty.classList.add('hidden');
    if (el.searchResultsContainer) {
      el.searchResultsContainer.classList.remove('hidden', 'view-hidden');
      el.searchResultsContainer.style.display = '';
    }
    if (el.searchResults) {
      el.searchResults.classList.remove('hidden', 'view-hidden');
      el.searchResults.style.display = '';
    }
    if (typeof syncHomeAmbientVisibility === 'function') syncHomeAmbientVisibility();

    const artistCardContainer = document.getElementById('search-artist-card-container');
    if (artistCardContainer) artistCardContainer.innerHTML = '';

    const oldTopCol = document.getElementById('search-top-result-col');
    if (oldTopCol) oldTopCol.innerHTML = '';
    const oldTopSongs = document.getElementById('search-top-songs-list');
    if (oldTopSongs) oldTopSongs.innerHTML = '';

    const albumsContainer = document.getElementById('search-albums-container');
    if (albumsContainer) albumsContainer.innerHTML = '';

    const playlistsContainer = document.getElementById('search-playlists-container');
    if (playlistsContainer) playlistsContainer.innerHTML = '';

    const trimmedQuery = query.trim();
    if (getAdv('albums', true) && trimmedQuery.length >= 3) {
      fetchAlbumsForSearch(trimmedQuery, searchToken);
    }
    fetchPlaylistsForSearch(trimmedQuery, searchToken);

    if (el.searchTracksList) {
      renderM3SearchLoader(el.searchTracksList);
    }

    try {
      if (!navigator.onLine) {
        if (el.searchTracksList) {
          stopM3SearchLoaderWithError(el.searchTracksList, 'Offline: no internet connection');
        }
        return;
      }
      const searchPlat = getSearchApiPlatform();
      const searchUrl = `http://127.0.0.1:${state.serverPort}/api/search?q=${encodeURIComponent(query)}&platform=${searchPlat}&limit=12&offset=0`;
      const res = await fetch(searchUrl, searchCtrl ? { signal: searchCtrl.signal } : undefined);
      const data = await res.json();
      if (state.searchToken !== searchToken) return;

      if (!data.success || !data.tracks) {
        if (searchPlat === 'ytmusic') showToast('YouTube Music is unavailable');
        throw new Error(data.error || 'Failed to load search results');
      }

      const filteredTracks = searchPlat === 'rifflibrary' ? data.tracks : data.tracks.filter(tr => tr && tr.platform === searchPlat);
      const rawTracks = filteredTracks.length ? filteredTracks : data.tracks;
      data.tracks = rankSearchTracks(query, rawTracks);
      markSearch(data.tracks);
      state.searchResults = data.tracks;
      state.searchOffset = data.tracks.length;
      state.searchHasMore = !!data.hasMore;
      const firstThumb = data.tracks.length ? getTrackThumbUrl(data.tracks[0]) : '';
      setSearchIconCover(firstThumb);
      recordSearchQuery(query, firstThumb);
      prefetchVisibleTracks(data.tracks);

      requestAnimationFrame(() => {
        renderSpotifySearchResults(data.tracks, query, searchToken);
      });

      const showArtists = localStorage.getItem('riff_search_artists') !== '0';
      if (showArtists && trimmedQuery.length >= 3) {
        fetchArtistCardForSearch(trimmedQuery, searchToken, data.tracks);
      }
    } catch (err) {
      if (state.searchToken !== searchToken || (err && err.name === 'AbortError')) return;
      console.error('Search error:', err);
      const isOff = !navigator.onLine;
      if (el.searchTracksList) {
        stopM3SearchLoaderWithError(el.searchTracksList, isOff ? 'Offline: no internet connection' : (err && err.message ? err.message : String(err)));
      }
    }
  }

  if (el.mainContent) {
    let searchScrollRaf = 0;
    const checkSearchInfiniteScroll = async () => {
      searchScrollRaf = 0;
      const isSearchShowing = (el.searchResults && !el.searchResults.classList.contains('hidden')) || (el.searchResultsContainer && !el.searchResultsContainer.classList.contains('hidden'));
      if (state.currentView === 'discover' && isSearchShowing) {
        if (el.mainContent.scrollTop + el.mainContent.clientHeight >= el.mainContent.scrollHeight - 280) {
          if (state.searchHasMore && !state.searchLoadingMore && state.searchQuery) {
            state.searchLoadingMore = true;
            try {
              const searchPlat = getSearchApiPlatform();
              const reqToken = state.searchToken;
              const res = await fetch(`http://127.0.0.1:${state.serverPort}/api/search?q=${encodeURIComponent(state.searchQuery)}&platform=${searchPlat}&limit=12&offset=${state.searchOffset}`);
              const moreData = await res.json();
              if (state.searchToken !== reqToken) return;
              if (moreData && moreData.success && Array.isArray(moreData.tracks) && moreData.tracks.length > 0) {
                const filteredMore = searchPlat === 'rifflibrary' ? moreData.tracks : moreData.tracks.filter(tr => tr && tr.platform === searchPlat);
                const moreTracks = filteredMore.length ? filteredMore : moreData.tracks;
                markSearch(moreTracks);
                const currentCanonicalId = state.currentTrack ? getTrackCanonicalId(state.currentTrack) : '';
                const startIdx = (state.searchResults || []).length;
                state.searchResults = (state.searchResults || []).concat(moreTracks);
                if (el.searchTracksList) el.searchTracksList._virtualTracks = state.searchResults;
                if (el.searchTracksList) {
                  const fragment = document.createDocumentFragment();
                  moreTracks.forEach((t, i) => {
                    const row = createTrackRow(t, startIdx + i, currentCanonicalId, 'search', state.searchResults, el.searchTracksList);
                    row.classList.add('no-enter-anim');
                    row.style.setProperty('animation', 'none', 'important');
                    row.style.setProperty('opacity', '1', 'important');
                    row.style.setProperty('transform', 'none', 'important');
                    row.style.setProperty('translate', 'none', 'important');
                    fragment.appendChild(row);
                  });
                  el.searchTracksList.appendChild(fragment);
                  if (typeof applySearchFilter === 'function') applySearchFilter(currentSearchFilter);
                }
                state.searchOffset += moreTracks.length;
                state.searchHasMore = !!moreData.hasMore;
                prefetchVisibleTracks(moreTracks);
              } else {
                state.searchHasMore = false;
              }
            } catch (err) {
              console.error('Infinite scroll search error:', err);
            } finally {
              state.searchLoadingMore = false;
            }
          }
        }
      }
    };
    el.mainContent.addEventListener('scroll', () => {
      if (state.currentView !== 'discover' || searchScrollRaf) return;
      searchScrollRaf = requestAnimationFrame(checkSearchInfiniteScroll);
    }, { passive: true });
  }

  var explicitTrackCache = window.explicitTrackCache || new Set();
  window.explicitTrackCache = explicitTrackCache;

  function getCtxTipCount() {
    const raw = parseInt(localStorage.getItem('riff_ctx_tip_v2') || '0', 10);
    return Number.isFinite(raw) ? raw : 0;
  }

  function setCtxTipCount(val) {
    try { localStorage.setItem('riff_ctx_tip_v2', String(val)); } catch (_) {}
  }

  function ensureTrackHoverTipEl() {
    if (!tgTipEl) {
      tgTipEl = document.createElement('div');
      tgTipEl.className = 'riff-tg-tip';
      document.body.appendChild(tgTipEl);
    }
    tgTipEl.textContent = typeof t === 'function' ? t('Tip: press right mouse button to see more features') : 'Tip: press right mouse button to see more features';
    return tgTipEl;
  }

  function bindTrackHoverTip(row, track) {
    if (!row) return;
    let lastClientX = 0;

    row.addEventListener('pointermove', (e) => {
      lastClientX = e.clientX;
    }, { passive: true });

    row.addEventListener('mouseenter', (e) => {
      lastClientX = e.clientX;
      if (getCtxTipCount() >= 3) return;
      if (ctxMenuEl && ctxMenuEl.classList.contains('open')) return;

      if (tgTipDwellTimer) clearTimeout(tgTipDwellTimer);
      if (tgTipCountTimer) clearTimeout(tgTipCountTimer);
      if (tgTipHideTimer) clearTimeout(tgTipHideTimer);

      tgTipDwellTimer = setTimeout(() => {
        if (getCtxTipCount() >= 3) return;
        if (ctxMenuEl && ctxMenuEl.classList.contains('open')) return;

        const tip = ensureTrackHoverTipEl();
        const r = row.getBoundingClientRect();
        const x = Math.min(window.innerWidth - 300, Math.max(16, (lastClientX || r.left + 80) + 12));
        const y = Math.max(12, r.top - 32);
        tip.style.left = `${x}px`;
        tip.style.top = `${y}px`;
        tip.classList.add('visible');

        const trackKey = String(track?.id || '') + '::' + String(track?.title || '');
        tgTipCountTimer = setTimeout(() => {
          const now = Date.now();
          if (trackKey !== lastCountedTrackKey && (now - lastCountedTipTs > 3500)) {
            lastCountedTrackKey = trackKey;
            lastCountedTipTs = now;
            setCtxTipCount(getCtxTipCount() + 1);
          }
        }, 800);

        tgTipHideTimer = setTimeout(() => {
          tip.classList.remove('visible');
        }, 2800);
      }, 420);
    });

    row.addEventListener('mouseleave', () => {
      if (tgTipDwellTimer) { clearTimeout(tgTipDwellTimer); tgTipDwellTimer = null; }
      if (tgTipCountTimer) { clearTimeout(tgTipCountTimer); tgTipCountTimer = null; }
      if (tgTipHideTimer) { clearTimeout(tgTipHideTimer); tgTipHideTimer = null; }
      if (tgTipEl) tgTipEl.classList.remove('visible');
    });
  }

  function closeTrackContextMenu() {
    if (ctxMenuEl) ctxMenuEl.classList.remove('open');
    if (typeof window.closeMobileTrackSheet === 'function') window.closeMobileTrackSheet();
  }
  window.closeTrackContextMenu = closeTrackContextMenu;

  function ensureContextMenu() {
    if (!ctxMenuEl) {
      ctxMenuEl = document.createElement('div');
      ctxMenuEl.className = 'riff-ctx-menu';
      document.body.appendChild(ctxMenuEl);
      document.addEventListener('pointerdown', (ev) => {
        if (!ctxMenuEl || !ctxMenuEl.classList.contains('open')) return;
        if (performance.now() - ctxMenuOpenedAt < 180) return;
        if (ctxMenuEl.contains(ev.target)) return;
        closeTrackContextMenu();
      });
      window.addEventListener('wheel', (ev) => {
        if (!ctxMenuEl || !ctxMenuEl.classList.contains('open')) return;
        if (ctxMenuEl.contains(ev.target) || ctxMenuEl.matches(':hover')) return;
        closeTrackContextMenu();
      }, { passive: true });
      window.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape') closeTrackContextMenu();
      });
    }
    return ctxMenuEl;
  }

  function openBuiltInMobileActionSheet(items, titleText = '') {
    let backdrop = document.getElementById('mobile-action-sheet-modal');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'mobile-action-sheet-modal';
      backdrop.className = 'modal-backdrop hidden';
      backdrop.innerHTML = '<div class="dialog-card mobile-action-sheet-card" id="mobile-action-sheet-card"></div>';
      document.body.appendChild(backdrop);
    }
    const card = backdrop.querySelector('#mobile-action-sheet-card');
    if (!card) return;
    const deskMenu = document.getElementById('riff-context-menu') || document.querySelector('.riff-ctx-menu');
    if (deskMenu) deskMenu.classList.remove('open');

    const closeSheet = () => {
      if (!backdrop || backdrop.classList.contains('hidden')) return;
      card.style.transform = 'translateY(100%)';
      card.style.transition = 'transform 190ms cubic-bezier(0.4, 0, 1, 1)';
      setTimeout(() => {
        card.style.transform = '';
        card.style.transition = '';
        if (typeof closeModal === 'function') closeModal(backdrop);
        else {
          backdrop.classList.add('hidden');
          backdrop.classList.remove('visible');
        }
      }, 175);
    };

    const tr = (s) => (typeof t === 'function' ? t(s) : s);
    const validItems = (Array.isArray(items) ? items : []).filter(it => it && !it.divider && it.type !== 'divider');
    let html = '';
    if (titleText) {
      html += `<div class="mas-header"><span class="mas-title">${escapeHtml(titleText)}</span></div>`;
    }
    html += '<div class="mas-list"></div>';
    card.innerHTML = html;

    const listEl = card.querySelector('.mas-list');
    validItems.forEach((it) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isSel = Boolean(it.active || it.selected);
      const isDanger = Boolean(it.danger);
      const hasSub = Array.isArray(it.submenu) && it.submenu.length > 0;
      btn.className = 'mas-item' + (isSel ? ' is-selected' : '') + (isDanger ? ' is-danger' : '');
      const icoHtml = it.icon ? `<span class="mas-item-icon">${it.icon}</span>` : '';
      const lblText = tr(it.label || '');
      const rightHtml = hasSub
        ? '<span class="mas-item-trail"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5L15 12L9 19"/></svg></span>'
        : (isSel ? '<span class="mas-item-trail"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></span>' : '');
      btn.innerHTML = `${icoHtml}<span class="mas-item-label">${escapeHtml(lblText)}</span>${rightHtml}`;
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (hasSub) {
          openBuiltInMobileActionSheet(it.submenu, lblText);
          return;
        }
        closeSheet();
        if (typeof it.action === 'function') it.action();
        else if (typeof it.onClick === 'function') it.onClick();
      });
      listEl.appendChild(btn);
    });

    card.style.transform = '';
    card.style.transition = '';
    if (backdrop.classList.contains('hidden')) {
      void backdrop.offsetWidth;
      if (typeof openModal === 'function') openModal(backdrop);
      else {
        backdrop.classList.remove('hidden');
        backdrop.classList.add('visible');
      }
    }
  }
  window.openMobileActionBottomSheet = openBuiltInMobileActionSheet;

  function showInAppContextMenu(e, items, titleOpt) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    const isMobView = (typeof window.isMobile === 'function' ? window.isMobile() : true) || window.innerWidth <= 768;
    if (isMobView) {
      openBuiltInMobileActionSheet(items, typeof titleOpt === 'string' ? titleOpt : '');
      return;
    }
    if (ctxMenuEl && ctxMenuEl.classList.contains('open')) {
      closeTrackContextMenu();
      return;
    }
    ctxMenuOpenedAt = performance.now();
    ensureContextMenu();

    ctxMenuEl.innerHTML = '';
    items.forEach((it) => {
      if (it.divider) {
        const div = document.createElement('div');
        div.className = 'riff-ctx-divider';
        ctxMenuEl.appendChild(div);
        return;
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'riff-ctx-item' + (it.active ? ' is-active' : '') + (it.danger ? ' danger' : '');
      const lbl = typeof t === 'function' ? t(it.label) : it.label;
      btn.innerHTML = `${it.icon || ''}<span>${lbl}</span>`;
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        closeTrackContextMenu();
        it.action();
      });
      ctxMenuEl.appendChild(btn);
    });

    ctxMenuEl.classList.remove('open');
    ctxMenuEl.style.left = '0px';
    ctxMenuEl.style.top = '0px';
    const rect = ctxMenuEl.getBoundingClientRect();
    let clientX = e ? e.clientX : 0;
    let clientY = e ? e.clientY : 0;
    if ((!clientX && !clientY) && e && e.currentTarget) {
      const b = e.currentTarget.getBoundingClientRect();
      clientX = b.left;
      clientY = b.bottom + 4;
    }
    const posX = (clientX + rect.width + 12 > window.innerWidth) ? (clientX - rect.width) : clientX;
    const posY = (clientY + rect.height + 12 > window.innerHeight) ? (clientY - rect.height) : clientY;
    ctxMenuEl.style.left = `${Math.max(8, posX)}px`;
    ctxMenuEl.style.top = `${Math.max(8, posY)}px`;
    requestAnimationFrame(() => {
      if (ctxMenuEl) ctxMenuEl.classList.add('open');
    });
  }
  window.showInAppContextMenu = showInAppContextMenu;

  function openPlaylistInAppMenu(e, plId) {
    const targetPlId = plId || state.currentPlaylistId;
    if (!targetPlId) return;
    const savedPl = (state.playlists || []).find(p => p && p.id === targetPlId);
    const previewPl = (!savedPl && state.previewPlaylists && state.previewPlaylists[targetPlId])
      || (!savedPl && state.currentPlaylist && state.currentPlaylist.id === targetPlId ? state.currentPlaylist : null);
    if (!savedPl && previewPl) {
      const isAlreadySaved = Boolean((state.playlists || []).some(p =>
        (previewPl.communityBrowseId && p.communityBrowseId === previewPl.communityBrowseId) ||
        (previewPl.communityPlaylistId && p.communityPlaylistId === previewPl.communityPlaylistId) ||
        (previewPl.syncUrl && p.syncUrl === previewPl.syncUrl)
      ));
      const commItems = [
        {
          id: 'play-comm',
          label: 'Play',
          icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M20.4086 9.35258C22.5305 10.5065 22.5305 13.4935 20.4086 14.6474L7.59662 21.6145C5.53435 22.736 3 21.2763 3 18.9671L3 5.0329C3 2.72368 5.53435 1.26402 7.59661 2.38548L20.4086 9.35258Z"/></svg>',
          action: () => document.getElementById('btn-play-playlist')?.click()
        },
        {
          id: 'shuffle-comm',
          label: 'Shuffle play',
          icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 17H5.60286C7.26213 17 8.09177 17 8.77953 16.6106C9.46728 16.2212 9.89413 15.5098 10.7478 14.087L13.2522 9.91303C14.1059 8.49021 14.5327 7.7788 15.2205 7.3894C15.9082 7 16.7379 7 18.3971 7H22M20 5L22 7L20 9"/><path d="M2 7H6.66762C7.28299 7 7.59068 7 7.8746 7.05526C8.51417 7.17975 9.09582 7.50908 9.53163 7.99346C9.72509 8.20848 9.88339 8.47232 10.2 9M22 17H17.3324C16.717 17 16.4093 17 16.1254 16.9447C15.4858 16.8202 14.9042 16.4909 14.4684 16.0065C14.2749 15.7915 14.1166 15.5277 13.8 15M20 19L22 17L20 15"/></svg>',
          action: () => document.getElementById('btn-play-playlist-shuffle')?.click()
        },
        {
          id: 'save-comm',
          label: isAlreadySaved ? 'Added to library' : 'Add to library',
          disabled: isAlreadySaved,
          icon: isAlreadySaved
            ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>'
            : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
          action: () => document.getElementById('btn-save-community-playlist')?.click()
        }
      ];
      if (typeof window.showInAppContextMenu === 'function') {
        window.showInAppContextMenu(e, commItems);
      } else {
        showInAppContextMenu(e, commItems);
      }
      return;
    }
    if (typeof window.installPlaylistFolderContextMenuHook === 'function' && !window.openPlaylistInAppMenu?._riffFolderWrapped) {
      window.installPlaylistFolderContextMenuHook();
      if (typeof window.openPlaylistInAppMenu === 'function' && window.openPlaylistInAppMenu !== openPlaylistInAppMenu) {
        return window.openPlaylistInAppMenu(e, targetPlId);
      }
    }
    const pinned = isPlaylistPinned(targetPlId);
    const items = [
      {
        id: 'pin-sidebar',
        active: pinned,
        label: pinned ? 'Unpin from sidebar' : 'Pin to sidebar',
        icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="' + (pinned ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 3h6l-1 7 3 3v2H7v-2l3-3-1-7z"/></svg>',
        action: () => togglePinPlaylist(targetPlId)
      },
      {
        id: 'rescan-source',
        label: 'Re-search streaming tracks',
        icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.5 2v6h-6"/><path d="M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>',
        action: () => {
          const pl = (state.playlists || []).find(p => p.id === targetPlId);
          if (!pl || !Array.isArray(pl.tracks)) return;
          rescanTracksToCurrentPlatform(pl.tracks, pl.name || 'Playlist', () => {
            localStorage.setItem('devsize_playlists', JSON.stringify(state.playlists));
            renderPlaylistsList();
            if (state.currentView === 'playlist-detail' && state.currentPlaylistId === pl.id) {
              openPlaylistDetail(pl.id);
            }
          });
        }
      },
      {
        id: 'download',
        label: 'Download all',
        icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
        action: () => triggerPlaylistMenuAction('download', targetPlId)
      },
      {
        id: 'export',
        label: 'Export as JSON',
        icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
        action: () => triggerPlaylistMenuAction('export', targetPlId)
      },
      { divider: true },
      {
        id: 'delete',
        label: 'Delete playlist',
        danger: true,
        icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
        action: () => triggerPlaylistMenuAction('delete', targetPlId)
      }
    ];
    if (typeof window.showInAppContextMenu === 'function') {
      window.showInAppContextMenu(e, items);
    } else {
      showInAppContextMenu(e, items);
    }
  }
  window.openPlaylistInAppMenu = openPlaylistInAppMenu;

  function openAlbumInAppMenu(e, albumObj) {
    const curAlbum = albumObj || state.currentAlbum;
    if (!curAlbum) return;
    const items = [
      {
        id: 'download',
        label: 'Download all',
        icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
        action: () => openDownloadAllModal({ name: curAlbum.title || 'Album', tracks: curAlbum._tracks || [] })
      },
      {
        id: 'add-to-playlist',
        label: 'Add all to playlist',
        icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
        action: () => openAddToPlaylistModal(curAlbum._tracks || [])
      }
    ];
    if (typeof window.showInAppContextMenu === 'function') {
      window.showInAppContextMenu(e, items);
    } else {
      showInAppContextMenu(e, items);
    }
  }
  window.openAlbumInAppMenu = openAlbumInAppMenu;

  window.addEventListener('contextmenu', (ev) => {
    if (ctxMenuEl && ctxMenuEl.classList.contains('open')) {
      ev.preventDefault();
      ev.stopPropagation();
      closeTrackContextMenu();
      return;
    }
  }, true);

  function openTrackContextMenu(e, track, options = {}) {
    if (typeof window.isMobileTrackSheetOpen === 'function' && window.isMobileTrackSheetOpen()) {
      window.closeMobileTrackSheet();
      return;
    }
    if (ctxMenuEl && ctxMenuEl.classList.contains('open')) {
      closeTrackContextMenu();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    if (!track) return;
    const capturedCurTime = (typeof options.timestamp === 'number' && Number.isFinite(options.timestamp))
      ? options.timestamp
      : ((state.currentTrack && isSameTrack(state.currentTrack, track) && el.nativeAudio) ? el.nativeAudio.currentTime : 0);
    ctxMenuOpenedAt = performance.now();
    setCtxTipCount(3);
    if (tgTipEl) tgTipEl.classList.remove('visible');

    const isFav = typeof isTrackFavorited === 'function'
      ? isTrackFavorited(track)
      : state.favorites.some(f => (f.id && f.id === track.id) || (f.title === track.title && f.artist === track.artist));

    const ANIMATED_IMAGES_SVG = '<svg viewBox="0 -960 960 960" fill="currentColor"><path d="m460-380 280-180-280-180v360ZM320-240q-33 0-56.5-23.5T240-320v-480q0-33 23.5-56.5T320-880h480q33 0 56.5 23.5T880-800v480q0 33-23.5 56.5T800-240H320Zm0-80h480v-480H320v480ZM160-80q-33 0-56.5-23.5T80-160v-560h80v560h560v80H160Zm160-720v480-480Z"/></svg>';

    const items = [
      {
        id: 'fav',
        active: isFav,
        label: isFav ? 'Remove from Favorites' : 'Favorite',
        icon: isFav
          ? '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>'
          : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>',
        action: () => {
          const favBtn = options.row ? options.row.querySelector('.btn-fav, .btn-fav-track, .btn-row-fav') : null;
          if (favBtn) favBtn.click();
          else if (typeof toggleFavoriteTrack === 'function') toggleFavoriteTrack(track, options.row);
          else if (typeof toggleFavorite === 'function') toggleFavorite(track, options.row);
        }
      },
      {
        id: 'playlist',
        label: 'Add to playlist',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
        action: () => {
          if (typeof openAddToPlaylistModal === 'function') openAddToPlaylistModal(track);
        }
      },
      {
        id: 'play-next',
        label: 'Play next',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/></svg>',
        action: () => {
          if (typeof playTrackNext === 'function') playTrackNext(track);
          else if (typeof window.playTrackNext === 'function') window.playTrackNext(track);
        }
      },
      {
        id: 'queue',
        label: 'Add to queue',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="16" y2="18"/><polygon points="3 6 3 10 6 8 3 6"/><line x1="19" y1="15" x2="19" y2="21"/><line x1="16" y1="18" x2="22" y2="18"/></svg>',
        action: () => addTrackToQueue(track)
      },
      ...((() => {
        const getVid = typeof getTrackRadioVideoId === 'function' ? getTrackRadioVideoId : window.getTrackRadioVideoId;
        const vid = typeof getVid === 'function'
          ? (getVid(track) || (state.currentTrack && isSameTrack(state.currentTrack, track) ? getVid(state.currentTrack) : ''))
          : '';
        if (!track || track.platform === 'local' || track.isLocal || track.filePath || track.path || !vid) return [];
        const isRu = String(localStorage.getItem('riff_ui_lang') || '').toLowerCase().startsWith('ru');
        const trLbl = typeof t === 'function' ? t('Start Radio') : 'Start Radio';
        const radioLabel = (trLbl && trLbl !== 'Start Radio') ? trLbl : (isRu ? 'Радио по треку' : 'Start Radio');
        return [{
          id: 'start-radio',
          label: radioLabel,
          icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path fill="currentColor" d="M12 9.5A2.5 2.5 0 1 0 12 14.5A2.5 2.5 0 1 0 12 9.5Z"/><path fill="currentColor" d="M8.71 8.71A4.65 4.65 0 0 0 8.71 15.29A0.85 0.85 0 0 1 7.51 16.49A6.35 6.35 0 0 1 7.51 7.51A0.85 0.85 0 0 1 8.71 8.71Z"/><path fill="currentColor" d="M15.29 8.71A0.85 0.85 0 0 1 16.49 7.51A6.35 6.35 0 0 1 16.49 16.49A0.85 0.85 0 0 1 15.29 15.29A4.65 4.65 0 0 0 15.29 8.71Z"/><path fill="currentColor" d="M6.24 6.24A8.15 8.15 0 0 0 6.24 17.76A0.85 0.85 0 0 1 5.04 18.96A9.85 9.85 0 0 1 5.04 5.04A0.85 0.85 0 0 1 6.24 6.24Z"/><path fill="currentColor" d="M17.76 6.24A0.85 0.85 0 0 1 18.96 5.04A9.85 9.85 0 0 1 18.96 18.96A0.85 0.85 0 0 1 17.76 17.76A8.15 8.15 0 0 0 17.76 6.24Z"/></svg>',
          action: () => {
            if (typeof startTrackRadio === 'function') startTrackRadio(track);
            else if (typeof window.startTrackRadio === 'function') window.startTrackRadio(track);
          }
        }];
      })()),
      {
        id: 'add-sidebar-lib',
        active: isTrackInSidebarLibrary(track),
        label: isTrackInSidebarLibrary(track) ? 'Remove from library' : 'Add to library',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
        action: () => toggleTrackInSidebarLibrary(track)
      },
      {
        id: 'pin-sidebar',
        active: isTrackPinnedToSidebar(track),
        label: isTrackPinnedToSidebar(track) ? 'Unpin from sidebar' : 'Pin to sidebar',
        icon: '<svg viewBox="0 0 24 24" fill="' + (isTrackPinnedToSidebar(track) ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 3h6l-1 7 3 3v2H7v-2l3-3-1-7z"/></svg>',
        action: () => togglePinTrackToSidebar(track)
      },
      ...(currentPinScope() ? [{
        id: 'pin',
        active: isTrackPinned(track),
        label: isTrackPinned(track) ? 'Unpin' : 'Pin to top',
        icon: '<svg viewBox="0 0 24 24" fill="' + (isTrackPinned(track) ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 3h6l-1 7 3 3v2H7v-2l3-3-1-7z"/></svg>',
        action: () => togglePinTrack(track)
      }] : []),
      {
        id: 'share',
        label: 'Share link',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 14 20 9 15 4"/><path d="M4 20v-7a4 4 0 0 1 4-4h12"/></svg>',
        action: () => {
          if (typeof executeCopyShareLink === 'function') executeCopyShareLink(track);
        }
      },
      {
        id: 'download',
        label: 'Download',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
        action: () => {
          if (typeof openDownloadModalForTrack === 'function') openDownloadModalForTrack(track);
          else {
            const dlBtn = options.row ? options.row.querySelector('.btn-download, [title*="Download"]') : null;
            if (dlBtn) dlBtn.click();
          }
        }
      },
      {
        id: 'banner',
        label: 'Change banner',
        icon: ANIMATED_IMAGES_SVG,
        action: () => {
          if (typeof openTrackArtModal === 'function') openTrackArtModal(track);
        }
      },
      {
        id: 'rename',
        label: 'Rename track',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>',
        action: () => {
          if (typeof openRenameTrackModal === 'function') openRenameTrackModal(track);
          else if (el.renameTrackModal) {
            state.renamingTrack = track;
            if (el.renameTitleInput) el.renameTitleInput.value = track.title || '';
            if (el.renameArtistInput) el.renameArtistInput.value = track.artist || '';
            openModal(el.renameTrackModal);
          }
        }
      },
      ...(track && track.platform !== 'local' ? [(() => {
        const isCurrentPlaying = Boolean(state.currentTrack && isSameTrack(state.currentTrack, track));
        const activeMeta = (isCurrentPlaying ? (state.currentTrack._sourceMeta || track._sourceMeta) : track._sourceMeta) || null;
        if (isCurrentPlaying && activeMeta && !track._sourceMeta) {
          track._sourceMeta = activeMeta;
        }
        const isNonSearchTrack = true;
        const origTitle = activeMeta?.title || (isCurrentPlaying ? state.currentTrack.title : track.title) || '';
        const origThumb = activeMeta?.thumbnail || (typeof getTrackThumbUrl === 'function' ? getTrackThumbUrl(isCurrentPlaying ? state.currentTrack : track) : (track.thumbnail || track.cover || ''));
        const srcPlatInfo = getTrackPlatformInfo({
          platform: activeMeta?.platform || (isCurrentPlaying ? state.currentTrack.platform : track.platform) || state.platform || 'ytmusic',
          url: activeMeta?.url || (isCurrentPlaying ? state.currentTrack.url : track.url) || '',
          id: activeMeta?.id || (isCurrentPlaying ? (state.currentTrack.resolvedYtId || state.currentTrack.id) : (track.resolvedYtId || track.id)) || ''
        });
        const iconSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>';

        return {
          id: 'reset-audio-source',
          label: 'Reset audio source',
          icon: iconSvg,
          isNonSearchTrack,
          isCurrentPlaying,
          origTitle,
          origThumb,
          sourcePlatformSvg: srcPlatInfo.svg,
          sourcePlatformName: srcPlatInfo.name,
          action: () => {
            resetTrackAudioSource(isCurrentPlaying ? state.currentTrack : track);
          }
        };
      })()] : []),
      {
        id: 'top-moment',
        label: (track && getTopMoment(track) !== null)
          ? (typeof t === 'function' ? t('Remove top moment') : 'Remove top moment')
          : `${typeof t === 'function' ? t('Set top moment here') : 'Set top moment here'} (${formatDuration(capturedCurTime)})`,
        icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>',
        action: () => {
          if (!track) return;
          if (getTopMoment(track) !== null) {
            removeTopMoment(track);
          } else {
            setTopMoment(track, capturedCurTime);
          }
        }
      }
    ];

    if (state.currentView === 'playlist-detail' && state.currentPlaylist) {
      items.push({ divider: true });
      items.push({
        id: 'remove-pl',
        danger: true,
        label: 'Remove from playlist',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>',
        action: () => {
          const targetTrack = track || options.track;
          const targetId = targetTrack ? (targetTrack.id || targetTrack._id || (typeof getTrackCanonicalId === 'function' ? getTrackCanonicalId(targetTrack) : null)) : null;
          const isPlaylistRow = Boolean(options.row && options.row.classList && options.row.classList.contains('track-row') && el.playlistTracksList && el.playlistTracksList.contains(options.row));
          const targetRow = isPlaylistRow ? options.row : null;
          const targetIdx = (isPlaylistRow && typeof options.index === 'number') ? options.index : -1;
          const delBtn = targetRow ? targetRow.querySelector('.btn-delete, .btn-remove, .btn-row-remove-playlist') : null;
          if (delBtn) {
            delBtn.click();
          } else if (targetTrack || targetId) {
            removeTrackFromCurrentPlaylist(targetId, targetRow, targetIdx, targetTrack);
          }
        }
      });
    } else if (state.currentView === 'queue' && typeof options.index === 'number') {
      items.push({ divider: true });
      items.push({
        id: 'remove-q',
        danger: true,
        label: 'Remove from queue',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
        action: () => {
          removeTrackFromQueue(options.index, options.row);
        }
      });
    } else if (state.currentView === 'local') {
      items.push({ divider: true });
      items.push({
        id: 'remove-local',
        danger: true,
        label: 'Remove from Riff',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>',
        action: () => {
          removeTracksFromLocalLibrary([track]);
        }
      });
    }

    items.push({ divider: true });
    const trackBlocked = isTrackBlocked(track);
    items.push({
      id: 'block-track',
      danger: true,
      label: trackBlocked ? 'Unblock track' : 'Block track',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>',
      action: () => {
        toggleBlockTrack(track);
      }
    });
    if (track.artist) {
      const artistBlocked = isArtistBlocked(track.artist);
      items.push({
        id: 'block-artist',
        danger: true,
        label: artistBlocked ? 'Unblock artist' : 'Block artist',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="18" y1="8" x2="23" y2="13"/><line x1="23" y1="8" x2="18" y2="13"/></svg>',
        action: () => {
          toggleBlockArtist(track.artist);
        }
      });
    }

    if (typeof window.isMobile === 'function' && window.isMobile() && typeof window.openMobileTrackSheet === 'function') {
      window.openMobileTrackSheet(track, items, options);
      return;
    }

    ensureContextMenu();
    ctxMenuEl.innerHTML = '';
    items.forEach((it) => {
      if (it.divider) {
        const div = document.createElement('div');
        div.className = 'riff-ctx-divider';
        ctxMenuEl.appendChild(div);
        return;
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'riff-ctx-item' + (it.active ? ' is-active' : '') + (it.danger ? ' danger' : '');
      const lbl = typeof t === 'function' ? t(it.label) : it.label;
      if (it.id === 'reset-audio-source' && it.isNonSearchTrack) {
        btn.innerHTML = `
          ${it.origThumb ? `<img class="riff-ctx-thumb" src="${escapeHtml(it.origThumb)}" alt="" loading="lazy" decoding="async" style="width: 32px !important; height: 32px !important; min-width: 32px !important; min-height: 32px !important; border-radius: 4px !important; object-fit: cover !important; flex-shrink: 0 !important; display: block !important; margin-right: 6px;" onerror="this.style.display='none'">` : it.icon}
          <div style="display:flex;flex-direction:column;align-items:flex-start;overflow:hidden;text-align:left;line-height:1.2;flex:1;min-width:0;">
            <span>${lbl}</span>
            <small style="display:inline-flex;align-items:center;gap:4px;font-size:10px;opacity:0.75;white-space:nowrap;overflow:hidden;text-overflow:clip;max-width:190px;">
              <span class="riff-ctx-source-icon" title="${escapeHtml(it.sourcePlatformName || '')}" style="display:inline-flex;align-items:center;width:13px;height:13px;flex-shrink:0;">${it.sourcePlatformSvg || ''}</span>
              <span class="riff-ctx-subtitle" style="overflow:hidden;text-overflow:clip;white-space:nowrap;-webkit-mask-image:linear-gradient(to right,#000 calc(100% - 18px),transparent 100%);mask-image:linear-gradient(to right,#000 calc(100% - 18px),transparent 100%);">${escapeHtml(it.origTitle || '')}</span>
            </small>
          </div>
        `;
        if (!track._sourceMeta && !it.isCurrentPlaying) {
          fetch(`http://127.0.0.1:${state.serverPort}/api/search?q=${encodeURIComponent((track.artist || '') + ' - ' + (track.title || ''))}&platform=${track.platform || 'ytmusic'}&limit=1`)
            .then(r => r.json())
            .then(sData => {
              const res = (sData && (sData.tracks || sData.results))?.[0];
              if (res) {
                track._sourceMeta = {
                  id: res.id || res.videoId,
                  title: res.title,
                  artist: res.artist,
                  thumbnail: res.thumbnail || res.cover || '',
                  platform: res.platform || track.platform || 'ytmusic',
                  url: res.url || ''
                };
                const thumbImg = btn.querySelector('.riff-ctx-thumb');
                const subTxt = btn.querySelector('.riff-ctx-subtitle');
                const srcIconEl = btn.querySelector('.riff-ctx-source-icon');
                if (thumbImg && track._sourceMeta.thumbnail) {
                  thumbImg.src = track._sourceMeta.thumbnail;
                  thumbImg.style.display = 'block';
                }
                if (subTxt && track._sourceMeta.title) {
                  subTxt.textContent = track._sourceMeta.title;
                }
                if (srcIconEl) {
                  const pInfo = getTrackPlatformInfo(track._sourceMeta);
                  srcIconEl.innerHTML = pInfo.svg;
                  srcIconEl.title = pInfo.name;
                }
              }
            }).catch(() => {});
        }
      } else {
        btn.innerHTML = `${it.icon}<span>${lbl}</span>`;
      }
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        closeTrackContextMenu();
        it.action();
      });
      ctxMenuEl.appendChild(btn);
    });

    ctxMenuEl.classList.remove('open');
    ctxMenuEl.style.left = '0px';
    ctxMenuEl.style.top = '0px';
    const rect = ctxMenuEl.getBoundingClientRect();
    const posX = (e.clientX + rect.width + 12 > window.innerWidth) ? (e.clientX - rect.width) : e.clientX;
    const posY = (e.clientY + rect.height + 12 > window.innerHeight) ? (e.clientY - rect.height) : e.clientY;
    ctxMenuEl.style.left = `${Math.max(8, posX)}px`;
    ctxMenuEl.style.top = `${Math.max(8, posY)}px`;
    requestAnimationFrame(() => {
      if (ctxMenuEl) ctxMenuEl.classList.add('open');
    });
  }
  window.openTrackContextMenu = openTrackContextMenu;

  var playbarLeftEl = document.querySelector('#playbar .playbar-left') || document.querySelector('.playbar-left');
  if (playbarLeftEl) {
    playbarLeftEl.addEventListener('contextmenu', (e) => {
      if (state.currentTrack) {
        openTrackContextMenu(e, state.currentTrack, { row: playbarLeftEl, index: state.queueIndex });
      }
    });
  }

  function getActiveViewTracksArray() {
    switch (state.currentView) {
      case 'playlist-detail':
        if (el.playlistTracksList && Array.isArray(el.playlistTracksList._virtualTracks)) return el.playlistTracksList._virtualTracks;
        return (state.currentPlaylist && state.currentPlaylist.tracks) || (state.playlists && state.playlists.find(p => p.id === state.currentPlaylistId)?.tracks) || [];
      case 'favorites':
        if (el.favoritesTracksList && Array.isArray(el.favoritesTracksList._virtualTracks)) return el.favoritesTracksList._virtualTracks;
        return state.favorites || [];
      case 'local':
        if (el.localTracksList && Array.isArray(el.localTracksList._virtualTracks)) return el.localTracksList._virtualTracks;
        return getLocalTracksArray();
      case 'queue':
        return state.queue || [];
      case 'artist':
        return state.artistTracks || (state.currentArtistData && state.currentArtistData.tracks) || [];
      case 'album':
        return (state.currentAlbum && state.currentAlbum.tracks) || (currentAlbumForFeedback && currentAlbumForFeedback.tracks) || [];
      case 'history':
        return state.history || [];
      case 'discover':
        return state.searchResults || Array.from(document.querySelectorAll('#search-tracks-list .track-row')).map(r => r._trackData).filter(Boolean);
      default:
        return Array.from(document.querySelectorAll('.track-row')).map(r => r._trackData).filter(Boolean);
    }
  }
  window.getActiveViewTracksArray = getActiveViewTracksArray;

  window.getTrackSelectionKey = getTrackSelectionKey;

  function clearTrackSelection() {
    if (state.selectedTracks) {
      state.selectedTracks.clear();
    }
    document.querySelectorAll('.track-row.track-selected').forEach(row => {
      row.classList.remove('track-selected');
    });
    state.lastClickedTrackRow = null;
    if (document.body) document.body.classList.remove('track-selection-mode');
    updateBulkSelectBar();
  }
  window.clearTrackSelection = clearTrackSelection;

  function updateBulkSelectBar() {
    const bar = document.getElementById('bulk-select-bar');
    const countEl = document.getElementById('bulk-select-count');
    const btnRemove = document.getElementById('btn-bulk-remove');
    const count = (state.selectedTracks && state.selectedTracks.size) || 0;
    if (document.body) document.body.classList.toggle('track-selection-mode', count > 0);
    if (!bar) return;
    if (count > 0) {
      bar.style.transform = '';
      bar.style.transition = '';
      bar.classList.remove('hidden');
      const selLabel = typeof t === 'function' ? t('selected') : 'selected';
      if (countEl) countEl.textContent = `${count} ${selLabel}`;
      if (btnRemove) {
        const canRemove = state.currentView === 'playlist-detail' || state.currentView === 'queue' || state.currentView === 'local';
        btnRemove.style.display = canRemove ? '' : 'none';
      }
    } else {
      bar.classList.add('hidden');
    }
  }
  window.updateBulkSelectBar = updateBulkSelectBar;

  var btnBulkSelectAll = document.getElementById('btn-bulk-select-all');
  if (!btnBulkSelectAll) {
    const bar = document.getElementById('bulk-select-bar');
    const countEl = document.getElementById('bulk-select-count');
    if (bar) {
      btnBulkSelectAll = document.createElement('button');
      btnBulkSelectAll.type = 'button';
      btnBulkSelectAll.className = 'btn-outline-pill';
      btnBulkSelectAll.id = 'btn-bulk-select-all';
      btnBulkSelectAll.style.cssText = 'height: 32px; padding: 0 14px; font-size: 12px;';
      btnBulkSelectAll.textContent = 'Select all';
      if (countEl && countEl.nextSibling) {
        bar.insertBefore(btnBulkSelectAll, countEl.nextSibling);
      } else {
        bar.appendChild(btnBulkSelectAll);
      }
    }
  }
  if (btnBulkSelectAll) {
    btnBulkSelectAll.addEventListener('click', () => {
      const activeTracks = getActiveViewTracksArray();
      if (!activeTracks || activeTracks.length === 0) return;
      if (!state.selectedTracks) state.selectedTracks = new Map();

      const allSelected = activeTracks.every(t => {
        const k = getTrackSelectionKey(t);
        return k && state.selectedTracks.has(k);
      });

      if (allSelected) {
        clearTrackSelection();
      } else {
        activeTracks.forEach(t => {
          const k = getTrackSelectionKey(t);
          if (k) state.selectedTracks.set(k, t);
        });
        document.querySelectorAll('.track-row').forEach(row => {
          if (row._trackData) {
            const k = getTrackSelectionKey(row._trackData);
            if (state.selectedTracks.has(k)) {
              row.classList.add('track-selected');
            }
          } else {
            row.classList.add('track-selected');
          }
        });
        updateBulkSelectBar();
      }
    });
  }

  var btnBulkAddPlaylist = document.getElementById('btn-bulk-add-playlist');
  if (btnBulkAddPlaylist) {
    btnBulkAddPlaylist.addEventListener('click', () => {
      if (!state.selectedTracks || state.selectedTracks.size === 0) return;
      const selected = Array.from(state.selectedTracks.values());
      openAddToPlaylistModal(selected);
    });
  }

  var btnBulkAddFav = document.getElementById('btn-bulk-add-fav');
  if (btnBulkAddFav) {
    btnBulkAddFav.addEventListener('click', () => {
      if (!state.selectedTracks || state.selectedTracks.size === 0) return;
      const selected = Array.from(state.selectedTracks.values());
      const addedTracks = [];
      selected.forEach(track => {
        const alreadyFav = typeof isTrackFavorited === 'function'
          ? isTrackFavorited(track)
          : state.favorites.some(f => isSameTrack(f, track));
        if (!alreadyFav) {
          const stamped = stampAddedAt(track);
          state.favorites.unshift(stamped);
          if (typeof window.invalidateFavoritesIndex === 'function') window.invalidateFavoritesIndex();
          addedTracks.push(stamped);
        }
      });
      if (typeof window.persistFavoritesAsync === 'function') window.persistFavoritesAsync(false);
      else localStorage.setItem('devsize_favorites', JSON.stringify(state.favorites));
      updateFavoritesBadge();
      updateFavoriteIcon();
      if (state.currentView === 'favorites' && addedTracks.length > 0) {
        addedTracks.slice().reverse().forEach(t => animateAddFavoriteTrackRow(t));
      }
      document.querySelectorAll('.track-row.track-selected .btn-row-fav svg').forEach(svg => {
        svg.setAttribute('fill', 'currentColor');
      });
      clearTrackSelection();
    });
  }

  var btnBulkRemove = document.getElementById('btn-bulk-remove');
  if (btnBulkRemove) {
    btnBulkRemove.addEventListener('click', () => {
      if (!state.selectedTracks || state.selectedTracks.size === 0) return;
      const selected = Array.from(state.selectedTracks.values());
      if (state.currentView === 'local') {
        removeTracksFromLocalLibrary(Array.from(state.selectedTracks.values()));
        state.selectedTracks.clear();
        if (document.body) document.body.classList.remove('track-selection-mode');
        const bulkBar = document.getElementById('bulk-select-bar');
        if (bulkBar) bulkBar.classList.add('hidden');
        clearTrackSelection();
        return;
      }
      if (state.currentView === 'playlist-detail') {
        const pl = state.playlists.find(p => p.id === state.currentPlaylistId);
        if (pl && Array.isArray(pl.tracks)) {
          const selKeys = new Set(Array.from(state.selectedTracks.keys()));
          pl.tracks = pl.tracks.filter(t => !selKeys.has(getTrackSelectionKey(t)));
          if (typeof window.persistPlaylistsAsync === 'function') window.persistPlaylistsAsync(false);
          else localStorage.setItem('devsize_playlists', JSON.stringify(state.playlists));
          renderPlaylistsList();
          openPlaylistDetail(state.currentPlaylistId);
        }
      } else if (state.currentView === 'queue') {
        const selKeys = new Set(Array.from(state.selectedTracks.keys()));
        const removedIndices = [];
        state.queue.forEach((track, index) => {
          if (selKeys.has(getTrackSelectionKey(track))) removedIndices.push(index);
        });
        removeQueueTracks(removedIndices);
      }
      clearTrackSelection();
    });
  }

  var btnBulkClear = document.getElementById('btn-bulk-clear');
  if (btnBulkClear) {
    btnBulkClear.addEventListener('click', clearTrackSelection);
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.selectedTracks && state.selectedTracks.size > 0) {
      clearTrackSelection();
    }
  });

  function formatTrackDateAdded(ts) {
    if (!ts || !Number.isFinite(Number(ts))) return '';
    try {
      return new Date(Number(ts)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return '';
    }
  }

  var globalPlayCountCache = window.globalPlayCountCache || new Map();
  window.globalPlayCountCache = globalPlayCountCache;
  var _pendingPlayCountRequests = new Set();
  function requestTrackPlayCount(track, cb) {
    if (!track || !track.title || !track.artist) return;
    const cleanTitle = (track.title || '').replace(/\[.*?\]|\(.*?\)/g, '').replace(/official\s*(music)?\s*video|official\s*audio|lyrics|hd|4k|remastered|visualizer/gi, '').trim();
    const cleanArtist = (track.artist || '').replace(/\[.*?\]|\(.*?\)/g, '').replace(/- topic|vevo|records|official/gi, '').trim();
    const key = (cleanArtist + ':::' + cleanTitle).toLowerCase();
    if (globalPlayCountCache.has(key)) {
      cb(globalPlayCountCache.get(key));
      return;
    }
    if (_pendingPlayCountRequests.has(key)) return;
    _pendingPlayCountRequests.add(key);
    fetch(`https://ws.audioscrobbler.com/2.0/?method=track.getInfo&api_key=4b4f73bda181868353f9b438604adf52&artist=${encodeURIComponent(cleanArtist)}&track=${encodeURIComponent(cleanTitle)}&format=json`)
      .then(res => res.json())
      .then(data => {
        _pendingPlayCountRequests.delete(key);
        const playcount = data && data.track && data.track.playcount ? parseInt(data.track.playcount, 10) : 0;
        if (playcount > 0) {
          globalPlayCountCache.set(key, playcount);
          cb(playcount);
        } else {
          globalPlayCountCache.set(key, 0);
        }
      })
      .catch(() => {
        _pendingPlayCountRequests.delete(key);
      });
  }

  function prefetchArtistPlayCounts(artistName) {
    if (!artistName) return;
    const cleanArtist = (artistName || '').replace(/\[.*?\]|\(.*?\)/g, '').replace(/- topic|vevo|records|official/gi, '').trim();
    fetch(`https://ws.audioscrobbler.com/2.0/?method=artist.gettoptracks&artist=${encodeURIComponent(cleanArtist)}&api_key=4b4f73bda181868353f9b438604adf52&format=json&limit=50`)
      .then(res => res.json())
      .then(data => {
        const list = data && data.toptracks && Array.isArray(data.toptracks.track) ? data.toptracks.track : [];
        let updated = false;
        list.forEach(item => {
          if (item && item.name && item.playcount) {
            const cleanTitle = (item.name || '').replace(/\[.*?\]|\(.*?\)/g, '').trim().toLowerCase();
            const k = (cleanArtist.toLowerCase() + ':::' + cleanTitle);
            const cnt = parseInt(item.playcount, 10);
            if (cnt > 0) {
              globalPlayCountCache.set(k, cnt);
              updated = true;
            }
          }
        });
      })
      .catch(() => {});
  }

  var trackCoverObserver = null;
  var globalCoverSettleTimer = 0;
  var coverSettleBoundTargets = typeof WeakSet !== 'undefined' ? new WeakSet() : null;
  var loadedCoverUrls = new Set();

  function rememberLoadedCoverUrl(url) {
    if (!url) return;
    if (loadedCoverUrls.size >= 2000 && !loadedCoverUrls.has(url)) {
      const oldest = loadedCoverUrls.values().next().value;
      if (oldest !== undefined) loadedCoverUrls.delete(oldest);
    }
    loadedCoverUrls.add(url);
  }

  function loadTrackCoverImg(img) {
    if (!img) return;
    const targetUrl = img.getAttribute('data-src') || '';
    if (!targetUrl) {
      if (trackCoverObserver) {
        try { trackCoverObserver.unobserve(img); } catch (_) {}
      }
      return;
    }
    const existingAttr = img.getAttribute('src') || '';
    if ((img.src === targetUrl || existingAttr === targetUrl) && (img.complete || img.dataset.loaded === '1')) {
      img.removeAttribute('data-src');
      img.dataset.loaded = '1';
      if (trackCoverObserver) {
        try { trackCoverObserver.unobserve(img); } catch (_) {}
      }
      return;
    }
    img.removeAttribute('data-src');
    img.dataset.loaded = '1';
    if (trackCoverObserver) {
      try { trackCoverObserver.unobserve(img); } catch (_) {}
    }
    if (!existingAttr || existingAttr === 'null' || existingAttr === 'undefined') {
      img.classList.remove('img-broken');
      img.style.display = '';
      img.addEventListener('load', () => {
        img.classList.add('is-loaded');
        if (img.parentElement) img.parentElement.classList.add('has-thumb-loaded');
        rememberLoadedCoverUrl(targetUrl);
      }, { once: true });
      img.src = targetUrl;
    }
  }

  function ensureTrackCoverObserver() {
    if (trackCoverObserver || typeof IntersectionObserver === 'undefined') return trackCoverObserver;
    trackCoverObserver = new IntersectionObserver((entries) => {
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        if (!entry.isIntersecting) continue;
        loadTrackCoverImg(entry.target);
      }
    }, { root: null, rootMargin: '150px 0px', threshold: 0 });
    return trackCoverObserver;
  }

  function unobserveContainerCovers(container) {
    if (!trackCoverObserver || !container) return;
    const imgs = container.querySelectorAll('img.track-row-thumb[data-src]');
    for (let i = 0; i < imgs.length; i++) {
      try { trackCoverObserver.unobserve(imgs[i]); } catch (_) {}
    }
  }

  function flushVisibleTrackCovers(rootEl) {
    if (window.__mobileNavTransitionActive && typeof window.__deferAfterMobileNav === 'function') {
      window.__deferAfterMobileNav(() => flushVisibleTrackCovers(rootEl));
      return;
    }
    const scope = rootEl && rootEl.isConnected ? rootEl : (document.querySelector('.content-view.active') || document);
    const imgs = scope.querySelectorAll('img.track-row-thumb[data-src]');
    if (!imgs.length) return;
    const viewportH = window.innerHeight || 800;
    const toLoad = [];
    for (let i = 0; i < imgs.length; i++) {
      const img = imgs[i];
      if (img.dataset.loaded === '1') {
        toLoad.push({ img, cleanupOnly: true });
        continue;
      }
      const rect = img.getBoundingClientRect();
      if (rect.bottom < -160 || rect.top > viewportH + 260) continue;
      toLoad.push({ img, cleanupOnly: false });
    }
    for (let i = 0; i < toLoad.length; i++) {
      const item = toLoad[i];
      if (item.cleanupOnly) {
        item.img.removeAttribute('data-src');
        if (trackCoverObserver) {
          try { trackCoverObserver.unobserve(item.img); } catch (_) {}
        }
      } else {
        loadTrackCoverImg(item.img);
      }
    }
  }

  function scheduleVisibleTrackCoversFlush(targetContainer) {
    if (globalCoverSettleTimer) clearTimeout(globalCoverSettleTimer);
    globalCoverSettleTimer = setTimeout(() => {
      globalCoverSettleTimer = 0;
      flushVisibleTrackCovers(targetContainer);
    }, 120);
  }

  function bindCoverScrollSettle(scrollEl) {
    if (!scrollEl || (coverSettleBoundTargets && coverSettleBoundTargets.has(scrollEl))) return;
    if (coverSettleBoundTargets) coverSettleBoundTargets.add(scrollEl);
    scrollEl.addEventListener('scroll', () => {
      scheduleVisibleTrackCoversFlush(null);
    }, { passive: true });
    scrollEl.addEventListener('scrollend', () => {
      if (globalCoverSettleTimer) {
        clearTimeout(globalCoverSettleTimer);
        globalCoverSettleTimer = 0;
      }
      flushVisibleTrackCovers(null);
    }, { passive: true });
  }

  var _trackDateFmt = null;
  var _trackDateCache = new Map();
  function formatTrackDateAdded(addedAt) {
    if (!addedAt) return '';
    try {
      const rawDate = Number.isFinite(Number(addedAt)) ? Number(addedAt) : addedAt;
      const d = new Date(rawDate);
      if (isNaN(d.getTime())) return '';
      const key = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
      const cached = _trackDateCache.get(key);
      if (cached !== undefined) return cached;
      if (!_trackDateFmt) {
        _trackDateFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      }
      const str = _trackDateFmt.format(d);
      if (_trackDateCache.size > 512) _trackDateCache.clear();
      _trackDateCache.set(key, str);
      return str;
    } catch (_) {
      return '';
    }
  }

  function createTrackRow(track, idx, currentCanonicalId, context, tracks, container) {
      if (track && track.artist) track.artist = stripYoutubeTopic(track.artist);
      applyTrackRenames(track);
      const row = document.createElement('div');
      row.className = 'track-row';
      row._trackData = track;
      row.tabIndex = 0;
      const selKey = getTrackSelectionKey(track);
      if (state.selectedTracks && state.selectedTracks.has(selKey)) {
        row.classList.add('track-selected');
      }
      const canonicalId = getTrackCanonicalId(track);
      row.dataset.canonicalId = canonicalId;
      row.dataset.trackIndex = String(idx);
      row.dataset.trackId = track.id || '';
      row.dataset.trackTitle = track.title || '';
      row.dataset.trackArtist = track.artist || '';

      row.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          row.click();
        }
      });

      const isMatch = currentCanonicalId && canonicalId === currentCanonicalId;
      if (isMatch) {
        if (state.currentTrackContext === context && state.currentTrackIndexInContext >= 0) {
          if (state.currentTrackIndexInContext === idx) {
            row.classList.add('playing');
            _activePlayingRows.add(row);
          }
        } else {
          row.classList.add('playing');
          _activePlayingRows.add(row);
        }
      }

      const isFav = typeof isTrackFavorited === 'function' ? isTrackFavorited(track) : state.favorites.some(f => isSameTrack(f, track));
      const rowThumb = getTrackThumbUrl(track);
      const isAlbum = context === 'album' && !(state.currentAlbum && (state.currentAlbum.type === 'Daily Mix' || String(state.currentAlbum.id || '').startsWith('daily-mix') || String(state.currentAlbum.id || '').startsWith('dm_')));
      const index = (isAlbum && track.no) ? (Number(track.no) - 1) : idx;
      const albumArtist = (track.albumArtist || (state.currentAlbum && state.currentAlbum.artist) || '').trim();
      const extractArtistNames = (raw) => {
        const s = String(raw || '').trim();
        if (!s) return [];
        if (typeof splitArtistTokens === 'function') {
          return splitArtistTokens(s)
            .filter(tok => tok && tok.type === 'artist' && tok.value && tok.value.toLowerCase() !== 'unknown artist')
            .map(tok => tok.value.trim());
        }
        return s.split(/[,;&\/]|feat\.?|ft\.?/i).map(p => p.trim()).filter(Boolean);
      };
      let albumFeatArtist = '';
      if (isAlbum) {
        const trackNames = extractArtistNames(track.artist);
        if (trackNames.length >= 2) {
          const normName = (n) => String(n || '').replace(/\s+/g, ' ').trim().toLowerCase();
          const albumSet = new Set(extractArtistNames(albumArtist).map(normName));
          const featured = trackNames.filter(n => !albumSet.has(normName(n)));
          albumFeatArtist = featured.length > 0 ? featured.join(', ') : trackNames.join(', ');
        }
      }
      const showArtist = !isAlbum;
      const explicitTag = typeof window.getExplicitBadgeHtml === 'function'
        ? window.getExplicitBadgeHtml(track)
        : (isTrackExplicit(track) ? '<span class="explicit-badge" title="Explicit">E</span>' : '');
      const sourceBadgeHtml = getTrackSourceBadgeHtml(track);
      const isUnavail = context === 'playlist' && Boolean(track.isUnavailable || track._gaveUp);
      const unavailBadgeHtml = isUnavail
        ? `<span class="track-unavail-wrap"><span class="track-unavail-icon"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></span><span class="track-unavail-tip">${escapeHtml(t('Track was removed from the platform, so a cover or remix may play'))}</span></span>`
        : '';
      const titleContent = `<span class="track-title-text">${escapeHtml(track.title || 'untitled')}</span>`;
      const dateAddedStr = track.addedAt ? formatTrackDateAdded(track.addedAt) : '';
      const albumStr = track.album || '';
      let playsStr = context === 'artist' ? '' : (track.listenersText || track.playsText || '');
      const cacheKey = ((track.artist || '') + ':::' + (track.title || '')).toLowerCase().trim();
      if (!playsStr && (context === 'favorites' || context === 'playlist')) {
        const trackDirectPlays = Number(track.playCount || track.plays || 0);
        const cachedPlays = Number(globalPlayCountCache.get(cacheKey) || 0);
        const bestPlayCount = Math.max(trackDirectPlays, cachedPlays);
        if (bestPlayCount > 0) {
          playsStr = bestPlayCount.toLocaleString('en-US');
        } else if (track.listeners) {
          playsStr = Number(track.listeners).toLocaleString('en-US');
        } else {
          playsStr = '';
        }
      }
      const tableColsHtml = (context === 'favorites' || context === 'playlist')
        ? `<span class="track-row-col-album" title="${escapeHtml(albumStr)}">${escapeHtml(albumStr)}</span><span class="track-row-col-plays">${escapeHtml(playsStr)}</span><span class="track-row-col-date">${escapeHtml(dateAddedStr)}</span>`
        : '';
      const showAlbumFeatRow = isAlbum && Boolean(albumFeatArtist);

      row.innerHTML = `
      ${context !== 'artist' ? `<div class="track-row-num">
        <span class="track-num-text">${index + 1}</span>
        <div class="sp-playing-bars" aria-hidden="true">
          <div class="sp-bars-anim">
            <span class="bar b1"></span>
            <span class="bar b2"></span>
            <span class="bar b3"></span>
            <span class="bar b4"></span>
          </div>
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke-width="1.5" class="sp-row-play-icon solar solar-play-bold"><path d="M20.4086 9.35258C22.5305 10.5065 22.5305 13.4935 20.4086 14.6474L7.59662 21.6145C5.53435 22.736 3 21.2763 3 18.9671L3 5.0329C3 2.72368 5.53435 1.26402 7.59661 2.38548L20.4086 9.35258Z" fill="currentColor"/></svg>
        </div>
        <span class="tg-select-check"><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg></span>
      </div>` : ''}
      ${!isAlbum ? `
      <div class="track-row-thumb-wrap">
        <svg class="track-row-fallback-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg>
        ${rowThumb ? `<img class="track-row-thumb" width="51" height="51" ${(loadedCoverUrls.has(rowThumb) || ((typeof window.isMobile === 'function' && window.isMobile()) && idx < 6)) ? `src="${escapeHtml(rowThumb)}" data-loaded="1" loading="${idx < 6 ? 'eager' : 'lazy'}"` : `data-src="${escapeHtml(rowThumb)}" loading="lazy"`} alt="" decoding="async" referrerpolicy="no-referrer" onerror="if(this.dataset.triedHq!=='1'&&/^[A-Za-z0-9_-]{11}$/.test('${escapeHtml(track.id||'')}')){this.dataset.triedHq='1';this.src='https://i.ytimg.com/vi/${escapeHtml(track.id||'')}/hqdefault.jpg';}else{this.style.display='none';}">` : ''}
      </div>` : ''}
      <div class="track-row-info">
      <div class="track-row-title-row">
        <span class="track-row-title">${(context === 'favorites' || context === 'playlist') && isTrackPinned(track) ? '<svg class="track-pin-mark" width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 3h6l-1 7 3 3v2H7v-2l3-3-1-7z"/></svg>' : ''}${titleContent}</span>
        ${(isAlbum && !showAlbumFeatRow) ? `${explicitTag}${sourceBadgeHtml}` : ''}
        ${unavailBadgeHtml}
      </div>
      ${(!isAlbum || showAlbumFeatRow) ? `<div class="track-row-artist-wrap">${explicitTag}${sourceBadgeHtml}${showArtist ? `<span class="track-row-artist" title="view artist profile">${escapeHtml(track.artist || 'unknown artist')}</span>` : `<span class="track-row-artist album-feat-artist" title="${escapeHtml(albumFeatArtist)}">${escapeHtml(albumFeatArtist)}</span>`}</div>` : ''}
      </div>
      ${tableColsHtml}
      <div class="track-row-actions">
        <button class="btn-icon-pill btn-row-fav btn-fav btn-fav-track" title="Favorite">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="${isFav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"></path></svg>
        </button>
        <button class="btn-icon-pill btn-row-add-playlist" title="Add to playlist">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
        </button>
        ${(context === 'local' || track.platform === 'local') ? `
        <button type="button" class="btn-icon-pill btn-row-remove-local btn-remove-local delete-btn" title="Remove from library">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
        </button>` : ''}
        <button type="button" class="btn-icon-pill btn-row-more" title="More options" aria-label="More options">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"></circle><circle cx="12" cy="12" r="2"></circle><circle cx="12" cy="19" r="2"></circle></svg>
        </button>
        ${context === 'queue' ? `
        <button class="btn-icon-pill btn-remove-from-queue delete-btn" title="Remove from queue">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>` : ''}
      </div>
      <span class="track-row-duration">${Number(track.duration) > 0 ? formatDuration(track.duration) : ''}</span>
      `;

        const thumbImg = row.querySelector('img.track-row-thumb');
        if (thumbImg) {
          const markThumbLoaded = () => {
            thumbImg.classList.add('is-loaded');
            if (thumbImg.parentElement) thumbImg.parentElement.classList.add('has-thumb-loaded');
            if (rowThumb) rememberLoadedCoverUrl(rowThumb);
          };
          if (thumbImg.complete && thumbImg.naturalWidth > 0) {
            markThumbLoaded();
          } else {
            thumbImg.addEventListener('load', markThumbLoaded, { once: true });
          }
          if (thumbImg.hasAttribute('data-src')) {
            const obs = ensureTrackCoverObserver();
            if (obs) {
              obs.observe(thumbImg);
            } else {
              loadTrackCoverImg(thumbImg);
            }
          }
        }

        const artistEl = row.querySelector('.track-row-artist');
        if (artistEl) renderClickableArtists(artistEl, isAlbum ? albumFeatArtist : track.artist, track);
        if (typeof updateTextFade === 'function') {
          if (artistEl) updateTextFade(artistEl);
          const rowTitleEl = row.querySelector('.track-row-title');
          if (rowTitleEl) updateTextFade(rowTitleEl);
          const rowTitleTextEl = row.querySelector('.track-title-text');
          if (rowTitleTextEl) updateTextFade(rowTitleTextEl);
        }

        let prefetchTimer = null;
        row.addEventListener('mouseenter', () => {
          if (track.url && track.platform !== 'local') {
            prefetchTimer = setTimeout(() => {
              fetch(`http://127.0.0.1:${state.serverPort}/api/prefetch?url=${encodeURIComponent(track.url)}&id=${encodeURIComponent(track.id)}&platform=${track.platform || state.platform}`).catch(() => {});
            }, 120);
          }
        });
        row.addEventListener('mouseleave', () => {
          if (prefetchTimer) {
            clearTimeout(prefetchTimer);
            prefetchTimer = null;
          }
        });

        row.addEventListener('click', (e) => {
          if (window._mobileSuppressNextTrackClickUntil && Date.now() < window._mobileSuppressNextTrackClickUntil) {
            e.preventDefault();
            e.stopPropagation();
            return;
          }
          const artistLinkPart = e.target.closest('.artist-link-part');
          if (e.target.closest('.track-row-actions') || (artistLinkPart && !artistLinkPart.classList.contains('is-same-artist'))) return;
          const isMobileSelectionActive = Boolean(
            (typeof window.isMobile === 'function' && window.isMobile()) &&
            ((state.selectedTracks && state.selectedTracks.size > 0) || (document.body && document.body.classList.contains('track-selection-mode')))
          );
          if (!isMobileSelectionActive && e.target.classList.contains('track-row-artist')) {
            if (track.platform === 'local' || String(track.id || '').startsWith('local_')) return;
            if (typeof window.isSameAsActiveArtistView !== 'function' || !window.isSameAsActiveArtistView(track.artist)) {
              e.stopPropagation();
              openArtistProfile(track.artist, track);
              return;
            }
          }
          if (isMobileSelectionActive || e.shiftKey || e.ctrlKey || e.metaKey || e.target.closest('.tg-select-check')) {
            e.preventDefault();
            e.stopPropagation();
            if (!state.selectedTracks) state.selectedTracks = new Map();
            const listData = (container && Array.isArray(container._virtualTracks)) ? container._virtualTracks : tracks;
            if (e.shiftKey && typeof state.lastClickedTrackIndex === 'number' && state.lastClickedTrackContainer === container && Array.isArray(listData)) {
              const [start, end] = state.lastClickedTrackIndex < idx ? [state.lastClickedTrackIndex, idx] : [idx, state.lastClickedTrackIndex];
              for (let i = start; i <= end; i++) {
                const tItem = listData[i];
                if (tItem) state.selectedTracks.set(getTrackSelectionKey(tItem), tItem);
              }
              if (container) {
                container.querySelectorAll('.track-row').forEach(r => {
                  if (r._trackData && state.selectedTracks.has(getTrackSelectionKey(r._trackData))) {
                    r.classList.add('track-selected');
                  }
                });
              }
            } else {
              const key = getTrackSelectionKey(track);
              if (state.selectedTracks.has(key)) {
                state.selectedTracks.delete(key);
                row.classList.remove('track-selected');
              } else {
                state.selectedTracks.set(key, track);
                row.classList.add('track-selected');
              }
            }
            state.lastClickedTrackRow = row;
            state.lastClickedTrackIndex = idx;
            state.lastClickedTrackContainer = container;
            updateBulkSelectBar();
            return;
          }
          state.lastClickedTrackRow = row;
          state.lastClickedTrackIndex = idx;
          state.lastClickedTrackContainer = container;
          if (typeof currentCanonicalId === 'function') {
            currentCanonicalId(track, idx);
            row.blur();
            return;
          }
          if (context === 'search') {
            state.isRadioQueue = false;
            state.queue = [...tracks];
            recordSearchTrack(track);
            setExact(track);
            playTrack(track, tracks, idx, 'search');
            row.blur();
            return;
          }
          setExact(null);
          let clickIndex = idx;
          let currentList = tracks;
          if (context === 'favorites') {
            currentList = tracks || sortTracksFor('favorites', state.favorites);
            clickIndex = (currentList && currentList[idx] && isSameTrack(currentList[idx], track)) ? idx : currentList.findIndex(t => isSameTrack(t, track));
          } else if (context === 'playlist') {
            if (!currentList) {
              const pl = state.playlists.find(p => p.id === state.currentPlaylistId);
              if (pl && pl.tracks) currentList = sortTracksFor('playlist', pl.tracks, pl.id);
            }
            clickIndex = (currentList && currentList[idx] && isSameTrack(currentList[idx], track)) ? idx : (currentList ? currentList.findIndex(t => isSameTrack(t, track)) : idx);
          } else if (context === 'artist') {
            const artistTracks = (state.currentArtistData && state.currentArtistData.tracks) || tracks;
            if (artistTracks) {
              currentList = artistTracks;
              clickIndex = (artistTracks[idx] && isSameTrack(artistTracks[idx], track)) ? idx : artistTracks.findIndex(t => isSameTrack(t, track));
            }
          } else if (context === 'queue') {
            state.queueIndex = idx;
            if (typeof recordPlayedIndex === 'function') recordPlayedIndex(idx);
            playTrack(state.queue[idx], state.queue, idx, 'queue');
            row.blur();
            return;
          }
          playTrack(track, currentList, clickIndex >= 0 ? clickIndex : idx, context);
          row.blur();
        });

        const btnShare = row.querySelector('.btn-row-share');
        if (btnShare) {
          btnShare.addEventListener('click', (e) => {
            e.stopPropagation();
            executeCopyShareLink(track);
          });
        }

        const btnFav = row.querySelector('.btn-row-fav');
        if (btnFav) {
          btnFav.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleFavoriteTrack(track, row);
            const isFavNow = typeof isTrackFavorited === 'function' ? isTrackFavorited(track) : state.favorites.some(f => isSameTrack(f, track));
            const svg = btnFav.querySelector('svg');
            if (svg) svg.setAttribute('fill', isFavNow ? 'currentColor' : 'none');
          });
        }

        const btnArt = row.querySelector('.btn-row-art');
        if (btnArt) {
          btnArt.addEventListener('click', (e) => {
            e.stopPropagation();
            openTrackArtModal(track, btnArt);
          });
        }

        const btnMore = row.querySelector('.btn-row-more');
        if (btnMore) {
          btnMore.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const currentIndex = typeof row.dataset.trackIndex !== 'undefined' ? parseInt(row.dataset.trackIndex, 10) : idx;
            openTrackContextMenu(e, track, { row, index: Number.isNaN(currentIndex) ? idx : currentIndex });
          });
        }

        const btnAddPl = row.querySelector('.btn-row-add-playlist');
        if (btnAddPl) {
          btnAddPl.title = typeof t === 'function' ? t('Add to playlist') : 'Add to playlist';
          btnAddPl.addEventListener('click', (e) => {
            e.stopPropagation();
            openAddToPlaylistModal(track);
          });
        }

        const btnRemPl = row.querySelector('.btn-row-remove-playlist');
        if (btnRemPl) {
          btnRemPl.addEventListener('click', (e) => {
            e.stopPropagation();
            const currentIndex = typeof row.dataset.trackIndex !== 'undefined' ? parseInt(row.dataset.trackIndex, 10) : idx;
            removeTrackFromCurrentPlaylist(track.id, row, Number.isNaN(currentIndex) ? -1 : currentIndex, track);
          });
        }

        const btnRemLocal = row.querySelector('.btn-row-remove-local, .btn-remove-local');
        if (btnRemLocal) {
          btnRemLocal.addEventListener('click', (e) => {
            e.stopPropagation();
            removeTracksFromLocalLibrary([track]);
          });
        }

        const btnRemQueue = row.querySelector('.btn-remove-from-queue');
        if (btnRemQueue) {
          btnRemQueue.addEventListener('click', (e) => {
            e.stopPropagation();
            const targetIdx = typeof row.dataset.trackIndex !== 'undefined' ? parseInt(row.dataset.trackIndex, 10) : idx;
            removeTrackFromQueue(Number.isNaN(targetIdx) ? idx : targetIdx, row);
          });
        }

        bindTrackHoverTip(row, track);
        row.addEventListener('contextmenu', (e) => {
          const currentIndex = typeof row.dataset.trackIndex !== 'undefined' ? parseInt(row.dataset.trackIndex, 10) : idx;
          openTrackContextMenu(e, track, { row, index: Number.isNaN(currentIndex) ? idx : currentIndex });
        });

        if (context === 'favorites' && !playsStr && track.title && track.artist && !(typeof window.isMobile === 'function' && window.isMobile())) {
          requestTrackPlayCount(track, (count) => {
            if (count > 0) {
              const playsEl = row.querySelector('.track-row-col-plays');
              if (playsEl) playsEl.textContent = Number(count).toLocaleString('en-US');
            }
          });
        }

      return row;
  }

  var _activePlayingRows = new Set();

  function buildTrackListRenderSig(container, tracks, context) {
    if (!Array.isArray(tracks)) return `${context}::empty`;
    const plScope = context === 'playlist' ? String(state.currentPlaylistId || '') : '';
    const albScope = (context === 'album' && state.currentAlbum) ? String(state.currentAlbum.id || state.currentAlbum.title || '') : '';
    const compactFlag = (document.body && document.body.classList.contains('track-rows-compact')) ? '1' : '0';
    const checkPins = (context === 'favorites' || context === 'playlist') && typeof isTrackPinned === 'function';
    let sig = `${context}|${plScope}|${albScope}|${compactFlag}|${tracks.length}`;
    for (let i = 0; i < tracks.length; i++) {
      const tr = tracks[i];
      if (!tr) {
        sig += '|null';
        continue;
      }
      const cid = getTrackCanonicalId(tr);
      const pin = checkPins && isTrackPinned(tr) ? '1' : '0';
      const unav = (context === 'playlist' && (tr.isUnavailable || tr._gaveUp)) ? '1' : '0';
      sig += `|${cid}:${tr.title || ''}:${tr.artist || ''}:${pin}${unav}`;
    }
    return sig;
  }
  window.computeTrackListRenderSig = buildTrackListRenderSig;

  function renderTracks(container, tracks, context = 'search') {
    if (!container) return;
    const renderSig = buildTrackListRenderSig(container, tracks, context);
    if (
      Array.isArray(tracks) &&
      tracks.length > 0 &&
      !container._chunkRenderPending &&
      container._renderedTrackListSig === renderSig &&
      container.querySelector(':scope > .track-row')
    ) {
      container._virtualTracks = tracks;
      const existingRows = container.querySelectorAll(':scope > .track-row');
      if (existingRows.length === tracks.length) {
        for (let i = 0; i < existingRows.length; i++) {
          existingRows[i]._trackData = tracks[i];
        }
      }
      highlightPlayingRow();
      return;
    }

    container._chunkRenderToken = (container._chunkRenderToken || 0) + 1;
    const chunkToken = container._chunkRenderToken;
    if (container._chunkRaf) {
      cancelAnimationFrame(container._chunkRaf);
      container._chunkRaf = 0;
    }
    container._chunkRenderPending = false;
    container._renderedTrackListSig = '';

    container._virtualTracks = tracks;
    container._lastStartIndex = -1;
    container._lastEndIndex = -1;
    container._measuredStride = 0;
    if (container._pendingMeasureRaf) {
      cancelAnimationFrame(container._pendingMeasureRaf);
      container._pendingMeasureRaf = 0;
    }
    container.style.removeProperty('padding-top');
    container.style.removeProperty('padding-bottom');

    const scrollParent = document.querySelector('.main-content');
    if (container._vScrollHandler && scrollParent) {
      scrollParent.removeEventListener('scroll', container._vScrollHandler);
      container._vScrollHandler = null;
    }
    if (container._vScrollEndHandler && scrollParent) {
      scrollParent.removeEventListener('scrollend', container._vScrollEndHandler);
      container._vScrollEndHandler = null;
    }
    if (container._vSettleTimer) {
      clearTimeout(container._vSettleTimer);
      container._vSettleTimer = 0;
    }

    if (scrollParent) bindCoverScrollSettle(scrollParent);
    const parentView = container.closest('.content-view');
    if (parentView && parentView !== scrollParent) bindCoverScrollSettle(parentView);

    unobserveContainerCovers(container);
    container.innerHTML = '';
    container.style.removeProperty('padding-top');
    container.style.removeProperty('padding-bottom');

    if (!tracks || tracks.length === 0) {
      const emptyMessages = {
        search: 'No matching tracks. Try a different search',
        favorites: 'No favourites yet. Use the heart on a track to save it',
        playlist: 'This playlist is empty',
        local: 'Your library is empty. Add some music to get started'
      };
      container.innerHTML = `<div class="empty-hint">${emptyMessages[context] || 'No tracks to show'}</div>`;
      container._renderedTrackListSig = renderSig;
      return;
    }

    const isMobRender = typeof window.isMobile === 'function' && window.isMobile();
    const VIRTUAL_THRESHOLD = isMobRender ? 180 : 60;
    if (tracks.length <= VIRTUAL_THRESHOLD || !scrollParent || context === 'search') {
      const currentCanonicalId = state.currentTrack ? getTrackCanonicalId(state.currentTrack) : '';
      const isNavSliding = Boolean(window.__mobileNavTransitionActive && typeof window.__deferAfterMobileNav === 'function');
      const chunkThreshold = isNavSliding ? 10 : 20;
      const useChunking = tracks.length > chunkThreshold;
      const initialCount = useChunking ? (isNavSliding ? 10 : 16) : tracks.length;
      const fragment = document.createDocumentFragment();
      for (let idx = 0; idx < initialCount; idx++) {
        const row = createTrackRow(tracks[idx], idx, currentCanonicalId, context, tracks, container);
        row.style.setProperty('--row-idx', String(Math.min(idx, 20)));
        fragment.appendChild(row);
      }
      container.appendChild(fragment);
      if (isNavSliding) {
        window.__deferAfterMobileNav(() => {
          if (container._chunkRenderToken !== chunkToken || !container.isConnected) return;
          highlightPlayingRow();
          if (typeof refreshOverflowFades === 'function') refreshOverflowFades(container);
        });
      } else {
        highlightPlayingRow();
        if (typeof refreshOverflowFades === 'function') refreshOverflowFades(container);
      }

      if (!useChunking) {
        container._renderedTrackListSig = renderSig;
        if (isNavSliding) {
          window.__deferAfterMobileNav(() => {
            if (container._chunkRenderToken === chunkToken && container.isConnected) {
              flushVisibleTrackCovers(container);
            }
          });
        } else {
          requestAnimationFrame(() => flushVisibleTrackCovers(container));
        }
        return;
      }

      container._chunkRenderPending = true;
      let nextIdx = initialCount;
      const CHUNK_SIZE = 20;

      const appendChunk = () => {
        container._chunkRaf = 0;
        if (container._chunkRenderToken !== chunkToken || !container.isConnected) {
          container._chunkRenderPending = false;
          return;
        }
        if (window.__mobileNavTransitionActive && typeof window.__deferAfterMobileNav === 'function') {
          scheduleNextChunk();
          return;
        }
        const liveCanonicalId = state.currentTrack ? getTrackCanonicalId(state.currentTrack) : '';
        const end = Math.min(tracks.length, nextIdx + CHUNK_SIZE);
        const chunkFrag = document.createDocumentFragment();
        const mountedRows = [];
        for (let idx = nextIdx; idx < end; idx++) {
          const row = createTrackRow(tracks[idx], idx, liveCanonicalId, context, tracks, container);
          row.classList.add('no-enter-anim');
          mountedRows.push(row);
          chunkFrag.appendChild(row);
        }
        container.appendChild(chunkFrag);
        nextIdx = end;
        if (typeof refreshOverflowFades === 'function') {
          for (let i = 0; i < mountedRows.length; i++) {
            refreshOverflowFades(mountedRows[i]);
          }
        }
        if (nextIdx < tracks.length) {
          scheduleNextChunk();
        } else {
          container._chunkRenderPending = false;
          container._renderedTrackListSig = renderSig;
          highlightPlayingRow();
          flushVisibleTrackCovers(container);
        }
      };

      function scheduleNextChunk() {
        if (container._chunkRenderToken !== chunkToken) return;
        if (window.__mobileNavTransitionActive && typeof window.__deferAfterMobileNav === 'function') {
          window.__deferAfterMobileNav(() => {
            if (container._chunkRenderToken === chunkToken && !container._chunkRaf) {
              container._chunkRaf = requestAnimationFrame(appendChunk);
            }
          });
        } else if (!container._chunkRaf) {
          container._chunkRaf = requestAnimationFrame(appendChunk);
        }
      }

      scheduleNextChunk();
      requestAnimationFrame(() => flushVisibleTrackCovers(container));
      return;
    }

    const getRowStride = () => {
      if (container._rowStride && container._rowStride > 24) return container._rowStride;
      const isCompact = document.body.classList.contains('track-rows-compact');
      const baseH = isCompact ? 46 : (parseInt(localStorage.getItem('riff_track_row_height') || '64', 10) || 64);
      return baseH + 4;
    };

    const renderVirtualSlice = (isScrollUpdate = false) => {
      if (container._isDraggingReorder) return;
      const list = container._virtualTracks;
      if (!Array.isArray(list) || list.length === 0) return;
      const isVisible = container.offsetParent !== null;
      if (isScrollUpdate && !isVisible) return;

      const total = list.length;
      let stride = container._measuredStride || getRowStride();
      let forcePadRefresh = false;
      if (isVisible && !container._measuredStride) {
        const existingRows = container.querySelectorAll(':scope > .track-row');
        if (existingRows.length >= 2) {
          const measured = existingRows[1].offsetTop - existingRows[0].offsetTop;
          if (measured > 24 && measured < 160) {
            container._measuredStride = measured;
            if (Math.abs(measured - stride) >= 1) {
              stride = measured;
              forcePadRefresh = true;
            }
          }
        }
      }

      const isSurfaceList = (container.id === 'playlist-tracks-list' || container.id === 'favorites-tracks-list' || container.id === 'local-tracks-list' || container.id === 'album-tracks-list');
      const basePadTop = isSurfaceList ? 2 : 0;
      const basePadBottom = isSurfaceList ? 6 : 0;
      const cRect = isVisible ? container.getBoundingClientRect() : null;
      const pRect = isVisible && scrollParent ? scrollParent.getBoundingClientRect() : null;
      const scale = (isVisible && scrollParent && scrollParent.offsetHeight > 0 && pRect && pRect.height > 0)
        ? (pRect.height / scrollParent.offsetHeight)
        : (parseFloat(document.documentElement.style.getPropertyValue('--app-scale')) || 1);
      const relTop = (isVisible && cRect && pRect) ? Math.max(0, (pRect.top - cRect.top) / (scale || 1) - basePadTop) : 0;
      const viewportH = (scrollParent && scrollParent.clientHeight) || window.innerHeight || 800;
      const overscan = 10;
      const visibleCount = Math.ceil(viewportH / stride) + overscan * 2;
      const rawStart = Math.max(0, Math.floor(relTop / stride) - overscan);
      const snappedStart = Math.max(0, Math.min(Math.floor(rawStart / 4) * 4, Math.max(0, total - visibleCount)));
      const endIndex = Math.min(total, snappedStart + visibleCount);

      if (!isVisible && !container._pendingMeasureRaf) {
        container._pendingMeasureRaf = requestAnimationFrame(() => {
          container._pendingMeasureRaf = 0;
          if (container.offsetParent !== null && !container._measuredStride) {
            const rows = container.querySelectorAll(':scope > .track-row');
            if (rows.length >= 2) {
              const measured = rows[1].offsetTop - rows[0].offsetTop;
              if (measured > 24 && measured < 160) {
                container._measuredStride = measured;
                if (Math.abs(measured - stride) >= 1 && container._lastStartIndex >= 0 && container._lastEndIndex >= container._lastStartIndex) {
                  container.style.setProperty('padding-top', (basePadTop + container._lastStartIndex * measured) + 'px', 'important');
                  container.style.setProperty('padding-bottom', (basePadBottom + Math.max(0, total - container._lastEndIndex) * measured) + 'px', 'important');
                }
              }
            }
          }
        });
      }

      if (!forcePadRefresh && snappedStart === container._lastStartIndex && endIndex === container._lastEndIndex) return;
      container.style.setProperty('padding-top', (basePadTop + snappedStart * stride) + 'px', 'important');
      container.style.setProperty('padding-bottom', (basePadBottom + Math.max(0, total - endIndex) * stride) + 'px', 'important');
      if (snappedStart === container._lastStartIndex && endIndex === container._lastEndIndex) return;
      const prevStart = container._lastStartIndex;
      const prevEnd = container._lastEndIndex;
      const canReuse = isScrollUpdate && container._lastVirtualListRef === list &&
        typeof prevStart === 'number' && prevStart >= 0 && typeof prevEnd === 'number' && prevEnd > prevStart &&
        Math.max(snappedStart, prevStart) < Math.min(endIndex, prevEnd);
      container._lastStartIndex = snappedStart;
      container._lastEndIndex = endIndex;
      container._lastVirtualListRef = list;

      const currentCanonicalId = state.currentTrack ? getTrackCanonicalId(state.currentTrack) : '';
      const buildRow = (idx) => {
        const row = createTrackRow(list[idx], idx, currentCanonicalId, context, list, container);
        if (isScrollUpdate) {
          row.classList.add('no-enter-anim');
          row.style.setProperty('animation', 'none', 'important');
          row.style.setProperty('opacity', '1', 'important');
          row.style.setProperty('transform', 'none', 'important');
          row.style.setProperty('translate', 'none', 'important');
        } else {
          row.style.setProperty('--row-idx', String(Math.min(idx - snappedStart, 16)));
        }
        return row;
      };

      if (canReuse) {
        const existing = Array.from(container.children);
        const toRemove = [];
        let minKept = Infinity;
        let maxKept = -1;
        let keptCount = 0;
        let valid = true;
        for (let i = 0; i < existing.length; i++) {
          const node = existing[i];
          if (!node.classList || !node.classList.contains('track-row')) {
            valid = false;
            break;
          }
          const rIdx = parseInt(node.dataset.trackIndex, 10);
          if (!Number.isFinite(rIdx)) {
            valid = false;
            break;
          }
          if (rIdx < snappedStart || rIdx >= endIndex) {
            toRemove.push(node);
          } else {
            if (rIdx < minKept) minKept = rIdx;
            if (rIdx > maxKept) maxKept = rIdx;
            keptCount++;
          }
        }
        if (valid && keptCount > 0 && keptCount === (maxKept - minKept + 1)) {
          for (let i = 0; i < toRemove.length; i++) toRemove[i].remove();
          const addedRows = [];
          if (snappedStart < minKept) {
            const leadFrag = document.createDocumentFragment();
            for (let idx = snappedStart; idx < minKept; idx++) {
              const row = buildRow(idx);
              addedRows.push(row);
              leadFrag.appendChild(row);
            }
            container.insertBefore(leadFrag, container.firstChild);
          }
          if (maxKept + 1 < endIndex) {
            const tailFrag = document.createDocumentFragment();
            for (let idx = maxKept + 1; idx < endIndex; idx++) {
              const row = buildRow(idx);
              addedRows.push(row);
              tailFrag.appendChild(row);
            }
            container.appendChild(tailFrag);
          }
          if (!container._rowStride) {
            const rows = container.querySelectorAll('.track-row');
            if (rows.length >= 2) {
              const measured = rows[1].offsetTop - rows[0].offsetTop;
              if (measured > 24 && measured < 150) container._rowStride = measured;
            }
          }
          if (addedRows.length > 0 && typeof refreshOverflowFades === 'function') {
            for (let i = 0; i < addedRows.length; i++) refreshOverflowFades(addedRows[i]);
          }
          return;
        }
      }

      const frag = document.createDocumentFragment();
      for (let idx = snappedStart; idx < endIndex; idx++) {
        frag.appendChild(buildRow(idx));
      }
      unobserveContainerCovers(container);
      container.innerHTML = '';
      container.appendChild(frag);

      if (!container._rowStride) {
        const rows = container.querySelectorAll('.track-row');
        if (rows.length >= 2) {
          const measured = rows[1].offsetTop - rows[0].offsetTop;
          if (measured > 24 && measured < 150) container._rowStride = measured;
        }
      }
      highlightPlayingRow();
      if (typeof refreshOverflowFades === 'function') refreshOverflowFades(container);
    };

    renderVirtualSlice(false);
    requestAnimationFrame(() => flushVisibleTrackCovers(container));

    let scrollRaf = 0;
    const runSettlePass = () => {
      if (!container.isConnected) return;
      renderVirtualSlice(true);
      flushVisibleTrackCovers(container);
    };
    const onScroll = () => {
      if (container._vSettleTimer) clearTimeout(container._vSettleTimer);
      container._vSettleTimer = setTimeout(() => {
        container._vSettleTimer = 0;
        runSettlePass();
      }, 120);
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        if (!container.isConnected) {
          scrollParent.removeEventListener('scroll', onScroll);
          if (container._vScrollEndHandler) {
            scrollParent.removeEventListener('scrollend', container._vScrollEndHandler);
            container._vScrollEndHandler = null;
          }
          return;
        }
        renderVirtualSlice(true);
      });
    };
    const onScrollEnd = () => {
      if (container._vSettleTimer) {
        clearTimeout(container._vSettleTimer);
        container._vSettleTimer = 0;
      }
      runSettlePass();
    };
    container._vScrollHandler = onScroll;
    container._vScrollEndHandler = onScrollEnd;
    scrollParent.addEventListener('scroll', onScroll, { passive: true });
    scrollParent.addEventListener('scrollend', onScrollEnd, { passive: true });
  }

  function highlightPlayingRow() {
    const currentCanonicalId = state.currentTrack ? getTrackCanonicalId(state.currentTrack) : '';
    const targetIdxStr = String(state.currentTrackIndexInContext);

    if (_activePlayingRows.size > 0) {
      _activePlayingRows.forEach((r) => {
        if (!r || !r.isConnected) {
          _activePlayingRows.delete(r);
          return;
        }
        const stillMatches = Boolean(
          currentCanonicalId &&
          r.dataset.canonicalId === currentCanonicalId &&
          (state.currentTrackIndexInContext < 0 || r.dataset.trackIndex === targetIdxStr)
        );
        if (!stillMatches) {
          r.classList.remove('playing');
          _activePlayingRows.delete(r);
        }
      });
    } else {
      const stale = document.querySelectorAll('.track-row.playing');
      for (let i = 0; i < stale.length; i++) {
        const r = stale[i];
        if (!currentCanonicalId || r.dataset.canonicalId !== currentCanonicalId) {
          r.classList.remove('playing');
        } else {
          _activePlayingRows.add(r);
        }
      }
    }

    if (!currentCanonicalId) return;

    const clickedRow = state.lastClickedTrackRow;
    if (
      clickedRow &&
      clickedRow.isConnected &&
      clickedRow.dataset.canonicalId === currentCanonicalId &&
      (state.currentTrackIndexInContext < 0 || clickedRow.dataset.trackIndex === targetIdxStr)
    ) {
      if (!clickedRow.classList.contains('playing')) clickedRow.classList.add('playing');
      _activePlayingRows.add(clickedRow);
      return;
    }

    const clickedContainer = state.lastClickedTrackContainer;
    if (clickedContainer && clickedContainer.isConnected && state.currentTrackIndexInContext >= 0) {
      const candidate = clickedContainer.children[state.currentTrackIndexInContext];
      if (candidate && candidate.classList && candidate.classList.contains('track-row') && candidate.dataset.canonicalId === currentCanonicalId) {
        if (!candidate.classList.contains('playing')) candidate.classList.add('playing');
        _activePlayingRows.add(candidate);
        return;
      }
    }

    try {
      const scope = document.querySelector('.content-view.active') || document;
      const matches = scope.querySelectorAll(`.track-row[data-canonical-id="${CSS.escape(currentCanonicalId)}"]`);
      if (matches.length === 1) {
        matches[0].classList.add('playing');
        _activePlayingRows.add(matches[0]);
      } else if (matches.length > 1) {
        let exact = null;
        for (let i = 0; i < matches.length; i++) {
          if (matches[i].dataset.trackIndex === targetIdxStr) {
            exact = matches[i];
            break;
          }
        }
        const chosen = exact || matches[0];
        chosen.classList.add('playing');
        _activePlayingRows.add(chosen);
      }
    } catch (_) {}
  }

  var artistBioCache = new Map();

  function restoreDiscoverHomeState(forceHome = false) {
    const hasSearchQuery = !forceHome && el.searchInput && el.searchInput.value.trim().length > 0;
    const isSearchActive = hasSearchQuery && el.searchResultsContainer && !el.searchResultsContainer.classList.contains('hidden');

    if (isSearchActive) {
      if (el.discoverEmpty) el.discoverEmpty.classList.add('hidden');
      if (el.searchResultsContainer) {
        el.searchResultsContainer.classList.remove('hidden', 'view-hidden');
        el.searchResultsContainer.style.display = '';
      }
      if (typeof syncHomeAmbientVisibility === 'function') syncHomeAmbientVisibility();
      return;
    }

    if (forceHome || !hasSearchQuery) {
      if (el.searchInput) el.searchInput.value = '';
      if (el.searchClearBtn) el.searchClearBtn.classList.add('hidden');
      state.searchQuery = '';
      state.searchHasMore = false;
      const artistCardContainer = document.getElementById('search-artist-card-container');
      if (artistCardContainer) artistCardContainer.innerHTML = '';
      const albumsContainer = document.getElementById('search-albums-container');
      if (albumsContainer) albumsContainer.innerHTML = '';
      const playlistsContainer = document.getElementById('search-playlists-container');
      if (playlistsContainer) playlistsContainer.innerHTML = '';
    }

    if (el.searchResultsContainer) {
      el.searchResultsContainer.classList.add('hidden', 'view-hidden');
      el.searchResultsContainer.style.display = 'none';
    }
    if (el.discoverEmpty) {
      el.discoverEmpty.classList.remove('hidden');
      el.discoverEmpty.style.display = '';
    }
    if (el.discoverHome) {
      el.discoverHome.classList.remove('hidden');
      el.discoverHome.style.display = 'contents';
    }

    const isMobHome = (typeof window.isMobile === 'function' && window.isMobile()) || window.innerWidth <= 768 || Boolean(window.Capacitor) || !window.electronAPI;
    const isSpotify = isMobHome || (localStorage.getItem('riff_home_layout') || 'spotify') === 'spotify';
    document.body.classList.toggle('home-spotify', isSpotify);
    const spHome = document.getElementById('sp-home');
    const homeHero = document.getElementById('home-hero');

    if (isSpotify) {
      if (homeHero) homeHero.style.display = 'none';
      if (spHome) {
        spHome.classList.remove('hidden');
        spHome.style.display = '';
      }
      if (typeof renderSpotifyHome === 'function') renderSpotifyHome();
    } else {
      if (spHome) spHome.style.display = 'none';
      if (homeHero) {
        homeHero.classList.remove('hidden');
        homeHero.style.display = '';
      }
      if (typeof initHomeHero === 'function') initHomeHero();
    }
    if (typeof syncHomeAmbientVisibility === 'function') syncHomeAmbientVisibility();
  }

  var settingsCloseTimer = null;
  function openSettingsModal(cat) {
    if (!el.viewSettings) return;
    if (typeof resetSettingsSearch === 'function') resetSettingsSearch();
    if (settingsCloseTimer) { clearTimeout(settingsCloseTimer); settingsCloseTimer = null; }
    if (typeof syncLocalAccountUI === 'function') syncLocalAccountUI();
    const savedCat = cat || localStorage.getItem('riff_settings_cat');
    el.viewSettings.classList.add('active', 'modal-open');
    el.viewSettings._activeCat = null;
    showSettingsCategory((savedCat === 'overview' || !savedCat) ? 'interface' : savedCat);
    setTimeout(() => {
      if (typeof syncAllThemeToggleIndicators === 'function') syncAllThemeToggleIndicators();
      updateOfflineStorageUI();
      updateMusicFolderUI();
      updateDownloadFolderUI();
      updateDownloadCaptionPath();
      if (typeof updateOfflineStorageUI === 'function') updateOfflineStorageUI();
      if (typeof refreshAppleStorageBar === 'function') refreshAppleStorageBar();
      checkToolsStatus(false);
    }, 60);
  }
  function closeSettingsModal() {
    if (typeof resetSettingsSearch === 'function') resetSettingsSearch();
    if (typeof updateAboutSupportLottieState === 'function') updateAboutSupportLottieState(false);
    const btnSbSettings = document.getElementById('btn-sb-settings');
    if (btnSbSettings) btnSbSettings.classList.remove('active');
    if (!el.viewSettings || !el.viewSettings.classList.contains('active')) return;
    el.viewSettings._activeCat = null;
    el.viewSettings.classList.remove('modal-open');
    if (settingsCloseTimer) clearTimeout(settingsCloseTimer);
    settingsCloseTimer = setTimeout(() => {
      settingsCloseTimer = null;
      if (el.viewSettings && !el.viewSettings.classList.contains('modal-open')) {
        el.viewSettings.classList.remove('active');
        const anyActive = document.querySelector('.content-view.active');
        if (!anyActive) {
          const prev = (state && state.previousView && state.previousView !== 'settings') ? state.previousView : 'discover';
          if (typeof switchView === 'function') {
            switchView(prev);
          } else if (typeof goHome === 'function') {
            goHome();
          } else {
            const disc = document.getElementById('view-discover');
            if (disc) disc.classList.add('active');
          }
        }
      }
    }, 200);
  }
  window.openSettingsModal = openSettingsModal;
  window.closeSettingsModal = closeSettingsModal;

  var pageNavHistory = {
    stack: [{ view: 'discover' }],
    index: 0,
    isNavigating: false,
    push(entry) {
      if (this.isNavigating || !entry || !entry.view || entry.view === 'settings') return;
      const cur = this.stack[this.index];
      if (cur && cur.view === entry.view) {
        if (entry.view === 'playlist-detail' && cur.id === entry.id) return;
        if (entry.view === 'album' && cur.album && entry.album && (cur.album.id === entry.album.id || cur.album === entry.album)) return;
        if (entry.view === 'artist' && cur.artist === entry.artist) return;
        if (entry.view !== 'playlist-detail' && entry.view !== 'album' && entry.view !== 'artist') return;
      }
      this.stack = this.stack.slice(0, this.index + 1);
      this.stack.push(entry);
      if (this.stack.length > 50) {
        this.stack.shift();
      }
      this.index = this.stack.length - 1;
      this.updateButtons();
    },
    back() {
      if (this.index > 0) {
        this.index--;
        this.go(this.stack[this.index]);
      }
    },
    forward() {
      if (this.index < this.stack.length - 1) {
        this.index++;
        this.go(this.stack[this.index]);
      }
    },
    go(entry) {
      if (!entry || !entry.view) return;
      this.isNavigating = true;
      try {
        if (entry.view === 'playlist-detail' && entry.id) {
          openPlaylistDetail(entry.id);
        } else if (entry.view === 'album' && entry.album) {
          openAlbum(entry.album);
        } else if (entry.view === 'artist' && entry.artist) {
          openArtistProfile(entry.artist);
        } else if (entry.view && entry.view !== 'settings') {
          switchView(entry.view);
        }
      } catch (err) {
        console.warn('pageNavHistory navigation error:', err);
      } finally {
        this.isNavigating = false;
        this.updateButtons();
      }
    },
    updateButtons() {
      const btnBack = document.getElementById('btn-nav-back');
      const btnForward = document.getElementById('btn-nav-forward');
      const canGoBack = this.index > 0;
      const canGoForward = this.index < this.stack.length - 1;
      if (btnBack) {
        btnBack.disabled = !canGoBack;
        btnBack.classList.toggle('disabled', !canGoBack);
      }
      if (btnForward) {
        btnForward.disabled = !canGoForward;
        btnForward.classList.toggle('disabled', !canGoForward);
      }
    }
  };
  window.pageNavHistory = pageNavHistory;

  var switchViewRafId = 0;
  var switchViewSecondaryRafId = 0;
  var switchViewToken = 0;

  function getSwitchViewRenderSig(viewName) {
    if (viewName === 'favorites') {
      const list = state.favorites || [];
      const q = el.favoritesSearchInput ? el.favoritesSearchInput.value.trim() : '';
      const sort = el.favoritesSort ? el.favoritesSort.value : '';
      let sig = `${list.length}|${q}|${sort}|${localStorage.getItem('riff_user_nickname') || ''}`;
      for (let i = 0; i < list.length; i++) {
        const tr = list[i];
        sig += `|${tr && (tr.id || '')}:${tr && (tr.title || '')}:${tr && (tr.artist || '')}`;
      }
      return sig;
    }
    if (viewName === 'history') {
      const list = state.history || [];
      let sig = String(list.length);
      for (let i = 0; i < list.length; i++) {
        const tr = list[i];
        sig += `|${tr && (tr.id || '')}:${tr && (tr.title || '')}:${tr && (tr.artist || '')}`;
      }
      return sig;
    }
    if (viewName === 'queue') {
      const list = state.queue || [];
      let sig = `${list.length}|${state.queueIndex}`;
      for (let i = 0; i < list.length; i++) {
        const tr = list[i];
        sig += `|${tr && (tr.id || '')}:${tr && (tr.title || '')}`;
      }
      return sig;
    }
    return '';
  }

  function switchView(viewName) {
    if (typeof resetSettingsSearch === 'function') resetSettingsSearch();
    const btnSbSettings = document.getElementById('btn-sb-settings');
    if (btnSbSettings) btnSbSettings.classList.toggle('active', viewName === 'settings');
    if (viewName === 'settings') {
      openSettingsModal();
      return;
    }
    if (el.viewSettings && el.viewSettings.classList.contains('active')) {
      closeSettingsModal();
    }
    if (state.selectedTracks && state.selectedTracks.size > 0) {
      clearTrackSelection();
    }
    const viewMap = {
      discover: el.viewDiscover || document.getElementById('view-discover'),
      favorites: el.viewFavorites || document.getElementById('view-favorites'),
      albums: el.viewAlbums || document.getElementById('view-albums'),
      local: el.viewLocal || document.getElementById('view-local'),
      history: el.viewHistory || document.getElementById('view-history'),
      queue: el.viewQueue || document.getElementById('view-queue'),
      'playlist-detail': el.viewPlaylistDetail || document.getElementById('view-playlist-detail'),
      album: el.viewAlbum || document.getElementById('view-album'),
      artist: el.viewArtist || document.getElementById('view-artist')
    };
    const targetViewEl = viewMap[viewName] || null;
    if (state.currentView === viewName) {
      if (viewName === 'playlist-detail' && state._activePlaylistDetailId !== state.currentPlaylistId) {
        state._activePlaylistDetailId = state.currentPlaylistId;
      } else if (targetViewEl && targetViewEl.classList.contains('active')) {
        if (viewName !== 'artist') return;
      }
    }
    if (viewName === 'playlist-detail') {
      state._activePlaylistDetailId = state.currentPlaylistId;
    }
    if (state.currentView && state.currentView !== viewName) {
      state.previousView = state.currentView;
    }
    state.currentView = viewName;

    const allViews = [viewMap.discover, viewMap.favorites, viewMap.albums, viewMap.local, viewMap.history, viewMap.queue, viewMap['playlist-detail'], viewMap.album, viewMap.artist];
    for (let i = 0; i < allViews.length; i++) {
      const v = allViews[i];
      if (!v) continue;
      if (v === targetViewEl) {
        if (!v.classList.contains('active')) v.classList.add('active');
      } else if (v.classList.contains('active')) {
        v.classList.remove('active');
      }
    }

    const nestedView = viewName === 'playlist-detail' || viewName === 'album' || viewName === 'artist';
    if (!nestedView) {
      const navMap = {
        discover: el.navDiscover,
        favorites: el.navFavorites,
        albums: el.navAlbums,
        local: el.navLocal,
        history: el.navHistory,
        queue: el.navQueue
      };
      const targetNavEl = navMap[viewName] || null;
      const allNavs = [el.navDiscover, el.navFavorites, el.navAlbums, el.navLocal, el.navHistory, el.navQueue, el.navSettings];
      for (let i = 0; i < allNavs.length; i++) {
        const n = allNavs[i];
        if (!n) continue;
        if (n === targetNavEl) {
          if (!n.classList.contains('active')) n.classList.add('active');
        } else if (n.classList.contains('active')) {
          n.classList.remove('active');
        }
      }
    }

    const btnTopSearchHome = document.getElementById('btn-top-search-home');
    if (btnTopSearchHome) btnTopSearchHome.classList.toggle('active', viewName === 'discover');

    if (pageNavHistory && !pageNavHistory.isNavigating && viewName !== 'settings') {
      if (viewName === 'playlist-detail') {
        if (state.currentPlaylistId) {
          pageNavHistory.push({ view: 'playlist-detail', id: state.currentPlaylistId });
        }
      } else if (viewName === 'album') {
        if (state.currentAlbum) {
          pageNavHistory.push({ view: 'album', album: state.currentAlbum });
        }
      } else if (viewName === 'artist') {
        if (state.currentArtist) {
          pageNavHistory.push({ view: 'artist', artist: state.currentArtist });
        }
      } else {
        pageNavHistory.push({ view: viewName });
      }
    }

    if (switchViewRafId) {
      cancelAnimationFrame(switchViewRafId);
      switchViewRafId = 0;
    }
    if (switchViewSecondaryRafId) {
      cancelAnimationFrame(switchViewSecondaryRafId);
      switchViewSecondaryRafId = 0;
    }
    const token = ++switchViewToken;

    if (viewName === 'favorites') {
      const sig = getSwitchViewRenderSig('favorites');
      const populated = Boolean(el.favoritesTracksList && el.favoritesTracksList.childElementCount > 0);
      if (!populated || !el.viewFavorites || el.viewFavorites._lastSwitchSig !== sig) {
        renderFavoritesView();
        if (el.viewFavorites) el.viewFavorites._lastSwitchSig = sig;
      }
    } else if (viewName === 'albums') {
      renderSavedAlbums();
    } else if (viewName === 'local') {
      renderLocalView();
    } else if (viewName === 'history') {
      const sig = getSwitchViewRenderSig('history');
      const listEl = el.viewHistory ? el.viewHistory.querySelector('.tracks-list') : null;
      const populated = Boolean(listEl && listEl.childElementCount > 0);
      if (!populated || !el.viewHistory || el.viewHistory._lastSwitchSig !== sig) {
        renderHistoryView();
        if (el.viewHistory) el.viewHistory._lastSwitchSig = sig;
      }
    } else if (viewName === 'queue') {
      const sig = getSwitchViewRenderSig('queue');
      const listEl = el.viewQueue ? el.viewQueue.querySelector('.tracks-list') : null;
      const populated = Boolean(listEl && listEl.childElementCount > 0);
      if (!populated || !el.viewQueue || el.viewQueue._lastSwitchSig !== sig) {
        renderQueueView();
        if (el.viewQueue) el.viewQueue._lastSwitchSig = sig;
      }
    }

    const runPostSwitchWork = () => {
      if (token !== switchViewToken || state.currentView !== viewName) return;
      if (!window.__mobileNavTransitionActive) {
        if (el.mainContent && el.mainContent.scrollTop !== 0) el.mainContent.scrollTop = 0;
        const scrollParent = document.querySelector('.main-content');
        if (scrollParent && scrollParent !== el.mainContent && scrollParent.scrollTop !== 0) scrollParent.scrollTop = 0;
        if (window.scrollY !== 0) window.scrollTo(0, 0);
      }
      updateNavIndicator(true);

      if (viewName === 'discover') {
        restoreDiscoverHomeState(false);
        if (typeof window.shuffleHomeSections === 'function' && localStorage.getItem('riff_shuffle_home_sections') === '1') {
          window.shuffleHomeSections(true);
        }
      }

      highlightPlayingRow();

      switchViewSecondaryRafId = requestAnimationFrame(() => {
        switchViewSecondaryRafId = 0;
        if (token !== switchViewToken || state.currentView !== viewName) return;
        if (viewName !== 'playlist-detail') {
          document.querySelectorAll('#btn-save-community-playlist, .comm-save-lib-btn').forEach(node => node.remove());
        }
        document.querySelectorAll('[data-tg-nav="1"]').forEach((btn) => {
          const v = btn.dataset.view || btn.dataset.tab || '';
          if (v && v === viewName) navAnimPlay(btn);
        });
        if (btnTopSearchHome && viewName === 'discover') navAnimPlay(btnTopSearchHome);
        refreshNavBadges();
        if (typeof syncHomeAmbientVisibility === 'function') syncHomeAmbientVisibility();
        updateFxVisibility();
        if (typeof renderSidebarLibraryFeed === 'function') renderSidebarLibraryFeed();
        if (typeof updateActiveCoverBg === 'function') {
          updateActiveCoverBg();
        }
      });
    };

    if (typeof window.__deferAfterMobileNav === 'function' && window.__mobileNavTransitionActive) {
      window.__deferAfterMobileNav(runPostSwitchWork);
    } else {
      switchViewRafId = requestAnimationFrame(() => {
        switchViewRafId = 0;
        runPostSwitchWork();
      });
    }
  }

  var cachedSidebarNav = null;
  var cachedSidebarNavItems = null;
  var cachedSettingsNav = null;
  var cachedAudioTabs = null;

  function getCachedSidebarNav() {
    if (!cachedSidebarNav || !cachedSidebarNav.isConnected) {
      cachedSidebarNav = document.querySelector('.sidebar-nav');
      cachedSidebarNavItems = null;
    }
    return cachedSidebarNav;
  }
  function getCachedSidebarNavItems() {
    const sNav = getCachedSidebarNav();
    if (!sNav) return [];
    if (!cachedSidebarNavItems || cachedSidebarNavItems.length === 0 || !cachedSidebarNavItems[0].isConnected) {
      cachedSidebarNavItems = [...sNav.querySelectorAll('.nav-item')];
    }
    return cachedSidebarNavItems;
  }
  function getCachedSettingsNav() {
    if (!cachedSettingsNav || !cachedSettingsNav.isConnected) {
      cachedSettingsNav = document.querySelector('.settings-nav');
    }
    return cachedSettingsNav;
  }
  function getCachedAudioTabs() {
    if (!cachedAudioTabs || !cachedAudioTabs.isConnected) {
      cachedAudioTabs = document.getElementById('audio-tabs');
    }
    return cachedAudioTabs;
  }

  function applyStackedRadius(container, itemSelector, horizontal) {
    if (!container) return;
    const raw = Array.isArray(container) ? container : (itemSelector ? [...container.querySelectorAll(itemSelector)] : [...container.children]);
    const items = raw.filter((n) => !n.classList.contains('hidden') && n.style.display !== 'none' && !n.hidden);
    const stackClasses = ['stack-only', 'stack-first', 'stack-mid', 'stack-last'];
    items.forEach((n, i) => {
      const target = items.length === 1 ? 'stack-only' : i === 0 ? 'stack-first' : i === items.length - 1 ? 'stack-last' : 'stack-mid';
      const needH = !!horizontal;
      if (n.classList.contains('stack-h') !== needH) n.classList.toggle('stack-h', needH);
      stackClasses.forEach((cls) => {
        if (cls === target) {
          if (!n.classList.contains(cls)) n.classList.add(cls);
        } else {
          if (n.classList.contains(cls)) n.classList.remove(cls);
        }
      });
    });
  }
  var stackRetry = false;
  var isRefreshingStacks = false;
  function refreshStacks() {
    if (isRefreshingStacks) return;
    isRefreshingStacks = true;
    try {
      const sNav = getCachedSidebarNav();
      if (sNav) {
        const all = getCachedSidebarNavItems();
        const visible = all.filter((n) => !n.classList.contains('hidden') && n.style.display !== 'none' && !n.hidden);
        if (all.length > 0 && visible.length === 0) {
          if (!stackRetry) {
            stackRetry = true;
            requestAnimationFrame(() => { stackRetry = false; refreshStacks(); });
          }
          return;
        }
        const stackClasses = ['stack-only', 'stack-first', 'stack-mid', 'stack-last', 'stack-h'];
        all.forEach((n) => {
          for (let c = 0; c < stackClasses.length; c++) {
            if (n.classList.contains(stackClasses[c])) n.classList.remove(stackClasses[c]);
          }
        });
      }
      applyStackedRadius(getCachedSettingsNav(), '.settings-nav-btn', false);
    } finally {
      if (stackObserver) stackObserver.takeRecords();
      isRefreshingStacks = false;
    }
  }

  var stackRaf = 0;
  var stackObserver = new MutationObserver(() => {
    if (isRefreshingStacks) return;
    if (stackRaf) return;
    stackRaf = requestAnimationFrame(() => {
      stackRaf = 0;
      refreshStacks();
    });
  });
  ['.sidebar-nav', '.settings-nav'].forEach((s) => {
    const n = document.querySelector(s);
    if (n) stackObserver.observe(n, { attributes: true, attributeFilter: ['class', 'style'], childList: true, subtree: true });
  });

var navIndicatorAnimId = 0;
var navIndicatorCurTop = null;
var navIndicatorCurBot = null;
var navItemCoordsCache = new Map();

function invalidateNavCoordsCache() {
  navItemCoordsCache.clear();
}
window.invalidateNavCoordsCache = invalidateNavCoordsCache;

function solveCubicBezier(p1x, p1y, p2x, p2y, x) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  let t = x;
  for (let i = 0; i < 8; i++) {
    const inv = 1 - t;
    const curX = 3 * inv * inv * t * p1x + 3 * inv * t * t * p2x + t * t * t;
    const dx = 3 * inv * inv * p1x + 6 * inv * t * (p2x - p1x) + 3 * t * t * (1 - p2x);
    if (Math.abs(curX - x) < 1e-5 || Math.abs(dx) < 1e-5) break;
    t -= (curX - x) / dx;
  }
  t = Math.max(0, Math.min(1, t));
  const inv = 1 - t;
  return 3 * inv * inv * t * p1y + 3 * inv * t * t * p2y + t * t * t;
}

function getNavItemOffsetInSidebar(btn, nav) {
  if (!btn || !nav) return { top: 0, height: 48 };
  const cached = navItemCoordsCache.get(btn);
  if (cached) return cached;

  const ind = btn.querySelector('.nav-indicator') || btn;
  let y = 0;
  let cur = ind;
  while (cur && cur !== nav && cur !== document.body) {
    y += cur.offsetTop || 0;
    cur = cur.offsetParent;
  }
  const h = ind.offsetHeight || btn.offsetHeight || 48;
  const res = { top: y, height: h };
  navItemCoordsCache.set(btn, res);
  return res;
}

function moveNavIndicator(targetBtn, animate = true) {
  const indicator = document.getElementById('nav-active-indicator');
  const nav = document.querySelector('.sidebar-nav');
  if (!indicator || !nav) return;

  const allNavItems = typeof getCachedSidebarNavItems === 'function' ? getCachedSidebarNavItems() : nav.querySelectorAll('.nav-item');
  for (let i = 0; i < allNavItems.length; i++) {
    const b = allNavItems[i];
    if (b !== targetBtn && b.classList.contains('indicator-arrived')) {
      b.classList.remove('indicator-arrived');
    }
  }

  if (navIndicatorAnimId) {
    cancelAnimationFrame(navIndicatorAnimId);
    navIndicatorAnimId = 0;
  }

  const isReduced = !animate || document.body.classList.contains('perf') || document.documentElement.classList.contains('force-reduced-motion');

  if (!targetBtn || targetBtn.id === 'nav-discover' || targetBtn.classList.contains('nav-collapsed') || targetBtn.hidden || targetBtn.style.display === 'none' || !targetBtn.isConnected) {
    indicator.classList.add('is-hidden');
    targetBtn?.classList.add('indicator-arrived');
    return;
  }

  indicator.classList.remove('is-hidden');
  const box = getNavItemOffsetInSidebar(targetBtn, nav);
  const destTop = box.top;
  const destH = Math.max(44, box.height || 48);
  const destBot = destTop + destH;

  if (isReduced || navIndicatorCurTop === null || navIndicatorCurBot === null) {
    navIndicatorCurTop = destTop;
    navIndicatorCurBot = destBot;
    indicator.style.transform = `translate3d(0, ${destTop.toFixed(2)}px, 0)`;
    indicator.style.height = `${destH.toFixed(2)}px`;
    targetBtn.classList.add('indicator-arrived');
    return;
  }

  const startTop = navIndicatorCurTop;
  const startBot = navIndicatorCurBot;
  const dist = Math.abs(destTop - startTop);
  if (dist < 1.5) {
    navIndicatorCurTop = destTop;
    navIndicatorCurBot = destBot;
    indicator.style.transform = `translate3d(0, ${destTop.toFixed(2)}px, 0)`;
    indicator.style.height = `${destH.toFixed(2)}px`;
    targetBtn.classList.add('indicator-arrived');
    return;
  }

  const movingDown = destTop > startTop;
  const totalDur = Math.min(390, Math.max(310, 290 + Math.min(dist, 240) * 0.38));
  const maxPillH = Math.min(112, destH + Math.max(34, dist * 0.58));
  const startTime = performance.now();
  let arrivedSet = false;

  const step = (now) => {
    const rawT = Math.min(1, (now - startTime) / totalDur);
    const kLead = solveCubicBezier(0.2, 0.92, 0.28, 1, rawT);
    const kTrail = solveCubicBezier(0.46, 0.04, 0.24, 1, rawT);

    if (movingDown) {
      const bot = startBot + (destBot - startBot) * kLead;
      const rawTop = startTop + (destTop - startTop) * kTrail;
      navIndicatorCurBot = bot;
      navIndicatorCurTop = Math.min(bot - destH, Math.max(rawTop, bot - maxPillH));
    } else {
      const top = startTop + (destTop - startTop) * kLead;
      const rawBot = startBot + (destBot - startBot) * kTrail;
      navIndicatorCurTop = top;
      navIndicatorCurBot = Math.max(top + destH, Math.min(rawBot, top + maxPillH));
    }

    const curH = Math.max(destH, navIndicatorCurBot - navIndicatorCurTop);
    indicator.style.transform = `translate3d(0, ${navIndicatorCurTop.toFixed(2)}px, 0)`;
    indicator.style.height = `${curH.toFixed(2)}px`;

    if (!arrivedSet && rawT >= 0.45) {
      arrivedSet = true;
      targetBtn.classList.add('indicator-arrived');
    }

    if (rawT < 1) {
      navIndicatorAnimId = requestAnimationFrame(step);
    } else {
      navIndicatorAnimId = 0;
      navIndicatorCurTop = destTop;
      navIndicatorCurBot = destBot;
      indicator.style.transform = `translate3d(0, ${destTop.toFixed(2)}px, 0)`;
      indicator.style.height = `${destH.toFixed(2)}px`;
      targetBtn.classList.add('indicator-arrived');
    }
  };
  navIndicatorAnimId = requestAnimationFrame(step);
}

function updateNavIndicator(animate) {
  invalidateNavCoordsCache();
  refreshStacks();
  const active = document.querySelector('.sidebar-nav .nav-item.active');
  moveNavIndicator(active, animate);
}

  window.addEventListener('resize', () => {
    invalidateNavCoordsCache();
    updateNavIndicator(false);
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => {
    invalidateNavCoordsCache();
    updateNavIndicator(false);
  });
  var sidebarNavElem = document.querySelector('.sidebar-nav');
  if (sidebarNavElem) {
    refreshStacks();
    new ResizeObserver(() => {
      invalidateNavCoordsCache();
      if (!navIndicatorAnimId) updateNavIndicator(false);
    }).observe(sidebarNavElem);
  }

  function setPlayPauseState(playing, animate = true) {
    if (typeof setCoverRotationRate === 'function') setCoverRotationRate(playing);
    const btn = el.btnPlayPause;
    const tvkBtn = document.getElementById('btn-tvk-play');

    if (tvkBtn) {
      if (tvkBtn._morphAnim) {
        try { tvkBtn._morphAnim.cancel(); } catch (e) {}
        tvkBtn._morphAnim = null;
      }
      tvkBtn.classList.toggle('playing', !!playing);
    }

    if (!btn) return;
    if (btn._morphAnim) {
      try { btn._morphAnim.cancel(); } catch (e) {}
      btn._morphAnim = null;
    }
    btn.classList.toggle('playing', !!playing);
  }

  var bufferingDebounceTimer = null;
  var loadingDelayTimer = null;

  function updatePlayPauseButton(isPlaying, isBuffering = false) {
    const actuallyPlaying = isPauseFading ? false : !!(isPlaying !== undefined ? isPlaying : (state.isPlaying || (el.nativeAudio && !el.nativeAudio.paused && !el.nativeAudio.ended)));
    const btn = el.btnPlayPause;
    const tvkBtn = document.getElementById('btn-tvk-play');
    const miniBtn = document.getElementById('btn-mini-play');
    const playButtons = [btn, tvkBtn, miniBtn].filter(Boolean);

    if (bufferingDebounceTimer) {
      clearTimeout(bufferingDebounceTimer);
      bufferingDebounceTimer = null;
    }

    const pbSpinner = document.getElementById('playbar-spinner');
    const tvkSpinner = document.getElementById('tvk-play-spinner');
    if (pbSpinner) pbSpinner.classList.add('hidden');
    if (tvkSpinner) tvkSpinner.classList.add('hidden');

    const loading = Boolean(isBuffering || state.isLoadingTrack);
    if (loading) {
      setPlayPauseState(true, true);
      if (!loadingDelayTimer) {
        loadingDelayTimer = setTimeout(() => {
          loadingDelayTimer = null;
          if (Boolean(isBuffering || state.isLoadingTrack)) {
            playButtons.forEach(b => {
              b.classList.remove('buffering');
              b.classList.add('is-loading');
            });
          }
        }, 500);
      }
    } else {
      if (loadingDelayTimer) {
        clearTimeout(loadingDelayTimer);
        loadingDelayTimer = null;
      }
      playButtons.forEach(b => {
        b.classList.remove('buffering');
        b.classList.remove('is-loading');
      });
      setPlayPauseState(actuallyPlaying, true);
    }
  }

  setPlayPauseState(false, false);

  function formatDuration(sec) {
    if (!sec || isNaN(sec)) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  }

  function formatPlaylistDuration(sec) {
    if (!sec || isNaN(sec) || sec <= 0) return '';
    const lang = (localStorage.getItem('riff_ui_lang') || localStorage.getItem('riff_lang') || (typeof state !== 'undefined' && state.lang) || 'en').toLowerCase();
    const isRu = lang === 'ru';
    const isUk = lang === 'uk';

    const totalMin = Math.round(sec / 60);
    const days = Math.floor(sec / 86400);
    const hours = Math.floor((sec % 86400) / 3600);
    const mins = Math.round((sec % 3600) / 60);

    if (days > 0) {
      if (isRu) return `${days} дн. ${hours > 0 ? hours + ' ч.' : ''}`.trim();
      if (isUk) return `${days} дн. ${hours > 0 ? hours + ' год.' : ''}`.trim();
      return `${days} d ${hours > 0 ? hours + ' hr' : ''}`.trim();
    }
    if (hours > 0) {
      if (isRu) return `${hours} ч. ${mins > 0 ? mins + ' мин.' : ''}`.trim();
      if (isUk) return `${hours} год. ${mins > 0 ? mins + ' хв.' : ''}`.trim();
      return `${hours} hr ${mins > 0 ? mins + ' min' : ''}`.trim();
    }
    const m = Math.max(1, totalMin);
    if (isRu) return `${m} мин.`;
    if (isUk) return `${m} хв.`;
    return `${m} min`;
  }

  if (el.btnResetVfx) {
    el.btnResetVfx.addEventListener('click', () => {
      state.vfx = { ...defaultVfx };
      localStorage.setItem('devsize_vfx', JSON.stringify(state.vfx));
      applyVisualEffects();
    });
  }

  if (window.electronAPI) {
    if (el.btnMinimize) el.btnMinimize.addEventListener('click', () => window.electronAPI.minimizeWindow());
    if (el.btnMaximize) el.btnMaximize.addEventListener('click', () => window.electronAPI.maximizeWindow());
    if (el.btnClose) el.btnClose.addEventListener('click', () => window.electronAPI.closeWindow());
  }

  function goHome() {
    if (typeof window.closeSpHomeCategory === 'function') window.closeSpHomeCategory();
    restoreDiscoverHomeState(true);
    switchView('discover');
  }

  document.querySelectorAll('.app-logo').forEach(logo => {
    logo.style.cursor = 'pointer';
    logo.style.pointerEvents = 'auto';
    logo.addEventListener('click', () => {
      goHome();
    });
  });

  var handleNavDiscoverClick = () => {
    goHome();
  };

  var btnTopSearchHome = document.getElementById('btn-top-search-home');
  if (btnTopSearchHome) {
    btnTopSearchHome.addEventListener('click', () => {
      goHome();
    });
  }

  if (el.navDiscover) {
    el.navDiscover.addEventListener('click', () => {
      goHome();
    });
  }
  document.querySelectorAll('.sidebar-nav .nav-item[data-view="discover"]').forEach(btn => {
    if (btn !== el.navDiscover) {
      btn.addEventListener('click', () => {
        goHome();
      });
    }
  });

  if (el.navFavorites) el.navFavorites.addEventListener('click', () => switchView('favorites'));
  if (el.navAlbums) el.navAlbums.addEventListener('click', () => switchView('albums'));
  if (el.navLocal) el.navLocal.addEventListener('click', () => switchView('local'));
  if (el.navHistory) el.navHistory.addEventListener('click', () => switchView('history'));
  if (el.navQueue) el.navQueue.addEventListener('click', () => switchView('queue'));
  if (el.navSettings) el.navSettings.addEventListener('click', () => switchView('settings'));
  updateAlbumsCount();

  var addLocalBtn = el.btnAddLocal || el.btnAddLocalFiles || document.getElementById('btn-add-local') || document.getElementById('btn-add-local-files');
  if (addLocalBtn) addLocalBtn.addEventListener('click', () => addLocalFiles());
  var addLocalFolderBtn = el.btnAddLocalFolder || document.getElementById('btn-add-local-folder');
  if (addLocalFolderBtn) addLocalFolderBtn.addEventListener('click', () => addLocalFolder());
  var addLocalFilesEmptyBtn = el.btnAddLocalFilesEmpty || document.getElementById('btn-add-local-files-empty');
  if (addLocalFilesEmptyBtn) addLocalFilesEmptyBtn.addEventListener('click', () => addLocalFiles());

  var btnPlayLocal = el.btnPlayLocal || document.getElementById('btn-play-local');
  if (btnPlayLocal) {
    btnPlayLocal.addEventListener('click', () => {
      const tracks = getLocalTracksArray();
      if (!tracks || !tracks.length) return;
      state.isRadioQueue = false;
      state.queueHistory = [];
      if (state.isShuffle) {
        state.isShuffle = false;
        localStorage.setItem('riff_shuffle', '0');
        if (el.btnShuffle) el.btnShuffle.classList.remove('active');
        const tvkShuffle = document.getElementById('btn-tvk-shuffle');
        if (tvkShuffle) tvkShuffle.classList.remove('active');
      }
      playTrack(tracks[0], tracks, 0, 'local');
    });
  }

  var btnShuffleLocal = el.btnShuffleLocal || document.getElementById('btn-shuffle-local');
  if (btnShuffleLocal) {
    btnShuffleLocal.addEventListener('click', () => {
      const tracks = getLocalTracksArray();
      if (!tracks || !tracks.length) return;
      const shuffled = [...tracks];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      state.isRadioQueue = false;
      state.queueHistory = [];
      if (!state.isShuffle) {
        state.isShuffle = true;
        localStorage.setItem('riff_shuffle', '1');
        if (el.btnShuffle) el.btnShuffle.classList.add('active');
        const tvkShuffle = document.getElementById('btn-tvk-shuffle');
        if (tvkShuffle) tvkShuffle.classList.add('active');
      }
      playTrack(shuffled[0], shuffled, 0, 'local');
    });
  }

  if (el.btnAutoRemix) {
    el.btnAutoRemix.addEventListener('click', () => {
      state.isAutoRemix = !state.isAutoRemix;
      el.btnAutoRemix.classList.toggle('active', state.isAutoRemix);
    });
  }

  var inlinePresetCloseTimer = 0;

  function setInlinePresetTabIndex(val) {
    const inp = document.getElementById('inline-preset-name');
    const cBtn = document.getElementById('btn-inline-preset-cancel');
    const sBtn = document.getElementById('btn-inline-preset-save');
    if (inp) inp.tabIndex = val;
    if (cBtn) cBtn.tabIndex = val;
    if (sBtn) sBtn.tabIndex = val;
  }

  function openInlinePresetSaveRow() {
    const row = document.getElementById('inline-preset-save-row');
    const inp = document.getElementById('inline-preset-name');
    if (!row) return;
    if (inlinePresetCloseTimer) {
      clearTimeout(inlinePresetCloseTimer);
      inlinePresetCloseTimer = 0;
    }
    row.classList.remove('hidden');
    row.setAttribute('aria-hidden', 'false');
    setInlinePresetTabIndex(0);
    if (el.btnSavePresetDialog) el.btnSavePresetDialog.classList.add('active');
    requestAnimationFrame(() => {
      row.classList.add('is-open');
      if (inp) {
        inp.value = '';
        requestAnimationFrame(() => {
          try { inp.focus({ preventScroll: true }); } catch (_) { inp.focus(); }
        });
      }
    });
  }

  function hideInlinePresetSaveRow(immediate = false) {
    const row = document.getElementById('inline-preset-save-row');
    const inp = document.getElementById('inline-preset-name');
    if (inlinePresetCloseTimer) {
      clearTimeout(inlinePresetCloseTimer);
      inlinePresetCloseTimer = 0;
    }
    if (el.btnSavePresetDialog) el.btnSavePresetDialog.classList.remove('active');
    if (inp && document.activeElement === inp) {
      inp.blur();
    }
    setInlinePresetTabIndex(-1);
    if (!row) {
      if (inp) inp.value = '';
      return;
    }
    row.classList.remove('is-open');
    row.setAttribute('aria-hidden', 'true');
    if (immediate) {
      if (inp) inp.value = '';
      return;
    }
    inlinePresetCloseTimer = setTimeout(() => {
      inlinePresetCloseTimer = 0;
      if (!row.classList.contains('is-open') && inp) {
        inp.value = '';
      }
    }, 230);
  }

  function animateNewSavedPresetChip(savedName) {
    const container = document.getElementById('presets-container');
    if (!container) return;
    const chips = Array.from(container.querySelectorAll('.preset-chip'));
    if (chips.length === 0) return;
    const norm = String(savedName || '').trim().toLowerCase();
    let target = null;
    for (let i = chips.length - 1; i >= 0; i--) {
      const lbl = chips[i].querySelector('.preset-name-label');
      const txt = (lbl ? lbl.textContent : chips[i].textContent || '').trim().toLowerCase();
      if (txt === norm) {
        target = chips[i];
        break;
      }
    }
    if (!target) {
      target = container.querySelector('.preset-chip.active') || chips[chips.length - 1];
    }
    if (!target) return;
    target.classList.remove('preset-chip-enter');
    void target.offsetWidth;
    target.classList.add('preset-chip-enter');
    setTimeout(() => {
      if (target && target.isConnected) target.classList.remove('preset-chip-enter');
    }, 320);
  }

  function submitInlinePresetSave() {
    const inp = document.getElementById('inline-preset-name');
    const name = inp ? inp.value.trim() : '';
    if (!name) {
      if (inp) {
        try { inp.focus({ preventScroll: true }); } catch (_) { inp.focus(); }
      }
      return;
    }
    saveCustomPreset(name);
    hideInlinePresetSaveRow(false);
    requestAnimationFrame(() => animateNewSavedPresetChip(name));
    if (typeof updatePresetsFade === 'function') requestAnimationFrame(updatePresetsFade);
  }

  var inlinePresetRow = document.getElementById('inline-preset-save-row');
  var inlinePresetInput = document.getElementById('inline-preset-name');
  var btnInlinePresetSave = document.getElementById('btn-inline-preset-save');
  var btnInlinePresetCancel = document.getElementById('btn-inline-preset-cancel');

  if (inlinePresetRow) {
    inlinePresetRow.addEventListener('click', (e) => e.stopPropagation());
  }
  if (btnInlinePresetSave) {
    btnInlinePresetSave.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      submitInlinePresetSave();
    });
  }
  if (btnInlinePresetCancel) {
    btnInlinePresetCancel.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      hideInlinePresetSaveRow(false);
    });
  }
  if (inlinePresetInput) {
    inlinePresetInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        submitInlinePresetSave();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        hideInlinePresetSaveRow(false);
      }
    });
  }

  if (el.btnSavePresetDialog) {
    el.btnSavePresetDialog.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const row = document.getElementById('inline-preset-save-row');
      if (row) {
        if (row.classList.contains('is-open')) {
          hideInlinePresetSaveRow(false);
        } else {
          openInlinePresetSaveRow();
        }
        return;
      }
      if (el.newPresetName) el.newPresetName.value = '';
      if (el.savePresetModal) openModal(el.savePresetModal);
      if (el.newPresetName) el.newPresetName.focus();
    });
  }

  if (el.btnCancelPreset) {
    el.btnCancelPreset.addEventListener('click', () => {
      if (el.savePresetModal) closeModal(el.savePresetModal);
    });
  }

  if (el.btnConfirmSavePreset) {
    el.btnConfirmSavePreset.addEventListener('click', () => {
      const name = el.newPresetName ? el.newPresetName.value : '';
      if (name.trim()) {
        saveCustomPreset(name);
        if (el.savePresetModal) closeModal(el.savePresetModal);
      }
    });
  }

  if (el.newPresetName) {
    el.newPresetName.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && el.btnConfirmSavePreset) el.btnConfirmSavePreset.click();
      if (e.key === 'Escape' && el.btnCancelPreset) el.btnCancelPreset.click();
    });
  }

  if (el.btnCancelRenamePreset) {
    el.btnCancelRenamePreset.addEventListener('click', () => {
      if (el.renamePresetModal) closeModal(el.renamePresetModal);
    });
  }

  if (el.btnConfirmRenamePreset) {
    el.btnConfirmRenamePreset.addEventListener('click', () => {
      const name = el.renamePresetName ? el.renamePresetName.value : '';
      if (name.trim() && state.presetToRenameId) {
        renameCustomPreset(state.presetToRenameId, name);
        if (el.renamePresetModal) closeModal(el.renamePresetModal);
      }
    });
  }

  if (el.renamePresetName) {
    el.renamePresetName.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && el.btnConfirmRenamePreset) el.btnConfirmRenamePreset.click();
      if (e.key === 'Escape' && el.btnCancelRenamePreset) el.btnCancelRenamePreset.click();
    });
  }

  var deletePresetModal = document.getElementById('delete-preset-modal');
  var btnCancelDeletePreset = document.getElementById('btn-cancel-delete-preset');
  var btnConfirmDeletePreset = document.getElementById('btn-confirm-delete-preset');

  if (btnCancelDeletePreset) {
    btnCancelDeletePreset.addEventListener('click', () => {
      if (deletePresetModal) closeModal(deletePresetModal);
    });
  }

  if (btnConfirmDeletePreset) {
    btnConfirmDeletePreset.addEventListener('click', () => {
      if (state.presetToDeleteId) {
        deleteCustomPreset(state.presetToDeleteId);
        state.presetToDeleteId = null;
      }
      if (deletePresetModal) closeModal(deletePresetModal);
    });
  }

  if (el.btnToggleLyricsPanel) {
    el.btnToggleLyricsPanel.addEventListener('click', () => {
      state.isRightPanelOpen = !state.isRightPanelOpen;
      if (el.rightPanel) el.rightPanel.classList.toggle('hidden', !state.isRightPanelOpen);
      el.btnToggleLyricsPanel.classList.toggle('active', state.isRightPanelOpen);
      if (state.isRightPanelOpen) {
        if (typeof showRpControls === 'function') showRpControls();
        updateLyricsPadding();
        state.forceSnapLyrics = true;
        state.forceLyricsScroll = true;
        state.lastActiveLyricIdx = -1;
        if (el.nativeAudio) updateSyncedLyricsHighlight(el.nativeAudio.currentTime || 0);
        requestAnimationFrame(() => {
          updateLyricsPadding();
          state.forceSnapLyrics = true;
          state.forceLyricsScroll = true;
          state.lastActiveLyricIdx = -1;
          if (el.nativeAudio) updateSyncedLyricsHighlight(el.nativeAudio.currentTime || 0);
        });
      }
      setTimeout(resizeCanvases, 150);
    });
  }

  var showRpControls = null;
  if (el.rightPanel) {
    let rpHideTimer = null;
    showRpControls = () => {
      el.rightPanel.classList.add('rp-controls-visible');
      if (rpHideTimer) clearTimeout(rpHideTimer);
      rpHideTimer = setTimeout(() => {
        el.rightPanel.classList.remove('rp-controls-visible');
      }, 1800);
    };
    el.rightPanel.addEventListener('mouseenter', showRpControls);
    el.rightPanel.addEventListener('pointermove', showRpControls, { passive: true });
    el.rightPanel.addEventListener('mouseleave', () => {
      if (rpHideTimer) clearTimeout(rpHideTimer);
      rpHideTimer = setTimeout(() => {
        el.rightPanel.classList.remove('rp-controls-visible');
      }, 350);
    });
  }

  if (el.btnCloseRightPanel) {
    el.btnCloseRightPanel.addEventListener('click', () => {
      state.isRightPanelOpen = false;
      if (el.rightPanel) el.rightPanel.classList.add('hidden');
      if (el.btnToggleLyricsPanel) el.btnToggleLyricsPanel.classList.remove('active');
      setTimeout(resizeCanvases, 150);
    });
  }

  if (el.rightPanelFallback) {
    el.rightPanelFallback.style.cursor = 'pointer';
    el.rightPanelFallback.addEventListener('click', () => {
      if (!state.currentTrack) {
        startWaveIfIdle();
      }
    });
  }

function bindCoverHoldZoom(wrapEl) {
  if (!wrapEl || wrapEl._holdZoomBound) return;
  wrapEl._holdZoomBound = true;
  let holdTimer = null, isZooming = false;
  const getImg = () => wrapEl.tagName === 'IMG' ? wrapEl : wrapEl.querySelector('img');
  const updateOrigin = (e) => {
    const img = getImg();
    if (!img) return;
    const r = wrapEl.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - r.left) / (r.width || 1)) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - r.top) / (r.height || 1)) * 100));
    img.style.transformOrigin = x + '% ' + y + '%';
    img.style.transform = 'scale(2.35)';
  };
  wrapEl.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    wrapEl._zoomedFlag = false;
    holdTimer = setTimeout(() => {
      const img = getImg();
      if (!img) return;
      isZooming = true;
      wrapEl._zoomedFlag = true;
      try { wrapEl.setPointerCapture(e.pointerId); } catch (_) {}
      img.style.transition = document.body.classList.contains('perf') ? 'none' : 'transform 180ms cubic-bezier(0.2, 0, 0, 1)';
      updateOrigin(e);
    }, 320);
  });
  wrapEl.addEventListener('pointermove', (e) => { if (isZooming) updateOrigin(e); });
  const endZoom = (e) => {
    if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
    if (isZooming) {
      isZooming = false;
      try { wrapEl.releasePointerCapture(e.pointerId); } catch (_) {}
      const img = getImg();
      if (img) {
        img.style.transition = document.body.classList.contains('perf') ? 'none' : 'transform 220ms cubic-bezier(0.2, 0, 0, 1)';
        img.style.transform = '';
      }
      setTimeout(() => { wrapEl._zoomedFlag = false; }, 80);
    }
  };
  wrapEl.addEventListener('pointerup', endZoom);
  wrapEl.addEventListener('pointercancel', endZoom);
  wrapEl.addEventListener('click', (e) => {
    if (wrapEl._zoomedFlag) { e.preventDefault(); e.stopImmediatePropagation(); wrapEl._zoomedFlag = false; }
  }, true);
}

  if (el.coverContainer) {
    el.coverContainer.style.cursor = 'pointer';
    bindCoverHoldZoom(el.coverContainer);
    el.coverContainer.addEventListener('click', (e) => {
      if (state.currentTrack && !el.coverContainer._zoomedFlag) {
        openTrackArtModal(state.currentTrack);
      } else if (!state.currentTrack) {
        if (e.target.closest('#btn-right-panel-art')) return;
        startWaveIfIdle();
      }
    });
  }

  var tvCoverEl = el.tvCover || document.getElementById('tv-cover');
  if (tvCoverEl) bindCoverHoldZoom(tvCoverEl);
  var plDetailCoverEl = document.getElementById('playlist-detail-cover');
  if (plDetailCoverEl) bindCoverHoldZoom(plDetailCoverEl);
  var albDetailCoverEl = document.getElementById('album-detail-cover');
  if (albDetailCoverEl) bindCoverHoldZoom(albDetailCoverEl);

  (function initPanelResize() {
    const edge = document.getElementById('panel-resize-edge');
    const panel = el.rightPanel || document.getElementById('right-panel');
    if (!edge || !panel) return;

    const savedWidth = localStorage.getItem('riff_right_panel_width');
    if (savedWidth) {
      const w = parseInt(savedWidth, 10);
      if (w >= 260 && w <= 720) {
        panel.style.width = `${w}px`;
        panel.style.setProperty('--right-panel-width', `${w}px`);
      }
    }

    let startX = 0;
    let startW = 0;
    let pendingW = 0;
    let raf = 0;

    const limits = () => ({ min: 260, max: Math.min(720, window.innerWidth - 300) });

    edge.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      edge.setPointerCapture(e.pointerId);
      startX = e.clientX;
      startW = panel.getBoundingClientRect().width;
      pendingW = Math.round(startW);
      edge.classList.add('dragging');
      document.body.classList.add('is-resizing-panel');
      e.preventDefault();
    });

    edge.addEventListener('pointermove', (e) => {
      if (!edge.hasPointerCapture(e.pointerId)) return;
      const { min, max } = limits();
      pendingW = Math.max(min, Math.min(max, Math.round(startW + (startX - e.clientX))));
      if (!raf) {
        raf = requestAnimationFrame(() => {
          raf = 0;
          panel.style.width = `${pendingW}px`;
          panel.style.setProperty('--right-panel-width', `${pendingW}px`);
          updateRightPanelTitleMarquee();
        });
      }
    });

    const stopDrag = (e) => {
      if (!edge.hasPointerCapture(e.pointerId)) return;
      try { edge.releasePointerCapture(e.pointerId); } catch (_) {}
      edge.classList.remove('dragging');
      document.body.classList.remove('is-resizing-panel');
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      if (pendingW >= 260 && pendingW <= 720) {
        localStorage.setItem('riff_right_panel_width', pendingW.toString());
      }
      if (typeof resizeCanvases === 'function') resizeCanvases();
      updateRightPanelTitleMarquee();
    };

    edge.addEventListener('pointerup', stopDrag);
    edge.addEventListener('pointercancel', stopDrag);

    edge.addEventListener('dblclick', () => {
      panel.style.width = '340px';
      panel.style.setProperty('--right-panel-width', '340px');
      localStorage.setItem('riff_right_panel_width', '340px');
      if (typeof resizeCanvases === 'function') resizeCanvases();
      updateRightPanelTitleMarquee();
    });
  })();

  if (el.searchInput) {
    el.searchInput.addEventListener('input', (e) => {
      const val = e.target.value;
      if (val && el.searchClearBtn) {
        el.searchClearBtn.classList.remove('hidden');
      } else if (el.searchClearBtn) {
        el.searchClearBtn.classList.add('hidden');
      }
      if (!val.trim()) {
        restoreDiscoverHomeState(true);
      }
    });

    el.searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const val = el.searchInput.value.trim();
        if (val) performSearch(val);
      } else if (e.key === 'Escape') {
        restoreDiscoverHomeState(true);
      }
    });
  }

  if (el.searchIconBtn) {
    el.searchIconBtn.addEventListener('click', () => {
      const val = el.searchInput ? el.searchInput.value.trim() : '';
      if (val) performSearch(val);
    });
  }

  if (el.searchClearBtn) {
    el.searchClearBtn.addEventListener('click', () => {
      restoreDiscoverHomeState(true);
    });
  }

  var showYtPlatform = localStorage.getItem('riff_show_yt_platform') === '1';
  document.body.classList.toggle('show-yt-platform', showYtPlatform);

  function setPlatform(platform, triggerSearch = true) {
    if (platform === 'youtube' && localStorage.getItem('riff_show_yt_platform') !== '1') {
      platform = 'ytmusic';
    }
    if (!['youtube', 'ytmusic', 'soundcloud'].includes(platform)) platform = 'ytmusic';
    state.platform = platform;
    localStorage.setItem('riff_platform', platform);

    if (el.platformYt) el.platformYt.classList.toggle('active', platform === 'youtube');
    if (el.platformYtm) el.platformYtm.classList.toggle('active', platform === 'ytmusic');
    if (el.platformSc) el.platformSc.classList.toggle('active', platform === 'soundcloud');

    const select = document.getElementById('select-engine-api');
    if (select) select.value = platform;
    const label = document.getElementById('engine-api-label');
    const nameMap = { youtube: 'YouTube', ytmusic: 'YouTube Music', soundcloud: 'SoundCloud' };
    const platformSvgs = {
      youtube: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style="flex-shrink:0;"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>',
      ytmusic: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style="flex-shrink:0;"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-2-12.5v9l6-4.5-6-4.5z"/></svg>',
      soundcloud: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style="flex-shrink:0;"><path d="M11.5 14.5c0 .28-.22.5-.5.5s-.5-.22-.5-.5v-4c0-.28.22-.5.5-.5s.5.22.5.5v4zm-2 0c0 .28-.22.5-.5.5s-.5-.22-.5-.5v-3c0-.28.22-.5.5-.5s.5.22.5.5v3zm-2 0c0 .28-.22.5-.5.5s-.5-.22-.5-.5v-2c0-.28.22-.5.5-.5s.5.22.5.5v2zm-2 0c0 .28-.22.5-.5.5s-.5-.22-.5-.5v-1c0-.28.22-.5.5-.5s.5.22.5.5v1zm14.5-.5c0 1.93-1.57 3.5-3.5 3.5H13V9.1c.7-.6 1.6-1.1 2.6-1.1 2.2 0 4.1 1.6 4.4 3.8.3-.2.7-.3 1-.3 1.4 0 2.5 1.1 2.5 2.5z"/></svg>'
    };
    if (label) {
      label.style.display = 'inline-flex';
      label.style.alignItems = 'center';
      label.style.gap = '8px';
      label.innerHTML = `${platformSvgs[platform] || ''}<span>${nameMap[platform] || 'YouTube'}</span>`;
    }
    const menu = document.getElementById('engine-api-menu');
    if (menu) {
      menu.querySelectorAll('.m3-dropdown-option').forEach(opt => {
        const val = opt.dataset.value;
        opt.style.display = 'flex';
        opt.style.alignItems = 'center';
        opt.style.gap = '8px';
        opt.innerHTML = `${platformSvgs[val] || ''}<span>${nameMap[val] || opt.textContent}</span>`;
        opt.classList.toggle('selected', val === platform);
      });
    }

    if (triggerSearch && el.searchInput && el.searchInput.value.trim()) {
      performSearch(el.searchInput.value);
    }
  }

  var savedPlatform = localStorage.getItem('riff_platform') || 'ytmusic';
  setPlatform(savedPlatform, false);

  if (el.platformYt) el.platformYt.addEventListener('click', () => setPlatform('youtube'));
  if (el.platformYtm) el.platformYtm.addEventListener('click', () => setPlatform('ytmusic'));
  if (el.platformSc) el.platformSc.addEventListener('click', () => setPlatform('soundcloud'));

  var engineApiDropdown = document.getElementById('engine-api-dropdown');
  var engineApiTrigger = document.getElementById('engine-api-trigger');
  var engineApiMenu = document.getElementById('engine-api-menu');
  if (engineApiDropdown && engineApiTrigger && engineApiMenu) {
    engineApiTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      engineApiDropdown.classList.toggle('open');
    });

    engineApiMenu.querySelectorAll('.m3-dropdown-option').forEach(opt => {
      opt.addEventListener('click', (e) => {
        e.stopPropagation();
        const val = opt.dataset.value;
        setPlatform(val);
        engineApiDropdown.classList.remove('open');
      });
    });

    document.addEventListener('click', () => {
      engineApiDropdown.classList.remove('open');
    });
  }

  function updateEngineWidthVar() {
    const container = document.querySelector('.platform-switch-container');
    if (!container) return;
    const isHidden = document.body.classList.contains('hide-engine-btns') || document.body.classList.contains('riff-library-on');
    if (isHidden) {
      document.documentElement.style.setProperty('--engine-w', '0px');
      document.documentElement.style.setProperty('--engine-gap', '0px');
    } else {
      const isCompact = document.body.classList.contains('compact-engine-btns');
      const w = isCompact ? 124 : (container.offsetWidth || 435);
      if (w > 0) {
        document.documentElement.style.setProperty('--engine-w', `${w}px`);
        document.documentElement.style.setProperty('--engine-gap', '16px');
      }
    }
  }

  var btnShowYtPlatform = document.getElementById('btn-show-yt-platform');
  if (btnShowYtPlatform) {
    btnShowYtPlatform.classList.toggle('active', showYtPlatform);
    btnShowYtPlatform.addEventListener('click', () => {
      const next = !btnShowYtPlatform.classList.contains('active');
      btnShowYtPlatform.classList.toggle('active', next);
      localStorage.setItem('riff_show_yt_platform', next ? '1' : '0');
      document.body.classList.toggle('show-yt-platform', next);
      if (next) {
        showToast('Warning: YouTube may return non-music videos and load slower than YouTube Music', 'warning', 5000);
      } else if (state.platform === 'youtube') {
        setPlatform('ytmusic', false);
      }
      updateEngineWidthVar();
      setTimeout(updateEngineWidthVar, 350);
    });
  }

  var btnCompactEngineBtns = document.getElementById('btn-compact-engine-btns');
  var isCompactEngine = localStorage.getItem('riff_compact_engine_btns') === '1';
  document.body.classList.toggle('compact-engine-btns', isCompactEngine);
  if (btnCompactEngineBtns) {
    btnCompactEngineBtns.classList.toggle('active', isCompactEngine);
    btnCompactEngineBtns.addEventListener('click', () => {
      const next = !btnCompactEngineBtns.classList.contains('active');
      btnCompactEngineBtns.classList.toggle('active', next);
      document.body.classList.toggle('compact-engine-btns', next);
      localStorage.setItem('riff_compact_engine_btns', next ? '1' : '0');
      updateEngineWidthVar();
      setTimeout(updateEngineWidthVar, 350);
    });
  }

  var btnHideEngineBtns = document.getElementById('btn-hide-engine-btns');
  var isHideEngine = localStorage.getItem('riff_hide_engine_btns') === '1';
  document.body.classList.toggle('hide-engine-btns', isHideEngine);
  if (btnHideEngineBtns) {
    btnHideEngineBtns.classList.toggle('active', isHideEngine);
    btnHideEngineBtns.addEventListener('click', () => {
      const next = !btnHideEngineBtns.classList.contains('active');
      btnHideEngineBtns.classList.toggle('active', next);
      document.body.classList.toggle('hide-engine-btns', next);
      localStorage.setItem('riff_hide_engine_btns', next ? '1' : '0');
      updateEngineWidthVar();
      setTimeout(updateEngineWidthVar, 350);
    });
  }

  var isRiffLibOn = localStorage.getItem('riff_library_enabled') !== '0';
  var isRiffStreamOn = localStorage.getItem('riff_library_streaming') === '1';
  document.body.classList.toggle('riff-library-on', isRiffLibOn);
  updateEngineWidthVar();

  var btnRiffLibrary = document.getElementById('btn-riff-library');
  if (btnRiffLibrary) {
    btnRiffLibrary.classList.toggle('active', isRiffLibOn);
    btnRiffLibrary.addEventListener('click', () => {
      const next = !btnRiffLibrary.classList.contains('active');
      btnRiffLibrary.classList.toggle('active', next);
      localStorage.setItem('riff_library_enabled', next ? '1' : '0');
      document.body.classList.toggle('riff-library-on', next);
      updateEngineWidthVar();
      setTimeout(updateEngineWidthVar, 350);
      const q = (el.searchInput && el.searchInput.value.trim()) || state.searchQuery || '';
      if (q) performSearch(q);
    });
  }

  var btnRiffLibraryStreaming = document.getElementById('btn-riff-library-streaming');
  if (btnRiffLibraryStreaming) {
    btnRiffLibraryStreaming.classList.toggle('active', isRiffStreamOn);
    btnRiffLibraryStreaming.addEventListener('click', () => {
      const next = !btnRiffLibraryStreaming.classList.contains('active');
      btnRiffLibraryStreaming.classList.toggle('active', next);
      localStorage.setItem('riff_library_streaming', next ? '1' : '0');
    });
  }

  var btnPersistSound = document.getElementById('btn-persist-sound-settings');
  if (btnPersistSound) {
    btnPersistSound.classList.toggle('active', soundPersistenceEnabled);
    btnPersistSound.addEventListener('click', () => {
      const next = !btnPersistSound.classList.contains('active');
      btnPersistSound.classList.toggle('active', next);
      soundPersistenceEnabled = next;
      localStorage.setItem('riff_persist_sound_settings', next ? '1' : '0');
      if (next) persistSoundSettings();
    });
  }

  if (el.btnPlayPause) el.btnPlayPause.addEventListener('click', togglePlayPause);
  if (el.btnNext) setupSeekOrSkipButton(el.btnNext, playNext, 5);
  if (el.btnPrev) setupSeekOrSkipButton(el.btnPrev, playPrev, -5);

  if (el.btnShuffle) {
    el.btnShuffle.classList.toggle('active', !!state.isShuffle);
    const tvkShuffleInit = document.getElementById('btn-tvk-shuffle');
    if (tvkShuffleInit) tvkShuffleInit.classList.toggle('active', !!state.isShuffle);
    el.btnShuffle.addEventListener('click', () => {
      state.isShuffle = !state.isShuffle;
      localStorage.setItem('riff_shuffle', state.isShuffle ? '1' : '0');
      el.btnShuffle.classList.toggle('active', state.isShuffle);
      const tvkShuffleBtn = document.getElementById('btn-tvk-shuffle');
      if (tvkShuffleBtn) tvkShuffleBtn.classList.toggle('active', state.isShuffle);
    });
  }

  if (el.btnRepeat) {
    el.btnRepeat.classList.toggle('active', state.isRepeat);
    el.btnRepeat.addEventListener('click', () => {
      state.isRepeat = !state.isRepeat;
      localStorage.setItem('riff_repeat', state.isRepeat ? '1' : '0');
      el.btnRepeat.classList.toggle('active', state.isRepeat);
    });
  }

  window.toggleShuffle = () => el.btnShuffle && el.btnShuffle.click();
  window.toggleRepeat = () => el.btnRepeat && el.btnRepeat.click();

  function updateVolumeSliderFill() {
    const slider = (el && el.volumeSlider) || document.getElementById('volume-slider');
    if (!slider) return;
    const slBox = slider.closest('.sl') || slider.parentElement;
    const v = state.isMuted ? 0 : (state.volume !== undefined ? state.volume : parseFloat(slider.value) || 0);
    if (slBox && slBox.classList.contains('sl')) slBox.style.setProperty('--v', String(v));
    slider.style.setProperty('--v', String(v));
  }
  window.updateVolumeSliderFill = updateVolumeSliderFill;

  function ensureVolumeSliderDOM() {
    const slider = (el && el.volumeSlider) || document.getElementById('volume-slider');
    if (!slider) return;
    if (slider.parentElement && slider.parentElement.classList.contains('sl')) {
      updateVolumeSliderFill();
      return;
    }
    const wrap = document.createElement('div');
    wrap.className = 'sl volume-sl';
    wrap.dataset.enhanced = 'true';
    wrap.innerHTML = '<div class="sl-inactive"></div><div class="sl-active"></div>';
    slider.parentNode.insertBefore(wrap, slider);
    wrap.appendChild(slider);
    slider.classList.add('sl-done');
    slider.dataset.enhanced = 'true';
    updateVolumeSliderFill();
  }

  function persistVolumeState() {
    try {
      localStorage.setItem('riff_volume', String(state.volume));
      localStorage.setItem('riff_muted', state.isMuted ? '1' : '0');
    } catch (e) {}
    updateVolumeSliderFill();
  }

  if (el.volumeSlider) {
    ensureVolumeSliderDOM();
    el.volumeSlider.value = String(state.volume);
    updateVolumeSliderFill();
    if (state.isMuted) {
      if (el.volumeIcon) el.volumeIcon.classList.add('hidden');
      if (el.volumeMutedIcon) el.volumeMutedIcon.classList.remove('hidden');
    }
    const volGroup = el.volumeSlider.closest('.volume-control-group') || el.volumeSlider;
    volGroup.addEventListener('wheel', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const step = e.deltaY < 0 ? 0.05 : -0.05;
      state.volume = Math.max(0, Math.min(1, Math.round((state.volume + step) * 100) / 100));
      if (state.volume > 0 && state.isMuted) state.isMuted = false;
      el.volumeSlider.value = String(state.volume);
      el.volumeSlider.dispatchEvent(new Event('input'));
    }, { passive: false });
    el.volumeSlider.addEventListener('input', (e) => {
      state.volume = parseFloat(e.target.value);
      state.isMuted = false;
      if (el.volumeIcon) el.volumeIcon.classList.remove('hidden');
      if (el.volumeMutedIcon) el.volumeMutedIcon.classList.add('hidden');
      persistVolumeState();
      applyAudioSettings();
    });
  }

  if (el.btnVolumeMute) {
    el.btnVolumeMute.addEventListener('click', () => {
      state.isMuted = !state.isMuted;
      if (state.isMuted) {
        if (el.volumeIcon) el.volumeIcon.classList.add('hidden');
        if (el.volumeMutedIcon) el.volumeMutedIcon.classList.remove('hidden');
      } else {
        if (el.volumeIcon) el.volumeIcon.classList.remove('hidden');
        if (el.volumeMutedIcon) el.volumeMutedIcon.classList.add('hidden');
      }
      persistVolumeState();
      applyAudioSettings();
    });
  }

  if (el.btnToggleFav) {
    el.btnToggleFav.addEventListener('click', () => {
      if (state.currentTrack) toggleFavoriteTrack(state.currentTrack);
    });
  }

  if (el.btnClearHistory) {
    el.btnClearHistory.addEventListener('click', () => {
      state.history = [];
      localStorage.setItem('devsize_history', '[]');
      renderHistoryView();
    });
  }

  if (el.btnClearQueue) {
    el.btnClearQueue.addEventListener('click', () => {
      state.isRadioQueue = false;
      state.queue = [];
      state.queueIndex = -1;
      state.queueHistory = [];
      state._shufflePlayedIndices = new Set();
      state._shufflePlayedIds = new Set();
      state._autoplayPool = [];
      state._autoplayPromise = null;
      state._autoplayKey = '';
      updateQueueBadge();
      renderQueueView();
      if (typeof window.refreshQueuePanel === 'function') window.refreshQueuePanel();
    });
  }

  var btnTogglePlaylistSearch = document.getElementById('btn-toggle-playlist-search');
  var playlistSearchBox = document.getElementById('playlist-search-box');
  if (btnTogglePlaylistSearch && playlistSearchBox) {
    btnTogglePlaylistSearch.addEventListener('click', () => {
      const isOpen = playlistSearchBox.classList.toggle('open');
      if (isOpen) {
        if (el.playlistSearchInput) el.playlistSearchInput.focus();
      } else {
        if (el.playlistSearchInput) {
          el.playlistSearchInput.value = '';
          if (state.currentPlaylistId) openPlaylistDetail(state.currentPlaylistId);
        }
      }
    });
  }
  if (el.playlistSearchInput) {
    el.playlistSearchInput.addEventListener('input', () => {
      if (state.currentPlaylistId) openPlaylistDetail(state.currentPlaylistId);
    });
    if (playlistSearchBox) {
      el.playlistSearchInput.addEventListener('blur', () => {
        if (!el.playlistSearchInput.value.trim()) {
          playlistSearchBox.classList.remove('open');
        }
      });
    }
  }
  if (el.btnBackPlaylists) el.btnBackPlaylists.addEventListener('click', () => switchView('discover'));

  var deletePlaylistModal = document.getElementById('delete-playlist-modal');
  var deletePlaylistMsg = document.getElementById('delete-playlist-msg');
  var btnCancelDeletePlaylist = document.getElementById('btn-cancel-delete-playlist');
  var btnConfirmDeletePlaylist = document.getElementById('btn-confirm-delete-playlist');

  if (el.btnDeletePlaylist) {
    el.btnDeletePlaylist.addEventListener('click', () => {
      const pl = state.playlists.find(p => p.id === state.currentPlaylistId);
      if (!pl) return;
      if (deletePlaylistMsg) deletePlaylistMsg.textContent = `Delete playlist "${pl.name}"? This action cannot be undone.`;
      if (deletePlaylistModal) openModal(deletePlaylistModal);
    });
  }

  if (btnCancelDeletePlaylist && deletePlaylistModal) {
    btnCancelDeletePlaylist.addEventListener('click', () => {
      closeModal(deletePlaylistModal);
    });
  }

  if (btnConfirmDeletePlaylist && deletePlaylistModal) {
    btnConfirmDeletePlaylist.addEventListener('click', () => {
      deleteCurrentPlaylist();
      closeModal(deletePlaylistModal);
    });
  }

  function setCpmTab(tab, animate = true) {
    const tabs = document.querySelectorAll('#cpm-tabs button');
    const paneNew = document.getElementById('cpm-pane-new');
    const paneImport = document.getElementById('cpm-pane-import');
    if (!paneNew || !paneImport) return;

    tabs.forEach(b => {
      b.classList.toggle('active', b.dataset.cpmTab === tab);
    });

    if (tab === 'new') {
      paneNew.classList.remove('hidden');
      paneImport.classList.add('hidden');
      if (animate) {
        paneNew.classList.remove('cpmSlideIn');
        void paneNew.offsetWidth;
        paneNew.classList.add('cpmSlideIn');
      }
      if (el.newPlaylistInput) el.newPlaylistInput.focus();
    } else {
      paneImport.classList.remove('hidden');
      paneNew.classList.add('hidden');
      if (animate) {
        paneImport.classList.remove('cpmSlideIn');
        void paneImport.offsetWidth;
        paneImport.classList.add('cpmSlideIn');
      }
      if (typeof window.prepareCpmImportPane === 'function') window.prepareCpmImportPane();
      const cpmImportUrl = document.getElementById('cpm-import-url');
      if (cpmImportUrl && !(typeof window.isMobile === 'function' && window.isMobile())) {
        setTimeout(() => cpmImportUrl.focus(), 20);
      }
    }
  }

  var cpmTabs = document.getElementById('cpm-tabs');
  if (cpmTabs) {
    cpmTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-cpm-tab]');
      if (!btn) return;
      setCpmTab(btn.dataset.cpmTab, true);
    });
  }

  function returnToCreatePlaylistImport() {
    [
      document.getElementById('link-import-modal'),
      document.getElementById('spotify-import-modal'),
      document.getElementById('apple-import-modal')
    ].forEach(m => {
      if (m) {
        m.classList.remove('visible');
        m.classList.add('hidden');
      }
    });
    const cpm = document.getElementById('create-playlist-modal');
    if (cpm) {
      setCpmTab('import', false);
      openModal(cpm);
      const card = cpm.querySelector('.dialog-card');
      if (card) {
        card.classList.remove('cpm-slide-from-left');
        void card.offsetWidth;
        card.classList.add('cpm-slide-from-left');
        setTimeout(() => card.classList.remove('cpm-slide-from-left'), 250);
      }
    }
  }

  ['btn-spotify-back', 'btn-apple-back', 'btn-link-back'].forEach(id => {
    const btn = document.getElementById(id);
    if (btn) btn.addEventListener('click', returnToCreatePlaylistImport);
  });

  if (el.btnNewPlaylist) {
    el.btnNewPlaylist.addEventListener('click', () => {
      setCpmTab('new', false);
      if (el.newPlaylistInput) el.newPlaylistInput.value = '';
      if (el.createPlaylistModal) openModal(el.createPlaylistModal);
      if (el.newPlaylistInput) el.newPlaylistInput.focus();
    });
  }

  if (el.btnCancelNewPlaylist) {
    el.btnCancelNewPlaylist.addEventListener('click', () => {
      if (el.createPlaylistModal) closeModal(el.createPlaylistModal);
    });
  }

  if (el.btnConfirmNewPlaylist) {
    el.btnConfirmNewPlaylist.addEventListener('click', () => {
      const name = el.newPlaylistInput ? el.newPlaylistInput.value : '';
      if (name.trim()) {
        createPlaylist(name);
        if (el.createPlaylistModal) closeModal(el.createPlaylistModal);
      }
    });
  }

  if (el.newPlaylistInput) {
    el.newPlaylistInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && el.btnConfirmNewPlaylist) el.btnConfirmNewPlaylist.click();
      if (e.key === 'Escape' && el.btnCancelNewPlaylist) el.btnCancelNewPlaylist.click();
    });
  }

  if (el.btnCancelAddPlaylist) {
    el.btnCancelAddPlaylist.addEventListener('click', () => {
      if (el.addToPlaylistModal) closeModal(el.addToPlaylistModal);
    });
  }

  var btnCloseAddPlaylist = document.getElementById('btn-close-add-playlist-modal');
  if (btnCloseAddPlaylist) {
    btnCloseAddPlaylist.addEventListener('click', () => {
      if (el.addToPlaylistModal) closeModal(el.addToPlaylistModal);
    });
  }

  var btnCreatePlFromAdd = document.getElementById('btn-create-pl-from-add-modal');
  if (btnCreatePlFromAdd) {
    btnCreatePlFromAdd.addEventListener('click', () => {
      if (el.addToPlaylistModal) closeModal(el.addToPlaylistModal);
      if (el.createPlaylistModal) {
        setCpmTab('new', false);
        if (el.newPlaylistInput) el.newPlaylistInput.value = '';
        openModal(el.createPlaylistModal);
        if (el.newPlaylistInput) el.newPlaylistInput.focus();
      }
    });
  }

  document.querySelectorAll('.audio-tab').forEach((tab) => {
    if (tab.id === 'btn-reset-audio') return;
    tab.addEventListener('click', () => {
      document.querySelectorAll('.audio-tab:not(#btn-reset-audio)').forEach((t) => t.classList.toggle('active', t === tab));
      document.querySelectorAll('.audio-panel').forEach((p) => p.classList.toggle('active', p.dataset.audioPanel === tab.dataset.audioTab));
    });
  });

  function createDropletSpring(el, opts) {
    opts = opts || {};
    const STIFFNESS = 0.12;
    const DAMPING = 0.68;
    const dir = opts.from === 'top' ? -1 : 1;
    const baseX = opts.baseX || '0px';

    let isOpen = false, animT = 0, velocity = 0, rafId = null;

    function render() {
      const translateY = Math.max(0, (1 - animT) * 100) * dir;
      const scaleX = 1 - velocity * 0.12;
      const scaleY = 1 + velocity * 0.12;
      el.style.transform = 'translate3d(' + baseX + ', ' + translateY + '%, 0) scale(' + scaleX + ', ' + scaleY + ')';
    }

    function isReduced() {
      return document.body.classList.contains('perf') ||
        (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    function step() {
      if (isOpen) {
        const force = (1 - animT) * STIFFNESS;
        velocity = (velocity + force) * DAMPING;
        animT += velocity;
        if (Math.abs(1 - animT) < 0.002 && Math.abs(velocity) < 0.002) {
          animT = 1;
          velocity = 0;
          render();
          rafId = null;
          if (opts.onOpened) opts.onOpened();
          return;
        }
      } else {
        velocity = (velocity - animT * 0.18) * 0.62;
        animT = Math.max(0, animT + velocity);
        if (animT <= 0.003) {
          animT = 0;
          velocity = 0;
          render();
          rafId = null;
          if (opts.onClosed) opts.onClosed();
          return;
        }
      }
      render();
      rafId = requestAnimationFrame(step);
    }

    function open() {
      if (isReduced()) {
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
        isOpen = true;
        animT = 1;
        velocity = 0;
        el.style.transition = 'transform 150ms ease';
        el.style.transform = 'translate3d(' + baseX + ', 0%, 0) scale(1, 1)';
        setTimeout(() => {
          if (isOpen) {
            el.style.transition = '';
            if (opts.onOpened) opts.onOpened();
          }
        }, 150);
        return;
      }
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      isOpen = true;
      el.style.transition = '';
      if (animT === 0) {
        velocity = 0;
        render();
      }
      rafId = requestAnimationFrame(step);
    }

    function close() {
      if (isReduced()) {
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
        isOpen = false;
        animT = 0;
        velocity = 0;
        el.style.transition = 'transform 150ms ease';
        el.style.transform = 'translate3d(' + baseX + ', ' + (100 * dir) + '%, 0) scale(1, 1)';
        setTimeout(() => {
          if (!isOpen) {
            el.style.transition = '';
            if (opts.onClosed) opts.onClosed();
          }
        }, 150);
        return;
      }
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      isOpen = false;
      el.style.transition = '';
      rafId = requestAnimationFrame(step);
    }

    function toggle(forceOpen) {
      const target = forceOpen !== undefined ? forceOpen : !isOpen;
      if (target) open();
      else close();
    }

    return {
      open,
      close,
      toggle,
      get isOpen() { return isOpen; },
      render,
      step
    };
  }
  window.createDropletSpring = createDropletSpring;

  function attachWheelStepCarousel(track, itemSelector) {
    if (!track || track._wheelStepBound) return;
    track._wheelStepBound = true;
    let activeIdx = 0;
    let scrollPos = 0;
    let targetRaf = null;
    let wheelDebounceTimer = null;

    function snapStep() {
      const items = itemSelector ? track.querySelectorAll(itemSelector) : track.children;
      if (!items.length) { targetRaf = null; return; }
      activeIdx = Math.max(0, Math.min(items.length - 1, activeIdx));
      scrollPos += (activeIdx - scrollPos) * 0.25;
      const targetItem = items[activeIdx];
      const targetOffset = targetItem ? (targetItem.offsetLeft - track.offsetLeft) : 0;
      const currentOffset = track.scrollLeft;
      const nextScroll = currentOffset + (targetOffset - currentOffset) * 0.25;
      track.scrollLeft = nextScroll;
      if (Math.abs(targetOffset - nextScroll) > 0.5) {
        targetRaf = requestAnimationFrame(snapStep);
      } else {
        track.scrollLeft = targetOffset;
        scrollPos = activeIdx;
        targetRaf = null;
      }
    }

    track.addEventListener('wheel', (e) => {
      const items = itemSelector ? track.querySelectorAll(itemSelector) : track.children;
      if (items.length <= 1) return;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 2) return;
      e.preventDefault();
      if (wheelDebounceTimer) return;
      wheelDebounceTimer = setTimeout(() => { wheelDebounceTimer = null; }, 65);

      if (delta > 0 && activeIdx < items.length - 1) {
        activeIdx++;
      } else if (delta < 0 && activeIdx > 0) {
        activeIdx--;
      }
      if (!targetRaf) targetRaf = requestAnimationFrame(snapStep);
    }, { passive: false });
  }
  window.attachWheelStepCarousel = attachWheelStepCarousel;

  var audioCard = document.querySelector('.audio-menu-card');
  if (audioCard) audioCard.addEventListener('click', (e) => e.stopPropagation());

  var wheelTracks = audioCard ? audioCard.querySelectorAll('.preset-wheel, .buffer-wheel, .carousel-track, .audio-presets-wheel, [data-carousel]') : [];
  wheelTracks.forEach(tr => attachWheelStepCarousel(tr));
  if (el.presetsContainer) attachWheelStepCarousel(el.presetsContainer, '.preset-chip');

  function syncSleepTimerButtons(value) {
    if (!el.sleepTimerStatus) return;
    const panel = el.sleepTimerStatus.closest('.audio-panel');
    if (panel) {
      panel.querySelectorAll('[data-sleep-minutes], .sleep-min-pill').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.sleepMinutes === value);
      });
    }
    document.querySelectorAll('.sleep-min-pill').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.sleepMinutes === value);
    });
  }

  function updateSleepTimerUI() {
    const progEl = document.getElementById('sleep-timer-progress');
    if (!el.sleepTimerStatus) {
      if (progEl) progEl.style.width = '0%';
      return;
    }
    if (!state.sleepTimer) {
      el.sleepTimerStatus.textContent = '00:00';
      el.sleepTimerStatus.classList.remove('active');
      syncSleepTimerButtons(null);
      if (progEl) progEl.style.width = '0%';
      return;
    }
    el.sleepTimerStatus.classList.add('active');
    if (state.sleepTimer.mode === 'end') {
      el.sleepTimerStatus.textContent = 'End of track';
      syncSleepTimerButtons('end');
      if (progEl) progEl.style.width = '100%';
      return;
    }
    syncSleepTimerButtons(String(state.sleepTimer.minutes));
    const left = Math.max(0, state.sleepTimer.endsAt - Date.now());
    const totalMs = (state.sleepTimer.minutes || 1) * 60000;
    const mins = Math.floor(left / 60000);
    const secs = Math.floor((left % 60000) / 1000);
    el.sleepTimerStatus.textContent = `${mins}:${String(secs).padStart(2, '0')}`;
    if (progEl) progEl.style.width = Math.min(100, (left / totalMs) * 100).toFixed(1) + '%';
  }

  function fadeOutAndPause() {
    const from = state.isMuted ? 0 : state.volume;
    if (!from || !audioEngine || !audioEngine.setVolume) {
      pauseSmooth();
      return;
    }
    const started = Date.now();
    const step = () => {
      const p = Math.min(1, (Date.now() - started) / 4000);
      const k = Math.max(0, 1 - p);
      audioEngine.setVolume(Math.round(from * k), state.isMuted);
      if (k < 1) {
        requestAnimationFrame(step);
        return;
      }
      pauseSmooth();
      audioEngine.setVolume(state.volume, state.isMuted);
    };
    step();
  }

  function setSleepTimer(value) {
    if (sleepTimerInterval) {
      clearInterval(sleepTimerInterval);
      sleepTimerInterval = null;
    }
    if (value === 'off') {
      state.sleepTimer = null;
      updateSleepTimerUI();
      return;
    }
    if (value === 'end') {
      state.sleepTimer = { mode: 'end' };
      updateSleepTimerUI();
      return;
    }
    const minutes = Number(value);
    if (!Number.isFinite(minutes) || minutes <= 0) return;
    state.sleepTimer = { mode: 'minutes', minutes, endsAt: Date.now() + minutes * 60000 };
    updateSleepTimerUI();
    sleepTimerInterval = setInterval(() => {
      if (!state.sleepTimer || state.sleepTimer.mode !== 'minutes') return;
      if (state.sleepTimer.endsAt > Date.now()) {
        updateSleepTimerUI();
        return;
      }
      clearInterval(sleepTimerInterval);
      sleepTimerInterval = null;
      state.sleepTimer = null;
      updateSleepTimerUI();
      fadeOutAndPause();
    }, 1000);
  }

  if (el.sleepTimerStatus) {
    const sleepPanel = el.sleepTimerStatus.closest('.audio-panel');
    if (sleepPanel) {
      sleepPanel.querySelectorAll('[data-sleep-minutes]').forEach((btn) => {
        btn.addEventListener('click', () => setSleepTimer(btn.dataset.sleepMinutes));
      });
    }
  }

  var btnSleepAdd5 = document.getElementById('btn-sleep-add-5');
  if (btnSleepAdd5) {
    btnSleepAdd5.addEventListener('click', () => {
      if (state.sleepTimer?.mode === 'minutes') {
        state.sleepTimer.endsAt += 5 * 60000;
        state.sleepTimer.minutes += 5;
      } else {
        setSleepTimer(5);
      }
      updateSleepTimerUI();
    });
  }

  document.addEventListener('click', (e) => {
    const add5 = e.target.closest('#btn-sleep-add-5');
    if (add5) {
      if (state.sleepTimer?.mode === 'minutes') {
        state.sleepTimer.endsAt += 5 * 60000;
        state.sleepTimer.minutes += 5;
      } else {
        setSleepTimer(5);
      }
      updateSleepTimerUI();
    }
  });

  if (el.themeModeBtns) {
    el.themeModeBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        state.themeMode = btn.dataset.themeMode;
        localStorage.setItem('riff_theme_mode', state.themeMode);
        updateThemeFromState();
      });
    });
  }

  if (el.themeSwatches) {
    el.themeSwatches.forEach(sw => {
      sw.addEventListener('click', () => {
        state.themeAccent = sw.dataset.color;
        localStorage.setItem('riff_theme_accent', state.themeAccent);
        if (state.themeMode === 'auto') {
          const targetMode = currentEffectiveMode || 'dark';
          state.themeMode = targetMode;
          localStorage.setItem('riff_theme_mode', targetMode);
        }
        updateThemeFromState();
      });
    });
  }

  if (el.customColorInput) {
    const applyCustomAccent = (value) => {
      if (!/^#[0-9a-f]{6}$/i.test(value)) return;
      state.themeAccent = value.toLowerCase();
      localStorage.setItem('riff_theme_accent', state.themeAccent);
      if (state.themeMode === 'auto') {
        const targetMode = currentEffectiveMode || 'dark';
        state.themeMode = targetMode;
        localStorage.setItem('riff_theme_mode', targetMode);
      }
      updateThemeFromState();
      if (el.themeSwatches) el.themeSwatches.forEach(sw => sw.classList.remove('active'));
    };
    el.customColorInput.addEventListener('input', (e) => applyCustomAccent(e.target.value));
    el.customColorInput.addEventListener('change', (e) => applyCustomAccent(e.target.value));
  }

  if (el.sliderHue) {
    el.sliderHue.addEventListener('input', (e) => {
      const h = parseInt(e.target.value, 10);
      if (el.valHue) el.valHue.textContent = h + '°';
    });
    el.sliderHue.addEventListener('change', (e) => {
      const h = parseInt(e.target.value, 10);
      if (el.valHue) el.valHue.textContent = h + '°';
      state.themeAccent = hslToHex(h, 65, 55);
      localStorage.setItem('riff_theme_accent', state.themeAccent);
      if (state.themeMode === 'auto') {
        const targetMode = currentEffectiveMode || 'dark';
        state.themeMode = targetMode;
        localStorage.setItem('riff_theme_mode', targetMode);
      }
      updateThemeFromState();
      if (el.themeSwatches) el.themeSwatches.forEach(sw => sw.classList.remove('active'));
    });
  }

  if (el.sliderIntensity) {
    el.sliderIntensity.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      if (el.valIntensity) el.valIntensity.textContent = val + '%';
    });
    el.sliderIntensity.addEventListener('change', (e) => {
      const val = parseInt(e.target.value, 10);
      state.themeIntensity = val;
      document.body.classList.toggle('intensity-zero', state.themeIntensity < 5);
      if (el.valIntensity) el.valIntensity.textContent = val + '%';
      localStorage.setItem('riff_theme_intensity', val.toString());
      if (state.themeMode === 'auto') {
        const targetMode = currentEffectiveMode || 'dark';
        state.themeMode = targetMode;
        localStorage.setItem('riff_theme_mode', targetMode);
      }
      updateThemeFromState();
    });
  }

  if (el.sliderBrightness) {
    el.sliderBrightness.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      if (el.valBrightness) el.valBrightness.textContent = val + '%';
    });
    el.sliderBrightness.addEventListener('change', (e) => {
      const val = parseInt(e.target.value, 10);
      state.themeBrightness = val;
      if (el.valBrightness) el.valBrightness.textContent = val + '%';
      localStorage.setItem('riff_theme_brightness', val.toString());
      if (state.themeMode === 'auto') {
        const targetMode = currentEffectiveMode || 'dark';
        state.themeMode = targetMode;
        localStorage.setItem('riff_theme_mode', targetMode);
      }
      updateThemeFromState();
    });
  }

  function applyTrackRowHeight(val) {
    const v = parseInt(val || localStorage.getItem('riff_track_row_height') || '64', 10);
    const coverSize = Math.max(34, Math.round(v * 0.72));
    document.documentElement.style.setProperty('--riff-track-row-height', `${v}px`);
    document.documentElement.style.setProperty('--riff-track-cover-size', `${coverSize}px`);
  }
  applyTrackRowHeight();

  function ensureTrackRowHeightSliderDOM() {
    if (document.getElementById('slider-track-row-height')) return;
    const fontRow = document.getElementById('setting-interface-font') || document.getElementById('setting-art-font-row');
    const targetParent = fontRow ? fontRow.parentNode : document.querySelector('#view-settings .settings-section[data-cat="interface"] .m3-group');
    if (!targetParent) return;

    const curH = parseInt(localStorage.getItem('riff_track_row_height') || '64', 10);
    const item = document.createElement('div');
    item.className = 'setting-item';
    item.id = 'setting-track-row-height';
    item.innerHTML = `
      <div class="setting-item-top">
        <span class="setting-name" data-i18n>Track card size</span>
        <span class="setting-value" id="val-track-row-height">${curH}px</span>
      </div>
      <input type="range" class="theme-brightness-slider pill-range" id="slider-track-row-height" min="48" max="84" step="2" value="${curH}">
      <div class="setting-hints"><span>Compact (48px)</span><span>Default (64px)</span><span>Spacious (84px)</span></div>
    `;

    if (fontRow && fontRow.nextSibling) {
      targetParent.insertBefore(item, fontRow.nextSibling);
    } else {
      targetParent.appendChild(item);
    }

    const slider = item.querySelector('#slider-track-row-height');
    const valEl = item.querySelector('#val-track-row-height');
    if (slider) {
      if (typeof updateRangeProg === 'function') updateRangeProg(slider);
      const onRowHeightInput = (e) => {
        const v = parseInt(e.target.value, 10);
        if (valEl) valEl.textContent = `${v}px`;
        if (typeof updateRangeProg === 'function') updateRangeProg(e.target);
        localStorage.setItem('riff_track_row_height', v.toString());
        applyTrackRowHeight(v);
      };
      slider.addEventListener('input', onRowHeightInput);
      slider.addEventListener('change', onRowHeightInput);
    }
    if (typeof enhanceSliders === 'function') enhanceSliders(item);
  }
  ensureTrackRowHeightSliderDOM();

  const NAV_ANIM_SVGS = {
    home: '<svg class="tg-nav-ico riff-home-ico" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path class="tg-stroke tg-hide-on-fill home-stroke" d="M3.2 8.4C2.75 9.25 2.75 10.25 2.75 12.25V13.6C2.75 17.1 2.75 18.85 3.8 19.95C4.85 21.05 6.55 21.05 10 21.05H14C17.45 21.05 19.15 21.05 20.2 19.95C21.25 18.85 21.25 17.1 21.25 13.6V12.25C21.25 10.25 21.25 9.25 20.8 8.4C20.33 7.55 19.48 7.02 17.78 5.96L15.95 4.82C14.1 3.67 13.15 3.1 12 3.1C10.85 3.1 9.9 3.67 8.05 4.82L6.22 5.96C4.52 7.02 3.67 7.55 3.2 8.4Z"/><path class="tg-stroke tg-hide-on-fill tg-home-door home-door" d="M12 14.75V17.75"/><path class="tg-fill tg-home-fill home-fill" fill-rule="evenodd" clip-rule="evenodd" d="M2.5192 7.82274C2 8.77128 2 9.91549 2 12.2039V13.725C2 17.6258 2 19.5763 3.17157 20.7881C4.34315 22 6.22876 22 10 22H14C17.7712 22 19.6569 22 20.8284 20.7881C22 19.5763 22 17.6258 22 13.725V12.2039C22 9.91549 22 8.77128 21.4808 7.82274C20.9616 6.87421 20.0131 6.28551 18.116 5.10812L16.116 3.86687C14.1106 2.62229 13.1079 2 12 2C10.8921 2 9.88939 2.62229 7.88403 3.86687L5.88403 5.10813C3.98695 6.28551 3.0384 6.87421 2.5192 7.82274ZM11.25 18C11.25 18.4142 11.5858 18.75 12 18.75C12.4142 18.75 12.75 18.4142 12.75 18V15C12.75 14.5858 12.4142 14.25 12 14.25C11.5858 14.25 11.25 14.5858 11.25 15V18Z"/></svg>',
    library: '<svg class="tg-nav-ico" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect class="tg-stroke tg-fillable tg-lib-1" x="4" y="4.5" width="3.6" height="15.5" rx="1.3"/><rect class="tg-stroke tg-fillable tg-lib-2" x="10.2" y="3.2" width="3.6" height="16.8" rx="1.3"/><rect class="tg-stroke tg-fillable tg-lib-3" x="16.4" y="5.5" width="3.6" height="14.5" rx="1.3"/></svg>',
    favorites: '<svg class="tg-nav-ico" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><g class="tg-fav-heart"><path class="tg-stroke tg-hide-on-fill" d="M12 20.6l-1.35-1.23C5.6 14.8 2.5 11.98 2.5 8.5A5.2 5.2 0 0 1 7.7 3.3c1.66 0 3.25.78 4.3 2.02A5.56 5.56 0 0 1 16.3 3.3a5.2 5.2 0 0 1 5.2 5.2c0 3.48-3.1 6.3-8.15 10.87L12 20.6Z"/><path class="tg-fill tg-fav-fill" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35Z"/></g><path class="tg-spark" d="M4.2 3.2L5.6 4.6M19.8 3.2L18.4 4.6M2.4 13.4L4.2 12.8M21.6 13.4L19.8 12.8"/></svg>',
    queue: '<svg class="tg-nav-ico" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect class="tg-stroke tg-fillable tg-q1" x="3.5" y="5" width="17" height="2.4" rx="1.2"/><rect class="tg-stroke tg-fillable tg-q2" x="3.5" y="10.6" width="14" height="2.4" rx="1.2"/><rect class="tg-stroke tg-fillable tg-q3" x="3.5" y="16.2" width="9.5" height="2.4" rx="1.2"/><path class="tg-stroke tg-fillable tg-qp" d="M16 14.2L20.8 17L16 19.8Z"/></svg>',
    history: '<svg class="tg-nav-ico" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><g class="tg-h-ring"><circle class="tg-fill" cx="12" cy="12" r="9.4"/><path class="tg-stroke tg-hide-on-fill" d="M3.2 12a8.8 8.8 0 1 0 2.5-6.1L3.2 8.4"/><path class="tg-stroke tg-hide-on-fill" d="M3.2 4.2v4.2h4.2"/></g><line class="tg-cut tg-cut-on-active tg-h-min" x1="12" y1="12" x2="12" y2="6.8"/><line class="tg-cut tg-cut-on-active tg-h-min tg-h-hr" x1="12" y1="12" x2="15.8" y2="14.2"/></svg>',
    presets: '<svg class="tg-nav-ico" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><line class="tg-stroke" x1="5.5" y1="4" x2="5.5" y2="20"/><line class="tg-stroke" x1="12" y1="4" x2="12" y2="20"/><line class="tg-stroke" x1="18.5" y1="4" x2="18.5" y2="20"/><circle class="tg-knob tg-p1" cx="5.5" cy="15" r="2.3"/><circle class="tg-knob tg-p2" cx="12" cy="9" r="2.3"/><circle class="tg-knob tg-p3" cx="18.5" cy="14" r="2.3"/></svg>',
    local: '<svg class="tg-nav-ico" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path class="tg-stroke tg-hide-on-fill" d="M3 7.5A2.5 2.5 0 0 1 5.5 5h4.1l1.8 2h7.1A2.5 2.5 0 0 1 21 9.5V17.5A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5Z"/><rect class="tg-stroke tg-fillable tg-f-sheet" x="7.5" y="7.5" width="9" height="4.2" rx="1.2"/><path class="tg-stroke tg-fillable tg-f-flap" d="M2.8 10.5A2 2 0 0 1 4.8 8.5h14.4a2 2 0 0 1 2 2v7A2.5 2.5 0 0 1 18.7 20H5.3a2.5 2.5 0 0 1-2.5-2.5Z"/></svg>',
    search: '<svg class="tg-nav-ico" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><g class="tg-s-glass"><circle class="tg-stroke" cx="11" cy="11" r="7.2"/><line class="tg-stroke" x1="16.5" y1="16.5" x2="20.8" y2="20.8"/></g></svg>',
    settings: '<svg class="tg-nav-ico" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><g class="tg-g-wheel"><path class="tg-stroke tg-fillable" d="M10.3 3.2h3.4l.6 2.1c.5.2 1 .4 1.5.7l2-1 2.4 2.4-1 2c.3.5.5 1 .7 1.5l2.1.6v3.4l-2.1.6c-.2.5-.4 1-.7 1.5l1 2-2.4 2.4-2-1c-.5.3-1 .5-1.5.7l-.6 2.1h-3.4l-.6-2.1c-.5-.2-1-.4-1.5-.7l-2 1-2.4-2.4 1-2c-.3-.5-.5-1-.7-1.5l-2.1-.6v-3.4l2.1-.6c.2-.5.4-1 .7-1.5l-1-2 2.4-2.4 2 1c.5-.3 1-.5 1.5-.7l.6-2.1Z"/></g><circle class="tg-cut tg-cut-on-active tg-g-core" cx="12" cy="12" r="3"/></svg>'
  };

  function navAnimKind(btn) {
    if (!btn) return '';
    const v = String(btn.dataset.view || btn.dataset.tab || btn.dataset.nav || btn.dataset.libFilter || '').toLowerCase();
    const id = String(btn.id || '').toLowerCase();
    if (id === 'btn-open-settings' || id === 'btn-mobile-nav-search') return '';
    const txt = String(btn.title || btn.getAttribute('aria-label') || btn.textContent || '').toLowerCase();
    if (v === 'discover' || v === 'home' || id.includes('home') || id.includes('discover')) return 'home';
    if (v === 'search' || id.includes('search') && !id.includes('clear') && !id.includes('lib-search')) return 'search';
    if (v === 'favorites' || v === 'liked' || id.includes('favorite') || id.includes('liked')) return 'favorites';
    if (v === 'albums' || v === 'library' || v === 'playlists' || id.includes('album') || id.includes('library') || id.includes('playlists-drawer')) return 'library';
    if (v === 'local' || id.includes('nav-local')) return 'local';
    if (v === 'queue' || id.includes('queue')) return 'queue';
    if (v === 'history' || id.includes('history')) return 'history';
    if (v === 'presets' || id.includes('preset')) return 'presets';
    if (v === 'settings' || id === 'nav-settings' || id === 'btn-sb-settings' || txt.includes('setting')) return 'settings';
    if (txt.includes('home') || txt.includes('главн')) return 'home';
    if (txt.includes('library') || txt.includes('библиот') || txt.includes('album') || txt.includes('playlist')) return 'library';
    if (txt.includes('queue') || txt.includes('очеред')) return 'queue';
    if (txt.includes('preset') || txt.includes('пресет')) return 'presets';
    if (txt.includes('history') || txt.includes('истор')) return 'history';
    if (txt.includes('fav') || txt.includes('liked') || txt.includes('любим')) return 'favorites';
    if (txt.includes('search') || txt.includes('поиск')) return 'search';
    return '';
  }

  function navAnimPlay(btn) {
    if (!btn || document.body.classList.contains('perf')) return;
    clearTimeout(btn._navAnimT);
    if (btn._navAnimRaf) {
      cancelAnimationFrame(btn._navAnimRaf);
      btn._navAnimRaf = 0;
    }
    btn.classList.remove('nav-anim-play');
    btn._navAnimRaf = requestAnimationFrame(() => {
      btn._navAnimRaf = 0;
      if (!btn.isConnected) return;
      btn.classList.add('nav-anim-play');
      btn._navAnimT = setTimeout(() => btn.classList.remove('nav-anim-play'), 620);
    });
  }
  window.navAnimPlay = navAnimPlay;

  function navUpgradeBtn(btn, forceKind) {
    if (!btn || btn.closest('#view-settings') || btn.closest('.mkt-wrap')) return;
    if (btn.id === 'nav-discover' || btn.querySelector('img')) return;
    const kind = forceKind || btn.dataset.navKind || navAnimKind(btn);
    if (!kind || !NAV_ANIM_SVGS[kind]) return;
    if (kind === 'home' && btn.id === 'btn-top-search-home' && localStorage.getItem('riff_home_icon_riff') === 'true') {
      btn.innerHTML = RIFF_FLAME_SVG;
      return;
    }
    btn.dataset.tgNav = '1';
    btn.dataset.navKind = kind;
    if (btn.classList.contains('mobile-nav-btn') || btn.closest('#mobile-bottom-nav')) {
      btn.style.removeProperty('background');
      btn.style.removeProperty('background-color');
      btn.style.removeProperty('background-image');
    }
    const existing = btn.querySelector('svg.tg-nav-ico');
    if (existing && existing.dataset.tgKind === kind) return;
    const tpl = document.createElement('span');
    tpl.innerHTML = NAV_ANIM_SVGS[kind];
    const svg = tpl.firstElementChild;
    svg.dataset.tgKind = kind;
    const host = btn.querySelector('.nav-indicator') || btn;
    const oldIco = host.querySelector('svg, .material-symbols-rounded, .material-symbols-outlined, .material-symbols-sharp, .ms-injected-icon');
    if (oldIco) oldIco.replaceWith(svg);
    else if (btn.id === 'btn-top-search-home') btn.innerHTML = '', btn.appendChild(svg);
    else host.prepend(svg);
  }

  function navUpgrade() {
    const selectors = [
      '#btn-top-search-home',
      '#sidebar .nav-item:not(#nav-discover)',
      '#sidebar .rail-icon-btn',
      '#sb-bottom-icon-bar .sb-bottom-icon-btn',
      '#sb-lib-tabs-icons .sb-lib-icon-tab',
      '#btn-toggle-queue-panel',
      'nav button[data-view]',
      'nav button[data-tab]',
      '[class*="mob-nav"] button',
      '[class*="mobile-nav"] button',
      '[class*="bottom-nav"] button',
      '[id*="mob-nav"] button',
      '[id*="mobile-nav"] button',
      '[id*="bottom-nav"] button'
    ];
    const seen = new Set();
    document.querySelectorAll(selectors.join(',')).forEach((btn) => {
      if (!btn || seen.has(btn)) return;
      seen.add(btn);
      if (btn.id === 'btn-sb-new-playlist' || btn.id === 'btn-rail-expand-lib' || btn.id === 'btn-open-settings' || btn.id === 'btn-mobile-nav-search') return;
      navUpgradeBtn(btn);
    });
    const topBtn = document.getElementById('btn-top-search-home');
    if (topBtn) topBtn.classList.toggle('active', state.currentView === 'discover');
  }
  window.navUpgrade = navUpgrade;

  function navAnimInit() {
    navUpgrade();
    if (!window._tgNavClickBound) {
      window._tgNavClickBound = true;
      document.addEventListener('click', (ev) => {
        const btn = ev.target && ev.target.closest ? ev.target.closest('[data-tg-nav="1"]') : null;
        if (btn) navAnimPlay(btn);
      }, true);
    }
  }
  window.navAnimInit = navAnimInit;

  function syncHomeIcons() {
    navUpgrade();
  }
  window.syncHomeIcons = syncHomeIcons;

  function fixSettingsTopbar(force) {
    const root = document.getElementById('view-settings');
    if (!root) return;
    if (!force && root._topbarFixed) return;
    root._topbarFixed = true;
    const stopSet = new Set([root, root.querySelector('.settings-view'), root.querySelector('.settings-layout'), root.querySelector('.settings-pane'), document.body, document.documentElement]);
    const bars = new Set();
    document.querySelectorAll('#view-settings header, #view-settings [class*="topbar"], #view-settings [class*="top-bar"], #view-settings [class*="settings-header"], #view-settings [class*="settings-bar"], #view-settings [class*="mobile-header"], #view-settings [class*="mob-header"], [id*="settings"][id*="header"], [id*="settings"][id*="topbar"]').forEach((n) => {
      if (!stopSet.has(n) && !n.closest('.m3-group') && !n.closest('.setting-item')) bars.add(n);
    });
    root.querySelectorAll('button').forEach((b) => {
      if (b.closest('.m3-group') || b.closest('.setting-item') || b.closest('.settings-nav') || b.closest('.ct-head') || b.closest('.mkt-wrap')) return;
      const meta = ((b.id || '') + ' ' + (b.className || '') + ' ' + (b.getAttribute('aria-label') || '') + ' ' + (b.title || '') + ' ' + (b.textContent || '')).toLowerCase();
      const html = (b.innerHTML || '').toLowerCase();
      const isBack = meta.includes('back') || html.includes('arrow_back') || html.includes('chevron_left') || html.includes('15 18 9 12 15 6') || html.includes('12 19 5 12 12 5') || html.includes('19 12 5 12');
      if (!isBack) return;
      let p = b.parentElement;
      while (p && !stopSet.has(p) && !p.classList.contains('settings-section')) {
        bars.add(p);
        p = p.parentElement;
      }
    });
    bars.forEach((bar) => {
      bar.style.setProperty('background', 'transparent', 'important');
      bar.style.setProperty('background-color', 'transparent', 'important');
      bar.style.setProperty('background-image', 'none', 'important');
      bar.style.setProperty('backdrop-filter', 'none', 'important');
      bar.style.setProperty('-webkit-backdrop-filter', 'none', 'important');
      bar.style.setProperty('border', 'none', 'important');
      bar.style.setProperty('border-bottom', 'none', 'important');
      bar.style.setProperty('box-shadow', 'none', 'important');
    });
  }
  window.fixSettingsTopbar = fixSettingsTopbar;

  function applyHomeButtonIcon() {
    syncHomeIcons();
  }
  window.applyHomeButtonIcon = applyHomeButtonIcon;

  function ensureRiffHomeIconSettingDOM() {
    if (document.getElementById('setting-riff-home-icon')) return;
    const refItem = document.getElementById('setting-top-moment-icon') || document.getElementById('setting-track-row-height') || document.getElementById('setting-interface-font');
    if (!refItem || !refItem.parentNode) return;

    const isRiff = localStorage.getItem('riff_home_icon_riff') === 'true';
    const item = document.createElement('div');
    item.className = 'setting-item';
    item.id = 'setting-riff-home-icon';
    item.innerHTML = `
      <div class="setting-item-top" style="align-items: center;">
        <span class="setting-name" data-i18n>Riff logo on Home button</span>
        <button type="button" class="effect-switch-btn ${isRiff ? 'active' : ''}" id="btn-setting-riff-home-icon">
          <span class="thumb"></span>
        </button>
      </div>
    `;

    refItem.parentNode.insertBefore(item, refItem.nextSibling);

    const btnSwitch = item.querySelector('#btn-setting-riff-home-icon');
    if (btnSwitch) {
      btnSwitch.onclick = () => {
        const next = !btnSwitch.classList.contains('active');
        btnSwitch.classList.toggle('active', next);
        localStorage.setItem('riff_home_icon_riff', String(next));
        applyHomeButtonIcon();
      };
    }
  }
  window.ensureRiffHomeIconSettingDOM = ensureRiffHomeIconSettingDOM;
  ensureRiffHomeIconSettingDOM();
  applyHomeButtonIcon();

  var cachedDuckData = null;
  var duckFetchPromise = null;
  var lottieLibPromise = null;
  var aboutSupportLottieAnim = null;
  var aboutSupportObserver = null;
  var aboutSupportPollInterval = null;

  function getLottieLibrary() {
    if (window.lottie) return Promise.resolve(window.lottie);
    if (window.bodymovin) return Promise.resolve(window.bodymovin);
    if (lottieLibPromise) return lottieLibPromise;

    lottieLibPromise = new Promise(async (resolve) => {
      try {
        const cached = localStorage.getItem('riff_lottie_lib_cache');
        if (cached && cached.length > 1000) {
          const s = document.createElement('script');
          s.textContent = cached;
          document.head.appendChild(s);
          if (window.lottie || window.bodymovin) {
            resolve(window.lottie || window.bodymovin);
            return;
          }
        }
      } catch (_) {}

      const localSources = ['../../assets/lottie.min.js', 'assets/lottie.min.js'];
      for (const src of localSources) {
        try {
          const ok = await new Promise((resOk) => {
            const s = document.createElement('script');
            s.src = src;
            s.onload = () => resOk(true);
            s.onerror = () => { s.remove(); resOk(false); };
            document.head.appendChild(s);
          });
          if (ok && (window.lottie || window.bodymovin)) {
            resolve(window.lottie || window.bodymovin);
            return;
          }
        } catch (_) {}
      }

      const cdnSources = [
        'https://cdnjs.cloudflare.com/ajax/libs/bodymovin/5.12.2/lottie.min.js',
        'https://cdn.jsdelivr.net/npm/lottie-web@5.12.2/build/player/lottie.min.js',
        'https://cdnjs.cloudflare.com/ajax/libs/bodymovin/5.12.2/lottie_light.min.js'
      ];
      for (const cdnUrl of cdnSources) {
        try {
          const res = await fetch(cdnUrl, { cache: 'force-cache' });
          if (res.ok) {
            const code = await res.text();
            if (code && code.length > 1000) {
              const s = document.createElement('script');
              s.textContent = code;
              document.head.appendChild(s);
              try { localStorage.setItem('riff_lottie_lib_cache', code); } catch (_) {}
              if (window.lottie || window.bodymovin) {
                resolve(window.lottie || window.bodymovin);
                return;
              }
            }
          }
        } catch (_) {}
      }

      for (const cdnUrl of cdnSources) {
        try {
          const ok = await new Promise((resOk) => {
            const s = document.createElement('script');
            s.src = cdnUrl;
            s.onload = () => resOk(true);
            s.onerror = () => { s.remove(); resOk(false); };
            document.head.appendChild(s);
          });
          if (ok && (window.lottie || window.bodymovin)) {
            resolve(window.lottie || window.bodymovin);
            return;
          }
        } catch (_) {}
      }

      resolve(window.lottie || window.bodymovin || null);
    });

    return lottieLibPromise;
  }

  try { setTimeout(() => getLottieLibrary().catch(() => {}), 100); } catch (_) {}

  async function loadDuckData() {
    if (cachedDuckData) return cachedDuckData;
    if (duckFetchPromise) return duckFetchPromise;

    duckFetchPromise = (async () => {
      const candidatePaths = [
        new URL('../../assets/duck.json', window.location.href).href,
        '../../assets/duck.json',
        '../assets/duck.json',
        './assets/duck.json',
        'assets/duck.json',
        '/assets/duck.json'
      ];

      for (const p of candidatePaths) {
        try {
          const resp = await fetch(p);
          if (resp.ok || (resp.status === 0 && resp.type !== 'error')) {
            const txt = await resp.text();
            if (txt && txt.trim().startsWith('{')) {
              const parsed = JSON.parse(txt);
              if (parsed && (parsed.v || parsed.layers || parsed.op)) {
                cachedDuckData = parsed;
                return cachedDuckData;
              }
            }
          }
        } catch (_) {}

        try {
          const xhrResult = await new Promise((resXhr) => {
            const xhr = new XMLHttpRequest();
            xhr.open('GET', p, true);
            xhr.onload = () => {
              if ((xhr.status === 200 || xhr.status === 0) && xhr.responseText && xhr.responseText.trim().startsWith('{')) {
                try {
                  const parsed = JSON.parse(xhr.responseText);
                  if (parsed && (parsed.v || parsed.layers || parsed.op)) {
                    resXhr(parsed);
                    return;
                  }
                } catch (_) {}
              }
              resXhr(null);
            };
            xhr.onerror = () => resXhr(null);
            xhr.send();
          });
          if (xhrResult) {
            cachedDuckData = xhrResult;
            return cachedDuckData;
          }
        } catch (_) {}
      }
      return null;
    })();

    const res = await duckFetchPromise;
    duckFetchPromise = null;
    return res;
  }

  function isAboutTabActive() {
    const sec = document.getElementById('settings-section-about');
    if (!sec) return false;
    if (sec.classList.contains('cat-hidden') || sec.style.display === 'none') return false;
    const viewSettings = document.getElementById('view-settings');
    if (viewSettings && !viewSettings.classList.contains('active')) return false;
    return true;
  }

  function updateAboutSupportLottieState(isAboutActive) {
    if (!aboutSupportLottieAnim) return;
    const active = typeof isAboutActive === 'boolean' ? isAboutActive : isAboutTabActive();
    if (active && !document.hidden) {
      aboutSupportLottieAnim.play();
    } else {
      aboutSupportLottieAnim.pause();
    }
  }

  async function initAboutSupportLottie() {
    const wrap = document.getElementById('support-me-lottie-wrap');
    if (!wrap) return;
    if (aboutSupportLottieAnim) {
      updateAboutSupportLottieState(isAboutTabActive());
      return;
    }

    const [lottie, duckData] = await Promise.all([
      getLottieLibrary(),
      loadDuckData()
    ]);

    if (!lottie || !duckData) {
      if (!duckData && !aboutSupportPollInterval) {
        aboutSupportPollInterval = setInterval(async () => {
          if (!isAboutTabActive()) return;
          const data = await loadDuckData();
          if (data) {
            clearInterval(aboutSupportPollInterval);
            aboutSupportPollInterval = null;
            initAboutSupportLottie();
          }
        }, 2500);
      }
      return;
    }

    if (aboutSupportPollInterval) {
      clearInterval(aboutSupportPollInterval);
      aboutSupportPollInterval = null;
    }

    wrap.innerHTML = '';

    try {
      if (typeof lottie.setSubframe === 'function') {
        lottie.setSubframe(true);
      }
      aboutSupportLottieAnim = lottie.loadAnimation({
        container: wrap,
        renderer: 'svg',
        loop: true,
        autoplay: true,
        animationData: duckData,
        rendererSettings: {
          preserveAspectRatio: 'xMidYMid meet',
          progressiveLoad: false,
          hideOnTransparent: true,
          className: 'support-duck-lottie-svg'
        }
      });

      aboutSupportLottieAnim.setSpeed(1.0);

      if (!aboutSupportObserver) {
        aboutSupportObserver = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            if (!aboutSupportLottieAnim) return;
            if (entry.isIntersecting && !document.hidden && isAboutTabActive()) {
              aboutSupportLottieAnim.play();
            } else {
              aboutSupportLottieAnim.pause();
            }
          });
        }, { threshold: 0.05 });
        aboutSupportObserver.observe(wrap);
      }

      updateAboutSupportLottieState(isAboutTabActive());
    } catch (err) {
      console.warn('[Riff] Failed to load duck lottie animation:', err);
    }
  }

  function ensureAboutSupportDOM() {
    const aboutSec = document.getElementById('settings-section-about');
    if (!aboutSec) return;
    if (document.getElementById('support-me-group')) return;

    ensureAboutSupportStyles();

    const group = document.createElement('div');
    group.className = 'm3-group support-me-group';
    group.id = 'support-me-group';

    group.innerHTML = `
      <div class="setting-item support-me-card" id="support-me-card">
        <div class="support-me-lottie-wrap" id="support-me-lottie-wrap">
          <div class="support-lottie-placeholder" id="support-lottie-placeholder" title="Animated duck loading...">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
            </svg>
          </div>
        </div>
        <div class="support-me-content">
          <span class="support-me-title setting-name">Support me!</span>
          <span class="support-me-desc setting-hint">Riff is created and maintained by one person. If you enjoy using it, any small tip like $1 helps keep the project going!</span>
          <div class="support-me-actions">
            <a href="https://ko-fi.com/rootlesszen/" target="_blank" rel="noopener noreferrer" class="btn-pill-primary support-me-btn" id="btn-support-buy-coffee" style="text-decoration: none !important; border: none !important; outline: none !important;">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style="flex-shrink:0;">
                <path d="M20 3H4v10c0 2.21 1.79 4 4 4h6c2.21 0 4-1.79 4-4v-3h2c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 5h-2V5h2v3zM4 19h16v2H4z"/>
              </svg>
              <span>Buy a coffee</span>
            </a>
          </div>
        </div>
      </div>
    `;

    const m3Group = aboutSec.querySelector('.m3-group');
    const insertRef = (m3Group && m3Group.closest('.settings-group-collapse')) || m3Group;
    if (insertRef && insertRef.parentNode === aboutSec) {
      aboutSec.insertBefore(group, insertRef);
    } else if (m3Group && m3Group.parentNode) {
      m3Group.parentNode.insertBefore(group, m3Group);
    } else {
      aboutSec.appendChild(group);
    }

    const btnCoffee = group.querySelector('#btn-support-buy-coffee');
    if (btnCoffee) {
      btnCoffee.addEventListener('click', (e) => {
        const coffeeUrl = 'https://ko-fi.com/rootlesszen/';
        try {
          window.open(coffeeUrl, '_blank');
        } catch (_) {}
      });
    }

    initAboutSupportLottie();
  }
  ensureAboutSupportDOM();

  document.addEventListener('visibilitychange', () => {
    updateAboutSupportLottieState();
  });

  if (window.electronAPI && typeof window.electronAPI.onWindowVisibility === 'function') {
    window.electronAPI.onWindowVisibility((visible) => {
      updateAboutSupportLottieState(!!visible);
    });
  }

  function syncAllThemeToggleIndicators() {
    const groups = document.querySelectorAll('.theme-mode-toggle, .theme-mode-selector');
    const items = [];
    for (let i = 0; i < groups.length; i++) {
      const group = groups[i];
      let ind = group.querySelector('.theme-toggle-indicator');
      if (!ind) {
        ind = document.createElement('div');
        ind.className = 'theme-toggle-indicator';
        group.prepend(ind);
      }
      const activeBtn = group.querySelector('.theme-mode-btn.active');
      items.push({ ind, activeBtn });
    }
    const measures = [];
    for (let i = 0; i < items.length; i++) {
      const { ind, activeBtn } = items[i];
      if (!activeBtn) {
        measures.push({ ind, visible: false, dx: 0, w: 0 });
      } else {
        const w = activeBtn.offsetWidth;
        const dx = activeBtn.offsetLeft;
        measures.push({ ind, visible: w > 0, dx, w });
      }
    }
    for (let i = 0; i < measures.length; i++) {
      const m = measures[i];
      if (!m.visible) {
        if (m.ind._lastVis !== false) {
          m.ind._lastVis = false;
          m.ind.style.opacity = '0';
        }
      } else if (m.ind._lastVis !== true || m.ind._lastDx !== m.dx || m.ind._lastW !== m.w) {
        m.ind._lastVis = true;
        m.ind._lastDx = m.dx;
        m.ind._lastW = m.w;
        m.ind.style.opacity = '1';
        m.ind.style.transform = `translate3d(${m.dx}px, 0, 0)`;
        m.ind.style.width = `${m.w}px`;
      }
    }
  }
  window.syncAllThemeToggleIndicators = syncAllThemeToggleIndicators;
  window.addEventListener('resize', () => requestAnimationFrame(syncAllThemeToggleIndicators), { passive: true });
  document.addEventListener('click', (e) => {
    if (e.target && e.target.closest && e.target.closest('.theme-mode-btn')) {
      requestAnimationFrame(syncAllThemeToggleIndicators);
    }
  });

  [
    { btn: document.getElementById('font-opt-google'), key: 'google' },
    { btn: document.getElementById('font-opt-sf'), key: 'sf' },
    { btn: document.getElementById('font-opt-ubuntu'), key: 'ubuntu' },
    { btn: document.getElementById('font-opt-system'), key: 'system' },
    { btn: document.getElementById('font-opt-inter'), key: 'inter' }
  ].forEach(({ btn, key }) => {
    if (btn) {
      btn.addEventListener('click', () => {
        localStorage.setItem('riff_font', key);
        applyFont(key);
        requestAnimationFrame(syncAllThemeToggleIndicators);
      });
    }
  });
  applyFont(state.riffFont);
  requestAnimationFrame(syncAllThemeToggleIndicators);

  var isArtFont = localStorage.getItem('riff_art_font') !== '0';
  document.body.classList.toggle('art-font-on', isArtFont);
  var btnArtFont = document.getElementById('btn-art-font');
  if (btnArtFont) {
    btnArtFont.classList.toggle('active', isArtFont);
    btnArtFont.addEventListener('click', () => {
      const next = !document.body.classList.contains('art-font-on');
      document.body.classList.toggle('art-font-on', next);
      btnArtFont.classList.toggle('active', next);
      localStorage.setItem('riff_art_font', next ? '1' : '0');
    });
  }

  var npAlign = localStorage.getItem('riff_np_align') || 'left';
  var npAlignLeft = document.getElementById('np-align-left');
  var npAlignCenter = document.getElementById('np-align-center');
  var updateNpAlignUI = (val) => {
    document.body.classList.toggle('np-align-left', val === 'left');
    document.body.classList.toggle('np-align-center', val === 'center');
    if (npAlignLeft) npAlignLeft.classList.toggle('active', val === 'left');
    if (npAlignCenter) npAlignCenter.classList.toggle('active', val === 'center');
    localStorage.setItem('riff_np_align', val);
  };
  if (npAlignLeft) {
    npAlignLeft.addEventListener('click', () => updateNpAlignUI('left'));
  }
  if (npAlignCenter) {
    npAlignCenter.addEventListener('click', () => updateNpAlignUI('center'));
  }
  updateNpAlignUI(npAlign);

  var npToolbarPosSelect = document.getElementById('np-toolbar-pos-select');
  var applyNpToolbarPos = (pos) => {
    const valid = ['top-right', 'top-center', 'top-left', 'bottom-center', 'bottom-right', 'bottom-left', 'left-center', 'right-center'];
    const p = valid.includes(pos) ? pos : 'top-center';
    if (el.rightPanel) el.rightPanel.setAttribute('data-np-toolbar-pos', p);
    if (npToolbarPosSelect) npToolbarPosSelect.value = p;
    localStorage.setItem('riff_np_toolbar_pos', p);
  };
  applyNpToolbarPos(localStorage.getItem('riff_np_toolbar_pos') || 'top-center');
  if (npToolbarPosSelect) {
    npToolbarPosSelect.addEventListener('change', (e) => applyNpToolbarPos(e.target.value));
    setupSortDropdown('np-toolbar-pos-dropdown', 'np-toolbar-pos-trigger', 'np-toolbar-pos-menu', 'np-toolbar-pos-label', document.getElementById('np-toolbar-pos-select'));
  }

  var trackRowStyle = localStorage.getItem('riff_track_row_style') || 'default';
  var trackStyleDefault = document.getElementById('track-style-default');
  var trackStyleCompact = document.getElementById('track-style-compact');
  var updateTrackRowStyleUI = (val) => {
    const isCompact = val === 'compact';
    document.body.classList.toggle('track-rows-compact', isCompact);
    if (trackStyleDefault) trackStyleDefault.classList.toggle('active', !isCompact);
    if (trackStyleCompact) trackStyleCompact.classList.toggle('active', isCompact);
    localStorage.setItem('riff_track_row_style', val);
    if (state.currentView === 'playlist-detail' && state.currentPlaylistId) {
      openPlaylistDetail(state.currentPlaylistId);
    } else if (state.currentView === 'favorites' && typeof renderFavoritesView === 'function') {
      renderFavoritesView();
    }
  };
  if (trackStyleDefault) {
    trackStyleDefault.addEventListener('click', () => updateTrackRowStyleUI('default'));
  }
  if (trackStyleCompact) {
    trackStyleCompact.addEventListener('click', () => updateTrackRowStyleUI('compact'));
  }
  updateTrackRowStyleUI(trackRowStyle);

  var PLAYBAR_HARDCODED_SVGS = {
    shuffle: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke-width="1.5" class="solar solar-shuffle-linear"><path d="M2 17H5.60286C7.26213 17 8.09177 17 8.77953 16.6106C9.46728 16.2212 9.89413 15.5098 10.7478 14.087L13.2522 9.91303C14.1059 8.49021 14.5327 7.7788 15.2205 7.3894C15.9082 7 16.7379 7 18.3971 7H22M20 5L22 7L20 9" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor"/><path d="M2 7H6.66762C7.28299 7 7.59068 7 7.8746 7.05526C8.51417 7.17975 9.09582 7.50908 9.53163 7.99346C9.72509 8.20848 9.88339 8.47232 10.2 9M22 17H17.3324C16.717 17 16.4093 17 16.1254 16.9447C15.4858 16.8202 14.9042 16.4909 14.4684 16.0065C14.2749 15.7915 14.1166 15.5277 13.8 15M20 19L22 17L20 15" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor"/></svg>',
    repeat: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" class="solar solar-repeat-bold"><path d="M8.46967 2.46967C8.76256 2.17678 9.23744 2.17678 9.53033 2.46967L11.5303 4.46967C11.7448 4.68417 11.809 5.00676 11.6929 5.28701C11.5768 5.56727 11.3033 5.75 11 5.75H9C5.54822 5.75 2.75 8.54822 2.75 12C2.75 15.4517 5.54846 18.25 9.00028 18.25H9.5C9.91421 18.25 10.25 18.5858 10.25 19C10.25 19.4142 9.91421 19.75 9.5 19.75H9.00028C4.72011 19.75 1.25 16.2802 1.25 12C1.25 7.71979 4.71979 4.25 9 4.25H9.18934L8.46967 3.53033C8.17678 3.23744 8.17678 2.76256 8.46967 2.46967ZM13.75 5C13.75 4.58579 14.0858 4.25 14.5 4.25H15C19.2802 4.25 22.75 7.71979 22.75 12C22.75 16.2802 19.2802 19.75 15 19.75H14.8107L15.5303 20.4697C15.8232 20.7626 15.8232 21.2374 15.5303 21.5303C15.2374 21.8232 14.7626 21.8232 14.4697 21.5303L12.4697 19.5303C12.2552 19.3158 12.191 18.9932 12.3071 18.713C12.4232 18.4327 12.6967 18.25 13 18.25H15C18.4518 18.25 21.25 15.4518 21.25 12C21.25 8.54822 18.4518 5.75 15 5.75H14.5C14.0858 5.75 13.75 5.41421 13.75 5Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor"/></svg>',
    skipNext: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="22px" width="22px" fill="currentColor"><path d="M3.2 6.2c0-.85.92-1.39 1.66-.96l7.8 4.5c.74.43.74 1.5 0 1.92l-7.8 4.5c-.74.43-1.66-.11-1.66-.96V6.2zm9.5 0c0-.85.92-1.39 1.66-.96l7.8 4.5c.74.43.74 1.5 0 1.92l-7.8 4.5c-.74.43-1.66-.11-1.66-.96V6.2z"/></svg>',
    skipPrev: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="22px" width="22px" fill="currentColor"><path d="M20.8 6.2c0-.85-.92-1.39-1.66-.96l-7.8 4.5c-.74.43-.74 1.5 0 1.92l7.8 4.5c.74.43 1.66-.11 1.66-.96V6.2zm-9.5 0c0-.85-.92-1.39-1.66-.96l-7.8 4.5c-.74.43-.74 1.5 0 1.92l7.8 4.5c.74.43 1.66-.11 1.66-.96V6.2z"/></svg>'
  };

  function applyPlaybarHardcodedIcons() {
    const sBtn = document.getElementById('btn-shuffle');
    if (sBtn) {
      sBtn.querySelectorAll('.ms-injected-icon').forEach(n => n.remove());
      sBtn.innerHTML = PLAYBAR_HARDCODED_SVGS.shuffle;
    }
    const rBtn = document.getElementById('btn-repeat');
    if (rBtn) {
      rBtn.querySelectorAll('.ms-injected-icon').forEach(n => n.remove());
      rBtn.innerHTML = PLAYBAR_HARDCODED_SVGS.repeat;
    }
    const nBtn = document.getElementById('btn-next');
    if (nBtn) {
      nBtn.querySelectorAll('.ms-injected-icon').forEach(n => n.remove());
      nBtn.innerHTML = PLAYBAR_HARDCODED_SVGS.skipNext;
    }
    const pBtn = document.getElementById('btn-prev');
    if (pBtn) {
      pBtn.querySelectorAll('.ms-injected-icon').forEach(n => n.remove());
      pBtn.innerHTML = PLAYBAR_HARDCODED_SVGS.skipPrev;
    }
    const tsBtn = document.getElementById('btn-tvk-shuffle');
    if (tsBtn) {
      tsBtn.querySelectorAll('.ms-injected-icon').forEach(n => n.remove());
      tsBtn.innerHTML = PLAYBAR_HARDCODED_SVGS.shuffle;
    }
    const trBtn = document.getElementById('btn-tvk-repeat');
    if (trBtn) {
      trBtn.querySelectorAll('.ms-injected-icon').forEach(n => n.remove());
      trBtn.innerHTML = PLAYBAR_HARDCODED_SVGS.repeat;
    }
    const tnBtn = document.getElementById('btn-tvk-next');
    if (tnBtn) {
      tnBtn.querySelectorAll('.ms-injected-icon').forEach(n => n.remove());
      tnBtn.innerHTML = PLAYBAR_HARDCODED_SVGS.skipNext;
    }
    const tpBtn = document.getElementById('btn-tvk-prev');
    if (tpBtn) {
      tpBtn.querySelectorAll('.ms-injected-icon').forEach(n => n.remove());
      tpBtn.innerHTML = PLAYBAR_HARDCODED_SVGS.skipPrev;
    }

    const volIcon = document.getElementById('volume-icon');
    if (volIcon) {
      volIcon.setAttribute('viewBox', '0 0 24 24');
      volIcon.setAttribute('width', '20');
      volIcon.setAttribute('height', '20');
      volIcon.innerHTML = '<path fill="currentColor" d="M11 3.6a1.2 1.2 0 0 0-1.25.15L5.7 7.5H3a2 2 0 0 0-2 2v5a2 2 0 0 0 2 2h2.7l4.05 3.75a1.2 1.2 0 0 0 1.95-.9V4.5a1.2 1.2 0 0 0-.7-.9z"/><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="M15.5 8.5a5 5 0 0 1 0 7M18.8 5.8a9.5 9.5 0 0 1 0 12.4"/>';
    }
    const volMutedIcon = document.getElementById('volume-muted-icon');
    if (volMutedIcon) {
      volMutedIcon.setAttribute('viewBox', '0 0 24 24');
      volMutedIcon.setAttribute('width', '20');
      volMutedIcon.setAttribute('height', '20');
      volMutedIcon.innerHTML = '<path fill="currentColor" d="M11 3.6a1.2 1.2 0 0 0-1.25.15L5.7 7.5H3a2 2 0 0 0-2 2v5a2 2 0 0 0 2 2h2.7l4.05 3.75a1.2 1.2 0 0 0 1.95-.9V4.5a1.2 1.2 0 0 0-.7-.9z"/><line x1="22" y1="2" x2="2" y2="22" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>';
    }
  }

  var ICON_PACKS = {
    sf: {
      '#nav-discover svg': '<circle cx="12" cy="12" r="9.5"></circle><polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5" fill="currentColor"></polygon>',
      '#nav-favorites svg': '<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"></path>',
      '#nav-albums svg': '<circle cx="12" cy="12" r="9.5"></circle><circle cx="12" cy="12" r="3.2"></circle><circle cx="12" cy="12" r="1" fill="currentColor"></circle>',
      '#nav-local svg': '<path d="M2.5 7A2.5 2.5 0 0 1 5 4.5h4.2c.8 0 1.5.4 1.9 1l1.2 1.8c.4.6 1.1 1 1.9 1H19A2.5 2.5 0 0 1 21.5 11v6.5a2.5 2.5 0 0 1-2.5 2.5H5a2.5 2.5 0 0 1-2.5-2.5V7z"></path>',
      '#nav-history svg': '<circle cx="12" cy="12" r="9.5"></circle><polyline points="12 6.5 12 12 15.5 14"></polyline>',
      '#nav-queue svg': '<path d="M4 6.5h16M4 12h16M4 17.5h16" stroke-linecap="round"></path>',
      '#nav-settings svg': '<circle cx="12" cy="12" r="3.2"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"></path>',
      '#btn-toggle-lyrics-panel svg': '<path d="M9 18V5l12-2v13M9 9l12-2"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle>',
      '#volume-icon': '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"></path>'
    },
    lucide: {
      '#nav-discover svg': '<circle cx="12" cy="12" r="10"></circle><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"></polygon>',
      '#nav-favorites svg': '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"></path>',
      '#nav-albums svg': '<circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="4"></circle><circle cx="12" cy="12" r="1"></circle>',
      '#nav-local svg': '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"></path>',
      '#nav-history svg': '<circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline>',
      '#nav-queue svg': '<line x1="4" y1="7" x2="20" y2="7"></line><line x1="4" y1="12" x2="20" y2="12"></line><line x1="4" y1="17" x2="14" y2="17"></line>',
      '#nav-settings svg': '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"></path><circle cx="12" cy="12" r="3"></circle>',
      '#btn-toggle-lyrics-panel svg': '<path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle>',
      '#volume-icon': '<path fill="currentColor" d="M11 3.6a1.2 1.2 0 0 0-1.25.15L5.7 7.5H3a2 2 0 0 0-2 2v5a2 2 0 0 0 2 2h2.7l4.05 3.75a1.2 1.2 0 0 0 1.95-.9V4.5a1.2 1.2 0 0 0-.7-.9z"/><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="M15.5 8.5a5 5 0 0 1 0 7M18.8 5.8a9.5 9.5 0 0 1 0 12.4"/>'
    },
    solar: {
      '#nav-discover svg': '<circle cx="12" cy="12" r="9.5"></circle><polygon points="16 8 13.8 13.8 8 16 10.2 10.2 16 8"></polygon>',
      '#nav-favorites svg': '<path d="M12.62 20.89c-.38.14-.86.14-1.24 0C8.48 19.82 2 15.69 2 8.69A5.69 5.69 0 0 1 7.69 3c1.64 0 3.12.7 4.31 1.83A6.05 6.05 0 0 1 16.31 3 5.69 5.69 0 0 1 22 8.69c0 7-6.48 11.13-9.38 12.2z"></path>',
      '#nav-albums svg': '<circle cx="12" cy="12" r="9.5"></circle><circle cx="12" cy="12" r="3"></circle>',
      '#nav-local svg': '<path d="M2 11c0-2.83 0-4.24.88-5.12C3.76 5 5.17 5 8 5h.5c.78 0 1.43 0 1.98.24.54.23.97.66 1.52 1.48L13 8h3c2.83 0 4.24 0 5.12.88C22 9.76 22 11.17 22 14v2c0 2.83 0 4.24-.88 5.12C20.24 22 18.83 22 16 22H8c-2.83 0-4.24 0-5.12-.88C2 20.24 2 18.83 2 16v-5z"></path>',
      '#nav-history svg': '<circle cx="12" cy="12" r="9.5"></circle><polyline points="12 7 12 12 15 13.5"></polyline>',
      '#nav-queue svg': '<path d="M4 7h16M4 12h16M4 17h11"></path>',
      '#nav-settings svg': '<circle cx="12" cy="12" r="3.5"></circle><path d="M12 2v2m0 16v2m10-10h-2M4 12H2m15.07-7.07-1.41 1.41M8.34 17.66l-1.41 1.41m12.14 0-1.41-1.41M8.34 6.34 6.93 4.93"></path>',
      '#btn-toggle-lyrics-panel svg': '<path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle>',
      '#volume-icon': '<path fill="currentColor" d="M11 3.6a1.2 1.2 0 0 0-1.25.15L5.7 7.5H3a2 2 0 0 0-2 2v5a2 2 0 0 0 2 2h2.7l4.05 3.75a1.2 1.2 0 0 0 1.95-.9V4.5a1.2 1.2 0 0 0-.7-.9z"/><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="M15.5 8.5a5 5 0 0 1 0 7M18.8 5.8a9.5 9.5 0 0 1 0 12.4"/>'
    }
  };

  var MATERIAL_SYMBOL_NAMES = {
    '#nav-favorites svg': 'favorite',
    '#nav-albums svg': 'album',
    '#nav-local svg': 'folder',
    '#nav-history svg': 'history',
    '#nav-queue svg': 'queue_music',
    '#nav-settings svg': 'settings',
    '#btn-sb-settings svg': 'settings',
    '#btn-sb-new-playlist svg': 'playlist_add',
    '#btn-sb-collapse svg': 'dock_to_left',
    '#btn-rail-expand-lib svg': 'dock_to_right',
    '#btn-sb-create-pill svg': 'add',
    '#btn-toggle-presets-drawer svg': 'tune',
    '#btn-toggle-playlists-drawer svg': 'queue_music',
    '#btn-toggle-lyrics-panel svg': 'dock_to_left',
    '#btn-toggle-queue-panel svg': 'queue_music',
    '#btn-sb-lib-search svg': 'search',
    '#btn-sb-lib-sort svg': 'sort',
    '#btn-playbar-share svg': 'share',
    '#btn-edit-current-track svg': 'edit',
    '#btn-close-right-panel svg': 'close'
  };

  function applyIconPack(pack) {
    const validPacks = ['material', 'material-rounded', 'material-filled', 'material-sharp', 'sf', 'lucide', 'solar'];
    if (!validPacks.includes(pack)) pack = 'material';
    document.body.setAttribute('data-icon-pack', pack);

    let msLink = document.getElementById('google-fonts-material-symbols');
    if (!msLink) {
      msLink = document.createElement('link');
      msLink.id = 'google-fonts-material-symbols';
      msLink.rel = 'stylesheet';
      msLink.href = 'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&family=Material+Symbols+Sharp:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap';
      document.head.appendChild(msLink);
    }

    const msFont = pack === 'material-sharp' ? "'Material Symbols Sharp'" : (pack === 'material' ? "'Material Symbols Outlined'" : "'Material Symbols Rounded'");
    const msFill = (pack === 'material-filled' || localStorage.getItem('riff_icon_fill') === '1') ? '1' : '0';
    document.body.setAttribute('data-icon-fill', msFill);
    const msWght = localStorage.getItem('riff_icon_wght') || '400';
    const svgStrokeW = ((parseInt(msWght, 10) / 400) * 2).toFixed(2) + 'px';
    const svgLinejoin = pack === 'material-sharp' ? 'miter' : 'round';
    const svgLinecap = pack === 'material-sharp' ? 'butt' : 'round';

    document.documentElement.style.setProperty('--ms-icon-font', msFont);
    document.documentElement.style.setProperty('--ms-icon-fill', msFill);
    document.documentElement.style.setProperty('--ms-icon-wght', msWght);
    document.documentElement.style.setProperty('--svg-stroke-w', svgStrokeW);
    document.documentElement.style.setProperty('--svg-linejoin', svgLinejoin);
    document.documentElement.style.setProperty('--svg-linecap', svgLinecap);

    const allSelectors = new Set([
      ...Object.keys(ICON_PACKS.sf),
      ...Object.keys(ICON_PACKS.lucide),
      ...Object.keys(ICON_PACKS.solar)
    ]);

    allSelectors.forEach(sel => {
      const elSvg = document.querySelector(sel);
      if (!elSvg) return;
      if (!elSvg.dataset.origSvg) {
        elSvg.dataset.origSvg = elSvg.innerHTML;
      }
      if (pack.startsWith('material')) {
        elSvg.innerHTML = elSvg.dataset.origSvg;
      } else {
        const packDef = ICON_PACKS[pack];
        if (packDef && packDef[sel]) {
          elSvg.innerHTML = packDef[sel];
        }
      }
    });

    document.querySelectorAll('#sidebar .nav-indicator').forEach(ind => {
      Array.from(ind.children).forEach(child => {
        if (!child.matches('svg, .nav-badge, img, .ms-injected-icon, [class*="material-symbols-"]')) {
          child.remove();
        }
      });
      const svgs = ind.querySelectorAll('svg');
      for (let i = 1; i < svgs.length; i++) {
        svgs[i].remove();
      }
    });
    document.querySelectorAll('#sidebar .nav-item').forEach(item => {
      Array.from(item.children).forEach(child => {
        if (!child.matches('.nav-indicator, .nav-item-label, .sb-home-banner-content, .sb-home-banner-fx')) {
          child.remove();
        }
      });
    });

    const isMaterialSymbol = pack.startsWith('material');
    const msClass = pack === 'material-sharp' ? 'material-symbols-sharp' : (pack === 'material' ? 'material-symbols-outlined' : 'material-symbols-rounded');

    if (isMaterialSymbol) {
      Object.entries(MATERIAL_SYMBOL_NAMES).forEach(([sel, ligature]) => {
        const svg = document.querySelector(sel);
        if (!svg) return;
        svg.style.setProperty('display', 'none', 'important');
        let msSpan = svg.parentElement ? svg.parentElement.querySelector(':scope > .ms-injected-icon') : null;
        if (!msSpan) {
          msSpan = document.createElement('span');
          svg.insertAdjacentElement('afterend', msSpan);
        }
        msSpan.className = `ms-injected-icon ${msClass}${msFill === '1' ? ' filled' : ''}`;
        msSpan.textContent = ligature;
        msSpan.style.cssText = `font-family: var(--ms-icon-font) !important; font-variation-settings: 'FILL' ${msFill}, 'wght' ${msWght}, 'GRAD' 0, 'opsz' 24 !important; font-size: 22px; line-height: 1; display: inline-flex; align-items: center; justify-content: center; user-select: none;`;
      });

      document.querySelectorAll('.material-symbols-outlined:not(.ms-injected-icon), .material-symbols-rounded:not(.ms-injected-icon), .material-symbols-sharp:not(.ms-injected-icon)').forEach(el => {
        el.classList.remove('material-symbols-outlined', 'material-symbols-rounded', 'material-symbols-sharp');
        el.classList.add(msClass);
        el.classList.toggle('filled', msFill === '1');
        el.style.setProperty('font-variation-settings', `'FILL' ${msFill}, 'wght' ${msWght}, 'GRAD' 0, 'opsz' 24`, 'important');
      });
    } else {
      document.querySelectorAll('.ms-injected-icon').forEach(span => span.remove());
      Object.keys(MATERIAL_SYMBOL_NAMES).forEach(sel => {
        const svg = document.querySelector(sel);
        if (svg) {
          svg.style.removeProperty('display');
        }
      });
    }

    const packLabels = {
      material: 'Material Outlined (Default)',
      'material-rounded': 'Material Symbols Rounded',
      'material-filled': 'Material Symbols Filled',
      'material-sharp': 'Material Symbols Sharp',
      sf: 'iOS / SF Symbols',
      lucide: 'Lucide Crisp',
      solar: 'Solar Duotone'
    };
    const labelEl = document.getElementById('icon-pack-label');
    if (labelEl) labelEl.textContent = packLabels[pack] || packLabels.material;

    const menu = document.getElementById('icon-pack-menu');
    if (menu) {
      menu.querySelectorAll('.m3-dropdown-option').forEach(opt => {
        opt.classList.toggle('selected', opt.dataset.value === pack);
      });
    }

    const sliderRoundness = document.getElementById('slider-icon-roundness');
    const valRoundness = document.getElementById('val-icon-roundness');
    if (sliderRoundness) {
      const roundVal = pack === 'material-sharp' ? 0 : (pack === 'material' ? 1 : 2);
      sliderRoundness.value = roundVal;
      if (valRoundness) {
        valRoundness.textContent = roundVal === 0 ? 'Sharp' : (roundVal === 1 ? 'Outlined' : 'Rounded');
      }
    }

    const sliderWeight = document.getElementById('slider-icon-weight');
    const valWeight = document.getElementById('val-icon-weight');
    if (sliderWeight) {
      sliderWeight.value = msWght;
      if (valWeight) {
        valWeight.textContent = msWght;
      }
    }

    const btnFilled = document.getElementById('btn-icon-filled');
    if (btnFilled) {
      btnFilled.classList.toggle('active', msFill === '1');
    }

    if (typeof deduplicateSidebarNavIcons === 'function') {
      deduplicateSidebarNavIcons();
    }
    applyPlaybarHardcodedIcons();
  }

  var savedIconPack = localStorage.getItem('riff_icon_pack') || 'material';
  applyIconPack(savedIconPack);
  applyPlaybarHardcodedIcons();

  var iconPackDropdown = document.getElementById('icon-pack-dropdown');
  var iconPackTrigger = document.getElementById('icon-pack-trigger');
  var iconPackMenu = document.getElementById('icon-pack-menu');
  if (iconPackDropdown && iconPackTrigger && iconPackMenu) {
    iconPackTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      iconPackDropdown.classList.toggle('open');
    });

    iconPackMenu.querySelectorAll('.m3-dropdown-option').forEach(opt => {
      opt.addEventListener('click', (e) => {
        e.stopPropagation();
        const val = opt.dataset.value;
        if (val === 'material-filled') {
          localStorage.setItem('riff_icon_fill', '1');
        } else if (val.startsWith('material')) {
          localStorage.setItem('riff_icon_fill', '0');
        }
        localStorage.setItem('riff_icon_pack', val);
        applyIconPack(val);
        iconPackDropdown.classList.remove('open');
      });
    });

    document.addEventListener('click', () => {
      iconPackDropdown.classList.remove('open');
    });
  }

  var sliderIconRoundness = document.getElementById('slider-icon-roundness');
  var valIconRoundness = document.getElementById('val-icon-roundness');
  if (sliderIconRoundness) {
    sliderIconRoundness.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      const isFilled = (localStorage.getItem('riff_icon_fill') || '0') === '1';
      let newPack = 'material';
      if (val === 0) {
        newPack = 'material-sharp';
        if (valIconRoundness) valIconRoundness.textContent = 'Sharp';
      } else if (val === 1) {
        newPack = 'material';
        if (valIconRoundness) valIconRoundness.textContent = 'Outlined';
      } else {
        newPack = isFilled ? 'material-filled' : 'material-rounded';
        if (valIconRoundness) valIconRoundness.textContent = 'Rounded';
      }
      localStorage.setItem('riff_icon_pack', newPack);
      applyIconPack(newPack);
    });
  }

  var sliderIconWeight = document.getElementById('slider-icon-weight');
  var valIconWeight = document.getElementById('val-icon-weight');
  if (sliderIconWeight) {
    sliderIconWeight.addEventListener('input', (e) => {
      const wght = e.target.value;
      if (valIconWeight) valIconWeight.textContent = wght;
      localStorage.setItem('riff_icon_wght', wght);
      const strokeW = ((parseInt(wght, 10) / 400) * 2).toFixed(2) + 'px';
      document.documentElement.style.setProperty('--ms-icon-wght', wght);
      const fillVal = (localStorage.getItem('riff_icon_fill') || '0') === '1' ? '1' : '0';
      document.body.setAttribute('data-icon-fill', fillVal);
      document.querySelectorAll('.ms-injected-icon, .material-symbols-outlined, .material-symbols-rounded, .material-symbols-sharp').forEach(span => {
        span.style.setProperty('font-variation-settings', `'FILL' ${fillVal}, 'wght' ${wght}, 'GRAD' 0, 'opsz' 24`, 'important');
      });
    });
  }

  var btnIconFilled = document.getElementById('btn-icon-filled');
  if (btnIconFilled) {
    btnIconFilled.addEventListener('click', (e) => {
      e.stopPropagation();
      const curPack = localStorage.getItem('riff_icon_pack') || 'material';
      const curFill = (localStorage.getItem('riff_icon_fill') || '0') === '1' || curPack === 'material-filled';
      const nextFill = curFill ? '0' : '1';
      localStorage.setItem('riff_icon_fill', nextFill);
      btnIconFilled.classList.toggle('active', nextFill === '1');
      document.documentElement.style.setProperty('--ms-icon-fill', nextFill);

      let newPack = curPack;
      if (nextFill === '1' && (curPack === 'material' || curPack === 'material-rounded')) {
        newPack = 'material-filled';
      } else if (nextFill === '0' && curPack === 'material-filled') {
        newPack = 'material-rounded';
      }
      localStorage.setItem('riff_icon_pack', newPack);
      applyIconPack(newPack);
    });
  }

  function applySearchPos(pos) {
    if (!['left', 'middle', 'right'].includes(pos)) pos = 'middle';
    const topNav = document.querySelector('.top-nav');
    if (topNav) {
      topNav.classList.remove('search-pos-left', 'search-pos-middle', 'search-pos-right');
      topNav.classList.add(`search-pos-${pos}`);
    }
    const select = document.getElementById('select-search-pos');
    if (select) select.value = pos;
    const label = document.getElementById('search-pos-label');
    if (label) label.textContent = pos.charAt(0).toUpperCase() + pos.slice(1);
    const menu = document.getElementById('search-pos-menu');
    if (menu) {
      menu.querySelectorAll('.m3-dropdown-option').forEach(opt => {
        opt.classList.toggle('selected', opt.dataset.value === pos);
      });
    }
  }

  var savedSearchPos = localStorage.getItem('riff_search_pos') || 'middle';
  applySearchPos(savedSearchPos);

  var searchPosDropdown = document.getElementById('search-pos-dropdown');
  var searchPosTrigger = document.getElementById('search-pos-trigger');
  var searchPosMenu = document.getElementById('search-pos-menu');
  if (searchPosDropdown && searchPosTrigger && searchPosMenu) {
    searchPosTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      searchPosDropdown.classList.toggle('open');
    });

    searchPosMenu.querySelectorAll('.m3-dropdown-option').forEach(opt => {
      opt.addEventListener('click', (e) => {
        e.stopPropagation();
        const val = opt.dataset.value;
        localStorage.setItem('riff_search_pos', val);
        applySearchPos(val);
        searchPosDropdown.classList.remove('open');
      });
    });

    document.addEventListener('click', () => {
      searchPosDropdown.classList.remove('open');
    });
  }

  var navResizeTimer = null;
  window.addEventListener('resize', () => {
    document.body.classList.add('is-window-resizing');
    clearTimeout(navResizeTimer);
    navResizeTimer = setTimeout(() => {
      document.body.classList.remove('is-window-resizing');
      updateEngineWidthVar();
    }, 120);
  });

  setTimeout(() => {
    updateEngineWidthVar();
    document.body.classList.remove('no-nav-transition');
  }, 50);

  if (el.sliderCornerRadius) {
    el.sliderCornerRadius.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      if (el.valCornerRadius) el.valCornerRadius.textContent = val === 16 ? 'Default' : `${val}px`;
      document.documentElement.style.setProperty('--md-shape-corner-l', `${val}px`);
      document.documentElement.style.setProperty('--md-shape-corner-m', `${Math.max(0, val - 4)}px`);
      localStorage.setItem('riff_corner_radius', val.toString());
    });
  }

  if (el.sliderUiAlpha) {
    const handleUiAlphaUpdate = (e) => {
      const val = Math.max(20, Math.min(100, parseInt(e.target.value, 10) || 100));
      if (el.valUiAlpha) el.valUiAlpha.textContent = `${val}%`;
      document.documentElement.style.setProperty('--ui-alpha', `${val}%`);
      document.documentElement.style.setProperty('--surface-opacity', (val / 100).toFixed(2));
      if (document.body) {
        document.body.style.setProperty('--ui-alpha', `${val}%`);
        document.body.style.setProperty('--surface-opacity', (val / 100).toFixed(2));
      }
      localStorage.setItem('riff_ui_alpha', val.toString());
    };
    el.sliderUiAlpha.addEventListener('input', handleUiAlphaUpdate);
    el.sliderUiAlpha.addEventListener('change', (e) => {
      handleUiAlphaUpdate(e);
      refreshCachedThemeColors(true);
    });
  }

  if (el.btnResetUiAlpha) {
    el.btnResetUiAlpha.addEventListener('click', () => {
      const val = 100;
      if (el.sliderUiAlpha) {
        el.sliderUiAlpha.value = val;
        el.sliderUiAlpha.dispatchEvent(new Event('input', { bubbles: true }));
        el.sliderUiAlpha.dispatchEvent(new Event('change', { bubbles: true }));
      }
      if (el.valUiAlpha) el.valUiAlpha.textContent = `${val}%`;
      document.documentElement.style.setProperty('--ui-alpha', `${val}%`);
      document.documentElement.style.setProperty('--surface-opacity', '1');
      if (document.body) {
        document.body.style.setProperty('--ui-alpha', `${val}%`);
        document.body.style.setProperty('--surface-opacity', '1');
      }
      localStorage.setItem('riff_ui_alpha', val.toString());
      refreshCachedThemeColors(true);
    });
  }

  if (el.sliderPanelBlur) {
    el.sliderPanelBlur.addEventListener('input', (e) => {
      const val = Math.max(0, Math.min(48, parseInt(e.target.value, 10) || 0));
      document.documentElement.style.setProperty('--panel-blur', `${val}px`);
      document.body.style.setProperty('--panel-blur', `${val}px`);
      document.body.classList.toggle('no-panel-blur', val <= 0);
      if (el.valPanelBlur) el.valPanelBlur.textContent = `${val}px`;
      localStorage.setItem('riff_panel_blur', String(val));
    });
  }

  if (el.btnResetPanelBlur) {
    el.btnResetPanelBlur.addEventListener('click', () => {
      const val = 24;
      if (el.sliderPanelBlur) el.sliderPanelBlur.value = val;
      if (el.valPanelBlur) el.valPanelBlur.textContent = `${val}px`;
      document.documentElement.style.setProperty('--panel-blur', `${val}px`);
      document.body.style.setProperty('--panel-blur', `${val}px`);
      document.body.classList.toggle('no-panel-blur', false);
      localStorage.setItem('riff_panel_blur', '24');
    });
  }

  if (el.btnPlayBtnBg) {
    el.btnPlayBtnBg.addEventListener('click', () => {
      const isNowActive = !el.btnPlayBtnBg.classList.contains('active');
      el.btnPlayBtnBg.classList.toggle('active', isNowActive);
      document.body.classList.toggle('play-btn-nobg', !isNowActive);
      localStorage.setItem('riff_play_btn_bg', isNowActive ? 'true' : 'false');
    });
  }

  var btnHomeNextToSearch = document.getElementById('btn-home-next-to-search');
  if (btnHomeNextToSearch) {
    btnHomeNextToSearch.classList.toggle('active', document.body.classList.contains('home-next-to-search'));
    btnHomeNextToSearch.addEventListener('click', () => {
      const next = !document.body.classList.contains('home-next-to-search');
      document.body.classList.toggle('home-next-to-search', next);
      btnHomeNextToSearch.classList.toggle('active', next);
      localStorage.setItem('riff_home_next_to_search', next ? '1' : '0');
    });
  }

  var btnChooseBannerMedia = document.getElementById('btn-choose-banner-media');
  var btnResetBannerMedia = document.getElementById('btn-reset-banner-media');

  if (btnChooseBannerMedia) {
    btnChooseBannerMedia.addEventListener('click', async () => {
      if (window.electronAPI && window.electronAPI.pickMedia) {
        const url = await window.electronAPI.pickMedia();
        if (url) {
          localStorage.setItem('riff_banner_media', url);
          const thumb = getTrackThumbUrl(state.currentTrack);
          updateRightPanelBanner(thumb);
          updatePlaylistDetailBanner(thumb);
        }
      }
    });
  }

  if (btnResetBannerMedia) {
    btnResetBannerMedia.addEventListener('click', () => {
      localStorage.removeItem('riff_banner_media');
      const thumb = getTrackThumbUrl(state.currentTrack);
      updateRightPanelBanner(thumb);
      updatePlaylistDetailBanner(thumb);
    });
  }

  var sliderBannerBlur = document.getElementById('slider-banner-blur');
  var valBannerBlur = document.getElementById('val-banner-blur');
  if (sliderBannerBlur) {
    sliderBannerBlur.value = savedBannerBlur;
    if (valBannerBlur) valBannerBlur.textContent = `${savedBannerBlur}px`;
    sliderBannerBlur.addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      if (valBannerBlur) valBannerBlur.textContent = `${v}px`;
    });
    sliderBannerBlur.addEventListener('change', (e) => {
      const v = parseInt(e.target.value, 10);
      document.documentElement.style.setProperty('--banner-blur', `${v}px`);
      if (valBannerBlur) valBannerBlur.textContent = `${v}px`;
      localStorage.setItem('riff_banner_blur', v.toString());
    });
  }

  var sliderBannerOpacity = document.getElementById('slider-banner-opacity');
  var valBannerOpacity = document.getElementById('val-banner-opacity');
  if (sliderBannerOpacity) {
    sliderBannerOpacity.value = savedBannerOpacity;
    if (valBannerOpacity) valBannerOpacity.textContent = `${savedBannerOpacity}%`;
    sliderBannerOpacity.addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      if (valBannerOpacity) valBannerOpacity.textContent = `${v}%`;
    });
    sliderBannerOpacity.addEventListener('change', (e) => {
      const v = parseInt(e.target.value, 10);
      document.documentElement.style.setProperty('--banner-opacity', `${v / 100}`);
      if (valBannerOpacity) valBannerOpacity.textContent = `${v}%`;
      localStorage.setItem('riff_banner_opacity', v.toString());
    });
  }

  var sliderBannerFade = document.getElementById('slider-banner-fade');
  var valBannerFade = document.getElementById('val-banner-fade');
  if (sliderBannerFade) {
    sliderBannerFade.value = savedBannerFade;
    if (valBannerFade) valBannerFade.textContent = `${savedBannerFade}%`;
    sliderBannerFade.addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      if (valBannerFade) valBannerFade.textContent = `${v}%`;
    });
    sliderBannerFade.addEventListener('change', (e) => {
      const v = parseInt(e.target.value, 10);
      document.documentElement.style.setProperty('--banner-fade-base', `${v}%`);
      document.documentElement.style.setProperty('--banner-fade-end', `${v}%`);
      const rightBanner = document.getElementById('right-panel-banner');
      if (rightBanner) {
        rightBanner.style.setProperty('--banner-fade-base', `${v}%`);
        rightBanner.style.setProperty('--banner-fade-end', `${v}%`);
      }
      if (valBannerFade) valBannerFade.textContent = `${v}%`;
      localStorage.setItem('riff_banner_fade', v.toString());
    });
  }

  function applyBannerFit(fit) {
    const root = document.documentElement;
    const val = fit || 'zoom';
    if (val === 'fit') {
      root.style.setProperty('--banner-fit', 'contain');
      root.style.setProperty('--banner-object-fit', 'contain');
      root.style.setProperty('--banner-scale', 'none');
    } else if (val === 'stretch') {
      root.style.setProperty('--banner-fit', '100% 100%');
      root.style.setProperty('--banner-object-fit', 'fill');
      root.style.setProperty('--banner-scale', 'none');
    } else {
      root.style.setProperty('--banner-fit', 'cover');
      root.style.setProperty('--banner-object-fit', 'cover');
      root.style.setProperty('--banner-scale', 'scale(1.06)');
    }
  }

  var selectBannerFit = document.getElementById('select-banner-fit');
  var bannerFitDropdown = document.getElementById('banner-fit-dropdown');
  var bannerFitTrigger = document.getElementById('banner-fit-trigger');
  var bannerFitLabel = document.getElementById('banner-fit-label');
  var bannerFitMenu = document.getElementById('banner-fit-menu');

  if (selectBannerFit) {
    selectBannerFit.value = savedBannerFit;
  }

  if (bannerFitDropdown && bannerFitTrigger && bannerFitMenu) {
    const curFit = savedBannerFit || 'zoom';
    if (bannerFitLabel) {
      bannerFitLabel.textContent = curFit.charAt(0).toUpperCase() + curFit.slice(1);
    }
    bannerFitMenu.querySelectorAll('.m3-dropdown-option').forEach(opt => {
      opt.classList.toggle('selected', opt.dataset.value === curFit);
    });

    bannerFitTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      bannerFitDropdown.classList.toggle('open');
    });

    bannerFitMenu.querySelectorAll('.m3-dropdown-option').forEach(opt => {
      opt.addEventListener('click', (e) => {
        e.stopPropagation();
        const val = opt.dataset.value;
        localStorage.setItem('riff_banner_fit', val);
        applyBannerFit(val);
        if (bannerFitLabel) bannerFitLabel.textContent = opt.textContent;
        bannerFitMenu.querySelectorAll('.m3-dropdown-option').forEach(o => o.classList.remove('selected'));
        opt.classList.add('selected');
        if (selectBannerFit) selectBannerFit.value = val;
        bannerFitDropdown.classList.remove('open');
      });
    });

    document.addEventListener('click', () => {
      bannerFitDropdown.classList.remove('open');
    });
  }

  var btnChooseCustomBg = document.getElementById('btn-choose-custom-bg');
  var btnRemoveCustomBg = document.getElementById('btn-remove-custom-bg');
  var sliderBgOpacity = document.getElementById('slider-bg-opacity');
  var valBgOpacity = document.getElementById('val-bg-opacity');
  var sliderBgBlur = document.getElementById('slider-bg-blur');
  var valBgBlur = document.getElementById('val-bg-blur');

  function updateShowLocalUI(animate = false) {
    const show = localStorage.getItem('riff_show_local') !== 'false';
    if (el.navLocal) el.navLocal.classList.toggle('nav-collapsed', !show);
    if (btnShowLocal) btnShowLocal.classList.toggle('active', show);
    if (!show && state.currentView === 'local') {
      switchView('discover');
    }
    if (animate) {
      const t0 = performance.now();
      (function f() {
        refreshStacks();
        updateNavIndicator(false);
        if (performance.now() - t0 < 350) requestAnimationFrame(f);
      })();
    } else {
      refreshStacks();
      updateNavIndicator(false);
    }
  }
  if (btnShowLocal) {
    btnShowLocal.addEventListener('click', () => {
      const show = localStorage.getItem('riff_show_local') !== 'false';
      localStorage.setItem('riff_show_local', (!show) ? 'true' : 'false');
      updateShowLocalUI(true);
      refreshStacks();
    });
  }
  updateShowLocalUI(false);

  var showAlbumsSaved = localStorage.getItem('riff_show_albums') === '1';
  document.body.classList.toggle('hide-albums-tab', !showAlbumsSaved);
  var btnShowAlbums = document.getElementById('btn-show-albums');
  if (btnShowAlbums) {
    btnShowAlbums.classList.toggle('active', showAlbumsSaved);
    btnShowAlbums.addEventListener('click', () => {
      const next = !btnShowAlbums.classList.contains('active');
      btnShowAlbums.classList.toggle('active', next);
      localStorage.setItem('riff_show_albums', next ? '1' : '0');
      document.body.classList.toggle('hide-albums-tab', !next);
      if (!next && state.currentView === 'albums') {
        switchView('discover');
      }
      if (typeof refreshStacks === 'function') refreshStacks();
      if (typeof updateNavIndicator === 'function') updateNavIndicator(false);
    });
  }

  var btnShowPlaylistRecs = document.getElementById('btn-show-playlist-recs');
  var showPlaylistRecs = localStorage.getItem('riff_show_playlist_recs') !== '0';
  if (btnShowPlaylistRecs) {
    btnShowPlaylistRecs.classList.toggle('active', showPlaylistRecs);
    btnShowPlaylistRecs.addEventListener('click', () => {
      const next = !btnShowPlaylistRecs.classList.contains('active');
      btnShowPlaylistRecs.classList.toggle('active', next);
      localStorage.setItem('riff_show_playlist_recs', next ? '1' : '0');
      const recsSec = document.getElementById('playlist-recs-section');
      if (next) {
        if (state.currentView === 'playlist-detail' && state.currentPlaylist) {
          loadPlaylistRecommendations(state.currentPlaylist, false);
        }
      } else {
        if (recsSec) recsSec.classList.add('hidden');
      }
    });
  }

  function applyFavHeader(show) {
    document.body.classList.toggle('hide-favorites-header', !show);
  }
  var btnFavHeaderSetting = document.getElementById('btn-fav-header-setting');
  var favHeaderPref = localStorage.getItem('riff_fav_header') !== '0';
  applyFavHeader(favHeaderPref);
  if (btnFavHeaderSetting) {
    btnFavHeaderSetting.classList.toggle('active', favHeaderPref);
    btnFavHeaderSetting.addEventListener('click', () => {
      const next = !btnFavHeaderSetting.classList.contains('active');
      btnFavHeaderSetting.classList.toggle('active', next);
      localStorage.setItem('riff_fav_header', next ? '1' : '0');
      applyFavHeader(next);
    });
  }

  var btnShowFavRecs = document.getElementById('btn-show-fav-recs');
  var showFavRecs = localStorage.getItem('riff_show_fav_recs') !== '0';
  if (btnShowFavRecs) {
    btnShowFavRecs.classList.toggle('active', showFavRecs);
    btnShowFavRecs.addEventListener('click', () => {
      const next = !btnShowFavRecs.classList.contains('active');
      btnShowFavRecs.classList.toggle('active', next);
      localStorage.setItem('riff_show_fav_recs', next ? '1' : '0');
      const recsSec = document.getElementById('favorites-recs-section');
      if (next) {
        if (state.currentView === 'favorites') {
          loadFavoritesRecommendations(false);
        }
      } else {
        if (recsSec) recsSec.classList.add('hidden');
      }
    });
  }

  function applyHideTrackNumbers(hide) {
    document.body.classList.toggle('hide-track-numbers', !!hide);
  }
  var btnShowTrackNumbers = document.getElementById('btn-show-track-numbers') || document.getElementById('btn-hide-track-numbers');
  var hideTrackNumbersPref = localStorage.getItem('riff_hide_track_numbers') === '1';
  applyHideTrackNumbers(hideTrackNumbersPref);
  if (btnShowTrackNumbers) {
    btnShowTrackNumbers.classList.toggle('active', !hideTrackNumbersPref);
    btnShowTrackNumbers.addEventListener('click', () => {
      const nextShow = !btnShowTrackNumbers.classList.contains('active');
      btnShowTrackNumbers.classList.toggle('active', nextShow);
      const hide = !nextShow;
      localStorage.setItem('riff_hide_track_numbers', hide ? '1' : '0');
      applyHideTrackNumbers(hide);
    });
  }

  function applyNoHandCursor(on) {
    document.body.classList.toggle('no-hand-cursor', !!on);
  }
  var btnNoHandCursor = document.getElementById('btn-no-hand-cursor');
  var noHand = localStorage.getItem('riff_no_hand_cursor') !== '0';
  applyNoHandCursor(noHand);
  if (btnNoHandCursor) {
    btnNoHandCursor.classList.toggle('active', noHand);
    btnNoHandCursor.addEventListener('click', () => {
      const next = !btnNoHandCursor.classList.contains('active');
      btnNoHandCursor.classList.toggle('active', next);
      localStorage.setItem('riff_no_hand_cursor', next ? '1' : '0');
      applyNoHandCursor(next);
    });
  }

  function applyHighlightButtons(on) {
    document.body.classList.toggle('highlight-buttons', !!on);
  }
  var btnHighlightButtons = document.getElementById('btn-highlight-buttons');
  var initialHighlightButtons = localStorage.getItem('riff_highlight_buttons') !== '0';
  applyHighlightButtons(initialHighlightButtons);
  if (btnHighlightButtons) {
    btnHighlightButtons.classList.toggle('active', initialHighlightButtons);
    btnHighlightButtons.addEventListener('click', () => {
      const next = !btnHighlightButtons.classList.contains('active');
      btnHighlightButtons.classList.toggle('active', next);
      localStorage.setItem('riff_highlight_buttons', next ? '1' : '0');
      applyHighlightButtons(next);
    });
  }

  var RIFF_APP_ICONS = [
    { id: '01-default.svg', label: 'Default' },
    { id: '02-editor.svg', label: 'Editor' },
    { id: 'icon-gta.svg', label: 'GTA 6' },
    { id: '03-orbit.svg', label: 'Orbit' },
    { id: '04-vinyl.svg', label: 'Vinyl' },
    { id: '06-cosmos.svg', label: 'Cosmos' },
    { id: '07-aurora.svg', label: 'Aurora' },
    { id: '08-sunset.svg', label: 'Sunset' },
    { id: '09-amethyst.svg', label: 'Amethyst' },
    { id: '10-y2k-disc.svg', label: 'Y2K Disc' },
    { id: '11-cassette.svg', label: 'Cassette' },
    { id: '12-invincible.svg', label: 'Invincible' },
    { id: '13-blueprint.svg', label: 'Blueprint' },
    { id: '14-galaxy.svg', label: 'Galaxy' },
    { id: '15-opal.svg', label: 'Opal' },
    { id: '16-chrome.svg', label: 'Chrome' },
    { id: '17-eclipse.svg', label: 'Eclipse' },
    { id: '18-nebula.svg', label: 'Nebula' },
    { id: '19-horizon.svg', label: 'Horizon' },
    { id: '20-halloween.svg', label: 'Halloween 2026' }
  ];

  function resolveAppIconSrc(val) {
    if (!val) return '../../assets/02-editor.svg';
    if (val.startsWith('file:') || val.startsWith('http') || val.startsWith('data:')) return val;
    return '../../assets/' + val.replace(/^.*assets\//, '');
  }
  var homeBannerIconColorCache = new Map();
  function updateHomeBannerColorsFromIcon(imgSrc) {
    const navBtn = document.getElementById('nav-discover');
    if (!navBtn || !imgSrc) return;
    if (homeBannerIconColorCache.has(imgSrc)) {
      const cached = homeBannerIconColorCache.get(imgSrc);
      navBtn.style.setProperty('--sb-ban-c1', cached[0]);
      navBtn.style.setProperty('--sb-ban-c2', cached[1]);
      navBtn.style.setProperty('--sb-ban-c3', cached[2]);
      navBtn.style.setProperty('--sb-ban-c4', cached[3]);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = 24;
        c.height = 24;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, 24, 24);
        const data = ctx.getImageData(0, 0, 24, 24).data;
        const picked = [];
        const quads = [[0, 0, 12, 12], [12, 0, 24, 12], [0, 12, 12, 24], [12, 12, 24, 24]];
        for (const [x0, y0, x1, y1] of quads) {
          let rS = 0, gS = 0, bS = 0, cnt = 0;
          for (let y = y0; y < y1; y++) {
            for (let x = x0; x < x1; x++) {
              const idx = (y * 24 + x) * 4;
              const a = data[idx + 3];
              const r = data[idx], g = data[idx + 1], b = data[idx + 2];
              if (a > 60 && (r + g + b) > 30) {
                rS += r; gS += g; bS += b; cnt++;
              }
            }
          }
          if (cnt > 0) {
            let avgR = Math.round(rS / cnt);
            let avgG = Math.round(gS / cnt);
            let avgB = Math.round(bS / cnt);
            const lum = (avgR * 299 + avgG * 587 + avgB * 114) / 1000;
            if (lum > 140) {
              const dim = Math.max(0.35, 140 / lum);
              avgR = Math.round(avgR * dim);
              avgG = Math.round(avgG * dim);
              avgB = Math.round(avgB * dim);
            }
            picked.push(`rgb(${avgR}, ${avgG}, ${avgB})`);
          }
        }
        while (picked.length < 4) picked.push(picked[0] || 'var(--md-sys-color-primary)');
        homeBannerIconColorCache.set(imgSrc, picked.slice(0, 4));
        boundMap(homeBannerIconColorCache, 32);
        navBtn.style.setProperty('--sb-ban-c1', picked[0]);
        navBtn.style.setProperty('--sb-ban-c2', picked[1]);
        navBtn.style.setProperty('--sb-ban-c3', picked[2]);
        navBtn.style.setProperty('--sb-ban-c4', picked[3]);
      } catch (_) {}
    };
    img.src = imgSrc;
  }
  let pendingRestartIcon = null;
  function initRestartDrawer() {
    const backdrop = document.getElementById('restart-drawer-backdrop');
    const drawer = document.getElementById('restart-drawer');
    const btnOk = document.getElementById('btn-restart-ok');
    const btnIgnore = document.getElementById('btn-restart-ignore');
    if (!backdrop || !drawer) return;

    let startY = 0;
    let currentY = 0;
    let isDragging = false;

    window.showRestartRequiredDrawer = function(iconVal) {
      pendingRestartIcon = iconVal;
      drawer.style.transform = 'translateY(100%)';
      drawer.classList.remove('closing');
      backdrop.classList.remove('hidden');
      requestAnimationFrame(() => {
        drawer.style.transform = 'translateY(0)';
      });
    };

    function closeDrawer(callback) {
      drawer.classList.add('closing');
      drawer.style.transform = 'translateY(100%)';
      backdrop.style.opacity = '0';
      setTimeout(() => {
        backdrop.classList.add('hidden');
        backdrop.style.opacity = '';
        drawer.classList.remove('closing');
        drawer.style.transform = '';
        if (typeof callback === 'function') callback();
      }, 220);
    }

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeDrawer();
    });

    if (btnIgnore) {
      btnIgnore.addEventListener('click', () => closeDrawer());
    }

    if (btnOk) {
      btnOk.addEventListener('click', () => {
        const iconChosen = pendingRestartIcon;
        closeDrawer(() => {
          performAppRestart(iconChosen);
        });
      });
    }

    drawer.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      startY = e.touches[0].clientY;
      currentY = startY;
      isDragging = true;
      drawer.style.transition = 'none';
    }, { passive: true });

    drawer.addEventListener('touchmove', (e) => {
      if (!isDragging || e.touches.length !== 1) return;
      currentY = e.touches[0].clientY;
      const deltaY = currentY - startY;
      if (deltaY > 0) {
        drawer.style.transform = `translateY(${deltaY}px)`;
      }
    }, { passive: true });

    const endDrag = () => {
      if (!isDragging) return;
      isDragging = false;
      const deltaY = currentY - startY;
      drawer.style.transition = '';
      if (deltaY > 45) {
        closeDrawer();
      } else {
        drawer.style.transform = 'translateY(0)';
      }
    };

    drawer.addEventListener('touchend', endDrag, { passive: true });
    drawer.addEventListener('touchcancel', endDrag, { passive: true });
  }

  function performAppRestart(chosen) {
    const targetIcon = chosen || localStorage.getItem('riff_app_icon') || '02-editor.svg';
    const clean = String(targetIcon).replace(/^.*[\\/]/, '');
    const iconKey = clean;

    if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) {
      localStorage.setItem('riff_native_app_icon', iconKey);
      try {
        const cap = window.Capacitor;
        const appIconPlugin = (cap.Plugins && cap.Plugins.AppIcon) || (cap.registerPlugin && cap.registerPlugin('AppIcon'));
        if (appIconPlugin && typeof appIconPlugin.setAppIcon === 'function') {
          appIconPlugin.setAppIcon({ icon: iconKey });
        }
      } catch (err) {
        console.warn('Native setAppIcon error:', err);
      }
      setTimeout(() => {
        window.location.reload();
      }, 600);
    } else {
      if (window.electronAPI && typeof window.electronAPI.relaunch === 'function') {
        try { window.electronAPI.relaunch(); return; } catch (_) {}
      }
      window.location.reload();
    }
  }

  function applyHomeAppIcon(val, fromUserClick = false) {
    const chosen = val || localStorage.getItem('riff_app_icon') || '02-editor.svg';
    localStorage.setItem('riff_app_icon', chosen);
    const resolved = resolveAppIconSrc(chosen);
    const homeImg = document.getElementById('nav-home-app-icon');
    if (homeImg) homeImg.src = resolved;
    const settingHomeImg = document.getElementById('setting-home-app-icon');
    if (settingHomeImg) settingHomeImg.src = resolved;
    let linkIcon = document.querySelector('link[rel="icon"]');
    if (!linkIcon) {
      linkIcon = document.createElement('link');
      linkIcon.rel = 'icon';
      document.head.appendChild(linkIcon);
    }
    linkIcon.href = resolved;
    let linkShortcut = document.querySelector('link[rel="shortcut icon"]');
    if (!linkShortcut) {
      linkShortcut = document.createElement('link');
      linkShortcut.rel = 'shortcut icon';
      document.head.appendChild(linkShortcut);
    }
    linkShortcut.href = resolved;
    if (window.electronAPI && typeof window.electronAPI.installLauncher === 'function') {
      try { window.electronAPI.installLauncher(); } catch (_) {}
    }
    const cleanChosen = chosen.replace(/^.*[\\/]/, '');
    const grid = document.getElementById('app-icon-picker-grid');
    if (grid) {
      grid.querySelectorAll('.app-icon-option').forEach(btn => {
        const btnId = (btn.dataset.icon || '').replace(/^.*[\\/]/, '');
        btn.classList.toggle('active', btnId === cleanChosen);
      });
    }
    updateHomeBannerColorsFromIcon(resolved);

    if (fromUserClick && typeof window.showRestartRequiredDrawer === 'function') {
      window.showRestartRequiredDrawer(chosen);
    }
  }

  function initAppIconPicker() {
    initRestartDrawer();
    const grid = document.getElementById('app-icon-picker-grid');
    const saved = localStorage.getItem('riff_app_icon') || '02-editor.svg';
    const cleanSaved = saved.replace(/^.*[\\/]/, '');
    if (grid) {
      grid.innerHTML = '';
      RIFF_APP_ICONS.forEach(item => {
        const btn = document.createElement('button');
        btn.type = 'button';
        const cleanItemId = item.id.replace(/^.*[\\/]/, '');
        const isMatch = (cleanSaved === cleanItemId);
        btn.className = 'app-icon-option' + (isMatch ? ' active' : '');
        btn.dataset.icon = item.id;
        btn.innerHTML = '<div class="app-icon-option-box"><img src="' + resolveAppIconSrc(item.id) + '" alt="' + item.label + '" loading="lazy" decoding="async" draggable="false" /></div><span class="app-icon-option-label">' + item.label + '</span>';
        btn.addEventListener('click', () => applyHomeAppIcon(item.id, true));
        grid.appendChild(btn);
      });
    }
    const btnCustom = document.getElementById('btn-pick-custom-home-icon');
    if (btnCustom && window.electronAPI && window.electronAPI.pickMedia) {
      btnCustom.addEventListener('click', async () => {
        const url = await window.electronAPI.pickMedia();
        if (url) applyHomeAppIcon(url, true);
      });
    }
    applyHomeAppIcon(saved, false);
  }
  initAppIconPicker();

  function reorderSettingsNav() {
    const nav = document.getElementById('settings-nav');
    if (!nav) return;
    if (typeof window.isMobile === 'function' && window.isMobile()) {
      if (typeof window.enhanceMobileSettingsNav === 'function') window.enhanceMobileSettingsNav();
      return;
    }
    const searchBox = nav.querySelector('.settings-search-box');
    if (searchBox && nav.firstElementChild !== searchBox) {
      nav.insertBefore(searchBox, nav.firstElementChild);
    }
    const order = ['interface', 'theme', 'banners', 'tracks', 'integrations', 'storage', 'about', 'advanced', 'custom-themes', 'plugins', 'marketplace'];
    const buttons = Array.from(nav.querySelectorAll('.settings-nav-btn'));
    if (!buttons.length) return;
    const btnMap = new Map();
    buttons.forEach(b => {
      if (b.dataset.cat) btnMap.set(b.dataset.cat, b);
    });
    order.forEach(cat => {
      const b = btnMap.get(cat);
      if (b) nav.appendChild(b);
    });
    let spacer = nav.querySelector('div[style*="flex"]') || nav.querySelector('.settings-nav-spacer');
    if (!spacer) {
      spacer = document.createElement('div');
      spacer.className = 'settings-nav-spacer';
      spacer.style.cssText = 'flex: 1 1 auto; min-height: 12px;';
    }
    nav.appendChild(spacer);
    const accountBtn = btnMap.get('account') || nav.querySelector('#settings-nav-account');
    if (accountBtn) {
      nav.appendChild(accountBtn);
    }
  }
  window.reorderSettingsNav = reorderSettingsNav;

  function showSettingsCategory(cat) {
    if (cat === 'appearance' || cat === 'overview' || !cat || cat === 'home') cat = 'interface';
    if (typeof window.scheduleStorageWrite === 'function') {
      window.scheduleStorageWrite('riff_settings_cat', cat, { delay: 900 });
    } else {
      try { localStorage.setItem('riff_settings_cat', cat); } catch (e) {}
    }
    const isMob = typeof window.isMobile === 'function' && window.isMobile();
    if (!isMob) reorderSettingsNav();
    const viewSettings = el.viewSettings || document.getElementById('view-settings');
    if (!viewSettings) return;
    const isVisible = viewSettings.classList.contains('active') ||
                      viewSettings.classList.contains('modal-open') ||
                      (viewSettings.offsetParent !== null && getComputedStyle(viewSettings).display !== 'none');
    if (!isVisible) return;
    if (viewSettings._activeCat === cat) return;
    viewSettings._activeCat = cat;

    if (cat === 'theme') {
      try { if (typeof ensureMonoBrightnessSliderDOM === 'function') ensureMonoBrightnessSliderDOM(); } catch (_) {}
    } else if (cat === 'interface') {
      try { if (typeof ensureDisableAnimationsDOM === 'function') ensureDisableAnimationsDOM(); } catch (_) {}
      try { if (typeof ensureTrackRowHeightSliderDOM === 'function') ensureTrackRowHeightSliderDOM(); } catch (_) {}
      try { if (typeof ensureTopMomentIconSettingsDOM === 'function') ensureTopMomentIconSettingsDOM(); } catch (_) {}
      try { if (typeof ensureRiffHomeIconSettingDOM === 'function') ensureRiffHomeIconSettingDOM(); } catch (_) {}
    } else if (cat === 'banners') {
      try { if (typeof ensureCoverBgSettingsDOM === 'function') ensureCoverBgSettingsDOM(); } catch (_) {}
    } else if (cat === 'about') {
      try { if (typeof ensureAboutSupportDOM === 'function') ensureAboutSupportDOM(); } catch (_) {}
    }
    try { if (typeof updateAboutSupportLottieState === 'function') updateAboutSupportLottieState(cat === 'about'); } catch (_) {}
    try { if (cat === 'about' && typeof initAboutSupportLottie === 'function') initAboutSupportLottie(); } catch (_) {}

    let activeSection = null;
    const sections = viewSettings.querySelectorAll('.settings-section');
    for (let i = 0; i < sections.length; i++) {
      const s = sections[i];
      const isMatch = s.dataset.cat === cat;
      if (isMatch) activeSection = s;
      if (s.style.display) s.style.display = '';
      if (s.classList.contains('cat-hidden') !== !isMatch) s.classList.toggle('cat-hidden', !isMatch);
      if (s.classList.contains('active') !== isMatch) s.classList.toggle('active', isMatch);
    }
    if (activeSection) {
      const hiddenItems = activeSection.querySelectorAll('.setting-item.hidden');
      for (let i = 0; i < hiddenItems.length; i++) {
        if (hiddenItems[i].id !== 'setting-default-studio') {
          hiddenItems[i].classList.remove('hidden');
        }
      }
    }
    const navBtns = viewSettings.querySelectorAll('#settings-nav .settings-nav-btn');
    for (let i = 0; i < navBtns.length; i++) {
      const b = navBtns[i];
      const matchBtn = b.dataset.cat === cat;
      if (b.classList.contains('active') !== matchBtn) b.classList.toggle('active', matchBtn);
    }
    const pane = viewSettings.querySelector('.settings-pane');
    if (pane && pane.scrollTop !== 0) pane.scrollTop = 0;
    if (cat === 'custom-themes') loadThemes().then(() => renderThemeCards());
    if (cat === 'plugins') reloadPluginsList();
    if (cat === 'marketplace') mktLoad();
    if (cat === 'storage') {
      setTimeout(() => {
        if (typeof refreshAppleStorageBar === 'function') refreshAppleStorageBar();
      }, 60);
    }
    if (cat === 'account') {
      if (typeof syncLocalAccountUI === 'function') syncLocalAccountUI();
      if (typeof renderAccountRecapsArchive === 'function') renderAccountRecapsArchive();
      if (typeof backfillMissedRecapsToArchive === 'function') {
        backfillMissedRecapsToArchive().then(() => {
          if (typeof renderAccountRecapsArchive === 'function') renderAccountRecapsArchive();
        }).catch(() => {});
      }
    }
    fixSettingsTopbar();
    requestAnimationFrame(() => {
      if (!isMob) refreshStacks();
      if (typeof window.syncAllSettingsVisibility === 'function') window.syncAllSettingsVisibility(true, cat);
      if ((cat === 'theme' || cat === 'interface') && typeof syncAllThemeToggleIndicators === 'function') {
        syncAllThemeToggleIndicators();
      }
      if (isMob && activeSection && typeof window.applyMobileSettingsGroupCorners === 'function') {
        window.applyMobileSettingsGroupCorners(activeSection);
      }
    });
  }
  window.showSettingsCategory = showSettingsCategory;

  var settingsSearchInput = document.getElementById('settings-search-input');
  var settingsSearchClear = document.getElementById('settings-search-clear');

  function ensureSettingsSearchEmptyEl() {
    const pane = document.querySelector('#view-settings .settings-pane');
    if (!pane) return null;
    let emptyEl = document.getElementById('settings-search-empty');
    if (!emptyEl) {
      emptyEl = document.createElement('div');
      emptyEl.id = 'settings-search-empty';
      emptyEl.className = 'settings-search-empty hidden';
      pane.insertBefore(emptyEl, pane.firstChild);
    }
    emptyEl.textContent = typeof t === 'function' ? t('No matching settings found') : 'No matching settings found';
    return emptyEl;
  }

  function resetSettingsSearch() {
    const input = document.getElementById('settings-search-input');
    const clearBtn = document.getElementById('settings-search-clear');
    const viewSettings = document.getElementById('view-settings');
    const wasSearching = Boolean(
      (input && input.value) ||
      (viewSettings && (viewSettings.classList.contains('mobile-settings-searching') || viewSettings.classList.contains('searching')))
    );
    if (viewSettings) {
      viewSettings.classList.remove('mobile-settings-searching', 'searching');
    }
    if (input) {
      input.value = '';
      if (wasSearching) input.dispatchEvent(new Event('input'));
    }
    if (clearBtn) clearBtn.classList.add('hidden');
  }
  window.resetSettingsSearch = resetSettingsSearch;

  if (settingsSearchInput) {
    settingsSearchInput.addEventListener('input', () => {
      const q = settingsSearchInput.value.trim().toLowerCase();
      const clearBtn = document.getElementById('settings-search-clear');
      if (clearBtn) clearBtn.classList.toggle('hidden', !q);

      const viewSettings = document.getElementById('view-settings');
      const isMob = typeof window.isMobile === 'function' && window.isMobile();
      if (viewSettings) {
        if (isMob) {
          if (q) viewSettings.classList.remove('mobile-settings-subpage');
          viewSettings.classList.toggle('mobile-settings-searching', Boolean(q));
          viewSettings.classList.toggle('searching', Boolean(q));
        } else {
          viewSettings.classList.remove('mobile-settings-searching');
          viewSettings.classList.toggle('searching', Boolean(q));
        }
      }

      const emptyEl = ensureSettingsSearchEmptyEl();
      const sections = document.querySelectorAll('#view-settings .settings-section');
      const activeNavBtn = document.querySelector('#view-settings .settings-nav-btn.active');
      const activeCat = (viewSettings && viewSettings._activeCat) || (activeNavBtn ? activeNavBtn.dataset.cat : 'interface') || 'interface';

      if (!q) {
        if (emptyEl) emptyEl.classList.add('hidden');
        sections.forEach(sec => {
          const isActiveSec = sec.dataset.cat === activeCat;
          sec.classList.remove('settings-search-hidden');
          sec.style.removeProperty('display');
          sec.classList.toggle('active', isActiveSec);
          sec.classList.toggle('cat-hidden', !isActiveSec);
          sec.querySelectorAll('.setting-item, .m3-group, .settings-group-heading, .settings-section-title, details, .ct-head, .ct-list, .about-hero, .setting-collapse, .settings-group-collapse').forEach(elNode => {
            elNode.classList.remove('settings-search-hidden', 'search-reveal');
            if (isMob && elNode.classList && elNode.classList.contains('m-desktop-only')) {
              elNode.style.setProperty('display', 'none', 'important');
            } else if (elNode.id === 'setting-default-studio' && elNode.classList.contains('hidden')) {
              elNode.style.setProperty('display', 'none', 'important');
            } else {
              elNode.style.removeProperty('display');
            }
          });
        });
        if (typeof window.syncAllSettingsVisibility === 'function') window.syncAllSettingsVisibility(true);
        if (isMob && typeof window.applyMobileSettingsGroupCorners === 'function') {
          window.applyMobileSettingsGroupCorners();
        }
        return;
      }

      let totalMatchCount = 0;

      sections.forEach(sec => {
        if (isMob && sec.dataset.cat === 'plugins') {
          sec.classList.remove('active');
          sec.classList.add('cat-hidden', 'settings-search-hidden');
          sec.style.setProperty('display', 'none', 'important');
          return;
        }
        const items = Array.from(sec.querySelectorAll('.setting-item'));
        let sectionMatchCount = 0;

        items.forEach(item => {
          if (isMob && item.classList.contains('m-desktop-only')) {
            item.classList.add('settings-search-hidden');
            item.style.setProperty('display', 'none', 'important');
            return;
          }
          if (item.id === 'setting-default-studio' && item.classList.contains('hidden')) {
            item.classList.add('settings-search-hidden');
            item.style.setProperty('display', 'none', 'important');
            return;
          }
          const nameText = (item.querySelector('.setting-name')?.textContent || '').toLowerCase();
          const descSpans = Array.from(item.querySelectorAll('.setting-hint, .setting-blocked-desc, .apple-storage-sub, .setting-item-top span')).map(s => s.textContent || '').join(' ').toLowerCase();
          const fallbackText = !nameText ? (item.textContent || '').toLowerCase() : '';
          const matched = nameText.includes(q) || descSpans.includes(q) || fallbackText.includes(q);
          item.classList.toggle('settings-search-hidden', !matched);
          if (matched) {
            item.style.removeProperty('display');
            sectionMatchCount++;
            totalMatchCount++;
          } else {
            item.style.setProperty('display', 'none', 'important');
          }
          const rWrap = item.parentElement?.classList.contains('setting-collapse-inner') ? item.parentElement.parentElement : null;
          if (rWrap && rWrap.classList.contains('setting-collapse')) {
            rWrap.classList.toggle('search-reveal', matched);
            if (matched) rWrap.style.removeProperty('display');
            else rWrap.style.setProperty('display', 'none', 'important');
          }
        });

        sec.querySelectorAll('.m3-group, details').forEach(grp => {
          const visibleInGrp = Array.from(grp.querySelectorAll('.setting-item')).some(it => !it.classList.contains('settings-search-hidden') && (!isMob || !it.classList.contains('m-desktop-only')));
          grp.classList.toggle('settings-search-hidden', !visibleInGrp);
          if (visibleInGrp) {
            grp.style.removeProperty('display');
            if (grp.tagName === 'DETAILS') grp.open = true;
          } else {
            grp.style.setProperty('display', 'none', 'important');
          }
          const gWrap = grp.parentElement?.classList.contains('setting-collapse-inner') ? grp.parentElement.parentElement : null;
          if (gWrap && gWrap.classList.contains('settings-group-collapse')) {
            gWrap.classList.toggle('search-reveal', visibleInGrp);
            if (visibleInGrp) gWrap.style.removeProperty('display');
            else gWrap.style.setProperty('display', 'none', 'important');
          }
        });

        sec.querySelectorAll('.settings-section-title, .ct-head, .about-hero').forEach(extra => {
          extra.classList.add('settings-search-hidden');
          extra.style.setProperty('display', 'none', 'important');
        });

        if (sectionMatchCount > 0) {
          sec.classList.remove('cat-hidden', 'settings-search-hidden');
          sec.classList.add('active');
          sec.style.setProperty('display', 'block', 'important');
        } else {
          sec.classList.remove('active');
          sec.classList.add('cat-hidden', 'settings-search-hidden');
          sec.style.setProperty('display', 'none', 'important');
        }
      });

      if (emptyEl) {
        emptyEl.classList.toggle('hidden', totalMatchCount > 0);
      }
      if (isMob && typeof window.applyMobileSettingsGroupCorners === 'function') {
        window.applyMobileSettingsGroupCorners();
      }
    });
  }

  if (settingsSearchClear) {
    settingsSearchClear.addEventListener('click', () => {
      if (settingsSearchInput) {
        settingsSearchInput.value = '';
        settingsSearchInput.dispatchEvent(new Event('input'));
        settingsSearchInput.focus();
      }
    });
  }

  var settingsNav = document.getElementById('settings-nav');
  if (settingsNav) {
    reorderSettingsNav();
    settingsNav.addEventListener('click', (e) => {
      if (typeof window.isMobile === 'function' && window.isMobile()) return;
      const btn = e.target.closest('.settings-nav-btn');
      if (btn && btn.dataset.cat) {
        resetSettingsSearch();
        showSettingsCategory(btn.dataset.cat);
      }
    });
  }

  document.querySelectorAll('.settings-home-card').forEach(card => {
    card.addEventListener('click', () => {
      const cat = card.dataset.target;
      if (cat) showSettingsCategory(cat);
    });
  });
  var sliderUiAlphaHome = document.getElementById('slider-ui-alpha-home');
  var valUiAlphaHome = document.getElementById('val-ui-alpha-home');
  if (sliderUiAlphaHome && el.sliderUiAlpha) {
    sliderUiAlphaHome.value = el.sliderUiAlpha.value;
    if (valUiAlphaHome) valUiAlphaHome.textContent = `${el.sliderUiAlpha.value}%`;
    sliderUiAlphaHome.addEventListener('input', (e) => {
      el.sliderUiAlpha.value = e.target.value;
      el.sliderUiAlpha.dispatchEvent(new Event('input'));
      if (valUiAlphaHome) valUiAlphaHome.textContent = `${e.target.value}%`;
    });
    el.sliderUiAlpha.addEventListener('input', () => {
      sliderUiAlphaHome.value = el.sliderUiAlpha.value;
      if (valUiAlphaHome) valUiAlphaHome.textContent = `${el.sliderUiAlpha.value}%`;
    });
  }
  var btnPerfHome = document.getElementById('btn-perf-mode-home');
  var btnPerfMain = document.getElementById('btn-perf-mode');
  if (btnPerfHome && btnPerfMain) {
    const syncPerfHome = () => btnPerfHome.classList.toggle('active', document.body.classList.contains('perf'));
    syncPerfHome();
    btnPerfHome.addEventListener('click', () => {
      btnPerfMain.click();
      syncPerfHome();
    });
    btnPerfMain.addEventListener('click', syncPerfHome);
  }

  var customThemes = [];
  var appCssCache = null;

  function emitPluginEvent(event, data) {
    const listeners = Array.isArray(window.pluginListeners) ? window.pluginListeners : (Array.isArray(pluginListeners) ? pluginListeners : []);
    listeners.filter((l) => l && l.event === event).forEach((l) => { try { l.cb(data); } catch (e) { reportPluginError(l.file, e); } });
  }
  function reportPluginError(file, e) {
    console.error('[plugin ' + file + ']', e);
    showToast(`Plugin ${file} failed: ${e && e.message ? e.message : e}`, 'error');
  }
  function createPluginApi(p) {
    const prefix = `riff_plugin_${p.file}_`;
    return {
      plugin: { file: p.file, name: p.name, author: p.author, version: p.version },
      on(event, cb) {
        const l = { event, cb, file: p.file };
        pluginListeners.push(l);
        return () => { const i = pluginListeners.indexOf(l); if (i >= 0) pluginListeners.splice(i, 1); };
      },
      toast: (message, type) => showToast(String(message), type || 'info'),
      addStyle(css) {
        const s = document.createElement('style');
        s.dataset.riffCustom = 'plugin';
        s.dataset.plugin = p.file;
        s.textContent = css;
        document.head.appendChild(s);
        return () => s.remove();
      },
      storage: {
        get: (k, d) => { const v = localStorage.getItem(prefix + k); return v === null ? d : JSON.parse(v); },
        set: (k, v) => localStorage.setItem(prefix + k, JSON.stringify(v))
      },
      getTrack: () => state.currentTrack,
      isPlaying: () => state.isPlaying,
      audio: () => el.nativeAudio,
      query: (sel) => document.querySelector(sel),
      sameTrack: (a, b) => isSameTrack(a, b),
      shuffle: {
        setProvider(fn) {
          shuffleProvider = typeof fn === 'function' ? { fn, file: p.file } : null;
          return () => {
            if (shuffleProvider && shuffleProvider.file === p.file) shuffleProvider = null;
          };
        },
        isOn: () => !!state.isShuffle
      },
      queue: {
        get: () => state.queue.slice(),
        getIndex: () => state.queueIndex,
        getContext: () => state.currentTrackContext,
        append(tracks) {
          const added = [];
          (Array.isArray(tracks) ? tracks : []).forEach(track => {
            if (!track || !track.title || (!track.id && !track.url)) return;
            if (state.queue.some(queued => isSameTrack(queued, track))) return;
            state.queue.push(track);
            added.push(track);
          });
          if (added.length) {
            updateQueueBadge();
            if (state.currentView === 'queue') renderQueueView();
          }
          return added;
        }
      },
      library: {
        favorites: () => (state.favorites || []).slice(),
        history: () => (state.history || []).slice()
      },
      api: {
        async search(query, options) {
          const opts = options || {};
          const limit = Math.max(1, Math.min(parseInt(opts.limit, 10) || 10, 30));
          const url = `http://127.0.0.1:${state.serverPort}/api/search?q=${encodeURIComponent(query)}&platform=${encodeURIComponent(opts.platform || state.platform)}&limit=${limit}`;
          const response = await fetch(url, { signal: opts.signal });
          if (!response.ok) throw new Error(`Search failed (${response.status})`);
          const data = await response.json();
          if (!data || !data.success) throw new Error(data && data.error || 'Search failed');
          if (!Array.isArray(data.tracks)) throw new Error('Search returned an invalid response');
          return data.tracks;
        },
        async vibe(body) {
          const response = await fetch(`http://127.0.0.1:${state.serverPort}/api/vibe`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body || {})
          });
          if (!response.ok) throw new Error(`Recommendations failed (${response.status})`);
          const data = await response.json();
          if (!data || !data.success) throw new Error(data && data.error || 'Recommendations failed');
          if (!Array.isArray(data.tracks)) throw new Error('Recommendations returned an invalid response');
          return data.tracks;
        }
      }
    };
  }
  const MOB_THEMES_KEY = 'riff_mobile_themes';
  const MOB_PLUGINS_KEY = 'riff_mobile_plugins';
  const MKT_API_URL = 'https://rootscripts.github.io/riff-marketplace/items.json';
  const MKT_ORIGIN = 'https://rootscripts.github.io/riff-marketplace/';

  function parseHeaderMeta(src, fallbackName) {
    const str = String(src || '');
    const pick = (k) => {
      const m = str.match(new RegExp('@' + k + '[ \\t]+([^\\r\\n*]+)'));
      return m ? m[1].trim() : '';
    };
    return {
      name: pick('name') || fallbackName,
      author: pick('author'),
      version: pick('version'),
      description: pick('description')
    };
  }

  function readStoredArr(key) {
    try {
      const raw = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (_) { return []; }
  }

  function writeStoredArr(key, arr) {
    try { localStorage.setItem(key, JSON.stringify(Array.isArray(arr) ? arr : [])); } catch (_) {}
  }

  function applyCustomStyles() {
    document.querySelectorAll('style[data-riff-custom="theme"], style[data-theme-id], style[data-riff-theme]').forEach((n) => n.remove());
    let themeEl = document.getElementById('riff-custom-theme-style');
    const activeCss = (customThemes || []).filter((x) => x && x.enabled && x.css).map((x) => x.css).join('\n');
    if (activeCss) {
      if (!themeEl) {
        themeEl = document.createElement('style');
        themeEl.id = 'riff-custom-theme-style';
        document.head.appendChild(themeEl);
      }
      themeEl.textContent = activeCss;
    } else {
      if (themeEl) themeEl.remove();
      if (typeof updateThemeFromState === 'function') updateThemeFromState();
    }
    const rawCss = localStorage.getItem('riff_custom_css') || '';
    let cssEl = document.getElementById('riff-custom-css-style');
    if (rawCss.trim()) {
      if (!cssEl) {
        cssEl = document.createElement('style');
        cssEl.id = 'riff-custom-css-style';
        document.head.appendChild(cssEl);
      }
      cssEl.textContent = rawCss;
    } else if (cssEl) {
      cssEl.remove();
    }
    window.__customCssVersion = (window.__customCssVersion || 0) + 1;
    if (typeof refreshCachedThemeColors === 'function') refreshCachedThemeColors(true);
  }
  window.applyCustomStyles = applyCustomStyles;

  async function loadThemes() {
    if (window.electronAPI && window.electronAPI.listThemes) {
      try {
        const list = await window.electronAPI.listThemes();
        if (Array.isArray(list)) {
          customThemes = list;
          writeStoredArr(MOB_THEMES_KEY, customThemes);
        }
      } catch (_) {
        customThemes = readStoredArr(MOB_THEMES_KEY);
      }
    } else {
      customThemes = readStoredArr(MOB_THEMES_KEY);
    }
    window.customThemes = customThemes;
    applyCustomStyles();
    return customThemes;
  }

  function tglTheme(id, forceOn) {
    const item = (customThemes || []).find((x) => x && x.id === id);
    if (!item) return;
    item.enabled = forceOn !== undefined ? !!forceOn : !item.enabled;
    writeStoredArr(MOB_THEMES_KEY, customThemes);
    if (window.electronAPI && window.electronAPI.setThemeEnabled) {
      window.electronAPI.setThemeEnabled(item.id, item.enabled);
    }
    applyCustomStyles();
    renderThemeCards();
    if (mktState.items.length) mktRender();
  }
  window.tglTheme = tglTheme;

  function rmTheme(id) {
    customThemes = (customThemes || []).filter((x) => x && x.id !== id);
    window.customThemes = customThemes;
    writeStoredArr(MOB_THEMES_KEY, customThemes);
    if (window.electronAPI && window.electronAPI.removeTheme) {
      window.electronAPI.removeTheme(id);
    }
    applyCustomStyles();
    renderThemeCards();
    if (mktState.items.length) mktRender();
  }

  function renderThemeCards() {
    const list = document.getElementById('custom-themes-list');
    if (!list) return;
    list.innerHTML = '';
    if (!customThemes || !customThemes.length) {
      const empty = document.createElement('div');
      empty.className = 'ct-empty';
      empty.textContent = 'No custom themes yet. Tap Add or install from Marketplace.';
      list.appendChild(empty);
      return;
    }
    customThemes.forEach((th) => {
      const card = document.createElement('div');
      card.className = 'ct-card';
      card.innerHTML = '<div class="ct-info"><div class="ct-name"></div><div class="ct-meta"></div></div><div class="ct-card-actions"><button type="button" class="effect-switch-btn"><span class="thumb"></span></button><button type="button" class="btn-icon-pill ct-remove" title="Delete theme"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg></button></div>';
      card.querySelector('.ct-name').textContent = th.name || 'Theme';
      card.querySelector('.ct-meta').textContent = [th.author && `by ${th.author}`, th.description].filter(Boolean).join(' · ') || 'CSS theme';
      const toggle = card.querySelector('.effect-switch-btn');
      toggle.classList.toggle('active', !!th.enabled);
      toggle.setAttribute('aria-pressed', String(!!th.enabled));
      toggle.addEventListener('click', (ev) => {
        ev.stopPropagation();
        tglTheme(th.id);
      });
      card.querySelector('.ct-remove').addEventListener('click', (ev) => {
        ev.stopPropagation();
        rmTheme(th.id);
      });
      list.appendChild(card);
    });
  }
  window.renderThemeCards = renderThemeCards;

  function getLoadedPluginsMap() {
    if (typeof loadedPlugins !== 'undefined' && loadedPlugins) return loadedPlugins;
    window.loadedPlugins = window.loadedPlugins || new Map();
    return window.loadedPlugins;
  }

  function getPluginListenersArr() {
    if (typeof pluginListeners !== 'undefined' && Array.isArray(pluginListeners)) return pluginListeners;
    window.pluginListeners = window.pluginListeners || [];
    return window.pluginListeners;
  }

  function runPlugin(p) {
    if (!p || !p.file || !p.code) return;
    const lp = getLoadedPluginsMap();
    if (lp.has(p.file)) return;
    try {
      const api = createPluginApi(p);
      const fn = new Function('Riff', 'plugin', String(p.code));
      const result = fn(api, api.plugin);
      lp.set(p.file, { stop: result && typeof result.stop === 'function' ? result.stop : null });
    } catch (e) { reportPluginError(p.file, e); }
  }

  function stopPlugin(p, silent) {
    if (!p || !p.file) return;
    const lp = getLoadedPluginsMap();
    const pl = getPluginListenersArr();
    const entry = lp.get(p.file);
    try { if (entry && entry.stop) entry.stop(); } catch (e) { reportPluginError(p.file, e); }
    for (let i = pl.length - 1; i >= 0; i--) {
      if (pl[i] && pl[i].file === p.file) pl.splice(i, 1);
    }
    if (typeof shuffleProvider !== 'undefined' && shuffleProvider && shuffleProvider.file === p.file) shuffleProvider = null;
    try {
      const esc = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(p.file) : p.file.replace(/"/g, '\\"');
      document.querySelectorAll(`style[data-plugin="${esc}"], [data-riff-plugin-node="${esc}"]`).forEach((n) => n.remove());
    } catch (_) {}
    const hadStop = !!(entry && entry.stop);
    lp.delete(p.file);
    if (!silent && !hadStop && entry) showToast(`Restart Riff to fully unload "${p.name || p.file}"`, 'info');
  }

  function tglPlugin(file, forceOn) {
    const p = (pluginsCache || []).find((x) => x && x.file === file);
    if (!p) return;
    p.enabled = forceOn !== undefined ? !!forceOn : !p.enabled;
    writeStoredArr(MOB_PLUGINS_KEY, pluginsCache);
    if (window.electronAPI && window.electronAPI.setPluginEnabled) {
      window.electronAPI.setPluginEnabled(p.file, p.enabled);
    }
    if (p.enabled) runPlugin(p); else stopPlugin(p, true);
    renderPluginCards();
    if (mktState.items.length) mktRender();
  }
  window.tglPlugin = tglPlugin;

  function rmPlugin(file) {
    const p = (pluginsCache || []).find((x) => x && x.file === file) || { file, name: file };
    stopPlugin(p, true);
    pluginsCache = (pluginsCache || []).filter((x) => x && x.file !== file);
    window.pluginsCache = pluginsCache;
    writeStoredArr(MOB_PLUGINS_KEY, pluginsCache);
    if (window.electronAPI && window.electronAPI.removePlugin) {
      window.electronAPI.removePlugin(file);
    }
    renderPluginCards();
    if (mktState.items.length) mktRender();
  }

  function renderPluginCards() {
    const list = document.getElementById('plugins-list');
    if (!list) return;
    list.innerHTML = '';
    if (!pluginsCache || !pluginsCache.length) {
      const empty = document.createElement('div');
      empty.className = 'ct-empty';
      empty.textContent = 'No plugins yet. Tap Add or install from Marketplace.';
      list.appendChild(empty);
      return;
    }
    pluginsCache.forEach((p) => {
      const card = document.createElement('div');
      card.className = 'ct-card plugin-card';
      card.innerHTML = '<div class="ct-info"><div class="ct-name"></div><div class="ct-meta"></div></div><div class="ct-card-actions"><button type="button" class="effect-switch-btn"><span class="thumb"></span></button><button type="button" class="btn-icon-pill ct-remove" title="Delete plugin"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg></button></div>';
      card.querySelector('.ct-name').textContent = `${p.name || p.file}${p.version ? ' v' + p.version : ''}`;
      card.querySelector('.ct-meta').textContent = [p.author && `by ${p.author}`, p.description, p.file].filter(Boolean).join(' · ');
      const toggle = card.querySelector('.effect-switch-btn');
      toggle.classList.toggle('active', !!p.enabled);
      toggle.setAttribute('aria-pressed', String(!!p.enabled));
      toggle.addEventListener('click', (ev) => {
        ev.stopPropagation();
        tglPlugin(p.file);
      });
      card.querySelector('.ct-remove').addEventListener('click', (ev) => {
        ev.stopPropagation();
        rmPlugin(p.file);
        showToast('Plugin deleted', 'info');
      });
      list.appendChild(card);
    });
  }
  window.renderPluginCards = renderPluginCards;

  async function loadPlugins() {
    if (window.electronAPI && window.electronAPI.listPlugins) {
      try {
        const list = await window.electronAPI.listPlugins();
        if (Array.isArray(list)) {
          pluginsCache = list;
          writeStoredArr(MOB_PLUGINS_KEY, pluginsCache);
        }
      } catch (_) {
        pluginsCache = readStoredArr(MOB_PLUGINS_KEY);
      }
    } else {
      pluginsCache = [];
      try {
        localStorage.removeItem(MOB_PLUGINS_KEY);
        Object.keys(localStorage).filter((k) => k.indexOf('riff_plugin_') === 0).forEach((k) => localStorage.removeItem(k));
      } catch (_) {}
    }
    window.pluginsCache = pluginsCache;
    const enabledFiles = new Set(pluginsCache.filter((p) => p && p.enabled).map((p) => p.file));
    const lp = getLoadedPluginsMap();
    [...lp.keys()].filter((f) => !enabledFiles.has(f)).forEach((f) => stopPlugin({ file: f, name: f }, true));
    pluginsCache.filter((p) => p && p.enabled).forEach(runPlugin);
    renderPluginCards();
    return pluginsCache;
  }

  async function reloadPluginsList() {
    await loadPlugins();
  }
  window.reloadPluginsList = reloadPluginsList;

  function rebindBtn(id, fn) {
    const oldEl = document.getElementById(id);
    if (!oldEl || !oldEl.parentNode) return null;
    const nextEl = oldEl.cloneNode(true);
    oldEl.parentNode.replaceChild(nextEl, oldEl);
    if (fn) nextEl.addEventListener('click', fn);
    return nextEl;
  }

  function bindThemePluginInputs() {
    const themeInput = document.getElementById('mob-theme-file-input');
    const pluginInput = document.getElementById('mob-plugin-file-input');
    const folderBtn = document.getElementById('btn-plugins-folder');
    if (folderBtn) {
      if (window.electronAPI && window.electronAPI.openPluginsFolder) {
        rebindBtn('btn-plugins-folder', () => window.electronAPI.openPluginsFolder());
      } else {
        folderBtn.style.display = 'none';
      }
    }
    rebindBtn('btn-plugins-reload', () => reloadPluginsList());
    rebindBtn('btn-add-theme', async () => {
      if (window.electronAPI && window.electronAPI.importThemes) {
        const added = await window.electronAPI.importThemes();
        if (added && added.length) {
          await loadThemes();
          renderThemeCards();
          showToast(`Added ${added.length} theme${added.length > 1 ? 's' : ''}`, 'info');
        }
      } else if (themeInput) {
        themeInput.value = '';
        themeInput.click();
      }
    });
    rebindBtn('btn-add-plugin', async () => {
      if (window.electronAPI && window.electronAPI.importPlugins) {
        const added = await window.electronAPI.importPlugins();
        if (added) {
          await loadPlugins();
          showToast(`Added ${added} plugin${added > 1 ? 's' : ''}`, 'info');
        }
      } else if (pluginInput) {
        pluginInput.value = '';
        pluginInput.click();
      }
    });
    if (themeInput && !themeInput._bound) {
      themeInput._bound = true;
      themeInput.addEventListener('change', async () => {
        const files = Array.from(themeInput.files || []);
        let added = 0;
        for (const f of files) {
          try {
            const css = await f.text();
            if (!css || css.length > 2 * 1024 * 1024) continue;
            const meta = parseHeaderMeta(css, f.name.replace(/\.css$/i, ''));
            const id = `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
            customThemes.push({ id, name: meta.name, author: meta.author, description: meta.description, enabled: false, css });
            added++;
          } catch (_) {}
        }
        if (added) {
          writeStoredArr(MOB_THEMES_KEY, customThemes);
          renderThemeCards();
          showToast(`Added ${added} theme${added > 1 ? 's' : ''}`, 'info');
        }
      });
    }
    if (pluginInput && !pluginInput._bound) {
      pluginInput._bound = true;
      pluginInput.addEventListener('change', async () => {
        const files = Array.from(pluginInput.files || []);
        let added = 0;
        for (const f of files) {
          try {
            const code = await f.text();
            if (!code || code.length > 1024 * 1024) continue;
            const cleanFile = f.name.replace(/[^\w.\- ]+/g, '_').replace(/\.js$/i, '') + '.js';
            const meta = parseHeaderMeta(code, cleanFile.replace(/\.js$/i, ''));
            const entry = { file: cleanFile, name: meta.name, author: meta.author, version: meta.version, description: meta.description, enabled: false, code };
            const idx = pluginsCache.findIndex((x) => x && x.file === cleanFile);
            if (idx >= 0) pluginsCache[idx] = entry; else pluginsCache.push(entry);
            added++;
          } catch (_) {}
        }
        if (added) {
          writeStoredArr(MOB_PLUGINS_KEY, pluginsCache);
          renderPluginCards();
          showToast(`Added ${added} plugin${added > 1 ? 's' : ''}`, 'info');
        }
      });
    }
  }

  var mktState = { tab: 'themes', items: [], loading: false, error: '', undoFn: null, undoTimer: null };

  function mktAbsUrl(u) {
    const s = String(u || '').trim();
    if (!s) return '';
    if (s.startsWith('data:')) return s;
    try {
      return new URL(s, MKT_ORIGIN).href;
    } catch (_) {
      return '';
    }
  }

  function mktNormItem(raw, idx) {
    if (!raw || typeof raw !== 'object') return null;
    const dlUrl = mktAbsUrl(raw.download_url || raw.url || raw.file_url || '');
    const rawType = String(raw.type || raw.category || raw.kind || '').toLowerCase();
    const isPlugin = rawType.includes('plugin') || rawType.includes('script') || rawType === 'js' || /\.js(\?|$)/i.test(dlUrl);
    const ver = raw.version ? String(raw.version).replace(/^v/i, '') : '';
    return {
      id: String(raw.id || raw.slug || `mkt_${idx}`),
      kind: isPlugin ? 'plugins' : 'themes',
      name: String(raw.name || raw.title || 'Untitled'),
      version: ver ? 'v' + ver : '',
      author: String(raw.author || raw.creator || ''),
      description: String(raw.description || raw.desc || ''),
      cover: mktAbsUrl(raw.cover_url || raw.cover || raw.image_url || raw.image || raw.thumbnail || raw.preview_url || raw.preview || ''),
      download_url: dlUrl
    };
  }

  function mktTab(tab) {
    mktState.tab = tab === 'plugins' ? 'plugins' : 'themes';
    const seg = document.getElementById('mkt-seg');
    if (seg) {
      seg.dataset.active = mktState.tab;
      seg.querySelectorAll('.mkt-seg-btn').forEach((b) => {
        const on = b.dataset.mktTab === mktState.tab;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', String(on));
      });
    }
    mktRender();
  }
  window.mktTab = mktTab;

  function mktBustUrl(url) {
    try {
      const u = new URL(url);
      u.searchParams.set('_t', String(Date.now()));
      return u.href;
    } catch (_) {
      return url;
    }
  }

  async function mktFetchText(url) {
    const bustUrl = mktBustUrl(url);
    const cap = typeof window !== 'undefined' ? window.Capacitor : null;
    const isNative = !!(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
    const capHttp = cap && cap.Plugins && cap.Plugins.CapacitorHttp;
    let lastErr = null;

    if (isNative && capHttp && typeof capHttp.request === 'function') {
      try {
        const res = await capHttp.request({
          url: bustUrl,
          method: 'GET',
          headers: { Accept: '*/*' },
          responseType: 'text',
          connectTimeout: 15000,
          readTimeout: 15000
        });
        const status = Number(res && res.status) || 0;
        if (status >= 200 && status < 300) {
          return typeof res.data === 'string' ? res.data : (res.data != null ? JSON.stringify(res.data) : '');
        }
        throw new Error(`HTTP ${status || 'error'}`);
      } catch (err) {
        lastErr = err;
      }
    }

    const webFetch = (isNative && typeof window.CapacitorWebFetch === 'function')
      ? window.CapacitorWebFetch.bind(window)
      : fetch;
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 15000) : null;
    try {
      const opts = isNative
        ? (ctrl ? { signal: ctrl.signal } : undefined)
        : (ctrl ? { cache: 'no-store', signal: ctrl.signal } : { cache: 'no-store' });
      const res = await webFetch(bustUrl, opts);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      throw err || lastErr || new Error('Failed to fetch');
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function mktLoad(force) {
    if (mktState.loading) return;
    if (!force && mktState.items.length > 0) {
      mktRender();
      return;
    }
    mktState.loading = true;
    mktState.error = '';
    mktRender();
    try {
      const rawText = await mktFetchText(MKT_API_URL);
      const data = JSON.parse(String(rawText || '').replace(/^\uFEFF/, ''));
      const rawList = Array.isArray(data)
        ? data
        : Array.isArray(data && data.items)
          ? data.items
          : Array.isArray(data && data.data)
            ? data.data
            : [
                ...(Array.isArray(data && data.themes) ? data.themes.map((x) => ({ ...x, type: x.type || 'theme' })) : []),
                ...(Array.isArray(data && data.plugins) ? data.plugins.map((x) => ({ ...x, type: x.type || 'plugin' })) : [])
              ];
      mktState.items = rawList.map(mktNormItem).filter(Boolean);
    } catch (err) {
      mktState.error = err && err.message ? err.message : 'Failed to load Marketplace';
    } finally {
      mktState.loading = false;
      mktRender();
    }
  }
  window.mktLoad = mktLoad;

  function mktIsApplied(item) {
    if (item.kind === 'themes') {
      return (customThemes || []).some((x) => x && x.enabled && (x.mktId === item.id || x.name === item.name));
    }
    const slugFile = `mkt-${String(item.id).replace(/[^\w.\-]+/g, '_')}.js`;
    return (pluginsCache || []).some((x) => x && x.enabled && (x.mktId === item.id || x.file === slugFile || x.name === item.name));
  }

  function mktRender() {
    const grid = document.getElementById('mkt-grid');
    if (!grid) return;
    grid.innerHTML = '';
    if (mktState.loading) {
      grid.innerHTML = '<div class="mkt-state"><span class="riff-dots-loader lg" aria-hidden="true"><i></i><i></i><i></i></span></div>';
      return;
    }
    if (mktState.error) {
      grid.innerHTML = `<div class="mkt-state"><span>${escapeHtml(mktState.error)}</span><button type="button" class="btn-pill-primary" id="mkt-retry-btn">Retry</button></div>`;
      const retry = grid.querySelector('#mkt-retry-btn');
      if (retry) retry.addEventListener('click', () => mktLoad(true));
      return;
    }
    const list = mktState.items.filter((x) => x.kind === mktState.tab);
    if (!list.length) {
      grid.innerHTML = '<div class="mkt-state">Nothing here yet</div>';
      return;
    }
    const frag = document.createDocumentFragment();
    list.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'mkt-card';
      const applied = mktIsApplied(item);
      card.innerHTML = `
        <div class="mkt-cover-wrap">
          ${item.cover ? `<img class="mkt-cover" src="${escapeHtml(item.cover)}" alt="" loading="lazy" decoding="async">` : '<span class="mkt-riff-ico mkt-cover-fb" aria-hidden="true"></span>'}
        </div>
        <div class="mkt-body">
          <div class="mkt-meta-top">
            <span class="mkt-name"></span>
            ${item.version ? `<span class="mkt-ver">${escapeHtml(item.version)}</span>` : ''}
          </div>
          ${item.author ? `<span class="mkt-author">${escapeHtml('by ' + item.author)}</span>` : ''}
          ${item.description ? `<p class="mkt-desc"></p>` : ''}
        </div>
        <button type="button" class="mkt-apply-btn${applied ? ' is-applied' : ''}">${applied ? 'Applied' : 'Apply'}</button>
      `;
      card.querySelector('.mkt-name').textContent = item.name;
      const descEl = card.querySelector('.mkt-desc');
      if (descEl) descEl.textContent = item.description;
      const img = card.querySelector('.mkt-cover');
      if (img) {
        img.addEventListener('error', () => {
          const wrap = card.querySelector('.mkt-cover-wrap');
          if (wrap) wrap.innerHTML = '<span class="mkt-riff-ico mkt-cover-fb" aria-hidden="true"></span>';
        });
      }
      const btn = card.querySelector('.mkt-apply-btn');
      btn.addEventListener('click', () => mktApply(item, btn));
      frag.appendChild(card);
    });
    grid.appendChild(frag);
  }
  window.mktRender = mktRender;

  function mktHideUndo() {
    if (mktState.undoTimer) {
      clearTimeout(mktState.undoTimer);
      mktState.undoTimer = null;
    }
    mktState.undoFn = null;
    const bar = document.getElementById('mkt-undo-bar');
    if (bar) bar.classList.add('hidden');
  }

  function mktShowUndo(msg, undoFn) {
    mktHideUndo();
    const bar = document.getElementById('mkt-undo-bar');
    const txt = document.getElementById('mkt-undo-msg');
    if (!bar || !txt) return;
    mktState.undoFn = undoFn;
    txt.textContent = msg;
    bar.classList.remove('hidden');
    mktState.undoTimer = setTimeout(() => {
      mktHideUndo();
    }, 3000);
  }

  function mktUndo() {
    const fn = mktState.undoFn;
    mktHideUndo();
    if (typeof fn === 'function') fn();
  }
  window.mktUndo = mktUndo;

  async function mktApply(item, btn) {
    if (!item || !item.download_url) {
      showToast('Missing download URL', 'error');
      return;
    }
    if (btn) {
      btn.disabled = true;
      btn.textContent = '...';
    }
    try {
      const content = await mktFetchText(item.download_url);
      if (!content) throw new Error('Empty file');

      if (item.kind === 'themes') {
        const prevEnabledIds = (customThemes || []).filter((x) => x && x.enabled).map((x) => x.id);
        const existingIdx = (customThemes || []).findIndex((x) => x && (x.mktId === item.id || x.name === item.name));
        const prevEntry = existingIdx >= 0 ? { ...customThemes[existingIdx] } : null;
        const themeId = prevEntry ? prevEntry.id : `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        customThemes.forEach((x) => {
          if (x && x.enabled) {
            x.enabled = false;
            if (window.electronAPI && window.electronAPI.setThemeEnabled) window.electronAPI.setThemeEnabled(x.id, false);
          }
        });
        const newEntry = {
          id: themeId,
          mktId: item.id,
          name: item.name,
          author: item.author,
          description: item.description,
          enabled: true,
          css: content
        };
        if (window.electronAPI && window.electronAPI.installThemeRaw) {
          const saved = await window.electronAPI.installThemeRaw(newEntry);
          if (saved && saved.id) newEntry.id = saved.id;
        }
        if (existingIdx >= 0) customThemes[existingIdx] = newEntry; else customThemes.push(newEntry);
        window.customThemes = customThemes;
        writeStoredArr(MOB_THEMES_KEY, customThemes);
        applyCustomStyles();
        renderThemeCards();
        mktRender();
        mktShowUndo(`Applied "${item.name}"`, () => {
          if (prevEntry) {
            const idx = customThemes.findIndex((x) => x && x.id === newEntry.id);
            if (idx >= 0) customThemes[idx] = prevEntry;
            if (window.electronAPI && window.electronAPI.installThemeRaw) window.electronAPI.installThemeRaw(prevEntry);
          } else {
            customThemes = customThemes.filter((x) => x && x.id !== newEntry.id);
            if (window.electronAPI && window.electronAPI.removeTheme) window.electronAPI.removeTheme(newEntry.id);
          }
          customThemes.forEach((x) => {
            if (!x) return;
            const restoreOn = prevEnabledIds.includes(x.id);
            x.enabled = restoreOn;
            if (window.electronAPI && window.electronAPI.setThemeEnabled) window.electronAPI.setThemeEnabled(x.id, restoreOn);
          });
          window.customThemes = customThemes;
          writeStoredArr(MOB_THEMES_KEY, customThemes);
          applyCustomStyles();
          renderThemeCards();
          mktRender();
        });
      } else {
        const file = `mkt-${String(item.id).replace(/[^\w.\-]+/g, '_')}.js`;
        const existingIdx = (pluginsCache || []).findIndex((x) => x && (x.mktId === item.id || x.file === file));
        const prevEntry = existingIdx >= 0 ? { ...pluginsCache[existingIdx] } : null;
        if (prevEntry) stopPlugin(prevEntry, true);
        const newEntry = {
          file,
          mktId: item.id,
          name: item.name,
          author: item.author,
          version: item.version.replace(/^v/i, ''),
          description: item.description,
          enabled: true,
          code: content
        };
        if (window.electronAPI && window.electronAPI.installPluginRaw) {
          await window.electronAPI.installPluginRaw(newEntry);
        }
        if (existingIdx >= 0) pluginsCache[existingIdx] = newEntry; else pluginsCache.push(newEntry);
        window.pluginsCache = pluginsCache;
        writeStoredArr(MOB_PLUGINS_KEY, pluginsCache);
        runPlugin(newEntry);
        renderPluginCards();
        mktRender();
        mktShowUndo(`Applied "${item.name}"`, () => {
          stopPlugin(newEntry, true);
          if (prevEntry) {
            const idx = pluginsCache.findIndex((x) => x && x.file === file);
            if (idx >= 0) pluginsCache[idx] = prevEntry;
            if (window.electronAPI && window.electronAPI.installPluginRaw) window.electronAPI.installPluginRaw(prevEntry);
            if (prevEntry.enabled) runPlugin(prevEntry);
          } else {
            pluginsCache = pluginsCache.filter((x) => x && x.file !== file);
            if (window.electronAPI && window.electronAPI.removePlugin) window.electronAPI.removePlugin(file);
          }
          window.pluginsCache = pluginsCache;
          writeStoredArr(MOB_PLUGINS_KEY, pluginsCache);
          renderPluginCards();
          mktRender();
        });
      }
    } catch (err) {
      showToast(`Failed to apply: ${err && err.message ? err.message : err}`, 'error');
      mktRender();
    }
  }
  window.mktApply = mktApply;

  var RECAP_REMOTE_HTML_URL = 'https://raw.githubusercontent.com/rootscripts/riffrecap/main/index.html';
  var RECAP_ARCHIVE_KEY = 'devsize_recap_archive';
  var RECAP_HTML_TEMPLATE_KEY = 'devsize_recap_html_template';
  var recapActivePeriod = 'monthly';
  var recapActiveStatsPayload = null;
  var _recapTemplateFetchPromise = null;

  function getRecapArchiveMap() {
    try {
      const raw = localStorage.getItem(RECAP_ARCHIVE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function saveRecapArchiveMap(map) {
    if (!map || typeof map !== 'object') return;
    try {
      const serialized = JSON.stringify(map);
      localStorage.setItem(RECAP_ARCHIVE_KEY, serialized);
      if (window.__RIFF_STORAGE_MAP__ && typeof window.__RIFF_STORAGE_MAP__ === 'object') {
        window.__RIFF_STORAGE_MAP__[RECAP_ARCHIVE_KEY] = serialized;
      }
      if (window.electronAPI && window.electronAPI.storageSaveBatch && window.__RIFF_STORAGE_MAP__) {
        window.electronAPI.storageSaveBatch(window.__RIFF_STORAGE_MAP__);
      } else if (typeof window.flushStorage === 'function') {
        window.flushStorage();
      }
    } catch (_) {}
  }

  async function fetchOrGetCachedRecapHtmlTemplate() {
    if (_recapTemplateFetchPromise) return _recapTemplateFetchPromise;
    _recapTemplateFetchPromise = (async () => {
      try {
        const txt = await mktFetchText(RECAP_REMOTE_HTML_URL);
        if (txt && txt.includes('<html')) {
          try { localStorage.setItem(RECAP_HTML_TEMPLATE_KEY, txt); } catch (_) {}
          return txt;
        }
      } catch (_) {}
      try {
        const cached = localStorage.getItem(RECAP_HTML_TEMPLATE_KEY);
        if (cached && cached.includes('<html')) return cached;
      } catch (_) {}
      const archive = getRecapArchiveMap();
      for (const k of Object.keys(archive)) {
        if (archive[k] && typeof archive[k].html === 'string' && archive[k].html.includes('<html')) {
          return archive[k].html;
        }
      }
      return '';
    })().finally(() => {
      _recapTemplateFetchPromise = null;
    });
    return _recapTemplateFetchPromise;
  }

  function buildRenderedRecapHtmlSnapshot(templateHtml, stats) {
    if (!templateHtml || typeof templateHtml !== 'string') return '';
    if (!stats || typeof stats !== 'object') return templateHtml;
    const safeJsonPayload = JSON.stringify(stats).replace(/<\//g, '<\\/');
    const bootstrapScript = `<script>(function(){var d=${safeJsonPayload};window.__RIFF_RECAP_DATA__=d;function s(){try{window.postMessage({type:'riff-recap-data',payload:d},'*');}catch(_){}}if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',function(){s();setTimeout(s,120);});}else{s();setTimeout(s,120);}window.addEventListener('load',function(){s();setTimeout(s,200);});})();</script>`;
    const cleaned = templateHtml.replace(/<script>\(function\(\)\{var d=[\s\S]*?window\.__RIFF_RECAP_DATA__=[\s\S]*?<\/script>/g, '');
    if (cleaned.includes('</body>')) {
      return cleaned.replace('</body>', `${bootstrapScript}</body>`);
    }
    return cleaned + bootstrapScript;
  }

  function persistRecapToArchive(stats, templateHtml) {
    if (!stats || !stats.isEligible || !(stats.playedTrackCount >= 15)) return null;
    const periodId = String(stats.periodId || '');
    if (!periodId) return null;
    const archive = getRecapArchiveMap();
    const existing = archive[periodId] || {};
    const baseHtml = templateHtml || existing.html || localStorage.getItem(RECAP_HTML_TEMPLATE_KEY) || '';
    const renderedHtml = baseHtml ? buildRenderedRecapHtmlSnapshot(baseHtml, stats) : '';
    const cover = stats.cover
      || (stats.topTracks && stats.topTracks[0] && stats.topTracks[0].cover)
      || (stats.topArtists && stats.topArtists[0] && stats.topArtists[0].cover)
      || existing.cover
      || '';
    const entry = {
      id: periodId,
      period: stats.period || (/^\d{4}$/.test(periodId) ? 'yearly' : 'monthly'),
      cardTitle: stats.cardTitle || (/^\d{4}$/.test(periodId) ? `RECAP ${periodId}` : periodId),
      periodLabel: stats.periodLabel || '',
      cover,
      savedAt: existing.savedAt || Date.now(),
      updatedAt: Date.now(),
      data: stats,
      html: renderedHtml
    };
    archive[periodId] = entry;
    saveRecapArchiveMap(archive);
    return entry;
  }

  async function backfillMissedRecapsToArchive() {
    if (typeof window.getEligibleRecapPeriodIds !== 'function') return;
    const archive = getRecapArchiveMap();
    let changed = false;
    Object.keys(archive).forEach(k => {
      const item = archive[k];
      const count = Number(item && item.data && (item.data.playedTrackCount || item.data.totalPlayEvents || (Array.isArray(item.data.topTracks) ? item.data.topTracks.length : 0))) || 0;
      if (count < 15 && (!item || !item.data || !item.data.isEligible)) {
        delete archive[k];
        changed = true;
      }
    });
    if (changed) saveRecapArchiveMap(archive);

    const eligibleStatsList = window.getEligibleRecapPeriodIds();
    if (!Array.isArray(eligibleStatsList) || eligibleStatsList.length === 0) return;

    const needsTemplate = eligibleStatsList.some(st => {
      const ex = archive[st.periodId];
      return !ex || !ex.html || !ex.html.includes('<html');
    });
    const templateHtml = needsTemplate ? await fetchOrGetCachedRecapHtmlTemplate() : (localStorage.getItem(RECAP_HTML_TEMPLATE_KEY) || '');

    for (const st of eligibleStatsList) {
      if (!st || !st.periodId || !st.isEligible || !(st.playedTrackCount >= 15)) continue;
      const existing = archive[st.periodId];
      if (!existing || !existing.data || !existing.html) {
        persistRecapToArchive(st, templateHtml);
      }
    }
  }
  window.backfillMissedRecapsToArchive = backfillMissedRecapsToArchive;

  function closeSettingsCleanlyForRecap() {
    if (typeof resetSettingsSearch === 'function') resetSettingsSearch();
    const vs = el.viewSettings || document.getElementById('view-settings');
    const isMob = typeof window.isMobile === 'function' && window.isMobile();
    if (vs && vs.classList.contains('active')) {
      vs.classList.remove('active', 'modal-open', 'mobile-settings-subpage', 'mobile-settings-searching', 'searching', 'm-settings-enter', 'm-settings-exit');
      if (isMob) {
        const prev = (state && state.previousView && state.previousView !== 'settings') ? state.previousView : 'discover';
        if (typeof window.switchView === 'function') window.switchView(prev);
        else if (typeof goHome === 'function') goHome();
      } else if (typeof closeSettingsModal === 'function') {
        closeSettingsModal();
      }
    }
  }

  function renderAccountRecapsArchive() {
    const section = document.getElementById('account-recaps-section');
    const grid = document.getElementById('account-recaps-grid');
    if (!section || !grid) return;
    const archive = getRecapArchiveMap();
    const entries = Object.values(archive).filter(item => {
      if (!item || !item.id || !item.data) return false;
      const d = item.data;
      const eligible = Boolean(d.isEligible || (Number(d.playedTrackCount) >= 15));
      return eligible && Array.isArray(d.topTracks) && d.topTracks.length > 0;
    });

    if (entries.length === 0) {
      grid.innerHTML = '';
      section.classList.add('hidden');
      return;
    }

    entries.sort((a, b) => {
      const aYearly = /^\d{4}$/.test(String(a.id));
      const bYearly = /^\d{4}$/.test(String(b.id));
      if (aYearly !== bYearly) return aYearly ? -1 : 1;
      return String(b.id).localeCompare(String(a.id));
    });

    section.classList.remove('hidden');
    grid.innerHTML = '';
    const frag = document.createDocumentFragment();
    const watchText = typeof t === 'function' ? t('Click to watch') : 'Click to watch';

    entries.forEach(item => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'account-recap-card';
      card.dataset.recapId = String(item.id);
      const cover = String(item.cover || (item.data && item.data.cover) || (item.data && item.data.topTracks && item.data.topTracks[0] && item.data.topTracks[0].cover) || '').trim();
      const rawTitle = String(item.cardTitle || (item.data && item.data.cardTitle) || item.id).toUpperCase();
      card.innerHTML = `
        <div class="account-recap-card-bg">
          ${cover ? `<img class="account-recap-card-img" src="${escapeHtml(cover)}" alt="" loading="lazy" decoding="async" draggable="false">` : ''}
        </div>
        <div class="account-recap-card-shade"></div>
        <div class="account-recap-card-hover">
          <span class="account-recap-card-watch">${escapeHtml(watchText)}</span>
        </div>
        <span class="account-recap-card-title">${escapeHtml(rawTitle)}</span>
      `;
      const img = card.querySelector('.account-recap-card-img');
      if (img) {
        img.addEventListener('error', () => { img.remove(); });
      }
      card.addEventListener('click', () => {
        closeSettingsCleanlyForRecap();
        openRiffRecapStory(item.id);
      });
      frag.appendChild(card);
    });
    grid.appendChild(frag);
  }
  window.renderAccountRecapsArchive = renderAccountRecapsArchive;

  function getRecapSeenStorageKey(period) {
    if (typeof window.resolveRecapPeriodSpec === 'function') {
      const spec = window.resolveRecapPeriodSpec(period);
      if (spec && spec.periodId) {
        return `riff_recap_seen_${spec.periodId}`;
      }
    }
    const now = new Date();
    const isYearly = period === 'yearly' || now.getMonth() === 11;
    if (isYearly) {
      return `riff_recap_seen_yearly_${now.getFullYear()}`;
    }
    return `riff_recap_seen_monthly_${now.getFullYear()}_${now.getMonth()}`;
  }

  function markRecapPeriodSeen(period) {
    try {
      const key = getRecapSeenStorageKey(period);
      localStorage.setItem(key, '1');
      if (window.__RIFF_STORAGE_MAP__ && typeof window.__RIFF_STORAGE_MAP__ === 'object') {
        window.__RIFF_STORAGE_MAP__[key] = '1';
      }
      if (window.electronAPI && window.electronAPI.storageSaveBatch && window.__RIFF_STORAGE_MAP__) {
        window.electronAPI.storageSaveBatch(window.__RIFF_STORAGE_MAP__);
      }
    } catch (_) {}
  }

  function ensureRecapMobileSheet() {
    let backdrop = document.getElementById('riff-recap-mobile-backdrop');
    if (backdrop) return backdrop;
    backdrop = document.createElement('div');
    backdrop.id = 'riff-recap-mobile-backdrop';
    backdrop.className = 'riff-recap-mobile-backdrop hidden';
    backdrop.innerHTML = `
      <div class="riff-recap-mobile-sheet" id="riff-recap-mobile-sheet">
        <div class="riff-recap-halftone-bg" aria-hidden="true">
          <span class="riff-recap-dot dot-1"></span>
          <span class="riff-recap-dot dot-2"></span>
          <span class="riff-recap-dot dot-3"></span>
          <span class="riff-recap-halftone-pattern"></span>
        </div>
        <div class="riff-recap-drag-zone" id="riff-recap-drag-zone">
          <div class="riff-recap-drag-handle"></div>
        </div>
        <div class="riff-recap-mobile-body">
          <img class="riff-recap-bare-logo" src="../../assets/riff.svg" onerror="this.onerror=null;this.src='assets/riff.svg'" alt="Riff" decoding="async" draggable="false">
          <span class="riff-recap-badge" id="riff-recap-mob-period">2026 YEARLY RECAP</span>
          <h3 class="riff-recap-title" data-i18n>Your Riff Recap is here</h3>
          <p class="riff-recap-sub" id="riff-recap-mob-sub" data-i18n>See your top tracks, artists, and presets.</p>
          <div class="riff-recap-mobile-actions">
            <button type="button" class="riff-recap-btn-later" id="btn-recap-mob-later" data-i18n>Later</button>
            <button type="button" class="riff-recap-btn-watch" id="btn-recap-mob-watch" data-i18n>Watch</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) dismissRecapInvite(true);
    });
    backdrop.querySelector('#btn-recap-mob-later').addEventListener('click', () => {
      dismissRecapInvite(true);
    });
    backdrop.querySelector('#btn-recap-mob-watch').addEventListener('click', () => {
      dismissRecapInvite(true);
      openRiffRecapStory(recapActivePeriod);
    });

    const sheet = backdrop.querySelector('#riff-recap-mobile-sheet');
    const dragZone = backdrop.querySelector('#riff-recap-drag-zone');
    let startY = 0;
    let deltaY = 0;
    let dragging = false;
    if (dragZone && sheet) {
      dragZone.addEventListener('touchstart', (e) => {
        if (!e.touches || !e.touches[0]) return;
        dragging = true;
        startY = e.touches[0].clientY;
        deltaY = 0;
        sheet.style.transition = 'none';
      }, { passive: true });
      dragZone.addEventListener('touchmove', (e) => {
        if (!dragging || !e.touches || !e.touches[0]) return;
        deltaY = Math.max(0, e.touches[0].clientY - startY);
        sheet.style.transform = `translate3d(0, ${deltaY}px, 0)`;
      }, { passive: true });
      const endTouch = () => {
        if (!dragging) return;
        dragging = false;
        sheet.style.transition = '';
        if (deltaY > 75) {
          sheet.style.transform = '';
          dismissRecapInvite(true);
        } else {
          sheet.style.transform = '';
        }
      };
      dragZone.addEventListener('touchend', endTouch);
      dragZone.addEventListener('touchcancel', endTouch);
    }
    return backdrop;
  }

  function showRecapInvite(period = 'monthly') {
    const spec = typeof window.resolveRecapPeriodSpec === 'function'
      ? window.resolveRecapPeriodSpec(period)
      : { period: (period === 'yearly' || new Date().getMonth() === 11) ? 'yearly' : 'monthly', periodId: period, periodLabel: period === 'yearly' ? '2026 Yearly Recap' : 'Monthly Recap' };
    const stats = typeof window.computeRecapStats === 'function' ? window.computeRecapStats(spec.periodId || period) : null;
    if (!stats || !stats.isEligible || !(stats.playedTrackCount >= 15)) {
      return false;
    }
    recapActivePeriod = spec.periodId || spec.period;
    recapActiveStatsPayload = stats;
    markRecapPeriodSeen(recapActivePeriod);
    fetchOrGetCachedRecapHtmlTemplate().then(tpl => {
      if (tpl) {
        persistRecapToArchive(stats, tpl);
        renderAccountRecapsArchive();
      }
    }).catch(() => {});
    const backdrop = ensureRecapMobileSheet();
    const periodEl = backdrop.querySelector('#riff-recap-mob-period');
    const subEl = backdrop.querySelector('#riff-recap-mob-sub');
    if (periodEl) {
      periodEl.textContent = stats.periodLabel || (spec.period === 'yearly' ? '2026 Yearly Recap' : 'Monthly Recap');
    }
    if (subEl) {
      subEl.textContent = typeof t === 'function' ? t('See your top tracks, artists, and presets.') : 'See your top tracks, artists, and presets.';
    }
    backdrop.classList.remove('hidden');
    requestAnimationFrame(() => backdrop.classList.add('visible'));
    return true;
  }
  window.showRecapInvite = showRecapInvite;

  function dismissRecapInvite(markSeen = true) {
    if (markSeen) {
      markRecapPeriodSeen(recapActivePeriod);
    }
    const backdrop = document.getElementById('riff-recap-mobile-backdrop');
    if (backdrop) {
      backdrop.classList.remove('visible');
      setTimeout(() => backdrop.classList.add('hidden'), 240);
    }
  }

  function closeRiffRecapStory() {
    const overlay = document.getElementById('riff-recap-story-overlay');
    const wasOpen = Boolean(overlay);
    if (overlay) overlay.remove();
    if (!wasOpen) return;
    state.loadToken = (state.loadToken || 0) + 1;
    if (state.currentAbortController) {
      try { state.currentAbortController.abort(); } catch (_) {}
      state.currentAbortController = null;
    }
    if (el.nativeAudio) {
      el.nativeAudio.muted = false;
      try {
        el.nativeAudio.pause();
        el.nativeAudio.currentTime = 0;
        el.nativeAudio.removeAttribute('src');
        el.nativeAudio.load();
      } catch (_) {}
    }
    state.currentTrack = null;
    state.isPlaying = false;
    state.isLoadingTrack = false;
    try { localStorage.removeItem('riff_last_playback_state'); } catch (_) {}
    document.body.classList.remove('is-playing', 'has-active-track');
    if (typeof stopVisualizers === 'function') stopVisualizers();
    if (typeof setPlayPauseState === 'function') setPlayPauseState(false, false);
    if (typeof updatePlayPauseButton === 'function') updatePlayPauseButton(false, false);
    if (typeof updateNowPlayingUI === 'function') updateNowPlayingUI(null);
    if (state.isTvKaraokeOpen && typeof closeTvKaraoke === 'function') {
      try { closeTvKaraoke(); } catch (_) {}
    }
    const playbarFill = document.querySelector('#playbar > .mobile-playbar-progress-fill');
    if (playbarFill) playbarFill.style.transform = 'scaleX(0)';
    const playbarBuffered = document.querySelector('#playbar > .mobile-playbar-buffered-fill');
    if (playbarBuffered) {
      playbarBuffered.style.transition = 'none';
      playbarBuffered.style.transform = 'scaleX(0)';
    }
    const tvkProgBuffered = document.getElementById('tvk-mobile-prog-buffered');
    if (tvkProgBuffered) {
      tvkProgBuffered.style.transition = 'none';
      tvkProgBuffered.style.transform = 'scaleX(0)';
    }
    if (typeof window.resetAudioBufferUI === 'function') window.resetAudioBufferUI();
    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.playbackState = 'none';
        navigator.mediaSession.metadata = null;
      } catch (_) {}
    }
  }
  window.closeRiffRecapStory = closeRiffRecapStory;

  async function openRiffRecapStory(period = 'monthly') {
    const existing = document.getElementById('riff-recap-story-overlay');
    if (existing) existing.remove();

    const archive = getRecapArchiveMap();
    const spec = typeof window.resolveRecapPeriodSpec === 'function'
      ? window.resolveRecapPeriodSpec(period)
      : { periodId: String(period || 'monthly'), period };
    const periodId = String(spec.periodId || period || '');
    const archivedEntry = archive[periodId] || archive[String(period)] || null;

    let stats = typeof window.computeRecapStats === 'function'
      ? window.computeRecapStats(periodId || period)
      : null;

    if ((!stats || !stats.isEligible || !(stats.playedTrackCount >= 15)) && archivedEntry && archivedEntry.data) {
      stats = archivedEntry.data;
    }

    if (!stats || !stats.isEligible || !(stats.playedTrackCount >= 15)) {
      return false;
    }

    closeSettingsCleanlyForRecap();

    recapActivePeriod = periodId || period;
    recapActiveStatsPayload = stats;
    markRecapPeriodSeen(recapActivePeriod);

    const overlay = document.createElement('div');
    overlay.id = 'riff-recap-story-overlay';
    overlay.className = 'riff-recap-story-overlay';

    let htmlDoc = (archivedEntry && typeof archivedEntry.html === 'string' && archivedEntry.html.includes('<html'))
      ? archivedEntry.html
      : '';

    if (!htmlDoc) {
      const templateHtml = await fetchOrGetCachedRecapHtmlTemplate();
      if (templateHtml) {
        const saved = persistRecapToArchive(stats, templateHtml);
        htmlDoc = (saved && saved.html) ? saved.html : buildRenderedRecapHtmlSnapshot(templateHtml, stats);
        renderAccountRecapsArchive();
      }
    } else {
      persistRecapToArchive(stats, htmlDoc);
      renderAccountRecapsArchive();
    }

    if (!htmlDoc) {
      overlay.innerHTML = `
        <div class="riff-recap-error-screen">
          <button type="button" class="riff-recap-error-close" id="btn-recap-error-close" aria-label="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M18.4765 4.46967C18.7694 4.17683 19.2442 4.1768 19.5371 4.46967C19.8299 4.76255 19.8299 5.23734 19.5371 5.53022L13.0634 12.0029L19.5302 18.4697C19.823 18.7626 19.8231 19.2374 19.5302 19.5302C19.2374 19.8231 18.7626 19.823 18.4697 19.5302L12.0029 13.0634L5.53705 19.5302C5.24417 19.823 4.76938 19.823 4.47651 19.5302C4.18363 19.2373 4.18367 18.7626 4.47651 18.4697L10.9423 12.0029L4.46967 5.53022C4.17678 5.23732 4.17678 4.76256 4.46967 4.46967C4.76256 4.17678 5.23732 4.17678 5.53022 4.46967L12.0029 10.9423L18.4765 4.46967Z"/></svg>
          </button>
          <span class="riff-recap-error-text">Couldn't load Riff Recap.</span>
        </div>
      `;
      document.body.appendChild(overlay);
      overlay.querySelector('#btn-recap-error-close').addEventListener('click', () => closeRiffRecapStory());
      return false;
    }

    const iframe = document.createElement('iframe');
    iframe.id = 'riff-recap-iframe';
    iframe.className = 'riff-recap-iframe';
    iframe.setAttribute('allow', 'autoplay');
    iframe.srcdoc = htmlDoc;
    overlay.appendChild(iframe);
    document.body.appendChild(overlay);

    const sendPayload = () => {
      try {
        if (iframe.contentWindow) {
          iframe.contentWindow.postMessage({ type: 'riff-recap-data', payload: stats }, '*');
        }
      } catch (_) {}
    };
    iframe.addEventListener('load', () => {
      sendPayload();
      setTimeout(sendPayload, 250);
    });
    return true;
  }
  window.openRiffRecapStory = openRiffRecapStory;

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.getElementById('riff-recap-story-overlay')) {
      closeRiffRecapStory();
    }
  });

  window.addEventListener('message', (e) => {
    const data = e && e.data;
    if (!data || typeof data !== 'object' || typeof data.type !== 'string') return;
    if (data.type === 'riff-recap-ready') {
      const iframe = document.getElementById('riff-recap-iframe');
      const stats = recapActiveStatsPayload || (typeof window.computeRecapStats === 'function' ? window.computeRecapStats(recapActivePeriod) : null);
      if (iframe && iframe.contentWindow && stats) {
        iframe.contentWindow.postMessage({ type: 'riff-recap-data', payload: stats }, '*');
      }
    } else if (data.type === 'riff-recap-play') {
      const tr = data.track;
      if (tr && typeof window.playTrack === 'function') {
        const matchFromHist = (state.history || []).find(h => h && ((tr.id && h.id === tr.id) || (h.title === tr.title && h.artist === tr.artist)));
        const target = matchFromHist || {
          id: tr.id || '',
          title: tr.title || 'Untitled',
          artist: tr.artist || '',
          thumbnail: tr.cover || tr.thumbnail || '',
          cover: tr.cover || tr.thumbnail || '',
          url: tr.url || '',
          platform: tr.platform || state.platform || 'ytmusic'
        };
        const audio = el.nativeAudio;
        const seekRatio = (typeof data.progress === 'number' && data.progress > 0 && data.progress < 1) ? data.progress : 0.45;
        const wantsMidSeek = data.seekMiddle !== false;
        const bindRecapMidSeek = () => {
          if (!audio) return;
          if (audio._recapSeekHandler) {
            audio.removeEventListener('loadedmetadata', audio._recapSeekHandler);
            audio.removeEventListener('canplay', audio._recapSeekHandler);
            audio._recapSeekHandler = null;
          }
          const onReady = () => {
            if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
            audio.currentTime = Math.floor(audio.duration * seekRatio);
            if (audio._recapSeekHandler) {
              audio.removeEventListener('loadedmetadata', audio._recapSeekHandler);
              audio.removeEventListener('canplay', audio._recapSeekHandler);
              audio._recapSeekHandler = null;
            }
          };
          audio._recapSeekHandler = onReady;
          audio.addEventListener('loadedmetadata', onReady);
          audio.addEventListener('canplay', onReady);
        };

        if (!state.currentTrack || !isSameTrack(state.currentTrack, target)) {
          if (wantsMidSeek) bindRecapMidSeek();
          window.playTrack(target, [target], 0, 'recap');
        } else {
          if ((data.seekMiddle || typeof data.progress === 'number') && audio) {
            if (Number.isFinite(audio.duration) && audio.duration > 0) {
              audio.currentTime = Math.floor(audio.duration * seekRatio);
            } else {
              bindRecapMidSeek();
            }
          }
          if (audio && audio.paused && typeof window.playSmooth === 'function') {
            window.playSmooth();
          }
        }
      }
    } else if (data.type === 'riff-recap-mute') {
      if (el.nativeAudio) {
        el.nativeAudio.muted = Boolean(data.muted);
      }
    } else if (data.type === 'riff-recap-close') {
      closeRiffRecapStory();
    }
  });

  function initRecapDevTriggerAndAutoCheck() {
    let clickCount = 0;
    let firstClickTs = 0;
    const bindVersionEl = (node) => {
      if (!node || node._recapDevBound) return;
      node._recapDevBound = true;
      node.style.cursor = 'default';
      node.addEventListener('click', () => {
        const now = Date.now();
        if (now - firstClickTs > 2500) {
          clickCount = 0;
          firstClickTs = now;
        }
        if (clickCount === 0) firstClickTs = now;
        clickCount++;
        if (clickCount >= 5) {
          clickCount = 0;
          firstClickTs = 0;
          const curMonth = new Date().getMonth();
          const targetPeriod = curMonth === 11 ? 'yearly' : 'monthly';
          if (typeof window.isRecapPeriodEligible === 'function' && !window.isRecapPeriodEligible(targetPeriod)) {
            if (typeof showToast === 'function') {
              showToast(typeof t === 'function' ? t('Listen to at least 15 tracks to unlock Recap') : 'Listen to at least 15 tracks to unlock Recap');
            }
            return;
          }
          closeSettingsCleanlyForRecap();
          showRecapInvite(targetPeriod);
        }
      });
    };
    ['about-version', 'about-banner-version'].forEach(id => bindVersionEl(document.getElementById(id)));
    document.querySelectorAll('.settings-version-tag, .riff-hero-banner-version').forEach(bindVersionEl);

    setTimeout(async () => {
      await backfillMissedRecapsToArchive();
      renderAccountRecapsArchive();
      const now = new Date();
      if (now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 10)) {
        const yPeriod = now.getMonth() === 0 ? String(now.getFullYear() - 1) : String(now.getFullYear());
        if (typeof window.isRecapPeriodEligible === 'function' && window.isRecapPeriodEligible(yPeriod)) {
          const yKey = getRecapSeenStorageKey(yPeriod);
          if (!localStorage.getItem(yKey) && !localStorage.getItem('riff_recap_seen_yearly_2026') && !localStorage.getItem(`riff_recap_seen_year_${yPeriod}`)) {
            showRecapInvite(yPeriod);
          }
        }
        return;
      }
      if (now.getDate() <= 5) {
        const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const mPeriod = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}`;
        if (typeof window.isRecapPeriodEligible === 'function' && window.isRecapPeriodEligible(mPeriod)) {
          const mKey = getRecapSeenStorageKey(mPeriod);
          if (!localStorage.getItem(mKey) && !localStorage.getItem(`riff_recap_seen_month_${now.getFullYear()}_${now.getMonth()}`)) {
            showRecapInvite(mPeriod);
          }
        }
      }
    }, 3500);
  }
  initRecapDevTriggerAndAutoCheck();

  function mktBindNav() {
    const seg = document.getElementById('mkt-seg');
    if (seg && !seg._mktBound) {
      seg._mktBound = true;
      seg.querySelectorAll('.mkt-seg-btn').forEach((b) => {
        b.addEventListener('click', () => mktTab(b.dataset.mktTab));
      });
    }
    const undoBtn = document.getElementById('mkt-undo-btn');
    if (undoBtn && !undoBtn._mktBound) {
      undoBtn._mktBound = true;
      undoBtn.addEventListener('click', () => mktUndo());
    }
    reorderSettingsNav();
    navAnimInit();
    fixSettingsTopbar();
    const vs = document.getElementById('view-settings');
    if (vs && !vs._topbarObs) {
      vs._topbarObs = new MutationObserver(() => {
        if (vs._fixingTopbar || !vs.classList.contains('active') || vs._topbarRaf) return;
        vs._topbarRaf = requestAnimationFrame(() => {
          vs._topbarRaf = 0;
          if (!vs.classList.contains('active')) return;
          vs._fixingTopbar = true;
          try {
            fixSettingsTopbar();
          } finally {
            vs._topbarObs.takeRecords();
            vs._fixingTopbar = false;
          }
        });
      });
      vs._topbarObs.observe(vs, { childList: true, subtree: false, attributes: true, attributeFilter: ['class'] });
    }
  }

  var cssEditorInstance = null;
  var cssEditorLoading = null;

  function loadMonaco() {
    if (window.monaco) return Promise.resolve(window.monaco);
    if (cssEditorLoading) return cssEditorLoading;
    cssEditorLoading = new Promise((resolve, reject) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = '../../vendor/monaco/vs/editor/editor.main.css';
      document.head.appendChild(link);
      const s = document.createElement('script');
      s.src = '../../vendor/monaco/vs/loader.js';
      s.onload = () => {
        const monacoBaseUrl = new URL('../../vendor/monaco/', window.location.href).href;
        window.MonacoEnvironment = {
          getWorkerUrl: function () {
            const blob = new Blob([
              `self.MonacoEnvironment = { baseUrl: '${monacoBaseUrl}' }; importScripts('${monacoBaseUrl}vs/base/worker/workerMain.js');`
            ], { type: 'text/javascript' });
            return URL.createObjectURL(blob);
          }
        };
        window.require.config({ paths: { vs: '../../vendor/monaco/vs' } });
        window.require(['vs/editor/editor.main'], () => resolve(window.monaco), reject);
      };
      s.onerror = reject;
      document.head.appendChild(s);
    });
    return cssEditorLoading;
  }

  function defineRiffMonacoTheme(monaco) {
    const cs = getComputedStyle(document.documentElement);
    const hex = (name, fallback) => { const v = cs.getPropertyValue(name).trim(); return /^#[0-9a-f]{6}$/i.test(v) ? v : fallback; };
    const bg = hex('--md-sys-color-surface-container-lowest-solid', '#141218');
    const high = hex('--md-sys-color-surface-container-high-solid', '#2b2930');
    const primary = hex('--md-sys-color-primary', '#d0bcff');
    const lum = (h) => { const n = parseInt(h.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
    const isDark = lum(bg) < 0.5;
    const fg = isDark ? '#e6e1e5' : '#1c1b1f';
    monaco.editor.defineTheme('riff', {
      base: isDark ? 'vs-dark' : 'vs',
      inherit: true,
      rules: [
        { token: '', foreground: isDark ? 'e6e1e5' : '1c1b1f' },
        { token: 'comment', foreground: '8a8a8a', fontStyle: 'italic' },
        { token: 'keyword', foreground: 'c586c0' },
        { token: 'string', foreground: 'ce9178' },
        { token: 'number', foreground: 'b5cea8' },
        { token: 'attribute.name', foreground: '9cdcfe' },
        { token: 'attribute.value', foreground: 'ce9178' },
        { token: 'tag', foreground: '4ec9b0' },
        { token: 'delimiter', foreground: isDark ? 'd4d4d4' : '222222' }
      ],
      colors: {
        'editor.background': bg,
        'editor.foreground': fg,
        'editorGutter.background': bg,
        'minimap.background': bg,
        'editor.lineHighlightBackground': high,
        'editorCursor.foreground': primary,
        'editor.selectionBackground': primary + '55'
      }
    });
    monaco.editor.setTheme('riff');
  }

  async function openCssEditor() {
    if (typeof closeSettingsModal === 'function') {
      closeSettingsModal();
    }
    const overlay = document.getElementById('css-editor');
    overlay.classList.remove('hidden');
    let monaco;
    try { monaco = await loadMonaco(); } catch (e) { overlay.classList.add('hidden'); showToast('Could not load the CSS editor', 'error'); return; }
    defineRiffMonacoTheme(monaco);
    if (cssEditorInstance) {
      cssEditorInstance.layout();
      cssEditorInstance.focus();
      return;
    }
    cssEditorInstance = monaco.editor.create(document.getElementById('css-editor-host'), {
      value: localStorage.getItem('riff_custom_css') || '/* Your CSS goes here. Example:\n.btn-pill-primary { border-radius: 8px; }\n*/\n',
      language: 'css',
      theme: 'riff',
      automaticLayout: true,
      minimap: { enabled: true },
      fontSize: 14,
      fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, monospace",
      fontLigatures: true,
      roundedSelection: true,
      scrollBeyondLastLine: false,
      smoothScrolling: true,
      cursorSmoothCaretAnimation: 'on',
      padding: { top: 12 },
      tabSize: 2,
      wordWrap: 'on',
      bracketPairColorization: { enabled: true },
      colorDecorators: true
    });
    let saveTimer = 0;
    cssEditorInstance.onDidChangeModelContent(() => {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        localStorage.setItem('riff_custom_css', cssEditorInstance.getValue());
        applyCustomStyles();
      }, 350);
    });
    setTimeout(() => {
      if (cssEditorInstance) {
        cssEditorInstance.layout();
        cssEditorInstance.focus();
      }
    }, 60);
  }

  var btnOpenCssEditor = document.getElementById('btn-open-css-editor');
  if (btnOpenCssEditor) btnOpenCssEditor.addEventListener('click', openCssEditor);
  var btnCssClose = document.getElementById('btn-css-close');
  if (btnCssClose) btnCssClose.addEventListener('click', () => document.getElementById('css-editor').classList.add('hidden'));
  var btnCssClear = document.getElementById('btn-css-clear');
  if (btnCssClear) btnCssClear.addEventListener('click', () => {
    const current = localStorage.getItem('riff_custom_css') || '';
    if (current.trim()) localStorage.setItem('riff_custom_css_backup', current);
    if (cssEditorInstance) cssEditorInstance.setValue('');
    else { localStorage.removeItem('riff_custom_css'); applyCustomStyles(); }
  });
  var btnCssRestore = document.getElementById('btn-css-restore');
  if (btnCssRestore) btnCssRestore.addEventListener('click', () => {
    const backup = localStorage.getItem('riff_custom_css_backup');
    if (!backup) { showToast('Nothing to restore', 'info'); return; }
    if (cssEditorInstance) cssEditorInstance.setValue(backup);
    else { localStorage.setItem('riff_custom_css', backup); applyCustomStyles(); }
  });

  function addSliderTicks(input) {
    const item = input.closest('.setting-item') || input.parentElement;
    const hints = item ? item.querySelector('.setting-hints') : null;
    const spans = hints ? [...hints.querySelectorAll('span')].map(s => s.textContent) : [];
    const min = +input.min, max = +input.max, step = +input.step || 1;
    const def = +input.getAttribute('value');
    const labels = {};
    if (spans.length === 3) { labels[min] = spans[0]; labels[def] = spans[1]; labels[max] = spans[2]; }
    else if (spans.length === 2) { labels[min] = spans[0]; labels[max] = spans[1]; }
    const wrap = document.createElement('div'); wrap.className = 'slider-ticks';
    for (let v = min; v <= max; v += step) {
      const t = document.createElement('i'); t.style.setProperty('--p', (v - min) / (max - min));
      if (labels[v] != null) { t.className = 'major'; const s = document.createElement('span'); s.textContent = labels[v]; t.appendChild(s); }
      wrap.appendChild(t);
    }
    const host = input.closest('.sl') || input;
    host.insertAdjacentElement('afterend', wrap);
    if (hints) hints.remove();
  }

  var scaleInput = document.getElementById('settings-slider-scale');
  if (scaleInput) addSliderTicks(scaleInput);
  document.querySelectorAll('#view-settings .pill-range').forEach(input => {
    if (input === scaleInput) return;
    const item = input.closest('.setting-item') || input.parentElement;
    const hints = item ? item.querySelector('.setting-hints') : null;
    if (!hints) return;
    const min = +input.min, max = +input.max, step = +input.step || 1;
    if ((max - min) / step <= 20) {
      addSliderTicks(input);
    }
  });

  function decorateSwitches(root) {
    (root || document).querySelectorAll('.effect-switch-btn .thumb:not(.has-icon):not([data-enhanced="true"])').forEach((t) => {
      if (t.dataset.enhanced === 'true' || t.classList.contains('has-icon')) return;
      t.dataset.enhanced = 'true';
      t.classList.add('has-icon');
      t.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="sw-icon"/></svg>';
    });
  }

  function applyWelcomeResult(d) {
    if (!d) return;
    function setSwitch(btn, on) { if (btn && btn.classList.contains('active') !== !!on) btn.click(); }
    if (d.theme) {
      const modeBtn = document.querySelector(`.theme-mode-btn[data-theme-mode="${d.theme.b < 50 ? 'dark' : 'light'}"]`);
      if (modeBtn) modeBtn.click();
      const sH = document.getElementById('slider-theme-hue');
      if (sH && d.theme.h !== undefined) { sH.value = d.theme.h; sH.dispatchEvent(new Event('input', { bubbles: true })); }
      const sB = document.getElementById('slider-theme-brightness');
      if (sB && d.theme.b !== undefined) {
        sB.value = Math.min(Math.max(d.theme.b, Number(sB.min) || 0), Number(sB.max) || 100);
        sB.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
    if (d.toggles) {
      setSwitch(document.getElementById('btn-show-local'), d.toggles.riff_show_local);
      setSwitch(document.getElementById('btn-search-artists'), d.toggles.riff_search_artists);
      setSwitch(document.getElementById('btn-no-hand-cursor'), d.toggles.riff_no_hand_cursor);
      setSwitch(document.getElementById('btn-perf-mode'), d.toggles.riff_perf_mode);
      if (d.toggles.riff_custom_bg_enabled && d.background) {
        localStorage.setItem('riff_bg_url', d.background);
        if (typeof updateCustomBg === 'function') updateCustomBg();
        if (typeof onBackgroundChanged === 'function') onBackgroundChanged('custom', true);
      }
    }
    const discordRpcBtn = document.getElementById('btn-discord-rpc');
    if (d.discord !== undefined && discordRpcBtn) setSwitch(discordRpcBtn, d.discord);
    if (d.spotify && d.spotify.url) {
      const btnOpen = document.getElementById('btn-open-spotify-import');
      if (btnOpen) btnOpen.click();
      const urlInput = document.getElementById('spotify-import-url');
      if (urlInput) urlInput.value = d.spotify.url;
      const targetInput = document.getElementById('spotify-import-target');
      if (targetInput) targetInput.value = 'new';
      const btnConfirm = document.getElementById('btn-confirm-spotify-import');
      if (btnConfirm) btnConfirm.click();
    }
  }
  if (window.electronAPI && window.electronAPI.onWelcomeResult) window.electronAPI.onWelcomeResult((d) => applyWelcomeResult(d));

  function checkCompactLayout() {
    const isMini = window.innerWidth <= 520;
    document.body.classList.toggle('mini', isMini);
    const savedLyricsOn = localStorage.getItem('riff_mini_lyrics') === '1';
    document.body.classList.toggle('mini-lyrics-on', isMini && savedLyricsOn);
    const btn = document.getElementById('btn-mini-lyrics');
    if (btn) btn.classList.toggle('active', isMini && savedLyricsOn);
    if (isMini && savedLyricsOn) {
      renderMiniLyrics();
      if (el.nativeAudio) updateMiniLyricsHighlight(el.nativeAudio.currentTime || 0);
    }
  }
  window.addEventListener('resize', checkCompactLayout);
  checkCompactLayout();

  async function toggleMiniWindow() {
    if (window.electronAPI && window.electronAPI.toggleMiniWindow) {
      const isNowMini = await window.electronAPI.toggleMiniWindow();
      if (isNowMini) {
        const savedLyricsOn = localStorage.getItem('riff_mini_lyrics') === '1';
        if (savedLyricsOn && window.electronAPI.setMiniLyrics) {
          await window.electronAPI.setMiniLyrics(true);
        }
      }
    }
  }
  window.toggleMiniWindow = toggleMiniWindow;
  window.renderMiniLyrics = renderMiniLyrics;
  window.updateMiniLyricsHighlight = updateMiniLyricsHighlight;
  window.setSyncedLyrics = (lyrics) => { state.syncedLyrics = lyrics; renderMiniLyrics(); };

  var btnMiniPlayer = document.getElementById('btn-mini-player');
  if (btnMiniPlayer) {
    btnMiniPlayer.addEventListener('click', () => {
      toggleMiniWindow();
    });
  }

  var btnMiniLyrics = document.getElementById('btn-mini-lyrics');
  if (btnMiniLyrics) {
    btnMiniLyrics.addEventListener('click', async () => {
      const nextOn = !document.body.classList.contains('mini-lyrics-on');
      localStorage.setItem('riff_mini_lyrics', nextOn ? '1' : '0');
      document.body.classList.toggle('mini-lyrics-on', nextOn);
      btnMiniLyrics.classList.toggle('active', nextOn);
      if (window.electronAPI && window.electronAPI.setMiniLyrics) {
        await window.electronAPI.setMiniLyrics(nextOn);
      }
      if (nextOn) {
        renderMiniLyrics();
        if (el.nativeAudio) updateMiniLyricsHighlight(el.nativeAudio.currentTime || 0);
      }
    });
  }

  var knownAudioOutputIds = new Set();
  var currentAudioOutputDeviceId = localStorage.getItem('riff_audio_output_device') || 'default';

  async function applyAudioOutputDevice(deviceId) {
    currentAudioOutputDeviceId = deviceId || 'default';
    try {
      localStorage.setItem('riff_audio_output_device', currentAudioOutputDeviceId);
    } catch (_) {}

    const targetId = (deviceId === 'default' || !deviceId) ? '' : deviceId;

    if (el.nativeAudio && typeof el.nativeAudio.setSinkId === 'function') {
      try {
        await el.nativeAudio.setSinkId(targetId);
      } catch (e) {
        console.warn('Failed to set sink ID on nativeAudio:', e);
      }
    }
    if (window.audioEngine && window.audioEngine.ctx && typeof window.audioEngine.ctx.setSinkId === 'function') {
      try {
        await window.audioEngine.ctx.setSinkId(targetId);
      } catch (_) {}
    }

    const labelEl = document.getElementById('audio-output-label');
    const menuEl = document.getElementById('audio-output-menu');
    if (menuEl) {
      let foundLabel = null;
      menuEl.querySelectorAll('.m3-dropdown-option').forEach(opt => {
        const isMatch = (opt.dataset.value === currentAudioOutputDeviceId) ||
                        (opt.dataset.value === '' && currentAudioOutputDeviceId === 'default') ||
                        (opt.dataset.value === 'default' && currentAudioOutputDeviceId === '');
        if (isMatch) {
          opt.classList.add('selected');
          foundLabel = opt.textContent;
        } else {
          opt.classList.remove('selected');
        }
      });
      if (labelEl && foundLabel) {
        labelEl.textContent = foundLabel;
      }
    }
  }

  async function refreshAudioOutputDevices() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const audioOutputs = devices.filter(d => d.kind === 'audiooutput');
      knownAudioOutputIds = new Set(audioOutputs.map(d => d.deviceId));

      const dropdown = document.getElementById('audio-output-dropdown');
      const label = document.getElementById('audio-output-label');
      const menu = document.getElementById('audio-output-menu');

      if (menu) {
        menu.innerHTML = '';

        const defaultOpt = document.createElement('button');
        defaultOpt.type = 'button';
        const isDefault = (!currentAudioOutputDeviceId || currentAudioOutputDeviceId === 'default' || currentAudioOutputDeviceId === '');
        defaultOpt.className = 'm3-dropdown-option' + (isDefault ? ' selected' : '');
        defaultOpt.dataset.value = 'default';
        defaultOpt.textContent = 'System default';
        defaultOpt.addEventListener('click', (e) => {
          e.stopPropagation();
          applyAudioOutputDevice('default');
          if (dropdown) dropdown.classList.remove('open');
        });
        menu.appendChild(defaultOpt);

        let foundActive = isDefault;
        let activeLabel = 'System default';

        audioOutputs.forEach(device => {
          if (!device.deviceId || device.deviceId === 'default') return;
          const opt = document.createElement('button');
          opt.type = 'button';
          const isSel = (device.deviceId === currentAudioOutputDeviceId);
          if (isSel) {
            foundActive = true;
            activeLabel = device.label || `Speaker (${device.deviceId.slice(0, 5)})`;
          }
          opt.className = 'm3-dropdown-option' + (isSel ? ' selected' : '');
          opt.dataset.value = device.deviceId;
          opt.textContent = device.label || `Speaker (${device.deviceId.slice(0, 5)})`;
          opt.addEventListener('click', (e) => {
            e.stopPropagation();
            applyAudioOutputDevice(device.deviceId);
            if (dropdown) dropdown.classList.remove('open');
          });
          menu.appendChild(opt);
        });

        if (label) {
          label.textContent = activeLabel;
        }
      }
    } catch (err) {
      console.warn('Failed to enumerate audio output devices:', err);
    }
  }

  var audioOutputDropdown = document.getElementById('audio-output-dropdown');
  var audioOutputTrigger = document.getElementById('audio-output-trigger');
  if (audioOutputTrigger && audioOutputDropdown) {
    audioOutputTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      audioOutputDropdown.classList.toggle('open');
    });
    document.addEventListener('click', () => {
      audioOutputDropdown.classList.remove('open');
    });
  }

  if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
    navigator.mediaDevices.addEventListener('devicechange', async () => {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const audioOutputs = devices.filter(d => d.kind === 'audiooutput');
        const currentIds = new Set(audioOutputs.map(d => d.deviceId));

        const decreased = (knownAudioOutputIds.size > 0 && audioOutputs.length < knownAudioOutputIds.size);
        const activeLost = (currentAudioOutputDeviceId && currentAudioOutputDeviceId !== 'default' && !currentIds.has(currentAudioOutputDeviceId));

        if (state.isPlaying && (decreased || activeLost)) {
          if (typeof pauseSmooth === 'function') {
            pauseSmooth();
          } else if (el.nativeAudio) {
            el.nativeAudio.pause();
          }
        }

        await refreshAudioOutputDevices();
      } catch (e) {
        console.warn('devicechange error:', e);
      }
    });
  }

  refreshAudioOutputDevices().then(() => {
    if (currentAudioOutputDeviceId && currentAudioOutputDeviceId !== 'default') {
      applyAudioOutputDevice(currentAudioOutputDeviceId);
    }
  });

  function isTextInput(target) {
    if (!target) return false;
    const tag = (target.tagName || '').toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !!target.isContentEditable;
  }

  function adjustVolume(delta) {
    state.volume = Math.max(0, Math.min(1, Math.round((state.volume + delta) * 100) / 100));
    state.isMuted = false;
    if (el.volumeSlider) el.volumeSlider.value = state.volume;
    if (el.volumeIcon) el.volumeIcon.classList.remove('hidden');
    if (el.volumeMutedIcon) el.volumeMutedIcon.classList.add('hidden');
    persistVolumeState();
    applyAudioSettings();
  }

  var defaultShortcuts = {
    playPause: { code: 'Space', ctrl: false, shift: false, alt: false },
    next: { code: 'ArrowRight', ctrl: true, shift: false, alt: false },
    previous: { code: 'ArrowLeft', ctrl: true, shift: false, alt: false },
    seekForward: { code: 'ArrowRight', ctrl: false, shift: true, alt: false },
    seekBack: { code: 'ArrowLeft', ctrl: false, shift: true, alt: false },
    volumeUp: { code: 'ArrowUp', ctrl: true, shift: false, alt: false },
    volumeDown: { code: 'ArrowDown', ctrl: true, shift: false, alt: false },
    mute: { code: 'KeyM', ctrl: false, shift: false, alt: false },
    shuffle: { code: 'KeyH', ctrl: false, shift: false, alt: false },
    repeat: { code: 'KeyR', ctrl: false, shift: false, alt: false },
    lyrics: { code: 'KeyL', ctrl: false, shift: false, alt: false },
    karaoke: { code: 'KeyF', ctrl: false, shift: false, alt: false },
    miniPlayer: { code: 'KeyP', ctrl: false, shift: false, alt: false },
    search: { code: 'KeyK', ctrl: true, shift: false, alt: false }
  };

  var shortcutMetadata = [
    { key: 'playPause', label: 'Play / Pause' },
    { key: 'next', label: 'Next' },
    { key: 'previous', label: 'Previous' },
    { key: 'seekForward', label: 'Seek +5s' },
    { key: 'seekBack', label: 'Seek -5s' },
    { key: 'volumeUp', label: 'Volume +5%' },
    { key: 'volumeDown', label: 'Volume -5%' },
    { key: 'mute', label: 'Mute / Unmute' },
    { key: 'shuffle', label: 'Shuffle' },
    { key: 'repeat', label: 'Repeat' },
    { key: 'lyrics', label: 'Lyrics' },
    { key: 'karaoke', label: 'TV Karaoke' },
    { key: 'miniPlayer', label: 'Mini player' },
    { key: 'search', label: 'Search' }
  ];

  var activeShortcuts = { ...defaultShortcuts };
  try {
    const rawShortcuts = localStorage.getItem('riff_keyboard_shortcuts');
    if (rawShortcuts) {
      const parsed = JSON.parse(rawShortcuts);
      if (parsed && typeof parsed === 'object') {
        for (const k of Object.keys(defaultShortcuts)) {
          if (parsed[k] && parsed[k].code) {
            activeShortcuts[k] = {
              code: String(parsed[k].code),
              ctrl: !!parsed[k].ctrl,
              shift: !!parsed[k].shift,
              alt: !!parsed[k].alt
            };
          }
        }
      }
    }
  } catch (_) {}

  function saveCustomShortcuts() {
    try {
      localStorage.setItem('riff_keyboard_shortcuts', JSON.stringify(activeShortcuts));
    } catch (_) {}
  }

  function formatShortcutBadge(binding) {
    if (!binding || !binding.code) return 'None';
    const parts = [];
    if (binding.ctrl) parts.push('Ctrl');
    if (binding.alt) parts.push('Alt');
    if (binding.shift) parts.push('Shift');
    let c = binding.code;
    if (c === 'Space') c = 'Space';
    else if (c === 'ArrowRight') c = '→';
    else if (c === 'ArrowLeft') c = '←';
    else if (c === 'ArrowUp') c = '↑';
    else if (c === 'ArrowDown') c = '↓';
    else if (c === 'Escape') c = 'Esc';
    else if (c.startsWith('Key')) c = c.slice(3);
    else if (c.startsWith('Digit')) c = c.slice(5);
    else if (c.startsWith('Numpad')) c = 'Num ' + c.slice(6);
    parts.push(c);
    return parts.join(' + ');
  }

  function shortcutMatches(event, binding) {
    if (!binding || event.code !== binding.code) return false;
    return (event.ctrlKey || event.metaKey) === binding.ctrl &&
      event.shiftKey === binding.shift &&
      event.altKey === binding.alt;
  }

  window.runKeyboardShortcut = runKeyboardShortcut;
  function runKeyboardShortcut(event) {
    if (isTextInput(event.target) && !event.ctrlKey && !event.metaKey && !event.altKey) return false;
    if (isTextInput(event.target) && /^Arrow/.test(event.code) &&
        (event.ctrlKey || event.metaKey || event.shiftKey)) return false;
    if (document.querySelector('.modal-backdrop:not(.hidden):not(#sync-mode-overlay)')) return false;

    if (event.code === 'MediaPlayPause' || event.key === 'MediaPlayPause') {
      togglePlayPause();
      return true;
    }
    if (event.code === 'MediaTrackNext' || event.key === 'MediaTrackNext') {
      playNext();
      return true;
    }
    if (event.code === 'MediaTrackPrevious' || event.key === 'MediaTrackPrevious') {
      playPrev();
      return true;
    }
    if (event.code === 'MediaStop' || event.key === 'MediaStop') {
      if (state.isPlaying) pauseSmooth();
      return true;
    }

    const isMod = event.ctrlKey || event.metaKey;
    if (isMod && (event.shiftKey || event.altKey)) {
      if (event.code === 'Space') { togglePlayPause(); return true; }
      if (event.code === 'ArrowRight') { playNext(); return true; }
      if (event.code === 'ArrowLeft') { playPrev(); return true; }
      if (event.code === 'ArrowUp') {
        const audio = (state.secondaryAudio && !state.secondaryAudio.paused) ? state.secondaryAudio : el.nativeAudio;
        if (audio) audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 5);
        return true;
      }
      if (event.code === 'ArrowDown') {
        const audio = (state.secondaryAudio && !state.secondaryAudio.paused) ? state.secondaryAudio : el.nativeAudio;
        if (audio) audio.currentTime = Math.max(0, audio.currentTime - 5);
        return true;
      }
    }

    const action = Object.keys(activeShortcuts).find(key => shortcutMatches(event, activeShortcuts[key]));
    if (!action) return false;
    if (action === 'playPause') {
      if (syncState && syncState.active) {
        if (syncState.currentIndex < syncState.lines.length) {
          handleSyncLineClick(syncState.currentIndex);
        }
      } else {
        togglePlayPause();
      }
    } else if (action === 'next') {
      playNext();
    } else if (action === 'previous') {
      playPrev();
    } else if (action === 'seekForward' && el.nativeAudio) {
      el.nativeAudio.currentTime = Math.min(el.nativeAudio.duration || 0, el.nativeAudio.currentTime + 5);
    } else if (action === 'seekBack' && el.nativeAudio) {
      el.nativeAudio.currentTime = Math.max(0, el.nativeAudio.currentTime - 5);
    } else if (action === 'volumeUp') {
      adjustVolume(0.05);
    } else if (action === 'volumeDown') {
      adjustVolume(-0.05);
    } else if (action === 'mute') {
      if (el.btnVolumeMute) el.btnVolumeMute.click();
    } else if (action === 'shuffle') {
      if (typeof window.toggleShuffle === 'function') window.toggleShuffle();
    } else if (action === 'repeat') {
      if (typeof window.toggleRepeat === 'function') window.toggleRepeat();
    } else if (action === 'lyrics') {
      if (el.btnToggleLyricsPanel) el.btnToggleLyricsPanel.click();
    } else if (action === 'karaoke') {
      if (typeof openTvKaraoke === 'function') openTvKaraoke();
    } else if (action === 'miniPlayer') {
      if (typeof toggleMiniWindow === 'function') toggleMiniWindow();
    } else if (action === 'search' && el.searchInput) {
      el.searchInput.focus();
      el.searchInput.select();
    }
    return true;
  }

  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' && !isTextInput(e.target)) {
      e.preventDefault();
    }
  }, true);

  window.addEventListener('keydown', (e) => {
    const inInput = isTextInput(e.target);

    if (e.code === 'Escape' || e.key === 'Escape') {
      if (el.viewSettings && el.viewSettings.classList.contains('active')) {
        e.preventDefault();
        closeSettingsModal();
        return;
      }
      if (syncState && syncState.active) {
        e.preventDefault();
        closeSyncMode();
        return;
      }
      const openModals = Array.from(document.querySelectorAll('.modal-backdrop:not(.hidden)'));
      if (openModals.length > 0) {
        const topModal = openModals[openModals.length - 1];
        if (topModal.id === 'tools-install-modal' && (!state || !state.toolsReady)) {
          e.preventDefault();
          return;
        }
        e.preventDefault();
        closeModal(topModal);
        return;
      }
      const tvkPanel = document.getElementById('tvk-panel');
      if (state.isTvKaraokeOpen && tvkPanel && tvkPanel.classList.contains('open')) {
        e.preventDefault();
        tvkPanel.classList.remove('open');
        const btnSettings = document.getElementById('btn-tvk-settings');
        if (btnSettings) btnSettings.classList.remove('open');
        resetTvIdleTimer();
        return;
      }
      if (state.isTvKaraokeOpen && typeof closeTvKaraoke === 'function') {
        e.preventDefault();
        closeTvKaraoke();
        return;
      }
      if (inInput) {
        e.preventDefault();
        e.target.blur();
        return;
      }
      if (state.currentView === 'album') {
        if (typeof window.isMobile === 'function' && window.isMobile() && typeof window.__riffHandleMobileBack === 'function') {
          e.preventDefault();
          window.__riffHandleMobileBack();
          return;
        }
        e.preventDefault();
        const target = (state.previousView && state.previousView !== 'album') ? state.previousView : 'discover';
        switchView(target);
        return;
      }
      if (state.currentView === 'artist') {
        if (typeof window.isMobile === 'function' && window.isMobile() && typeof window.__riffHandleMobileBack === 'function') {
          e.preventDefault();
          window.__riffHandleMobileBack();
          return;
        }
        e.preventDefault();
        const target = (state.previousView && state.previousView !== 'artist') ? state.previousView : 'discover';
        switchView(target);
        return;
      }
      return;
    }

    if (inInput) {
      if ((e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') && (e.ctrlKey || e.metaKey || e.shiftKey)) {
        return;
      }
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        return;
      }
    }

  }, true);

  var btnDiscordRpc = document.getElementById('btn-discord-rpc');
  var badgeDiscordRpc = document.getElementById('badge-discord-rpc');

  function showTopAppMenu(e) {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    showInAppContextMenu(e, [
      {
        label: typeof t === 'function' ? t('Marketplace') : 'Marketplace',
        icon: '<i class="mkt-riff-ico" style="width:18px;height:18px;"></i>',
        action: () => openSettingsModal('marketplace')
      },
      {
        label: typeof t === 'function' ? t('Settings') : 'Settings',
        icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>',
        action: () => openSettingsModal('interface')
      },
      {
        label: typeof t === 'function' ? t('Account') : 'Account',
        icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
        action: () => openSettingsModal('account')
      }
    ]);
  }

  var btnTopProfileMenu = document.getElementById('btn-top-profile-menu');
  if (btnTopProfileMenu) {
    btnTopProfileMenu.addEventListener('click', showTopAppMenu);
  }
  var btnTopNavMenu = document.getElementById('btn-top-nav-menu');
  if (btnTopNavMenu) {
    btnTopNavMenu.addEventListener('click', showTopAppMenu);
  }

  var btnNavBack = document.getElementById('btn-nav-back');
  if (btnNavBack) {
    btnNavBack.addEventListener('click', () => {
      if (typeof window.isMobile === 'function' && window.isMobile() && typeof window.__riffHandleMobileBack === 'function') {
        window.__riffHandleMobileBack();
        return;
      }
      pageNavHistory.back();
    });
  }
  var btnNavForward = document.getElementById('btn-nav-forward');
  if (btnNavForward) {
    btnNavForward.addEventListener('click', () => {
      pageNavHistory.forward();
    });
  }

  window.addEventListener('mouseup', (e) => {
    if (e.button === 3) {
      e.preventDefault();
      if (typeof window.isMobile === 'function' && window.isMobile() && typeof window.__riffHandleMobileBack === 'function') {
        window.__riffHandleMobileBack();
        return;
      }
      pageNavHistory.back();
    } else if (e.button === 4) {
      e.preventDefault();
      pageNavHistory.forward();
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.altKey && e.key === 'ArrowLeft') {
      e.preventDefault();
      if (typeof window.isMobile === 'function' && window.isMobile() && typeof window.__riffHandleMobileBack === 'function') {
        window.__riffHandleMobileBack();
        return;
      }
      pageNavHistory.back();
    } else if (e.altKey && e.key === 'ArrowRight') {
      e.preventDefault();
      pageNavHistory.forward();
    }
  });

  if (pageNavHistory) {
    pageNavHistory.updateButtons();
  }

  var linkImportBtns = document.querySelectorAll('.btn-open-link-import, #btn-open-link-import');
  linkImportBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const fromCpm = !!btn.closest('#create-playlist-modal');
      document.getElementById('create-playlist-modal')?.classList.add('hidden');
      if (btn.dataset.platform && !['deezer', 'tiktok', 'vk', 'yandex'].includes(btn.dataset.platform)) setPlatform(btn.dataset.platform, false);
      openLinkImportModal(btn.dataset.platform || '');
      if (fromCpm) {
        const card = document.querySelector('#link-import-modal .dialog-card');
        if (card) {
          card.classList.remove('cpm-slide-from-right');
          void card.offsetWidth;
          card.classList.add('cpm-slide-from-right');
          setTimeout(() => card.classList.remove('cpm-slide-from-right'), 250);
        }
      }
    });
  });
  if (btnCancelLinkImport) btnCancelLinkImport.addEventListener('click', closeLinkImportModal);
  if (btnConfirmLinkImport) btnConfirmLinkImport.addEventListener('click', handleLinkImportAction);
  if (linkImportUrl) {
    linkImportUrl.addEventListener('input', () => clearImportError(linkImportError));
    linkImportUrl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleLinkImportAction();
      }
    });
  }

  var trackToDownload = null;
  var downloadBatch = null;
  var selectedFormat = localStorage.getItem('riff_download_format') || 'mp3';
  var selectedQuality = '0';

  function renderMyWaveChips(profile) {
    const chipsContainer = document.getElementById('my-wave-chips');
    if (chipsContainer) chipsContainer.innerHTML = '';
  }

  var dominantColorsCache = new Map();
  var dominantColorsPending = new Map();
  var _dominantSampleCanvas = null;
  var _dominantSampleCtx = null;

  function getCoverDominantColors(url) {
    if (Array.isArray(url)) {
      url = url.find(u => typeof u === 'string' && u.trim()) || '';
    }
    if (!url || typeof url !== 'string') return Promise.resolve(['rgb(80, 80, 120)', 'rgb(120, 80, 100)']);
    if (dominantColorsCache.has(url)) {
      const hit = dominantColorsCache.get(url);
      dominantColorsCache.delete(url);
      dominantColorsCache.set(url, hit);
      return Promise.resolve(hit);
    }
    if (dominantColorsPending.has(url)) {
      return dominantColorsPending.get(url);
    }
    const proxyPort = state.serverPort || 38472;
    const loadUrl = (/^https?:\/\//i.test(url) && !/^(https?:\/\/)?(127\.0\.0\.1|localhost)/i.test(url) && proxyPort)
      ? `http://127.0.0.1:${proxyPort}/api/image-proxy?url=${encodeURIComponent(url)}`
      : url;

    const job = new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'Anonymous';
      img.onload = () => {
        try {
          if (!_dominantSampleCanvas) {
            _dominantSampleCanvas = document.createElement('canvas');
            _dominantSampleCanvas.width = 24;
            _dominantSampleCanvas.height = 24;
            _dominantSampleCtx = _dominantSampleCanvas.getContext('2d', { willReadFrequently: true });
          }
          _dominantSampleCtx.clearRect(0, 0, 24, 24);
          _dominantSampleCtx.drawImage(img, 0, 0, 24, 24);
          const data = _dominantSampleCtx.getImageData(0, 0, 24, 24).data;

          const buckets = new Map();
          for (let i = 0; i < data.length; i += 4) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            const maxC = Math.max(r, g, b);
            const minC = Math.min(r, g, b);
            const delta = maxC - minC;
            const saturation = maxC > 0 ? (delta / maxC) : 0;
            const brightness = (r * 299 + g * 587 + b * 114) / 1000;
            if (brightness < 25 || brightness > 235) continue;

            const qr = Math.round(r / 32) * 32;
            const qg = Math.round(g / 32) * 32;
            const qb = Math.round(b / 32) * 32;
            const key = `${qr},${qg},${qb}`;
            const weight = 1 + Math.round(saturation * 4);
            buckets.set(key, (buckets.get(key) || 0) + weight);
          }

          const sorted = Array.from(buckets.entries()).sort((a, b) => b[1] - a[1]);
          const c1 = sorted[0] ? `rgb(${sorted[0][0]})` : 'rgb(80, 100, 140)';
          const c2 = sorted[1] ? `rgb(${sorted[1][0]})` : sorted[0] ? `rgb(${sorted[0][0]})` : 'rgb(140, 80, 100)';

          const result = [c1, c2];
          dominantColorsCache.set(url, result);
          boundMap(dominantColorsCache, 120);
          img.onload = null;
          img.onerror = null;
          img.src = '';
          resolve(result);
        } catch (e) {
          const fallback = ['rgb(80, 100, 140)', 'rgb(140, 80, 100)'];
          dominantColorsCache.set(url, fallback);
          boundMap(dominantColorsCache, 120);
          img.onload = null;
          img.onerror = null;
          resolve(fallback);
        }
      };
      img.onerror = () => {
        if (img.crossOrigin) {
          img.crossOrigin = null;
          img.src = loadUrl;
          return;
        }
        const fallback = ['rgb(80, 100, 140)', 'rgb(140, 80, 100)'];
        dominantColorsCache.set(url, fallback);
        boundMap(dominantColorsCache, 120);
        img.onload = null;
        img.onerror = null;
        resolve(fallback);
      };
      img.src = loadUrl;
    }).finally(() => {
      dominantColorsPending.delete(url);
    });
    dominantColorsPending.set(url, job);
    return job;
  }

  var titleOverflowSelector = '#right-panel-title, #right-panel-artist, #playbar-title, #playbar-artist, .riff-slot-in, .sp-card-title, .sp-card-sub, .sp-tile-title, .sp-tile-sub, .sp-fade, .search-album-title, .track-row-title, .track-title-text, .track-row-artist, .playlist-item-name, .fav-artist-name, .my-wave-focused-title, .my-wave-focused-artist, .m3-dropdown-label, .m3-dropdown-trigger > span, .mobile-swipe-opt-text, .np-queue-sub-title, .mobile-lib-card-title, .mobile-lib-card-sub, .pl-folder-name, .pl-folder-count, .hd-card-title, .hd-card-sub, .hd-artist-name, .hd-artist-sub';

  var _overflowRaf = null;
  var _overflowDeferredNav = false;
  var _overflowPendingElements = new Set();
  var _isFlushingOverflow = false;
  var _overflowViewportW = window.innerWidth || 0;
  var _overflowResizeTimer = null;

  function scheduleOverflowFlush() {
    if (_isFlushingOverflow || _overflowPendingElements.size === 0) return;
    if (window.__mobileNavTransitionActive && typeof window.__deferAfterMobileNav === 'function') {
      if (_overflowRaf) {
        cancelAnimationFrame(_overflowRaf);
        _overflowRaf = null;
      }
      if (!_overflowDeferredNav) {
        _overflowDeferredNav = true;
        window.__deferAfterMobileNav(() => {
          _overflowDeferredNav = false;
          if (_overflowPendingElements.size > 0 && !_overflowRaf) {
            _overflowRaf = requestAnimationFrame(flushOverflowChecks);
          }
        });
      }
      return;
    }
    if (!_overflowRaf) {
      _overflowRaf = requestAnimationFrame(flushOverflowChecks);
    }
  }

  function flushOverflowChecks() {
    _overflowRaf = null;
    if (_isFlushingOverflow || _overflowPendingElements.size === 0) return;
    if (window.__mobileNavTransitionActive && typeof window.__deferAfterMobileNav === 'function') {
      scheduleOverflowFlush();
      return;
    }
    const elements = Array.from(_overflowPendingElements);
    _overflowPendingElements.clear();

    const curVw = _overflowViewportW;
    const toWrite = [];
    for (let i = 0; i < elements.length; i++) {
      const node = elements[i];
      if (!node || !node.isConnected) continue;
      if (node.closest && node.closest('.content-view:not(.active), .hidden')) continue;
      const txt = node.textContent || '';
      if (node._lastOverflowText === txt && node._lastOverflowVw === curVw) continue;
      const cw = node.clientWidth;
      if (cw <= 0) continue;
      const sw = node.scrollWidth;
      const isOver = sw > (cw + 1);
      node._lastOverflowText = txt;
      node._lastOverflowVw = curVw;
      if (node._lastOverflowState !== isOver) {
        toWrite.push({ node, isOver });
      }
    }

    if (toWrite.length === 0) return;
    _isFlushingOverflow = true;
    window.__riffFlushingOverflow = true;
    try {
      for (let i = 0; i < toWrite.length; i++) {
        const { node, isOver } = toWrite[i];
        node._lastOverflowState = isOver;
        node.classList.toggle('fade-overflow', isOver);
        node.classList.toggle('fade-end', isOver);
        node.classList.toggle('is-overflowing', isOver);
      }
    } finally {
      _isFlushingOverflow = false;
      window.__riffFlushingOverflow = false;
    }
  }

  function updateTextFade(el) {
    if (!el || _isFlushingOverflow) return;
    _overflowPendingElements.add(el);
    scheduleOverflowFlush();
  }
  window.updateTextFade = updateTextFade;

  function batchOverflowFadePass(rootOrNodes, selector) {
    if (!rootOrNodes || _isFlushingOverflow) return;
    if (typeof selector === 'string' && rootOrNodes.querySelectorAll) {
      const list = rootOrNodes.querySelectorAll(selector);
      for (let i = 0; i < list.length; i++) {
        _overflowPendingElements.add(list[i]);
      }
    } else if (Array.isArray(rootOrNodes) || (typeof NodeList !== 'undefined' && rootOrNodes instanceof NodeList)) {
      for (let i = 0; i < rootOrNodes.length; i++) {
        if (rootOrNodes[i]) _overflowPendingElements.add(rootOrNodes[i]);
      }
    } else if (rootOrNodes.nodeType === 1) {
      _overflowPendingElements.add(rootOrNodes);
    }
    scheduleOverflowFlush();
  }
  window.batchOverflowFadePass = batchOverflowFadePass;

  function refreshOverflowFades(root = document) {
    if (!root || _isFlushingOverflow) return;
    try {
      if (root === document) {
        const scopes = document.querySelectorAll('.content-view.active, #playbar, #right-panel:not(.hidden)');
        for (let s = 0; s < scopes.length; s++) {
          const list = scopes[s].querySelectorAll(titleOverflowSelector);
          for (let i = 0; i < list.length; i++) {
            _overflowPendingElements.add(list[i]);
          }
        }
      } else {
        if (root.matches && root.matches(titleOverflowSelector)) {
          _overflowPendingElements.add(root);
        }
        const list = root.querySelectorAll(titleOverflowSelector);
        for (let i = 0; i < list.length; i++) {
          _overflowPendingElements.add(list[i]);
        }
      }
      scheduleOverflowFlush();
    } catch (_) {}
  }
  window.refreshOverflowFades = refreshOverflowFades;

  function observeTitlesUnder(root) {
    refreshOverflowFades(root);
  }
  window.observeTitlesUnder = observeTitlesUnder;

  window.addEventListener('resize', () => {
    const nextW = window.innerWidth || 0;
    if (nextW === _overflowViewportW) return;
    _overflowViewportW = nextW;
    updateRightPanelTitleMarquee();
    clearTimeout(_overflowResizeTimer);
    _overflowResizeTimer = setTimeout(() => refreshOverflowFades(document), 120);
  });

  var ambientIdx = 0;
  var currentAmbientUrl = null;

  function scrollCarouselTo(row, idx) {
    if (!row) return;
    const cards = row.querySelectorAll('.my-wave-track-card');
    if (cards.length === 0) return;
    const clampedIdx = Math.max(0, Math.min(cards.length - 1, idx));
    row._targetIndex = clampedIdx;
    let step = 304;
    if (cards.length > 1) {
      step = cards[1].offsetLeft - cards[0].offsetLeft;
    } else if (cards.length === 1) {
      step = cards[0].offsetWidth + 24;
    }
    const maxScroll = Math.max(0, row.scrollWidth - row.clientWidth);
    const target = Math.max(0, Math.min(maxScroll, clampedIdx * step));
    row.scrollTo({ left: target, behavior: 'smooth' });
  }

  function updateCoverflowCards(row, titleEl, artistEl, ambientEl, tracks) {
    if (!row) row = document.getElementById('home-vibe-grid');
    if (!row) return;
    if (!tracks) {
      tracks = (row.id === 'home-vibe-grid')
        ? (homeMode === 'recent' ? jumpBackCurrentTracks : (homeMode === 'artists' ? favArtistsCurrentList : myWaveCurrentTracks))
        : jumpBackCurrentTracks;
    }
    if (!tracks || tracks.length === 0) return;
    const cards = row.querySelectorAll('.my-wave-track-card');
    if (cards.length === 0) return;

    if (!titleEl) titleEl = document.getElementById(row.id === 'home-vibe-grid' ? 'my-wave-focused-title' : 'jump-focused-title');
    if (!artistEl) artistEl = document.getElementById(row.id === 'home-vibe-grid' ? 'my-wave-focused-artist' : 'jump-focused-artist');
    if (!ambientEl) ambientEl = document.getElementById(row.id === 'home-vibe-grid' ? 'my-wave-ambient-light' : 'jump-ambient-light');

    let step = 304;
    if (cards.length > 1) {
      step = cards[1].offsetLeft - cards[0].offsetLeft;
    } else if (cards.length === 1) {
      step = cards[0].offsetWidth + 24;
    }
    if (!step || step <= 0) step = 304;

    const floatIndex = row.scrollLeft / step;
    const newFocused = Math.max(0, Math.min(cards.length - 1, Math.round(floatIndex)));
    if (typeof row._targetIndex === 'number' && Math.abs(row.scrollLeft - (row._targetIndex * step)) < 12) {
      row._targetIndex = undefined;
    }

    cards.forEach((card, j) => {
      const dist = Math.abs(j - newFocused);
      card.classList.remove('near', 'far');
      if (dist === 0) {
        card.style.zIndex = '10';
      } else if (dist === 1) {
        card.classList.add('near');
        card.style.zIndex = '5';
      } else {
        card.classList.add('far');
        card.style.zIndex = '1';
      }
    });

    const prevFocused = (typeof row._focusedIndex === 'number') ? row._focusedIndex : -1;
    if (newFocused !== prevFocused && tracks[newFocused]) {
      row._focusedIndex = newFocused;
      if (row.id === 'home-vibe-grid') {
        currentWaveFocusedIndex = newFocused;
      }
      const item = tracks[newFocused];
      if (titleEl && artistEl) {
        if (homeMode === 'artists') {
          titleEl.textContent = item.name || 'Unknown';
          const fanNum = typeof parseListenerCount === 'function' ? parseListenerCount(item.fans) : Number(item.fans || 0);
          const pText = item.plays > 0
            ? `${formatCount(item.plays)} play${item.plays === 1 ? '' : 's'}`
            : (fanNum > 0 ? `${formatCount(fanNum)} listeners` : '0 plays');
          artistEl.textContent = pText;
        } else {
          titleEl.textContent = item.title || 'Untitled';
          artistEl.textContent = item.artist || 'Unknown';
        }
        updateTextFade(titleEl);
        updateTextFade(artistEl);
      }
      if (homeMode === 'artists') {
        updateAmbientLight(ambientEl, '');
      } else {
        const thumb = (typeof getTrackThumbUrl === 'function' ? getTrackThumbUrl(item) : '') || item.thumbnail || item.cover || item.image || '';
        updateAmbientLight(ambientEl, thumb);
      }
    }
  }

  function getJumpBackTracks() {
    const raw = Array.isArray(state.history) ? state.history : [];
    const seen = new Set();
    const tracks = [];
    for (const t of raw) {
      if (!t || typeof t !== 'object') continue;
      const canId = (typeof getTrackCanonicalId === 'function' ? getTrackCanonicalId(t) : '') || t.id || `${t.artist || ''}::${t.title || ''}`;
      if (seen.has(canId)) continue;
      seen.add(canId);
      const thumb = (typeof getTrackThumbUrl === 'function' ? getTrackThumbUrl(t) : '') || t.thumbnail || t.cover || t.image || t.localThumbnail || '';
      tracks.push({
        ...t,
        thumbnail: thumb,
        title: t.title || 'Untitled',
        artist: t.artist || t.uploader || 'Unknown artist'
      });
      if (tracks.length >= 15) break;
    }
    return tracks;
  }

  function buildHomeCard(track, mode, idx) {
    const card = document.createElement('div');
    card.className = 'my-wave-track-card';
    if (typeof idx === 'number') card.dataset.index = String(idx);
    const candidates = (typeof coverCandidates === 'function'
      ? coverCandidates(track)
      : [(typeof getTrackThumbUrl === 'function' ? getTrackThumbUrl(track) : '') || track.thumbnail || track.cover || track.image || '']
    ).filter(Boolean);

    card.innerHTML = `
      <div class="my-wave-track-cover-wrap">
        <img class="my-wave-track-cover" alt="" decoding="async">
        <div class="my-wave-track-play-overlay">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
        </div>
      </div>
    `;

    const img = card.querySelector('img.my-wave-track-cover');
    if (img) {
      if (candidates.length === 0) {
        setTimeout(() => {
          const cardEl = img.closest('.my-wave-track-card') || card;
          if (cardEl && cardEl.parentNode) cardEl.remove();
        }, 0);
      } else {
        let attempt = 0;
        img.addEventListener('error', () => {
          attempt++;
          if (attempt < candidates.length) {
            img.src = candidates[attempt];
          } else {
            const cardEl = img.closest('.my-wave-track-card') || card;
            if (cardEl && cardEl.parentNode) {
              cardEl.remove();
            }
          }
        });
        img.src = candidates[0];
      }
    }

    card.addEventListener('click', () => {
      const row = document.getElementById('home-vibe-grid');
      const curIdx = (typeof idx === 'number') ? idx : parseInt(card.dataset.index, 10);
      const focusedIndex = (row && typeof row._focusedIndex === 'number') ? row._focusedIndex : 0;
      if (curIdx === focusedIndex) {
        setExact(null);
        if (mode === 'wave') {
          state.isRadioQueue = true;
          state.myWaveActive = true;
          const waveQueue = [...myWaveCurrentTracks];
          playTrack(track, waveQueue, curIdx);
        } else {
          state.isRadioQueue = false;
          state.myWaveActive = false;
          const recentTracks = jumpBackCurrentTracks.length > 0 ? jumpBackCurrentTracks : getJumpBackTracks();
          playTrack(track, [...recentTracks], curIdx);
        }
      } else if (row) {
        scrollCarouselTo(row, curIdx);
      }
    });

    return card;
  }

  function getWaveSpinnerHtml() {
    return `
      <div class="m3-spinner-container" style="margin: auto;">
        <span class="riff-dots-loader lg" aria-hidden="true"><i></i><i></i><i></i></span>
      </div>
    `;
  }

  function renderHomeCarousel(mode) {
    if (!mode) mode = homeMode || 'wave';
    homeMode = mode;

    const headerLabel = document.querySelector('#section-my-wave .home-pane-label');
    if (headerLabel) {
      const waveLabel = (state.isHotPicks && state.hotPicksTitle) ? state.hotPicksTitle : 'For you';
      headerLabel.textContent = (mode === 'recent') ? 'Jump back in' : (mode === 'artists' ? 'Favorite artists' : waveLabel);
      headerLabel.style.cursor = availableModes().length > 1 ? 'pointer' : 'default';
      headerLabel.style.pointerEvents = 'auto';
      if (!headerLabel._hasToggleListener) {
        headerLabel._hasToggleListener = true;
        headerLabel.addEventListener('click', () => {
          const avail = availableModes();
          if (avail.length > 1) {
            const curIdx = avail.indexOf(homeMode);
            const nextIdx = (curIdx + 1) % avail.length;
            if (nextIdx !== -1) {
              switchHomeMode(nextIdx - curIdx);
            }
          }
        });
      }
    }
    const actions = document.querySelector('#section-my-wave .my-wave-actions');
    if (actions) {
      actions.style.display = (mode === 'wave') ? '' : 'none';
    }

    const vibeGrid = document.getElementById('home-vibe-grid');
    const focusedMeta = document.getElementById('my-wave-focused-meta');
    if (!vibeGrid) return;

    if (mode === 'recent') {
      jumpBackCurrentTracks = getJumpBackTracks();
    } else if (mode === 'artists') {
      favArtistsCurrentList = getFavoriteArtistsList();
    }
    const rawSource = (mode === 'recent') ? jumpBackCurrentTracks : (mode === 'artists' ? favArtistsCurrentList : myWaveCurrentTracks);
    const source = (mode === 'artists')
      ? rawSource
      : (Array.isArray(rawSource) ? rawSource.filter(t => !isTrackBlocked(t) && !isArtistBlocked(t.artist) && !isTrackFailedOrUnavailable(t) && Boolean(getTrackThumbUrl(t))) : []);
    if (mode === 'wave') myWaveCurrentTracks = source;
    else if (mode === 'recent') jumpBackCurrentTracks = source;

    vibeGrid.innerHTML = '';

    if (!source || source.length === 0) {
      if (focusedMeta) focusedMeta.innerHTML = '';
      if (mode === 'recent') {
        vibeGrid.innerHTML = `<div class="vibe-empty-hint">Play some tracks to see them here</div>`;
      } else if (mode === 'artists') {
        vibeGrid.innerHTML = `<div class="vibe-empty-hint">Follow some artists to see them here</div>`;
      } else {
        const cachedVibe = (window.HomeCache && window.HomeCache.get('home_vibe')) || safeJson('riff_my_wave_cache', null)?.tracks;
        if (!cachedVibe || cachedVibe.length === 0) {
          vibeGrid.innerHTML = getWaveSpinnerHtml();
        }
      }
      updateAmbientLight('my-wave-ambient-light', '');
      return;
    }

    const fragment = document.createDocumentFragment();
    if (mode === 'artists') {
      source.forEach((artistObj, idx) => {
        fragment.appendChild(buildFavArtistCircleCard(artistObj, true, idx));
      });
    } else {
      source.forEach((track, idx) => {
        fragment.appendChild(buildHomeCard(track, mode, idx));
      });
    }
    vibeGrid.appendChild(fragment);

    const firstThumb = (mode === 'artists') ? '' : ((typeof getTrackThumbUrl === 'function' ? getTrackThumbUrl(source[0]) : '') || source[0].thumbnail || source[0].cover || source[0].image || '');

    if (focusedMeta && source[0]) {
      if (mode === 'artists') {
        const item = source[0];
        const pText = item.plays > 0
          ? `${formatCount(item.plays)} play${item.plays === 1 ? '' : 's'}`
          : (item.fans > 0 ? `${formatCount(item.fans)} listeners` : '0 plays');
        focusedMeta.innerHTML = `
          <div class="my-wave-focused-title" id="my-wave-focused-title">${escapeHtml(item.name || 'Unknown')}</div>
          <div class="my-wave-focused-artist" id="my-wave-focused-artist">${escapeHtml(pText)}</div>
        `;
        const titleEl = document.getElementById('my-wave-focused-title');
        const artistEl = document.getElementById('my-wave-focused-artist');
        if (titleEl) updateTextFade(titleEl);
        if (artistEl) updateTextFade(artistEl);
        updateAmbientLight('my-wave-ambient-light', '');
      } else {
        focusedMeta.innerHTML = `
          <div class="my-wave-focused-title" id="my-wave-focused-title">${escapeHtml(source[0].title || 'Untitled')}</div>
          <div class="my-wave-focused-artist" id="my-wave-focused-artist">${escapeHtml(source[0].artist || 'Unknown')}</div>
        `;
        const titleEl = document.getElementById('my-wave-focused-title');
        const artistEl = document.getElementById('my-wave-focused-artist');
        if (titleEl) updateTextFade(titleEl);
        if (artistEl) updateTextFade(artistEl);
        updateAmbientLight('my-wave-ambient-light', firstThumb);
      }
    }

    vibeGrid.scrollLeft = 0;
    vibeGrid._focusedIndex = -1;
    updateCoverflowCards(vibeGrid, document.getElementById('my-wave-focused-title'), document.getElementById('my-wave-focused-artist'), document.getElementById('my-wave-ambient-light'), source);
    refreshOverflowFades();
  }

  function availableModes() {
    const modes = [];
    if (getAdv('my_wave', true)) modes.push('wave');
    if (getAdv('jump_back', true)) modes.push('recent');
    if (getAdv('fav_artists', true)) modes.push('artists');
    return modes;
  }

  function updateHomeDots() {
    const dotsContainer = document.getElementById('home-hero-dots');
    if (!dotsContainer) return;
    const avail = availableModes();
    if (avail.length <= 1) {
      dotsContainer.style.display = 'none';
      dotsContainer.innerHTML = '';
      return;
    }
    dotsContainer.style.display = '';
    dotsContainer.innerHTML = '';
    avail.forEach(m => {
      const btn = document.createElement('button');
      const label = m === 'recent' ? 'Jump back in' : (m === 'artists' ? 'Favorite artists' : 'For you');
      btn.setAttribute('aria-label', label);
      btn.title = label;
      if (m === homeMode) btn.classList.add('active');
      btn.addEventListener('click', () => {
        if (m !== homeMode) {
          const curIdx = avail.indexOf(homeMode);
          const targetIdx = avail.indexOf(m);
          switchHomeMode(targetIdx - curIdx);
        }
      });
      dotsContainer.appendChild(btn);
    });
  }

  function switchHomeMode(dir) {
    const avail = availableModes();
    if (avail.length <= 1) return;
    const curIdx = avail.indexOf(homeMode);
    if (curIdx === -1) return;
    const targetIdx = curIdx + dir;
    if (targetIdx < 0 || targetIdx >= avail.length) return;
    const newMode = avail[targetIdx];
    if (newMode === homeMode) return;

    homeMode = newMode;
    localStorage.setItem('riff_home_pane', newMode);
    updateHomeDots();

    const isPerf = document.body.classList.contains('perf') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (isPerf) {
      renderHomeCarousel(newMode);
      return;
    }

    const vibeGrid = document.getElementById('home-vibe-grid');
    const focusedMeta = document.getElementById('my-wave-focused-meta');
    const animTargets = [vibeGrid, focusedMeta].filter(Boolean);

    const shiftOut = dir > 0 ? '-16px' : '16px';
    const shiftIn = dir > 0 ? '16px' : '-16px';

    animTargets.forEach(el => {
      el.style.setProperty('--home-shift', shiftOut);
      el.classList.remove('home-in');
      el.classList.add('home-out');
    });

    setTimeout(() => {
      renderHomeCarousel(newMode);
      const newVibeGrid = document.getElementById('home-vibe-grid');
      const newFocusedMeta = document.getElementById('my-wave-focused-meta');
      const newTargets = [newVibeGrid, newFocusedMeta].filter(Boolean);
      newTargets.forEach(el => {
        el.style.setProperty('--home-in-shift', shiftIn);
        el.classList.remove('home-out');
        el.classList.add('home-in');
        setTimeout(() => {
          el.classList.remove('home-in');
        }, 260);
      });
    }, 180);
  }

  function initHomeHero() {
    if (document.body && document.body.classList.contains('home-spotify')) {
      const hero = document.getElementById('home-hero');
      if (hero) hero.style.display = 'none';
      return;
    }
    const avail = availableModes();
    const hero = document.getElementById('home-hero') || document.querySelector('#view-discover .discover-content');
    const dots = document.getElementById('home-hero-dots');

    if (avail.length === 0) {
      if (hero) hero.style.display = 'none';
      if (dots) dots.style.display = 'none';
      const homeAmbient = document.getElementById('home-ambient');
      if (homeAmbient) homeAmbient.style.display = 'none';
      return;
    }

    if (hero) hero.style.display = '';

    if (!avail.includes(homeMode)) {
      homeMode = avail[0];
      localStorage.setItem('riff_home_pane', homeMode);
    }

    updateHomeDots();
    renderHomeCarousel(homeMode);
    syncHomeAmbientVisibility();
  }

  function stepCarouselFocus(delta) {
    const row = document.getElementById('home-vibe-grid');
    if (!row) return;
    const cards = row.querySelectorAll('.my-wave-track-card');
    if (cards.length === 0) return;
    const base = (typeof row._targetIndex === 'number')
      ? row._targetIndex
      : ((typeof row._focusedIndex === 'number') ? row._focusedIndex : 0);
    const next = Math.max(0, Math.min(cards.length - 1, base + delta));
    scrollCarouselTo(row, next);
  }

  function isDiscoverActive() {
    const view = document.getElementById('view-discover');
    return !!(view && view.classList.contains('active'));
  }

  function isFormInputFocused() {
    const activeEl = document.activeElement;
    if (!activeEl) return false;
    const tag = activeEl.tagName.toLowerCase();
    return tag === 'input' || tag === 'textarea' || activeEl.isContentEditable;
  }

  var isWheelModeLocked = false;
  var isCarouselWheelLocked = false;

  var viewDiscoverEl = document.getElementById('view-discover');
  if (viewDiscoverEl) {
    viewDiscoverEl.addEventListener('wheel', (e) => {
      if (document.body.classList.contains('home-spotify')) return;
      if (!isDiscoverActive() || isFormInputFocused()) return;
      if (el.searchResultsContainer && !el.searchResultsContainer.classList.contains('hidden')) return;
      if (e.target.closest('#search-results-container')) return;
      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(delta) < 8) return;
      if (isCarouselWheelLocked) return;
      e.preventDefault();
      isCarouselWheelLocked = true;
      setTimeout(() => { isCarouselWheelLocked = false; }, 85);
      stepCarouselFocus(delta > 0 ? 1 : -1);
    }, { passive: false });

    let touchStartY = 0;
    let touchStartX = 0;
    viewDiscoverEl.addEventListener('touchstart', (e) => {
      if (!isDiscoverActive()) return;
      if (el.searchResultsContainer && !el.searchResultsContainer.classList.contains('hidden')) return;
      if (e.touches.length > 0) {
        touchStartY = e.touches[0].clientY;
        touchStartX = e.touches[0].clientX;
      }
    }, { passive: true });

    viewDiscoverEl.addEventListener('touchend', (e) => {
      if (!isDiscoverActive()) return;
      if (el.searchResultsContainer && !el.searchResultsContainer.classList.contains('hidden')) return;
      if (e.changedTouches.length > 0) {
        const touchEndY = e.changedTouches[0].clientY;
        const touchEndX = e.changedTouches[0].clientX;
        const diffY = touchStartY - touchEndY;
        const diffX = touchStartX - touchEndX;
        const diff = Math.abs(diffX) >= Math.abs(diffY) ? diffX : diffY;
        if (Math.abs(diff) > 40) {
          stepCarouselFocus(diff > 0 ? 1 : -1);
        }
      }
    }, { passive: true });
  }

  window.addEventListener('keydown', (e) => {
    if (!isDiscoverActive() || isFormInputFocused()) return;
    if (el.searchResultsContainer && !el.searchResultsContainer.classList.contains('hidden')) return;

    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      stepCarouselFocus(-1);
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      stepCarouselFocus(1);
    }
  });

  function renderVibeCards(tracks) {
    if (!Array.isArray(tracks)) return;
    state.vibeTracks = tracks;
    myWaveCurrentTracks = tracks;
    currentWaveFocusedIndex = 0;
    if (typeof renderHomeCarousel === 'function') renderHomeCarousel('wave');
  }

  async function fetchPersonalVibe(forceRefresh = false) {
    const cachedVibe = !forceRefresh && ((window.HomeCache && window.HomeCache.get('home_vibe')) || safeJson('riff_my_wave_cache', null)?.tracks);
    if (cachedVibe && Array.isArray(cachedVibe) && cachedVibe.length > 0) {
      state.vibeTracks = cachedVibe.filter(t => !isTrackBlocked(t) && !isArtistBlocked(t.artist) && !isTrackFailedOrUnavailable(t) && Boolean(getTrackThumbUrl(t)));
      myWaveCurrentTracks = state.vibeTracks;
      renderVibeCards(state.vibeTracks);
      if (typeof renderSpotifyHome === 'function') renderSpotifyHome();
      const item = window.HomeCache && window.HomeCache.store && window.HomeCache.store['home_vibe'];
      const ts = (item && item.ts) ? item.ts : (safeJson('riff_my_wave_cache', null)?.ts || 0);
      if (Date.now() - ts < 4 * 3600 * 1000) return true;
    }
    return await loadHomePage(forceRefresh);
  }

  async function loadHomePage(isRefresh = false) {
    const jumpSection = document.getElementById('section-jump-back');
    if (jumpSection) {
      jumpSection.style.display = 'none';
    }

    const waveSection = document.getElementById('section-my-wave');
    if (waveSection) {
      waveSection.style.display = '';
    }

    if (!isRefresh) {
      jumpBackCurrentTracks = getJumpBackTracks();
      initHomeHero();
    }
    if (availableModes().length === 0) return false;

    if (!getAdv('my_wave', true)) {
      if (homeMode === 'recent') {
        renderHomeCarousel('recent');
      } else if (homeMode === 'artists') {
        renderHomeCarousel('artists');
      }
      return false;
    }

    const vibeGrid = document.getElementById('home-vibe-grid');
    const focusedMeta = document.getElementById('my-wave-focused-meta');
    const cachedVibe = (window.HomeCache && window.HomeCache.get('home_vibe')) || safeJson('riff_my_wave_cache', null)?.tracks;

    if (!isRefresh && focusedMeta && homeMode === 'wave' && myWaveCurrentTracks.length === 0 && (!cachedVibe || cachedVibe.length === 0)) {
      focusedMeta.innerHTML = `
        <div class="my-wave-skeleton-title-bar skeleton-shimmer"></div>
        <div class="my-wave-skeleton-artist-bar skeleton-shimmer"></div>
      `;
    }

    if (!isRefresh && vibeGrid && homeMode === 'wave' && myWaveCurrentTracks.length === 0 && (!cachedVibe || cachedVibe.length === 0)) {
      vibeGrid.style.opacity = '1';
      vibeGrid.innerHTML = getWaveSpinnerHtml();
    }

    try {
      const profile = await computeTasteProfile();
      const vibePayload = {
        history: (state.history || []).slice(0, 30),
        favorites: (state.favorites || []).slice(0, 25),
        platform: 'youtube',
        limit: 10,
        clientProfile: profile,
        seeds: profile.seeds,
        avoid: getWaveAvoid()
      };
      if (isRefresh) {
        vibePayload.refresh = true;
      }
      let uniqueTracks = [];
      try {
        const res = await fetch(`http://127.0.0.1:${state.serverPort}/api/vibe`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(vibePayload)
        });

        const data = await res.json();
        if (data && data.success && Array.isArray(data.tracks) && data.tracks.length > 0) {
          const seenIds = new Set();
          const seenKeys = new Set();
          for (const t of data.tracks) {
            if (isTrackBlocked(t) || isArtistBlocked(t.artist) || isTrackFailedOrUnavailable(t) || !getTrackThumbUrl(t)) continue;
            const cid = getTrackCanonicalId(t);
            const nkey = getTrackNormalizedKey(t.artist, t.title);
            if (!seenIds.has(cid) && !seenKeys.has(nkey)) {
              seenIds.add(cid);
              seenKeys.add(nkey);
              uniqueTracks.push(t);
            }
          }
          if (uniqueTracks.length > 0) {
            state.vibeTracks = uniqueTracks;
            if (typeof window.scheduleStorageWrite === 'function') {
              window.scheduleStorageWrite('riff_my_wave_cache', () => ({ ts: Date.now(), tracks: state.vibeTracks }), { delay: 900 });
            } else {
              try { localStorage.setItem('riff_my_wave_cache', JSON.stringify({ ts: Date.now(), tracks: state.vibeTracks })); } catch (_) {}
            }
            if (window.HomeCache) {
              window.HomeCache.set('home_vibe', uniqueTracks);
            }
          }
        }
      } catch (_) {}

      state.isHotPicks = false;
      state.hotPicksTitle = '';

      if (uniqueTracks.length < 5) {
        try {
          const hotRes = await fetch(`http://127.0.0.1:${state.serverPort}/api/hot?limit=12`);
          const hotData = await hotRes.json();
          if (hotData && hotData.success && Array.isArray(hotData.tracks) && hotData.tracks.length > 0) {
            uniqueTracks = hotData.tracks.filter(t => !isTrackBlocked(t) && !isArtistBlocked(t.artist) && !isTrackFailedOrUnavailable(t) && Boolean(getTrackThumbUrl(t)));
            state.isHotPicks = true;
            state.hotPicksTitle = hotData.title || `Hot picks ${new Date().getFullYear()}`;
          }
        } catch (_) {}
      }

      if (uniqueTracks.length === 0) {
        if (!isRefresh) {
          myWaveCurrentTracks = [];
          if (homeMode === 'wave') {
            if (focusedMeta) focusedMeta.innerHTML = '';
            if (vibeGrid) {
              vibeGrid.innerHTML = `
                <div class="my-wave-retry-container" style="display: flex; align-items: center; justify-content: center; gap: 8px; margin: auto; padding: 24px; color: var(--md-sys-color-on-surface-variant); font-size: 14px;">
                  <span>Couldn't load recommendations</span>
                  <button class="btn-icon-pill" id="btn-retry-vibe" title="Retry" aria-label="Retry" style="width: 32px; height: 32px;">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>
                  </button>
                </div>
              `;
              const retryBtn = vibeGrid.querySelector('#btn-retry-vibe');
              if (retryBtn) {
                retryBtn.addEventListener('click', () => {
                  if (el.btnRefreshVibe) el.btnRefreshVibe.click();
                  else loadHomePage(true);
                });
              }
            }
            updateAmbientLight('my-wave-ambient-light', '');
          }
        }
        return false;
      }

      if (!state.isHotPicks) uniqueTracks = blendFavoritesIntoWave(uniqueTracks);
      uniqueTracks = uniqueTracks.filter(t => !isTrackBlocked(t) && !isArtistBlocked(t.artist) && !isTrackFailedOrUnavailable(t) && Boolean(getTrackThumbUrl(t)));
      myWaveCurrentTracks = uniqueTracks;
      state.vibeTracks = uniqueTracks;
      if (typeof window.scheduleStorageWrite === 'function') {
        window.scheduleStorageWrite('riff_my_wave_cache', () => ({ ts: Date.now(), tracks: state.vibeTracks }), { delay: 900 });
      } else {
        try { localStorage.setItem('riff_my_wave_cache', JSON.stringify({ ts: Date.now(), tracks: state.vibeTracks })); } catch (_) {}
      }
      if (window.HomeCache) {
        window.HomeCache.set('home_vibe', uniqueTracks);
      }
      currentWaveFocusedIndex = 0;
      if (homeMode === 'wave') {
        if (vibeGrid) {
          vibeGrid.style.transition = 'none';
          vibeGrid.style.opacity = '0';
        }
        renderHomeCarousel('wave');
        currentWaveFocusedIndex = 0;
        if (vibeGrid) {
          vibeGrid.scrollLeft = 0;
          vibeGrid._focusedIndex = 0;
          const firstCard = vibeGrid.querySelector('.my-wave-track-card');
          if (firstCard && document.activeElement && document.activeElement.closest('#home-vibe-grid')) {
            firstCard.focus();
          }
          vibeGrid.offsetHeight;
          vibeGrid.style.transition = 'opacity 250ms ease';
          vibeGrid.style.opacity = '1';
        }
      }
      return true;
    } catch (err) {
      if (!isRefresh) {
        myWaveCurrentTracks = [];
        if (homeMode === 'wave') {
          if (focusedMeta) focusedMeta.innerHTML = '';
          if (vibeGrid) {
            vibeGrid.innerHTML = `
              <div class="my-wave-retry-container" style="display: flex; align-items: center; justify-content: center; gap: 8px; margin: auto; padding: 24px; color: var(--md-sys-color-on-surface-variant); font-size: 14px;">
                <span>Couldn't load recommendations</span>
                <button class="btn-icon-pill" id="btn-retry-vibe" title="Retry" aria-label="Retry" style="width: 32px; height: 32px;">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>
                </button>
              </div>
            `;
            const retryBtn = vibeGrid.querySelector('#btn-retry-vibe');
            if (retryBtn) {
              retryBtn.addEventListener('click', () => {
                if (el.btnRefreshVibe) el.btnRefreshVibe.click();
                else loadHomePage(true);
              });
            }
          }
          updateAmbientLight('my-wave-ambient-light', '');
        }
      }
      return false;
    }
  }

  var vibeGridEl = document.getElementById('home-vibe-grid');
  if (vibeGridEl) {
    let vibeScrollRaf = 0;
    vibeGridEl.addEventListener('scroll', () => {
      if (vibeScrollRaf) return;
      vibeScrollRaf = requestAnimationFrame(() => {
        vibeScrollRaf = 0;
        const curTracks = (homeMode === 'recent') ? jumpBackCurrentTracks : myWaveCurrentTracks;
        updateCoverflowCards(vibeGridEl, document.getElementById('my-wave-focused-title'), document.getElementById('my-wave-focused-artist'), document.getElementById('my-wave-ambient-light'), curTracks);
      });
    }, { passive: true });
  }

  var quickRowEl = document.getElementById('home-quick-play-row');
  if (quickRowEl) {
    let quickScrollRaf = 0;
    quickRowEl.addEventListener('scroll', () => {
      if (quickScrollRaf) return;
      quickScrollRaf = requestAnimationFrame(() => {
        quickScrollRaf = 0;
        updateCoverflowCards(quickRowEl, document.getElementById('jump-focused-title'), document.getElementById('jump-focused-artist'), document.getElementById('jump-ambient-light'), jumpBackCurrentTracks);
      });
    }, { passive: true });
  }

  function applyCoverTintToCard() {}

  function renderQuickAccess() {
    const sec = document.getElementById('sp-quick-sec');
    if (sec) {
      sec.hidden = true;
      sec.style.display = 'none';
    }
  }

  function getMix4Covers(mix) {
    if (!mix || !Array.isArray(mix.tracks)) return [];
    const covers = [];
    const seen = new Set();
    for (const t of mix.tracks) {
      if (!t) continue;
      const c = (typeof getTrackThumbUrl === 'function' ? getTrackThumbUrl(t) : '') || t.thumbnail || t.cover || '';
      if (c && !seen.has(c)) {
        seen.add(c);
        covers.push(c);
        if (covers.length === 4) break;
      }
    }
    if (covers.length < 4) {
      for (const t of mix.tracks) {
        if (!t) continue;
        const c = (typeof getTrackThumbUrl === 'function' ? getTrackThumbUrl(t) : '') || t.thumbnail || t.cover || '';
        if (c) {
          covers.push(c);
          if (covers.length === 4) break;
        }
      }
    }
    return covers;
  }

  function showCoverPlaceholder(wrap) {
    wrap.classList.add('sp-card-cover-empty');
    wrap.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg>';
  }

  function normalizeCoverUrl(u) {
    if (!u || typeof u !== 'string') return '';
    u = u.trim();
    if (u.startsWith('//')) return 'https:' + u;
    if (/^http:\/\/(?!127\.0\.0\.1|localhost)/i.test(u)) return 'https://' + u.slice(7);
    return u;
  }

  function coverCandidates(track) {
    if (!track) return [];
    const out = [];
    const add = (u) => {
      u = normalizeCoverUrl(u);
      if (u && !out.includes(u)) out.push(u);
    };
    try { add(getTrackThumbUrl(track)); } catch (_) {}
    add(track.thumbnail);
    add(track.cover);
    add(track.image);
    add(track.artworkUrl);
    const id = String(track.id || '');
    if (/^[A-Za-z0-9_-]{11}$/.test(id) && !/^(cand_|dz_|it_|sp_|ym_)/i.test(id)) {
      add('https://i.ytimg.com/vi/' + id + '/hqdefault.jpg');
      add('https://i.ytimg.com/vi/' + id + '/mqdefault.jpg');
    }
    return out;
  }

  function coverCandidatesFromTracks(tracks, max = 8) {
    const out = [];
    (Array.isArray(tracks) ? tracks.slice(0, max) : []).forEach(t => {
      coverCandidates(t).forEach(u => { if (!out.includes(u)) out.push(u); });
    });
    return out;
  }

  function appendCoverImage(wrap, cover, cardIdx = 0) {
    const list = (Array.isArray(cover) ? cover : [cover]).filter(Boolean);
    if (list.length === 0) {
      const card = wrap?.closest?.('.my-wave-track-card');
      if (card) {
        card.remove();
        return null;
      }
      showCoverPlaceholder(wrap);
      return null;
    }
    const img = document.createElement('img');
    img.alt = '';
    img.decoding = 'async';
    img.loading = cardIdx < 6 ? 'eager' : 'lazy';
    let attempt = 0;
    img.addEventListener('error', () => {
      attempt++;
      if (attempt < list.length) {
        img.src = list[attempt];
      } else {
        const card = img.closest?.('.my-wave-track-card') || wrap?.closest?.('.my-wave-track-card');
        if (card) {
          card.remove();
        } else {
          showCoverPlaceholder(wrap);
        }
      }
    });
    img.src = list[0];
    wrap.appendChild(img);
    return img;
  }

  const MIX_HALFTONE_MAX_CACHE = 96;
  const mixHalftoneCache = window._mixHalftoneCache || (window._mixHalftoneCache = new Map());
  const mixHalftonePending = window._mixHalftonePending || (window._mixHalftonePending = new Map());

  function mixHalftoneLruGet(key) {
    if (!mixHalftoneCache.has(key)) return undefined;
    const val = mixHalftoneCache.get(key);
    mixHalftoneCache.delete(key);
    mixHalftoneCache.set(key, val);
    return val;
  }

  function mixHalftoneLruSet(key, val) {
    if (mixHalftoneCache.has(key)) mixHalftoneCache.delete(key);
    mixHalftoneCache.set(key, val);
    while (mixHalftoneCache.size > MIX_HALFTONE_MAX_CACHE) {
      const oldest = mixHalftoneCache.keys().next().value;
      if (oldest === undefined) break;
      mixHalftoneCache.delete(oldest);
    }
  }

  function loadCorsImage(url, timeoutMs = 6000) {
    return new Promise((resolve) => {
      if (!url || typeof url !== 'string') return resolve(null);
      let settled = false;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve(null);
        }
      }, timeoutMs);
      img.onload = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (img.naturalWidth > 0 && img.naturalHeight > 0) resolve(img);
        else resolve(null);
      };
      img.onerror = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(null);
      };
      img.src = url;
    });
  }

  function drawCoverCrop(ctx, img, dx, dy, dw, dh) {
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    if (!iw || !ih) return;
    const imgRatio = iw / ih;
    const dstRatio = dw / dh;
    let sx = 0;
    let sy = 0;
    let sw = iw;
    let sh = ih;
    if (imgRatio > dstRatio) {
      sw = ih * dstRatio;
      sx = (iw - sw) * 0.5;
    } else if (imgRatio < dstRatio) {
      sh = iw / dstRatio;
      sy = (ih - sh) * 0.5;
    }
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  }

  function loadProxiedBlobImage(proxiedUrl, timeoutMs = 6500) {
    return new Promise((resolve) => {
      if (!proxiedUrl || typeof proxiedUrl !== 'string') return resolve(null);
      let settled = false;
      const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          if (ctrl) try { ctrl.abort(); } catch (_) {}
          resolve(null);
        }
      }, timeoutMs);
      fetch(proxiedUrl, ctrl ? { signal: ctrl.signal } : undefined)
        .then((res) => {
          if (!res || !res.ok) throw new Error('proxy fail');
          return res.blob();
        })
        .then((blob) => {
          if (settled || !blob || blob.size < 100) {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              resolve(null);
            }
            return;
          }
          const objUrl = URL.createObjectURL(blob);
          const img = new Image();
          img.onload = () => {
            if (settled) {
              try { URL.revokeObjectURL(objUrl); } catch (_) {}
              return;
            }
            settled = true;
            clearTimeout(timer);
            if (img.naturalWidth > 0 && img.naturalHeight > 0) {
              resolve({ img, revoke: () => { try { URL.revokeObjectURL(objUrl); } catch (_) {} } });
            } else {
              try { URL.revokeObjectURL(objUrl); } catch (_) {}
              resolve(null);
            }
          };
          img.onerror = () => {
            try { URL.revokeObjectURL(objUrl); } catch (_) {}
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve(null);
          };
          img.src = objUrl;
        })
        .catch(() => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(null);
        });
    });
  }

  async function renderMixHalftoneDataUrl(urls, opts) {
    const isSingle = Boolean(opts && opts.single);
    const rawList = (Array.isArray(urls) ? urls : []).slice(0, 4).map(u => typeof u === 'string' ? u.trim() : '');
    const nonEmpty = rawList.filter(Boolean);
    if (nonEmpty.length === 0) return { dataUrl: null, tainted: true };
    const useSingle = isSingle || (nonEmpty.length === 1 && isSingle !== false && Boolean(opts && opts.autoSingle));
    const drawUrls = useSingle ? [nonEmpty[0]] : [0, 1, 2, 3].map(i => rawList[i] || nonEmpty[i % nonEmpty.length]);

    const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    const isMobHt = typeof window !== 'undefined' && typeof window.isMobile === 'function' && window.isMobile();
    const size = isMobHt ? 280 : (dpr >= 1.5 ? 400 : 320);
    const key = `${size}::${useSingle ? 's1' : 'g4'}::${drawUrls.join('|')}`;
    const cached = mixHalftoneLruGet(key);
    if (cached !== undefined) return cached;
    if (mixHalftonePending.has(key)) return mixHalftonePending.get(key);

    const job = (async () => {
      const port = (typeof state !== 'undefined' && state.serverPort) ? state.serverPort : 38472;
      const loadedMap = new Map();
      const revokers = [];
      const uniqueUrls = Array.from(new Set(drawUrls.filter(Boolean)));
      await Promise.all(uniqueUrls.map(async (rawUrl) => {
        let img = null;
        if (/^https?:\/\//i.test(rawUrl) && !/^https?:\/\/(?:127\.0\.0\.1|localhost)(?::|\/|$)/i.test(rawUrl)) {
          const proxied = `http://127.0.0.1:${port}/api/image-proxy?url=${encodeURIComponent(rawUrl)}`;
          const blobRes = await loadProxiedBlobImage(proxied, 6500);
          if (blobRes && blobRes.img) {
            img = blobRes.img;
            if (typeof blobRes.revoke === 'function') revokers.push(blobRes.revoke);
          }
          if (!img) img = await loadCorsImage(rawUrl, 4500);
          if (!img) img = await loadCorsImage(proxied, 5500);
        } else {
          img = await loadCorsImage(rawUrl, 4500);
        }
        loadedMap.set(rawUrl, img);
      }));

      const srcCanvas = document.createElement('canvas');
      srcCanvas.width = size;
      srcCanvas.height = size;
      const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
      if (!srcCtx) {
        revokers.forEach(fn => fn());
        return { dataUrl: null, tainted: true };
      }
      srcCtx.fillStyle = 'rgb(14, 14, 16)';
      srcCtx.fillRect(0, 0, size, size);

      let drawnCount = 0;
      if (useSingle) {
        const img = loadedMap.get(drawUrls[0]);
        if (img) {
          drawCoverCrop(srcCtx, img, 0, 0, size, size);
          drawnCount = 1;
        }
      } else {
        const half = size / 2;
        for (let i = 0; i < 4; i++) {
          const img = loadedMap.get(drawUrls[i]);
          if (!img) continue;
          const gx = (i % 2) * half;
          const gy = Math.floor(i / 2) * half;
          drawCoverCrop(srcCtx, img, gx, gy, half, half);
          drawnCount++;
        }
      }
      revokers.forEach(fn => fn());

      if (drawnCount === 0) {
        const failRes = { dataUrl: null, tainted: true };
        mixHalftoneLruSet(key, failRes);
        return failRes;
      }

      if (typeof window !== 'undefined' && window.__mobileNavTransitionActive && typeof window.__deferAfterMobileNav === 'function') {
        await new Promise((resWait) => window.__deferAfterMobileNav(() => setTimeout(resWait, 16)));
      } else {
        await new Promise((resWait) => setTimeout(resWait, 0));
      }

      let pixels = null;
      try {
        pixels = srcCtx.getImageData(0, 0, size, size).data;
      } catch (_) {
        const taintRes = { dataUrl: null, tainted: true };
        mixHalftoneLruSet(key, taintRes);
        return taintRes;
      }

      const outCanvas = document.createElement('canvas');
      outCanvas.width = size;
      outCanvas.height = size;
      const outCtx = outCanvas.getContext('2d');
      if (!outCtx) return { dataUrl: null, tainted: true };

      outCtx.fillStyle = 'rgb(11, 11, 13)';
      outCtx.fillRect(0, 0, size, size);
      outCtx.save();
      outCtx.globalAlpha = 0.28;
      outCtx.drawImage(srcCanvas, 0, 0);
      outCtx.restore();

      const step = size >= 380 ? 7.2 : 6.4;
      const maxR = step * 0.52;
      const angle = 22.5 * Math.PI / 180;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const cx = size * 0.5;
      const cy = size * 0.5;
      const diag = Math.ceil(Math.hypot(size, size) * 0.55);
      const sampleOffset = Math.max(1, Math.floor(step * 0.28));
      const offsets = [
        [0, 0],
        [-sampleOffset, 0],
        [sampleOffset, 0],
        [0, -sampleOffset],
        [0, sampleOffset]
      ];

      for (let gy = -diag; gy <= diag; gy += step) {
        for (let gx = -diag; gx <= diag; gx += step) {
          const px = cx + gx * cosA - gy * sinA;
          const py = cy + gx * sinA + gy * cosA;
          if (px < -maxR || py < -maxR || px > size + maxR || py > size + maxR) continue;

          let rSum = 0;
          let gSum = 0;
          let bSum = 0;
          let cnt = 0;
          for (let k = 0; k < offsets.length; k++) {
            const sx = Math.max(0, Math.min(size - 1, Math.round(px + offsets[k][0])));
            const sy = Math.max(0, Math.min(size - 1, Math.round(py + offsets[k][1])));
            const idx = (sy * size + sx) * 4;
            rSum += pixels[idx];
            gSum += pixels[idx + 1];
            bSum += pixels[idx + 2];
            cnt++;
          }
          const avgR = rSum / cnt;
          const avgG = gSum / cnt;
          const avgB = bSum / cnt;
          const lum = (0.2126 * avgR + 0.7152 * avgG + 0.0722 * avgB) / 255;

          const normL = Math.max(0, Math.min(1, (lum - 0.07) / 0.88));
          const contrastL = normL * normL * (3 - 2 * normL);
          const dotR = maxR * Math.pow(contrastL, 0.68);
          if (dotR < 0.65) continue;

          const boost = 1.06 + contrastL * 0.14;
          const cr = Math.min(255, Math.round(avgR * boost + 8));
          const cg = Math.min(255, Math.round(avgG * boost + 8));
          const cb = Math.min(255, Math.round(avgB * boost + 8));

          outCtx.fillStyle = `rgb(${cr},${cg},${cb})`;
          outCtx.beginPath();
          outCtx.arc(px, py, dotR, 0, Math.PI * 2);
          outCtx.fill();
        }
      }

      let dataUrl = null;
      try {
        dataUrl = outCanvas.toDataURL('image/jpeg', 0.9);
      } catch (_) {
        const failRes = { dataUrl: null, tainted: true };
        mixHalftoneLruSet(key, failRes);
        return failRes;
      }

      const result = { dataUrl, tainted: false };
      mixHalftoneLruSet(key, result);
      return result;
    })().finally(() => {
      mixHalftonePending.delete(key);
    });

    mixHalftonePending.set(key, job);
    return job;
  }

  function applyMixHalftone(coverEl, urls, opts) {
    if (!coverEl) return;
    const imgEl = coverEl.querySelector('.mix-halftone-img');
    const token = String(Date.now()) + '_' + Math.random().toString(36).slice(2, 7);
    coverEl.dataset.halftoneToken = token;
    renderMixHalftoneDataUrl(urls, opts).then((res) => {
      if (!coverEl.isConnected || coverEl.dataset.halftoneToken !== token) return;
      if (res && res.dataUrl && imgEl) {
        imgEl.src = res.dataUrl;
        coverEl.classList.add('mix-halftone-ready');
        coverEl.classList.remove('mix-halftone-fallback');
      } else {
        coverEl.classList.remove('mix-halftone-ready');
        coverEl.classList.add('mix-halftone-fallback');
      }
    }).catch(() => {
      if (!coverEl.isConnected || coverEl.dataset.halftoneToken !== token) return;
      coverEl.classList.remove('mix-halftone-ready');
      coverEl.classList.add('mix-halftone-fallback');
    });
  }
  window.applyMixHalftone = applyMixHalftone;

  function attachDailyMixOverlay(coverWrap, coverSources, mixNum) {
    if (!coverWrap || !mixNum) return;
    if (typeof ensureInterFontLoaded === 'function') ensureInterFontLoaded();
    coverWrap.classList.add('dm-cover-wrap');
    coverWrap.classList.remove('mix-halftone-ready', 'mix-halftone-fallback');
    const prevHt = coverWrap.querySelector('.mix-halftone-img');
    if (prevHt) prevHt.remove();
    const htImg = document.createElement('img');
    htImg.className = 'mix-halftone-img';
    htImg.alt = '';
    htImg.decoding = 'async';
    htImg.setAttribute('aria-hidden', 'true');
    coverWrap.appendChild(htImg);

    const prev = coverWrap.querySelector('.dm-cover-overlay');
    if (prev) prev.remove();
    const overlay = document.createElement('div');
    overlay.className = 'dm-cover-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    overlay.innerHTML = '<div class="dm-cover-gradient"></div>' +
      '<div class="dm-cover-logo"></div>' +
      '<div class="dm-cover-footer">' +
      '<span class="dm-cover-label">MIX</span>' +
      '<span class="dm-cover-num">' + escapeHtml(String(mixNum)) + '</span>' +
      '</div>';
    coverWrap.appendChild(overlay);
    const coverList = (Array.isArray(coverSources) ? coverSources : [coverSources])
      .filter(u => typeof u === 'string' && u.trim());
    if (coverList.length > 0) {
      applyMixHalftone(coverWrap, coverList);
    }
    if (coverList.length > 0 && typeof getCoverDominantColors === 'function') {
      let applied = false;
      coverList.slice(0, 4).forEach((srcUrl) => {
        Promise.resolve(getCoverDominantColors(srcUrl)).then((colors) => {
          if (applied || !coverWrap.isConnected) return;
          const c1 = colors && colors[0];
          if (!c1 || c1 === 'rgb(80, 100, 140)' || c1 === 'rgb(80, 80, 120)') return;
          const m = typeof c1 === 'string' && c1.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
          if (!m) return;
          let r = parseInt(m[1], 10);
          let g = parseInt(m[2], 10);
          let b = parseInt(m[3], 10);
          const lum = (r * 299 + g * 587 + b * 114) / 1000;
          if (lum > 160) {
            const f = 160 / lum;
            r = Math.round(r * f);
            g = Math.round(g * f);
            b = Math.round(b * f);
          }
          applied = true;
          coverWrap.style.setProperty('--dm-accent', `rgb(${r}, ${g}, ${b})`);
          coverWrap.style.setProperty('--dm-accent-rgba', `rgba(${r}, ${g}, ${b}, 0.92)`);
        }).catch(() => {});
      });
    }
  }

  function spCard({ cover, gridCovers, title, sub, onClick, isExplicit = false, mixIndex, cardIdx = 0 }) {
    const card = document.createElement('div');
    card.className = 'sp-card';
    applyCoverTintToCard(card, (gridCovers && gridCovers[0]) || cover);

    const coverWrap = document.createElement('div');
    coverWrap.className = 'sp-card-cover';
    if (gridCovers && Array.isArray(gridCovers) && gridCovers.length >= 4) {
      const grid = document.createElement('div');
      grid.className = 'sp-grid-cover';
      const fallbackPool = (Array.isArray(cover) ? cover : [cover]).filter((u) => typeof u === 'string' && u.trim() && !gridCovers.slice(0, 4).includes(u));
      let fallbackCursor = 0;
      gridCovers.slice(0, 4).forEach((c) => {
        const cell = document.createElement('div');
        cell.className = 'sp-grid-cell';
        const gImg = document.createElement('img');
        gImg.alt = '';
        gImg.decoding = 'async';
        gImg.loading = cardIdx < 6 ? 'eager' : 'lazy';
        gImg.referrerPolicy = 'no-referrer';
        gImg.className = 'is-loading';
        const markLoaded = () => {
          gImg.classList.remove('is-loading');
          gImg.classList.add('is-loaded');
        };
        gImg.addEventListener('load', markLoaded, { once: true });
        gImg.addEventListener('error', () => {
          if (fallbackCursor < fallbackPool.length) {
            const nextSrc = fallbackPool[fallbackCursor++];
            if (nextSrc && nextSrc !== gImg.src) {
              gImg.src = nextSrc;
              return;
            }
          }
          gImg.style.visibility = 'hidden';
        });
        gImg.src = c || '';
        if (gImg.complete && gImg.naturalWidth > 0) markLoaded();
        cell.appendChild(gImg);
        grid.appendChild(cell);
      });
      coverWrap.appendChild(grid);
      const numMatch = typeof title === 'string' ? (title.match(/(\d+)\s*$/) || title.match(/\b(\d+)\b/)) : null;
      const mixNum = numMatch ? numMatch[1] : (mixIndex != null ? String(mixIndex) : '');
      if (mixNum) {
        attachDailyMixOverlay(coverWrap, gridCovers, mixNum);
      }
    } else {
      appendCoverImage(coverWrap, cover, cardIdx);
    }

    const titleEl = document.createElement('div');
    titleEl.className = 'sp-card-title sp-fade';
    titleEl.textContent = title || '';

    const subEl = document.createElement('div');
    subEl.className = 'sp-card-sub sp-fade';
    if (isExplicit) {
      const badge = document.createElement('span');
      badge.className = 'explicit-badge';
      badge.title = 'Explicit';
      badge.textContent = 'E';
      subEl.appendChild(badge);
    }
    const subText = document.createTextNode(sub || '');
    subEl.appendChild(subText);

    card.appendChild(coverWrap);
    card.appendChild(titleEl);
    card.appendChild(subEl);

    if (typeof onClick === 'function') {
      card.addEventListener('click', onClick);
    }
    return card;
  }

  function detectUserMusicRegion() {
    const sample = [...(state.favorites || []), ...(state.history || [])];
    let cyrCount = 0;
    let uaCount = 0;
    for (const t of sample) {
      if (!t) continue;
      const str = `${t.title || ''} ${t.artist || ''}`;
      if (/[а-яёіїєґ]/i.test(str)) cyrCount++;
      if (/[іїєґ]/i.test(str)) uaCount++;
    }
    const uiLang = (localStorage.getItem('riff_ui_lang') || '').toLowerCase();
    if (uiLang === 'uk' || (sample.length > 0 && uaCount / sample.length >= 0.15)) return 'ua';
    if (uiLang === 'ru' || (sample.length > 0 && cyrCount / sample.length >= 0.18) || (navigator.languages || []).some(l => /^ru/i.test(l))) return 'ru';
    if (uiLang === 'kz') return 'kz';
    const hasCyrPlaylist = (state.playlists || []).some(p => p && p.name && /[а-яёіїєґ]/i.test(p.name));
    if (hasCyrPlaylist) return 'ru';
    return 'us';
  }

  function renderHomeCarouselSkeleton(row, count = 6) {
    if (!row) return;
    row.classList.remove('home-compact-grid');
    row.classList.add('sp-row', 'hd-row');
    let skelHtml = '';
    for (let si = 0; si < count; si++) {
      skelHtml += '<div class="riff-skel-album-card"><div class="riff-skel-album-cover"></div><div class="riff-skel-line" style="width:76%;height:12px;margin-top:8px;"></div><div class="riff-skel-line" style="width:52%;height:10px;margin-top:4px;"></div></div>';
    }
    row.innerHTML = skelHtml;
  }

  async function renderTrending() {
    const sec = document.getElementById('sp-trend-sec');
    const row = document.getElementById('sp-trend');
    if (!sec || !row) return;
    if (!getAdv('my_wave', true)) {
      sec.hidden = true;
      return;
    }

    const region = detectUserMusicRegion();
    const artistCounts = new Map();
    const displayMap = new Map();
    const addArt = (raw, weight = 1) => {
      const clean = String(raw || '').replace(/\s*-\s*Topic$/i, '').split(/[,;&\/×]|\s+(?:feat\.?|ft\.?|featuring|with|x)\s+/i)[0].trim();
      if (!clean || clean.length < 2 || /^unknown\s+artist$/i.test(clean)) return;
      const key = clean.toLowerCase();
      artistCounts.set(key, (artistCounts.get(key) || 0) + weight);
      if (!displayMap.has(key)) displayMap.set(key, clean);
    };
    (state.favorites || []).forEach((t) => t && addArt(t.artist || t.uploader, 3));
    (state.history || []).slice(0, 60).forEach((t) => t && addArt(t.artist || t.uploader, 2));
    (state.playlists || []).slice(0, 8).forEach((pl) => {
      (pl && Array.isArray(pl.tracks) ? pl.tracks.slice(0, 25) : []).forEach((t) => t && addArt(t.artist || t.uploader, 1));
    });
    const topArtists = [...artistCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([k]) => displayMap.get(k));
    const trendSig = `${region}::${topArtists.map((a) => a.toLowerCase()).join('|')}`;

    const rawLocal = safeJson('riff_trending_cache_v3', null);
    const localMatches = Boolean(rawLocal && rawLocal.sig === trendSig && Array.isArray(rawLocal.tracks));
    const memItem = window.HomeCache && window.HomeCache.store ? window.HomeCache.store['home_trending_v3'] : null;
    const memMatches = Boolean(memItem && memItem.data && memItem.data.sig === trendSig && Array.isArray(memItem.data.tracks));
    const cachedRaw = memMatches ? memItem.data.tracks : (localMatches ? rawLocal.tracks : null);
    const fallbackStaleRaw = !cachedRaw ? ((memItem && memItem.data && Array.isArray(memItem.data.tracks) && memItem.data.tracks.length > 0 ? memItem.data.tracks : null) || (rawLocal && Array.isArray(rawLocal.tracks) && rawLocal.tracks.length > 0 ? rawLocal.tracks : null)) : null;
    const cachedPool = Array.isArray(cachedRaw) ? cachedRaw.filter((t) => !isIrrelevantRecommendationClientTrack(t, topArtists)) : null;
    const fallbackPool = Array.isArray(fallbackStaleRaw) ? fallbackStaleRaw.filter((t) => !isIrrelevantRecommendationClientTrack(t, topArtists)) : null;
    const cacheTs = memMatches ? (memItem.ts || 0) : (localMatches ? (rawLocal.ts || 0) : 0);
    const isFresh = Boolean(cachedPool && cachedPool.length > 0 && cacheTs > 0 && (Date.now() - cacheTs < 2 * 3600 * 1000));
    const hasPopulatedCards = Boolean(row.querySelector('.sp-card, .home-compact-row'));

    if (cachedPool && cachedPool.length > 0) {
      row._lastHomeSig = '';
      renderTrendingCards(row, cachedPool);
      sec.hidden = false;
      if (isFresh) return;
    } else if (fallbackPool && fallbackPool.length > 0) {
      row._lastHomeSig = '';
      renderTrendingCards(row, fallbackPool);
      sec.hidden = false;
    } else if (!hasPopulatedCards) {
      sec.hidden = false;
      row.classList.add('sp-trend-row');
      renderHomeCarouselSkeleton(row, 6);
    }

    try {
      const port = state.serverPort || 38472;
      const res = await fetch(`http://127.0.0.1:${port}/api/trending?region=${encodeURIComponent(region)}&artists=${encodeURIComponent(topArtists.join(','))}`, {
        signal: AbortSignal.timeout(12000)
      });
      const data = await res.json();
      const cleanTracks = (data && data.success && Array.isArray(data.tracks) ? data.tracks : []).filter((t) => !isIrrelevantRecommendationClientTrack(t, topArtists));
      if (cleanTracks.length > 0) {
        if (window.HomeCache) {
          window.HomeCache.set('home_trending_v3', { sig: trendSig, tracks: cleanTracks });
        }
        try {
          localStorage.setItem('riff_trending_cache_v3', JSON.stringify({ ts: Date.now(), sig: trendSig, tracks: cleanTracks }));
        } catch (_) {}
        row._lastHomeSig = '';
        renderTrendingCards(row, cleanTracks);
        sec.hidden = false;
      } else if (!cachedPool || cachedPool.length === 0) {
        sec.hidden = true;
      }
    } catch (_) {
      if (!cachedPool || cachedPool.length === 0) {
        sec.hidden = true;
      }
    }
  }

  function isIrrelevantRecommendationClientTrack(track, userArtists = []) {
    if (!track) return true;
    const title = String(track.title || '').trim();
    const artist = String(track.artist || '').trim();
    if (!title || /^untitled$/i.test(title)) return true;
    const dur = Number(track.duration) || 0;
    if (dur > 0 && (dur < 45 || dur > 540)) return true;
    const fullText = `${artist} ${title}`;
    const lowerFull = fullText.toLowerCase();
    const userMatches = Array.isArray(userArtists) && userArtists.some((u) => {
      const clean = String(u || '').trim().toLowerCase();
      return clean.length >= 2 && lowerFull.includes(clean);
    });
    if (userMatches) return false;
    const NON_MUSIC_RE = /\b(full\s*album|reaction|interview|podcast|review|tutorial|making\s*of|behind\s*the\s*scenes|live\s*performance|full\s*concert|mashup|megamix|1\s*hour|hours?\s*loop|compilation|jukebox|audio\s*jukebox|lyrical\s*video|teaser|trailer|shorts|#shorts|karaoke|backing\s*track|off\s*vocal|tribute)\b/i;
    if (NON_MUSIC_RE.test(title)) return true;
    const INDIC_SCRIPT_RE = /[\u0900-\u0D7F]/;
    const userHasIndic = Array.isArray(userArtists) && userArtists.some((u) => INDIC_SCRIPT_RE.test(String(u || '')));
    if (!userHasIndic && (INDIC_SCRIPT_RE.test(title) || INDIC_SCRIPT_RE.test(artist))) return true;
    const REGIONAL_SPAM_RE = /(?:coke\s*studio\s*bharat|arijit\s*singh|faheem\s*abdullah|t-series|zee\s*music|saregama|sony\s*music\s*india|yrf|tips\s*official|pritam|jubin\s*nautiyal|neha\s*kakkar|shreya\s*ghoshal|atif\s*aslam|vishal-?shekhar|mithoon|sachin-?jigar|tanishk\s*bagchi|badshah|honey\s*singh|diljit\s*dosanjh|ap\s*dhillon|karan\s*aujla|sidhu\s*moose|anirudh\s*ravichander|a\.?\s*r\.?\s*rahman|b\s*praak|guru\s*randhawa|darshan\s*raval|arman\s*malik|stebin\s*ben|shilpa\s*rao|rahat\s*fateh|kishore\s*kumar|lata\s*mangeshkar|bollywood|punjabi\s*song|hindi\s*song|bhojpuri|шаман|shaman|газманов|любе|гимн|святая|патриот|матушка)/i;
    if (REGIONAL_SPAM_RE.test(fullText)) return true;
    return false;
  }

  function cleanHomeTrackArtist(raw) {
    let s = String(raw || '').trim();
    if (!s) return 'Unknown artist';
    s = s.replace(/^(?:song|video|single|album|ep|track|песня|видео|трек|відео|пісня)\s*[·•\-–—|:]\s*/i, '');
    if (/[·•]/.test(s)) {
      const parts = s.split(/\s*[·•]\s*/).map(p => p.trim()).filter(p => p && !/^(?:song|video|single|album|ep|track|песня|видео|трек|відео|пісня|\d{4}|\d+:\d{2})$/i.test(p) && !/\b(?:views?|plays?|listeners?)\b|просмотр|перегляд/i.test(p));
      if (parts.length > 0) s = parts[0];
    }
    s = s.replace(/\s*-\s*Topic$/i, '').trim();
    return s || 'Unknown artist';
  }

  function getHomeExpandLabel(expanded) {
    const lang = (localStorage.getItem('riff_ui_lang') || localStorage.getItem('riff_lang') || 'en').toLowerCase();
    if (lang === 'ru') return expanded ? 'Свернуть' : 'Показать ещё';
    if (lang === 'uk') return expanded ? 'Згорнути' : 'Показати ще';
    return expanded ? 'Show less' : 'Show more';
  }

  function syncHomeCompactOverflowFades(root) {
    if (!root) return;
    requestAnimationFrame(() => {
      const nodes = root.querySelectorAll('.home-compact-title, .home-compact-artist');
      const writes = [];
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        const isOver = node.scrollWidth > node.clientWidth + 1;
        if (node.classList.contains('is-overflowing') !== isOver) {
          writes.push([node, isOver]);
        }
      }
      for (let i = 0; i < writes.length; i++) {
        writes[i][0].classList.toggle('is-overflowing', writes[i][1]);
      }
    });
  }

  function syncHomeCompactPlayingState() {
    const curId = state.currentTrack && state.currentTrack.id ? String(state.currentTrack.id) : '';
    document.querySelectorAll('#sp-home .home-compact-row').forEach(rowEl => {
      rowEl.classList.toggle('is-playing', Boolean(curId) && rowEl.dataset.trackId === curId);
    });
  }

  function renderHomeCompactSkeleton(row, count = 5) {
    if (!row) return;
    row.classList.remove('sp-row');
    row.classList.add('home-compact-grid');
    let html = '<div class="home-compact-list-primary">';
    for (let i = 0; i < count; i++) {
      html += '<div class="home-compact-row home-compact-skeleton"><div class="home-compact-cover-skel"></div><div class="home-compact-info"><div class="home-compact-line-skel w-title"></div><div class="home-compact-line-skel w-sub"></div></div><div class="home-compact-dur-skel"></div></div>';
    }
    html += '</div>';
    row.innerHTML = html;
  }

  function openHomeCompactTrackMenu(track, anchorEl, evt) {
    if (!track) return;
    const rect = anchorEl && typeof anchorEl.getBoundingClientRect === 'function'
      ? anchorEl.getBoundingClientRect()
      : { left: (evt && evt.clientX) || 0, top: (evt && evt.clientY) || 0, bottom: (evt && evt.clientY) || 0 };
    if (typeof renderTracks === 'function') {
      const host = document.createElement('div');
      host.style.cssText = `position:fixed;left:${Math.round(rect.left)}px;top:${Math.round(rect.top)}px;width:32px;height:32px;opacity:0;pointer-events:none;z-index:-1;`;
      document.body.appendChild(host);
      try {
        renderTracks(host, [track], 'search');
        const moreBtn = host.querySelector('.track-row-actions button:not(.btn-row-fav):not(.btn-fav):not(.btn-fav-track), .track-row-more, .btn-track-more, .btn-track-menu, .track-more-btn, .btn-more');
        if (moreBtn) {
          moreBtn.click();
        } else {
          const tr = host.querySelector('.track-row');
          if (tr) {
            tr.dispatchEvent(new MouseEvent('contextmenu', {
              bubbles: true,
              cancelable: true,
              clientX: Math.round(rect.left),
              clientY: Math.round(rect.bottom)
            }));
          }
        }
      } catch (_) {}
      setTimeout(() => {
        if (host.parentNode) host.parentNode.removeChild(host);
      }, 0);
    }
  }

  function syncHomeCompactToggleState(sec) {
    if (!sec) return;
    const expanded = sec.classList.contains('is-expanded');
    const headBtn = sec.querySelector('.sp-sec-open-btn');
    if (headBtn) headBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    const toggleBtn = sec.querySelector('.home-compact-toggle-btn');
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      const lbl = toggleBtn.querySelector('span');
      if (lbl) lbl.textContent = getHomeExpandLabel(expanded);
    }
  }

  function toggleHomeCompactSection(secId) {
    const sec = document.getElementById(secId);
    if (!sec) return;
    const now = Date.now();
    if (sec._lastExpandToggleTs && now - sec._lastExpandToggleTs < 90) return;
    sec._lastExpandToggleTs = now;
    const grid = sec.querySelector('.home-compact-grid');
    if (!grid || !grid.querySelector('.home-compact-extra-wrap')) return;
    sec.classList.toggle('is-expanded');
    syncHomeCompactToggleState(sec);
    if (sec.classList.contains('is-expanded')) {
      syncHomeCompactOverflowFades(grid);
      const scrollHost = sec.closest('.main-content') || document.getElementById('main-content') || document.querySelector('.main-content');
      if (scrollHost && typeof scrollHost.scrollBy === 'function') {
        requestAnimationFrame(() => {
          setTimeout(() => {
            if (sec.classList.contains('is-expanded')) {
              scrollHost.scrollBy({ top: 140, behavior: 'smooth' });
            }
          }, 90);
        });
      }
    }
  }
  window.toggleHomeCompactSection = toggleHomeCompactSection;
  if (typeof executeCopyShareLink === 'function') {
    window.executeCopyShareLink = executeCopyShareLink;
  }

  function ensureHomeCompactHeaderTrigger(secId) {
    const sec = document.getElementById(secId);
    if (!sec) return;
    sec.classList.add('home-table-section');
    const head = sec.querySelector('.sp-sec-head');
    if (head && !head._homeExpandBound) {
      head._homeExpandBound = true;
      head.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleHomeCompactSection(secId);
      });
    }
    syncHomeCompactToggleState(sec);
  }

  function buildHomeCompactRow(track, idx, list) {
    const rowEl = document.createElement('div');
    rowEl.className = 'home-compact-row';
    rowEl.dataset.trackId = track.id ? String(track.id) : '';
    const coverUrl = (typeof getTrackThumbUrl === 'function' ? getTrackThumbUrl(track) : '') || track.thumbnail || track.cover || '';
    const titleStr = String(track.title || 'Untitled').trim();
    const artistStr = cleanHomeTrackArtist(track.artist || track.uploader || '');
    const explicit = isTrackExplicit(track);
    const durSec = Number(track.duration) || 0;
    const durStr = durSec > 0 ? formatDuration(durSec) : '';
    rowEl.innerHTML = `
      <div class="home-compact-cover-wrap">
        <img class="home-compact-cover" src="${escapeHtml(coverUrl)}" alt="" loading="${idx < 6 ? 'eager' : 'lazy'}" decoding="async" draggable="false">
      </div>
      <div class="home-compact-info">
        <div class="home-compact-title">${escapeHtml(titleStr)}</div>
        <div class="home-compact-sub">
          ${explicit ? '<span class="home-compact-explicit">E</span>' : ''}
          <span class="home-compact-artist">${escapeHtml(artistStr)}</span>
        </div>
      </div>
      <div class="home-compact-right">
        ${durStr ? `<span class="home-compact-dur">${escapeHtml(durStr)}</span>` : ''}
        <button type="button" class="home-compact-menu-btn" aria-label="More options">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>
        </button>
      </div>
    `;
    if (state.currentTrack && track.id && String(state.currentTrack.id) === String(track.id)) {
      rowEl.classList.add('is-playing');
    }
    rowEl.addEventListener('click', (e) => {
      if (e.target && e.target.closest('.home-compact-menu-btn')) return;
      state.isRadioQueue = false;
      setExact(null);
      playTrack(track, [...list], idx);
      setTimeout(syncHomeCompactPlayingState, 40);
    });
    const menuBtn = rowEl.querySelector('.home-compact-menu-btn');
    if (menuBtn) {
      menuBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        openHomeCompactTrackMenu(track, menuBtn, e);
      });
    }
    rowEl.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openHomeCompactTrackMenu(track, menuBtn || rowEl, e);
    });
    return rowEl;
  }

  function renderHomeCompactTrackTable(row, tracks) {
    if (!row) return;
    row.classList.remove('sp-row');
    row.classList.add('home-compact-grid');
    const sec = row.closest('.sp-section');
    const secId = sec ? sec.id : '';
    const primaryList = document.createElement('div');
    primaryList.className = 'home-compact-list-primary';
    const visibleTracks = tracks.slice(0, 5);
    visibleTracks.forEach((track, idx) => {
      primaryList.appendChild(buildHomeCompactRow(track, idx, tracks));
    });
    row.innerHTML = '';
    row.appendChild(primaryList);

    const extraTracks = tracks.slice(5, 10);
    if (extraTracks.length > 0) {
      const extraWrap = document.createElement('div');
      extraWrap.className = 'home-compact-extra-wrap';
      const extraInner = document.createElement('div');
      extraInner.className = 'home-compact-extra-inner';
      extraTracks.forEach((track, offset) => {
        extraInner.appendChild(buildHomeCompactRow(track, 5 + offset, tracks));
      });
      extraWrap.appendChild(extraInner);
      row.appendChild(extraWrap);

      const expanded = sec ? sec.classList.contains('is-expanded') : false;
      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'home-compact-toggle-btn';
      toggleBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      toggleBtn.innerHTML = `<span>${escapeHtml(getHomeExpandLabel(expanded))}</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`;
      toggleBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (secId) toggleHomeCompactSection(secId);
      });
      row.appendChild(toggleBtn);
    }

    if (secId) ensureHomeCompactHeaderTrigger(secId);
    syncHomeCompactOverflowFades(row);
  }

  function renderTrendingCards(row, tracks) {
    if (!row) return;
    const isTrendRow = row.id === 'sp-trend';
    const isChartRow = row.id === 'sp-chart';
    const rawFiltered = (tracks || []).filter(t => t && !isTrackBlocked(t) && !isArtistBlocked(t.artist) && !isTrackFailedOrUnavailable(t) && Boolean((typeof getTrackThumbUrl === 'function' ? getTrackThumbUrl(t) : '') || t.thumbnail || t.cover));

    const seenKeys = new Set();
    const filteredTracks = [];
    for (const item of rawFiltered) {
      const key = (cleanHomeTrackArtist(item.artist || item.uploader || '').toLowerCase() + '::' + String(item.title || '').trim().toLowerCase());
      if (!key || seenKeys.has(key)) continue;
      seenKeys.add(key);
      filteredTracks.push(item);
      if (isTrendRow && filteredTracks.length >= 16) break;
    }

    if (isChartRow || isTrendRow) {
      row.classList.remove('home-compact-grid');
      row.classList.add('sp-row', 'hd-row');
      if (isChartRow) row.classList.add('sp-chart-row');
      if (isTrendRow) row.classList.add('sp-trend-row');
      const sec = row.closest('.sp-section');
      if (sec) sec.classList.remove('home-table-section', 'is-expanded');
    }

    const sig = (isChartRow ? 'chart|' : (isTrendRow ? 'trend|' : '')) + filteredTracks.map(t => t.id || t.title).join(',');
    if (row._lastHomeSig === sig && row.children.length > 0) return;
    row._lastHomeSig = sig;
    row.innerHTML = '';
    const frag = document.createDocumentFragment();
    filteredTracks.forEach((track, idx) => {
      const card = spCard({
        cover: (typeof getTrackThumbUrl === 'function' ? getTrackThumbUrl(track) : '') || track.thumbnail || track.cover || '',
        title: track.title || 'Untitled',
        sub: cleanHomeTrackArtist(track.artist || track.uploader || ''),
        isExplicit: isTrackExplicit(track),
        cardIdx: idx,
        onClick: () => {
          state.isRadioQueue = false;
          setExact(null);
          playTrack(track, [...filteredTracks], idx);
        }
      });
      frag.appendChild(card);
    });
    row.appendChild(frag);
    bindHorizontalWheel(row);
    requestAnimationFrame(() => updateRowFade(row));
    refreshOverflowFades(row);
  }

  var MIX_KEY = 'riff_daily_mixes';

  function applyHomeLayout() {
    const isMobHome = (typeof window.isMobile === 'function' && window.isMobile()) || window.innerWidth <= 768 || Boolean(window.Capacitor) || !window.electronAPI;
    const isRiff = !isMobHome && (localStorage.getItem('riff_home_layout') || 'spotify') === 'riff';
    const sp = !isRiff;
    document.body.classList.toggle('home-spotify', sp);
    const btnToggle = document.getElementById('btn-toggle-riff-home');
    if (btnToggle) btnToggle.classList.toggle('active', isRiff);
    const btnSp = document.getElementById('home-layout-spotify');
    const btnRiff = document.getElementById('home-layout-riff');
    if (btnSp) btnSp.classList.toggle('active', sp);
    if (btnRiff) btnRiff.classList.toggle('active', !sp);
    const settingHomeImg = document.getElementById('setting-home-app-icon');
    if (settingHomeImg && typeof resolveAppIconSrc === 'function') {
      settingHomeImg.src = resolveAppIconSrc(localStorage.getItem('riff_app_icon'));
    }
    const descEl = document.querySelector('#setting-home-layout div[style*="margin-top"]');
    if (descEl) descEl.style.display = 'none';
    if (sp) {
      const spHome = document.getElementById('sp-home');
      const homeHero = document.getElementById('home-hero');
      if (homeHero) homeHero.style.display = 'none';
      if (spHome) {
        spHome.classList.remove('hidden');
        spHome.style.display = '';
      }
      renderSpotifyHome();
    } else {
      const spHome = document.getElementById('sp-home');
      const homeHero = document.getElementById('home-hero');
      if (spHome) spHome.style.display = 'none';
      if (homeHero) {
        homeHero.classList.remove('hidden');
        homeHero.style.display = '';
      }
      initHomeHero();
      if (!myWaveCurrentTracks || myWaveCurrentTracks.length === 0) {
        loadHomePage();
      }
    }
  }

  var btnToggleRiffHome = document.getElementById('btn-toggle-riff-home');
  if (btnToggleRiffHome) {
    btnToggleRiffHome.addEventListener('click', () => {
      const cur = localStorage.getItem('riff_home_layout') || 'spotify';
      const next = cur === 'riff' ? 'spotify' : 'riff';
      localStorage.setItem('riff_home_layout', next);
      applyHomeLayout();
    });
  }
  var btnHomeSpotify = document.getElementById('home-layout-spotify');
  var btnHomeRiff = document.getElementById('home-layout-riff');
  if (btnHomeSpotify) {
    btnHomeSpotify.addEventListener('click', () => {
      localStorage.setItem('riff_home_layout', 'spotify');
      applyHomeLayout();
    });
  }
  if (btnHomeRiff) {
    btnHomeRiff.addEventListener('click', () => {
      localStorage.setItem('riff_home_layout', 'riff');
      applyHomeLayout();
    });
  }

  cacheModal = document.getElementById('cache-modal');
  var cacheModalCard = document.querySelector('.cache-modal-card');
  var btnCancelCache = document.getElementById('btn-cancel-cache');
  var btnConfirmClearCache = document.getElementById('btn-confirm-clear-cache');
  var cacheAudioSize = document.getElementById('cache-audio-size');
  var cacheWebSize = document.getElementById('cache-web-size');

  var CACHE_BAR_MAX_BYTES = 4 * 1024 * 1024 * 1024;
  var CACHE_BAR_SAFE_STOP = 0.25;
  var CACHE_BAR_DANGER_STOP = 0.75;
  var CACHE_BAR_MIN_VISIBLE_PX = 4;

  var cacheBars = {
    audio: { canvas: document.getElementById('cache-audio-bar'), current: 0, from: 0, to: 0, t0: 0, dur: 0 },
    web: { canvas: document.getElementById('cache-web-bar'), current: 0, from: 0, to: 0, t0: 0, dur: 0 }
  };
  cacheRafId = 0;
  var cachePhase = 0;
  var cacheSpeed = 0.06;
  var cacheTargetSpeed = 0.06;
  var cacheBusy = false;
  var cacheColors = { primary: '#6750A4', dim: '#E6E0E9', warn: '#F9A825', error: '#B3261E' };

  function formatStorageBytes(bytes) {
    const b = Math.max(0, Number(bytes) || 0);
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
    if (b < 1024 * 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)} MB`;
    return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }

  function measureLocalStorageBytes() {
    let total = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || '';
        const v = localStorage.getItem(k) || '';
        total += (k.length + v.length) * 2;
      }
    } catch (_) {}
    return total;
  }

  async function refreshAppleStorageBar() {
    const card = document.getElementById('apple-storage-card');
    if (!card) return;
    let stats = { tracks: 0, covers: 0, other: 0, extra: 0, localData: 0 };
    try {
      if (window.electronAPI && typeof window.electronAPI.getCacheSize === 'function') {
        const res = await window.electronAPI.getCacheSize();
        if (res && typeof res === 'object') {
          stats.tracks = Number(res.tracks !== undefined ? res.tracks : (res.audio || 0) * 0.82) || 0;
          stats.covers = Number(res.covers !== undefined ? res.covers : (res.audio || 0) * 0.18) || 0;
          stats.other = Number(res.other !== undefined ? res.other : (res.web || 0)) || 0;
          stats.extra = Number(res.extra || 0) || 0;
          stats.localData = Number(res.localData || 0) || 0;
        }
      }
    } catch (_) {}

    stats.localData += measureLocalStorageBytes();
    const totalBytes = stats.tracks + stats.covers + stats.other + stats.extra + stats.localData;
    const totalEl = document.getElementById('apple-storage-total');
    if (totalEl) totalEl.textContent = formatStorageBytes(totalBytes);

    const catMap = {
      tracks: { bytes: stats.tracks, label: typeof t === 'function' ? t('Tracks') : 'Tracks' },
      covers: { bytes: stats.covers, label: typeof t === 'function' ? t('Covers') : 'Covers' },
      other: { bytes: stats.other, label: typeof t === 'function' ? t('Other') : 'Other' },
      extra: { bytes: stats.extra, label: typeof t === 'function' ? t('Extra') : 'Extra' },
      local: { bytes: stats.localData, label: typeof t === 'function' ? t('Local Data') : 'Local Data' }
    };

    const barEl = document.getElementById('apple-storage-bar');
    if (barEl) {
      Object.keys(catMap).forEach((cat) => {
        const seg = barEl.querySelector(`.apple-storage-seg[data-cat="${cat}"]`);
        const valEl = card.querySelector(`.apple-legend-val[data-val="${cat}"]`);
        const info = catMap[cat];
        const sizeStr = formatStorageBytes(info.bytes);
        if (valEl) valEl.textContent = sizeStr;
        if (seg) {
          seg.dataset.sizeText = `${info.label}: ${sizeStr}`;
          if (totalBytes <= 0 || info.bytes <= 0) {
            if (cat === 'local' && totalBytes <= 0) {
              seg.style.setProperty('display', 'block', 'important');
              seg.style.setProperty('width', '100%', 'important');
              seg.style.setProperty('flex', '1 1 100%', 'important');
              seg.style.setProperty('min-width', '6px', 'important');
            } else {
              seg.style.setProperty('display', 'none', 'important');
              seg.style.setProperty('width', '0px', 'important');
              seg.style.setProperty('flex', '0 0 0px', 'important');
              seg.style.setProperty('min-width', '0px', 'important');
            }
          } else {
            const pct = Math.max(1.2, (info.bytes / totalBytes) * 100);
            seg.style.setProperty('display', 'block', 'important');
            seg.style.setProperty('width', `${pct.toFixed(2)}%`, 'important');
            seg.style.setProperty('flex', `1 1 ${pct.toFixed(2)}%`, 'important');
            seg.style.setProperty('min-width', '6px', 'important');
          }
        }
      });
    }
  }
  window.refreshAppleStorageBar = refreshAppleStorageBar;

  function initAppleStorageBarUI() {
    const card = document.getElementById('apple-storage-card');
    if (!card || card._appleStorageBound) return;
    card._appleStorageBound = true;

    const wrap = document.getElementById('apple-storage-bar-wrap');
    const bar = document.getElementById('apple-storage-bar');
    const tooltip = document.getElementById('apple-storage-tooltip');
    const showTipForSeg = (seg) => {
      if (!seg || !tooltip || !wrap) return;
      const txt = seg.dataset.sizeText || '';
      if (!txt) return;
      tooltip.textContent = txt;
      tooltip.classList.remove('hidden');
      const wrapRect = wrap.getBoundingClientRect();
      const segRect = seg.getBoundingClientRect();
      const center = (segRect.left - wrapRect.left) + (segRect.width / 2);
      const clamped = Math.max(48, Math.min(wrapRect.width - 48, center));
      tooltip.style.left = `${Math.round(clamped)}px`;
    };
    const hideTip = () => {
      if (tooltip) tooltip.classList.add('hidden');
    };

    if (bar) {
      bar.querySelectorAll('.apple-storage-seg').forEach((seg) => {
        seg.addEventListener('mouseenter', () => showTipForSeg(seg));
        seg.addEventListener('mousemove', () => showTipForSeg(seg));
        seg.addEventListener('mouseleave', hideTip);
        seg.addEventListener('click', (e) => {
          e.stopPropagation();
          showTipForSeg(seg);
        });
      });
    }
    document.addEventListener('click', hideTip);

    const btnRefresh = document.getElementById('btn-refresh-storage-bar');
    if (btnRefresh) {
      btnRefresh.addEventListener('click', () => {
        refreshAppleStorageBar();
      });
    }

    const btnClear = document.getElementById('btn-inline-clear-cache');
    if (btnClear) {
      btnClear.addEventListener('click', async () => {
        if (btnClear.disabled) return;
        btnClear.disabled = true;
        const progBox = document.getElementById('apple-storage-clear-progress');
        const progFill = document.getElementById('apple-storage-clear-fill');
        if (progBox && progFill) {
          progBox.classList.remove('hidden');
          progFill.style.width = '35%';
        }
        try {
          if (window.electronAPI && typeof window.electronAPI.clearCache === 'function') {
            await window.electronAPI.clearCache();
          }
          if (progFill) progFill.style.width = '100%';
          await refreshAppleStorageBar();
          if (typeof refreshCachedTrackIds === 'function') refreshCachedTrackIds();
        } catch (_) {
          showToast('Failed to clear cache', 'error');
        } finally {
          setTimeout(() => {
            if (progBox) progBox.classList.add('hidden');
            if (progFill) progFill.style.width = '0%';
            btnClear.disabled = false;
          }, 320);
        }
      });
    }

    refreshAppleStorageBar();
    ensureOfflineStorageResolved();
  }

  async function ensureOfflineStorageResolved() {
    const sizeEl = document.getElementById('offline-library-size');
    if (!sizeEl) return;
    try {
      if (state.serverPort) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 3500);
        const res = await fetch(`http://127.0.0.1:${state.serverPort}/api/offline-library`, { signal: ctrl.signal }).finally(() => clearTimeout(timer));
        if (res && res.ok) {
          const data = await res.json();
          const tracks = Array.isArray(data?.tracks) ? data.tracks : (Array.isArray(data) ? data : []);
          const count = tracks.length;
          let bytes = Number(data?.totalBytes || data?.size || 0);
          if (!bytes && tracks.length > 0) {
            bytes = tracks.reduce((acc, t) => acc + (Number(t?.size || t?.fileSize || 0) || 0), 0);
          }
          if (!bytes && window.electronAPI && typeof window.electronAPI.getCacheSize === 'function') {
            const cs = await window.electronAPI.getCacheSize().catch(() => null);
            if (cs && cs.tracks) bytes = Number(cs.tracks) || 0;
          }
          const trkWord = count === 1 ? (typeof t === 'function' ? t('track') : 'track') : (typeof t === 'function' ? t('tracks') : 'tracks');
          sizeEl.textContent = `${count} ${trkWord} (${formatStorageBytes(bytes)})`;
          return;
        }
      }
      if (window.electronAPI && typeof window.electronAPI.getCacheSize === 'function') {
        const cs = await window.electronAPI.getCacheSize().catch(() => null);
        const bytes = Number(cs?.tracks || cs?.audio || 0);
        const localCnt = Array.isArray(state.localTracks) ? state.localTracks.length : 0;
        const trkWord = localCnt === 1 ? 'track' : 'tracks';
        sizeEl.textContent = `${localCnt} ${trkWord} (${formatStorageBytes(bytes)})`;
        return;
      }
    } catch (_) {}
    sizeEl.textContent = `0 tracks (0 B)`;
  }
  window.ensureOfflineStorageResolved = ensureOfflineStorageResolved;

  setTimeout(() => {
    initAppleStorageBarUI();
    ensureOfflineStorageResolved();
    updateMusicFolderUI();
    updateDownloadFolderUI();
  }, 150);

  async function updateMusicFolderUI() {
    const elPath = document.getElementById('music-folder-path');
    if (!elPath) return;
    try {
      if (window.electronAPI && window.electronAPI.getDataDir) {
        const info = await window.electronAPI.getDataDir();
        if (info && info.dir) {
          elPath.textContent = info.isCustom ? info.dir : `${info.dir} (default)`;
          return;
        }
      }
    } catch (e) {
      console.warn('getDataDir failed', e);
    }
    elPath.textContent = 'Unavailable';
  }

  var btnChangeMusicFolder = document.getElementById('btn-change-music-folder');
  if (btnChangeMusicFolder) {
    btnChangeMusicFolder.addEventListener('click', async () => {
      if (!window.electronAPI || !window.electronAPI.pickDataDir) return;
      if (btnChangeMusicFolder.disabled) return;
      let info = null;
      try { info = await window.electronAPI.getDataDir(); } catch (e) {}
      const dir = await window.electronAPI.pickDataDir();
      if (!dir) return;
      if (info && info.dir && dir === info.dir) {
        showToast('This is already the music folder');
        return;
      }
      const move = window.confirm(
        'Move your existing music to the new folder?\n\n' +
        'OK: move all downloaded and imported files, then restart Riff.\n' +
        'Cancel: switch to the new folder without moving (files stay in the old one).'
      );
      btnChangeMusicFolder.disabled = true;
      const originalLabel = btnChangeMusicFolder.textContent;
      btnChangeMusicFolder.textContent = move ? 'Moving...' : 'Switching...';
      showToast(move ? 'Moving your music, this may take a while...' : 'Switching music folder...');
      let res = null;
      try {
        res = await window.electronAPI.setDataDir(dir, move);
      } catch (e) {
        res = { ok: false, error: e.message };
      }
      if (!res || !res.ok) {
        showToast((res && res.error) || 'Could not change the music folder', 'error');
        btnChangeMusicFolder.disabled = false;
        btnChangeMusicFolder.textContent = originalLabel;
        return;
      }
      btnChangeMusicFolder.textContent = 'Restarting...';
      showToast('Restarting Riff...');
      setTimeout(() => { if (window.electronAPI.restartApp) window.electronAPI.restartApp(); }, 400);
    });
  }

  async function updateDownloadFolderUI() {
    const elPath = document.getElementById('download-folder-path');
    const btnReset = document.getElementById('btn-reset-download-folder');
    if (elPath) {
      try {
        if (window.electronAPI && window.electronAPI.getDownloadDir) {
          const info = await window.electronAPI.getDownloadDir();
          if (info && info.dir) {
            elPath.textContent = info.isCustom ? info.dir : `${info.dir} (default)`;
            if (btnReset) btnReset.classList.toggle('hidden', !info.isCustom);
            return;
          }
        }
      } catch (e) {
        console.warn('getDownloadDir failed', e);
      }
      elPath.textContent = 'Unavailable';
    }
    if (btnReset) btnReset.classList.add('hidden');
  }

  var btnChangeDownloadFolder = document.getElementById('btn-change-download-folder');
  if (btnChangeDownloadFolder) {
    btnChangeDownloadFolder.addEventListener('click', async () => {
      if (!window.electronAPI || !window.electronAPI.pickDownloadDir) return;
      if (btnChangeDownloadFolder.disabled) return;
      let info = null;
      try { info = await window.electronAPI.getDownloadDir(); } catch (e) {}
      const dir = await window.electronAPI.pickDownloadDir();
      if (!dir) return;
      if (info && info.dir && dir === info.dir) {
        showToast('This is already the download folder');
        return;
      }
      btnChangeDownloadFolder.disabled = true;
      let res = null;
      try {
        res = await window.electronAPI.setDownloadDir(dir);
      } catch (e) {
        res = { ok: false, error: e.message };
      }
      btnChangeDownloadFolder.disabled = false;
      if (!res || !res.ok) {
        showToast((res && res.error) || 'Could not change the download folder', 'error');
        return;
      }
      updateDownloadFolderUI();
      updateDownloadCaptionPath();
    });
  }

  var btnResetDownloadFolder = document.getElementById('btn-reset-download-folder');
  if (btnResetDownloadFolder) {
    btnResetDownloadFolder.addEventListener('click', async () => {
      if (!window.electronAPI || !window.electronAPI.resetDownloadDir) return;
      if (btnResetDownloadFolder.disabled) return;
      btnResetDownloadFolder.disabled = true;
      let res = null;
      try {
        res = await window.electronAPI.resetDownloadDir();
      } catch (e) {
        res = { ok: false, error: e.message };
      }
      btnResetDownloadFolder.disabled = false;
      if (!res || !res.ok) {
        showToast((res && res.error) || 'Could not reset the download folder', 'error');
        return;
      }
      updateDownloadFolderUI();
    });
  }

  var btnDeleteOfflineTrack = document.getElementById('btn-delete-offline-track');
  if (btnDeleteOfflineTrack) {
    btnDeleteOfflineTrack.addEventListener('click', async () => {
      if (!trackToDownload || !trackToDownload.id) return;
      try {
        await fetch(`http://127.0.0.1:${state.serverPort}/api/offline-delete?id=${encodeURIComponent(trackToDownload.id)}`, { method: 'POST' });
        updateOfflineStorageUI();
        if (el.downloadModal) closeModal(el.downloadModal);
      } catch (e) {
        showToast('Failed to delete offline track');
      }
    });
  }

  var btnClearOffline = document.getElementById('btn-clear-offline');
  var clearOfflineModal = document.getElementById('clear-offline-modal');
  var btnCancelClearOffline = document.getElementById('btn-cancel-clear-offline');
  var btnConfirmClearOffline = document.getElementById('btn-confirm-clear-offline');

  if (btnClearOffline && clearOfflineModal) {
    btnClearOffline.addEventListener('click', () => {
      openModal(clearOfflineModal);
    });
  }
  if (btnCancelClearOffline && clearOfflineModal) {
    btnCancelClearOffline.addEventListener('click', () => {
      closeModal(clearOfflineModal);
    });
  }
  if (btnConfirmClearOffline && clearOfflineModal) {
    btnConfirmClearOffline.addEventListener('click', async () => {
      try {
        await fetch(`http://127.0.0.1:${state.serverPort}/api/clear-offline-library`, { method: 'POST' });
        updateOfflineStorageUI();
      } catch (e) {
        showToast('Failed to clear offline library');
      }
      closeModal(clearOfflineModal);
    });
  }

  var toolsPollInterval = null;
  var toolsWavyYt = null;
  var toolsWavyFf = null;

  var STATUS_ICONS = {
    pending: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="color: var(--md-sys-color-outline);"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
    downloading: '<span class="riff-dots-loader sm" aria-hidden="true"><i></i><i></i><i></i></span>',
    done: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="color: #4cd964;"><polyline points="20 6 9 17 4 12"/></svg>',
    error: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="color: var(--md-sys-color-error, #ff5449);"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>'
  };

  function updateToolsUI(status) {
    if (!status) return;

    const isYtDlp = Boolean(status.ytdlp !== undefined ? status.ytdlp : status.ytDlp);
    const isFfmpeg = Boolean(status.ffmpeg || status.ffmpegOptional);
    const isReady = isYtDlp && isFfmpeg;
    state.toolsReady = isReady;

    const prog = status.progress || {};
    const errorMsg = status.error || prog.error || '';
    const isError = Boolean(errorMsg || prog.status === 'error');
    const pct = typeof status.percent === 'number' ? status.percent : (typeof prog.percent === 'number' ? prog.percent : 0);
    const step = status.step || (prog.tool ? `downloading ${prog.tool}` : '');

    let activeTool = null;
    if (step.includes('yt-dlp') || prog.tool === 'yt-dlp') activeTool = 'yt-dlp';
    else if (step.includes('ffmpeg') || prog.tool === 'ffmpeg') activeTool = 'ffmpeg';
    else if (!isYtDlp) activeTool = 'yt-dlp';
    else if (!isFfmpeg) activeTool = 'ffmpeg';

    let ytdlpStatus = 'pending';
    let ffmpegStatus = 'pending';

    if (isReady) {
      ytdlpStatus = 'done';
      ffmpegStatus = 'done';
    } else if (isError) {
      if (activeTool === 'yt-dlp') {
        ytdlpStatus = 'error';
        ffmpegStatus = isFfmpeg ? 'done' : 'pending';
      } else {
        ytdlpStatus = isYtDlp ? 'done' : 'pending';
        ffmpegStatus = 'error';
      }
    } else if (activeTool === 'yt-dlp') {
      ytdlpStatus = 'downloading';
      ffmpegStatus = isFfmpeg ? 'done' : 'pending';
    } else if (activeTool === 'ffmpeg') {
      ytdlpStatus = 'done';
      ffmpegStatus = 'downloading';
    } else {
      ytdlpStatus = isYtDlp ? 'done' : 'pending';
      ffmpegStatus = isFfmpeg ? 'done' : 'pending';
    }

    const iconYt = document.getElementById('tools-icon-ytdlp');
    const iconFf = document.getElementById('tools-icon-ffmpeg');
    if (iconYt) iconYt.innerHTML = STATUS_ICONS[ytdlpStatus] || STATUS_ICONS.pending;
    if (iconFf) iconFf.innerHTML = STATUS_ICONS[ffmpegStatus] || STATUS_ICONS.pending;

    const pctYt = document.getElementById('tools-pct-ytdlp');
    const pctFf = document.getElementById('tools-pct-ffmpeg');
    if (pctYt) {
      pctYt.textContent = ytdlpStatus === 'downloading' ? `${pct}%` : (ytdlpStatus === 'done' ? 'Ready' : (ytdlpStatus === 'error' ? 'Failed' : ''));
    }
    if (pctFf) {
      pctFf.textContent = ffmpegStatus === 'downloading' ? `${pct}%` : (ffmpegStatus === 'done' ? 'Ready' : (ffmpegStatus === 'error' ? 'Failed' : ''));
    }

    const wrapYt = document.getElementById('tools-wavy-ytdlp');
    const wrapFf = document.getElementById('tools-wavy-ffmpeg');
    if (activeTool === 'yt-dlp' && ytdlpStatus === 'downloading') {
      if (wrapYt) {
        wrapYt.style.display = 'block';
        wrapYt.style.setProperty('--tools-progress', pct.toString());
        if (!toolsWavyYt && typeof createWavyProgress === 'function') toolsWavyYt = createWavyProgress(wrapYt);
        if (toolsWavyYt) toolsWavyYt.set(pct);
      }
      if (wrapFf) wrapFf.style.display = 'none';
    } else if (activeTool === 'ffmpeg' && ffmpegStatus === 'downloading') {
      if (wrapYt) wrapYt.style.display = 'none';
      if (wrapFf) {
        wrapFf.style.display = 'block';
        wrapFf.style.setProperty('--tools-progress', pct.toString());
        if (!toolsWavyFf && typeof createWavyProgress === 'function') toolsWavyFf = createWavyProgress(wrapFf);
        if (toolsWavyFf) toolsWavyFf.set(pct);
      }
    } else {
      if (wrapYt) wrapYt.style.display = 'none';
      if (wrapFf) wrapFf.style.display = 'none';
    }

    const errEl = document.getElementById('tools-error-msg');
    const btnDownload = document.getElementById('btn-confirm-install-tools');
    const btnRetry = document.getElementById('btn-retry-tools');
    const btnDismiss = document.getElementById('btn-dismiss-tools-modal');
    const btnClose = document.getElementById('btn-close-tools-modal');

    if (btnClose) btnClose.style.display = 'none';
    if (btnDismiss) btnDismiss.style.display = 'none';
    if (btnDownload) btnDownload.style.display = 'none';

    if (isError) {
      if (errEl) {
        errEl.textContent = errorMsg || 'Installation failed';
        errEl.style.display = 'block';
      }
      if (btnRetry) {
        btnRetry.className = 'btn-pill-primary';
        btnRetry.textContent = 'Retry download';
        btnRetry.style.display = 'inline-flex';
      }
    } else {
      if (errEl) errEl.style.display = 'none';
      if (btnRetry) btnRetry.style.display = 'none';
    }

    const statusText = document.getElementById('tools-status-text');
    const btnInstall = document.getElementById('btn-install-tools');
    if (statusText) {
      if (isReady) {
        statusText.textContent = 'Installed';
        if (btnInstall) {
          btnInstall.classList.add('hidden');
          btnInstall.disabled = false;
        }
      } else if (isError) {
        statusText.textContent = 'Download failed';
        if (btnInstall) {
          btnInstall.classList.remove('hidden');
          btnInstall.disabled = false;
        }
      } else {
        const stepDesc = step || `downloading ${activeTool || 'tools'}`;
        statusText.textContent = `${stepDesc} ${pct}%`;
        if (btnInstall) {
          btnInstall.classList.remove('hidden');
          btnInstall.disabled = true;
        }
      }
    }

    if (isReady) {
      const modal = document.getElementById('tools-install-modal');
      if (modal) closeModal(modal);
    }
  }

  function pollToolsStatus() {
    if (toolsPollInterval) return;
    const isMobileEnv = !window.electronAPI || Boolean(window.Capacitor) || window.innerWidth <= 768;
    if (isMobileEnv) {
      state.toolsReady = true;
      return;
    }
    toolsPollInterval = setInterval(async () => {
      if (!state.serverPort) return;
      try {
        const res = await fetch(`http://127.0.0.1:${state.serverPort}/api/tools/status`);
        if (res.status === 403 || !res.ok) {
          clearInterval(toolsPollInterval);
          toolsPollInterval = null;
          state.toolsReady = true;
          const modal = document.getElementById('tools-install-modal');
          if (modal) closeModal(modal);
          return;
        }
        const status = await res.json();
        updateToolsUI(status);
        const isReady = Boolean(status.ytdlp !== undefined ? status.ytdlp : status.ytDlp) && Boolean(status.ffmpeg || status.ffmpegOptional);
        const isError = Boolean(status.error || (status.progress && status.progress.status === 'error'));
        if (isReady) {
          clearInterval(toolsPollInterval);
          toolsPollInterval = null;
          state.toolsReady = true;
          const modal = document.getElementById('tools-install-modal');
          if (modal) closeModal(modal);
        } else if (isError) {
          clearInterval(toolsPollInterval);
          toolsPollInterval = null;
        }
      } catch (e) {}
    }, 500);
  }

  function startToolsInstall() {
    const isMobileEnv = !window.electronAPI || Boolean(window.Capacitor) || window.innerWidth <= 768;
    if (isMobileEnv) {
      state.toolsReady = true;
      const modal = document.getElementById('tools-install-modal');
      if (modal) closeModal(modal);
      return;
    }

    const btnInstall = document.getElementById('btn-install-tools');
    if (btnInstall) btnInstall.disabled = true;

    const modal = document.getElementById('tools-install-modal');
    if (modal) openModal(modal);

    const btnClose = document.getElementById('btn-close-tools-modal');
    const btnDismiss = document.getElementById('btn-dismiss-tools-modal');
    const btnDownload = document.getElementById('btn-confirm-install-tools');
    const btnRetry = document.getElementById('btn-retry-tools');
    const errEl = document.getElementById('tools-error-msg');

    if (btnClose) btnClose.style.display = 'none';
    if (btnDismiss) btnDismiss.style.display = 'none';
    if (btnDownload) btnDownload.style.display = 'none';
    if (btnRetry) btnRetry.style.display = 'none';
    if (errEl) errEl.style.display = 'none';

    if (state.serverPort) {
      fetch(`http://127.0.0.1:${state.serverPort}/api/tools/install`, { method: 'POST' }).catch(() => {
        fetch(`http://127.0.0.1:${state.serverPort}/api/tools-install`, { method: 'POST' }).catch(() => {});
      });
    }
    pollToolsStatus();
  }

  async function checkToolsStatus(promptUser = false) {
    if (!state.serverPort) return;
    const isMobileEnv = !window.electronAPI || Boolean(window.Capacitor) || window.innerWidth <= 768;
    if (isMobileEnv) {
      state.toolsReady = true;
      const modal = document.getElementById('tools-install-modal');
      if (modal) closeModal(modal);
      return;
    }
    try {
      const res = await fetch(`http://127.0.0.1:${state.serverPort}/api/tools/status`);
      if (res.status === 403 || !res.ok) {
        state.toolsReady = true;
        const modal = document.getElementById('tools-install-modal');
        if (modal) closeModal(modal);
        return;
      }
      const status = await res.json();
      updateToolsUI(status);

      const isYtDlp = Boolean(status.ytdlp !== undefined ? status.ytdlp : status.ytDlp);
      const isFfmpeg = Boolean(status.ffmpeg || status.ffmpegOptional);
      if (!isYtDlp || !isFfmpeg) {
        state.toolsReady = false;
        const modal = document.getElementById('tools-install-modal');
        if (modal) openModal(modal);
        startToolsInstall();
      } else {
        state.toolsReady = true;
        const modal = document.getElementById('tools-install-modal');
        if (modal && !modal.classList.contains('hidden')) {
          closeModal(modal);
        }
      }
    } catch (e) {
      if (isMobileEnv || !window.electronAPI) {
        state.toolsReady = true;
        const modal = document.getElementById('tools-install-modal');
        if (modal) closeModal(modal);
      }
    }
  }

  var btnInstallTools = document.getElementById('btn-install-tools');
  if (btnInstallTools) {
    btnInstallTools.addEventListener('click', () => {
      startToolsInstall();
    });
  }

  var toolsModal = document.getElementById('tools-install-modal');
  var btnConfirmInstallTools = document.getElementById('btn-confirm-install-tools');
  var btnDismissToolsModal = document.getElementById('btn-dismiss-tools-modal');
  var btnCloseToolsModal = document.getElementById('btn-close-tools-modal');
  var btnRetryTools = document.getElementById('btn-retry-tools');

  if (btnConfirmInstallTools) {
    btnConfirmInstallTools.addEventListener('click', () => {
      startToolsInstall();
    });
  }

  if (btnRetryTools) {
    btnRetryTools.addEventListener('click', () => {
      startToolsInstall();
    });
  }

  if (btnDismissToolsModal && toolsModal) {
    btnDismissToolsModal.addEventListener('click', () => {
      if (!state.toolsReady) return;
      closeModal(toolsModal);
    });
  }

  if (btnCloseToolsModal && toolsModal) {
    btnCloseToolsModal.addEventListener('click', () => {
      if (!state.toolsReady) return;
      closeModal(toolsModal);
    });
  }

  if (toolsModal) {
    toolsModal.addEventListener('click', (e) => {
      if (e.target === toolsModal) {
        if (!state.toolsReady) {
          e.stopPropagation();
          e.preventDefault();
        } else {
          closeModal(toolsModal);
        }
      }
    });
  }

  var btnCopyDiagnostics = document.getElementById('btn-copy-diagnostics');
  var btnOpenShortcuts = document.getElementById('btn-open-shortcuts');
  var shortcutsModal = document.getElementById('shortcuts-modal');
  var btnCloseShortcutsModal = document.getElementById('btn-close-shortcuts-modal');

  var shortcutRecordingTarget = null;
  var shortcutRecordingCleanup = null;

  function stopShortcutRecording() {
    if (shortcutRecordingCleanup) {
      try { shortcutRecordingCleanup(); } catch (_) {}
      shortcutRecordingCleanup = null;
    }
    if (shortcutRecordingTarget) {
      shortcutRecordingTarget.classList.remove('recording');
      shortcutRecordingTarget = null;
    }
  }

  function startShortcutRecording(actionKey, btnEl) {
    stopShortcutRecording();
    shortcutRecordingTarget = btnEl;
    btnEl.classList.add('recording');
    btnEl.textContent = 'Press key...';

    const onKey = (e) => {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      if (e.key === 'Escape' || e.code === 'Escape') {
        stopShortcutRecording();
        renderShortcutsModalBody();
        return;
      }

      if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) {
        return;
      }

      activeShortcuts[actionKey] = {
        code: e.code,
        ctrl: !!(e.ctrlKey || e.metaKey),
        shift: !!e.shiftKey,
        alt: !!e.altKey
      };
      saveCustomShortcuts();
      stopShortcutRecording();
      renderShortcutsModalBody();
    };

    shortcutRecordingCleanup = () => {
      window.removeEventListener('keydown', onKey, true);
    };
    window.addEventListener('keydown', onKey, true);
  }

  function renderShortcutsModalBody() {
    if (!shortcutsModal) return;
    const bodyContainer = shortcutsModal.querySelector('.dialog-card > div:nth-child(2)');
    if (!bodyContainer) return;

    let rowsHtml = '';
    for (const item of shortcutMetadata) {
      const binding = activeShortcuts[item.key] || defaultShortcuts[item.key];
      const badge = formatShortcutBadge(binding);
      rowsHtml += `
        <div class="shortcut-row">
          <span class="shortcut-label">${escapeHtml(item.label)}</span>
          <button type="button" class="shortcut-edit-btn" data-action="${item.key}" title="Click to change shortcut">
            ${escapeHtml(badge)}
          </button>
        </div>
      `;
    }

    rowsHtml += `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 10px; padding-top: 8px; border-top: 1px solid rgba(255, 255, 255, 0.08);">
        <span style="font-size: calc(11px * var(--font-scale, 1)); color: var(--md-sys-color-on-surface-variant); opacity: 0.85;">Click to rebind · Esc to cancel</span>
        <button type="button" class="btn-outline-pill" id="btn-reset-shortcuts" style="padding: 4px 12px; font-size: calc(11px * var(--font-scale, 1));">Reset to defaults</button>
      </div>
    `;

    bodyContainer.innerHTML = rowsHtml;

    bodyContainer.querySelectorAll('.shortcut-edit-btn').forEach(btn => {
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        startShortcutRecording(btn.dataset.action, btn);
      });
    });

    const btnReset = bodyContainer.querySelector('#btn-reset-shortcuts');
    if (btnReset) {
      btnReset.addEventListener('click', (ev) => {
        ev.stopPropagation();
        stopShortcutRecording();
        activeShortcuts = { ...defaultShortcuts };
        try { localStorage.removeItem('riff_keyboard_shortcuts'); } catch (_) {}
        renderShortcutsModalBody();
      });
    }
  }

  if (btnOpenShortcuts && shortcutsModal) {
    btnOpenShortcuts.addEventListener('click', () => {
      stopShortcutRecording();
      renderShortcutsModalBody();
      openModal(shortcutsModal);
    });
    shortcutsModal.addEventListener('click', (event) => {
      if (event.target === shortcutsModal) {
        stopShortcutRecording();
        closeModal(shortcutsModal);
      }
    });
  }
  if (btnCloseShortcutsModal && shortcutsModal) {
    btnCloseShortcutsModal.addEventListener('click', () => {
      stopShortcutRecording();
      closeModal(shortcutsModal);
    });
  }

  if (btnCopyDiagnostics) {
    btnCopyDiagnostics.addEventListener('click', async () => {
      if (window.electronAPI && typeof window.electronAPI.getDiagnostics === 'function') {
        navigator.clipboard.writeText(await window.electronAPI.getDiagnostics());
        showToast('Diagnostics copied. Paste it into your report', 'info');
      } else {
        const diag = [
          'App: Riff Mobile 0.1.2',
          `Platform: ${navigator.platform || 'unknown'}`,
          `User-Agent: ${navigator.userAgent || ''}`,
          `Viewport: ${window.innerWidth}x${window.innerHeight}`,
          `Online: ${navigator.onLine}`
        ].join('\n');
        try {
          await navigator.clipboard.writeText(diag);
          showToast('Diagnostics copied. Paste it into your report', 'info');
        } catch (_) {}
      }
    });
  }

  var btnOpenLogs = document.getElementById('btn-open-logs');
  if (btnOpenLogs) {
    btnOpenLogs.addEventListener('click', () => {
      if (window.electronAPI && typeof window.electronAPI.openLogsFolder === 'function') {
        window.electronAPI.openLogsFolder();
      }
    });
  }

  var trackArtCurrentTrack = null;

  function getSidebarOrder() {
    try {
      const raw = localStorage.getItem('riff_sidebar_order');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const valid = parsed.filter(id => DEFAULT_SIDEBAR_ORDER.includes(id));
          DEFAULT_SIDEBAR_ORDER.forEach(id => {
            if (!valid.includes(id)) valid.push(id);
          });
          return valid;
        }
      }
    } catch (_) {}
    return [...DEFAULT_SIDEBAR_ORDER];
  }

  function applySidebarOrder(order) {
    const currentOrder = order || getSidebarOrder();
    const nav = document.querySelector('#sidebar .sidebar-nav');
    const divider = nav ? nav.querySelector('.rail-divider') : null;
    if (!nav || !divider) return;
    currentOrder.forEach(viewId => {
      const btn = nav.querySelector(`.nav-item[data-view="${viewId}"]`);
      if (btn) {
        divider.parentNode.insertBefore(btn, divider);
      }
    });
    if (typeof updateNavIndicator === 'function') {
      requestAnimationFrame(() => updateNavIndicator(false));
    }
  }

  var DEFAULT_HOME_ORDER = ['sp-chart-sec', 'sp-community-sec', 'sp-made-sec', 'sp-trend-sec', 'sp-artists-sec'];

  var HOME_SECTION_DEFS = {
    'sp-made-sec': { name: 'For you', icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path fill="currentColor" d="M19.2021 2.4873C20.0211 2.27862 20.8163 2.2453 21.5234 2.71582L21.5322 2.72168C21.5733 2.74929 21.6132 2.77817 21.6514 2.80762C21.8555 2.96498 22.0193 3.14846 22.1514 3.35156C22.4154 3.75783 22.5524 4.24417 22.6299 4.76562C22.6447 4.86568 22.6586 4.9732 22.6699 5.08105C22.7504 5.84471 22.75 6.80345 22.75 7.94629V17.5C22.75 19.2949 21.2949 20.75 19.5 20.75C17.7051 20.75 16.25 19.2949 16.25 17.5C16.25 15.7051 17.7051 14.25 19.5 14.25C20.1443 14.25 20.7449 14.4374 21.25 14.7607V9.1084L12.75 12.5078V19.5C12.75 21.2949 11.2949 22.75 9.5 22.75C7.70507 22.75 6.25 21.2949 6.25 19.5C6.25 17.7051 7.70507 16.25 9.5 16.25C10.1443 16.25 10.7449 16.4374 11.25 16.7607V8.80859C11.25 8.19672 11.2496 7.67822 11.2959 7.25195C11.3452 6.79843 11.453 6.38079 11.7109 5.99316C11.9689 5.60562 12.3126 5.34552 12.7119 5.125C13.0872 4.91773 13.5655 4.71764 14.1299 4.48145L16.2236 3.60449C17.4278 3.10046 18.4101 2.68915 19.2021 2.4873Z"/><path fill="currentColor" d="M7 1.25C7.41421 1.25 7.75 1.58579 7.75 2C7.75 2.79785 8.07852 3.34048 8.51172 3.69824C8.96643 4.07376 9.54565 4.25 10 4.25C10.4142 4.25 10.75 4.58579 10.75 5C10.75 5.41421 10.4142 5.75 10 5.75C9.27961 5.75 8.44848 5.50942 7.75 5.00488V10.5C7.75 12.2949 6.29493 13.75 4.5 13.75C2.70507 13.75 1.25 12.2949 1.25 10.5C1.25 8.70507 2.70507 7.25 4.5 7.25C5.14429 7.25 5.74487 7.43736 6.25 7.76074V2C6.25 1.58579 6.58579 1.25 7 1.25Z"/></svg>' },
    'sp-chart-sec': { name: 'Top chart', icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path fill="currentColor" d="M10.0909 11.9629L19.3636 8.63087V14.1707C18.8126 13.8538 18.1574 13.67 17.4545 13.67C15.4964 13.67 13.9091 15.096 13.9091 16.855C13.9091 18.614 15.4964 20.04 17.4545 20.04C19.4126 20.04 21 18.614 21 16.855L21 7.49236C21 6.37238 21 5.4331 20.9123 4.68472C20.8999 4.57895 20.8852 4.4738 20.869 4.37569C20.7845 3.86441 20.6352 3.38745 20.347 2.98917C19.6621 2.36679 18.0233 1.93852 17.1298 2.14305C16.2657 2.34086 15.1944 2.74368 13.8808 3.23763L11.5963 4.09656C10.0494 4.72734 8.95707 5.57828 8.50501 6.81203C8.4545 7.22978 8.45452 7.7378 8.45455 8.33743V16.1307C7.90347 15.8138 7.24835 15.63 6.54545 15.63C4.58735 15.63 3 17.056 3 18.815C3 20.574 4.58735 22 6.54545 22C8.50355 22 10.0909 20.574 10.0909 18.815L10.0909 11.9629Z"/></svg>' },
    'sp-community-sec': { name: 'Community picks', icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path fill="currentColor" d="M8.50989 2.00001H15.49C17.1643 2.12352 18.0711 2.78958 18.4556 3.68678H5.54428C5.92879 2.78958 6.83555 2.12352 8.50989 2.00001Z"/><path fill="currentColor" d="M6.31052 4.72312C4.91989 4.72312 3.77963 5.56287 3.37629 6.74693C5.68865 6.35531 7.05399 6.35538 8.64002 6.35547H15.5321C17.1181 6.35538 18.4835 6.35531 20.7958 6.74693C20.3925 5.56287 19.2522 4.72312 17.8616 4.72312H6.31052Z"/><path fill="currentColor" fill-rule="evenodd" d="M15.3276 7.54204H8.67239C5.29758 7.54204 3.61017 7.54204 2.66232 8.52887C1.71447 9.5157 1.93748 11.0403 2.38351 14.0896L2.80648 16.9811C3.15626 19.3724 3.33115 20.568 4.22834 21.284C5.12553 22 6.4488 22 9.09534 22H14.9046C17.5512 22 18.8745 22 19.7717 21.284C20.6689 20.568 20.8437 19.3724 21.1935 16.9811L21.6165 14.0896C22.0625 11.0404 22.2855 9.51569 21.3377 8.52887C20.3898 7.54204 18.7024 7.54204 15.3276 7.54204Z" clip-rule="evenodd"/></svg>' },
    'sp-trend-sec': { name: 'Trending now', icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path fill="currentColor" d="M12.8324 21.8013C15.9583 21.1747 20 18.926 20 13.1112C20 7.8196 16.1267 4.29593 13.3415 2.67685C12.7235 2.31757 12 2.79006 12 3.50492V5.3334C12 6.77526 11.3938 9.40711 9.70932 10.5018C8.84932 11.0607 7.92052 10.2242 7.816 9.20388L7.73017 8.36604C7.6304 7.39203 6.63841 6.80075 5.85996 7.3946C4.46147 8.46144 3 10.3296 3 13.1112C3 20.2223 8.28889 22.0001 10.9333 22.0001C11.0871 22.0001 11.2488 21.9955 11.4171 21.9858C10.1113 21.8742 8 21.064 8 18.4442C8 16.3949 9.49507 15.0085 10.631 14.3346C10.9365 14.1533 11.2941 14.3887 11.2941 14.7439V15.3331C11.2941 15.784 11.4685 16.4889 11.8836 16.9714C12.3534 17.5174 13.0429 16.9454 13.0985 16.2273C13.1161 16.0008 13.3439 15.8564 13.5401 15.9711C14.1814 16.3459 15 17.1465 15 18.4442C15 20.4922 13.871 21.4343 12.8324 21.8013Z"/></svg>' },
    'sp-artists-sec': { name: 'Favorite artists', icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12ZM15 9C15 10.6569 13.6569 12 12 12C10.3431 12 9 10.6569 9 9C9 7.34315 10.3431 6 12 6C13.6569 6 15 7.34315 15 9ZM12 20.5C13.784 20.5 15.4397 19.9504 16.8069 19.0112C17.4108 18.5964 17.6688 17.8062 17.3178 17.1632C16.59 15.8303 15.0902 15 11.9999 15C8.90969 15 7.40997 15.8302 6.68214 17.1632C6.33105 17.8062 6.5891 18.5963 7.19296 19.0111C8.56018 19.9503 10.2159 20.5 12 20.5Z" clip-rule="evenodd"/></svg>' }
  };

  function getHomeSectionsOrder() {
    try {
      const raw = localStorage.getItem('riff_home_order');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const valid = parsed.filter(id => DEFAULT_HOME_ORDER.includes(id));
          DEFAULT_HOME_ORDER.forEach(id => {
            if (!valid.includes(id)) valid.push(id);
          });
          return valid;
        }
      }
    } catch (_) {}
    return [...DEFAULT_HOME_ORDER];
  }

  var homeShuffledOrder = null;

  function isHomeShuffleEnabled() {
    try {
      return localStorage.getItem('riff_shuffle_home_sections') === '1';
    } catch (_) {
      return false;
    }
  }

  function shuffleHomeSections(forceNew = false) {
    const container = document.getElementById('sp-home');
    if (!container || !isHomeShuffleEnabled()) return;
    const pinnedId = 'sp-quick-sec';
    const knownIds = [
      'sp-made-sec',
      'sp-community-sec',
      'sp-something-new-sec',
      'sp-similar-artists-sec',
      'sp-trend-sec',
      'sp-chart-sec',
      'sp-artists-sec'
    ];
    Array.from(container.children).forEach(ch => {
      if (ch && ch.id && ch.classList && ch.classList.contains('sp-section') && ch.id !== pinnedId && !knownIds.includes(ch.id)) {
        knownIds.push(ch.id);
      }
    });
    if (forceNew || !Array.isArray(homeShuffledOrder) || homeShuffledOrder.length === 0) {
      const arr = knownIds.slice();
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
      }
      homeShuffledOrder = arr;
    } else {
      knownIds.forEach(id => {
        if (!homeShuffledOrder.includes(id)) homeShuffledOrder.push(id);
      });
    }
    const desired = [];
    const promoEl = document.getElementById('spotify-promo');
    if (promoEl && promoEl.parentNode === container) desired.push(promoEl);
    const pinnedEl = document.getElementById(pinnedId);
    if (pinnedEl && pinnedEl.parentNode === container) desired.push(pinnedEl);
    homeShuffledOrder.forEach(id => {
      const sec = document.getElementById(id);
      if (sec && sec.parentNode === container) desired.push(sec);
    });
    let needsMove = false;
    const currentKids = Array.from(container.children);
    for (let i = 0; i < desired.length; i++) {
      if (currentKids[i] !== desired[i]) {
        needsMove = true;
        break;
      }
    }
    if (!needsMove) return;
    desired.forEach(node => container.appendChild(node));
  }

  function applyHomeSectionsOrder(order) {
    const container = document.getElementById('sp-home');
    if (!container) return;
    if (isHomeShuffleEnabled()) {
      shuffleHomeSections(false);
      return;
    }
    const currentOrder = order || getHomeSectionsOrder();
    currentOrder.forEach(secId => {
      const secEl = document.getElementById(secId);
      if (secEl && secEl.parentNode === container) {
        container.appendChild(secEl);
      }
    });
    const chartSec = document.getElementById('sp-chart-sec');
    const commSec = document.getElementById('sp-community-sec');
    const madeSec = document.getElementById('sp-made-sec');
    const newSec = document.getElementById('sp-something-new-sec');
    const simSec = document.getElementById('sp-similar-artists-sec');
    const firstSec = container.querySelector('.sp-section');
    if (chartSec && chartSec.parentNode === container && firstSec && firstSec !== chartSec) {
      container.insertBefore(chartSec, firstSec);
    }
    if (commSec && chartSec && chartSec.parentNode === container) {
      container.insertBefore(commSec, chartSec.nextSibling);
    }
    if (newSec && madeSec && madeSec.parentNode === container) {
      container.insertBefore(newSec, madeSec.nextSibling);
    }
    if (simSec && newSec && newSec.parentNode === container) {
      container.insertBefore(simSec, newSec.nextSibling);
    } else if (simSec && madeSec && madeSec.parentNode === container) {
      container.insertBefore(simSec, madeSec.nextSibling);
    }
  }
  window.shuffleHomeSections = shuffleHomeSections;
  window.applyHomeSectionsOrder = applyHomeSectionsOrder;

  function makeCustomizerList(container, getOrderFn, saveKey, defsMap, applyFn) {
    if (!container) return () => {};
    const render = () => {
      const currentOrder = getOrderFn();
      container.innerHTML = '';
      currentOrder.forEach((id, index) => {
        const def = defsMap[id] || { name: id, icon: '' };
        const row = document.createElement('div');
        row.className = 'customizer-drag-row';
        row.setAttribute('draggable', 'true');
        row.setAttribute('data-id', id);
        row.innerHTML = `
          <span class="drag-handle" title="Drag to reorder">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="9" cy="5" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="9" cy="19" r="1.5"/><circle cx="15" cy="5" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="15" cy="19" r="1.5"/></svg>
          </span>
          <span class="customizer-icon">${def.icon}</span>
          <span style="flex:1; font-weight:500;">${escapeHtml(def.name)}</span>
          <div style="display:flex; gap:4px;">
            <button type="button" class="btn-icon-pill btn-move-up" style="width:24px;height:24px;padding:0;min-width:24px;" title="Move up" ${index === 0 ? 'disabled' : ''}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="18 15 12 9 6 15"/></svg>
            </button>
            <button type="button" class="btn-icon-pill btn-move-down" style="width:24px;height:24px;padding:0;min-width:24px;" title="Move down" ${index === currentOrder.length - 1 ? 'disabled' : ''}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
            </button>
          </div>
        `;

        const btnUp = row.querySelector('.btn-move-up');
        if (btnUp) {
          btnUp.addEventListener('click', (e) => {
            e.stopPropagation();
            const prev = row.previousElementSibling;
            if (prev) {
              container.insertBefore(row, prev);
              saveAndApply();
            }
          });
        }

        const btnDown = row.querySelector('.btn-move-down');
        if (btnDown) {
          btnDown.addEventListener('click', (e) => {
            e.stopPropagation();
            const next = row.nextElementSibling;
            if (next) {
              container.insertBefore(next, row);
              saveAndApply();
            }
          });
        }

        row.addEventListener('dragstart', (e) => {
          row.classList.add('dragging');
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', id);
        });

        row.addEventListener('dragend', () => {
          row.classList.remove('dragging');
          container.querySelectorAll('.customizer-drag-row').forEach(r => r.classList.remove('drag-over'));
          saveAndApply();
        });

        row.addEventListener('dragover', (e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          const dragging = container.querySelector('.customizer-drag-row.dragging');
          if (dragging && dragging !== row) {
            const rect = row.getBoundingClientRect();
            const midY = rect.top + rect.height / 2;
            if (e.clientY < midY) {
              container.insertBefore(dragging, row);
            } else {
              container.insertBefore(dragging, row.nextElementSibling);
            }
          }
        });

        container.appendChild(row);
      });
    };

    function saveAndApply() {
      const newOrder = Array.from(container.children).map(c => c.getAttribute('data-id')).filter(Boolean);
      localStorage.setItem(saveKey, JSON.stringify(newOrder));
      applyFn(newOrder);
      render();
    }

    render();
    return render;
  }

  function initSidebarOrderCustomizer() {
    const sidebarContainer = document.getElementById('settings-sidebar-replica');
    const homeContainer = document.getElementById('settings-home-order-list');
    const resetBtn = document.getElementById('btn-reset-sidebar-order');

    let renderSidebar, renderHome;
    if (sidebarContainer) {
      renderSidebar = makeCustomizerList(
        sidebarContainer,
        getSidebarOrder,
        'riff_sidebar_order',
        SIDEBAR_ITEM_DEFS,
        applySidebarOrder
      );
    }
    if (homeContainer) {
      renderHome = makeCustomizerList(
        homeContainer,
        getHomeSectionsOrder,
        'riff_home_order',
        HOME_SECTION_DEFS,
        applyHomeSectionsOrder
      );
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        localStorage.removeItem('riff_sidebar_order');
        localStorage.removeItem('riff_home_order');
        applySidebarOrder(DEFAULT_SIDEBAR_ORDER);
        applyHomeSectionsOrder(DEFAULT_HOME_ORDER);
        if (renderSidebar) renderSidebar();
        if (renderHome) renderHome();
      });
    }
  }

  var currentSearchFilter = 'all';

  function applySearchFilter(filter) {
    if (filter) currentSearchFilter = filter;
    const chips = document.querySelectorAll('#search-filter-chips .search-chip[data-filter]');
    chips.forEach(chip => {
      chip.classList.toggle('active', chip.getAttribute('data-filter') === currentSearchFilter);
    });

    const spotifyTop = document.getElementById('search-spotify-top');
    const artistCol = document.getElementById('search-top-result-col');
    const songsCol = document.getElementById('search-top-songs-col');
    const artistContainer = document.getElementById('search-artist-card-container');
    const albumsContainer = document.getElementById('search-albums-container');
    const playlistsContainer = document.getElementById('search-playlists-container');
    const tracksList = document.getElementById('search-tracks-list');

    const showArtist = (currentSearchFilter === 'all' || currentSearchFilter === 'artists');
    const showAlbums = (currentSearchFilter === 'all' || currentSearchFilter === 'albums');
    const showPlaylists = (currentSearchFilter === 'all' || currentSearchFilter === 'playlists');
    const showSongs = (currentSearchFilter === 'all' || currentSearchFilter === 'songs');

    if (spotifyTop) {
      if (currentSearchFilter === 'all') {
        spotifyTop.style.display = '';
        if (artistCol) artistCol.style.display = '';
        if (songsCol) songsCol.style.display = '';
      } else if (currentSearchFilter === 'songs') {
        spotifyTop.style.display = '';
        if (artistCol) artistCol.style.display = 'none';
        if (songsCol) songsCol.style.display = '';
      } else if (currentSearchFilter === 'artists') {
        spotifyTop.style.display = '';
        if (artistCol) artistCol.style.display = '';
        if (songsCol) songsCol.style.display = 'none';
      } else {
        spotifyTop.style.display = 'none';
      }
    }
    if (artistContainer) {
      artistContainer.style.display = showArtist ? '' : 'none';
    }
    if (albumsContainer) {
      albumsContainer.style.display = showAlbums ? '' : 'none';
    }
    if (playlistsContainer) {
      playlistsContainer.style.display = showPlaylists ? '' : 'none';
    }
    if (tracksList) {
      tracksList.style.display = showSongs ? '' : 'none';
    }
  }

  function initSpotifyPromo() {
    const card = document.getElementById('spotify-promo');
    const btnImport = document.getElementById('btn-spotify-promo-import');
    const btnClose = document.getElementById('btn-spotify-promo-close');
    if (!card || !btnImport || !btnClose) return;
    const isDismissed = localStorage.getItem('riff_spotify_promo_dismissed') === '1' || (Array.isArray(state.playlists) && state.playlists.length > 0);
    const dismissForever = () => {
      card.hidden = true;
      card.classList.add('hidden');
      localStorage.setItem('riff_spotify_promo_dismissed', '1');
      try {
        if (window.electronAPI?.storageSaveSync && window.__RIFF_STORAGE_MAP__) {
          window.__RIFF_STORAGE_MAP__['riff_spotify_promo_dismissed'] = '1';
          window.electronAPI.storageSaveSync(window.__RIFF_STORAGE_MAP__);
        }
      } catch (_) {}
    };
    if (isDismissed) {
      dismissForever();
      return;
    }
    card.hidden = false;
    card.classList.remove('hidden');
    const syncOrbitPaused = () => {
      const stage = card.querySelector('.riff-orbit-stage');
      if (stage) stage.classList.toggle('orbit-paused', document.hidden);
    };
    document.addEventListener('visibilitychange', syncOrbitPaused);
    if (window.electronAPI && window.electronAPI.onWindowVisibility) {
      window.electronAPI.onWindowVisibility(visible => {
        const stage = card.querySelector('.riff-orbit-stage');
        if (stage) stage.classList.toggle('orbit-paused', !visible || document.hidden);
      });
    }
    btnImport.addEventListener('click', () => {
      dismissForever();
      localStorage.setItem('riff_settings_cat', 'integrations');
      switchView('settings');
      if (typeof showSettingsCategory === 'function') showSettingsCategory('integrations');
    });
    btnClose.addEventListener('click', dismissForever);
  }

  function getActiveSearchPlatform() {
    try {
      const saved = localStorage.getItem('riff_search_platform') || 'all';
      return ['all', 'soundcloud', 'youtube', 'ytmusic'].includes(saved) ? saved : 'all';
    } catch (_) {
      return 'all';
    }
  }

  function getSearchApiPlatform() {
    const plat = getActiveSearchPlatform();
    return plat === 'all' ? 'rifflibrary' : plat;
  }

  function getSearchPlatformDefs() {
    return [
      {
        key: 'all',
        label: 'Riff Library',
        iconHtml: '<span class="search-plat-icon search-plat-icon-riff" aria-hidden="true"></span>'
      },
      {
        key: 'soundcloud',
        label: 'SoundCloud',
        iconHtml: '<svg class="search-plat-svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M1.2 13c.33 0 .6.27.6.6v3.3a.6.6 0 0 1-1.2 0v-3.3c0-.33.27-.6.6-.6zm2.2-1.6c.33 0 .6.27.6.6v4.9a.6.6 0 0 1-1.2 0V12c0-.33.27-.6.6-.6zm2.2-2c.33 0 .6.27.6.6v6.9a.6.6 0 0 1-1.2 0V10c0-.33.27-.6.6-.6zm2.2.6c.33 0 .6.27.6.6v6.3a.6.6 0 0 1-1.2 0v-6.3c0-.33.27-.6.6-.6zm2.2-1.2c.33 0 .6.27.6.6v7.5a.6.6 0 0 1-1.2 0V9.4c0-.33.27-.6.6-.6zm2.2 8.7H20.5A3 3 0 1 0 19.3 11.75A4.51 4.51 0 0 0 11.8 8.65V17.1a.4.4 0 0 0 .4.4z"/></svg>'
      },
      {
        key: 'youtube',
        label: 'YouTube',
        iconHtml: '<svg class="search-plat-svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>'
      },
      {
        key: 'ytmusic',
        label: 'YouTube Music',
        iconHtml: '<svg class="search-plat-svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 0C5.376 0 0 5.376 0 12s5.376 12 12 12 12-5.376 12-12S18.624 0 12 0zm0 19.104c-3.924 0-7.104-3.18-7.104-7.104S8.076 4.896 12 4.896s7.104 3.18 7.104 7.104-3.18 7.104-7.104 7.104zm0-13.332c-3.432 0-6.228 2.796-6.228 6.228S8.568 18.228 12 18.228s6.228-2.796 6.228-6.228S15.432 5.772 12 5.772zM9.684 15.54V8.46L15.816 12l-6.132 3.54z"/></svg>'
      }
    ];
  }

  function initSearchFilterChips() {
    const container = document.getElementById('search-filter-chips');
    if (!container) return;
    const chips = container.querySelectorAll('.search-chip[data-filter]');
    chips.forEach(chip => {
      chip.addEventListener('click', () => {
        const filter = chip.getAttribute('data-filter') || 'all';
        applySearchFilter(filter);
      });
    });

    if (!container.querySelector('.search-platform-chips')) {
      const platGroup = document.createElement('div');
      platGroup.className = 'search-platform-chips';
      const activePlat = getActiveSearchPlatform();
      getSearchPlatformDefs().forEach((p) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'search-platform-chip' + (activePlat === p.key ? ' active' : '');
        btn.setAttribute('data-platform', p.key);
        btn.innerHTML = p.iconHtml;
        const lbl = typeof t === 'function' ? t(p.label) : p.label;
        btn.title = lbl;
        btn.setAttribute('aria-label', lbl);
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          try { localStorage.setItem('riff_search_platform', p.key); } catch (_) {}
          platGroup.querySelectorAll('.search-platform-chip').forEach((b) => {
            b.classList.toggle('active', b.getAttribute('data-platform') === p.key);
          });
          if (state.searchQuery && state.searchQuery.trim()) {
            performSearch(state.searchQuery);
          }
        });
        platGroup.appendChild(btn);
      });
      container.appendChild(platGroup);
    }
  }

  function initMouseNavInterceptor() {
    const handleMouseNav = (e) => {
      if (e.button === 3) {
        e.preventDefault();
        e.stopPropagation();
        const target = (state.previousView && state.previousView !== state.currentView) ? state.previousView : 'discover';
        switchView(target);
      } else if (e.button === 4) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('mouseup', handleMouseNav, true);
    window.addEventListener('auxclick', handleMouseNav, true);
  }

  function initDesktopShortcutSetting() {
    const btn = document.getElementById('btn-create-shortcut');
    if (!btn) return;
    btn.addEventListener('click', async () => {
      if (window.electronAPI && window.electronAPI.installLauncher) {
        try {
          btn.disabled = true;
          btn.textContent = 'Creating...';
          const res = await window.electronAPI.installLauncher();
          if (res && res.ok) {
            showToast('Shortcut created on Desktop & App Menu', 'success');
          } else {
            showToast('Failed to create shortcut: ' + ((res && res.error) || 'unknown error'), 'error');
          }
        } catch (err) {
          showToast('Error creating shortcut: ' + (err.message || err));
        } finally {
          btn.disabled = false;
          btn.textContent = 'Create shortcut';
        }
      } else {
        showToast('Shortcut installer is not supported in this environment');
      }
    });
  }

  function initDefaultSettingsStudio() {
    const studioEl = document.getElementById('setting-default-studio');
    const port = (window.state && window.state.serverPort) || (typeof state !== 'undefined' && state.serverPort) || 38472;
    fetch(`http://127.0.0.1:${port}/api/default-settings`)
      .then(res => res.json())
      .then(data => {
        if (data && data.isOwnerEnv === true && studioEl) {
          studioEl.classList.remove('hidden');
          studioEl.style.display = '';
        }
      })
      .catch(() => {});

    const btnSave = document.getElementById('btn-save-as-defaults');
    const btnTest = document.getElementById('btn-test-new-user');
    const btnRestore = document.getElementById('btn-restore-owner-profile');

    if (btnRestore) {
      if (localStorage.getItem('riff_owner_profile_backup')) {
        btnRestore.classList.remove('hidden');
        btnRestore.style.display = '';
      } else {
        btnRestore.classList.add('hidden');
        btnRestore.style.display = 'none';
      }

      btnRestore.addEventListener('click', () => {
        try {
          const backupRaw = localStorage.getItem('riff_owner_profile_backup');
          if (!backupRaw) return;
          const backupObj = JSON.parse(backupRaw);
          localStorage.clear();
          for (const [k, v] of Object.entries(backupObj)) {
            if (k !== 'riff_owner_profile_backup') {
              localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
            }
          }
          localStorage.removeItem('riff_owner_profile_backup');
          if (window.electronAPI && typeof window.electronAPI.storageSaveSync === 'function') {
            const diskMap = window.__RIFF_STORAGE_MAP__ || {};
            window.electronAPI.storageSaveSync(diskMap);
          }
          window.location.reload();
        } catch (err) {
          showToast('Error restoring profile: ' + (err.message || err), 'error');
        }
      });
    }

    if (btnSave) {
      btnSave.addEventListener('click', async () => {
        try {
          const defs = {};
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (!k || k === 'undefined' || k === 'null') continue;
            if (typeof isExcludedPersonalKey === 'function' ? isExcludedPersonalKey(k) : (typeof EXCLUDED_PERSONAL_KEYS !== 'undefined' && EXCLUDED_PERSONAL_KEYS.has(k))) continue;
            if (k.startsWith('riff_i18n_') || k.startsWith('riff_audio_analysis_') || k.startsWith('riff_cache_') || k.startsWith('riff_artist_profile_cache_') || k.startsWith('riff_trending_') || k.startsWith('riff_wave_')) continue;
            const val = localStorage.getItem(k);
            if (typeof val === 'string' && (val.includes('/home/') || val.includes('/Users/') || val.includes('C:\\Users\\') || val.includes('D:\\Users\\'))) continue;
            defs[k] = val;
          }

          const port = (window.state && window.state.serverPort) || (typeof state !== 'undefined' && state.serverPort) || 38472;
          const token = (window.electronAPI && window.electronAPI.serverToken) || '';
          const res = await fetch(`http://127.0.0.1:${port}/api/save-default-settings`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { 'X-Riff-Token': token } : {})
            },
            body: JSON.stringify({ defaults: defs })
          });
          const data = await res.json();
          if (data && data.success) {
            showToast('Saved current settings to defaults.json!', 'success');
          } else {
            showToast('Failed to save defaults: ' + ((data && data.error) || 'unknown error'), 'error');
          }
        } catch (err) {
          showToast('Error saving defaults: ' + (err.message || err), 'error');
        }
      });
    }

    if (btnTest) {
      btnTest.addEventListener('click', () => {
        try {
          const allLocalStorage = {};
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k) allLocalStorage[k] = localStorage.getItem(k);
          }
          const backup = JSON.stringify(allLocalStorage);
          localStorage.clear();
          localStorage.setItem('riff_owner_profile_backup', backup);
          localStorage.setItem('riff_user_initialized_v1', '1');

          const defs = getDefaultsJsonSync() || {};
          for (const [k, v] of Object.entries(defs)) {
            if (k !== 'riff_owner_profile_backup') {
              localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
            }
          }

          if (window.electronAPI && typeof window.electronAPI.storageSaveSync === 'function') {
            const diskMap = window.__RIFF_STORAGE_MAP__ || {};
            window.electronAPI.storageSaveSync(diskMap);
          }
          window.location.reload();
        } catch (err) {
          showToast('Error switching to new user: ' + (err.message || err), 'error');
        }
      });
    }
  }

  function initLikeAlbumTracksSetting() {
    const btn = document.getElementById('btn-like-album-tracks');
    if (!btn) return;
    const isEnabled = localStorage.getItem('riff_like_album_tracks') === '1';
    btn.classList.toggle('active', isEnabled);
    btn.addEventListener('click', () => {
      const nextState = !btn.classList.contains('active');
      btn.classList.toggle('active', nextState);
      localStorage.setItem('riff_like_album_tracks', nextState ? '1' : '0');
    });
  }

  var SIDEBAR_PINNED_TRACKS_KEY = 'riff_sidebar_pinned_tracks';

  function initSidebarResizeAndLibrary() {
    const edge = document.getElementById('sidebar-resize-edge');
    const sidebar = document.getElementById('sidebar');
    const feed = document.getElementById('sidebar-library-feed');
    if (!edge || !sidebar) return;

    if (feed && !feed._scrollMaskBound) {
      feed._scrollMaskBound = true;
      let feedScrollRaf = 0;
      feed.addEventListener('scroll', () => {
        if (feedScrollRaf) return;
        feedScrollRaf = requestAnimationFrame(() => {
          feedScrollRaf = 0;
          const needFade = feed.scrollTop > 6;
          if (feed._lastFadeTop !== needFade) {
            feed._lastFadeTop = needFade;
            feed.classList.toggle('fade-top', needFade);
          }
        });
      }, { passive: true });
    }

    if (feed && !feed._reorderInit) {
      feed._reorderInit = true;
      initListReordering({
        container: feed,
        itemSelector: '.sb-lib-row[data-sb-group]',
        isFilterActive: () => currentSidebarLibFilter !== 'playlists',
        setOrder: (fromIdx, toIdx) => {
          const rows = Array.from(feed.querySelectorAll('.sb-lib-row[data-sb-group]'));

          const currentPinned = getSidebarPinnedTracks();
          const orderedKeys = rows
            .filter(r => r.dataset.sbGroup === 'pinned-track')
            .map(r => r.dataset.sbKey)
            .filter(Boolean);
          if (orderedKeys.length > 0 && currentPinned.length > 0) {
            const trackMap = new Map();
            currentPinned.forEach(t => {
              const k = getTrackCanonicalId(t);
              if (k && !trackMap.has(k)) trackMap.set(k, t);
            });
            const reorderedPinned = [];
            orderedKeys.forEach(k => {
              if (trackMap.has(k)) {
                reorderedPinned.push(trackMap.get(k));
                trackMap.delete(k);
              }
            });
            trackMap.forEach(t => reorderedPinned.push(t));
            localStorage.setItem('riff_sidebar_pinned_tracks', JSON.stringify(reorderedPinned.slice(0, 50)));
          }

          const currentLibTracks = getSidebarLibraryTracks();
          const orderedUnpinnedTrackKeys = rows
            .filter(r => r.dataset.sbGroup === 'unpinned-track')
            .map(r => r.dataset.sbKey)
            .filter(Boolean);
          if (orderedUnpinnedTrackKeys.length > 0 && currentLibTracks.length > 0) {
            const libMap = new Map();
            currentLibTracks.forEach(t => {
              const k = getTrackCanonicalId(t);
              if (k && !libMap.has(k)) libMap.set(k, t);
            });
            const reorderedLib = [];
            orderedUnpinnedTrackKeys.forEach(k => {
              if (libMap.has(k)) {
                reorderedLib.push(libMap.get(k));
                libMap.delete(k);
              }
            });
            libMap.forEach(t => reorderedLib.push(t));
            try { localStorage.setItem(SIDEBAR_LIBRARY_TRACKS_KEY, JSON.stringify(reorderedLib.slice(0, 200))); } catch (_) {}
            localStorage.setItem('riff_sb_lib_sort', 'Custom');
            const sortLbl = document.getElementById('sb-lib-sort-label');
            if (sortLbl) sortLbl.textContent = typeof t === 'function' ? t('Custom') : 'Custom';
          }

          const orderedPinnedPlIds = rows
            .filter(r => r.dataset.sbGroup === 'pinned-pl')
            .map(r => r.dataset.playlistId)
            .filter(Boolean);
          localStorage.setItem('riff_pinned_playlists', JSON.stringify(orderedPinnedPlIds));

          const orderedUnpinnedPlIds = rows
            .filter(r => r.dataset.sbGroup === 'unpinned-pl')
            .map(r => r.dataset.playlistId)
            .filter(Boolean);
          const orderedAllPlIds = [...orderedPinnedPlIds, ...orderedUnpinnedPlIds];
          if (orderedAllPlIds.length > 0) {
            localStorage.setItem('riff_sidebar_custom_order', JSON.stringify(orderedAllPlIds));
            localStorage.setItem('riff_sb_lib_sort', 'Custom');
            const sortLbl = document.getElementById('sb-lib-sort-label');
            if (sortLbl) sortLbl.textContent = typeof t === 'function' ? t('Custom') : 'Custom';
          }
          if (Array.isArray(state.playlists) && orderedAllPlIds.length > 0) {
            const plMap = new Map(state.playlists.map(p => [String(p.id), p]));
            const reorderedPlaylists = [];
            orderedAllPlIds.forEach(id => {
              const pl = plMap.get(String(id));
              if (pl) {
                reorderedPlaylists.push(pl);
                plMap.delete(String(id));
              }
            });
            plMap.forEach(p => reorderedPlaylists.push(p));
            state.playlists = reorderedPlaylists;
            localStorage.setItem('devsize_playlists', JSON.stringify(state.playlists));
            if (typeof renderPlaylistsList === 'function') renderPlaylistsList();
          }

          feed._lastSig = '';
          if (typeof renderSidebarLibraryFeed === 'function') {
            renderSidebarLibraryFeed(false);
          }
        }
      });
    }

    const btnSbPresets = document.getElementById('btn-sb-presets');
    const btnSbNewPl = document.getElementById('btn-sb-new-playlist');
    const btnSbSettings = document.getElementById('btn-sb-settings');

    if (btnSbPresets) {
      btnSbPresets.addEventListener('click', (e) => {
        e.stopPropagation();
        openDrawerState = openDrawerState === 'presets' ? null : 'presets';
        applyDrawerState(btnSbPresets);
      });
    }
    if (btnSbNewPl) {
      btnSbNewPl.addEventListener('click', (e) => {
        e.stopPropagation();
        setCpmTab('new', false);
        if (el.btnNewPlaylist) el.btnNewPlaylist.click();
      });
    }
    if (btnSbSettings) {
      btnSbSettings.addEventListener('click', (e) => {
        e.stopPropagation();
        switchView('settings');
      });
    }

    function updateSidebarSplitCovers() {
      const urls = [];
      const pushFromList = (list) => {
        if (!Array.isArray(list)) return;
        for (const item of list) {
          if (urls.length >= 4) break;
          if (!item) continue;
          const u = (typeof getTrackThumbUrl === 'function') ? getTrackThumbUrl(item) : (item.thumbnail || item.cover || '');
          if (u && !urls.includes(u)) {
            urls.push(u);
          }
        }
      };

      pushFromList(state.favorites);
      if (urls.length < 4 && typeof myWaveCurrentTracks !== 'undefined') pushFromList(myWaveCurrentTracks);
      if (urls.length < 4 && Array.isArray(state.history)) pushFromList(state.history);

      const firstCover = urls[0] || '';

      for (let i = 1; i <= 4; i++) {
        const img = document.getElementById(`sb-split-img-${i}`);
        if (!img) continue;
        const url = urls[i - 1] || firstCover;
        if (url) {
          if (img.getAttribute('src') !== url) {
            img.src = url;
          }
          img.style.display = 'block';
          img.onerror = () => {
            img.onerror = null;
            if (firstCover && img.src !== firstCover) {
              img.src = firstCover;
            } else {
              img.style.display = 'none';
            }
          };
        } else {
          img.style.display = 'none';
        }
      }
    }
    window.updateSidebarSplitCovers = updateSidebarSplitCovers;

    const btnSbRadio = document.getElementById('btn-sb-banner-radio');
    if (btnSbRadio) {
      btnSbRadio.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        playMyWave();
      });
    }

    updateSidebarSplitCovers();

    const EXPAND_THRESHOLD = 180;
    const applySidebarWidth = (w, save = false) => {
      if (w >= EXPAND_THRESHOLD) {
        const clamped = Math.max(256, Math.min(390, Math.round(w)));
        document.documentElement.style.setProperty('--sidebar-w', `${clamped}px`);
        document.body.classList.add('sidebar-expanded');
        renderSidebarLibraryFeed();
        if (typeof window.syncSidebarLibTabs === 'function') {
          requestAnimationFrame(window.syncSidebarLibTabs);
        }
        if (save) localStorage.setItem('riff_sidebar_width', String(clamped));
      } else {
        document.documentElement.style.setProperty('--sidebar-w', '84px');
        document.body.classList.remove('sidebar-expanded');
        const sheet = document.getElementById('sb-inline-presets-sheet');
        if (sheet) sheet.classList.remove('open');
        if (save) localStorage.setItem('riff_sidebar_width', '84');
        requestAnimationFrame(() => {
          updateNavIndicator(false);
          if (typeof resizeCanvases === 'function') resizeCanvases();
        });
      }
      if (typeof window.syncSidebarLibTabs === 'function') {
        requestAnimationFrame(window.syncSidebarLibTabs);
      }
      if (typeof resizeCanvases === 'function') requestAnimationFrame(resizeCanvases);
    };

    if (localStorage.getItem('riff_sidebar_default_wide_v2') !== '1') {
      localStorage.setItem('riff_sidebar_default_wide_v2', '1');
      localStorage.setItem('riff_sidebar_width', '288');
    }
    const savedW = parseInt(localStorage.getItem('riff_sidebar_width') || '288', 10);
    applySidebarWidth(savedW, false);

    let startX = 0, startW = 84, dragging = false;
    edge.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      dragging = true;
      startX = e.clientX;
      startW = sidebar.getBoundingClientRect().width;
      edge.setPointerCapture(e.pointerId);
      edge.classList.add('dragging');
      document.body.classList.add('is-resizing-panel');
      e.preventDefault();
    });

    edge.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      applySidebarWidth(startW + (e.clientX - startX), false);
    });

    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      try { edge.releasePointerCapture(e.pointerId); } catch (_) {}
      edge.classList.remove('dragging');
      document.body.classList.remove('is-resizing-panel');
      const finalW = document.body.classList.contains('sidebar-expanded')
        ? parseInt(getComputedStyle(document.documentElement).getPropertyValue('--sidebar-w'), 10) || 288
        : 84;
      applySidebarWidth(finalW, true);
    };
    edge.addEventListener('pointerup', endDrag);
    edge.addEventListener('pointercancel', endDrag);

    edge.addEventListener('dblclick', () => {
      const isExp = document.body.classList.contains('sidebar-expanded');
      applySidebarWidth(isExp ? 84 : 288, true);
    });

    const tabsWrap = document.getElementById('sidebar-lib-chips');
    if (tabsWrap) tabsWrap.style.display = 'none';

    let iconTabsWrap = document.getElementById('sb-lib-tabs-icons');
    if (!iconTabsWrap) {
      const searchWrap = document.getElementById('sb-lib-search-wrap');
      if (searchWrap) {
        iconTabsWrap = document.createElement('div');
        iconTabsWrap.id = 'sb-lib-tabs-icons';
        iconTabsWrap.className = 'sb-lib-tabs-icons';
        iconTabsWrap.innerHTML = `
          <button type="button" class="sb-lib-icon-tab active" data-lib-filter="playlists" title="Playlists / Home" aria-label="Playlists">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M4,19V10Q4,9.52 4.21,9.1Q4.43,8.67 4.8,8.4l6-4.5Q11.33,3.5 12,3.5t1.2,0.4l6,4.5q0.38,0.28 0.59,0.7Q20,9.52 20,10v9q0,0.82-0.59,1.41T18,21H15q-0.42,0-0.71-0.29Q14,20.43 14,20V15q0-0.43-0.29-0.71T13,14H11q-0.42,0-0.71,0.29T10,15v5q0,0.43-0.29,0.71T9,21H6q-0.82,0-1.41-0.59T4,19Z"/></svg>
          </button>
          <button type="button" class="sb-lib-icon-tab" data-lib-filter="albums" title="Albums" aria-label="Albums">
            <span class="material-symbols-rounded">library_music</span>
          </button>
          <button type="button" class="sb-lib-icon-tab" data-lib-filter="queue" title="Queue" aria-label="Queue">
            <span class="material-symbols-rounded">queue_music</span>
          </button>
        `;
        searchWrap.insertAdjacentElement('afterend', iconTabsWrap);
      }
    }

    const iconTabBtns = iconTabsWrap ? Array.from(iconTabsWrap.querySelectorAll('.sb-lib-icon-tab')) : [];
    const syncActiveIconTabs = () => {
      iconTabBtns.forEach((b) => {
        b.classList.toggle('active', b.dataset.libFilter === currentSidebarLibFilter);
      });
      const legacyBtns = tabsWrap ? Array.from(tabsWrap.querySelectorAll('.sb-horiz-tab')) : [];
      legacyBtns.forEach(b => b.classList.toggle('active', b.dataset.libFilter === currentSidebarLibFilter));
    };
    iconTabBtns.forEach((tabBtn) => {
      tabBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        currentSidebarLibFilter = tabBtn.dataset.libFilter || 'playlists';
        syncActiveIconTabs();
        const f = document.getElementById('sidebar-library-feed');
        if (f) f._lastSig = '';
        renderSidebarLibraryFeed(true);
      });
    });
    syncActiveIconTabs();
    window.syncSidebarLibTabs = syncActiveIconTabs;

    window.applySidebarWidth = applySidebarWidth;

    const btnSbCollapse = document.getElementById('btn-sb-collapse');
    if (btnSbCollapse) {
      btnSbCollapse.addEventListener('click', (e) => {
        e.stopPropagation();
        applySidebarWidth(84, true);
      });
    }

    let btnRailExpandLib = document.getElementById('btn-rail-expand-lib');
    if (!btnRailExpandLib) {
      const railActionGroup = document.querySelector('.rail-action-group');
      if (railActionGroup) {
        btnRailExpandLib = document.createElement('button');
        btnRailExpandLib.className = 'rail-icon-btn';
        btnRailExpandLib.id = 'btn-rail-expand-lib';
        btnRailExpandLib.title = typeof t === 'function' ? t('Expand Your Library') : 'Expand Your Library';
        btnRailExpandLib.setAttribute('aria-label', 'Expand Your Library');
        btnRailExpandLib.setAttribute('type', 'button');
        btnRailExpandLib.innerHTML = `
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="2"/>
            <line x1="9" y1="3" x2="9" y2="21"/>
            <polyline points="11 9 14 12 11 15"/>
          </svg>
        `;
        railActionGroup.insertBefore(btnRailExpandLib, railActionGroup.firstChild);
      }
    }
    if (btnRailExpandLib) {
      btnRailExpandLib.addEventListener('click', (e) => {
        if (!document.body.classList.contains('sidebar-expanded')) {
          e.stopPropagation();
          e.preventDefault();
          const prevW = parseInt(localStorage.getItem('riff_sidebar_width') || '288', 10);
          applySidebarWidth(prevW > 84 ? prevW : 288, true);
        }
      }, true);
    }

    const openCreatePlaylistModal = (tab = 'new') => {
      const cpm = document.getElementById('create-playlist-modal');
      if (!cpm) return;
      const targetTab = tab === 'import' ? 'import' : 'new';
      setCpmTab(targetTab, false);
      openModal(cpm);
      if (typeof window.syncCpmTabSlider === 'function') {
        requestAnimationFrame(() => window.syncCpmTabSlider(true));
      }
      if (targetTab === 'new') {
        const nameInp = document.getElementById('new-playlist-input');
        if (nameInp && !(typeof window.isMobile === 'function' && window.isMobile())) {
          setTimeout(() => nameInp.focus(), 30);
        }
      }
    };
    window.openCreatePlaylistModal = openCreatePlaylistModal;
    window.openImportModal = () => openCreatePlaylistModal('import');

    const btnCreatePill = document.getElementById('btn-sb-create-pill');
    const createPopover = document.getElementById('sb-create-popover');
    if (createPopover) createPopover.classList.add('hidden');

    const btnPopoverPlaylist = document.getElementById('btn-popover-playlist');
    if (btnPopoverPlaylist && !btnPopoverPlaylist._riffBound) {
      btnPopoverPlaylist._riffBound = true;
      btnPopoverPlaylist.addEventListener('click', (e) => {
        e.stopPropagation();
        if (createPopover) createPopover.classList.add('hidden');
        openCreatePlaylistModal('new');
      });
    }

    const btnPopoverImport = document.getElementById('btn-popover-import');
    if (btnPopoverImport && !btnPopoverImport._riffBound) {
      btnPopoverImport._riffBound = true;
      btnPopoverImport.addEventListener('click', (e) => {
        e.stopPropagation();
        if (createPopover) createPopover.classList.add('hidden');
        openCreatePlaylistModal('import');
      });
    }

    if (btnCreatePill) {
      btnCreatePill.addEventListener('click', (e) => {
        showInAppContextMenu(e, [
          {
            label: 'Create playlist',
            icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
            action: () => openCreatePlaylistModal('new')
          },
          {
            label: 'Import playlist',
            icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
            action: () => openCreatePlaylistModal('import')
          },
          {
            label: 'Pin current track',
            icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 17v5"/><path d="M9 3h6l-1 7 3 3v2H7v-2l3-3-1-7z"/></svg>',
            action: () => {
              if (state.currentTrack) togglePinTrackToSidebar(state.currentTrack);
              else showToast(typeof t === 'function' ? t('No track playing') : 'No track playing', 'info');
            }
          }
        ]);
      });
    }

    const promoCard = document.getElementById('sb-import-promo-card');
    if (promoCard) {
      if (localStorage.getItem('riff_sb_promo_dismissed_v1') === '1') {
        promoCard.classList.add('hidden');
      }
      const btnClosePromo = document.getElementById('btn-close-sb-import-promo');
      if (btnClosePromo) {
        btnClosePromo.addEventListener('click', (e) => {
          e.stopPropagation();
          localStorage.setItem('riff_sb_promo_dismissed_v1', '1');
          promoCard.classList.add('hidden');
        });
      }
      const btnOpenPromo = document.getElementById('btn-sb-import-promo-open');
      if (btnOpenPromo) {
        btnOpenPromo.addEventListener('click', (e) => {
          e.stopPropagation();
          const cpm = document.getElementById('create-playlist-modal');
          if (cpm) {
            setCpmTab('import', false);
            openModal(cpm);
          }
        });
      }
    }

    const btnSbSearch = document.getElementById('btn-sb-lib-search');
    const searchWrap = document.getElementById('sb-lib-search-wrap');
    const searchInput = document.getElementById('sb-lib-search-input');
    const btnSbSort = document.getElementById('btn-sb-lib-sort');
    const sortLabel = document.getElementById('sb-lib-sort-label');

    function applySidebarLibFilter() {
      const q = (searchInput?.value || '').trim().toLowerCase();
      const f = document.getElementById('sidebar-library-feed');
      if (!f) return;
      const rows = f.querySelectorAll('.sb-lib-row');
      let visibleCount = 0;
      if (!q) {
        visibleCount = rows.length;
        if (f._hadSearchFilter) {
          for (let i = 0; i < rows.length; i++) {
            if (rows[i].style.display !== '') rows[i].style.display = '';
          }
          f._hadSearchFilter = false;
        }
      } else {
        f._hadSearchFilter = true;
        for (let i = 0; i < rows.length; i++) {
          const r = rows[i];
          const title = r.querySelector('.sb-lib-title')?.textContent?.toLowerCase() || '';
          const sub = r.querySelector('.sb-lib-sub')?.textContent?.toLowerCase() || '';
          const match = title.includes(q) || sub.includes(q);
          const nextDisp = match ? '' : 'none';
          if (r.style.display !== nextDisp) r.style.display = nextDisp;
          if (match) visibleCount++;
        }
      }
      const isSparse = visibleCount <= 4;
      if (f.classList.contains('sb-feed-sparse') !== isSparse) {
        f.classList.toggle('sb-feed-sparse', isSparse);
      }
    }
    window.applySidebarLibFilter = applySidebarLibFilter;

    const updateSidebarSortWidth = () => {
      if (!btnSbSort || !searchWrap) return;
      const w = btnSbSort.offsetWidth || 76;
      searchWrap.style.setProperty('--sb-sort-w', `${w + 8}px`);
    };

    if (btnSbSearch && searchWrap && searchInput) {
      btnSbSearch.addEventListener('click', (e) => {
        e.stopPropagation();
        updateSidebarSortWidth();
        const isOpen = searchWrap.classList.toggle('sb-search-open');
        if (isOpen) {
          searchInput.focus();
        } else {
          if (searchInput.value) {
            searchInput.value = '';
            applySidebarLibFilter();
          }
        }
      });

      searchInput.addEventListener('input', () => {
        applySidebarLibFilter();
      });

      searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          searchInput.value = '';
          searchWrap.classList.remove('sb-search-open');
          applySidebarLibFilter();
          searchInput.blur();
        }
      });

      document.addEventListener('pointerdown', (e) => {
        if (!searchWrap.classList.contains('sb-search-open')) return;
        if (searchWrap.contains(e.target) || (btnSbSearch && btnSbSearch.contains(e.target))) return;
        if (!searchInput.value.trim()) {
          searchWrap.classList.remove('sb-search-open');
          searchInput.blur();
        }
      });
    }

    const updateSortLabel = () => {
      const mode = localStorage.getItem('riff_sb_lib_sort') || 'Recents';
      if (sortLabel) sortLabel.textContent = typeof t === 'function' ? t(mode) : mode;
      updateSidebarSortWidth();
    };
    updateSortLabel();

    const checkSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="margin-right:8px;flex-shrink:0;"><polyline points="20 6 9 17 4 12"/></svg>';
    const emptySpacer = '<span style="display:inline-block;width:15px;margin-right:8px;flex-shrink:0;"></span>';

    const setSortMode = (mode) => {
      localStorage.setItem('riff_sb_lib_sort', mode);
      updateSortLabel();
      const f = document.getElementById('sidebar-library-feed');
      if (f) f._lastSig = '';
      renderSidebarLibraryFeed(false);
    };

    if (btnSbSort) {
      btnSbSort.addEventListener('click', (e) => {
        e.stopPropagation();
        const curMode = localStorage.getItem('riff_sb_lib_sort') || 'Recents';
        const sortOptions = [
          {
            label: 'Recents',
            active: curMode === 'Recents',
            icon: curMode === 'Recents' ? checkSvg : emptySpacer,
            action: () => setSortMode('Recents')
          },
          {
            label: 'Recently Added',
            active: curMode === 'Recently Added',
            icon: curMode === 'Recently Added' ? checkSvg : emptySpacer,
            action: () => setSortMode('Recently Added')
          },
          {
            label: 'Alphabetical',
            active: curMode === 'Alphabetical',
            icon: curMode === 'Alphabetical' ? checkSvg : emptySpacer,
            action: () => setSortMode('Alphabetical')
          },
          {
            label: 'Custom',
            active: curMode === 'Custom',
            icon: curMode === 'Custom' ? checkSvg : emptySpacer,
            action: () => setSortMode('Custom')
          }
        ];
        showInAppContextMenu(e, sortOptions);
      });
    }
  }

  function setOfflineBannerVisible(offline) {
    const banner = document.getElementById('offline-top-banner');
    if (banner) {
      banner.classList.toggle('hidden', !offline);
    }
  }
  window.setOfflineBannerVisible = setOfflineBannerVisible;

  async function checkAndShowOfflineMode(isStartup = false) {
    const modal = document.getElementById('offline-mode-modal');
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setOfflineBannerVisible(true);
      if (modal) openModal(modal);
      return;
    }
    try {
      const port = state.serverPort || 38472;
      const res = await fetch(`http://127.0.0.1:${port}/api/net-check`);
      const data = await res.json();
      if (data && data.online === false) {
        setOfflineBannerVisible(true);
        if (modal) openModal(modal);
      } else if (data && data.online) {
        setOfflineBannerVisible(false);
      }
    } catch (_) {
      if (!isStartup) {
        setOfflineBannerVisible(true);
        if (modal) openModal(modal);
      }
    }
  }

  async function verifyOnlineConnection() {
    try {
      const port = state.serverPort || 38472;
      const res = await fetch(`http://127.0.0.1:${port}/api/net-check`, { signal: AbortSignal.timeout(4500) });
      const data = await res.json();
      if (data && data.online) return true;
    } catch (_) {}
    if (typeof navigator !== 'undefined' && navigator.onLine) {
      try {
        const directRes = await fetch('https://itunes.apple.com/search?term=a&limit=1', { signal: AbortSignal.timeout(3500) });
        if (directRes.ok) return true;
      } catch (_) {}
    }
    return false;
  }

  function reloadOnlineContentAfterReconnect() {
    const modal = document.getElementById('offline-mode-modal');
    setOfflineBannerVisible(false);
    if (modal) closeModal(modal);
    ['sp-community', 'sp-something-new', 'sp-similar-artists', 'sp-made', 'sp-trend', 'sp-chart', 'sp-artists'].forEach(id => {
      const node = document.getElementById(id);
      if (node) node._lastHomeSig = '';
    });
    fetchPersonalVibe(true).catch(() => {});
    if (typeof window.loadHomeDiscoveryShelves === 'function') window.loadHomeDiscoveryShelves(true);
    if (typeof renderSpotifyHome === 'function') renderSpotifyHome();
    if (typeof renderTrending === 'function') renderTrending();
    if (typeof loadCountryChart === 'function') loadCountryChart(true);
    if (typeof generateDailyMixes === 'function') generateDailyMixes(false);
    const activeSearch = (el.searchInput && el.searchInput.value.trim()) || state.searchQuery || '';
    if (activeSearch && state.currentView === 'discover' && el.searchResultsContainer && !el.searchResultsContainer.classList.contains('hidden')) {
      performSearch(activeSearch);
    }
  }

  function initOfflineMode() {
    const modal = document.getElementById('offline-mode-modal');
    const btnOk = document.getElementById('btn-offline-ok');
    const btnRetry = document.getElementById('btn-offline-retry');
    const btnTopRetry = document.getElementById('btn-offline-top-retry');

    if (btnOk && modal) {
      btnOk.addEventListener('click', () => {
        closeModal(modal);
        switchView('local');
      });
    }

    const handleOfflineRetryClick = async (btnEl) => {
      if (btnEl) btnEl.disabled = true;
      try {
        const isOnline = await verifyOnlineConnection();
        if (isOnline) {
          reloadOnlineContentAfterReconnect();
          if (state.currentView === 'local') goHome();
          showToast(typeof t === 'function' ? t('Connected') : 'Connected', 'success');
        } else {
          setOfflineBannerVisible(true);
          showToast(typeof t === 'function' ? t('Still offline') : 'Still offline', 'warning');
        }
      } catch (_) {
        setOfflineBannerVisible(true);
        showToast(typeof t === 'function' ? t('Still offline') : 'Still offline', 'warning');
      } finally {
        if (btnEl) btnEl.disabled = false;
      }
    };

    if (btnRetry) {
      btnRetry.addEventListener('click', () => handleOfflineRetryClick(btnRetry));
    }

    if (btnTopRetry) {
      btnTopRetry.addEventListener('click', () => handleOfflineRetryClick(btnTopRetry));
    }

    window.addEventListener('offline', () => {
      setOfflineBannerVisible(true);
      checkAndShowOfflineMode(false);
    });

    window.addEventListener('online', async () => {
      const ok = await verifyOnlineConnection();
      if (ok) reloadOnlineContentAfterReconnect();
    });

    checkAndShowOfflineMode(true);
  }

  function deduplicateSidebarNavIcons() {
    const curPack = localStorage.getItem('riff_icon_pack') || 'material';
    const isMaterial = curPack.startsWith('material');
    document.querySelectorAll('.sidebar-nav .nav-item .nav-indicator').forEach(indicator => {
      const msIcons = Array.from(indicator.querySelectorAll('.ms-injected-icon, [class*="material-symbols-"]'));
      if (msIcons.length > 1) {
        for (let i = 1; i < msIcons.length; i++) msIcons[i].remove();
      }
      const svgs = Array.from(indicator.querySelectorAll('svg'));
      if (svgs.length > 1) {
        for (let i = 1; i < svgs.length; i++) svgs[i].remove();
      }
      if (!isMaterial || msIcons.length === 0) {
        if (!isMaterial) msIcons.forEach(icon => icon.remove());
        if (svgs[0]) svgs[0].style.removeProperty('display');
      } else {
        if (svgs[0]) svgs[0].style.setProperty('display', 'none', 'important');
      }
    });
  }
  window.deduplicateSidebarNavIcons = deduplicateSidebarNavIcons;

  function cleanSidebarNavIcons() {
    document.querySelectorAll('.sidebar-nav .nav-item').forEach(item => {
      Array.from(item.children).forEach(child => {
        if (child.tagName && (child.tagName.toLowerCase() === 'svg' || child.classList.contains('material-symbols-outlined') || child.classList.contains('ms-injected-icon') || child.tagName.toLowerCase() === 'i')) {
          child.remove();
        }
      });
    });
    deduplicateSidebarNavIcons();
  }

  cleanSidebarNavIcons();
  applyHomeLayout();
  requestAnimationFrame(() => {
    document.body?.classList.remove('app-skeleton-boot');
  });
  applySidebarOrder();
  applyHomeSectionsOrder();
  initSidebarOrderCustomizer();
  initSidebarResizeAndLibrary();
  initOfflineMode();
  initLyricsCallout();
  syncOnboardingCallouts();
  initLyricsWarningsSetting();
  if (!state.currentTrack) {
    const saved = safeJson('riff_last_playback_state', null);
    const restoreTrack = (saved && saved.track && saved.track.title) ? saved.track : ((state.history && state.history[0]) || null);
    if (restoreTrack) {
      state.currentTrack = restoreTrack;
      state.queue = (saved && Array.isArray(saved.queue) && saved.queue.length) ? saved.queue : [restoreTrack];
      state.queueIndex = (saved && saved.queueIndex >= 0 && saved.queueIndex < state.queue.length) ? saved.queueIndex : 0;
      state.isPlaying = false;
      state._pendingResumeTime = (saved && saved.currentTime > 2) ? saved.currentTime : 0;
      updateNowPlayingUI(restoreTrack);
      updateQueueBadge();
      if (state._pendingResumeTime > 0 && restoreTrack.duration > 0) {
        if (el.timeCurrent) el.timeCurrent.textContent = formatDuration(state._pendingResumeTime);
        scrubProgress = Math.max(0, Math.min(1, state._pendingResumeTime / restoreTrack.duration));
        hasDrawnPausedFrame = false;
        startVisualizers();
      }
      loadSyncedLyrics(restoreTrack.title, restoreTrack.artist, state.loadToken);
    }
  }
  if (typeof syncLocalAccountUI === 'function') syncLocalAccountUI();
  if (typeof dismissBootSkeleton === 'function') dismissBootSkeleton();
  renderBlockedItemsSettings();
  initSearchFilterChips();
  initSearchHistory();
  initQueuePanel();
  initSpotifyPromo();
  initMouseNavInterceptor();
  initDesktopShortcutSetting();
  initDefaultSettingsStudio();
  initLikeAlbumTracksSetting();
  {
    const pbMode = (localStorage.getItem('devsize_playbar_progress_style') || localStorage.getItem('riff_playbar_progress_style') || 'classic') === 'fill' ? 'fill' : 'classic';
    document.body.setAttribute('data-playbar-progress', pbMode);
    document.body.classList.toggle('playbar-progress-classic', pbMode === 'classic');
    document.body.classList.toggle('playbar-progress-fill', pbMode === 'fill');
    document.body.classList.remove('playbar-fill');
    if (document.documentElement) {
      document.documentElement.removeAttribute('data-playbar-progress');
      document.documentElement.classList.remove('playbar-progress-fill', 'playbar-fill');
    }
  }
  resizeCanvases();
  hasDrawnPausedFrame = false;
  if (typeof startVisualizers === 'function') startVisualizers();
  updateOfflineStorageUI();
  updateMusicFolderUI();
  updateDownloadFolderUI();
  if (!state.currentTrack) setLyricsEmpty(true);
  updateLyricsTranslationUI();
  bindThemePluginInputs();
  loadThemes();
  loadPlugins();
  mktBindNav();
  setTimeout(mktBindNav, 350);
  setTimeout(mktBindNav, 1200);
  initProxyManager();
  initSongQualitySetting();
  var initCat = localStorage.getItem('riff_settings_cat');
  if (initCat && initCat !== 'overview') {
    try { localStorage.setItem('riff_settings_cat', initCat); } catch (_) {}
  }
  refreshStacks();
  requestAnimationFrame(() => requestAnimationFrame(refreshStacks));
  initTvk();
  if (typeof m3cInit === 'function') m3cInit();
  requestAnimationFrame(() => requestAnimationFrame(() => updateNavIndicator(false)));

  var heroBanner = document.querySelector('.riff-hero-banner');
  if (heroBanner) {
    heroBanner.addEventListener('pointermove', (e) => {
      if (document.body.classList.contains('perf')) return;
      const rect = heroBanner.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
      const py = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
      heroBanner.style.setProperty('--px', px);
      heroBanner.style.setProperty('--py', py);
    });
    heroBanner.addEventListener('pointerleave', () => {
      if (document.body.classList.contains('perf')) return;
      heroBanner.style.setProperty('--px', 0);
      heroBanner.style.setProperty('--py', 0);
    });
  }

    var pillMetricsCache = new WeakMap();
    var slidingIndicatorRaf = 0;
    var slidingIndicatorForceMeasure = false;
    var pillResizeObserver = window.ResizeObserver ? new ResizeObserver((entries) => {
      for (let i = 0; i < entries.length; i++) {
        pillMetricsCache.delete(entries[i].target);
      }
      scheduleSlidingIndicators(true);
    }) : null;

    var observePillContainer = (container) => {
      if (!container || container._pillRoBound || !pillResizeObserver) return;
      container._pillRoBound = true;
      pillResizeObserver.observe(container);
    };

    var readPillMetric = (container, activeBtn, forceMeasure) => {
      if (!container) return { skip: true };
      observePillContainer(container);
      let cacheMap = pillMetricsCache.get(container);
      if (!forceMeasure && activeBtn && cacheMap && cacheMap.has(activeBtn)) {
        const cached = cacheMap.get(activeBtn);
        if (cached && cached.w > 0 && cached.h > 0) return cached;
      }
      if (container.offsetParent === null) {
        return { skip: true };
      }
      if (!activeBtn) {
        return { hide: true };
      }
      const w = activeBtn.offsetWidth;
      const h = activeBtn.offsetHeight;
      if (w === 0 || h === 0) {
        return { hide: true };
      }
      const metric = { x: activeBtn.offsetLeft, y: activeBtn.offsetTop, w, h };
      if (!cacheMap) {
        cacheMap = new WeakMap();
        pillMetricsCache.set(container, cacheMap);
      }
      cacheMap.set(activeBtn, metric);
      return metric;
    };

    var writePillIndicator = (ind, metric) => {
      if (!ind || !metric || metric.skip) return;
      if (metric.hide) {
        if (ind._wasVisible !== false) {
          ind.style.opacity = '0';
          ind.classList.remove('ready');
          ind._wasVisible = false;
          ind._lastX = null;
        }
        return;
      }
      if (ind._wasVisible && ind._lastX === metric.x && ind._lastY === metric.y && ind._lastW === metric.w && ind._lastH === metric.h) {
        return;
      }
      ind._lastX = metric.x;
      ind._lastY = metric.y;
      ind._lastW = metric.w;
      ind._lastH = metric.h;
      if (!ind._wasVisible) {
        ind.classList.add('no-anim');
        ind.style.width = `${metric.w}px`;
        ind.style.height = `${metric.h}px`;
        ind.style.transform = `translate3d(${metric.x}px, ${metric.y}px, 0)`;
        ind.style.opacity = '1';
        ind.classList.add('ready');
        ind._wasVisible = true;
        requestAnimationFrame(() => {
          ind.classList.remove('no-anim');
        });
      } else {
        ind.style.width = `${metric.w}px`;
        ind.style.height = `${metric.h}px`;
        ind.style.transform = `translate3d(${metric.x}px, ${metric.y}px, 0)`;
        ind.style.opacity = '1';
        ind.classList.add('ready');
      }
    };

    var positionPillIndicator = (container, ind, activeBtn, forceMeasure = false) => {
      const metric = readPillMetric(container, activeBtn, forceMeasure);
      writePillIndicator(ind, metric);
    };

    document.querySelectorAll('.audio-tab-sliding-indicator').forEach(n => n.remove());

    var syncSlidingIndicators = (forceMeasure = false) => {
      const targets = [];
      const viewSettings = document.getElementById('view-settings');
      const settingsOpen = Boolean(viewSettings && viewSettings.classList.contains('active') && viewSettings.classList.contains('modal-open'));
      const nav = document.getElementById('settings-nav');
      if (nav) {
        let ind = nav.querySelector('#settings-nav-active-pill');
        if (!ind) {
          ind = document.createElement('div');
          ind.id = 'settings-nav-active-pill';
          ind.className = 'settings-nav-active-pill';
          nav.prepend(ind);
        }
        if (!settingsOpen) {
          targets.push({ ind, metric: { hide: true } });
        } else {
          const activeBtn = nav.querySelector('.settings-nav-btn.active');
          targets.push({ container: nav, ind, activeBtn });
        }
      }

      const audioModal = el.audioSettingsModal || document.getElementById('audio-settings-modal');
      const audioCardEl = document.querySelector('.audio-menu-card');
      const audioVisible = Boolean((audioModal && !audioModal.classList.contains('hidden')) || (audioCardEl && audioCardEl.classList.contains('connected-editor')));
      const groups = document.querySelectorAll('#speed-preset-pills, .speed-preset-pills, .hq-presets-chips');
      for (let i = 0; i < groups.length; i++) {
        const group = groups[i];
        let ind = group.querySelector('.speed-pill-sliding-indicator');
        if (!ind) {
          ind = document.createElement('div');
          ind.className = 'speed-pill-sliding-indicator';
          group.prepend(ind);
        }
        if (!audioVisible) {
          ind._wasVisible = false;
          ind._lastX = null;
        } else {
          const activeBtn = group.querySelector('.speed-pill-btn.active, .hq-preset-chip.active');
          targets.push({ container: group, ind, activeBtn });
        }
      }

      for (let i = 0; i < targets.length; i++) {
        const item = targets[i];
        if (!item.metric) {
          item.metric = readPillMetric(item.container, item.activeBtn, forceMeasure);
        }
      }
      for (let i = 0; i < targets.length; i++) {
        writePillIndicator(targets[i].ind, targets[i].metric);
      }
    };

    var scheduleSlidingIndicators = (forceMeasure = false) => {
      if (forceMeasure) slidingIndicatorForceMeasure = true;
      if (slidingIndicatorRaf) return;
      slidingIndicatorRaf = requestAnimationFrame(() => {
        slidingIndicatorRaf = 0;
        const doForce = slidingIndicatorForceMeasure;
        slidingIndicatorForceMeasure = false;
        syncSlidingIndicators(doForce);
      });
    };

    document.getElementById('setting-art-font-row')?.remove();
    document.getElementById('btn-art-font')?.closest('.setting-item')?.remove();
    document.body.classList.remove('art-font-on');

    var ensureCompactFavIcon = () => {
      const favBtn = document.getElementById('nav-favorites');
      if (!favBtn) return;
      favBtn.classList.remove('nav-collapsed');
      ['display', 'opacity', 'visibility', 'transform'].forEach(p => favBtn.style.removeProperty(p));
      let ind = favBtn.querySelector('.nav-indicator');
      if (!ind) {
        ind = document.createElement('div');
        ind.className = 'nav-indicator';
        favBtn.prepend(ind);
      }
      ['display', 'opacity', 'visibility', 'transform', 'color'].forEach(p => ind.style.removeProperty(p));
      let svg = ind.querySelector('svg');
      if (!svg) {
        svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('width', '24');
        svg.setAttribute('height', '24');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', 'none');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '2');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        svg.innerHTML = '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>';
        ind.prepend(svg);
      } else {
        ['opacity', 'visibility', 'transform', 'color'].forEach(p => svg.style.removeProperty(p));
      }
      const pack = document.body.getAttribute('data-icon-pack') || localStorage.getItem('riff_icon_pack') || 'material';
      if (pack.startsWith('material')) {
        let ms = ind.querySelector('.ms-injected-icon');
        if (!ms) {
          ms = document.createElement('span');
          ind.appendChild(ms);
        }
        const msClass = pack === 'material-sharp' ? 'material-symbols-sharp' : (pack === 'material' ? 'material-symbols-outlined' : 'material-symbols-rounded');
        ms.className = `ms-injected-icon ${msClass}`;
        ms.textContent = 'favorite';
        ['display', 'opacity', 'visibility', 'transform', 'color', 'font-size', 'font-variation-settings'].forEach(p => ms.style.removeProperty(p));
      }
    };
    ensureCompactFavIcon();
    setTimeout(ensureCompactFavIcon, 250);

    window.syncSpeedPillsIndicator = scheduleSlidingIndicators;
    window.syncSettingsNavIndicator = scheduleSlidingIndicators;

    var handleIndicatorClick = (e) => {
      const target = e.target;
      if (!target || !target.closest) return;
      const spBtn = target.closest('#speed-preset-pills .speed-pill-btn, .speed-pill-btn');
      if (spBtn && spBtn.dataset.speedVal) {
        const targetVal = parseFloat(spBtn.dataset.speedVal);
        if (Math.abs(getEffectiveSpeed() - targetVal) >= 0.005) {
          setUnifiedSpeed(targetVal);
        }
        scheduleSlidingIndicators(false);
        return;
      }
      if (target.closest('.settings-nav-btn, .hq-preset-chip, .audio-tab')) {
        scheduleSlidingIndicators(false);
      }
    };
    document.addEventListener('click', handleIndicatorClick, false);
    var audioCardForInd = document.querySelector('.audio-menu-card');
    if (audioCardForInd) {
      audioCardForInd.addEventListener('input', (ev) => {
        const tgt = ev && ev.target;
        const id = tgt && tgt.id ? tgt.id : '';
        if (id && !/speed|pitch|preset/i.test(id) && !(tgt.closest && tgt.closest('#speed-preset-pills, .speed-preset-pills, .hq-presets-chips'))) return;
        scheduleSlidingIndicators(false);
      }, false);
    }
    window.addEventListener('resize', () => scheduleSlidingIndicators(true));

    var viewSettingsEl = document.getElementById('view-settings');
    if (viewSettingsEl) {
      new MutationObserver(() => {
        scheduleSlidingIndicators(false);
      }).observe(viewSettingsEl, { attributes: true, attributeFilter: ['class'] });
    }
    var audioMenuCardEl = document.querySelector('.audio-menu-card');
    var audioSettingsModalEl = el.audioSettingsModal || document.getElementById('audio-settings-modal');
    var onAudioOverlayMutated = () => {
      const isOpen = Boolean((audioSettingsModalEl && !audioSettingsModalEl.classList.contains('hidden')) || (audioMenuCardEl && audioMenuCardEl.classList.contains('connected-editor')));
      if (!isOpen) {
        if (audioMenuCardEl) {
          audioMenuCardEl.querySelectorAll('.speed-pill-sliding-indicator').forEach(i => {
            i._wasVisible = false;
            i._lastX = null;
          });
        }
      } else {
        scheduleSlidingIndicators(true);
        requestAnimationFrame(() => scheduleSlidingIndicators(true));
        setTimeout(() => scheduleSlidingIndicators(true), 80);
      }
    };
    if (audioMenuCardEl) {
      new MutationObserver(onAudioOverlayMutated).observe(audioMenuCardEl, { attributes: true, attributeFilter: ['class'] });
    }
    if (audioSettingsModalEl) {
      new MutationObserver(onAudioOverlayMutated).observe(audioSettingsModalEl, { attributes: true, attributeFilter: ['class', 'style'] });
    }

    var autoCollapsed = false;
    var checkAutoCompactSidebar = () => {
      if (typeof window.applySidebarWidth !== 'function') return;
      if (window.innerWidth <= 980) {
        if (document.body.classList.contains('sidebar-expanded')) {
          autoCollapsed = true;
          window.applySidebarWidth(84, false);
        }
      } else if (autoCollapsed) {
        autoCollapsed = false;
        const w = parseInt(localStorage.getItem('riff_sidebar_width') || '288', 10);
        if (w >= 180) window.applySidebarWidth(w, false);
      }
    };
    window.addEventListener('resize', checkAutoCompactSidebar);
    checkAutoCompactSidebar();

    localStorage.removeItem('riff_tvk_viscosity');
    var oldViscSlider = document.getElementById('tvk-viscosity');
    if (oldViscSlider) {
      const row = oldViscSlider.closest('.tvk-row');
      if (row) row.remove();
    }

    window.addEventListener('error', (ev) => {
      const tgt = ev && ev.target;
      if (tgt && tgt.tagName === 'IMG') {
        const s = tgt.getAttribute('src') || '';
        if (s.includes('likedytm.png')) {
          const step = parseInt(tgt.dataset.ytmLikedFb || '0', 10);
          const fallbacks = [
            '../../assets/likedytm.png',
            'assets/likedytm.png',
            (state && state.serverPort) ? `http://127.0.0.1:${state.serverPort}/assets/likedytm.png` : '',
            '/assets/likedytm.png'
          ].filter(Boolean);
          if (step < fallbacks.length) {
            ev.stopImmediatePropagation();
            ev.preventDefault();
            tgt.dataset.ytmLikedFb = String(step + 1);
            tgt.src = fallbacks[step];
          }
        }
      }
    }, true);

    if (Array.isArray(state.playlists)) {
      let migratedYtmPl = false;
      state.playlists.forEach(p => {
        if (p && (p.isYtmLikedSongs || p.cover === '/assets/likedytm.png' || p.cover === '../../assets/likedytm.png' || p.name === 'YouTube Music Liked Songs' || (p.name === 'Liked Songs' && p.importedPlatform === 'ytmusic'))) {
          if (p.name !== 'Liked Songs') {
            p.name = 'Liked Songs';
            migratedYtmPl = true;
          }
          if (p.cover !== '/assets/likedytm.png') {
            p.cover = '/assets/likedytm.png';
            migratedYtmPl = true;
          }
          if (p.customCover !== '/assets/likedytm.png') {
            p.customCover = '/assets/likedytm.png';
            migratedYtmPl = true;
          }
          p.isYtmLikedSongs = true;
        }
      });
      if (migratedYtmPl) {
        localStorage.setItem('devsize_playlists', JSON.stringify(state.playlists));
        if (typeof renderPlaylistsList === 'function') renderPlaylistsList();
        if (typeof renderSidebarLibraryFeed === 'function') renderSidebarLibraryFeed();
        if (typeof renderUnifiedLibraryView === 'function') renderUnifiedLibraryView();
        if (typeof window.renderMobileLibraryItems === 'function') window.renderMobileLibraryItems();
      }
    }

    var ytmLikedPromptOpen = false;
    var ytmLikedPrechecking = false;
    var prefetchedYtmLikedTracks = null;

    var ensureYtmLikedBottomSheet = () => {
      let backdrop = document.getElementById('ytm-liked-sheet-modal');
      if (!backdrop) {
        backdrop = document.createElement('div');
        backdrop.id = 'ytm-liked-sheet-modal';
        backdrop.className = 'modal-backdrop hidden';
        backdrop.innerHTML = `<div class="dialog-card ytm-liked-sheet-card" id="ytm-liked-sheet-card"></div>`;
        document.body.appendChild(backdrop);
        const obs = new MutationObserver(() => {
          if (backdrop.classList.contains('hidden')) {
            if (backdrop.dataset.sheetState === 'prompt') {
              localStorage.setItem('riff_ytm_liked_prompt_handled', '1');
            }
            ytmLikedPromptOpen = false;
          }
        });
        obs.observe(backdrop, { attributes: true, attributeFilter: ['class'] });
      }
      return {
        backdrop,
        card: backdrop.querySelector('#ytm-liked-sheet-card')
      };
    };

    var openYtmLikedBottomSheet = () => {
      const { backdrop, card } = ensureYtmLikedBottomSheet();
      ytmLikedPromptOpen = true;
      if (card) {
        card.style.transform = '';
        card.style.transition = '';
      }
      if (backdrop.classList.contains('hidden')) {
        void backdrop.offsetWidth;
        if (typeof window.openModal === 'function') {
          window.openModal(backdrop);
        } else {
          backdrop.classList.remove('hidden');
          backdrop.classList.add('visible');
        }
      }
      return { backdrop, card };
    };

    var closeYtmLikedBottomSheet = (markHandled = false) => {
      const backdrop = document.getElementById('ytm-liked-sheet-modal');
      if (markHandled) {
        localStorage.setItem('riff_ytm_liked_prompt_handled', '1');
      }
      if (!backdrop || backdrop.classList.contains('hidden')) {
        ytmLikedPromptOpen = false;
        return;
      }
      const card = backdrop.querySelector('#ytm-liked-sheet-card');
      if (card) {
        card.style.transform = 'translateY(100%)';
        card.style.transition = 'transform 200ms cubic-bezier(0.4, 0, 1, 1)';
      }
      setTimeout(() => {
        if (card) {
          card.style.transform = '';
          card.style.transition = '';
        }
        if (typeof window.closeModal === 'function') {
          window.closeModal(backdrop);
        } else {
          backdrop.classList.add('hidden');
          backdrop.classList.remove('visible');
        }
        ytmLikedPromptOpen = false;
      }, 180);
    };

    var renderYtmLikedSheetPrompt = (tracks) => {
      const { backdrop, card } = openYtmLikedBottomSheet();
      if (!card) return;
      backdrop.dataset.sheetState = 'prompt';
      const count = Array.isArray(tracks) ? tracks.length : 0;
      const askTitle = typeof t === 'function' ? t('Import YouTube Music liked songs') : 'Import YouTube Music liked songs';
      const baseSub = typeof t === 'function' ? t('Create a playlist from your liked songs on YouTube Music') : 'Create a playlist from your liked songs on YouTube Music';
      const songsLabel = typeof t === 'function' ? t('songs') : 'songs';
      const subText = count > 0 ? `${baseSub} (${count} ${songsLabel})` : baseSub;
      const importLabel = typeof t === 'function' ? t('Import') : 'Import';
      const notNowLabel = typeof t === 'function' ? t('Not now') : 'Not now';
      card.innerHTML = `
        <div class="ytm-liked-sheet-body">
          <div class="ytm-liked-sheet-head">
            <img class="ytm-liked-sheet-cover" src="/assets/likedytm.png" alt="Liked Songs" decoding="async">
            <div class="ytm-liked-sheet-meta">
              <h3 class="ytm-liked-sheet-title">${escapeHtml(askTitle)}</h3>
              <p class="ytm-liked-sheet-sub">${escapeHtml(subText)}</p>
            </div>
          </div>
          <div class="ytm-liked-sheet-actions">
            <button type="button" class="btn-outline-pill ytm-liked-sheet-btn ytm-liked-sheet-btn-secondary" id="btn-close-ytm-liked-sheet">${escapeHtml(notNowLabel)}</button>
            <button type="button" class="btn-pill-primary ytm-liked-sheet-btn ytm-liked-sheet-btn-primary" id="btn-confirm-ytm-liked-sheet">${escapeHtml(importLabel)}</button>
          </div>
        </div>
      `;
      const btnDismiss = card.querySelector('#btn-close-ytm-liked-sheet');
      const btnConfirm = card.querySelector('#btn-confirm-ytm-liked-sheet');
      if (btnDismiss) {
        btnDismiss.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          closeYtmLikedBottomSheet(true);
        });
      }
      if (btnConfirm) {
        btnConfirm.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          runYtmLikedSongsImportInSheet(tracks);
        });
      }
    };

    var renderYtmLikedSheetResult = (titleText, statusText) => {
      const { backdrop, card } = openYtmLikedBottomSheet();
      if (!card) return;
      backdrop.dataset.sheetState = 'done';
      const doneLabel = typeof t === 'function' ? t('Done') : 'Done';
      card.innerHTML = `
        <div class="ytm-liked-sheet-body">
          <div class="ytm-liked-sheet-head">
            <img class="ytm-liked-sheet-cover" src="/assets/likedytm.png" alt="Liked Songs" decoding="async">
            <div class="ytm-liked-sheet-meta">
              <h3 class="ytm-liked-sheet-title">${escapeHtml(titleText)}</h3>
              <p class="ytm-liked-sheet-sub">${escapeHtml(statusText)}</p>
            </div>
          </div>
          <div class="ytm-liked-sheet-actions">
            <button type="button" class="btn-pill-primary ytm-liked-sheet-btn ytm-liked-sheet-btn-primary" id="btn-close-ytm-liked-sheet">${escapeHtml(doneLabel)}</button>
          </div>
        </div>
      `;
      const btnDone = card.querySelector('#btn-close-ytm-liked-sheet');
      if (btnDone) {
        btnDone.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          closeYtmLikedBottomSheet(false);
        });
      }
    };

    var runYtmLikedSongsImportInSheet = async (cachedTracks) => {
      const { backdrop, card } = openYtmLikedBottomSheet();
      if (!card) return;
      backdrop.dataset.sheetState = 'loading';
      const askTitle = typeof t === 'function' ? t('Import YouTube Music liked songs') : 'Import YouTube Music liked songs';
      const importingPrefix = typeof t === 'function' ? t('Importing...') : 'Importing...';
      let rawTracks = Array.isArray(cachedTracks) && cachedTracks.length > 0 ? cachedTracks : null;
      const initialTotal = rawTracks ? rawTracks.length : 0;
      card.innerHTML = `
        <div class="ytm-liked-sheet-body">
          <div class="ytm-liked-sheet-head">
            <img class="ytm-liked-sheet-cover" src="/assets/likedytm.png" alt="Liked Songs" decoding="async">
            <div class="ytm-liked-sheet-meta">
              <h3 class="ytm-liked-sheet-title">Liked Songs</h3>
              <p class="ytm-liked-sheet-sub">${escapeHtml(askTitle)}</p>
            </div>
          </div>
          <div class="ytm-liked-sheet-status-box">
            <svg class="riff-g-spinner sm" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" pathLength="100" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>
            <span class="ytm-liked-sheet-status-text" id="ytm-liked-progress-text">${escapeHtml(importingPrefix)}${initialTotal > 0 ? ` (0/${initialTotal})` : ''}</span>
          </div>
        </div>
      `;
      const statusEl = card.querySelector('#ytm-liked-progress-text');
      const setProgress = (cur, tot) => {
        if (statusEl) {
          statusEl.textContent = tot > 0 ? `${importingPrefix} (${cur}/${tot})` : importingPrefix;
        }
      };
      try {
        if (!rawTracks) {
          const resp = await fetch(`http://127.0.0.1:${state.serverPort}/api/ytm-liked-songs`).then(r => r.json()).catch(() => null);
          if (resp && resp.needAuth) {
            const loginMsg = typeof t === 'function' ? t('Log in to YouTube first') : 'Log in to YouTube first';
            renderYtmLikedSheetResult(askTitle, loginMsg);
            return;
          }
          rawTracks = (resp && resp.success && Array.isArray(resp.tracks)) ? resp.tracks : [];
        }
        const total = rawTracks.length;
        setProgress(0, total);
        if (total === 0) {
          localStorage.setItem('riff_ytm_liked_prompt_handled', '1');
          const emptyMsg = typeof t === 'function' ? t('No liked songs found on YouTube Music') : 'No liked songs found on YouTube Music';
          renderYtmLikedSheetResult(askTitle, emptyMsg);
          return;
        }
        const importedTracks = [];
        const baseNow = Date.now();
        const stepDelay = Math.max(12, Math.min(40, Math.floor(850 / Math.max(1, total))));
        for (let i = 0; i < total; i++) {
          const tr = rawTracks[i];
          if (tr) {
            importedTracks.push(Object.assign({}, tr, {
              addedAt: baseNow - i * 1000
            }));
          }
          setProgress(i + 1, total);
          await new Promise(r => setTimeout(r, stepDelay));
        }
        const plName = 'Liked Songs';
        const ytmCoverPath = '/assets/likedytm.png';
        const existingPl = Array.isArray(state.playlists)
          ? state.playlists.find(p => p && (p.isYtmLikedSongs || p.cover === '/assets/likedytm.png' || p.cover === '../../assets/likedytm.png' || (p.name === 'Liked Songs' && p.importedPlatform === 'ytmusic')))
          : null;
        if (existingPl) {
          existingPl.name = plName;
          existingPl.tracks = importedTracks;
          existingPl.cover = ytmCoverPath;
          existingPl.customCover = ytmCoverPath;
          existingPl.importedPlatform = 'ytmusic';
          existingPl.importedAt = Date.now();
          existingPl.isYtmLikedSongs = true;
          localStorage.setItem('devsize_playlists', JSON.stringify(state.playlists));
        } else if (typeof createPlaylist === 'function') {
          createPlaylist(plName, importedTracks, ytmCoverPath, {
            customCover: ytmCoverPath,
            importedPlatform: 'ytmusic',
            importedAt: Date.now(),
            isYtmLikedSongs: true,
            skipOpen: true
          });
        }
        localStorage.setItem('riff_ytm_liked_prompt_handled', '1');
        if (typeof renderPlaylistsList === 'function') renderPlaylistsList();
        if (typeof renderSidebarLibraryFeed === 'function') renderSidebarLibraryFeed();
        if (typeof renderUnifiedLibraryView === 'function') renderUnifiedLibraryView();
        if (typeof window.renderMobileLibraryItems === 'function') window.renderMobileLibraryItems();
        const doneMsg = (typeof t === 'function' ? t('Playlist added to your library') : 'Playlist added to your library') + ` (${importedTracks.length})`;
        renderYtmLikedSheetResult(plName, doneMsg);
      } catch (_) {
        const errMsg = typeof t === 'function' ? t('Failed to import YouTube Music liked songs') : 'Failed to import YouTube Music liked songs';
        renderYtmLikedSheetResult(askTitle, errMsg);
      }
    };

    var maybePromptYtmLikedSongsImport = async () => {
      if (ytmLikedPromptOpen || ytmLikedPrechecking) return;
      if (localStorage.getItem('riff_ytm_liked_prompt_handled') === '1') return;
      const existingSheet = document.getElementById('ytm-liked-sheet-modal');
      if (existingSheet && !existingSheet.classList.contains('hidden')) return;
      const alreadyImported = Array.isArray(state.playlists) && state.playlists.some(p => p && (p.isYtmLikedSongs || p.cover === '/assets/likedytm.png' || p.cover === '../../assets/likedytm.png'));
      if (alreadyImported) {
        localStorage.setItem('riff_ytm_liked_prompt_handled', '1');
        return;
      }
      if (!state.serverPort) return;
      ytmLikedPrechecking = true;
      try {
        const checkResp = await fetch(`http://127.0.0.1:${state.serverPort}/api/ytm-liked-songs`).then(r => r.json()).catch(() => null);
        if (!checkResp || !checkResp.success || !Array.isArray(checkResp.tracks) || checkResp.tracks.length === 0) {
          ytmLikedPrechecking = false;
          return;
        }
        prefetchedYtmLikedTracks = checkResp.tracks;
      } catch (_) {
        ytmLikedPrechecking = false;
        return;
      }
      ytmLikedPrechecking = false;
      if (ytmLikedPromptOpen || localStorage.getItem('riff_ytm_liked_prompt_handled') === '1') {
        return;
      }
      renderYtmLikedSheetPrompt(prefetchedYtmLikedTracks);
    };

    var triggerManualYtmLikedSongsImport = () => {
      if (!state.serverPort) return;
      runYtmLikedSongsImportInSheet(null);
    };

    var btnManualYtmLiked = document.getElementById('btn-import-ytm-liked');
    if (btnManualYtmLiked) {
      btnManualYtmLiked.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        triggerManualYtmLikedSongsImport();
      });
    }

    window.maybePromptYtmLikedSongsImport = maybePromptYtmLikedSongsImport;
    window.triggerManualYtmLikedSongsImport = triggerManualYtmLikedSongsImport;

    var syncYtAccountBadge = async () => {
      if (!state.serverPort) return;
      try {
        const res = await fetch(`http://127.0.0.1:${state.serverPort}/api/youtube-account-info`).then(r => r.json()).catch(() => null);
        if (res && res.loggedIn) {
          const u = res.user || {};
          const badgeHtml = (u.name || u.avatar) ? `
            <span class="yt-auth-user-badge">
              ${u.avatar ? `<img class="yt-auth-avatar" src="${escapeHtml(u.avatar)}" alt="" decoding="async" onerror="this.style.display='none'">` : ''}
              <span class="yt-auth-user-text">
                <span class="yt-auth-user-name">${escapeHtml(u.name || 'YouTube')}</span>
                ${u.handle ? `<span class="yt-auth-user-handle">${escapeHtml(u.handle)}</span>` : ''}
              </span>
            </span>
          ` : escapeHtml(t('Connected to YouTube'));
          ['yt-playback-auth-status', 'adv-yt-auth-status', 'google-login-status'].forEach(id => {
            const node = document.getElementById(id);
            if (node) {
              node.innerHTML = badgeHtml;
              node.style.color = 'var(--md-sys-color-primary)';
            }
          });
          document.getElementById('btn-adv-yt-logout')?.classList.remove('hidden');
          document.getElementById('btn-google-logout')?.classList.remove('hidden');
          maybePromptYtmLikedSongsImport();
        }
      } catch (_) {}
    };
    setTimeout(syncYtAccountBadge, 600);
    var lastYtFocusSyncAt = 0;
    window.addEventListener('focus', () => {
      if (localStorage.getItem('riff_ytm_liked_prompt_handled') === '1') return;
      const now = Date.now();
      if (now - lastYtFocusSyncAt < 3000) return;
      lastYtFocusSyncAt = now;
      syncYtAccountBadge();
    });

    var handleBrowserCookieSync = async (btnEl) => {
      if (!state.serverPort) return;
      if (btnEl) btnEl.disabled = true;
      try {
        const res = await fetch(`http://127.0.0.1:${state.serverPort}/api/yt-cookies-from-browser`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        }).then(r => r.json());
        if (res && res.success) {
          await syncYtAccountBadge();
          showToast(`Connected YouTube account (${res.browser || 'browser'})`, 'success');
        } else {
          showToast((res && res.error) || 'Could not import YouTube cookies from browser', 'error');
        }
      } catch (err) {
        showToast('Failed to import browser cookies', 'error');
      } finally {
        if (btnEl) btnEl.disabled = false;
      }
    };

    ['btn-adv-yt-browser-sync', 'btn-google-browser-sync'].forEach(id => {
      const b = document.getElementById(id);
      if (b) b.addEventListener('click', () => handleBrowserCookieSync(b));
    });

    var CHART_COUNTRIES = [
      { code: 'ua', name: 'Ukraine', ru: 'Украина', uk: 'Україна' },
      { code: 'ru', name: 'Russia', ru: 'Россия', uk: 'Росія' },
      { code: 'us', name: 'United States', ru: 'США', uk: 'США' },
      { code: 'gb', name: 'United Kingdom', ru: 'Великобритания', uk: 'Велика Британія' },
      { code: 'de', name: 'Germany', ru: 'Германия', uk: 'Німеччина' },
      { code: 'fr', name: 'France', ru: 'Франция', uk: 'Франція' },
      { code: 'pl', name: 'Poland', ru: 'Польша', uk: 'Польща' },
      { code: 'kz', name: 'Kazakhstan', ru: 'Казахстан', uk: 'Казахстан' },
      { code: 'jp', name: 'Japan', ru: 'Япония', uk: 'Японія' },
      { code: 'kr', name: 'South Korea', ru: 'Южная Корея', uk: 'Південна Корея' },
      { code: 'br', name: 'Brazil', ru: 'Бразилия', uk: 'Бразилія' },
      { code: 'es', name: 'Spain', ru: 'Испания', uk: 'Іспанія' },
      { code: 'it', name: 'Italy', ru: 'Италия', uk: 'Італія' },
      { code: 'tr', name: 'Turkey', ru: 'Турция', uk: 'Туреччина' },
      { code: 'global', name: 'Global', ru: 'Мир', uk: 'Світ' }
    ];
    var getCountryLabel = (code) => {
      const lang = (localStorage.getItem('riff_ui_lang') || 'en').toLowerCase();
      const c = CHART_COUNTRIES.find(x => x.code === code) || CHART_COUNTRIES[0];
      return (lang === 'ru' && c.ru) ? c.ru : ((lang === 'uk' && c.uk) ? c.uk : c.name);
    };

    var currentTopChartTracks = [];
    var currentHomeCategoryType = null;

    var closeSpHomeCategory = () => {
      currentHomeCategoryType = null;
      const catEl = document.getElementById('sp-category-detail');
      const spHome = document.getElementById('sp-home');
      if (catEl) catEl.classList.add('hidden');
      if (spHome) spHome.classList.remove('hidden');
    };
    window.closeSpHomeCategory = closeSpHomeCategory;

    var openSpHomeCategory = (secId) => {
      if (secId === 'sp-trend-sec') {
        if (typeof toggleHomeCompactSection === 'function') {
          toggleHomeCompactSection(secId);
        }
        return;
      }
      const spHome = document.getElementById('sp-home');
      const discoverHome = document.getElementById('discover-home') || spHome?.parentElement;
      if (!spHome || !discoverHome) return;

      let catEl = document.getElementById('sp-category-detail');
      if (!catEl) {
        catEl = document.createElement('div');
        catEl.id = 'sp-category-detail';
        catEl.className = 'sp-category-detail hidden';
        catEl.innerHTML = `
          <div class="artist-category-header">
            <button type="button" class="btn-icon-pill btn-back-artist-cat" id="btn-back-sp-cat" title="Back" aria-label="Back">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
            </button>
            <div class="artist-category-info">
              <h2 class="artist-category-title" id="sp-category-title"></h2>
              <span class="artist-category-sub" id="sp-category-sub"></span>
            </div>
          </div>
          <div class="artist-category-body">
            <div class="tracks-list" id="sp-cat-tracks-list"></div>
            <div class="sp-cat-cards-grid hidden" id="sp-cat-cards-grid"></div>
          </div>
        `;
        discoverHome.appendChild(catEl);
        catEl.querySelector('#btn-back-sp-cat')?.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          closeSpHomeCategory();
        });
      }

      currentHomeCategoryType = secId;
      spHome.classList.add('hidden');
      catEl.classList.remove('hidden');

      const titleEl = catEl.querySelector('#sp-category-title');
      const subEl = catEl.querySelector('#sp-category-sub');
      const tracksEl = catEl.querySelector('#sp-cat-tracks-list');
      const gridEl = catEl.querySelector('#sp-cat-cards-grid');

      if (secId === 'sp-quick-sec') {
        if (titleEl) titleEl.textContent = t('Jump back in') || 'Recently played';
        const recent = (state.history || []).filter(Boolean).slice(0, 50);
        if (subEl) subEl.textContent = `${recent.length} tracks`;
        if (gridEl) gridEl.classList.add('hidden');
        if (tracksEl) {
          tracksEl.classList.remove('hidden');
          renderTracks(tracksEl, recent, 'history');
        }
      } else if (secId === 'sp-trend-sec') {
        if (titleEl) titleEl.textContent = t('Trending now') || 'Trending now';
        const rawCurated = safeJson('riff_trending_cache_v3', null);
        const memTrend = window.HomeCache && window.HomeCache.get('home_trending_v3');
        const cached = (memTrend && Array.isArray(memTrend.tracks) ? memTrend.tracks : null) || (rawCurated && Array.isArray(rawCurated.tracks) ? rawCurated.tracks : null) || (window.HomeCache && window.HomeCache.get('home_trending')) || safeJson('riff_trending_cache', null)?.tracks || [];
        if (subEl) subEl.textContent = `${cached.length} tracks`;
        if (gridEl) gridEl.classList.add('hidden');
        if (tracksEl) {
          tracksEl.classList.remove('hidden');
          renderTracks(tracksEl, cached, 'search');
        }
      } else if (secId === 'sp-chart-sec') {
        if (titleEl) titleEl.textContent = t('Top chart') || 'Top chart';
        if (subEl) subEl.textContent = `${currentTopChartTracks.length} tracks`;
        if (gridEl) gridEl.classList.add('hidden');
        if (tracksEl) {
          tracksEl.classList.remove('hidden');
          renderTracks(tracksEl, currentTopChartTracks, 'search');
        }
      } else if (secId === 'sp-made-sec') {
        if (titleEl) titleEl.textContent = t('For you') || 'For you';
        if (subEl) subEl.textContent = 'For you & Daily Mixes';
        if (tracksEl) tracksEl.classList.add('hidden');
        if (gridEl) {
          gridEl.classList.remove('hidden');
          gridEl.innerHTML = '';
          const srcRow = document.getElementById('sp-made');
          if (srcRow) {
            Array.from(srcRow.children).forEach(card => {
              const clone = card.cloneNode(true);
              clone.addEventListener('click', () => card.click());
              gridEl.appendChild(clone);
            });
          }
        }
      } else if (secId === 'sp-artists-sec') {
        if (titleEl) titleEl.textContent = t('Favorite artists') || 'Favorite artists';
        const artists = getFavoriteArtistsList();
        if (subEl) subEl.textContent = `${artists.length} artists`;
        if (tracksEl) tracksEl.classList.add('hidden');
        if (gridEl) {
          gridEl.classList.remove('hidden');
          gridEl.innerHTML = '';
          artists.forEach(a => gridEl.appendChild(buildFavArtistCircleCard(a, false, 0, true)));
        }
      }

      const scrollParent = document.querySelector('.main-content');
      if (scrollParent) scrollParent.scrollTop = 0;
    };

    var upgradeSpRowCards = (row) => {
      if (!row) return;
      row.querySelectorAll('.sp-card').forEach((card, idx) => {
        card.style.setProperty('--elem-idx', String(idx));
        const badge = card.querySelector('.sp-trend-listeners');
        const subEl = card.querySelector('.sp-card-sub');
        if (badge && subEl && !subEl.classList.contains('sp-card-sub-split')) {
          const viewsTxt = badge.textContent.trim();
          const artistTxt = subEl.textContent.trim();
          subEl.classList.add('sp-card-sub-split');
          subEl.classList.remove('sp-fade');
          subEl.innerHTML = `
            <span class="sp-card-sub-artist">${escapeHtml(artistTxt)}</span>
            <span class="sp-card-sub-views"><svg viewBox="0 0 24 24" width="10" height="10" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg><span>${escapeHtml(viewsTxt)}</span></span>
          `;
          badge.remove();
        }
      });
    };

    var chartLoadToken = 0;
    var chartLoadInFlight = false;
    var chartRetryCount = 0;
    var loadCountryChart = async (force = false) => {
      const row = document.getElementById('sp-chart');
      if (!row) return;
      const port = state.serverPort || 38472;
      const cacheKey = 'home_chart_riff_v1';
      const rawLocalChart = safeJson('riff_top_chart_cache_v1', null);
      const localTracks = rawLocalChart && Array.isArray(rawLocalChart.tracks) && rawLocalChart.tracks.length > 0 ? rawLocalChart.tracks : null;
      const localFresh = Boolean(localTracks && rawLocalChart.ts && (Date.now() - rawLocalChart.ts < 6 * 3600 * 1000));
      const memCached = !force && window.HomeCache && window.HomeCache.get(cacheKey, 6 * 3600 * 1000);
      const cached = (memCached && Array.isArray(memCached) && memCached.length > 0) ? memCached : (!force && localTracks ? localTracks : null);
      if (cached && cached.length > 0) {
        currentTopChartTracks = cached;
        row._lastHomeSig = '';
        renderTrendingCards(row, cached);
        if ((memCached && memCached.length > 0) || localFresh) return;
      }
      if (chartLoadInFlight && !force) return;
      chartLoadInFlight = true;
      const myToken = ++chartLoadToken;
      const hasPopulatedChart = Boolean(row.querySelector('.sp-card, .home-compact-row'));
      if (!hasPopulatedChart && (row.children.length === 0 || force)) {
        row._lastHomeSig = '';
        row.classList.remove('home-compact-grid');
        row.classList.add('sp-row', 'hd-row', 'sp-chart-row');
        let skelHtml = '';
        for (let si = 0; si < 6; si++) {
          skelHtml += '<div class="riff-skel-album-card"><div class="riff-skel-album-cover"></div><div class="riff-skel-line" style="width:76%;height:12px;margin-top:8px;"></div><div class="riff-skel-line" style="width:52%;height:10px;margin-top:4px;"></div></div>';
        }
        row.innerHTML = skelHtml;
      }
      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/top-chart${force ? '?force=1' : ''}`, {
          signal: AbortSignal.timeout(12000)
        }).then(r => r.json());
        if (myToken !== chartLoadToken) return;
        if (res && res.success && Array.isArray(res.tracks) && res.tracks.length > 0) {
          chartRetryCount = 0;
          currentTopChartTracks = res.tracks;
          if (window.HomeCache) window.HomeCache.set(cacheKey, res.tracks);
          try {
            localStorage.setItem('riff_top_chart_cache_v1', JSON.stringify({ ts: Date.now(), tracks: res.tracks }));
          } catch (_) {}
          row._lastHomeSig = '';
          renderTrendingCards(row, res.tracks);
          return;
        }
        throw new Error('Empty chart');
      } catch (_) {
        if (myToken !== chartLoadToken) return;
        if (row.querySelector('.sp-card, .home-compact-row')) return;
        if (chartRetryCount < 3) {
          chartRetryCount++;
          setTimeout(() => loadCountryChart(false), 1500);
          return;
        }
        row.innerHTML = '<div class="my-wave-retry-container" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 10px;color:var(--md-sys-color-on-surface-variant);font-size:13px;"><span>Could not load chart</span><button type="button" class="btn-outline-pill" id="btn-retry-top-chart" style="height:30px;padding:0 12px;font-size:12px;border-radius:8px;">Retry</button></div>';
        row.querySelector('#btn-retry-top-chart')?.addEventListener('click', () => {
          chartRetryCount = 0;
          loadCountryChart(true);
        });
      } finally {
        if (myToken === chartLoadToken) chartLoadInFlight = false;
      }
    };
    window.loadCountryChart = loadCountryChart;
    loadCountryChart(false);

    var COMM_TTL_MS = 6 * 60 * 60 * 1000;
    var COMM_RECENT_IDS_KEY = 'riff_comm_recent_ids';
    var COMM_RECENT_MAX = 60;
    var SIM_RECENT_SEEDS_KEY = 'riff_similar_recent_seeds';
    var SIM_RECENT_MAX = 15;
    var commLoadToken = 0;
    var hdInFlight = false;
    var commPageCounter = 0;

    var getLocalDayKey = () => {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };

    var hashStr32 = (str) => {
      let h = 2166136261 >>> 0;
      const s = String(str || '');
      for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
      }
      return h >>> 0;
    };

    var readRecentCommIds = () => {
      const arr = safeArray(COMM_RECENT_IDS_KEY);
      return arr.filter(x => typeof x === 'string' && x.trim()).map(x => x.trim().toLowerCase()).slice(-COMM_RECENT_MAX);
    };

    var recordRecentCommIds = (playlists) => {
      if (!Array.isArray(playlists) || playlists.length === 0) return;
      const cur = readRecentCommIds();
      const set = new Set(cur);
      const next = cur.slice();
      for (const pl of playlists) {
        const id = String((pl && (pl.playlistId || pl.browseId)) || '').trim().toLowerCase();
        if (!id) continue;
        if (set.has(id)) {
          const idx = next.indexOf(id);
          if (idx !== -1) next.splice(idx, 1);
        } else {
          set.add(id);
        }
        next.push(id);
      }
      try {
        localStorage.setItem(COMM_RECENT_IDS_KEY, JSON.stringify(next.slice(-COMM_RECENT_MAX)));
      } catch (_) {}
    };

    var readRecentSimSeeds = () => {
      const arr = safeArray(SIM_RECENT_SEEDS_KEY);
      return arr.filter(x => typeof x === 'string' && x.trim()).map(x => x.trim().toLowerCase()).slice(-SIM_RECENT_MAX);
    };

    var recordRecentSimSeed = (seedKey, maxCap = SIM_RECENT_MAX) => {
      const clean = String(seedKey || '').trim().toLowerCase();
      if (!clean) return;
      const cur = readRecentSimSeeds().filter(x => x !== clean);
      cur.push(clean);
      try {
        localStorage.setItem(SIM_RECENT_SEEDS_KEY, JSON.stringify(cur.slice(-Math.max(1, maxCap))));
      } catch (_) {}
    };

    var formatCommViewsOnly = (pl) => {
      const num = parseCommViewsCount(pl && (pl.viewCount || pl.views));
      if (num > 0) {
        let compact = String(num);
        try {
          compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: num >= 1e6 ? 1 : 0 }).format(num);
        } catch (_) {
          if (num >= 1e6) compact = (num / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
          else if (num >= 1e3) compact = Math.round(num / 1e3) + 'K';
        }
        return `${compact} views`;
      }
      if (pl && typeof pl.views === 'string') {
        const cleaned = pl.views.split(/[•·]/)[0].trim();
        if (cleaned) return cleaned;
      }
      if (pl && Number(pl.trackCount) > 0) return `${Number(pl.trackCount)} tracks`;
      if (pl && pl.author && pl.author !== 'Community') return String(pl.author).trim();
      return 'Playlist';
    };

    var CLIENT_COLLISION_RE = /(?:\bo\.?s\.?t\.?\b|\boriginal\s+(?:game\s+|motion\s+picture\s+)?(?:soundtrack|score)\b|\bsoundtrack\b|\bgame\s+(?:music|theme|soundtrack|ost|audio|songs)\b|\bvideo\s*game\b|\bgameplay\b|\bboss\s+theme\b|\bbattle\s+theme\b|\bmenu\s+music\b|\bloading\s+screen\b|\bbgm\b|\bsfx\b|\bsound\s+effects?\b|\broulette\b|\bundertale\b|\bminecraft\b|\broblox\b|\bfnf\b|\bfnaf\b|\bgeometry\s+dash\b|\bterraria\b|\bgenshin\b|\bvalorant\b|\bfortnite\b|\bopening\s+theme\b|\bending\s+theme\b|\banime\s+(?:op|ed|opening|ending)\b|\bkaraoke\b|\b8[\s-]?bit\b|\bchiptune\b|\bringtone\b|\bpodcast\b|\baudiobook\b|\basmr\b|\bwhite\s+noise\b|\brain\s+sounds?\b|\btutorial\b|\breview\b|\breaction\b|\bwalkthrough\b|\bplaythrough\b|\bspeedrun\b|\btrailer\b|\bteaser\b|саундтрек|игров(?:ая|ой)\s+музык|меню\s+музык|босс\s+тем|из\s+игр[ы]?)/i;
    var CLIENT_EDIT_NOISE_RE = /(?:\btik\s*tok\s*(?:slowed|sped|remix|hits|songs|edit)\b|\bslowed\s*(?:\+|&|and|n)?\s*reverb\b|\bsped\s*up\b|\bnightcore\b)/i;

    var isClientCommunityNoise = (pl, seedCorpus = '') => {
      if (!pl || !pl.title) return true;
      const text = `${pl.title || ''} ${pl.author || ''} ${pl.description || ''}`;
      const corpus = String(seedCorpus || '').toLowerCase();
      if (CLIENT_COLLISION_RE.test(text)) {
        const m = text.toLowerCase().match(CLIENT_COLLISION_RE);
        const term = m && m[0] ? m[0].trim() : '';
        if (!term || !corpus.includes(term)) return true;
      }
      if (CLIENT_EDIT_NOISE_RE.test(text) && !CLIENT_EDIT_NOISE_RE.test(corpus)) return true;
      return false;
    };

    var hdShuffleArray = (items) => {
      const arr = Array.isArray(items) ? items.slice() : [];
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
      }
      return arr;
    };

    var upgradeCommImgUrl = (raw, size) => {
      if (!raw || typeof raw !== 'string') return '';
      let u = raw.trim();
      if (!u) return '';
      if (u[0] === '/' && u[1] === '/') u = 'https:' + u;
      u = u.replace(/=w\d+-h\d+[^?&#]*/i, `=w${size}-h${size}-l90-rj`);
      u = u.replace(/=s\d+([^?&#]*)/i, `=s${size}$1`);
      if (/i\.ytimg\.com\/vi\/[^/]+\/(?:default|mqdefault|sddefault)\.jpg/i.test(u)) {
        u = u.replace(/\/(?:default|mqdefault|sddefault)\.jpg/i, '/hqdefault.jpg');
      }
      return u;
    };

    var parseCommViewsCount = (str) => {
      if (typeof str === 'number') return Number.isFinite(str) && str > 0 ? Math.round(str) : 0;
      if (!str) return 0;
      if (typeof window.parseListenerCount === 'function') return window.parseListenerCount(str);
      const s = String(str).replace(/[\u00a0\u202f\s]+/g, ' ').trim();
      if (!s) return 0;
      const m = s.match(/(?<![\d.,])(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d{1,3}(?:\s\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?)(?!\d)(?:\s*(k|m|b|t|тыс\.?|тис\.?|млн\.?|млрд\.?|трлн\.?|thousand|million|billion|trillion)(?![a-zа-яё]))?/i);
      if (!m) return 0;
      let numStr = m[1].trim();
      const suf = (m[2] || '').toLowerCase().replace(/\.$/, '');
      let mult = 1;
      if (suf === 'k' || suf === 'тыс' || suf === 'тис' || suf === 'thousand') mult = 1e3;
      else if (suf === 'm' || suf === 'млн' || suf === 'million') mult = 1e6;
      else if (suf === 'b' || suf === 'млрд' || suf === 'billion') mult = 1e9;
      else if (suf === 't' || suf === 'трлн' || suf === 'trillion') mult = 1e12;
      if (/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(numStr)) numStr = numStr.replace(/,/g, '');
      else if (/^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(numStr)) numStr = numStr.replace(/\./g, '').replace(',', '.');
      else if (/^\d{1,3}(?:\s\d{3})+(?:[.,]\d+)?$/.test(numStr)) numStr = numStr.replace(/\s+/g, '').replace(',', '.');
      else numStr = numStr.replace(/\s+/g, '').replace(',', '.');
      const num = parseFloat(numStr);
      return Number.isFinite(num) && num > 0 ? Math.round(num * mult) : 0;
    };

    var getCommunityTastePayload = () => {
      const region = detectUserMusicRegion();
      const artistWeights = new Map();
      const artistDisplay = new Map();
      const artistTracks = new Map();
      const addArtist = (rawArtist, weight, rawTitle) => {
        if (!rawArtist || typeof rawArtist !== 'string') return;
        const primary = rawArtist
          .replace(/\s*-\s*Topic$/i, '')
          .replace(/\bVEVO$/i, '')
          .split(/[,;&\/×]|\s+(?:feat\.?|ft\.?|with|x)\s+/i)[0]
          .trim();
        if (!primary || primary.length < 2) return;
        const low = primary.toLowerCase();
        if (/^(?:unknown\s+artist|various\s+artists|unknown|community)$/i.test(low)) return;
        artistWeights.set(low, (artistWeights.get(low) || 0) + weight);
        if (!artistDisplay.has(low)) artistDisplay.set(low, primary);
        if (rawTitle && typeof rawTitle === 'string') {
          const cleanTitle = rawTitle.replace(/\s*[\(\[][^\)\]]*[\)\]]/g, '').trim();
          if (cleanTitle && cleanTitle.length >= 2 && cleanTitle.length <= 42) {
            if (!artistTracks.has(low)) artistTracks.set(low, []);
            const arr = artistTracks.get(low);
            if (!arr.includes(cleanTitle) && arr.length < 4) arr.push(cleanTitle);
          }
        }
      };

      const favs = Array.isArray(state.favorites) ? state.favorites : [];
      const hist = Array.isArray(state.history) ? state.history.slice(0, 80) : [];
      const pls = Array.isArray(state.playlists) ? state.playlists : [];
      const locals = Array.isArray(state.localTracks) ? state.localTracks.slice(0, 100) : [];

      favs.forEach(tr => tr && addArtist(tr.artist || tr.uploader, 3, tr.title));
      hist.forEach(tr => tr && addArtist(tr.artist || tr.uploader, 2, tr.title));
      let plTrackBudget = 160;
      for (const pl of pls) {
        if (!pl || !Array.isArray(pl.tracks)) continue;
        for (const tr of pl.tracks) {
          if (plTrackBudget-- <= 0) break;
          if (tr) addArtist(tr.artist || tr.uploader, 1.5, tr.title);
        }
        if (plTrackBudget <= 0) break;
      }
      locals.forEach(tr => tr && addArtist(tr.artist || tr.uploader, 1, tr.title));

      const allRanked = [...artistWeights.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 28)
        .map(([k]) => ({ key: k, name: artistDisplay.get(k), tracks: artistTracks.get(k) || [] }))
        .filter(x => x.name);

      const dayKey = getLocalDayKey();
      const dayShift = allRanked.length > 1 ? (hashStr32(dayKey) % allRanked.length) : 0;
      const picked = [];
      if (allRanked.length <= 8) {
        allRanked.forEach(x => picked.push(x));
      } else {
        const stride = Math.max(1, Math.floor(allRanked.length / 6));
        const usedIdx = new Set();
        for (let i = 0; i < 8 && picked.length < 8; i++) {
          let idx = (dayShift + i * stride) % allRanked.length;
          while (usedIdx.has(idx)) idx = (idx + 1) % allRanked.length;
          usedIdx.add(idx);
          picked.push(allRanked[idx]);
        }
      }

      const topArtists = picked.map(x => x.name);
      const seedPairs = picked
        .filter(x => x.tracks.length > 0)
        .map(x => ({
          artist: x.name,
          track: x.tracks[(hashStr32(dayKey + x.key)) % x.tracks.length]
        }));

      const vibeCorpus = [
        ...pls.map(p => (p && p.name) || ''),
        ...favs.slice(0, 40).map(tr => `${(tr && tr.title) || ''} ${(tr && tr.artist) || ''}`),
        ...hist.slice(0, 40).map(tr => `${(tr && tr.title) || ''} ${(tr && tr.artist) || ''}`)
      ].join(' ').toLowerCase();

      const vibeRules = [
        { re: /\b(?:phonk|фонк|drift\s*phonk|memphis)\b/i, tag: 'phonk' },
        { re: /\b(?:hyperpop|гиперпоп|glitchcore)\b/i, tag: 'hyperpop' },
        { re: /\b(?:post[\s-]?punk|пост[\s-]?панк|coldwave)\b/i, tag: 'post punk' },
        { re: /\b(?:breakcore|брейккор|dnb|drum\s*(?:and|&|n)\s*bass)\b/i, tag: 'breakcore dnb' },
        { re: /\b(?:shoegaze|шугейз|dream\s*pop)\b/i, tag: 'shoegaze' },
        { re: /\b(?:pluggnb|rage\s*rap|opium|underground\s*rap)\b/i, tag: 'underground rap' },
        { re: /\b(?:metal|метал|nu\s*metal|metalcore|deathcore)\b/i, tag: 'metal' },
        { re: /\b(?:rock|рок|alt\s*rock|grunge|punk|панк)\b/i, tag: 'alt rock' },
        { re: /\b(?:indie|инди)\b/i, tag: 'indie' },
        { re: /\b(?:techno|техно|house|хаус|electronic|edm|rave)\b/i, tag: 'electronic' },
        { re: /\b(?:synthwave|retrowave|darkwave)\b/i, tag: 'synthwave' },
        { re: /\b(?:drill|дрилл|grime|trap|трэп)\b/i, tag: 'trap' },
        { re: /\b(?:r&b|rnb|soul)\b/i, tag: 'alt r&b' },
        { re: /\b(?:jazz|джаз)\b/i, tag: 'jazz' },
        { re: /\b(?:рэп|русский\s*рэп|хип[\s-]?хоп)\b/i, tag: 'русский рэп' }
      ];

      const vibes = [];
      for (const rule of vibeRules) {
        if (rule.re.test(vibeCorpus) && !vibes.includes(rule.tag)) {
          vibes.push(rule.tag);
          if (vibes.length >= 3) break;
        }
      }

      if (topArtists.length === 0 && vibes.length === 0) {
        topArtists.push('ONDA ANDAR', '2hollis', 'урал гайсин');
      }

      const tasteKey = [
        dayKey,
        region,
        ...topArtists.map(a => a.toLowerCase()),
        ...vibes.map(v => v.toLowerCase())
      ].join('|');

      const seedCorpus = [
        ...topArtists,
        ...vibes,
        ...seedPairs.map(p => p.track)
      ].join(' ');

      return { artists: topArtists, seedPairs, vibes, region, dayKey, tasteKey, seedCorpus };
    };

    var HD_CACHE_KEY = window.HOME_DISCOVERY_CACHE_KEY || 'riff_home_discovery_cache_v3';
    var HD_TTL_MS = window.HOME_DISCOVERY_TTL_MS || (6 * 3600 * 1000);
    var HD_FRESH_DROPS_TTL_MS = 2 * 3600 * 1000;
    window.HOME_DISCOVERY_CACHE_KEY = HD_CACHE_KEY;
    window.HOME_DISCOVERY_TTL_MS = HD_TTL_MS;
    var HD_REQ_TIMEOUT_MS = 20000;
    var HD_PLAY_ICON = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke-width="1.5" class="solar solar-play-bold"><path d="M20.4086 9.35258C22.5305 10.5065 22.5305 13.4935 20.4086 14.6474L7.59662 21.6145C5.53435 22.736 3 21.2763 3 18.9671L3 5.0329C3 2.72368 5.53435 1.26402 7.59661 2.38548L20.4086 9.35258Z" fill="currentColor"/></svg>';
    var HD_PAUSE_ICON = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke-width="1.5" class="solar solar-pause-bold"><path d="M2 6C2 4.11438 2 3.17157 2.58579 2.58579C3.17157 2 4.11438 2 6 2C7.88562 2 8.82843 2 9.41421 2.58579C10 3.17157 10 4.11438 10 6V18C10 19.8856 10 20.8284 9.41421 21.4142C8.82843 22 7.88562 22 6 22C4.11438 22 3.17157 22 2.58579 21.4142C2 20.8284 2 19.8856 2 18V6Z" fill="currentColor"/><path d="M14 6C14 4.11438 14 3.17157 14.5858 2.58579C15.1716 2 16.1144 2 18 2C19.8856 2 20.8284 2 21.4142 2.58579C22 3.17157 22 4.11438 22 6V18C22 19.8856 22 20.8284 21.4142 21.4142C20.8284 22 19.8856 22 18 22C16.1144 22 15.1716 22 14.5858 21.4142C14 20.8284 14 19.8856 14 18V6Z" fill="currentColor"/></svg>';
    var HD_ADD_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12.75 6C12.75 5.58579 12.4142 5.25 12 5.25C11.5858 5.25 11.25 5.58579 11.25 6V11.25H6C5.58579 11.25 5.25 11.5858 5.25 12C5.25 12.4142 5.58579 12.75 6 12.75H11.25V18C11.25 18.4142 11.5858 18.75 12 18.75C12.4142 18.75 12.75 18.4142 12.75 18V12.75H18C18.4142 12.75 18.75 12.4142 18.75 12C18.75 11.5858 18.4142 11.25 18 11.25H12.75V6Z"/></svg>';
    var commResetBusy = false;
    var hdLazyState = {
      similar: { loading: false, page: 0, emptyStreak: 0, exhausted: false, seedArtist: '', items: [], seenNames: new Set(), expandedSeeds: new Set() },
      somethingNew: { loading: false, page: 0, emptyStreak: 0, exhausted: false, items: [], seenIds: new Set(), seenKeys: new Set() }
    };

    var hdFetchJson = (url, options = {}, timeoutMs = HD_REQ_TIMEOUT_MS) => {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      return fetch(url, Object.assign({}, options, { signal: ctrl.signal }))
        .then(r => r.json())
        .finally(() => clearTimeout(timer));
    };

    var syncHdTrackCardPlayButtons = () => {
      const curTrack = state.currentTrack;
      const curKey = curTrack ? ((typeof getTrackCanonicalId === 'function' ? getTrackCanonicalId(curTrack) : '') || curTrack.id || '') : '';
      const audioEl = (typeof el !== 'undefined' && el.nativeAudio) || document.getElementById('native-audio');
      const fading = typeof isPauseFading !== 'undefined' && isPauseFading;
      const activePlaying = Boolean((state.isPlaying || (audioEl && !audioEl.paused && !audioEl.ended)) && !fading);
      document.querySelectorAll('#sp-something-new .hd-play-btn[data-track-key]').forEach((btn) => {
        const isCurrent = Boolean(curKey && btn.dataset.trackKey === curKey);
        const showPause = isCurrent && activePlaying;
        btn.classList.toggle('is-playing', showPause);
        btn.innerHTML = showPause ? HD_PAUSE_ICON : HD_PLAY_ICON;
        const lbl = showPause ? (typeof t === 'function' ? t('Pause') : 'Pause') : (typeof t === 'function' ? t('Play') : 'Play');
        btn.title = lbl;
        btn.setAttribute('aria-label', lbl);
      });
    };
    window.syncHdTrackCardPlayButtons = syncHdTrackCardPlayButtons;

    var hdAudioEl = (typeof el !== 'undefined' && el.nativeAudio) || document.getElementById('native-audio');
    if (hdAudioEl && !hdAudioEl._hdPlaySyncBound) {
      hdAudioEl._hdPlaySyncBound = true;
      ['play', 'playing', 'pause', 'ended', 'loadedmetadata', 'emptied'].forEach((ev) => {
        hdAudioEl.addEventListener(ev, syncHdTrackCardPlayButtons, { passive: true });
      });
    }

    var updateDiscoveryRowArrows = (rowId, prevId, nextId) => {
      const row = document.getElementById(rowId);
      const prevBtn = document.getElementById(prevId);
      const nextBtn = document.getElementById(nextId);
      if (!row || !prevBtn || !nextBtn) return;
      const maxScroll = Math.max(0, row.scrollWidth - row.clientWidth);
      prevBtn.disabled = row.scrollLeft <= 2;
      nextBtn.disabled = maxScroll <= 2 || row.scrollLeft >= maxScroll - 2;
    };

    var updateCommunityArrows = () => {
      updateDiscoveryRowArrows('sp-community', 'btn-comm-prev', 'btn-comm-next');
      updateDiscoveryRowArrows('sp-something-new', 'btn-snew-prev', 'btn-snew-next');
      updateDiscoveryRowArrows('sp-similar-artists', 'btn-simart-prev', 'btn-simart-next');
    };

    var bindDiscoveryRowControls = (rowId, prevId, nextId, onNearEnd) => {
      const row = document.getElementById(rowId);
      const prevBtn = document.getElementById(prevId);
      const nextBtn = document.getElementById(nextId);
      if (!row || row._hdArrowsBound) return;
      row._hdArrowsBound = true;
      if (prevBtn) {
        prevBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const step = Math.max(340, Math.round(row.clientWidth * 0.78));
          row.scrollBy({ left: -step, behavior: 'smooth' });
        });
      }
      if (nextBtn) {
        nextBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const step = Math.max(340, Math.round(row.clientWidth * 0.78));
          row.scrollBy({ left: step, behavior: 'smooth' });
        });
      }
      let rowScrollRaf = 0;
      row.addEventListener('scroll', () => {
        if (rowScrollRaf) return;
        rowScrollRaf = requestAnimationFrame(() => {
          rowScrollRaf = 0;
          updateDiscoveryRowArrows(rowId, prevId, nextId);
          if (typeof onNearEnd === 'function' && row.scrollLeft > 0 && row.scrollWidth > row.clientWidth + 20 && row.scrollLeft + row.clientWidth >= row.scrollWidth - 280) {
            onNearEnd();
          }
        });
      }, { passive: true });
    };

    var readHomeDiscoveryCache = () => {
      const raw = safeJson(HD_CACHE_KEY, null);
      if (!raw || typeof raw !== 'object') return null;
      return {
        timestamp: Number(raw.timestamp) || 0,
        dayKey: typeof raw.dayKey === 'string' ? raw.dayKey : '',
        somethingNewTs: Number(raw.somethingNewTs) || 0,
        seedSignature: typeof raw.seedSignature === 'string' ? raw.seedSignature : '',
        seedArtist: typeof raw.seedArtist === 'string' ? raw.seedArtist : '',
        communityMade: Array.isArray(raw.communityMade) ? raw.communityMade : [],
        similarArtists: Array.isArray(raw.similarArtists) ? raw.similarArtists : [],
        somethingNew: Array.isArray(raw.somethingNew) ? raw.somethingNew : []
      };
    };

    var writeHomeDiscoveryCache = (data) => {
      const payload = {
        timestamp: Number(data.timestamp) || Date.now(),
        dayKey: typeof data.dayKey === 'string' && data.dayKey ? data.dayKey : getLocalDayKey(),
        somethingNewTs: Number(data.somethingNewTs) || Number(data.timestamp) || Date.now(),
        seedSignature: typeof data.seedSignature === 'string' ? data.seedSignature : '',
        seedArtist: typeof data.seedArtist === 'string' ? data.seedArtist : '',
        communityMade: Array.isArray(data.communityMade) ? data.communityMade : [],
        similarArtists: Array.isArray(data.similarArtists) ? data.similarArtists : [],
        somethingNew: Array.isArray(data.somethingNew) ? data.somethingNew : []
      };
      state.homeDiscovery = payload;
      if (typeof window.scheduleStorageWrite === 'function') {
        window.scheduleStorageWrite(HD_CACHE_KEY, () => payload, { delay: 900 });
      } else {
        try { localStorage.setItem(HD_CACHE_KEY, JSON.stringify(payload)); } catch (_) {}
      }
      return payload;
    };

    var isHomeDiscoveryCacheFresh = (cached, expectedSig = '') => {
      if (!cached || !cached.timestamp) return false;
      if (cached.dayKey !== getLocalDayKey()) return false;
      if (expectedSig && cached.seedSignature !== expectedSig) return false;
      if (Date.now() - cached.timestamp >= HD_TTL_MS) return false;
      return cached.communityMade.length > 0 && cached.similarArtists.length > 0;
    };

    var hdNormText = (str) => String(str || '')
      .toLowerCase()
      .replace(/\s*[\(\[][^\)\]]*[\)\]]/g, '')
      .replace(/[^\p{L}\p{N}\s]/gu, '')
      .replace(/\s+/g, ' ')
      .trim();

    var SIM_ARTIST_NOISE_RE = /(?:rofls?|рофл|clips?|клип(?:ы|а|ов)?|нарезк|стрим|twitch|реакц|reaction|мемы?|memes?|shorts|podcast|подкаст|reupload|highlights?|moments|fan\s*(?:page|channel|acc)|lyrics?|karaoke|ringtone|asmr|audiobook|gameplay|walkthrough|speedrun|interview|интервью|новости|tribute|cover\s*band|compilation|mixtape\s*channel|beats\s*channel|slowed|sped\s*up|nightcore|tiktok|тикто[кк]|архив|archive\s*channel|перезалив|слив[ы]?|озвучк|\bost\b|soundtrack)/i;
    var SIM_HANDLE_YEAR_RE = /^[a-zа-яё]{4,}(?:19\d{2}|20[0-2]\d)$/i;
    var isNoiseSimilarArtist = (raw) => {
      const cleaned = hdCleanPrimaryArtist(raw);
      if (!cleaned) return true;
      if (/^[\d\s\-_]+$/.test(cleaned)) return true;
      if (SIM_ARTIST_NOISE_RE.test(cleaned)) return true;
      if (SIM_HANDLE_YEAR_RE.test(cleaned.replace(/[_\-.]/g, ''))) return true;
      return false;
    };

    var hdCleanPrimaryArtist = (raw) => {
      if (!raw || typeof raw !== 'string') return '';
      const cleaned = raw
        .replace(/\s*-\s*Topic$/i, '')
        .replace(/\bVEVO$/i, '')
        .split(/[,;&\/×]|\s+(?:feat\.?|ft\.?|featuring|with|x)\s+/i)[0]
        .trim();
      if (!cleaned || cleaned.length < 2) return '';
      if (/^(?:unknown\s+artist|various\s+artists|unknown|community|topic)$/i.test(cleaned.toLowerCase())) return '';
      return cleaned;
    };

    var hdBuildKnownTrackSets = () => {
      const ids = new Set();
      const keys = new Set();
      const register = (tr) => {
        if (!tr) return;
        const cid = typeof getTrackCanonicalId === 'function' ? getTrackCanonicalId(tr) : '';
        if (cid) ids.add(String(cid).toLowerCase());
        if (tr.id) ids.add(String(tr.id).toLowerCase());
        const a = hdNormText(hdCleanPrimaryArtist(tr.artist || tr.uploader || ''));
        const tt = hdNormText(tr.title || '');
        if (a && tt) keys.add(a + '::' + tt);
        else if (tt) keys.add(tt);
      };
      (Array.isArray(state.favorites) ? state.favorites : []).forEach(register);
      (Array.isArray(state.localTracks) ? state.localTracks : []).forEach(register);
      (Array.isArray(state.playlists) ? state.playlists : []).forEach((pl) => {
        if (pl && Array.isArray(pl.tracks)) pl.tracks.forEach(register);
      });
      return { ids, keys };
    };

    var hdCompactTrack = (tr) => {
      const thumb = (typeof getTrackThumbUrl === 'function' ? getTrackThumbUrl(tr) : '') || tr.thumbnail || tr.cover || '';
      return {
        id: tr.id || '',
        title: tr.title || '',
        artist: tr.artist || tr.uploader || 'Unknown artist',
        album: tr.album || '',
        duration: tr.duration || 0,
        thumbnail: thumb,
        url: tr.url || '',
        platform: tr.platform || 'ytmusic',
        isExplicit: Boolean(tr.isExplicit),
        searchQuery: tr.searchQuery || ''
      };
    };

    var buildCommunityCardElement = (pl, idx) => {
      const card = document.createElement('div');
      card.className = 'hd-card comm-card';
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.style.setProperty('--elem-idx', String(idx));

      const coverWrap = document.createElement('div');
      coverWrap.className = 'hd-card-cover dm-cover-wrap comm-halftone-wrap';

      const htImg = document.createElement('img');
      htImg.className = 'mix-halftone-img';
      htImg.alt = '';
      htImg.decoding = 'async';
      htImg.setAttribute('aria-hidden', 'true');
      coverWrap.appendChild(htImg);

      let activeHalftoneUrls = [];
      let activeHalftoneSingle = true;
      const isPlaceholderCover = (u) => !u || /default_playlist|no_thumbnail|empty_playlist|playlist_placeholder|s\.ytimg\.com\/yts\/img/i.test(String(u));
      const renderFourTrackGrid = async () => {
        let thumbs4 = Array.isArray(pl.trackThumbnails) ? pl.trackThumbnails.filter(Boolean).slice(0, 4) : [];
        if (thumbs4.length < 4 && Array.isArray(pl.tracks) && pl.tracks.length > 0) {
          thumbs4 = pl.tracks.map(t => t && (t.thumbnail || t.cover)).filter(Boolean).slice(0, 4);
        }
        if (thumbs4.length < 4 && (pl.browseId || pl.playlistId) && state.serverPort) {
          try {
            const resp = await fetch(`http://127.0.0.1:${state.serverPort}/api/community-playlist-tracks?id=${encodeURIComponent(pl.browseId || pl.playlistId)}`).then(r => r.json()).catch(() => null);
            if (resp && Array.isArray(resp.tracks) && resp.tracks.length > 0) {
              const seenT = new Set();
              const collected = [];
              for (const tr of resp.tracks) {
                const tu = upgradeCommImgUrl((tr && (tr.thumbnail || tr.cover)) || '', 300);
                if (tu && !seenT.has(tu)) {
                  seenT.add(tu);
                  collected.push(tu);
                  if (collected.length >= 4) break;
                }
              }
              if (collected.length > 0) {
                while (collected.length < 4) collected.push(collected[collected.length % collected.length]);
                thumbs4 = collected.slice(0, 4);
                pl.trackThumbnails = thumbs4;
              }
            }
          } catch (_) {}
        }
        coverWrap.querySelectorAll('.hd-card-img, .comm-cover-grid, .cover-placeholder').forEach(n => n.remove());
        if (thumbs4.length >= 4) {
          activeHalftoneUrls = thumbs4.slice(0, 4);
          activeHalftoneSingle = false;
          const grid = document.createElement('div');
          grid.className = 'comm-cover-grid';
          thumbs4.slice(0, 4).forEach(u => {
            const gImg = document.createElement('img');
            gImg.src = u;
            gImg.alt = '';
            gImg.loading = 'lazy';
            gImg.decoding = 'async';
            grid.appendChild(gImg);
          });
          coverWrap.insertBefore(grid, coverWrap.firstChild);
          if (typeof window.applyMixHalftone === 'function') {
            window.applyMixHalftone(coverWrap, activeHalftoneUrls, { single: false });
          }
        } else {
          showCoverPlaceholder(coverWrap);
        }
      };

      const lastThumb = Array.isArray(pl.thumbnails) && pl.thumbnails.length > 0 ? pl.thumbnails[pl.thumbnails.length - 1] : '';
      const coverSrc = upgradeCommImgUrl(pl.thumbnail || lastThumb || '', 544);
      if (!isPlaceholderCover(coverSrc) && !(Array.isArray(pl.trackThumbnails) && pl.trackThumbnails.length >= 4 && !pl.thumbnail)) {
        activeHalftoneUrls = [coverSrc];
        activeHalftoneSingle = true;
        const img = document.createElement('img');
        img.className = 'hd-card-img';
        img.alt = pl.title || '';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.src = coverSrc;
        img.addEventListener('error', () => {
          img.remove();
          renderFourTrackGrid();
        });
        coverWrap.insertBefore(img, htImg);
        if (typeof window.applyMixHalftone === 'function') {
          window.applyMixHalftone(coverWrap, activeHalftoneUrls, { single: true });
        }
      } else {
        renderFourTrackGrid();
      }

      const titleEl = document.createElement('div');
      titleEl.className = 'hd-card-title sp-fade';
      titleEl.textContent = pl.title || 'Community Playlist';

      const subText = formatCommViewsOnly(pl);
      const subEl = document.createElement('div');
      subEl.className = 'hd-card-sub sp-fade';
      subEl.textContent = subText;

      card.appendChild(coverWrap);
      card.appendChild(titleEl);
      card.appendChild(subEl);

      const avatarSrc = upgradeCommImgUrl(pl.authorAvatar || '', 120);
      const openAction = () => {
        if (typeof openCommunityPlaylist === 'function') {
          openCommunityPlaylist(Object.assign({}, pl, {
            thumbnail: coverSrc,
            authorAvatar: avatarSrc,
            halftoneUrls: activeHalftoneUrls.slice(),
            halftoneSingle: activeHalftoneSingle
          }));
        }
      };
      card.addEventListener('click', openAction);
      card.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          openAction();
        }
      });
      return card;
    };

    var buildSimilarArtistCardElement = (artistObj, idx) => {
      const card = document.createElement('div');
      card.className = 'hd-artist-card';
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.style.setProperty('--elem-idx', String(idx));

      const avatarWrap = document.createElement('div');
      avatarWrap.className = 'hd-artist-avatar-wrap';
      const avatarSrc = upgradeCommImgUrl(artistObj.avatar || '', 300);
      if (avatarSrc) {
        const img = document.createElement('img');
        img.className = 'hd-artist-avatar';
        img.alt = artistObj.name;
        img.decoding = 'async';
        img.loading = idx < 6 ? 'eager' : 'lazy';
        img.src = avatarSrc;
        img.addEventListener('error', () => {
          img.remove();
          showCoverPlaceholder(avatarWrap);
        });
        avatarWrap.appendChild(img);
      } else {
        showCoverPlaceholder(avatarWrap);
      }

      const nameEl = document.createElement('div');
      nameEl.className = 'hd-artist-name';
      nameEl.textContent = artistObj.name;
      nameEl.title = artistObj.name;

      const subEl = document.createElement('div');
      subEl.className = 'hd-artist-sub';
      if (artistObj.fans && Number(artistObj.fans) > 0 && typeof formatCount === 'function') {
        subEl.textContent = `${formatCount(artistObj.fans)} ${typeof t === 'function' ? t('listeners') : 'listeners'}`;
      } else {
        subEl.textContent = typeof t === 'function' ? t('Artist') : 'Artist';
      }

      card.appendChild(avatarWrap);
      card.appendChild(nameEl);
      card.appendChild(subEl);

      const openAction = () => {
        if (typeof openArtistProfile === 'function') {
          openArtistProfile(artistObj.name);
        }
      };
      card.addEventListener('click', openAction);
      card.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          openAction();
        }
      });
      return card;
    };

    var buildSomethingNewCardElement = (tr, idx, queueRef) => {
      return spCard({
        cover: (typeof getTrackThumbUrl === 'function' ? getTrackThumbUrl(tr) : '') || tr.thumbnail || tr.cover || '',
        title: tr.title || 'Untitled',
        sub: cleanHomeTrackArtist(tr.artist || tr.uploader || ''),
        isExplicit: typeof isTrackExplicit === 'function' && isTrackExplicit(tr),
        onClick: () => {
          if (state.currentTrack && typeof isSameTrack === 'function' && isSameTrack(state.currentTrack, tr)) {
            if (typeof togglePlayPause === 'function') togglePlayPause();
            return;
          }
          if (typeof playTrack === 'function') {
            state.isRadioQueue = false;
            playTrack(tr, queueRef.slice(), idx, 'discover');
          }
        }
      });
    };

    var renderCommunityCards = (row, playlists) => {
      const sec = document.getElementById('sp-community-sec');
      if (!row || !sec) return;
      const list = Array.isArray(playlists) ? playlists.filter(p => p && p.title && (p.browseId || p.playlistId)).slice() : [];
      if (list.length === 0) {
        sec.hidden = true;
        sec.style.display = 'none';
        row.innerHTML = '';
        row._lastHomeSig = '';
        return;
      }
      sec.hidden = false;
      sec.style.display = '';
      const sig = list.map(p => p.playlistId || p.browseId).join(',');
      if (row._lastHomeSig === sig && row.children.length > 0) {
        updateDiscoveryRowArrows('sp-community', 'btn-comm-prev', 'btn-comm-next');
        return;
      }
      row._lastHomeSig = sig;
      row.innerHTML = '';
      const frag = document.createDocumentFragment();
      list.forEach((pl, idx) => {
        frag.appendChild(buildCommunityCardElement(pl, idx));
      });
      row.appendChild(frag);
      bindHorizontalWheel(row);
      refreshOverflowFades(row);
      requestAnimationFrame(() => updateDiscoveryRowArrows('sp-community', 'btn-comm-prev', 'btn-comm-next'));
    };

    var renderSimilarArtistsShelf = (seedArtist, artists) => {
      const sec = document.getElementById('sp-similar-artists-sec');
      const row = document.getElementById('sp-similar-artists');
      const titleNode = document.getElementById('sp-similar-artists-title');
      if (!sec || !row) return;
      const seenNames = new Set();
      const seenIds = new Set();
      const seedNorm = hdNormText(hdCleanPrimaryArtist(seedArtist || '')).replace(/\s+/g, '');
      const list = (Array.isArray(artists) ? artists : []).filter(a => {
        if (!a || !a.name) return false;
        if (isNoiseSimilarArtist(a.name)) return false;
        if (typeof isArtistBlocked === 'function' && isArtistBlocked(a.name)) return false;
        const nKey = hdNormText(hdCleanPrimaryArtist(a.name)).replace(/\s+/g, '');
        if (!nKey || (seedNorm && nKey === seedNorm) || seenNames.has(nKey)) return false;
        const aId = String(a.id || a.browseId || a.channelId || '').trim().toLowerCase();
        if (aId && seenIds.has(aId)) return false;
        seenNames.add(nKey);
        if (aId) seenIds.add(aId);
        return true;
      });
      if (list.length === 0) {
        sec.hidden = true;
        row.innerHTML = '';
        row._lastHomeSig = '';
        return;
      }
      if (titleNode) {
        const prefix = typeof t === 'function' ? t('Similar to') : 'Similar to';
        titleNode.textContent = seedArtist ? `${prefix} ${seedArtist}` : (typeof t === 'function' ? t('Similar artists') : 'Similar artists');
        updateTextFade(titleNode);
      }
      sec.hidden = false;
      const sig = (seedArtist || '') + '|' + list.map(a => a.name).join(',');
      if (row._lastHomeSig === sig && row.children.length > 0) {
        updateDiscoveryRowArrows('sp-similar-artists', 'btn-simart-prev', 'btn-simart-next');
        return;
      }
      row._lastHomeSig = sig;
      const st = hdLazyState.similar;
      st.loading = false;
      st.page = 0;
      st.emptyStreak = 0;
      st.exhausted = false;
      st.seedArtist = seedArtist || '';
      st.items = list.slice();
      st.seenNames = new Set();
      st.expandedSeeds = new Set();
      if (seedArtist) {
        st.seenNames.add(seedArtist.toLowerCase());
        st.expandedSeeds.add(seedArtist.toLowerCase());
      }
      list.forEach(a => {
        if (a && a.name) st.seenNames.add(a.name.toLowerCase());
      });
      row.innerHTML = '';
      const frag = document.createDocumentFragment();
      list.forEach((artistObj, idx) => {
        frag.appendChild(buildSimilarArtistCardElement(artistObj, idx));
      });
      row.appendChild(frag);
      bindHorizontalWheel(row);
      refreshOverflowFades(row);
      requestAnimationFrame(() => updateDiscoveryRowArrows('sp-similar-artists', 'btn-simart-prev', 'btn-simart-next'));
    };

    var renderSomethingNewShelf = (tracks) => {
      const sec = document.getElementById('sp-something-new-sec');
      const row = document.getElementById('sp-something-new');
      if (!sec || !row) return;
      const list = (Array.isArray(tracks) ? tracks : []).filter(tr => {
        if (!tr || !tr.title) return false;
        if (typeof isTrackBlocked === 'function' && isTrackBlocked(tr)) return false;
        if (typeof isArtistBlocked === 'function' && isArtistBlocked(tr.artist)) return false;
        if (typeof isTrackFailedOrUnavailable === 'function' && isTrackFailedOrUnavailable(tr)) return false;
        return Boolean((typeof getTrackThumbUrl === 'function' ? getTrackThumbUrl(tr) : '') || tr.thumbnail || tr.cover);
      }).slice(0, 16);
      if (list.length === 0) {
        sec.hidden = true;
        sec.style.display = 'none';
        row.innerHTML = '';
        row._lastHomeSig = '';
        return;
      }
      sec.hidden = false;
      sec.style.display = '';
      row.className = 'sp-row hd-row sp-fresh-row';
      const sig = 'fresh|' + list.map(tr => (tr.id || (tr.artist + ':' + tr.title)) + ':' + (tr.duration || 0)).join(',');
      if (row._lastHomeSig === sig && row.children.length > 0) {
        updateDiscoveryRowArrows('sp-something-new', 'btn-snew-prev', 'btn-snew-next');
        return;
      }
      row._lastHomeSig = sig;
      const st = hdLazyState.somethingNew;
      st.loading = false;
      st.page = 0;
      st.emptyStreak = 0;
      st.exhausted = false;
      st.items = list.slice();
      st.seenIds = new Set();
      st.seenKeys = new Set();
      list.forEach(tr => {
        const cid = typeof getTrackCanonicalId === 'function' ? String(getTrackCanonicalId(tr) || '').toLowerCase() : '';
        const tid = String(tr.id || '').toLowerCase();
        if (cid) st.seenIds.add(cid);
        if (tid) st.seenIds.add(tid);
        const aNorm = hdNormText(hdCleanPrimaryArtist(tr.artist || tr.uploader || ''));
        const tNorm = hdNormText(tr.title || '');
        const pk = aNorm && tNorm ? (aNorm + '::' + tNorm) : tNorm;
        if (pk) st.seenKeys.add(pk);
      });
      row.innerHTML = '';
      const frag = document.createDocumentFragment();
      list.forEach((tr, idx) => {
        const card = spCard({
          cover: (typeof getTrackThumbUrl === 'function' ? getTrackThumbUrl(tr) : '') || tr.thumbnail || tr.cover || '',
          title: tr.title || 'Untitled',
          sub: cleanHomeTrackArtist(tr.artist || tr.uploader || ''),
          isExplicit: typeof isTrackExplicit === 'function' && isTrackExplicit(tr),
          onClick: () => {
            if (state.currentTrack && typeof isSameTrack === 'function' && isSameTrack(state.currentTrack, tr)) {
              if (typeof togglePlayPause === 'function') togglePlayPause();
              return;
            }
            if (typeof playTrack === 'function') {
              state.isRadioQueue = false;
              playTrack(tr, list.slice(), idx, 'discover');
            }
          }
        });
        frag.appendChild(card);
      });
      row.appendChild(frag);
      bindHorizontalWheel(row);
      refreshOverflowFades(row);
      requestAnimationFrame(() => updateDiscoveryRowArrows('sp-something-new', 'btn-snew-prev', 'btn-snew-next'));
    };

    var fetchCommunityMadeList = async (taste, force) => {
      const port = state.serverPort || 38472;
      let pageRot = 0;
      try {
        pageRot = (parseInt(localStorage.getItem('riff_comm_page_rot') || '0', 10) + 1) % 8;
        localStorage.setItem('riff_comm_page_rot', String(pageRot));
      } catch (_) {}
      const rotSlice = (arr, step) => {
        if (!Array.isArray(arr) || arr.length <= 1) return Array.isArray(arr) ? arr.slice() : [];
        const off = step % arr.length;
        return arr.slice(off).concat(arr.slice(0, off));
      };
      const rotArtists = rotSlice(taste.artists, pageRot);
      const rotVibes = rotSlice(taste.vibes, pageRot);
      const recentIds = readRecentCommIds();
      const qs = new URLSearchParams();
      if (rotArtists.length > 0) qs.set('artists', rotArtists.join(','));
      if (rotVibes.length > 0) qs.set('vibes', rotVibes.join(','));
      if (Array.isArray(taste.seedPairs) && taste.seedPairs.length > 0) {
        qs.set('pairs', JSON.stringify(taste.seedPairs.slice(0, 8)));
      }
      if (recentIds.length > 0) qs.set('exclude', recentIds.join(','));
      if (taste.region) qs.set('region', taste.region);
      qs.set('page', String(pageRot));
      if (force) qs.set('refresh', '1');

      const seedPairs = Array.isArray(taste.seedPairs) ? taste.seedPairs : [];
      const fallbackMods = ['playlist', 'mix playlist', 'essentials', 'songs playlist'];
      let fallbackQ = '';
      if (rotArtists.length > 0) {
        const art = rotArtists[pageRot % rotArtists.length];
        fallbackQ = `${art} ${fallbackMods[pageRot % fallbackMods.length]}`;
      } else if (seedPairs.length > 0) {
        const pair = seedPairs[pageRot % seedPairs.length];
        fallbackQ = `${pair.artist} ${fallbackMods[pageRot % fallbackMods.length]}`;
      } else if (rotVibes.length > 0) {
        fallbackQ = `${rotVibes[0]} ${fallbackMods[pageRot % fallbackMods.length]}`;
      }
      const fallbackOffset = (pageRot % 3) * 6;
      const [commRes, fallbackRes] = await Promise.allSettled([
        hdFetchJson(`http://127.0.0.1:${port}/api/community-playlists?${qs.toString()}`, {}, HD_REQ_TIMEOUT_MS),
        fallbackQ
          ? hdFetchJson(`http://127.0.0.1:${port}/api/search?q=${encodeURIComponent(fallbackQ)}&platform=ytmusic&limit=14&offset=${fallbackOffset}`, {}, HD_REQ_TIMEOUT_MS)
          : Promise.resolve(null)
      ]);
      const combined = [];
      const seenKeys = new Set();
      const authorCounts = new Map();
      const recentSet = new Set(recentIds);
      const seedCorpus = taste.seedCorpus || [...rotArtists, ...rotVibes].join(' ');
      const pushList = (arr) => {
        if (!Array.isArray(arr)) return;
        for (const p of arr) {
          if (!p || !p.title || (!p.browseId && !p.playlistId)) continue;
          if (isClientCommunityNoise(p, seedCorpus)) continue;
          const k = String(p.playlistId || p.browseId).toLowerCase();
          if (seenKeys.has(k)) continue;
          const authorLow = String(p.author || '').trim().toLowerCase();
          if (authorLow && authorLow !== 'community' && authorLow !== 'unknown') {
            const cnt = authorCounts.get(authorLow) || 0;
            if (cnt >= 2) continue;
            authorCounts.set(authorLow, cnt + 1);
          }
          seenKeys.add(k);
          combined.push(Object.assign({}, p, { _isRecent: recentSet.has(k) }));
        }
      };
      if (commRes.status === 'fulfilled' && commRes.value && commRes.value.success) {
        pushList(commRes.value.playlists);
      }
      if (fallbackRes.status === 'fulfilled' && fallbackRes.value && fallbackRes.value.success) {
        pushList(fallbackRes.value.playlists);
      }
      const freshItems = combined.filter(p => !p._isRecent);
      const oldItems = combined.filter(p => p._isRecent);
      const ordered = [...hdShuffleArray(freshItems), ...hdShuffleArray(oldItems)];
      const result = ordered
        .slice(0, 16)
        .map(p => ({
          title: p.title || '',
          browseId: p.browseId || '',
          playlistId: p.playlistId || '',
          thumbnail: p.thumbnail || (Array.isArray(p.thumbnails) && p.thumbnails.length ? p.thumbnails[p.thumbnails.length - 1] : ''),
          author: p.author || '',
          authorAvatar: p.authorAvatar || '',
          views: p.views || '',
          viewCount: p.viewCount || 0,
          trackCount: p.trackCount || 0
        }));
      if (result.length > 0) recordRecentCommIds(result);
      return result;
    };

    var loadMoreSimilarArtists = async () => {
      const st = hdLazyState.similar;
      const row = document.getElementById('sp-similar-artists');
      if (!row || st.loading || st.exhausted || st.items.length === 0) return;
      const nextSeedObj = st.items.find(a => a && a.name && !st.expandedSeeds.has(a.name.toLowerCase()));
      if (!nextSeedObj) {
        st.exhausted = true;
        return;
      }
      st.loading = true;
      st.page += 1;
      const nextSeed = nextSeedObj.name;
      st.expandedSeeds.add(nextSeed.toLowerCase());
      try {
        const port = state.serverPort || 38472;
        const blockedCheck = (name) => typeof isArtistBlocked === 'function' && isArtistBlocked(name);
        const followedRaw = safeArray('riff_favorite_artists');
        const followedSet = new Set();
        followedRaw.forEach(item => {
          const n = hdCleanPrimaryArtist(typeof item === 'string' ? item : (item && item.name) || '');
          if (n) followedSet.add(n.toLowerCase());
        });
        const [simApiRes, artistRes, ytmRes, vibeRes] = await Promise.allSettled([
          hdFetchJson(`http://127.0.0.1:${port}/api/artist/similar?name=${encodeURIComponent(nextSeed)}`, {}, HD_REQ_TIMEOUT_MS),
          hdFetchJson(`http://127.0.0.1:${port}/api/artist?name=${encodeURIComponent(nextSeed)}`, {}, HD_REQ_TIMEOUT_MS),
          hdFetchJson(`http://127.0.0.1:${port}/api/search?q=${encodeURIComponent(nextSeed + ' similar artists')}&platform=ytmusic&limit=14&offset=${st.page * 8}`, {}, HD_REQ_TIMEOUT_MS),
          hdFetchJson(`http://127.0.0.1:${port}/api/vibe`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ seeds: [nextSeed], history: [], favorites: [], platform: 'ytmusic', limit: 16 })
          }, HD_REQ_TIMEOUT_MS)
        ]);
        const freshMap = new Map();
        const addCand = (rawName, avatarFallback, fansFallback, rawId) => {
          const name = hdCleanPrimaryArtist(rawName);
          if (!name || isNoiseSimilarArtist(name)) return;
          const low = name.toLowerCase();
          const idClean = String(rawId || '').trim().toLowerCase();
          if (st.seenNames.has(low) || followedSet.has(low) || blockedCheck(name)) return;
          if (idClean && st.items.some(it => String((it && it.id) || '').trim().toLowerCase() === idClean)) return;
          if (!freshMap.has(low)) {
            freshMap.set(low, { id: idClean, name, avatar: avatarFallback || '', fans: Number(fansFallback) || 0 });
          } else {
            const ex = freshMap.get(low);
            if (!ex.avatar && avatarFallback) ex.avatar = avatarFallback;
            if (!ex.fans && fansFallback) ex.fans = Number(fansFallback) || 0;
            if (!ex.id && idClean) ex.id = idClean;
          }
        };
        if (simApiRes.status === 'fulfilled' && simApiRes.value && simApiRes.value.success && Array.isArray(simApiRes.value.artists)) {
          simApiRes.value.artists.forEach(item => {
            if (item && item.name) addCand(item.name, item.avatar || item.thumbnail || '', item.fans || item.nb_fan || 0, item.id || '');
          });
        }
        if (artistRes.status === 'fulfilled' && artistRes.value && artistRes.value.success && artistRes.value.artist) {
          const aObj = artistRes.value.artist;
          const rel = aObj.relatedArtists || aObj.similarArtists || aObj.related || [];
          if (Array.isArray(rel)) {
            rel.forEach(item => {
              if (typeof item === 'string') addCand(item, '', 0);
              else if (item && item.name) addCand(item.name, item.avatar || item.thumbnail || '', item.fans || item.nb_fan || 0);
            });
          }
        }
        if (ytmRes.status === 'fulfilled' && ytmRes.value && ytmRes.value.success && Array.isArray(ytmRes.value.tracks)) {
          ytmRes.value.tracks.forEach(tr => tr && addCand(tr.artist || tr.uploader || '', tr.thumbnail || tr.cover || '', 0));
        }
        if (vibeRes.status === 'fulfilled' && vibeRes.value && vibeRes.value.success && Array.isArray(vibeRes.value.tracks)) {
          vibeRes.value.tracks.forEach(tr => tr && addCand(tr.artist || tr.uploader || '', tr.thumbnail || tr.cover || '', 0));
        }
        const candidates = Array.from(freshMap.values()).slice(0, 8);
        const metaCache = safeJson('riff_artist_meta_cache', {});
        let metaDirty = false;
        const toFetch = [];
        candidates.forEach(c => {
          const hit = metaCache[c.name.toLowerCase()];
          if (hit && hit.avatar) {
            c.avatar = hit.avatar;
            if (hit.fans) c.fans = hit.fans;
          } else {
            toFetch.push(c);
          }
        });
        if (toFetch.length > 0) {
          await Promise.allSettled(toFetch.slice(0, 6).map(async (c) => {
            const r = await hdFetchJson(`http://127.0.0.1:${port}/api/artist?name=${encodeURIComponent(c.name)}`, {}, HD_REQ_TIMEOUT_MS);
            if (r && r.success && r.artist) {
              const av = r.artist.avatar || r.artist.banner || '';
              const fn = r.artist.fans || r.artist.nb_fan || 0;
              if (av) c.avatar = av;
              if (fn) c.fans = fn;
              metaCache[c.name.toLowerCase()] = {
                avatar: c.avatar || '',
                fans: c.fans || 0,
                plays: (metaCache[c.name.toLowerCase()] && metaCache[c.name.toLowerCase()].plays) || 0
              };
              metaDirty = true;
            }
          }));
        }
        if (metaDirty) {
          try { localStorage.setItem('riff_artist_meta_cache', JSON.stringify(metaCache)); } catch (_) {}
        }
        const frag = document.createDocumentFragment();
        let added = 0;
        for (const c of candidates) {
          const low = c.name.toLowerCase();
          if (st.seenNames.has(low)) continue;
          st.seenNames.add(low);
          const idx = st.items.length;
          st.items.push(c);
          frag.appendChild(buildSimilarArtistCardElement(c, idx));
          added++;
        }
        if (added > 0) {
          st.emptyStreak = 0;
          row.appendChild(frag);
          row._lastHomeSig = (st.seedArtist || '') + '|' + st.items.map(a => a.name).join(',');
        } else {
          st.emptyStreak += 1;
          if (st.emptyStreak >= 2 || st.page >= 6) st.exhausted = true;
        }
      } catch (_) {
        st.emptyStreak += 1;
        if (st.emptyStreak >= 2) st.exhausted = true;
      } finally {
        st.loading = false;
        requestAnimationFrame(() => updateDiscoveryRowArrows('sp-similar-artists', 'btn-simart-prev', 'btn-simart-next'));
      }
    };

    var loadMoreSomethingNew = async () => {
      const st = hdLazyState.somethingNew;
      const row = document.getElementById('sp-something-new');
      if (!row || st.loading || st.exhausted || st.items.length === 0) return;
      st.loading = true;
      st.page += 1;
      try {
        const port = state.serverPort || 38472;
        const taste = getCommunityTastePayload();
        const known = hdBuildKnownTrackSets();
        const year = new Date().getFullYear();
        const artists = taste.artists || [];
        const vibes = taste.vibes || [];
        const aPick = artists.length > 0 ? artists[st.page % artists.length] : '';
        const vPick = vibes.length > 0 ? vibes[st.page % vibes.length] : '';
        const qYtm = aPick
          ? `${aPick} type songs ${year}`
          : (vPick ? `${vPick} fresh tracks ${year}` : `new indie releases ${year}`);
        const qSc = vPick
          ? `${vPick} ${year}`
          : (aPick ? `${aPick} remix` : `fresh music ${year}`);
        const baseAvoid = typeof getWaveAvoid === 'function' ? getWaveAvoid() : [];
        const avoidList = Array.isArray(baseAvoid) ? baseAvoid.concat(Array.from(st.seenIds).slice(-40)) : baseAvoid;
        const settled = await Promise.allSettled([
          hdFetchJson(`http://127.0.0.1:${port}/api/vibe`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              history: (state.history || []).slice(0, 15),
              favorites: (state.favorites || []).slice(0, 15),
              platform: 'ytmusic',
              limit: 18,
              seeds: artists.slice(st.page % Math.max(1, artists.length), (st.page % Math.max(1, artists.length)) + 3),
              avoid: avoidList
            })
          }, HD_REQ_TIMEOUT_MS),
          hdFetchJson(`http://127.0.0.1:${port}/api/search?q=${encodeURIComponent(qYtm)}&platform=ytmusic&limit=14&offset=${st.page * 12}`, {}, HD_REQ_TIMEOUT_MS),
          hdFetchJson(`http://127.0.0.1:${port}/api/search?q=${encodeURIComponent(qSc)}&platform=soundcloud&limit=12&offset=${st.page * 10}`, {}, HD_REQ_TIMEOUT_MS)
        ]);
        const rawPool = [];
        settled.forEach(item => {
          if (item.status === 'fulfilled' && item.value && item.value.success && Array.isArray(item.value.tracks)) {
            rawPool.push(...item.value.tracks);
          }
        });
        const frag = document.createDocumentFragment();
        let added = 0;
        for (const tr of rawPool) {
          if (!tr || !tr.title) continue;
          if (typeof isTrackBlocked === 'function' && isTrackBlocked(tr)) continue;
          if (typeof isArtistBlocked === 'function' && isArtistBlocked(tr.artist)) continue;
          if (typeof isTrackFailedOrUnavailable === 'function' && isTrackFailedOrUnavailable(tr)) continue;
          const thumb = (typeof getTrackThumbUrl === 'function' ? getTrackThumbUrl(tr) : '') || tr.thumbnail || tr.cover || '';
          if (!thumb) continue;
          const cid = typeof getTrackCanonicalId === 'function' ? String(getTrackCanonicalId(tr) || '').toLowerCase() : '';
          const tid = String(tr.id || '').toLowerCase();
          const aNorm = hdNormText(hdCleanPrimaryArtist(tr.artist || tr.uploader || ''));
          const tNorm = hdNormText(tr.title || '');
          const pairKey = aNorm && tNorm ? (aNorm + '::' + tNorm) : tNorm;
          if ((cid && (known.ids.has(cid) || st.seenIds.has(cid))) || (tid && (known.ids.has(tid) || st.seenIds.has(tid)))) continue;
          if (pairKey && (known.keys.has(pairKey) || st.seenKeys.has(pairKey))) continue;
          if (cid) st.seenIds.add(cid);
          if (tid) st.seenIds.add(tid);
          if (pairKey) st.seenKeys.add(pairKey);
          const compact = hdCompactTrack(tr);
          const idx = st.items.length;
          st.items.push(compact);
          frag.appendChild(buildSomethingNewCardElement(compact, idx, st.items));
          added++;
          if (added >= 12) break;
        }
        if (added > 0) {
          st.emptyStreak = 0;
          row.appendChild(frag);
          row._lastHomeSig = st.items.map(tr => tr.id || (tr.artist + ':' + tr.title)).join(',');
          syncHdTrackCardPlayButtons();
        } else {
          st.emptyStreak += 1;
          if (st.emptyStreak >= 2 || st.page >= 6) st.exhausted = true;
        }
      } catch (_) {
        st.emptyStreak += 1;
        if (st.emptyStreak >= 2) st.exhausted = true;
      } finally {
        st.loading = false;
        requestAnimationFrame(() => updateDiscoveryRowArrows('sp-something-new', 'btn-snew-prev', 'btn-snew-next'));
      }
    };

    var regenerateCommunityPlaylists = async () => {
      if (commResetBusy) return;
      const commRow = document.getElementById('sp-community');
      const regenBtn = document.getElementById('btn-regen-community');
      commResetBusy = true;
      if (regenBtn) regenBtn.classList.add('is-spinning');
      try {
        const cached = readHomeDiscoveryCache() || {
          timestamp: Date.now(),
          seedSignature: '',
          seedArtist: '',
          communityMade: [],
          similarArtists: [],
          somethingNew: []
        };
        cached.communityMade = [];
        writeHomeDiscoveryCache(cached);
        if (commRow) commRow._lastHomeSig = '';
        const taste = getCommunityTastePayload();
        const fresh = await fetchCommunityMadeList(taste, true);
        if (Array.isArray(fresh) && fresh.length > 0) {
          renderCommunityCards(commRow, fresh);
          if (commRow) commRow.scrollLeft = 0;
          cached.communityMade = fresh;
          cached.timestamp = Date.now();
          writeHomeDiscoveryCache(cached);
        }
      } catch (_) {
      } finally {
        commResetBusy = false;
        if (regenBtn) regenBtn.classList.remove('is-spinning');
      }
    };

    var fetchSimilarArtistsData = async (taste, excludeSeed = '') => {
      const port = state.serverPort || 38472;
      const blockedCheck = (name) => typeof isArtistBlocked === 'function' && isArtistBlocked(name);
      const normArtistKey = (raw) => hdNormText(hdCleanPrimaryArtist(raw || '')).replace(/\s+/g, '');

      const likedCounts = new Map();
      const seedWeights = new Map();
      const seedDisplay = new Map();
      const favs = Array.isArray(state.favorites) ? state.favorites : [];
      const hist = Array.isArray(state.history) ? state.history.slice(0, 120) : [];
      const pls = Array.isArray(state.playlists) ? state.playlists : [];

      favs.forEach(tr => {
        if (!tr) return;
        const name = hdCleanPrimaryArtist(tr.artist || tr.uploader || '');
        const key = normArtistKey(name);
        if (!name || !key || blockedCheck(name) || isNoiseSimilarArtist(name)) return;
        likedCounts.set(key, (likedCounts.get(key) || 0) + 1);
        seedWeights.set(key, (seedWeights.get(key) || 0) + 3);
        if (!seedDisplay.has(key)) seedDisplay.set(key, name);
      });

      hist.forEach(tr => {
        if (!tr) return;
        const name = hdCleanPrimaryArtist(tr.artist || tr.uploader || '');
        const key = normArtistKey(name);
        if (!name || !key || blockedCheck(name) || isNoiseSimilarArtist(name)) return;
        seedWeights.set(key, (seedWeights.get(key) || 0) + 2);
        if (!seedDisplay.has(key)) seedDisplay.set(key, name);
      });

      if (seedDisplay.size < 15) {
        let plBudget = 120;
        for (const pl of pls) {
          if (!pl || !Array.isArray(pl.tracks)) continue;
          for (const tr of pl.tracks) {
            if (plBudget-- <= 0) break;
            if (!tr) continue;
            const name = hdCleanPrimaryArtist(tr.artist || tr.uploader || '');
            const key = normArtistKey(name);
            if (!name || !key || blockedCheck(name) || isNoiseSimilarArtist(name)) continue;
            seedWeights.set(key, (seedWeights.get(key) || 0) + 1);
            if (!seedDisplay.has(key)) seedDisplay.set(key, name);
          }
          if (plBudget <= 0) break;
        }
      }

      const followedRaw = safeArray('riff_favorite_artists');
      const followedSet = new Set();
      followedRaw.forEach(item => {
        const n = hdCleanPrimaryArtist(typeof item === 'string' ? item : (item && item.name) || '');
        const k = normArtistKey(n);
        if (k) followedSet.add(k);
      });

      const allEligible = [...seedWeights.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([k, w]) => ({ key: k, name: seedDisplay.get(k), weight: w }))
        .filter(x => x.name && !isNoiseSimilarArtist(x.name));

      const strongEligible = allEligible.filter(x => x.weight >= 3);
      const seedCandidates = strongEligible.length >= 2 ? strongEligible : allEligible;

      let seedEntry = null;
      if (seedCandidates.length > 0) {
        const recentKeys = readRecentSimSeeds();
        const recentSet = new Set(recentKeys);
        const excludeKey = normArtistKey(excludeSeed);
        let pool = seedCandidates.filter(x => !recentSet.has(x.key) && (!excludeKey || x.key !== excludeKey));
        if (pool.length === 0) {
          const lastTwo = new Set(recentKeys.slice(-Math.min(2, Math.max(0, seedCandidates.length - 1))));
          if (excludeKey) lastTwo.add(excludeKey);
          pool = seedCandidates.filter(x => !lastTwo.has(x.key));
          if (pool.length === 0) pool = seedCandidates;
        }
        seedEntry = pool[Math.floor(Math.random() * pool.length)];
      } else {
        const fallbackSeeds = (taste.artists || []).filter(a => a && !blockedCheck(a) && !isNoiseSimilarArtist(a));
        if (fallbackSeeds.length > 0) {
          const fb = fallbackSeeds[Math.floor(Math.random() * fallbackSeeds.length)];
          seedEntry = { key: normArtistKey(fb), name: fb };
        } else if (Array.isArray(state.vibeTracks) && state.vibeTracks.length > 0) {
          for (const vt of state.vibeTracks) {
            const cand = hdCleanPrimaryArtist(vt && vt.artist);
            if (cand && !blockedCheck(cand) && !isNoiseSimilarArtist(cand)) {
              seedEntry = { key: normArtistKey(cand), name: cand };
              break;
            }
          }
        }
      }
      if (!seedEntry || !seedEntry.name) return { seedArtist: '', artists: [] };

      const seedArtist = seedEntry.name;
      const seedLow = seedArtist.toLowerCase();
      const seedKey = seedEntry.key || normArtistKey(seedArtist);
      const freshCandMap = new Map();
      const lightCandMap = new Map();
      const seenCandIds = new Set();

      const addCand = (rawName, avatarFallback, fansFallback, rawId) => {
        const name = hdCleanPrimaryArtist(rawName);
        if (!name || isNoiseSimilarArtist(name)) return;
        const low = name.toLowerCase();
        const normKey = normArtistKey(name);
        if (!normKey || normKey === seedKey || low === seedLow || low.includes(seedLow) || seedLow.includes(low) || blockedCheck(name)) return;
        if (followedSet.has(normKey)) return;
        const idClean = String(rawId || '').trim().toLowerCase();
        if (idClean && seenCandIds.has(idClean)) return;
        const likedCount = likedCounts.get(normKey) || 0;
        if (likedCount >= 2) return;
        const targetMap = likedCount === 0 ? freshCandMap : lightCandMap;
        if (!targetMap.has(normKey)) {
          targetMap.set(normKey, { id: idClean, name, avatar: avatarFallback || '', fans: Number(fansFallback) || 0 });
          if (idClean) seenCandIds.add(idClean);
        } else {
          const existing = targetMap.get(normKey);
          if (!existing.avatar && avatarFallback) existing.avatar = avatarFallback;
          if (!existing.fans && fansFallback) existing.fans = Number(fansFallback) || 0;
          if (!existing.id && idClean) {
            existing.id = idClean;
            seenCandIds.add(idClean);
          }
        }
      };

      const [simApiRes, artistRes, vibeRes, ytmSearchRes, scSearchRes] = await Promise.allSettled([
        hdFetchJson(`http://127.0.0.1:${port}/api/artist/similar?name=${encodeURIComponent(seedArtist)}`, {}, HD_REQ_TIMEOUT_MS),
        hdFetchJson(`http://127.0.0.1:${port}/api/artist?name=${encodeURIComponent(seedArtist)}`, {}, HD_REQ_TIMEOUT_MS),
        hdFetchJson(`http://127.0.0.1:${port}/api/vibe`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ seeds: [seedArtist], history: [], favorites: [], platform: 'ytmusic', limit: 24 })
        }, HD_REQ_TIMEOUT_MS),
        hdFetchJson(`http://127.0.0.1:${port}/api/search?q=${encodeURIComponent(seedArtist + ' similar artists')}&platform=ytmusic&limit=18`, {}, HD_REQ_TIMEOUT_MS),
        hdFetchJson(`http://127.0.0.1:${port}/api/search?q=${encodeURIComponent(seedArtist)}&platform=soundcloud&limit=18`, {}, HD_REQ_TIMEOUT_MS)
      ]);

      if (simApiRes.status === 'fulfilled' && simApiRes.value && simApiRes.value.success && Array.isArray(simApiRes.value.artists)) {
        simApiRes.value.artists.forEach(item => {
          if (item && item.name) {
            addCand(item.name, item.avatar || item.thumbnail || '', item.fans || item.nb_fan || 0, item.id || item.browseId || item.channelId || '');
          }
        });
      }

      if (artistRes.status === 'fulfilled' && artistRes.value && artistRes.value.success && artistRes.value.artist) {
        const aObj = artistRes.value.artist;
        const rel = aObj.relatedArtists || aObj.similarArtists || aObj.related || [];
        if (Array.isArray(rel)) {
          rel.forEach(item => {
            if (typeof item === 'string') addCand(item, '', 0, '');
            else if (item && item.name) addCand(item.name, item.avatar || item.thumbnail || '', item.fans || item.nb_fan || 0, item.id || item.browseId || item.channelId || '');
          });
        }
        if (Array.isArray(aObj.tracks)) {
          aObj.tracks.forEach(tr => {
            if (!tr) return;
            const tokens = typeof splitArtistTokens === 'function' ? splitArtistTokens(tr.artist || '') : [];
            tokens.forEach(tok => {
              if (tok && tok.type === 'artist') addCand(tok.value, tr.thumbnail || tr.cover || '', 0, '');
            });
          });
        }
      }

      if (vibeRes.status === 'fulfilled' && vibeRes.value && vibeRes.value.success && Array.isArray(vibeRes.value.tracks)) {
        vibeRes.value.tracks.forEach(tr => {
          if (!tr) return;
          addCand(tr.artist || tr.uploader || '', tr.thumbnail || tr.cover || '', 0, tr.artistId || '');
        });
      }

      if (ytmSearchRes.status === 'fulfilled' && ytmSearchRes.value && ytmSearchRes.value.success && Array.isArray(ytmSearchRes.value.tracks)) {
        ytmSearchRes.value.tracks.forEach(tr => {
          if (!tr) return;
          addCand(tr.artist || tr.uploader || '', tr.thumbnail || tr.cover || '', 0, tr.artistId || '');
        });
      }

      if (scSearchRes.status === 'fulfilled' && scSearchRes.value && scSearchRes.value.success && Array.isArray(scSearchRes.value.tracks)) {
        scSearchRes.value.tracks.forEach(tr => {
          if (!tr) return;
          addCand(tr.artist || tr.uploader || '', tr.thumbnail || tr.cover || '', 0, tr.artistId || '');
        });
      }

      const candidates = Array.from(freshCandMap.values()).slice(0, 12);
      if (candidates.length < 6) {
        for (const item of lightCandMap.values()) {
          if (!candidates.some(c => normArtistKey(c.name) === normArtistKey(item.name))) {
            candidates.push(item);
          }
          if (candidates.length >= 12) break;
        }
      }

      const metaCache = safeJson('riff_artist_meta_cache', {});
      let metaDirty = false;
      const toFetch = [];
      candidates.forEach(c => {
        const hit = metaCache[c.name.toLowerCase()];
        if (hit && hit.avatar) {
          c.avatar = hit.avatar;
          if (hit.fans) c.fans = hit.fans;
        } else {
          toFetch.push(c);
        }
      });

      if (toFetch.length > 0) {
        await Promise.allSettled(toFetch.slice(0, 8).map(async (c) => {
          const r = await hdFetchJson(`http://127.0.0.1:${port}/api/artist?name=${encodeURIComponent(c.name)}`, {}, HD_REQ_TIMEOUT_MS);
          if (r && r.success && r.artist) {
            const av = r.artist.avatar || r.artist.banner || '';
            const fn = r.artist.fans || r.artist.nb_fan || 0;
            const rid = r.artist.id || r.artist.browseId || r.artist.channelId || '';
            if (av) c.avatar = av;
            if (fn) c.fans = fn;
            if (rid && !c.id) c.id = rid;
            metaCache[c.name.toLowerCase()] = {
              avatar: c.avatar || '',
              fans: c.fans || 0,
              plays: (metaCache[c.name.toLowerCase()] && metaCache[c.name.toLowerCase()].plays) || 0
            };
            metaDirty = true;
          }
        }));
      }
      if (metaDirty) {
        try { localStorage.setItem('riff_artist_meta_cache', JSON.stringify(metaCache)); } catch (_) {}
      }

      if (candidates.length > 0) {
        recordRecentSimSeed(seedKey, Math.min(SIM_RECENT_MAX, Math.max(1, allEligible.length - 1)));
      }

      return {
        seedArtist,
        artists: candidates.map(c => ({ id: c.id || '', name: c.name, avatar: c.avatar || '', fans: c.fans || 0 }))
      };
    };

    var fetchSomethingNewTracks = async (taste) => {
      const port = state.serverPort || 38472;
      const known = hdBuildKnownTrackSets();
      const year = new Date().getFullYear();
      const qYtm = taste.vibes[0]
        ? `${taste.vibes[0]} new releases ${year}`
        : (taste.artists[0] ? `${taste.artists[0]} similar new songs` : `new music ${year}`);
      const qSc = taste.artists[1]
        ? `${taste.artists[1]} type`
        : (taste.vibes[0] || taste.artists[0] || `indie fresh ${year}`);

      const reqs = [
        hdFetchJson(`http://127.0.0.1:${port}/api/vibe`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            history: (state.history || []).slice(0, 20),
            favorites: (state.favorites || []).slice(0, 20),
            platform: 'ytmusic',
            limit: 24,
            seeds: (taste.artists || []).slice(0, 4),
            avoid: typeof getWaveAvoid === 'function' ? getWaveAvoid() : []
          })
        }, HD_REQ_TIMEOUT_MS),
        hdFetchJson(`http://127.0.0.1:${port}/api/search?q=${encodeURIComponent(qYtm)}&platform=ytmusic&limit=14`, {}, HD_REQ_TIMEOUT_MS),
        hdFetchJson(`http://127.0.0.1:${port}/api/search?q=${encodeURIComponent(qSc)}&platform=soundcloud&limit=12`, {}, HD_REQ_TIMEOUT_MS)
      ];

      const settled = await Promise.allSettled(reqs);
      const rawPool = [];
      settled.forEach(item => {
        if (item.status === 'fulfilled' && item.value && item.value.success && Array.isArray(item.value.tracks)) {
          rawPool.push(...item.value.tracks);
        }
      });

      const seenIds = new Set();
      const seenKeys = new Set();
      const fresh = [];

      for (const tr of rawPool) {
        if (!tr || !tr.title) continue;
        if (typeof isTrackBlocked === 'function' && isTrackBlocked(tr)) continue;
        if (typeof isArtistBlocked === 'function' && isArtistBlocked(tr.artist)) continue;
        if (typeof isTrackFailedOrUnavailable === 'function' && isTrackFailedOrUnavailable(tr)) continue;
        const thumb = (typeof getTrackThumbUrl === 'function' ? getTrackThumbUrl(tr) : '') || tr.thumbnail || tr.cover || '';
        if (!thumb) continue;

        const cid = typeof getTrackCanonicalId === 'function' ? String(getTrackCanonicalId(tr) || '').toLowerCase() : '';
        const tid = String(tr.id || '').toLowerCase();
        const aNorm = hdNormText(hdCleanPrimaryArtist(tr.artist || tr.uploader || ''));
        const tNorm = hdNormText(tr.title || '');
        const pairKey = aNorm && tNorm ? (aNorm + '::' + tNorm) : tNorm;

        if ((cid && (known.ids.has(cid) || seenIds.has(cid))) || (tid && (known.ids.has(tid) || seenIds.has(tid)))) continue;
        if (pairKey && (known.keys.has(pairKey) || seenKeys.has(pairKey))) continue;

        if (cid) seenIds.add(cid);
        if (tid) seenIds.add(tid);
        if (pairKey) seenKeys.add(pairKey);

        fresh.push(hdCompactTrack(tr));
        if (fresh.length >= 16) break;
      }

      return fresh;
    };

    var getUserTopArtistsForHome = (maxCount = 8) => {
      const artistCounts = new Map();
      const displayMap = new Map();
      const addArt = (raw, weight = 1) => {
        const clean = String(raw || '').replace(/\s*-\s*Topic$/i, '').split(/[,;&\/×]|\s+(?:feat\.?|ft\.?|featuring|with|x)\s+/i)[0].trim();
        if (!clean || clean.length < 2 || /^unknown\s+artist$/i.test(clean)) return;
        const key = clean.toLowerCase();
        artistCounts.set(key, (artistCounts.get(key) || 0) + weight);
        if (!displayMap.has(key)) displayMap.set(key, clean);
      };
      (state.favorites || []).forEach((t) => t && addArt(t.artist || t.uploader, 3));
      (state.history || []).slice(0, 60).forEach((t) => t && addArt(t.artist || t.uploader, 2));
      (state.playlists || []).slice(0, 8).forEach((pl) => {
        (pl && Array.isArray(pl.tracks) ? pl.tracks.slice(0, 25) : []).forEach((t) => t && addArt(t.artist || t.uploader, 1));
      });
      return [...artistCounts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, maxCount)
        .map(([k]) => displayMap.get(k));
    };

    var filterValidFreshDrops = (rawList, userArtists, known, extraSeenIds, extraSeenKeys) => {
      const fresh = [];
      const seenIds = extraSeenIds || new Set();
      const seenKeys = extraSeenKeys || new Set();
      for (const tr of (Array.isArray(rawList) ? rawList : [])) {
        if (!tr || !tr.title) continue;
        if (typeof isTrackBlocked === 'function' && isTrackBlocked(tr)) continue;
        if (typeof isArtistBlocked === 'function' && isArtistBlocked(tr.artist)) continue;
        if (typeof isTrackFailedOrUnavailable === 'function' && isTrackFailedOrUnavailable(tr)) continue;
        if (isIrrelevantRecommendationClientTrack(tr, userArtists)) continue;
        const thumb = (typeof getTrackThumbUrl === 'function' ? getTrackThumbUrl(tr) : '') || tr.thumbnail || tr.cover || '';
        if (!thumb) continue;
        const cid = typeof getTrackCanonicalId === 'function' ? String(getTrackCanonicalId(tr) || '').toLowerCase() : '';
        const tid = String(tr.id || '').toLowerCase();
        const aNorm = hdNormText(hdCleanPrimaryArtist(tr.artist || tr.uploader || ''));
        const tNorm = hdNormText(tr.title || '');
        const pairKey = aNorm && tNorm ? (aNorm + '::' + tNorm) : tNorm;
        if ((cid && (known.ids.has(cid) || seenIds.has(cid))) || (tid && (known.ids.has(tid) || seenIds.has(tid)))) continue;
        if (pairKey && (known.keys.has(pairKey) || seenKeys.has(pairKey))) continue;
        if (cid) seenIds.add(cid);
        if (tid) seenIds.add(tid);
        if (pairKey) seenKeys.add(pairKey);
        fresh.push(hdCompactTrack(tr));
        if (fresh.length >= 16) break;
      }
      return fresh;
    };

    var fetchFreshDropsTracks = async (taste, force = false) => {
      const port = state.serverPort || 38472;
      const known = hdBuildKnownTrackSets();
      const topArtists = getUserTopArtistsForHome(8);
      const artists = topArtists.length > 0 ? topArtists : (Array.isArray(taste.artists) ? taste.artists : []);
      const excludeList = Array.from(known.ids).slice(0, 30);
      const qs = new URLSearchParams();
      qs.set('region', taste.region || detectUserMusicRegion());
      if (artists.length > 0) qs.set('artists', artists.join(','));
      if (excludeList.length > 0) qs.set('exclude', excludeList.join(','));
      if (force) qs.set('refresh', '1');
      let rawTracks = [];
      try {
        const res = await hdFetchJson(`http://127.0.0.1:${port}/api/fresh-drops?${qs.toString()}`, {}, HD_REQ_TIMEOUT_MS);
        if (res && res.success && Array.isArray(res.tracks)) {
          rawTracks = res.tracks;
        }
      } catch (_) {}
      if (rawTracks.length < 6) {
        try {
          const fallback = await fetchSomethingNewTracks(taste);
          if (Array.isArray(fallback)) rawTracks = rawTracks.concat(fallback);
        } catch (_) {}
      }
      return filterValidFreshDrops(rawTracks, artists, known);
    };

    var loadMoreFreshDrops = async () => {
      const st = hdLazyState.somethingNew;
      const row = document.getElementById('sp-something-new');
      if (!row || st.loading || st.exhausted || st.items.length === 0) return;
      st.loading = true;
      st.page += 1;
      try {
        const port = state.serverPort || 38472;
        const taste = getCommunityTastePayload();
        const known = hdBuildKnownTrackSets();
        const topArtists = getUserTopArtistsForHome(8);
        const artists = topArtists.length > 0 ? topArtists : (Array.isArray(taste.artists) ? taste.artists : []);
        const excludeList = Array.from(known.ids).slice(0, 20).concat(Array.from(st.seenIds).slice(-30));
        const qs = new URLSearchParams();
        qs.set('region', taste.region || detectUserMusicRegion());
        if (artists.length > 0) qs.set('artists', artists.join(','));
        if (excludeList.length > 0) qs.set('exclude', excludeList.join(','));
        qs.set('refresh', '1');
        const res = await hdFetchJson(`http://127.0.0.1:${port}/api/fresh-drops?${qs.toString()}`, {}, HD_REQ_TIMEOUT_MS);
        const rawPool = (res && res.success && Array.isArray(res.tracks)) ? res.tracks : [];
        const addedItems = filterValidFreshDrops(rawPool, artists, known, st.seenIds, st.seenKeys);
        if (addedItems.length > 0) {
          st.emptyStreak = 0;
          const frag = document.createDocumentFragment();
          addedItems.forEach((compact) => {
            const idx = st.items.length;
            st.items.push(compact);
            frag.appendChild(buildSomethingNewCardElement(compact, idx, st.items));
          });
          row.appendChild(frag);
          row._lastHomeSig = st.items.map((tr) => tr.id || (tr.artist + ':' + tr.title)).join(',');
          syncHdTrackCardPlayButtons();
        } else {
          st.emptyStreak += 1;
          if (st.emptyStreak >= 2 || st.page >= 6) st.exhausted = true;
        }
      } catch (_) {
        st.emptyStreak += 1;
        if (st.emptyStreak >= 2) st.exhausted = true;
      } finally {
        st.loading = false;
        requestAnimationFrame(() => updateDiscoveryRowArrows('sp-something-new', 'btn-snew-prev', 'btn-snew-next'));
      }
    };

    var loadHomeDiscoveryShelves = (force = false) => {
      const commRow = document.getElementById('sp-community');
      const cached = readHomeDiscoveryCache();
      if (state && !state.homeDiscovery && cached) state.homeDiscovery = cached;
      const taste = getCommunityTastePayload();
      const topArtists = getUserTopArtistsForHome(8);
      const seedSignature = `${taste.tasteKey || ''}::${topArtists.map((a) => a.toLowerCase()).join(',')}`;
      const known = hdBuildKnownTrackSets();
      const cleanCachedNew = cached ? filterValidFreshDrops(cached.somethingNew, topArtists, known) : [];
      const cleanCachedComm = cached ? (cached.communityMade || []).filter(p => !isClientCommunityNoise(p, taste.seedCorpus)) : [];
      const cachedSeedValid = Boolean(cached && cached.seedArtist && !isNoiseSimilarArtist(cached.seedArtist));
      const cleanCachedSim = cachedSeedValid ? (cached.similarArtists || []).filter(a => a && a.name && !isNoiseSimilarArtist(a.name)) : [];

      const needSimRotate = force || !window._simSeedRotatedThisSession || !cachedSeedValid || cleanCachedSim.length === 0 || (cached && cached.dayKey !== getLocalDayKey());
      const needCommRefresh = force || !isHomeDiscoveryCacheFresh(cached, seedSignature);

      if (cached && (cleanCachedComm.length > 0 || cleanCachedSim.length > 0 || cleanCachedNew.length > 0)) {
        if (cleanCachedComm.length > 0) {
          renderCommunityCards(commRow, cleanCachedComm);
        }
        if (cleanCachedSim.length > 0) {
          renderSimilarArtistsShelf(cached.seedArtist, cleanCachedSim);
        } else {
          renderSimilarArtistsShelf('', []);
        }
        renderSomethingNewShelf(cleanCachedNew);
      } else {
        renderSimilarArtistsShelf('', []);
        renderSomethingNewShelf([]);
      }

      if (!needCommRefresh && !needSimRotate) {
        return;
      }
      if (hdInFlight && !force) {
        return;
      }

      if (needSimRotate) {
        window._simSeedRotatedThisSession = true;
      }

      hdInFlight = true;
      const myToken = ++commLoadToken;
      const merged = {
        timestamp: Date.now(),
        dayKey: getLocalDayKey(),
        somethingNewTs: (cached && cached.somethingNewTs) || 0,
        seedSignature,
        seedArtist: cachedSeedValid ? cached.seedArtist : '',
        communityMade: cleanCachedComm,
        similarArtists: cleanCachedSim,
        somethingNew: cleanCachedNew
      };

      const pComm = needCommRefresh
        ? fetchCommunityMadeList(taste, force).then((list) => {
          if (myToken !== commLoadToken) return;
          if (Array.isArray(list) && list.length > 0) {
            merged.communityMade = list;
            renderCommunityCards(commRow, merged.communityMade);
          } else if (!merged.communityMade || merged.communityMade.length === 0) {
            renderCommunityCards(commRow, []);
          }
        })
        : Promise.resolve();

      const pSim = needSimRotate
        ? fetchSimilarArtistsData(taste, cached ? cached.seedArtist : '').then((simObj) => {
          if (myToken !== commLoadToken) return;
          const nextArtists = (simObj && Array.isArray(simObj.artists)) ? simObj.artists : [];
          if (nextArtists.length > 0) {
            merged.seedArtist = (simObj && simObj.seedArtist) || '';
            merged.similarArtists = nextArtists;
            renderSimilarArtistsShelf(merged.seedArtist, merged.similarArtists);
          }
        })
        : Promise.resolve();

      const pNew = fetchFreshDropsTracks(taste, force).then((tracks) => {
        if (myToken !== commLoadToken) return;
        if (Array.isArray(tracks) && tracks.length > 0) {
          merged.somethingNew = tracks;
          merged.somethingNewTs = Date.now();
          renderSomethingNewShelf(merged.somethingNew);
        }
      });

      Promise.allSettled([pComm, pSim, pNew]).then(() => {
        if (myToken !== commLoadToken) return;
        hdInFlight = false;
        if (merged.communityMade.length > 0 || merged.similarArtists.length > 0 || merged.somethingNew.length > 0) {
          merged.timestamp = Date.now();
          merged.dayKey = getLocalDayKey();
          writeHomeDiscoveryCache(merged);
        }
      });
    };
    window.loadHomeDiscoveryShelves = loadHomeDiscoveryShelves;
    window.loadCommunityPlaylists = (force = false) => loadHomeDiscoveryShelves(force);

    var setupSpHomeEnhancements = () => {
      const spHome = document.getElementById('sp-home');
      if (!spHome) return;
      const oldQuickSec = document.getElementById('sp-quick-sec');
      if (oldQuickSec) oldQuickSec.remove();
      const trendSecEl = document.getElementById('sp-trend-sec');
      if (trendSecEl) trendSecEl.classList.remove('home-table-section', 'is-expanded');
      const commSec = document.getElementById('sp-community-sec');
      const newSec = document.getElementById('sp-something-new-sec');
      const simSec = document.getElementById('sp-similar-artists-sec');
      const madeSec = document.getElementById('sp-made-sec');
      if (!isHomeShuffleEnabled()) {
        if (commSec && madeSec && madeSec.parentNode === spHome && commSec.nextSibling !== madeSec) {
          spHome.insertBefore(commSec, madeSec);
        }
        if (newSec && madeSec && madeSec.parentNode === spHome && madeSec.nextSibling !== newSec) {
          spHome.insertBefore(newSec, madeSec.nextSibling);
        }
        if (simSec && newSec && newSec.parentNode === spHome && newSec.nextSibling !== simSec) {
          spHome.insertBefore(simSec, newSec.nextSibling);
        }
      }
      bindDiscoveryRowControls('sp-community', 'btn-comm-prev', 'btn-comm-next');
      bindDiscoveryRowControls('sp-something-new', 'btn-snew-prev', 'btn-snew-next', loadMoreFreshDrops);
      bindDiscoveryRowControls('sp-similar-artists', 'btn-simart-prev', 'btn-simart-next', loadMoreSimilarArtists);
      const regenCommBtn = document.getElementById('btn-regen-community');
      if (regenCommBtn && !regenCommBtn._boundRegen) {
        regenCommBtn._boundRegen = true;
        regenCommBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          regenerateCommunityPlaylists();
        });
      }
      if (!spHome._hdResizeBound) {
        spHome._hdResizeBound = true;
        window.addEventListener('resize', updateCommunityArrows);
      }
      if (!spHome._hdInitLoaded) {
        spHome._hdInitLoaded = true;
        loadHomeDiscoveryShelves(false);
      }
      let chartSec = document.getElementById('sp-chart-sec');
      if (!chartSec) {
        const trendSec = document.getElementById('sp-trend-sec');
        chartSec = document.createElement('section');
        chartSec.className = 'sp-section';
        chartSec.id = 'sp-chart-sec';
        const curCode = localStorage.getItem('riff_chart_country') || 'ua';
        chartSec.innerHTML = `
          <div class="sp-sec-head sp-sec-clickable">
            <h2>
              <svg class="sp-ico" viewBox="0 0 24 24"><path d="M3 17h3v4H3v-4zm6-7h3v11H9V10zm6-6h3v17h-3V4zm6 9h3v8h-3v-8z"/></svg>
              <span data-i18n>${escapeHtml(t('Top chart'))}</span>
              <span>—</span>
              <span class="sp-chart-country-wrap" id="sp-chart-country-dropdown">
                <button type="button" class="sp-chart-country-btn" id="btn-sp-chart-country">
                  <span id="sp-chart-country-label" data-i18n-fixed="true">${escapeHtml(getCountryLabel(curCode))}</span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
                </button>
                <div class="m3-dropdown-menu sp-chart-country-menu" id="sp-chart-country-menu"></div>
              </span>
            </h2>
            <button type="button" class="artist-section-arrow-btn sp-sec-open-btn" aria-label="Show all">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
            </button>
          </div>
          <div class="sp-row" id="sp-chart"></div>
        `;
        if (trendSec && trendSec.nextSibling) spHome.insertBefore(chartSec, trendSec.nextSibling);
        else spHome.appendChild(chartSec);
        if (isHomeShuffleEnabled()) shuffleHomeSections(false);

        const wrap = chartSec.querySelector('#sp-chart-country-dropdown');
        const btn = chartSec.querySelector('#btn-sp-chart-country');
        const menu = chartSec.querySelector('#sp-chart-country-menu');
        const rebuild = () => {
          const activeCode = localStorage.getItem('riff_chart_country') || 'ua';
          menu.innerHTML = '';
          CHART_COUNTRIES.forEach(c => {
            const opt = document.createElement('button');
            opt.type = 'button';
            opt.className = 'm3-dropdown-option' + (c.code === activeCode ? ' selected' : '');
            opt.setAttribute('data-i18n-fixed', 'true');
            opt.textContent = getCountryLabel(c.code);
            opt.addEventListener('click', (ev) => {
              ev.stopPropagation();
              localStorage.setItem('riff_chart_country', c.code);
              wrap.classList.remove('open');
              loadCountryChart(true);
            });
            menu.appendChild(opt);
          });
        };
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          rebuild();
          wrap.classList.toggle('open');
        });
        document.addEventListener('click', (ev) => {
          if (!wrap.contains(ev.target)) wrap.classList.remove('open');
        });
        setTimeout(() => loadCountryChart(false), 300);
      }

      spHome.querySelectorAll('.sp-section').forEach(sec => {
        if (sec.id === 'sp-community-sec' || sec.id === 'sp-something-new-sec' || sec.id === 'sp-similar-artists-sec') return;
        const oldArrows = sec.querySelector('.sp-sec-nav-arrows');
        if (oldArrows) oldArrows.remove();

        let head = sec.querySelector('.sp-sec-head');
        const h2 = sec.querySelector(':scope > h2');
        if (!head && h2) {
          head = document.createElement('div');
          head.className = 'sp-sec-head';
          sec.insertBefore(head, h2);
          head.appendChild(h2);
        }
        if (head && !head.querySelector('.sp-sec-open-btn')) {
          head.classList.add('sp-sec-clickable');
          const openBtn = document.createElement('button');
          openBtn.type = 'button';
          openBtn.className = 'artist-section-arrow-btn sp-sec-open-btn';
          openBtn.setAttribute('aria-label', 'Show all');
          openBtn.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>';
          head.appendChild(openBtn);
        }
        if (head && !head._boundOpenCat) {
          head._boundOpenCat = true;
          head.addEventListener('click', (e) => {
            if (e.target.closest('#sp-chart-country-dropdown') || e.target.closest('#btn-regen-mixes')) return;
            openSpHomeCategory(sec.id);
          });
        }
      });

      upgradeSpRowCards(document.getElementById('sp-trend'));

      const spArtists = document.getElementById('sp-artists');
      if (spArtists) {
        if (typeof bindHorizontalWheel === 'function') bindHorizontalWheel(spArtists);
        spArtists.querySelectorAll('.fav-artist-card').forEach(card => {
          const img = card.querySelector('.fav-artist-img');
          const nameEl = card.querySelector('.fav-artist-name');
          const artistName = nameEl ? nameEl.textContent.trim() : '';
          if (img && artistName && (!img.src || /i\.ytimg\.com\/vi\/|data:image\/svg/i.test(img.src))) {
            if (!card._fetchingRealAvatar) {
              card._fetchingRealAvatar = true;
              fetchFavArtistMeta({ name: artistName }, card);
            }
          }
        });
      }
    };

    setupSpHomeEnhancements();
    var spHomeEl = document.getElementById('sp-home');
    if (spHomeEl) {
      var spHomeEnhancing = false;
      var spHomeEnhRaf = 0;
      var spHomeObs = new MutationObserver(() => {
        if (spHomeEnhancing || window.__riffFlushingOverflow || spHomeEnhRaf) return;
        spHomeEnhRaf = requestAnimationFrame(() => {
          spHomeEnhRaf = 0;
          spHomeEnhancing = true;
          try {
            setupSpHomeEnhancements();
          } finally {
            spHomeObs.takeRecords();
            spHomeEnhancing = false;
          }
        });
      });
      spHomeObs.observe(spHomeEl, { childList: true, subtree: true });
    }

  emitPluginEvent('ready');

window.switchView = switchView;
window.renderTracks = renderTracks;
window.createTrackRow = createTrackRow;
window.openTrackContextMenu = openTrackContextMenu;
window.openSettingsModal = openSettingsModal;
window.closeSettingsModal = closeSettingsModal;
window.loadHomePage = loadHomePage;
window.setPlayPauseState = setPlayPauseState;
window.updatePlayPauseButton = updatePlayPauseButton;
window.formatDuration = formatDuration;
window.goHome = goHome;
window.performSearch = performSearch;
window.setExact = setExact;
window.markSearch = markSearch;
window.hasNativeId = hasNativeId;
if (typeof addTrackToQueue === 'function') window.addTrackToQueue = addTrackToQueue;

