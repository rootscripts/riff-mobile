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
    pending = 0;
    const st = getState();
    const a = getAudio();
    const t = st.currentTrack;
    if (!t || !a) return;
    lastPositionPushAt = Date.now();
    const art = typeof t.thumbnail === 'string' && /^https:\/\//.test(t.thumbnail) ? t.thumbnail : '';
    const duration = Number.isFinite(a.duration) && a.duration > 0 ? a.duration : Number(t.duration) || 0;
    const playing = !a.paused && !a.ended && !!st.isPlaying;
    const loading = !playing && !!(st.isLoadingTrack || st.trackLoading);
    plugin.update({
      title: t.title || '',
      artist: t.artist || '',
      album: t.album || '',
      artwork: art,
      duration,
      position: Math.min(a.currentTime || 0, duration || Infinity),
      playing,
      loading,
      rate: a.playbackRate || 1,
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
        if (action === 'play') {
          if (!st.isPlaying) {
            if (typeof window.playSmooth === 'function' && a && a.src) window.playSmooth();
            else if (typeof window.togglePlayPause === 'function') window.togglePlayPause();
            else if (electronAPI) electronAPI._emitMediaControl('play-pause');
          }
        } else if (action === 'pause') {
          if (st.isPlaying) {
            if (typeof window.pauseSmooth === 'function') window.pauseSmooth();
            else if (typeof window.togglePlayPause === 'function') window.togglePlayPause();
            else if (electronAPI) electronAPI._emitMediaControl('play-pause');
          }
        } else if (action === 'stop') {
          if (a && !a.paused) {
            if (typeof window.pauseSmooth === 'function') window.pauseSmooth();
            else if (typeof window.togglePlayPause === 'function') window.togglePlayPause();
          }
        } else if (action === 'next') {
          if (typeof window.playNext === 'function') window.playNext();
          else if (electronAPI) electronAPI._emitMediaControl('next');
        } else if (action === 'prev') {
          if (typeof window.playPrev === 'function') window.playPrev();
          else if (electronAPI) electronAPI._emitMediaControl('prev');
        } else if (action === 'seek' && Number.isFinite(position) && a) {
          a.currentTime = Math.max(0, position);
        } else if (action === 'shuffle' && window.el && window.el.btnShuffle) {
          window.el.btnShuffle.click();
        } else if (action === 'repeat' && window.el && window.el.btnRepeat) {
          window.el.btnRepeat.click();
        }
        setTimeout(send, 150);
      });
      if (p1 && typeof p1.catch === 'function') p1.catch(() => {});
    } catch (_) {}

    if (platform === 'ios') {
      try {
        const p2 = plugin.addListener('interruption', ({ type, shouldResume } = {}) => {
          const st = getState();
          const a = getAudio();
          if (type === 'began') {
            wasPlayingOnInterrupt = Boolean((a && !a.paused && !a.ended) || st.isPlaying);
            userPaused = false;
            if (wasPlayingOnInterrupt) {
              interruptSync = true;
              if (typeof window.pauseSmooth === 'function') window.pauseSmooth();
              else if (a && !a.paused) a.pause();
              else if (typeof window.togglePlayPause === 'function') window.togglePlayPause();
              setTimeout(() => { interruptSync = false; }, 350);
            }
          } else if (type === 'ended') {
            const resume = Boolean(shouldResume && wasPlayingOnInterrupt && !userPaused);
            wasPlayingOnInterrupt = false;
            if (resume) {
              if (typeof window.playSmooth === 'function' && a && a.src) window.playSmooth();
              else if (a && a.paused) {
                const p = a.play();
                if (p && typeof p.catch === 'function') p.catch(() => {});
              }
            }
          }
          setTimeout(send, 150);
        });
        if (p2 && typeof p2.catch === 'function') p2.catch(() => {});
      } catch (_) {}
    }
  }

  function tryHook() {
    const a = getAudio();
    if (!a) return false;
    registerActionListener();
    if (hooked) return true;
    hooked = true;
    ['loadstart', 'play', 'playing', 'pause', 'ended', 'seeked', 'ratechange', 'durationchange', 'loadedmetadata', 'waiting', 'stalled', 'error'].forEach((ev) => {
      a.addEventListener(ev, scheduleUpdate);
    });
    a.addEventListener('play', () => { userPaused = false; });
    a.addEventListener('playing', () => { userPaused = false; });
    a.addEventListener('pause', () => {
      if (!interruptSync && wasPlayingOnInterrupt) userPaused = true;
    });
    window.addEventListener('riff:mobile-loading', scheduleUpdate);
    a.addEventListener('timeupdate', () => {
      if (Date.now() - lastPositionPushAt >= 5000) scheduleUpdate();
    });
    if (platform === 'android') a.addEventListener('playing', askOnce, { once: true });
    if (window.el && window.el.btnShuffle) window.el.btnShuffle.addEventListener('click', () => setTimeout(send, 80));
    if (window.el && window.el.btnRepeat) window.el.btnRepeat.addEventListener('click', () => setTimeout(send, 80));
    return true;
  }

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
