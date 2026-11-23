
'use strict';

window.__getDpr = () => Math.min(window.devicePixelRatio || 1, 2);

function dismissBootSkeleton() {
  const s = document.getElementById('boot-skeleton');
  if (!s || s.classList.contains('hide')) return;
  s.classList.add('hide');
  setTimeout(() => { try { s.remove(); } catch (_) {} }, 180);
}
requestAnimationFrame(dismissBootSkeleton);
setTimeout(dismissBootSkeleton, 50);

var homeNextToSearch = localStorage.getItem('riff_home_next_to_search') !== '0';
document.body.classList.toggle('home-next-to-search', homeNextToSearch);

document.addEventListener('DOMContentLoaded', async () => {
  const scheduleIdle = window.requestIdleCallback
    ? (fn, timeout) => window.requestIdleCallback(fn, { timeout })
    : (fn, timeout) => setTimeout(fn, Math.min(timeout, 120));

  const runDeferredStartup = () => {
    if (runDeferredStartup._ran) return;
    runDeferredStartup._ran = true;
    const isMob = Boolean(window.Capacitor) || !window.electronAPI || window.innerWidth <= 768;
    if (typeof updateHqRouting === 'function') updateHqRouting();
    if (typeof fetchPersonalVibe === 'function') fetchPersonalVibe();
    if (typeof loadCustomThemes === 'function') loadCustomThemes();
    scheduleIdle(() => {
      if (typeof renderPresets === 'function') renderPresets();
      if (typeof initHqSliders === 'function') initHqSliders();
    }, 300);
    scheduleIdle(() => {
      if (typeof init10BandEqUI === 'function') init10BandEqUI();
      if (typeof syncSettingsSlidersToState === 'function') syncSettingsSlidersToState();
      if (!isMob) {
        if (typeof loadPlugins === 'function') loadPlugins();
        if (typeof checkToolsStatus === 'function') checkToolsStatus(false);
      }
    }, 800);
  };

  if (window.__riffSplashDone) {
    scheduleIdle(runDeferredStartup, 120);
  } else {
    window.addEventListener('riff-splash-done', () => scheduleIdle(runDeferredStartup, 120), { once: true });
    setTimeout(runDeferredStartup, 600);
  }

  requestAnimationFrame(() => {
    document.body.classList.remove('app-skeleton-boot');
    dismissBootSkeleton();
    window.__riffSplashDone = true;
    window.dispatchEvent(new CustomEvent('riff-splash-done'));
  });
});

document.addEventListener('DOMContentLoaded', () => {
  if (typeof deduplicateSidebarNavIcons === 'function') deduplicateSidebarNavIcons();

  const btnCollapseRightPanel = document.getElementById('btn-collapse-right-panel');
  const rightPanel = document.getElementById('right-panel');
  if (btnCollapseRightPanel && rightPanel) {
    btnCollapseRightPanel.addEventListener('click', () => {
      rightPanel.classList.toggle('is-collapsed');
    });
  }
});
