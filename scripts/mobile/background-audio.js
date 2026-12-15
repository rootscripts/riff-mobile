const { Capacitor } = require('@capacitor/core');

const MAX_MS = 180000;

function createSilentWavUrl() {
  const sampleRate = 8000;
  const numSamples = sampleRate;
  const dataBytes = numSamples * 2;
  const buf = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buf);
  const writeStr = (off, s) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

module.exports = function attachIosBackgroundAudio() {
  if (Capacitor.getPlatform() !== 'ios') return;

  let silenceUrl = null;
  let silenceAudio = null;
  let maxTimer = null;
  let hookedMain = null;
  let primed = false;
  let endedBridgeUntil = 0;

  function ensureSilenceAudio() {
    if (silenceAudio) return silenceAudio;
    silenceUrl = createSilentWavUrl();
    const a = document.createElement('audio');
    a.src = silenceUrl;
    a.loop = true;
    a.preload = 'auto';
    a.volume = 0.01;
    a.setAttribute('playsinline', '');
    a.setAttribute('webkit-playsinline', '');
    a.style.display = 'none';
    if (document.body) document.body.appendChild(a);
    else document.documentElement.appendChild(a);
    silenceAudio = a;
    return a;
  }

  function primeSilenceOnce() {
    if (primed) return;
    primed = true;
    const a = ensureSilenceAudio();
    try {
      const p = a.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (!isLoading() && Date.now() > endedBridgeUntil) {
            try { a.pause(); } catch {}
          }
        }).catch(() => {
          primed = false;
        });
      }
    } catch {
      primed = false;
    }
  }

  function getMainAudio() {
    if (window.el && window.el.nativeAudio) return window.el.nativeAudio;
    const all = document.querySelectorAll('audio');
    for (let i = 0; i < all.length; i++) {
      if (all[i] !== silenceAudio) return all[i];
    }
    return null;
  }

  function isLoading() {
    return Boolean(window.state && (window.state.isLoadingTrack || window.state.trackLoading));
  }

  function isMainPlaying() {
    const main = getMainAudio();
    return Boolean(main && !main.paused && !main.ended && main.readyState > 0);
  }

  function stopSilence() {
    if (maxTimer) {
      clearTimeout(maxTimer);
      maxTimer = null;
    }
    if (silenceAudio && !silenceAudio.paused) {
      try { silenceAudio.pause(); } catch {}
    }
  }

  function startSilence() {
    const a = ensureSilenceAudio();
    if (!maxTimer) {
      maxTimer = setTimeout(() => {
        maxTimer = null;
        stopSilence();
      }, MAX_MS);
    }
    if (a.paused) {
      const p = a.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  }

  function sync() {
    const bridgingEnd = Date.now() < endedBridgeUntil;
    if ((isLoading() || bridgingEnd) && !isMainPlaying()) {
      startSilence();
    } else {
      stopSilence();
    }
  }

  function hookMain() {
    const main = getMainAudio();
    if (!main || main === hookedMain) return Boolean(main);
    hookedMain = main;
    main.addEventListener('ended', () => {
      endedBridgeUntil = Date.now() + 8000;
      startSilence();
    });
    main.addEventListener('playing', () => {
      endedBridgeUntil = 0;
      sync();
    });
    ['loadstart', 'play', 'pause', 'error', 'abort'].forEach((ev) => {
      main.addEventListener(ev, sync);
    });
    return true;
  }

  window.addEventListener('touchstart', primeSilenceOnce, { passive: true });
  window.addEventListener('pointerdown', primeSilenceOnce, { passive: true });
  window.addEventListener('riff:mobile-loading', () => {
    endedBridgeUntil = Date.now() + 10000;
    sync();
  });
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', stopSilence);

  if (!hookMain()) {
    const t = setInterval(() => {
      if (hookMain()) clearInterval(t);
    }, 250);
  }
};
