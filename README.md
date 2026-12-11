# Idle Slots

An idle game built around a slot machine. Pull the lever, buy reels and levels, and let the machine spin on its own. Then grow it through cards, chips, gold and gems.

Plain HTML, CSS and JavaScript. No build step: open `index.html` in a browser.

## How to play

- **Machine.** Every payline (row) pays for the symbols on it. Matching symbols make combos, from a Pair (×2) up to the Mega Jackpot (×7777). Buy reels and levels with coins, and buy Speed to turn on autospin.
- **Gilding.** A reel at its level cap can be gilded: ×2 power, a higher cap, and points on the card meter.
- **Cards.** A full card meter draws a card from your deck. Your hand forms a poker hand that multiplies income, and each suit gives its own bonus. When the deck runs out, bonuses stack and the next round starts. Casino cards and jinx cards join later.
- **Wheel.** Wheel spins build up over time and from jackpots. Every pocket pays a prize. Tokens buy wheel upgrades.
- **Cash Out.** From 250 total levels, trade the run for chips (1 per 5 levels). Chips buy the chip ladder (automation) and the chip shop.
- **Challenges.** Runs with a handicap. Beat the goal for a permanent reward.
- **Smelter.** After 4,000 chips, melt everything into gold for the Vault and a forged gem.
- **Gems.** Cut gem shards into gems, merge three into a better one, and socket them into paylines.
- **Rewards.** Daily streak bonus, daily events and trophies with small permanent boosts.

The **Next goal** card on the Machine tab always shows what to aim for. Tabs appear as you unlock them.

Keys: Space = lever, B = buy all, G = gild all, 1–9 = tabs.

## Code

| File | What it holds |
|---|---|
| `js/config.js` | All game data and balance numbers |
| `js/core.js` | Game rules and state (no DOM) |
| `js/fx.js` | SVG symbols, synthesized sound, coins and confetti |
| `js/ui.js` | Rendering, spin animation and input |
| `style.css` | Look and layout |

The save lives in `localStorage` under `idle-slots-save-v3`. Saves from the old Dutch version (v2) are not carried over.

Rule checks: `node tests/core.test.js` (needs Node, no packages).
