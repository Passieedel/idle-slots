# Releasing Idle Slots on iOS and Android

The game is a plain web app. [Capacitor](https://capacitorjs.com) wraps it in a native iOS and Android app, and the
[AdMob plugin](https://github.com/capacitor-community/admob) plays the rewarded ads. The web version keeps working as before
(with the placeholder ad).

## How it fits together

| Piece | Where |
|---|---|
| App name, app ID (`com.passieedel.idleslots`), splash colour | `capacitor.config.json` |
| Android Studio project | `android/` |
| Xcode project (iPhone only, portrait) | `ios/` |
| Ad setup: test mode and your rewarded ad unit IDs | top of `js/ads.js` (`AD_SETUP`) |
| AdMob **app** IDs | `android/app/src/main/res/values/strings.xml` (`admob_app_id`) and `ios/App/App/Info.plist` (`GADApplicationIdentifier`) |
| Native glue: save backup, Android back button, status bar | `js/native.js` |
| Privacy policy page | `privacy.html` (+ `CONFIG.privacyUrl` in `js/config.js`) |
| App icon and splash source images | `assets/icon.png`, `assets/splash.png` (from `icon.svg`) |

How ads behave:
- On start the app asks for ad consent where the law needs it (EEA, UK, Switzerland) using Google's consent form,
  then asks for iPhone tracking permission, then preloads one rewarded ad.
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
npm run ios          # sync + open Xcode (Mac only)
npm run assets       # rebuild app icons + splash after changing assets/icon.png or assets/splash.png
```

The web files are copied into `www/` (not committed) and from there into the native projects.

## Pascal's checklist

Things only you can do, in a sensible order. Rough costs as of December 2026.

### 1. Accounts
- [ ] **Google Play Console** developer account (one-time $25). New personal accounts must run a **closed test with
      at least 12 testers for 14 days** before you can publish to everyone. Start this early.
- [ ] **Apple Developer Program** ($99 per year). Needs an Apple ID with two-factor authentication.
- [ ] **AdMob** account (free) at admob.google.com. Add payment and tax info so you can get paid.
- [ ] A **Mac with Xcode** (latest) for iOS builds and uploads. Android works on Windows, Mac or Linux with Android Studio.

### 2. Decide the app ID (permanent)
- [ ] The app ID is `com.passieedel.idleslots`. Once uploaded to a store it can never change.
      To pick another one, change `appId` in `capacitor.config.json`, `applicationId` in `android/app/build.gradle`,
      and the bundle identifier in Xcode (or ask me to do it) **before** the first upload.

### 3. AdMob setup
- [ ] In AdMob, add **two apps**: Idle Slots (Android) and Idle Slots (iOS). You can add them before they are in the stores
      and link them to the store listing later.
- [ ] Copy each **app ID** (looks like `ca-app-pub-1234…~5678…`, with a `~`) into:
  - Android: `android/app/src/main/res/values/strings.xml` > `admob_app_id`
  - iOS: `ios/App/App/Info.plist` > `GADApplicationIdentifier`
- [ ] In each app, create one **Rewarded** ad unit. Copy each **ad unit ID** (with a `/`) into `AD_SETUP.rewarded` in `js/ads.js`.
      The reward amount you type in AdMob doesn't matter; the game rolls its own 5 to 40 Crowns.
- [ ] Privacy & messaging: create a **GDPR message** (European regulations) for both apps and publish it.
      Optional but recommended: an **IDFA explainer message** for iOS. Without a published GDPR message, no real ads load in Europe.
- [ ] Set **max ad content rating** to Teen (the code asks for Teen too) and block categories you don't want, e.g. real-money gambling.
- [ ] After the store listings exist: add your developer website and an **app-ads.txt** file on that site with the line AdMob gives you.
- [ ] Only then set `testMode: false` in `js/ads.js`. Until that, the app shows Google's test ads, which is what you want while testing.
      **Never tap your own real ads**; that can get the AdMob account banned. To test with real IDs, add your phone as a test device in AdMob.

### 4. Privacy policy (both stores require a public URL)
- [ ] Fill in the `[DATE]`, `[DEVELOPER NAME]` and `[CONTACT EMAIL]` placeholders in `privacy.html`.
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

### 6. iOS release (on a Mac)
- [ ] `npm install && npm run ios`. In Xcode select the App target > Signing & Capabilities > your Team. Xcode makes the certificates.
- [ ] Raise Version and Build in Xcode before each upload.
- [ ] Product > Archive > Distribute App > App Store Connect.
- [ ] App Store Connect: create the app (same bundle ID), fill in **App Privacy** (see below), **age rating** questionnaire
      (answer the simulated gambling question honestly; expect a high age rating), screenshots for 6.9" iPhone, privacy policy URL.
- [ ] Test it through **TestFlight** first, then submit for review.
- [ ] In App Review notes write: "No purchases and no real money. Rewarded ads are optional; Crowns are a free in-game currency."

### 7. Before each release
- [ ] `npm test`, then `npm run sync`.
- [ ] Bump the version numbers (Android `versionCode`/`versionName`, iOS Version/Build). Optionally bump `CACHE` in `sw.js` for the web version.
- [ ] Test on a real phone: first-launch consent form, watch an ad to the end (Crowns arrive), close one early (nothing),
      airplane mode (daily bonus still claimable), Android back button, kill and reopen the app (save is kept).

## Store forms: what the app does with data

Use this for Google's **Data safety** and Apple's **App Privacy** forms. Everything comes from the Google Mobile Ads SDK;
the game itself sends nothing anywhere.

| Data | Collected by | Purpose | Linked to identity |
|---|---|---|---|
| Device or advertising ID | Google Mobile Ads | Advertising, analytics, fraud prevention | No |
| Approximate location (from IP) | Google Mobile Ads | Advertising, fraud prevention | No |
| Product interaction (ad taps, views) | Google Mobile Ads | Advertising, analytics | No |
| Crash and performance data | Google Mobile Ads | Analytics | No |

- Apple: "Used to track you" = **yes** for the device ID (when the player allows tracking). That's why the app asks for tracking.
- Google: data is encrypted in transit; users can't request deletion from us because we hold nothing (say so).
- No accounts, no purchases, game saves stay on the device.

Check Google's current guidance before you fill these in: AdMob Help > "Prepare for Google Play's Data safety section" and
"Prepare for Apple's App Store data disclosure requirements".

## Things I couldn't check from here

- The native builds themselves: there is no Android SDK or Mac in my environment. The Capacitor projects are generated by the
  official tools; the first Android Studio / Xcode build is the real check.
- A real ad on a real phone. The ad code follows the plugin's documented flow and uses Google's test ad units.
