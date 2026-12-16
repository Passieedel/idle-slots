// Rewarded ads behind one small interface. The game only calls:
//   Ads.init()            start consent + ad SDK (the app calls it on start; safe to call again)
//   Ads.show()            play one rewarded ad, resolves 'rewarded' | 'cancelled' | 'unavailable'
//   Ads.real              true in the iOS/Android app (AdMob), false in a browser (placeholder)
//   Ads.privacyOptions    true when the player must be able to change their ad consent (EEA/UK)
//   Ads.openPrivacyOptions()
// To swap ad networks later, only this file changes.

// ---------------------------------------------------------------------------
// Ad setup. Before release: set testMode to false and fill in your own ad unit IDs
// (AdMob > Apps > your app > Ad units, format "Rewarded"). Ad unit IDs contain a "/".
// The app IDs (with a "~") go in android/.../strings.xml and ios/App/App/Info.plist.
// ---------------------------------------------------------------------------
const AD_SETUP = {
  testMode: false,
  rewarded: {
    android: 'ca-app-pub-3151782348693965/2197580934', // AdMob unit "Crowns reward"
    ios: 'ca-app-pub-XXXXXXXXXXXXXXXX/NNNNNNNNNN',
  },
  // Google's own demo units; they always serve test ads and are safe to tap
  testRewarded: {
    android: 'ca-app-pub-3940256099942544/5224354917',
    ios: 'ca-app-pub-3940256099942544/1712485313',
  },
  loadTimeoutMs: 10000,
};

const Ads = (() => {
  const real = typeof Native !== 'undefined' && Native.isApp;
  const AdMob = real ? Native.plugin('AdMob') : null;
  const unitId = () => {
    const p = Native.platform === 'ios' ? 'ios' : 'android';
    const id = AD_SETUP.testMode ? AD_SETUP.testRewarded[p] : AD_SETUP.rewarded[p];
    return /X{6}/.test(id) ? AD_SETUP.testRewarded[p] : id; // never request a placeholder ID
  };

  let started = null, canRequest = false, privacyOptions = false;
  let loaded = 0, loading = null, busy = false;

  async function consent() {
    let info = await AdMob.requestConsentInfo();
    if (info.isConsentFormAvailable && info.status === 'REQUIRED') info = await AdMob.showConsentForm();
    privacyOptions = info.privacyOptionsRequirementStatus === 'REQUIRED';
    return !!info.canRequestAds;
  }
  async function start() {
    // If the consent check fails (offline, or no privacy message set up in AdMob yet), only test ads may load
    try { canRequest = await consent(); } catch (e) { canRequest = AD_SETUP.testMode; }
    if (Native.platform === 'ios') {
      // If an IDFA message is set up in AdMob, UMP already asked; otherwise ask once here
      try { const t = await AdMob.trackingAuthorizationStatus(); if (t.status === 'notDetermined') await AdMob.requestTrackingAuthorization(); } catch (e) { /* iOS < 14 */ }
    }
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
  const fresh = () => loaded && Date.now() - loaded < 50 * 60e3;
  function preload() {
    if (!real || !canRequest || fresh()) return Promise.resolve(fresh());
    if (!loading) {
      loading = AdMob.prepareRewardVideoAd({ adId: unitId(), isTesting: AD_SETUP.testMode })
        .then(() => { loaded = Date.now(); return true; })
        .catch(() => { loaded = 0; return false; })
        .finally(() => { loading = null; });
    }
    return loading;
  }
  const timeout = (p, ms) => Promise.race([p, new Promise((ok) => setTimeout(() => ok(false), ms))]);

  async function show() {
    if (!real || busy) return 'unavailable';
    busy = true;
    try {
      await init();
      if (!canRequest) return 'unavailable';
      if (!fresh() && !(await timeout(preload(), AD_SETUP.loadTimeoutMs))) return 'unavailable';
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
    real, init, show, openPrivacyOptions,
    get busy() { return busy; },
    get privacyOptions() { return privacyOptions; },
  };
})();
