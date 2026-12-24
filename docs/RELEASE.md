# Releasing Idle Slots on Android

The game is a plain web app. [Capacitor](https://capacitorjs.com) wraps it in a native Android app, and the
[AdMob plugin](https://github.com/capacitor-community/admob) plays the rewarded ads. The web version keeps working as before
(with the placeholder ad).

## How it fits together

| Piece | Where |
|---|---|
| App name, app ID (`com.passieedel.idleslots`), splash colour | `capacitor.config.json` |
| Android Studio project | `android/` |
| Ad setup: test mode and your rewarded ad unit IDs | top of `js/ads.js` (`AD_SETUP`) |
| AdMob **app** ID | `android/app/src/main/res/values/strings.xml` (`admob_app_id`) |
| Native glue: save backup, Android back button, status bar | `js/native.js` |
| Privacy policy page | `privacy.html` (+ `CONFIG.privacyUrl` in `js/config.js`) |
| App icon and splash source images | `assets/icon.png`, `assets/splash.png` (from `icon.svg`) |

How ads behave:
- On start the app asks for ad consent where the law needs it (EEA, UK, Switzerland) using Google's consent form,
  then preloads one rewarded ad.
- Crowns and the daily bonus are only given when the ad was watched to the end. Closing it early gives nothing.
- If no ad can load (offline, or AdMob has no ad yet), Crowns say "no ad available"; the **daily bonus is then given for free**
  so a streak never breaks because of us. This matters for review too: brand-new AdMob apps often get few ads at first.
- Settings > Privacy and ads shows "Ad privacy choices" when the player is in a consent region, and the privacy policy link.
- The save is also copied to native storage, because phones can clear an app's web storage when space runs low.

## Everyday commands

You need Node.js 24 or newer.

```bash
npm install          # once
npm test             # game rule checks
npm run sync         # copy the game into the apps (run after every change to the game)
npm run android      # sync + open Android Studio
npm run assets       # rebuild app icons + splash after changing assets/icon.png or assets/splash.png
```

The web files are copied into `www/` (not committed) and from there into the native projects.

## Pascal's checklist

Things only you can do, in a sensible order. Rough costs as of December 2026.

### 1. Accounts
- [ ] **Google Play Console** developer account (one-time $25). New personal accounts must run a **closed test with
      at least 12 testers for 14 days** before you can publish to everyone. Start this early.
- [ ] **AdMob** account (free) at admob.google.com. Add payment and tax info so you can get paid.
- [ ] Android Studio (or the portable build tools) on Windows. There is no iOS version: that would need a Mac.

### 2. Decide the app ID (permanent)
- [ ] The app ID is `com.passieedel.idleslots`. Once uploaded to a store it can never change.
      To pick another one, change `appId` in `capacitor.config.json`, `applicationId` in `android/app/build.gradle`
      (or ask me to do it) **before** the first upload.

### 3. AdMob setup
- [ ] In AdMob, add the app Idle Slots (Android). You can add it before it is in the store
      and link it to the store listing later.
- [ ] Copy the **app ID** (looks like `ca-app-pub-1234…~5678…`, with a `~`) into
  `android/app/src/main/res/values/strings.xml` > `admob_app_id`
- [ ] Create one **Rewarded** ad unit. Copy the **ad unit ID** (with a `/`) into `AD_SETUP.rewarded` in `js/ads.js`.
      The reward amount you type in AdMob doesn't matter; the game rolls its own 5 to 40 Crowns.
- [ ] Optional: one rewarded unit per ad moment, so AdMob shows which moment works. Paste the IDs into `AD_SETUP.places`
      in `js/ads.js`. An empty one keeps using the unit above.
- [ ] Privacy & messaging: create a **GDPR message** (European regulations) for the app and publish it.
      Without a published GDPR message, no real ads load in Europe.
- [ ] Set **max ad content rating** to Teen (the code asks for Teen too) and block categories you don't want, e.g. real-money gambling.
- [ ] After the store listings exist: add your developer website and an **app-ads.txt** file on that site with the line AdMob gives you.
- [ ] Only then set `testMode: false` in `js/ads.js`. Until that, the app shows Google's test ads, which is what you want while testing.
      **Never tap your own real ads**; that can get the AdMob account banned. To test with real IDs, add your phone as a test device in AdMob.

### 4. Privacy policy (both stores require a public URL)
- [x] `privacy.html` is filled in (Boreas Lumen, Dec 16) and served by GitHub Pages.
- [ ] Put it online, e.g. GitHub Pages (needs a public repo or a paid plan), Netlify, or any web host.
- [ ] Put that URL in `CONFIG.privacyUrl` in `js/config.js` so it shows in Settings, and in both store listings.

### 5. Android release
- [ ] In Android Studio: Build > Generate Signed App Bundle > create an **upload key** (keystore). Back up the keystore file and
      both passwords somewhere safe; you need them for every update. Use **Play App Signing** (default).
- [ ] Before each upload raise `versionCode` (1, 2, 3…) and `versionName` ("1.0.1"…) in `android/app/build.gradle`.
- [ ] Play Console: create the app, upload the `.aab` to the closed testing track, invite 12+ testers.
- [ ] Fill in the forms: **App content** > Ads: "Yes, contains ads"; **Data safety**: see below; target audience 18+ (or 13+,
      but not children); **Content rating** questionnaire: answer yes to simulated gambling.
- [ ] Store listing: short and long description, icon 512×512 (`icons/icon-512.webp` converted to PNG, or `assets/icon.png`
      scaled), feature graphic 1024×500, at least 2 phone screenshots.

### 6. Before each release
- [ ] `npm test`, then `npm run sync`.
- [ ] Bump the version numbers (Android `versionCode`/`versionName`). Optionally bump `CACHE` in `sw.js` for the web version.
- [ ] Test on a real phone: first-launch consent form, watch an ad to the end (Crowns arrive), close one early (nothing),
      airplane mode (daily bonus still claimable), Android back button, kill and reopen the app (save is kept).
      Settings > "Tell me when the machine stops" asks for permission, and one notification comes when the offline hours are full.

## Store forms: what the app does with data

Use this for Google's **Data safety** form. Everything comes from the Google Mobile Ads SDK;
the game itself sends nothing anywhere.

| Data | Collected by | Purpose | Linked to identity |
|---|---|---|---|
| Device or advertising ID | Google Mobile Ads | Advertising, analytics, fraud prevention | No |
| Approximate location (from IP) | Google Mobile Ads | Advertising, fraud prevention | No |
| Product interaction (ad taps, views) | Google Mobile Ads | Advertising, analytics | No |
| Crash and performance data | Google Mobile Ads | Analytics | No |

- Google: data is encrypted in transit; users can't request deletion from us because we hold nothing (say so).
- No accounts, no purchases, game saves stay on the device.

Check Google's current guidance before you fill these in: AdMob Help > "Prepare for Google Play's Data safety section".

## Things I couldn't check from here

- The native builds themselves: there is no Android SDK in my environment. The Capacitor projects are generated by the
  official tools; the first Android Studio build is the real check.
- A real ad on a real phone. The ad code follows the plugin's documented flow and uses Google's test ad units.
