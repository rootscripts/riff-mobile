
'use strict';

var audioEngine = window.audioEngine || (window.RiffAudioEngine ? new window.RiffAudioEngine() : null);
window.audioEngine = audioEngine;
var getReliableTrackDuration = window.getReliableTrackDuration || function() { return 0; };
window.getReliableTrackDuration = getReliableTrackDuration;

var isDraggingScrubber = window.isDraggingScrubber || false;
window.isDraggingScrubber = isDraggingScrubber;
var isHoveringScrubber = window.isHoveringScrubber || false;
window.isHoveringScrubber = isHoveringScrubber;
var isHoveringTvkScrubber = window.isHoveringTvkScrubber || false;
window.isHoveringTvkScrubber = isHoveringTvkScrubber;
var isPauseFading = window.isPauseFading || false;
window.isPauseFading = isPauseFading;
var frozenCurTime = window.frozenCurTime || 0;
window.frozenCurTime = frozenCurTime;
var trackToDownload = window.trackToDownload || null;
window.trackToDownload = trackToDownload;
var trimDraft = window.trimDraft || null;
window.trimDraft = trimDraft;
var scrubProgress = window.scrubProgress || 0;
window.scrubProgress = scrubProgress;

  var cachedTrackWidth = 0;
  var cachedTrackHeight = 40;
  var cachedTvkWidth = 0;
  var cachedTvkHeight = 0;
  var cachedBarBgWidth = 0;
  var cachedBarBgHeight = 88;
  var cachedNpWidth = 320;
  var cachedNpHeight = 480;
  var cachedTvkProgWidth = 320;
  var cachedTvkScrubber = null;
  var cachedTopMomentPin = null;
  var cachedTvkTopMomentPin = null;
  var cachedIsMobileScreen = Boolean(window.Capacitor) || !window.electronAPI || (document.documentElement && document.documentElement.classList.contains('is-mobile')) || window.innerWidth <= 768;
  var resizeCanvasesRaf = 0;
  var tvkSmoothedHeights = null;
  var barBgSmoothedHeights = null;
  var vizPrev = null;
  function vizSettings() {
    const smooth = Math.min(0.95, Math.max(0, (parseInt(localStorage.getItem('riff_viz_smooth') || '55', 10)) / 100));
    const sens = Math.min(3, Math.max(0, (parseInt(localStorage.getItem('riff_viz_sens') || '100', 10)) / 100));
    return { smooth, sens };
  }

  window.__getDpr = function() {
    return Math.min(window.devicePixelRatio || 1, 2);
  };

  function applyCanvasDimensions(canvas, cssW, cssH, dpr, setCssPx) {
    if (!canvas || cssW <= 0 || cssH <= 0) return false;
    const targetW = Math.max(1, Math.round(cssW * dpr));
    const targetH = Math.max(1, Math.round(cssH * dpr));
    if (canvas._lastWidth === targetW && canvas._lastHeight === targetH && canvas._lastDpr === dpr && (!setCssPx || (canvas._lastCssW === cssW && canvas._lastCssH === cssH))) {
      return false;
    }
    if (canvas.width !== targetW) canvas.width = targetW;
    if (canvas.height !== targetH) canvas.height = targetH;
    canvas._lastWidth = targetW;
    canvas._lastHeight = targetH;
    canvas._lastDpr = dpr;
    if (setCssPx) {
      if (canvas._lastCssW !== cssW) {
        canvas.style.width = `${cssW}px`;
        canvas._lastCssW = cssW;
      }
      if (canvas._lastCssH !== cssH) {
        canvas.style.height = `${cssH}px`;
        canvas._lastCssH = cssH;
      }
    }
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    return true;
  }

  function scheduleResizeCanvases() {
    if (resizeCanvasesRaf) return;
    resizeCanvasesRaf = requestAnimationFrame(() => {
      resizeCanvasesRaf = 0;
      resizeCanvases();
    });
  }

  function resizeCanvases() {
    if (document.hidden) return;
    const dpr = window.__getDpr();
    const winW = window.innerWidth || 0;
    const winH = window.innerHeight || 0;
    cachedIsMobileScreen = Boolean(window.Capacitor) || !window.electronAPI || (typeof isMobile === 'function' && isMobile()) || (document.documentElement && document.documentElement.classList.contains('is-mobile')) || (document.body && document.body.classList.contains('is-mobile')) || winW <= 768;

    const tvEl = el.tvKaraoke || document.getElementById('tv-karaoke');
    const isTvkVisible = Boolean(state && state.isTvKaraokeOpen && tvEl && !tvEl.classList.contains('hidden'));
    const isPlaybarVisible = Boolean(!cachedIsMobileScreen && !isTvkVisible && el.playbar && !el.playbar.classList.contains('hidden'));
    const isMiniVisible = Boolean(isPlaybarVisible && cachedBarWaveEnabled && !cachedBarVizBehind);
    const isBarBgVisible = Boolean(isPlaybarVisible && cachedBarWaveEnabled && (cachedBarVizBehind || document.body.classList.contains('viz-swift')));
    const isRpVisible = Boolean(!cachedIsMobileScreen && !isTvkVisible && state && state.isRightPanelOpen && cachedNpVizEnabled && el.rightPanel && !el.rightPanel.classList.contains('hidden'));

    const scrubberTrack = (!isTvkVisible && el.playbar && !el.playbar.classList.contains('hidden') && el.scrubberTrack && el.scrubberTrack.offsetParent !== null) ? el.scrubberTrack : null;
    const tvkCanvas = isTvkVisible ? document.getElementById('tvk-visualizer-canvas') : null;
    const barBgCanvas = isBarBgVisible ? (document.getElementById('bottom-visualizer') || document.getElementById('playbar-bg-visualizer')) : null;
    const npCanvas = isRpVisible ? document.getElementById('np-visualizer-canvas') : null;
    const tvkProgRow = isTvkVisible ? (document.getElementById('tvk-progress-row') || document.querySelector('.tvk-progress-row')) : null;

    const rawTrackW = scrubberTrack ? Math.round(scrubberTrack.clientWidth || 0) : 0;
    const tvkParent = tvkCanvas ? tvkCanvas.parentElement : null;
    const tvkParentW = tvkParent ? Math.round(tvkParent.clientWidth || 0) : 0;
    const tvkParentH = tvkParent ? Math.round(tvkParent.clientHeight || 0) : 0;
    const rawBarW = (barBgCanvas && el.playbar) ? Math.round(el.playbar.clientWidth || 0) : 0;
    const rawBarH = (barBgCanvas && el.playbar) ? Math.round(el.playbar.clientHeight || 88) : 88;
    const rawNpW = (npCanvas && el.rightPanel) ? Math.round(el.rightPanel.clientWidth || 0) : 0;
    const rawNpH = (npCanvas && el.rightPanel) ? Math.round(el.rightPanel.clientHeight || 0) : 0;
    const rawTvkProgW = tvkProgRow ? Math.round(tvkProgRow.clientWidth || 0) : 0;

    if (scrubberTrack) {
      let scrubberCanvas = el.scrubberCanvas || document.getElementById('squiggly-canvas');
      if (!scrubberCanvas) {
        scrubberCanvas = document.createElement('canvas');
        scrubberCanvas.id = 'squiggly-canvas';
        scrubberCanvas.className = 'squiggly-canvas';
        scrubberTrack.appendChild(scrubberCanvas);
      }
      el.scrubberCanvas = scrubberCanvas;
      if (!scrubberTrack._roBound && window.ResizeObserver) {
        scrubberTrack._roBound = true;
        new ResizeObserver((entries) => {
          const w = entries && entries[0] && entries[0].contentRect ? Math.round(entries[0].contentRect.width) : 0;
          if (w > 0 && w !== cachedTrackWidth) scheduleResizeCanvases();
        }).observe(scrubberTrack);
      }
      if (rawTrackW > 0) {
        const rw = Math.max(100, rawTrackW);
        const rh = 40;
        const widthChanged = cachedTrackWidth !== rw;
        cachedTrackWidth = rw;
        cachedTrackHeight = rh;
        const resized = applyCanvasDimensions(scrubberCanvas, rw, rh, dpr, true);
        if (resized || widthChanged) {
          hasDrawnPausedFrame = false;
          if (!animationFrameId && !document.hidden && state && state.isWindowVisible && typeof startVisualizers === 'function') {
            startVisualizers();
          }
        }
      } else {
        cachedTrackWidth = 0;
      }
    } else if (!isTvkVisible) {
      cachedTrackWidth = 0;
    }
    if (isMiniVisible && el.visualizerCanvas) {
      applyCanvasDimensions(el.visualizerCanvas, 60, 24, dpr, true);
    }
    if (tvkCanvas) {
      if (tvkParent && !tvkParent._tvkRoBound && window.ResizeObserver) {
        tvkParent._tvkRoBound = true;
        new ResizeObserver((entries) => {
          const rect = entries && entries[0] && entries[0].contentRect;
          const w = rect ? Math.round(rect.width) : 0;
          const h = rect ? Math.round(rect.height) : 0;
          if ((w > 0 && w !== tvkParent._lastRoW) || (h > 0 && h !== tvkParent._lastRoH)) {
            tvkParent._lastRoW = w;
            tvkParent._lastRoH = h;
            scheduleResizeCanvases();
          }
        }).observe(tvkParent);
      }
      const isNoLyrics = tvEl && tvEl.classList.contains('tv-nolyrics');
      const isSwift = isNoLyrics || (typeof getVizStyle === 'function' && getVizStyle() === 'swift');
      let cssW, cssH;
      if (cachedIsMobileScreen) {
        if (isNoLyrics) {
          cssW = tvkParentW > 50 ? tvkParentW : Math.max(260, Math.round(winW - 32));
          cssH = tvkParentH > 50 ? tvkParentH : Math.min(280, Math.max(120, Math.round(winH * 0.25)));
        } else {
          cssW = tvkParentW > 50 ? tvkParentW : Math.round(winW);
          cssH = isSwift
            ? Math.min(220, Math.max(140, Math.round(winH * 0.22)))
            : Math.min(130, Math.max(88, Math.round(winH * 0.13)));
        }
      } else if (isNoLyrics) {
        const sideW = Math.min(620, Math.max(340, Math.round(winW * 0.42)));
        cssW = sideW;
        cssH = sideW;
      } else {
        cssW = isSwift
          ? Math.min(1200, Math.max(640, Math.round(winW * 0.85)))
          : Math.min(760, Math.max(360, Math.round(winW * 0.64)));
        cssH = isSwift
          ? Math.min(360, Math.max(220, Math.round(winH * 0.38)))
          : Math.min(84, Math.max(52, Math.round(winH * 0.085)));
      }
      cachedTvkWidth = cssW;
      cachedTvkHeight = cssH;
      applyCanvasDimensions(tvkCanvas, cssW, cssH, dpr, true);
    }
    if (barBgCanvas && el.playbar) {
      if (!el.playbar._barRoBound && window.ResizeObserver) {
        el.playbar._barRoBound = true;
        new ResizeObserver((entries) => {
          const rect = entries && entries[0] && entries[0].contentRect;
          const w = rect ? Math.round(rect.width) : 0;
          const h = rect ? Math.round(rect.height) : 0;
          if ((w > 0 && w !== cachedBarBgWidth) || (h > 0 && h !== cachedBarBgHeight)) {
            scheduleResizeCanvases();
          }
        }).observe(el.playbar);
      }
      if (rawBarW > 0) {
        cachedBarBgWidth = rawBarW;
        cachedBarBgHeight = rawBarH || 88;
        applyCanvasDimensions(barBgCanvas, cachedBarBgWidth, cachedBarBgHeight, dpr, true);
      }
    }
    if (npCanvas && el.rightPanel) {
      if (!el.rightPanel._npRoBound && window.ResizeObserver) {
        el.rightPanel._npRoBound = true;
        new ResizeObserver((entries) => {
          const rect = entries && entries[0] && entries[0].contentRect;
          const w = rect ? Math.round(rect.width) : 0;
          const h = rect ? Math.round(rect.height) : 0;
          if ((w > 0 && w !== cachedNpWidth) || (h > 0 && h !== cachedNpHeight)) {
            scheduleResizeCanvases();
          }
        }).observe(el.rightPanel);
      }
      if (rawNpW > 0 && rawNpH > 0) {
        cachedNpWidth = rawNpW;
        cachedNpHeight = rawNpH;
        applyCanvasDimensions(npCanvas, cachedNpWidth, cachedNpHeight, dpr, true);
      }
    }
    if (tvkProgRow) {
      let tvkSquiggly = cachedTvkScrubber || document.getElementById('tvk-squiggly-canvas');
      if (!tvkSquiggly) {
        tvkSquiggly = document.createElement('canvas');
        tvkSquiggly.id = 'tvk-squiggly-canvas';
        tvkSquiggly.className = 'tvk-squiggly-canvas';
        tvkSquiggly.style.width = '100%';
        tvkSquiggly.style.height = '100%';
        tvkProgRow.appendChild(tvkSquiggly);
      }
      cachedTvkScrubber = tvkSquiggly;
      if (!tvkProgRow._roBound && window.ResizeObserver) {
        tvkProgRow._roBound = true;
        new ResizeObserver((entries) => {
          const w = entries && entries[0] && entries[0].contentRect ? Math.round(entries[0].contentRect.width) : 0;
          if (w > 0 && Math.abs(w - cachedTvkProgWidth) > 1) {
            cachedTvkProgWidth = Math.max(120, w);
            scheduleResizeCanvases();
          }
        }).observe(tvkProgRow);
      }
      if (rawTvkProgW > 0) {
        cachedTvkProgWidth = Math.max(120, rawTvkProgW);
      }
      const rw = cachedTvkProgWidth || 320;
      const rh = 36;
      const resized = applyCanvasDimensions(tvkSquiggly, rw, rh, dpr, false);
      if ((resized || !tvkSquiggly._drawnOnce) && typeof window.drawTvkScrubberNow === 'function') {
        tvkSquiggly._drawnOnce = true;
        window.drawTvkScrubberNow();
      }
    }
  }
  window.addEventListener('resize', scheduleResizeCanvases, { passive: true });
  setTimeout(resizeCanvases, 100);

  var smoothAmplitude = 0;
  var smoothPhase = 0;
  var scrubPhase = 0;
  var scrubProgress = 0;
  var scrubBuffered = 0;
  var scrubPrevKnobX = null;
  var scrubResetAnim = { active: false, from: 0, to: 0, startMs: 0, duration: 260 };

  function isProgressReducedMotion() {
    return (
      document.body.classList.contains('perf') ||
      document.body.classList.contains('disable-animations') ||
      document.body.classList.contains('force-reduced-motion') ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    );
  }

  function easeOutQuintLike(t) {
    const u = 1 - Math.max(0, Math.min(1, t));
    return 1 - (u * u * u * u);
  }

  function stepScrubProgress(targetProgress, dt, nowMs) {
    const target = Math.max(0, Math.min(1, Number.isFinite(targetProgress) ? targetProgress : 0));
    if (isDraggingScrubber || isProgressReducedMotion()) {
      scrubResetAnim.active = false;
      scrubProgress = target;
      return scrubProgress;
    }
    const delta = target - scrubProgress;
    if (delta < -0.025 || (scrubProgress > 0.01 && target === 0)) {
      if (!scrubResetAnim.active || Math.abs(scrubResetAnim.to - target) > 0.01) {
        scrubResetAnim.active = true;
        scrubResetAnim.from = scrubProgress;
        scrubResetAnim.to = target;
        scrubResetAnim.startMs = nowMs;
      }
    }
    if (scrubResetAnim.active) {
      if (target > scrubResetAnim.to + 0.025) {
        scrubResetAnim.active = false;
      } else {
        const elapsed = Math.max(0, nowMs - scrubResetAnim.startMs);
        const t = Math.min(1, elapsed / scrubResetAnim.duration);
        scrubProgress = scrubResetAnim.from + (scrubResetAnim.to - scrubResetAnim.from) * easeOutQuintLike(t);
        if (t >= 1) {
          scrubProgress = scrubResetAnim.to;
          scrubResetAnim.active = false;
        }
        return Math.max(0, Math.min(1, scrubProgress));
      }
    }
    if (!state.isPlaying) {
      scrubProgress = target;
    } else {
      scrubProgress += (target - scrubProgress) * Math.min(1, dt * 45);
    }
    return Math.max(0, Math.min(1, Number.isFinite(scrubProgress) ? scrubProgress : 0));
  }

  window.triggerScrubberReset = function(targetRatio = 0) {
    const target = Math.max(0, Math.min(1, Number.isFinite(targetRatio) ? targetRatio : 0));
    if (isDraggingScrubber || isProgressReducedMotion() || scrubProgress <= target + 0.01) {
      scrubResetAnim.active = false;
      scrubProgress = target;
      if (typeof window.syncTvkMobileProgress === 'function') window.syncTvkMobileProgress(target);
      return;
    }
    scrubResetAnim.active = true;
    scrubResetAnim.from = scrubProgress;
    scrubResetAnim.to = target;
    scrubResetAnim.startMs = performance.now();
    hasDrawnPausedFrame = false;
    if (!animationFrameId && state && state.isWindowVisible && !document.hidden) {
      startVisualizers();
    }
  };

  window.onAudioBufferUpdated = function(ratio, immediate) {
    if (immediate) {
      scrubBuffered = Number.isFinite(ratio) ? Math.max(0, Math.min(1, ratio)) : 0;
      window.__riffBufferedImmediate = false;
    }
    hasDrawnPausedFrame = false;
    if (state && state.isTvKaraokeOpen && typeof drawTvkScrubberNow === 'function') {
      drawTvkScrubberNow();
    }
    if (!animationFrameId && state && state.isWindowVisible && !document.hidden) {
      startVisualizers();
    }
  };
  var scrubKnobAnim = 0;
  var scrubThicknessAnim = 0;
  var tvkThicknessAnim = 0;
  var scrubLastTime = 0;
  var lastDisplayedSec = -1;
  var lastDisplayedDur = -1;
  var lastTimeupdateSec = -1;
  var miniCanvasHasDrawn = false;
  var tvkCanvasHasDrawn = false;
  var barBgCanvasHasDrawn = false;
  var npCanvasHasDrawn = false;
  var tvkFadeOutRaf = null;

  function fadeOutTvkVisualizer() {
    if (tvkFadeOutRaf) { cancelAnimationFrame(tvkFadeOutRaf); tvkFadeOutRaf = null; }
    const tvkCanvas = document.getElementById('tvk-visualizer-canvas');
    if (!tvkCanvas) return;
    const tvkCtx = tvkCanvas.getContext('2d');
    if (!tvkCtx) return;
    const dpr = window.__getDpr();
    const w = cachedTvkWidth || (tvkCanvas.width / dpr) || 500;
    const h = cachedTvkHeight || (tvkCanvas.height / dpr) || 64;
    let fadeStep = 0;
    function decay() {
      if (state.isPlaying) {
        tvkFadeOutRaf = null;
        return;
      }
      fadeStep++;
      let stillActive = false;
      if (tvkSmoothedHeights) {
        for (let i = 0; i < tvkSmoothedHeights.length; i++) {
          tvkSmoothedHeights[i] *= 0.88;
          if (tvkSmoothedHeights[i] > 0.4) stillActive = true;
          else tvkSmoothedHeights[i] = 0;
        }
      }
      tvkCtx.clearRect(0, 0, w, h);
      if (tvkSmoothedHeights && stillActive && fadeStep < 35) {
        const tvkVisColor = (state && state.tvkFg) || '#ffffff';
        const barCount = tvkSmoothedHeights.length;
        const gap = Math.max(3, Math.min(6, Math.round(w / 115)));
        const totalGap = gap * (barCount - 1);
        const barWidth = Math.max(4, Math.floor((w - totalGap) / barCount));
        const usedWidth = barCount * barWidth + totalGap;
        const startX = Math.max(0, (w - usedWidth) / 2);
        tvkCtx.save();
        tvkCtx.globalAlpha = Math.max(0, (1 - fadeStep / 35) * 0.85);
        for (let i = 0; i < barCount; i++) {
          const barH = tvkSmoothedHeights[i];
          if (barH > 0) {
            const x = startX + i * (barWidth + gap);
            const y = h - barH;
            tvkCtx.fillStyle = tvkVisColor;
            tvkCtx.beginPath();
            tvkCtx.roundRect(x, y, Math.max(0, barWidth), Math.max(0, barH), Math.max(0, Math.min(barWidth / 2, 3)));
            tvkCtx.fill();
          }
        }
        tvkCtx.restore();
        tvkFadeOutRaf = requestAnimationFrame(decay);
      } else {
        tvkCtx.clearRect(0, 0, w, h);
        tvkSmoothedHeights = null;
        tvkFadeOutRaf = null;
      }
    }
    decay();
  }

  function stopVisualizers() {
    if (animationFrameId) {
      cancelAnimationFrame(animationFrameId);
      animationFrameId = null;
    }
    const miniCanvas = el.visualizerCanvas;
    const miniCtx = miniCanvas ? miniCanvas.getContext('2d') : null;
    if (miniCtx && miniCanvas) miniCtx.clearRect(0, 0, 60, 24);
    fadeOutTvkVisualizer();
    if (audioEngine && audioEngine.setAnalyserEnabled) {
      audioEngine.setAnalyserEnabled(false);
    }
    if (el.coverContainer && el.coverContainer.style.transform) {
      el.coverContainer.style.transform = '';
    }
  }

  var cachedVizStyle = localStorage.getItem('riff_viz_style') || (localStorage.getItem('riff_viz_connected') === '1' ? 'wave' : 'bars');
  var cachedVizConnected = cachedVizStyle === 'wave';
  var cachedBarWaveEnabled = localStorage.getItem('riff_bar_wave') === '1';
  var cachedNpVizEnabled = localStorage.getItem('riff_np_viz') !== '0';
  var cachedProgressBgEnabled = localStorage.getItem('riff_progress_bg') !== 'false';
  var cachedBarVizBehind = (localStorage.getItem('riff_bar_viz_pos') || 'behind') === 'behind';
  var cachedTvkVisEnabled = localStorage.getItem('riff_tvk_visualizer') !== 'false';
  var cachedTvkVisLyricsEnabled = localStorage.getItem('riff_tvk_visualizer_lyrics') !== 'false';

  function syncVizSettingsCache() {
    cachedVizStyle = localStorage.getItem('riff_viz_style') || (localStorage.getItem('riff_viz_connected') === '1' ? 'wave' : 'bars');
    cachedVizConnected = cachedVizStyle === 'wave';
    cachedBarWaveEnabled = localStorage.getItem('riff_bar_wave') === '1';
    cachedNpVizEnabled = localStorage.getItem('riff_np_viz') !== '0';
    cachedProgressBgEnabled = localStorage.getItem('riff_progress_bg') !== 'false';
    cachedBarVizBehind = document.body ? document.body.classList.contains('bar-viz-behind') : ((localStorage.getItem('riff_bar_viz_pos') || 'behind') === 'behind');
    cachedTvkVisEnabled = localStorage.getItem('riff_tvk_visualizer') !== 'false';
    cachedTvkVisLyricsEnabled = localStorage.getItem('riff_tvk_visualizer_lyrics') !== 'false';
  }
  window.syncVizSettingsCache = syncVizSettingsCache;

  function isAnyVisualizerNeeded(overrideBarWave) {
    const barWave = typeof overrideBarWave === 'boolean' ? overrideBarWave : (localStorage.getItem('riff_bar_wave') === '1');
    const bassPulse = Boolean(state.vfx && state.vfx.bassPulse);
    const tvEl = el.tvKaraoke || document.getElementById('tv-karaoke');
    const isTvkNoLyrics = Boolean(tvEl && tvEl.classList.contains('tv-nolyrics'));
    const tvkVisEnabled = cachedTvkVisEnabled && !(tvEl && tvEl.classList.contains('no-tvk-visualizer'));
    const tvkVisLyricsEnabled = cachedTvkVisLyricsEnabled && Boolean(tvEl && tvEl.classList.contains('tvk-show-lyrics-visualizer'));
    const tvkActive = state.isTvKaraokeOpen && tvkVisEnabled && (isTvkNoLyrics ? true : tvkVisLyricsEnabled);
    const npVis = localStorage.getItem('riff_np_viz') !== '0';
    const isNpOpen = Boolean(state.isRightPanelOpen && el.rightPanel && !el.rightPanel.classList.contains('hidden'));
    const npActive = npVis && isNpOpen;
    return barWave || bassPulse || tvkActive || npActive;
  }

  function getVizStyle() {
    return cachedVizStyle;
  }

  function isVizConnectedMode() {
    return cachedVizConnected;
  }
  var liquidWavePhase = 0;
  var liquidSpringNodes = new Float32Array(36);
  var liquidVelocityNodes = new Float32Array(36);

  function drawConnectedLiquidWave(ctx, w, h, heights, color) {
    const rawN = heights.length;
    if (!rawN || w <= 0 || h <= 0) return;
    liquidWavePhase += 0.075;

    const count = 34;
    if (!ctx.canvas._springNodes || ctx.canvas._springNodes.length !== count) {
      ctx.canvas._springNodes = new Float32Array(count);
    }
    const springNodes = ctx.canvas._springNodes;

    let peakEnergy = 0;
    for (let i = 0; i < rawN; i++) {
      if (heights[i] > peakEnergy) peakEnergy = heights[i];
    }
    const maxRef = Math.max(h * 0.55, 16);

    for (let i = 0; i < count; i++) {
      const normX = i / (count - 1);
      const centerDist = Math.abs(normX - 0.5) * 2;
      const isRightSide = normX >= 0.5;
      const mappedBin = isRightSide
        ? Math.pow(centerDist, 0.82) * Math.min(rawN - 1, 18)
        : Math.pow(centerDist, 0.78) * Math.min(rawN - 1, 15);
      const b0 = Math.floor(mappedBin);
      const b1 = Math.min(rawN - 1, b0 + 1);
      const frac = mappedBin - b0;
      const rawH = (heights[b0] || 0) * (1 - frac) + (heights[b1] || 0) * frac;

      const cleanSignal = Math.max(0, rawH - 0.5);
      const normSig = Math.min(1, cleanSignal / maxRef);
      const boosted = Math.pow(normSig, 0.55) * h * 0.92;

      const windowEnv = Math.pow(Math.sin(normX * Math.PI), 0.58);
      const harmonic = boosted > 0.6
        ? (Math.sin(i * 0.65 + liquidWavePhase) * 0.14 + Math.cos(i * 0.35 - liquidWavePhase * 1.3) * 0.09) * boosted
        : 0;
      const target = Math.max(0, Math.min(h - 1.5, (boosted + harmonic) * windowEnv));

      const cur = springNodes[i] || 0;
      if (target > cur) {
        springNodes[i] = cur + (target - cur) * 0.68;
      } else {
        springNodes[i] = cur + (target - cur) * 0.22;
      }
      if (springNodes[i] < 0.15) springNodes[i] = 0;
    }

    const pts = [{ x: 0, y: h }];
    const stepX = w / (count + 1);
    for (let i = 0; i < count; i++) {
      const nPrev = springNodes[Math.max(0, i - 1)];
      const nCur = springNodes[i];
      const nNext = springNodes[Math.min(count - 1, i + 1)];
      const val = nPrev * 0.2 + nCur * 0.6 + nNext * 0.2;
      pts.push({ x: (i + 1) * stepX, y: Math.max(1, h - val) });
    }
    pts.push({ x: w, y: h });

    ctx.save();
    if (color) ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(pts.length - 1, i + 2)];
      const tension = 0.18;
      const cp1x = p1.x + (p2.x - p0.x) * tension;
      const cp1y = Math.max(0.5, Math.min(h, p1.y + (p2.y - p0.y) * tension));
      const cp2x = p2.x - (p3.x - p1.x) * tension;
      const cp2y = Math.max(0.5, Math.min(h, p2.y - (p3.y - p1.y) * tension));
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  var swiftRot = 0;
  var swiftBars = new Float32Array(48);

  function drawSwiftVisualizer(ctx, w, h, freqData, color, isBottom = false) {
    if (!ctx || w <= 0 || h <= 0) return;
    const nowMs = performance.now();
    const dtRot = Math.min(0.05, Math.max(0, (nowMs - (window._lastSwiftRotMs || nowMs)) / 1000));
    window._lastSwiftRotMs = nowMs;
    swiftRot = (swiftRot + dtRot * 0.14) % (Math.PI * 2);

    const isTvk = Boolean(state && state.isTvKaraokeOpen);
    const isTvkNoLyrics = isTvk && Boolean(el.tvKaraoke && el.tvKaraoke.classList.contains('tv-nolyrics'));
    const isFullCircle = isTvkNoLyrics || (isTvk && Math.abs(w - h) < 140);
    const cx = w / 2;
    const maxR = Math.min(w, h) / 2;
    const barMax = isFullCircle ? (maxR * 0.28) : (h * 0.40);
    const R = isFullCircle ? Math.max(36, maxR - barMax - 18) : (isTvk ? Math.min(w * 0.32, h * 0.60) : Math.min(w * 0.44, Math.max(260, h * 3.6)));
    const cy = isFullCircle ? (h / 2) : (isTvk ? (h + 10) : (h + R * 0.84 - (h * 0.44)));
    const cookieR = (theta) => R * (0.84 + 0.08 * Math.cos(8 * (theta - swiftRot)));

    ctx.save();
    ctx.beginPath();
    const steps = 120;
    for (let s = 0; s <= steps; s++) {
      const a = (s / steps) * (Math.PI * 2);
      const r = cookieR(a);
      const px = cx + r * Math.cos(a);
      const py = cy + r * Math.sin(a);
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.clip();

    if (m3c && m3c.imgReady && m3c.img) {
      try {
        ctx.drawImage(m3c.img, cx - R, cy - R, R * 2, R * 2);
      } catch (_) {
        ctx.fillStyle = color || '#ffffff';
        ctx.fill();
      }
    } else {
      ctx.fillStyle = color || '#ffffff';
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = color || '#ffffff';

    const hasData = Boolean(freqData && freqData.length);
    const halfArc = isTvk ? (Math.PI / 2) : Math.min(Math.PI * 0.46, Math.acos(Math.min(0.92, Math.max(0.1, (cy - h) / (R * 0.92)))));
    for (let i = 0; i < 48; i++) {
      const a = isFullCircle
        ? ((i / 48) * (Math.PI * 2) - Math.PI / 2)
        : (isTvk ? (-Math.PI + (i / 47) * Math.PI) : (-Math.PI / 2 - halfArc + (i / 47) * (2 * halfArc)));
      const centerIdx = i < 24 ? (23 - i) : (i - 24);
      let targetVal = 0;
      if (hasData) {
        const bin = Math.min(freqData.length - 1, centerIdx * 2);
        const bNext = Math.min(freqData.length - 1, bin + 1);
        const raw = ((freqData[bin] || 0) + (freqData[bNext] || 0)) * 0.5;
        targetVal = Math.min(1, Math.max(0, raw / 255));
      }
      const factor = targetVal > swiftBars[i] ? 0.45 : 0.18;
      swiftBars[i] += (targetVal - swiftBars[i]) * factor;

      const bassProximity = 1 - (centerIdx / 23);
      if (isFullCircle || isTvk) {
        ctx.lineWidth = 3.8 + Math.pow(bassProximity, 1.4) * 3.8;
      } else {
        ctx.lineWidth = 1.6 + Math.pow(bassProximity, 1.4) * 1.4;
      }

      const r0 = cookieR(a) + (isFullCircle ? 8 : (isTvk ? 8 : 5));
      const r1 = r0 + (isFullCircle ? 6 : (isTvk ? 6 : 5)) + swiftBars[i] * (isFullCircle ? barMax : (isTvk ? (h * 0.28) : (h * 0.40)));

      const x0 = cx + Math.cos(a) * r0;
      const y0 = cy + Math.sin(a) * r0;
      const x1 = cx + Math.cos(a) * r1;
      const y1 = cy + Math.sin(a) * r1;

      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    ctx.restore();
  }

  var lastFrameTime = 0;
  function startVisualizers() {
    if (state.isWindowVisible === false || document.hidden) return;
    if (animationFrameId) {
      cancelAnimationFrame(animationFrameId);
      animationFrameId = null;
    }
    const anyVizNeeded = isAnyVisualizerNeeded();
    if (audioEngine && audioEngine.setAnalyserEnabled) {
      audioEngine.setAnalyserEnabled(anyVizNeeded);
    }

    const analyserNode = audioEngine && audioEngine.getAnalyserNode ? audioEngine.getAnalyserNode() : null;
    const miniCanvas = el.visualizerCanvas;
    const miniCtx = miniCanvas ? miniCanvas.getContext('2d') : null;
    const tvkCanvas = document.getElementById('tvk-visualizer-canvas');
    const tvkCtx = tvkCanvas ? tvkCanvas.getContext('2d') : null;
    const barBgCanvas = document.getElementById('bottom-visualizer') || document.getElementById('playbar-bg-visualizer');
    const barBgCtx = barBgCanvas ? barBgCanvas.getContext('2d') : null;
    const npCanvas = document.getElementById('np-visualizer-canvas');
    const npCtx = npCanvas ? npCanvas.getContext('2d') : null;

    if (el.rightPanel && !el.rightPanel._hasNpVizScroll) {
      el.rightPanel._hasNpVizScroll = true;
      let npVizScrollRaf = 0;
      let cachedNpCanvas = npCanvas;
      el.rightPanel.addEventListener('scroll', () => {
        if (npVizScrollRaf) return;
        npVizScrollRaf = requestAnimationFrame(() => {
          npVizScrollRaf = 0;
          if (!cachedNpCanvas || !cachedNpCanvas.isConnected) cachedNpCanvas = document.getElementById('np-visualizer-canvas');
          if (cachedNpCanvas && el.rightPanel) cachedNpCanvas.style.transform = `translate3d(0, ${el.rightPanel.scrollTop}px, 0)`;
        });
      }, { passive: true });
    }

    let bufferLength = analyserNode ? analyserNode.frequencyBinCount : 0;
    let freqData = bufferLength > 0 ? new Uint8Array(bufferLength) : null;

    function renderLoop(timestamp) {
      animationFrameId = null;
      if (document.hidden || state.isWindowVisible === false) {
        if (audioEngine && audioEngine.setAnalyserEnabled) audioEngine.setAnalyserEnabled(false);
        return;
      }

      const isMob = cachedIsMobileScreen;
      const isPerf = document.body.classList.contains('perf');
      const tvEl = el.tvKaraoke || document.getElementById('tv-karaoke');
      const isTvkOpen = Boolean(state.isTvKaraokeOpen && tvEl && !tvEl.classList.contains('hidden'));
      const isTvkNoLyrics = Boolean(tvEl && tvEl.classList.contains('tv-nolyrics'));
      const tvkVisEnabled = cachedTvkVisEnabled && !(tvEl && tvEl.classList.contains('no-tvk-visualizer'));
      const tvkVisLyricsEnabled = cachedTvkVisLyricsEnabled && Boolean(tvEl && tvEl.classList.contains('tvk-show-lyrics-visualizer'));
      const isVisualizerVisible = Boolean(miniCanvas && !cachedBarVizBehind && !isTvkOpen && !isMob && cachedBarWaveEnabled);
      const isTvkVisualizerVisible = Boolean(isTvkOpen && tvkCanvas && tvkVisEnabled && (isTvkNoLyrics ? true : tvkVisLyricsEnabled));
      const isBehindVizVisible = Boolean((cachedBarVizBehind || document.body.classList.contains('viz-swift')) && cachedBarWaveEnabled && !document.body.classList.contains('mini') && !isMob);
      const isNpOpen = Boolean(!isMob && state.isRightPanelOpen && el.rightPanel && !el.rightPanel.classList.contains('hidden'));
      const isNpVizVisible = Boolean(cachedNpVizEnabled && isNpOpen && !isTvkOpen);
      const needBassPulse = Boolean(state.vfx && state.vfx.bassPulse && !isMob);
      let scrubberCanvas = el.scrubberCanvas || (el.scrubberCanvas = document.getElementById('squiggly-canvas'));
      if (!isTvkOpen && el.scrubberTrack && el.scrubberTrack.offsetParent !== null) {
        const liveTrackW = el.scrubberTrack.clientWidth > 0 ? Math.max(100, Math.round(el.scrubberTrack.clientWidth)) : 0;
        if (!scrubberCanvas || !cachedTrackWidth || (liveTrackW > 0 && cachedTrackWidth !== liveTrackW)) {
          resizeCanvases();
          scrubberCanvas = el.scrubberCanvas || (el.scrubberCanvas = document.getElementById('squiggly-canvas'));
        }
      }
      const hasDesktopScrubber = Boolean(!isTvkOpen && scrubberCanvas && el.scrubberTrack && el.scrubberTrack.offsetParent !== null && cachedTrackWidth > 0);
      const isScrubResetting = Boolean(scrubResetAnim && scrubResetAnim.active);
      const hasActiveVisualWork = isTvkOpen || isVisualizerVisible || isTvkVisualizerVisible || isBehindVizVisible || isNpVizVisible || needBassPulse || hasDesktopScrubber || isNpOpen || isDraggingScrubber || isScrubResetting;

      if (!hasActiveVisualWork) {
        animationFrameId = null;
        if (audioEngine && audioEngine.setAnalyserEnabled) audioEngine.setAnalyserEnabled(false);
        return;
      }

      if (!state.isPlaying && !isDraggingScrubber && !isScrubResetting) {
        if (hasDrawnPausedFrame) {
          animationFrameId = null;
          if (audioEngine && audioEngine.setAnalyserEnabled) audioEngine.setAnalyserEnabled(false);
          return;
        }
        hasDrawnPausedFrame = true;
        animationFrameId = null;
      } else {
        hasDrawnPausedFrame = false;
        if (!animationFrameId) animationFrameId = requestAnimationFrame(renderLoop);
      }

      const isPerfOrUnfocused = isPerf || (!isMob && !document.hasFocus()) || (isMob && !isDraggingScrubber && !isScrubResetting);
      const minFrameInterval = isPerfOrUnfocused ? 32 : 15.5;
      if ((state.isPlaying || isDraggingScrubber || isScrubResetting) && minFrameInterval > 0 && (timestamp - lastFrameTime < minFrameInterval)) return;
      lastFrameTime = timestamp;

      const dpr = window.__getDpr();

      try {
        const activeTrim = state.currentTrack ? getTrackTrim(state.currentTrack) : null;
        if (!state.isLoadingTrack && state.isPlaying && activeTrim && Number.isFinite(activeTrim.end) && activeTrim.end > (activeTrim.start || 0) + 1.5 && el.nativeAudio && !isDraggingScrubber) {
          if (activeTrim.start > 0 && el.nativeAudio.currentTime < activeTrim.start - 0.25) {
            el.nativeAudio.currentTime = activeTrim.start;
          } else if (activeTrim.end > activeTrim.start && el.nativeAudio.currentTime >= activeTrim.end) {
            if (state.isRepeat) {
              el.nativeAudio.currentTime = activeTrim.start;
              playSmooth();
            } else {
              state._isNaturalEnding = true;
              try { playNext(); } finally { state._isNaturalEnding = false; }
            }
            return;
          }
        }
      } catch (_) {}
      const ccPlayhead = el.ccPlayhead || (el.ccPlayhead = document.getElementById('cc-playhead'));
      if (ccPlayhead && typeof trackToDownload !== 'undefined' && trackToDownload && isSameTrack(state.currentTrack, trackToDownload) && typeof trimDraft !== 'undefined' && trimDraft && trimDraft.dur > 0) {
        const cur = el.nativeAudio ? (el.nativeAudio.currentTime || 0) : 0;
        const pct = Math.max(0, Math.min(100, (cur / trimDraft.dur) * 100));
        ccPlayhead.style.left = `${pct}%`;
        if (ccPlayhead.style.transform) ccPlayhead.style.transform = '';
      }

      const activeGap = cachedActiveGapEl;
      const uiFrozen = typeof isUIFrozen === 'function' ? isUIFrozen() : false;

      if (!uiFrozen && state.isPlaying) {
        const smoothCur = typeof getSmoothAudioTime === 'function' ? getSmoothAudioTime() : ((el.nativeAudio && el.nativeAudio.currentTime) || 0);
        if ((isTvkOpen || isNpOpen) && state.syncedLyrics && state.syncedLyrics.length > 0) {
          updateSyncedLyricsHighlight(smoothCur);
        }
        if (isTvkOpen) {
          if (el.tvkTimeCurrent) {
            const t = formatDuration(smoothCur);
            if (el.tvkTimeCurrent.textContent !== t) el.tvkTimeCurrent.textContent = t;
          }
          const dur = getReliableTrackDuration();
          if (el.tvkTimeDuration && dur > 0) {
            const d = formatDuration(dur);
            if (el.tvkTimeDuration.textContent !== d) el.tvkTimeDuration.textContent = d;
          }
        }
      }

      if (!uiFrozen && activeGap && state.isPlaying && state.syncedLyrics) {
        const curTime = getSmoothAudioTime();
        const lookAhead = state.isCustomLyrics ? 0.25 : 0.0;
        updateActiveGapProgress(activeGap, curTime + lookAhead);
      }

      try {
        if (!uiFrozen && !isPerf && (isVisualizerVisible || isTvkVisualizerVisible || isBehindVizVisible || isNpVizVisible || needBassPulse)) {
        if (!freqData && audioEngine && audioEngine.getAnalyserNode) {
          const an = audioEngine.getAnalyserNode();
          if (an && an.frequencyBinCount) {
            freqData = new Uint8Array(an.frequencyBinCount);
          }
        }
        if (freqData && audioEngine && audioEngine.getFrequencyData) {
          audioEngine.getFrequencyData(freqData);

          let bassEnergy = (freqData[0] + freqData[1] + freqData[2] + freqData[3]) / (4 * 255);

          if (needBassPulse) {
            const scaleMul = 1.0 + (bassEnergy * 0.035);
            const targetTransform = `scale(${scaleMul.toFixed(3)})`;
            if (el.coverContainer && el.coverContainer.style.transform !== targetTransform) {
              el.coverContainer.style.transform = targetTransform;
            }
          } else {
            if (el.coverContainer && el.coverContainer.style.transform) el.coverContainer.style.transform = '';
          }

          try {
            if (miniCtx && miniCanvas && isVisualizerVisible && !isTvkOpen) {
              miniCanvasHasDrawn = true;
              miniCtx.clearRect(0, 0, 60, 24);
              if (state.isPlaying) {
                const barCount = 12;
                const barWidth = 3;
                const gap = 2;
                const startX = (60 - (barCount * (barWidth + gap))) / 2;
                const isConnected = isVizConnectedMode();
                const miniHeights = isConnected ? [] : null;

                for (let i = 0; i < barCount; i++) {
                  const val = freqData[i * 2] || 0;
                  let barHeight = (val / 255) * (24 - 4);
                  if (barHeight < 2) barHeight = 2;

                  if (isConnected) {
                    miniHeights.push(barHeight);
                  } else {
                    const x = startX + i * (barWidth + gap);
                    const y = 24 - barHeight;

                    miniCtx.fillStyle = '#ffffff';
                    miniCtx.beginPath();
                    miniCtx.roundRect(x, y, Math.max(0, barWidth), Math.max(0, barHeight), 2);
                    miniCtx.fill();
                  }
                }
                if (isConnected && miniHeights) {
                  drawConnectedLiquidWave(miniCtx, 52, 24, miniHeights, '#ffffff');
                }
              }
            }
          } catch (_) {}

          try {
            if (tvkCtx && tvkCanvas) {
              if (isTvkVisualizerVisible) {
                tvkCanvasHasDrawn = true;
              const tvkVisColor = (state && state.tvkFg) || '#ffffff';
              const w = cachedTvkWidth || (tvkCanvas.width / dpr) || 600;
              const h = cachedTvkHeight || (tvkCanvas.height / dpr) || 64;

              tvkCtx.clearRect(0, 0, w, h);

              const vizStyle = getVizStyle();
              if (isTvkNoLyrics || vizStyle === 'swift') {
                drawSwiftVisualizer(tvkCtx, w, h, (state.isPlaying ? freqData : null), tvkVisColor);
              } else if (state.isPlaying && freqData) {
                const data = freqData;
                const { smooth, sens } = vizSettings();
                if (!vizPrev || vizPrev.length !== data.length) vizPrev = new Float32Array(data.length);
                for (let i = 0; i < data.length; i++) {
                  const v = Math.min(255, data[i] * sens);
                  vizPrev[i] = vizPrev[i] * smooth + v * (1 - smooth);
                }

                const barCount = 28;
                if (!tvkSmoothedHeights || tvkSmoothedHeights.length !== barCount) {
                  tvkSmoothedHeights = new Float32Array(barCount);
                }

                const gap = Math.max(3, Math.min(6, Math.round(w / 115)));
                const totalGap = gap * (barCount - 1);
                const barWidth = Math.max(4, Math.floor((w - totalGap) / barCount));
                const usedWidth = barCount * barWidth + totalGap;
                const startX = Math.max(0, (w - usedWidth) / 2);
                const minHeight = 4;
                const usableHeight = Math.max(10, h - minHeight - 2);

                const isConn = isVizConnectedMode();
                for (let i = 0; i < barCount; i++) {
                  const b0 = i * 2;
                  const b1 = Math.min(63, b0 + 1);
                  const raw = ((vizPrev[b0] || 0) + (vizPrev[b1] || 0)) * 0.5;

                  const norm = raw / 255;
                  const compressed = Math.pow(norm, 1.3) * 0.78;
                  const targetHeight = minHeight + compressed * usableHeight;

                  const barH = targetHeight;
                  tvkSmoothedHeights[i] = barH;

                  if (!isConn) {
                    const x = startX + i * (barWidth + gap);
                    const y = h - barH;

                    tvkCtx.fillStyle = tvkVisColor;
                    tvkCtx.beginPath();
                    tvkCtx.roundRect(x, y, Math.max(0, barWidth), Math.max(0, barH), Math.max(0, Math.min(barWidth / 2, 3)));
                    tvkCtx.fill();
                  }
                }
                if (isConn) {
                  tvkCtx.save();
                  tvkCtx.translate(startX, 0);
                  drawConnectedLiquidWave(tvkCtx, usedWidth, h, tvkSmoothedHeights, tvkVisColor);
                  tvkCtx.restore();
                }
              } else if (tvkSmoothedHeights) {
                let anyActive = false;
                const barCount = tvkSmoothedHeights.length;
                const gap = Math.max(3, Math.min(6, Math.round(w / 115)));
                const totalGap = gap * (barCount - 1);
                const barWidth = Math.max(4, Math.floor((w - totalGap) / barCount));
                const usedWidth = barCount * barWidth + totalGap;
                const startX = Math.max(0, (w - usedWidth) / 2);
                const minHeight = 4;

                const isConn = isVizConnectedMode();
                for (let i = 0; i < barCount; i++) {
                  tvkSmoothedHeights[i] += (minHeight - tvkSmoothedHeights[i]) * 0.15;
                  if (tvkSmoothedHeights[i] > minHeight + 0.5) anyActive = true;

                  if (!isConn) {
                    const barH = tvkSmoothedHeights[i];
                    const x = startX + i * (barWidth + gap);
                    const y = h - barH;

                    tvkCtx.fillStyle = tvkVisColor;
                    tvkCtx.beginPath();
                    tvkCtx.roundRect(x, y, Math.max(0, barWidth), Math.max(0, barH), Math.max(0, Math.min(barWidth / 2, 3)));
                    tvkCtx.fill();
                  }
                }
                if (isConn) {
                  tvkCtx.save();
                  tvkCtx.translate(startX, 0);
                  drawConnectedLiquidWave(tvkCtx, usedWidth, h, tvkSmoothedHeights, tvkVisColor);
                  tvkCtx.restore();
                }
                if (!anyActive) {
                  tvkSmoothedHeights = null;
                }
              }
            } else if (tvkCanvasHasDrawn) {
              const w = cachedTvkWidth || (tvkCanvas.width / dpr) || 600;
              const h = cachedTvkHeight || (tvkCanvas.height / dpr) || 64;
              tvkCtx.clearRect(0, 0, w, h);
              tvkCanvasHasDrawn = false;
              tvkSmoothedHeights = null;
            }
          }
        } catch (_) {}

          try {
            if (barBgCtx && barBgCanvas && isBehindVizVisible && !isTvkOpen) {
              barBgCanvasHasDrawn = true;
              const bw = cachedBarBgWidth || (barBgCanvas.width / dpr) || 200;
              const bh = cachedBarBgHeight || (barBgCanvas.height / dpr) || 88;
              barBgCtx.clearRect(0, 0, bw, bh);

              const vizStyle = getVizStyle();
              const color = cachedPrimaryColor || '#ffffff';
              if (vizStyle === 'swift') {
                drawSwiftVisualizer(barBgCtx, bw, bh, (state.isPlaying ? freqData : null), color);
              } else if (state.isPlaying && freqData) {
                const { smooth, sens } = vizSettings();
                const halfCount = 26;
                if (!barBgSmoothedHeights || barBgSmoothedHeights.length !== halfCount) {
                  barBgSmoothedHeights = new Float32Array(halfCount);
                }
                const usableHeight = bh - 6;
                const minHeight = 3;
                for (let i = 0; i < halfCount; i++) {
                  const b0 = i * 2;
                  const b1 = Math.min(freqData.length - 1, b0 + 1);
                  const raw = (((freqData[b0] || 0) + (freqData[b1] || 0)) * 0.5) * sens;
                  const norm = Math.min(1, Math.max(0, raw / 255));
                  const targetH = minHeight + Math.pow(norm, 1.25) * usableHeight;
                  barBgSmoothedHeights[i] = barBgSmoothedHeights[i] * smooth + targetH * (1 - smooth);
                }

                const symCount = halfCount * 2;
                const symHeights = new Float32Array(symCount);
                for (let i = 0; i < halfCount; i++) {
                  const hVal = barBgSmoothedHeights[i];
                  symHeights[halfCount - 1 - i] = hVal;
                  symHeights[halfCount + i] = hVal;
                }

                const isConn = isVizConnectedMode();
                barBgCtx.fillStyle = color;
                if (isConn) {
                  drawConnectedLiquidWave(barBgCtx, bw, bh, symHeights, color);
                } else {
                  const gap = 2;
                  const totalGap = gap * (symCount - 1);
                  const barW = Math.max(2, (bw - totalGap) / symCount);
                  const actualTotal = symCount * barW + totalGap;
                  const startX = Math.max(0, (bw - actualTotal) / 2);
                  for (let i = 0; i < symCount; i++) {
                    const barH = Math.max(2, Math.min(bh - 2, symHeights[i]));
                    const x = startX + i * (barW + gap);
                    barBgCtx.beginPath();
                    barBgCtx.roundRect(x, bh - barH, Math.max(0, barW), Math.max(0, barH), 3);
                    barBgCtx.fill();
                  }
                }
              } else if (barBgSmoothedHeights) {
                let anyActive = false;
                const halfCount = 26;
                const minHeight = 3;
                for (let i = 0; i < halfCount; i++) {
                  barBgSmoothedHeights[i] += (minHeight - barBgSmoothedHeights[i]) * 0.15;
                  if (barBgSmoothedHeights[i] > minHeight + 0.5) anyActive = true;
                }
                const symCount = halfCount * 2;
                const symHeights = new Float32Array(symCount);
                for (let i = 0; i < halfCount; i++) {
                  const hVal = barBgSmoothedHeights[i];
                  symHeights[halfCount - 1 - i] = hVal;
                  symHeights[halfCount + i] = hVal;
                }
                const isConn = isVizConnectedMode();
                barBgCtx.fillStyle = color;
                if (isConn) {
                  drawConnectedLiquidWave(barBgCtx, bw, bh, symHeights, color);
                } else {
                  const gap = 2;
                  const totalGap = gap * (symCount - 1);
                  const barW = Math.max(2, (bw - totalGap) / symCount);
                  const actualTotal = symCount * barW + totalGap;
                  const startX = Math.max(0, (bw - actualTotal) / 2);
                  for (let i = 0; i < symCount; i++) {
                    const barH = Math.max(2, Math.min(bh - 2, symHeights[i]));
                    const x = startX + i * (barW + gap);
                    barBgCtx.beginPath();
                    barBgCtx.roundRect(x, bh - barH, Math.max(0, barW), Math.max(0, barH), 3);
                    barBgCtx.fill();
                  }
                }
                if (!anyActive) {
                  barBgSmoothedHeights = null;
                }
              }
            }
          } catch (_) {}

          try {
            if (npCtx && npCanvas && isNpVizVisible && !isTvkOpen) {
              npCanvasHasDrawn = true;
              const nw = cachedNpWidth || (npCanvas.width / dpr) || 320;
              const nh = cachedNpHeight || (npCanvas.height / dpr) || 480;
              npCtx.clearRect(0, 0, nw, nh);

              const vizH = Math.min(115, Math.round(nh * 0.22));
              npCtx.save();
              npCtx.translate(0, nh - vizH);

              const vizStyle = getVizStyle();
              const color = cachedPrimaryColor || '#ffffff';
              if (vizStyle === 'swift') {
                drawSwiftVisualizer(npCtx, nw, vizH, (state.isPlaying ? freqData : null), color, true);
              } else {
                const targetArea = vizH;
                const halfCount = 26;
                const symCount = halfCount * 2;
                const symHeights = new Float32Array(symCount);
                const minH = 3;
                const usableH = targetArea - 6;

                let npSmoothed = window._npSmoothedHeights;
                if (!npSmoothed || npSmoothed.length !== halfCount) {
                  npSmoothed = window._npSmoothedHeights = new Float32Array(halfCount);
                }

                if (state.isPlaying && freqData) {
                  const { smooth, sens } = vizSettings();
                  const smoothFactor = Math.min(0.95, Math.max(0.05, 1 - (smooth || 0.6) * 0.85));
                  for (let i = 0; i < halfCount; i++) {
                    const b0 = i * 2;
                    const b1 = Math.min(freqData.length - 1, b0 + 1);
                    const raw = (((freqData[b0] || 0) + (freqData[b1] || 0)) * 0.5) * sens;
                    const norm = Math.min(1, Math.max(0, raw / 255));
                    const targetH = minH + Math.pow(norm, 1.25) * usableH;
                    npSmoothed[i] += (targetH - npSmoothed[i]) * smoothFactor;
                    symHeights[halfCount - 1 - i] = npSmoothed[i];
                    symHeights[halfCount + i] = npSmoothed[i];
                  }
                } else {
                  for (let i = 0; i < halfCount; i++) {
                    npSmoothed[i] += (minH - npSmoothed[i]) * 0.2;
                    symHeights[halfCount - 1 - i] = npSmoothed[i];
                    symHeights[halfCount + i] = npSmoothed[i];
                  }
                }

                const isConn = isVizConnectedMode();
                npCtx.fillStyle = color;
                if (isConn) {
                  drawConnectedLiquidWave(npCtx, nw, vizH, symHeights, color);
                } else {
                  const gap = 2;
                  const totalGap = gap * (symCount - 1);
                  const barW = Math.max(2, (nw - totalGap) / symCount);
                  const actualTotal = symCount * barW + totalGap;
                  const startX = Math.max(0, (nw - actualTotal) / 2);
                  for (let i = 0; i < symCount; i++) {
                    const barH = Math.max(2, Math.min(vizH - 2, symHeights[i]));
                    const x = startX + i * (barW + gap);
                    npCtx.beginPath();
                    npCtx.roundRect(x, vizH - barH, Math.max(0, barW), Math.max(0, barH), 3);
                    npCtx.fill();
                  }
                }
              }
              npCtx.restore();
            }
          } catch (_) {}
        }
      } else {
        if (audioEngine && audioEngine.setAnalyserEnabled && !isAnyVisualizerNeeded() && !activeGap) audioEngine.setAnalyserEnabled(false);
        if (el.coverContainer && el.coverContainer.style.transform) el.coverContainer.style.transform = '';
        try { if (miniCtx && miniCanvas && miniCanvasHasDrawn) { miniCtx.clearRect(0, 0, 60, 24); miniCanvasHasDrawn = false; } } catch (_) {}
        try {
          if (tvkCtx && tvkCanvas && tvkCanvasHasDrawn) {
            const w = cachedTvkWidth || (tvkCanvas.width / dpr) || 500;
            const h = cachedTvkHeight || (tvkCanvas.height / dpr) || 64;
            tvkCtx.clearRect(0, 0, w, h);
            tvkCanvasHasDrawn = false;
          }
        } catch (_) {}
        try {
          if (barBgCtx && barBgCanvas && barBgCanvasHasDrawn) {
            const bw = cachedBarBgWidth || (barBgCanvas.width / dpr) || 200;
            const bh = cachedBarBgHeight || (barBgCanvas.height / dpr) || 88;
            barBgCtx.clearRect(0, 0, bw, bh);
            barBgCanvasHasDrawn = false;
          }
        } catch (_) {}
        try {
          if (npCtx && npCanvas && npCanvasHasDrawn) {
            const nw = cachedNpWidth || (npCanvas.width / dpr) || 320;
            const nh = cachedNpHeight || (npCanvas.height / dpr) || 480;
            npCtx.clearRect(0, 0, nw, nh);
            npCanvasHasDrawn = false;
          }
        } catch (_) {}
      }
    } catch (_) {}

      const tvkScrubber = cachedTvkScrubber || (cachedTvkScrubber = document.getElementById('tvk-squiggly-canvas'));
      if (hasDesktopScrubber || (isTvkOpen && tvkScrubber)) {
        const sCtx = hasDesktopScrubber ? scrubberCanvas.getContext('2d') : null;
        const sw = cachedTrackWidth;
        const sh = cachedTrackHeight || 40;
        if (!isTvkOpen && sCtx) sCtx.clearRect(0, 0, sw, sh);

        const nowMs = performance.now();
        const dt = (scrubLastTime <= 0 || nowMs <= scrubLastTime) ? 0.016 : Math.min((nowMs - scrubLastTime) / 1000, 0.05);
        scrubLastTime = nowMs;

        const dur = getReliableTrackDuration();
        let cur = (el.nativeAudio && Number.isFinite(el.nativeAudio.currentTime)) ? el.nativeAudio.currentTime : 0;
        if (isPauseFading) {
          cur = frozenCurTime;
        }

        if (isTvkOpen) {
          const mProgFill = document.getElementById('tvk-mobile-prog-fill');
          if (mProgFill) {
            const mCur = (isDraggingScrubber && state.scrubberDragTargetTime !== undefined) ? state.scrubberDragTargetTime : cur;
            const mRatio = dur > 0 ? Math.max(0, Math.min(1, mCur / dur)) : 0;
            if (typeof window.syncTvkMobileProgress === 'function') {
              window.syncTvkMobileProgress(mRatio);
            } else {
              const mPct = `${(mRatio * 100).toFixed(3)}%`;
              if (mProgFill._lastW !== mPct) {
                mProgFill._lastW = mPct;
                mProgFill.style.width = mPct;
              }
            }
            if (typeof window.syncClassicSeekSliders === 'function') window.syncClassicSeekSliders(mRatio);
          }
        }

        if (isDraggingScrubber && state.scrubberDragTargetTime !== undefined) {
          cur = state.scrubberDragTargetTime;
          const t = formatDuration(cur);
          if (el.timeCurrent && el.timeCurrent.textContent !== t) el.timeCurrent.textContent = t;
          if (el.tvkTimeCurrent && el.tvkTimeCurrent.textContent !== t) el.tvkTimeCurrent.textContent = t;
          if (el.tvkSeekSlider && !isDraggingTvkSeek && dur > 0) {
            const val = Math.round((cur / dur) * 1000);
            if (el.tvkSeekSlider.value != val) el.tvkSeekSlider.value = val;
          }
        } else if (state.isPlaying) {
          const roundedSec = Math.floor(cur);
          if (lastDisplayedSec !== roundedSec) {
            lastDisplayedSec = roundedSec;
            const t = formatDuration(cur);
            if (el.timeCurrent && el.timeCurrent.textContent !== t) el.timeCurrent.textContent = t;
            if (el.tvkTimeCurrent && el.tvkTimeCurrent.textContent !== t) el.tvkTimeCurrent.textContent = t;
          }
          const roundedDur = Math.floor(dur);
          if (dur > 0 && lastDisplayedDur !== roundedDur) {
            lastDisplayedDur = roundedDur;
            const d = formatDuration(dur);
            if (el.timeDuration && el.timeDuration.textContent !== d) el.timeDuration.textContent = d;
            if (el.tvkTimeDuration && el.tvkTimeDuration.textContent !== d) el.tvkTimeDuration.textContent = d;
          }
          if (el.tvkSeekSlider && !isDraggingTvkSeek && dur > 0) {
            const val = Math.round((cur / dur) * 1000);
            if (el.tvkSeekSlider.value != val) el.tvkSeekSlider.value = val;
          }
          if (cur > 5 && !state.nextTrackPrefetched) {
            state.nextTrackPrefetched = true;
            prefetchNextQueueTrack();
          }
        }

        const momentTime = (!uiFrozen && state.currentTrack && dur > 0 && typeof getTopMoment === 'function')
          ? getTopMoment(state.currentTrack)
          : null;

        const targetBuffered = Number.isFinite(window.__riffBufferedRatio)
          ? Math.max(0, Math.min(1, window.__riffBufferedRatio))
          : 0;
        if (window.__riffBufferedImmediate || targetBuffered === 0) {
          scrubBuffered = targetBuffered;
          window.__riffBufferedImmediate = false;
        } else {
          scrubBuffered += (targetBuffered - scrubBuffered) * Math.min(1, dt * 12);
          if (Math.abs(targetBuffered - scrubBuffered) <= 0.002) scrubBuffered = targetBuffered;
        }
        scrubBuffered = Math.max(0, Math.min(1, Number.isFinite(scrubBuffered) ? scrubBuffered : 0));

        if (!isTvkOpen && sCtx) {
          if (momentTime !== null && sw > 0) {
            const pin1 = (cachedTopMomentPin && cachedTopMomentPin.isConnected) ? cachedTopMomentPin : (cachedTopMomentPin = document.getElementById('top-moment-pin'));
            if (pin1 && pin1.classList.contains('visible')) {
              const padLeft = 5.5;
              const padRight = 5.5;
              const trackWidth = Math.max(0, sw - padLeft - padRight);
              const curPx = padLeft + Math.max(0, Math.min(1, cur / dur)) * trackWidth;
              const momentPx = padLeft + Math.max(0, Math.min(1, momentTime / dur)) * trackWidth;
              const fillPct = Math.max(0, Math.min(100, ((curPx - (momentPx - 9)) / 18) * 100));
              const fillStr = `${fillPct.toFixed(1)}%`;
              if (pin1._lastFill !== fillStr) {
                pin1._lastFill = fillStr;
                pin1.style.setProperty('--fill-pct', fillStr);
              }
            }
          }

          const targetProgress = dur > 0 ? Math.max(0, Math.min(1, cur / dur)) : 0;
          scrubProgress = stepScrubProgress(targetProgress, dt, performance.now());

          const targetAnim = isDraggingScrubber ? 1 : 0;
          scrubKnobAnim += (targetAnim - scrubKnobAnim) * Math.min(1, Math.max(0, dt * 16));
          scrubKnobAnim = Math.max(0, Math.min(1, Number.isFinite(scrubKnobAnim) ? scrubKnobAnim : 0));

          const targetThick = (isDraggingScrubber || isHoveringScrubber) ? 1 : 0;
          scrubThicknessAnim += (targetThick - scrubThicknessAnim) * Math.min(1, Math.max(0, dt * 14));
          scrubThicknessAnim = Math.max(0, Math.min(1, Number.isFinite(scrubThicknessAnim) ? scrubThicknessAnim : 0));
          const currentLineWidth = 5.5 + (8.5 - 5.5) * scrubThicknessAnim;

          const padLeft = 5.5;
          const padRight = 5.5;
          const trackWidth = Math.max(0, sw - padLeft - padRight);
          const knobCenterX = Math.max(padLeft, Math.min(sw - padRight, padLeft + scrubProgress * trackWidth));

          if (scrubPrevKnobX === null) scrubPrevKnobX = knobCenterX;
          scrubPrevKnobX = knobCenterX;

          const k = (2 * Math.PI) / 42;

          if (state.isPlaying) {
            scrubPhase = (scrubPhase + 3.5 * dt) % (Math.PI * 200);
          }

          const noKnob = document.body.classList.contains('no-knob');
          const waveStart = padLeft;
          const waveEnd = knobCenterX;
          const bgEndX = sw - padRight;

          const centerY = sh / 2;

          const isLightTheme = document.body.classList.contains('light') || document.body.classList.contains('theme-light') || document.body.getAttribute('data-theme') === 'light';
          sCtx.shadowBlur = 0;
          sCtx.shadowColor = 'transparent';

          if (padLeft < bgEndX - 1) {
            sCtx.save();
            sCtx.shadowBlur = 0;
            sCtx.shadowColor = 'transparent';
            sCtx.globalAlpha = isLightTheme ? 0.14 : 0.18;
            sCtx.beginPath();
            sCtx.lineWidth = currentLineWidth;
            sCtx.lineCap = 'round';
            sCtx.strokeStyle = isLightTheme ? '#000000' : '#ffffff';
            sCtx.moveTo(padLeft, centerY);
            sCtx.lineTo(bgEndX, centerY);
            sCtx.stroke();
            sCtx.restore();
          }

          if (scrubBuffered > 0 && padLeft < bgEndX - 1) {
            const bufEndX = Math.max(padLeft, Math.min(bgEndX, padLeft + scrubBuffered * trackWidth));
            if (bufEndX > padLeft + 0.5) {
              sCtx.save();
              sCtx.shadowBlur = 0;
              sCtx.shadowColor = 'transparent';
              sCtx.globalAlpha = 0.22;
              sCtx.beginPath();
              sCtx.lineWidth = currentLineWidth;
              sCtx.lineCap = 'round';
              sCtx.strokeStyle = '#ffffff';
              sCtx.moveTo(padLeft, centerY);
              sCtx.lineTo(bufEndX, centerY);
              sCtx.stroke();
              sCtx.restore();
            }
          }

          if (waveEnd > waveStart) {
            sCtx.save();
            sCtx.shadowBlur = 0;
            sCtx.shadowColor = 'transparent';
            sCtx.beginPath();
            sCtx.lineWidth = currentLineWidth;
            sCtx.lineCap = 'round';
            sCtx.lineJoin = 'round';
            sCtx.strokeStyle = isLightTheme ? '#111111' : '#ffffff';

            const isWavy = !document.body.classList.contains('no-wavy') && localStorage.getItem('riff_wavy_progress') === 'true';
            if (!isWavy) {
              sCtx.moveTo(waveStart, centerY);
              sCtx.lineTo(waveEnd, centerY);
              sCtx.stroke();
            } else {
              const step = 2;
              for (let x = waveStart; x <= waveEnd; x += step) {
                const angle = (x - waveStart) * k + scrubPhase;
                const y = centerY + Math.sin(angle) * 3;
                if (x === waveStart) {
                  sCtx.moveTo(x, y);
                } else {
                  sCtx.lineTo(x, y);
                }
              }
              const finalY = centerY + Math.sin((waveEnd - waveStart) * k + scrubPhase) * 3;
              sCtx.lineTo(waveEnd, finalY);
              sCtx.stroke();
            }
            sCtx.restore();
          }

          if (momentTime !== null && sw > 0) {
            const pin1 = (cachedTopMomentPin && cachedTopMomentPin.isConnected) ? cachedTopMomentPin : (cachedTopMomentPin = document.getElementById('top-moment-pin'));
            if (pin1 && pin1.classList.contains('visible')) {
              const momentPx = padLeft + Math.max(0, Math.min(1, momentTime / dur)) * trackWidth;
              sCtx.save();
              sCtx.globalCompositeOperation = 'destination-out';
              sCtx.beginPath();
              sCtx.arc(momentPx, centerY, 9.5, 0, Math.PI * 2);
              sCtx.fill();
              sCtx.restore();
            }
          }

          const isKnobExplicit = !noKnob && localStorage.getItem('riff_progress_knob') === 'true';
          const showKnob = isKnobExplicit && (isDraggingScrubber || isHoveringScrubber);
          if (showKnob) {
            sCtx.beginPath();
            sCtx.arc(knobCenterX, centerY, 6.5, 0, Math.PI * 2);
            sCtx.fillStyle = '#ffffff';
            sCtx.fill();
          }
        } else if (isTvkOpen && tvkScrubber) {
          const tCtx = tvkScrubber.getContext('2d');
          const tvkRowEl = document.getElementById('tvk-progress-row');
          if (tvkRowEl && tvkRowEl.clientWidth > 0) {
            cachedTvkProgWidth = Math.max(120, Math.round(tvkRowEl.clientWidth));
          }
          const tw = cachedTvkProgWidth || 320;
          const th = 36;
          applyCanvasDimensions(tvkScrubber, tw, th, dpr, false);
          tCtx.clearRect(0, 0, tw, th);

          const targetProgress = dur > 0 ? Math.max(0, Math.min(1, cur / dur)) : 0;
          scrubProgress = stepScrubProgress(targetProgress, dt, performance.now());

          const targetAnim = isDraggingScrubber ? 1 : 0;
          scrubKnobAnim += (targetAnim - scrubKnobAnim) * Math.min(1, Math.max(0, dt * 16));
          scrubKnobAnim = Math.max(0, Math.min(1, Number.isFinite(scrubKnobAnim) ? scrubKnobAnim : 0));

          const targetTvkThick = (isDraggingScrubber || isHoveringTvkScrubber || isMob) ? 1 : 0;
          tvkThicknessAnim += (targetTvkThick - tvkThicknessAnim) * Math.min(1, Math.max(0, dt * 14));
          tvkThicknessAnim = Math.max(0, Math.min(1, Number.isFinite(tvkThicknessAnim) ? tvkThicknessAnim : 0));
          const currentTvkLineWidth = isMob ? 5.5 : (5.5 + (8.5 - 5.5) * tvkThicknessAnim);

          const padLeft = 10;
          const padRight = 10;
          const trackWidth = Math.max(0, tw - padLeft - padRight);
          const knobCenterX = Math.max(padLeft, Math.min(tw - padRight, padLeft + scrubProgress * trackWidth));

          if (scrubPrevKnobX === null) scrubPrevKnobX = knobCenterX;
          scrubPrevKnobX = knobCenterX;

          const k = (2 * Math.PI) / 42;

          if (state.isPlaying) {
            scrubPhase = (scrubPhase + 3.5 * dt) % (Math.PI * 200);
          }

          const waveStart = padLeft;
          const waveEnd = knobCenterX;
          const bgEndX = tw - padRight;
          const centerY = th / 2;

          tCtx.save();
          tCtx.shadowBlur = 0;
          tCtx.shadowColor = 'transparent';
          tCtx.globalAlpha = 0.18;
          tCtx.beginPath();
          tCtx.lineWidth = currentTvkLineWidth;
          tCtx.lineCap = 'round';
          tCtx.strokeStyle = '#ffffff';
          tCtx.moveTo(padLeft, centerY);
          tCtx.lineTo(bgEndX, centerY);
          tCtx.stroke();
          tCtx.restore();

          if (scrubBuffered > 0 && padLeft < bgEndX - 1) {
            const tvkBufEndX = Math.max(padLeft, Math.min(bgEndX, padLeft + scrubBuffered * trackWidth));
            if (tvkBufEndX > padLeft + 0.5) {
              tCtx.save();
              tCtx.shadowBlur = 0;
              tCtx.shadowColor = 'transparent';
              tCtx.globalAlpha = 0.22;
              tCtx.beginPath();
              tCtx.lineWidth = currentTvkLineWidth;
              tCtx.lineCap = 'round';
              tCtx.strokeStyle = '#ffffff';
              tCtx.moveTo(padLeft, centerY);
              tCtx.lineTo(tvkBufEndX, centerY);
              tCtx.stroke();
              tCtx.restore();
            }
          }

          if (waveEnd > waveStart) {
            tCtx.save();
            tCtx.shadowBlur = 0;
            tCtx.shadowColor = 'transparent';
            tCtx.beginPath();
            tCtx.lineWidth = currentTvkLineWidth;
            tCtx.lineCap = 'round';
            tCtx.lineJoin = 'round';
            tCtx.strokeStyle = '#ffffff';

            const isTvkWavy = !isMob && !document.body.classList.contains('no-wavy') && localStorage.getItem('riff_wavy_progress') === 'true';
            if (!isTvkWavy) {
              tCtx.moveTo(waveStart, centerY);
              tCtx.lineTo(waveEnd, centerY);
              tCtx.stroke();
            } else {
              const step = 2;
              for (let x = waveStart; x <= waveEnd; x += step) {
                const angle = (x - waveStart) * k + scrubPhase;
                const y = centerY + Math.sin(angle) * 3;
                if (x === waveStart) {
                  tCtx.moveTo(x, y);
                } else {
                  tCtx.lineTo(x, y);
                }
              }
              const finalY = centerY + Math.sin((waveEnd - waveStart) * k + scrubPhase) * 3;
              tCtx.lineTo(waveEnd, finalY);
              tCtx.stroke();
            }
            tCtx.restore();
          }

          const mobileRailLoop = document.getElementById('tvk-mobile-prog-rail');
          if (momentTime !== null && dur > 0) {
            const pin2 = (cachedTvkTopMomentPin && cachedTvkTopMomentPin.isConnected) ? cachedTvkTopMomentPin : (cachedTvkTopMomentPin = document.getElementById('tvk-top-moment-pin'));
            if (pin2 && pin2.classList.contains('visible')) {
              const momRatio = Math.max(0, Math.min(1, momentTime / dur));
              if (mobileRailLoop && mobileRailLoop.clientWidth > 0) {
                const railW = mobileRailLoop.clientWidth;
                const tmX = `${(momRatio * 100).toFixed(4)}%`;
                if (!mobileRailLoop.classList.contains('has-top-moment')) mobileRailLoop.classList.add('has-top-moment');
                if (mobileRailLoop._lastTmX !== tmX) {
                  mobileRailLoop._lastTmX = tmX;
                  mobileRailLoop.style.setProperty('--tm-x', tmX);
                }
                const leftStr = `calc(10px + (100% - 20px) * ${momRatio.toFixed(4)})`;
                if (pin2._lastLeft !== leftStr) {
                  pin2._lastLeft = leftStr;
                  pin2.style.left = leftStr;
                }
                const curRailPx = Math.max(0, Math.min(1, cur / dur)) * railW;
                const momRailPx = momRatio * railW;
                const tvkFillPct = Math.max(0, Math.min(100, ((curRailPx - (momRailPx - 9)) / 18) * 100));
                const fillStr = `${tvkFillPct.toFixed(1)}%`;
                if (pin2._lastFill !== fillStr) {
                  pin2._lastFill = fillStr;
                  pin2.style.setProperty('--fill-pct', fillStr);
                }
              } else {
                const tvkCurPx = padLeft + Math.max(0, Math.min(1, cur / dur)) * trackWidth;
                const tvkMomentPx = padLeft + momRatio * trackWidth;
                tCtx.save();
                tCtx.globalCompositeOperation = 'destination-out';
                tCtx.beginPath();
                tCtx.arc(tvkMomentPx, centerY, 9.5, 0, Math.PI * 2);
                tCtx.fill();
                tCtx.restore();

                const leftStr = `${tvkMomentPx}px`;
                const topStr = `${centerY}px`;
                if (pin2._lastLeft !== leftStr) {
                  pin2._lastLeft = leftStr;
                  pin2.style.left = leftStr;
                }
                if (pin2._lastTop !== topStr) {
                  pin2._lastTop = topStr;
                  pin2.style.top = topStr;
                }
                const tvkFillPct = Math.max(0, Math.min(100, ((tvkCurPx - (tvkMomentPx - 9)) / 18) * 100));
                const fillStr = `${tvkFillPct.toFixed(1)}%`;
                if (pin2._lastFill !== fillStr) {
                  pin2._lastFill = fillStr;
                  pin2.style.setProperty('--fill-pct', fillStr);
                }
              }
            }
          } else if (mobileRailLoop && mobileRailLoop.classList.contains('has-top-moment')) {
            mobileRailLoop.classList.remove('has-top-moment');
            mobileRailLoop.style.removeProperty('--tm-x');
            mobileRailLoop._lastTmX = '';
          }
        }
      }
    }
  }

  function drawTvkScrubberNow() {
    const tvkScrubber = cachedTvkScrubber || (cachedTvkScrubber = document.getElementById('tvk-squiggly-canvas'));
    if (!tvkScrubber) return;
    const dur = getReliableTrackDuration();
    let cur = (el.nativeAudio && Number.isFinite(el.nativeAudio.currentTime)) ? el.nativeAudio.currentTime : 0;
    if (isPauseFading) cur = frozenCurTime;
    if (isDraggingScrubber && state.scrubberDragTargetTime !== undefined) cur = state.scrubberDragTargetTime;

    const tCtx = tvkScrubber.getContext('2d');
    if (!tCtx) return;
    const curDpr = window.__getDpr();
    const tvkRowEl = document.getElementById('tvk-progress-row');
    if (tvkRowEl && tvkRowEl.clientWidth > 0) {
      cachedTvkProgWidth = Math.max(120, Math.round(tvkRowEl.clientWidth));
    }
    const tw = cachedTvkProgWidth || 320;
    const th = 36;
    applyCanvasDimensions(tvkScrubber, tw, th, curDpr, false);
    tCtx.clearRect(0, 0, tw, th);

    const padLeft = 10;
    const padRight = 10;
    const trackWidth = Math.max(0, tw - padLeft - padRight);
    const targetProgress = dur > 0 ? Math.max(0, Math.min(1, cur / dur)) : 0;
    scrubProgress = targetProgress;
    if (typeof window.syncTvkMobileProgress === 'function') {
      window.syncTvkMobileProgress(targetProgress);
    } else {
      const mProgFill = document.getElementById('tvk-mobile-prog-fill');
      if (mProgFill) {
        const mPct = `${(targetProgress * 100).toFixed(3)}%`;
        if (mProgFill._lastW !== mPct) {
          mProgFill._lastW = mPct;
          mProgFill.style.width = mPct;
        }
      }
    }
    if (typeof window.syncClassicSeekSliders === 'function') window.syncClassicSeekSliders(targetProgress);
    const knobCenterX = Math.max(padLeft, Math.min(tw - padRight, padLeft + scrubProgress * trackWidth));
    const currentTvkLineWidth = 5.5;
    const centerY = th / 2;

    tCtx.save();
    tCtx.shadowBlur = 0;
    tCtx.shadowColor = 'transparent';
    tCtx.globalAlpha = 0.18;
    tCtx.beginPath();
    tCtx.lineWidth = currentTvkLineWidth;
    tCtx.lineCap = 'round';
    tCtx.strokeStyle = '#ffffff';
    tCtx.moveTo(padLeft, centerY);
    tCtx.lineTo(tw - padRight, centerY);
    tCtx.stroke();
    tCtx.restore();

    const bufNowRatio = Number.isFinite(window.__riffBufferedRatio) ? Math.max(0, Math.min(1, window.__riffBufferedRatio)) : 0;
    scrubBuffered = bufNowRatio;
    if (bufNowRatio > 0 && trackWidth > 1) {
      const bufNowEndX = Math.max(padLeft, Math.min(tw - padRight, padLeft + bufNowRatio * trackWidth));
      if (bufNowEndX > padLeft + 0.5) {
        tCtx.save();
        tCtx.shadowBlur = 0;
        tCtx.shadowColor = 'transparent';
        tCtx.globalAlpha = 0.22;
        tCtx.beginPath();
        tCtx.lineWidth = currentTvkLineWidth;
        tCtx.lineCap = 'round';
        tCtx.strokeStyle = '#ffffff';
        tCtx.moveTo(padLeft, centerY);
        tCtx.lineTo(bufNowEndX, centerY);
        tCtx.stroke();
        tCtx.restore();
      }
    }

    if (knobCenterX > padLeft) {
      tCtx.save();
      tCtx.shadowBlur = 0;
      tCtx.shadowColor = 'transparent';
      tCtx.beginPath();
      tCtx.lineWidth = currentTvkLineWidth;
      tCtx.lineCap = 'round';
      tCtx.strokeStyle = '#ffffff';
      tCtx.moveTo(padLeft, centerY);
      tCtx.lineTo(knobCenterX, centerY);
      tCtx.stroke();
      tCtx.restore();
    }

    const mobileRailNow = document.getElementById('tvk-mobile-prog-rail');
    if (state.currentTrack) {
      const tvkMomentTime = typeof getTopMoment === 'function' ? getTopMoment(state.currentTrack) : null;
      if (tvkMomentTime !== null && dur > 0) {
        const pin2 = (cachedTvkTopMomentPin && cachedTvkTopMomentPin.isConnected) ? cachedTvkTopMomentPin : (cachedTvkTopMomentPin = document.getElementById('tvk-top-moment-pin'));
        if (pin2 && pin2.classList.contains('visible')) {
          const momRatio = Math.max(0, Math.min(1, tvkMomentTime / dur));
          if (mobileRailNow && mobileRailNow.clientWidth > 0) {
            const railW = mobileRailNow.clientWidth;
            const tmX = `${(momRatio * 100).toFixed(4)}%`;
            if (!mobileRailNow.classList.contains('has-top-moment')) mobileRailNow.classList.add('has-top-moment');
            if (mobileRailNow._lastTmX !== tmX) {
              mobileRailNow._lastTmX = tmX;
              mobileRailNow.style.setProperty('--tm-x', tmX);
            }
            const leftStr = `calc(10px + (100% - 20px) * ${momRatio.toFixed(4)})`;
            if (pin2._lastLeft !== leftStr) {
              pin2._lastLeft = leftStr;
              pin2.style.left = leftStr;
            }
            const curRailPx = targetProgress * railW;
            const momRailPx = momRatio * railW;
            const tvkFillPct = Math.max(0, Math.min(100, ((curRailPx - (momRailPx - 9)) / 18) * 100));
            const fillStr = `${tvkFillPct.toFixed(1)}%`;
            if (pin2._lastFill !== fillStr) {
              pin2._lastFill = fillStr;
              pin2.style.setProperty('--fill-pct', fillStr);
            }
          } else {
            const tvkCurPx = knobCenterX;
            const tvkMomentPx = padLeft + momRatio * trackWidth;
            tCtx.save();
            tCtx.globalCompositeOperation = 'destination-out';
            tCtx.beginPath();
            tCtx.arc(tvkMomentPx, centerY, 9.5, 0, Math.PI * 2);
            tCtx.fill();
            tCtx.restore();

            const leftStr = `${tvkMomentPx}px`;
            const topStr = `${centerY}px`;
            if (pin2._lastLeft !== leftStr) {
              pin2._lastLeft = leftStr;
              pin2.style.left = leftStr;
            }
            if (pin2._lastTop !== topStr) {
              pin2._lastTop = topStr;
              pin2.style.top = topStr;
            }
            const tvkFillPct = Math.max(0, Math.min(100, ((tvkCurPx - (tvkMomentPx - 9)) / 18) * 100));
            const fillStr = `${tvkFillPct.toFixed(1)}%`;
            if (pin2._lastFill !== fillStr) {
              pin2._lastFill = fillStr;
              pin2.style.setProperty('--fill-pct', fillStr);
            }
          }
        }
      } else if (mobileRailNow && mobileRailNow.classList.contains('has-top-moment')) {
        mobileRailNow.classList.remove('has-top-moment');
        mobileRailNow.style.removeProperty('--tm-x');
        mobileRailNow._lastTmX = '';
      }
    } else if (mobileRailNow && mobileRailNow.classList.contains('has-top-moment')) {
      mobileRailNow.classList.remove('has-top-moment');
      mobileRailNow.style.removeProperty('--tm-x');
      mobileRailNow._lastTmX = '';
    }
  }
  window.drawTvkScrubberNow = drawTvkScrubberNow;

  function handleVisibilityChange(visible) {
    state.isWindowVisible = visible;
    syncBgVideoPlayback();
    if (audioEngine && audioEngine.setHidden) audioEngine.setHidden(!visible);
    if (!visible) {
      if (typeof lyricsScrollRaf !== 'undefined' && lyricsScrollRaf) {
        cancelAnimationFrame(lyricsScrollRaf);
        lyricsScrollRaf = 0;
      }
      if (typeof gradientRaf !== 'undefined' && gradientRaf) {
        cancelAnimationFrame(gradientRaf);
        gradientRaf = 0;
      }
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
      }
      if (typeof cacheRafId !== 'undefined' && cacheRafId) {
        cancelAnimationFrame(cacheRafId);
        cacheRafId = 0;
      }
      document.body.classList.add('app-paused');
      document.body.classList.add('hidden-window');
      if (typeof updateCoverAnimVisibility === 'function') updateCoverAnimVisibility();
      window.electronAPI?.clearWebFrameCache?.();
    } else {
      document.body.classList.remove('app-paused');
      document.body.classList.remove('hidden-window');
      if (typeof updateCoverAnimVisibility === 'function') updateCoverAnimVisibility();
      resizeCanvases();
      hasDrawnPausedFrame = false;
      if (state.isPlaying || isDraggingScrubber || scrubResetAnim.active) startVisualizers();
      if (typeof cacheModal !== 'undefined' && cacheModal && cacheModal.classList.contains('visible') && typeof cacheRafId !== 'undefined' && !cacheRafId) {
        cacheRafId = requestAnimationFrame(cacheFrame);
      }
      if (typeof updateLyricsPadding === 'function') {
        const syncOnRestore = () => {
          updateLyricsPadding();
          state.forceSnapLyrics = true;
          state.forceLyricsScroll = true;
          state.lastActiveLyricIdx = -1;
          if (el.nativeAudio) updateSyncedLyricsHighlight(el.nativeAudio.currentTime || 0);
        };
        syncOnRestore();
        requestAnimationFrame(syncOnRestore);
        setTimeout(syncOnRestore, 80);
        setTimeout(syncOnRestore, 220);
      }
    }
  }

  document.addEventListener('visibilitychange', () => {
    handleVisibilityChange(!document.hidden);
  });

  if (window.electronAPI && window.electronAPI.onWindowVisibility) {
    window.electronAPI.onWindowVisibility(visible => handleVisibilityChange(visible));
  }

  var setUnfocused = (unfocused) => {
    if (unfocused === document.body.classList.contains('unfocused')) return;
    document.body.classList.toggle('unfocused', unfocused);
  };

  var triggerRendererMemoryTrim = () => {
    try {
      if (typeof window.gc === 'function') {
        window.gc();
      }
    } catch (_) {}
  };

  window.addEventListener('blur', () => {
    setUnfocused(true);
    setTimeout(triggerRendererMemoryTrim, 800);
  });
  window.addEventListener('focus', () => setUnfocused(false));
  setInterval(triggerRendererMemoryTrim, 30 * 1000);

  var cachedScrubberDragRect = null;
  function updateScrubberPositionFromEvent(e) {
    if (!el.scrubberTrack) return 0;
    const rect = cachedScrubberDragRect || el.scrubberTrack.getBoundingClientRect();
    const scale = rect.width > 0 && cachedTrackWidth > 0
      ? (rect.width / cachedTrackWidth)
      : 1;
    const padLeft = 5.5 * scale;
    const trackWidth = Math.max(1, rect.width - 2 * padLeft);
    let pos = (e.clientX - rect.left - padLeft) / trackWidth;
    pos = Math.max(0, Math.min(1, pos));
    const dur = getReliableTrackDuration();
    const targetTime = pos * dur;

    state.scrubberDragTargetTime = targetTime;
    scrubResetAnim.active = false;
    scrubProgress = pos;
    if (el.timeCurrent) el.timeCurrent.textContent = formatDuration(targetTime);
    if (typeof window.syncClassicSeekSliders === 'function') window.syncClassicSeekSliders(pos);
    return targetTime;
  }

  if (el.scrubberTrack) {
    el.scrubberTrack.addEventListener('mouseenter', () => {
      isHoveringScrubber = true;
      hasDrawnPausedFrame = false;
      if (!animationFrameId) startVisualizers();
    });
    el.scrubberTrack.addEventListener('mouseleave', () => {
      isHoveringScrubber = false;
      hasDrawnPausedFrame = false;
      if (!animationFrameId) startVisualizers();
    });
    el.scrubberTrack.addEventListener('mousedown', (e) => {
      if (e.button === 2) return;
      cachedScrubberDragRect = el.scrubberTrack.getBoundingClientRect();
      isDraggingScrubber = true;
      hasDrawnPausedFrame = false;
      if (!animationFrameId) startVisualizers();
      el.scrubberTrack.classList.add('dragging');
      updateScrubberPositionFromEvent(e);
    });
    el.scrubberTrack.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!state.currentTrack) return;
      cachedScrubberDragRect = null;
      const targetTime = updateScrubberPositionFromEvent(e);
      openTrackContextMenu(e, state.currentTrack, { timestamp: targetTime });
    });
  }

  window.addEventListener('mousemove', (e) => {
    if (!isDraggingScrubber || isDraggingTvkScrubber) return;
    updateScrubberPositionFromEvent(e);
  });

  window.addEventListener('mouseup', (e) => {
    if (!isDraggingScrubber || isDraggingTvkScrubber) return;
    isDraggingScrubber = false;
    if (el.scrubberTrack) el.scrubberTrack.classList.remove('dragging');
    const targetTime = updateScrubberPositionFromEvent(e);
    cachedScrubberDragRect = null;
    if (!isNaN(targetTime) && el.nativeAudio) {
      el.nativeAudio.currentTime = targetTime;
      updateMediaPositionState();
    }
    state.scrubberDragTargetTime = undefined;
  });

  var isDraggingTvkScrubber = false;
  var cachedTvkRowDragRect = null;
  function updateTvkScrubberPositionFromEvent(e) {
    const row = tvkProgRowEl || document.getElementById('tvk-progress-row');
    if (!row) return 0;
    const rect = cachedTvkRowDragRect || row.getBoundingClientRect();
    if (rect.width > 0 && Math.abs(Math.round(rect.width) - cachedTvkProgWidth) > 1) {
      cachedTvkProgWidth = Math.max(120, Math.round(rect.width));
    }
    const padLeft = 10;
    const trackWidth = Math.max(1, rect.width - 2 * padLeft);
    let clientX = e.clientX;
    if (clientX === undefined || clientX === null) {
      if (e.touches && e.touches.length > 0) {
        clientX = e.touches[0].clientX;
      } else if (e.changedTouches && e.changedTouches.length > 0) {
        clientX = e.changedTouches[0].clientX;
      }
    }
    if (clientX === undefined || clientX === null) {
      clientX = rect.left + padLeft;
    }
    let pos = (clientX - rect.left - padLeft) / trackWidth;
    pos = Math.max(0, Math.min(1, pos));
    const dur = getReliableTrackDuration();
    const targetTime = pos * dur;
    state.scrubberDragTargetTime = targetTime;
    scrubResetAnim.active = false;
    scrubProgress = pos;
    if (el.tvkTimeCurrent) el.tvkTimeCurrent.textContent = formatDuration(targetTime);
    if (el.timeCurrent) el.timeCurrent.textContent = formatDuration(targetTime);
    drawTvkScrubberNow();
    return targetTime;
  }

  var tvkProgRowEl = document.getElementById('tvk-progress-row');

  const bindTvkScrubMoveListeners = () => {
    window.addEventListener('pointermove', handleTvkScrubberMove, { passive: false });
    window.addEventListener('touchmove', handleTvkScrubberMove, { passive: false });
    window.addEventListener('mousemove', handleTvkScrubberMove, { passive: true });
  };
  const unbindTvkScrubMoveListeners = () => {
    window.removeEventListener('pointermove', handleTvkScrubberMove, { passive: false });
    window.removeEventListener('touchmove', handleTvkScrubberMove, { passive: false });
    window.removeEventListener('mousemove', handleTvkScrubberMove, { passive: true });
  };

  const handleTvkScrubberStart = (e) => {
    if (e.button === 2) return;
    if (e.target && e.target.closest('#tvk-top-moment-pin')) {
      e.stopPropagation();
      e.preventDefault();
      const trk = state.currentTrack;
      const mt = typeof getTopMoment === 'function' ? getTopMoment(trk) : null;
      if (el.nativeAudio && mt !== null && Number.isFinite(mt)) {
        el.nativeAudio.currentTime = mt;
        updateMediaPositionState();
      }
      return;
    }
    const row = tvkProgRowEl || document.getElementById('tvk-progress-row');
    if (row) row.classList.add('dragging', 'is-scrubbing');
    cachedTvkRowDragRect = row ? row.getBoundingClientRect() : null;
    scrubResetAnim.active = false;
    isDraggingTvkScrubber = true;
    isDraggingScrubber = true;
    window.isDraggingScrubber = true;
    hasDrawnPausedFrame = false;
    bindTvkScrubMoveListeners();
    if (!animationFrameId) startVisualizers();
    updateTvkScrubberPositionFromEvent(e);
    try {
      if (e.pointerId !== undefined && tvkProgRowEl && tvkProgRowEl.setPointerCapture) {
        tvkProgRowEl.setPointerCapture(e.pointerId);
      }
    } catch (_) {}
  };

  const handleTvkScrubberMove = (e) => {
    if (!isDraggingTvkScrubber) return;
    if (e.cancelable && e.type && e.type.startsWith('touch')) e.preventDefault();
    updateTvkScrubberPositionFromEvent(e);
  };

  const handleTvkScrubberEnd = (e) => {
    if (!isDraggingTvkScrubber) return;
    unbindTvkScrubMoveListeners();
    const row = tvkProgRowEl || document.getElementById('tvk-progress-row');
    if (row) row.classList.remove('dragging', 'is-scrubbing');
    isDraggingTvkScrubber = false;
    isDraggingScrubber = false;
    window.isDraggingScrubber = false;
    const targetTime = updateTvkScrubberPositionFromEvent(e);
    cachedTvkRowDragRect = null;
    if (!isNaN(targetTime) && el.nativeAudio) {
      el.nativeAudio.currentTime = targetTime;
      updateMediaPositionState();
    }
    state.scrubberDragTargetTime = undefined;
    try {
      if (e.pointerId !== undefined && tvkProgRowEl && tvkProgRowEl.releasePointerCapture) {
        tvkProgRowEl.releasePointerCapture(e.pointerId);
      }
    } catch (_) {}
    drawTvkScrubberNow();
  };

  if (tvkProgRowEl) {
    tvkProgRowEl.addEventListener('mouseenter', () => {
      isHoveringTvkScrubber = true;
      hasDrawnPausedFrame = false;
      if (!animationFrameId) startVisualizers();
    });
    tvkProgRowEl.addEventListener('mouseleave', () => {
      isHoveringTvkScrubber = false;
      hasDrawnPausedFrame = false;
      if (!animationFrameId) startVisualizers();
    });
    tvkProgRowEl.addEventListener('pointerdown', handleTvkScrubberStart, { passive: false });
    tvkProgRowEl.addEventListener('touchstart', handleTvkScrubberStart, { passive: false });
    tvkProgRowEl.addEventListener('contextmenu', (e) => {
      if (e.target && e.target.closest('#tvk-top-moment-pin')) {
        e.preventDefault();
        e.stopPropagation();
        if (state.currentTrack) {
          removeTopMoment(state.currentTrack);
        }
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      if (!state.currentTrack) return;
      const targetTime = updateTvkScrubberPositionFromEvent(e);
      openTrackContextMenu(e, state.currentTrack, { timestamp: targetTime });
    });
  }

  window.addEventListener('pointerup', handleTvkScrubberEnd, { passive: true });
  window.addEventListener('touchend', handleTvkScrubberEnd, { passive: true });
  window.addEventListener('pointercancel', handleTvkScrubberEnd, { passive: true });
  window.addEventListener('touchcancel', handleTvkScrubberEnd, { passive: true });
  window.addEventListener('mouseup', handleTvkScrubberEnd, { passive: true });

  var playbarTimelineTimer = null;
  if (el.playbar) {
    const showBarTimeline = () => {
      if (playbarTimelineTimer) { clearTimeout(playbarTimelineTimer); playbarTimelineTimer = null; }
      el.playbar.classList.add('bar-timeline-visible');
    };
    const hideBarTimelineDelayed = () => {
      if (playbarTimelineTimer) clearTimeout(playbarTimelineTimer);
      playbarTimelineTimer = setTimeout(() => {
        if (!isDraggingScrubber && el.playbar) el.playbar.classList.remove('bar-timeline-visible');
      }, 500);
    };
    el.playbar.addEventListener('mouseenter', showBarTimeline);
    el.playbar.addEventListener('pointermove', showBarTimeline);
    el.playbar.addEventListener('mouseleave', hideBarTimelineDelayed);
  }

  var scrollFadeTimers = new WeakMap();
  document.addEventListener('scroll', (e) => {
    const t = e.target;
    if (!t || !t.classList) return;
    if (!t.classList.contains('is-scrolling')) t.classList.add('is-scrolling');
    const prev = scrollFadeTimers.get(t);
    if (prev) clearTimeout(prev);
    scrollFadeTimers.set(t, setTimeout(() => t.classList.remove('is-scrolling'), 850));
  }, { capture: true, passive: true });

  function updateWavyProgressUI() {
    const isWavy = localStorage.getItem('riff_wavy_progress') === 'true';
    const isPerf = localStorage.getItem('riff_perf_mode') === '1' || localStorage.getItem('riff_perf_mode') === 'true';
    document.body.classList.toggle('no-wavy', isPerf ? true : !isWavy);
    if (btnWavyProgress) {
      btnWavyProgress.classList.toggle('active', isWavy);
    }
  }

  var btnProgressKnob = document.getElementById('btn-progress-knob');
  function updateProgressKnobUI() {
    const isEnabled = localStorage.getItem('riff_progress_knob') === 'true';
    document.body.classList.toggle('no-knob', !isEnabled);
    if (btnProgressKnob) {
      btnProgressKnob.classList.toggle('active', isEnabled);
    }
  }

  var btnProgressBg = document.getElementById('btn-progress-bg');
  function updateProgressBgUI() {
    const isEnabled = localStorage.getItem('riff_progress_bg') !== 'false';
    document.body.classList.toggle('no-progress-bg', !isEnabled);
    if (btnProgressBg) {
      btnProgressBg.classList.toggle('active', isEnabled);
    }
  }

  var COVER_PX = 70;
  var CANVAS_PX = 120;
  var RING_GAP = 5;
  var RING_W = 2.4;

  var m3cCoverAnim = null;
  var m3cRateTweenRaf = 0;

  function ensureM3cCoverAnimation() {
    const wrap = document.getElementById('m3c-wrap');
    if (wrap) wrap.style.transform = 'none';
    if (m3cCoverAnim) {
      if (m3cRateTweenRaf) {
        cancelAnimationFrame(m3cRateTweenRaf);
        m3cRateTweenRaf = 0;
      }
      try { m3cCoverAnim.cancel(); } catch (e) {}
      m3cCoverAnim = null;
    }
    return null;
  }

  function setCoverRotationRate(isPlaying) {
    if (m3c) m3c.targetRate = isPlaying ? 1 : 0.25;
    if (typeof m3cEnabled === 'function' && m3cEnabled()) m3cStart();
  }

  function updateCoverAnimVisibility() {
    const isHidden = document.hidden || document.body.classList.contains('hidden-window');
    const playbar = el.playbar || document.getElementById('playbar');
    const isBarHidden = playbar && playbar.offsetParent === null;
    if (isHidden || isBarHidden) {
      if (m3c && m3c.raf) {
        cancelAnimationFrame(m3c.raf);
        m3c.raf = 0;
      }
    } else if (typeof m3cEnabled === 'function' && m3cEnabled()) {
      m3cStart();
    }
  }

  function m3cEnabled() {
    if (document.body.classList.contains('perf')) return false;
    if (cachedIsMobileScreen) {
      return localStorage.getItem('riff_m3_cover') === '1' && document.body.classList.contains('m3-cover-on');
    }
    const barOn = localStorage.getItem('riff_m3_cover') !== '0';
    const heroOn = localStorage.getItem('riff_m3_hero_covers') === '1';
    return barOn || heroOn;
  }
  function m3cInit() {
    m3c.canvas = document.getElementById('m3c-canvas');
    if (!m3c.canvas) return;
    const dpr = window.__getDpr();
    m3c.canvas.width = CANVAS_PX * dpr;
    m3c.canvas.height = CANVAS_PX * dpr;
    m3c.ctx = m3c.canvas.getContext('2d');
    m3c.ctx.scale(dpr, dpr);
    m3c.ctx.imageSmoothingEnabled = true;
    m3c.ctx.imageSmoothingQuality = 'high';
    m3c.img.onload = () => { m3c.imgReady = true; m3cDraw(performance.now()); };
    if (el.playbarArtwork && el.playbarArtwork.src) {
      m3cSetImage(el.playbarArtwork.src);
    } else if (state.currentTrack) {
      m3cSetImage(getTrackThumbUrl(state.currentTrack));
    }
    const wrap = document.getElementById('playbar-artwork-wrapper');
    if (wrap && !wrap._m3cHoverBound) {
      wrap._m3cHoverBound = true;
      wrap.addEventListener('mouseenter', () => {
        m3c.isHovered = true;
        m3cStart();
      });
      wrap.addEventListener('mouseleave', () => {
        m3c.isHovered = false;
        m3cStart();
      });
    }
    applyM3Cover();
  }
  function m3cSetImage(url) {
    m3c.imgReady = false;
    if (url) m3c.img.src = url;
  }
  function m3cShapeRadii(now) {
    const S = window.RiffShapes;
    if (!S || !S.ready()) return null;
    if (!m3c.start) { m3c.start = now; m3c.from = 0; m3c.to = 0; }
    if (now - m3c.start >= S.HOLD_MS) { m3c.from = m3c.to; m3c.to = S.next(m3c.from); m3c.start = now; }
    const t = Math.min(1, (now - m3c.start) / S.MORPH_MS);
    return { a: S.profile(m3c.from), b: S.profile(m3c.to), e: S.ease(t) };
  }
  function m3cDraw(now) {
    const ctx = m3c.ctx;
    const S = window.RiffShapes;
    if (!ctx || !S) return;
    const sh = m3cShapeRadii(now);
    if (!sh) return;
    const K = S.K;
    const hoverScale = 1 + m3c.hoverProgress * 0.16;
    const hoverLift = m3c.hoverProgress * 4;
    const cx = CANVAS_PX / 2;
    const cy = CANVAS_PX / 2 - hoverLift;
    const currentCover = COVER_PX * hoverScale;
    const scale = (currentCover / 2) / 160 * 1.02;
    const rot = m3c.rotation || 0;
    const rawRadiusAt = (shapeAngle) => {
      const f = ((shapeAngle + Math.PI) / (Math.PI * 2)) * K;
      const i0 = ((Math.floor(f) % K) + K) % K;
      const i1 = (i0 + 1) % K;
      const w = f - Math.floor(f);
      const r0 = sh.a[i0] + (sh.b[i0] - sh.a[i0]) * sh.e;
      const r1 = sh.a[i1] + (sh.b[i1] - sh.a[i1]) * sh.e;
      return r0 + (r1 - r0) * w;
    };
    const radiusAt = (shapeAngle) => rawRadiusAt(shapeAngle) * scale;
    ctx.clearRect(0, 0, CANVAS_PX, CANVAS_PX);
    ctx.save();
    ctx.beginPath();
    for (let k = 0; k <= K; k++) {
      const th = -Math.PI + (Math.PI * 2 * (k % K)) / K;
      const r = radiusAt(th);
      const x = cx + Math.cos(th + rot) * r;
      const y = cy + Math.sin(th + rot) * r;
      if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.clip();
    const heroPath = document.getElementById('m3-hero-shape-path');
    if (heroPath && document.body.classList.contains('m3-hero-covers-on')) {
      const baseScale = (COVER_PX / 2) / 160 * 1.02;
      let heroD = '';
      for (let k = 0; k <= K; k += 4) {
        const th = -Math.PI + (Math.PI * 2 * (k % K)) / K;
        const r = rawRadiusAt(th) * baseScale;
        const nx = Math.max(0, Math.min(1, 0.5 + (Math.cos(th + rot) * r) / (COVER_PX * 1.05)));
        const ny = Math.max(0, Math.min(1, 0.5 + (Math.sin(th + rot) * r) / (COVER_PX * 1.05)));
        if (k === 0) heroD += `M ${nx.toFixed(4)} ${ny.toFixed(4)}`;
        else heroD += ` L ${nx.toFixed(4)} ${ny.toFixed(4)}`;
      }
      heroPath.setAttribute('d', heroD + ' Z');
    }
    if (m3c.imgReady) {
      const iw = m3c.img.naturalWidth;
      const ih = m3c.img.naturalHeight;
      const side = Math.min(iw, ih);
      const imgSize = Math.ceil(currentCover * 1.06);
      ctx.drawImage(m3c.img, (iw - side) / 2, (ih - side) / 2, side, side, cx - imgSize / 2, cy - imgSize / 2, imgSize, imgSize);
    } else {
      ctx.fillStyle = cachedSurfaceColor || '#444';
      ctx.fillRect(0, 0, CANVAS_PX, CANVAS_PX);
    }
    ctx.restore();
    const audio = el.nativeAudio;
    const dur = audio && isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    const p = dur ? Math.min(1, Math.max(0, audio.currentTime / dur)) : 0;
    const primary = cachedPrimaryColor || '#d0bcff';
    const STEPS = 240;
    const ringPoint = (phi, wave) => {
      const r = radiusAt(phi - rot) + RING_GAP + RING_W / 2 + wave;
      return [cx + Math.cos(phi) * r, cy + Math.sin(phi) * r];
    };
    const startPhi = -Math.PI / 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = RING_W;
    ctx.setLineDash([0.1, 5.5]);
    ctx.strokeStyle = primary;
    ctx.globalAlpha = 0.4;
    ctx.beginPath();
    const restFrom = Math.round(p * STEPS);
    for (let s = restFrom; s <= STEPS; s++) {
      const [x, y] = ringPoint(startPhi + (Math.PI * 2 * s) / STEPS, 0);
      if (s === restFrom) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    if (p > 0) {
      ctx.beginPath();
      const playedSteps = Math.max(2, Math.round(p * STEPS));
      for (let s = 0; s <= playedSteps; s++) {
        const phi = startPhi + (Math.PI * 2 * s) / STEPS;
        const [x, y] = ringPoint(phi, Math.sin(phi * 26 + m3c.phase) * 1.5);
        if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  function m3cLoop(now) {
    m3c.raf = 0;
    if (!m3cEnabled() || document.hidden || state.isTvKaraokeOpen) return;

    const isPerf = document.body.classList.contains('perf') || !document.hasFocus();
    const minM3cInterval = isPerf ? 50 : 32;
    if (m3c.lastFrameTime && now - m3c.lastFrameTime < minM3cInterval) {
      m3c.raf = requestAnimationFrame(m3cLoop);
      return;
    }
    m3c.lastFrameTime = now;

    const targetHover = m3c.isHovered ? 1 : 0;
    const diff = targetHover - m3c.hoverProgress;
    const isHoverAnimating = Math.abs(diff) > 0.002;
    if (isHoverAnimating) {
      m3c.hoverProgress += diff * 0.2;
    } else {
      m3c.hoverProgress = targetHover;
    }

    const rateDiff = m3c.targetRate - m3c.rotRate;
    if (Math.abs(rateDiff) > 0.01) {
      m3c.rotRate += rateDiff * 0.1;
    } else {
      m3c.rotRate = m3c.targetRate;
    }

    if (!m3c.last) m3c.last = now;
    const delta = Math.min(64, Math.max(0, now - m3c.last));
    m3c.last = now;

    const baseSpeed = (2 * Math.PI) / 14000;
    m3c.rotation = (m3c.rotation + baseSpeed * m3c.rotRate * delta) % (Math.PI * 2);

    if (state.isPlaying) m3c.phase += 0.0075 * delta;

    m3cDraw(now);
    if (state.isPlaying || m3c.isHovered || isHoverAnimating || Math.abs(rateDiff) > 0.01) {
      m3c.raf = requestAnimationFrame(m3cLoop);
    } else {
      m3c.raf = 0;
    }
  }
  function m3cStart() { if (m3c && !m3c.raf && !state.isTvKaraokeOpen && m3cEnabled() && (state.isPlaying || m3c.isHovered)) m3c.raf = requestAnimationFrame(m3cLoop); }
  window.m3cStart = m3cStart;
  function applyM3Cover() {
    const on = m3cEnabled();
    document.body.classList.toggle('m3-cover-on', on);
    ensureM3cCoverAnimation();
    if (on) {
      m3c.targetRate = state.isPlaying ? 1 : 0.25;
      m3cDraw(performance.now());
      m3cStart();
    } else {
      if (m3c.raf) {
        cancelAnimationFrame(m3c.raf);
        m3c.raf = 0;
      }
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) applyM3Cover();
    updateCoverAnimVisibility();
  });

  function applyPerfMode(on) {
    document.body.classList.toggle('perf', !!on);
    const isWavy = localStorage.getItem('riff_wavy_progress') !== 'false';
    document.body.classList.toggle('no-wavy', on ? true : !isWavy);
    syncBgVideoPlayback();
    applyM3Cover();
  }
  var btnBarWave = document.getElementById('btn-bar-wave');
  var barWaveOn = localStorage.getItem('riff_bar_wave') === '1';

  function applyBarWave(on) {
    const vc = document.getElementById('visualizer-container');
    if (vc) {
      vc.style.display = on ? '' : 'none';
      vc.style.pointerEvents = on ? '' : 'none';
    }
    const canvas = document.getElementById('visualizer-canvas');
    if (canvas) {
      canvas.style.pointerEvents = on ? '' : 'none';
      if (!on) {
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    const needBassPulse = !!(state.vfx && state.vfx.bassPulse);
    if (!on) {
      if (audioEngine && audioEngine.setAnalyserEnabled && !isAnyVisualizerNeeded(false)) {
        audioEngine.setAnalyserEnabled(false);
      }
    } else {
      if (audioEngine && audioEngine.setAnalyserEnabled && state.isPlaying) {
        audioEngine.setAnalyserEnabled(true);
      }
      if (state.isPlaying) {
        startVisualizers();
      }
    }
  }
  applyBarWave(barWaveOn);
  if (btnBarWave) {
    btnBarWave.classList.toggle('active', barWaveOn);
    btnBarWave.addEventListener('click', () => {
      const next = !btnBarWave.classList.contains('active');
      btnBarWave.classList.toggle('active', next);
      localStorage.setItem('riff_bar_wave', next ? '1' : '0');
      syncVizSettingsCache();
      applyBarWave(next);
      if (typeof resizeCanvases === 'function') resizeCanvases();
      if (audioEngine && audioEngine.setAnalyserEnabled) {
        audioEngine.setAnalyserEnabled(isAnyVisualizerNeeded());
      }
      if (state.isPlaying) {
        startVisualizers();
      }
    });
  }

  var btnNpViz = document.getElementById('btn-np-viz');
  var npVizOn = localStorage.getItem('riff_np_viz') !== '0';
  document.body.classList.toggle('np-viz-on', npVizOn);
  if (el.rightPanel && !el.rightPanel._hasNpVizScroll) {
    el.rightPanel._hasNpVizScroll = true;
    let npVizScrollRaf2 = 0;
    let cachedNpCanvas2 = null;
    el.rightPanel.addEventListener('scroll', () => {
      if (npVizScrollRaf2) return;
      npVizScrollRaf2 = requestAnimationFrame(() => {
        npVizScrollRaf2 = 0;
        if (!cachedNpCanvas2 || !cachedNpCanvas2.isConnected) cachedNpCanvas2 = document.getElementById('np-visualizer-canvas');
        if (cachedNpCanvas2 && el.rightPanel) cachedNpCanvas2.style.transform = `translate3d(0, ${el.rightPanel.scrollTop}px, 0)`;
      });
    }, { passive: true });
  }
  if (btnNpViz) {
    btnNpViz.classList.toggle('active', npVizOn);
    btnNpViz.addEventListener('click', () => {
      const next = !btnNpViz.classList.contains('active');
      btnNpViz.classList.toggle('active', next);
      localStorage.setItem('riff_np_viz', next ? '1' : '0');
      document.body.classList.toggle('np-viz-on', next);
      if (!next) {
        const c = document.getElementById('np-visualizer-canvas');
        if (c) {
          const ctx = c.getContext('2d');
          if (ctx) ctx.clearRect(0, 0, c.width, c.height);
        }
      }
      syncVizSettingsCache();
      if (typeof resizeCanvases === 'function') resizeCanvases();
      if (audioEngine && audioEngine.setAnalyserEnabled) {
        audioEngine.setAnalyserEnabled(isAnyVisualizerNeeded());
      }
      if (state.isPlaying) {
        startVisualizers();
      }
    });
  }

  var barVizPosGroup = document.getElementById('bar-viz-pos-group');
  var initialBarVizPos = localStorage.getItem('riff_bar_viz_pos') || 'behind';
  function applyBarVizPos(pos) {
    document.body.classList.toggle('bar-viz-behind', pos === 'behind');
    if (barVizPosGroup) {
      barVizPosGroup.querySelectorAll('.theme-mode-btn').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-bar-viz-pos') === pos);
      });
    }
    syncVizSettingsCache();
    if (typeof resizeCanvases === 'function') resizeCanvases();
    if (audioEngine && audioEngine.setAnalyserEnabled) {
      audioEngine.setAnalyserEnabled(isAnyVisualizerNeeded());
    }
    if (state.isPlaying) {
      startVisualizers();
    }
  }
  applyBarVizPos(initialBarVizPos);
  if (barVizPosGroup) {
    barVizPosGroup.querySelectorAll('.theme-mode-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const pos = btn.getAttribute('data-bar-viz-pos') || 'behind';
        localStorage.setItem('riff_bar_viz_pos', pos);
        applyBarVizPos(pos);
      });
    });
  }

  var sliderBarVizOpacity = document.getElementById('slider-bar-viz-opacity');
  var valBarVizOpacity = document.getElementById('val-bar-viz-opacity');
  var initialBarVizOpacity = localStorage.getItem('riff_bar_viz_opacity') || '22';
  function applyBarVizOpacity(v) {
    const num = parseInt(v, 10);
    document.documentElement.style.setProperty('--bar-viz-opacity', (num / 100).toString());
    if (valBarVizOpacity) valBarVizOpacity.textContent = `${num}%`;
    if (sliderBarVizOpacity) sliderBarVizOpacity.value = num;
  }
  applyBarVizOpacity(initialBarVizOpacity);
  if (sliderBarVizOpacity) {
    const onOpInput = (e) => {
      const v = e.target.value;
      localStorage.setItem('riff_bar_viz_opacity', v);
      applyBarVizOpacity(v);
    };
    sliderBarVizOpacity.addEventListener('input', onOpInput);
    sliderBarVizOpacity.addEventListener('change', onOpInput);
  }

  var vizStyleDrop = document.getElementById('viz-style-dropdown');
  var tvkVizStyleDrop = document.getElementById('tvk-viz-style-dropdown');
  if (tvkVizStyleDrop && !document.getElementById('tvk-viz-style-m3-dropdown')) {
    tvkVizStyleDrop.style.display = 'none';
    const m3 = document.createElement('div');
    m3.className = 'm3-dropdown';
    m3.id = 'tvk-viz-style-m3-dropdown';
    m3.style.cssText = 'width: 190px; flex-shrink: 0;';
    m3.innerHTML = `
      <button class="m3-dropdown-trigger" id="tvk-viz-style-m3-trigger" type="button">
        <span class="m3-dropdown-label" id="tvk-viz-style-m3-label">Bars (Default)</span>
        <svg class="m3-dropdown-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"></polyline></svg>
      </button>
      <div class="m3-dropdown-menu" id="tvk-viz-style-m3-menu">
        <button class="m3-dropdown-option selected" data-value="bars" type="button">Bars (Default)</button>
        <button class="m3-dropdown-option" data-value="wave" type="button">Wave</button>
        <button class="m3-dropdown-option" data-value="swift" type="button">Swift</button>
      </div>
    `;
    tvkVizStyleDrop.parentNode.insertBefore(m3, tvkVizStyleDrop.nextSibling);
  }

  function syncVizStyleUI() {
    const curStyle = getVizStyle();
    if (vizStyleDrop) vizStyleDrop.value = curStyle;
    if (tvkVizStyleDrop) tvkVizStyleDrop.value = curStyle;
    document.body.classList.toggle('viz-connected', curStyle === 'wave');
    document.body.classList.toggle('viz-swift', curStyle === 'swift');
    document.body.classList.toggle('viz-bars', curStyle === 'bars');

    const updateM3Dropdown = (menuId, labelId) => {
      const menu = document.getElementById(menuId);
      const label = document.getElementById(labelId);
      if (menu) {
        menu.querySelectorAll('.m3-dropdown-option').forEach(opt => {
          const isSel = opt.dataset.value === curStyle;
          opt.classList.toggle('selected', isSel);
          if (isSel && label) label.textContent = opt.textContent;
        });
      }
    };
    updateM3Dropdown('viz-style-m3-menu', 'viz-style-m3-label');
    updateM3Dropdown('tvk-viz-style-m3-menu', 'tvk-viz-style-m3-label');

    if (typeof resizeCanvases === 'function') resizeCanvases();
  }
  function onVizStyleChange(e) {
    const nextStyle = e.target.value;
    localStorage.setItem('riff_viz_style', nextStyle);
    localStorage.setItem('riff_viz_connected', nextStyle === 'wave' ? '1' : '0');
    syncVizSettingsCache();
    syncVizStyleUI();
    if (audioEngine && audioEngine.setAnalyserEnabled) {
      audioEngine.setAnalyserEnabled(isAnyVisualizerNeeded());
    }
    if (state.isPlaying) {
      startVisualizers();
    }
  }
  if (vizStyleDrop) vizStyleDrop.addEventListener('change', onVizStyleChange);
  if (tvkVizStyleDrop) tvkVizStyleDrop.addEventListener('change', onVizStyleChange);
  setupSortDropdown('viz-style-m3-dropdown', 'viz-style-m3-trigger', 'viz-style-m3-menu', 'viz-style-m3-label', vizStyleDrop);
  setupSortDropdown('tvk-viz-style-m3-dropdown', 'tvk-viz-style-m3-trigger', 'tvk-viz-style-m3-menu', 'tvk-viz-style-m3-label', tvkVizStyleDrop);
  syncVizStyleUI();

  var toggleM3Cover = document.getElementById('toggle-m3-cover');
  if (toggleM3Cover) {
    const saved = localStorage.getItem('riff_m3_cover');
    const isM3On = saved !== '0';
    toggleM3Cover.classList.toggle('active', isM3On);
    toggleM3Cover.addEventListener('click', () => {
      const next = !toggleM3Cover.classList.contains('active');
      toggleM3Cover.classList.toggle('active', next);
      localStorage.setItem('riff_m3_cover', next ? '1' : '0');
      applyM3Cover();
    });
  }

  var toggleM3Hero = document.getElementById('toggle-m3-hero-covers');
  if (toggleM3Hero) {
    const isHeroOn = localStorage.getItem('riff_m3_hero_covers') === '1';
    toggleM3Hero.classList.toggle('active', isHeroOn);
    document.body.classList.toggle('m3-hero-covers-on', isHeroOn);
    toggleM3Hero.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const next = !toggleM3Hero.classList.contains('active');
      toggleM3Hero.classList.toggle('active', next);
      document.body.classList.toggle('m3-hero-covers-on', next);
      localStorage.setItem('riff_m3_hero_covers', next ? '1' : '0');
      if (typeof m3cStart === 'function') m3cStart();
    };
  }

  var toggleExplicitTag = document.getElementById('toggle-explicit-tag');
  var isExplicitOn = localStorage.getItem('riff_show_explicit') !== '0';
  document.body.classList.toggle('hide-explicit-badges', !isExplicitOn);
  if (toggleExplicitTag) {
    toggleExplicitTag.classList.toggle('active', isExplicitOn);
    toggleExplicitTag.addEventListener('click', () => {
      const next = !toggleExplicitTag.classList.contains('active');
      toggleExplicitTag.classList.toggle('active', next);
      localStorage.setItem('riff_show_explicit', next ? '1' : '0');
      document.body.classList.toggle('hide-explicit-badges', !next);
    });
  }

  if (typeof updateTvkVisualizerSetting === 'function') updateTvkVisualizerSetting(localStorage.getItem('riff_tvk_visualizer') !== 'false');
  if (typeof updateTvkVisualizerLyricsSetting === 'function') updateTvkVisualizerLyricsSetting(localStorage.getItem('riff_tvk_visualizer_lyrics') !== 'false');
  if (typeof updateTvkVisualizerOpacity === 'function') updateTvkVisualizerOpacity(parseInt(localStorage.getItem('riff_tvk_visualizer_opacity') || '85', 10));

  var isDisableAnimations = localStorage.getItem('riff_disable_animations') === '1' || localStorage.getItem('riff_perf_mode') === '1';

window.resizeCanvases = resizeCanvases;
window.startVisualizers = startVisualizers;
window.stopVisualizers = stopVisualizers;
window.fadeOutTvkVisualizer = fadeOutTvkVisualizer;

document.body.classList.add('no-wavy');
document.body.classList.add('no-knob');
