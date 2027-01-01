// Native app glue for the Android build (Capacitor).
// In a normal browser this file only loads the game scripts; nothing else changes.
// Loaded after config.js and fx.js; it loads ads.js, core.js, story.js and ui.js itself,
// because the app first restores the save backup (that step is async).
const Native = (() => {
  const cap = window.Capacitor;
  const isApp = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  const platform = isApp ? cap.getPlatform() : 'web';
  const plugins = {};
  // Native plugins are reached by name; no bundler needed. The bridge that Android injects puts each installed
  // plugin on Capacitor.Plugins; registerPlugin exists only when @capacitor/core is bundled, which we don't do.
  const plugin = (name) => {
    if (!isApp) return null;
    if (!plugins[name]) plugins[name] = (cap.Plugins && cap.Plugins[name]) || (cap.registerPlugin ? cap.registerPlugin(name) : null);
    return plugins[name];
  };

  // Save backup. An app's localStorage can be wiped by the OS when the phone is low on space,
  // so the app keeps a copy of the save in native storage (Preferences) and restores it on start.
  const KEYS = () => [CONFIG.saveKey, CONFIG.settingsKey];
  const pending = {};
  let flushTimer = 0;
  async function restore() {
    const Prefs = plugin('Preferences');
    if (!Prefs) return;
    for (const key of KEYS()) {
      try {
        if (localStorage.getItem(key)) continue;
        const { value } = await Prefs.get({ key });
        if (value) localStorage.setItem(key, value);
      } catch (e) { /* no backup yet */ }
    }
  }
  function flush() {
    clearTimeout(flushTimer); flushTimer = 0;
    const Prefs = plugin('Preferences');
    if (!Prefs) return;
    for (const key of Object.keys(pending)) { Prefs.set({ key, value: pending[key] }).catch(() => {}); delete pending[key]; }
  }
  // Called by save(); writes at most every 15 s, and right away when the app goes to the background
  function backup(key, raw) {
    if (!isApp) return;
    pending[key] = raw;
    if (!flushTimer) flushTimer = setTimeout(flush, 15000);
  }

  // Android back button: close a dialog, else go back to the machine, else put the app away
  function onBack() {
    const end = document.querySelector('.won-screen #won-close'); // the ending screens
    if (end) { end.click(); return; }
    const m = document.getElementById('modal');
    if (m && m.classList.contains('show')) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); return; }
    if (typeof tab !== 'undefined' && tab !== 'machine' && typeof switchTab === 'function') { switchTab('machine'); return; }
    const App = plugin('App');
    if (App) App.minimizeApp().catch(() => App.exitApp());
  }

  // "The machine has stopped": one local notification at the offline maximum, only when the player switched it on
  const FULL_ID = 1;
  async function askNotify() {
    const L = plugin('LocalNotifications');
    if (!L) return false;
    try { return (await L.requestPermissions()).display === 'granted'; } catch (e) { return false; }
  }
  function clearFull() {
    const L = plugin('LocalNotifications');
    if (L) L.cancel({ notifications: [{ id: FULL_ID }] }).catch(() => {});
  }
  function planFull() {
    const L = plugin('LocalNotifications');
    if (!L || typeof settings === 'undefined' || !settings.notifyFull || !autoOn()) return;
    L.schedule({ notifications: [{ id: FULL_ID, title: 'The machine has stopped', body: `It ran for ${offlineHours()} hours. Your coins are waiting.`, schedule: { at: new Date(Date.now() + offlineHours() * 3600e3) }, isExactNotification: false }] }).catch(() => {});
  }
  // Puts the app away (Lock up); a browser tab can only stay open
  function leave() {
    const App = plugin('App');
    if (App) App.minimizeApp().catch(() => {});
  }

  function setup() {
    if (!isApp) return;
    document.documentElement.classList.add('native', 'native-' + platform);
    const App = plugin('App');
    if (App) {
      App.addListener('backButton', onBack);
      App.addListener('pause', () => { if (typeof save === 'function') save(); flush(); planFull(); });
      App.addListener('resume', clearFull);
      clearFull();
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
    // The native splash shows the same Boreas Lumen mark; hand over to the web startup screen once it is painted
    const Splash = plugin('SplashScreen');
    if (Splash) requestAnimationFrame(() => setTimeout(() => Splash.hide({ fadeOutDuration: 150 }).catch(() => {}), 30));
    const Bar = plugin('StatusBar');
    // DEFAULT follows the phone's light or dark mode, like the window behind the bar; DARK gave white icons on a white bar
    if (Bar) { Bar.setStyle({ style: 'DEFAULT' }).catch(() => {}); }
  }

  // The startup screen (inline in index.html) shows how far loading is
  const loader = window.Boot || { progress() {}, ready() {} };
  function loadScripts(list) {
    let done = 0;
    return list.reduce((p, src) => p.then(() => new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = src; s.onload = () => { loader.progress(0.2 + 0.8 * (++done / list.length)); ok(); }; s.onerror = fail;
      document.body.appendChild(s);
    })), Promise.resolve());
  }

  async function boot() {
    setup();
    try { await restore(); } catch (e) { /* play on with what we have */ }
    loader.progress(0.2);
    try { await loadScripts(['js/ads.js', 'js/nightchart.js', 'js/core.js', 'js/story.js', 'js/achievements.js', 'js/ui.js']); } finally { loader.ready(); }
    if (typeof Ads !== 'undefined') setTimeout(() => Ads.init(), 1200);
  }

  return { isApp, platform, plugin, backup, flush, askNotify, leave, boot };
})();
Native.boot();
