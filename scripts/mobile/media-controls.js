const { Capacitor, registerPlugin } = require('@capacitor/core');

module.exports = function attachMediaControls(electronAPI) {
  const platform = Capacitor.getPlatform();
  if (platform !== 'android' && platform !== 'ios') return;
  const plugin = registerPlugin('RiffMedia');
  let wasPlayingOnInterrupt = false;
  let userPaused = false;
  let interruptSync = false;
  let pending = 0;
  let lastPositionPushAt = 0;
  let hooked = false;
  let listenerRegistered = false;

  const BG_ASKED = 'riff_bg_asked';
  const NOTIFY_ASKED = 'riff_notify_asked';
  const ISLAND = 'riff_android_island';
  const islandMode = () => {
    const v = localStorage.getItem(ISLAND);
    return v === 'on' || v === 'off' ? v : 'auto';
  };

  function getAudio() {
    return (window.el && window.el.nativeAudio) || document.getElementById('native-audio');
  }

  function getState() {
    return window.state || {};
  }

  function send() {
    if (pending) {
      clearTimeout(pending);
      pending = 0;
    }
    const st = getState();
    const a = getAudio();
    const t = st.currentTrack;
    if (!t || !a) return;
    lastPositionPushAt = Date.now();
    const rawArt = (typeof window.getTrackThumbUrl === 'function' ? window.getTrackThumbUrl(t) : '') || t.thumbnail || t.cover || '';
    const art = typeof rawArt === 'string' && /^https?:\/\//.test(rawArt) ? rawArt : '';
    const duration = Number.isFinite(a.duration) && a.duration > 0 ? a.duration : Number(t.duration) || 0;
    const playing = !a.paused && !a.ended && !!st.isPlaying;
    const loading = !playing && !!(st.isLoadingTrack || st.trackLoading);
    plugin.update({
      title: t.title || '',
      artist: t.artist || '',
      album: t.album || '',
      artwork: art,
      duration,
      position: Math.min(Math.max(0, a.currentTime || 0), duration || Infinity),
      playing,
      loading,
      rate: Number.isFinite(a.playbackRate) && a.playbackRate > 0 ? a.playbackRate : 1,
      shuffle: !!st.isShuffle,
      repeat: st.repeatMode || (st.isRepeat ? 'one' : 'off'),
      island: islandMode(),
    }).catch(() => {});
  }

  function scheduleUpdate() {
    if (!pending) pending = setTimeout(send, 80);
  }

  function askOnce() {
    const first = localStorage.getItem(BG_ASKED) || document.hidden
      ? Promise.resolve()
      : (localStorage.setItem(BG_ASKED, '1'),
        plugin.backgroundStatus()
          .then((r) => (!(r && r.unrestricted) ? plugin.allowBackground() : null))
          .catch(() => {}));
    first
      .then(() => {
        if (localStorage.getItem(NOTIFY_ASKED) || document.hidden) return null;
        return plugin.islandStatus()
          .then((s) => {
            if (s && s.notifications === false) {
              localStorage.setItem(NOTIFY_ASKED, '1');
              return plugin.allowIsland({ settings: false });
            }
            return null;
          })
          .catch(() => {});
      })
      .catch(() => {});
  }

  function registerActionListener() {
    if (listenerRegistered || !plugin || typeof plugin.addListener !== 'function') return;
    listenerRegistered = true;
    try {
      const p1 = plugin.addListener('action', ({ action, position } = {}) => {
        const st = getState();
        const a = getAudio();
        const isActuallyPlaying = Boolean((a && !a.paused && !a.ended) || st.isPlaying);
        if (action === 'play') {
          userPaused = false;
          if (typeof window.handleMediaCommand === 'function') {
            window.handleMediaCommand('play', 'native');
          } else if (!st.isPlaying || (a && a.paused)) {
            if (typeof window.playSmooth === 'function' && a && (a.getAttribute('src') || a.src)) window.playSmooth();
            else if (typeof window.togglePlayPause === 'function') window.togglePlayPause();
            else if (a && (a.getAttribute('src') || a.src)) {
              const p = a.play();
              if (p && typeof p.catch === 'function') p.catch(() => {});
            } else if (electronAPI) electronAPI._emitMediaControl('play-pause');
          }
        } else if (action === 'pause') {
          userPaused = true;
          if (typeof window.handleMediaCommand === 'function') {
            window.handleMediaCommand('pause', 'native');
          } else if (isActuallyPlaying) {
            if (typeof window.pauseSmooth === 'function') window.pauseSmooth();
            else if (a && !a.paused) a.pause();
            else if (typeof window.togglePlayPause === 'function') window.togglePlayPause();
            else if (electronAPI) electronAPI._emitMediaControl('play-pause');
          }
        } else if (action === 'toggle') {
          userPaused = isActuallyPlaying;
          if (typeof window.handleMediaCommand === 'function') {
            window.handleMediaCommand('toggle', 'native');
          } else if (isActuallyPlaying) {
            if (typeof window.pauseSmooth === 'function') window.pauseSmooth();
            else if (a && !a.paused) a.pause();
            else if (typeof window.togglePlayPause === 'function') window.togglePlayPause();
          } else {
            if (typeof window.playSmooth === 'function' && a && (a.getAttribute('src') || a.src)) window.playSmooth();
            else if (typeof window.togglePlayPause === 'function') window.togglePlayPause();
          }
        } else if (action === 'stop') {
          userPaused = true;
          if (typeof window.handleMediaCommand === 'function') {
            window.handleMediaCommand('stop', 'native');
          } else if (isActuallyPlaying) {
            if (typeof window.pauseSmooth === 'function') window.pauseSmooth();
            else if (a && !a.paused) a.pause();
            else if (typeof window.togglePlayPause === 'function') window.togglePlayPause();
          }
        } else if (action === 'next') {
          if (typeof window.handleMediaCommand === 'function') window.handleMediaCommand('next', 'native');
          else if (typeof window.playNext === 'function') window.playNext();
          else if (electronAPI) electronAPI._emitMediaControl('next');
        } else if (action === 'prev') {
          if (typeof window.handleMediaCommand === 'function') window.handleMediaCommand('prev', 'native');
          else if (typeof window.playPrev === 'function') window.playPrev();
          else if (electronAPI) electronAPI._emitMediaControl('prev');
        } else if (action === 'seek' && Number.isFinite(position) && a) {
          a.currentTime = Math.max(0, position);
          send();
        } else if (action === 'shuffle' && window.el && window.el.btnShuffle) {
          window.el.btnShuffle.click();
        } else if (action === 'repeat' && window.el && window.el.btnRepeat) {
          window.el.btnRepeat.click();
        }
        setTimeout(send, 160);
      });
      if (p1 && typeof p1.catch === 'function') p1.catch(() => {});
    } catch (_) {}

    if (platform === 'ios') {
      try {
        const p2 = plugin.addListener('interruption', ({ type, shouldResume } = {}) => {
          const st = getState();
          const a = getAudio();
          if (type === 'began') {
            wasPlayingOnInterrupt = Boolean((a && !a.paused && !a.ended) || (st.isPlaying && !st.isLoadingTrack));
            userPaused = false;
            if (wasPlayingOnInterrupt) {
              interruptSync = true;
              if (typeof window.pauseSmooth === 'function') window.pauseSmooth();
              else if (a && !a.paused) a.pause();
              else if (typeof window.togglePlayPause === 'function') window.togglePlayPause();
              setTimeout(() => { interruptSync = false; }, 500);
            }
          } else if (type === 'ended') {
            const resume = Boolean(shouldResume && wasPlayingOnInterrupt && !userPaused);
            wasPlayingOnInterrupt = false;
            if (resume) {
              if (typeof window.playSmooth === 'function' && a && (a.getAttribute('src') || a.src)) window.playSmooth();
              else if (typeof window.togglePlayPause === 'function') window.togglePlayPause();
              else if (a && a.paused) {
                const p = a.play();
                if (p && typeof p.catch === 'function') p.catch(() => {});
              }
            }
          }
          setTimeout(send, 160);
        });
        if (p2 && typeof p2.catch === 'function') p2.catch(() => {});
      } catch (_) {}
    }
  }

  function tryHook() {
    registerActionListener();
    const a = getAudio();
    if (!a) return false;
    if (hooked) return true;
    hooked = true;
    ['play', 'playing', 'pause', 'ended', 'seeked'].forEach((ev) => {
      a.addEventListener(ev, send);
    });
    ['loadstart', 'ratechange', 'durationchange', 'loadedmetadata', 'waiting', 'stalled', 'error'].forEach((ev) => {
      a.addEventListener(ev, scheduleUpdate);
    });
    a.addEventListener('play', () => { userPaused = false; });
    a.addEventListener('playing', () => { userPaused = false; });
    a.addEventListener('pause', () => {
      if (!interruptSync && wasPlayingOnInterrupt) userPaused = true;
    });
    window.addEventListener('riff:mobile-loading', send);
    a.addEventListener('timeupdate', () => {
      if (Date.now() - lastPositionPushAt >= 5000) scheduleUpdate();
    });
    if (platform === 'android') a.addEventListener('playing', askOnce, { once: true });
    if (window.el && window.el.btnShuffle) window.el.btnShuffle.addEventListener('click', () => setTimeout(send, 80));
    if (window.el && window.el.btnRepeat) window.el.btnRepeat.addEventListener('click', () => setTimeout(send, 80));
    return true;
  }

  registerActionListener();
  if (!tryHook()) {
    document.addEventListener('DOMContentLoaded', () => {
      if (!tryHook()) {
        const poll = setInterval(() => {
          if (tryHook()) clearInterval(poll);
        }, 250);
        setTimeout(() => clearInterval(poll), 15000);
      }
    }, { once: true });
  }
};
