# Idle Slots

An idle game built around a slot machine. Pull the lever, buy reels and levels, and let the machine spin on its own. Then grow it through cards, chips, gold and gems.

Plain HTML, CSS and JavaScript. No build step: open `index.html` in a browser. Served over HTTPS it installs as a phone app (web app manifest + offline service worker).

**Android app.** Capacitor wraps the same files into a native Android app (`android/`) with real rewarded ads from AdMob. `npm install`, then `npm run android`. Setup, ad IDs and the store checklist: [docs/RELEASE.md](docs/RELEASE.md).

## How to play

- **Machine.** Every payline (row) pays for the symbols on it. Matching symbols make combos, from a Pair (×2) up to the Mega Jackpot (×7777). Buy reels and levels with coins. The first run starts on the lever; autospin turns on with the 3rd reel.
- **Milestones.** Every reel's power doubles at levels 10, 25 and 50, then every 50 levels.
- **Gilding.** At level 100 a reel can be gilded: ×2 power, a cap 100 levels higher, and points on the card meter.
- **Prestige upgrades.** Spin Speed and Lucky Reels are bought with chips and stay through cash-outs. The Mechanic, who buys levels and reels for you every second, is rung 2 of the chip ladder.
- **Cards.** A full card meter draws a card from your deck. Your hand forms a poker hand that multiplies income, and each suit gives its own bonus. When the deck runs out, bonuses stack and the next round starts. Jinx cards join later.
- **Deck building.** Your deck holds at least 52 cards and has no upper limit. Swap weak number cards for casino cards, add copies of a casino card (3 to start, more from Card Sleeves and Deck Box), or grow the deck as big as you like; every card above the minimum makes a draw 3% costlier. 73 casino cards unlock over the game, including mixed cards with a good and a bad side, and a helper card for 12 challenges that unlocks when you first play that challenge. Card Scissors lower the minimum by 4 per level.
- **Wheel.** Wheel spins build up over time, from card draws and from jackpots. Every pocket pays a prize. Tokens buy wheel upgrades.
- **Cash Out.** From 200 total levels, trade the run for chips. Chips grow faster than levels (40 × (levels/200)^1.4) and are multiplied by the run length (×1 at 15 minutes, up to ×2.3 at 30), so a longer run always pays at least as much per minute. Chips buy the chip ladder (each step 10× the last, each opens a system, kept through smelts) and the chip shop.
- **Challenges.** Runs with a handicap. Beat the goal for a permanent reward.
- **Smelter.** After 10,000 chips earned, melt everything into gold for the Vault and a forged gem.
- **Gems.** Cut gem shards into gems, merge three into a better one, and socket them into paylines.
- **Rewards.** Daily streak bonus, daily events and trophies with small permanent boosts.

- **Shop.** Crowns are the premium currency. They are free: optional rewarded ads give a random amount (AdMob in the apps, a placeholder in the browser) and the daily bonus gives some too. Crowns buy time warps, boosts, upgrades and machine skins. There are no purchases.

The **Next goal** card on the Machine tab always shows what to aim for, with a short progress line (for example the best reel's level and the next ×2). On other tabs it only shows up when there is something to do right now, like a cash-out or a card to pick. The first cash-out is offered after 5 minutes and 200 levels, so new players learn the prestige loop early; a gild is not required. Tabs appear as you unlock them.

**Look.** Everything is drawn in one ink-line style: currencies, tabs, toasts and the wheel use small SVG icons (`ink()` in `js/fx.js` swaps any emoji in text for them), and every casino card has its own print (`js/cardart.js`) in the same off-register style. Behind it, green means the card works when drawn, yellow while held, red is a mixed card.

Keys: Space = lever, B = buy all, G = gild all, 1–6 = tabs.

## Code

| File | What it holds |
|---|---|
| `js/config.js` | All game data and balance numbers |
| `js/nightchart.js` | After Hours, the secret layer after the win: the back of the star chart, its riddles, secret cards and lantern |
| `js/core.js` | Game rules and state (no DOM) |
| `js/fx.js` | SVG symbols, synthesized sound, coins and confetti |
| `js/cardart.js` | The print on every casino card (add one per new card in `SPECIALS`) |
| `js/ui.js` | Rendering, spin animation and input |
| `js/ads.js` | Rewarded ads: AdMob in the apps, placeholder in the browser |
| `js/native.js` | App glue: loads the game scripts, save backup, back button |
| `style.css` | Look and layout |

The save lives in `localStorage` under `idle-slots-save-v3`. Saves from the old Dutch version (v2) are not carried over.

Rule checks: `node tests/core.test.js` or `npm test` (needs Node, no packages).

## Late game
- **High Stakes.** After the 6th ladder rung, endless rungs: each gives all income ×2 and chips ×1.25 and costs 5× the last. Kept forever.
- **Symbol Mastery.** Opens after 3 smelts: spend gold to make one symbol worth +50% per rank (10 ranks each). Kept forever.
- **Smelting** needs 2.5× more chips each time, for more gold and better gems.
- 16 challenges (6 new from 4 to 10 smelts), 22 trophy lines and 35 casino cards.

## Settings and sound
- A Settings tab (under More): background music (3 original tracks generated live with Web Audio), music and effect volume, vibration, floating numbers, reduce motion, cash-out confirmation, number format, save export/import and reset.
- The daily bonus is claimed by watching one short ad. It does not use up the crown ads. If no ad can load, the bonus is free that day.

## Story
"The Lucky Gull": 18 short chapters (letters and scenes) about inheriting a shut-down pier arcade, unlocked by progress from the first spin to the late game. They pop up as letters and can be reread under More > Story. Characters and text are original (js/story.js).
