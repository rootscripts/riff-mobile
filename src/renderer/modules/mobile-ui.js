

'use strict';

(function () {
  const isNativeMobile = Boolean(window.Capacitor) || !window.electronAPI;
  function isMobile() {
    return isNativeMobile || (document.documentElement && document.documentElement.classList.contains('is-mobile')) || window.innerWidth <= 768;
  }
  window.isMobile = isMobile;

  function ensureMobileHomeBootState() {
    if (!isMobile() || !document.body) return;
    document.body.classList.add('home-spotify');
    const hero = document.getElementById('home-hero');
    if (hero) hero.style.display = 'none';
    const spHome = document.getElementById('sp-home');
    if (spHome) {
      spHome.classList.remove('hidden');
      spHome.style.display = '';
    }
  }
  ensureMobileHomeBootState();

  try {
    const origSrcDesc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
    if (origSrcDesc && origSrcDesc.set) {
      Object.defineProperty(HTMLImageElement.prototype, 'src', {
        set(val) {
          if (!this.getAttribute('referrerpolicy')) {
            this.setAttribute('referrerpolicy', 'no-referrer');
          }
          if (!this.getAttribute('decoding')) {
            this.decoding = 'async';
          }
          return origSrcDesc.set.call(this, val);
        },
        get() {
          return origSrcDesc.get.call(this);
        },
        configurable: true,
        enumerable: true
      });
    }
  } catch (_) {}

  function syncMobileDefaultM3Cover() {
    if (!isMobile()) return;
    if (localStorage.getItem('riff_mobile_m3_cover_off_v1') !== '1') {
      localStorage.setItem('riff_mobile_m3_cover_off_v1', '1');
      if (localStorage.getItem('riff_m3_cover_user_set') !== '1') {
        localStorage.setItem('riff_m3_cover', '0');
      }
    }
    const isOn = localStorage.getItem('riff_m3_cover') === '1';
    if (document.body) {
      document.body.classList.toggle('m3-cover-on', isOn);
    }
    const btn = document.getElementById('toggle-m3-cover');
    if (btn) {
      btn.classList.toggle('active', isOn);
      if (!btn._mobileUserTrackBound) {
        btn._mobileUserTrackBound = true;
        btn.addEventListener('click', () => {
          localStorage.setItem('riff_m3_cover_user_set', '1');
        });
      }
    }
    if (typeof window.applyM3Cover === 'function') {
      try { window.applyM3Cover(); } catch (_) {}
    }
  }

  function syncMobileDefaultFontScale() {
    if (!isMobile()) return;
    syncMobileDefaultM3Cover();
    if (localStorage.getItem('riff_mobile_font_scale_106_v1') !== '1') {
      localStorage.setItem('riff_mobile_font_scale_106_v1', '1');
      const cur = localStorage.getItem('riff_font_scale');
      const curNum = parseFloat(cur || '');
      if (!cur || !Number.isFinite(curNum) || curNum < 100 || cur === '100' || cur === '105' || cur === '110' || cur === '120') {
        localStorage.setItem('riff_font_scale', '106');
      }
    }
    const raw = parseInt(localStorage.getItem('riff_font_scale') || '106', 10);
    const scalePct = Number.isFinite(raw) ? Math.max(100, Math.min(160, raw)) : 106;
    if (!localStorage.getItem('riff_font_scale') || raw < 100) {
      localStorage.setItem('riff_font_scale', String(scalePct));
    }
    const ratio = String(Math.abs(scalePct - 106) < 0.6 ? 1.0625 : (scalePct / 100));
    document.documentElement.style.setProperty('--app-scale', '1');
    document.documentElement.style.setProperty('--ui-scale', '1');
    document.documentElement.style.zoom = '';
    document.documentElement.style.setProperty('--font-scale', ratio, 'important');
    if (document.body) {
      document.body.style.zoom = '';
      document.body.style.setProperty('--font-scale', ratio, 'important');
    }
    if (window.state) window.state.fontScale = scalePct;
    const slider = document.getElementById('slider-font-scale');
    const valEl = document.getElementById('val-font-scale');
    if (slider) {
      slider.min = '100';
      slider.value = String(scalePct);
      const item = slider.closest('.setting-item');
      const stepInput = item ? item.querySelector('.setting-stepper-input') : null;
      if (stepInput && document.activeElement !== stepInput) {
        stepInput.value = String(scalePct);
      }
      if (!slider._mobileScaleBound) {
        slider._mobileScaleBound = true;
        const onFontSlide = () => {
          const parsedNext = parseInt(slider.value || '106', 10);
          const nextPct = Number.isFinite(parsedNext) ? Math.max(100, Math.min(160, parsedNext)) : 106;
          const nextRatio = String(Math.abs(nextPct - 106) < 0.6 ? 1.0625 : (nextPct / 100));
          localStorage.setItem('riff_font_scale', String(nextPct));
          document.documentElement.style.setProperty('--font-scale', nextRatio, 'important');
          if (document.body) document.body.style.setProperty('--font-scale', nextRatio, 'important');
          if (window.state) window.state.fontScale = nextPct;
          if (valEl) valEl.textContent = `${nextPct}%`;
        };
        slider.addEventListener('input', onFontSlide);
        slider.addEventListener('change', onFontSlide);
      }
    }
    if (valEl) valEl.textContent = `${scalePct}%`;
  }
  function applyMobileUiBgBlurState() {
    const enabled = localStorage.getItem('riff_ui_bg_blur') === '1';
    if (document.documentElement) {
      document.documentElement.classList.toggle('ui-bg-blur', enabled);
    }
    if (document.body) {
      document.body.classList.toggle('ui-bg-blur', enabled);
    }
    const btn = document.getElementById('btn-ui-bg-blur');
    if (btn) {
      btn.classList.toggle('active', enabled);
      btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    }
  }
  window.applyMobileUiBgBlurState = applyMobileUiBgBlurState;

  syncMobileDefaultFontScale();
  applyMobileUiBgBlurState();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      syncMobileDefaultFontScale();
      applyMobileUiBgBlurState();
    }, { once: true });
  }

  function preventDesktopMiniPlayer() {
    if (isMobile() && document.body.classList.contains('mini')) {
      document.body.classList.remove('mini', 'mini-lyrics-on');
    }
  }

  function guardToolsModal() {
    const isMobileEnv = !window.electronAPI || Boolean(window.Capacitor) || isMobile();
    if (isMobileEnv) {
      if (window.state) {
        window.state.toolsReady = true;
      }
      const toolsModal = document.getElementById('tools-install-modal');
      if (toolsModal) {
        toolsModal.classList.add('hidden');
        if (typeof window.closeModal === 'function') window.closeModal(toolsModal);
      }
    }

    const origCheck = window.checkToolsStatus;
    window.checkToolsStatus = async function (promptUser = false) {
      const isMob = !window.electronAPI || Boolean(window.Capacitor) || isMobile();
      if (isMob) {
        if (window.state) window.state.toolsReady = true;
        const modal = document.getElementById('tools-install-modal');
        if (modal) {
          modal.classList.add('hidden');
          if (typeof window.closeModal === 'function') window.closeModal(modal);
        }
        return;
      }
      if (typeof origCheck === 'function') {
        return origCheck.call(this, promptUser);
      }
    };
  }

  function removeLegacyRuntimeStyles() {
    const legacy = document.getElementById('riff-mobile-override-last');
    if (legacy) legacy.remove();
  }

  function initMouseDragToScroll() {
    let activeContainer = null;
    let isHorizontal = false;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastY = 0;
    let totalMoved = 0;
    let isDragging = false;

    const findHorizontal = (target) => {
      if (!target || target.closest('input[type="range"], .sl, .no-drag-scroll')) return null;
      return target.closest('.sp-row, .hd-row, .comm-row, .sp-chart-row, .sp-trend-row, .sp-fresh-row, .hd-artist-row, .horizontal-scroll, .my-wave-tracks-row, .shelf-row, .carousel-row, .tracks-shelf, .album-shelf, .fav-artists-row, .search-albums-row, .search-playlists-row, .artist-albums-shelf');
    };

    const findScrollable = (target) => {
      if (!target || isLibDragging || isQueueDragging) return null;
      if (target.closest('.track-row, .customizer-drag-row, .playlist-item, .sb-lib-row, .np-queue-drag-handle-btn, [draggable="true"], input[type="range"], .sl, .no-drag-scroll')) {
        return null;
      }
      return target.closest('.main-content, .np-queue-body, .settings-pane, #audio-settings-modal .audio-menu-card, #tvk-lyrics-container, .lyrics-container, #lyrics-container, .tv-karaoke-content, .tv-karaoke-layout, #view-settings, .settings-nav, .mts-action-list');
    };

    window.addEventListener('pointerdown', (e) => {
      if (!isMobile() || e.pointerType !== 'mouse' || e.button !== 0) return;
      const horiz = findHorizontal(e.target);
      if (horiz && horiz.scrollWidth > horiz.clientWidth) {
        activeContainer = horiz;
        isHorizontal = true;
      } else {
        const vert = findScrollable(e.target);
        if (!vert) return;
        activeContainer = vert;
        isHorizontal = false;
      }
      startX = e.clientX;
      startY = e.clientY;
      lastX = e.clientX;
      lastY = e.clientY;
      totalMoved = 0;
      isDragging = false;
    }, { capture: true });

    window.addEventListener('pointermove', (e) => {
      if (!activeContainer || e.pointerType !== 'mouse' || (e.buttons & 1) !== 1) return;
      if (isLibDragging || isQueueDragging) {
        activeContainer = null;
        isDragging = false;
        return;
      }
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      totalMoved += Math.hypot(e.clientX - startX, e.clientY - startY);

      if (totalMoved > 6) {
        if (libLongPressTimer) {
          clearTimeout(libLongPressTimer);
          libLongPressTimer = null;
        }
        isDragging = true;
        if (isHorizontal) {
          activeContainer.scrollLeft -= dx;
        } else {
          activeContainer.scrollTop -= dy;
        }
      }
    }, { capture: true, passive: true });

    const endDrag = () => {
      if (isDragging) {
        const clickKiller = (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          window.removeEventListener('click', clickKiller, true);
        };
        window.addEventListener('click', clickKiller, true);
        setTimeout(() => {
          window.removeEventListener('click', clickKiller, true);
        }, 120);
      }
      activeContainer = null;
      isHorizontal = false;
      isDragging = false;
      totalMoved = 0;
    };

    window.addEventListener('pointerup', endDrag, { capture: true });
    window.addEventListener('pointercancel', endDrag, { capture: true });
  }

  let settingsExitTimer = 0;
  let settingsSubpageCloseTimer = 0;
  let settingsSubpageBackTimer = 0;
  let settingsSubpageForwardTimer = 0;

  function clearMobileSettingsTimers() {
    if (settingsExitTimer) {
      clearTimeout(settingsExitTimer);
      settingsExitTimer = 0;
    }
    if (settingsSubpageCloseTimer) {
      clearTimeout(settingsSubpageCloseTimer);
      settingsSubpageCloseTimer = 0;
    }
    if (settingsSubpageBackTimer) {
      clearTimeout(settingsSubpageBackTimer);
      settingsSubpageBackTimer = 0;
    }
    if (settingsSubpageForwardTimer) {
      clearTimeout(settingsSubpageForwardTimer);
      settingsSubpageForwardTimer = 0;
    }
  }

  function leaveSettingsToPreviousView() {
    if (typeof window.resetSettingsSearch === 'function') window.resetSettingsSearch();
    clearMobileSettingsTimers();
    const viewSettings = document.getElementById('view-settings');
    if (viewSettings && isMobile() && viewSettings.classList.contains('active')) {
      viewSettings.classList.remove('m-settings-enter', 'm-slide-forward', 'm-slide-back', 'm-subpage-closing', 'mobile-settings-searching', 'searching');
      viewSettings.classList.add('m-settings-exit');
      settingsExitTimer = setTimeout(() => {
        settingsExitTimer = 0;
        viewSettings.classList.remove('active', 'mobile-settings-subpage', 'mobile-settings-searching', 'searching', 'm-settings-exit');
        if (typeof window.closeSettingsModal === 'function') {
          try { window.closeSettingsModal(); } catch (_) {}
        }
        const prev = (window.state && window.state.previousView && window.state.previousView !== 'settings')
          ? window.state.previousView
          : 'discover';
        if (typeof window.switchView === 'function') window.switchView(prev);
        else if (typeof window.goHome === 'function') window.goHome();
        else {
          const v = document.getElementById('view-' + prev) || document.getElementById('view-discover');
          if (v) {
            v.classList.add('active');
            setInactiveViewInert(v, false);
          }
        }
      }, 200);
      return;
    }
    if (viewSettings) viewSettings.classList.remove('active', 'mobile-settings-subpage', 'm-subpage-closing', 'm-settings-exit');
    if (typeof window.closeSettingsModal === 'function') {
      try { window.closeSettingsModal(); } catch (_) {}
    }
    const prev = (window.state && window.state.previousView && window.state.previousView !== 'settings')
      ? window.state.previousView
      : 'discover';
    if (typeof window.switchView === 'function') window.switchView(prev);
    else if (typeof window.goHome === 'function') window.goHome();
    else {
      const v = document.getElementById('view-' + prev) || document.getElementById('view-discover');
      if (v) {
        v.classList.add('active');
        setInactiveViewInert(v, false);
      }
    }
  }

  function initBlankScreenGuard() {
    const mainContent = document.getElementById('main-content');

    function ensureActiveView() {
      if (!isMobile()) return;
      const hasActive = mainContent
        ? mainContent.querySelector(':scope > .content-view.active')
        : document.querySelector('.content-view.active');
      if (!hasActive) {
        const fallback = (window.state && window.state.previousView && window.state.previousView !== 'settings')
          ? window.state.previousView
          : 'discover';
        if (typeof window.switchView === 'function') {
          window.switchView(fallback);
        } else if (typeof window.goHome === 'function') {
          window.goHome();
        } else {
          const disc = document.getElementById('view-discover');
          if (disc) disc.classList.add('active');
        }
      }
    }

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !isMobile()) return;
      if (handleMobileBack()) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);

    if (mainContent) {
      let guardTimer = null;
      const scheduleEnsure = () => {
        if (!isMobile()) return;
        clearTimeout(guardTimer);
        guardTimer = setTimeout(ensureActiveView, 120);
      };
      const viewClassObs = new MutationObserver(scheduleEnsure);
      const observeViews = () => {
        const children = mainContent.children;
        for (let i = 0; i < children.length; i++) {
          const ch = children[i];
          if (ch.classList && ch.classList.contains('content-view') && !ch._blankGuardObserved) {
            ch._blankGuardObserved = true;
            viewClassObs.observe(ch, { attributes: true, attributeFilter: ['class'] });
          }
        }
      };
      observeViews();
      const childObs = new MutationObserver(() => {
        observeViews();
        scheduleEnsure();
      });
      childObs.observe(mainContent, { childList: true, subtree: false });
    }
  }

  function addSwipeGestures(el, onSwipeLeft, onSwipeRight) {
    if (!el) return;
    let startX = 0;
    let startY = 0;
    let startTime = 0;

    el.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      startTime = Date.now();
    }, { passive: true });

    el.addEventListener('touchend', (e) => {
      if (e.changedTouches.length !== 1) return;
      const deltaX = e.changedTouches[0].clientX - startX;
      const deltaY = e.changedTouches[0].clientY - startY;
      const deltaTime = Date.now() - startTime;

      if (deltaTime < 600 && Math.abs(deltaX) > 40 && Math.abs(deltaX) > Math.abs(deltaY) * 1.5) {
        if (deltaX < 0) {
          if (typeof onSwipeLeft === 'function') onSwipeLeft();
        } else {
          if (typeof onSwipeRight === 'function') onSwipeRight();
        }
      }
    }, { passive: true });
  }

  function initMobileSearch() {
    const topNav = document.querySelector('.top-nav');
    const searchWrapper = document.querySelector('.search-box-wrapper');
    const searchBox = document.querySelector('.search-box');
    const searchIconBtn = document.getElementById('search-icon-btn');
    const searchInput = document.getElementById('search-input');
    if (!topNav || !searchWrapper || !searchBox) return;

    if (searchInput) {
      searchInput.setAttribute('enterkeyhint', 'search');
    }

    const legacyTrigger = document.getElementById('mobile-top-search-trigger');
    if (legacyTrigger) legacyTrigger.remove();

    let backdrop = document.getElementById('mobile-search-backdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'mobile-search-backdrop';
      document.body.appendChild(backdrop);
    }

    let submitBtn = document.getElementById('mobile-search-submit-btn');
    if (!submitBtn) {
      submitBtn = document.createElement('button');
      submitBtn.type = 'button';
      submitBtn.id = 'mobile-search-submit-btn';
      submitBtn.setAttribute('aria-label', 'Submit search');
      submitBtn.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M11.5 2.75C6.66751 2.75 2.75 6.66751 2.75 11.5C2.75 16.3325 6.66751 20.25 11.5 20.25C16.3325 20.25 20.25 16.3325 20.25 11.5C20.25 6.66751 16.3325 2.75 11.5 2.75ZM1.25 11.5C1.25 5.83908 5.83908 1.25 11.5 1.25C17.1609 1.25 21.75 5.83908 21.75 11.5C21.75 14.0605 20.8111 16.4017 19.2589 18.1982L22.5303 21.4697C22.8232 21.7626 22.8232 22.2374 22.5303 22.5303C22.2374 22.8232 21.7626 22.8232 21.4697 22.5303L18.1982 19.2589C16.4017 20.8111 14.0605 21.75 11.5 21.75C5.83908 21.75 1.25 17.1609 1.25 11.5Z" clip-rule="evenodd"/></svg><span>Search</span>';
      searchBox.appendChild(submitBtn);
    }

    let closeBtn = document.getElementById('mobile-search-close-btn');
    if (!closeBtn) {
      closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.id = 'mobile-search-close-btn';
      closeBtn.setAttribute('aria-label', 'Close search');
      closeBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path fill="currentColor" d="M18.4765 4.46967C18.7694 4.17683 19.2442 4.1768 19.5371 4.46967C19.8299 4.76255 19.8299 5.23734 19.5371 5.53022L13.0634 12.0029L19.5302 18.4697C19.823 18.7626 19.8231 19.2374 19.5302 19.5302C19.2374 19.8231 18.7626 19.823 18.4697 19.5302L12.0029 13.0634L5.53705 19.5302C5.24417 19.823 4.76938 19.823 4.47651 19.5302C4.18363 19.2373 4.18367 18.7626 4.47651 18.4697L10.9423 12.0029L4.46967 5.53022C4.17678 5.23732 4.17678 4.76256 4.46967 4.46967C4.76256 4.17678 5.23732 4.17678 5.53022 4.46967L12.0029 10.9423L18.4765 4.46967Z"/></svg>';
      searchBox.appendChild(closeBtn);
    }

    const MOBILE_SEARCH_PLATFORMS = [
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

    const getMobileActiveSearchPlatform = () => {
      try {
        const saved = localStorage.getItem('riff_search_platform') || 'all';
        return ['all', 'soundcloud', 'youtube', 'ytmusic'].includes(saved) ? saved : 'all';
      } catch (_) {
        return 'all';
      }
    };

    const getMobileSearchApiPlatform = () => {
      const plat = getMobileActiveSearchPlatform();
      return plat === 'all' ? 'rifflibrary' : plat;
    };

    let resultsPopup = document.getElementById('mobile-search-results-popup');
    if (!resultsPopup) {
      resultsPopup = document.createElement('div');
      resultsPopup.id = 'mobile-search-results-popup';
      resultsPopup.className = 'mobile-search-results-popup';
      resultsPopup.innerHTML = '<div class="msp-filter-bar" id="msp-filter-bar"></div><div class="msp-scroll-wrap"><div class="msp-scroll" id="msp-scroll"><div class="msp-inner" id="msp-inner"></div></div><div class="msp-scroll-chevron" id="msp-scroll-chevron" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg></div></div><div class="msp-platform-bar" id="msp-platform-bar"></div>';
      searchWrapper.appendChild(resultsPopup);
    }

    const filterBar = resultsPopup.querySelector('#msp-filter-bar');
    const scrollHost = resultsPopup.querySelector('#msp-scroll');
    const chevronEl = resultsPopup.querySelector('#msp-scroll-chevron');
    const platformBar = resultsPopup.querySelector('#msp-platform-bar');

    const popupState = {
      query: '',
      filter: 'all',
      loading: false,
      error: '',
      tracks: [],
      artists: [],
      albums: [],
      playlists: [],
      primaryArtist: null
    };

    const MSP_FILTER_DEFS = [
      { key: 'all', label: 'All' },
      { key: 'songs', label: 'Songs' },
      { key: 'artists', label: 'Artists' },
      { key: 'albums', label: 'Albums' },
      { key: 'playlists', label: 'Playlists' }
    ];

    const syncMspFilterButtons = () => {
      if (!filterBar) return;
      filterBar.querySelectorAll('.msp-filter-chip').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-filter') === popupState.filter);
      });
    };

    const extractMobileSearchArtists = (query, tracks, albums, apiArtists, primaryArtist) => {
      const qLower = String(query || '').trim().toLowerCase();
      const map = new Map();
      const pushArtist = (name, thumb, verified, meta, priority) => {
        const clean = String(name || '').replace(/^(?:artist|артист)\s*[·•]\s*/i, '').trim();
        if (!clean) return;
        const key = clean.toLowerCase();
        if (!map.has(key)) {
          map.set(key, {
            name: clean,
            thumb: thumb || '',
            verified: Boolean(verified),
            meta: meta || '',
            priority: priority || 0
          });
        } else {
          const cur = map.get(key);
          if (thumb && (!cur.thumb || (priority || 0) > (cur.priority || 0))) cur.thumb = thumb;
          if (verified) cur.verified = true;
          if (meta && !cur.meta) cur.meta = meta;
          if ((priority || 0) > (cur.priority || 0)) cur.priority = priority;
        }
      };
      if (primaryArtist && typeof primaryArtist === 'object' && (primaryArtist.name || primaryArtist.title)) {
        const pThumb = primaryArtist.avatar || primaryArtist.image || primaryArtist.thumbnail || primaryArtist.cover || primaryArtist.photo || '';
        const pMeta = primaryArtist.monthlyListenersText || primaryArtist.subscribersText || '';
        pushArtist(primaryArtist.name || primaryArtist.title, pThumb, primaryArtist.verified, pMeta, 3);
      }
      if (Array.isArray(apiArtists)) {
        apiArtists.forEach((a) => {
          if (!a) return;
          const aThumb = a.avatar || a.image || a.thumbnail || a.cover || '';
          const aMeta = a.monthlyListenersText || a.subscribersText || '';
          pushArtist(a.name || a.title, aThumb, a.verified, aMeta, 2);
        });
      }
      if (Array.isArray(tracks)) {
        tracks.forEach((tr) => {
          if (!tr || !tr.artist) return;
          const cleaned = String(tr.artist).replace(/^(?:song|video|песня|видео|трек)\s*[·•]\s*/i, '').trim();
          const thumb = tr.artistImage || tr.artistAvatar || (typeof window.getTrackThumbUrl === 'function' ? window.getTrackThumbUrl(tr) : (tr.thumbnail || tr.cover || ''));
          const parts = cleaned.split(/\s*(?:,|&|feat\.|ft\.|×)\s*/i);
          parts.forEach((p, idx) => {
            if (idx < 2) pushArtist(p, thumb, false, '', 1);
          });
        });
      }
      if (Array.isArray(albums)) {
        albums.forEach((alb) => {
          if (!alb || !alb.artist) return;
          pushArtist(alb.artist, alb.cover || '', false, '', 1);
        });
      }
      const list = Array.from(map.values());
      list.sort((a, b) => {
        const aExact = a.name.toLowerCase() === qLower ? 2 : (a.name.toLowerCase().includes(qLower) ? 1 : 0);
        const bExact = b.name.toLowerCase() === qLower ? 2 : (b.name.toLowerCase().includes(qLower) ? 1 : 0);
        if (bExact !== aExact) return bExact - aExact;
        return (b.priority || 0) - (a.priority || 0);
      });
      return list.slice(0, 10);
    };

    const normalizeMobileSearchEntities = (payload) => {
      const safeArr = (val) => (Array.isArray(val) ? val : []);
      const tracks = safeArr(payload && payload.tracks).length
        ? safeArr(payload.tracks)
        : safeArr(payload && payload.results);
      const albums = safeArr(payload && payload.albums).filter((a) => a && (a.title || a.name));
      const playlists = safeArr(payload && payload.playlists).filter((p) => p && (p.title || p.name));
      const apiArtists = safeArr(payload && payload.artists).filter((a) => a && (a.name || a.title));
      const primaryArtist = payload && payload.primaryArtist && typeof payload.primaryArtist === 'object' ? payload.primaryArtist : null;
      const artists = extractMobileSearchArtists((payload && payload.query) || '', tracks, albums, apiArtists, primaryArtist);
      return { tracks, artists, albums, playlists };
    };
    window.__riffMobileSearchUtils = { extractMobileSearchArtists, normalizeMobileSearchEntities };

    let mspOverflowRaf = 0;
    let mspOverflowHost = null;
    const syncMspOverflowFade = (root) => {
      const host = root || resultsPopup;
      if (!host) return;
      mspOverflowHost = (!mspOverflowHost || mspOverflowHost === host) ? host : resultsPopup;
      if (mspOverflowRaf) return;
      mspOverflowRaf = requestAnimationFrame(() => {
        mspOverflowRaf = 0;
        const targetHost = mspOverflowHost || resultsPopup;
        mspOverflowHost = null;
        if (!targetHost || !targetHost.isConnected) return;
        const nodes = targetHost.querySelectorAll('.msp-fade-text');
        const writes = [];
        for (let i = 0; i < nodes.length; i++) {
          const node = nodes[i];
          const cw = node.clientWidth;
          if (cw <= 0) continue;
          const isOver = node.scrollWidth > (cw + 1);
          if (node._lastOverflowState !== isOver) {
            writes.push([node, isOver]);
          }
        }
        for (let i = 0; i < writes.length; i++) {
          const [node, isOver] = writes[i];
          node._lastOverflowState = isOver;
          node.classList.toggle('is-overflowing', isOver);
        }
      });
    };

    let mspFilterFadeRaf = 0;
    const updateMspFilterFade = () => {
      if (!filterBar || mspFilterFadeRaf) return;
      mspFilterFadeRaf = requestAnimationFrame(() => {
        mspFilterFadeRaf = 0;
        if (!filterBar || !filterBar.isConnected) return;
        const maxScroll = filterBar.scrollWidth - filterBar.clientWidth;
        const sl = filterBar.scrollLeft;
        const fadeLeft = maxScroll > 1 && sl > 1;
        const fadeRight = maxScroll > 1 && maxScroll - sl > 1;
        const nextL = fadeLeft && !fadeRight;
        const nextR = fadeRight && !fadeLeft;
        const nextB = fadeLeft && fadeRight;
        if (filterBar.classList.contains('has-fade-left') !== nextL) filterBar.classList.toggle('has-fade-left', nextL);
        if (filterBar.classList.contains('has-fade-right') !== nextR) filterBar.classList.toggle('has-fade-right', nextR);
        if (filterBar.classList.contains('has-fade-both') !== nextB) filterBar.classList.toggle('has-fade-both', nextB);
      });
    };

    if (filterBar && !filterBar._mspFiltersBuilt) {
      filterBar._mspFiltersBuilt = true;
      MSP_FILTER_DEFS.forEach((f) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'msp-filter-chip' + (popupState.filter === f.key ? ' active' : '');
        btn.setAttribute('data-filter', f.key);
        btn.textContent = typeof window.t === 'function' ? window.t(f.label) : f.label;
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          popupState.filter = f.key;
          syncMspFilterButtons();
          try { btn.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' }); } catch (_) {}
          if (popupState.query) {
            renderPopupResults();
          }
        });
        filterBar.appendChild(btn);
      });
      filterBar.addEventListener('scroll', updateMspFilterFade, { passive: true });
      if (typeof ResizeObserver === 'function') {
        const fRo = new ResizeObserver(updateMspFilterFade);
        fRo.observe(filterBar);
      }
      requestAnimationFrame(updateMspFilterFade);
    }

    const syncMobileSearchPlatformButtons = (activeKey) => {
      const cur = activeKey || getMobileActiveSearchPlatform();
      if (platformBar) {
        platformBar.querySelectorAll('.msp-platform-chip').forEach((btn) => {
          btn.classList.toggle('active', btn.getAttribute('data-platform') === cur);
        });
      }
      document.querySelectorAll('#search-filter-chips .search-platform-chip').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-platform') === cur);
      });
    };

    if (platformBar && !platformBar._mspPlatsBuilt) {
      platformBar._mspPlatsBuilt = true;
      const activePlat = getMobileActiveSearchPlatform();
      MOBILE_SEARCH_PLATFORMS.forEach((p) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'msp-platform-chip' + (activePlat === p.key ? ' active' : '');
        btn.setAttribute('data-platform', p.key);
        btn.innerHTML = p.iconHtml;
        const lbl = typeof window.t === 'function' ? window.t(p.label) : p.label;
        btn.title = lbl;
        btn.setAttribute('aria-label', lbl);
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          try { localStorage.setItem('riff_search_platform', p.key); } catch (_) {}
          syncMobileSearchPlatformButtons(p.key);
          const q = searchInput ? searchInput.value.trim() : '';
          if (q) {
            runMobilePopupSearch(q);
          }
        });
        platformBar.appendChild(btn);
      });
    }

    const updateMspScrollHint = () => {
      if (!scrollHost || !chevronEl) return;
      if (!resultsPopup.classList.contains('open')) {
        scrollHost.classList.remove('is-scrollable', 'has-mask-bottom');
        chevronEl.classList.remove('visible');
        chevronEl.style.removeProperty('opacity');
        return;
      }
      const maxScroll = Math.max(0, scrollHost.scrollHeight - scrollHost.clientHeight);
      const remaining = Math.max(0, scrollHost.scrollHeight - scrollHost.scrollTop - scrollHost.clientHeight);
      const scrollable = maxScroll > 6;
      const canScrollDown = remaining > 6;
      scrollHost.classList.toggle('is-scrollable', scrollable);
      scrollHost.classList.toggle('has-mask-bottom', canScrollDown);
      chevronEl.classList.toggle('visible', canScrollDown);
      if (canScrollDown && remaining < 36) {
        chevronEl.style.setProperty('opacity', (remaining / 36).toFixed(3), 'important');
      } else {
        chevronEl.style.removeProperty('opacity');
      }
    };

    if (scrollHost && !scrollHost._mspScrollBound) {
      scrollHost._mspScrollBound = true;
      let mspScrollRaf = 0;
      const scheduleMspScrollHint = () => {
        if (mspScrollRaf) return;
        mspScrollRaf = requestAnimationFrame(() => {
          mspScrollRaf = 0;
          updateMspScrollHint();
        });
      };
      scrollHost.addEventListener('scroll', scheduleMspScrollHint, { passive: true });
      if (typeof ResizeObserver === 'function') {
        const ro = new ResizeObserver(() => {
          scheduleMspScrollHint();
        });
        ro.observe(scrollHost);
        const innerNode = scrollHost.querySelector('#msp-inner');
        if (innerNode) ro.observe(innerNode);
      }
    }

    let popupToken = 0;
    let popupDebounce = null;
    let popupAbort = null;
    let popupHeightTimer = null;
    let popupRenderRaf = 0;

    const getMaxPopupH = () => {
      const fullH = window.innerHeight || 800;
      const vh = window.visualViewport ? window.visualViewport.height : fullH;
      const rect = searchBox ? searchBox.getBoundingClientRect() : null;
      const topBottom = rect && rect.bottom > 0 ? Math.ceil(rect.bottom + 12) : 84;
      const defaultCap = Math.min(Math.floor(fullH * 0.64), Math.max(200, fullH - 190));
      const vpCap = Math.max(160, Math.floor(vh - topBottom - 16));
      return Math.max(160, Math.min(defaultCap, vpCap));
    };

    const getPopupBarH = () => (platformBar ? Math.ceil(platformBar.offsetHeight || 46) : 0) + (filterBar ? Math.ceil(filterBar.offsetHeight || 42) : 0);

    const syncMobileSearchBounds = () => {
      if (!isMobile() || !document.body.classList.contains('mobile-search-active')) return;
      searchWrapper.style.removeProperty('top');
      searchWrapper.style.removeProperty('transform');
      const popupMaxPx = getMaxPopupH();
      const histMaxPx = Math.min(240, popupMaxPx);
      resultsPopup.style.setProperty('--msp-max-h', `${popupMaxPx}px`);
      if (resultsPopup.classList.contains('open')) {
        const inner = resultsPopup.querySelector('#msp-inner');
        if (inner) {
          const nextTargetH = Math.min(Math.ceil(inner.scrollHeight) + getPopupBarH(), popupMaxPx);
          resultsPopup.style.height = `${Math.max(112, nextTargetH)}px`;
          syncMspOverflowFade(inner);
        }
        updateMspFilterFade();
        updateMspScrollHint();
      }
      const histPanel = document.getElementById('search-history-panel') || document.querySelector('.search-history-panel');
      if (histPanel) {
        histPanel.style.removeProperty('top');
        histPanel.style.removeProperty('transform');
        histPanel.style.setProperty('max-height', `${histMaxPx}px`, 'important');
        histPanel.style.setProperty('overflow-y', 'auto', 'important');
        const maskGrad = 'linear-gradient(to bottom, transparent 0px, #000 14px, #000 calc(100% - 14px), transparent 100%)';
        histPanel.style.setProperty('-webkit-mask-image', maskGrad, 'important');
        histPanel.style.setProperty('mask-image', maskGrad, 'important');
        const histList = histPanel.querySelector('#search-history-list, .search-history-list, .search-history-items');
        if (histList) {
          histList.style.setProperty('max-height', `${Math.max(120, histMaxPx - 36)}px`, 'important');
          histList.style.setProperty('overflow-y', 'auto', 'important');
          histList.style.setProperty('-webkit-mask-image', maskGrad, 'important');
          histList.style.setProperty('mask-image', maskGrad, 'important');
        }
      }
    };

    if (window.visualViewport && !window._mobileSearchVpBound) {
      window._mobileSearchVpBound = true;
      window.visualViewport.addEventListener('resize', syncMobileSearchBounds, { passive: true });
    }

    const animatePopupHeight = (open) => {
      const inner = resultsPopup.querySelector('#msp-inner');
      if (!inner) return;
      clearTimeout(popupHeightTimer);
      const curH = Math.round(resultsPopup.getBoundingClientRect().height || 0);
      if (!open) {
        if (curH <= 0) {
          resultsPopup.classList.remove('open');
          resultsPopup.style.height = '0px';
          updateMspScrollHint();
          return;
        }
        resultsPopup.style.height = `${curH}px`;
        void resultsPopup.offsetHeight;
        resultsPopup.classList.remove('open');
        resultsPopup.style.height = '0px';
        updateMspScrollHint();
        return;
      }
      const maxH = getMaxPopupH();
      resultsPopup.style.setProperty('--msp-max-h', `${maxH}px`);
      resultsPopup.classList.add('open');
      const targetH = Math.min(Math.ceil(inner.scrollHeight) + getPopupBarH(), maxH);
      resultsPopup.style.height = `${curH}px`;
      void resultsPopup.offsetHeight;
      requestAnimationFrame(() => {
        resultsPopup.style.height = `${Math.max(112, targetH)}px`;
        updateMspScrollHint();
      });
      popupHeightTimer = setTimeout(updateMspScrollHint, 280);
    };

    const toggleHistoryForPopup = (hideHist) => {
      const histPanel = document.getElementById('search-history-panel') || document.querySelector('.search-history-panel');
      if (!histPanel) return;
      if (hideHist) {
        histPanel.classList.add('msp-suppressed');
      } else {
        histPanel.classList.remove('msp-suppressed');
      }
    };

    const clearMobilePopupResults = (keepHistory) => {
      popupToken++;
      if (popupRenderRaf) {
        cancelAnimationFrame(popupRenderRaf);
        popupRenderRaf = 0;
      }
      if (popupAbort) {
        try { popupAbort.abort(); } catch (_) {}
        popupAbort = null;
      }
      popupState.query = '';
      popupState.loading = false;
      popupState.error = '';
      popupState.tracks = [];
      popupState.artists = [];
      popupState.albums = [];
      popupState.playlists = [];
      popupState.primaryArtist = null;
      const inner = resultsPopup.querySelector('#msp-inner');
      if (inner) inner.innerHTML = '';
      if (scrollHost) scrollHost.scrollTop = 0;
      animatePopupHeight(false);
      updateMspScrollHint();
      toggleHistoryForPopup(!keepHistory);
    };

    const renderPopupSpinner = () => {
      const inner = resultsPopup.querySelector('#msp-inner');
      if (!inner) return;
      inner.innerHTML = '<div class="msp-loading"><svg class="riff-g-spinner g-spinner" viewBox="25 25 50 50" aria-label="Searching"><circle cx="50" cy="50" r="20"/></svg></div>';
      if (scrollHost) scrollHost.scrollTop = 0;
      toggleHistoryForPopup(true);
      animatePopupHeight(true);
      updateMspScrollHint();
    };

    const renderPopupResults = () => {
      const inner = resultsPopup.querySelector('#msp-inner');
      if (!inner) return;
      inner.innerHTML = '';
      syncMspFilterButtons();

      const esc = typeof window.escapeHtml === 'function'
        ? window.escapeHtml
        : (s) => String(s || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
      const trFn = (s) => (typeof window.t === 'function' ? window.t(s) : s);
      const cleanArtistLabel = (raw) => String(raw || 'Unknown Artist').replace(/^(?:song|video|песня|видео|трек)\s*[·•]\s*/i, '').trim() || 'Unknown Artist';
      const verifiedSvg = '<svg class="msp-verified-icon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>';

      const hasAny = popupState.tracks.length > 0 ||
        popupState.artists.length > 0 ||
        popupState.albums.length > 0 ||
        popupState.playlists.length > 0;

      if (popupState.loading && !hasAny) {
        renderPopupSpinner();
        return;
      }

      if (!hasAny) {
        const emptyText = popupState.error || trFn('No results found');
        inner.innerHTML = `<div class="msp-empty">${esc(emptyText)}</div>`;
        if (scrollHost) scrollHost.scrollTop = 0;
        animatePopupHeight(true);
        updateMspScrollHint();
        return;
      }

      const filter = popupState.filter || 'all';
      const frag = document.createDocumentFragment();
      let renderedCount = 0;

      const addSectionLabel = (text) => {
        if (filter !== 'all') return;
        const lbl = document.createElement('div');
        lbl.className = 'msp-section-label';
        lbl.textContent = text;
        frag.appendChild(lbl);
      };

      const showArtists = (filter === 'all' || filter === 'artists') && popupState.artists.length > 0;
      if (showArtists) {
        addSectionLabel(trFn('Artists'));
        const items = filter === 'all' ? popupState.artists.slice(0, 3) : popupState.artists;
        const artistList = document.createElement('div');
        artistList.className = 'msp-entity-list msp-artists-list';
        items.forEach((artist) => {
          renderedCount++;
          const row = document.createElement('div');
          row.className = 'msp-row msp-row-artist';
          row.setAttribute('role', 'button');
          row.tabIndex = 0;
          const subText = artist.meta ? artist.meta : trFn('Artist');
          row.innerHTML = `<div class="msp-thumb msp-thumb-round">${artist.thumb ? `<img src="${esc(artist.thumb)}" alt="" loading="${renderedCount <= 6 ? 'eager' : 'lazy'}" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">` : '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M12 2.25a5.25 5.25 0 100 10.5 5.25 5.25 0 000-10.5zm-7.5 16.5a7.5 7.5 0 0115 0v.75a.75.75 0 01-.75.75h-13.5a.75.75 0 01-.75-.75v-.75z" clip-rule="evenodd"/></svg>'}</div><div class="msp-info"><div class="msp-title msp-entity-title"><span class="msp-fade-text">${esc(artist.name)}</span>${artist.verified ? verifiedSvg : ''}</div><div class="msp-sub msp-entity-sub msp-fade-text">${esc(subText)}</div></div>`;
          row.addEventListener('click', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            if (typeof window.recordSearchArtist === 'function') {
              try { window.recordSearchArtist(artist.name, artist.thumb, artist.verified); } catch (_) {}
            }
            if (typeof window.recordSearchQuery === 'function') {
              try { window.recordSearchQuery(popupState.query, artist.thumb || ''); } catch (_) {}
            }
            closeMobileSearch();
            if (typeof window.openArtistProfile === 'function') {
              window.openArtistProfile(artist.name);
            }
          });
          artistList.appendChild(row);
        });
        frag.appendChild(artistList);
      }

      const showTracks = (filter === 'all' || filter === 'songs') && popupState.tracks.length > 0;
      if (showTracks) {
        addSectionLabel(trFn('Songs'));
        const tracks = popupState.tracks;
        const limitTracks = filter === 'all' ? tracks.slice(0, 6) : tracks.slice(0, 16);
        const topTrack = limitTracks[0];
        if (topTrack && filter === 'all') {
          renderedCount++;
          const topThumb = typeof window.getTrackThumbUrl === 'function' ? window.getTrackThumbUrl(topTrack) : (topTrack.thumbnail || topTrack.cover || '');
          const topArtist = cleanArtistLabel(topTrack.artist);
          const topCard = document.createElement('div');
          topCard.className = 'msp-top-card';
          topCard.setAttribute('role', 'button');
          topCard.tabIndex = 0;
          topCard.innerHTML = `<div class="msp-top-cover-wrap">${topThumb ? `<img class="msp-top-cover" src="${esc(topThumb)}" alt="" loading="eager" decoding="async" onerror="this.style.display='none'">` : ''}</div><div class="msp-top-info"><div class="msp-top-title msp-fade-text">${esc(topTrack.title || 'Untitled')}</div><div class="msp-top-sub msp-fade-text">${esc(topArtist)}</div></div>`;
          topCard.addEventListener('click', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            if (typeof window.recordSearchTrack === 'function') {
              try { window.recordSearchTrack(topTrack); } catch (_) {}
            }
            if (typeof window.setExact === 'function') window.setExact(topTrack);
            if (typeof window.playTrack === 'function') {
              window.playTrack(topTrack, tracks, 0, 'search');
            }
            closeMobileSearch();
          });
          frag.appendChild(topCard);
        }

        const startIdx = filter === 'all' ? 1 : 0;
        const listEl = document.createElement('div');
        listEl.className = 'msp-tracks-list';
        limitTracks.slice(startIdx).forEach((tr, idx) => {
          renderedCount++;
          const realIdx = idx + startIdx;
          const thumb = typeof window.getTrackThumbUrl === 'function' ? window.getTrackThumbUrl(tr) : (tr.thumbnail || tr.cover || '');
          const artist = cleanArtistLabel(tr.artist);
          const row = document.createElement('div');
          row.className = 'msp-row';
          row.setAttribute('role', 'button');
          row.tabIndex = 0;
          row.innerHTML = `<div class="msp-thumb">${thumb ? `<img src="${esc(thumb)}" alt="" loading="${renderedCount <= 6 ? 'eager' : 'lazy'}" decoding="async" onerror="this.style.display='none'">` : ''}</div><div class="msp-info"><div class="msp-title msp-fade-text">${esc(tr.title || 'Untitled')}</div><div class="msp-sub msp-fade-text">${esc(artist)}</div></div>`;
          row.addEventListener('click', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            if (typeof window.recordSearchTrack === 'function') {
              try { window.recordSearchTrack(tr); } catch (_) {}
            }
            if (typeof window.setExact === 'function') window.setExact(tr);
            if (typeof window.playTrack === 'function') {
              window.playTrack(tr, tracks, realIdx, 'search');
            }
            closeMobileSearch();
          });
          listEl.appendChild(row);
        });
        frag.appendChild(listEl);
      }

      const showAlbums = (filter === 'all' || filter === 'albums') && popupState.albums.length > 0;
      if (showAlbums) {
        addSectionLabel(trFn('Albums'));
        const items = filter === 'all' ? popupState.albums.slice(0, 4) : popupState.albums;
        const albumList = document.createElement('div');
        albumList.className = 'msp-entity-list msp-albums-list';
        items.forEach((alb) => {
          renderedCount++;
          const subParts = [];
          if (alb.artist) subParts.push(alb.artist);
          if (alb.year) subParts.push(alb.year);
          const sub = subParts.length ? subParts.join(' · ') : trFn('Album');
          const row = document.createElement('div');
          row.className = 'msp-row msp-row-album';
          row.setAttribute('role', 'button');
          row.tabIndex = 0;
          row.innerHTML = `<div class="msp-thumb msp-thumb-square">${alb.cover ? `<img src="${esc(alb.cover)}" alt="" loading="${renderedCount <= 6 ? 'eager' : 'lazy'}" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">` : '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 100 20 10 10 0 000-20zm0 13a3 3 0 110-6 3 3 0 010 6z"/></svg>'}</div><div class="msp-info"><div class="msp-title msp-entity-title msp-fade-text">${esc(alb.title || 'Album')}</div><div class="msp-sub msp-entity-sub msp-fade-text">${esc(sub)}</div></div>`;
          row.addEventListener('click', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            if (typeof window.recordSearchQuery === 'function') {
              try { window.recordSearchQuery(popupState.query, alb.cover || ''); } catch (_) {}
            }
            closeMobileSearch();
            if (typeof window.openAlbum === 'function') {
              window.openAlbum(alb);
            }
          });
          albumList.appendChild(row);
        });
        frag.appendChild(albumList);
      }

      const showPlaylists = (filter === 'all' || filter === 'playlists') && popupState.playlists.length > 0;
      if (showPlaylists) {
        addSectionLabel(trFn('Playlists'));
        const items = filter === 'all' ? popupState.playlists.slice(0, 4) : popupState.playlists;
        const plList = document.createElement('div');
        plList.className = 'msp-entity-list msp-playlists-list';
        items.forEach((pl) => {
          renderedCount++;
          const metaParts = [];
          if (pl.author) metaParts.push(pl.author);
          if (pl.trackCount) metaParts.push(`${pl.trackCount} ${trFn('songs')}`);
          const sub = metaParts.length ? metaParts.join(' · ') : trFn('Playlist');
          const row = document.createElement('div');
          row.className = 'msp-row msp-row-playlist';
          row.setAttribute('role', 'button');
          row.tabIndex = 0;
          row.innerHTML = `<div class="msp-thumb msp-thumb-square">${pl.cover ? `<img src="${esc(pl.cover)}" alt="" loading="${renderedCount <= 6 ? 'eager' : 'lazy'}" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">` : '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19.5 3.75v11.25a3.75 3.75 0 11-2.25-3.435V6.75h-9v10.5A3.75 3.75 0 116 13.815V3a.75.75 0 01.75-.75h12a.75.75 0 01.75.75z"/></svg>'}</div><div class="msp-info"><div class="msp-title msp-entity-title msp-fade-text">${esc(pl.title || 'Playlist')}</div><div class="msp-sub msp-entity-sub msp-fade-text">${esc(sub)}</div></div>`;
          row.addEventListener('click', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            if (typeof window.recordSearchQuery === 'function') {
              try { window.recordSearchQuery(popupState.query, pl.cover || ''); } catch (_) {}
            }
            closeMobileSearch();
            if (typeof window.openAlbum === 'function') {
              window.openAlbum({
                id: pl.id || ('remote_pl_' + encodeURIComponent(pl.url || pl.title || '')),
                title: pl.title || 'Playlist',
                artist: pl.author || 'Public Playlist',
                cover: pl.cover || '',
                trackCount: pl.trackCount || 0,
                type: 'Playlist',
                remotePlaylistUrl: pl.url || ''
              });
            }
          });
          plList.appendChild(row);
        });
        frag.appendChild(plList);
      }

      if (renderedCount === 0) {
        const emptyText = popupState.loading ? trFn('Searching...') : trFn('No results found');
        inner.innerHTML = `<div class="msp-empty">${esc(emptyText)}</div>`;
      } else {
        inner.appendChild(frag);
      }

      if (scrollHost) scrollHost.scrollTop = 0;
      animatePopupHeight(true);
      updateMspScrollHint();
      requestAnimationFrame(() => syncMspOverflowFade(inner));
    };

    const schedulePopupRender = (expectedToken) => {
      if (popupRenderRaf) return;
      popupRenderRaf = requestAnimationFrame(() => {
        popupRenderRaf = 0;
        if (expectedToken !== popupToken) return;
        renderPopupResults();
      });
    };

    const runMobilePopupSearch = async (rawQuery) => {
      const q = String(rawQuery || '').trim();
      if (!q) {
        clearMobilePopupResults(true);
        return;
      }
      const token = ++popupToken;
      if (popupAbort) {
        try { popupAbort.abort(); } catch (_) {}
      }
      const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      popupAbort = ctrl;
      const fetchOpts = ctrl ? { signal: ctrl.signal } : undefined;

      popupState.query = q;
      popupState.loading = true;
      popupState.error = '';
      popupState.tracks = [];
      popupState.artists = [];
      popupState.albums = [];
      popupState.playlists = [];
      popupState.primaryArtist = null;
      renderPopupSpinner();

      const port = (window.state && window.state.serverPort) || 38472;
      const searchPlat = getMobileSearchApiPlatform();
      let apiArtistsCache = null;

      const recomputeArtists = () => {
        popupState.artists = extractMobileSearchArtists(
          q,
          popupState.tracks,
          popupState.albums,
          apiArtistsCache,
          popupState.primaryArtist
        );
      };

      const tracksPromise = fetch(`http://127.0.0.1:${port}/api/search?q=${encodeURIComponent(q)}&platform=${encodeURIComponent(searchPlat)}&limit=18`, fetchOpts)
        .then((res) => res.json())
        .then((data) => {
          if (token !== popupToken) return;
          const rawTracks = Array.isArray(data && data.tracks) ? data.tracks : (Array.isArray(data && data.results) ? data.results : []);
          const filteredTracks = searchPlat === 'rifflibrary' ? rawTracks : rawTracks.filter((tr) => tr && tr.platform === searchPlat);
          const tracks = filteredTracks.length ? filteredTracks : rawTracks;
          if (typeof window.markSearch === 'function') window.markSearch(tracks);
          popupState.tracks = tracks;
          apiArtistsCache = Array.isArray(data && data.artists) ? data.artists : apiArtistsCache;
          recomputeArtists();
          popupState.loading = false;
          schedulePopupRender(token);
        })
        .catch((err) => {
          if (token !== popupToken || (err && err.name === 'AbortError')) return;
          popupState.loading = false;
          if (!popupState.albums.length && !popupState.playlists.length && !popupState.artists.length) {
            popupState.error = typeof window.t === 'function' ? window.t('Failed to load search results') : 'Failed to load search results';
          }
          schedulePopupRender(token);
        });

      const albumsPromise = q.length >= 2
        ? fetch(`http://127.0.0.1:${port}/api/albums/search?q=${encodeURIComponent(q)}`, fetchOpts)
            .then((res) => res.json())
            .then((data) => {
              if (token !== popupToken) return;
              if (data && data.success && Array.isArray(data.albums)) {
                popupState.albums = data.albums;
                recomputeArtists();
                schedulePopupRender(token);
              }
            })
            .catch(() => {})
        : Promise.resolve();

      const playlistsPromise = q.length >= 2
        ? fetch(`http://127.0.0.1:${port}/api/playlists/search?q=${encodeURIComponent(q)}`, fetchOpts)
            .then((res) => res.json())
            .then((data) => {
              if (token !== popupToken) return;
              if (data && data.success && Array.isArray(data.playlists)) {
                popupState.playlists = data.playlists;
                schedulePopupRender(token);
              }
            })
            .catch(() => {})
        : Promise.resolve();

      const artistPromise = q.length >= 2
        ? fetch(`http://127.0.0.1:${port}/api/artist?name=${encodeURIComponent(q)}`, fetchOpts)
            .then((res) => res.json())
            .then((data) => {
              if (token !== popupToken) return;
              const info = data && data.artist ? data.artist : null;
              if (info && info.name && info.name.toLowerCase().includes(q.toLowerCase())) {
                popupState.primaryArtist = info;
                recomputeArtists();
                schedulePopupRender(token);
              }
            })
            .catch(() => {})
        : Promise.resolve();

      await Promise.allSettled([tracksPromise, albumsPromise, playlistsPromise, artistPromise]);
      if (token === popupToken && popupState.loading) {
        popupState.loading = false;
        schedulePopupRender(token);
      }
    };

    function openMobileSearch() {
      if (!isMobile()) return;
      syncMobileSearchPlatformButtons();
      document.body.classList.add('mobile-search-active');
      searchWrapper.classList.add('mobile-search-open');
      requestAnimationFrame(syncMobileSearchBounds);
      updateBottomNavActiveState(window.state && window.state.currentView);
      const q = searchInput ? searchInput.value.trim() : '';
      if (q) {
        runMobilePopupSearch(q);
      } else {
        popupState.filter = 'all';
        syncMspFilterButtons();
        clearMobilePopupResults(true);
      }
      if (searchInput) {
        setTimeout(() => {
          searchInput.focus();
          searchInput.dispatchEvent(new Event('focus', { bubbles: true }));
          syncMobileSearchBounds();
        }, 40);
      }
    }
    window.openMobileSearch = openMobileSearch;

    function closeMobileSearch() {
      clearTimeout(popupDebounce);
      clearMobilePopupResults(true);
      document.body.classList.remove('mobile-search-active');
      searchWrapper.classList.remove('mobile-search-open');
      resultsPopup.style.removeProperty('max-height');
      const histPanel = document.getElementById('search-history-panel') || document.querySelector('.search-history-panel');
      if (histPanel) {
        histPanel.classList.remove('open', 'msp-suppressed');
        histPanel.style.removeProperty('max-height');
      }
      if (searchInput) searchInput.blur();
      updateBottomNavActiveState(window.state && window.state.currentView);
    }
    window.closeMobileSearch = closeMobileSearch;

    function executeMobileSearch() {
      clearTimeout(popupDebounce);
      const q = searchInput ? searchInput.value.trim() : '';
      if (!q) {
        clearMobilePopupResults(true);
        return;
      }
      if (searchInput) searchInput.blur();
      runMobilePopupSearch(q);
    }

    submitBtn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      executeMobileSearch();
    };

    closeBtn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      closeMobileSearch();
    };

    backdrop.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      closeMobileSearch();
    };

    if (searchIconBtn && !searchIconBtn._mobilePopupBound) {
      searchIconBtn._mobilePopupBound = true;
      searchIconBtn.addEventListener('click', (e) => {
        if (!isMobile()) return;
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        executeMobileSearch();
      }, true);
    }

    if (searchInput && !searchInput._mobileEnterBound) {
      searchInput._mobileEnterBound = true;
      searchInput.addEventListener('keydown', (e) => {
        if (!isMobile()) return;
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          executeMobileSearch();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          closeMobileSearch();
        }
      }, true);

      searchInput.addEventListener('input', () => {
        if (!isMobile() || !document.body.classList.contains('mobile-search-active')) return;
        clearTimeout(popupDebounce);
        const q = searchInput.value.trim();
        if (!q) {
          clearMobilePopupResults(true);
          return;
        }
        popupDebounce = setTimeout(() => {
          runMobilePopupSearch(q);
        }, 300);
      });
    }

    const clearBtn = document.getElementById('search-clear-btn');
    if (clearBtn && !clearBtn._mobilePopupClearBound) {
      clearBtn._mobilePopupClearBound = true;
      clearBtn.addEventListener('click', () => {
        if (!isMobile()) return;
        clearTimeout(popupDebounce);
        clearMobilePopupResults(true);
      });
    }

    document.addEventListener('click', (e) => {
      if (!isMobile() || !document.body.classList.contains('mobile-search-active')) return;
      if (e.target.closest('.sh-row') && !e.target.closest('.sh-remove')) {
        setTimeout(closeMobileSearch, 60);
      }
    });
  }

  let currentLibSort = 'Recents';
  const libSortModes = ['Recents', 'Alphabetical', 'Recently Added'];
  let isLibDragging = false;
  let isQueueDragging = false;
  let queueSuppressOutsideClickUntil = 0;
  let libDragCard = null;
  let libDragCandidate = null;
  let libDragInputType = '';
  let libLongPressTimer = null;
  let libDragStartX = 0;
  let libDragStartY = 0;
  let libDragLastX = 0;
  let libDragLastY = 0;
  let libDragStartScrollTop = 0;
  let libDragInitSlotLeft = 0;
  let libDragInitSlotTop = 0;
  let libDragCurSlotLeft = 0;
  let libDragCurSlotTop = 0;
  let libDragScrollTopEdge = 0;
  let libDragScrollBottomEdge = 0;
  let libDragRaf = 0;
  let libDragLastSwapAt = 0;
  let libSuppressClickUntil = 0;
  let libGlobalListenersBound = false;

  function initMobileLibraryView() {
    const mainContent = document.getElementById('main-content');
    if (!mainContent) return;

    if (!mainContent._libScrollCancelBound) {
      mainContent._libScrollCancelBound = true;
      mainContent.addEventListener('scroll', () => {
        if (libLongPressTimer) {
          clearTimeout(libLongPressTimer);
          libLongPressTimer = null;
        }
      }, { passive: true });
    }

    let viewLib = document.getElementById('view-library');
    if (!viewLib) {
      viewLib = document.createElement('section');
      viewLib.className = 'content-view';
      viewLib.id = 'view-library';
      const trLib = (s) => (typeof window.t === 'function' ? window.t(s) : s);
      const createPlusSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>';
      const createPlaylistMenuSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke-width="1.5" class="solar solar-playlist-minimalistic-bold"><path d="M2.25 6C2.25 5.58579 2.58579 5.25 3 5.25H20C20.4142 5.25 20.75 5.58579 20.75 6C20.75 6.41421 20.4142 6.75 20 6.75H3C2.58579 6.75 2.25 6.41421 2.25 6ZM2.25 11C2.25 10.5858 2.58579 10.25 3 10.25H10C10.4142 10.25 10.75 10.5858 10.75 11C10.75 11.4142 10.4142 11.75 10 11.75H3C2.58579 11.75 2.25 11.4142 2.25 11ZM2.25 16C2.25 15.5858 2.58579 15.25 3 15.25H10C10.4142 15.25 10.75 15.5858 10.75 16C10.75 16.4142 10.4142 16.75 10 16.75H3C2.58579 16.75 2.25 16.4142 2.25 16Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor"/><path d="M19.125 10.6854C20.767 11.6334 21.588 12.1074 21.8478 12.7346C22.0507 13.2247 22.0507 13.7753 21.8478 14.2654C21.588 14.8926 20.767 15.3666 19.125 16.3146C17.483 17.2626 16.662 17.7366 15.9889 17.648C15.4631 17.5787 14.9862 17.3034 14.6633 16.8826C14.25 16.344 14.25 15.396 14.25 13.5C14.25 11.604 14.25 10.656 14.6633 10.1174C14.9862 9.69659 15.4631 9.42128 15.9889 9.35205C16.662 9.26343 17.483 9.73743 19.125 10.6854Z" fill="currentColor"/></svg>';
      const createImportMenuSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';
      const createFolderMenuSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M2.06935 5.00839C2 5.37595 2 5.81722 2 6.69975V13.75C2 17.5212 2 19.4069 3.17157 20.5784C4.34315 21.75 6.22876 21.75 10 21.75H14C17.7712 21.75 19.6569 21.75 20.8284 20.5784C22 19.4069 22 17.5212 22 13.75V11.5479C22 8.91554 22 7.59935 21.2305 6.74383C21.1598 6.66514 21.0849 6.59024 21.0062 6.51946C20.1506 5.75 18.8345 5.75 16.2021 5.75H15.8284C14.6747 5.75 14.0979 5.75 13.5604 5.59678C13.2651 5.5126 12.9804 5.39471 12.7121 5.24543C12.2237 4.97367 11.8158 4.56578 11 3.75L10.4497 3.19975C10.1763 2.92633 10.0396 2.78961 9.89594 2.67051C9.27652 2.15704 8.51665 1.84229 7.71557 1.76738C7.52976 1.75 7.33642 1.75 6.94975 1.75C6.06722 1.75 5.62595 1.75 5.25839 1.81935C3.64031 2.12464 2.37464 3.39031 2.06935 5.00839ZM12 11C12.4142 11 12.75 11.3358 12.75 11.75V13H14C14.4142 13 14.75 13.3358 14.75 13.75C14.75 14.1642 14.4142 14.5 14 14.5H12.75V15.75C12.75 16.1642 12.4142 16.5 12 16.5C11.5858 16.5 11.25 16.1642 11.25 15.75V14.5H10C9.58579 14.5 9.25 14.1642 9.25 13.75C9.25 13.3358 9.58579 13 10 13H11.25V11.75C11.25 11.3358 11.5858 11 12 11Z" clip-rule="evenodd"/></svg>';
      const libSearchSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M11.5 2.75C6.66751 2.75 2.75 6.66751 2.75 11.5C2.75 16.3325 6.66751 20.25 11.5 20.25C16.3325 20.25 20.25 16.3325 20.25 11.5C20.25 6.66751 16.3325 2.75 11.5 2.75ZM1.25 11.5C1.25 5.83908 5.83908 1.25 11.5 1.25C17.1609 1.25 21.75 5.83908 21.75 11.5C21.75 14.0605 20.8111 16.4017 19.2589 18.1982L22.5303 21.4697C22.8232 21.7626 22.8232 22.2374 22.5303 22.5303C22.2374 22.8232 21.7626 22.8232 21.4697 22.5303L18.1982 19.2589C16.4017 20.8111 14.0605 21.75 11.5 21.75C5.83908 21.75 1.25 17.1609 1.25 11.5Z" clip-rule="evenodd"/></svg>';

      viewLib.innerHTML = `
        <div class="mobile-lib-header">
          <h2 class="mobile-lib-title">${escapeHtml(trLib('Your Library'))}</h2>
          <div class="mobile-lib-header-actions">
            <div class="mobile-lib-create-wrap" id="mobile-lib-create-wrap">
              <button type="button" class="mobile-lib-create-btn" id="btn-mobile-lib-create" aria-haspopup="dialog">${createPlusSvg}<span>${escapeHtml(trLib('Create'))}</span></button>
            </div>
          </div>
        </div>
        <div class="mobile-lib-toolbar">
          <div class="mobile-lib-search-box">
            ${libSearchSvg}
            <input type="text" id="mobile-lib-search-input" placeholder="Search in Your Library" autocomplete="off">
          </div>
          <div class="m3-dropdown" id="mobile-lib-sort-dropdown" style="position: relative;">
            <button type="button" class="mobile-lib-sort-btn m3-dropdown-trigger" id="btn-mobile-lib-sort">
              <span id="mobile-lib-sort-label">Recents</span>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="14" y2="18"/></svg>
            </button>
            <div class="m3-dropdown-menu" id="mobile-lib-sort-menu" style="right: 0; left: auto; min-width: 160px;">
              <button class="m3-dropdown-option selected" data-value="Recents" type="button">Recents</button>
              <button class="m3-dropdown-option" data-value="Recently Added" type="button">Recently Added</button>
              <button class="m3-dropdown-option" data-value="Alphabetical" type="button">Alphabetical</button>
            </div>
          </div>
        </div>
        <div class="mobile-lib-grid" id="mobile-lib-list"></div>
      `;
      mainContent.appendChild(viewLib);

      const searchInput = viewLib.querySelector('#mobile-lib-search-input');
      if (searchInput) {
        searchInput.addEventListener('input', () => {
          renderMobileLibraryItems();
        });
      }

      const createBtn = viewLib.querySelector('#btn-mobile-lib-create');
      const sortDropdown = viewLib.querySelector('#mobile-lib-sort-dropdown');
      const sortBtn = viewLib.querySelector('#btn-mobile-lib-sort');
      const sortMenu = viewLib.querySelector('#mobile-lib-sort-menu');

      if (sortBtn && sortDropdown && sortMenu) {
        sortBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          sortDropdown.classList.remove('open');
          if (typeof window.openMobileActionBottomSheet === 'function') {
            const options = Array.from(sortMenu.querySelectorAll('.m3-dropdown-option'));
            const tr = (s) => (typeof window.t === 'function' ? window.t(s) : s);
            const sheetItems = options.map((opt) => ({
              id: opt.dataset.value || opt.textContent.trim(),
              label: opt.textContent.trim(),
              selected: opt.classList.contains('selected') || opt.dataset.value === currentLibSort,
              action: () => {
                opt.click();
              }
            }));
            window.openMobileActionBottomSheet(sheetItems, tr('Sort by'));
          } else {
            sortDropdown.classList.toggle('open');
          }
        });

        sortMenu.querySelectorAll('.m3-dropdown-option').forEach(opt => {
          opt.addEventListener('click', (e) => {
            e.stopPropagation();
            const val = opt.dataset.value;
            if (val) {
              currentLibSort = val;
              const label = document.getElementById('mobile-lib-sort-label');
              if (label) label.textContent = currentLibSort;
              sortMenu.querySelectorAll('.m3-dropdown-option').forEach(o => {
                o.classList.toggle('selected', o === opt);
              });
              sortDropdown.classList.remove('open');
              renderMobileLibraryItems();
            }
          });
        });

        document.addEventListener('click', (e) => {
          if (!sortDropdown.contains(e.target)) {
            sortDropdown.classList.remove('open');
          }
        });
      }

      if (createBtn) {
        createBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (sortDropdown) sortDropdown.classList.remove('open');
          const openCpmTab = (tabName) => {
            if (tabName === 'import' && typeof window.openImportModal === 'function') {
              window.openImportModal();
              return;
            }
            if (typeof window.openCreatePlaylistModal === 'function') {
              window.openCreatePlaylistModal(tabName);
              return;
            }
            const cpm = document.getElementById('create-playlist-modal');
            if (cpm) {
              const tabBtn = cpm.querySelector(`#cpm-tabs button[data-cpm-tab="${tabName}"]`);
              if (tabBtn) tabBtn.click();
              if (typeof window.openModal === 'function') {
                window.openModal(cpm);
              } else {
                cpm.classList.remove('hidden');
                cpm.classList.add('visible');
              }
              return;
            }
            if (tabName === 'import') {
              const btnFallbackImport = document.getElementById('btn-sb-import-promo-open') || document.getElementById('btn-import-playlist');
              if (btnFallbackImport) btnFallbackImport.click();
            } else {
              const btnNew = document.getElementById('btn-new-playlist') || document.getElementById('btn-sb-new-playlist');
              if (btnNew) btnNew.click();
            }
          };
          const sheetItems = [
            {
              id: 'create-playlist',
              label: trLib('Create playlist'),
              icon: createPlaylistMenuSvg,
              action: () => openCpmTab('new')
            },
            {
              id: 'import-playlist',
              label: trLib('Import'),
              icon: createImportMenuSvg,
              action: () => openCpmTab('import')
            },
            {
              id: 'create-folder',
              label: trLib('Create folder'),
              icon: createFolderMenuSvg,
              action: () => {
                if (typeof window.createPlaylistFolder === 'function') {
                  window.createPlaylistFolder('', [], true);
                }
              }
            }
          ];
          if (typeof window.openMobileActionBottomSheet === 'function') {
            window.openMobileActionBottomSheet(sheetItems, trLib('Create'));
          } else {
            openCpmTab('new');
          }
        });
      }
    }

    if (!window._mobileLibSyncBound) {
      window._mobileLibSyncBound = true;
      const origRenderSidebar = window.renderSidebarLibraryFeed;
      window.renderSidebarLibraryFeed = function () {
        if (typeof origRenderSidebar === 'function') origRenderSidebar.apply(this, arguments);
        if (isMobile()) renderMobileLibraryItems();
      };

      ['favorites-updated', 'playlists-updated', 'library-updated', 'tracks-updated'].forEach(ev => {
        window.addEventListener(ev, () => {
          if (isMobile()) renderMobileLibraryItems();
        });
      });

      window.addEventListener('storage', (e) => {
        if (e.key && (e.key.includes('favorites') || e.key.includes('playlists') || e.key.includes('local') || e.key.includes('library'))) {
          if (isMobile()) renderMobileLibraryItems();
        }
      });
    }

    renderMobileLibraryItems();
  }

  function getPlaylistsSafe() {
    if (window.state && Array.isArray(window.state.playlists) && window.state.playlists.length > 0) {
      return window.state.playlists;
    }
    try {
      const raw = localStorage.getItem('devsize_playlists');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function getFavoritesSafe() {
    if (window.state && Array.isArray(window.state.favorites)) {
      return window.state.favorites;
    }
    try {
      const raw = localStorage.getItem('devsize_favorites');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function getLocalTracksSafe() {
    if (window.state && Array.isArray(window.state.localTracks)) {
      return window.state.localTracks;
    }
    const elCount = document.getElementById('local-count');
    if (elCount && elCount.textContent) {
      const c = parseInt(elCount.textContent, 10);
      if (!isNaN(c)) return new Array(c);
    }
    try {
      const raw = localStorage.getItem('riff_local_tracks');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function persistStorageValue(key, rawValue) {
    try {
      localStorage.setItem(key, rawValue);
    } catch (_) {}
    if (window.__RIFF_STORAGE_MAP__ && typeof window.__RIFF_STORAGE_MAP__ === 'object') {
      window.__RIFF_STORAGE_MAP__[key] = rawValue;
    }
  }

  function saveCurrentLibraryOrder() {
    const listEl = document.getElementById('mobile-lib-list');
    if (!listEl) return;
    const customNodes = listEl.querySelectorAll(':scope > [data-lib-draggable="1"]');
    const order = Array.from(customNodes).map(c => c.dataset.cardId).filter(Boolean);
    const orderJson = JSON.stringify(order);
    persistStorageValue('riff_mobile_library_order', orderJson);

    if (currentLibSort !== 'Recents') {
      currentLibSort = 'Recents';
      const label = document.getElementById('mobile-lib-sort-label');
      if (label) label.textContent = 'Recents';
      const menu = document.getElementById('mobile-lib-sort-menu');
      if (menu) {
        menu.querySelectorAll('.m3-dropdown-option').forEach(o => {
          o.classList.toggle('selected', o.dataset.value === 'Recents');
        });
      }
    }

    const orderedFolderIds = order
      .filter(id => id.startsWith('folder_'))
      .map(id => id.slice(7));
    if (orderedFolderIds.length > 0 && typeof window.getPlaylistFolders === 'function') {
      const folders = window.getPlaylistFolders();
      if (Array.isArray(folders) && folders.length > 1) {
        const fMap = new Map(folders.map(f => [String(f.id), f]));
        const reorderedFolders = [];
        orderedFolderIds.forEach(fid => {
          const found = fMap.get(String(fid));
          if (found) {
            reorderedFolders.push(found);
            fMap.delete(String(fid));
          }
        });
        fMap.forEach(f => reorderedFolders.push(f));
        if (window.state) window.state.playlistFolders = reorderedFolders;
        persistStorageValue('riff_playlist_folders', JSON.stringify(reorderedFolders));
      }
    }

    const orderedPlIds = order
      .filter(id => id.startsWith('playlist_'))
      .map(id => id.slice(9));
    if (orderedPlIds.length > 0 && window.state && Array.isArray(window.state.playlists) && window.state.playlists.length > 1) {
      const plMap = new Map(window.state.playlists.map(p => [String(p.id), p]));
      const reorderedPls = [];
      orderedPlIds.forEach(pid => {
        const found = plMap.get(String(pid));
        if (found) {
          reorderedPls.push(found);
          plMap.delete(String(pid));
        }
      });
      plMap.forEach(p => reorderedPls.push(p));
      window.state.playlists = reorderedPls;
      persistStorageValue('devsize_playlists', JSON.stringify(reorderedPls));
    }

    try {
      if (typeof window.flushStorage === 'function') window.flushStorage();
      else if (typeof window.saveStorageNow === 'function') window.saveStorageNow();
    } catch (_) {}
  }

  function applyLibDragTransform() {
    if (!libDragCard) return;
    const mc = document.getElementById('main-content');
    const scrollDeltaY = mc ? (mc.scrollTop - libDragStartScrollTop) : 0;
    const slotDeltaX = libDragCurSlotLeft - libDragInitSlotLeft;
    const slotDeltaY = libDragCurSlotTop - libDragInitSlotTop;
    const tx = (libDragLastX - libDragStartX) - slotDeltaX;
    const ty = (libDragLastY - libDragStartY) + scrollDeltaY - slotDeltaY;
    libDragCard.style.setProperty('transform', `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(1.04)`, 'important');
  }

  function stepLibDragFrame() {
    libDragRaf = 0;
    if (!isLibDragging || !libDragCard) return;

    const mc = document.getElementById('main-content');
    let autoSpeed = 0;
    if (mc) {
      if (libDragLastY < libDragScrollTopEdge) {
        const r = Math.min(1, (libDragScrollTopEdge - libDragLastY) / 72);
        autoSpeed = -Math.max(2, Math.round(r * r * 14));
      } else if (libDragLastY > libDragScrollBottomEdge) {
        const r = Math.min(1, (libDragLastY - libDragScrollBottomEdge) / 72);
        autoSpeed = Math.max(2, Math.round(r * r * 14));
      }
      if (autoSpeed !== 0) {
        const prev = mc.scrollTop;
        mc.scrollTop = prev + autoSpeed;
        if (mc.scrollTop === prev) autoSpeed = 0;
      }
    }

    applyLibDragTransform();

    const now = Date.now();
    if (now - libDragLastSwapAt >= 65) {
      const targetEl = document.elementFromPoint(libDragLastX, libDragLastY);
      const targetCard = targetEl ? targetEl.closest('#mobile-lib-list > [data-lib-draggable="1"]') : null;
      if (targetCard && targetCard !== libDragCard && targetCard.parentNode === libDragCard.parentNode) {
        const parent = libDragCard.parentNode;
        const children = Array.from(parent.children);
        const dragIdx = children.indexOf(libDragCard);
        const targetIdx = children.indexOf(targetCard);
        if (dragIdx !== -1 && targetIdx !== -1 && dragIdx !== targetIdx) {
          if (dragIdx < targetIdx) {
            parent.insertBefore(libDragCard, targetCard.nextSibling);
          } else {
            parent.insertBefore(libDragCard, targetCard);
          }
          libDragCurSlotLeft = libDragCard.offsetLeft;
          libDragCurSlotTop = libDragCard.offsetTop;
          libDragLastSwapAt = now;
          applyLibDragTransform();
        }
      }
    }

    if (autoSpeed !== 0 && isLibDragging) {
      libDragRaf = requestAnimationFrame(stepLibDragFrame);
    }
  }

  function scheduleLibDragFrame() {
    if (!libDragRaf && isLibDragging) {
      libDragRaf = requestAnimationFrame(stepLibDragFrame);
    }
  }

  let libActiveTouchMoveBound = false;
  const onActiveLibDragTouchMove = (e) => {
    if (!isLibDragging || libDragInputType !== 'touch') return;
    if (!e.touches || e.touches.length !== 1) return;
    const t = e.touches[0];
    if (e.cancelable) e.preventDefault();
    libDragLastX = t.clientX;
    libDragLastY = t.clientY;
    scheduleLibDragFrame();
  };

  function activateLibDrag(card) {
    if (!card || !card.isConnected) return;
    const mc = document.getElementById('main-content');
    isLibDragging = true;
    window._mobileLibDragging = true;
    if (libDragInputType === 'touch' && !libActiveTouchMoveBound) {
      libActiveTouchMoveBound = true;
      window.addEventListener('touchmove', onActiveLibDragTouchMove, { passive: false });
    }
    libDragCard = card;
    libDragStartScrollTop = mc ? mc.scrollTop : 0;
    libDragInitSlotLeft = card.offsetLeft;
    libDragInitSlotTop = card.offsetTop;
    libDragCurSlotLeft = libDragInitSlotLeft;
    libDragCurSlotTop = libDragInitSlotTop;
    libDragLastSwapAt = 0;

    if (mc) {
      const rect = mc.getBoundingClientRect();
      libDragScrollTopEdge = rect.top + 72;
      libDragScrollBottomEdge = Math.min(rect.bottom, window.innerHeight - 130) - 64;
      mc.classList.add('mobile-lib-dragging');
    } else {
      libDragScrollTopEdge = 100;
      libDragScrollBottomEdge = window.innerHeight - 160;
    }

    document.body.classList.add('mobile-lib-dragging');
    card.classList.add('is-dragging');
    card.style.setProperty('transform', 'translate3d(0px, 0px, 0) scale(1.04)', 'important');
    try {
      if (navigator.vibrate) navigator.vibrate(25);
    } catch (_) {}
    scheduleLibDragFrame();
  }

  function finishLibDrag(shouldCommit) {
    if (libLongPressTimer) {
      clearTimeout(libLongPressTimer);
      libLongPressTimer = null;
    }
    if (libDragRaf) {
      cancelAnimationFrame(libDragRaf);
      libDragRaf = 0;
    }
    libDragCandidate = null;
    const wasDragging = isLibDragging;
    const cardRef = libDragCard;
    isLibDragging = false;
    window._mobileLibDragging = false;
    if (libActiveTouchMoveBound) {
      libActiveTouchMoveBound = false;
      window.removeEventListener('touchmove', onActiveLibDragTouchMove, { passive: false });
    }
    libDragCard = null;
    libDragInputType = '';

    const mc = document.getElementById('main-content');
    if (mc) mc.classList.remove('mobile-lib-dragging');
    document.body.classList.remove('mobile-lib-dragging');

    if (wasDragging) {
      libSuppressClickUntil = Date.now() + 280;
      window._mobileLibSuppressClickUntil = libSuppressClickUntil;
      if (cardRef) {
        cardRef.classList.remove('is-dragging');
        cardRef.style.removeProperty('transform');
      }
      if (shouldCommit) {
        saveCurrentLibraryOrder();
      }
    }
  }

  function ensureLibDragGlobalListeners() {
    if (libGlobalListenersBound) return;
    libGlobalListenersBound = true;

    window.addEventListener('click', (e) => {
      if (isLibDragging || Date.now() < libSuppressClickUntil) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
      }
    }, true);

    window.addEventListener('touchmove', (e) => {
      if (!libLongPressTimer || isLibDragging) return;
      if (!e.touches || e.touches.length !== 1) return;
      const t = e.touches[0];
      if (Math.hypot(t.clientX - libDragStartX, t.clientY - libDragStartY) > 8) {
        clearTimeout(libLongPressTimer);
        libLongPressTimer = null;
        libDragCandidate = null;
        libDragInputType = '';
      }
    }, { passive: true });

    const onGlobalTouchEnd = () => {
      if (libDragInputType === 'touch' || isLibDragging || libLongPressTimer) {
        finishLibDrag(true);
      }
    };
    window.addEventListener('touchend', onGlobalTouchEnd, { passive: true });
    window.addEventListener('touchcancel', () => {
      if (libDragInputType === 'touch' || isLibDragging || libLongPressTimer) {
        finishLibDrag(true);
      }
    }, { passive: true });

    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      if (!libLongPressTimer && !isLibDragging) return;
      if (!isLibDragging) {
        if (Math.hypot(e.clientX - libDragStartX, e.clientY - libDragStartY) > 8) {
          clearTimeout(libLongPressTimer);
          libLongPressTimer = null;
          libDragCandidate = null;
          libDragInputType = '';
        }
        return;
      }
      if (libDragInputType !== 'mouse') return;
      if (e.cancelable) e.preventDefault();
      libDragLastX = e.clientX;
      libDragLastY = e.clientY;
      scheduleLibDragFrame();
    });

    const onGlobalMouseUp = (e) => {
      if (e.pointerType === 'touch') return;
      if (libDragInputType === 'mouse' || (libLongPressTimer && libDragInputType !== 'touch')) {
        finishLibDrag(true);
      }
    };
    window.addEventListener('pointerup', onGlobalMouseUp, { passive: true });
    window.addEventListener('pointercancel', onGlobalMouseUp, { passive: true });
  }

  function attachCardDragEvents(card, id) {
    if (id === 'pinned_liked_songs' || id === 'pinned_local_files') return;
    ensureLibDragGlobalListeners();
    card.dataset.libDraggable = '1';

    const canStartCardDrag = (target) => {
      if (!target || !target.closest) return true;
      if (target.closest('.mobile-lib-card-more, .pl-folder-more-btn, button, input, a')) return false;
      const searchInput = document.getElementById('mobile-lib-search-input');
      if (searchInput && searchInput.value && searchInput.value.trim()) return false;
      return true;
    };

    card.addEventListener('touchstart', (e) => {
      if (!e.touches || e.touches.length !== 1) return;
      if (!canStartCardDrag(e.target)) return;
      const t = e.touches[0];
      libDragStartX = t.clientX;
      libDragStartY = t.clientY;
      libDragLastX = t.clientX;
      libDragLastY = t.clientY;
      libDragCandidate = card;
      libDragInputType = 'touch';
      isLibDragging = false;
      clearTimeout(libLongPressTimer);

      libLongPressTimer = setTimeout(() => {
        libLongPressTimer = null;
        if (libDragCandidate === card && libDragInputType === 'touch') {
          activateLibDrag(card);
        }
      }, 320);
    }, { passive: true });

    card.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' || e.button !== 0) return;
      if (!canStartCardDrag(e.target)) return;
      libDragStartX = e.clientX;
      libDragStartY = e.clientY;
      libDragLastX = e.clientX;
      libDragLastY = e.clientY;
      libDragCandidate = card;
      libDragInputType = 'mouse';
      isLibDragging = false;
      clearTimeout(libLongPressTimer);

      libLongPressTimer = setTimeout(() => {
        libLongPressTimer = null;
        if (libDragCandidate === card && libDragInputType === 'mouse') {
          activateLibDrag(card);
        }
      }, 320);
    });

    card.addEventListener('contextmenu', (e) => {
      if (isLibDragging || libLongPressTimer || Date.now() < libSuppressClickUntil) {
        e.preventDefault();
      }
    });
  }

  function getMobileLibTypeIconSvg(type) {
    const kind = (type === 'playlist' || type === 'album' || type === 'folder' || type === 'artist') ? type : 'track';
    const icons = {
      track: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke-width="1.5" class="solar solar-music-note-3-bold"><path d="M14.3187 2.50498C13.0514 2.35716 11.8489 3.10033 11.4144 4.29989C11.3165 4.57023 11.2821 4.86251 11.266 5.16888C11.2539 5.40001 11.2509 5.67552 11.2503 6L11.25 6.45499C11.25 6.4598 11.25 6.4646 11.25 6.46938V14.5359C10.4003 13.7384 9.25721 13.25 8 13.25C5.37665 13.25 3.25 15.3766 3.25 18C3.25 20.6234 5.37665 22.75 8 22.75C10.6234 22.75 12.75 20.6234 12.75 18V9.21059C12.8548 9.26646 12.9683 9.32316 13.0927 9.38527L15.8002 10.739C16.2185 10.9481 16.5589 11.1183 16.8378 11.2399C17.119 11.3625 17.3958 11.4625 17.6814 11.4958C18.9486 11.6436 20.1511 10.9004 20.5856 9.70089C20.6836 9.43055 20.7179 9.13826 20.7341 8.83189C20.75 8.52806 20.75 8.14752 20.75 7.67988L20.7501 7.59705C20.7502 7.2493 20.7503 6.97726 20.701 6.71946C20.574 6.05585 20.2071 5.46223 19.6704 5.05185C19.4618 4.89242 19.2185 4.77088 18.9074 4.6155L16.1999 3.26179C15.7816 3.05264 15.4412 2.88244 15.1623 2.76086C14.8811 2.63826 14.6043 2.53829 14.3187 2.50498Z" fill="currentColor"/></svg>',
      playlist: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke-width="1.5" class="solar solar-playlist-minimalistic-bold"><path d="M2.25 6C2.25 5.58579 2.58579 5.25 3 5.25H20C20.4142 5.25 20.75 5.58579 20.75 6C20.75 6.41421 20.4142 6.75 20 6.75H3C2.58579 6.75 2.25 6.41421 2.25 6ZM2.25 11C2.25 10.5858 2.58579 10.25 3 10.25H10C10.4142 10.25 10.75 10.5858 10.75 11C10.75 11.4142 10.4142 11.75 10 11.75H3C2.58579 11.75 2.25 11.4142 2.25 11ZM2.25 16C2.25 15.5858 2.58579 15.25 3 15.25H10C10.4142 15.25 10.75 15.5858 10.75 16C10.75 16.4142 10.4142 16.75 10 16.75H3C2.58579 16.75 2.25 16.4142 2.25 16Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor"/><path d="M19.125 10.6854C20.767 11.6334 21.588 12.1074 21.8478 12.7346C22.0507 13.2247 22.0507 13.7753 21.8478 14.2654C21.588 14.8926 20.767 15.3666 19.125 16.3146C17.483 17.2626 16.662 17.7366 15.9889 17.648C15.4631 17.5787 14.9862 17.3034 14.6633 16.8826C14.25 16.344 14.25 15.396 14.25 13.5C14.25 11.604 14.25 10.656 14.6633 10.1174C14.9862 9.69659 15.4631 9.42128 15.9889 9.35205C16.662 9.26343 17.483 9.73743 19.125 10.6854Z" fill="currentColor"/></svg>',
      album: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke-width="1.5" class="solar solar-vinyl-record-bold"><path d="M4.92893 19.0711C8.83418 22.9763 15.1658 22.9763 19.0711 19.0711C22.9763 15.1658 22.9763 8.83418 19.0711 4.92893C15.1658 1.02369 8.83418 1.02369 4.92893 4.92893C1.02369 8.83418 1.02369 15.1658 4.92893 19.0711ZM17.1265 6.87348C16.8336 6.58058 16.3588 6.58058 16.0659 6.87348C15.773 7.16637 15.773 7.64124 16.0659 7.93414C18.3114 10.1797 18.3114 13.8203 16.0659 16.0659C15.773 16.3588 15.773 16.8336 16.0659 17.1265C16.3588 17.4194 16.8336 17.4194 17.1265 17.1265C19.9578 14.2952 19.9578 9.70478 17.1265 6.87348ZM9.34835 9.34835C10.8128 7.88388 13.1872 7.88388 14.6517 9.34835C16.1161 10.8128 16.1161 13.1872 14.6517 14.6517C13.1872 16.1161 10.8128 16.1161 9.34835 14.6517C7.88388 13.1872 7.88388 10.8128 9.34835 9.34835ZM10.409 10.409C11.2877 9.53033 12.7123 9.53033 13.591 10.409C14.4697 11.2877 14.4697 12.7123 13.591 13.591C12.7123 14.4697 11.2877 14.4697 10.409 13.591C9.53033 12.7123 9.53033 11.2877 10.409 10.409ZM7.93414 7.93414C8.22703 7.64124 8.22703 7.16637 7.93414 6.87348C7.64124 6.58058 7.16637 6.58058 6.87348 6.87348C4.04217 9.70478 4.04217 14.2952 6.87348 17.1265C7.16637 17.4194 7.64124 17.4194 7.93414 17.1265C8.22703 16.8336 8.22703 16.3588 7.93414 16.0659C5.68862 13.8203 5.68862 10.1797 7.93414 7.93414Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor"/></svg>',
      folder: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke-width="1.5" class="solar solar-folder-bold"><path d="M2.06935 5.25839C2 5.62595 2 6.06722 2 6.94975V14C2 17.7712 2 19.6569 3.17157 20.8284C4.34315 22 6.22876 22 10 22H14C17.7712 22 19.6569 22 20.8284 20.8284C22 19.6569 22 17.7712 22 14V11.7979C22 9.16554 22 7.84935 21.2305 6.99383C21.1598 6.91514 21.0849 6.84024 21.0062 6.76946C20.1506 6 18.8345 6 16.2021 6H15.8284C14.6747 6 14.0979 6 13.5604 5.84678C13.2651 5.7626 12.9804 5.64471 12.7121 5.49543C12.2237 5.22367 11.8158 4.81578 11 4L10.4497 3.44975C10.1763 3.17633 10.0396 3.03961 9.89594 2.92051C9.27652 2.40704 8.51665 2.09229 7.71557 2.01738C7.52976 2 7.33642 2 6.94975 2C6.06722 2 5.62595 2 5.25839 2.06935C3.64031 2.37464 2.37464 3.64031 2.06935 5.25839ZM12.25 10C12.25 9.58579 12.5858 9.25 13 9.25H18C18.4142 9.25 18.75 9.58579 18.75 10C18.75 10.4142 18.4142 10.75 18 10.75H13C12.5858 10.75 12.25 10.4142 12.25 10Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor"/></svg>',
      artist: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" class="solar solar-user-bold"><circle cx="12" cy="7" r="4.5" fill="currentColor"/><path d="M12 13.5C7.58172 13.5 4 15.7386 4 18.5C4 20.1569 5.79086 21.5 8 21.5H16C18.2091 21.5 20 20.1569 20 18.5C20 15.7386 16.4183 13.5 12 13.5Z" fill="currentColor"/></svg>'
    };
    return icons[kind];
  }
  window.getMobileLibTypeIconSvg = getMobileLibTypeIconSvg;

  function createMobileLibTitleIcon(type) {
    const kind = (type === 'playlist' || type === 'album' || type === 'folder' || type === 'artist') ? type : 'track';
    const ico = document.createElement('span');
    ico.className = `mobile-lib-title-ico mobile-lib-title-ico--${kind}`;
    ico.setAttribute('aria-hidden', 'true');
    ico.innerHTML = getMobileLibTypeIconSvg(kind);
    return ico;
  }
  window.createMobileLibTitleIcon = createMobileLibTitleIcon;

  function createMobileLibTypeBadge(type) {
    const kind = (type === 'playlist' || type === 'album' || type === 'folder' || type === 'artist') ? type : 'track';
    const badge = document.createElement('span');
    badge.className = `mobile-lib-type-badge mobile-lib-type-badge--${kind}`;
    badge.setAttribute('aria-hidden', 'true');
    badge.style.display = 'none';
    queueMicrotask(() => {
      const card = badge.closest('.mobile-lib-card');
      badge.remove();
      if (!card || card.querySelector('.mobile-lib-title-row')) return;
      const titleEl = card.querySelector('.mobile-lib-card-title');
      if (titleEl && titleEl.parentNode) {
        const titleRow = document.createElement('div');
        titleRow.className = 'mobile-lib-title-row';
        titleEl.parentNode.insertBefore(titleRow, titleEl);
        titleRow.append(createMobileLibTitleIcon(kind), titleEl);
      }
    });
    return badge;
  }
  window.createMobileLibTypeBadge = createMobileLibTypeBadge;

  function renderMobileLibraryItems() {
    const listEl = document.getElementById('mobile-lib-list');
    if (!listEl) return;
    listEl.innerHTML = '';

    const searchInput = document.getElementById('mobile-lib-search-input');
    const query = (searchInput && searchInput.value ? searchInput.value.toLowerCase().trim() : '');

    const pinSvg = '<svg class="mobile-lib-card-pin" viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><path fill="currentColor" d="M19.1835 7.80516L16.2188 4.83755C14.1921 2.8089 13.1788 1.79457 12.0904 2.03468C11.0021 2.2748 10.5086 3.62155 9.5217 6.31506L8.85373 8.1381C8.59063 8.85617 8.45908 9.2152 8.22239 9.49292C8.11619 9.61754 7.99536 9.72887 7.86251 9.82451C7.56644 10.0377 7.19811 10.1392 6.46145 10.3423C4.80107 10.8 3.97088 11.0289 3.65804 11.5721C3.5228 11.8069 3.45242 12.0735 3.45413 12.3446C3.45809 12.9715 4.06698 13.581 5.28476 14.8L6.69935 16.2163L2.22345 20.6964C1.92552 20.9946 1.92552 21.4782 2.22345 21.7764C2.52138 22.0746 3.00443 22.0746 3.30236 21.7764L7.77841 17.2961L9.24441 18.7635C10.4699 19.9902 11.0827 20.6036 11.7134 20.6045C11.9792 20.6049 12.2404 20.5358 12.4713 20.4041C13.0192 20.0914 13.2493 19.2551 13.7095 17.5825C13.9119 16.8472 14.013 16.4795 14.2254 16.1835C14.3184 16.054 14.4262 15.9358 14.5468 15.8314C14.8221 15.593 15.1788 15.459 15.8922 15.191L17.7362 14.4981C20.4 13.4973 21.7319 12.9969 21.9667 11.9115C22.2014 10.826 21.1954 9.81905 19.1835 7.80516Z"/></svg>';

    const favs = (window.state && Array.isArray(window.state.favorites)) ? window.state.favorites : getFavoritesSafe();
    const favCount = favs.length;
    if (!query || 'liked songs'.includes(query) || 'favorites'.includes(query)) {
      const card1 = document.createElement('div');
      card1.className = 'mobile-lib-card' + (window.state && window.state.currentView === 'favorites' ? ' active' : '');
      card1.id = 'card-liked-songs';
      card1.dataset.cardId = 'pinned_liked_songs';
      card1.innerHTML = `
        <div class="mobile-lib-card-art liked-cover-art"></div>
        <div class="mobile-lib-card-meta">
          <div class="mobile-lib-title-row">
            <span class="mobile-lib-title-ico mobile-lib-title-ico--track" aria-hidden="true">${getMobileLibTypeIconSvg('track')}</span>
            <span class="mobile-lib-card-title">Liked Songs</span>
          </div>
          <span class="mobile-lib-card-sub">${pinSvg}<span>${favCount} ${favCount === 1 ? 'song' : 'songs'}</span></span>
        </div>
      `;
      card1.addEventListener('click', () => {
        if (isLibDragging) return;
        if (typeof window.switchView === 'function') window.switchView('favorites');
      });
      listEl.appendChild(card1);
    }

    const localTracks = getLocalTracksSafe();
    const localCount = Array.isArray(localTracks) ? localTracks.length : (localTracks.length || 0);
    if (!query || 'local files'.includes(query) || 'my files'.includes(query)) {
      const card2 = document.createElement('div');
      card2.className = 'mobile-lib-card' + (window.state && window.state.currentView === 'local' ? ' active' : '');
      card2.id = 'card-local-files';
      card2.dataset.cardId = 'pinned_local_files';
      card2.innerHTML = `
        <div class="mobile-lib-card-art local-cover-art"></div>
        <div class="mobile-lib-card-meta">
          <div class="mobile-lib-title-row">
            <span class="mobile-lib-title-ico mobile-lib-title-ico--track" aria-hidden="true">${getMobileLibTypeIconSvg('track')}</span>
            <span class="mobile-lib-card-title">Local Files</span>
          </div>
          <span class="mobile-lib-card-sub">${pinSvg}<span>${localCount} ${localCount === 1 ? 'track' : 'tracks'}</span></span>
        </div>
      `;
      card2.addEventListener('click', () => {
        if (isLibDragging) return;
        if (typeof window.switchView === 'function') window.switchView('local');
      });
      listEl.appendChild(card2);
    }

    const customItems = [];

    let playlists = [];
    if (window.state && Array.isArray(window.state.playlists) && window.state.playlists.length > 0) {
      playlists = [...window.state.playlists];
    } else {
      playlists = Array.from(getPlaylistsSafe());
    }

    const solarMusicSvg = '<svg width="48" height="48" viewBox="0 0 24 24" fill="currentColor"><path fill="currentColor" d="M13.75 2C13.75 1.58579 13.4142 1.25 13 1.25C12.5858 1.25 12.25 1.58579 12.25 2V14.5359C11.4003 13.7384 10.2572 13.25 9 13.25C6.37665 13.25 4.25 15.3766 4.25 18C4.25 20.6234 6.37665 22.75 9 22.75C11.6234 22.75 13.75 20.6234 13.75 18V6.243C14.9875 7.77225 16.8795 8.75 19 8.75C19.4142 8.75 19.75 8.41421 19.75 8C19.75 7.58579 19.4142 7.25 19 7.25C16.1005 7.25 13.75 4.8995 13.75 2Z"/></svg>';
    const solarAlbumSvg = '<svg width="48" height="48" viewBox="0 0 24 24" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M4.92893 19.0711C8.83418 22.9763 15.1658 22.9763 19.0711 19.0711C22.9763 15.1658 22.9763 8.83418 19.0711 4.92893C15.1658 1.02369 8.83418 1.02369 4.92893 4.92893C1.02369 8.83418 1.02369 15.1658 4.92893 19.0711ZM12 9C10.3431 9 9 10.3431 9 12C9 13.6569 10.3431 15 12 15C13.6569 15 15 13.6569 15 12C15 10.3431 13.6569 9 12 9Z" clip-rule="evenodd"/></svg>';
    const solarFolderSvg = '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path fill="currentColor" d="M2.06935 5.00839C2 5.37595 2 5.81722 2 6.69975V13.75C2 17.5212 2 19.4069 3.17157 20.5784C4.34315 21.75 6.22876 21.75 10 21.75H14C17.7712 21.75 19.6569 21.75 20.8284 20.5784C22 19.4069 22 17.5212 22 13.75V11.5479C22 8.91554 22 7.59935 21.2305 6.74383C21.1598 6.66514 21.0849 6.59024 21.0062 6.51946C20.1506 5.75 18.8345 5.75 16.2021 5.75H15.8284C14.6747 5.75 14.0979 5.75 13.5604 5.59678C13.2651 5.5126 12.9804 5.39471 12.7121 5.24543C12.2237 4.97367 11.8158 4.56578 11 3.75L10.4497 3.19975C10.1763 2.92633 10.0396 2.78961 9.89594 2.67051C9.27652 2.15704 8.51665 1.84229 7.71557 1.76738C7.52976 1.75 7.33642 1.75 6.94975 1.75C6.06722 1.75 5.62595 1.75 5.25839 1.81935C3.64031 2.12464 2.37464 3.39031 2.06935 5.00839ZM12 11C12.4142 11 12.75 11.3358 12.75 11.75V13H14C14.4142 13 14.75 13.3358 14.75 13.75C14.75 14.1642 14.4142 14.5 14 14.5H12.75V15.75C12.75 16.1642 12.4142 16.5 12 16.5C11.5858 16.5 11.25 16.1642 11.25 15.75V14.5H10C9.58579 14.5 9.25 14.1642 9.25 13.75C9.25 13.3358 9.58579 13 10 13H11.25V11.75C11.25 11.3358 11.5858 11 12 11Z" clip-rule="evenodd"/></svg>';
    const solarChevronSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path fill="currentColor" d="M8.51192 4.43057C8.82641 4.161 9.29989 4.19743 9.56946 4.51192L15.5695 11.5119C15.8102 11.7928 15.8102 12.2072 15.5695 12.4881L9.56946 19.4881C9.29989 19.8026 8.82641 19.839 8.51192 19.5695C8.19743 19.2999 8.161 18.8264 8.43057 18.5119L14.0122 12L8.43057 5.48811C8.161 5.17361 8.19743 4.70014 8.51192 4.43057Z"/></svg>';
    const moreDotsSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>';

    const buildMobilePlaylistCard = (pl, allowDrag) => {
      const count = pl.tracks ? pl.tracks.length : 0;
      const isPinned = typeof window.isPlaylistPinned === 'function' ? window.isPlaylistPinned(pl.id) : false;
      const card = document.createElement('div');
      card.className = 'mobile-lib-card';
      card.dataset.cardId = `playlist_${pl.id}`;

      const artBox = document.createElement('div');
      artBox.className = 'mobile-lib-card-art';
      if (typeof window.renderPlaylistCover === 'function') {
        window.renderPlaylistCover(artBox, pl, 120);
      } else {
        artBox.classList.add('playlist-cover-art', 'cover-empty');
        artBox.innerHTML = solarMusicSvg;
      }

      const metaRow = document.createElement('div');
      metaRow.className = 'mobile-lib-card-meta-row';

      const metaBox = document.createElement('div');
      metaBox.className = 'mobile-lib-card-meta';
      metaBox.innerHTML = `
        <div class="mobile-lib-title-row">
          <span class="mobile-lib-title-ico mobile-lib-title-ico--playlist" aria-hidden="true">${getMobileLibTypeIconSvg('playlist')}</span>
          <span class="mobile-lib-card-title">${escapeHtml(pl.name || 'Untitled Playlist')}</span>
        </div>
        <span class="mobile-lib-card-sub">${isPinned ? pinSvg : ''}<span>${count} ${count === 1 ? 'track' : 'tracks'}</span></span>
      `;

      const moreBtn = document.createElement('button');
      moreBtn.type = 'button';
      moreBtn.className = 'mobile-lib-card-more';
      moreBtn.setAttribute('aria-label', 'Playlist options');
      moreBtn.innerHTML = moreDotsSvg;
      moreBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (typeof window.installPlaylistFolderContextMenuHook === 'function') {
          window.installPlaylistFolderContextMenuHook();
        }
        if (typeof window.openPlaylistInAppMenu === 'function') {
          window.openPlaylistInAppMenu(e, pl.id);
        }
      });

      metaRow.append(metaBox, moreBtn);
      card.append(artBox, metaRow);

      card.addEventListener('click', () => {
        if (isLibDragging || Date.now() < libSuppressClickUntil) return;
        if (typeof window.openPlaylistDetail === 'function') {
          window.openPlaylistDetail(pl.id);
        } else if (typeof window.switchView === 'function') {
          if (window.state) window.state.currentPlaylistId = pl.id;
          window.switchView('playlist-detail');
        }
      });

      card.addEventListener('contextmenu', (e) => {
        if (isLibDragging || libLongPressTimer || Date.now() < libSuppressClickUntil) {
          e.preventDefault();
          return;
        }
        if (typeof window.installPlaylistFolderContextMenuHook === 'function') {
          window.installPlaylistFolderContextMenuHook();
        }
        if (typeof window.openPlaylistInAppMenu === 'function') {
          window.openPlaylistInAppMenu(e, pl.id);
        }
      });

      if (allowDrag) attachCardDragEvents(card, `playlist_${pl.id}`);
      return card;
    };

    const buildMobileFolderCard = (folder, folderPlaylists) => {
      const group = document.createElement('div');
      group.className = 'pl-folder-group mobile-lib-folder' + (folder.collapsed && !query ? ' is-collapsed' : '');
      group.dataset.folderId = folder.id;
      group.dataset.cardId = `folder_${folder.id}`;

      const header = document.createElement('div');
      header.className = 'pl-folder-header';

      const iconBox = document.createElement('div');
      iconBox.className = 'pl-folder-icon-box' + (folder.cover ? ' has-cover' : '');
      if (folder.cover) {
        iconBox.innerHTML = `${solarFolderSvg}<img class="pl-folder-cover-img" src="${escapeHtml(folder.cover)}" alt="" loading="lazy" decoding="async" onerror="this.parentNode&&this.parentNode.classList.remove('has-cover');this.remove();">`;
      } else {
        iconBox.innerHTML = solarFolderSvg;
      }

      const info = document.createElement('div');
      info.className = 'pl-folder-info';
      info.innerHTML = `
        <div class="pl-folder-title-row">
          <span class="pl-folder-title-ico" aria-hidden="true">${getMobileLibTypeIconSvg('folder')}</span>
          <span class="pl-folder-name">${escapeHtml(folder.name || 'New Folder')}</span>
        </div>
        <span class="pl-folder-count">${folderPlaylists.length} ${folderPlaylists.length === 1 ? 'playlist' : 'playlists'}</span>
      `;

      const moreBtn = document.createElement('button');
      moreBtn.type = 'button';
      moreBtn.className = 'pl-folder-more-btn';
      moreBtn.setAttribute('aria-label', 'Folder options');
      moreBtn.innerHTML = moreDotsSvg;
      moreBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (typeof window.openFolderInAppMenu === 'function') {
          window.openFolderInAppMenu(e, folder.id, header);
        }
      });

      const chev = document.createElement('span');
      chev.className = 'pl-folder-chevron';
      chev.innerHTML = solarChevronSvg;

      header.append(iconBox, info, moreBtn, chev);
      header.addEventListener('click', () => {
        if (isLibDragging || Date.now() < libSuppressClickUntil) return;
        if (typeof window.togglePlaylistFolderCollapsed === 'function') {
          window.togglePlaylistFolderCollapsed(folder.id);
        } else {
          group.classList.toggle('is-collapsed');
        }
      });

      const collapseWrap = document.createElement('div');
      collapseWrap.className = 'pl-folder-collapse-wrap';
      const children = document.createElement('div');
      children.className = 'pl-folder-children';

      const visibleFolderPls = query && !String(folder.name || '').toLowerCase().includes(query)
        ? folderPlaylists.filter(pl => String(pl.name || '').toLowerCase().includes(query))
        : folderPlaylists;

      if (visibleFolderPls.length === 0) {
        const emptyHint = document.createElement('div');
        emptyHint.className = 'pl-folder-empty';
        emptyHint.textContent = typeof window.t === 'function' ? window.t('Empty folder') : 'Empty folder';
        children.appendChild(emptyHint);
      } else {
        const folderGrid = document.createElement('div');
        folderGrid.className = 'mobile-lib-folder-grid';
        visibleFolderPls.forEach(pl => {
          folderGrid.appendChild(buildMobilePlaylistCard(pl, false));
        });
        children.appendChild(folderGrid);
      }

      collapseWrap.appendChild(children);
      group.append(header, collapseWrap);
      attachCardDragEvents(group, `folder_${folder.id}`);
      return group;
    };

    const folders = typeof window.getPlaylistFolders === 'function' ? window.getPlaylistFolders() : [];
    const plById = new Map(playlists.map(p => [String(p.id), p]));
    const folderedIds = new Set();

    folders.forEach(folder => {
      const folderPlaylists = (folder.playlistIds || []).map(id => plById.get(String(id))).filter(Boolean);
      folderPlaylists.forEach(pl => folderedIds.add(String(pl.id)));

      if (query) {
        const folderMatches = String(folder.name || '').toLowerCase().includes(query);
        const matchingPls = folderPlaylists.filter(pl => String(pl.name || '').toLowerCase().includes(query));
        if (!folderMatches && matchingPls.length === 0) return;
      }

      customItems.push({
        id: `folder_${folder.id}`,
        type: 'folder',
        title: folder.name || 'New Folder',
        sub: `${folderPlaylists.length} ${folderPlaylists.length === 1 ? 'playlist' : 'playlists'}`,
        isPinned: true,
        raw: folder,
        folderPlaylists: folderPlaylists,
        time: folder.createdAt || folder.updatedAt || 0
      });
    });

    playlists.forEach(pl => {
      if (folderedIds.has(String(pl.id))) return;
      if (query && !String(pl.name || '').toLowerCase().includes(query)) return;
      const count = pl.tracks ? pl.tracks.length : 0;
      const isPinned = typeof window.isPlaylistPinned === 'function' ? window.isPlaylistPinned(pl.id) : false;
      customItems.push({
        id: `playlist_${pl.id}`,
        type: 'playlist',
        title: pl.name || 'Untitled Playlist',
        sub: `${count} ${count === 1 ? 'track' : 'tracks'}`,
        isPinned: isPinned,
        raw: pl,
        time: pl.createdAt || pl.addedAt || pl.updatedAt || 0
      });
    });

    const pinnedTracks = typeof window.getSidebarPinnedTracks === 'function' ? window.getSidebarPinnedTracks() : [];
    pinnedTracks.forEach(tr => {
      if (query && !String(tr.title || '').toLowerCase().includes(query) && !String(tr.artist || '').toLowerCase().includes(query)) return;
      customItems.push({
        id: `track_${tr.id || tr.canonicalId || tr.title}`,
        type: 'track',
        title: tr.title || 'Untitled track',
        sub: tr.artist || 'Unknown artist',
        isPinned: true,
        raw: tr,
        time: tr.addedAt || 0
      });
    });

    const libTracks = typeof window.getSidebarLibraryTracks === 'function' ? window.getSidebarLibraryTracks().filter(tr => {
      const cid = typeof window.getTrackCanonicalId === 'function' ? window.getTrackCanonicalId(tr) : tr.id;
      return !pinnedTracks.some(p => (cid && (typeof window.getTrackCanonicalId === 'function' ? window.getTrackCanonicalId(p) : p.id) === cid) || (typeof window.isSameTrack === 'function' && window.isSameTrack(p, tr)));
    }) : [];
    libTracks.forEach(tr => {
      if (query && !String(tr.title || '').toLowerCase().includes(query) && !String(tr.artist || '').toLowerCase().includes(query)) return;
      customItems.push({
        id: `track_${tr.id || tr.canonicalId || tr.title}`,
        type: 'track',
        title: tr.title || 'Untitled track',
        sub: tr.artist || 'Unknown artist',
        isPinned: false,
        raw: tr,
        time: tr.addedAt || 0
      });
    });

    const savedAlbums = typeof window.getSavedAlbums === 'function' ? window.getSavedAlbums() : ((window.state && window.state.savedAlbums) || []);
    savedAlbums.forEach(alb => {
      if (query && !String(alb.title || '').toLowerCase().includes(query) && !(alb.artist && String(alb.artist).toLowerCase().includes(query))) return;
      customItems.push({
        id: `album_${alb.id || alb.title}`,
        type: 'album',
        title: alb.title || 'Untitled album',
        sub: alb.artist || 'Album',
        isPinned: false,
        raw: alb,
        time: alb.addedAt || alb.createdAt || 0
      });
    });

    if (currentLibSort === 'Alphabetical') {
      customItems.sort((a, b) => a.title.localeCompare(b.title));
    } else if (currentLibSort === 'Recently Added') {
      customItems.sort((a, b) => (b.time || 0) - (a.time || 0));
    } else {

      let savedOrder = [];
      try {
        const raw = localStorage.getItem('riff_mobile_library_order');
        if (raw) savedOrder = JSON.parse(raw);
      } catch (_) {}

      if (Array.isArray(savedOrder) && savedOrder.length > 0) {
        customItems.sort((a, b) => {
          const idxA = savedOrder.indexOf(a.id);
          const idxB = savedOrder.indexOf(b.id);
          if (idxA !== -1 && idxB !== -1) return idxA - idxB;
          if (idxA !== -1) return -1;
          if (idxB !== -1) return 1;
          if (a.isPinned !== b.isPinned) return b.isPinned ? 1 : -1;
          return 0;
        });
      } else {
        customItems.sort((a, b) => (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0));
      }
    }

    customItems.forEach(item => {
      if (item.type === 'folder') {
        listEl.appendChild(buildMobileFolderCard(item.raw, item.folderPlaylists || []));
        return;
      }
      if (item.type === 'playlist') {
        listEl.appendChild(buildMobilePlaylistCard(item.raw, true));
        return;
      }

      const card = document.createElement('div');
      card.className = 'mobile-lib-card';
      card.dataset.cardId = item.id;

      let thumb = '';
      if (item.type === 'track') {
        const tr = item.raw;
        thumb = typeof window.getTrackThumbUrl === 'function' ? window.getTrackThumbUrl(tr) : (tr.thumbnail || tr.cover || '');
      } else if (item.type === 'album') {
        const alb = item.raw;
        thumb = alb.cover || alb.thumbnail || '';
      } else if (item.type === 'artist') {
        const artistObj = item.raw || {};
        thumb = artistObj.cover || artistObj.thumbnail || artistObj.avatar || artistObj.image || '';
      }

      const badgeType = item.type === 'album' ? 'album' : (item.type === 'artist' ? 'artist' : 'track');
      const artBox = document.createElement('div');
      artBox.className = 'mobile-lib-card-art';
      const fallbackSvg = item.type === 'album' ? solarAlbumSvg : solarMusicSvg;
      if (thumb) {
        const img = document.createElement('img');
        img.decoding = 'async';
        img.loading = 'eager';
        img.src = thumb;
        img.alt = '';
        img.onerror = () => {
          artBox.classList.add('cover-empty');
          artBox.innerHTML = fallbackSvg;
          artBox.appendChild(createMobileLibTypeBadge(badgeType));
        };
        artBox.appendChild(img);
      } else {
        artBox.classList.add('cover-empty');
        artBox.innerHTML = fallbackSvg;
      }
      artBox.appendChild(createMobileLibTypeBadge(badgeType));

      const metaBox = document.createElement('div');
      metaBox.className = 'mobile-lib-card-meta';
      metaBox.innerHTML = `
        <span class="mobile-lib-card-title">${escapeHtml(item.title)}</span>
        <span class="mobile-lib-card-sub">${item.isPinned ? pinSvg : ''}<span>${escapeHtml(item.sub)}</span></span>
      `;

      if (item.type === 'track') {
        const metaRow = document.createElement('div');
        metaRow.className = 'mobile-lib-card-meta-row';
        const moreBtn = document.createElement('button');
        moreBtn.type = 'button';
        moreBtn.className = 'mobile-lib-card-more';
        moreBtn.setAttribute('aria-label', 'Track options');
        moreBtn.innerHTML = moreDotsSvg;
        moreBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (typeof window.openTrackContextMenu === 'function') {
            window.openTrackContextMenu(e, item.raw, { row: card, index: 0 });
          }
        });
        metaRow.append(metaBox, moreBtn);
        card.append(artBox, metaRow);
      } else {
        card.append(artBox, metaBox);
      }

      card.addEventListener('click', () => {
        if (isLibDragging || Date.now() < libSuppressClickUntil) return;
        if (item.type === 'track') {
          if (typeof window.playTrack === 'function') {
            window.playTrack(item.raw, [item.raw], 0, 'mobile-library');
          }
        } else if (item.type === 'album') {
          if (typeof window.openAlbum === 'function') window.openAlbum(item.raw);
          else if (typeof window.openAlbumDetail === 'function') window.openAlbumDetail(item.raw);
        }
      });

      attachCardDragEvents(card, item.id);
      listEl.appendChild(card);
    });
  }
  window.renderMobileLibraryItems = renderMobileLibraryItems;

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function initMiniPlaybar() {
    const playbar = document.getElementById('playbar');
    if (!playbar) return;

    const audio = document.getElementById('native-audio');
    const titleEl = document.getElementById('playbar-title');
    let rafId = null;
    let lastTickMs = 0;
    let lastHasTrack = null;
    let lastIsMobVis = null;

    let cachedProgressFill = playbar.querySelector(':scope > .mobile-playbar-progress-fill');
    if (!cachedProgressFill) {
      cachedProgressFill = document.createElement('div');
      cachedProgressFill.className = 'mobile-playbar-progress-fill';
      cachedProgressFill.setAttribute('aria-hidden', 'true');
      playbar.insertBefore(cachedProgressFill, playbar.firstChild);
    }

    let cachedBufferedFill = playbar.querySelector(':scope > .mobile-playbar-buffered-fill');
    if (!cachedBufferedFill) {
      cachedBufferedFill = document.createElement('div');
      cachedBufferedFill.className = 'mobile-playbar-buffered-fill progress-buffered';
      cachedBufferedFill.setAttribute('aria-hidden', 'true');
      playbar.insertBefore(cachedBufferedFill, cachedProgressFill);
    } else if (cachedBufferedFill.nextSibling !== cachedProgressFill) {
      playbar.insertBefore(cachedBufferedFill, cachedProgressFill);
    }

    const hideDesktopSettings = () => {
      const desktopIds = [
        '#btn-hide-titlebar', '#btn-classic-sidebar', '#btn-tray-on-close',
        '#btn-multi-instance', '#btn-global-shortcuts', '#btn-open-shortcuts',
        '#btn-home-next-to-search', '#btn-no-hand-cursor', '#btn-compact-engine-btns',
        '#btn-hide-engine-btns', '[data-adv="connected_audio"]'
      ];
      desktopIds.forEach(sel => {
        document.querySelectorAll(sel).forEach(el => {
          const item = el.closest('.setting-item');
          if (item) item.style.setProperty('display', 'none', 'important');
        });
      });
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', hideDesktopSettings, { once: true });
    } else {
      hideDesktopSettings();
    }

    const tvk = document.getElementById('tv-karaoke');
    const railDrawer = document.getElementById('rail-drawer');
    if (tvk) {
      const syncTvkState = () => {
        if (tvk.classList.contains('closing')) return;
        const isTvkOpen = !tvk.classList.contains('hidden');
        if (railDrawer) railDrawer.classList.toggle('in-tvk', isTvkOpen);
        const queuePanel = document.getElementById('np-queue-panel') || document.getElementById('queue-panel');
        if (queuePanel) queuePanel.classList.toggle('in-tvk', isTvkOpen);
        if (typeof syncMobileTopScrimState === 'function') syncMobileTopScrimState();
      };
      new MutationObserver(syncTvkState).observe(tvk, { attributes: true, attributeFilter: ['class'] });
      syncTvkState();
    }

    const tvkHead = document.getElementById('tvk-track-head');
    const tvCover = document.getElementById('tv-cover');
    if (tvkHead && tvCover) {
      const syncCoverState = () => {
        const src = tvCover.getAttribute('src');
        const missing = !src || src.trim() === '' || tvCover.classList.contains('img-broken') || tvCover.classList.contains('tv-cover-missing');
        tvkHead.classList.toggle('tvk-no-cover', missing);
        const fb = document.getElementById('tv-cover-fallback');
        if (missing) {
          tvCover.style.setProperty('display', 'none', 'important');
          if (fb) fb.style.removeProperty('display');
        } else {
          tvCover.style.removeProperty('display');
          if (fb) fb.style.removeProperty('display');
        }
      };
      new MutationObserver(syncCoverState).observe(tvCover, { attributes: true, attributeFilter: ['src', 'class'] });
      tvCover.addEventListener('error', () => {
        tvCover.classList.add('tv-cover-missing');
        tvCover.removeAttribute('src');
        syncCoverState();
      });
      syncCoverState();
    }

    const observeSearchBoxes = () => {
      const searchBoxes = document.querySelectorAll('.view-search-box');
      searchBoxes.forEach(sb => {
        if (sb.id === 'artist-search-box' || sb.dataset.managed === '1') return;
        const syncSearch = () => {
          const isOpen = sb.classList.contains('open');
          const toolbar = sb.closest('.playlist-table-toolbar, .favorites-actions-toolbar');
          const actions = sb.closest('.playlist-actions');
          if (toolbar) toolbar.classList.toggle('mobile-search-open', isOpen);
          if (actions) actions.classList.toggle('mobile-search-open', isOpen);
        };
        new MutationObserver(syncSearch).observe(sb, { attributes: true, attributeFilter: ['class'] });
        syncSearch();
      });
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', observeSearchBoxes, { once: true });
    } else {
      observeSearchBoxes();
    }

    const updatePlaybarVisibility = () => {
      if (!playbar) return;
      const cur = window.state && window.state.currentTrack;
      const titleText = titleEl ? (titleEl.textContent || '').trim() : '';
      const isPlaceholderTitle = !titleText ||
        titleText === 'No track playing' ||
        titleText === 'No Track' ||
        titleText === 'No track' ||
        titleText === 'Track title';
      const hasTrack = Boolean((cur && (cur.id || cur.title)) || (!isPlaceholderTitle && titleText.length > 0));
      const mob = isMobile();
      if (hasTrack === lastHasTrack && mob === lastIsMobVis) return;
      lastHasTrack = hasTrack;
      lastIsMobVis = mob;
      if (hasTrack) {
        document.body.classList.add('has-track');
        document.body.classList.remove('no-track');
        playbar.classList.remove('hidden', 'is-empty');
        playbar.removeAttribute('data-empty');
      } else {
        document.body.classList.remove('has-track');
        document.body.classList.add('no-track');
        playbar.classList.toggle('hidden', !mob);
        playbar.classList.add('is-empty');
        playbar.setAttribute('data-empty', 'true');
        if (typeof window.resetMobileBarsExpanded === 'function') {
          window.resetMobileBarsExpanded();
        }
      }
    };
    window.updateMiniPlaybarVisibility = updatePlaybarVisibility;

    let lastPlaybarRatio = -1;
    let lastPlaybarBufferedRatio = -1;
    let miniResetTimer = 0;

    const isProgressReduced = () => (
      document.body.classList.contains('perf') ||
      document.body.classList.contains('disable-animations') ||
      document.body.classList.contains('force-reduced-motion') ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    );

    const clearMiniReset = () => {
      if (miniResetTimer) {
        clearTimeout(miniResetTimer);
        miniResetTimer = 0;
      }
      if (cachedProgressFill) cachedProgressFill.classList.remove('is-resetting-progress');
    };

    const applyMiniFillRatio = (rawRatio) => {
      if (!cachedProgressFill || !cachedProgressFill.isConnected) {
        cachedProgressFill = playbar ? playbar.querySelector(':scope > .mobile-playbar-progress-fill') : null;
      }
      if (!cachedProgressFill) return;
      const ratio = Math.max(0, Math.min(1, Number.isFinite(rawRatio) ? rawRatio : 0));
      const isScrubbing = Boolean((typeof window.isDraggingScrubber !== 'undefined' && window.isDraggingScrubber) || (window.state && window.state.scrubberDragTargetTime !== undefined));
      if (isScrubbing || isProgressReduced()) {
        clearMiniReset();
      } else if (lastPlaybarRatio >= 0 && (ratio - lastPlaybarRatio < -0.025 || (lastPlaybarRatio > 0.01 && ratio === 0))) {
        cachedProgressFill.classList.add('is-resetting-progress');
        if (miniResetTimer) clearTimeout(miniResetTimer);
        miniResetTimer = setTimeout(() => {
          miniResetTimer = 0;
          if (cachedProgressFill) cachedProgressFill.classList.remove('is-resetting-progress');
        }, 280);
      }
      if (lastPlaybarRatio >= 0 && Math.abs(ratio - lastPlaybarRatio) < 0.0015 && ratio !== 0) return;
      lastPlaybarRatio = ratio;
      cachedProgressFill.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };
    window.setSmoothPlaybarFillRatio = applyMiniFillRatio;

    const updatePlaybarProgress = () => {
      if (!playbar || !cachedProgressFill || !cachedProgressFill.isConnected) return;
      let ratio = 0;
      if (audio && audio.duration && isFinite(audio.duration) && audio.duration > 0) {
        ratio = audio.currentTime / audio.duration;
      } else if (window.state && window.state.duration > 0) {
        ratio = (window.state.currentTime || 0) / window.state.duration;
      }
      applyMiniFillRatio(ratio);
    };

    const updatePlaybarBuffered = (forceImmediate = false) => {
      if (!playbar || !cachedBufferedFill || !cachedBufferedFill.isConnected) return;
      const ratio = typeof window.computeAudioBufferedRatio === 'function'
        ? window.computeAudioBufferedRatio(audio)
        : (Number.isFinite(window.__riffBufferedRatio) ? window.__riffBufferedRatio : 0);
      const clamped = Math.max(0, Math.min(1, ratio || 0));
      if (!forceImmediate && Math.abs(clamped - lastPlaybarBufferedRatio) < 0.002) return;
      lastPlaybarBufferedRatio = clamped;
      if (forceImmediate || clamped === 0) {
        cachedBufferedFill.style.transition = 'none';
        cachedBufferedFill.style.transform = `scaleX(${clamped.toFixed(4)})`;
      } else {
        if (cachedBufferedFill.style.transition === 'none') {
          cachedBufferedFill.style.transition = '';
        }
        cachedBufferedFill.style.transform = `scaleX(${clamped.toFixed(4)})`;
      }
    };
    window.syncMobilePlaybarBuffered = updatePlaybarBuffered;

    const startProgressLoop = () => {
      updatePlaybarProgress();
      updatePlaybarBuffered();
      updatePlaybarVisibility();
    };

    const stopProgressLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      updatePlaybarProgress();
      updatePlaybarBuffered();
      updatePlaybarVisibility();
    };

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else {
        startProgressLoop();
      }
    });

    if (audio && !audio._mobileProgressBound) {
      audio._mobileProgressBound = true;
      audio.addEventListener('play', startProgressLoop, { passive: true });
      audio.addEventListener('playing', startProgressLoop, { passive: true });
      audio.addEventListener('pause', stopProgressLoop, { passive: true });
      audio.addEventListener('ended', stopProgressLoop, { passive: true });
      audio.addEventListener('timeupdate', () => {
        updatePlaybarProgress();
        updatePlaybarBuffered();
      }, { passive: true });
      audio.addEventListener('progress', () => updatePlaybarBuffered(), { passive: true });
      audio.addEventListener('canplay', () => updatePlaybarBuffered(), { passive: true });
      ['seeking', 'seeked', 'loadedmetadata', 'durationchange', 'emptied', 'loadstart'].forEach(ev => {
        audio.addEventListener(ev, () => {
          updatePlaybarProgress();
          updatePlaybarBuffered(ev === 'emptied' || ev === 'loadstart');
          updatePlaybarVisibility();
        }, { passive: true });
      });
    }

    if (titleEl) {
      const titleObs = new MutationObserver(updatePlaybarVisibility);
      titleObs.observe(titleEl, { childList: true, characterData: true, subtree: true });
    }

    updatePlaybarVisibility();
    startProgressLoop();

    playbar.addEventListener('click', (e) => {
      if (!isMobile()) return;
      if (e.target.closest('button') || e.target.closest('.playback-controls')) {
        return;
      }
      if (typeof window.openTvKaraoke === 'function') {
        window.openTvKaraoke();
      }
    });

    const btnPlaybarNext = document.getElementById('btn-playbar-next');
    if (btnPlaybarNext && !btnPlaybarNext._mobileBound) {
      btnPlaybarNext._mobileBound = true;
      btnPlaybarNext.addEventListener('click', (e) => {
        if (!isMobile()) return;
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        if (typeof window.playNext === 'function') {
          window.playNext();
        } else {
          const nextBtn = document.getElementById('btn-next');
          if (nextBtn) nextBtn.click();
        }
      }, { capture: true });
    }

    addSwipeGestures(playbar, () => {
      const nextBtn = document.getElementById('btn-next');
      if (nextBtn) nextBtn.click();
    }, () => {
      const prevBtn = document.getElementById('btn-prev');
      if (prevBtn) prevBtn.click();
    });
  }

  function initTvKaraokeMobile() {
    const tvKaraoke = document.getElementById('tv-karaoke');
    const tvLayout = document.querySelector('.tv-karaoke-layout');
    if (!tvKaraoke || !tvLayout) return;

    let header = document.getElementById('tvk-mobile-header');
    if (!header) {
      header = document.createElement('div');
      header.id = 'tvk-mobile-header';
      header.className = 'tvk-mobile-header';
      tvKaraoke.appendChild(header);
    } else if (header.parentElement !== tvKaraoke) {
      tvKaraoke.appendChild(header);
    }

    let headerActions = document.getElementById('tvk-mobile-header-actions');
    if (!headerActions) {
      headerActions = document.createElement('div');
      headerActions.id = 'tvk-mobile-header-actions';
      headerActions.className = 'tvk-mobile-header-actions';
      header.appendChild(headerActions);
    } else if (headerActions.parentElement !== header) {
      header.appendChild(headerActions);
    }

    const legacyActionsBar = document.getElementById('tvk-actions-bar');
    if (legacyActionsBar) legacyActionsBar.remove();

    const editBtn = document.getElementById('btn-tvk-edit-lyrics');
    const syncBtn = document.getElementById('btn-tvk-sync-lyrics');
    const settingsBtn = document.getElementById('btn-tvk-settings');
    const coverBtn = document.getElementById('btn-tvk-cover-mode');
    const closeBtn = document.getElementById('btn-close-tv-karaoke');

    const moreBtn = document.getElementById('btn-tvk-more');
    const trackMoreBtn = document.getElementById('btn-tvk-track-more');
    const dragHandle = document.getElementById('tvk-mobile-drag-handle');
    const moreMenu = document.getElementById('tvk-more-menu');
    const menuEdit = document.getElementById('btn-tvk-menu-edit');
    const menuSync = document.getElementById('btn-tvk-menu-sync');
    const menuSettings = document.getElementById('btn-tvk-menu-settings');
    const menuResearch = document.getElementById('btn-tvk-menu-research') || document.getElementById('tvk-menu-research-lyrics');
    const menuToggleLyrics = document.getElementById('btn-tvk-menu-toggle-lyrics');
    const menuToggleLyricsLabel = document.getElementById('tvk-menu-toggle-lyrics-label');

    if (closeBtn && closeBtn.parentElement !== header) {
      header.insertBefore(closeBtn, header.firstChild);
    } else if (closeBtn && header.firstElementChild !== closeBtn) {
      header.insertBefore(closeBtn, header.firstChild);
    }
    if (dragHandle && dragHandle.parentElement !== header) {
      header.appendChild(dragHandle);
    }
    if (moreBtn && moreBtn.parentElement !== headerActions) {
      headerActions.appendChild(moreBtn);
    }
    if (trackMoreBtn && trackMoreBtn.parentElement !== headerActions) {
      headerActions.appendChild(trackMoreBtn);
    }
    if (headerActions && headerActions.parentElement !== header) {
      header.appendChild(headerActions);
    }
    if (editBtn) editBtn.style.display = 'none';
    if (syncBtn) syncBtn.style.display = 'none';
    if (settingsBtn) settingsBtn.style.display = 'none';
    if (coverBtn) coverBtn.style.display = 'none';

    const tvkPanel = document.getElementById('tvk-panel');
    let tvkBackdrop = document.getElementById('tvk-panel-backdrop');
    if (!tvkBackdrop) {
      tvkBackdrop = document.createElement('div');
      tvkBackdrop.id = 'tvk-panel-backdrop';
      tvkBackdrop.className = 'tvk-panel-backdrop hidden';
      tvKaraoke.appendChild(tvkBackdrop);
    }

    const openTvkPanelMobile = () => {
      if (tvkPanel) tvkPanel.classList.add('open');
      if (tvkBackdrop) tvkBackdrop.classList.remove('hidden');
      if (settingsBtn) settingsBtn.classList.add('open');
    };

    const closeTvkPanelMobile = () => {
      if (tvkPanel) tvkPanel.classList.remove('open');
      if (tvkBackdrop) tvkBackdrop.classList.add('hidden');
      if (settingsBtn) settingsBtn.classList.remove('open');
    };
    window.openTvkPanelMobile = openTvkPanelMobile;
    window.closeTvkPanelMobile = closeTvkPanelMobile;

    const lyricsToggleBtn = document.getElementById('btn-tvk-lyrics-toggle');
    const metaActions = document.getElementById('tvk-meta-actions');
    const presetsOrderBtn = document.getElementById('btn-tvk-presets');
    if (metaActions && lyricsToggleBtn && presetsOrderBtn && lyricsToggleBtn.nextElementSibling !== presetsOrderBtn) {
      metaActions.insertBefore(lyricsToggleBtn, presetsOrderBtn);
    }

    const applyTvkHeaderAndTitleLocks = () => {
      if (header) {
        header.style.setProperty('position', 'fixed', 'important');
        header.style.setProperty('top', 'calc(env(safe-area-inset-top, 0px) + 12px)', 'important');
        header.style.setProperty('left', '16px', 'important');
        header.style.setProperty('right', '16px', 'important');
        header.style.setProperty('width', 'auto', 'important');
        header.style.setProperty('padding', '0', 'important');
        header.style.setProperty('margin', '0', 'important');
        header.style.setProperty('height', '38px', 'important');
        header.style.setProperty('min-height', '38px', 'important');
        header.style.setProperty('max-height', '38px', 'important');
      }
      [closeBtn, moreBtn, trackMoreBtn].forEach((btn) => {
        if (!btn) return;
        btn.style.setProperty('position', 'relative', 'important');
        btn.style.setProperty('top', 'auto', 'important');
        btn.style.setProperty('left', 'auto', 'important');
        btn.style.setProperty('right', 'auto', 'important');
        btn.style.setProperty('clip-path', 'none', 'important');
        btn.style.setProperty('-webkit-clip-path', 'none', 'important');
        btn.style.setProperty('border-radius', '50%', 'important');
        btn.style.setProperty('width', '38px', 'important');
        btn.style.setProperty('height', '38px', 'important');
        btn.style.setProperty('min-width', '38px', 'important');
        btn.style.setProperty('min-height', '38px', 'important');
        btn.style.setProperty('max-width', '38px', 'important');
        btn.style.setProperty('max-height', '38px', 'important');
        btn.style.setProperty('padding', '0', 'important');
        btn.style.setProperty('margin', '0', 'important');
      });
      const isOpen = tvKaraoke.classList.contains('tvk-lyrics-open') && !tvKaraoke.classList.contains('tv-nolyrics');
      const titleEl = document.getElementById('tv-karaoke-title') || document.getElementById('tvk-title');
      const artistEl = document.getElementById('tv-karaoke-artist') || document.getElementById('tvk-artist');
      if (titleEl) {
        titleEl.style.setProperty('font-size', isOpen ? 'calc(15.5px * var(--font-scale, 1.05))' : 'calc(21px * var(--font-scale, 1.05))', 'important');
        titleEl.style.setProperty('display', 'block', 'important');
        titleEl.style.setProperty('flex', '0 0 auto', 'important');
        titleEl.style.setProperty('height', '1.36em', 'important');
        titleEl.style.setProperty('line-height', '1.36em', 'important');
        titleEl.style.setProperty('min-width', '0', 'important');
        titleEl.style.setProperty('opacity', '1', 'important');
        titleEl.style.setProperty('visibility', 'visible', 'important');
        titleEl.style.setProperty('white-space', 'nowrap', 'important');
        titleEl.style.setProperty('overflow', 'hidden', 'important');
        titleEl.style.setProperty('text-overflow', 'clip', 'important');
        const inner = titleEl.querySelector('.tvk-title-inner');
        if (inner) {
          inner.style.setProperty('font-size', isOpen ? 'calc(15.5px * var(--font-scale, 1.05))' : 'calc(21px * var(--font-scale, 1.05))', 'important');
          inner.style.setProperty('display', 'inline-block', 'important');
          inner.style.setProperty('width', 'auto', 'important');
          inner.style.setProperty('max-width', 'none', 'important');
          inner.style.setProperty('min-width', '0', 'important');
          inner.style.setProperty('height', 'auto', 'important');
          inner.style.setProperty('overflow', 'visible', 'important');
          inner.style.setProperty('text-overflow', 'clip', 'important');
          inner.style.setProperty('white-space', 'nowrap', 'important');
        }
      }
      if (artistEl) {
        artistEl.style.setProperty('font-size', isOpen ? 'calc(13px * var(--font-scale, 1.05))' : 'calc(14.5px * var(--font-scale, 1.05))', 'important');
        artistEl.style.setProperty('display', 'block', 'important');
        artistEl.style.setProperty('white-space', 'nowrap', 'important');
        artistEl.style.setProperty('overflow', 'hidden', 'important');
        artistEl.style.setProperty('text-overflow', 'clip', 'important');
      }
    };
    applyTvkHeaderAndTitleLocks();

    const updateLyricsToggleUI = () => {
      const isOpen = tvKaraoke.classList.contains('tvk-lyrics-open') && !tvKaraoke.classList.contains('tv-nolyrics');
      if (lyricsToggleBtn) lyricsToggleBtn.classList.toggle('active', isOpen);
      if (menuToggleLyricsLabel) {
        menuToggleLyricsLabel.textContent = isOpen
          ? (typeof t === 'function' ? t('Hide lyrics') : 'Hide lyrics')
          : (typeof t === 'function' ? t('Show lyrics') : 'Show lyrics');
      }
      applyTvkHeaderAndTitleLocks();
    };

    const setTvkLyricsOpen = (nextOpen) => {
      const hasLyrics = !tvKaraoke.classList.contains('tv-nolyrics') || Boolean(window.state && window.state.isLoadingLyrics);
      if (nextOpen && !hasLyrics) {
        tvKaraoke.classList.remove('tvk-lyrics-open');
        updateLyricsToggleUI();
        return;
      }
      if (nextOpen && tvLayout && tvLayout.scrollTop > 0) {
        tvLayout.scrollTop = 0;
      }
      tvKaraoke.classList.remove('tv-cover-mode');
      tvKaraoke.classList.toggle('tvk-lyrics-open', Boolean(nextOpen));
      updateLyricsToggleUI();
      const rpCreditsCard = document.getElementById('rp-credits-card');
      if (rpCreditsCard) {
        rpCreditsCard.classList.add('hidden');
      }
      if (typeof window.refreshTvkLyricsLayout === 'function') {
        window.refreshTvkLyricsLayout();
      } else if (typeof window.resizeCanvases === 'function') {
        requestAnimationFrame(window.resizeCanvases);
      }
      if (typeof window.updateTvkTitleMarquee === 'function') {
        requestAnimationFrame(() => window.updateTvkTitleMarquee(true));
      }
    };

    if (lyricsToggleBtn) {
      lyricsToggleBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const isOpen = tvKaraoke.classList.contains('tvk-lyrics-open');
        setTvkLyricsOpen(!isOpen);
      };
    }

    const btnOffsetMinus = document.getElementById('btn-tvk-offset-minus');
    const btnOffsetPlus = document.getElementById('btn-tvk-offset-plus');
    const btnOffsetVal = document.getElementById('btn-tvk-offset-val');
    const inputOffset = document.getElementById('input-tvk-offset');
    const offsetRow = document.getElementById('tvk-menu-offset-row');

    const formatOffsetLabel = (val) => {
      const n = Number.isFinite(Number(val)) ? Number(val) : 0;
      const clean = Math.abs(n) < 0.05 ? 0 : n;
      return clean > 0 ? `+${clean.toFixed(1)}s` : `${clean.toFixed(1)}s`;
    };

    const updateTvkOffsetUI = () => {
      const val = typeof window.getLyricsTimingOffset === 'function' ? window.getLyricsTimingOffset() : 0;
      if (btnOffsetVal) btnOffsetVal.textContent = formatOffsetLabel(val);
    };
    window.updateTvkOffsetUI = updateTvkOffsetUI;

    const commitOffsetInput = () => {
      if (!inputOffset || !btnOffsetVal) return;
      const raw = String(inputOffset.value || '').trim().replace(',', '.');
      if (raw !== '') {
        const parsed = parseFloat(raw);
        if (Number.isFinite(parsed) && typeof window.setLyricsTimingOffset === 'function') {
          window.setLyricsTimingOffset(parsed);
        }
      }
      inputOffset.classList.add('hidden');
      btnOffsetVal.classList.remove('hidden');
      updateTvkOffsetUI();
    };

    const cancelOffsetInput = () => {
      if (!inputOffset || !btnOffsetVal) return;
      inputOffset.classList.add('hidden');
      btnOffsetVal.classList.remove('hidden');
      updateTvkOffsetUI();
    };

    if (offsetRow) {
      offsetRow.onclick = (e) => {
        e.stopPropagation();
      };
    }

    if (btnOffsetMinus) {
      btnOffsetMinus.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (typeof window.stepLyricsTimingOffset === 'function') {
          window.stepLyricsTimingOffset(-0.1);
        }
        updateTvkOffsetUI();
      };
    }

    if (btnOffsetPlus) {
      btnOffsetPlus.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (typeof window.stepLyricsTimingOffset === 'function') {
          window.stepLyricsTimingOffset(0.1);
        }
        updateTvkOffsetUI();
      };
    }

    if (btnOffsetVal && inputOffset) {
      btnOffsetVal.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const cur = typeof window.getLyricsTimingOffset === 'function' ? window.getLyricsTimingOffset() : 0;
        inputOffset.value = cur.toFixed(1);
        btnOffsetVal.classList.add('hidden');
        inputOffset.classList.remove('hidden');
        inputOffset.focus();
        inputOffset.select();
      };

      inputOffset.onclick = (e) => {
        e.stopPropagation();
      };

      inputOffset.onkeydown = (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
          e.preventDefault();
          commitOffsetInput();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          cancelOffsetInput();
        }
      };

      inputOffset.onblur = () => {
        if (!inputOffset.classList.contains('hidden')) {
          commitOffsetInput();
        }
      };
    }

    updateTvkOffsetUI();

    let moreBackdrop = document.getElementById('tvk-more-backdrop');
    if (!moreBackdrop && moreMenu && moreMenu.parentElement) {
      moreBackdrop = document.createElement('div');
      moreBackdrop.id = 'tvk-more-backdrop';
      moreBackdrop.className = 'tvk-more-backdrop hidden';
      moreMenu.parentElement.insertBefore(moreBackdrop, moreMenu);
    }

    let moreCloseTimer = 0;
    const isTvkMoreSheetOpen = () => Boolean(moreMenu && !moreMenu.classList.contains('hidden') && moreMenu.classList.contains('open'));

    let moreCloseEndHandler = null;
    const clearMoreCloseWait = () => {
      if (moreCloseTimer) {
        clearTimeout(moreCloseTimer);
        moreCloseTimer = 0;
      }
      if (moreMenu && moreCloseEndHandler) {
        moreMenu.removeEventListener('transitionend', moreCloseEndHandler);
        moreCloseEndHandler = null;
      }
    };
    const isSheetReducedMotion = () => (
      document.body.classList.contains('perf') ||
      document.body.classList.contains('disable-animations') ||
      document.body.classList.contains('force-reduced-motion') ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    );
    const closeTvkMoreSheet = () => {
      cancelOffsetInput();
      clearMoreCloseWait();
      if (moreBtn) moreBtn.classList.remove('active');
      if (!moreMenu) return;
      moreMenu.style.removeProperty('transition');
      moreMenu.style.removeProperty('transform');
      if (moreBackdrop) {
        moreBackdrop.style.removeProperty('transition');
        moreBackdrop.style.removeProperty('opacity');
        moreBackdrop.classList.remove('open');
      }
      moreMenu.classList.remove('open');
      const finalize = () => {
        clearMoreCloseWait();
        if (moreMenu && !moreMenu.classList.contains('open')) {
          moreMenu.classList.add('hidden');
        }
        if (moreBackdrop && !moreBackdrop.classList.contains('open')) {
          moreBackdrop.classList.add('hidden');
        }
      };
      if (isSheetReducedMotion()) {
        finalize();
        return;
      }
      moreCloseEndHandler = (ev) => {
        if (ev.target === moreMenu && ev.propertyName === 'transform') {
          finalize();
        }
      };
      moreMenu.addEventListener('transitionend', moreCloseEndHandler);
      moreCloseTimer = setTimeout(finalize, 340);
    };
    window.closeTvkMoreSheet = closeTvkMoreSheet;

    const openTvkMoreSheet = () => {
      if (!moreMenu) return;
      clearMoreCloseWait();
      closeTvkPanelMobile();
      if (typeof window.closeTvkPresetsMobile === 'function') {
        window.closeTvkPresetsMobile();
      }
      updateLyricsToggleUI();
      updateTvkOffsetUI();
      cancelOffsetInput();
      if (typeof window.updateLyricsModeButton === 'function') {
        window.updateLyricsModeButton();
      }
      moreMenu.style.removeProperty('transition');
      moreMenu.style.removeProperty('transform');
      moreMenu.classList.remove('hidden');
      if (moreBackdrop) {
        moreBackdrop.style.removeProperty('transition');
        moreBackdrop.style.removeProperty('opacity');
        moreBackdrop.classList.remove('hidden');
      }
      if (moreBtn) moreBtn.classList.add('active');
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (moreMenu) moreMenu.classList.add('open');
          if (moreBackdrop) moreBackdrop.classList.add('open');
        });
      });
    };
    window.openTvkMoreSheet = openTvkMoreSheet;

    if (moreBackdrop && !moreBackdrop._tvkMoreBound) {
      moreBackdrop._tvkMoreBound = true;
      moreBackdrop.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeTvkMoreSheet();
      });
    }

    if (moreMenu && !moreMenu._tvkSwipeBound) {
      moreMenu._tvkSwipeBound = true;
      let startY = 0;
      let dragging = false;
      let lastDy = 0;

      moreMenu.addEventListener('touchstart', (e) => {
        if (!isMobile() || !isTvkMoreSheetOpen() || !e.touches || e.touches.length !== 1) return;
        if (e.target && e.target.closest && e.target.closest('input, textarea')) return;
        if (moreMenu.scrollTop > 1) return;
        startY = e.touches[0].clientY;
        lastDy = 0;
        dragging = true;
      }, { passive: true });

      moreMenu.addEventListener('touchmove', (e) => {
        if (!dragging || !e.touches || e.touches.length !== 1) return;
        const dy = e.touches[0].clientY - startY;
        if (dy > 6) {
          lastDy = dy;
          moreMenu.style.setProperty('transition', 'none', 'important');
          moreMenu.style.setProperty('transform', `translate3d(0, ${Math.round(dy)}px, 0)`, 'important');
          if (moreBackdrop) {
            const h = Math.max(200, moreMenu.offsetHeight || 320);
            moreBackdrop.style.setProperty('transition', 'none', 'important');
            moreBackdrop.style.setProperty('opacity', String(Math.max(0, 1 - dy / h)), 'important');
          }
        }
      }, { passive: true });

      const finishMoreSheetSwipe = () => {
        if (!dragging) return;
        dragging = false;
        moreMenu.style.removeProperty('transition');
        moreMenu.style.removeProperty('transform');
        if (moreBackdrop) {
          moreBackdrop.style.removeProperty('transition');
          moreBackdrop.style.removeProperty('opacity');
        }
        if (lastDy > 56) {
          closeTvkMoreSheet();
        }
        lastDy = 0;
      };

      moreMenu.addEventListener('touchend', finishMoreSheetSwipe, { passive: true });
      moreMenu.addEventListener('touchcancel', finishMoreSheetSwipe, { passive: true });
    }

    if (moreBtn && moreMenu) {
      moreBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (typeof window.isMobileTrackSheetOpen === 'function' && window.isMobileTrackSheetOpen()) {
          window.closeMobileTrackSheet();
        }
        if (isTvkMoreSheetOpen()) {
          closeTvkMoreSheet();
        } else {
          openTvkMoreSheet();
        }
      };
    }

    if (trackMoreBtn) {
      trackMoreBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        if (isTvkMoreSheetOpen()) {
          closeTvkMoreSheet();
        }
        if (typeof window.isMobileTrackSheetOpen === 'function' && window.isMobileTrackSheetOpen()) {
          window.closeMobileTrackSheet();
          return;
        }
        if (window.state && window.state.currentTrack && typeof window.openTrackContextMenu === 'function') {
          window.openTrackContextMenu(e, window.state.currentTrack, { row: trackMoreBtn, index: window.state.queueIndex, isTvkTrackMore: true });
        }
      };
    }

    if (menuEdit) {
      menuEdit.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeTvkMoreSheet();
        if (typeof window.openCustomLyricsEditor === 'function') {
          window.openCustomLyricsEditor();
        } else if (editBtn) {
          editBtn.click();
        }
      };
    }

    if (menuSync) {
      menuSync.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeTvkMoreSheet();
        if (typeof window.openSyncMode === 'function') {
          window.openSyncMode();
        } else if (syncBtn) {
          syncBtn.click();
        }
      };
    }

    if (menuSettings) {
      menuSettings.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeTvkMoreSheet();
        openTvkPanelMobile();
      };
    }

    if (menuResearch) {
      menuResearch.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeTvkMoreSheet();
        if (typeof researchCurrentTrackLyrics === 'function') {
          researchCurrentTrackLyrics();
        } else if (typeof window.researchCurrentTrackLyrics === 'function') {
          window.researchCurrentTrackLyrics();
        }
      };
    }

    if (menuToggleLyrics) {
      menuToggleLyrics.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeTvkMoreSheet();
        setTvkLyricsOpen(!tvKaraoke.classList.contains('tvk-lyrics-open'));
      };
    }

    const presetsBtn = document.getElementById('btn-tvk-presets');
    const railDrawer = document.getElementById('rail-drawer');
    let presetsBackdrop = document.getElementById('tvk-presets-backdrop');
    if (!presetsBackdrop) {
      presetsBackdrop = document.createElement('div');
      presetsBackdrop.id = 'tvk-presets-backdrop';
      presetsBackdrop.className = 'hidden';
      document.body.appendChild(presetsBackdrop);
    }

    const openTvkPresetsMobile = () => {
      if (railDrawer) {
        if (railDrawer.parentElement !== document.body) {
          document.body.appendChild(railDrawer);
        }
        railDrawer.classList.add('in-tvk');
        railDrawer.style.transform = '';
        railDrawer.style.transition = '';
      }
      if (typeof window.closeTvkPanelMobile === 'function') {
        window.closeTvkPanelMobile();
      }
      closeTvkMoreSheet();
      if (presetsBackdrop) presetsBackdrop.classList.remove('hidden');

      const drawerBtn = document.getElementById('btn-toggle-presets-drawer') || document.getElementById('btn-sb-presets');
      if (drawerBtn) drawerBtn.click();
      if (presetsBtn) presetsBtn.classList.add('active');
    };

    const closeTvkPresetsMobile = () => {
      if (presetsBackdrop) presetsBackdrop.classList.add('hidden');
      const closeDrawerBtn = document.getElementById('btn-close-rail-drawer');
      if (closeDrawerBtn) {
        closeDrawerBtn.click();
      } else if (railDrawer && railDrawer.classList.contains('open')) {
        railDrawer.classList.remove('open');
        setTimeout(() => {
          if (!railDrawer.classList.contains('open')) railDrawer.classList.add('hidden');
        }, 280);
      }
      if (presetsBtn) presetsBtn.classList.remove('active');
    };
    window.openTvkPresetsMobile = openTvkPresetsMobile;
    window.closeTvkPresetsMobile = closeTvkPresetsMobile;

    presetsBackdrop.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      closeTvkPresetsMobile();
    };

    if (railDrawer && !railDrawer._tvkSwipeBound) {
      railDrawer._tvkSwipeBound = true;
      let startY = 0;
      let dragging = false;
      let lastDy = 0;

      railDrawer.addEventListener('touchstart', (e) => {
        if (!isMobile() || !railDrawer.classList.contains('open')) return;
        if (!e.touches || e.touches.length !== 1) return;
        const scroller = railDrawer.querySelector('.presets-chips-container');
        if (scroller && scroller.contains(e.target) && (scroller.scrollTop > 1 || scroller.scrollHeight > scroller.clientHeight + 2)) return;
        startY = e.touches[0].clientY;
        lastDy = 0;
        dragging = true;
      }, { passive: true });

      railDrawer.addEventListener('touchmove', (e) => {
        if (!dragging || !e.touches || e.touches.length !== 1) return;
        const dy = e.touches[0].clientY - startY;
        if (dy > 6) {
          lastDy = dy;
          railDrawer.style.setProperty('transition', 'none', 'important');
          railDrawer.style.setProperty('transform', `translate3d(0, ${Math.round(dy)}px, 0)`, 'important');
        }
      }, { passive: true });

      const finishSwipe = () => {
        if (!dragging) return;
        dragging = false;
        railDrawer.style.removeProperty('transition');
        railDrawer.style.removeProperty('transform');
        if (lastDy > 64) {
          closeTvkPresetsMobile();
        }
        lastDy = 0;
      };

      railDrawer.addEventListener('touchend', finishSwipe, { passive: true });
      railDrawer.addEventListener('touchcancel', finishSwipe, { passive: true });
    }

    if (presetsBtn) {
      presetsBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (railDrawer && railDrawer.classList.contains('open') && !railDrawer.classList.contains('hidden')) {
          closeTvkPresetsMobile();
        } else {
          openTvkPresetsMobile();
        }
      };
    }

    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        closeTvkMoreSheet();
        closeTvkPresetsMobile();
      });
    }

    if (editBtn) {
      editBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (typeof window.openCustomLyricsEditor === 'function') {
          window.openCustomLyricsEditor();
        }
      };
    }

    if (syncBtn) {
      syncBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (typeof window.openSyncMode === 'function') {
          window.openSyncMode();
        }
      };
    }

    if (settingsBtn) {
      settingsBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (tvkPanel && tvkPanel.classList.contains('open')) {
          closeTvkPanelMobile();
        } else {
          openTvkPanelMobile();
        }
      };
    }

    const closeTvkPanelBtn = document.getElementById('btn-close-tvk-panel');
    if (closeTvkPanelBtn) {
      closeTvkPanelBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeTvkPanelMobile();
      };
    }

    if (tvkBackdrop) {
      tvkBackdrop.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeTvkPanelMobile();
      };
    }

    function initTvkMobileVolume() {
      const volTrack = document.getElementById('tvk-mobile-vol-track');
      const volFill = document.getElementById('tvk-mobile-vol-fill');
      const muteBtn = document.getElementById('btn-tvk-mobile-vol-mute');
      const audio = (typeof el !== 'undefined' && el.nativeAudio) || document.getElementById('native-audio') || document.querySelector('audio');
      if (!volTrack || !volFill || !audio || volTrack._volInitialized) return;
      volTrack._volInitialized = true;

      let lastNonZeroVol = (typeof state !== 'undefined' && state.volume > 0) ? state.volume : (audio.volume > 0 ? audio.volume : 0.85);

      function updateVolUI(v, isMuted) {
        const clamped = Math.max(0, Math.min(1, v));
        volFill.style.width = `${(clamped * 100).toFixed(2)}%`;
        volTrack.setAttribute('aria-valuenow', Math.round(clamped * 100));
        if (muteBtn) {
          const effectivelyMuted = Boolean(isMuted || clamped === 0);
          muteBtn.classList.toggle('muted', effectivelyMuted);
          muteBtn.classList.toggle('low', !effectivelyMuted && clamped < 0.5);
        }
      }

      function setVolFromPointer(clientX) {
        const rect = volTrack.getBoundingClientRect();
        if (rect.width <= 0) return;
        const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        if (audio.muted && ratio > 0) audio.muted = false;
        audio.volume = ratio;
        if (ratio > 0) lastNonZeroVol = ratio;
        if (typeof state !== 'undefined') state.volume = ratio;
        updateVolUI(ratio, audio.muted);
        if (typeof window.updateVolumeSlider === 'function') {
          window.updateVolumeSlider(ratio);
        }
      }

      let isDragging = false;
      volTrack.addEventListener('pointerdown', (e) => {
        isDragging = true;
        volTrack.setPointerCapture(e.pointerId);
        setVolFromPointer(e.clientX);
      });
      volTrack.addEventListener('pointermove', (e) => {
        if (!isDragging) return;
        setVolFromPointer(e.clientX);
      });
      const stopDrag = (e) => {
        if (isDragging) {
          isDragging = false;
          try { volTrack.releasePointerCapture(e.pointerId); } catch (_) {}
        }
      };
      volTrack.addEventListener('pointerup', stopDrag);
      volTrack.addEventListener('pointercancel', stopDrag);

      if (muteBtn) {
        muteBtn.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (audio.muted || audio.volume === 0) {
            audio.muted = false;
            audio.volume = lastNonZeroVol > 0 ? lastNonZeroVol : 0.85;
          } else {
            lastNonZeroVol = audio.volume;
            audio.muted = true;
          }
          if (typeof state !== 'undefined') state.volume = audio.muted ? 0 : audio.volume;
          updateVolUI(audio.muted ? 0 : audio.volume, audio.muted);
          if (typeof window.updateVolumeSlider === 'function') {
            window.updateVolumeSlider(audio.muted ? 0 : audio.volume);
          }
        };
      }

      audio.addEventListener('volumechange', () => {
        updateVolUI(audio.muted ? 0 : audio.volume, audio.muted);
      });
      updateVolUI(audio.muted ? 0 : (audio.volume !== undefined ? audio.volume : 0.85), audio.muted);
    }

    if (coverBtn) {
      tvKaraoke.classList.remove('tv-cover-mode');
      coverBtn.classList.remove('active');
      coverBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setTvkLyricsOpen(!tvKaraoke.classList.contains('tvk-lyrics-open'));
      };
    }

    const tvSide = document.querySelector('#tv-karaoke .tv-side') || document.querySelector('.tv-side');
    const bottomControls = document.getElementById('tvk-mobile-bottom-controls');
    const progressRow = document.getElementById('tvk-progress-row');
    const controls = document.getElementById('tvk-controls');
    const mobileVol = document.getElementById('tvk-mobile-volume');
    if (tvSide) {
      const trackHead = document.getElementById('tvk-track-head');
      if (progressRow && progressRow.parentElement !== tvSide) {
        if (trackHead && trackHead.nextSibling) {
          tvSide.insertBefore(progressRow, trackHead.nextSibling);
        } else {
          tvSide.appendChild(progressRow);
        }
      }
      if (controls && controls.parentElement !== tvSide) {
        tvSide.appendChild(controls);
      }
      if (mobileVol && mobileVol.parentElement !== tvSide) {
        tvSide.appendChild(mobileVol);
      }
      const bottomActions = document.getElementById('tvk-mobile-bottom-actions');
      if (bottomActions && bottomActions.parentElement !== tvSide) {
        tvSide.appendChild(bottomActions);
      }
    }
    const tvkShareBtn = document.getElementById('btn-tvk-share');
    if (tvkShareBtn && !tvkShareBtn._tvkBound) {
      tvkShareBtn._tvkBound = true;
      tvkShareBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const curTrack = window.state && window.state.currentTrack;
        if (!curTrack) return;
        if (typeof window.executeCopyShareLink === 'function') {
          window.executeCopyShareLink(curTrack);
        } else if (curTrack.url && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(curTrack.url).catch(() => {});
        }
      };
    }
    const tvkQueueBtn = document.getElementById('btn-tvk-queue');
    if (tvkQueueBtn && !tvkQueueBtn._tvkBound) {
      tvkQueueBtn._tvkBound = true;
      tvkQueueBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeTvkMoreSheet();
        closeTvkPanelMobile();
        closeTvkPresetsMobile();
        const qBtn = document.getElementById('btn-toggle-queue-panel');
        if (qBtn) {
          qBtn.click();
        } else {
          const panel = document.getElementById('np-queue-panel') || document.getElementById('queue-panel');
          if (panel) panel.classList.toggle('open');
        }
      };
    }
    const shuffleBtn = document.getElementById('btn-tvk-shuffle');
    if (shuffleBtn && window.state) shuffleBtn.classList.toggle('active', !!window.state.isShuffle);
    const repeatBtn = document.getElementById('btn-tvk-repeat');
    const controlsPrimary = document.getElementById('tvk-controls-primary');
    const prevBtnEl = document.getElementById('btn-tvk-prev');
    if (controlsPrimary) {
      if (shuffleBtn && (shuffleBtn.parentElement !== controlsPrimary || shuffleBtn.nextElementSibling !== prevBtnEl)) {
        controlsPrimary.insertBefore(shuffleBtn, prevBtnEl || controlsPrimary.firstChild);
      }
      if (repeatBtn && repeatBtn.parentElement !== controlsPrimary) {
        controlsPrimary.appendChild(repeatBtn);
      }
    }
    if (!isMobile()) {
      initTvkMobileVolume();
    }
    (function initTvkMobileProgress() {
      const staleThumb = document.getElementById('tvk-mobile-prog-thumb');
      if (staleThumb) staleThumb.remove();
      const progFill = document.getElementById('tvk-mobile-prog-fill');
      const progBuffered = document.getElementById('tvk-mobile-prog-buffered');
      const audio = (typeof el !== 'undefined' && el.nativeAudio) || document.getElementById('native-audio') || document.querySelector('audio');
      if (!progFill || !audio || progFill._progInitialized) return;
      progFill._progInitialized = true;
      let lastTvkProgRatio = -1;
      let tvkResetTimer = 0;
      const isTvkProgReduced = () => (
        document.body.classList.contains('perf') ||
        document.body.classList.contains('disable-animations') ||
        document.body.classList.contains('force-reduced-motion') ||
        (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      );
      const clearTvkReset = () => {
        if (tvkResetTimer) {
          clearTimeout(tvkResetTimer);
          tvkResetTimer = 0;
        }
        progFill.classList.remove('is-resetting-progress');
      };
      function applyProgRatio(ratio) {
        const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
        const isScrubbing = Boolean(
          (typeof window.isDraggingScrubber !== 'undefined' && window.isDraggingScrubber) ||
          (typeof state !== 'undefined' && state.scrubberDragTargetTime !== undefined)
        );
        progFill.classList.toggle('is-scrubbing', isScrubbing);
        if (isScrubbing || isTvkProgReduced()) {
          clearTvkReset();
        } else if (lastTvkProgRatio >= 0 && (clamped - lastTvkProgRatio < -0.025 || (lastTvkProgRatio > 0.01 && clamped === 0))) {
          progFill.classList.add('is-resetting-progress');
          if (tvkResetTimer) clearTimeout(tvkResetTimer);
          tvkResetTimer = setTimeout(() => {
            tvkResetTimer = 0;
            progFill.classList.remove('is-resetting-progress');
          }, 280);
        }
        lastTvkProgRatio = clamped;
        const scaleVal = clamped.toFixed(4);
        if (progFill._lastScale !== scaleVal) {
          progFill._lastScale = scaleVal;
          progFill.style.transform = `scaleX(${scaleVal})`;
        }
      }
      window.syncTvkMobileProgress = applyProgRatio;
      function syncProgUI(forceSync = false) {
        if (typeof state !== 'undefined' && state.scrubberDragTargetTime !== undefined) return;
        if (!forceSync && typeof state !== 'undefined' && !state.isTvKaraokeOpen) return;
        const dur = (typeof getReliableTrackDuration === 'function') ? getReliableTrackDuration() : (Number.isFinite(audio.duration) ? audio.duration : 0);
        const cur = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
        const ratio = dur > 0 ? Math.max(0, Math.min(1, cur / dur)) : 0;
        applyProgRatio(ratio);
      }
      function syncBufferedUI(forceImmediate = false) {
        if (!progBuffered) return;
        if (!forceImmediate && typeof state !== 'undefined' && !state.isTvKaraokeOpen) return;
        const ratio = typeof window.computeAudioBufferedRatio === 'function'
          ? window.computeAudioBufferedRatio(audio)
          : (Number.isFinite(window.__riffBufferedRatio) ? window.__riffBufferedRatio : 0);
        const clamped = Math.max(0, Math.min(1, ratio || 0));
        const scaleVal = clamped.toFixed(4);
        if (!forceImmediate && progBuffered._lastB === scaleVal) return;
        progBuffered._lastB = scaleVal;
        if (forceImmediate || clamped === 0) {
          progBuffered.style.transition = 'none';
          progBuffered.style.transform = `scaleX(${scaleVal})`;
        } else {
          if (progBuffered.style.transition === 'none') {
            progBuffered.style.transition = '';
          }
          progBuffered.style.transform = `scaleX(${scaleVal})`;
        }
      }
      window.syncTvkMobileBuffered = syncBufferedUI;
      audio.addEventListener('timeupdate', () => { syncProgUI(); syncBufferedUI(); }, { passive: true });
      audio.addEventListener('progress', () => syncBufferedUI(), { passive: true });
      audio.addEventListener('canplay', () => syncBufferedUI(), { passive: true });
      audio.addEventListener('playing', () => { syncProgUI(); syncBufferedUI(); }, { passive: true });
      audio.addEventListener('loadedmetadata', () => { syncProgUI(true); syncBufferedUI(true); }, { passive: true });
      audio.addEventListener('durationchange', () => { syncProgUI(true); syncBufferedUI(true); }, { passive: true });
      audio.addEventListener('seeked', () => { syncProgUI(true); syncBufferedUI(); }, { passive: true });
      audio.addEventListener('play', () => { syncProgUI(); syncBufferedUI(); }, { passive: true });
      audio.addEventListener('pause', () => { syncProgUI(); syncBufferedUI(); }, { passive: true });
      audio.addEventListener('loadstart', () => { syncProgUI(true); syncBufferedUI(true); }, { passive: true });
      audio.addEventListener('emptied', () => { syncProgUI(true); syncBufferedUI(true); }, { passive: true });
      syncProgUI(true);
      syncBufferedUI(true);
    })();
    if (bottomControls) {
      bottomControls.remove();
    }

    if (closeBtn) {
      closeBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeNativeQueuePanel();
        window._mobileAllowTvClose = true;
        if (typeof window.closeTvKaraoke === 'function') {
          window.closeTvKaraoke(true);
        } else {
          tvKaraoke.classList.add('hidden');
        }
        setTimeout(() => { window._mobileAllowTvClose = false; }, 400);
      };
    }

    if (header) {
      header.onclick = (e) => {
        if (!e.target.closest('#btn-close-tv-karaoke')) {
          e.stopPropagation();
        }
      };
    }

    if (tvLayout) {
      tvLayout.onclick = (e) => {
        if (!e.target.closest('#btn-close-tv-karaoke')) {
          e.stopPropagation();
        }
      };
    }

    const tvCover = document.getElementById('tv-cover');
    const tvCoverFallback = document.getElementById('tv-cover-fallback');
    [tvCover, tvCoverFallback].forEach((coverTarget) => {
      if (!coverTarget) return;
      addSwipeGestures(coverTarget, () => {
        const nextBtn = document.getElementById('btn-tvk-next') || document.getElementById('btn-next');
        if (nextBtn) nextBtn.click();
      }, () => {
        const prevBtn = document.getElementById('btn-tvk-prev') || document.getElementById('btn-prev');
        if (prevBtn) prevBtn.click();
      });
    });

    if (!tvKaraoke._tvkSwipeDownBound) {
      tvKaraoke._tvkSwipeDownBound = true;
      let dragStartX = 0;
      let dragStartY = 0;
      let dragStartTs = 0;
      let dragActive = false;
      let dragLocked = false;
      let dragCurrentY = 0;
      let dragRaf = 0;

      const applyDragFrame = () => {
        dragRaf = 0;
        if (!dragActive) return;
        tvKaraoke.style.transform = `translate3d(0, ${Math.round(dragCurrentY)}px, 0)`;
      };

      const canStartTvkDrag = (target) => {
        if (!target) return false;
        if (tvKaraoke.classList.contains('hidden') || tvKaraoke.classList.contains('closing')) return false;
        if (target.closest('button, input, [role="slider"], #tvk-progress-row, #tvk-more-menu, #tvk-panel, #tvk-presets-sheet')) return false;
        if (tvKaraoke.classList.contains('tvk-lyrics-open')) {
          const scroller = target.closest('.tvk-braccato-scroller, #lyrics-container, .lyrics-container');
          if (scroller && scroller.scrollTop > 2) return false;
        }
        return true;
      };

      tvKaraoke.addEventListener('touchstart', (e) => {
        if (!isMobile() || e.touches.length !== 1) return;
        if (!canStartTvkDrag(e.target)) return;
        dragStartX = e.touches[0].clientX;
        dragStartY = e.touches[0].clientY;
        dragStartTs = performance.now();
        dragActive = false;
        dragLocked = false;
        dragCurrentY = 0;
      }, { passive: true });

      tvKaraoke.addEventListener('touchmove', (e) => {
        if (!dragStartTs || e.touches.length !== 1) return;
        const dx = e.touches[0].clientX - dragStartX;
        const dy = e.touches[0].clientY - dragStartY;
        if (!dragLocked) {
          if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
          dragLocked = true;
          if (dy > 8 && Math.abs(dy) > Math.abs(dx) * 1.25) {
            dragActive = true;
            tvKaraoke.style.willChange = 'transform';
            if (typeof window.pauseTvkLoopsForGesture === 'function') {
              window.pauseTvkLoopsForGesture();
            }
          } else {
            dragStartTs = 0;
            return;
          }
        }
        if (!dragActive) return;
        dragCurrentY = Math.max(0, dy);
        if (!dragRaf) {
          dragRaf = requestAnimationFrame(applyDragFrame);
        }
      }, { passive: true });

      const finishTvkDrag = () => {
        if (dragRaf) {
          cancelAnimationFrame(dragRaf);
          dragRaf = 0;
        }
        if (!dragActive) {
          dragStartTs = 0;
          dragLocked = false;
          return;
        }
        const elapsed = Math.max(16, performance.now() - dragStartTs);
        const velocity = dragCurrentY / elapsed;
        const vh = Math.max(1, window.innerHeight || 800);
        const shouldClose = dragCurrentY > Math.min(120, vh * 0.16) || velocity > 0.55;
        const releaseY = dragCurrentY;
        dragActive = false;
        dragLocked = false;
        dragStartTs = 0;
        dragCurrentY = 0;

        if (shouldClose) {
          closeNativeQueuePanel();
          window._mobileAllowTvClose = true;
          if (typeof window.closeTvKaraoke === 'function') {
            window.closeTvKaraoke(true, releaseY);
          } else {
            tvKaraoke.classList.add('hidden');
          }
          setTimeout(() => { window._mobileAllowTvClose = false; }, 400);
        } else if (typeof tvKaraoke.animate === 'function') {
          const snapAnim = tvKaraoke.animate(
            [
              { transform: `translate3d(0, ${Math.round(releaseY)}px, 0)` },
              { transform: 'translate3d(0, 0, 0)' }
            ],
            { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'none' }
          );
          tvKaraoke.style.transform = '';
          snapAnim.onfinish = () => {
            tvKaraoke.style.willChange = '';
            tvKaraoke.classList.remove('tvk-bg-paused');
            if (window.state && window.state.isTvKaraokeOpen && typeof window.updateTvkTitleMarquee === 'function') {
              requestAnimationFrame(() => window.updateTvkTitleMarquee(true));
            }
          };
        } else {
          tvKaraoke.style.transform = '';
          tvKaraoke.style.willChange = '';
          tvKaraoke.classList.remove('tvk-bg-paused');
        }
      };

      tvKaraoke.addEventListener('touchend', finishTvkDrag, { passive: true });
      tvKaraoke.addEventListener('touchcancel', finishTvkDrag, { passive: true });
    }
  }

  function syncSettingsViewDOM() {
    const viewSettings = document.getElementById('view-settings');
    const mainContent = document.getElementById('main-content');
    if (!viewSettings) return;
    if (isMobile()) {
      if (mainContent && viewSettings.parentElement !== mainContent) {
        mainContent.appendChild(viewSettings);
      }
    } else {
      if (viewSettings.parentElement !== document.body) {
        document.body.appendChild(viewSettings);
      }
    }
  }

  let originalOpenSettings = null;

  let isHydratingMobileAcc = false;
  let nickMeasureEl = null;

  function syncMobileNicknameInputWidth() {
    const nickInput = document.getElementById('account-nickname-input');
    if (!nickInput) return;
    if (!nickMeasureEl || !nickMeasureEl.isConnected) {
      nickMeasureEl = document.createElement('span');
      nickMeasureEl.style.cssText = 'position:fixed;left:-9999px;top:-9999px;visibility:hidden;white-space:pre;pointer-events:none;';
      document.body.appendChild(nickMeasureEl);
    }
    const cs = getComputedStyle(nickInput);
    nickMeasureEl.style.fontFamily = cs.fontFamily;
    nickMeasureEl.style.fontSize = cs.fontSize;
    nickMeasureEl.style.fontWeight = cs.fontWeight;
    nickMeasureEl.style.letterSpacing = cs.letterSpacing;
    const textVal = (nickInput.value || nickInput.placeholder || 'User');
    nickMeasureEl.textContent = textVal;
    const textW = Math.ceil(nickMeasureEl.getBoundingClientRect().width) + 14;
    const rowEl = nickInput.closest('.account-name-row');
    const maxW = rowEl && rowEl.clientWidth > 80 ? Math.max(72, rowEl.clientWidth - 40) : 200;
    const clampedW = Math.max(36, Math.min(textW, maxW));
    nickInput.style.setProperty('width', `${clampedW}px`, 'important');
  }

  function hydrateMobileAccountUI() {
    if (isHydratingMobileAcc) return;
    isHydratingMobileAcc = true;
    try {
      const storageMap = window.__RIFF_STORAGE_MAP__ || null;
      const nickInput = document.getElementById('account-nickname-input');
      const editNameBtn = document.getElementById('btn-edit-account-name');
      const isDefNick = (s) => !s || s.toLowerCase() === 'user' || s.toLowerCase() === 'me';
      const lsNick = (localStorage.getItem('riff_user_nickname') || '').trim();
      const mapNick = (storageMap && typeof storageMap.riff_user_nickname === 'string' ? storageMap.riff_user_nickname : '').trim();
      const inputNick = (nickInput && nickInput.value ? nickInput.value : '').trim();
      const storedNick = !isDefNick(lsNick) ? lsNick : (!isDefNick(mapNick) ? mapNick : (lsNick || mapNick));
      const nick = !isDefNick(storedNick) ? storedNick : (!isDefNick(inputNick) ? inputNick : (storedNick || inputNick || 'User'));
      if (!isDefNick(nick) && lsNick !== nick) {
        try { localStorage.setItem('riff_user_nickname', nick); } catch (_) {}
      }
      const avatar = (localStorage.getItem('riff_user_avatar') || (storageMap && storageMap.riff_user_avatar) || '').trim();
      const navName = document.getElementById('settings-nav-account-name');
      const navAvatar = document.getElementById('settings-nav-avatar');
      const profAvatar = document.getElementById('account-profile-avatar');
      const topAvatar = document.getElementById('top-nav-avatar');
      if (navName) {
        if (navName.hasAttribute('data-i18n')) navName.removeAttribute('data-i18n');
        if (navName.hasAttribute('data-i18n-orig')) navName.removeAttribute('data-i18n-orig');
        if (!navName.hasAttribute('data-i18n-fixed')) navName.setAttribute('data-i18n-fixed', '');
        if (navName.textContent !== nick) navName.textContent = nick;
        if (!navName._mobileNameObserved) {
          navName._mobileNameObserved = true;
          new MutationObserver(() => {
            if (isHydratingMobileAcc) return;
            const curLs = (localStorage.getItem('riff_user_nickname') || '').trim();
            const curMap = (window.__RIFF_STORAGE_MAP__ && typeof window.__RIFF_STORAGE_MAP__.riff_user_nickname === 'string' ? window.__RIFF_STORAGE_MAP__.riff_user_nickname : '').trim();
            const latest = !isDefNick(curLs) ? curLs : (!isDefNick(curMap) ? curMap : (curLs || curMap || 'User'));
            if (navName.textContent !== latest) {
              hydrateMobileAccountUI();
            }
          }).observe(navName, { childList: true, characterData: true, subtree: true });
        }
      }
      if (nickInput) {
        if (document.activeElement !== nickInput && nickInput.value !== nick) nickInput.value = nick;
        if (!nickInput._mobileWidthBound) {
          nickInput._mobileWidthBound = true;
          nickInput.addEventListener('input', syncMobileNicknameInputWidth);
          nickInput.addEventListener('change', syncMobileNicknameInputWidth);
        }
        syncMobileNicknameInputWidth();
      }
      if (editNameBtn && !editNameBtn._mobileEditBound) {
        editNameBtn._mobileEditBound = true;
        editNameBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const inp = document.getElementById('account-nickname-input');
          if (inp) {
            inp.focus();
            inp.select();
          }
        });
      }
      if (avatar) {
        [navAvatar, profAvatar, topAvatar].forEach(img => {
          if (img && (img.getAttribute('src') !== avatar || (img.complete && img.naturalWidth === 0))) {
            img.src = avatar;
          }
        });
      }
    } catch (_) {} finally {
      isHydratingMobileAcc = false;
    }
    if (typeof window.syncLocalAccountUI === 'function') {
      try { window.syncLocalAccountUI(); } catch (_) {}
    }
    requestAnimationFrame(syncMobileNicknameInputWidth);
  }
  window.hydrateMobileAccountUI = hydrateMobileAccountUI;

  function openSettingsUniversal(cat) {
    syncSettingsViewDOM();
    const viewSettings = document.getElementById('view-settings');
    const settingsNav = document.getElementById('settings-nav');
    if (!viewSettings) return;

    clearMobileSettingsTimers();
    cancelActiveMobileNavTransition();
    setInactiveViewInert(viewSettings, false);

    hydrateMobileAccountUI();

    if (isMobile()) {
      if (typeof window.resetSettingsSearch === 'function') window.resetSettingsSearch();
      stripDesktopSettings();
      enhanceMobileSettingsNav();
      syncMobileAccountSubtitle();
      document.querySelectorAll('.content-view').forEach(v => {
        if (v !== viewSettings) v.classList.remove('active');
      });
      setInactiveViewInert(viewSettings, false);
      viewSettings.classList.remove('hidden', 'm-settings-exit', 'm-subpage-closing', 'mobile-settings-searching', 'searching');
      viewSettings.classList.add('active', 'm-settings-enter');
      setTimeout(() => viewSettings.classList.remove('m-settings-enter'), 260);
      viewSettings.classList.remove('modal-open');
      if (window.state) {
        if (window.state.currentView !== 'settings') {
          window.state.previousView = window.state.currentView || 'discover';
        }
        window.state.currentView = 'settings';
      }
      if (window.pageNavHistory && !window.pageNavHistory.isNavigating) {
        window.pageNavHistory.push({ view: 'settings' });
      }

      if (cat) {
        viewSettings.classList.remove('m-slide-back', 'mobile-settings-searching', 'searching');
        viewSettings.classList.add('mobile-settings-subpage', 'm-slide-forward');
        setTimeout(() => viewSettings.classList.remove('m-slide-forward'), 260);
        const targetCat = (cat === 'appearance' || cat === 'overview' || cat === 'home') ? 'interface' : cat;
        const titleEl = document.getElementById('mobile-settings-subpage-title');
        if (titleEl) {
          if (targetCat === 'account') {
            titleEl.textContent = typeof window.t === 'function' ? window.t('Account') : 'Account';
          } else if (settingsNav) {
            const btn = settingsNav.querySelector(`.settings-nav-btn[data-cat="${targetCat}"]`);
            const labelSpan = btn ? (btn.querySelector('.m-set-row-title') || btn.querySelector('span:not(.account-badges-inline):not(.m-set-row-icon):not(.m-set-row-chev):not(.m-set-row-sub)')) : null;
            titleEl.textContent = labelSpan ? labelSpan.textContent.trim() : (targetCat.charAt(0).toUpperCase() + targetCat.slice(1));
          } else {
            titleEl.textContent = targetCat.charAt(0).toUpperCase() + targetCat.slice(1);
          }
        }
        if (typeof window.showSettingsCategory === 'function') {
          window.showSettingsCategory(targetCat);
        }
        const activeSec = viewSettings.querySelector(`.settings-section[data-cat="${targetCat}"]`);
        if (activeSec) applyMobileSettingsGroupCorners(activeSec);
      } else {
        viewSettings.classList.remove('mobile-settings-subpage', 'mobile-settings-searching', 'searching');
      }
      updateBottomNavActiveState('settings');
      const mainContent = document.getElementById('main-content');
      if (mainContent) mainContent.scrollTop = 0;
      window.scrollTo(0, 0);
    } else {
      viewSettings.classList.remove('mobile-settings-subpage');
      if (typeof originalOpenSettings === 'function') {
        originalOpenSettings.call(this, cat);
      }
    }
  }

  const MOBILE_SETTINGS_SOLAR_ICONS = {
    interface: '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24"><path fill="currentColor" fill-rule="evenodd" d="M2 6.63415C2 4.07478 4.07478 2 6.63415 2C9.19351 2 11.2683 4.07478 11.2683 6.63415C11.2683 9.19351 9.19351 11.2683 6.63415 11.2683C4.07478 11.2683 2 9.19351 2 6.63415Z" clip-rule="evenodd"/><path fill="currentColor" fill-rule="evenodd" d="M12.7317 17.3659C12.7317 14.8065 14.8065 12.7317 17.3659 12.7317C19.9252 12.7317 22 14.8065 22 17.3659C22 19.9252 19.9252 22 17.3659 22C14.8065 22 12.7317 19.9252 12.7317 17.3659Z" clip-rule="evenodd"/><path fill="currentColor" d="M2 17.5C2 15.3787 2 14.318 2.65901 13.659C3.31802 13 4.37868 13 6.5 13C8.62132 13 9.68198 13 10.341 13.659C11 14.318 11 15.3787 11 17.5C11 19.6213 11 20.682 10.341 21.341C9.68198 22 8.62132 22 6.5 22C4.37868 22 3.31802 22 2.65901 21.341C2 20.682 2 19.6213 2 17.5Z"/><path fill="currentColor" d="M13 6.5C13 4.37868 13 3.31802 13.659 2.65901C14.318 2 15.3787 2 17.5 2C19.6213 2 20.682 2 21.341 2.65901C22 3.31802 22 4.37868 22 6.5C22 8.62132 22 9.68198 21.341 10.341C20.682 11 19.6213 11 17.5 11C15.3787 11 14.318 11 13.659 10.341C13 9.68198 13 8.62132 13 6.5Z"/></svg>',
    theme: '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24"><path fill="currentColor" fill-rule="evenodd" d="M10 6V18C10 19.4001 10 20.1002 9.72752 20.635C9.48783 21.1054 9.10538 21.4878 8.63498 21.7275C8.1002 22 7.40013 22 6 22C4.59987 22 3.8998 22 3.36502 21.7275C2.89462 21.4878 2.51217 21.1054 2.27248 20.635C2 20.1002 2 19.4001 2 18V6C2 4.59987 2 3.8998 2.27248 3.36502C2.51217 2.89462 2.89462 2.51217 3.36502 2.27248C3.8998 2 4.59987 2 6 2C7.40013 2 8.1002 2 8.63498 2.27248C9.10538 2.51217 9.48783 2.89462 9.72752 3.36502C10 3.8998 10 4.59987 10 6ZM7 19.75C7.41421 19.75 7.75 19.4142 7.75 19C7.75 18.5858 7.41421 18.25 7 18.25H5C4.58579 18.25 4.25 18.5858 4.25 19C4.25 19.4142 4.58579 19.75 5 19.75H7Z" clip-rule="evenodd"/><path fill="currentColor" d="M19.0599 10.6144L13.2219 16.704C12.492 17.4653 12.1271 17.8459 11.8135 17.7199C11.5 17.5939 11.5 17.0666 11.5 16.0119L11.5 7.7738C11.5012 7.11381 11.7633 6.48107 12.2291 6.01357L13.2839 4.95882L13.7141 4.62987C14.7183 3.86212 15.2204 3.47825 15.7673 3.3603C16.2175 3.26322 16.6857 3.29236 17.1204 3.4445C17.6484 3.62934 18.099 4.0725 19.0003 4.95883C19.9999 5.95839 20.4997 6.45818 20.685 7.03056C20.843 7.51871 20.847 8.04366 20.6964 8.53417C20.5199 9.10931 20.0332 9.61101 19.0599 10.6144Z"/><path fill="currentColor" d="M12.7897 22H17.8994C19.2995 22 19.9996 22 20.5344 21.7275C21.0048 21.4878 21.3872 21.1054 21.6269 20.635C21.8994 20.1002 21.8994 19.4001 21.8994 18C21.8994 16.5999 21.8994 15.8998 21.6269 15.365C21.3872 14.8946 21.0048 14.5122 20.5344 14.2725C19.9996 14 19.2995 14 17.8994 14H17.6797L11.878 19.798C11.636 20.0399 11.5 20.3391 11.5 20.6813C11.5 21.3936 12.0774 22 12.7897 22Z"/></svg>',
    banners: '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24"><path fill="currentColor" d="M18 8C18 9.10457 17.1046 10 16 10C14.8954 10 14 9.10457 14 8C14 6.89543 14.8954 6 16 6C17.1046 6 18 6.89543 18 8Z"/><path fill="currentColor" fill-rule="evenodd" d="M11.9426 1.25H12.0574C14.3658 1.24999 16.1748 1.24998 17.5863 1.43975C19.031 1.63399 20.1711 2.03933 21.0659 2.93414C21.9607 3.82895 22.366 4.96897 22.5603 6.41371C22.75 7.82519 22.75 9.63423 22.75 11.9426V12.0309C22.75 13.9397 22.75 15.5023 22.6463 16.7745C22.5422 18.0531 22.3287 19.1214 21.8509 20.0087C21.6401 20.4001 21.3812 20.7506 21.0659 21.0659C20.1711 21.9607 19.031 22.366 17.5863 22.5603C16.1748 22.75 14.3658 22.75 12.0574 22.75H11.9426C9.63423 22.75 7.82519 22.75 6.41371 22.5603C4.96897 22.366 3.82895 21.9607 2.93414 21.0659C2.14086 20.2726 1.7312 19.2852 1.51335 18.0604C1.29935 16.8573 1.2602 15.3603 1.25207 13.5015C1.25 13.0287 1.25 12.5286 1.25 12.001V11.9426C1.24999 9.63424 1.24998 7.82519 1.43975 6.41371C1.63399 4.96897 2.03933 3.82895 2.93414 2.93414C3.82895 2.03933 4.96897 1.63399 6.41371 1.43975C7.82519 1.24998 9.63424 1.24999 11.9426 1.25ZM6.61358 2.92637C5.33517 3.09825 4.56445 3.42514 3.9948 3.9948C3.42514 4.56445 3.09825 5.33517 2.92637 6.61358C2.75159 7.91356 2.75 9.62178 2.75 12C2.75 12.2905 2.75 12.5715 2.75034 12.8435L3.75148 11.9675C4.66275 11.1702 6.03617 11.2159 6.89238 12.0721L11.1821 16.3618C11.8693 17.0491 12.9511 17.1428 13.7463 16.5839L14.0445 16.3744C15.1887 15.5702 16.7368 15.6634 17.7764 16.599L20.6068 19.1463C20.8917 18.548 21.0609 17.7618 21.1513 16.6527C21.2494 15.4482 21.25 13.9459 21.25 12C21.25 9.62178 21.2484 7.91356 21.0736 6.61358C20.9018 5.33517 20.5749 4.56445 20.0052 3.9948C19.4355 3.42514 18.6648 3.09825 17.3864 2.92637C16.0864 2.75159 14.3782 2.75 12 2.75C9.62178 2.75 7.91356 2.75159 6.61358 2.92637Z" clip-rule="evenodd"/></svg>',
    tracks: '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24"><path fill="currentColor" d="M10.0909 11.9629L19.3636 8.63087V14.1707C18.8126 13.8538 18.1574 13.67 17.4545 13.67C15.4964 13.67 13.9091 15.096 13.9091 16.855C13.9091 18.614 15.4964 20.04 17.4545 20.04C19.4126 20.04 21 18.614 21 16.855C21 16.855 21 16.8551 21 16.855L21 7.49236C21 6.37238 21 5.4331 20.9123 4.68472C20.8999 4.57895 20.8852 4.4738 20.869 4.37569C20.7845 3.86441 20.6352 3.38745 20.347 2.98917C20.2028 2.79002 20.024 2.61055 19.8012 2.45628C19.7594 2.42736 19.716 2.39932 19.6711 2.3722L19.6621 2.36679C18.8906 1.90553 18.0233 1.93852 17.1298 2.14305C16.2657 2.34086 15.1944 2.74368 13.8808 3.23763L11.5963 4.09656C10.9806 4.32806 10.4589 4.52419 10.0494 4.72734C9.61376 4.94348 9.23849 5.1984 8.95707 5.57828C8.67564 5.95817 8.55876 6.36756 8.50501 6.81203C8.4545 7.22978 8.45452 7.7378 8.45455 8.33743V16.1307C7.90347 15.8138 7.24835 15.63 6.54545 15.63C4.58735 15.63 3 17.056 3 18.815C3 20.574 4.58735 22 6.54545 22C8.50355 22 10.0909 20.574 10.0909 18.815C10.0909 18.815 10.0909 18.8151 10.0909 18.815L10.0909 11.9629Z"/></svg>',
    integrations: '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24"><path fill="currentColor" d="M12 2C6.47715 2 2 6.48336 2 12.0139C2 17.2918 6.07759 21.6161 11.2503 22L11.2499 15.9387C9.67737 15.5949 8.5 14.1924 8.5 12.5146V12.0139C8.5 11.4608 8.94772 11.0125 9.5 11.0125H9.75V9.0097C9.75 8.59491 10.0858 8.25866 10.5 8.25866C10.9142 8.25866 11.25 8.59491 11.25 9.0097V11.0125H12.75V9.0097C12.75 8.59491 13.0858 8.25866 13.5 8.25866C13.9142 8.25866 14.25 8.59491 14.25 9.0097V11.0125H14.5C15.0523 11.0125 15.5 11.4608 15.5 12.0139V12.5146C15.5 14.1925 14.3226 15.595 12.7499 15.9388L12.7497 22C17.9224 21.6161 22 17.2918 22 12.0139C22 6.48336 17.5228 2 12 2Z"/></svg>',
    storage: '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24"><g fill="currentColor" fill-rule="evenodd" clip-rule="evenodd"><path d="M2 7C2 5.11438 2 4.17157 2.58579 3.58579C3.17157 3 4.11438 3 6 3H18C19.8856 3 20.8284 3 21.4142 3.58579C22 4.17157 22 5.11438 22 7C22 8.88562 22 9.82843 21.4142 10.4142C20.8284 11 19.8856 11 18 11H6C4.11438 11 3.17157 11 2.58579 10.4142C2 9.82843 2 8.88562 2 7ZM6 6.25C5.58579 6.25 5.25 6.58579 5.25 7C5.25 7.41421 5.58579 7.75 6 7.75H8C8.41421 7.75 8.75 7.41421 8.75 7C8.75 6.58579 8.41421 6.25 8 6.25H6ZM10.25 7C10.25 6.58579 10.5858 6.25 11 6.25H18C18.4142 6.25 18.75 6.58579 18.75 7C18.75 7.41421 18.4142 7.75 18 7.75H11C10.5858 7.75 10.25 7.41421 10.25 7Z"/><path d="M2 17C2 15.1144 2 14.1716 2.58579 13.5858C3.17157 13 4.11438 13 6 13H18C19.8856 13 20.8284 13 21.4142 13.5858C22 14.1716 22 15.1144 22 17C22 18.8856 22 19.8284 21.4142 20.4142C20.8284 21 19.8856 21 18 21H6C4.11438 21 3.17157 21 2.58579 20.4142C2 19.8284 2 18.8856 2 17ZM6 16.25C5.58579 16.25 5.25 16.5858 5.25 17C5.25 17.4142 5.58579 17.75 6 17.75H8C8.41421 17.75 8.75 17.4142 8.75 17C8.75 16.5858 8.41421 16.25 8 16.25H6ZM10.25 17C10.25 16.5858 10.5858 16.25 11 16.25H18C18.4142 16.25 18.75 16.5858 18.75 17C18.75 17.4142 18.4142 17.75 18 17.75H11C10.5858 17.75 10.25 17.4142 10.25 17Z"/></g></svg>',
    advanced: '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24"><path fill="currentColor" d="M9.25 14C10.9069 14 12.25 15.3431 12.25 17C12.25 18.6569 10.9069 20 9.25 20C7.59315 20 6.25 18.6569 6.25 17C6.25 15.3431 7.59315 14 9.25 14Z"/><path fill="currentColor" d="M14.25 4C12.5931 4 11.25 5.34315 11.25 7C11.25 8.65685 12.5931 10 14.25 10C15.9069 10 17.25 8.65685 17.25 7C17.25 5.34315 15.9069 4 14.25 4Z"/><path fill="currentColor" d="M8.75 6.20852C9.16421 6.20852 9.5 6.54431 9.5 6.95852C9.5 7.37273 9.16421 7.70852 8.75 7.70852L1.75 7.70852C1.33579 7.70852 1 7.37273 1 6.95852C1 6.54431 1.33579 6.20852 1.75 6.20852H8.75Z"/><path fill="currentColor" d="M14.75 16.2085C14.3358 16.2085 14 16.5443 14 16.9585C14 17.3727 14.3358 17.7085 14.75 17.7085H21.75C22.1642 17.7085 22.5 17.3727 22.5 16.9585C22.5 16.5443 22.1642 16.2085 21.75 16.2085H14.75Z"/><path fill="currentColor" d="M1 16.9585C1 16.5443 1.33579 16.2085 1.75 16.2085H3.75C4.16421 16.2085 4.5 16.5443 4.5 16.9585C4.5 17.3727 4.16421 17.7085 3.75 17.7085H1.75C1.33579 17.7085 1 17.3727 1 16.9585Z"/><path fill="currentColor" d="M21.75 6.20852C22.1642 6.20852 22.5 6.54431 22.5 6.95852C22.5 7.37273 22.1642 7.70852 21.75 7.70852L19.75 7.70852C19.3358 7.70852 19 7.37273 19 6.95852C19 6.54431 19.3358 6.20852 19.75 6.20852H21.75Z"/></svg>',
    about: '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24"><path fill="currentColor" fill-rule="evenodd" d="M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12ZM12 17.75C12.4142 17.75 12.75 17.4142 12.75 17V11C12.75 10.5858 12.4142 10.25 12 10.25C11.5858 10.25 11.25 10.5858 11.25 11V17C11.25 17.4142 11.5858 17.75 12 17.75ZM12 7C12.5523 7 13 7.44772 13 8C13 8.55228 12.5523 9 12 9C11.4477 9 11 8.55228 11 8C11 7.44772 11.4477 7 12 7Z" clip-rule="evenodd"/></svg>',
    'custom-themes': '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24"><path fill="currentColor" d="M12 14C12.9428 14 13.4141 14.0001 13.707 14.293C13.9999 14.5859 14 15.0572 14 16V20C14 20.9428 13.9999 21.4141 13.707 21.707C13.4141 21.9999 12.9428 22 12 22C11.0572 22 10.5859 21.9999 10.293 21.707C10.0001 21.4141 10 20.9428 10 20V16C10 15.0572 10.0001 14.5859 10.293 14.293C10.5859 14.0001 11.0572 14 12 14Z"/><path fill="currentColor" d="M19.0693 3.75C19.4937 3.74999 19.8485 3.74957 20.1396 3.76855C20.4424 3.78832 20.7288 3.83156 21.0078 3.94141C21.7177 4.22091 22.28 4.78235 22.5596 5.49219C22.6695 5.77132 22.7117 6.05836 22.7314 6.36133C22.7504 6.65237 22.75 7.00651 22.75 7.43066V7.5752C22.7506 8.23304 22.7517 8.74594 22.5938 9.19336C22.3644 9.84285 21.8993 10.3828 21.291 10.7061C20.8719 10.9287 20.3646 11.0045 19.7139 11.1016L15.5186 11.7305C14.687 11.8552 14.1325 11.9402 13.7217 12.0557C13.3311 12.1655 13.1622 12.2792 13.0527 12.4062C12.9478 12.5281 12.8713 12.6902 12.8213 13.0107C12.5804 12.9996 12.3196 12.9999 12.0547 13H11.9453C11.7268 13 11.5115 12.9996 11.3076 13.0059C11.3758 12.4053 11.5339 11.8725 11.917 11.4277C12.292 10.9924 12.7725 10.764 13.3154 10.6113C13.8279 10.4673 14.4765 10.3698 15.249 10.2539L19.3721 9.63574C20.1999 9.51156 20.4258 9.46742 20.5869 9.38184C20.8633 9.23498 21.0744 8.98939 21.1787 8.69434C21.2395 8.52227 21.25 8.2924 21.25 7.45508C21.25 7.00055 21.2498 6.69548 21.2344 6.45898C21.2194 6.22879 21.1922 6.116 21.1631 6.04199C21.036 5.71938 20.7807 5.46394 20.458 5.33691C20.384 5.30783 20.2717 5.28062 20.042 5.26562C19.8055 5.25021 19.4996 5.25 19.0449 5.25H18.9941C19 5.03133 19 4.793 19 4.54004V4.45996C19 4.207 19 3.96867 18.9941 3.75H19.0693Z"/><path fill="currentColor" d="M15.5 2C16.4346 2 16.9019 2.00021 17.25 2.20117C17.478 2.3328 17.6672 2.52204 17.7988 2.75C17.9998 3.09808 18 3.56538 18 4.5C18 5.43462 17.9998 5.90192 17.7988 6.25C17.6672 6.47796 17.478 6.6672 17.25 6.79883C16.9019 6.99979 16.4346 7 15.5 7H8.5C7.56538 7 7.09808 6.99979 6.75 6.79883C6.52204 6.6672 6.3328 6.47796 6.20117 6.25C6.00021 5.90192 6 5.43462 6 4.5C6 3.56538 6.00021 3.09808 6.20117 2.75C6.3328 2.52204 6.52204 2.3328 6.75 2.20117C7.09808 2.00021 7.56538 2 8.5 2H15.5Z"/><path fill="currentColor" d="M5 4.45996V4.54004C4.99999 4.72169 4.9998 4.8959 5.00195 5.06055C4.84745 4.92317 4.75 4.72301 4.75 4.5C4.75001 4.27699 4.84745 4.07683 5.00195 3.93945C4.9998 4.10411 4.99999 4.2783 5 4.45996Z"/></svg>',
    plugins: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5L20.5 7.25V16.75L12 21.5L3.5 16.75V7.25L12 2.5Z"/><path d="M3.5 7.25L12 12L20.5 7.25"/><path d="M12 12V21.5"/></svg>',
    marketplace: '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24"><path fill="currentColor" fill-rule="evenodd" d="M12 1.75C14.0711 1.75 15.75 3.42893 15.75 5.5V6.51953C15.75 6.53267 15.7478 6.54562 15.7471 6.55859C16.7226 6.63408 17.407 6.80659 17.9815 7.2002C18.1704 7.32967 18.3487 7.4759 18.5127 7.63574C19.3999 8.50068 19.668 9.84386 20.2051 12.5293C20.9763 16.3852 21.3623 18.3135 20.4746 19.6797C20.314 19.9269 20.126 20.1553 19.9151 20.3613C18.7495 21.4996 16.7836 21.5 12.8516 21.5H11.1485C7.21615 21.5 5.24958 21.4997 4.08401 20.3613C3.8731 20.1553 3.68509 19.9269 3.52444 19.6797C2.63682 18.3135 3.0228 16.3852 3.79397 12.5293C4.33113 9.8435 4.59991 8.50067 5.48733 7.63574C5.65134 7.4759 5.8287 7.32968 6.01761 7.2002C6.59173 6.80679 7.27564 6.63418 8.25003 6.55859V5.5C8.25003 3.42898 9.92902 1.75007 12 1.75ZM9.00003 8.75C8.58583 8.75002 8.25003 9.0858 8.25003 9.5C8.25003 9.9142 8.58583 10.25 9.00003 10.25C9.41424 10.25 9.75003 9.91421 9.75003 9.5C9.75003 9.08579 9.41424 8.75 9.00003 8.75ZM15 8.75C14.5858 8.75002 14.25 9.0858 14.25 9.5C14.25 9.9142 14.5858 10.25 15 10.25C15.4142 10.25 15.75 9.91421 15.75 9.5C15.75 9.08579 15.4142 8.75 15 8.75ZM12 3.25C10.7574 3.25007 9.75003 4.2574 9.75003 5.5V6.50586C10.1727 6.50129 10.6369 6.5 11.1485 6.5H12.8516C13.3633 6.5 13.8273 6.50129 14.25 6.50586V5.5C14.25 4.25736 13.2427 3.25 12 3.25Z" clip-rule="evenodd"/></svg>',
    chevronRight: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5L15 12L9 19"/></svg>',
    chevronLeft: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18M6 6L18 18"/></svg>'
  };

  const MOBILE_SETTINGS_SUBTITLES = {
    interface: { en: 'Language, layout and fonts', ru: 'Язык, интерфейс и шрифты' },
    theme: { en: 'Dark mode, accent and palette', ru: 'Тема, акцент и палитра' },
    banners: { en: 'Cover backdrop, blur and fade', ru: 'Обложки, размытие и прозрачность' },
    'custom-themes': { en: 'Custom CSS stylesheets', ru: 'Пользовательские CSS-темы' },
    tracks: { en: 'Playback, lyrics and lists', ru: 'Воспроизведение, текст и списки' },
    integrations: { en: 'Import playlists and Last.fm', ru: 'Импорт плейлистов и Last.fm' },
    storage: { en: 'Cache, offline files and backups', ru: 'Кэш, офлайн-файлы и резервные копии' },
    marketplace: { en: 'Community themes catalog', ru: 'Каталог тем сообщества' },
    advanced: { en: 'Audio quality, proxy and tweaks', ru: 'Качество звука, прокси и опции' },
    about: { en: 'Version, updates and diagnostics', ru: 'Версия, обновления и логи' },
    plugins: { en: 'Extensions and scripts', ru: 'Расширения и скрипты' },
    account: { en: 'Profile, avatar and backups', ru: 'Профиль, аватар и резервные копии' }
  };

  const MOBILE_SETTINGS_GROUPS = [
    ['interface', 'theme', 'banners', 'custom-themes'],
    ['tracks', 'integrations', 'storage'],
    ['marketplace', 'advanced', 'about']
  ];

  let isEnhancingMobileSettingsNav = false;
  let isSyncingMobileAccSub = false;

  function syncMobileAccountSubtitle() {
    if (!isMobile() || isSyncingMobileAccSub) return;
    const accountBtn = document.getElementById('settings-nav-account');
    if (!accountBtn) return;
    const accSub = accountBtn.querySelector('.settings-nav-account-sub');
    if (!accSub) return;
    isSyncingMobileAccSub = true;
    try {
      if (accSub.hasAttribute('data-i18n')) accSub.removeAttribute('data-i18n');
      if (accSub.hasAttribute('data-i18n-orig')) accSub.removeAttribute('data-i18n-orig');
      if (!accSub.hasAttribute('data-i18n-fixed')) accSub.setAttribute('data-i18n-fixed', '');
      const nextAccSub = isRussianLocale() ? MOBILE_SETTINGS_SUBTITLES.account.ru : MOBILE_SETTINGS_SUBTITLES.account.en;
      if (accSub.textContent !== nextAccSub) accSub.textContent = nextAccSub;
      if (!accSub._mobileSubObserved) {
        accSub._mobileSubObserved = true;
        new MutationObserver(() => {
          if (isSyncingMobileAccSub || !isMobile()) return;
          const expected = isRussianLocale() ? MOBILE_SETTINGS_SUBTITLES.account.ru : MOBILE_SETTINGS_SUBTITLES.account.en;
          if (accSub.textContent !== expected) {
            syncMobileAccountSubtitle();
          }
        }).observe(accSub, { childList: true, characterData: true, subtree: true });
      }
    } finally {
      isSyncingMobileAccSub = false;
    }
  }
  window.syncMobileAccountSubtitle = syncMobileAccountSubtitle;

  function enhanceMobileSettingsNav(force) {
    if (!isMobile() || isEnhancingMobileSettingsNav) return;
    const settingsNav = document.getElementById('settings-nav');
    if (!settingsNav) return;
    const ru = isRussianLocale();
    const langKey = ru ? 'ru' : 'en';
    if (!force && settingsNav._mobileNavReadyLang === langKey) return;
    isEnhancingMobileSettingsNav = true;
    try {
      settingsNav.querySelectorAll('.ms-injected-icon, [class*="material-symbols"]').forEach(n => n.remove());

      const navHeader = settingsNav.querySelector('.mobile-settings-nav-header');
      const searchBox = settingsNav.querySelector('.settings-search-box');
      const accountBtn = settingsNav.querySelector('#settings-nav-account');

      const btnMap = new Map();
      settingsNav.querySelectorAll('.settings-nav-btn:not(#settings-nav-account)').forEach(btn => {
        const cat = btn.dataset.cat;
        if (!cat) return;
        btnMap.set(cat, btn);

        const iconSvg = MOBILE_SETTINGS_SOLAR_ICONS[cat] || MOBILE_SETTINGS_SOLAR_ICONS.interface;
        let iconWrap = btn.querySelector(':scope > .m-set-row-icon');
        if (!iconWrap) {
          btn.querySelectorAll(':scope > svg, :scope > i.mkt-riff-ico').forEach(el => el.remove());
          iconWrap = document.createElement('span');
          iconWrap.className = 'm-set-row-icon';
          iconWrap.setAttribute('aria-hidden', 'true');
          btn.insertBefore(iconWrap, btn.firstChild);
        }
        if (iconWrap.dataset.solarCat !== cat) {
          iconWrap.innerHTML = iconSvg;
          iconWrap.dataset.solarCat = cat;
        }

        let textWrap = btn.querySelector(':scope > .m-set-row-text');
        let titleEl = btn.querySelector('.m-set-row-title') || btn.querySelector(':scope > span:not(.m-set-row-icon):not(.m-set-row-text):not(.m-set-row-chev)');
        if (!textWrap) {
          textWrap = document.createElement('span');
          textWrap.className = 'm-set-row-text';
          if (titleEl) {
            titleEl.classList.add('m-set-row-title');
            textWrap.appendChild(titleEl);
          } else {
            titleEl = document.createElement('span');
            titleEl.className = 'm-set-row-title';
            titleEl.textContent = cat.charAt(0).toUpperCase() + cat.slice(1);
            textWrap.appendChild(titleEl);
          }
          const subEl = document.createElement('span');
          subEl.className = 'm-set-row-sub';
          textWrap.appendChild(subEl);
          iconWrap.insertAdjacentElement('afterend', textWrap);
        }
        const subNode = textWrap.querySelector('.m-set-row-sub');
        const subMap = MOBILE_SETTINGS_SUBTITLES[cat];
        if (subNode && subMap) {
          const nextSub = ru ? subMap.ru : subMap.en;
          if (subNode.textContent !== nextSub) subNode.textContent = nextSub;
        }

        let chevWrap = btn.querySelector(':scope > .m-set-row-chev');
        if (!chevWrap) {
          chevWrap = document.createElement('span');
          chevWrap.className = 'm-set-row-chev';
          chevWrap.setAttribute('aria-hidden', 'true');
          btn.appendChild(chevWrap);
        }
        if (chevWrap.dataset.solarChev !== '1' || !chevWrap.querySelector('svg')) {
          chevWrap.innerHTML = MOBILE_SETTINGS_SOLAR_ICONS.chevronRight;
          chevWrap.dataset.solarChev = '1';
        }
      });

      if (accountBtn) {
        syncMobileAccountSubtitle();
        let accChev = accountBtn.querySelector(':scope > .m-set-row-chev');
        if (!accChev) {
          accChev = document.createElement('span');
          accChev.className = 'm-set-row-chev';
          accChev.setAttribute('aria-hidden', 'true');
          accountBtn.appendChild(accChev);
        }
        if (accChev.dataset.solarChev !== '1' || !accChev.querySelector('svg')) {
          accChev.innerHTML = MOBILE_SETTINGS_SOLAR_ICONS.chevronRight;
          accChev.dataset.solarChev = '1';
        }
      }

      if (navHeader && settingsNav.firstElementChild !== navHeader) {
        settingsNav.insertBefore(navHeader, settingsNav.firstChild);
      }
      if (searchBox && navHeader && navHeader.nextElementSibling !== searchBox) {
        navHeader.insertAdjacentElement('afterend', searchBox);
      }
      let cursor = searchBox || navHeader;
      if (accountBtn && cursor && cursor.nextElementSibling !== accountBtn) {
        cursor.insertAdjacentElement('afterend', accountBtn);
      }
      if (accountBtn) cursor = accountBtn;

      const grpClasses = ['m-set-grp-first', 'm-set-grp-mid', 'm-set-grp-last', 'm-set-grp-only'];
      MOBILE_SETTINGS_GROUPS.forEach(group => {
        const visibleBtns = [];
        group.forEach(cat => {
          const btn = btnMap.get(cat);
          if (!btn) return;
          if (cursor && cursor.nextElementSibling !== btn) {
            cursor.insertAdjacentElement('afterend', btn);
          }
          cursor = btn;
          btn.classList.remove(...grpClasses);
          if (!btn.classList.contains('m-desktop-only') && btn.style.display !== 'none') {
            visibleBtns.push(btn);
          }
        });
        visibleBtns.forEach((btn, idx) => {
          if (visibleBtns.length === 1) btn.classList.add('m-set-grp-only');
          else if (idx === 0) btn.classList.add('m-set-grp-first');
          else if (idx === visibleBtns.length - 1) btn.classList.add('m-set-grp-last');
          else btn.classList.add('m-set-grp-mid');
        });
      });
      settingsNav._mobileNavReadyLang = langKey;
    } finally {
      isEnhancingMobileSettingsNav = false;
    }
  }
  window.enhanceMobileSettingsNav = enhanceMobileSettingsNav;

  function initMobileSettings() {
    syncSettingsViewDOM();
    const viewSettings = document.getElementById('view-settings');
    const settingsNav = document.getElementById('settings-nav');
    const settingsPane = document.querySelector('.settings-pane');
    if (!viewSettings || !settingsNav || !settingsPane) return;

    stripDesktopSettings();

    const closeMobileSettings = () => leaveSettingsToPreviousView();

    let navHeader = settingsNav.querySelector('.mobile-settings-nav-header');
    if (!navHeader) {
      navHeader = document.createElement('div');
      navHeader.className = 'mobile-settings-nav-header';
      navHeader.innerHTML = `
        <span class="mobile-settings-nav-title" data-i18n>Settings</span>
        <button type="button" class="mobile-settings-close-btn" id="btn-mobile-settings-close-nav" aria-label="Close Settings">
          ${MOBILE_SETTINGS_SOLAR_ICONS.close}
        </button>
      `;
      settingsNav.insertBefore(navHeader, settingsNav.firstChild);

      const closeNavBtn = navHeader.querySelector('#btn-mobile-settings-close-nav');
      if (closeNavBtn) {
        closeNavBtn.addEventListener('click', closeMobileSettings);
      }
    }

    let subHeader = settingsPane.querySelector('.mobile-settings-subpage-header');
    if (!subHeader) {
      subHeader = document.createElement('div');
      subHeader.className = 'mobile-settings-subpage-header';
      subHeader.innerHTML = `
        <button type="button" class="mobile-settings-back-btn" id="btn-mobile-settings-back" title="Back" aria-label="Back">
          ${MOBILE_SETTINGS_SOLAR_ICONS.chevronLeft}
        </button>
        <span class="mobile-settings-subpage-title" id="mobile-settings-subpage-title">Settings</span>
        <button type="button" class="mobile-settings-close-btn" id="btn-mobile-settings-close-sub" aria-label="Close Settings">
          ${MOBILE_SETTINGS_SOLAR_ICONS.close}
        </button>
      `;
      settingsPane.insertBefore(subHeader, settingsPane.firstChild);

      const backBtn = subHeader.querySelector('#btn-mobile-settings-back');
      if (backBtn) {
        backBtn.addEventListener('click', () => {
          clearMobileSettingsTimers();
          if (typeof window.resetSettingsSearch === 'function') window.resetSettingsSearch();
          viewSettings.classList.remove('m-slide-forward');
          viewSettings.classList.add('m-subpage-closing');
          settingsSubpageCloseTimer = setTimeout(() => {
            settingsSubpageCloseTimer = 0;
            viewSettings.classList.remove('mobile-settings-subpage', 'm-subpage-closing');
            viewSettings.classList.add('m-slide-back');
            settingsSubpageBackTimer = setTimeout(() => {
              settingsSubpageBackTimer = 0;
              viewSettings.classList.remove('m-slide-back');
            }, 240);
            const pane = document.querySelector('#view-settings .settings-pane');
            if (pane) pane.scrollTop = 0;
            const mainContent = document.getElementById('main-content');
            if (mainContent) mainContent.scrollTop = 0;
            window.scrollTo(0, 0);
          }, 160);
        });
      }

      const closeSubBtn = subHeader.querySelector('#btn-mobile-settings-close-sub');
      if (closeSubBtn) {
        closeSubBtn.addEventListener('click', closeMobileSettings);
      }
    }

    enhanceMobileSettingsNav();
    syncMobileAccountSubtitle();
    hydrateMobileAccountUI();

    const ctListEl = document.getElementById('custom-themes-list');
    if (ctListEl && !ctListEl._fadeObsBound) {
      ctListEl._fadeObsBound = true;
      const syncCtHint = () => {
        if (!isMobile()) return;
        const ctHint = document.querySelector('#view-settings .settings-section[data-cat="custom-themes"] .ct-head > div:first-child > div:not(.settings-section-title)');
        if (ctHint && !ctHint._mobileCompact) {
          ctHint._mobileCompact = true;
          const tr = (s) => (typeof window.t === 'function' ? window.t(s) : s);
          ctHint.textContent = tr('CSS stylesheets');
        }
      };
      let ctFadeRaf = 0;
      const runCtFades = () => {
        ctFadeRaf = 0;
        if (!isMobile() || !ctListEl || !ctListEl.isConnected) return;
        syncCtHint();
        const nodes = ctListEl.querySelectorAll('.ct-name, .ct-meta');
        const writes = [];
        for (let i = 0; i < nodes.length; i++) {
          const node = nodes[i];
          const cw = node.clientWidth;
          if (cw <= 0) continue;
          const isOver = node.scrollWidth > (cw + 1);
          if (node._lastOverflowState !== isOver) {
            writes.push([node, isOver]);
          }
        }
        for (let i = 0; i < writes.length; i++) {
          const [node, isOver] = writes[i];
          node._lastOverflowState = isOver;
          node.classList.toggle('is-overflowing', isOver);
        }
      };
      const syncCtFades = () => {
        if (!isMobile() || ctFadeRaf) return;
        ctFadeRaf = requestAnimationFrame(runCtFades);
      };
      syncCtHint();
      new MutationObserver(syncCtFades).observe(ctListEl, { childList: true, subtree: true, characterData: true });
      window.addEventListener('resize', syncCtFades, { passive: true });
      syncCtFades();
    }

    if (!window._mobileAccStorageBound) {
      window._mobileAccStorageBound = true;
      window.addEventListener('storage', (e) => {
        if (!e.key || e.key === 'riff_user_nickname' || e.key === 'riff_user_avatar') {
          hydrateMobileAccountUI();
        }
      });
    }

    if (!window._mobileSettingsLangObs && document.documentElement) {
      window._mobileSettingsLangObs = true;
      new MutationObserver(() => {
        if (isMobile()) {
          enhanceMobileSettingsNav(true);
          syncMobileAccountSubtitle();
          syncMobileSwipeDropdownUI();
          syncMobileShuffleHomeUI();
          syncMobileBottomNavCustomizerUI();
          syncMobileUiBgBlurUI();
        }
      }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    }

    const origReorder = window.reorderSettingsNav;
    window.reorderSettingsNav = function () {
      if (isMobile()) {
        enhanceMobileSettingsNav();
        syncMobileAccountSubtitle();
        return;
      }
      if (typeof origReorder === 'function') origReorder.call(this);
    };

    settingsNav.addEventListener('click', (e) => {
      if (!isMobile()) return;
      if (e.target.closest('.settings-search-box') || e.target.id === 'settings-search-input') return;
      const btn = e.target.closest('.settings-nav-btn');
      if (btn && btn.dataset.cat) {
        clearMobileSettingsTimers();
        setInactiveViewInert(viewSettings, false);
        const cat = (btn.dataset.cat === 'appearance' || btn.dataset.cat === 'overview' || btn.dataset.cat === 'home')
          ? 'interface'
          : btn.dataset.cat;
        if (viewSettings.classList.contains('mobile-settings-searching') || viewSettings.classList.contains('searching')) {
          if (typeof window.resetSettingsSearch === 'function') window.resetSettingsSearch();
        }
        viewSettings.classList.remove('mobile-settings-searching', 'm-subpage-closing', 'm-slide-back');
        viewSettings.classList.add('mobile-settings-subpage', 'm-slide-forward');
        settingsSubpageForwardTimer = setTimeout(() => {
          settingsSubpageForwardTimer = 0;
          viewSettings.classList.remove('m-slide-forward');
        }, 260);
        const titleEl = document.getElementById('mobile-settings-subpage-title');
        if (titleEl) {
          if (btn.id === 'settings-nav-account' || cat === 'account') {
            titleEl.textContent = typeof window.t === 'function' ? window.t('Account') : 'Account';
          } else {
            const labelSpan = btn.querySelector('.m-set-row-title') || btn.querySelector('span:not(.account-badges-inline):not(.m-set-row-icon):not(.m-set-row-chev):not(.m-set-row-sub)');
            titleEl.textContent = labelSpan ? labelSpan.textContent.trim() : (cat.charAt(0).toUpperCase() + cat.slice(1));
          }
        }
        if (typeof window.showSettingsCategory === 'function') {
          window.showSettingsCategory(cat);
        }
        const activeSec = viewSettings.querySelector(`.settings-section[data-cat="${cat}"]`);
        if (activeSec) applyMobileSettingsGroupCorners(activeSec);
        const pane = viewSettings.querySelector('.settings-pane');
        if (pane && pane.scrollTop !== 0) pane.scrollTop = 0;
        const mainContent = document.getElementById('main-content');
        if (mainContent && mainContent.scrollTop !== 0) mainContent.scrollTop = 0;
      }
    });

    const searchInput = document.getElementById('settings-search-input');
    const searchClear = document.getElementById('settings-search-clear');
    if (searchInput && !searchInput._mobileBound) {
      searchInput._mobileBound = true;
      const syncSettingsSearchState = () => {
        if (!isMobile()) {
          viewSettings.classList.remove('mobile-settings-searching', 'searching');
          return;
        }
        const hasQuery = Boolean(searchInput.value && searchInput.value.trim());
        if (hasQuery) {
          viewSettings.classList.remove('mobile-settings-subpage');
        }
        viewSettings.classList.toggle('mobile-settings-searching', hasQuery);
        viewSettings.classList.toggle('searching', hasQuery);
      };
      searchInput.addEventListener('input', syncSettingsSearchState);
      if (searchClear) {
        searchClear.addEventListener('click', () => {
          setTimeout(syncSettingsSearchState, 20);
        });
      }
    }

    if (!originalOpenSettings && typeof window.openSettingsModal === 'function') {
      originalOpenSettings = window.openSettingsModal;
    }
    window.openSettingsModal = openSettingsUniversal;
  }

  function stripDesktopSettings(force) {
    const viewSettings = document.getElementById('view-settings');
    if (!force && viewSettings && viewSettings._desktopSettingsStripped) return;
    const selectors = [
      '#settings-slider-scale',
      '#btn-hide-titlebar',
      '#btn-classic-sidebar',
      '#setting-desktop-shortcut',
      '#btn-tray-on-close',
      '#setting-win-media-keys',
      '#btn-multi-instance',
      '#btn-global-shortcuts',
      '#btn-open-shortcuts',
      '#setting-search-pos-row',
      '#setting-np-toolbar-pos-row',
      '#setting-np-align-row',
      '#btn-home-next-to-search',
      '#btn-no-hand-cursor',
      '#btn-compact-engine-btns',
      '#btn-hide-engine-btns',
      '#setting-sidebar-home-customizer',
      '#setting-home-layout',
      '#btn-toggle-riff-home',
      '#btn-open-css-editor',
      '#setting-css-editor',
      '#btn-choose-custom-bg',
      '#btn-remove-custom-bg',
      '#btn-choose-banner-media',
      '#btn-reset-banner-media',
      '#btn-toggle-track-banners',
      '[data-adv="banners"]',
      '[data-adv="clip_fx"]',
      '[data-adv="ui_alpha_auto"]',
      '[data-adv="mesh_follow_intensity"]',
      '[data-adv="mesh_cover_color"]',
      '[data-adv="track_credits"]',
      '[data-adv="credits_fallback"]',
      '[data-cat="plugins"]',
      '.settings-nav-btn[data-cat="plugins"]',
      '#settings-section-plugins',
      '#setting-art-font-row',
      '#setting-track-style-row',
      '#setting-yt-account',
      '#tools-row',
      '#music-folder-item',
      '#download-folder-item',
      '[data-adv="connected_audio"]'
    ];
    selectors.forEach(sel => {
      document.querySelectorAll(sel).forEach(el => {
        const row = el.closest('.setting-item') || el.closest('.settings-row') || el;
        row.classList.add('m-desktop-only');
        row.style.setProperty('display', 'none', 'important');
      });
    });
    if (viewSettings) viewSettings._desktopSettingsStripped = true;
    applyMobileSettingsGroupCorners(viewSettings || undefined);
  }

  function applyMobileSettingsGroupCorners(scopeEl) {
    if (!isMobile()) return;
    const cornerClasses = ['m-set-card-first', 'm-set-card-mid', 'm-set-card-last', 'm-set-card-only'];
    const host = scopeEl || document.getElementById('view-settings');
    if (!host) return;
    const groups = host.querySelectorAll('.m3-group');
    for (let g = 0; g < groups.length; g++) {
      const group = groups[g];
      const children = group.children;
      const visible = [];
      for (let c = 0; c < children.length; c++) {
        const item = children[c];
        if (!item.classList || !item.classList.contains('setting-item')) continue;
        const isHidden = item.classList.contains('m-desktop-only') ||
                         item.classList.contains('hidden') ||
                         item.classList.contains('settings-search-hidden') ||
                         item.style.display === 'none';
        if (isHidden) {
          for (let k = 0; k < cornerClasses.length; k++) {
            if (item.classList.contains(cornerClasses[k])) item.classList.remove(cornerClasses[k]);
          }
        } else {
          visible.push(item);
        }
      }
      const len = visible.length;
      for (let idx = 0; idx < len; idx++) {
        const item = visible[idx];
        const targetCls = len === 1
          ? 'm-set-card-only'
          : (idx === 0 ? 'm-set-card-first' : (idx === len - 1 ? 'm-set-card-last' : 'm-set-card-mid'));
        for (let k = 0; k < cornerClasses.length; k++) {
          const cls = cornerClasses[k];
          const shouldHave = cls === targetCls;
          if (item.classList.contains(cls) !== shouldHave) {
            item.classList.toggle(cls, shouldHave);
          }
        }
      }
    }
  }
  window.applyMobileSettingsGroupCorners = applyMobileSettingsGroupCorners;

  function closeNativeQueuePanel() {
    const panel = document.getElementById('np-queue-panel') || document.getElementById('queue-panel');
    if (panel && panel.classList.contains('open')) {
      const qBtn = document.getElementById('btn-toggle-queue-panel');
      if (qBtn) qBtn.click();
      else panel.classList.remove('open');
    }
  }

  function initBottomNav() {
    let topScrim = document.getElementById('mobile-top-scrim');
    if (!topScrim) {
      topScrim = document.createElement('div');
      topScrim.id = 'mobile-top-scrim';
      topScrim.setAttribute('aria-hidden', 'true');
      document.body.appendChild(topScrim);
    }

    let bottomScrim = document.getElementById('mobile-bottom-scrim');
    if (!bottomScrim) {
      bottomScrim = document.createElement('div');
      bottomScrim.id = 'mobile-bottom-scrim';
      bottomScrim.setAttribute('aria-hidden', 'true');
      document.body.appendChild(bottomScrim);
    }

    let nav = document.getElementById('mobile-bottom-nav');
    if (!nav) {
      nav = document.createElement('nav');
      nav.id = 'mobile-bottom-nav';
      nav.innerHTML = `
        <button type="button" class="mobile-nav-btn active" id="btn-mobile-nav-home" data-tab="home" aria-label="Home">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M2.5192 7.82274C2 8.77128 2 9.91549 2 12.2039V13.725C2 17.6258 2 19.5763 3.17157 20.7881C4.34315 22 6.22876 22 10 22H14C17.7712 22 19.6569 22 20.8284 20.7881C22 19.5763 22 17.6258 22 13.725V12.2039C22 9.91549 22 8.77128 21.4808 7.82274C20.9616 6.87421 20.0131 6.28551 18.116 5.10812L16.116 3.86687C14.1106 2.62229 13.1079 2 12 2C10.8921 2 9.88939 2.62229 7.88403 3.86687L5.88403 5.10813C3.98695 6.28551 3.0384 6.87421 2.5192 7.82274ZM11.25 18C11.25 18.4142 11.5858 18.75 12 18.75C12.4142 18.75 12.75 18.4142 12.75 18V15C12.75 14.5858 12.4142 14.25 12 14.25C11.5858 14.25 11.25 14.5858 11.25 15V18Z" clip-rule="evenodd"/></svg>
        </button>

        <button type="button" class="mobile-nav-btn" id="btn-mobile-nav-library" data-tab="library" aria-label="Library">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path fill="currentColor" d="M3 4.5C3 3.67157 3.67157 3 4.5 3H5.5C6.32843 3 7 3.67157 7 4.5V19.5C7 20.3284 6.32843 21 5.5 21H4.5C3.67157 21 3 20.3284 3 19.5V4.5Z"/><path fill="currentColor" d="M8.5 4.5C8.5 3.67157 9.17157 3 10 3H11C11.8284 3 12.5 3.67157 12.5 4.5V19.5C12.5 20.3284 11.8284 21 11 21H10C9.17157 21 8.5 20.3284 8.5 19.5V4.5Z"/><path fill="currentColor" d="M14.95 4.64L15.92 4.38C16.72 4.17 17.54 4.64 17.75 5.44L21.11 18.32C21.32 19.12 20.85 19.94 20.05 20.15L19.08 20.41C18.28 20.62 17.46 20.15 17.25 19.35L13.89 6.47C13.68 5.67 14.15 4.85 14.95 4.64Z"/></svg>
        </button>

        <button type="button" class="mobile-nav-btn" id="btn-mobile-nav-search" data-tab="search" aria-label="Search">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M11.5 2.75C6.66751 2.75 2.75 6.66751 2.75 11.5C2.75 16.3325 6.66751 20.25 11.5 20.25C16.3325 20.25 20.25 16.3325 20.25 11.5C20.25 6.66751 16.3325 2.75 11.5 2.75ZM1.25 11.5C1.25 5.83908 5.83908 1.25 11.5 1.25C17.1609 1.25 21.75 5.83908 21.75 11.5C21.75 14.0605 20.8111 16.4017 19.2589 18.1982L22.5303 21.4697C22.8232 21.7626 22.8232 22.2374 22.5303 22.5303C22.2374 22.8232 21.7626 22.8232 21.4697 22.5303L18.1982 19.2589C16.4017 20.8111 14.0605 21.75 11.5 21.75C5.83908 21.75 1.25 17.1609 1.25 11.5Z" clip-rule="evenodd"/></svg>
        </button>

        <button type="button" class="mobile-nav-btn" id="btn-mobile-nav-presets" data-tab="presets" aria-label="Presets">
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke-width="1.5" class="solar solar-tuning-2-bold"><path d="M9.25 14C10.9069 14 12.25 15.3431 12.25 17C12.25 18.6569 10.9069 20 9.25 20C7.59315 20 6.25 18.6569 6.25 17C6.25 15.3431 7.59315 14 9.25 14Z" fill="currentColor"/><path d="M14.25 4C12.5931 4 11.25 5.34315 11.25 7C11.25 8.65685 12.5931 10 14.25 10C15.9069 10 17.25 8.65685 17.25 7C17.25 5.34315 15.9069 4 14.25 4Z" fill="currentColor"/><path d="M8.75 6.20852C9.16421 6.20852 9.5 6.54431 9.5 6.95852C9.5 7.37273 9.16421 7.70852 8.75 7.70852L1.75 7.70852C1.33579 7.70852 1 7.37273 1 6.95852C1 6.54431 1.33579 6.20852 1.75 6.20852H8.75Z" fill="currentColor"/><path d="M14.75 16.2085C14.3358 16.2085 14 16.5443 14 16.9585C14 17.3727 14.3358 17.7085 14.75 17.7085H21.75C22.1642 17.7085 22.5 17.3727 22.5 16.9585C22.5 16.5443 22.1642 16.2085 21.75 16.2085H14.75Z" fill="currentColor"/><path d="M1 16.9585C1 16.5443 1.33579 16.2085 1.75 16.2085H3.75C4.16421 16.2085 4.5 16.5443 4.5 16.9585C4.5 17.3727 4.16421 17.7085 3.75 17.7085H1.75C1.33579 17.7085 1 17.3727 1 16.9585Z" fill="currentColor"/><path d="M21.75 6.20852C22.1642 6.20852 22.5 6.54431 22.5 6.95852C22.5 7.37273 22.1642 7.70852 21.75 7.70852L19.75 7.70852C19.3358 7.70852 19 7.37273 19 6.95852C19 6.54431 19.3358 6.20852 19.75 6.20852H21.75Z" fill="currentColor"/></svg>
        </button>

        <button type="button" class="mobile-nav-btn" id="btn-mobile-nav-queue" data-tab="queue" aria-label="Queue">
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke-width="1.5" class="solar solar-playlist-minimalistic-linear"><path d="M20 6L3 6" stroke-linecap="round" stroke="currentColor"/><path d="M10 16H3" stroke-linecap="round" stroke="currentColor"/><path d="M10 11H3" stroke-linecap="round" stroke="currentColor"/><path d="M14.25 13.5C14.25 11.604 14.25 10.656 14.6633 10.1174C14.9862 9.69661 15.4631 9.4213 15.9889 9.35206C16.662 9.26345 17.483 9.73744 19.125 10.6854C20.767 11.6334 21.588 12.1074 21.8478 12.7347C22.0507 13.2247 22.0507 13.7753 21.8478 14.2654C21.588 14.8926 20.767 15.3666 19.125 16.3146C17.483 17.2626 16.662 17.7366 15.9889 17.648C15.4631 17.5787 14.9862 17.3034 14.6633 16.8826C14.25 16.344 14.25 15.396 14.25 13.5Z" stroke-linecap="round" stroke="currentColor"/></svg>
        </button>

        <button type="button" class="mobile-nav-btn" id="btn-mobile-nav-more" data-tab="more" aria-label="More">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path fill="currentColor" d="M12 7C13.1046 7 14 6.10457 14 5C14 3.89543 13.1046 3 12 3C10.8954 3 10 3.89543 10 5C10 6.10457 10.8954 7 12 7Z"/><path fill="currentColor" d="M12 14C13.1046 14 14 13.1046 14 12C14 10.8954 13.1046 10 12 10C10.8954 10 10 10.8954 10 12C10 13.1046 10.8954 14 12 14Z"/><path fill="currentColor" d="M12 21C13.1046 21 14 20.1046 14 19C14 17.8954 13.1046 17 12 17C10.8954 17 10 17.8954 10 19C10 20.1046 10.8954 21 12 21Z"/></svg>
        </button>
      `;
      document.body.appendChild(nav);
    }

    nav.querySelectorAll('.mobile-nav-btn').forEach((b) => {
      if (b.hasAttribute('title')) b.removeAttribute('title');
      if (b.hasAttribute('data-tip')) b.removeAttribute('data-tip');
    });

    ensureMobileNavSlidingIndicator(nav);
    bindMobileNavIndicatorObservers(nav);

    const oldNavTooltip = document.getElementById('mobile-nav-tooltip');
    if (oldNavTooltip) oldNavTooltip.classList.remove('visible');
    let hideNavTip = () => {
      const tt = document.getElementById('mobile-nav-tooltip');
      if (tt) tt.classList.remove('visible');
    };
    nav._tooltipBound = true;
    nav._hideNavTip = hideNavTip;

    let moreBackdrop = document.getElementById('mobile-more-backdrop');
    if (!moreBackdrop) {
      moreBackdrop = document.createElement('div');
      moreBackdrop.id = 'mobile-more-backdrop';
      moreBackdrop.className = 'hidden';
      document.body.appendChild(moreBackdrop);
    }

    let moreMenu = document.getElementById('mobile-more-menu');
    const closeMobileMoreSheet = () => {
      if (moreMenu) {
        moreMenu.style.removeProperty('transition');
        moreMenu.style.removeProperty('transform');
        moreMenu.classList.add('hidden');
      }
      if (moreBackdrop) moreBackdrop.classList.add('hidden');
      const moreNavBtn = nav.querySelector('#btn-mobile-nav-more');
      if (moreNavBtn) moreNavBtn.classList.remove('active');
      syncMobileNavSlidingIndicator(false);
    };
    const openMobileMoreSheet = () => {
      if (moreMenu) {
        moreMenu.style.removeProperty('transition');
        moreMenu.style.removeProperty('transform');
        moreMenu.classList.remove('hidden');
      }
      if (moreBackdrop) moreBackdrop.classList.remove('hidden');
      const moreNavBtn = nav.querySelector('#btn-mobile-nav-more');
      if (moreNavBtn) moreNavBtn.classList.add('active');
      syncMobileNavSlidingIndicator(false);
    };
    window.openMobileMoreSheet = openMobileMoreSheet;
    window.closeMobileMoreSheet = closeMobileMoreSheet;

    if (!moreMenu) {
      moreMenu = document.createElement('div');
      moreMenu.id = 'mobile-more-menu';
      moreMenu.className = 'hidden';
      moreMenu.innerHTML = `
        <div class="mobile-more-sheet-handle" aria-hidden="true"></div>
        <button type="button" class="mobile-menu-item" id="btn-menu-audio-editor">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke-width="1.5" class="solar solar-playback-speed-bold"><path d="M9.60751 1.51737C10.3776 1.34229 11.1785 1.25 12 1.25C17.9371 1.25 22.75 6.06294 22.75 12C22.75 17.9371 17.9371 22.75 12 22.75C11.1785 22.75 10.3776 22.6577 9.60751 22.4826C9.2036 22.3908 8.95061 21.9889 9.04244 21.585C9.13427 21.1811 9.53614 20.9281 9.94005 21.02C10.6018 21.1704 11.2911 21.25 12 21.25C17.1086 21.25 21.25 17.1086 21.25 12C21.25 6.89137 17.1086 2.75 12 2.75C11.2911 2.75 10.6018 2.8296 9.94005 2.98004C9.53614 3.07187 9.13427 2.81888 9.04244 2.41497C8.95061 2.01106 9.2036 1.60919 9.60751 1.51737Z" fill="currentColor"/><path d="M7.31372 3.13198C7.53443 3.4825 7.42919 3.94557 7.07868 4.16627C5.90349 4.90623 4.90623 5.90349 4.16627 7.07868C3.94556 7.42919 3.4825 7.53443 3.13198 7.31372C2.78146 7.09302 2.67623 6.62995 2.89693 6.27944C3.75646 4.91436 4.91436 3.75646 6.27943 2.89693C6.62995 2.67623 7.09302 2.78146 7.31372 3.13198Z" fill="currentColor"/><path d="M2.98004 9.94005C3.07187 9.53614 2.81888 9.13427 2.41497 9.04244C2.01106 8.95061 1.60919 9.2036 1.51737 9.60751C1.34229 10.3776 1.25 11.1785 1.25 12C1.25 12.8215 1.34229 13.6224 1.51737 14.3925C1.60919 14.7964 2.01106 15.0494 2.41497 14.9576C2.81888 14.8657 3.07187 14.4639 2.98004 14.06C2.8296 13.3982 2.75 12.7089 2.75 12C2.75 11.2911 2.8296 10.6018 2.98004 9.94005Z" fill="currentColor"/><path d="M3.13198 16.6863C3.4825 16.4656 3.94557 16.5708 4.16627 16.9213C4.90623 18.0965 5.90349 19.0938 7.07868 19.8337C7.42919 20.0544 7.53443 20.5175 7.31372 20.868C7.09302 21.2185 6.62995 21.3238 6.27944 21.1031C4.91436 20.2435 3.75646 19.0856 2.89693 17.7206C2.67623 17.37 2.78146 16.907 3.13198 16.6863Z" fill="currentColor"/><path d="M15.4137 10.941C16.1954 11.4026 16.1954 12.5974 15.4137 13.059L10.6935 15.8458C9.93371 16.2944 9 15.7105 9 14.7868V9.21316C9 8.28947 9.93371 7.70561 10.6935 8.15419L15.4137 10.941Z" fill="currentColor"/></svg>
          <span data-i18n>Audio Editor</span>
        </button>
        <button type="button" class="mobile-menu-item" id="btn-menu-equalizer">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path fill="currentColor" d="M16.959 9.75C16.5448 9.75 16.209 9.41421 16.209 9L16.209 2C16.209 1.58579 16.5448 1.25 16.959 1.25C17.3732 1.25 17.709 1.58579 17.709 2L17.709 9C17.709 9.41421 17.3732 9.75 16.959 9.75Z"/><path fill="currentColor" d="M7 12.5C5.34315 12.5 4 11.1569 4 9.5C4 7.84315 5.34315 6.5 7 6.5C8.65685 6.5 10 7.84315 10 9.5C10 11.1569 8.65685 12.5 7 12.5Z"/><path fill="currentColor" d="M17 11.5C15.3431 11.5 14 12.8431 14 14.5C14 16.1569 15.3431 17.5 17 17.5C18.6569 17.5 20 16.1569 20 14.5C20 12.8431 18.6569 11.5 17 11.5Z"/><path fill="currentColor" d="M6.20901 15C6.20901 14.5858 6.5448 14.25 6.95901 14.25C7.37322 14.25 7.70901 14.5858 7.70901 15V22C7.70901 22.4142 7.37322 22.75 6.95901 22.75C6.5448 22.75 6.20901 22.4142 6.20901 22V15Z"/><path fill="currentColor" d="M16.959 22.75C16.5448 22.75 16.209 22.4142 16.209 22V20C16.209 19.5858 16.5448 19.25 16.959 19.25C17.3732 19.25 17.709 19.5858 17.709 20V22C17.709 22.4142 17.3732 22.75 16.959 22.75Z"/><path fill="currentColor" d="M6.20901 2C6.20901 1.58579 6.5448 1.25 6.95901 1.25C7.37322 1.25 7.70901 1.58579 7.70901 2V4C7.70901 4.41421 7.37322 4.75 6.95901 4.75C6.5448 4.75 6.20901 4.41421 6.20901 4V2Z"/></svg>
          <span data-i18n>Equalizer</span>
        </button>
        <button type="button" class="mobile-menu-item" id="btn-menu-sleep-timer">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path fill="currentColor" d="M12 22C17.5228 22 22 17.5228 22 12C22 11.5373 21.3065 11.4608 21.0672 11.8568C19.9289 13.7406 17.8615 15 15.5 15C11.9101 15 9 12.0899 9 8.5C9 6.13845 10.2594 4.07105 12.1432 2.93276C12.5392 2.69347 12.4627 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z"/></svg>
          <span data-i18n>Sleep Timer</span>
        </button>
        <button type="button" class="mobile-menu-item" id="btn-menu-settings">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M14.2788 2.15224C13.9085 2 13.439 2 12.5 2C11.561 2 11.0915 2 10.7212 2.15224C10.2274 2.35523 9.83509 2.74458 9.63056 3.23463C9.53719 3.45834 9.50065 3.7185 9.48635 4.09799C9.46534 4.65568 9.17716 5.17189 8.69017 5.45093C8.20318 5.72996 7.60864 5.71954 7.11149 5.45876C6.77318 5.2813 6.52789 5.18262 6.28599 5.15102C5.75609 5.08178 5.22018 5.22429 4.79616 5.5472C4.47814 5.78938 4.24339 6.1929 3.7739 6.99993C3.30441 7.80697 3.06967 8.21048 3.01735 8.60491C2.94758 9.1308 3.09118 9.66266 3.41655 10.0835C3.56506 10.2756 3.77377 10.437 4.0977 10.639C4.57391 10.936 4.88032 11.4419 4.88029 12C4.88026 12.5581 4.57386 13.0639 4.0977 13.3608C3.77372 13.5629 3.56497 13.7244 3.41645 13.9165C3.09108 14.3373 2.94749 14.8691 3.01725 15.395C3.06957 15.7894 3.30432 16.193 3.7738 17C4.24329 17.807 4.47804 18.2106 4.79606 18.4527C5.22008 18.7756 5.75599 18.9181 6.28589 18.8489C6.52778 18.8173 6.77305 18.7186 7.11133 18.5412C7.60852 18.2804 8.2031 18.27 8.69012 18.549C9.17714 18.8281 9.46533 19.3443 9.48635 19.9021C9.50065 20.2815 9.53719 20.5417 9.63056 20.7654C9.83509 21.2554 10.2274 21.6448 10.7212 21.8478C11.0915 22 11.561 22 12.5 22C13.439 22 13.9085 22 14.2788 21.8478C14.7726 21.6448 15.1649 21.2554 15.3694 20.7654C15.4628 20.5417 15.4994 20.2815 15.5137 19.902C15.5347 19.3443 15.8228 18.8281 16.3098 18.549C16.7968 18.2699 17.3914 18.2804 17.8886 18.5412C18.2269 18.7186 18.4721 18.8172 18.714 18.8488C19.2439 18.9181 19.7798 18.7756 20.2038 18.4527C20.5219 18.2105 20.7566 17.807 21.2261 16.9999C21.6956 16.1929 21.9303 15.7894 21.9827 15.395C22.0524 14.8691 21.9088 14.3372 21.5835 13.9164C21.4349 13.7243 21.2262 13.5628 20.9022 13.3608C20.4261 13.0639 20.1197 12.558 20.1197 11.9999C20.1197 11.4418 20.4261 10.9361 20.9022 10.6392C21.2263 10.4371 21.435 10.2757 21.5836 10.0835C21.9089 9.66273 22.0525 9.13087 21.9828 8.60497C21.9304 8.21055 21.6957 7.80703 21.2262 7C20.7567 6.19297 20.522 5.78945 20.2039 5.54727C19.7799 5.22436 19.244 5.08185 18.7141 5.15109C18.4722 5.18269 18.2269 5.28136 17.8887 5.4588C17.3915 5.71959 16.7969 5.73002 16.3099 5.45096C15.8229 5.17191 15.5347 4.65566 15.5136 4.09794C15.4993 3.71848 15.4628 3.45833 15.3694 3.23463C15.1649 2.74458 14.7726 2.35523 14.2788 2.15224ZM12.5 15C14.1695 15 15.5228 13.6569 15.5228 12C15.5228 10.3431 14.1695 9 12.5 9C10.8305 9 9.47716 10.3431 9.47716 12C9.47716 13.6569 10.8305 15 12.5 15Z" clip-rule="evenodd"/></svg>
          <span data-i18n>Settings</span>
        </button>
      `;
      document.body.appendChild(moreMenu);

      const openSheetModal = (modalId, closeBtnId, onAfterOpen) => {
        const modal = document.getElementById(modalId);
        if (!modal) return;
        modal.classList.remove('hidden');
        modal.style.display = 'flex';
        if (typeof window.openModal === 'function') window.openModal(modal);
        if (typeof onAfterOpen === 'function') onAfterOpen(modal);
        const cBtn = modal.querySelector('#' + closeBtnId) || modal.querySelector('.modal-close-btn');
        if (cBtn && !cBtn._mobileCloseBound) {
          cBtn._mobileCloseBound = true;
          cBtn.addEventListener('click', () => {
            modal.classList.add('hidden');
            modal.style.display = 'none';
            if (typeof window.closeModal === 'function') window.closeModal(modal);
          });
        }
      };

      const btnAudioEditor = moreMenu.querySelector('#btn-menu-audio-editor');
      if (btnAudioEditor) {
        btnAudioEditor.addEventListener('click', () => {
          closeMobileMoreSheet();
          openSheetModal('audio-settings-modal', 'btn-close-settings', () => {
            if (typeof window.syncSettingsSlidersToState === 'function') window.syncSettingsSlidersToState();
            if (typeof window.syncDialRulers === 'function') window.syncDialRulers();
            if (typeof window.syncSpeedPillsIndicator === 'function') {
              window.syncSpeedPillsIndicator(true);
              requestAnimationFrame(() => window.syncSpeedPillsIndicator(true));
              setTimeout(() => window.syncSpeedPillsIndicator(true), 80);
            }
          });
        });
      }

      const btnEqualizer = moreMenu.querySelector('#btn-menu-equalizer');
      if (btnEqualizer) {
        btnEqualizer.addEventListener('click', () => {
          closeMobileMoreSheet();
          openSheetModal('mobile-eq-modal', 'btn-close-mobile-eq', () => {
            if (typeof window.syncSettingsSlidersToState === 'function') window.syncSettingsSlidersToState();
            if (typeof window.updateSpotifyEqUI === 'function') {
              window.updateSpotifyEqUI();
              requestAnimationFrame(() => window.updateSpotifyEqUI());
            }
          });
        });
      }

      const btnSleepTimer = moreMenu.querySelector('#btn-menu-sleep-timer');
      if (btnSleepTimer) {
        btnSleepTimer.addEventListener('click', () => {
          closeMobileMoreSheet();
          openSheetModal('mobile-sleep-modal', 'btn-close-mobile-sleep');
        });
      }

      const btnSettings = moreMenu.querySelector('#btn-menu-settings');
      if (btnSettings) {
        btnSettings.addEventListener('click', () => {
          closeMobileMoreSheet();
          if (typeof window.switchView === 'function') {
            window.switchView('settings');
          } else if (typeof window.openSettingsModal === 'function') {
            window.openSettingsModal();
          }
        });
      }

      moreBackdrop.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeMobileMoreSheet();
      });

      let moreSwipeStartY = 0;
      let moreSwiping = false;
      let moreLastDy = 0;

      moreMenu.addEventListener('touchstart', (e) => {
        if (!isMobile() || moreMenu.classList.contains('hidden')) return;
        if (!e.touches || e.touches.length !== 1) return;
        moreSwipeStartY = e.touches[0].clientY;
        moreLastDy = 0;
        moreSwiping = true;
      }, { passive: true });

      moreMenu.addEventListener('touchmove', (e) => {
        if (!moreSwiping || !e.touches || e.touches.length !== 1) return;
        const dy = e.touches[0].clientY - moreSwipeStartY;
        if (dy > 6) {
          moreLastDy = dy;
          moreMenu.style.setProperty('transition', 'none', 'important');
          moreMenu.style.setProperty('transform', `translate3d(0, ${Math.round(dy)}px, 0)`, 'important');
        }
      }, { passive: true });

      const finishMoreSwipe = () => {
        if (!moreSwiping) return;
        moreSwiping = false;
        moreMenu.style.removeProperty('transition');
        moreMenu.style.removeProperty('transform');
        if (moreLastDy > 56) {
          closeMobileMoreSheet();
        }
        moreLastDy = 0;
      };

      moreMenu.addEventListener('touchend', finishMoreSwipe, { passive: true });
      moreMenu.addEventListener('touchcancel', finishMoreSwipe, { passive: true });

      document.addEventListener('click', (e) => {
        if (!moreMenu.classList.contains('hidden') && !moreMenu.contains(e.target) && !e.target.closest('#btn-mobile-nav-more')) {
          closeMobileMoreSheet();
        }
      });
    }

    const btnHome = nav.querySelector('#btn-mobile-nav-home');
    const btnSearch = nav.querySelector('#btn-mobile-nav-search');
    const btnLibrary = nav.querySelector('#btn-mobile-nav-library');
    const btnQueue = nav.querySelector('#btn-mobile-nav-queue');
    const btnPresets = nav.querySelector('#btn-mobile-nav-presets');
    const btnMore = nav.querySelector('#btn-mobile-nav-more');

    if (btnHome) {
      btnHome.addEventListener('click', () => {
        closeNativeQueuePanel();
        closeMobileMoreSheet();
        const wasCollapsed = document.body.classList.contains('mobile-bars-collapsed');
        if (wasCollapsed && typeof window.resetMobileBarsExpanded === 'function') {
          window.resetMobileBarsExpanded();
        }
        const curView = getCurrentMobileActiveView();
        if (wasCollapsed && (curView === 'discover' || curView === 'home')) {
          const mc = document.getElementById('main-content');
          if (mc && mc.scrollTop > 0) {
            mc.scrollTo({ top: 0, behavior: 'smooth' });
          }
          return;
        }
        if (typeof window.goHome === 'function') window.goHome();
        else if (typeof window.switchView === 'function') window.switchView('discover');
      });
    }

    if (btnSearch) {
      btnSearch.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeNativeQueuePanel();
        closeMobileMoreSheet();
        if (document.body.classList.contains('mobile-search-active')) {
          if (typeof window.closeMobileSearch === 'function') window.closeMobileSearch();
        } else if (typeof window.openMobileSearch === 'function') {
          window.openMobileSearch();
        }
      });
    }

    if (btnLibrary) {
      btnLibrary.addEventListener('click', () => {
        closeNativeQueuePanel();
        closeMobileMoreSheet();
        if (typeof window.switchView === 'function') window.switchView('library');
      });
    }

    if (btnQueue) {
      btnQueue.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeMobileMoreSheet();
        const qBtn = document.getElementById('btn-toggle-queue-panel');
        if (qBtn) {
          qBtn.click();
        } else {
          const panel = document.getElementById('np-queue-panel') || document.getElementById('queue-panel');
          if (panel) panel.classList.toggle('open');
        }
      });
    }

    if (btnPresets) {
      btnPresets.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        hideNavTip();
        closeNativeQueuePanel();
        closeMobileMoreSheet();
        const rd = document.getElementById('rail-drawer');
        if (rd && isMobile() && rd.parentElement !== document.body) {
          document.body.appendChild(rd);
        }
        const drawerBtn = document.getElementById('btn-toggle-presets-drawer') || document.getElementById('btn-sb-presets');
        if (drawerBtn) drawerBtn.click();
      });
    }

    if (btnMore) {
      btnMore.addEventListener('click', (e) => {
        e.stopPropagation();
        if (moreMenu && !moreMenu.classList.contains('hidden')) {
          closeMobileMoreSheet();
        } else {
          openMobileMoreSheet();
        }
      });
    }

    applyMobileBottomNavConfig();
    syncMainContentActiveView();
    syncMobileNavSlidingIndicator(true);
  }

  const MOBILE_NAV_CFG_KEY = 'riff_mobile_bottom_nav_config_v1';
  const MOBILE_NAV_TABS = [
    { key: 'home', btnId: 'btn-mobile-nav-home', locked: true, labelEn: 'Home', labelRu: 'Главная' },
    { key: 'library', btnId: 'btn-mobile-nav-library', locked: true, labelEn: 'Library', labelRu: 'Медиатека' },
    { key: 'search', btnId: 'btn-mobile-nav-search', locked: false, labelEn: 'Search', labelRu: 'Поиск' },
    { key: 'presets', btnId: 'btn-mobile-nav-presets', locked: false, labelEn: 'Presets', labelRu: 'Пресеты' },
    { key: 'queue', btnId: 'btn-mobile-nav-queue', locked: false, labelEn: 'Queue', labelRu: 'Очередь' },
    { key: 'more', btnId: 'btn-mobile-nav-more', locked: true, labelEn: 'More', labelRu: 'Ещё' }
  ];
  const MOBILE_NAV_LOCK_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M7 10V7.5C7 4.73858 9.23858 2.5 12 2.5C14.7614 2.5 17 4.73858 17 7.5V10H17.5C19.1569 10 20.5 11.3431 20.5 13V18.5C20.5 20.1569 19.1569 21.5 17.5 21.5H6.5C4.84315 21.5 3.5 20.1569 3.5 18.5V13C3.5 11.3431 4.84315 10 6.5 10H7ZM9 7.5V10H15V7.5C15 5.84315 13.6569 4.5 12 4.5C10.3431 4.5 9 5.84315 9 7.5Z"/></svg>';

  function isNavAnimationsDisabled() {
    const b = document.body;
    const d = document.documentElement;
    return Boolean(
      window.isDisableAnimations ||
      (b && (b.classList.contains('perf') || b.classList.contains('disable-animations') || b.classList.contains('force-reduced-motion') || b.classList.contains('no-nav-transition'))) ||
      (d && (d.classList.contains('disable-animations') || d.classList.contains('force-reduced-motion')))
    );
  }

  function captureNavFlipRects(container, selector) {
    const map = new Map();
    if (!container || isNavAnimationsDisabled()) return map;
    container.querySelectorAll(selector).forEach((node) => {
      const r = node.getBoundingClientRect();
      if (r.width > 1) map.set(node, r.left);
    });
    return map;
  }

  function playNavFlipSpring(beforeMap, skipNode) {
    if (!beforeMap || beforeMap.size === 0 || isNavAnimationsDisabled()) return;
    beforeMap.forEach((oldLeft, node) => {
      if (!node || !node.isConnected || node === skipNode) return;
      const newRect = node.getBoundingClientRect();
      if (newRect.width <= 1) return;
      const dx = oldLeft - newRect.left;
      if (Math.abs(dx) < 1) return;
      if (node._navFlipTimer) {
        clearTimeout(node._navFlipTimer);
        node._navFlipTimer = 0;
      }
      node.style.setProperty('transition', 'none', 'important');
      node.style.setProperty('transform', `translate3d(${dx.toFixed(1)}px, 0, 0) scale(0.92)`, 'important');
      void node.offsetWidth;
      requestAnimationFrame(() => {
        node.style.setProperty('transition', 'transform 260ms cubic-bezier(0.4, 0, 0.2, 1)', 'important');
        node.style.setProperty('transform', 'translate3d(0, 0, 0) scale(1)', 'important');
        node._navFlipTimer = setTimeout(() => {
          node._navFlipTimer = 0;
          if (!node.classList.contains('is-dragging')) {
            node.style.removeProperty('transition');
            node.style.removeProperty('transform');
          }
        }, 380);
      });
    });
  }

  function sanitizeMobileBottomNavConfig(raw) {
    const validKeys = MOBILE_NAV_TABS.map((t) => t.key);
    const lockedSet = new Set(MOBILE_NAV_TABS.filter((t) => t.locked).map((t) => t.key));
    const order = [];
    if (raw && Array.isArray(raw.order)) {
      raw.order.forEach((k) => {
        if (validKeys.includes(k) && !order.includes(k)) order.push(k);
      });
    }
    validKeys.forEach((k) => {
      if (!order.includes(k)) order.push(k);
    });
    const hidden = [];
    if (raw && Array.isArray(raw.hidden)) {
      raw.hidden.forEach((k) => {
        if (validKeys.includes(k) && !lockedSet.has(k) && !hidden.includes(k)) hidden.push(k);
      });
    }
    return { order, hidden };
  }

  function getMobileBottomNavConfig() {
    try {
      const raw = localStorage.getItem(MOBILE_NAV_CFG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const clean = sanitizeMobileBottomNavConfig(parsed);
        const lockedSet = new Set(MOBILE_NAV_TABS.filter((t) => t.locked).map((t) => t.key));
        const hadLockedHidden = Array.isArray(parsed && parsed.hidden) && parsed.hidden.some((k) => lockedSet.has(k));
        if (hadLockedHidden) {
          persistStorageValue(MOBILE_NAV_CFG_KEY, JSON.stringify(clean));
          if (typeof window.flushAsync === 'function') {
            try { window.flushAsync(); } catch (_) {}
          }
        }
        return clean;
      }
    } catch (_) {}
    return sanitizeMobileBottomNavConfig(null);
  }

  function saveMobileBottomNavConfig(cfg, animateFlip = true) {
    const clean = sanitizeMobileBottomNavConfig(cfg);
    persistStorageValue(MOBILE_NAV_CFG_KEY, JSON.stringify(clean));
    applyMobileBottomNavConfig(clean, animateFlip);
    return clean;
  }

  function getMobileNavTabIconHtml(tabKey) {
    const meta = MOBILE_NAV_TABS.find((t) => t.key === tabKey);
    if (!meta) return '';
    const realBtn = document.getElementById(meta.btnId);
    const svg = realBtn ? realBtn.querySelector('svg') : null;
    if (svg) return svg.outerHTML;
    return '';
  }

  function ensureMobileNavSlidingIndicator(nav) {
    if (!nav || nav.id !== 'mobile-bottom-nav') return null;
    let ind = nav.querySelector('.mobile-nav-sliding-indicator');
    if (!ind) {
      ind = document.createElement('span');
      ind.className = 'mobile-nav-sliding-indicator';
      ind.setAttribute('aria-hidden', 'true');
      nav.insertBefore(ind, nav.firstChild);
    } else if (ind.parentElement !== nav) {
      nav.insertBefore(ind, nav.firstChild);
    }
    return ind;
  }

  function syncMobileNavSlidingIndicator(instant = false) {
    const nav = document.getElementById('mobile-bottom-nav');
    if (!nav) return;
    const ind = ensureMobileNavSlidingIndicator(nav);
    if (!ind) return;
    const navW = nav.clientWidth;
    const navH = nav.clientHeight;
    if (navW <= 0 || navH <= 0) {
      ind.style.opacity = '0';
      return;
    }
    const activeBtn = nav.querySelector('.mobile-nav-btn.active:not(.mobile-nav-tab-hidden)');
    if (!activeBtn || activeBtn.offsetWidth <= 0) {
      ind.style.opacity = '0';
      return;
    }
    const innerH = Math.max(0, navH - 8);
    const btnLeft = activeBtn.offsetLeft;
    const btnW = activeBtn.offsetWidth;
    const pillW = Math.min(Math.max(btnW + 6, innerH + 10), Math.max(0, navW - 8));
    const btnCenter = btnLeft + btnW / 2;
    const x = Math.max(4, Math.min(navW - pillW - 4, btnCenter - pillW / 2));
    const reduced = instant ||
      !nav._indicatorPositioned ||
      document.body.classList.contains('disable-animations') ||
      document.body.classList.contains('force-reduced-motion') ||
      document.body.classList.contains('perf') ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const sig = `${pillW.toFixed(1)}|${x.toFixed(1)}|1`;
    if (nav._indicatorPositioned && ind._lastPillSig === sig) return;
    ind._lastPillSig = sig;
    if (reduced) {
      ind.classList.add('no-transition');
      ind.style.width = `${pillW.toFixed(1)}px`;
      ind.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
      ind.style.opacity = '1';
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (ind) ind.classList.remove('no-transition');
        });
      });
      nav._indicatorPositioned = true;
      return;
    }
    ind.classList.remove('no-transition');
    ind.style.width = `${pillW.toFixed(1)}px`;
    ind.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
    ind.style.opacity = '1';
  }
  window.syncMobileNavSlidingIndicator = syncMobileNavSlidingIndicator;

  function bindMobileNavIndicatorObservers(nav) {
    if (!nav || nav._indicatorObsBound) return;
    nav._indicatorObsBound = true;
    const scheduleSync = (instant = false) => {
      if (nav._indRaf) cancelAnimationFrame(nav._indRaf);
      nav._indRaf = requestAnimationFrame(() => {
        nav._indRaf = 0;
        syncMobileNavSlidingIndicator(instant);
      });
    };
    const classObs = new MutationObserver((records) => {
      for (let i = 0; i < records.length; i++) {
        const tgt = records[i].target;
        if (tgt && tgt.classList && tgt.classList.contains('mobile-nav-btn')) {
          scheduleSync(false);
          return;
        }
      }
    });
    classObs.observe(nav, { subtree: true, attributes: true, attributeFilter: ['class'] });
    let lastCollapsed = document.body.classList.contains('mobile-bars-collapsed');
    const bodyObs = new MutationObserver(() => {
      const nowCollapsed = document.body.classList.contains('mobile-bars-collapsed');
      if (nowCollapsed !== lastCollapsed) {
        lastCollapsed = nowCollapsed;
        scheduleSync(false);
      }
    });
    bodyObs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(() => scheduleSync(true));
      ro.observe(nav);
    }
    window.addEventListener('resize', () => scheduleSync(true), { passive: true });
  }

  function applyMobileBottomNavConfig(cfgArg, animateFlip = false) {
    const nav = document.getElementById('mobile-bottom-nav');
    if (!nav) return;
    ensureMobileNavSlidingIndicator(nav);
    const cfg = sanitizeMobileBottomNavConfig(cfgArg || getMobileBottomNavConfig());
    const hiddenSet = new Set(cfg.hidden);
    const beforeRects = animateFlip ? captureNavFlipRects(nav, '.mobile-nav-btn:not(.mobile-nav-tab-hidden)') : null;
    cfg.order.forEach((key) => {
      const meta = MOBILE_NAV_TABS.find((t) => t.key === key);
      if (!meta) return;
      const btn = document.getElementById(meta.btnId);
      if (!btn) return;
      const isHidden = !meta.locked && hiddenSet.has(key);
      btn.classList.toggle('mobile-nav-tab-hidden', isHidden);
      btn.setAttribute('aria-hidden', isHidden ? 'true' : 'false');
      nav.appendChild(btn);
    });
    if (animateFlip && beforeRects) {
      playNavFlipSpring(beforeRects, null);
    }
    syncMobileNavSlidingIndicator(!animateFlip);
    requestAnimationFrame(() => syncMobileNavSlidingIndicator(false));
  }
  window.applyMobileBottomNavConfig = applyMobileBottomNavConfig;

  function bindPreviewNavItemDrag(item, previewBar) {
    if (!item || item._mnavDragBound) return;
    item._mnavDragBound = true;

    item.addEventListener('pointerdown', (e) => {
      if (item.classList.contains('is-tab-hidden')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();

      const pid = e.pointerId;
      const startX = e.clientX;
      let lastX = startX;
      const slotLeft = item.offsetLeft;
      let lastSwapAt = 0;

      try { item.setPointerCapture(pid); } catch (_) {}
      item.classList.add('is-dragging');
      previewBar.classList.add('is-reordering');

      const commitOrderFromPreview = () => {
        const allOrder = Array.from(previewBar.querySelectorAll('.mnav-prev-item'))
          .map((node) => node.dataset.tabKey)
          .filter(Boolean);
        const curCfg = getMobileBottomNavConfig();
        saveMobileBottomNavConfig({ order: allOrder, hidden: curCfg.hidden }, true);
      };

      const onMove = (ev) => {
        if (ev.pointerId !== pid) return;
        if (ev.cancelable) ev.preventDefault();
        lastX = ev.clientX;
        const dx = (lastX - startX) - (item.offsetLeft - slotLeft);
        item.style.setProperty('transform', `translate3d(${dx.toFixed(1)}px, 0, 0) scale(1.14)`, 'important');

        const now = Date.now();
        if (now - lastSwapAt < 50) return;

        const visibleSiblings = Array.from(previewBar.querySelectorAll('.mnav-prev-item:not(.is-tab-hidden)'));
        const myIdx = visibleSiblings.indexOf(item);
        if (myIdx === -1) return;

        for (let i = 0; i < visibleSiblings.length; i++) {
          const sib = visibleSiblings[i];
          if (sib === item) continue;
          const r = sib.getBoundingClientRect();
          const mid = r.left + r.width / 2;
          if (i < myIdx && lastX < mid) {
            const beforeMap = captureNavFlipRects(previewBar, '.mnav-prev-item:not(.is-tab-hidden)');
            previewBar.insertBefore(item, sib);
            lastSwapAt = now;
            const newDx = (lastX - startX) - (item.offsetLeft - slotLeft);
            item.style.setProperty('transform', `translate3d(${newDx.toFixed(1)}px, 0, 0) scale(1.14)`, 'important');
            playNavFlipSpring(beforeMap, item);
            commitOrderFromPreview();
            try { if (navigator.vibrate) navigator.vibrate(10); } catch (_) {}
            break;
          } else if (i > myIdx && lastX > mid) {
            const beforeMap = captureNavFlipRects(previewBar, '.mnav-prev-item:not(.is-tab-hidden)');
            previewBar.insertBefore(item, sib.nextSibling);
            lastSwapAt = now;
            const newDx = (lastX - startX) - (item.offsetLeft - slotLeft);
            item.style.setProperty('transform', `translate3d(${newDx.toFixed(1)}px, 0, 0) scale(1.14)`, 'important');
            playNavFlipSpring(beforeMap, item);
            commitOrderFromPreview();
            try { if (navigator.vibrate) navigator.vibrate(10); } catch (_) {}
            break;
          }
        }
      };

      const onEnd = (ev) => {
        if (ev && ev.pointerId !== undefined && ev.pointerId !== pid) return;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onEnd);
        window.removeEventListener('pointercancel', onEnd);
        try { item.releasePointerCapture(pid); } catch (_) {}
        item.classList.remove('is-dragging');
        item.style.removeProperty('transform');
        previewBar.classList.remove('is-reordering');
        commitOrderFromPreview();
        renderMobileBottomNavCustomizer(true);
      };

      window.addEventListener('pointermove', onMove, { passive: false });
      window.addEventListener('pointerup', onEnd, { passive: true });
      window.addEventListener('pointercancel', onEnd, { passive: true });
    });
  }

  function renderMobileBottomNavCustomizer(animatePreviewFlip = false) {
    const previewBar = document.getElementById('mobile-nav-preview-bar');
    const visList = document.getElementById('mobile-nav-visibility-list');
    if (!previewBar || !visList) return;

    const cfg = getMobileBottomNavConfig();
    const hiddenSet = new Set(cfg.hidden);
    const ru = isRussianLocale();

    const beforeMap = animatePreviewFlip ? captureNavFlipRects(previewBar, '.mnav-prev-item:not(.is-tab-hidden)') : null;
    const existingMap = new Map();
    previewBar.querySelectorAll('.mnav-prev-item').forEach((node) => {
      if (node.dataset.tabKey) existingMap.set(node.dataset.tabKey, node);
    });

    let firstVisibleMarked = false;
    cfg.order.forEach((key) => {
      const meta = MOBILE_NAV_TABS.find((t) => t.key === key);
      if (!meta) return;
      const isHidden = !meta.locked && hiddenSet.has(key);
      let item = existingMap.get(key);
      if (!item) {
        item = document.createElement('div');
        item.className = 'mnav-prev-item';
        item.dataset.tabKey = key;
        item.setAttribute('role', 'listitem');
        item.innerHTML = getMobileNavTabIconHtml(key);
        bindPreviewNavItemDrag(item, previewBar);
      }
      item.setAttribute('aria-label', ru ? meta.labelRu : meta.labelEn);
      item.setAttribute('aria-hidden', isHidden ? 'true' : 'false');
      item.classList.toggle('is-tab-hidden', isHidden);
      const isFirstVis = !isHidden && !firstVisibleMarked;
      if (isFirstVis) firstVisibleMarked = true;
      item.classList.toggle('is-accent-sample', isFirstVis);
      previewBar.appendChild(item);
    });

    if (animatePreviewFlip && beforeMap) {
      playNavFlipSpring(beforeMap, null);
    }

    visList.innerHTML = '';
    cfg.order.forEach((key) => {
      const meta = MOBILE_NAV_TABS.find((t) => t.key === key);
      if (!meta) return;
      const isVisible = meta.locked || !hiddenSet.has(key);
      const row = document.createElement('div');
      row.className = 'mnav-vis-row' + (isVisible ? '' : ' is-hidden-tab') + (meta.locked ? ' is-locked' : '');

      const left = document.createElement('div');
      left.className = 'mnav-vis-left';
      left.innerHTML = `<span class="mnav-vis-ico" aria-hidden="true">${getMobileNavTabIconHtml(key)}</span><span class="mnav-vis-label">${escapeHtml(ru ? meta.labelRu : meta.labelEn)}</span>`;

      if (meta.locked) {
        const lockEl = document.createElement('span');
        lockEl.className = 'mnav-lock-badge';
        lockEl.setAttribute('aria-label', ru ? 'Всегда включено' : 'Always visible');
        lockEl.innerHTML = `${MOBILE_NAV_LOCK_SVG}<span>${escapeHtml(ru ? 'Закреплено' : 'Locked')}</span>`;
        row.append(left, lockEl);
      } else {
        const sw = document.createElement('button');
        sw.type = 'button';
        sw.className = 'effect-switch-btn' + (isVisible ? ' active' : '');
        sw.setAttribute('aria-pressed', isVisible ? 'true' : 'false');
        sw.setAttribute('aria-label', ru ? meta.labelRu : meta.labelEn);
        sw.innerHTML = '<span class="thumb"></span>';
        const toggleTab = (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          const cur = getMobileBottomNavConfig();
          const nextHidden = new Set(cur.hidden);
          if (nextHidden.has(key)) nextHidden.delete(key);
          else nextHidden.add(key);
          saveMobileBottomNavConfig({ order: cur.order, hidden: Array.from(nextHidden) }, true);
          renderMobileBottomNavCustomizer(true);
        };
        sw.addEventListener('click', toggleTab);
        row.addEventListener('click', toggleTab);
        row.append(left, sw);
      }

      visList.appendChild(row);
    });
  }

  function syncMobileBottomNavCustomizerUI() {
    const titleEl = document.getElementById('mnav-cust-title');
    const hintEl = document.getElementById('mnav-cust-hint');
    const resetBtn = document.getElementById('btn-mnav-reset');
    const ru = isRussianLocale();
    if (titleEl) titleEl.textContent = ru ? 'Нижняя навигация' : 'Bottom navigation';
    if (hintEl) hintEl.textContent = ru ? 'Перетаскивайте иконки в превью для сортировки или скрывайте вкладки ниже' : 'Drag tabs in the preview to reorder or toggle visibility below';
    if (resetBtn) resetBtn.textContent = ru ? 'Сброс' : 'Reset';
    renderMobileBottomNavCustomizer();
  }

  function initMobileBottomNavCustomizer() {
    const wrap = document.getElementById('setting-mobile-bottom-nav-customizer');
    if (!wrap) return;
    const resetBtn = document.getElementById('btn-mnav-reset');
    if (resetBtn && !resetBtn._mnavResetBound) {
      resetBtn._mnavResetBound = true;
      resetBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        saveMobileBottomNavConfig({
          order: MOBILE_NAV_TABS.map((t) => t.key),
          hidden: []
        }, true);
        renderMobileBottomNavCustomizer(true);
      });
    }
    syncMobileBottomNavCustomizerUI();
  }

  function syncMobileUiBgBlurUI() {
    applyMobileUiBgBlurState();
    const ru = isRussianLocale();
    const titleEl = document.getElementById('ui-bg-blur-title');
    const hintEl = document.getElementById('ui-bg-blur-hint');
    if (titleEl) titleEl.textContent = ru ? 'Размытие фона' : 'Background blur';
    if (hintEl) {
      hintEl.textContent = ru
        ? 'Размывает фон за полупрозрачными панелями интерфейса (может вызывать лаги на слабых устройствах)'
        : 'Blurs the background behind translucent interface panels (may cause lag on some devices)';
    }
  }

  function initMobileUiBgBlurSetting() {
    const btn = document.getElementById('btn-ui-bg-blur');
    syncMobileUiBgBlurUI();
    if (!btn || btn._uiBgBlurBound) return;
    btn._uiBgBlurBound = true;
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const next = localStorage.getItem('riff_ui_bg_blur') !== '1';
      persistStorageValue('riff_ui_bg_blur', next ? '1' : '0');
      applyMobileUiBgBlurState();
    });
  }

  function observeQueuePanel() {
    let bodyObs = null;
    const checkPanel = () => {
      const panel = document.getElementById('np-queue-panel') || document.getElementById('queue-panel');
      if (!panel) return false;
      if (bodyObs) {
        bodyObs.disconnect();
        bodyObs = null;
      }
      if (panel._mobileObserved) return true;
      panel._mobileObserved = true;

      if (panel.parentElement !== document.body) {
        document.body.appendChild(panel);
      }

      let qBackdrop = document.getElementById('np-queue-backdrop');
      if (!qBackdrop) {
        qBackdrop = document.createElement('div');
        qBackdrop.id = 'np-queue-backdrop';
        qBackdrop.className = 'np-queue-backdrop';
        qBackdrop.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          closeNativeQueuePanel();
        });
      }
      if (qBackdrop.parentElement !== document.body || qBackdrop.nextElementSibling !== panel) {
        document.body.insertBefore(qBackdrop, panel);
      }

      const syncQueueBottomClearance = () => {
        if (!isMobile()) return;
        const tvkEl = document.getElementById('tv-karaoke');
        const inTvk = Boolean(tvkEl && !tvkEl.classList.contains('hidden'));
        if (panel.classList.contains('in-tvk') !== inTvk) {
          panel.classList.toggle('in-tvk', inTvk);
        }
        if (qBackdrop && qBackdrop.classList.contains('in-tvk') !== inTvk) {
          qBackdrop.classList.toggle('in-tvk', inTvk);
        }
        panel.style.removeProperty('--queue-bottom-clearance');
        if (qBackdrop) qBackdrop.style.removeProperty('--queue-backdrop-bottom');
      };

      const syncQueueNav = () => {
        const isOpen = panel.classList.contains('open');
        syncQueueBottomClearance();
        if (qBackdrop) qBackdrop.classList.toggle('open', isOpen);
        const tvkQueueBtn = document.getElementById('btn-tvk-queue');
        if (tvkQueueBtn) tvkQueueBtn.classList.toggle('active', isOpen);
        const nav = document.getElementById('mobile-bottom-nav');
        if (!nav) return;
        const btnQueue = nav.querySelector('#btn-mobile-nav-queue');
        if (!btnQueue) return;
        btnQueue.classList.toggle('active', isOpen);
        if (!isOpen && window.state && window.state.currentView) {
          updateBottomNavActiveState(window.state.currentView);
        }
      };

      if (!window._riffQueueResizeBound) {
        window._riffQueueResizeBound = true;
        window.addEventListener('resize', () => {
          const p = document.getElementById('np-queue-panel') || document.getElementById('queue-panel');
          if (p && p.classList.contains('open')) syncQueueBottomClearance();
        });
      }
      if (!document.body._riffQueueBodyClassObs) {
        document.body._riffQueueBodyClassObs = new MutationObserver(() => {
          if (panel.classList.contains('open')) syncQueueBottomClearance();
        });
        document.body._riffQueueBodyClassObs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
      }

      const ensureYtmQueueLayout = () => {
        const head = panel.querySelector('.np-queue-head');
        const closeBtn = panel.querySelector('.np-queue-close');
        const autoplayBar = panel.querySelector('.np-queue-autoplay-bar');
        const radioBar = panel.querySelector('.np-queue-radio-bar');
        const qBody = panel.querySelector('.np-queue-body');
        const lang = String(localStorage.getItem('riff_ui_lang') || document.documentElement.lang || 'en').toLowerCase();
        const isRu = lang.startsWith('ru');
        const trQ = (en, ru) => (isRu ? ru : (typeof window.t === 'function' ? window.t(en) : en));
        const st = window.state || {};

        if (autoplayBar) autoplayBar.style.setProperty('display', 'none', 'important');
        if (radioBar) radioBar.style.setProperty('display', 'none', 'important');
        if (closeBtn) closeBtn.style.setProperty('display', 'none', 'important');

        if (head) {
          let handleEl = head.querySelector('.np-queue-drag-handle');
          if (!handleEl) {
            handleEl = document.createElement('div');
            handleEl.className = 'np-queue-drag-handle';
            handleEl.setAttribute('aria-hidden', 'true');
            head.insertBefore(handleEl, head.firstChild);
          }
          let topRow = head.querySelector('.np-queue-top-row');
          if (!topRow) {
            topRow = document.createElement('div');
            topRow.className = 'np-queue-top-row';
            topRow.innerHTML = `
              <div class="np-queue-title-col">
                <span class="np-queue-main-title">Queue</span>
                <span class="np-queue-sub-title"></span>
              </div>
            `;
            head.appendChild(topRow);
          }
          if (closeBtn) {
            if (closeBtn.parentElement !== topRow) {
              topRow.appendChild(closeBtn);
            }
          }

          let controlsRow = head.querySelector('.np-queue-controls-row');
          if (!controlsRow) {
            controlsRow = document.createElement('div');
            controlsRow.className = 'np-queue-controls-row';
            controlsRow.innerHTML = `
              <div class="np-queue-ctrl-group" role="group" aria-label="Queue playback controls">
                <button type="button" class="np-queue-ctrl-btn" id="btn-queue-shuffle" aria-label="Shuffle" title="Shuffle">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke-width="1.7" class="solar solar-shuffle-linear"><path d="M2 17H5.60286C7.26213 17 8.09177 17 8.77953 16.6106C9.46728 16.2212 9.89413 15.5098 10.7478 14.087L13.2522 9.91303C14.1059 8.49021 14.5327 7.7788 15.2205 7.3894C15.9082 7 16.7379 7 18.3971 7H22M20 5L22 7L20 9" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor"/><path d="M2 7H6.66762C7.28299 7 7.59068 7 7.8746 7.05526C8.51417 7.17975 9.09582 7.50908 9.53163 7.99346C9.72509 8.20848 9.88339 8.47232 10.2 9M22 17H17.3324C16.717 17 16.4093 17 16.1254 16.9447C15.4858 16.8202 14.9042 16.4909 14.4684 16.0065C14.2749 15.7915 14.1166 15.5277 13.8 15M20 19L22 17L20 15" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor"/></svg>
                </button>
                <button type="button" class="np-queue-ctrl-btn" id="btn-queue-repeat" aria-label="Repeat" title="Repeat">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" class="solar solar-repeat-bold"><path d="M8.46967 2.46967C8.76256 2.17678 9.23744 2.17678 9.53033 2.46967L11.5303 4.46967C11.7448 4.68417 11.809 5.00676 11.6929 5.28701C11.5768 5.56727 11.3033 5.75 11 5.75H9C5.54822 5.75 2.75 8.54822 2.75 12C2.75 15.4517 5.54846 18.25 9.00028 18.25H9.5C9.91421 18.25 10.25 18.5858 10.25 19C10.25 19.4142 9.91421 19.75 9.5 19.75H9.00028C4.72011 19.75 1.25 16.2802 1.25 12C1.25 7.71979 4.71979 4.25 9 4.25H9.18934L8.46967 3.53033C8.17678 3.23744 8.17678 2.76256 8.46967 2.46967ZM13.75 5C13.75 4.58579 14.0858 4.25 14.5 4.25H15C19.2802 4.25 22.75 7.71979 22.75 12C22.75 16.2802 19.2802 19.75 15 19.75H14.8107L15.5303 20.4697C15.8232 20.7626 15.8232 21.2374 15.5303 21.5303C15.2374 21.8232 14.7626 21.8232 14.4697 21.5303L12.4697 19.5303C12.2552 19.3158 12.191 18.9932 12.3071 18.713C12.4232 18.4327 12.6967 18.25 13 18.25H15C18.4518 18.25 21.25 15.4518 21.25 12C21.25 8.54822 18.4518 5.75 15 5.75H14.5C14.0858 5.75 13.75 5.41421 13.75 5Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor"/></svg>
                </button>
                <button type="button" class="np-queue-ctrl-btn" id="btn-queue-autoplay-ctrl" aria-label="Autoplay" title="Autoplay">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" class="solar solar-play-circle-linear"><circle cx="12" cy="12" r="9.25" stroke="currentColor" stroke-width="1.75"/><path d="M10.35 9.05C10.35 8.58 10.86 8.29 11.27 8.53L15.88 11.48C16.26 11.72 16.26 12.28 15.88 12.52L11.27 15.47C10.86 15.71 10.35 15.42 10.35 14.95V9.05Z" fill="currentColor"/></svg>
                </button>
              </div>
              <button type="button" class="np-queue-clear-btn" id="btn-queue-clear" aria-label="Clear queue" title="Clear queue">
                <svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="none" class="solar solar-trash-bin-minimalistic-linear"><path d="M9.17065 4C9.58249 2.83481 10.6937 2 11.9999 2C13.3062 2 14.4174 2.83481 14.8292 4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M20.5 6H3.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M18.8334 8.5L18.3735 15.3991C18.1965 18.054 18.108 19.3815 17.243 20.1907C16.378 21 15.0476 21 12.3868 21H11.6134C8.9526 21 7.6222 21 6.75719 20.1907C5.89218 19.3815 5.80368 18.054 5.62669 15.3991L5.16675 8.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M9.5 11L10 16" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M14.5 11L14 16" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>
              </button>
            `;
            head.appendChild(controlsRow);

            const btnQShuffle = controlsRow.querySelector('#btn-queue-shuffle');
            const btnQRepeat = controlsRow.querySelector('#btn-queue-repeat');
            const btnQAutoplay = controlsRow.querySelector('#btn-queue-autoplay-ctrl');
            const btnQClear = controlsRow.querySelector('#btn-queue-clear');

            ['touchstart', 'pointerdown', 'click'].forEach((evtName) => {
              controlsRow.addEventListener(evtName, (ev) => {
                ev.stopPropagation();
                queueSuppressOutsideClickUntil = Date.now() + 450;
              });
            });

            const flipUpcomingRowsInPlace = (nextQueueRowsOrder) => {
              const bodyEl = panel.querySelector('#np-queue-body');
              if (!bodyEl) return;
              const cards = Array.from(bodyEl.querySelectorAll('.np-queue-card'));
              const nextCard = cards.length > 1 ? cards[1] : null;
              if (!nextCard) return;
              const existingRows = Array.from(nextCard.querySelectorAll('.np-queue-row'));
              if (existingRows.length < 2) return;
              const reduced = (document.body.classList.contains('disable-animations') || document.body.classList.contains('force-reduced-motion') || document.body.classList.contains('perf') || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches));
              panel.classList.remove('q-entering');
              panel.classList.add('no-q-enter-anim');
              panel._isReorderingQueue = true;
              if (panel._flipCleanTimer) {
                clearTimeout(panel._flipCleanTimer);
                panel._flipCleanTimer = 0;
              }
              const lockedH = nextCard.offsetHeight;
              if (lockedH > 0) nextCard.style.minHeight = `${lockedH}px`;
              existingRows.forEach((r) => {
                r.style.transition = '';
                r.style.transform = '';
              });
              const maxFlip = Math.min(existingRows.length, 28);
              const firstTops = new Map();
              for (let i = 0; i < maxFlip; i++) {
                firstTops.set(existingRows[i], existingRows[i].getBoundingClientRect().top);
              }
              let refNode = nextCard.firstElementChild;
              for (let i = 0; i < nextQueueRowsOrder.length; i++) {
                const row = nextQueueRowsOrder[i];
                if (!row) continue;
                if (row === refNode) {
                  refNode = refNode.nextElementSibling;
                } else {
                  nextCard.insertBefore(row, refNode || null);
                }
              }
              if (reduced) {
                nextCard.style.minHeight = '';
                panel._isReorderingQueue = false;
                return;
              }
              const moved = [];
              for (let i = 0; i < maxFlip; i++) {
                const r = existingRows[i];
                const lastTop = r.getBoundingClientRect().top;
                const dy = (firstTops.get(r) || 0) - lastTop;
                if (Math.abs(dy) > 1) {
                  r.style.transition = 'none';
                  r.style.transform = `translate3d(0, ${dy.toFixed(1)}px, 0)`;
                  moved.push(r);
                }
              }
              if (moved.length === 0) {
                nextCard.style.minHeight = '';
                panel._isReorderingQueue = false;
                return;
              }
              void nextCard.offsetHeight;
              requestAnimationFrame(() => {
                moved.forEach((r) => {
                  r.style.transition = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)';
                  r.style.transform = 'translate3d(0, 0, 0)';
                });
                panel._flipCleanTimer = setTimeout(() => {
                  panel._flipCleanTimer = 0;
                  moved.forEach((r) => {
                    r.style.transition = '';
                    r.style.transform = '';
                  });
                  nextCard.style.minHeight = '';
                  panel._isReorderingQueue = false;
                }, 290);
              });
            };

            if (btnQShuffle) {
              btnQShuffle.addEventListener('click', (ev) => {
                ev.preventDefault();
                ev.stopPropagation();
                ev.stopImmediatePropagation();
                queueSuppressOutsideClickUntil = Date.now() + 500;
                const curState = window.state || {};
                const next = !curState.isShuffle;
                curState.isShuffle = next;
                localStorage.setItem('riff_shuffle', next ? '1' : '0');
                const mainShuf = document.getElementById('btn-shuffle');
                const tvkShuf = document.getElementById('btn-tvk-shuffle');
                if (mainShuf) mainShuf.classList.toggle('active', next);
                if (tvkShuf) tvkShuf.classList.toggle('active', next);
                panel.classList.remove('q-entering');
                panel.classList.add('no-q-enter-anim');
                if (typeof window.onShuffleModeChanged === 'function') {
                  try { window.onShuffleModeChanged(next); } catch (_) {}
                }
                syncQueueCtrlStates();
                if (Array.isArray(curState.queue) && curState.queue.length > curState.queueIndex + 2) {
                  const bodyEl = panel.querySelector('#np-queue-body');
                  const cards = bodyEl ? Array.from(bodyEl.querySelectorAll('.np-queue-card')) : [];
                  const nextCard = cards.length > 1 ? cards[1] : null;
                  if (nextCard) {
                    const rowNodes = Array.from(nextCard.querySelectorAll('.np-queue-row'));
                    if (rowNodes.length >= 2) {
                      const startIdx = Math.max(0, (curState.queueIndex || 0) + 1);
                      const count = Math.min(rowNodes.length, curState.queue.length - startIdx);
                      const paired = [];
                      for (let i = 0; i < count; i++) {
                        paired.push({ row: rowNodes[i], track: curState.queue[startIdx + i] });
                      }
                      for (let i = paired.length - 1; i > 0; i--) {
                        const j = Math.floor(Math.random() * (i + 1));
                        const tmp = paired[i];
                        paired[i] = paired[j];
                        paired[j] = tmp;
                      }
                      for (let i = 0; i < count; i++) {
                        curState.queue[startIdx + i] = paired[i].track;
                        paired[i].row.dataset.queueIdx = String(startIdx + i);
                      }
                      const finalOrder = [...paired.map(p => p.row), ...rowNodes.slice(count)];
                      flipUpcomingRowsInPlace(finalOrder);
                    }
                  }
                }
              });
            }
            if (btnQRepeat) {
              btnQRepeat.addEventListener('click', (ev) => {
                ev.preventDefault();
                ev.stopPropagation();
                ev.stopImmediatePropagation();
                queueSuppressOutsideClickUntil = Date.now() + 500;
                const curState = window.state || {};
                const next = !curState.isRepeat;
                curState.isRepeat = next;
                localStorage.setItem('riff_repeat', next ? '1' : '0');
                const mainRep = document.getElementById('btn-repeat');
                const tvkRep = document.getElementById('btn-tvk-repeat');
                if (mainRep) mainRep.classList.toggle('active', next);
                if (tvkRep) tvkRep.classList.toggle('active', next);
                syncQueueCtrlStates();
              });
            }
            if (btnQAutoplay) {
              btnQAutoplay.addEventListener('click', (ev) => {
                ev.preventDefault();
                ev.stopPropagation();
                ev.stopImmediatePropagation();
                queueSuppressOutsideClickUntil = Date.now() + 500;
                const curState = window.state || {};
                const curOn = (typeof window.autoplayEnabled === 'function')
                  ? Boolean(window.autoplayEnabled())
                  : (localStorage.getItem('riff_autoplay') !== '0');
                const next = !curOn;
                if (typeof window.setAdv === 'function') window.setAdv('autoplay', next);
                else localStorage.setItem('riff_autoplay', next ? '1' : '0');
                const origAutoBtn = panel.querySelector('#btn-queue-autoplay');
                if (origAutoBtn) origAutoBtn.classList.toggle('active', next);
                const sbAutoBtn = document.getElementById('btn-sb-queue-autoplay');
                if (sbAutoBtn) sbAutoBtn.classList.toggle('active', next);
                if (!next && Array.isArray(curState.queue)) {
                  curState._autoplayEpoch = (curState._autoplayEpoch || 0) + 1;
                  curState._autoplayBuffering = false;
                  const headArr = curState.queue.slice(0, (curState.queueIndex || 0) + 1);
                  const tailArr = curState.queue.slice((curState.queueIndex || 0) + 1).filter(t => !t || t._isAutoplay !== true);
                  curState.queue = [...headArr, ...tailArr];
                  curState._autoplayPool = [];
                  curState._autoplayPromise = null;
                  curState._autoplayKey = '';
                  curState._autoplayLastAttemptKey = '';
                  if (curState.isRadioQueue && !curState.myWaveActive) curState.isRadioQueue = false;
                } else if (next) {
                  curState._autoplayEpoch = (curState._autoplayEpoch || 0) + 1;
                  curState._autoplayPool = [];
                  curState._autoplayPromise = null;
                  curState._autoplayKey = '';
                  curState._autoplayLastAttemptKey = '';
                  if (typeof window.maybePrepareAutoplay === 'function') {
                    try { window.maybePrepareAutoplay(true); } catch (_) {}
                  }
                }
                if (typeof window.updateQueueBadge === 'function') window.updateQueueBadge();
                if (curState.currentView === 'queue' && typeof window.renderQueueView === 'function') window.renderQueueView();
                syncQueueCtrlStates();
              });
            }
            if (btnQClear) {
              btnQClear.addEventListener('click', (ev) => {
                ev.preventDefault();
                ev.stopPropagation();
                ev.stopImmediatePropagation();
                queueSuppressOutsideClickUntil = Date.now() + 500;
                const curState = window.state || {};
                if (curState.currentTrack && Array.isArray(curState.queue) && curState.queue.length > 0) {
                  curState.queue = [curState.currentTrack];
                  curState.queueIndex = 0;
                  curState.queueHistory = [0];
                } else {
                  curState.queue = [];
                  curState.queueIndex = -1;
                  curState.queueHistory = [];
                }
                curState._autoplayEpoch = (curState._autoplayEpoch || 0) + 1;
                curState._autoplayBuffering = false;
                curState._autoplayPool = [];
                curState._autoplayPromise = null;
                curState._autoplayKey = '';
                curState._autoplayLastAttemptKey = '';
                if (typeof window.updateQueueBadge === 'function') window.updateQueueBadge();
                if (curState.currentView === 'queue' && typeof window.renderQueueView === 'function') window.renderQueueView();
                if (typeof window.refreshQueuePanel === 'function') window.refreshQueuePanel();
              });
            }
          }

          const syncQueueCtrlStates = () => {
            const curState = window.state || {};
            const shufBtn = head.querySelector('#btn-queue-shuffle');
            const repBtn = head.querySelector('#btn-queue-repeat');
            const autoBtn = head.querySelector('#btn-queue-autoplay-ctrl');
            const origAuto = panel.querySelector('#btn-queue-autoplay');
            const autoOn = origAuto
              ? origAuto.classList.contains('active')
              : (localStorage.getItem('riff_autoplay') !== '0');
            if (shufBtn) {
              const sOn = Boolean(curState.isShuffle);
              shufBtn.classList.toggle('active', sOn);
              shufBtn.setAttribute('aria-pressed', sOn ? 'true' : 'false');
            }
            if (repBtn) {
              const rOn = Boolean(curState.isRepeat);
              repBtn.classList.toggle('active', rOn);
              repBtn.setAttribute('aria-pressed', rOn ? 'true' : 'false');
            }
            if (autoBtn) {
              const aOn = Boolean(autoOn);
              autoBtn.classList.toggle('active', aOn);
              autoBtn.setAttribute('aria-pressed', aOn ? 'true' : 'false');
            }
          };
          syncQueueCtrlStates();

          const mainTitleEl = head.querySelector('.np-queue-main-title');
          const subTitleEl = head.querySelector('.np-queue-sub-title');
          if (mainTitleEl) mainTitleEl.textContent = trQ('Queue', 'Очередь');
          if (subTitleEl) {
            const trackTitle = st.currentTrack && st.currentTrack.title ? String(st.currentTrack.title).trim() : '';
            const prefix = trQ('Now playing:', 'Сейчас играет:');
            subTitleEl.textContent = trackTitle ? `${prefix} ${trackTitle}` : '';
            subTitleEl.style.display = trackTitle ? 'block' : 'none';
            requestAnimationFrame(() => {
              if (!subTitleEl.isConnected) return;
              const cw = subTitleEl.clientWidth;
              if (cw <= 0) return;
              const isOver = subTitleEl.scrollWidth > (cw + 1);
              if (subTitleEl._lastOverflowState !== isOver) {
                subTitleEl._lastOverflowState = isOver;
                subTitleEl.classList.toggle('is-overflowing', isOver);
              }
            });
          }

          if (!head._swipeDismissBound) {
            head._swipeDismissBound = true;
            let qStartY = 0;
            let qDragging = false;
            let qLastDy = 0;
            let qDragRaf = 0;
            let qTransitionDisabled = false;
            head.addEventListener('touchstart', (ev) => {
              if (!isMobile() || !panel.classList.contains('open') || !ev.touches || ev.touches.length !== 1) return;
              qStartY = ev.touches[0].clientY;
              qLastDy = 0;
              qDragging = true;
              qTransitionDisabled = false;
            }, { passive: true });
            head.addEventListener('touchmove', (ev) => {
              if (!qDragging || !ev.touches || ev.touches.length !== 1) return;
              const dy = ev.touches[0].clientY - qStartY;
              if (dy > 4) {
                qLastDy = dy;
                if (!qDragRaf) {
                  qDragRaf = requestAnimationFrame(() => {
                    qDragRaf = 0;
                    if (!qDragging) return;
                    if (!qTransitionDisabled) {
                      qTransitionDisabled = true;
                      document.body.classList.add('is-dragging-sheet');
                      panel.classList.add('is-sheet-dragging');
                      panel.style.setProperty('transition', 'none', 'important');
                    }
                    panel.style.setProperty('transform', `translate3d(0, ${Math.round(qLastDy)}px, 0)`, 'important');
                  });
                }
              }
            }, { passive: true });
            const endHeadSwipe = () => {
              if (qDragRaf) {
                cancelAnimationFrame(qDragRaf);
                qDragRaf = 0;
              }
              if (!qDragging) return;
              qDragging = false;
              qTransitionDisabled = false;
              document.body.classList.remove('is-dragging-sheet');
              panel.classList.remove('is-sheet-dragging');
              panel.style.removeProperty('transition');
              panel.style.removeProperty('transform');
              if (qLastDy > 64) {
                closeNativeQueuePanel();
              }
              qLastDy = 0;
            };
            head.addEventListener('touchend', endHeadSwipe, { passive: true });
            head.addEventListener('touchcancel', endHeadSwipe, { passive: true });
          }
        }

        if (qBody) {
          const st = window.state || {};
          const qArr = Array.isArray(st.queue) ? st.queue : [];
          const qIdx = typeof st.queueIndex === 'number' ? st.queueIndex : -1;
          const rows = Array.from(qBody.querySelectorAll('.np-queue-row'));
          const usedIndices = new Set();

          rows.forEach((row) => {
            let resolvedIdx = -1;
            if (row.dataset.index !== undefined && row.dataset.index !== '') {
              resolvedIdx = parseInt(row.dataset.index, 10);
            } else if (row.dataset.idx !== undefined && row.dataset.idx !== '') {
              resolvedIdx = parseInt(row.dataset.idx, 10);
            }
            if (!Number.isFinite(resolvedIdx) || resolvedIdx < 0 || resolvedIdx >= qArr.length) {
              if (row.classList.contains('playing') && qIdx >= 0 && qIdx < qArr.length && !usedIndices.has(qIdx)) {
                resolvedIdx = qIdx;
              } else {
                const tEl = row.querySelector('.np-queue-title');
                const aEl = row.querySelector('.np-queue-artist');
                const rTitle = tEl ? tEl.textContent.trim() : '';
                const rArtist = aEl ? aEl.textContent.trim() : '';
                for (let i = Math.max(0, qIdx); i < qArr.length; i++) {
                  if (usedIndices.has(i)) continue;
                  const cand = qArr[i];
                  if (cand && String(cand.title || '').trim() === rTitle && String(cand.artist || '').trim() === rArtist) {
                    resolvedIdx = i;
                    break;
                  }
                }
                if (resolvedIdx === -1) {
                  for (let i = 0; i < qArr.length; i++) {
                    if (usedIndices.has(i)) continue;
                    const cand = qArr[i];
                    if (cand && String(cand.title || '').trim() === rTitle) {
                      resolvedIdx = i;
                      break;
                    }
                  }
                }
              }
            }
            if (resolvedIdx >= 0) {
              usedIndices.add(resolvedIdx);
              row.dataset.queueIdx = String(resolvedIdx);
            }
            if (row.classList.contains('playing')) {
              const artBox = row.querySelector('.np-queue-art');
              if (artBox && !artBox.querySelector('.np-queue-playing-badge')) {
                const badge = document.createElement('span');
                badge.className = 'np-queue-playing-badge';
                badge.setAttribute('aria-hidden', 'true');
                badge.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="10" width="3" height="10" rx="1.5"/><rect x="10.5" y="5" width="3" height="15" rx="1.5"/><rect x="17" y="8" width="3" height="12" rx="1.5"/></svg>';
                artBox.appendChild(badge);
              }
            } else {
              const oldBadge = row.querySelector('.np-queue-playing-badge');
              if (oldBadge) oldBadge.remove();
            }

            const rowCard = row.closest('.np-queue-card') || qBody;
            const canReorderRow = rowCard.querySelectorAll('.np-queue-row').length >= 2;
            let dragBtn = row.querySelector('.np-queue-drag-handle-btn');
            if (!dragBtn) {
              dragBtn = document.createElement('button');
              dragBtn.type = 'button';
              dragBtn.className = 'np-queue-drag-handle-btn no-drag-scroll';
              dragBtn.setAttribute('aria-label', 'Reorder track');
              dragBtn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>';
              dragBtn.addEventListener('click', (ev) => {
                ev.preventDefault();
                ev.stopPropagation();
              });
              row.appendChild(dragBtn);
            }
            dragBtn.style.display = canReorderRow ? '' : 'none';
          });

          if (!qBody._queueDragBound) {
            qBody._queueDragBound = true;
            let dragRow = null;
            let dragContainer = null;
            let dragCaptureEl = null;
            let activePointerId = null;
            let dragSiblings = [];
            let dragMids = [];
            let dragStartIdx = -1;
            let dragTargetIdx = -1;
            let dragStartY = 0;
            let dragLastY = 0;
            let dragCurrentDy = 0;
            let dragStartScrollTop = 0;
            let dragRowStride = 54;
            let dragInitCenter = 0;
            let dragMoveRaf = 0;
            let dragAutoScrollRaf = 0;
            let dragHoldTimer = 0;
            let dragPendingRow = null;
            let dragPendingPointerId = null;
            let dragPendingStartX = 0;
            let dragPendingStartY = 0;
            let dragSettleTimer = 0;
            let dragSettleCleanup = null;
            let suppressQueueRowClickUntil = 0;

            const cancelPendingHold = () => {
              if (dragHoldTimer) {
                clearTimeout(dragHoldTimer);
                dragHoldTimer = 0;
              }
              dragPendingRow = null;
              dragPendingPointerId = null;
            };

            const applyQueueDragPosition = () => {
              if (!dragRow) return;
              const scrollDelta = qBody.scrollTop - dragStartScrollTop;
              const rawDy = (dragLastY - dragStartY) + scrollDelta;
              const minDy = -(dragStartIdx * dragRowStride) - 18;
              const maxDy = ((dragSiblings.length - 1 - dragStartIdx) * dragRowStride) + 18;
              const dy = Math.max(minDy, Math.min(maxDy, rawDy));
              dragCurrentDy = dy;
              dragRow.style.transition = 'none';
              dragRow.style.transform = `translate3d(0, ${dy.toFixed(1)}px, 0) scale(1.02)`;

              const curCenter = dragInitCenter + dy;
              let newTarget = dragStartIdx;
              for (let i = 0; i < dragMids.length; i++) {
                if (dy > 0 && i > dragStartIdx && curCenter > dragMids[i]) {
                  newTarget = i;
                } else if (dy < 0 && i < dragStartIdx && curCenter < dragMids[i]) {
                  newTarget = i;
                  break;
                }
              }
              if (newTarget !== dragTargetIdx) {
                dragTargetIdx = newTarget;
                try {
                  if (navigator.vibrate) navigator.vibrate(8);
                } catch (_) {}
                dragSiblings.forEach((sib, idx) => {
                  if (sib === dragRow) return;
                  if (dragStartIdx < dragTargetIdx && idx > dragStartIdx && idx <= dragTargetIdx) {
                    sib.style.transform = `translate3d(0, -${dragRowStride}px, 0)`;
                  } else if (dragStartIdx > dragTargetIdx && idx >= dragTargetIdx && idx < dragStartIdx) {
                    sib.style.transform = `translate3d(0, ${dragRowStride}px, 0)`;
                  } else {
                    sib.style.transform = 'translate3d(0, 0px, 0)';
                  }
                });
              }
            };

            let dragBodyRect = null;
            let queueDragListenersBound = false;
            const onQueueActiveTouchMove = (ev) => {
              if (dragRow && ev.cancelable) {
                ev.preventDefault();
              }
            };
            const onQueueActivePointerMove = (ev) => {
              if (!dragRow || (activePointerId !== null && ev.pointerId !== activePointerId)) return;
              if (ev.cancelable) ev.preventDefault();
              dragLastY = ev.clientY;
              if (!dragMoveRaf) {
                dragMoveRaf = requestAnimationFrame(() => {
                  dragMoveRaf = 0;
                  applyQueueDragPosition();
                });
              }
              const qRect = dragBodyRect;
              if (qRect && (dragLastY < qRect.top + 48 || dragLastY > qRect.bottom - 48) && !dragAutoScrollRaf) {
                dragAutoScrollRaf = requestAnimationFrame(stepAutoScroll);
              }
            };
            const bindQueueDragMoveListeners = () => {
              if (queueDragListenersBound) return;
              queueDragListenersBound = true;
              qBody.addEventListener('touchmove', onQueueActiveTouchMove, { passive: false });
              window.addEventListener('pointermove', onQueueActivePointerMove, { passive: false });
            };
            const unbindQueueDragMoveListeners = () => {
              if (!queueDragListenersBound) return;
              queueDragListenersBound = false;
              qBody.removeEventListener('touchmove', onQueueActiveTouchMove, { passive: false });
              window.removeEventListener('pointermove', onQueueActivePointerMove, { passive: false });
            };

            const stepAutoScroll = () => {
              dragAutoScrollRaf = 0;
              if (!dragRow) return;
              const qRect = dragBodyRect || qBody.getBoundingClientRect();
              const edge = 48;
              let speed = 0;
              if (dragLastY < qRect.top + edge) {
                const r = Math.min(1, (qRect.top + edge - dragLastY) / edge);
                speed = -Math.max(2, Math.round(r * r * 12));
              } else if (dragLastY > qRect.bottom - edge) {
                const r = Math.min(1, (dragLastY - (qRect.bottom - edge)) / edge);
                speed = Math.max(2, Math.round(r * r * 12));
              }
              if (speed !== 0) {
                const prevScroll = qBody.scrollTop;
                qBody.scrollTop = prevScroll + speed;
                if (qBody.scrollTop !== prevScroll) {
                  applyQueueDragPosition();
                  dragAutoScrollRaf = requestAnimationFrame(stepAutoScroll);
                }
              }
            };

            const beginQueueDrag = (row, captureEl, pointerId, clientY) => {
              if (!row || !row.isConnected) return;
              if (dragSettleCleanup) dragSettleCleanup();
              const container = row.closest('.np-queue-card') || qBody;
              const siblings = Array.from(container.querySelectorAll('.np-queue-row')).filter(r => r.dataset.queueIdx !== undefined);
              if (siblings.length < 2) return;
              const startIdx = siblings.indexOf(row);
              if (startIdx === -1) return;

              dragStartIdx = startIdx;
              dragTargetIdx = startIdx;
              dragRow = row;
              dragContainer = container;
              dragCaptureEl = captureEl;
              activePointerId = pointerId;
              isQueueDragging = true;
              window._mobileQueueDragging = true;
              dragSiblings = siblings;
              dragStartY = clientY;
              dragLastY = clientY;
              dragCurrentDy = 0;
              dragStartScrollTop = qBody.scrollTop;

              const measuredStride = siblings.length >= 2 ? (siblings[1].offsetTop - siblings[0].offsetTop) : 0;
              dragRowStride = (measuredStride > 24 && measuredStride < 160) ? measuredStride : (row.offsetHeight || 54);

              const qBodyRect = qBody.getBoundingClientRect();
              dragBodyRect = qBodyRect;
              dragMids = siblings.map((r) => {
                const rect = r.getBoundingClientRect();
                return (rect.top - qBodyRect.top) + dragStartScrollTop + rect.height / 2;
              });
              dragInitCenter = dragMids[dragStartIdx];
              document.body.classList.add('is-dragging-sheet');
              bindQueueDragMoveListeners();

              if (captureEl && pointerId !== null && pointerId !== undefined) {
                try {
                  captureEl.setPointerCapture(pointerId);
                } catch (_) {}
              }

              qBody.classList.add('is-queue-dragging');
              if (dragContainer) dragContainer.classList.add('has-queue-dragging');
              dragSiblings.forEach((sib) => {
                if (sib !== dragRow) {
                  sib.classList.add('is-queue-shifting');
                  sib.style.transform = 'translate3d(0, 0px, 0)';
                }
              });
              dragRow.classList.add('is-queue-dragging');
              dragRow.style.transition = 'transform 140ms cubic-bezier(0.2, 0, 0, 1), background-color 140ms ease, opacity 140ms ease';
              dragRow.style.transform = 'translate3d(0, 0px, 0) scale(1.02)';
              try {
                if (navigator.vibrate) navigator.vibrate(14);
              } catch (_) {}
            };

            const finishQueueDrag = (ev, cancelled = false) => {
              cancelPendingHold();
              if (!dragRow) return;
              if (ev && activePointerId !== null && ev.pointerId !== undefined && ev.pointerId !== activePointerId) return;

              if (dragMoveRaf) {
                cancelAnimationFrame(dragMoveRaf);
                dragMoveRaf = 0;
              }
              if (dragAutoScrollRaf) {
                cancelAnimationFrame(dragAutoScrollRaf);
                dragAutoScrollRaf = 0;
              }

              const rowRef = dragRow;
              const containerRef = dragContainer;
              const captureRef = dragCaptureEl;
              const pidRef = activePointerId;
              const siblingsRef = dragSiblings;
              const fromV = dragStartIdx;
              const toV = cancelled ? fromV : dragTargetIdx;
              const strideRef = dragRowStride;
              const finalDy = dragCurrentDy;

              dragRow = null;
              dragContainer = null;
              dragCaptureEl = null;
              activePointerId = null;
              dragBodyRect = null;
              unbindQueueDragMoveListeners();
              document.body.classList.remove('is-dragging-sheet');
              dragSiblings = [];
              dragMids = [];
              dragStartIdx = -1;
              dragTargetIdx = -1;
              dragCurrentDy = 0;
              isQueueDragging = false;
              window._mobileQueueDragging = false;
              suppressQueueRowClickUntil = Date.now() + 320;
              queueSuppressOutsideClickUntil = Date.now() + 320;

              if (captureRef && pidRef !== null && pidRef !== undefined) {
                try {
                  captureRef.releasePointerCapture(pidRef);
                } catch (_) {}
              }

              let cleaned = false;
              const commitAndCleanup = () => {
                if (cleaned) return;
                cleaned = true;
                if (dragSettleTimer) {
                  clearTimeout(dragSettleTimer);
                  dragSettleTimer = 0;
                }
                if (dragSettleCleanup === commitAndCleanup) {
                  dragSettleCleanup = null;
                }
                qBody.classList.remove('is-queue-dragging');
                if (containerRef) containerRef.classList.remove('has-queue-dragging');
                rowRef.classList.remove('is-queue-dragging', 'is-queue-settling');
                rowRef.style.transition = '';
                rowRef.style.transform = '';
                siblingsRef.forEach((sib) => {
                  sib.classList.remove('is-queue-shifting', 'is-queue-dragging', 'is-queue-settling');
                  sib.style.transition = '';
                  sib.style.transform = '';
                });

                if (fromV !== toV && fromV >= 0 && toV >= 0 && siblingsRef[fromV] && siblingsRef[toV]) {
                  const fromQ = parseInt(siblingsRef[fromV].dataset.queueIdx, 10);
                  const toQ = parseInt(siblingsRef[toV].dataset.queueIdx, 10);
                  const st = window.state;
                  if (st && Array.isArray(st.queue) && Number.isFinite(fromQ) && Number.isFinite(toQ) && fromQ !== toQ && fromQ >= 0 && fromQ < st.queue.length && toQ >= 0 && toQ < st.queue.length) {
                    const [movedTrack] = st.queue.splice(fromQ, 1);
                    st.queue.splice(toQ, 0, movedTrack);
                    if (typeof st.queueIndex === 'number' && st.queueIndex >= 0) {
                      if (st.queueIndex === fromQ) {
                        st.queueIndex = toQ;
                      } else if (fromQ < st.queueIndex && toQ >= st.queueIndex) {
                        st.queueIndex--;
                      } else if (fromQ > st.queueIndex && toQ <= st.queueIndex) {
                        st.queueIndex++;
                      }
                    }
                    const movedNode = siblingsRef[fromV];
                    const targetNode = siblingsRef[toV];
                    if (movedNode && targetNode && movedNode.parentNode === targetNode.parentNode) {
                      if (fromV < toV) {
                        targetNode.parentNode.insertBefore(movedNode, targetNode.nextSibling);
                      } else {
                        targetNode.parentNode.insertBefore(movedNode, targetNode);
                      }
                    }
                    panel.classList.add('no-q-enter-anim');
                    if (typeof window.renderQueueView === 'function') window.renderQueueView();
                    if (typeof window.refreshQueuePanel === 'function') window.refreshQueuePanel();
                    else safeDecorateQueue();
                    setTimeout(() => {
                      if (panel) panel.classList.remove('no-q-enter-anim');
                    }, 80);
                  }
                }
              };

              if (cancelled || document.body.classList.contains('perf')) {
                commitAndCleanup();
                return;
              }

              const targetSlotDy = (toV - fromV) * strideRef;
              dragSettleCleanup = commitAndCleanup;
              rowRef.classList.add('is-queue-settling');
              rowRef.style.transition = 'transform 180ms cubic-bezier(0.2, 0, 0, 1), background-color 180ms ease, opacity 180ms ease';
              rowRef.style.transform = `translate3d(0, ${Math.round(targetSlotDy)}px, 0) scale(1)`;
              if (Math.abs(targetSlotDy - finalDy) < 1) {
                dragSettleTimer = setTimeout(commitAndCleanup, 120);
              } else {
                rowRef.addEventListener('transitionend', (tev) => {
                  if (tev.target === rowRef && tev.propertyName === 'transform') commitAndCleanup();
                }, { once: true });
                dragSettleTimer = setTimeout(commitAndCleanup, 200);
              }
            };

            qBody.addEventListener('click', (ev) => {
              if (Date.now() < suppressQueueRowClickUntil || ev.target.closest('.np-queue-drag-handle-btn')) {
                ev.preventDefault();
                ev.stopPropagation();
                ev.stopImmediatePropagation();
              }
            }, true);

            qBody.addEventListener('contextmenu', (ev) => {
              if (dragRow || dragHoldTimer || Date.now() < suppressQueueRowClickUntil) {
                ev.preventDefault();
                ev.stopPropagation();
              }
            }, true);

            qBody.addEventListener('pointerdown', (ev) => {
              if (ev.pointerType === 'mouse' && ev.button !== 0) return;
              const handleBtn = ev.target.closest('.np-queue-drag-handle-btn');
              const row = ev.target.closest('.np-queue-row');
              if (!row) return;
              if (!handleBtn && ev.target.closest('button, a, input')) return;
              if (dragSettleCleanup) dragSettleCleanup();
              const container = row.closest('.np-queue-card') || qBody;
              const siblings = Array.from(container.querySelectorAll('.np-queue-row')).filter(r => r.dataset.queueIdx !== undefined);
              if (siblings.length < 2) return;
              if (handleBtn) {
                ev.preventDefault();
                ev.stopPropagation();
                beginQueueDrag(row, handleBtn, ev.pointerId, ev.clientY);
                return;
              }
              cancelPendingHold();
              dragPendingRow = row;
              dragPendingPointerId = ev.pointerId;
              dragPendingStartX = ev.clientX;
              dragPendingStartY = ev.clientY;
              dragHoldTimer = setTimeout(() => {
                dragHoldTimer = 0;
                const targetRow = dragPendingRow;
                const pid = dragPendingPointerId;
                const sy = dragPendingStartY;
                dragPendingRow = null;
                dragPendingPointerId = null;
                if (!targetRow || !targetRow.isConnected || !panel.classList.contains('open')) return;
                if (window.getSelection) {
                  try { window.getSelection().removeAllRanges(); } catch (_) {}
                }
                beginQueueDrag(targetRow, targetRow, pid, sy);
              }, 260);
            }, true);

            window.addEventListener('pointermove', (ev) => {
              if (dragPendingRow && ev.pointerId === dragPendingPointerId) {
                if (Math.hypot(ev.clientX - dragPendingStartX, ev.clientY - dragPendingStartY) > 8) {
                  cancelPendingHold();
                }
              }
            }, { passive: true });

            window.addEventListener('pointerup', (ev) => finishQueueDrag(ev, false), { passive: true });
            window.addEventListener('pointercancel', (ev) => finishQueueDrag(ev, true), { passive: true });
            qBody.addEventListener('lostpointercapture', (ev) => finishQueueDrag(ev, false), { passive: true });
          }
        }
      };

      let isDecoratingQueue = false;
      const safeDecorateQueue = () => {
        if (isDecoratingQueue || isQueueDragging) return;
        isDecoratingQueue = true;
        try {
          ensureYtmQueueLayout();
        } finally {
          isDecoratingQueue = false;
        }
      };
      window.__riffPrepareQueueSheetOpen = safeDecorateQueue;

      const syncQueueNavYtm = () => {
        const isOpen = panel.classList.contains('open');
        const tvkEl = document.getElementById('tv-karaoke');
        const inTvk = Boolean(tvkEl && !tvkEl.classList.contains('hidden'));
        if (panel.classList.contains('in-tvk') !== inTvk) {
          panel.classList.toggle('in-tvk', inTvk);
        }
        if (qBackdrop && qBackdrop.classList.contains('open') !== isOpen) {
          qBackdrop.classList.toggle('open', isOpen);
        }
        if (qBackdrop && qBackdrop.classList.contains('in-tvk') !== inTvk) {
          qBackdrop.classList.toggle('in-tvk', inTvk);
        }
        if (isOpen) safeDecorateQueue();
        const tvkQueueBtn = document.getElementById('btn-tvk-queue');
        if (tvkQueueBtn && tvkQueueBtn.classList.contains('active') !== isOpen) {
          tvkQueueBtn.classList.toggle('active', isOpen);
        }
        const nav = document.getElementById('mobile-bottom-nav');
        if (!nav) return;
        const btnQueue = nav.querySelector('#btn-mobile-nav-queue');
        if (!btnQueue) return;
        if (isOpen) {
          nav.querySelectorAll('.mobile-nav-btn').forEach((item) => {
            if (item !== btnQueue && item.classList.contains('active')) {
              item.classList.remove('active');
            }
          });
          if (!btnQueue.classList.contains('active')) {
            btnQueue.classList.add('active');
          }
        } else {
          if (btnQueue.classList.contains('active')) {
            btnQueue.classList.remove('active');
          }
          if (window.state && window.state.currentView) {
            updateBottomNavActiveState(window.state.currentView);
          }
        }
        syncMobileNavSlidingIndicator(false);
      };

      let lastQueueOpenState = panel.classList.contains('open');
      const obs = new MutationObserver(() => {
        if (isMobile()) {
          if (panel.classList.contains('q-entering')) panel.classList.remove('q-entering');
          if (!panel.classList.contains('no-q-enter-anim')) panel.classList.add('no-q-enter-anim');
        }
        const nowOpen = panel.classList.contains('open');
        if (nowOpen === lastQueueOpenState) return;
        lastQueueOpenState = nowOpen;
        syncQueueNavYtm();
      });
      obs.observe(panel, { attributes: true, attributeFilter: ['class'] });

      const qBodyEl = panel.querySelector('.np-queue-body');
      if (qBodyEl) {
        const bodyMutObs = new MutationObserver(() => {
          if (!isDecoratingQueue && !isQueueDragging) safeDecorateQueue();
        });
        bodyMutObs.observe(qBodyEl, { childList: true, subtree: true });
      }
      safeDecorateQueue();

      document.addEventListener('click', (e) => {
        if (!isMobile() || !panel.classList.contains('open')) return;
        if (isQueueDragging || Date.now() < queueSuppressOutsideClickUntil) return;
        if (panel.contains(e.target)) return;
        if (e.target.closest('#btn-toggle-queue-panel, #btn-mobile-nav-queue, #btn-tvk-queue')) return;
        closeNativeQueuePanel();
      });

      const head = panel.querySelector('.np-queue-head');
      if (head) {
        let startY = 0;
        head.addEventListener('touchstart', (e) => {
          if (e.touches.length === 1) startY = e.touches[0].clientY;
        }, { passive: true });
        head.addEventListener('touchend', (e) => {
          if (e.changedTouches.length === 1) {
            const dy = e.changedTouches[0].clientY - startY;
            if (dy > 50) closeNativeQueuePanel();
          }
        }, { passive: true });
      }
      return true;
    };

    if (!checkPanel()) {
      bodyObs = new MutationObserver(checkPanel);
      bodyObs.observe(document.body, { childList: true, subtree: false });
    }
  }

  const mobileNavStack = [{ view: 'discover' }];
  let isMobileBackNavigating = false;
  let mobileLibFolderOpen = false;

  function isBackLayerVisible(node) {
    if (!node || !node.isConnected) return false;
    if (node.classList.contains('hidden')) return false;
    const st = typeof getComputedStyle === 'function' ? getComputedStyle(node) : null;
    if (st && (st.display === 'none' || st.visibility === 'hidden')) return false;
    return true;
  }

  function mobileNavEntryKey(entry) {
    if (!entry || !entry.view) return '';
    if (entry.view === 'playlist-detail') return 'playlist-detail:' + String(entry.id || '');
    if (entry.view === 'album') return 'album:' + String((entry.album && (entry.album.id || entry.album.title)) || '');
    if (entry.view === 'artist') return 'artist:' + String(entry.artist || '').trim().toLowerCase();
    return String(entry.view);
  }

  function getCurrentMobileActiveView() {
    const activeEl = document.querySelector('#main-content > .content-view.active') || document.querySelector('.content-view.active');
    if (activeEl && activeEl.id && activeEl.id.startsWith('view-')) {
      return activeEl.id.slice(5);
    }
    return (window.state && window.state.currentView) || 'discover';
  }

  function getCurrentMobileViewKey(viewName) {
    const v = viewName || getCurrentMobileActiveView();
    if (v === 'playlist-detail') return 'playlist-detail:' + String((window.state && window.state.currentPlaylistId) || '');
    if (v === 'album') return 'album:' + String((window.state && window.state.currentAlbum && (window.state.currentAlbum.id || window.state.currentAlbum.title)) || '');
    if (v === 'artist') return 'artist:' + String((window.state && window.state.currentArtist) || '').trim().toLowerCase();
    return String(v);
  }

  function syncPageNavHistoryFromMobile() {
    if (!window.pageNavHistory) return;
    window.pageNavHistory.stack = mobileNavStack.map((item) => ({ ...item }));
    window.pageNavHistory.index = Math.max(0, window.pageNavHistory.stack.length - 1);
    if (typeof window.pageNavHistory.updateButtons === 'function') {
      window.pageNavHistory.updateButtons();
    }
  }
  window.__syncMobileNavHistory = syncPageNavHistoryFromMobile;

  window.markMobileLibraryDirty = function () {
    mobileLibNeedsDeferredRefresh = true;
  };

  window.__updateCurrentMobilePlaylistHistoryId = function (nextPlaylistId) {
    if (!nextPlaylistId) return;
    const nextIdStr = String(nextPlaylistId);
    const top = mobileNavStack[mobileNavStack.length - 1];
    if (top && top.view === 'playlist-detail') {
      top.id = nextIdStr;
    }
    if (window.pageNavHistory && Array.isArray(window.pageNavHistory.stack)) {
      const pTop = window.pageNavHistory.stack[window.pageNavHistory.index];
      if (pTop && pTop.view === 'playlist-detail') {
        pTop.id = nextIdStr;
      }
    }
  };

  function pushMobileNavHistory(entry) {
    if (isMobileBackNavigating || !entry || !entry.view) return;
    if (entry.view === 'settings' || entry.view === 'queue' || entry.view === 'history') return;
    if (entry.view === 'discover') {
      mobileNavStack.length = 0;
      mobileNavStack.push({ view: 'discover' });
      syncPageNavHistoryFromMobile();
      return;
    }
    const key = mobileNavEntryKey(entry);
    if (!key) return;
    const top = mobileNavStack[mobileNavStack.length - 1];
    if (top && mobileNavEntryKey(top) === key) {
      syncPageNavHistoryFromMobile();
      return;
    }
    const existingIdx = mobileNavStack.findIndex((item) => mobileNavEntryKey(item) === key);
    if (existingIdx >= 0) {
      mobileNavStack.splice(existingIdx + 1);
      mobileNavStack[existingIdx] = entry;
      syncPageNavHistoryFromMobile();
      return;
    }
    if (mobileNavStack.length === 0) {
      mobileNavStack.push({ view: 'discover' });
    }
    mobileNavStack.push(entry);
    if (mobileNavStack.length > 40) {
      mobileNavStack.splice(1, mobileNavStack.length - 40);
    }
    syncPageNavHistoryFromMobile();
  }

  function isMobileNavEntryValid(entry) {
    if (!entry || !entry.view) return false;
    if (entry.view === 'playlist-detail') {
      if (!entry.id) return false;
      if (typeof window.getPlaylistById === 'function') {
        return Boolean(window.getPlaylistById(entry.id));
      }
      return true;
    }
    if (entry.view === 'album') return Boolean(entry.album && entry.album.id);
    if (entry.view === 'artist') return Boolean(entry.artist);
    return true;
  }

  function navigateToMobileHistoryEntry(entry) {
    if (!entry || !entry.view) return false;
    isMobileBackNavigating = true;
    if (window.pageNavHistory) window.pageNavHistory.isNavigating = true;
    try {
      if (entry.view === 'playlist-detail' && entry.id && typeof window.openPlaylistDetail === 'function') {
        window.openPlaylistDetail(entry.id);
      } else if (entry.view === 'album' && entry.album && typeof window.openAlbum === 'function') {
        window.openAlbum(entry.album);
      } else if (entry.view === 'artist' && entry.artist && typeof window.openArtistProfile === 'function') {
        window.openArtistProfile(entry.artist);
      } else if (entry.view === 'discover') {
        if (typeof window.switchView === 'function') window.switchView('discover');
        else if (typeof window.goHome === 'function') window.goHome();
      } else if (typeof window.switchView === 'function') {
        window.switchView(entry.view);
      } else {
        return false;
      }
      return true;
    } catch (_) {
      return false;
    } finally {
      isMobileBackNavigating = false;
      if (window.pageNavHistory) {
        window.pageNavHistory.isNavigating = false;
        if (typeof window.pageNavHistory.updateButtons === 'function') {
          window.pageNavHistory.updateButtons();
        }
      }
    }
  }

  const MOBILE_SLIDE_SUBPAGES = new Set(['favorites', 'playlist-detail', 'album', 'artist', 'local']);
  const MOBILE_NAV_PUSH_DURATION = 380;
  const MOBILE_NAV_POP_DURATION = 340;
  const MOBILE_NAV_PARALLAX = '-26%';
  const MOBILE_NAV_EASING = 'cubic-bezier(0.32, 0.72, 0, 1)';
  const MOBILE_NAV_BG_TOKEN = 'var(--page-solid, var(--md-sys-color-background-solid))';
  const MOBILE_NAV_SCRIM_DARK_TOKEN = 'color-mix(in srgb, var(--md-sys-color-surface-container-lowest-solid) 48%, transparent)';
  const MOBILE_NAV_SCRIM_LIGHT_TOKEN = 'color-mix(in srgb, var(--md-sys-color-on-surface-solid) 24%, transparent)';
  const mobileViewScrollMap = new Map();
  const mobileDeferredNavQueue = [];
  let mobileNavSeq = 0;
  let mobileNavFallbackTimer = 0;
  let mobileNavActiveCleanup = null;
  let mobileNavAnimations = [];
  let mobileNavScrimEl = null;
  let mobileLibNeedsDeferredRefresh = false;

  function isMobileLightTheme() {
    const b = document.body;
    if (!b) return false;
    return (
      b.classList.contains('theme-light') ||
      b.classList.contains('light') ||
      b.classList.contains('light-theme') ||
      b.getAttribute('data-theme') === 'light'
    );
  }

  function captureMobileViewSnapshot(mc, viewEl, scrollTop) {
    if (!mc || !viewEl) return null;
    const cs = getComputedStyle(viewEl);
    const vRect = viewEl.getBoundingClientRect();
    const mcRect = mc.getBoundingClientRect();
    const disp = cs.display && cs.display !== 'none' ? cs.display : 'block';
    return {
      scrollTop: Math.max(0, Math.round(scrollTop || 0)),
      top: Math.round((vRect.top - mcRect.top) * 100) / 100,
      left: Math.round((vRect.left - mcRect.left) * 100) / 100,
      width: Math.round(vRect.width * 100) / 100,
      display: disp,
      paddingTop: cs.paddingTop,
      paddingRight: cs.paddingRight,
      paddingBottom: cs.paddingBottom,
      paddingLeft: cs.paddingLeft,
      boxSizing: cs.boxSizing || 'border-box',
    };
  }

  function getMobileActiveDisplay(viewEl) {
    if (!viewEl) return 'block';
    const prevDisplay = viewEl.style.display;
    const prevPriority = viewEl.style.getPropertyPriority('display');
    viewEl.style.removeProperty('display');
    const disp = getComputedStyle(viewEl).display;
    if (prevDisplay) viewEl.style.setProperty('display', prevDisplay, prevPriority);
    return disp && disp !== 'none' ? disp : 'block';
  }

  function applyMobileStageViewStyles(viewEl, role, snapshot, fallbackTop, fallbackLeft, fallbackRight) {
    if (!viewEl) return;
    const disp = (snapshot && snapshot.display) ? snapshot.display : getMobileActiveDisplay(viewEl);
    viewEl.style.setProperty('display', disp, 'important');
    viewEl.style.setProperty('visibility', 'visible', 'important');
    viewEl.style.setProperty('opacity', '1', 'important');
    viewEl.style.setProperty('position', 'absolute', 'important');
    viewEl.style.setProperty('margin', '0', 'important');
    viewEl.style.setProperty('animation', 'none', 'important');
    viewEl.style.setProperty('transition', 'none', 'important');
    viewEl.style.setProperty('backface-visibility', 'hidden', 'important');
    viewEl.style.setProperty('will-change', 'transform', 'important');
    viewEl.style.setProperty('background-color', MOBILE_NAV_BG_TOKEN, 'important');
    viewEl.style.removeProperty('inset');

    if (role === 'under') {
      viewEl.style.setProperty('z-index', '10', 'important');
      viewEl.style.setProperty('pointer-events', 'none', 'important');
      viewEl.style.setProperty('height', 'auto', 'important');
      viewEl.style.setProperty('min-height', '100%', 'important');
      viewEl.style.setProperty('max-height', 'none', 'important');
      viewEl.style.setProperty('overflow', 'visible', 'important');
      if (snapshot) {
        viewEl.style.setProperty('top', `${snapshot.top}px`, 'important');
        viewEl.style.setProperty('left', `${snapshot.left}px`, 'important');
        viewEl.style.setProperty('right', 'auto', 'important');
        viewEl.style.setProperty('bottom', 'auto', 'important');
        viewEl.style.setProperty('width', `${snapshot.width}px`, 'important');
        viewEl.style.setProperty('padding-top', snapshot.paddingTop, 'important');
        viewEl.style.setProperty('padding-right', snapshot.paddingRight, 'important');
        viewEl.style.setProperty('padding-bottom', snapshot.paddingBottom, 'important');
        viewEl.style.setProperty('padding-left', snapshot.paddingLeft, 'important');
        viewEl.style.setProperty('box-sizing', snapshot.boxSizing, 'important');
      } else {
        viewEl.style.setProperty('top', `${Math.round(fallbackTop || 0)}px`, 'important');
        viewEl.style.setProperty('left', `${Math.round(fallbackLeft || 0)}px`, 'important');
        viewEl.style.setProperty('right', `${Math.round(fallbackRight || 0)}px`, 'important');
        viewEl.style.setProperty('bottom', 'auto', 'important');
        viewEl.style.setProperty('width', 'auto', 'important');
      }
      return;
    }

    if (role === 'over') {
      viewEl.style.setProperty('z-index', '30', 'important');
      viewEl.style.setProperty('pointer-events', 'auto', 'important');
      viewEl.style.setProperty('top', '0px', 'important');
      viewEl.style.setProperty('right', '0px', 'important');
      viewEl.style.setProperty('bottom', '0px', 'important');
      viewEl.style.setProperty('left', '0px', 'important');
      viewEl.style.setProperty('width', '100%', 'important');
      viewEl.style.setProperty('height', '100%', 'important');
      viewEl.style.setProperty('min-height', '100%', 'important');
      viewEl.style.setProperty('max-height', 'none', 'important');
      viewEl.style.setProperty('overflow', 'hidden', 'important');
      viewEl.style.setProperty('box-sizing', 'border-box', 'important');
      return;
    }

    if (role === 'leaving') {
      viewEl.style.setProperty('z-index', '30', 'important');
      viewEl.style.setProperty('pointer-events', 'none', 'important');
      viewEl.style.setProperty('height', 'auto', 'important');
      viewEl.style.setProperty('min-height', '100%', 'important');
      viewEl.style.setProperty('max-height', 'none', 'important');
      viewEl.style.setProperty('overflow', 'visible', 'important');
      if (snapshot) {
        viewEl.style.setProperty('top', `${snapshot.top}px`, 'important');
        viewEl.style.setProperty('left', `${snapshot.left}px`, 'important');
        viewEl.style.setProperty('right', 'auto', 'important');
        viewEl.style.setProperty('bottom', 'auto', 'important');
        viewEl.style.setProperty('width', `${snapshot.width}px`, 'important');
        viewEl.style.setProperty('padding-top', snapshot.paddingTop, 'important');
        viewEl.style.setProperty('padding-right', snapshot.paddingRight, 'important');
        viewEl.style.setProperty('padding-bottom', snapshot.paddingBottom, 'important');
        viewEl.style.setProperty('padding-left', snapshot.paddingLeft, 'important');
        viewEl.style.setProperty('box-sizing', snapshot.boxSizing, 'important');
      } else {
        viewEl.style.setProperty('top', `${Math.round(fallbackTop || 0)}px`, 'important');
        viewEl.style.setProperty('left', '0px', 'important');
        viewEl.style.setProperty('right', '0px', 'important');
        viewEl.style.setProperty('bottom', 'auto', 'important');
        viewEl.style.setProperty('width', '100%', 'important');
      }
    }
  }

  function applyMobileScrimStageStyles(scrim, initialOpacity) {
    if (!scrim) return;
    scrim.style.setProperty('display', 'block', 'important');
    scrim.style.setProperty('visibility', 'visible', 'important');
    scrim.style.setProperty('position', 'absolute', 'important');
    scrim.style.setProperty('top', '0px', 'important');
    scrim.style.setProperty('right', '0px', 'important');
    scrim.style.setProperty('bottom', '0px', 'important');
    scrim.style.setProperty('left', '0px', 'important');
    scrim.style.setProperty('width', '100%', 'important');
    scrim.style.setProperty('height', '100%', 'important');
    scrim.style.setProperty('z-index', '20', 'important');
    scrim.style.setProperty('pointer-events', 'none', 'important');
    scrim.style.setProperty('background-color', isMobileLightTheme() ? MOBILE_NAV_SCRIM_LIGHT_TOKEN : MOBILE_NAV_SCRIM_DARK_TOKEN, 'important');
    scrim.style.setProperty('transition', 'none', 'important');
    scrim.style.setProperty('will-change', 'opacity', 'important');
    scrim.style.removeProperty('opacity');
    scrim.style.opacity = String(initialOpacity);
  }

  function getMobileViewTopOffset(mc, viewEl, scrollTop) {
    const safeTop = Math.max(0, Math.round(scrollTop || 0));
    if (!mc || !viewEl) return -safeTop;
    const viewName = viewEl.id && viewEl.id.startsWith('view-') ? viewEl.id.slice(5) : '';
    const isHero = MOBILE_HERO_TOP_VIEWS.has(viewName);
    if (isHero) return -safeTop;
    const padTop = parseFloat(getComputedStyle(mc).paddingTop) || 0;
    return Math.round(padTop - safeTop);
  }

  function isMobileReducedMotion() {
    return (
      document.body.classList.contains('perf') ||
      document.body.classList.contains('disable-animations') ||
      document.body.classList.contains('force-reduced-motion') ||
      Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    );
  }

  function ensureMobileNavScrim() {
    const mc = document.getElementById('main-content') || document.querySelector('.main-content');
    if (!mc) return null;
    if (!mobileNavScrimEl || !mobileNavScrimEl.isConnected || mobileNavScrimEl.parentNode !== mc) {
      let existing = document.getElementById('mobile-nav-scrim');
      if (!existing) {
        existing = document.createElement('div');
        existing.id = 'mobile-nav-scrim';
        existing.setAttribute('aria-hidden', 'true');
      }
      mc.appendChild(existing);
      mobileNavScrimEl = existing;
    }
    return mobileNavScrimEl;
  }

  function flushMobileDeferredNavCallbacks() {
    if (mobileDeferredNavQueue.length === 0) return;
    const jobs = mobileDeferredNavQueue.splice(0, mobileDeferredNavQueue.length);
    for (let i = 0; i < jobs.length; i++) {
      try { jobs[i](); } catch (_) {}
    }
  }

  window.__deferAfterMobileNav = function (fn) {
    if (typeof fn !== 'function') return;
    if (!window.__mobileNavTransitionActive) {
      fn();
      return;
    }
    mobileDeferredNavQueue.push(fn);
  };

  function getMobileScrollKeyForView(viewName) {
    if (!viewName) return '';
    if (viewName === 'playlist-detail' && window.state && window.state.currentPlaylistId) {
      return 'playlist-detail:' + String(window.state.currentPlaylistId);
    }
    if (viewName === 'album' && window.state && window.state.currentAlbum && window.state.currentAlbum.id) {
      return 'album:' + String(window.state.currentAlbum.id);
    }
    if (viewName === 'artist' && window.state && window.state.currentArtist) {
      return 'artist:' + String(window.state.currentArtist).toLowerCase();
    }
    return String(viewName);
  }

  function clearViewSlideStyles(viewEl) {
    if (!viewEl) return;
    if (viewEl._slideRaf1) {
      cancelAnimationFrame(viewEl._slideRaf1);
      viewEl._slideRaf1 = 0;
    }
    if (viewEl._slideRaf2) {
      cancelAnimationFrame(viewEl._slideRaf2);
      viewEl._slideRaf2 = 0;
    }
    if (viewEl._slideTimer) {
      clearTimeout(viewEl._slideTimer);
      viewEl._slideTimer = 0;
    }
    viewEl.classList.remove('m-subpage-slide-in', 'm-subpage-slide-out', 'ios-page-under', 'ios-page-over', 'ios-page-leaving');
    const props = [
      'display', 'visibility', 'opacity', 'position', 'inset',
      'top', 'right', 'bottom', 'left',
      'width', 'height', 'min-height', 'max-height',
      'margin', 'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
      'box-sizing', 'overflow', 'z-index', 'background-color', 'pointer-events',
      'animation', 'transition', 'transform', 'will-change', 'backface-visibility', 'contain'
    ];
    for (let i = 0; i < props.length; i++) {
      viewEl.style.removeProperty(props[i]);
    }
  }

  function resetMobileNavScrim() {
    if (!mobileNavScrimEl) return;
    const props = [
      'display', 'visibility', 'opacity', 'position', 'inset',
      'top', 'right', 'bottom', 'left', 'width', 'height',
      'z-index', 'pointer-events', 'background-color',
      'transition', 'transform', 'will-change'
    ];
    for (let i = 0; i < props.length; i++) {
      mobileNavScrimEl.style.removeProperty(props[i]);
    }
    mobileNavScrimEl.style.setProperty('display', 'none', 'important');
    mobileNavScrimEl.style.opacity = '0';
  }

  function setInactiveViewInert(viewEl, isInert) {
    if (!viewEl) return;
    if (isInert) {
      viewEl.setAttribute('aria-hidden', 'true');
      viewEl.setAttribute('inert', '');
    } else {
      viewEl.removeAttribute('aria-hidden');
      viewEl.removeAttribute('inert');
    }
  }

  let mobileTabSwitchAnim = null;
  let mobileTabSwitchEl = null;

  function cancelMobileTabSwitchAnim() {
    if (mobileTabSwitchAnim) {
      try { mobileTabSwitchAnim.cancel(); } catch (_) {}
      mobileTabSwitchAnim = null;
    }
    if (mobileTabSwitchEl) {
      mobileTabSwitchEl.classList.remove('m-tab-entering');
      mobileTabSwitchEl.style.removeProperty('transform-origin');
      mobileTabSwitchEl = null;
    }
  }

  function playMobileTabSwitchAnim(viewEl, fromViewName, toViewName) {
    if (!viewEl || !isMobile() || isMobileReducedMotion()) return;
    if (typeof viewEl.animate !== 'function') return;
    if (window.__mobileNavTransitionActive) return;
    if (MOBILE_SLIDE_SUBPAGES.has(toViewName)) return;
    if (!fromViewName || fromViewName === toViewName) return;

    cancelMobileTabSwitchAnim();

    viewEl.classList.add('m-tab-entering');
    viewEl.style.transformOrigin = '50% 42dvh';
    mobileTabSwitchEl = viewEl;
    const anim = viewEl.animate(
      [
        { opacity: 0, transform: 'scale(0.945)' },
        { opacity: 1, transform: 'scale(1)' }
      ],
      { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'none' }
    );
    mobileTabSwitchAnim = anim;
    const cleanup = () => {
      if (mobileTabSwitchAnim === anim) {
        mobileTabSwitchAnim = null;
      }
      if (mobileTabSwitchEl === viewEl) {
        viewEl.classList.remove('m-tab-entering');
        viewEl.style.removeProperty('transform-origin');
        mobileTabSwitchEl = null;
      }
    };
    anim.onfinish = cleanup;
    anim.oncancel = cleanup;
  }

  function cancelActiveMobileNavTransition() {
    cancelMobileTabSwitchAnim();
    mobileNavSeq += 1;
    if (mobileNavFallbackTimer) {
      clearTimeout(mobileNavFallbackTimer);
      mobileNavFallbackTimer = 0;
    }
    if (mobileNavAnimations.length > 0) {
      const anims = mobileNavAnimations.splice(0, mobileNavAnimations.length);
      for (let i = 0; i < anims.length; i++) {
        try { anims[i].cancel(); } catch (_) {}
      }
    }
    if (typeof mobileNavActiveCleanup === 'function') {
      const fn = mobileNavActiveCleanup;
      mobileNavActiveCleanup = null;
      try { fn(); } catch (_) {}
    }
    document.querySelectorAll('#main-content > .content-view').forEach((v) => {
      clearViewSlideStyles(v);
    });
    resetMobileNavScrim();
    document.body.classList.remove('mobile-view-transitioning', 'is-animating-nav');
    window.__mobileNavTransitionActive = false;
  }

  function runIosOverlappingPush(prevViewEl, nextViewEl, prevScrollTop, prevSnapshot, skipCancel) {
    if (!nextViewEl || !isMobile()) return;
    if (isMobileReducedMotion()) {
      cancelActiveMobileNavTransition();
      setInactiveViewInert(nextViewEl, false);
      if (prevViewEl && prevViewEl !== nextViewEl) setInactiveViewInert(prevViewEl, true);
      const mc = document.getElementById('main-content') || document.querySelector('.main-content');
      if (mc) mc.scrollTop = 0;
      flushMobileDeferredNavCallbacks();
      return;
    }
    if (!skipCancel) {
      cancelActiveMobileNavTransition();
    } else {
      mobileNavSeq += 1;
      if (mobileNavFallbackTimer) {
        clearTimeout(mobileNavFallbackTimer);
        mobileNavFallbackTimer = 0;
      }
      if (mobileNavAnimations.length > 0) {
        const anims = mobileNavAnimations.splice(0, mobileNavAnimations.length);
        for (let i = 0; i < anims.length; i++) {
          try { anims[i].cancel(); } catch (_) {}
        }
      }
    }
    const seq = mobileNavSeq;
    const mc = document.getElementById('main-content') || document.querySelector('.main-content');
    const scrim = ensureMobileNavScrim();
    const prevTopOffset = getMobileViewTopOffset(mc, prevViewEl, prevScrollTop);

    window.__mobileNavTransitionActive = true;
    document.body.classList.add('mobile-view-transitioning', 'is-animating-nav');

    setInactiveViewInert(nextViewEl, false);
    if (prevViewEl && prevViewEl !== nextViewEl) {
      prevViewEl.classList.add('ios-page-under');
      applyMobileStageViewStyles(prevViewEl, 'under', prevSnapshot, prevTopOffset, 0, 0);
      prevViewEl.style.removeProperty('transform');
      prevViewEl.style.transform = 'translate3d(0, 0, 0)';
    }

    if (scrim) {
      applyMobileScrimStageStyles(scrim, 0);
    }

    nextViewEl.classList.add('ios-page-over');
    applyMobileStageViewStyles(nextViewEl, 'over', null, 0, 0, 0);
    nextViewEl.style.removeProperty('transform');
    nextViewEl.style.transform = 'translate3d(100%, 0, 0)';

    if (mc) mc.scrollTop = 0;

    const finish = () => {
      if (seq !== mobileNavSeq) return;
      mobileNavActiveCleanup = null;
      if (mobileNavFallbackTimer) {
        clearTimeout(mobileNavFallbackTimer);
        mobileNavFallbackTimer = 0;
      }
      if (mobileNavAnimations.length > 0) {
        const anims = mobileNavAnimations.splice(0, mobileNavAnimations.length);
        for (let i = 0; i < anims.length; i++) {
          try { anims[i].cancel(); } catch (_) {}
        }
      }
      if (prevViewEl && prevViewEl !== nextViewEl) {
        clearViewSlideStyles(prevViewEl);
        setInactiveViewInert(prevViewEl, true);
      }
      clearViewSlideStyles(nextViewEl);
      resetMobileNavScrim();
      document.body.classList.remove('mobile-view-transitioning', 'is-animating-nav');
      window.__mobileNavTransitionActive = false;
      flushMobileDeferredNavCallbacks();
    };
    mobileNavActiveCleanup = () => {};

    nextViewEl._slideRaf1 = requestAnimationFrame(() => {
      nextViewEl._slideRaf1 = 0;
      if (seq !== mobileNavSeq) return;
      nextViewEl._slideRaf2 = requestAnimationFrame(() => {
        nextViewEl._slideRaf2 = 0;
        if (seq !== mobileNavSeq) return;
        const canAnimate = typeof nextViewEl.animate === 'function';
        if (canAnimate) {
          const opts = { duration: MOBILE_NAV_PUSH_DURATION, easing: MOBILE_NAV_EASING, fill: 'forwards' };
          const nextAnim = nextViewEl.animate(
            [{ transform: 'translate3d(100%, 0, 0)' }, { transform: 'translate3d(0, 0, 0)' }],
            opts
          );
          mobileNavAnimations.push(nextAnim);
          if (prevViewEl && prevViewEl !== nextViewEl) {
            const prevAnim = prevViewEl.animate(
              [{ transform: 'translate3d(0, 0, 0)' }, { transform: `translate3d(${MOBILE_NAV_PARALLAX}, 0, 0)` }],
              opts
            );
            mobileNavAnimations.push(prevAnim);
          }
          if (scrim) {
            const scrimAnim = scrim.animate(
              [{ opacity: 0 }, { opacity: 1 }],
              opts
            );
            mobileNavAnimations.push(scrimAnim);
          }
          nextAnim.onfinish = finish;
          mobileNavFallbackTimer = setTimeout(finish, MOBILE_NAV_PUSH_DURATION + 120);
        } else {
          const timing = `${MOBILE_NAV_PUSH_DURATION}ms ${MOBILE_NAV_EASING}`;
          if (prevViewEl && prevViewEl !== nextViewEl) {
            prevViewEl.style.setProperty('transition', `transform ${timing}`);
            prevViewEl.style.transform = `translate3d(${MOBILE_NAV_PARALLAX}, 0, 0)`;
          }
          if (scrim) {
            scrim.style.setProperty('transition', `opacity ${timing}`);
            scrim.style.opacity = '1';
          }
          nextViewEl.style.setProperty('transition', `transform ${timing}`);
          nextViewEl.style.transform = 'translate3d(0, 0, 0)';
          mobileNavFallbackTimer = setTimeout(finish, MOBILE_NAV_PUSH_DURATION + 120);
        }
      });
    });
  }

  function animateSubpageOutAndNavigate(curViewName, targetEntry) {
    const leavingEl = document.getElementById('view-' + curViewName);
    if (!isMobile() || isMobileReducedMotion() || !MOBILE_SLIDE_SUBPAGES.has(curViewName) || !leavingEl) {
      cancelActiveMobileNavTransition();
      const targetKey = targetEntry ? mobileNavEntryKey(targetEntry) : '';
      const savedTop = mobileViewScrollMap.get(targetKey) || 0;
      const ok = navigateToMobileHistoryEntry(targetEntry);
      const mc = document.getElementById('main-content') || document.querySelector('.main-content');
      if (mc) mc.scrollTop = savedTop;
      const activeEl = mc ? mc.querySelector(':scope > .content-view.active') : null;
      if (activeEl) setInactiveViewInert(activeEl, false);
      setInactiveViewInert(leavingEl, true);
      syncPageNavHistoryFromMobile();
      flushMobileDeferredNavCallbacks();
      return ok;
    }

    const mcPre = document.getElementById('main-content') || document.querySelector('.main-content');
    const leavingScrollTop = mcPre ? mcPre.scrollTop : 0;
    const leavingSnapshot = captureMobileViewSnapshot(mcPre, leavingEl, leavingScrollTop);

    cancelActiveMobileNavTransition();
    const seq = mobileNavSeq;
    const mc = mcPre || document.getElementById('main-content') || document.querySelector('.main-content');
    const targetKey = targetEntry ? mobileNavEntryKey(targetEntry) : '';
    const targetScrollTop = Math.max(0, Math.round(mobileViewScrollMap.get(targetKey) || 0));

    window.__mobileNavTransitionActive = true;
    document.body.classList.add('mobile-view-transitioning', 'is-animating-nav');

    const ok = navigateToMobileHistoryEntry(targetEntry);
    const enteringEl = mc ? mc.querySelector(':scope > .content-view.active') : document.querySelector('#main-content > .content-view.active');
    if (!enteringEl || enteringEl === leavingEl) {
      document.body.classList.remove('mobile-view-transitioning', 'is-animating-nav');
      window.__mobileNavTransitionActive = false;
      syncPageNavHistoryFromMobile();
      flushMobileDeferredNavCallbacks();
      return ok;
    }

    const scrim = ensureMobileNavScrim();
    const mcCS = mc ? getComputedStyle(mc) : null;
    const mcPadLeft = mcCS ? (parseFloat(mcCS.paddingLeft) || 0) : 0;
    const mcPadRight = mcCS ? (parseFloat(mcCS.paddingRight) || 0) : 0;
    const enteringTopOffset = getMobileViewTopOffset(mc, enteringEl, targetScrollTop);
    const leavingTopOffset = getMobileViewTopOffset(mc, leavingEl, leavingScrollTop);

    setInactiveViewInert(enteringEl, false);
    enteringEl.classList.add('ios-page-under');
    applyMobileStageViewStyles(enteringEl, 'under', null, enteringTopOffset, mcPadLeft, mcPadRight);
    enteringEl.style.removeProperty('transform');
    enteringEl.style.transform = `translate3d(${MOBILE_NAV_PARALLAX}, 0, 0)`;

    if (scrim) {
      applyMobileScrimStageStyles(scrim, 1);
    }

    leavingEl.classList.add('ios-page-leaving');
    applyMobileStageViewStyles(leavingEl, 'leaving', leavingSnapshot, leavingTopOffset, 0, 0);
    leavingEl.style.removeProperty('transform');
    leavingEl.style.transform = 'translate3d(0, 0, 0)';

    if (mc) mc.scrollTop = 0;

    const finish = () => {
      if (seq !== mobileNavSeq) return;
      mobileNavActiveCleanup = null;
      if (mobileNavFallbackTimer) {
        clearTimeout(mobileNavFallbackTimer);
        mobileNavFallbackTimer = 0;
      }
      if (mobileNavAnimations.length > 0) {
        const anims = mobileNavAnimations.splice(0, mobileNavAnimations.length);
        for (let i = 0; i < anims.length; i++) {
          try { anims[i].cancel(); } catch (_) {}
        }
      }
      clearViewSlideStyles(leavingEl);
      clearViewSlideStyles(enteringEl);
      setInactiveViewInert(leavingEl, true);
      resetMobileNavScrim();
      document.body.classList.remove('mobile-view-transitioning', 'is-animating-nav');
      window.__mobileNavTransitionActive = false;
      if (mc) mc.scrollTop = targetScrollTop;
      if (mobileLibNeedsDeferredRefresh && targetEntry && targetEntry.view === 'library') {
        mobileLibNeedsDeferredRefresh = false;
        renderMobileLibraryItems();
      }
      syncPageNavHistoryFromMobile();
      flushMobileDeferredNavCallbacks();
    };
    mobileNavActiveCleanup = () => {};

    leavingEl._slideRaf1 = requestAnimationFrame(() => {
      leavingEl._slideRaf1 = 0;
      if (seq !== mobileNavSeq) return;
      leavingEl._slideRaf2 = requestAnimationFrame(() => {
        leavingEl._slideRaf2 = 0;
        if (seq !== mobileNavSeq) return;
        const canAnimate = typeof leavingEl.animate === 'function';
        if (canAnimate) {
          const opts = { duration: MOBILE_NAV_POP_DURATION, easing: MOBILE_NAV_EASING, fill: 'forwards' };
          const leaveAnim = leavingEl.animate(
            [{ transform: 'translate3d(0, 0, 0)' }, { transform: 'translate3d(100%, 0, 0)' }],
            opts
          );
          mobileNavAnimations.push(leaveAnim);
          const enterAnim = enteringEl.animate(
            [{ transform: `translate3d(${MOBILE_NAV_PARALLAX}, 0, 0)` }, { transform: 'translate3d(0, 0, 0)' }],
            opts
          );
          mobileNavAnimations.push(enterAnim);
          if (scrim) {
            const scrimAnim = scrim.animate(
              [{ opacity: 1 }, { opacity: 0 }],
              opts
            );
            mobileNavAnimations.push(scrimAnim);
          }
          leaveAnim.onfinish = finish;
          mobileNavFallbackTimer = setTimeout(finish, MOBILE_NAV_POP_DURATION + 120);
        } else {
          const timing = `${MOBILE_NAV_POP_DURATION}ms ${MOBILE_NAV_EASING}`;
          enteringEl.style.setProperty('transition', `transform ${timing}`);
          enteringEl.style.transform = 'translate3d(0, 0, 0)';
          if (scrim) {
            scrim.style.setProperty('transition', `opacity ${timing}`);
            scrim.style.opacity = '0';
          }
          leavingEl.style.setProperty('transition', `transform ${timing}`);
          leavingEl.style.transform = 'translate3d(100%, 0, 0)';
          mobileNavFallbackTimer = setTimeout(finish, MOBILE_NAV_POP_DURATION + 120);
        }
      });
    });
    return ok;
  }

  function popMobileNavHistory() {
    const curView = getCurrentMobileActiveView();
    const curKey = getCurrentMobileViewKey(curView);
    if (mobileNavStack.length <= 1 && curView === 'discover') {
      syncPageNavHistoryFromMobile();
      return false;
    }
    if (mobileNavStack.length > 1 && mobileNavEntryKey(mobileNavStack[mobileNavStack.length - 1]) === curKey) {
      mobileNavStack.pop();
    }
    while (mobileNavStack.length > 0) {
      const candidate = mobileNavStack[mobileNavStack.length - 1];
      if (mobileNavEntryKey(candidate) === curKey) {
        if (mobileNavStack.length > 1) {
          mobileNavStack.pop();
          continue;
        }
        break;
      }
      if (isMobileNavEntryValid(candidate)) {
        syncPageNavHistoryFromMobile();
        return animateSubpageOutAndNavigate(curView, candidate);
      }
      mobileNavStack.pop();
    }
    if (curView !== 'discover') {
      mobileNavStack.length = 0;
      mobileNavStack.push({ view: 'discover' });
      syncPageNavHistoryFromMobile();
      return animateSubpageOutAndNavigate(curView, { view: 'discover' });
    }
    syncPageNavHistoryFromMobile();
    return false;
  }

  function hookMobileLibraryFolderState() {
    if (typeof window.openMobileLibraryFolder === 'function' && !window.openMobileLibraryFolder._backHooked) {
      const origOpen = window.openMobileLibraryFolder;
      const wrappedOpen = function (folderId) {
        if (folderId) mobileLibFolderOpen = true;
        const viewLib = document.getElementById('view-library');
        const listEl = document.getElementById('mobile-lib-list');
        const res = origOpen.apply(this, arguments);
        if (isMobile() && !document.body.classList.contains('perf') && viewLib) {
          const barEl = document.getElementById('mobile-lib-folder-bar');
          const gridEl = document.getElementById('mobile-lib-folder-grid-view');
          viewLib.classList.add('mobile-lib-folder-transitioning');
          if (listEl) {
            listEl.style.setProperty('transition', 'none', 'important');
            listEl.style.setProperty('transform', 'translate3d(0, 0, 0)', 'important');
          }
          [barEl, gridEl].filter(Boolean).forEach((n) => {
            n.style.setProperty('transition', 'none', 'important');
            n.style.setProperty('transform', 'translate3d(100%, 0, 0)', 'important');
          });
          if (gridEl) void gridEl.offsetWidth;
          requestAnimationFrame(() => {
            if (listEl) {
              listEl.style.setProperty('transition', 'transform 320ms cubic-bezier(0.32, 0.72, 0, 1)', 'important');
              listEl.style.setProperty('transform', 'translate3d(-24%, 0, 0)', 'important');
            }
            [barEl, gridEl].filter(Boolean).forEach((n) => {
              n.style.setProperty('transition', 'transform 320ms cubic-bezier(0.32, 0.72, 0, 1)', 'important');
              n.style.setProperty('transform', 'translate3d(0, 0, 0)', 'important');
            });
            setTimeout(() => {
              viewLib.classList.remove('mobile-lib-folder-transitioning');
              [listEl, barEl, gridEl].filter(Boolean).forEach((n) => {
                n.style.removeProperty('transition');
                n.style.removeProperty('transform');
              });
            }, 330);
          });
        }
        return res;
      };
      wrappedOpen._backHooked = true;
      window.openMobileLibraryFolder = wrappedOpen;
    }
    if (typeof window.closeMobileLibraryFolder === 'function' && !window.closeMobileLibraryFolder._backHooked) {
      const origClose = window.closeMobileLibraryFolder;
      const wrappedClose = function () {
        mobileLibFolderOpen = false;
        const viewLib = document.getElementById('view-library');
        const listEl = document.getElementById('mobile-lib-list');
        const barEl = document.getElementById('mobile-lib-folder-bar');
        const gridEl = document.getElementById('mobile-lib-folder-grid-view');
        if (isMobile() && !document.body.classList.contains('perf') && viewLib && gridEl) {
          const self = this;
          const args = arguments;
          viewLib.classList.add('mobile-lib-folder-transitioning');
          if (listEl) {
            listEl.style.setProperty('transition', 'none', 'important');
            listEl.style.setProperty('transform', 'translate3d(-24%, 0, 0)', 'important');
          }
          [barEl, gridEl].filter(Boolean).forEach((n) => {
            n.style.setProperty('transition', 'none', 'important');
            n.style.setProperty('transform', 'translate3d(0, 0, 0)', 'important');
          });
          void gridEl.offsetWidth;
          requestAnimationFrame(() => {
            if (listEl) {
              listEl.style.setProperty('transition', 'transform 280ms cubic-bezier(0.32, 0.72, 0, 1)', 'important');
              listEl.style.setProperty('transform', 'translate3d(0, 0, 0)', 'important');
            }
            [barEl, gridEl].filter(Boolean).forEach((n) => {
              n.style.setProperty('transition', 'transform 280ms cubic-bezier(0.32, 0.72, 0, 1)', 'important');
              n.style.setProperty('transform', 'translate3d(100%, 0, 0)', 'important');
            });
            setTimeout(() => {
              viewLib.classList.remove('mobile-lib-folder-transitioning');
              [listEl, barEl, gridEl].filter(Boolean).forEach((n) => {
                n.style.removeProperty('transition');
                n.style.removeProperty('transform');
              });
              origClose.apply(self, args);
            }, 285);
          });
          return;
        }
        return origClose.apply(this, arguments);
      };
      wrappedClose._backHooked = true;
      window.closeMobileLibraryFolder = wrappedClose;
    }

    ['btn-nav-back', 'btn-back-playlists', 'btn-back-album', 'btn-back-artist'].forEach((btnId) => {
      const btnEl = document.getElementById(btnId);
      if (btnEl && !btnEl._mobileSlideBackBound) {
        btnEl._mobileSlideBackBound = true;
        btnEl.addEventListener('click', (e) => {
          if (!isMobile()) return;
          if (btnId === 'btn-back-artist') {
            const catDetail = document.getElementById('artist-category-detail');
            if (catDetail && !catDetail.classList.contains('hidden')) return;
          }
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          handleMobileBack();
        }, true);
      }
    });
  }

  function handleMobileBack() {
    if (!isMobile()) return false;

    const ctxMenu = document.getElementById('riff-context-menu') || document.querySelector('.riff-ctx-menu.open');
    if (ctxMenu && ctxMenu.classList.contains('open')) {
      ctxMenu.classList.remove('playbar-ctx-menu');
      ctxMenu.style.bottom = '';
      ctxMenu.style.height = '';
      ctxMenu.style.maxHeight = '';
      if (typeof window.closeTrackContextMenu === 'function') window.closeTrackContextMenu();
      else ctxMenu.classList.remove('open');
      return true;
    }

    const moreMenu = document.getElementById('mobile-more-menu');
    if (isBackLayerVisible(moreMenu)) {
      if (typeof window.closeMobileMoreSheet === 'function') window.closeMobileMoreSheet();
      else moreMenu.classList.add('hidden');
      return true;
    }

    const tvkMoreMenu = document.getElementById('tvk-more-menu');
    if (isBackLayerVisible(tvkMoreMenu) || (tvkMoreMenu && tvkMoreMenu.classList.contains('open'))) {
      if (typeof window.closeTvkMoreSheet === 'function') window.closeTvkMoreSheet();
      else tvkMoreMenu.classList.add('hidden');
      return true;
    }

    const openDropdown = document.querySelector('.m3-dropdown.open');
    if (openDropdown) {
      openDropdown.classList.remove('open');
      const parentRow = openDropdown.closest('.is-dropdown-open');
      if (parentRow) parentRow.classList.remove('is-dropdown-open');
      return true;
    }

    if (window.state && window.state.selectedTracks && window.state.selectedTracks.size > 0 && typeof window.clearTrackSelection === 'function') {
      window.clearTrackSelection();
      return true;
    }

    const cellularModal = document.getElementById('mobile-cellular-modal');
    if ((typeof isCellularModalOpen === 'function' && isCellularModalOpen()) || isBackLayerVisible(cellularModal)) {
      if (typeof window.setCellularStreamingPolicy === 'function') window.setCellularStreamingPolicy('deny');
      if (typeof window.closeCellularWarningModal === 'function') window.closeCellularWarningModal(false);
      else if (cellularModal) cellularModal.classList.add('hidden');
      return true;
    }

    if (typeof window.isMobileNoticeSheetOpen === 'function' && window.isMobileNoticeSheetOpen()) {
      window.closeMobileNoticeBottomSheet();
      return true;
    }

    if (typeof window.isMobileSwipeAddSheetOpen === 'function' && window.isMobileSwipeAddSheetOpen()) {
      window.closeMobileSwipeAddSheet();
      return true;
    }

    if (typeof window.isMobileTrackSheetOpen === 'function' && window.isMobileTrackSheetOpen()) {
      window.closeMobileTrackSheet();
      return true;
    }

    const restartBackdrop = document.getElementById('restart-drawer-backdrop');
    if (isBackLayerVisible(restartBackdrop)) {
      const ignoreBtn = document.getElementById('btn-restart-ignore');
      if (ignoreBtn) ignoreBtn.click();
      else restartBackdrop.classList.add('hidden');
      return true;
    }

    const syncOverlay = document.getElementById('sync-mode-overlay');
    if ((window.syncState && window.syncState.active) || isBackLayerVisible(syncOverlay)) {
      if (typeof window.closeSyncMode === 'function') window.closeSyncMode();
      else {
        const cancelSync = document.getElementById('btn-cancel-sync');
        if (cancelSync) cancelSync.click();
        else if (syncOverlay) syncOverlay.classList.add('hidden');
      }
      return true;
    }

    const folderModal = document.querySelector('.pl-folder-modal-backdrop.open');
    if (folderModal) {
      const closeBtn = folderModal.querySelector('.pl-folder-modal-close, .pl-folder-modal-cancel, button');
      if (closeBtn) closeBtn.click();
      else folderModal.remove();
      return true;
    }

    const openModals = Array.from(document.querySelectorAll('.modal-backdrop, .modal-overlay, .modal'))
      .filter((m) => m.id !== 'tools-install-modal' && isBackLayerVisible(m) && !m.classList.contains('closing'));
    if (openModals.length > 0) {
      const topModal = openModals[openModals.length - 1];
      const closeBtn = topModal.querySelector('[id^="btn-close"], [id^="btn-cancel"], #btn-confirm-chain-cancel, #btn-dup-do-not-add, .modal-close, .modal-close-btn');
      if (closeBtn && !closeBtn.disabled && isBackLayerVisible(closeBtn)) {
        closeBtn.click();
        if (topModal.id === 'audio-settings-modal') topModal.style.display = 'none';
      } else if (typeof window.closeModal === 'function') {
        if (topModal.id === 'audio-settings-modal') topModal.style.display = 'none';
        window.closeModal(topModal);
      } else {
        topModal.classList.remove('visible', 'open');
        topModal.classList.add('hidden');
      }
      return true;
    }

    const railDrawer = document.getElementById('rail-drawer');
    if (railDrawer && railDrawer.classList.contains('open') && !railDrawer.classList.contains('hidden')) {
      if (typeof window.closeTvkPresetsMobile === 'function') {
        window.closeTvkPresetsMobile();
      } else {
        const closeDrawerBtn = document.getElementById('btn-close-rail-drawer');
        if (closeDrawerBtn) closeDrawerBtn.click();
        else {
          railDrawer.classList.remove('open');
          railDrawer.classList.add('hidden');
        }
      }
      return true;
    }

    const tvkPanel = document.getElementById('tvk-panel');
    if (tvkPanel && tvkPanel.classList.contains('open')) {
      if (typeof window.closeTvkPanelMobile === 'function') {
        window.closeTvkPanelMobile();
      } else {
        tvkPanel.classList.remove('open');
        const tvkBackdrop = document.getElementById('tvk-panel-backdrop');
        if (tvkBackdrop) tvkBackdrop.classList.add('hidden');
      }
      return true;
    }

    const queuePanel = document.getElementById('np-queue-panel') || document.getElementById('queue-panel');
    if (queuePanel && queuePanel.classList.contains('open')) {
      closeNativeQueuePanel();
      return true;
    }

    const tvKaraoke = document.getElementById('tv-karaoke');
    if (tvKaraoke && !tvKaraoke.classList.contains('hidden')) {
      window._mobileAllowTvClose = true;
      const closeBtn = document.getElementById('btn-close-tv-karaoke');
      if (closeBtn) closeBtn.click();
      else if (typeof window.closeTvKaraoke === 'function') window.closeTvKaraoke(true);
      setTimeout(() => { window._mobileAllowTvClose = false; }, 400);
      return true;
    }

    const searchWrapper = document.querySelector('.search-box-wrapper');
    if (document.body.classList.contains('mobile-search-active') || (searchWrapper && searchWrapper.classList.contains('mobile-search-open'))) {
      if (typeof window.closeMobileSearch === 'function') {
        window.closeMobileSearch();
      } else {
        document.body.classList.remove('mobile-search-active');
        if (searchWrapper) searchWrapper.classList.remove('mobile-search-open');
      }
      return true;
    }

    const recapStoryOverlay = document.getElementById('riff-recap-story-overlay');
    if (recapStoryOverlay) {
      if (typeof window.closeRiffRecapStory === 'function') window.closeRiffRecapStory();
      else recapStoryOverlay.remove();
      return true;
    }

    const recapInviteBackdrop = document.getElementById('riff-recap-mobile-backdrop');
    if (isBackLayerVisible(recapInviteBackdrop)) {
      const laterBtn = document.getElementById('btn-recap-mob-later');
      if (laterBtn) laterBtn.click();
      else recapInviteBackdrop.classList.add('hidden');
      return true;
    }

    const viewSettings = document.getElementById('view-settings');
    if (viewSettings && viewSettings.classList.contains('active')) {
      if (viewSettings.classList.contains('mobile-settings-searching') || viewSettings.classList.contains('searching')) {
        if (typeof window.resetSettingsSearch === 'function') window.resetSettingsSearch();
        else viewSettings.classList.remove('mobile-settings-searching', 'searching');
      } else if (viewSettings.classList.contains('mobile-settings-subpage')) {
        const back = document.getElementById('btn-mobile-settings-back');
        if (back) back.click();
        else viewSettings.classList.remove('mobile-settings-subpage');
      } else if (typeof leaveSettingsToPreviousView === 'function') {
        leaveSettingsToPreviousView();
      } else {
        viewSettings.classList.remove('active');
        popMobileNavHistory();
      }
      return true;
    }

    const curView = getCurrentMobileActiveView();

    if (curView === 'discover') {
      const searchRes = document.getElementById('search-results-container');
      if (isBackLayerVisible(searchRes)) {
        const sClear = document.getElementById('search-clear-btn');
        const sInput = document.getElementById('search-input');
        if (sClear && !sClear.classList.contains('hidden')) {
          sClear.click();
        }
        if (isBackLayerVisible(searchRes)) {
          if (sInput) sInput.value = '';
          if (sClear) sClear.classList.add('hidden');
          if (typeof window.goHome === 'function') window.goHome();
          else searchRes.classList.add('hidden');
        }
        return true;
      }
      const spCat = document.getElementById('sp-category-detail');
      if (isBackLayerVisible(spCat)) {
        if (typeof window.closeSpHomeCategory === 'function') window.closeSpHomeCategory();
        else spCat.classList.add('hidden');
        return true;
      }
    }

    if (curView === 'artist') {
      const artistCat = document.getElementById('artist-category-detail');
      if (isBackLayerVisible(artistCat)) {
        const backCat = document.getElementById('btn-back-artist-cat');
        if (backCat) backCat.click();
        else artistCat.classList.add('hidden');
        return true;
      }
    }

    if (curView === 'library') {
      const viewLib = document.getElementById('view-library');
      const mobileLibList = document.getElementById('mobile-lib-list');
      const folderBackBtn = viewLib ? viewLib.querySelector('#btn-mobile-folder-back, .mobile-folder-back-btn, .pl-folder-back-btn, [data-folder-back]') : null;
      const folderOpen = Boolean(
        mobileLibFolderOpen ||
        (folderBackBtn && isBackLayerVisible(folderBackBtn)) ||
        (viewLib && Array.from(viewLib.classList).some((c) => c.includes('folder'))) ||
        (mobileLibList && (mobileLibList.classList.contains('hidden') || mobileLibList.style.display === 'none'))
      );
      if (folderOpen && typeof window.closeMobileLibraryFolder === 'function') {
        mobileLibFolderOpen = false;
        window.closeMobileLibraryFolder();
        return true;
      }
    }

    return popMobileNavHistory();
  }
  window.__riffHandleMobileBack = handleMobileBack;

  function hookViewSwitching() {
    const originalSwitchView = window.switchView;
    if (typeof originalSwitchView !== 'function') return;

    window.switchView = function (viewName) {
      const viewLib = document.getElementById('view-library');
      const viewSettings = document.getElementById('view-settings');

      if (!isMobile()) {
        syncSettingsViewDOM();
        document.querySelectorAll('.content-view').forEach((v) => setInactiveViewInert(v, false));
        if (viewLib) viewLib.classList.remove('active');
        if (viewSettings) viewSettings.classList.remove('mobile-settings-subpage', 'm-subpage-closing');
        return originalSwitchView.call(this, viewName);
      }

      if (viewName !== 'queue') {
        closeNativeQueuePanel();
      }

      if (viewName === 'library') {
        const mcLib = document.getElementById('main-content') || document.querySelector('.main-content');
        const libListEl = document.getElementById('mobile-lib-list');
        const curBeforeLib = getCurrentMobileActiveView();
        if (!isMobileBackNavigating && curBeforeLib && curBeforeLib !== 'library' && MOBILE_SLIDE_SUBPAGES.has(curBeforeLib) && !isMobileReducedMotion()) {
          if (mcLib) mobileViewScrollMap.set(getMobileScrollKeyForView(curBeforeLib), mcLib.scrollTop || 0);
          const libIdx = mobileNavStack.findIndex((item) => item && item.view === 'library');
          if (libIdx >= 0) {
            mobileNavStack.splice(libIdx + 1);
          } else {
            mobileNavStack.push({ view: 'library' });
          }
          syncPageNavHistoryFromMobile();
          animateSubpageOutAndNavigate(curBeforeLib, { view: 'library' });
          return;
        }
        if (!isMobileBackNavigating) {
          cancelActiveMobileNavTransition();
          if (curBeforeLib && curBeforeLib !== 'library' && mcLib) {
            mobileViewScrollMap.set(getMobileScrollKeyForView(curBeforeLib), mcLib.scrollTop || 0);
          }
        }
        document.querySelectorAll('.content-view').forEach(v => {
          v.classList.remove('active');
          if (v !== viewLib) setInactiveViewInert(v, true);
        });
        if (viewLib) {
          viewLib.classList.add('active');
          setInactiveViewInert(viewLib, false);
          if (isMobileBackNavigating && libListEl && libListEl.childElementCount > 0 && !mobileLibNeedsDeferredRefresh) {
            mobileLibNeedsDeferredRefresh = false;
          } else if (!libListEl || libListEl.childElementCount === 0 || mobileLibNeedsDeferredRefresh) {
            mobileLibNeedsDeferredRefresh = false;
            renderMobileLibraryItems();
          } else {
            mobileLibNeedsDeferredRefresh = false;
          }
        }
        document.body.classList.add('mobile-view-library');
        if (!isMobileBackNavigating && mcLib) {
          mcLib.scrollTop = 0;
          mobileViewScrollMap.set('library', 0);
        }
        if (window.state) {
          window.state.currentView = 'library';
        }
        if (window.pageNavHistory && !window.pageNavHistory.isNavigating) {
          window.pageNavHistory.push({ view: 'library' });
        }
        pushMobileNavHistory({ view: 'library' });
        updateBottomNavActiveState('library');
        if (!isMobileBackNavigating && viewLib && curBeforeLib && curBeforeLib !== 'library') {
          playMobileTabSwitchAnim(viewLib, curBeforeLib, 'library');
        }
        return;
      }

      document.body.classList.remove('mobile-view-library');

      if (viewName === 'settings') {
        openSettingsUniversal();
        return;
      }

      if (viewName === 'queue' || viewName === 'history') {
        const qBtn = document.getElementById('btn-toggle-queue-panel');
        if (qBtn) {
          const panel = document.getElementById('np-queue-panel') || document.getElementById('queue-panel');
          if (panel && !panel.classList.contains('open')) {
            qBtn.click();
          }
        }
        updateBottomNavActiveState('queue');
        return;
      }

      const mcEl = document.getElementById('main-content') || document.querySelector('.main-content');
      const currentActiveEl = mcEl ? mcEl.querySelector(':scope > .content-view.active') : null;
      const prevViewName = currentActiveEl ? currentActiveEl.id.replace(/^view-/, '') : '';
      const isSameView = Boolean(currentActiveEl && currentActiveEl.id === 'view-' + viewName);
      const shouldSlideIn = !isMobileBackNavigating && !isSameView && MOBILE_SLIDE_SUBPAGES.has(viewName);
      const prevActiveViewEl = shouldSlideIn ? currentActiveEl : null;
      const prevScrollTop = mcEl ? (mcEl.scrollTop || 0) : 0;

      if (!isMobileBackNavigating) {
        cancelActiveMobileNavTransition();
      }
      const prevSnapshot = (shouldSlideIn && prevActiveViewEl && mcEl)
        ? captureMobileViewSnapshot(mcEl, prevActiveViewEl, prevScrollTop)
        : null;

      if (!isSameView && prevViewName) {
        mobileViewScrollMap.set(getMobileScrollKeyForView(prevViewName), prevScrollTop);
      }
      if (shouldSlideIn) {
        const preNextEl = document.getElementById('view-' + viewName);
        if (preNextEl && !isMobileReducedMotion()) {
          window.__mobileNavTransitionActive = true;
          document.body.classList.add('mobile-view-transitioning', 'is-animating-nav');
          if (prevActiveViewEl && prevActiveViewEl !== preNextEl) {
            prevActiveViewEl.classList.add('ios-page-under');
            applyMobileStageViewStyles(prevActiveViewEl, 'under', prevSnapshot, 0, 0, 0);
            prevActiveViewEl.style.removeProperty('transform');
            prevActiveViewEl.style.transform = 'translate3d(0, 0, 0)';
          }
          const preScrim = ensureMobileNavScrim();
          if (preScrim) {
            applyMobileScrimStageStyles(preScrim, 0);
          }
          preNextEl.classList.add('ios-page-over');
          applyMobileStageViewStyles(preNextEl, 'over', null, 0, 0, 0);
          preNextEl.style.removeProperty('transform');
          preNextEl.style.transform = 'translate3d(100%, 0, 0)';
        } else {
          window.__mobileNavTransitionActive = true;
        }
      }

      if (viewLib) {
        viewLib.classList.remove('active');
      }
      if (viewSettings) {
        viewSettings.classList.remove('active');
        viewSettings.classList.remove('mobile-settings-subpage');
      }

      if (!shouldSlideIn && !isMobileBackNavigating && typeof window.resetMobileBarsExpanded === 'function') {
        window.resetMobileBarsExpanded();
      }
      originalSwitchView.call(this, viewName);
      const nextViewEl = document.getElementById('view-' + viewName);
      if (nextViewEl) setInactiveViewInert(nextViewEl, false);
      if (shouldSlideIn) {
        runIosOverlappingPush(prevActiveViewEl, nextViewEl, prevScrollTop, prevSnapshot, true);
      } else if (!isMobileBackNavigating && !isSameView && nextViewEl && prevViewName) {
        playMobileTabSwitchAnim(nextViewEl, prevViewName, viewName);
      }
      if (viewName === 'playlist-detail') {
        if (window.state && window.state.currentPlaylistId) {
          pushMobileNavHistory({ view: 'playlist-detail', id: window.state.currentPlaylistId });
        }
      } else if (viewName === 'album') {
        if (window.state && window.state.currentAlbum) {
          pushMobileNavHistory({ view: 'album', album: window.state.currentAlbum });
        }
      } else if (viewName === 'artist') {
        if (window.state && window.state.currentArtist) {
          pushMobileNavHistory({ view: 'artist', artist: window.state.currentArtist });
        }
      } else {
        pushMobileNavHistory({ view: viewName });
      }
      if (!isMobileBackNavigating && !shouldSlideIn && !window.__mobileNavTransitionActive) {
        const mc = document.getElementById('main-content') || document.querySelector('.main-content');
        if (mc) mc.scrollTop = 0;
        window.scrollTo(0, 0);
        requestAnimationFrame(() => {
          if (window.__mobileNavTransitionActive) return;
          const mcNext = document.getElementById('main-content') || document.querySelector('.main-content');
          if (mcNext) mcNext.scrollTop = 0;
        });
      }
      updateBottomNavActiveState(viewName);
      const runPostSwitchMobileSync = () => {
        if (viewName === 'favorites' || viewName === 'playlist-detail') {
          syncMobilePlaylistToolbars();
        }
        if (viewName === 'local') {
          syncLocalHeaderCover();
        }
        updateLocalCoverFilter();
      };
      if (shouldSlideIn && window.__mobileNavTransitionActive && typeof window.__deferAfterMobileNav === 'function') {
        window.__deferAfterMobileNav(runPostSwitchMobileSync);
      } else {
        runPostSwitchMobileSync();
      }
    };
  }

  function clearBottomNavItemBg(nav) {
    if (!nav) return;
    nav.querySelectorAll('.mobile-nav-btn, .nav-indicator, [data-tg-nav="1"]').forEach((node) => {
      node.style.removeProperty('background');
      node.style.removeProperty('background-color');
      node.style.removeProperty('background-image');
    });
  }

  const MOBILE_HERO_TOP_VIEWS = new Set(['artist', 'favorites', 'album', 'playlist-detail', 'local']);

  function syncMobileTopScrimState(viewName) {
    const tvk = document.getElementById('tv-karaoke');
    const isTvkOpen = Boolean(tvk && !tvk.classList.contains('hidden') && !tvk.classList.contains('closing'));
    const mc = document.getElementById('main-content') || document.querySelector('.main-content');
    const activeView = viewName || (mc && mc.getAttribute('data-active-view')) || getCurrentMobileActiveView() || '';
    const hideScrim = isTvkOpen || MOBILE_HERO_TOP_VIEWS.has(activeView);
    if (document.body.classList.contains('mobile-hero-top-active') !== hideScrim) {
      document.body.classList.toggle('mobile-hero-top-active', hideScrim);
    }
  }

  function syncMainContentActiveView(viewName) {
    const mc = document.getElementById('main-content') || document.querySelector('.main-content');
    if (!mc) return;
    const activeEl = mc.querySelector(':scope > .content-view.active');
    const resolved = activeEl && activeEl.id && activeEl.id.startsWith('view-')
      ? activeEl.id.slice(5)
      : (viewName || getCurrentMobileActiveView() || '');
    if (resolved) {
      mc.setAttribute('data-active-view', resolved);
    }
    syncMobileTopScrimState(resolved);
    if (!mc._activeViewObsBound) {
      mc._activeViewObsBound = true;
      const vObs = new MutationObserver(() => {
        const curEl = mc.querySelector(':scope > .content-view.active');
        if (curEl && curEl.id && curEl.id.startsWith('view-')) {
          const nextName = curEl.id.slice(5);
          if (mc.getAttribute('data-active-view') !== nextName) {
            mc.setAttribute('data-active-view', nextName);
          }
          syncMobileTopScrimState(nextName);
        }
      });
      mc.querySelectorAll(':scope > .content-view').forEach((sec) => {
        vObs.observe(sec, { attributes: true, attributeFilter: ['class'] });
      });
    }
  }

  function updateBottomNavActiveState(viewName) {
    const resolvedView = viewName || getCurrentMobileActiveView();
    syncMainContentActiveView(resolvedView);
    const shouldLib = resolvedView === 'library';
    if (document.body.classList.contains('mobile-view-library') !== shouldLib) {
      document.body.classList.toggle('mobile-view-library', shouldLib);
    }
    const nav = document.getElementById('mobile-bottom-nav');
    if (!nav) return;
    const panel = document.getElementById('np-queue-panel') || document.getElementById('queue-panel');
    const isQueueOpen = panel && panel.classList.contains('open');

    const btnHome = nav.querySelector('#btn-mobile-nav-home');
    const btnSearch = nav.querySelector('#btn-mobile-nav-search');
    const btnLibrary = nav.querySelector('#btn-mobile-nav-library');
    const btnQueue = nav.querySelector('#btn-mobile-nav-queue');

    let targetBtn = null;
    if (document.body.classList.contains('mobile-search-active') && btnSearch) {
      targetBtn = btnSearch;
    } else if (isQueueOpen && btnQueue) {
      targetBtn = btnQueue;
    } else if ((resolvedView === 'discover' || resolvedView === 'home') && btnHome) {
      targetBtn = btnHome;
    } else if (resolvedView === 'search' && btnSearch) {
      targetBtn = btnSearch;
    } else if ((resolvedView === 'library' || resolvedView === 'favorites' || resolvedView === 'local' || resolvedView === 'playlist-detail') && btnLibrary) {
      targetBtn = btnLibrary;
    } else if ((resolvedView === 'queue' || resolvedView === 'history') && btnQueue) {
      targetBtn = btnQueue;
    }

    nav.querySelectorAll('.mobile-nav-btn').forEach((item) => {
      const shouldActive = item === targetBtn;
      if (item.classList.contains('active') !== shouldActive) {
        item.classList.toggle('active', shouldActive);
      }
    });
    clearBottomNavItemBg(nav);
    syncMobileNavSlidingIndicator(false);
  }

  function observePresetsDrawer() {
    const railDrawer = document.getElementById('rail-drawer');
    if (!railDrawer) return;

    if (isMobile() && railDrawer.parentElement !== document.body) {
      document.body.appendChild(railDrawer);
    }

    const syncPresetBtn = () => {
      const isOpen = railDrawer.classList.contains('open') && !railDrawer.classList.contains('hidden');
      const nav = document.getElementById('mobile-bottom-nav');
      const btnPresets = nav ? nav.querySelector('#btn-mobile-nav-presets') : null;
      if (btnPresets) {
        if (isOpen && nav) {
          nav.querySelectorAll('.mobile-nav-btn').forEach((item) => {
            if (item !== btnPresets && item.classList.contains('active')) {
              item.classList.remove('active');
            }
          });
        }
        if (btnPresets.classList.contains('active') !== isOpen) {
          btnPresets.classList.toggle('active', isOpen);
        }
        if (!isOpen && window.state && window.state.currentView) {
          updateBottomNavActiveState(window.state.currentView);
        }
        syncMobileNavSlidingIndicator(false);
      }
      const tvkPresetsBtn = document.getElementById('btn-tvk-presets');
      if (tvkPresetsBtn && tvkPresetsBtn.classList.contains('active') !== isOpen) {
        tvkPresetsBtn.classList.toggle('active', isOpen);
      }
      const tvk = document.getElementById('tv-karaoke');
      const inTvk = Boolean(tvk && !tvk.classList.contains('hidden'));
      if (railDrawer.classList.contains('in-tvk') !== inTvk) {
        railDrawer.classList.toggle('in-tvk', inTvk);
      }
      const presetsBackdrop = document.getElementById('tvk-presets-backdrop');
      if (presetsBackdrop) {
        const shouldHide = !isOpen;
        if (presetsBackdrop.classList.contains('hidden') !== shouldHide) {
          presetsBackdrop.classList.toggle('hidden', shouldHide);
        }
      }
      if (isOpen && nav && typeof nav._hideNavTip === 'function') {
        nav._hideNavTip();
      }
    };

    const obs = new MutationObserver(syncPresetBtn);
    obs.observe(railDrawer, { attributes: true, attributeFilter: ['class'] });

    document.addEventListener('click', (e) => {
      if (!isMobile()) return;
      if (railDrawer.classList.contains('open') && !railDrawer.classList.contains('hidden')) {
        const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
        const inDrawer = railDrawer.contains(e.target) || path.includes(railDrawer);
        if (!inDrawer && !e.target.closest('#btn-mobile-nav-presets') && !e.target.closest('#btn-toggle-presets-drawer') && !e.target.closest('#btn-sb-presets') && !e.target.closest('#btn-tvk-presets')) {
          const closeBtn = document.getElementById('btn-close-rail-drawer');
          if (closeBtn) {
            closeBtn.click();
          } else {
            railDrawer.classList.remove('open');
            setTimeout(() => {
              if (!railDrawer.classList.contains('open')) {
                railDrawer.classList.add('hidden');
              }
            }, 260);
          }
          const nav = document.getElementById('mobile-bottom-nav');
          const btnPresets = nav ? nav.querySelector('#btn-mobile-nav-presets') : null;
          if (btnPresets) btnPresets.classList.remove('active');
          const tvkPresetsBtn = document.getElementById('btn-tvk-presets');
          if (tvkPresetsBtn) tvkPresetsBtn.classList.remove('active');
        }
      }
    });
  }

  function initKeyboardSafeLayout() {
    const TEXT_TYPES = ['text', 'search', 'password', 'email', 'url', 'number', 'tel'];
    const isTextInput = (el) => !!el && (
      (el.tagName === 'INPUT' && TEXT_TYPES.includes((el.getAttribute('type') || 'text').toLowerCase())) ||
      el.tagName === 'TEXTAREA' ||
      el.isContentEditable === true
    );

    let nativeKbHeight = 0;
    let activeBackdrop = null;
    let activeCard = null;
    let blurTimer = 0;
    let scrollTimer1 = 0;
    let scrollTimer2 = 0;

    const getModalBackdropForInput = (inputEl) => {
      if (!inputEl || !inputEl.closest) return null;
      return inputEl.closest('.modal-backdrop, #pl-folder-edit-backdrop, .pl-folder-edit-backdrop, .pl-folder-modal-backdrop');
    };

    const getModalCardForBackdrop = (backdrop) => {
      if (!backdrop) return null;
      return backdrop.querySelector(':scope > :is(.dialog-card, .modal-card, .settings-card, .audio-menu-card, .download-modal-card, .cache-modal-card, .custom-lyrics-card, .ota-update-sheet, .pl-folder-edit-modal, .modal-content, .modal-box)');
    };

    const resetModalKeyboardShift = () => {
      clearTimeout(scrollTimer1);
      clearTimeout(scrollTimer2);
      document.body.classList.remove('keyboard-modal-open');
      document.documentElement.style.removeProperty('--kb-height');
      document.documentElement.style.removeProperty('--kb-visible-h');
      if (activeBackdrop) {
        activeBackdrop.classList.remove('is-kb-shifted');
        activeBackdrop.style.removeProperty('align-items');
        activeBackdrop.style.removeProperty('padding-top');
        activeBackdrop.style.removeProperty('padding-bottom');
        activeBackdrop = null;
      }
      if (activeCard) {
        activeCard.style.removeProperty('max-height');
        activeCard = null;
      }
    };
    window.resetMobileKeyboardModalShift = resetModalKeyboardShift;

    const KB_THRESHOLD_PX = 80;

    const syncModalKeyboardShift = (shouldScroll = false) => {
      if (!isMobile()) {
        document.body.classList.remove('keyboard-open');
        resetModalKeyboardShift();
        return;
      }
      const active = document.activeElement;
      const fullH = window.innerHeight || document.documentElement.clientHeight || 800;
      const vv = window.visualViewport;
      const vvH = vv ? vv.height : fullH;
      const vvShrink = vv ? Math.max(0, Math.round(fullH - vvH)) : 0;
      const kbH = Math.max(nativeKbHeight, vvShrink);
      const hasActiveKeyboard = kbH > KB_THRESHOLD_PX;
      const textFocused = isTextInput(active);

      if (!textFocused || !hasActiveKeyboard) {
        document.body.classList.remove('keyboard-open');
        resetModalKeyboardShift();
        return;
      }

      document.body.classList.add('keyboard-open');
      const visibleH = Math.max(180, Math.min(vvH, fullH - kbH));
      document.documentElement.style.setProperty('--kb-height', `${kbH}px`);
      document.documentElement.style.setProperty('--kb-visible-h', `${Math.round(visibleH)}px`);

      const backdrop = getModalBackdropForInput(active);
      if (!backdrop || backdrop.classList.contains('hidden')) {
        if (activeBackdrop) {
          resetModalKeyboardShift();
          document.body.classList.add('keyboard-open');
          document.documentElement.style.setProperty('--kb-height', `${kbH}px`);
          document.documentElement.style.setProperty('--kb-visible-h', `${Math.round(visibleH)}px`);
        }
        return;
      }

      if (activeBackdrop && activeBackdrop !== backdrop) {
        resetModalKeyboardShift();
      }

      const card = getModalCardForBackdrop(backdrop);
      activeBackdrop = backdrop;
      activeCard = card;

      const maxCardH = Math.max(160, Math.round(visibleH - 24));
      document.body.classList.add('keyboard-modal-open');

      backdrop.classList.add('is-kb-shifted');
      backdrop.style.setProperty('align-items', 'flex-end', 'important');
      backdrop.style.removeProperty('padding-top');
      backdrop.style.setProperty('padding-bottom', `${kbH}px`, 'important');
      if (card) {
        card.style.setProperty('max-height', `${maxCardH}px`, 'important');
      }

      if (shouldScroll && typeof active.scrollIntoView === 'function') {
        requestAnimationFrame(() => {
          try {
            active.scrollIntoView({ block: 'center', behavior: 'smooth' });
          } catch (_) {}
        });
      }
    };
    window.syncMobileKeyboardModalShift = syncModalKeyboardShift;

    const onFocusIn = (e) => {
      if (!isMobile()) return;
      if (isTextInput(e.target)) {
        clearTimeout(blurTimer);
        syncModalKeyboardShift(true);
        clearTimeout(scrollTimer1);
        clearTimeout(scrollTimer2);
        scrollTimer1 = setTimeout(() => syncModalKeyboardShift(true), 160);
        scrollTimer2 = setTimeout(() => syncModalKeyboardShift(true), 360);
      }
    };

    const onFocusOut = (e) => {
      if (!isMobile()) return;
      if (isTextInput(e.target)) {
        clearTimeout(blurTimer);
        blurTimer = setTimeout(() => {
          if (!isTextInput(document.activeElement)) {
            document.body.classList.remove('keyboard-open');
            resetModalKeyboardShift();
          } else {
            syncModalKeyboardShift(true);
          }
        }, 90);
      }
    };

    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);

    if (window.visualViewport) {
      const onVvChange = () => {
        if (!isMobile()) return;
        const fullH = window.innerHeight || document.documentElement.clientHeight || 800;
        const vvShrink = Math.max(0, Math.round(fullH - window.visualViewport.height));
        const kbH = Math.max(nativeKbHeight, vvShrink);
        if (kbH <= KB_THRESHOLD_PX) {
          if (activeBackdrop || document.body.classList.contains('keyboard-open')) {
            document.body.classList.remove('keyboard-open');
            resetModalKeyboardShift();
          }
          return;
        }
        syncModalKeyboardShift(true);
      };
      window.visualViewport.addEventListener('resize', onVvChange, { passive: true });
      window.visualViewport.addEventListener('scroll', onVvChange, { passive: true });
    }

    try {
      const kbPlugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Keyboard;
      if (kbPlugin && typeof kbPlugin.addListener === 'function') {
        const onKbShow = (info) => {
          nativeKbHeight = Math.max(0, Math.round(Number(info && info.keyboardHeight) || 0));
          syncModalKeyboardShift(true);
        };
        const onKbHide = () => {
          nativeKbHeight = 0;
          document.body.classList.remove('keyboard-open');
          resetModalKeyboardShift();
        };
        const r1 = kbPlugin.addListener('keyboardWillShow', onKbShow);
        const r2 = kbPlugin.addListener('keyboardDidShow', onKbShow);
        const r3 = kbPlugin.addListener('keyboardWillHide', onKbHide);
        const r4 = kbPlugin.addListener('keyboardDidHide', onKbHide);
        [r1, r2, r3, r4].forEach((p) => {
          if (p && typeof p.catch === 'function') p.catch(() => {});
        });
      }
    } catch (_) {}
  }

  const MTS_SOLAR_ICONS = {
    favOn: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M2 9.1371C2 14 6.01943 16.5914 8.96173 18.9109C10 19.7294 11 20.5 12 20.5C13 20.5 14 19.7294 15.0383 18.9109C17.9806 16.5914 22 14 22 9.1371C22 4.27416 16.4998 0.825464 12 5.50063C7.50016 0.825464 2 4.27416 2 9.1371Z"/></svg>',
    favOff: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" class="riff-heart-icon"><path d="M2 9.1371C2 14 6.01943 16.5914 8.96173 18.9109C10 19.7294 11 20.5 12 20.5C13 20.5 14 19.7294 15.0383 18.9109C17.9806 16.5914 22 14 22 9.1371C22 4.27416 16.4998 0.825464 12 5.50063C7.50016 0.825464 2 4.27416 2 9.1371Z" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    playlist: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path fill-rule="evenodd" clip-rule="evenodd" d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22ZM12.75 9C12.75 8.58579 12.4142 8.25 12 8.25C11.5858 8.25 11.25 8.58579 11.25 9V11.25H9C8.58579 11.25 8.25 11.5858 8.25 12C8.25 12.4142 8.58579 12.75 9 12.75H11.25V15C11.25 15.4142 11.5858 15.75 12 15.75C12.4142 15.75 12.75 15.4142 12.75 15V12.75H15C15.4142 12.75 15.75 12.4142 15.75 12C15.75 11.5858 15.4142 11.25 15 11.25H12.75V9Z"/></svg>',
    'play-next': '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M5.12 4.38C4.3 3.9 3.25 4.49 3.25 5.44V18.56C3.25 19.51 4.3 20.1 5.12 19.62L16.37 13.06C17.18 12.59 17.18 11.41 16.37 10.94L5.12 4.38Z"/><path d="M19.75 5C19.75 4.45 19.3 4 18.75 4C18.2 4 17.75 4.45 17.75 5V19C17.75 19.55 18.2 20 18.75 20C19.3 20 19.75 19.55 19.75 19V5Z"/></svg>',
    share: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M13.5 4.07C13.5 3.16 14.59 2.69 15.25 3.31L21.66 9.31C22.11 9.73 22.11 10.45 21.66 10.87L15.25 16.87C14.59 17.49 13.5 17.02 13.5 16.11V13.4C8.92 13.4 5.71 14.79 3.63 18.14C3.31 18.66 2.5 18.42 2.52 17.81C2.73 11.61 6.72 7.12 13.5 6.82V4.07Z"/></svg>',
    queue: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke-width="1.5" class="solar solar-playlist-minimalistic-linear"><path d="M20 6L3 6" stroke-linecap="round" stroke-currentColor"/><path d="M10 16H3" stroke-linecap="round" stroke-currentColor"/><path d="M10 11H3" stroke-linecap="round" stroke-currentColor"/><path d="M14.25 13.5C14.25 11.604 14.25 10.656 14.6633 10.1174C14.9862 9.69661 15.4631 9.4213 15.9889 9.35206C16.662 9.26345 17.483 9.73744 19.125 10.6854C20.767 11.6334 21.588 12.1074 21.8478 12.7347C22.0507 13.2247 22.0507 13.7753 21.8478 14.2654C21.588 14.8926 20.767 15.3666 19.125 16.3146C17.483 17.2626 16.662 17.7366 15.9889 17.648C15.4631 17.5787 14.9862 17.3034 14.6633 16.8826C14.25 16.344 14.25 15.396 14.25 13.5Z" stroke-linecap="round" stroke-currentColor"/></svg>',
    'add-sidebar-lib': '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M5 6.2C5 4.43 6.43 3 8.2 3H15.8C17.57 3 19 4.43 19 6.2V19.65C19 20.89 17.57 21.58 16.59 20.82L12.61 17.72C12.25 17.44 11.75 17.44 11.39 17.72L7.41 20.82C6.43 21.58 5 20.89 5 19.65V6.2Z"/></svg>',
    'pin-sidebar': '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M19.1835 7.80516L16.2188 4.83755C14.1921 2.8089 13.1788 1.79457 12.0904 2.03468C11.0021 2.2748 10.5086 3.62155 9.5217 6.31506L8.85373 8.1381C8.59063 8.85617 8.45908 9.2152 8.22239 9.49292C8.11619 9.61754 7.99536 9.72887 7.86251 9.82451C7.56644 10.0377 7.19811 10.1392 6.46145 10.3423C4.80107 10.8 3.97088 11.0289 3.65804 11.5721C3.5228 11.8069 3.45242 12.0735 3.45413 12.3446C3.45809 12.9715 4.06698 13.581 5.28476 14.8L6.69935 16.2163L2.22345 20.6964C1.92552 20.9946 1.92552 21.4782 2.22345 21.7764C2.52138 22.0746 3.00443 22.0746 3.30236 21.7764L7.77841 17.2961L9.24441 18.7635C10.4699 19.9902 11.0827 20.6036 11.7134 20.6045C11.9792 20.6049 12.2404 20.5358 12.4713 20.4041C13.0192 20.0914 13.2493 19.2551 13.7095 17.5825C13.9119 16.8472 14.013 16.4795 14.2254 16.1835C14.3184 16.054 14.4262 15.9358 14.5468 15.8314C14.8221 15.593 15.1788 15.459 15.8922 15.191L17.7362 14.4981C20.4 13.4973 21.7319 12.9969 21.9667 11.9115C22.2014 10.826 21.1954 9.81905 19.1835 7.80516Z"/></svg>',
    pin: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M19.1835 7.80516L16.2188 4.83755C14.1921 2.8089 13.1788 1.79457 12.0904 2.03468C11.0021 2.2748 10.5086 3.62155 9.5217 6.31506L8.85373 8.1381C8.59063 8.85617 8.45908 9.2152 8.22239 9.49292C8.11619 9.61754 7.99536 9.72887 7.86251 9.82451C7.56644 10.0377 7.19811 10.1392 6.46145 10.3423C4.80107 10.8 3.97088 11.0289 3.65804 11.5721C3.5228 11.8069 3.45242 12.0735 3.45413 12.3446C3.45809 12.9715 4.06698 13.581 5.28476 14.8L6.69935 16.2163L2.22345 20.6964C1.92552 20.9946 1.92552 21.4782 2.22345 21.7764C2.52138 22.0746 3.00443 22.0746 3.30236 21.7764L7.77841 17.2961L9.24441 18.7635C10.4699 19.9902 11.0827 20.6036 11.7134 20.6045C11.9792 20.6049 12.2404 20.5358 12.4713 20.4041C13.0192 20.0914 13.2493 19.2551 13.7095 17.5825C13.9119 16.8472 14.013 16.4795 14.2254 16.1835C14.3184 16.054 14.4262 15.9358 14.5468 15.8314C14.8221 15.593 15.1788 15.459 15.8922 15.191L17.7362 14.4981C20.4 13.4973 21.7319 12.9969 21.9667 11.9115C22.2014 10.826 21.1954 9.81905 19.1835 7.80516Z"/></svg>',
    download: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path fill-rule="evenodd" clip-rule="evenodd" d="M12 1.25C11.5858 1.25 11.25 1.58579 11.25 2V12.9726L9.56944 11.0119C9.29988 10.6974 8.8264 10.661 8.51191 10.9306C8.19741 11.2001 8.16099 11.6736 8.43056 11.9881L11.4306 15.4881C11.573 15.6543 11.7811 15.75 12 15.75C12.2189 15.75 12.427 15.6543 12.5694 15.4881L15.5694 11.9881C15.839 11.6736 15.8026 11.2001 15.4881 10.9306C15.1736 10.661 14.7001 10.6974 14.4306 11.0119L12.75 12.9726V2C12.75 1.58579 12.4142 1.25 12 1.25Z"/><path d="M14.25 9V9.37828C14.9836 9.11973 15.8312 9.2491 16.4642 9.79167C17.4077 10.6004 17.517 12.0208 16.7083 12.9643L13.7083 16.4643C13.2808 16.963 12.6568 17.25 12 17.25C11.3431 17.25 10.7191 16.963 10.2916 16.4643L7.29163 12.9643C6.48293 12.0208 6.5922 10.6004 7.53568 9.79167C8.16868 9.2491 9.01637 9.11973 9.74996 9.37828V9H8C5.17157 9 3.75736 9 2.87868 9.87868C2 10.7574 2 12.1716 2 15V16C2 18.8284 2 20.2426 2.87868 21.1213C3.75736 22 5.17157 22 7.99999 22H16C18.8284 22 20.2426 22 21.1213 21.1213C22 20.2426 22 18.8284 22 16V15C22 12.1716 22 10.7574 21.1213 9.87868C20.2426 9 18.8284 9 16 9H14.25Z"/></svg>',
    banner: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M2 12C2 7.28595 2 4.92893 3.46447 3.46447C4.92893 2 7.28595 2 12 2C16.714 2 19.0711 2 20.5355 3.46447C22 4.92893 22 7.28595 22 12C22 16.714 22 19.0711 20.5355 20.5355C19.0711 22 16.714 22 12 22C7.28595 22 4.92893 22 3.46447 20.5355C2 19.0711 2 16.714 2 12ZM16 10C17.1046 10 18 9.10457 18 8C18 6.89543 17.1046 6 16 6C14.8954 6 14 6.89543 14 8C14 9.10457 14.8954 10 16 10ZM4.5 16.5C4.5 17.3284 5.17157 18 6 18H18C18.8284 18 19.5 17.3284 19.5 16.5C19.5 16.1211 19.357 15.756 19.0997 15.4777L16.3204 12.4706C15.7644 11.869 14.8286 11.8256 14.2194 12.3738L12.6604 13.7769C12.0637 14.3139 11.1476 14.2738 10.6003 13.6867L8.91827 11.882C8.32924 11.2499 7.33573 11.2244 6.71452 11.8256L4.95645 13.5269C4.66473 13.8092 4.5 14.1977 4.5 14.6036V16.5Z"/></svg>',
    rename: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M13.94 5L19 10.06L9.062 20a2.25 2.25 0 0 1-.999.58l-5.116 1.395a.75.75 0 0 1-.92-.921l1.395-5.116a2.25 2.25 0 0 1 .58-.999L13.938 5zm7.09-2.03a3.578 3.578 0 0 1 0 5.06l-.97.97L15 3.94l.97-.97a3.578 3.578 0 0 1 5.06 0z"/></svg>',
    'reset-audio-source': '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12.0789 2.25C7.28537 2.25 3.34474 5.913 2.96052 10.5833H1.99999C1.69611 10.5833 1.42226 10.7667 1.30652 11.0477C1.19078 11.3287 1.25603 11.6517 1.47175 11.8657L3.15156 13.5324C3.44397 13.8225 3.91564 13.8225 4.20805 13.5324L5.88786 11.8657C6.10358 11.6517 6.16883 11.3287 6.05309 11.0477C5.93735 10.7667 5.6635 10.5833 5.35961 10.5833H4.46677C4.84649 6.75167 8.10476 3.75 12.0789 3.75C14.8484 3.75 17.2727 5.20845 18.6156 7.39279C18.8325 7.74565 19.2944 7.85585 19.6473 7.63892C20.0001 7.42199 20.1103 6.96007 19.8934 6.60721C18.287 3.99427 15.3873 2.25 12.0789 2.25Z"/><path d="M20.8411 10.4666C20.5489 10.1778 20.0788 10.1778 19.7867 10.4666L18.1004 12.1333C17.8841 12.3471 17.8183 12.6703 17.9339 12.9517C18.0495 13.233 18.3235 13.4167 18.6277 13.4167H19.5268C19.1455 17.2462 15.8759 20.25 11.8827 20.25C9.10023 20.25 6.66583 18.7903 5.31793 16.6061C5.10039 16.2536 4.6383 16.1442 4.2858 16.3618C3.93331 16.5793 3.8239 17.0414 4.04143 17.3939C5.65404 20.007 8.56403 21.75 11.8827 21.75C16.6906 21.75 20.6474 18.0892 21.0331 13.4167H22.0001C22.3043 13.4167 22.5783 13.233 22.6939 12.9517C22.8094 12.6703 22.7437 12.3471 22.5273 12.1333L20.8411 10.4666Z"/></svg>',
    'top-moment': '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 2.5L14.82 8.21L21.12 9.13L16.56 13.57L17.64 19.85L12 16.88L6.36 19.85L7.44 13.57L2.88 9.13L9.18 8.21L12 2.5Z"/></svg>',
    'remove-pl': '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M9.1709 4C9.58273 2.83481 10.694 2 12.0002 2C13.3064 2 14.4177 2.83481 14.8295 4H18.5002C18.9144 4 19.2502 4.33579 19.2502 4.75C19.2502 5.16421 18.9144 5.5 18.5002 5.5H5.5002C5.08598 5.5 4.7502 5.16421 4.7502 4.75C4.7502 4.33579 5.08598 4 5.5002 4H9.1709ZM6.5 7.5H17.5L16.7124 18.5262C16.5724 20.4868 14.9412 22 12.9756 22H11.0244C9.05882 22 7.42764 20.4868 7.2876 18.5262L6.5 7.5Z"/></svg>',
    'remove-q': '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M9.1709 4C9.58273 2.83481 10.694 2 12.0002 2C13.3064 2 14.4177 2.83481 14.8295 4H18.5002C18.9144 4 19.2502 4.33579 19.2502 4.75C19.2502 5.16421 18.9144 5.5 18.5002 5.5H5.5002C5.08598 5.5 4.7502 5.16421 4.7502 4.75C4.7502 4.33579 5.08598 4 5.5002 4H9.1709ZM6.5 7.5H17.5L16.7124 18.5262C16.5724 20.4868 14.9412 22 12.9756 22H11.0244C9.05882 22 7.42764 20.4868 7.2876 18.5262L6.5 7.5Z"/></svg>',
    'remove-local': '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M9.1709 4C9.58273 2.83481 10.694 2 12.0002 2C13.3064 2 14.4177 2.83481 14.8295 4H18.5002C18.9144 4 19.2502 4.33579 19.2502 4.75C19.2502 5.16421 18.9144 5.5 18.5002 5.5H5.5002C5.08598 5.5 4.7502 5.16421 4.7502 4.75C4.7502 4.33579 5.08598 4 5.5002 4H9.1709ZM6.5 7.5H17.5L16.7124 18.5262C16.5724 20.4868 14.9412 22 12.9756 22H11.0244C9.05882 22 7.42764 20.4868 7.2876 18.5262L6.5 7.5Z"/></svg>',
    'block-track': '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path fill-rule="evenodd" clip-rule="evenodd" d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22ZM18.03 7.03L7.03 18.03C8.4 19.11 10.12 19.75 12 19.75C16.28 19.75 19.75 16.28 19.75 12C19.75 10.12 19.11 8.4 18.03 7.03ZM5.97 16.97L16.97 5.97C15.6 4.89 13.88 4.25 12 4.25C7.72 4.25 4.25 7.72 4.25 12C4.25 13.88 4.89 15.6 5.97 16.97Z"/></svg>',
    'block-artist': '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><circle cx="10" cy="6.5" r="4"/><path d="M13.5 14.2C12.42 13.75 11.24 13.5 10 13.5C5.58 13.5 2 15.74 2 18.5C2 20.1 3.74 21 6.5 21H12.2C11.44 19.98 11 18.72 11 17.35C11 16.12 11.98 14.95 13.5 14.2Z"/><path fill-rule="evenodd" clip-rule="evenodd" d="M17.5 22C20.2614 22 22.5 19.7614 22.5 17C22.5 14.2386 20.2614 12 17.5 12C14.7386 12 12.5 14.2386 12.5 17C12.5 19.7614 14.7386 22 17.5 22ZM20.1 15.46L15.96 19.6C16.43 19.86 16.95 20 17.5 20C19.16 20 20.5 18.66 20.5 17C20.5 16.45 20.36 15.93 20.1 15.46ZM14.9 18.54L19.04 14.4C18.57 14.14 18.05 14 17.5 14C15.84 14 14.5 15.34 14.5 17C14.5 17.55 14.64 18.07 14.9 18.54Z"/></svg>',
    musicNote: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M13.75 2C13.75 1.58579 13.4142 1.25 13 1.25C12.5858 1.25 12.25 1.58579 12.25 2V14.5359C11.4003 13.7384 10.2572 13.25 9 13.25C6.37665 13.25 4.25 15.3766 4.25 18C4.25 20.6234 6.37665 22.75 9 22.75C11.6234 22.75 13.75 20.6234 13.75 18V6.243C14.9875 7.77225 16.8795 8.75 19 8.75C19.4142 8.75 19.75 8.41421 19.75 8C19.75 7.58579 19.4142 7.25 19 7.25C16.1005 7.25 13.75 4.8995 13.75 2Z"/></svg>'
  };

  let mtsBackdrop = null;
  let mtsSheet = null;
  let mtsCloseTimer = null;
  let mtsCloseEndHandler = null;
  let mtsOpenRaf1 = 0;
  let mtsOpenRaf2 = 0;
  let mtsClosing = false;

  function getMtsShortLabel(it) {
    const tr = (s) => (typeof window.t === 'function' ? window.t(s) : s);
    if (it.id === 'fav') return it.active ? tr('Liked') : tr('Like');
    if (it.id === 'playlist') return tr('Playlist');
    if (it.id === 'play-next') return tr('Play next');
    if (it.id === 'share') return tr('Share');
    if (it.id === 'queue') return tr('Queue');
    if (it.id === 'download') return tr('Download');
    return tr(it.label || '');
  }

  function getMtsSolarIcon(it) {
    if (it.id === 'fav') return it.active ? MTS_SOLAR_ICONS.favOn : MTS_SOLAR_ICONS.favOff;
    return MTS_SOLAR_ICONS[it.id] || it.icon || '';
  }

  function clearMtsPendingTimers() {
    if (mtsOpenRaf1) {
      cancelAnimationFrame(mtsOpenRaf1);
      mtsOpenRaf1 = 0;
    }
    if (mtsOpenRaf2) {
      cancelAnimationFrame(mtsOpenRaf2);
      mtsOpenRaf2 = 0;
    }
    if (mtsCloseTimer) {
      clearTimeout(mtsCloseTimer);
      mtsCloseTimer = null;
    }
    if (mtsSheet && mtsCloseEndHandler) {
      mtsSheet.removeEventListener('transitionend', mtsCloseEndHandler);
      mtsCloseEndHandler = null;
    }
  }

  function isMobileTrackSheetOpen() {
    return Boolean(mtsBackdrop && !mtsBackdrop.classList.contains('hidden') && !mtsClosing);
  }
  window.isMobileTrackSheetOpen = isMobileTrackSheetOpen;

  function closeMobileTrackSheet(onClosed) {
    if (!mtsBackdrop || !mtsSheet || mtsBackdrop.classList.contains('hidden')) {
      mtsClosing = false;
      if (typeof onClosed === 'function') onClosed();
      return;
    }
    if (mtsClosing) {
      if (typeof onClosed === 'function') setTimeout(onClosed, 220);
      return;
    }
    clearMtsPendingTimers();
    mtsClosing = true;
    mtsBackdrop.classList.remove('open');
    mtsBackdrop.classList.add('closing');
    mtsSheet.style.transition = '';
    mtsBackdrop.style.transition = '';
    mtsSheet.style.transform = '';
    mtsBackdrop.style.opacity = '';

    let finalized = false;
    const finalize = () => {
      if (finalized) return;
      finalized = true;
      clearMtsPendingTimers();
      mtsClosing = false;
      if (mtsBackdrop) {
        mtsBackdrop.classList.remove('open', 'closing');
        mtsBackdrop.classList.add('hidden');
        mtsBackdrop.setAttribute('aria-hidden', 'true');
        mtsBackdrop.style.opacity = '';
        mtsBackdrop.style.transition = '';
      }
      if (mtsSheet) {
        mtsSheet.style.transform = '';
        mtsSheet.style.transition = '';
      }
      if (typeof onClosed === 'function') onClosed();
    };

    if (
      document.body.classList.contains('perf') ||
      document.body.classList.contains('disable-animations') ||
      document.body.classList.contains('force-reduced-motion') ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    ) {
      finalize();
      return;
    }

    mtsCloseEndHandler = (ev) => {
      if (ev.target === mtsSheet && ev.propertyName === 'transform') {
        finalize();
      }
    };
    mtsSheet.addEventListener('transitionend', mtsCloseEndHandler);
    mtsCloseTimer = setTimeout(finalize, 340);
  }
  window.closeMobileTrackSheet = closeMobileTrackSheet;

  function ensureMobileTrackSheet() {
    if (mtsBackdrop && mtsSheet && mtsBackdrop.isConnected) return;
    mtsBackdrop = document.getElementById('mobile-track-sheet-backdrop');
    if (!mtsBackdrop) {
      mtsBackdrop = document.createElement('div');
      mtsBackdrop.id = 'mobile-track-sheet-backdrop';
      mtsBackdrop.className = 'mobile-track-sheet-backdrop hidden';
      mtsBackdrop.setAttribute('aria-hidden', 'true');
      mtsBackdrop.innerHTML = '<div id="mobile-track-sheet" class="mobile-track-sheet" role="dialog" aria-modal="true"><div class="mts-handle-zone"><div class="mts-handle"></div></div><div class="mts-track-header"></div><div class="mts-quick-grid"></div><div class="mts-action-list"></div></div>';
      document.body.appendChild(mtsBackdrop);
    }
    mtsSheet = mtsBackdrop.querySelector('#mobile-track-sheet');

    let backdropDownOnSelf = false;
    mtsBackdrop.addEventListener('pointerdown', (e) => {
      backdropDownOnSelf = (e.target === mtsBackdrop);
    }, { passive: true });

    mtsBackdrop.addEventListener('click', (e) => {
      if (e.target === mtsBackdrop && backdropDownOnSelf) {
        backdropDownOnSelf = false;
        closeMobileTrackSheet();
      }
    });

    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let inList = false;
    let canDrag = false;
    let dragEngaged = false;
    let dragLockedOut = false;
    let lastDy = 0;
    let dragRaf = 0;
    let cachedSheetH = 380;

    mtsSheet.addEventListener('touchstart', (e) => {
      if (!e.touches || e.touches.length !== 1) return;
      const listEl = mtsSheet.querySelector('.mts-action-list');
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      startTime = Date.now();
      inList = Boolean(e.target && e.target.closest && e.target.closest('.mts-action-list'));
      canDrag = !inList || !listEl || listEl.scrollTop <= 1;
      dragEngaged = false;
      dragLockedOut = false;
      lastDy = 0;
    }, { passive: true });

    mtsSheet.addEventListener('touchmove', (e) => {
      if (!canDrag || dragLockedOut || !e.touches || e.touches.length !== 1) return;
      const listEl = mtsSheet.querySelector('.mts-action-list');
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;

      if (!dragEngaged) {
        if (inList && listEl && listEl.scrollTop > 1) {
          dragLockedOut = true;
          return;
        }
        if (dy < -5 || Math.abs(dx) > Math.abs(dy)) {
          dragLockedOut = true;
          return;
        }
        if (dy > 10) {
          dragEngaged = true;
          cachedSheetH = Math.max(240, mtsSheet.offsetHeight || 380);
          document.body.classList.add('is-dragging-sheet');
          mtsSheet.style.transition = 'none';
          mtsBackdrop.style.transition = 'none';
        } else {
          return;
        }
      }

      if (e.cancelable) e.preventDefault();
      lastDy = Math.max(0, dy);
      if (!dragRaf) {
        dragRaf = requestAnimationFrame(() => {
          dragRaf = 0;
          if (!dragEngaged || !mtsSheet || !mtsBackdrop) return;
          mtsSheet.style.transform = `translate3d(0, ${lastDy}px, 0)`;
          mtsBackdrop.style.opacity = String(Math.max(0, 1 - (lastDy / cachedSheetH)));
        });
      }
    }, { passive: false });

    const endSheetDrag = () => {
      if (dragRaf) {
        cancelAnimationFrame(dragRaf);
        dragRaf = 0;
      }
      if (!dragEngaged) {
        canDrag = false;
        dragLockedOut = false;
        return;
      }
      dragEngaged = false;
      canDrag = false;
      dragLockedOut = false;
      document.body.classList.remove('is-dragging-sheet');
      const elapsed = Math.max(1, Date.now() - startTime);
      const velocity = lastDy / elapsed;
      if (lastDy > 72 || (lastDy > 34 && velocity > 0.45)) {
        closeMobileTrackSheet();
      } else {
        mtsSheet.style.transition = '';
        mtsBackdrop.style.transition = '';
        mtsSheet.style.transform = '';
        mtsBackdrop.style.opacity = '';
      }
    };

    mtsSheet.addEventListener('touchend', endSheetDrag, { passive: true });
    mtsSheet.addEventListener('touchcancel', endSheetDrag, { passive: true });
  }

  function openMobileTrackSheet(track, items, options) {
    ensureMobileTrackSheet();
    clearMtsPendingTimers();
    mtsClosing = false;

    const headerEl = mtsSheet.querySelector('.mts-track-header');
    const gridEl = mtsSheet.querySelector('.mts-quick-grid');
    const listEl = mtsSheet.querySelector('.mts-action-list');
    const tr = (s) => (typeof window.t === 'function' ? window.t(s) : s);

    const thumb = (typeof window.getTrackThumbUrl === 'function' ? window.getTrackThumbUrl(track) : '') || (track && (track.thumbnail || track.cover)) || '';
    headerEl.innerHTML = `<div class="mts-track-art">${thumb ? `<img src="${escapeHtml(thumb)}" alt="" decoding="async" referrerpolicy="no-referrer">` : MTS_SOLAR_ICONS.musicNote}</div><div class="mts-track-meta"><div class="mts-track-title">${escapeHtml((track && track.title) || 'Untitled')}</div><div class="mts-track-artist">${escapeHtml((track && track.artist) || 'Unknown artist')}</div></div>`;
    const headerImg = headerEl.querySelector('.mts-track-art img');
    if (headerImg) {
      headerImg.onerror = () => {
        const box = headerEl.querySelector('.mts-track-art');
        if (box) box.innerHTML = MTS_SOLAR_ICONS.musicNote;
      };
    }

    const actionItems = (Array.isArray(items) ? items : []).filter((it) => it && !it.divider && typeof it.action === 'function');
    const preferredQuickIds = ['fav', 'playlist', 'play-next', 'share'];
    const quickItems = [];
    const usedSet = new Set();

    preferredQuickIds.forEach((qid) => {
      const found = actionItems.find((it) => it.id === qid && !usedSet.has(it));
      if (found) {
        quickItems.push(found);
        usedSet.add(found);
      }
    });
    for (let i = 0; i < actionItems.length && quickItems.length < 4; i++) {
      if (!usedSet.has(actionItems[i])) {
        quickItems.push(actionItems[i]);
        usedSet.add(actionItems[i]);
      }
    }
    const listItems = actionItems.filter((it) => !usedSet.has(it));

    gridEl.innerHTML = '';
    quickItems.forEach((it) => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'mts-quick-tile' + (it.active ? ' is-active' : '') + (it.danger ? ' danger' : '');
      const tileIconHtml = (it.id === 'start-radio' && it.icon) ? it.icon : getMtsSolarIcon(it);
      tile.innerHTML = `<span class="mts-quick-tile-icon">${tileIconHtml}</span><span class="mts-quick-tile-label">${escapeHtml(getMtsShortLabel(it))}</span>`;
      tile.addEventListener('click', (ev) => {
        ev.stopPropagation();
        closeMobileTrackSheet();
        it.action();
      });
      gridEl.appendChild(tile);
    });

    listEl.innerHTML = '';
    listItems.forEach((it) => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'mts-action-row' + (it.active ? ' is-active' : '') + (it.danger ? ' danger' : '');
      const lbl = tr(it.label || '');
      if (it.id === 'reset-audio-source' && it.isNonSearchTrack) {
        row.innerHTML = `${it.origThumb ? `<img class="mts-action-thumb" src="${escapeHtml(it.origThumb)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : `<span class="mts-action-icon">${getMtsSolarIcon(it)}</span>`}<span class="mts-action-text-col"><span class="mts-action-label">${escapeHtml(lbl)}</span><span class="mts-action-sub"><span class="mts-action-source-ico">${it.sourcePlatformSvg || ''}</span><span class="mts-action-sub-title">${escapeHtml(it.origTitle || '')}</span></span></span>`;
        const thumbImg = row.querySelector('.mts-action-thumb');
        if (thumbImg) {
          thumbImg.onerror = () => {
            const sp = document.createElement('span');
            sp.className = 'mts-action-icon';
            sp.innerHTML = getMtsSolarIcon(it);
            thumbImg.replaceWith(sp);
          };
        }
        if (track && !track._sourceMeta && !it.isCurrentPlaying && window.state && window.state.serverPort) {
          fetch(`http://127.0.0.1:${window.state.serverPort}/api/search?q=${encodeURIComponent((track.artist || '') + ' - ' + (track.title || ''))}&platform=${track.platform || 'ytmusic'}&limit=1`)
            .then((r) => r.json())
            .then((sData) => {
              const res = (sData && (sData.tracks || sData.results))?.[0];
              if (!res) return;
              track._sourceMeta = {
                id: res.id || res.videoId,
                title: res.title,
                artist: res.artist,
                thumbnail: res.thumbnail || res.cover || '',
                platform: res.platform || track.platform || 'ytmusic',
                url: res.url || ''
              };
              const subTxt = row.querySelector('.mts-action-sub-title');
              if (subTxt && track._sourceMeta.title) subTxt.textContent = track._sourceMeta.title;
              const imgNode = row.querySelector('.mts-action-thumb');
              if (imgNode && track._sourceMeta.thumbnail) imgNode.src = track._sourceMeta.thumbnail;
            })
            .catch(() => {});
        }
      } else {
        const rowIconHtml = (it.id === 'start-radio' && it.icon) ? it.icon : getMtsSolarIcon(it);
        row.innerHTML = `<span class="mts-action-icon">${rowIconHtml}</span><span class="mts-action-label">${escapeHtml(lbl)}</span>`;
      }
      row.addEventListener('click', (ev) => {
        ev.stopPropagation();
        closeMobileTrackSheet();
        it.action();
      });
      listEl.appendChild(row);
    });

    listEl.scrollTop = 0;
    mtsBackdrop.style.opacity = '';
    mtsBackdrop.style.transition = '';
    mtsSheet.style.transform = '';
    mtsSheet.style.transition = '';
    mtsBackdrop.classList.remove('hidden', 'closing', 'open');
    mtsBackdrop.setAttribute('aria-hidden', 'false');

    mtsOpenRaf1 = requestAnimationFrame(() => {
      mtsOpenRaf1 = 0;
      mtsOpenRaf2 = requestAnimationFrame(() => {
        mtsOpenRaf2 = 0;
        if (mtsBackdrop && !mtsClosing) {
          mtsBackdrop.classList.add('open');
        }
      });
    });
  }
  window.openMobileTrackSheet = openMobileTrackSheet;

  const MNS_SOLAR_ICONS = {
    check: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12ZM16.0303 8.96967C16.3232 9.26256 16.3232 9.73744 16.0303 10.0303L11.0303 15.0303C10.7374 15.3232 10.2626 15.3232 9.96967 15.0303L7.96967 13.0303C7.67678 12.7374 7.67678 12.2626 7.96967 11.9697C8.26256 11.6768 8.73744 11.6768 9.03033 11.9697L10.5 13.4393L12.7348 11.2045L14.9697 8.96967C15.2626 8.67678 15.7374 8.67678 16.0303 8.96967Z" clip-rule="evenodd"/></svg>',
    error: '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12ZM12 6.25C12.4142 6.25 12.75 6.58579 12.75 7V13C12.75 13.4142 12.4142 13.75 12 13.75C11.5858 13.75 11.25 13.4142 11.25 13V7C11.25 6.58579 11.5858 6.25 12 6.25ZM12 17C12.5523 17 13 16.5523 13 16C13 15.4477 12.5523 15 12 15C11.4477 15 11 15.4477 11 16C11 16.5523 11.4477 17 12 17Z" clip-rule="evenodd"/></svg>',
    warning: '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M5.31171 10.7615C8.23007 5.58716 9.68925 3 12 3C14.3107 3 15.7699 5.58716 18.6883 10.7615L19.0519 11.4063C21.4771 15.7061 22.6897 17.856 21.5937 19.428C20.4978 21 17.7864 21 12.3637 21H11.6363C6.21356 21 3.50217 21 2.40626 19.428C1.31034 17.856 2.52291 15.7061 4.94805 11.4063L5.31171 10.7615ZM12 7.25C12.4142 7.25 12.75 7.58579 12.75 8V13C12.75 13.4142 12.4142 13.75 12 13.75C11.5858 13.75 11.25 13.4142 11.25 13V8C11.25 7.58579 11.5858 7.25 12 7.25ZM12 17C12.5523 17 13 16.5523 13 16C13 15.4477 12.5523 15 12 15C11.4477 15 11 15.4477 11 16C11 16.5523 11.4477 17 12 17Z" clip-rule="evenodd"/></svg>',
    info: '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12ZM12 17.75C12.4142 17.75 12.75 17.4142 12.75 17V11C12.75 10.5858 12.4142 10.25 12 10.25C11.5858 10.25 11.25 10.5858 11.25 11V17C11.25 17.4142 11.5858 17.75 12 17.75ZM12 7C12.5523 7 13 7.44772 13 8C13 8.55228 12.5523 9 12 9C11.4477 9 11 8.55228 11 8C11 7.44772 11.4477 7 12 7Z" clip-rule="evenodd"/></svg>'
  };

  let mnsBackdrop = null;
  let mnsSheet = null;
  let mnsCloseTimer = null;
  let mnsClosing = false;
  let mnsCurrentKey = '';
  const mnsQueue = [];

  function isMobileNoticeSheetOpen() {
    return Boolean(mnsBackdrop && !mnsBackdrop.classList.contains('hidden') && !mnsClosing);
  }
  window.isMobileNoticeSheetOpen = isMobileNoticeSheetOpen;

  function ensureMobileNoticeSheet() {
    if (mnsBackdrop && mnsSheet && mnsBackdrop.isConnected) return;
    mnsBackdrop = document.getElementById('mobile-notice-sheet-backdrop');
    if (!mnsBackdrop) {
      mnsBackdrop = document.createElement('div');
      mnsBackdrop.id = 'mobile-notice-sheet-backdrop';
      mnsBackdrop.className = 'mobile-notice-sheet-backdrop hidden';
      mnsBackdrop.setAttribute('aria-hidden', 'true');
      mnsBackdrop.innerHTML = `<div id="mobile-notice-sheet" class="mobile-notice-sheet" role="dialog" aria-modal="true" aria-live="polite"><div class="mns-handle-zone"><div class="mns-handle"></div></div><div class="mns-content"><span class="mns-icon" aria-hidden="true"></span><div class="mns-message"></div></div><button type="button" class="mns-ok-btn" id="btn-mobile-notice-ok">${MNS_SOLAR_ICONS.check}<span class="mns-ok-label">OK</span></button></div>`;
      document.body.appendChild(mnsBackdrop);
    }
    mnsSheet = mnsBackdrop.querySelector('#mobile-notice-sheet');

    const okBtn = mnsSheet.querySelector('#btn-mobile-notice-ok');
    if (okBtn && !okBtn._mnsBound) {
      okBtn._mnsBound = true;
      okBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeMobileNoticeBottomSheet();
      });
    }

    let downSelf = false;
    mnsBackdrop.addEventListener('pointerdown', (e) => {
      downSelf = (e.target === mnsBackdrop);
    }, { passive: true });
    mnsBackdrop.addEventListener('click', (e) => {
      if (e.target === mnsBackdrop && downSelf) {
        downSelf = false;
        closeMobileNoticeBottomSheet();
      }
    });

    let startY = 0;
    let startX = 0;
    let dragging = false;
    let lockedOut = false;
    let lastDy = 0;
    let dragH = 220;
    let mnsDragRaf = 0;

    mnsSheet.addEventListener('touchstart', (e) => {
      if (!e.touches || e.touches.length !== 1) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      dragging = false;
      lockedOut = false;
      lastDy = 0;
    }, { passive: true });

    mnsSheet.addEventListener('touchmove', (e) => {
      if (lockedOut || !e.touches || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;
      if (!dragging) {
        if (dy < -5 || Math.abs(dx) > Math.abs(dy)) {
          lockedOut = true;
          return;
        }
        if (dy > 8) {
          dragging = true;
          dragH = Math.max(160, mnsSheet.offsetHeight || 220);
          document.body.classList.add('is-dragging-sheet');
          mnsSheet.style.transition = 'none';
          mnsBackdrop.style.transition = 'none';
        } else {
          return;
        }
      }
      if (e.cancelable) e.preventDefault();
      lastDy = Math.max(0, dy);
      if (!mnsDragRaf) {
        mnsDragRaf = requestAnimationFrame(() => {
          mnsDragRaf = 0;
          if (!dragging || !mnsSheet || !mnsBackdrop) return;
          mnsSheet.style.transform = `translate3d(0, ${lastDy}px, 0)`;
          mnsBackdrop.style.opacity = String(Math.max(0, 1 - (lastDy / dragH)));
        });
      }
    }, { passive: false });

    const endDrag = () => {
      if (mnsDragRaf) {
        cancelAnimationFrame(mnsDragRaf);
        mnsDragRaf = 0;
      }
      if (!dragging) {
        lockedOut = false;
        return;
      }
      dragging = false;
      lockedOut = false;
      document.body.classList.remove('is-dragging-sheet');
      if (lastDy > 54) {
        closeMobileNoticeBottomSheet();
      } else {
        mnsSheet.style.transition = '';
        mnsBackdrop.style.transition = '';
        mnsSheet.style.transform = '';
        mnsBackdrop.style.opacity = '';
      }
    };
    mnsSheet.addEventListener('touchend', endDrag, { passive: true });
    mnsSheet.addEventListener('touchcancel', endDrag, { passive: true });
  }

  function renderMobileNoticeContent(message, type) {
    ensureMobileNoticeSheet();
    const normType = type === 'warn' ? 'warning' : (type === 'error' || type === 'warning' || type === 'success' ? type : 'info');
    mnsCurrentKey = `${normType}::${message}`;
    mnsSheet.dataset.type = normType;
    const iconEl = mnsSheet.querySelector('.mns-icon');
    const msgEl = mnsSheet.querySelector('.mns-message');
    if (iconEl) {
      iconEl.className = `mns-icon is-${normType}`;
      iconEl.innerHTML = normType === 'error'
        ? MNS_SOLAR_ICONS.error
        : (normType === 'warning' ? MNS_SOLAR_ICONS.warning : (normType === 'success' ? MNS_SOLAR_ICONS.check : MNS_SOLAR_ICONS.info));
    }
    if (msgEl) {
      msgEl.textContent = String(message || '');
    }
  }

  function openMobileNoticeBottomSheet(message, type = 'info') {
    if (!message) return;
    const normType = type === 'warn' ? 'warning' : (type === 'error' || type === 'warning' || type === 'success' ? type : 'info');
    const key = `${normType}::${message}`;
    if (isMobileNoticeSheetOpen()) {
      if (mnsCurrentKey === key) return;
      if (!mnsQueue.some((item) => item.key === key)) {
        mnsQueue.push({ key, message, type: normType });
      }
      return;
    }
    if (mnsCloseTimer) {
      clearTimeout(mnsCloseTimer);
      mnsCloseTimer = null;
    }
    if (mnsSheet && mnsSheet._mnsCloseEndHandler) {
      mnsSheet.removeEventListener('transitionend', mnsSheet._mnsCloseEndHandler);
      mnsSheet._mnsCloseEndHandler = null;
    }
    mnsClosing = false;
    renderMobileNoticeContent(message, normType);
    mnsBackdrop.style.opacity = '';
    mnsBackdrop.style.transition = '';
    mnsSheet.style.transform = '';
    mnsSheet.style.transition = '';
    mnsBackdrop.classList.remove('hidden', 'closing', 'open');
    mnsBackdrop.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (mnsBackdrop && !mnsClosing) {
          mnsBackdrop.classList.add('open');
        }
      });
    });
  }
  window.openMobileNoticeBottomSheet = openMobileNoticeBottomSheet;

  function closeMobileNoticeBottomSheet() {
    if (!mnsBackdrop || !mnsSheet || mnsBackdrop.classList.contains('hidden')) {
      mnsClosing = false;
      mnsCurrentKey = '';
      return;
    }
    if (mnsQueue.length > 0) {
      const next = mnsQueue.shift();
      renderMobileNoticeContent(next.message, next.type);
      mnsSheet.style.transition = '';
      mnsBackdrop.style.transition = '';
      mnsSheet.style.transform = '';
      mnsBackdrop.style.opacity = '';
      return;
    }
    if (mnsCloseTimer) {
      clearTimeout(mnsCloseTimer);
      mnsCloseTimer = null;
    }
    mnsClosing = true;
    mnsCurrentKey = '';
    mnsBackdrop.classList.remove('open');
    mnsBackdrop.classList.add('closing');
    mnsSheet.style.transition = '';
    mnsBackdrop.style.transition = '';
    mnsSheet.style.transform = '';
    mnsBackdrop.style.opacity = '';
    if (mnsSheet._mnsCloseEndHandler) {
      mnsSheet.removeEventListener('transitionend', mnsSheet._mnsCloseEndHandler);
      mnsSheet._mnsCloseEndHandler = null;
    }
    let finalized = false;
    const finalize = () => {
      if (finalized) return;
      finalized = true;
      if (mnsCloseTimer) {
        clearTimeout(mnsCloseTimer);
        mnsCloseTimer = null;
      }
      if (mnsSheet && mnsSheet._mnsCloseEndHandler) {
        mnsSheet.removeEventListener('transitionend', mnsSheet._mnsCloseEndHandler);
        mnsSheet._mnsCloseEndHandler = null;
      }
      mnsClosing = false;
      if (mnsBackdrop && !mnsBackdrop.classList.contains('open')) {
        mnsBackdrop.classList.remove('open', 'closing');
        mnsBackdrop.classList.add('hidden');
        mnsBackdrop.setAttribute('aria-hidden', 'true');
        mnsBackdrop.style.opacity = '';
        mnsBackdrop.style.transition = '';
      }
      if (mnsSheet) {
        mnsSheet.style.transform = '';
        mnsSheet.style.transition = '';
      }
    };
    if (
      document.body.classList.contains('perf') ||
      document.body.classList.contains('disable-animations') ||
      document.body.classList.contains('force-reduced-motion') ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    ) {
      finalize();
      return;
    }
    const onEnd = (ev) => {
      if (ev.target === mnsSheet && ev.propertyName === 'transform') finalize();
    };
    mnsSheet._mnsCloseEndHandler = onEnd;
    mnsSheet.addEventListener('transitionend', onEnd);
    mnsCloseTimer = setTimeout(finalize, 340);
  }
  window.closeMobileNoticeBottomSheet = closeMobileNoticeBottomSheet;

  function hookContextMenuClamping() {
    const origOpen = window.openTrackContextMenu;
    if (typeof origOpen === 'function') {
      window.openTrackContextMenu = function (e, track, options) {
        origOpen.call(this, e, track, options);
        if (isMobile()) {
          if (isMobileTrackSheetOpen()) return;
          const menu = document.getElementById('riff-context-menu') || document.querySelector('.riff-ctx-menu') || document.querySelector('.context-menu');
          if (menu && menu.classList.contains('open')) {
            const positionMenu = () => {
              menu.style.bottom = 'auto';
              menu.style.maxHeight = '';
              menu.classList.remove('playbar-ctx-menu');
              menu.style.transformOrigin = 'center center';

              const rect = menu.getBoundingClientRect();
              let left = parseFloat(menu.style.left) || 8;
              let top = parseFloat(menu.style.top) || 8;
              if (left + rect.width > window.innerWidth - 8) {
                left = Math.max(8, window.innerWidth - rect.width - 8);
              }
              if (top + rect.height > window.innerHeight - 8) {
                top = Math.max(8, window.innerHeight - rect.height - 8);
              }
              menu.style.left = `${left}px`;
              menu.style.top = `${top}px`;
            };

            positionMenu();
            requestAnimationFrame(positionMenu);
          }
        }
      };
    }

    const origShowInApp = window.showInAppContextMenu;
    if (typeof origShowInApp === 'function') {
      window.showInAppContextMenu = function (e, items) {
        origShowInApp.call(this, e, items);
        if (isMobile()) {
          const menu = document.getElementById('riff-context-menu') || document.querySelector('.riff-ctx-menu');
          if (menu) {
            menu.classList.remove('playbar-ctx-menu');
            menu.style.bottom = '';
            menu.style.height = 'auto';
            menu.style.maxHeight = '80vh';
            menu.style.transformOrigin = 'top left';

            const clamp = () => {
              const rect = menu.getBoundingClientRect();
              let left = parseFloat(menu.style.left) || 8;
              let top = parseFloat(menu.style.top) || 8;
              if (left + rect.width > window.innerWidth - 8) {
                left = Math.max(8, window.innerWidth - rect.width - 8);
              }
              if (top + rect.height > window.innerHeight - 8) {
                top = Math.max(8, window.innerHeight - rect.height - 8);
              }
              menu.style.left = `${Math.round(left)}px`;
              menu.style.top = `${Math.round(top)}px`;
            };
            clamp();
            requestAnimationFrame(clamp);
          }
        }
      };
    }

    document.addEventListener('pointerdown', (e) => {
      if (!isMobile()) return;
      const menu = document.getElementById('riff-context-menu') || document.querySelector('.riff-ctx-menu');
      if (menu && menu.classList.contains('open') && !menu.contains(e.target)) {
        window._lastPlaybarMenuDismissedAt = Date.now();
        menu.classList.remove('playbar-ctx-menu');
        menu.style.bottom = '';
        menu.style.height = '';
        menu.style.maxHeight = '';
        if (typeof window.closeTrackContextMenu === 'function') {
          window.closeTrackContextMenu();
        } else {
          menu.classList.remove('open');
        }
      }
    }, { capture: true });
  }

  function initAudioEditorModalDismiss() {
    document.addEventListener('click', (e) => {
      if (!isMobile()) return;
      if (e.target && e.target.classList && e.target.classList.contains('modal-backdrop')) {
        if (e.target.id === 'tools-install-modal') return;
        if (typeof window.closeModal === 'function') {
          window.closeModal(e.target);
        } else {
          e.target.classList.add('hidden');
          e.target.classList.remove('visible');
        }
      }
    });

    let modalTouchStartY = 0;
    let modalTouchTarget = null;
    let modalIsDragging = false;
    let modalDragStarted = false;
    let modalMoveRaf = 0;
    let modalPendingDy = 0;

    document.addEventListener('touchstart', (e) => {
      if (!isMobile() || !e.touches || e.touches.length !== 1) return;
      if (e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      const backdrop = e.target.closest('.modal-backdrop');
      if (!backdrop || backdrop.classList.contains('hidden') || backdrop.id === 'tools-install-modal') return;
      const card = backdrop.querySelector(':scope > :is(.dialog-card, .modal-card, .settings-card, .audio-menu-card, .download-modal-card, .cache-modal-card, .custom-lyrics-card, .ota-update-sheet)') || e.target.closest('.dialog-card, .modal-card, .settings-card, .audio-menu-card, .download-modal-card, .cache-modal-card, .custom-lyrics-card, .ota-update-sheet');
      if (!card) return;

      if (card.scrollTop <= 2) {
        modalTouchStartY = e.touches[0].clientY;
        modalTouchTarget = card;
        modalIsDragging = true;
        modalDragStarted = false;
      }
    }, { passive: true });

    document.addEventListener('touchmove', (e) => {
      if (!modalIsDragging || !modalTouchTarget || !e.touches || e.touches.length !== 1) return;
      const dy = e.touches[0].clientY - modalTouchStartY;
      if (dy > 0) {
        modalPendingDy = dy;
        if (!modalMoveRaf) {
          modalMoveRaf = requestAnimationFrame(() => {
            modalMoveRaf = 0;
            if (!modalIsDragging || !modalTouchTarget) return;
            if (!modalDragStarted) {
              modalDragStarted = true;
              document.body.classList.add('is-dragging-sheet');
              modalTouchTarget.style.transition = 'none';
            }
            modalTouchTarget.style.transform = `translate3d(0, ${modalPendingDy}px, 0)`;
          });
        }
      }
    }, { passive: true });

    document.addEventListener('touchend', (e) => {
      if (!modalIsDragging || !modalTouchTarget) return;
      if (modalMoveRaf) {
        cancelAnimationFrame(modalMoveRaf);
        modalMoveRaf = 0;
      }
      const backdrop = modalTouchTarget.closest('.modal-backdrop');
      const dy = (e.changedTouches && e.changedTouches[0] ? e.changedTouches[0].clientY : 0) - modalTouchStartY;
      modalIsDragging = false;
      modalDragStarted = false;
      document.body.classList.remove('is-dragging-sheet');

      if (dy > 70 && backdrop) {
        modalTouchTarget.style.transform = 'translateY(100%)';
        modalTouchTarget.style.transition = 'transform 200ms cubic-bezier(0.4, 0, 1, 1)';
        const cardRef = modalTouchTarget;
        setTimeout(() => {
          if (cardRef) {
            cardRef.style.transform = '';
            cardRef.style.transition = '';
          }
          if (typeof window.closeModal === 'function') {
            window.closeModal(backdrop);
          } else {
            backdrop.classList.add('hidden');
            backdrop.classList.remove('visible');
          }
        }, 180);
      } else {
        modalTouchTarget.style.transform = '';
        modalTouchTarget.style.transition = '';
      }
      modalTouchTarget = null;
    }, { passive: true });
  }

  function initMobileLongPressMultiSelect() {
    const upgradeBulkSelectBarDOM = () => {
      const bar = document.getElementById('bulk-select-bar');
      if (!bar || bar.dataset.mobileSheetUpgraded === '1') return;
      bar.dataset.mobileSheetUpgraded = '1';

      const countEl = document.getElementById('bulk-select-count');
      const btnSelectAll = document.getElementById('btn-bulk-select-all');
      const btnAddPl = document.getElementById('btn-bulk-add-playlist');
      const btnAddFav = document.getElementById('btn-bulk-add-fav');
      const btnRemove = document.getElementById('btn-bulk-remove');
      const btnClear = document.getElementById('btn-bulk-clear');

      [countEl, btnSelectAll, btnAddPl, btnAddFav, btnRemove, btnClear].forEach((node) => {
        if (!node) return;
        const keepHidden = node === btnRemove && node.style.display === 'none';
        node.removeAttribute('style');
        if (keepHidden) node.style.display = 'none';
      });

      const handleZone = document.createElement('div');
      handleZone.className = 'bulk-sheet-handle-zone';
      handleZone.id = 'bulk-sheet-handle-zone';
      handleZone.innerHTML = '<div class="bulk-sheet-handle" aria-hidden="true"></div>';

      const headerRow = document.createElement('div');
      headerRow.className = 'bulk-sheet-header';

      const headerRight = document.createElement('div');
      headerRight.className = 'bulk-sheet-header-actions';
      if (btnSelectAll) headerRight.appendChild(btnSelectAll);
      if (btnClear) headerRight.appendChild(btnClear);

      if (countEl) headerRow.appendChild(countEl);
      headerRow.appendChild(headerRight);

      const actionsRow = document.createElement('div');
      actionsRow.className = 'bulk-sheet-actions';
      if (btnAddPl) actionsRow.appendChild(btnAddPl);
      if (btnAddFav) actionsRow.appendChild(btnAddFav);
      if (btnRemove) actionsRow.appendChild(btnRemove);

      bar.innerHTML = '';
      bar.append(handleZone, headerRow, actionsRow);

      let sheetStartY = 0;
      let sheetDragging = false;
      let sheetLastDy = 0;

      bar.addEventListener('touchstart', (e) => {
        if (!isMobile() || bar.classList.contains('hidden') || !e.touches || e.touches.length !== 1) return;
        sheetStartY = e.touches[0].clientY;
        sheetLastDy = 0;
        sheetDragging = true;
      }, { passive: true });

      bar.addEventListener('touchmove', (e) => {
        if (!sheetDragging || !e.touches || !e.touches.length) return;
        const dy = e.touches[0].clientY - sheetStartY;
        if (dy > 4) {
          sheetLastDy = dy;
          bar.style.transition = 'none';
          bar.style.transform = `translate3d(0, ${Math.round(dy)}px, 0)`;
        }
      }, { passive: true });

      const finishBarSwipe = () => {
        if (!sheetDragging) return;
        sheetDragging = false;
        if (sheetLastDy > 42) {
          bar.style.transition = 'transform 180ms cubic-bezier(0.4, 0, 1, 1)';
          bar.style.transform = 'translate3d(0, 100%, 0)';
          setTimeout(() => {
            bar.style.transition = '';
            bar.style.transform = '';
            if (typeof window.clearTrackSelection === 'function') {
              window.clearTrackSelection();
            }
          }, 170);
        } else {
          bar.style.transition = '';
          bar.style.transform = '';
        }
        sheetLastDy = 0;
      };

      bar.addEventListener('touchend', finishBarSwipe, { passive: true });
      bar.addEventListener('touchcancel', finishBarSwipe, { passive: true });
    };

    upgradeBulkSelectBarDOM();

    let holdTimer = 0;
    let isDragSelecting = false;
    let startX = 0;
    let startY = 0;
    let lastTouchX = 0;
    let lastTouchY = 0;
    let anchorRow = null;
    let anchorIdx = -1;
    let lastRangeIdx = -1;
    let activeListContainer = null;
    let listTracks = [];
    let baseSelection = new Map();
    let autoScrollRaf = 0;
    let autoScrollSpeed = 0;

    const getKey = (tr) => {
      if (!tr) return '';
      if (typeof window.getTrackSelectionKey === 'function') return window.getTrackSelectionKey(tr);
      if (typeof window.getTrackCanonicalId === 'function') return window.getTrackCanonicalId(tr);
      return tr.id || `${tr.artist || ''}::${tr.title || ''}`;
    };

    const resolveContainerTracks = (container) => {
      if (!container) return [];
      if (Array.isArray(container._virtualTracks) && container._virtualTracks.length > 0) {
        return container._virtualTracks;
      }
      return Array.from(container.querySelectorAll('.track-row')).map(r => r._trackData).filter(Boolean);
    };

    const resolveRowIndex = (row, container, tracksArr) => {
      if (!row) return -1;
      if (row.dataset && row.dataset.trackIndex !== undefined) {
        const parsed = parseInt(row.dataset.trackIndex, 10);
        if (Number.isFinite(parsed) && parsed >= 0 && parsed < tracksArr.length) {
          return parsed;
        }
      }
      if (row._trackData && tracksArr.length > 0) {
        const targetKey = getKey(row._trackData);
        const found = tracksArr.findIndex(t => getKey(t) === targetKey);
        if (found !== -1) return found;
      }
      if (container) {
        const domRows = Array.from(container.querySelectorAll('.track-row'));
        return domRows.indexOf(row);
      }
      return -1;
    };

    const syncVisibleSelectionClasses = (container) => {
      const selMap = window.state && window.state.selectedTracks;
      if (!selMap) return;
      const root = container || document;
      root.querySelectorAll('.track-row').forEach((r) => {
        if (!r._trackData) return;
        const k = getKey(r._trackData);
        r.classList.toggle('track-selected', Boolean(k && selMap.has(k)));
      });
    };

    const applyRangeSelection = (targetIdx) => {
      if (!window.state) return;
      if (!window.state.selectedTracks) window.state.selectedTracks = new Map();
      if (anchorIdx < 0 || targetIdx < 0 || targetIdx === lastRangeIdx) return;
      lastRangeIdx = targetIdx;

      const lo = Math.min(anchorIdx, targetIdx);
      const hi = Math.max(anchorIdx, targetIdx);
      const selMap = window.state.selectedTracks;
      selMap.clear();
      baseSelection.forEach((val, key) => selMap.set(key, val));

      for (let i = lo; i <= hi; i++) {
        const tr = listTracks[i];
        if (tr) {
          const k = getKey(tr);
          if (k) selMap.set(k, tr);
        }
      }

      syncVisibleSelectionClasses(activeListContainer);
      if (typeof window.updateBulkSelectBar === 'function') {
        window.updateBulkSelectBar();
      }
    };

    const updateDragHitAtPoint = (clientX, clientY) => {
      const hitEl = document.elementFromPoint(clientX, clientY);
      if (!hitEl) return;
      const row = hitEl.closest('.track-row');
      if (!row || (activeListContainer && !activeListContainer.contains(row))) return;
      const idx = resolveRowIndex(row, activeListContainer, listTracks);
      if (idx !== -1) {
        applyRangeSelection(idx);
      }
    };

    const stopAutoScroll = () => {
      autoScrollSpeed = 0;
      if (autoScrollRaf) {
        cancelAnimationFrame(autoScrollRaf);
        autoScrollRaf = 0;
      }
    };

    const getScrollableParent = (node) => {
      if (!node) return document.getElementById('main-content');
      return node.closest('.main-content') || document.getElementById('main-content') || node;
    };

    const runAutoScrollLoop = () => {
      autoScrollRaf = 0;
      if (!isDragSelecting || !autoScrollSpeed) return;
      const scroller = getScrollableParent(activeListContainer);
      if (scroller) {
        scroller.scrollTop += autoScrollSpeed;
        updateDragHitAtPoint(lastTouchX, lastTouchY);
      }
      if (isDragSelecting && autoScrollSpeed !== 0) {
        autoScrollRaf = requestAnimationFrame(runAutoScrollLoop);
      }
    };

    const clearHoldTimer = () => {
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = 0;
      }
    };

    document.addEventListener('contextmenu', (e) => {
      if (!isMobile()) return;
      if (isDragSelecting || (window._mobileSuppressNextTrackClickUntil && Date.now() < window._mobileSuppressNextTrackClickUntil)) {
        if (e.target && e.target.closest && e.target.closest('.track-row')) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
        }
      }
    }, true);

    let dragSelectActiveMoveBound = false;
    function onDragSelectActiveMove(e) {
      if (!isDragSelecting || !isMobile() || !e.touches || e.touches.length !== 1) return;
      const touch = e.touches[0];
      lastTouchX = touch.clientX;
      lastTouchY = touch.clientY;
      if (e.cancelable) e.preventDefault();
      window._mobileSuppressNextTrackClickUntil = Date.now() + 800;
      updateDragHitAtPoint(lastTouchX, lastTouchY);

      const scroller = getScrollableParent(activeListContainer);
      const rect = scroller ? scroller.getBoundingClientRect() : { top: 56, bottom: window.innerHeight - 120 };
      const topBound = Math.max(56, rect.top);
      const bottomBound = Math.min(window.innerHeight - 120, rect.bottom);
      const edgeZone = 64;

      if (lastTouchY < topBound + edgeZone) {
        const ratio = Math.min(1, Math.max(0.15, (topBound + edgeZone - lastTouchY) / edgeZone));
        autoScrollSpeed = -Math.round(ratio * 15);
      } else if (lastTouchY > bottomBound - edgeZone) {
        const ratio = Math.min(1, Math.max(0.15, (lastTouchY - (bottomBound - edgeZone)) / edgeZone));
        autoScrollSpeed = Math.round(ratio * 15);
      } else {
        autoScrollSpeed = 0;
      }

      if (autoScrollSpeed !== 0 && !autoScrollRaf) {
        autoScrollRaf = requestAnimationFrame(runAutoScrollLoop);
      } else if (autoScrollSpeed === 0 && autoScrollRaf) {
        stopAutoScroll();
      }
    }
    function bindDragSelectActiveMove() {
      if (dragSelectActiveMoveBound) return;
      dragSelectActiveMoveBound = true;
      document.addEventListener('touchmove', onDragSelectActiveMove, { passive: false });
    }
    function unbindDragSelectActiveMove() {
      if (!dragSelectActiveMoveBound) return;
      dragSelectActiveMoveBound = false;
      document.removeEventListener('touchmove', onDragSelectActiveMove, { passive: false });
    }

    document.addEventListener('touchstart', (e) => {
      if (!isMobile() || !e.touches || e.touches.length !== 1) {
        clearHoldTimer();
        return;
      }
      const target = e.target;
      if (!target || !target.closest) return;
      if (target.closest('.track-row-actions, button, input, a, .np-queue-panel, #np-queue-panel, #mobile-track-sheet, #bulk-select-bar')) {
        return;
      }
      const row = target.closest('.track-row');
      if (!row || !row._trackData) return;

      const touch = e.touches[0];
      startX = touch.clientX;
      startY = touch.clientY;
      lastTouchX = startX;
      lastTouchY = startY;
      anchorRow = row;
      activeListContainer = row.closest('.tracks-list, .tracks-table-list, #favorites-tracks-list, #playlist-tracks-list, #local-tracks-list, #search-tracks-list, #album-tracks-list, #artist-tracks-list, #artist-popular-tracks-list, #artist-all-tracks-list, #artist-cat-tracks-list, #history-tracks-list, #queue-tracks-list') || row.parentElement;

      clearHoldTimer();
      holdTimer = setTimeout(() => {
        holdTimer = 0;
        if (!anchorRow || !anchorRow.isConnected) return;
        upgradeBulkSelectBarDOM();
        if (!window.state) return;
        if (!window.state.selectedTracks) window.state.selectedTracks = new Map();

        listTracks = resolveContainerTracks(activeListContainer);
        anchorIdx = resolveRowIndex(anchorRow, activeListContainer, listTracks);
        if (anchorIdx === -1) return;

        isDragSelecting = true;
        bindDragSelectActiveMove();
        lastRangeIdx = -1;
        window._mobileSuppressNextTrackClickUntil = Date.now() + 800;
        baseSelection = new Map(window.state.selectedTracks);

        if (navigator.vibrate) {
          try { navigator.vibrate(18); } catch (_) {}
        }

        applyRangeSelection(anchorIdx);
      }, 360);
    }, { passive: true });

    document.addEventListener('touchmove', (e) => {
      if (!holdTimer || isDragSelecting || !isMobile() || !e.touches || e.touches.length !== 1) return;
      const touch = e.touches[0];
      if (Math.hypot(touch.clientX - startX, touch.clientY - startY) > 10) {
        clearHoldTimer();
      }
    }, { passive: true });

    const finishDragSelect = () => {
      clearHoldTimer();
      stopAutoScroll();
      unbindDragSelectActiveMove();
      if (isDragSelecting) {
        isDragSelecting = false;
        window._mobileSuppressNextTrackClickUntil = Date.now() + 450;
      }
      anchorRow = null;
      anchorIdx = -1;
      lastRangeIdx = -1;
    };

    document.addEventListener('touchend', finishDragSelect, { passive: true });
    document.addEventListener('touchcancel', finishDragSelect, { passive: true });
  }

  function syncLocalHeaderCover() {
    try {
      if (typeof window.syncLocalHeroBackdrop === 'function') {
        window.syncLocalHeroBackdrop();
      }
    } catch (_) {}
  }

  let lastLocalCoverKey = '';
  let isUpdatingLocalCoverFilter = false;
  let themeObsRef = null;
  let themeFilterRaf = 0;

  function updateLocalCoverFilter() {
    if (isUpdatingLocalCoverFilter) return;
    try {
      const accent = (window.state && window.state.themeAccent) || '#5247d1';
      const intensity = (window.state && typeof window.state.themeIntensity === 'number')
        ? window.state.themeIntensity
        : (parseInt(localStorage.getItem('riff_theme_intensity') || '85', 10) || 85);
      const key = `${accent}|${intensity}`;
      if (key === lastLocalCoverKey) return;
      lastLocalCoverKey = key;

      let r = 82, g = 71, b = 209;
      if (typeof accent === 'string' && accent.startsWith('#')) {
        const hex = accent.slice(1);
        if (hex.length === 6) {
          r = parseInt(hex.slice(0, 2), 16) || 82;
          g = parseInt(hex.slice(2, 4), 16) || 71;
          b = parseInt(hex.slice(4, 6), 16) || 209;
        }
      }
      const rn = r / 255, gn = g / 255, bn = b / 255;
      const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
      const d = max - min;
      let h = 0;
      if (d > 0) {
        if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
        else if (max === gn) h = ((bn - rn) / d + 2) * 60;
        else h = ((rn - gn) / d + 4) * 60;
      }
      const baseHue = 273;
      let hueDiff = (h - baseHue) % 360;
      if (hueDiff > 180) hueDiff -= 360;
      if (hueDiff < -180) hueDiff += 360;

      const intensityFactor = Math.max(0, Math.min(1, intensity / 100));

      let filterStr = '';
      if (intensity < 8) {
        filterStr = 'grayscale(100%) brightness(0.9)';
      } else {
        const sat = Math.round(intensityFactor * 100);
        filterStr = `hue-rotate(${Math.round(hueDiff)}deg) saturate(${sat}%)`;
      }

      isUpdatingLocalCoverFilter = true;
      try {
        const rootStyle = document.documentElement.style;
        const nextIntensity = `${intensity}%`;
        if (rootStyle.getPropertyValue('--theme-intensity') !== nextIntensity) {
          rootStyle.setProperty('--theme-intensity', nextIntensity);
        }
        if (rootStyle.getPropertyValue('--local-cover-filter') !== 'none') {
          rootStyle.setProperty('--local-cover-filter', 'none');
        }
        const localFx = document.getElementById('local-hero-fx');
        if (localFx && localFx.style.getPropertyValue('--playlist-accent-color')) {
          localFx.style.removeProperty('--playlist-accent-color');
        }
      } finally {
        if (themeObsRef) themeObsRef.takeRecords();
        isUpdatingLocalCoverFilter = false;
      }
    } catch (_) {
      isUpdatingLocalCoverFilter = false;
    }
  }

  function initInlineTrackEqualizer() {
    const audio = document.getElementById('native-audio');
    let syncRaf = 0;
    let syncDelayTimer = 0;
    let isSyncingEq = false;
    let lastAudioPaused = null;

    const alignPlaylistToolbars = (activeView) => {
      if (!activeView || activeView._toolbarAligned) return;
      if (activeView.id === 'view-favorites' || activeView.id === 'view-playlist-detail' || activeView.id === 'view-local') {
        activeView._toolbarAligned = true;
      }
    };

    const ensureEqBarsInRow = (row) => {
      if (!row || row._eqReady) return;
      const info = row.querySelector('.track-row-info');
      if (!info) return;
      let titleRow = info.querySelector('.track-row-title-row');
      if (titleRow) {
        titleRow.querySelectorAll('.mobile-title-eq-bars').forEach(node => node.remove());
      } else {
        info.querySelectorAll('.mobile-title-eq-bars').forEach(node => node.remove());
      }
      row._eqReady = true;
    };

    const runSync = () => {
      syncRaf = 0;
      if (isSyncingEq || !isMobile()) return;
      isSyncingEq = true;
      try {
        const isPaused = audio ? audio.paused : false;
        if (lastAudioPaused !== isPaused) {
          lastAudioPaused = isPaused;
          document.body.classList.toggle('mobile-audio-paused', isPaused);
        }
        const curViewName = window.state && window.state.currentView;
        const activeView = curViewName ? document.getElementById('view-' + curViewName) : null;
        if (activeView) {
          alignPlaylistToolbars(activeView);
        }
      } finally {
        isSyncingEq = false;
      }
    };

    const scheduleSync = () => {
      if (syncRaf) return;
      syncRaf = requestAnimationFrame(runSync);
    };
    window.syncMobileTrackActivePill = scheduleSync;

    const scheduleDelayedSync = (ms) => {
      clearTimeout(syncDelayTimer);
      syncDelayTimer = setTimeout(scheduleSync, ms);
    };

    scheduleSync();

    if (audio) {
      ['play', 'playing', 'pause', 'emptied'].forEach(ev => {
        audio.addEventListener(ev, scheduleSync, { passive: true });
      });
    }
  }

  function initMobileSyncModeButton() {
    const syncCard = document.querySelector('#sync-mode-overlay .sync-mode-card');
    if (!syncCard) return;

    let nextBtn = document.getElementById('btn-mobile-sync-next-line');
    if (!nextBtn) {
      nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.id = 'btn-mobile-sync-next-line';
      nextBtn.className = 'btn-pill-primary mobile-sync-next-btn';
      nextBtn.textContent = 'Next line';
      syncCard.appendChild(nextBtn);

      nextBtn.addEventListener('click', (e) => {
        if (!isMobile()) return;
        e.preventDefault();
        e.stopPropagation();
        const lyricsBox = document.getElementById('sync-mode-lyrics');
        if (!lyricsBox) return;
        const targetLine = lyricsBox.querySelector('.sync-line.next-line') || lyricsBox.querySelector('.sync-line:not(.synced)');
        if (targetLine) {
          targetLine.click();
        } else {
          document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', keyCode: 32, which: 32, bubbles: true }));
        }
      });
    }
  }

  function syncMobilePlaylistToolbars() {
    if (!isMobile()) return;
    const favView = document.getElementById('view-favorites');
    if (favView) {
      const favActions = favView.querySelector('.playlist-actions');
      const favToolbar = document.querySelector('#favorites-main-content > .playlist-table-toolbar');
      if (favActions && favToolbar && favToolbar.parentElement !== favActions) {
        favActions.appendChild(favToolbar);
      }
      if (favActions) favView._toolbarAligned = true;
    }
    const plView = document.getElementById('view-playlist-detail');
    if (plView) {
      const plActions = plView.querySelector('.playlist-actions');
      const plToolbar = document.querySelector('#playlist-main-content > .playlist-table-toolbar');
      if (plActions && plToolbar && plToolbar.parentElement !== plActions) {
        plActions.appendChild(plToolbar);
      }
      if (plActions) plView._toolbarAligned = true;
    }
    const localView = document.getElementById('view-local');
    if (localView) {
      const localActions = localView.querySelector('.playlist-actions');
      const localToolbar = document.querySelector('#local-main-content > .playlist-table-toolbar');
      if (localActions && localToolbar && localToolbar.parentElement !== localActions) {
        localActions.appendChild(localToolbar);
      }
      if (localActions) localView._toolbarAligned = true;
    }
  }

  function initMobileInlineSearch() {
    syncMobilePlaylistToolbars();
    const pairs = [
      ['playlist-search-box', 'playlist-search-input'],
      ['favorites-search-box', 'favorites-search-input'],
      ['local-search-box', 'local-search-input']
    ];
    const closeSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';

    pairs.forEach(([boxId, inputId]) => {
      const box = document.getElementById(boxId);
      const input = document.getElementById(inputId);
      if (!box || !input) return;

      input.setAttribute('enterkeyhint', 'search');

      if (!box.querySelector('.mobile-inline-search-close')) {
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'mobile-inline-search-close';
        closeBtn.setAttribute('aria-label', 'Close search');
        closeBtn.innerHTML = closeSvg;
        box.appendChild(closeBtn);

        closeBtn.addEventListener('mousedown', (e) => {
          e.preventDefault();
        });

        closeBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (input.value) {
            input.value = '';
            input.dispatchEvent(new Event('input', { bubbles: true }));
          }
          box.classList.remove('open');
          input.blur();
        });
      }

      if (inputId === 'playlist-search-input' && !input._mobilePlaylistSearchDebounced) {
        input._mobilePlaylistSearchDebounced = true;
        let plSearchTimer = 0;
        const applyPlaylistTrackFilter = () => {
          plSearchTimer = 0;
          if (typeof window.renderPlaylistTracksOnly === 'function') {
            window.renderPlaylistTracksOnly();
          } else if (typeof window.updatePlaylistTracksUpper === 'function' && window.state) {
            const curPl = window.state.currentPlaylist || (Array.isArray(window.state.playlists) && window.state.playlists.find(p => p && p.id === window.state.currentPlaylistId));
            if (curPl) window.updatePlaylistTracksUpper(curPl);
          }
          if (typeof window.syncMobileTrackActivePill === 'function') {
            window.syncMobileTrackActivePill();
          }
        };
        input.addEventListener('input', (e) => {
          if (!isMobile()) return;
          e.stopImmediatePropagation();
          clearTimeout(plSearchTimer);
          if (!input.value) {
            applyPlaylistTrackFilter();
            return;
          }
          plSearchTimer = setTimeout(applyPlaylistTrackFilter, 130);
        }, true);
      }

      if (!input._mobileInlineKeyBound) {
        input._mobileInlineKeyBound = true;
        input.addEventListener('keydown', (e) => {
          if (!isMobile()) return;
          if (e.key === 'Escape') {
            if (input.value) {
              input.value = '';
              input.dispatchEvent(new Event('input', { bubbles: true }));
            }
            box.classList.remove('open');
            input.blur();
          } else if (e.key === 'Enter') {
            if (!input.value.trim()) {
              box.classList.remove('open');
            }
            input.blur();
          }
        });
      }
    });

    if (!window._mobileInlineSearchToggleBound) {
      window._mobileInlineSearchToggleBound = true;
      document.addEventListener('click', (e) => {
        if (!isMobile()) return;
        if (e.target.closest('#btn-toggle-playlist-search, #btn-toggle-favorites-search, #btn-toggle-local-search')) {
          initMobileInlineSearch();
        }
      }, true);
    }
  }

  const CELLULAR_POLICY_KEY = 'riff_cellular_streaming';
  const CELLULAR_ICON_SVG = '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M12 2.25C12.4142 2.25 12.75 2.58579 12.75 3V11.25H14C14.4142 11.25 14.75 11.5858 14.75 12C14.75 12.4142 14.4142 12.75 14 12.75H12.75V21C12.75 21.4142 12.4142 21.75 12 21.75C11.5858 21.75 11.25 21.4142 11.25 21V12.75H10C9.58579 12.75 9.25 12.4142 9.25 12C9.25 11.5858 9.58579 11.25 10 11.25H11.25V3C11.25 2.58579 11.5858 2.25 12 2.25Z"/><path d="M5.53033 5.53033C5.82322 5.23744 5.82322 4.76256 5.53033 4.46967C5.23744 4.17678 4.76256 4.17678 4.46967 4.46967C0.84344 8.0959 0.84344 13.9041 4.46967 17.5303C4.76256 17.8232 5.23744 17.8232 5.53033 17.5303C5.82322 17.2374 5.82322 16.7626 5.53033 16.4697C2.48952 13.4289 2.48952 8.57114 5.53033 5.53033Z"/><path d="M19.5303 4.46967C19.2374 4.17678 18.7626 4.17678 18.4697 4.46967C18.1768 4.76256 18.1768 5.23744 18.4697 5.53033C21.5105 8.57114 21.5105 13.4289 18.4697 16.4697C18.1768 16.7626 18.1768 17.2374 18.4697 17.5303C18.7626 17.8232 19.2374 17.8232 19.5303 17.5303C23.1566 13.9041 23.1566 8.0959 19.5303 4.46967Z"/><path d="M8.35876 8.35876C8.65165 8.06587 8.65165 7.59099 8.35876 7.2981C8.06587 7.00521 7.59099 7.00521 7.2981 7.2981C5.23397 9.36223 5.23397 12.6378 7.2981 14.7019C7.59099 14.9948 8.06587 14.9948 8.35876 14.7019C8.65165 14.409 8.65165 13.9341 8.35876 13.6412C6.88005 12.1625 6.88005 9.83747 8.35876 8.35876Z"/><path d="M16.7019 7.2981C16.409 7.00521 15.9341 7.00521 15.6412 7.2981C15.3484 7.59099 15.3484 8.06587 15.6412 8.35876C17.12 9.83747 17.12 12.1625 15.6412 13.6412C15.3484 13.9341 15.3484 14.409 15.6412 14.7019C15.9341 14.9948 16.409 14.9948 16.7019 14.7019C18.766 12.6378 18.766 9.36223 16.7019 7.2981Z"/></svg>';
  let cellularDetected = false;
  let lastConnKind = 'unknown';
  let cellularPolicyMem = '';
  let cellularModalEl = null;
  let cellularModalPromise = null;
  let cellularModalResolve = null;

  function isRussianLocale() {
    try {
      if (typeof window.t === 'function') {
        const probe = String(window.t('Settings') || '');
        if (/[а-яё]/i.test(probe)) return true;
        if (/^settings$/i.test(probe)) return false;
      }
    } catch (_) {}
    try {
      const lang = String(
        (document.documentElement && document.documentElement.lang) ||
        localStorage.getItem('riff_lang') ||
        localStorage.getItem('riff_language') ||
        localStorage.getItem('lang') ||
        (typeof navigator !== 'undefined' && navigator.language) ||
        ''
      ).toLowerCase();
      return lang.startsWith('ru');
    } catch (_) {
      return false;
    }
  }

  function getCellularStreamingPolicy() {
    if (cellularPolicyMem === 'allow' || cellularPolicyMem === 'deny') {
      return cellularPolicyMem;
    }
    try {
      const v = localStorage.getItem(CELLULAR_POLICY_KEY);
      if (v === 'allow' || v === 'deny') {
        cellularPolicyMem = v;
        return v;
      }
    } catch (_) {}
    return '';
  }
  window.getCellularStreamingPolicy = getCellularStreamingPolicy;

  function setCellularStreamingPolicy(policy) {
    cellularPolicyMem = (policy === 'allow' || policy === 'deny') ? policy : '';
    try {
      if (cellularPolicyMem) {
        localStorage.setItem(CELLULAR_POLICY_KEY, cellularPolicyMem);
      } else {
        localStorage.removeItem(CELLULAR_POLICY_KEY);
      }
    } catch (_) {}
  }
  window.setCellularStreamingPolicy = setCellularStreamingPolicy;

  function detectConnectionKindSync() {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'none';
    const conn = typeof navigator !== 'undefined' && (navigator.connection || navigator.mozConnection || navigator.webkitConnection);
    if (!conn) return 'unknown';
    const rawType = String(conn.type || '').toLowerCase();
    if (rawType === 'cellular') return 'cellular';
    if (rawType === 'wifi') return 'wifi';
    if (rawType === 'ethernet') return 'ethernet';
    if (rawType === 'none') return 'none';
    return 'unknown';
  }

  function mapCapacitorNetworkStatus(status) {
    if (!status) return detectConnectionKindSync();
    if (status.connected === false) return 'none';
    const ct = String(status.connectionType || '').toLowerCase();
    if (ct === 'cellular') return 'cellular';
    if (ct === 'wifi') return 'wifi';
    if (ct === 'ethernet') return 'ethernet';
    if (ct === 'none') return 'none';
    return detectConnectionKindSync();
  }

  function isMobileCellularNetwork() {
    const syncKind = detectConnectionKindSync();
    if (syncKind !== 'unknown') return syncKind === 'cellular';
    return cellularDetected;
  }
  window.isMobileCellularNetwork = isMobileCellularNetwork;

  async function refreshCellularNetworkStatus() {
    let kind = 'unknown';
    try {
      const capNet = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Network;
      if (capNet && typeof capNet.getStatus === 'function') {
        const status = await capNet.getStatus();
        kind = mapCapacitorNetworkStatus(status);
      } else {
        kind = detectConnectionKindSync();
      }
    } catch (_) {
      kind = detectConnectionKindSync();
    }
    const prevKind = lastConnKind;
    lastConnKind = kind;
    cellularDetected = kind === 'cellular';
    if (prevKind !== kind) {
      handleNetworkKindTransition(prevKind, kind);
    }
    return kind;
  }

  async function checkIsCellularNetwork() {
    const kind = await refreshCellularNetworkStatus();
    return kind === 'cellular';
  }
  window.checkIsCellularNetwork = checkIsCellularNetwork;

  function isCellularModalOpen() {
    return Boolean(cellularModalEl && !cellularModalEl.classList.contains('hidden'));
  }

  function closeCellularWarningModal(accepted) {
    if (accepted) {
      setCellularStreamingPolicy('allow');
    }
    if (cellularModalEl) {
      cellularModalEl.classList.remove('open');
      cellularModalEl.classList.add('hidden');
      cellularModalEl.setAttribute('aria-hidden', 'true');
    }
    const resolver = cellularModalResolve;
    cellularModalResolve = null;
    cellularModalPromise = null;
    if (typeof resolver === 'function') {
      resolver(Boolean(accepted));
    }
  }
  window.closeCellularWarningModal = closeCellularWarningModal;

  function showCellularWarningModal() {
    if (getCellularStreamingPolicy() === 'allow') return Promise.resolve(true);
    if (cellularModalPromise) return cellularModalPromise;
    cellularModalPromise = new Promise((resolve) => {
      cellularModalResolve = resolve;
      if (!cellularModalEl || !cellularModalEl.isConnected) {
        cellularModalEl = document.getElementById('mobile-cellular-modal');
        if (!cellularModalEl) {
          cellularModalEl = document.createElement('div');
          cellularModalEl.id = 'mobile-cellular-modal';
          cellularModalEl.className = 'hidden';
          cellularModalEl.setAttribute('role', 'dialog');
          cellularModalEl.setAttribute('aria-modal', 'true');
          cellularModalEl.setAttribute('aria-hidden', 'true');
          cellularModalEl.innerHTML = '<div class="mobile-cellular-card"><div class="mobile-cellular-icon"></div><h3 class="mobile-cellular-title"></h3><p class="mobile-cellular-desc"></p><div class="mobile-cellular-actions"><button type="button" class="mobile-cellular-btn mobile-cellular-btn-accept" id="btn-cellular-accept"></button><button type="button" class="mobile-cellular-btn mobile-cellular-btn-decline" id="btn-cellular-decline"></button></div></div>';
          document.body.appendChild(cellularModalEl);

          cellularModalEl.addEventListener('click', (e) => {
            if (e.target === cellularModalEl) {
              setCellularStreamingPolicy('deny');
              closeCellularWarningModal(false);
            }
          });
        }
      }

      const ru = isRussianLocale();
      const iconBox = cellularModalEl.querySelector('.mobile-cellular-icon');
      const titleEl = cellularModalEl.querySelector('.mobile-cellular-title');
      const descEl = cellularModalEl.querySelector('.mobile-cellular-desc');
      const acceptBtn = cellularModalEl.querySelector('#btn-cellular-accept');
      const declineBtn = cellularModalEl.querySelector('#btn-cellular-decline');

      if (iconBox) iconBox.innerHTML = CELLULAR_ICON_SVG;
      if (titleEl) titleEl.textContent = ru ? 'Мобильная сеть (4G/5G)' : 'Mobile network (4G/5G)';
      if (descEl) {
        descEl.textContent = ru
          ? 'Вы используете мобильную сеть (4G/5G). Стриминг и кэширование треков будут расходовать мобильный трафик.'
          : 'You are on a mobile network (4G/5G). Streaming and caching tracks will use mobile data.';
      }
      if (acceptBtn) {
        acceptBtn.textContent = ru ? 'Принять' : 'Accept & Continue';
        acceptBtn.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          setCellularStreamingPolicy('allow');
          closeCellularWarningModal(true);
        };
      }
      if (declineBtn) {
        declineBtn.textContent = ru ? 'Отказаться' : 'Decline';
        declineBtn.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          setCellularStreamingPolicy('deny');
          closeCellularWarningModal(false);
        };
      }

      cellularModalEl.classList.remove('hidden', 'open');
      cellularModalEl.setAttribute('aria-hidden', 'false');
      requestAnimationFrame(() => {
        if (cellularModalEl && !cellularModalEl.classList.contains('hidden')) {
          cellularModalEl.classList.add('open');
        }
      });
    });
    return cellularModalPromise;
  }
  window.showCellularWarningModal = showCellularWarningModal;

  function shouldBlockCellularPrefetch() {
    if (!isMobile()) return false;
    if (getCellularStreamingPolicy() === 'allow') return false;
    return isMobileCellularNetwork();
  }
  window.shouldBlockCellularPrefetch = shouldBlockCellularPrefetch;

  async function ensureCellularStreamingAllowed(track, options = {}) {
    if (!isMobile()) return { allowed: true };
    const ignoreCached = Boolean(options && options.ignoreCached);
    if (!ignoreCached) {
      if (!track || track.platform === 'local' || track.isCached) return { allowed: true };
      if (typeof window.isTrackLocallyCached === 'function' && window.isTrackLocallyCached(track)) {
        return { allowed: true };
      }
    }
    if (getCellularStreamingPolicy() === 'allow') return { allowed: true };

    const onCellular = await checkIsCellularNetwork();
    if (!onCellular) return { allowed: true };
    if (getCellularStreamingPolicy() === 'allow') return { allowed: true };

    if (!ignoreCached && options && options.streamInfoUrl && window.Capacitor) {
      try {
        const sep = options.streamInfoUrl.includes('?') ? '&' : '?';
        const probeRes = await fetch(`${options.streamInfoUrl}${sep}cacheOnly=1`);
        const probeData = await probeRes.json().catch(() => null);
        if (probeData && probeData.success && probeData.isLocal && probeData.streamUrl) {
          return { allowed: true, cachedResponse: probeData };
        }
      } catch (_) {}
    }

    if (getCellularStreamingPolicy() === 'allow') return { allowed: true };

    const overlay = document.getElementById('track-loading-overlay');
    if (overlay) overlay.classList.add('hidden');

    const accepted = await showCellularWarningModal();
    if (accepted) setCellularStreamingPolicy('allow');
    return { allowed: Boolean(accepted) };
  }
  window.ensureCellularStreamingAllowed = ensureCellularStreamingAllowed;

  function handleNetworkKindTransition(prevKind, nextKind) {
    if (!isMobile()) return;
    if (nextKind !== 'cellular') return;
    if (prevKind !== 'wifi' && prevKind !== 'ethernet') return;
    if (getCellularStreamingPolicy() === 'allow') return;

    const st = window.state;
    const cur = st && st.currentTrack;
    if (!cur || cur.platform === 'local') return;

    const audio = document.getElementById('native-audio');
    const wasLoading = Boolean(st && st.isLoadingTrack);
    const wasPlaying = Boolean((st && st.isPlaying) || (audio && !audio.paused));
    if (!wasLoading && !wasPlaying) return;

    if (wasLoading) {
      try {
        if (st.currentAbortController) st.currentAbortController.abort();
      } catch (_) {}
      st.isLoadingTrack = false;
      const overlay = document.getElementById('track-loading-overlay');
      if (overlay) overlay.classList.add('hidden');
      if (typeof window.updatePlayPauseButton === 'function') window.updatePlayPauseButton(false, false);
    } else if (wasPlaying) {
      if (typeof window.pauseSmooth === 'function') {
        window.pauseSmooth();
      } else if (audio) {
        try { audio.pause(); } catch (_) {}
      }
    }

    showCellularWarningModal().then((accepted) => {
      if (!accepted) return;
      if (wasLoading && typeof window.playTrack === 'function') {
        window.playTrack(cur, st.queue, st.queueIndex, st.currentTrackContext);
      } else if (wasPlaying) {
        if (typeof window.playSmooth === 'function') window.playSmooth();
        else if (audio) audio.play().catch(() => {});
      }
    });
  }

  function initCellularNetworkMonitor() {
    refreshCellularNetworkStatus();
    try {
      const capNet = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Network;
      if (capNet && typeof capNet.addListener === 'function') {
        const res = capNet.addListener('networkStatusChange', (status) => {
          const kind = mapCapacitorNetworkStatus(status);
          const prevKind = lastConnKind;
          lastConnKind = kind;
          cellularDetected = kind === 'cellular';
          if (prevKind !== kind) {
            handleNetworkKindTransition(prevKind, kind);
          }
        });
        if (res && typeof res.catch === 'function') res.catch(() => {});
      }
    } catch (_) {}

    try {
      const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      if (conn && typeof conn.addEventListener === 'function') {
        conn.addEventListener('change', () => {
          refreshCellularNetworkStatus();
        });
      }
    } catch (_) {}

    window.addEventListener('online', () => {
      refreshCellularNetworkStatus();
    });

    window.addEventListener('offline', () => {
      lastConnKind = 'none';
      cellularDetected = false;
    });
  }

  function initMobileAudioEditorTabHeight() {
    const modal = document.getElementById('audio-settings-modal');
    const tabsEl = document.getElementById('audio-tabs');
    if (!modal || !tabsEl || tabsEl._mobileHeightAnimBound) return;
    tabsEl._mobileHeightAnimBound = true;

    const cleanupBodyAnim = (bodyEl) => {
      if (!bodyEl) return;
      if (bodyEl._heightAnimRaf1) {
        cancelAnimationFrame(bodyEl._heightAnimRaf1);
        bodyEl._heightAnimRaf1 = 0;
      }
      if (bodyEl._heightAnimRaf2) {
        cancelAnimationFrame(bodyEl._heightAnimRaf2);
        bodyEl._heightAnimRaf2 = 0;
      }
      if (bodyEl._heightAnimTimer) {
        clearTimeout(bodyEl._heightAnimTimer);
        bodyEl._heightAnimTimer = null;
      }
      if (bodyEl._heightAnimEnd) {
        bodyEl.removeEventListener('transitionend', bodyEl._heightAnimEnd);
        bodyEl._heightAnimEnd = null;
      }
    };

    const finishBodyAnim = (bodyEl) => {
      cleanupBodyAnim(bodyEl);
      bodyEl.style.removeProperty('height');
      bodyEl.style.removeProperty('overflow');
      bodyEl.style.removeProperty('transition');
      bodyEl.style.removeProperty('will-change');
    };

    tabsEl.addEventListener('click', (e) => {
      if (!isMobile()) return;
      const tabBtn = e.target.closest('.audio-tab');
      if (!tabBtn || tabBtn.id === 'btn-reset-audio') return;
      if (tabBtn.classList.contains('active')) return;
      const bodyEl = modal.querySelector('.audio-settings-body');
      const cardEl = modal.querySelector('.audio-menu-card');
      if (!bodyEl) return;

      const oldH = Math.round(bodyEl.getBoundingClientRect().height || bodyEl.offsetHeight);
      cleanupBodyAnim(bodyEl);

      if (oldH > 0) {
        bodyEl.style.setProperty('transition', 'none', 'important');
        bodyEl.style.setProperty('height', `${oldH}px`, 'important');
        bodyEl.style.setProperty('overflow', 'hidden', 'important');
        bodyEl.style.setProperty('will-change', 'height', 'important');
      }

      const targetTab = tabBtn.dataset.audioTab || '';
      Promise.resolve().then(() => {
        const activePanel = bodyEl.querySelector('.audio-panel.active');
        if (!activePanel) {
          finishBodyAnim(bodyEl);
          return;
        }

        if (cardEl && cardEl.scrollTop > 0) {
          cardEl.scrollTop = 0;
        }

        bodyEl.style.setProperty('transition', 'none', 'important');
        bodyEl.style.setProperty('height', 'auto', 'important');
        bodyEl.style.setProperty('overflow', 'visible', 'important');
        const naturalH = Math.ceil(bodyEl.getBoundingClientRect().height || bodyEl.scrollHeight);

        const viewportH = window.visualViewport ? window.visualViewport.height : window.innerHeight;
        const maxCardH = Math.round(viewportH * 0.8);
        const cardStyle = cardEl ? getComputedStyle(cardEl) : null;
        const cardPadV = cardStyle ? (parseFloat(cardStyle.paddingTop) || 0) + (parseFloat(cardStyle.paddingBottom) || 0) : 28;
        const tabsH = Math.ceil(tabsEl.getBoundingClientRect().height) || 44;
        const cardOverhead = Math.ceil(cardPadV + tabsH + 36);
        const maxBodyH = Math.max(120, maxCardH - cardOverhead);

        const startH = Math.min(oldH, maxBodyH);
        const newH = Math.min(naturalH, maxBodyH);

        if (startH <= 0 || Math.abs(newH - startH) <= 1) {
          finishBodyAnim(bodyEl);
          if (targetTab === 'tempo' && typeof window.syncSpeedPillsIndicator === 'function') {
            window.syncSpeedPillsIndicator(true);
            requestAnimationFrame(() => window.syncSpeedPillsIndicator(true));
          }
          return;
        }

        bodyEl.style.setProperty('height', `${startH}px`, 'important');
        bodyEl.style.setProperty('overflow', 'hidden', 'important');
        void bodyEl.offsetHeight;

        bodyEl._heightAnimRaf1 = requestAnimationFrame(() => {
          bodyEl._heightAnimRaf1 = 0;
          bodyEl._heightAnimRaf2 = requestAnimationFrame(() => {
            bodyEl._heightAnimRaf2 = 0;
            bodyEl.style.setProperty('transition', 'height 280ms cubic-bezier(0.22, 1, 0.36, 1)', 'important');
            bodyEl.style.setProperty('height', `${newH}px`, 'important');

            const onEnd = (ev) => {
              if (ev.target !== bodyEl || ev.propertyName !== 'height') return;
              finishBodyAnim(bodyEl);
            };
            bodyEl._heightAnimEnd = onEnd;
            bodyEl.addEventListener('transitionend', onEnd);
            bodyEl._heightAnimTimer = setTimeout(() => {
              finishBodyAnim(bodyEl);
            }, 340);
          });
        });

        if (targetTab === 'tempo' && typeof window.syncSpeedPillsIndicator === 'function') {
          window.syncSpeedPillsIndicator(true);
          requestAnimationFrame(() => window.syncSpeedPillsIndicator(true));
        }
      });
    }, true);
  }

  function initMobileScrollCollapsibleBars() {
    const COLLAPSE_DELTA = 14;
    const EXPAND_DELTA = 12;
    const TOP_EXPAND_Y = 20;
    const MIN_COLLAPSE_Y = 56;
    const LOCK_MS = 280;
    const ANIM_MS = 300;
    const ELIGIBLE_IDS = new Set([
      'main-content', 'sp-home', 'view-discover', 'view-library', 'view-artist',
      'view-playlist-detail', 'view-playlist', 'view-favorites', 'view-album',
      'view-search', 'view-local'
    ]);

    let scrollState = new WeakMap();
    let rafId = 0;
    let animEndTimer = 0;
    let pendingTarget = null;
    let collapsed = false;
    let lockUntil = 0;

    let cachedTvk = null;
    let cachedQueue = null;
    let cachedRail = null;
    let cachedMoreMenu = null;

    const hasVisiblePlaybar = () => {
      const cls = document.body.classList;
      return cls.contains('has-track') && !cls.contains('no-track');
    };

    const isBlockedByOverlay = () => {
      const cls = document.body.classList;
      if (cls.contains('keyboard-open') || cls.contains('mobile-search-active') || cls.contains('mobile-lib-dragging')) {
        return true;
      }
      if (!cachedTvk || !cachedTvk.isConnected) cachedTvk = document.getElementById('tv-karaoke');
      if (cachedTvk && !cachedTvk.classList.contains('hidden')) return true;
      if (!cachedQueue || !cachedQueue.isConnected) cachedQueue = document.getElementById('np-queue-panel') || document.getElementById('queue-panel');
      if (cachedQueue && cachedQueue.classList.contains('open')) return true;
      if (!cachedRail || !cachedRail.isConnected) cachedRail = document.getElementById('rail-drawer');
      if (cachedRail && cachedRail.classList.contains('open') && !cachedRail.classList.contains('hidden')) return true;
      if (!cachedMoreMenu || !cachedMoreMenu.isConnected) cachedMoreMenu = document.getElementById('mobile-more-menu');
      if (cachedMoreMenu && !cachedMoreMenu.classList.contains('hidden')) return true;
      if (isMobileTrackSheetOpen() || isMobileSwipeAddSheetOpen()) return true;
      return false;
    };

    const clearBarAnimTimers = () => {
      if (animEndTimer) {
        clearTimeout(animEndTimer);
        animEndTimer = 0;
      }
    };

    const prefersReducedMotion = () => {
      const cls = document.body.classList;
      if (
        cls.contains('no-nav-transition') ||
        cls.contains('perf') ||
        cls.contains('disable-animations') ||
        cls.contains('force-reduced-motion')
      ) {
        return true;
      }
      return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    };

    const setCollapsed = (next, instant = false) => {
      const targetState = Boolean(next && isMobile() && hasVisiblePlaybar());
      const cls = document.body.classList;
      if (targetState === collapsed) {
        if (!targetState && cls.contains('mobile-bars-collapsed')) {
          cls.remove('mobile-bars-collapsed', 'mobile-bars-animating');
        }
        return;
      }
      collapsed = targetState;
      clearBarAnimTimers();

      if (instant || prefersReducedMotion()) {
        cls.remove('mobile-bars-animating');
        cls.toggle('mobile-bars-collapsed', collapsed);
        return;
      }

      cls.add('mobile-bars-animating');
      cls.toggle('mobile-bars-collapsed', collapsed);

      animEndTimer = setTimeout(() => {
        animEndTimer = 0;
        document.body.classList.remove('mobile-bars-animating');
      }, ANIM_MS);
    };

    const syncProportionalStorageSegments = () => {
      const card = document.getElementById('apple-storage-card');
      const bar = document.getElementById('apple-storage-bar');
      if (!card || !bar) return;
      const parseSizeStr = (str) => {
        const m = String(str || '').trim().match(/^([\d.]+)\s*(B|KB|MB|GB)/i);
        if (!m) return 0;
        const n = parseFloat(m[1]) || 0;
        const unit = m[2].toUpperCase();
        if (unit === 'GB') return n * 1024 * 1024 * 1024;
        if (unit === 'MB') return n * 1024 * 1024;
        if (unit === 'KB') return n * 1024;
        return n;
      };
      const cats = ['tracks', 'covers', 'other', 'extra', 'local'];
      let total = 0;
      const bytesMap = {};
      cats.forEach((c) => {
        const valEl = card.querySelector(`.apple-legend-val[data-val="${c}"]`);
        const b = valEl ? parseSizeStr(valEl.textContent) : 0;
        bytesMap[c] = b;
        total += b;
      });
      cats.forEach((c) => {
        const seg = bar.querySelector(`.apple-storage-seg[data-cat="${c}"]`);
        if (!seg) return;
        const b = bytesMap[c] || 0;
        if (total <= 0) {
          if (c === 'local') {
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
        } else if (b <= 0) {
          seg.style.setProperty('display', 'none', 'important');
          seg.style.setProperty('width', '0px', 'important');
          seg.style.setProperty('flex', '0 0 0px', 'important');
          seg.style.setProperty('min-width', '0px', 'important');
        } else {
          const pct = (b / total) * 100;
          seg.style.setProperty('display', 'block', 'important');
          seg.style.setProperty('width', `${pct.toFixed(3)}%`, 'important');
          seg.style.setProperty('flex', `${Math.max(1, Math.round(pct * 100))} 1 ${pct.toFixed(3)}%`, 'important');
          seg.style.setProperty('min-width', '6px', 'important');
        }
      });
    };

    const legendEl = document.getElementById('apple-storage-legend');
    if (legendEl && !legendEl._propObsBound) {
      legendEl._propObsBound = true;
      const legObs = new MutationObserver(syncProportionalStorageSegments);
      legObs.observe(legendEl, { childList: true, subtree: true, characterData: true });
      setTimeout(syncProportionalStorageSegments, 200);
    }

    const resetMobileBarsExpanded = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      pendingTarget = null;
      scrollState = new WeakMap();
      lockUntil = Date.now() + 260;
      setCollapsed(false, true);
    };
    window.resetMobileBarsExpanded = resetMobileBarsExpanded;

    const isEligibleTarget = (node) => {
      if (!node) return false;
      if (node === document || node === document.documentElement || node === document.body) return true;
      if (node.nodeType !== 1) return false;
      if (node.id && ELIGIBLE_IDS.has(node.id)) return true;
      return Boolean(node.classList && node.classList.contains('main-content'));
    };

    const getScrollTopFast = (node) => {
      if (node === document || node === document.documentElement || node === document.body) {
        const docEl = document.scrollingElement || document.documentElement;
        return Math.max(0, docEl ? docEl.scrollTop : (window.scrollY || 0));
      }
      return Math.max(0, node.scrollTop || 0);
    };

    const processScroll = () => {
      rafId = 0;
      const target = pendingTarget;
      pendingTarget = null;
      if (!target || !isMobile()) {
        if (collapsed) setCollapsed(false, true);
        return;
      }
      if (!hasVisiblePlaybar()) {
        if (collapsed) setCollapsed(false, true);
        return;
      }
      if (isBlockedByOverlay()) return;

      const y = getScrollTopFast(target);
      const now = Date.now();
      const key = (target === document || target === document.body) ? document.documentElement : target;
      let st = scrollState.get(key);
      if (!st) {
        scrollState.set(key, { lastY: y, anchorY: y, dir: 0 });
        if (y < TOP_EXPAND_Y && collapsed) setCollapsed(false);
        return;
      }

      if (y < TOP_EXPAND_Y) {
        st.lastY = y;
        st.anchorY = y;
        st.dir = 0;
        if (collapsed) {
          setCollapsed(false);
          lockUntil = now + LOCK_MS;
        }
        return;
      }

      const dy = y - st.lastY;
      if (Math.abs(dy) < 2) return;

      const dir = dy > 0 ? 1 : -1;
      if (dir !== st.dir) {
        st.anchorY = st.lastY;
        st.dir = dir;
      }
      st.lastY = y;

      if (now < lockUntil) {
        st.anchorY = y;
        return;
      }

      const accum = y - st.anchorY;
      if (accum >= COLLAPSE_DELTA && !collapsed && y >= MIN_COLLAPSE_Y) {
        setCollapsed(true);
        st.anchorY = y;
        lockUntil = now + LOCK_MS;
      } else if (accum <= -EXPAND_DELTA && collapsed) {
        setCollapsed(false);
        st.anchorY = y;
        lockUntil = now + LOCK_MS;
      }
    };

    let bodyScrollClearTimer = 0;
    document.addEventListener('scroll', (e) => {
      if (!isMobile() || isLibDragging) return;
      if (!document.body.classList.contains('is-scrolling')) {
        document.body.classList.add('is-scrolling');
      }
      if (bodyScrollClearTimer) clearTimeout(bodyScrollClearTimer);
      bodyScrollClearTimer = setTimeout(() => {
        bodyScrollClearTimer = 0;
        document.body.classList.remove('is-scrolling');
      }, 140);
      const target = e.target;
      if (!isEligibleTarget(target)) return;
      pendingTarget = target;
      if (!rafId) {
        rafId = requestAnimationFrame(processScroll);
      }
    }, { passive: true, capture: true });
  }

  const MOBILE_SWIPE_ACTION_KEY = 'riff_mobile_swipe_action';
  const MOBILE_SWIPE_ACTIONS = {
    queue: {
      color: '#1DB954',
      icon: MTS_SOLAR_ICONS.queue,
      labelEn: 'Add to Queue',
      labelRu: 'В очередь'
    },
    like: {
      color: '#6366F1',
      icon: MTS_SOLAR_ICONS.favOn,
      labelEn: 'Like',
      labelRu: 'Нравится',
      activeEn: 'Unlike',
      activeRu: 'Убрать лайк'
    },
    block: {
      color: '#E53935',
      icon: MTS_SOLAR_ICONS['block-track'],
      labelEn: 'Block',
      labelRu: 'Заблокировать',
      activeEn: 'Unblock',
      activeRu: 'Разблокировать'
    },
    add: {
      color: '#B35CF6',
      icon: MTS_SOLAR_ICONS.playlist,
      labelEn: 'Add',
      labelRu: 'Добавить'
    }
  };

  function getMobileSwipeAction() {
    try {
      const raw = localStorage.getItem(MOBILE_SWIPE_ACTION_KEY);
      if (raw && Object.prototype.hasOwnProperty.call(MOBILE_SWIPE_ACTIONS, raw)) {
        return raw;
      }
    } catch (_) {}
    return 'queue';
  }

  function setMobileSwipeAction(val) {
    const next = Object.prototype.hasOwnProperty.call(MOBILE_SWIPE_ACTIONS, val) ? val : 'queue';
    try {
      localStorage.setItem(MOBILE_SWIPE_ACTION_KEY, next);
    } catch (_) {}
    return next;
  }

  function getMobileSwipeOptionLabel(key, activeState) {
    const cfg = MOBILE_SWIPE_ACTIONS[key] || MOBILE_SWIPE_ACTIONS.queue;
    const ru = isRussianLocale();
    if (activeState && cfg.activeEn) {
      return ru ? cfg.activeRu : cfg.activeEn;
    }
    return ru ? cfg.labelRu : cfg.labelEn;
  }

  function syncMobileSwipeDropdownUI() {
    const dropdown = document.getElementById('mobile-swipe-action-dropdown');
    if (!dropdown) return;
    const cur = getMobileSwipeAction();
    const ru = isRussianLocale();
    const titleEl = document.getElementById('mobile-swipe-setting-title');
    const hintEl = document.getElementById('mobile-swipe-setting-hint');
    if (titleEl) titleEl.textContent = ru ? 'Действие при свайпе трека' : 'Track swipe action';
    if (hintEl) hintEl.textContent = ru ? 'Действие при свайпе вправо по карточке трека' : 'Action triggered when swiping right on a track';

    const trigIcon = document.getElementById('mobile-swipe-action-trigger-icon');
    const trigText = document.getElementById('mobile-swipe-action-trigger-text');
    const cfg = MOBILE_SWIPE_ACTIONS[cur] || MOBILE_SWIPE_ACTIONS.queue;
    if (trigIcon) {
      trigIcon.setAttribute('data-swipe-ico', cur);
      trigIcon.innerHTML = cfg.icon;
    }
    if (trigText) {
      trigText.textContent = getMobileSwipeOptionLabel(cur, false);
    }

    dropdown.querySelectorAll('.m3-dropdown-option').forEach((opt) => {
      const val = opt.dataset.value || 'queue';
      const optCfg = MOBILE_SWIPE_ACTIONS[val] || MOBILE_SWIPE_ACTIONS.queue;
      opt.classList.toggle('selected', val === cur);
      const icoEl = opt.querySelector('.mobile-swipe-opt-icon');
      const txtEl = opt.querySelector('.mobile-swipe-opt-text');
      if (icoEl) {
        icoEl.setAttribute('data-swipe-ico', val);
        if (!icoEl.firstElementChild) icoEl.innerHTML = optCfg.icon;
      }
      if (txtEl) {
        txtEl.textContent = getMobileSwipeOptionLabel(val, false);
      }
    });
  }

  function initMobileSwipeActionSetting() {
    const row = document.getElementById('setting-mobile-swipe-action-row');
    const dropdown = document.getElementById('mobile-swipe-action-dropdown');
    const trigger = document.getElementById('mobile-swipe-action-trigger');
    const menu = document.getElementById('mobile-swipe-action-menu');
    if (!dropdown || !trigger || !menu) return;

    syncMobileSwipeDropdownUI();
    if (dropdown._swipeSettingBound) return;
    dropdown._swipeSettingBound = true;

    const closeDropdown = () => {
      dropdown.classList.remove('open');
      if (row) row.classList.remove('is-dropdown-open');
    };

    trigger.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const willOpen = !dropdown.classList.contains('open');
      document.querySelectorAll('.m3-dropdown.open').forEach((d) => {
        if (d !== dropdown) d.classList.remove('open');
      });
      dropdown.classList.toggle('open', willOpen);
      if (row) row.classList.toggle('is-dropdown-open', willOpen);
    });

    menu.querySelectorAll('.m3-dropdown-option').forEach((opt) => {
      opt.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        setMobileSwipeAction(opt.dataset.value || 'queue');
        syncMobileSwipeDropdownUI();
        closeDropdown();
      });
    });

    document.addEventListener('click', (e) => {
      if (dropdown.classList.contains('open') && !dropdown.contains(e.target)) {
        closeDropdown();
      }
    });
  }

  let msaBackdrop = null;
  let msaSheet = null;
  let msaCloseTimer = null;
  let msaClosing = false;
  let msaTrack = null;

  function isSameTrackSafe(a, b) {
    if (!a || !b) return false;
    if (typeof window.isSameTrack === 'function') return Boolean(window.isSameTrack(a, b));
    if (a.id && b.id && String(a.id) === String(b.id)) return true;
    const at = String(a.title || '').trim().toLowerCase();
    const bt = String(b.title || '').trim().toLowerCase();
    const aa = String(a.artist || '').trim().toLowerCase();
    const ba = String(b.artist || '').trim().toLowerCase();
    return Boolean(at && bt && at === bt && aa === ba);
  }

  function isTrackFavoritedSafe(track) {
    if (!track) return false;
    if (typeof window.isTrackFavorited === 'function') return Boolean(window.isTrackFavorited(track));
    const favs = getFavoritesSafe();
    return favs.some((f) => isSameTrackSafe(f, track));
  }

  function syncVisibleFavRowHearts(track, isFavNow) {
    document.querySelectorAll('.track-row, .track-item').forEach((node) => {
      if (node._trackData && isSameTrackSafe(node._trackData, track)) {
        const svg = node.querySelector('.btn-row-fav svg, .btn-fav svg');
        if (svg) svg.setAttribute('fill', isFavNow ? 'currentColor' : 'none');
      }
    });
  }

  function isMobileSwipeAddSheetOpen() {
    return Boolean(msaBackdrop && !msaBackdrop.classList.contains('hidden') && !msaClosing);
  }
  window.isMobileSwipeAddSheetOpen = isMobileSwipeAddSheetOpen;

  function closeMobileSwipeAddSheet() {
    if (!msaBackdrop || !msaSheet || msaBackdrop.classList.contains('hidden')) {
      msaClosing = false;
      msaTrack = null;
      return;
    }
    if (msaCloseTimer) {
      clearTimeout(msaCloseTimer);
      msaCloseTimer = null;
    }
    msaClosing = true;
    msaBackdrop.classList.remove('open');
    msaBackdrop.classList.add('closing');
    msaSheet.style.transition = '';
    msaSheet.style.transform = '';
    msaBackdrop.style.transition = '';
    msaBackdrop.style.opacity = '';
    if (msaSheet._msaCloseEndHandler) {
      msaSheet.removeEventListener('transitionend', msaSheet._msaCloseEndHandler);
      msaSheet._msaCloseEndHandler = null;
    }
    let finalized = false;
    const finalize = () => {
      if (finalized) return;
      finalized = true;
      if (msaCloseTimer) {
        clearTimeout(msaCloseTimer);
        msaCloseTimer = null;
      }
      if (msaSheet && msaSheet._msaCloseEndHandler) {
        msaSheet.removeEventListener('transitionend', msaSheet._msaCloseEndHandler);
        msaSheet._msaCloseEndHandler = null;
      }
      msaClosing = false;
      msaTrack = null;
      if (msaBackdrop && !msaBackdrop.classList.contains('open')) {
        msaBackdrop.classList.remove('open', 'closing');
        msaBackdrop.classList.add('hidden');
        msaBackdrop.setAttribute('aria-hidden', 'true');
      }
    };
    if (
      document.body.classList.contains('perf') ||
      document.body.classList.contains('disable-animations') ||
      document.body.classList.contains('force-reduced-motion') ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    ) {
      finalize();
      return;
    }
    const onEnd = (ev) => {
      if (ev.target === msaSheet && ev.propertyName === 'transform') finalize();
    };
    msaSheet._msaCloseEndHandler = onEnd;
    msaSheet.addEventListener('transitionend', onEnd);
    msaCloseTimer = setTimeout(finalize, 340);
  }
  window.closeMobileSwipeAddSheet = closeMobileSwipeAddSheet;

  function ensureMobileSwipeAddSheet() {
    if (msaBackdrop && msaSheet && msaBackdrop.isConnected) return;
    msaBackdrop = document.getElementById('mobile-swipe-add-backdrop');
    if (!msaBackdrop) {
      msaBackdrop = document.createElement('div');
      msaBackdrop.id = 'mobile-swipe-add-backdrop';
      msaBackdrop.className = 'hidden';
      msaBackdrop.setAttribute('aria-hidden', 'true');
      msaBackdrop.innerHTML = '<div id="mobile-swipe-add-sheet" role="dialog" aria-modal="true"><div class="msa-handle-zone"><div class="msa-handle"></div></div><div class="msa-header"></div><div class="msa-list"></div><div class="msa-footer"><button type="button" class="msa-btn msa-btn-cancel" id="btn-msa-cancel"></button><button type="button" class="msa-btn msa-btn-ok" id="btn-msa-ok"></button></div></div>';
      document.body.appendChild(msaBackdrop);
    }
    msaSheet = msaBackdrop.querySelector('#mobile-swipe-add-sheet');

    let downSelf = false;
    msaBackdrop.addEventListener('pointerdown', (e) => {
      downSelf = (e.target === msaBackdrop);
    }, { passive: true });
    msaBackdrop.addEventListener('click', (e) => {
      if (e.target === msaBackdrop && downSelf) {
        downSelf = false;
        closeMobileSwipeAddSheet();
      }
    });

    let dragStartY = 0;
    let dragStartX = 0;
    let canSheetDrag = false;
    let sheetDragging = false;
    let sheetLocked = false;
    let sheetLastDy = 0;
    let sheetDragH = 360;
    let msaDragRaf = 0;

    msaSheet.addEventListener('touchstart', (e) => {
      if (!e.touches || e.touches.length !== 1) return;
      const listEl = msaSheet.querySelector('.msa-list');
      const inList = Boolean(e.target && e.target.closest && e.target.closest('.msa-list'));
      dragStartX = e.touches[0].clientX;
      dragStartY = e.touches[0].clientY;
      canSheetDrag = !inList || !listEl || listEl.scrollTop <= 1;
      sheetDragging = false;
      sheetLocked = false;
      sheetLastDy = 0;
    }, { passive: true });

    msaSheet.addEventListener('touchmove', (e) => {
      if (!canSheetDrag || sheetLocked || !e.touches || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - dragStartX;
      const dy = e.touches[0].clientY - dragStartY;
      if (!sheetDragging) {
        if (dy < -5 || Math.abs(dx) > Math.abs(dy)) {
          sheetLocked = true;
          return;
        }
        if (dy > 10) {
          sheetDragging = true;
          sheetDragH = Math.max(220, msaSheet.offsetHeight || 360);
          document.body.classList.add('is-dragging-sheet');
          msaSheet.style.transition = 'none';
          msaBackdrop.style.transition = 'none';
        } else {
          return;
        }
      }
      if (e.cancelable) e.preventDefault();
      sheetLastDy = Math.max(0, dy);
      if (!msaDragRaf) {
        msaDragRaf = requestAnimationFrame(() => {
          msaDragRaf = 0;
          if (!sheetDragging || !msaSheet || !msaBackdrop) return;
          msaSheet.style.transform = `translate3d(0, ${sheetLastDy}px, 0)`;
          msaBackdrop.style.opacity = String(Math.max(0, 1 - (sheetLastDy / sheetDragH)));
        });
      }
    }, { passive: false });

    const finishSheetDrag = () => {
      if (msaDragRaf) {
        cancelAnimationFrame(msaDragRaf);
        msaDragRaf = 0;
      }
      if (!sheetDragging) {
        canSheetDrag = false;
        sheetLocked = false;
        return;
      }
      sheetDragging = false;
      canSheetDrag = false;
      sheetLocked = false;
      document.body.classList.remove('is-dragging-sheet');
      if (sheetLastDy > 68) {
        closeMobileSwipeAddSheet();
      } else {
        msaSheet.style.transition = '';
        msaBackdrop.style.transition = '';
        msaSheet.style.transform = '';
        msaBackdrop.style.opacity = '';
      }
    };
    msaSheet.addEventListener('touchend', finishSheetDrag, { passive: true });
    msaSheet.addEventListener('touchcancel', finishSheetDrag, { passive: true });
  }

  function openMobileSwipeAddSheet(track) {
    if (!track) return;
    ensureMobileSwipeAddSheet();
    if (msaCloseTimer) {
      clearTimeout(msaCloseTimer);
      msaCloseTimer = null;
    }
    if (msaSheet && msaSheet._msaCloseEndHandler) {
      msaSheet.removeEventListener('transitionend', msaSheet._msaCloseEndHandler);
      msaSheet._msaCloseEndHandler = null;
    }
    msaClosing = false;
    msaTrack = track;

    const ru = isRussianLocale();
    const headerEl = msaSheet.querySelector('.msa-header');
    const listEl = msaSheet.querySelector('.msa-list');
    const cancelBtn = msaSheet.querySelector('#btn-msa-cancel');
    const okBtn = msaSheet.querySelector('#btn-msa-ok');
    const checkSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

    const thumb = (typeof window.getTrackThumbUrl === 'function' ? window.getTrackThumbUrl(track) : '') || track.thumbnail || track.cover || '';
    headerEl.innerHTML = `<div class="msa-art">${thumb ? `<img src="${escapeHtml(thumb)}" alt="" decoding="async" referrerpolicy="no-referrer">` : MTS_SOLAR_ICONS.musicNote}</div><div class="msa-meta"><div class="msa-title">${escapeHtml(ru ? 'Сохранить в...' : 'Save to...')}</div><div class="msa-sub">${escapeHtml((track.title || 'Untitled') + (track.artist ? ' • ' + track.artist : ''))}</div></div>`;
    const headerImg = headerEl.querySelector('.msa-art img');
    if (headerImg) {
      headerImg.onerror = () => {
        const box = headerEl.querySelector('.msa-art');
        if (box) box.innerHTML = MTS_SOLAR_ICONS.musicNote;
      };
    }

    const initialFav = isTrackFavoritedSafe(track);
    let favChecked = initialFav;
    const playlists = (window.state && Array.isArray(window.state.playlists)) ? window.state.playlists : getPlaylistsSafe();
    const initialPlState = new Map();
    const currentPlState = new Map();

    listEl.innerHTML = '';

    const favRow = document.createElement('button');
    favRow.type = 'button';
    favRow.className = 'msa-row' + (favChecked ? ' is-checked' : '');
    const favLen = getFavoritesSafe().length;
    favRow.innerHTML = `<div class="msa-row-art is-fav-art">${MTS_SOLAR_ICONS.favOn}</div><div class="msa-row-info"><span class="msa-row-name">${escapeHtml(ru ? 'Любимые треки' : 'Liked Songs')}</span><span class="msa-row-count">${favLen} ${ru ? 'треков' : (favLen === 1 ? 'song' : 'songs')}</span></div><span class="msa-checkbox" aria-hidden="true">${checkSvg}</span>`;
    favRow.addEventListener('click', (ev) => {
      ev.stopPropagation();
      favChecked = !favChecked;
      favRow.classList.toggle('is-checked', favChecked);
    });
    listEl.appendChild(favRow);

    playlists.forEach((pl) => {
      if (!pl) return;
      const inPl = Array.isArray(pl.tracks) && pl.tracks.some((t) => isSameTrackSafe(t, track));
      initialPlState.set(pl.id, inPl);
      currentPlState.set(pl.id, inPl);

      const rowBtn = document.createElement('button');
      rowBtn.type = 'button';
      rowBtn.className = 'msa-row' + (inPl ? ' is-checked' : '');

      const artBox = document.createElement('div');
      artBox.className = 'msa-row-art';
      if (typeof window.renderPlaylistCover === 'function') {
        window.renderPlaylistCover(artBox, pl, 40);
      } else {
        artBox.innerHTML = MTS_SOLAR_ICONS.musicNote;
      }

      const info = document.createElement('div');
      info.className = 'msa-row-info';
      const cnt = Array.isArray(pl.tracks) ? pl.tracks.length : 0;
      info.innerHTML = `<span class="msa-row-name">${escapeHtml(pl.name || 'Playlist')}</span><span class="msa-row-count">${cnt} ${ru ? 'треков' : (cnt === 1 ? 'track' : 'tracks')}</span>`;

      const chk = document.createElement('span');
      chk.className = 'msa-checkbox';
      chk.setAttribute('aria-hidden', 'true');
      chk.innerHTML = checkSvg;

      rowBtn.append(artBox, info, chk);
      rowBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const nextVal = !currentPlState.get(pl.id);
        currentPlState.set(pl.id, nextVal);
        rowBtn.classList.toggle('is-checked', nextVal);
      });
      listEl.appendChild(rowBtn);
    });

    if (cancelBtn) {
      cancelBtn.textContent = ru ? 'Отмена' : 'Cancel';
      cancelBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeMobileSwipeAddSheet();
      };
    }

    if (okBtn) {
      okBtn.textContent = 'OK';
      okBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const targetTrack = msaTrack;
        if (!targetTrack) {
          closeMobileSwipeAddSheet();
          return;
        }
        let addedCount = 0;
        let removedCount = 0;

        if (favChecked !== initialFav) {
          if (typeof window.toggleFavoriteTrack === 'function') {
            window.toggleFavoriteTrack(targetTrack);
          } else if (typeof window.toggleFavorite === 'function') {
            window.toggleFavorite(targetTrack);
          }
          syncVisibleFavRowHearts(targetTrack, favChecked);
          if (favChecked) addedCount++;
          else removedCount++;
        }

        let playlistsChanged = false;
        let currentPlTouched = null;
        playlists.forEach((pl) => {
          if (!pl) return;
          const wasIn = Boolean(initialPlState.get(pl.id));
          const nowIn = Boolean(currentPlState.get(pl.id));
          if (wasIn === nowIn) return;
          if (!Array.isArray(pl.tracks)) pl.tracks = [];
          if (nowIn) {
            const stamped = typeof window.stampAddedAt === 'function' ? window.stampAddedAt(targetTrack) : Object.assign({}, targetTrack, { addedAt: Date.now() });
            pl.tracks.push(stamped);
            addedCount++;
          } else {
            pl.tracks = pl.tracks.filter((t) => !isSameTrackSafe(t, targetTrack));
            removedCount++;
          }
          playlistsChanged = true;
          if (window.state && window.state.currentView === 'playlist-detail' && window.state.currentPlaylistId === pl.id) {
            currentPlTouched = pl;
          }
        });

        if (playlistsChanged) {
          if (typeof window.persistPlaylistsAsync === 'function') {
            window.persistPlaylistsAsync(playlists.length === 0);
          } else if (typeof window.scheduleStorageWrite === 'function') {
            window.scheduleStorageWrite('devsize_playlists', () => playlists, { immediate: true, allowEmpty: playlists.length === 0 });
          } else {
            try { localStorage.setItem('devsize_playlists', JSON.stringify(playlists)); } catch (_) {}
          }
          if (typeof window.renderPlaylistsList === 'function') window.renderPlaylistsList();
          if (typeof window.renderSidebarLibraryFeed === 'function') window.renderSidebarLibraryFeed();
          if (typeof window.renderMobileLibraryItems === 'function') window.renderMobileLibraryItems();
          if (typeof window.updateRpSaveButton === 'function') window.updateRpSaveButton();
          if (currentPlTouched && typeof window.updatePlaylistTracksUpper === 'function') {
            window.updatePlaylistTracksUpper(currentPlTouched);
          }
        }

        closeMobileSwipeAddSheet();
      };
    }

    listEl.scrollTop = 0;
    msaBackdrop.style.opacity = '';
    msaBackdrop.style.transition = '';
    msaSheet.style.transform = '';
    msaSheet.style.transition = '';
    msaBackdrop.classList.remove('hidden', 'closing', 'open');
    msaBackdrop.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (msaBackdrop && !msaClosing) {
          msaBackdrop.classList.add('open');
        }
      });
    });
  }

  function resolveSwipeCardBg(row) {
    const parseOpaque = (c) => {
      if (!c || c === 'transparent' || c === 'none') return '';
      const slash = c.match(/\/\s*([\d.]+)(%?)\s*\)$/);
      if (slash) {
        const a = slash[2] ? parseFloat(slash[1]) / 100 : parseFloat(slash[1]);
        return a >= 0.92 ? c : '';
      }
      const m = c.match(/^rgba\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*,\s*([\d.]+)\s*\)$/i);
      if (m) {
        return parseFloat(m[1]) >= 0.92 ? c : '';
      }
      return c;
    };
    const rootStyle = getComputedStyle(document.documentElement);
    if (row && row.classList.contains('playing')) {
      const hi = rootStyle.getPropertyValue('--md-sys-color-surface-container-high-solid').trim();
      if (hi) return hi;
      const pill = row.parentElement && row.parentElement.querySelector(':scope > .mobile-track-active-pill');
      if (pill) {
        const pillBg = parseOpaque(getComputedStyle(pill).backgroundColor);
        if (pillBg) return pillBg;
      }
    }
    let cur = row ? row.parentElement : null;
    while (cur && cur.nodeType === 1) {
      const bg = parseOpaque(getComputedStyle(cur).backgroundColor);
      if (bg) return bg;
      cur = cur.parentElement;
    }
    const rootBg = rootStyle.getPropertyValue('--md-sys-color-background').trim() ||
      rootStyle.getPropertyValue('--md-sys-color-surface-container-lowest-solid').trim() ||
      rootStyle.getPropertyValue('--md-sys-color-surface').trim();
    return rootBg || '#121212';
  }

  function executeMobileSwipeAction(track, row) {
    if (!track) return;
    const action = getMobileSwipeAction();
    const ru = isRussianLocale();
    if (action === 'queue') {
      if (typeof window.addTrackToQueue === 'function') {
        window.addTrackToQueue(track);
      }
      return;
    }
    if (action === 'like') {
      const wasFav = isTrackFavoritedSafe(track);
      if (typeof window.toggleFavoriteTrack === 'function') {
        window.toggleFavoriteTrack(track, row);
      } else if (typeof window.toggleFavorite === 'function') {
        window.toggleFavorite(track);
      }
      const nowFav = !wasFav;
      syncVisibleFavRowHearts(track, nowFav);
      return;
    }
    if (action === 'block') {
      if (typeof window.toggleBlockTrack === 'function') {
        window.toggleBlockTrack(track);
      }
      return;
    }
    if (action === 'add') {
      openMobileSwipeAddSheet(track);
    }
  }

  function initMobileTrackSwipeRight() {
    if (window._mobileTrackSwipeBound) return;
    window._mobileTrackSwipeBound = true;

    const AXIS_LOCK_PX = 10;
    const TRIGGER_THRESHOLD = 78;
    const MAX_DRAG = 148;

    let activeRow = null;
    let activeHost = null;
    let activeReveal = null;
    let activeTrack = null;
    let startX = 0;
    let startY = 0;
    let axis = null;
    let currentDx = 0;
    let pendingDx = 0;
    let moveRaf = 0;
    let crossedThreshold = false;
    let suppressClickUntil = 0;

    const getRowTrack = (row) => {
      if (!row) return null;
      if (row._trackData) return row._trackData;
      const id = row.dataset ? row.dataset.trackId : '';
      const title = row.dataset ? row.dataset.trackTitle : '';
      const artist = row.dataset ? row.dataset.trackArtist : '';
      if (id || title) return { id, title, artist };
      return null;
    };

    const cleanupRowArtifacts = (rowRef, revealRef, hostRef) => {
      if (rowRef) {
        if (rowRef._swipeCleanupTimer) {
          clearTimeout(rowRef._swipeCleanupTimer);
          rowRef._swipeCleanupTimer = null;
        }
        if (rowRef._swipeEndHandler) {
          rowRef.removeEventListener('transitionend', rowRef._swipeEndHandler);
          rowRef._swipeEndHandler = null;
        }
        rowRef._swipeRevealRef = null;
        rowRef.classList.remove('is-swiping', 'is-swipe-returning');
        rowRef.style.removeProperty('transform');
        rowRef.style.removeProperty('transition');
        rowRef.style.removeProperty('position');
        rowRef.style.removeProperty('z-index');
        rowRef.style.removeProperty('background');
        rowRef.style.removeProperty('background-color');
        rowRef.style.removeProperty('border-radius');
        rowRef.style.removeProperty('will-change');
        rowRef.style.removeProperty('content-visibility');
        rowRef.style.removeProperty('contain');
        rowRef.style.removeProperty('--mobile-swipe-card-bg');
      }
      if (revealRef && revealRef.parentElement) {
        revealRef.remove();
      }
      if (hostRef && !hostRef.querySelector(':scope > .mobile-swipe-reveal')) {
        hostRef.classList.remove('mobile-swipe-host');
      }
    };

    const applyDragFrame = () => {
      moveRaf = 0;
      if (!activeRow || axis !== 'horizontal') return;
      activeRow.style.setProperty('transform', `translate3d(${pendingDx.toFixed(1)}px, 0, 0)`, 'important');
      if (activeReveal) {
        activeReveal.classList.toggle('is-ready', pendingDx >= TRIGGER_THRESHOLD);
      }
    };

    document.addEventListener('click', (e) => {
      if (!isMobile()) return;
      if (Date.now() < suppressClickUntil && e.target && e.target.closest && e.target.closest('.track-row, .track-item')) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
      }
    }, true);

    let swipeTouchMoveBound = false;
    function bindSwipeTouchMove() {
      if (swipeTouchMoveBound) return;
      swipeTouchMoveBound = true;
      document.addEventListener('touchmove', onSwipeTouchMove, { passive: false });
    }
    function unbindSwipeTouchMove() {
      if (!swipeTouchMoveBound) return;
      swipeTouchMoveBound = false;
      document.removeEventListener('touchmove', onSwipeTouchMove, { passive: false });
    }

    document.addEventListener('touchstart', (e) => {
      if (!isMobile() || !e.touches || e.touches.length !== 1) return;
      if (document.body.classList.contains('track-selection-mode')) return;
      if (!e.target || !e.target.closest) return;
      if (e.target.closest('input, textarea, select')) return;

      const row = e.target.closest('.track-row, .track-item');
      if (!row || !row.parentElement) return;
      if (row.classList.contains('is-dragging') || row.classList.contains('dragging')) return;

      const track = getRowTrack(row);
      if (!track) return;

      if (moveRaf) {
        cancelAnimationFrame(moveRaf);
        moveRaf = 0;
      }
      if (row._swipeCleanupTimer || row._swipeRevealRef) {
        cleanupRowArtifacts(row, row._swipeRevealRef, row.parentElement);
      }

      activeRow = row;
      activeHost = row.parentElement;
      activeTrack = track;
      activeReveal = null;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      axis = null;
      currentDx = 0;
      pendingDx = 0;
      crossedThreshold = false;
      bindSwipeTouchMove();
    }, { passive: true });

    function onSwipeTouchMove(e) {
      if (!activeRow || !e.touches || e.touches.length !== 1) return;
      const rawDx = e.touches[0].clientX - startX;
      const rawDy = e.touches[0].clientY - startY;

      if (axis === null) {
        if (Math.abs(rawDx) < AXIS_LOCK_PX && Math.abs(rawDy) < AXIS_LOCK_PX) {
          return;
        }
        if (rawDx > AXIS_LOCK_PX && rawDx > Math.abs(rawDy) * 1.2) {
          axis = 'horizontal';
          const actionKey = getMobileSwipeAction();
          const cfg = MOBILE_SWIPE_ACTIONS[actionKey] || MOBILE_SWIPE_ACTIONS.queue;
          const isActiveState = (actionKey === 'like' && isTrackFavoritedSafe(activeTrack)) ||
            (actionKey === 'block' && typeof window.isTrackBlocked === 'function' && window.isTrackBlocked(activeTrack));
          const label = getMobileSwipeOptionLabel(actionKey, isActiveState);

          const cardBg = resolveSwipeCardBg(activeRow);
          activeHost.classList.add('mobile-swipe-host');

          let rowTop = activeRow.offsetTop;
          let rowLeft = activeRow.offsetLeft;
          const rowWidth = activeRow.offsetWidth || 300;
          const rowHeight = activeRow.offsetHeight || 56;
          if (activeRow.offsetParent !== activeHost) {
            const rRect = activeRow.getBoundingClientRect();
            const hRect = activeHost.getBoundingClientRect();
            rowTop = rRect.top - hRect.top + activeHost.scrollTop;
            rowLeft = rRect.left - hRect.left + activeHost.scrollLeft;
          }
          const revealWidth = rowWidth > 16 ? Math.min(rowWidth - 8, MAX_DRAG + 24) : rowWidth;

          const reveal = document.createElement('div');
          reveal.className = 'mobile-swipe-reveal';
          reveal.setAttribute('aria-hidden', 'true');
          reveal.style.top = `${rowTop}px`;
          reveal.style.left = `${rowLeft}px`;
          reveal.style.width = `${revealWidth}px`;
          reveal.style.height = `${rowHeight}px`;
          reveal.style.backgroundColor = cfg.color;
          reveal.innerHTML = `<div class="mobile-swipe-reveal-inner"><span class="mobile-swipe-icon">${cfg.icon}</span><span class="mobile-swipe-label">${escapeHtml(label)}</span></div>`;
          activeHost.insertBefore(reveal, activeRow);
          activeReveal = reveal;
          activeRow._swipeRevealRef = reveal;

          activeRow.classList.add('no-enter-anim', 'is-swiping');
          activeRow.style.setProperty('--mobile-swipe-card-bg', cardBg);
          activeRow.style.setProperty('animation', 'none', 'important');
          activeRow.style.setProperty('transition', 'none', 'important');
          activeRow.style.setProperty('position', 'relative', 'important');
          activeRow.style.setProperty('z-index', '3', 'important');
          activeRow.style.setProperty('background', cardBg, 'important');
          activeRow.style.setProperty('background-color', cardBg, 'important');
          activeRow.style.setProperty('border-radius', '0 8px 8px 0', 'important');
          activeRow.style.setProperty('will-change', 'transform', 'important');
          activeRow.style.setProperty('content-visibility', 'visible', 'important');
          activeRow.style.setProperty('contain', 'none', 'important');
        } else {
          axis = 'vertical';
          activeRow = null;
          activeHost = null;
          activeTrack = null;
          unbindSwipeTouchMove();
          return;
        }
      }

      if (axis !== 'horizontal') return;
      if (e.cancelable) e.preventDefault();

      let nextDx = Math.max(0, rawDx);
      if (nextDx > TRIGGER_THRESHOLD) {
        nextDx = TRIGGER_THRESHOLD + (nextDx - TRIGGER_THRESHOLD) * 0.35;
      }
      currentDx = Math.min(MAX_DRAG, nextDx);
      pendingDx = currentDx;

      if (!moveRaf) {
        moveRaf = requestAnimationFrame(applyDragFrame);
      }

      const isReady = currentDx >= TRIGGER_THRESHOLD;
      if (isReady && !crossedThreshold) {
        crossedThreshold = true;
        try {
          if (navigator.vibrate) navigator.vibrate(12);
        } catch (_) {}
      } else if (!isReady && crossedThreshold) {
        crossedThreshold = false;
      }
    }

    const finishSwipe = (isCancel) => {
      unbindSwipeTouchMove();
      if (moveRaf) {
        cancelAnimationFrame(moveRaf);
        moveRaf = 0;
      }
      if (!activeRow) return;
      const rowRef = activeRow;
      const hostRef = activeHost;
      const revealRef = activeReveal;
      const trackRef = activeTrack;
      const wasHorizontal = axis === 'horizontal';
      const finalDx = currentDx;
      const didTrigger = !isCancel && wasHorizontal && finalDx >= TRIGGER_THRESHOLD;

      activeRow = null;
      activeHost = null;
      activeReveal = null;
      activeTrack = null;
      axis = null;
      currentDx = 0;
      pendingDx = 0;
      crossedThreshold = false;

      if (!wasHorizontal) return;
      suppressClickUntil = Date.now() + 360;

      if (didTrigger && trackRef) {
        executeMobileSwipeAction(trackRef, rowRef);
      }

      const finalize = () => {
        cleanupRowArtifacts(rowRef, revealRef, hostRef);
      };

      if (finalDx < 0.5) {
        finalize();
        return;
      }

      rowRef.classList.add('is-swipe-returning');
      rowRef.style.setProperty('transition', 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)', 'important');
      rowRef.style.setProperty('transform', 'translate3d(0px, 0, 0)', 'important');

      const onEnd = (ev) => {
        if (ev.target === rowRef && ev.propertyName === 'transform') {
          finalize();
        }
      };
      rowRef._swipeEndHandler = onEnd;
      rowRef.addEventListener('transitionend', onEnd);
      rowRef._swipeCleanupTimer = setTimeout(finalize, 320);
    };

    document.addEventListener('touchend', () => finishSwipe(false), { passive: true });
    document.addEventListener('touchcancel', () => finishSwipe(true), { passive: true });
  }

  const MOBILE_SOLAR_ICONS = {
    queue: (sz) => `<svg xmlns="http://www.w3.org/2000/svg" width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke-width="1.5" class="solar solar-playlist-minimalistic-linear"><path d="M20 6L3 6" stroke-linecap="round" stroke="currentColor"/><path d="M10 16H3" stroke-linecap="round" stroke="currentColor"/><path d="M10 11H3" stroke-linecap="round" stroke="currentColor"/><path d="M14.25 13.5C14.25 11.604 14.25 10.656 14.6633 10.1174C14.9862 9.69661 15.4631 9.4213 15.9889 9.35206C16.662 9.26345 17.483 9.73744 19.125 10.6854C20.767 11.6334 21.588 12.1074 21.8478 12.7347C22.0507 13.2247 22.0507 13.7753 21.8478 14.2654C21.588 14.8926 20.767 15.3666 19.125 16.3146C17.483 17.2626 16.662 17.7366 15.9889 17.648C15.4631 17.5787 14.9862 17.3034 14.6633 16.8826C14.25 16.344 14.25 15.396 14.25 13.5Z" stroke-linecap="round" stroke="currentColor"/></svg>`,
    play: (sz, extraClass = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="currentColor" class="solar solar-play-bold${extraClass ? ' ' + extraClass : ''}"><path d="M20.4086 9.35258C22.5305 10.5065 22.5305 13.4935 20.4086 14.6474L7.59662 21.6145C5.53435 22.736 3 21.2763 3 18.9671L3 5.0329C3 2.72368 5.53435 1.26402 7.59661 2.38548L20.4086 9.35258Z" fill="currentColor"/></svg>`,
    pause: (sz, extraClass = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="currentColor" class="solar solar-pause-bold${extraClass ? ' ' + extraClass : ''}"><path d="M2 6C2 4.11438 2 3.17157 2.58579 2.58579C3.17157 2 4.11438 2 6 2C7.88562 2 8.82843 2 9.41421 2.58579C10 3.17157 10 4.11438 10 6V18C10 19.8856 10 20.8284 9.41421 21.4142C8.82843 22 7.88562 22 6 22C4.11438 22 3.17157 22 2.58579 21.4142C2 20.8284 2 19.8856 2 18V6Z" fill="currentColor"/><path d="M14 6C14 4.11438 14 3.17157 14.5858 2.58579C15.1716 2 16.1144 2 18 2C19.8856 2 20.8284 2 21.4142 2.58579C22 3.17157 22 4.11438 22 6V18C22 19.8856 22 20.8284 21.4142 21.4142C20.8284 22 19.8856 22 18 22C16.1144 22 15.1716 22 14.5858 21.4142C14 20.8284 14 19.8856 14 18V6Z" fill="currentColor"/></svg>`,
    presets: (sz) => `<svg xmlns="http://www.w3.org/2000/svg" width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="currentColor" class="solar solar-tuning-2-bold"><path d="M9.25 14C10.9069 14 12.25 15.3431 12.25 17C12.25 18.6569 10.9069 20 9.25 20C7.59315 20 6.25 18.6569 6.25 17C6.25 15.3431 7.59315 14 9.25 14Z" fill="currentColor"/><path d="M14.25 4C12.5931 4 11.25 5.34315 11.25 7C11.25 8.65685 12.5931 10 14.25 10C15.9069 10 17.25 8.65685 17.25 7C17.25 5.34315 15.9069 4 14.25 4Z" fill="currentColor"/><path d="M8.75 6.20852C9.16421 6.20852 9.5 6.54431 9.5 6.95852C9.5 7.37273 9.16421 7.70852 8.75 7.70852L1.75 7.70852C1.33579 7.70852 1 7.37273 1 6.95852C1 6.54431 1.33579 6.20852 1.75 6.20852H8.75Z" fill="currentColor"/><path d="M14.75 16.2085C14.3358 16.2085 14 16.5443 14 16.9585C14 17.3727 14.3358 17.7085 14.75 17.7085H21.75C22.1642 17.7085 22.5 17.3727 22.5 16.9585C22.5 16.5443 22.1642 16.2085 21.75 16.2085H14.75Z" fill="currentColor"/><path d="M1 16.9585C1 16.5443 1.33579 16.2085 1.75 16.2085H3.75C4.16421 16.2085 4.5 16.5443 4.5 16.9585C4.5 17.3727 4.16421 17.7085 3.75 17.7085H1.75C1.33579 17.7085 1 17.3727 1 16.9585Z" fill="currentColor"/><path d="M21.75 6.20852C22.1642 6.20852 22.5 6.54431 22.5 6.95852C22.5 7.37273 22.1642 7.70852 21.75 7.70852L19.75 7.70852C19.3358 7.70852 19 7.37273 19 6.95852C19 6.54431 19.3358 6.20852 19.75 6.20852H21.75Z" fill="currentColor"/></svg>`,
    repeat: (sz) => `<svg xmlns="http://www.w3.org/2000/svg" width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="currentColor" class="solar solar-repeat-bold"><path d="M8.46967 2.46967C8.76256 2.17678 9.23744 2.17678 9.53033 2.46967L11.5303 4.46967C11.7448 4.68417 11.809 5.00676 11.6929 5.28701C11.5768 5.56727 11.3033 5.75 11 5.75H9C5.54822 5.75 2.75 8.54822 2.75 12C2.75 15.4517 5.54846 18.25 9.00028 18.25H9.5C9.91421 18.25 10.25 18.5858 10.25 19C10.25 19.4142 9.91421 19.75 9.5 19.75H9.00028C4.72011 19.75 1.25 16.2802 1.25 12C1.25 7.71979 4.71979 4.25 9 4.25H9.18934L8.46967 3.53033C8.17678 3.23744 8.17678 2.76256 8.46967 2.46967ZM13.75 5C13.75 4.58579 14.0858 4.25 14.5 4.25H15C19.2802 4.25 22.75 7.71979 22.75 12C22.75 16.2802 19.2802 19.75 15 19.75H14.8107L15.5303 20.4697C15.8232 20.7626 15.8232 21.2374 15.5303 21.5303C15.2374 21.8232 14.7626 21.8232 14.4697 21.5303L12.4697 19.5303C12.2552 19.3158 12.191 18.9932 12.3071 18.713C12.4232 18.4327 12.6967 18.25 13 18.25H15C18.4518 18.25 21.25 15.4518 21.25 12C21.25 8.54822 18.4518 5.75 15 5.75H14.5C14.0858 5.75 13.75 5.41421 13.75 5Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor"/></svg>`,
    shuffle: (sz) => `<svg xmlns="http://www.w3.org/2000/svg" width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke-width="1.5" class="solar solar-shuffle-linear"><path d="M2 17H5.60286C7.26213 17 8.09177 17 8.77953 16.6106C9.46728 16.2212 9.89413 15.5098 10.7478 14.087L13.2522 9.91303C14.1059 8.49021 14.5327 7.7788 15.2205 7.3894C15.9082 7 16.7379 7 18.3971 7H22M20 5L22 7L20 9" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor"/><path d="M2 7H6.66762C7.28299 7 7.59068 7 7.8746 7.05526C8.51417 7.17975 9.09582 7.50908 9.53163 7.99346C9.72509 8.20848 9.88339 8.47232 10.2 9M22 17H17.3324C16.717 17 16.4093 17 16.1254 16.9447C15.4858 16.8202 14.9042 16.4909 14.4684 16.0065C14.2749 15.7915 14.1166 15.5277 13.8 15M20 19L22 17L20 15" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor"/></svg>`,
    chevronDown: (sz) => `<svg xmlns="http://www.w3.org/2000/svg" width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke-width="1.8" class="solar solar-alt-arrow-down-linear"><path d="M19 9L12 15L5 9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    search: (sz) => `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="currentColor"><path fill="currentColor" fill-rule="evenodd" d="M11.5 2.75C6.66751 2.75 2.75 6.66751 2.75 11.5C2.75 16.3325 6.66751 20.25 11.5 20.25C16.3325 20.25 20.25 16.3325 20.25 11.5C20.25 6.66751 16.3325 2.75 11.5 2.75ZM1.25 11.5C1.25 5.83908 5.83908 1.25 11.5 1.25C17.1609 1.25 21.75 5.83908 21.75 11.5C21.75 14.0605 20.8111 16.4017 19.2589 18.1982L22.5303 21.4697C22.8232 21.7626 22.8232 22.2374 22.5303 22.5303C22.2374 22.8232 21.7626 22.8232 21.4697 22.5303L18.1982 19.2589C16.4017 20.8111 14.0605 21.75 11.5 21.75C5.83908 21.75 1.25 17.1609 1.25 11.5Z" clip-rule="evenodd"/></svg>`,
    audioEditor: (sz) => `<svg xmlns="http://www.w3.org/2000/svg" width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke-width="1.5" class="solar solar-playback-speed-bold"><path d="M9.60751 1.51737C10.3776 1.34229 11.1785 1.25 12 1.25C17.9371 1.25 22.75 6.06294 22.75 12C22.75 17.9371 17.9371 22.75 12 22.75C11.1785 22.75 10.3776 22.6577 9.60751 22.4826C9.2036 22.3908 8.95061 21.9889 9.04244 21.585C9.13427 21.1811 9.53614 20.9281 9.94005 21.02C10.6018 21.1704 11.2911 21.25 12 21.25C17.1086 21.25 21.25 17.1086 21.25 12C21.25 6.89137 17.1086 2.75 12 2.75C11.2911 2.75 10.6018 2.8296 9.94005 2.98004C9.53614 3.07187 9.13427 2.81888 9.04244 2.41497C8.95061 2.01106 9.2036 1.60919 9.60751 1.51737Z" fill="currentColor"/><path d="M7.31372 3.13198C7.53443 3.4825 7.42919 3.94557 7.07868 4.16627C5.90349 4.90623 4.90623 5.90349 4.16627 7.07868C3.94556 7.42919 3.4825 7.53443 3.13198 7.31372C2.78146 7.09302 2.67623 6.62995 2.89693 6.27944C3.75646 4.91436 4.91436 3.75646 6.27943 2.89693C6.62995 2.67623 7.09302 2.78146 7.31372 3.13198Z" fill="currentColor"/><path d="M2.98004 9.94005C3.07187 9.53614 2.81888 9.13427 2.41497 9.04244C2.01106 8.95061 1.60919 9.2036 1.51737 9.60751C1.34229 10.3776 1.25 11.1785 1.25 12C1.25 12.8215 1.34229 13.6224 1.51737 14.3925C1.60919 14.7964 2.01106 15.0494 2.41497 14.9576C2.81888 14.8657 3.07187 14.4639 2.98004 14.06C2.8296 13.3982 2.75 12.7089 2.75 12C2.75 11.2911 2.8296 10.6018 2.98004 9.94005Z" fill="currentColor"/><path d="M3.13198 16.6863C3.4825 16.4656 3.94557 16.5708 4.16627 16.9213C4.90623 18.0965 5.90349 19.0938 7.07868 19.8337C7.42919 20.0544 7.53443 20.5175 7.31372 20.868C7.09302 21.2185 6.62995 21.3238 6.27944 21.1031C4.91436 20.2435 3.75646 19.0856 2.89693 17.7206C2.67623 17.37 2.78146 16.907 3.13198 16.6863Z" fill="currentColor"/><path d="M15.4137 10.941C16.1954 11.4026 16.1954 12.5974 15.4137 13.059L10.6935 15.8458C9.93371 16.2944 9 15.7105 9 14.7868V9.21316C9 8.28947 9.93371 7.70561 10.6935 8.15419L15.4137 10.941Z" fill="currentColor"/></svg>`
  };

  function initMobileSolarIcons() {
    const injectPlayPausePair = (btnId, sz) => {
      const btn = document.getElementById(btnId);
      if (!btn) return;
      if (!btn.querySelector('.mobile-solar-play-ico')) {
        btn.insertAdjacentHTML('beforeend', MOBILE_SOLAR_ICONS.play(sz, 'mobile-solar-play-ico'));
      }
      if (!btn.querySelector('.mobile-solar-pause-ico')) {
        btn.insertAdjacentHTML('beforeend', MOBILE_SOLAR_ICONS.pause(sz, 'mobile-solar-pause-ico'));
      }
    };
    injectPlayPausePair('btn-play-pause', 19);
    injectPlayPausePair('btn-tvk-play', 36);

    if (!isMobile()) return;

    const replaceBtnIcon = (id, html) => {
      const node = document.getElementById(id);
      if (!node) return;
      const label = node.querySelector('span');
      if (label) {
        const existingSvg = node.querySelector('svg');
        if (existingSvg) existingSvg.outerHTML = html;
        else node.insertAdjacentHTML('afterbegin', html);
      } else {
        node.innerHTML = html;
      }
    };

    replaceBtnIcon('btn-close-tv-karaoke', MOBILE_SOLAR_ICONS.chevronDown(22));
    document.querySelectorAll('.np-queue-close').forEach((el) => {
      el.innerHTML = MOBILE_SOLAR_ICONS.chevronDown(20);
    });
    replaceBtnIcon('btn-toggle-queue-panel', MOBILE_SOLAR_ICONS.queue(19));
    replaceBtnIcon('btn-shuffle', MOBILE_SOLAR_ICONS.shuffle(19));
    replaceBtnIcon('btn-repeat', MOBILE_SOLAR_ICONS.repeat(19));
    replaceBtnIcon('btn-tvk-shuffle', MOBILE_SOLAR_ICONS.shuffle(20));
    replaceBtnIcon('btn-tvk-repeat', MOBILE_SOLAR_ICONS.repeat(20));
    replaceBtnIcon('btn-tvk-presets', MOBILE_SOLAR_ICONS.presets(22));
    replaceBtnIcon('btn-mobile-nav-search', MOBILE_SOLAR_ICONS.search(24));
    replaceBtnIcon('btn-mobile-nav-queue', MOBILE_SOLAR_ICONS.queue(24));
    replaceBtnIcon('btn-mobile-nav-presets', MOBILE_SOLAR_ICONS.presets(24));
    replaceBtnIcon('btn-open-settings', MOBILE_SOLAR_ICONS.audioEditor(20));
    replaceBtnIcon('btn-menu-audio-editor', MOBILE_SOLAR_ICONS.audioEditor(20));
    replaceBtnIcon('btn-play-favorites', MOBILE_SOLAR_ICONS.play(22));
    replaceBtnIcon('btn-shuffle-favorites', MOBILE_SOLAR_ICONS.shuffle(20));
    replaceBtnIcon('btn-play-local', MOBILE_SOLAR_ICONS.play(22));
    replaceBtnIcon('btn-shuffle-local', MOBILE_SOLAR_ICONS.shuffle(20));
    replaceBtnIcon('btn-play-playlist', MOBILE_SOLAR_ICONS.play(24));
    replaceBtnIcon('btn-play-playlist-shuffle', MOBILE_SOLAR_ICONS.shuffle(20));
    replaceBtnIcon('btn-play-album', MOBILE_SOLAR_ICONS.play(24));
    replaceBtnIcon('btn-shuffle-album', MOBILE_SOLAR_ICONS.shuffle(20));
    replaceBtnIcon('btn-play-artist', MOBILE_SOLAR_ICONS.play(24));
    replaceBtnIcon('btn-shuffle-artist', MOBILE_SOLAR_ICONS.shuffle(20));
    replaceBtnIcon('btn-play-my-wave', MOBILE_SOLAR_ICONS.play(16));

    const drawerTitleSvg = document.querySelector('#rail-drawer .rail-drawer-header .rail-drawer-title svg');
    if (drawerTitleSvg) {
      drawerTitleSvg.outerHTML = MOBILE_SOLAR_ICONS.presets(18);
    }
  }

  function initMobileArtistBannerSync() {
    const syncBanner = () => {
      const hero = document.getElementById('artist-hero');
      const img = document.getElementById('artist-hero-img');
      if (!hero) return;
      const src = img ? (img.getAttribute('src') || img.currentSrc || '').trim() : '';
      if (src) {
        const safe = src.replace(/"/g, '\\"');
        hero.style.setProperty('--artist-banner-url', `url("${safe}")`);
        hero.classList.add('has-artist-banner');
      } else {
        hero.style.removeProperty('--artist-banner-url');
        hero.classList.remove('has-artist-banner');
      }
    };
    const imgEl = document.getElementById('artist-hero-img');
    if (imgEl && !imgEl._bannerSyncBound) {
      imgEl._bannerSyncBound = true;
      new MutationObserver(syncBanner).observe(imgEl, { attributes: true, attributeFilter: ['src'] });
      imgEl.addEventListener('load', syncBanner);
    }
    syncBanner();
  }

  function syncMobileShuffleHomeUI() {
    const btn = document.getElementById('btn-shuffle-home-sections');
    if (!btn) return;
    const enabled = localStorage.getItem('riff_shuffle_home_sections') === '1';
    btn.classList.toggle('active', enabled);
    const ru = isRussianLocale();
    const titleEl = document.getElementById('shuffle-home-sections-title');
    const hintEl = document.getElementById('shuffle-home-sections-hint');
    if (titleEl) titleEl.textContent = ru ? 'Перемешивать секции главной' : 'Shuffle Home sections';
    if (hintEl) {
      hintEl.textContent = ru
        ? 'Случайный порядок секций ниже верхнего блока при каждой загрузке'
        : 'Randomize Home sections below the top pinned block on each load';
    }
  }

  function initMobileShuffleHomeSetting() {
    const btn = document.getElementById('btn-shuffle-home-sections');
    if (!btn) return;
    syncMobileShuffleHomeUI();
    if (btn._shuffleHomeBound) return;
    btn._shuffleHomeBound = true;
    btn.addEventListener('click', () => {
      const next = localStorage.getItem('riff_shuffle_home_sections') !== '1';
      try {
        localStorage.setItem('riff_shuffle_home_sections', next ? '1' : '0');
      } catch (_) {}
      btn.classList.toggle('active', next);
      if (next) {
        if (typeof window.shuffleHomeSections === 'function') window.shuffleHomeSections(true);
      } else if (typeof window.applyHomeSectionsOrder === 'function') {
        window.applyHomeSectionsOrder();
      }
    });
  }

  function initMobileUI() {
    removeLegacyRuntimeStyles();
    preventDesktopMiniPlayer();
    guardToolsModal();
    initCellularNetworkMonitor();

    try {
      const bodyObs = new MutationObserver(preventDesktopMiniPlayer);
      bodyObs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    } catch (_) {}

    syncMobileDefaultM3Cover();
    syncMobileDefaultFontScale();
    const tabletScreen = document.getElementById('tablet-unsupported-screen');
    if (tabletScreen) {
      const lang = (document.documentElement.lang || (window.state && window.state.lang) || localStorage.getItem('riff_lang') || 'en').toLowerCase();
      tabletScreen.textContent = lang.startsWith('ru') ? 'Планшеты пока не поддерживаются' : 'Tablets are not supported yet';
    }
    initBottomNav();
    initMobileSearch();
    initMobileInlineSearch();
    initMobileLibraryView();
    initMobileSettings();
    initMobileSwipeActionSetting();
    initMobileBottomNavCustomizer();
    initMobileUiBgBlurSetting();
    initMobileShuffleHomeSetting();
    initMobileTrackSwipeRight();
    initMiniPlaybar();
    initMobileScrollCollapsibleBars();
    initInlineTrackEqualizer();
    initMobileSyncModeButton();
    initTvKaraokeMobile();
    initMobileSolarIcons();
    initMobileArtistBannerSync();
    hookViewSwitching();
    hookMobileLibraryFolderState();
    observePresetsDrawer();
    observeQueuePanel();
    initKeyboardSafeLayout();
    initMouseDragToScroll();
    initBlankScreenGuard();
    hookContextMenuClamping();
    initAudioEditorModalDismiss();
    initMobileAudioEditorTabHeight();
    initMobileLongPressMultiSelect();
    syncLocalHeaderCover();
    updateLocalCoverFilter();
    hydrateMobileAccountUI();
    window.addEventListener('load', hydrateMobileAccountUI, { once: true });

    const sliderIntensity = document.getElementById('slider-theme-intensity');
    if (sliderIntensity) sliderIntensity.addEventListener('input', updateLocalCoverFilter);
    const sliderHue = document.getElementById('slider-theme-hue');
    if (sliderHue) {
      const syncHueGapVar = () => {
        const hueWrap = sliderHue.closest('.sl');
        if (!hueWrap) return;
        const min = Number(sliderHue.min) || 0;
        const max = Number(sliderHue.max) || 360;
        const val = Number(sliderHue.value) || 0;
        const ratio = max > min ? Math.max(0, Math.min(1, (val - min) / (max - min))) : 0;
        hueWrap.style.setProperty('--v', ratio.toFixed(4));
      };
      syncHueGapVar();
      sliderHue.addEventListener('input', () => {
        syncHueGapVar();
        updateLocalCoverFilter();
      });
      sliderHue.addEventListener('change', syncHueGapVar);
    }

    try {
      let lastObsPrimary = document.documentElement.style.getPropertyValue('--md-sys-color-primary')?.trim() || '';
      let lastObsAccent = (window.state && window.state.themeAccent) || '';
      let lastObsIntensity = (window.state && typeof window.state.themeIntensity === 'number') ? window.state.themeIntensity : -1;
      let themeFilterTimer = 0;
      themeObsRef = new MutationObserver(() => {
        if (isUpdatingLocalCoverFilter) return;
        const curPrimary = document.documentElement.style.getPropertyValue('--md-sys-color-primary')?.trim() || '';
        const curAccent = (window.state && window.state.themeAccent) || '';
        const curIntensity = (window.state && typeof window.state.themeIntensity === 'number') ? window.state.themeIntensity : -1;
        if (curPrimary === lastObsPrimary && curAccent === lastObsAccent && curIntensity === lastObsIntensity) return;
        lastObsPrimary = curPrimary;
        lastObsAccent = curAccent;
        lastObsIntensity = curIntensity;
        if (themeFilterTimer) clearTimeout(themeFilterTimer);
        themeFilterTimer = setTimeout(() => {
          themeFilterTimer = 0;
          if (!isUpdatingLocalCoverFilter) updateLocalCoverFilter();
        }, 120);
      });
      themeObsRef.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class'] });
    } catch (_) {}

    const origRenderSidebar = window.renderSidebarLibraryFeed;
    window.renderSidebarLibraryFeed = function (forceAnim) {
      if (!isMobile()) {
        if (typeof origRenderSidebar === 'function') {
          origRenderSidebar.call(this, forceAnim);
        }
        return;
      }
      if (window.__mobileNavTransitionActive || (window.state && window.state.currentView !== 'library')) {
        mobileLibNeedsDeferredRefresh = true;
        return;
      }
      renderMobileLibraryItems();
    };

    let resizeTimer = null;
    window.addEventListener('resize', () => {
      if (resizeTimer) cancelAnimationFrame(resizeTimer);
      resizeTimer = requestAnimationFrame(() => {
        resizeTimer = null;
        syncSettingsViewDOM();
        preventDesktopMiniPlayer();
        if (!isMobile() && typeof window.resetMobileBarsExpanded === 'function') {
          window.resetMobileBarsExpanded();
        }
        if (window.state && window.state.currentView) {
          updateBottomNavActiveState(window.state.currentView);
        }
        updateLocalCoverFilter();
      });
    }, { passive: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMobileUI);
  } else {
    initMobileUI();
  }
})();
