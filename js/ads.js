// Rewarded ads behind one small interface. The game only calls:
//   Ads.init()            start consent + ad SDK (the app calls it on start; safe to call again)
//   Ads.hint(place)       the player is near this ad moment: have its ad ready
//   Ads.show(place)       play one rewarded ad, resolves 'rewarded' | 'cancelled' | 'unavailable'
//   Ads.real              true in the Android app (AdMob), false in a browser (placeholder)
//   Ads.privacyOptions    true when the player must be able to change their ad consent (EEA/UK)
//   Ads.openPrivacyOptions()
// To swap ad networks later, only this file changes.

// ---------------------------------------------------------------------------
// Ad setup. Before release: set testMode to false and fill in your own ad unit IDs
// (AdMob > Apps > your app > Ad units, format "Rewarded"). Ad unit IDs contain a "/".
// The app ID (with a "~") goes in android/.../strings.xml.
// ---------------------------------------------------------------------------
const AD_SETUP = {
  testMode: false,
  rewarded: {
    android: 'ca-app-pub-3151782348693965/2197580934', // AdMob unit "Crowns reward"
  },
  // One unit per ad moment, so AdMob shows which moment works. An empty one uses the unit above.
  places: {
    crowns: '',  // Shop: crowns
    boost: '',   // Ad Boost
    offline: '', // Welcome back: double it
    cash: '',    // Cash-out: +50% chips
    card: '',    // Card choice: extra draw
    daily: '',   // Daily bonus: again
    brk: '',     // Bank break: +1 note
  },
  // Google's own demo units; they always serve test ads and are safe to tap
  testRewarded: {
    android: 'ca-app-pub-3940256099942544/5224354917',
  },
  loadTimeoutMs: 10000,
};

const Ads = (() => {
  const real = typeof Native !== 'undefined' && Native.isApp;
  const AdMob = real ? Native.plugin('AdMob') : null;
  const unitId = (place) => {
    const p = 'android'; // Android only: there is no iOS build
    const id = AD_SETUP.testMode ? AD_SETUP.testRewarded[p] : AD_SETUP.places[place] || AD_SETUP.rewarded[p];
    return /X{6}/.test(id) ? AD_SETUP.testRewarded[p] : id; // never request a placeholder ID
  };

  let started = null, canRequest = false, privacyOptions = false;
  let loaded = 0, loadedId = '', loading = null, busy = false;
  let next = 'boost'; // the ad moment the player is closest to

  async function consent() {
    let info = await AdMob.requestConsentInfo();
    if (info.isConsentFormAvailable && info.status === 'REQUIRED') info = await AdMob.showConsentForm();
    privacyOptions = info.privacyOptionsRequirementStatus === 'REQUIRED';
    return !!info.canRequestAds;
  }
  async function start() {
    // If the consent check fails (offline, or no privacy message set up in AdMob yet), only test ads may load
    try { canRequest = await consent(); } catch (e) { canRequest = AD_SETUP.testMode; }
    if (!canRequest) { started = null; return; } // ask again at the next ad
    await AdMob.initialize({ initializeForTesting: AD_SETUP.testMode, maxAdContentRating: 'Teen' });
    preload();
  }
  function init() {
    if (!real) return Promise.resolve();
    if (!started) started = start().catch(() => { started = null; });
    return started;
  }

  // A loaded rewarded ad is good for about an hour; reload after 50 minutes
  const fresh = (id = unitId(next)) => loaded && loadedId === id && Date.now() - loaded < 50 * 60e3;
  function preload(id = unitId(next)) {
    if (!real || !canRequest || fresh(id)) return Promise.resolve(fresh(id));
    if (loading && loading.id !== id) return loading.then(() => preload(id)); // one at a time
    if (!loading) {
      const run = AdMob.prepareRewardVideoAd({ adId: id, isTesting: AD_SETUP.testMode })
        .then(() => { loaded = Date.now(); loadedId = id; return true; })
        .catch(() => { loaded = 0; return false; })
        .finally(() => { loading = null; });
      run.id = id;
      loading = run;
    }
    return loading;
  }
  function hint(place) { next = place; if (started && !busy) preload(); }
  const timeout = (p, ms) => Promise.race([p, new Promise((ok) => setTimeout(() => ok(false), ms))]);

  async function show(place = 'crowns') {
    if (!real || busy) return 'unavailable';
    busy = true;
    next = place;
    try {
      await init();
      if (!canRequest) return 'unavailable';
      const id = unitId(place), base = unitId('');
      if (!fresh(id) && !(await timeout(preload(id), AD_SETUP.loadTimeoutMs))) {
        // nothing in stock for this moment: the general unit may still have one
        if (base === id || !(await timeout(preload(base), AD_SETUP.loadTimeoutMs))) return 'unavailable';
      }
      loaded = 0;
      try {
        await AdMob.showRewardVideoAd();
        return 'rewarded';
      } catch (e) {
        return /CANCEL/i.test(String((e && (e.code || e.message)) || e)) ? 'cancelled' : 'unavailable';
      }
    } finally {
      busy = false;
      setTimeout(preload, 1000);
    }
  }

  async function openPrivacyOptions() {
    if (!real) return;
    try {
      await AdMob.showPrivacyOptionsForm();
      const info = await AdMob.requestConsentInfo();
      canRequest = !!info.canRequestAds;
    } catch (e) { /* form not available */ }
  }

  return {
    real, init, hint, show, openPrivacyOptions,
    get busy() { return busy; },
    get privacyOptions() { return privacyOptions; },
  };
})();
