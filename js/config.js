'use strict';
// ===========================================================================
// Idle Slots — all game data and balance numbers live in this file.
// ===========================================================================
const CONFIG = {
  saveKey: 'idle-slots-save-v3',
  settingsKey: 'idle-slots-settings-v3',
  maxRows: 5,
  maxReels: 5,

  // Symbols from common to rare. The order also defines straights.
  // unlock = cash-outs (lifetime) before the symbol joins the reels; without it, it is there from the start.
  symbols: [
    { id: 'cherry',  name: 'Cherry',  value: 1,  weight: 30 },
    { id: 'lemon',   name: 'Lemon',   value: 2,  weight: 24 },
    { id: 'grapes',  name: 'Grapes',  value: 3,  weight: 18 },
    { id: 'bell',    name: 'Bell',    value: 5,  weight: 12 },
    { id: 'star',    name: 'Star',    value: 8,  weight: 8,  unlock: 1 },
    { id: 'diamond', name: 'Diamond', value: 15, weight: 5,  unlock: 5 },
    { id: 'seven',   name: 'Seven',   value: 30, weight: 3,  unlock: 12 },
  ],
  // Wild and Scatter also unlock after this many cash-outs.
  wildUnlock: 3,
  scatterUnlock: 8,
  // Special symbols roll independently of luck.
  wildChance: (l) => 0.01 + 0.005 * l,    // Wild counts as whatever makes the best combo
  scatterChance: (l) => 0.02 + 0.005 * l, // 3+ scatters in one spin (all lines) start free spins
  freeSpinsBase: 5,
  freeSpinsPerExtra: 3,
  freeSpinMult: (l) => 3 + 0.5 * l,
  freeSpinInterval: 520,
  freeSpinRetrigger: 10, // extra free spins one round can win at most, so a big machine never spins free forever
  freeSpinKeep: 300,     // most free spins an old save keeps on load
  freeSpinCardPts: 5,

  // Combos per payline: mult = payout multiplier
  combos: {
    none:     { name: '',                mult: 1 },
    pair:     { name: 'Pair',            mult: 2 },
    twopair:  { name: 'Two Pair',        mult: 4 },
    three:    { name: 'Three of a Kind', mult: 6 },
    straight4:{ name: 'Small Straight',  mult: 8 },
    straight5:{ name: 'Big Straight',    mult: 20 },
    full:     { name: 'Full House',      mult: 30 },
    four:     { name: 'Four of a Kind',  mult: 77 },
    jackpot:  { name: 'JACKPOT',         mult: 777 },
    mega:     { name: 'MEGA JACKPOT',    mult: 7777 },
  },

  // Reels. g = reel number across all paylines (0 = first reel). Reels are bought in order;
  // the first reel of a new payline costs extra.
  reelPrice: (g) => (g === 0 ? 0 : 10 * Math.pow(6, g) * (g % 5 === 0 ? 3 : 1)),
  reelValue: (g) => Math.pow(2.5, g),
  levelBase: (g) => 20 * Math.pow(7, g),
  levelGrowth: 1.16,
  // Gilding: a reel at its level cap can be gilded: ×2 power, card points, and the cap rises by 100.
  goldCap: (n) => 100 * (n + 1),
  goldMult: 2,
  goldCardPts: 10,
  // Milestones: every reel's power doubles at these levels, then every 50 levels after the last one
  milestones: [10, 25, 50],
  milestoneEvery: 50,
  milestoneMult: 2,
  milestoneCardPts: 1, // card meter points for each milestone reached (first card after a minute or two)
  // Autospin speed: level 0 = pull the lever yourself (start of the first run); each chip level is 20% faster (fastest at level 6)
  // Deck: at least deckMin cards you chose (number cards + casino cards; jinx cards don't count), no upper limit.
  // Take number cards out to make room, add casino cards (also copies of the same card), or let the deck grow as big as you like.
  deckMin: 52,
  deckCopies: 3, // copies of one casino card allowed before upgrades
  deckWeight: 0.03, // every card above the minimum makes a card draw 3% costlier (compounding)
  autospinAtReels: 3, // first run only: autospin turns on with the 3rd reel
  speedInterval: (l) => 650 * Math.pow(0.8, Math.max(0, l - 1)),
  minInterval: 200,
  luckDecay: 0.96, // luck = 1 + 2 × (1 − 0.96^points)

  // Cash out (prestige 1) for chips
  cashoutMinLevels: 200,
  // Chips come only from income, never from time: they grow with the number of digits of the coins this run earned
  // (spins, wheel, cards, offline). chips = chipScale × digits^chipPower: 1e8 coins ≈ 40 chips, 1e12 ≈ 250, 1e16 ≈ 900.
  // A cash-out opens at 200 levels once the run is worth at least 1 chip (Pascal, Dec 17: no beat-your-last-run rule).
  // Starting Bankroll (chip shop): coins at the start of each run. Small at first, then it scales up (Pascal, Dec 18: 1000 at
  // level 1 was far too big a jump). Level 1 = 100, then ×5, ×8, ×11, ×14 … per level until it meets the old 100 × 10^level
  // curve at level 9; from there on ×10 per level as before (keeps the late smelt loops at the same pace).
  // 100, 500, 4K, 44K, 616K, 10M, 210M, 4.8B, 100B, 1T …
  bankroll: (l) => { let c = 0; for (let k = 1; k <= l; k++) c = Math.min(100 * Math.pow(10, k), k === 1 ? 100 : c * (3 * k - 1)); return c; },
  chipScale: 0.0035,
  chipPower: 4.5,
  chipsFor: (earned) => CONFIG.chipScale * Math.pow(Math.log10(Math.max(1, earned)), CONFIG.chipPower),
  // Smelt (prestige 2) for gold and a forged gem
  smeltMinChips: 1e6, // Dec 18 (Pascal: 10K felt far too close): first smelt on day 1-2 for an active player, day 4-5 for a casual one (90-day sim)
  smeltGrowth: 10, // each smelt needs 10× the chips of the one before (5× until Dec 18)
  goldFor: (chips) => Math.floor(2.5 * Math.pow(chips / 500, 0.285)), // 10K chips = 5 gold, 1M = 21, 30M = 57

  // Cards
  cardNeed: (drawn) => 4 * Math.pow(1.05, drawn),
  albumBonus: 0.005,
  runLog: 10, // cash-outs kept in the run history
  dailyGrow: 0.1, // every daily bonus ever claimed makes the daily bonus 0.1× bigger (Pascal, Dec 18: replaces the +1% chips per bonus)
  roundBonus: 0.25,

  // Prize wheel
  wheelEvery: 60,
  wheelNudge: 10,                   // tab glows once this many spins wait (no cap on stored spins)
  wheelStartPer: { token: 2, crown: 3 }, // spins at the start of each run per Starter Spins / Spin Starter level
  wheelMultiPower: 0.85,
  multiSpin: { max: 0.5, keep: 0.92 }, // share of saved spins per turn = max × (1 − keep^level): 4%, 8%, 11% … never above 50%

  offlineBaseHours: 6,

  // Crowns: premium currency from optional rewarded ads (no purchases)
  adCrowns: [[5, 40], [8, 30], [12, 18], [20, 9], [40, 3]], // [amount, weight]
  adsPerDay: 10,
  adCooldown: 120, // seconds between ads
  // Ad Boost: an optional ad gives income ×2, card meter ×2 and +25% chips on cash-outs for an hour, stacking up to 4 hours.
  // Keeps running while the app is closed. (Dec 18: income ×2 alone made only ~5% difference in the 30-day sim.)
  adBoost: { mult: 2, meter: 2, chips: 1.25, secs: 3600, maxSecs: 4 * 3600, perDay: 8 },
  // Welcome back: an optional ad doubles what the machine earned while you were away
  offlineAd: { mult: 2, minSecs: 300, perDay: 5 },
  // Cash-out: an optional ad for +50% chips on that cash-out
  cashoutAd: { mult: 1.5, perDay: 6 },
  // Card choice: an optional ad for one extra draw while a card offer is open
  cardAd: { perDay: 8 },
  // Breaking the bank: an optional ad for one more Bank Note
  breakAd: { notes: 1, perDay: 2 },
  adThanks: 3, // crowns every ad pays on top of its own reward (the crown ads roll their own amount)
  // Public web address of privacy.html (the stores require one). Shown in Settings when set.
  privacyUrl: 'https://passieedel.github.io/idle-slots/privacy.html',
  // Both stay hidden until they are filled in (Settings)
  discordUrl: '',
  testers: [], // names for the Founding Testers list, only of people who said yes
};

// When the tabs and systems open (Dec 18: one at a time over the first hours, not all in the first minutes).
// Smelt counts for the late systems live with those systems (ROOST.open, MASTERY.open, PATHS[i].open, bankOpen).
const GATES = {
  achSpins: 150,       // Achievements tab after this many spins (or the first cash-out)
  shopCashouts: 1,     // Crown shop
  rewardsCashouts: 1,  // Daily bonus and events
  wheelCashouts: 2,    // Prize wheel
  gemsCashouts: 8,     // Gem forge before the first smelt, once you also have shards for a cut
  smelterRung: 3,      // Smelter tab after the Goldsmith rung ...
  smelterShare: 0.1,   // ... or 10% of the way to the first smelt
};

// Crown shop: convenience and looks. Nothing here is needed to progress.
// Three tabs in the Shop: Boosts (used once), Upgrades (kept forever) and Cosmetics (looks only).
// Crowns only come from optional ads (about 100 a day with every ad watched), so prices are set in "days of ads".
const CROWN_SHOP = [
  { id: 'warp1',  icon: '⏩', name: 'Time Warp 1h',  desc: 'Get 1 hour of autospin income now',      cost: 15, use: () => timeWarp(3600) },
  { id: 'warp4',  icon: '⏭️', name: 'Time Warp 4h',  desc: 'Get 4 hours of autospin income now',     cost: 45, use: () => timeWarp(4 * 3600) },
  { id: 'warp12', icon: '⏭️', name: 'Time Warp 12h', desc: 'Get 12 hours of autospin income now',    cost: 110, use: () => timeWarp(12 * 3600) },
  { id: 'turbo',  icon: '🔥', name: 'Turbo 30 min',  desc: 'Income ×2 for 30 minutes',                cost: 20, use: () => { const m = 30 + crownFuse(); state.turboUntil = Math.max(Date.now(), state.turboUntil) + m * 60e3; state.turboCrown = true; return `Turbo ×2 for ${m} minutes`; } },
  { id: 'free',   icon: '🎰', name: 'Free Spins',    desc: '15 free spins that pay ×5',               cost: 18, use: () => { state.freeSpins += 15; state.freeMult = Math.max(state.freeMult, 5); scheduleSpin(); return '15 free spins at ×5'; } },
  { id: 'wheel',  icon: '🎡', name: 'Spin Bundle',   desc: '+10 wheel spins (gone at your next cash-out)', cost: 12, use: () => { addSpins(10); return '+10 wheel spins'; }, ok: () => wheelOpen() },
  { id: 'draw',   icon: '🃏', name: 'Instant Draw',  desc: 'Draw a card right now',                    cost: 8,  use: () => { addMeterRaw(cardNeed() - state.meter + 1e-9); return 'Card drawn'; }, ok: () => state.album.length > 0 },
  { id: 'shards', icon: '💎', name: 'Shard Pouch',   desc: '3 gem shards for the Gem Forge',           cost: 25, use: () => { state.shards += 3; return '+3 gem shards'; }, ok: () => state.stats.smelts > 0 || state.gems.length > 0 },
];
// Kept forever. Each level costs more; small, steady perks rather than a must-have.
const CROWN_UPGRADES = [
  { id: 'night',   icon: '🌙', name: 'Night Owl',     desc: '+3 hours of offline time',                  cost: (l) => 50 * (l + 1), max: 4 },
  { id: 'adboost', icon: '📺', name: 'Fan Club',      desc: 'Ads give +25% crowns',                      cost: (l) => 80 * (l + 1), max: 4 },
  { id: 'charm',   icon: '✨', name: 'Lucky Charm',   desc: 'Income +10%',                               cost: (l) => 120 * (l + 1), max: 5 },
  { id: 'mat',     icon: '💰', name: 'Welcome Mat',   desc: 'Offline earnings +20%',                     cost: (l) => 60 * (l + 1), max: 5 },
  { id: 'warp',    icon: '⏩', name: 'Warp Drive',    desc: 'Time Warps pay +25%',                       cost: (l) => 70 * (l + 1), max: 4 },
  { id: 'fuse',    icon: '🔥', name: 'Long Fuse',     desc: 'Turbo from the shop lasts +15 minutes',     cost: (l) => 60 * (l + 1), max: 2 },
  { id: 'battery', icon: '⚡', name: 'Big Battery',   desc: 'Ad Boost stacks 1 hour higher',             cost: (l) => 100 * (l + 1), max: 2 },
  { id: 'reload',  icon: '📺', name: 'Quick Reload',  desc: 'Crown ads come 30 seconds sooner',          cost: (l) => 75 * (l + 1), max: 3 },
  { id: 'tray',    icon: '🎡', name: 'Spin Starter',  desc: 'Start every run with 3 more wheel spins',             cost: (l) => 60 * (l + 1), max: 3 },
  { id: 'sharp',   icon: '🃏', name: 'Card Sharp',    desc: 'Card meter fills 5% faster',                cost: (l) => 80 * (l + 1), max: 4 },
];
// Machine colours (the cabinet)
const SKINS = [
  { id: 'classic', name: 'Tomato Red',   cost: 0,   c1: '#c8402a', c2: '#8f2a1c', trim: '#e0a412' },
  { id: 'emerald', name: 'Card Table',   cost: 1000,  c1: '#2e6b4f', c2: '#1d4634', trim: '#e0a412' },
  { id: 'neon',    name: 'Plum Press',   cost: 1500, c1: '#6e3f7a', c2: '#4a2853', trim: '#e8873a' },
  { id: 'royal',   name: 'Ink Blue',     cost: 1500, c1: '#2a5f8a', c2: '#1b3f5e', trim: '#f0c419' },
  { id: 'harbour', name: 'Harbour Teal', cost: 1800, c1: '#2f6f73', c2: '#1f4b4e', trim: '#efe4cb' },
  { id: 'iron',    name: 'Cast Iron',    cost: 1800, c1: '#4a4640', c2: '#2f2c28', trim: '#c97a3a' },
  { id: 'midnight', name: 'Midnight',    cost: 2200, c1: '#26304f', c2: '#171d33', trim: '#e0a412' },
  { id: 'gold',    name: 'Newsprint',    cost: 3000, c1: '#cfc2a4', c2: '#a8997a', trim: '#211c16' },
  // Not for sale: earned by getting every achievement
  { id: 'gull',    name: 'Gilded Gull',  cost: 0, earned: true, c1: '#e0a412', c2: '#a8760a', trim: '#211c16' },
];
// Reel symbol sets: new art for the 7 symbols plus Wild and Scatter. Looks only, the rules stay the same.
// names follow CONFIG.symbols (lowest to highest value). Art lives in fx.js (REEL_ART), ids s-<set>-<slot>.
const SYMBOL_SETS = [
  { id: 'fruit',   name: 'Fruit Stand', cost: 0,   desc: 'The classic print',                names: ['Cherry', 'Lemon', 'Grapes', 'Bell', 'Star', 'Diamond', 'Seven'] },
  { id: 'dice',    name: 'Dice Den',    cost: 2000, desc: 'Six faces and a lucky pair',        names: ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Lucky Pair'] },
  { id: 'pier',    name: 'The Pier',    cost: 2500, desc: 'Shells, buoys and the Lucky Gull',  names: ['Shell', 'Starfish', 'Fish', 'Buoy', 'Anchor', 'Pearl', 'Lucky Gull'] },
  { id: 'cards',   name: 'Card Room',   cost: 2500, desc: 'Four suits and the court',          names: ['Club', 'Diamond', 'Heart', 'Spade', 'Jack', 'Queen', 'King'] },
  { id: 'foundry', name: 'Foundry',     cost: 3000, desc: 'Nuts, bolts and a gold bar',        names: ['Nut', 'Bolt', 'Gear', 'Wrench', 'Hammer', 'Anvil', 'Gold Bar'] },
];
// Theme packs: a machine colour and a matching symbol set together, for less than the two apart.
// The price only counts the parts you don't own yet.
const THEME_PACKS = [
  { id: 'dicepack',    name: 'Dice Den Pack',  desc: 'Midnight cabinet with Dice Den reels',  skin: 'midnight', set: 'dice' },
  { id: 'pierpack',    name: 'Pier Pack',      desc: 'Harbour Teal cabinet with Pier reels',  skin: 'harbour',  set: 'pier' },
  { id: 'cardpack',    name: 'Card Room Pack', desc: 'Card Table cabinet with Card Room reels', skin: 'emerald', set: 'cards' },
  { id: 'foundrypack', name: 'Foundry Pack',   desc: 'Cast Iron cabinet with Foundry reels',  skin: 'iron',     set: 'foundry' },
];
const PACK_DISCOUNT = 0.7;

// Challenges (and a few casino cards) modify a few costs
for (const key of ['reelPrice', 'levelBase']) {
  const base = CONFIG[key];
  CONFIG[key] = (...a) => base(...a) * (inC('tight') ? 10 : 1) * (key === 'levelBase' && hasC('tight') ? 0.8 : 1)
    * (inHand('coupon') ? 0.25 : 1) * (key === 'levelBase' && inHand('oil') ? 2 : 1); // casino cards Coupon Book and Machine Oil
}

// Chip ladder: one-time unlocks bought in order, each 10× the last. Kept forever, also through smelts.
const LADDER = [
  { id: 'choice2',  name: 'Card Choice',     desc: 'Pick from 2 cards on every draw',                         cost: 25 },
  { id: 'autobuy',  name: 'Mechanic',        desc: 'Hires the Mechanic for every run: each second he buys the cheapest levels and reels for you', cost: 250 },
  { id: 'autogild', name: 'Goldsmith',       desc: 'Reels that hit their cap are gilded automatically',       cost: 2500 },
  { id: 'choice3',  name: 'Wide Choice',     desc: 'Pick from 3 cards on every draw',                         cost: 25000 },
  { id: 'framer',   name: 'Framer',          desc: '+1 frame on every cash-out where you went through the deck', cost: 250000 },
  { id: 'autopick', name: 'Card Reader',     desc: 'Instantly picks the best card from every offer',          cost: 2.5e6 },
];

// High Stakes: endless rungs after the ladder. Each one: all income ×2 and chips ×1.25, each 5× the last. Kept forever.
const STAKES = { cost: (k) => 1e7 * Math.pow(5, k), income: 2, chips: 1.25 };
// Symbol Mastery (opens after 3 smelts): spend gold to make one symbol worth more. Kept forever.
const MASTERY = { open: 3, max: 10, per: 0.5, cost: (i, l) => Math.ceil((2 + i) * Math.pow(1.7, l)) };

// Reel Tuning (Prestige > Cash Out): bought with chips, kept forever, also through smelts.
// Every level moves `shift` of each symbol's weight one step up to the next symbol, so rarer symbols land more often.
const TUNE = { max: 15, shift: 0.03, cost: (l) => Math.ceil(40 * Math.pow(3, l)) };

// Chip shop: kept through cash-outs, reset when you smelt
const CHIP_SHOP = [
  { id: 'speed',    name: 'Spin Speed',      desc: 'Autospin runs 20% faster per level',                cost: (l) => 12 * Math.pow(2.6, l), max: 6 },
  { id: 'luck',     name: 'Lucky Reels',     desc: '+1 luck per level: rare symbols land more often',   cost: (l) => 12 * Math.pow(2.4, l) },
  { id: 'house',    name: 'House Edge',      desc: 'All income ×2 per level',                           cost: (l) => 25 * Math.pow(3.2, l) },
  { id: 'bankroll', name: 'Starting Bankroll', desc: 'Start each run with extra coins: 100 at level 1, each level adds more', cost: (l) => 25 * Math.pow(3.5, l) },
  { id: 'respin',   name: 'Free Respin',     desc: 'Chance of a free extra spin (1 − 0.97^level)',      cost: (l) => 30 * Math.pow(3, l) },
  { id: 'shuffler', name: 'Card Shuffler',   desc: 'Card meter fills ×1.25 faster per level',           cost: (l) => 40 * Math.pow(3.5, l) },
  { id: 'table',    name: 'Wheel Regular',   desc: 'Wheel spins arrive 10% faster per level',           cost: (l) => 40 * Math.pow(3.5, l) },
  { id: 'night',    name: 'Night Shift',     desc: '+2 hours of offline time per level',                cost: (l) => 30 * Math.pow(3, l) },
  { id: 'press',    name: 'Chip Press',      desc: 'Chips from cash-outs ×1.4 per level',               cost: (l) => 100 * Math.pow(4.5, l) },
  { id: 'wild',     name: 'Wild Deck',       desc: 'Wild chance +0.5% per reel per level',              cost: (l) => 40 * Math.pow(3.5, l), max: 6, needSym: 'wild' },
  { id: 'scatter',  name: 'Lucky Tickets',   desc: 'Scatter chance +0.5% per reel per level',           cost: (l) => 40 * Math.pow(3.5, l), max: 6, needSym: 'scatter' },
  { id: 'bonus',    name: 'Bonus Round',     desc: 'Free spins pay +0.5× extra per level',              cost: (l) => 50 * Math.pow(3.5, l) },
  { id: 'interest', name: 'Savings Account', desc: 'Interest on coins: +2%/hour per level (less as savings grow)', cost: (l) => 60 * Math.pow(4, l), max: 5 },
  { id: 'sleeves',  name: 'Card Sleeves',    desc: '+1 copy allowed of every casino card per level',           cost: (l) => 150 * Math.pow(6, l), max: 3 },
  { id: 'charm',    name: 'Lucky Charm',     desc: '1 fewer jinx card per round through the deck',      cost: (l) => 100 * Math.pow(8, l), max: 2 },
  // Opened by hard challenges (see CHALLENGES perk)
  { id: 'hot',      name: 'Hot Streak',      desc: 'Card meter fills ×1.5 faster per level',            cost: (l) => 600 * Math.pow(6, l), max: 5, perk: 'cold' },
  { id: 'vip',      name: 'VIP Table',       desc: 'All income ×2 per level',                           cost: (l) => 400 * Math.pow(6, l), max: 5, perk: 'grind' },
  { id: 'cut',      name: "Croupier's Cut",  desc: 'Chips from cash-outs ×1.25 per level',              cost: (l) => 1500 * Math.pow(8, l), max: 5, perk: 'blind' },
];

// Vault: bought with gold, kept forever
const VAULT_SHOP = [
  { id: 'golden',   name: 'Golden Reels',    desc: 'All income ×3 per level',                           cost: (l) => 1 * Math.pow(2, l) },
  { id: 'magnet',   name: 'Chip Magnet',     desc: 'Chips from cash-outs ×1.5 per level',               cost: (l) => 2 * Math.pow(2, l) },
  { id: 'payline',  name: 'Extra Payline',   desc: '+1 payline on your machine per level',              cost: (l) => 5 * Math.pow(4, l), max: 2 },
  { id: 'headstart',name: 'Head Start',      desc: 'Start every run with an extra reel on payline 1',   cost: (l) => 3 * Math.pow(3, l), max: 4 },
  { id: 'album',    name: 'Golden Album',    desc: 'Album bonus +0.5% extra per card per level',        cost: (l) => 2 * Math.pow(2.5, l) },
  { id: 'dealer',   name: 'Smooth Dealer',   desc: 'Card draws cost 15% fewer points per level',        cost: (l) => 2 * Math.pow(2, l), max: 5 },
  { id: 'deckbox',  name: 'Deck Box',        desc: '+1 copy allowed of every casino card per level',           cost: (l) => 3 * Math.pow(3, l), max: 4 },
  { id: 'scissors', name: 'Card Scissors',   desc: 'Your deck may hold 4 fewer cards per level (minimum 52)',   cost: (l) => 2 * Math.pow(2, l), max: 6 },
  { id: 'memory',   name: 'Ladder Discount', desc: 'Chip ladder rungs cost 25% less per level',          cost: (l) => 4 * Math.pow(3, l), max: 3 },
  { id: 'royal',    name: 'Royal Croupier',  desc: 'All wheel prizes ×2 per level',                     cost: (l) => 1 * Math.pow(2, l) },
  { id: 'chest',    name: 'Bigger Chest',    desc: '+6 gem chest slots per level',                      cost: (l) => 2 * Math.pow(2, l), max: 5 },
];

// Gems: socket one per payline
const GEM_TYPES = {
  ruby:     { icon: 'ruby',     name: 'Ruby',     color: '#d9412b', desc: (l) => `line payout ×${1 + l}` },
  sapphire: { icon: 'sapphire', name: 'Sapphire', color: '#2a6f9e', desc: (l) => `+${3 * l} luck on this line` },
  emerald:  { icon: 'emerald',  name: 'Emerald',  color: '#2e7d4f', desc: (l) => `card points from this line ×${(1 + 0.5 * l).toFixed(1)}` },
};
const FORGE = {
  cutCost: 2,
  mergeCount: 3,
  chestBase: 12,
  breakRefund: 1,
  tiers: [
    { name: 'Rough',     lvl: 1,  power: 1,   color: '#8a8270' },
    { name: 'Cut',       lvl: 3,  power: 2.5, color: '#2a6f9e' },
    { name: 'Brilliant', lvl: 7,  power: 6,   color: '#7a4fa0' },
    { name: 'Royal',     lvl: 15, power: 15,  color: '#c98a0a' },
    { name: 'Legendary', lvl: 30, power: 40,  color: '#c8402a' },
  ],
};
const TRAITS = {
  coin:  { name: 'Coin Shower',  base: 0.10, desc: (v) => `income +${pct(v)}` },
  card:  { name: 'Card Shark',   base: 0.10, desc: (v) => `card points +${pct(v)}` },
  wheel: { name: 'Wheel Favor',  base: 0.10, desc: (v) => `wheel prizes +${pct(v)}` },
  chip:  { name: 'High Roller',  base: 0.05, desc: (v) => `chips on cash-out +${pct(v)}` },
  tempo: { name: 'Quick Hands',  base: 0.02, desc: (v) => `spins ${pct(v)} faster` },
};

// Challenges: a run with a handicap. Score = decks played through in that run (a part-finished deck counts as a fraction),
// so a bigger deck is a harder challenge. The goal comes from the challenge's level (Pascal, Dec 18: draws made them far too easy).
// unlock: every key must be reached; keys are listed in CH_UNLOCK (core.js): lifetime stats, ach, daily, beaten, ladder.
const CHALLENGES = [
  { id: 'bare',    name: 'Bare Cabinet',       rule: 'Combos pay nothing extra',                          unlock: { cashouts: 3 }, level: 'easy', reward: 'All combo multipliers ×1.5 forever' },
  { id: 'closed',  name: 'Closed Wheel',       rule: 'The prize wheel is locked',                         unlock: { wheelSpins: 100 }, level: 'easy', reward: 'All wheel prizes ×2 forever' },
  { id: 'bandit',  name: 'One-Armed Bandit',   rule: 'You only get one payline',                          unlock: { gilds: 5 }, level: 'medium', reward: 'Payline 1 earns ×10 forever' },
  { id: 'sleeve',  name: 'Nothing Up the Sleeve', rule: 'Cards do nothing: no suit bonuses, no poker hand', unlock: { draws: 150 }, level: 'medium', reward: 'Every run starts with 5 random cards, and the Sweeper burns jinx cards for you' },
  { id: 'tight',   name: 'Tight Bankroll',     rule: 'Everything on the machine costs ×10',               unlock: { ach: 60 }, level: 'medium', reward: 'Levels cost 20% less forever, and the Night Manager can cash out for you' },
  { id: 'lever',   name: 'Hands On',           rule: 'No autospin: pull the lever yourself',              unlock: { jackpots: 15 }, level: 'medium', reward: 'Lever pulls earn ×3 forever' },
  { id: 'house',   name: 'The House Wins',     rule: 'All income ×0.01',                                  unlock: { smelts: 1 }, level: 'hard', reward: 'Every cash-out gives 1 gem shard' },
  { id: 'jinx',    name: 'Bad Luck Night',     rule: 'Rare symbols land far less often',                  unlock: { freeRounds: 150 }, level: 'medium', reward: '+10 luck on all paylines' },
  { id: 'snail',   name: "Snail's Pace",       rule: 'The machine spins 4× slower',                       unlock: { spins: 15000 }, level: 'medium', reward: 'The machine spins 15% faster forever' },
  { id: 'nogems',  name: 'No Jewelry',         rule: 'Your gems do nothing',                              unlock: { smelts: 3, ach: 100 }, level: 'hard', reward: 'All gem effects ×1.5 forever' },
  // Late-game challenges
  { id: 'fog',     name: 'Foggy Glass',        rule: 'The card meter fills 3× slower',                    unlock: { smelts: 4 }, level: 'hard', reward: 'Card meter +25% forever, and the Furnace Hand can smelt for you' },
  { id: 'flat',    name: 'Flat Reels',         rule: 'Level milestones do nothing',                       unlock: { gilds: 1000 }, level: 'expert', reward: 'Milestones give ×2.5 instead of ×2' },
  { id: 'straight',name: 'Straight Game',      rule: 'No wilds and no scatters',                          unlock: { jackpots: 700 }, level: 'expert', reward: 'Wild and scatter chance +0.5% per reel forever' },
  { id: 'nogild',  name: 'No Gold Leaf',       rule: 'You cannot gild reels',                             unlock: { smelts: 7 }, level: 'brutal', reward: 'Gilding gives ×2.5 instead of ×2' },
  { id: 'heavy',   name: 'Heavy Reels',        rule: 'Level prices climb much faster',                    unlock: { spins: 115000 }, level: 'expert', reward: 'Level prices climb slower forever' },
  { id: 'rush',    name: 'Rush Hour',          rule: 'Income ×3, but the card meter fills 4× slower',     unlock: { smelts: 10 }, level: 'hard', reward: 'All income ×1.5 forever' },
  // Hard challenges: two or three handicaps at once. Beating one opens a new chip upgrade, kept forever (also through smelts).
  { id: 'cold',    name: 'Cold Table',         rule: 'The wheel is locked and the card meter fills 3× slower', rules: ['closed', 'fog'], hard: true, unlock: { smelts: 2, beaten: 3 }, level: 'hard', reward: 'Opens the chip upgrade Hot Streak', perk: 'hot' },
  { id: 'grind',   name: 'The Grind',          rule: 'Everything costs ×10 and the machine spins 4× slower', rules: ['tight', 'snail'], hard: true, unlock: { smelts: 3, beaten: 5 }, level: 'brutal', reward: 'Opens the chip upgrade VIP Table', perk: 'vip' },
  { id: 'blind',   name: 'Blind Dealer',       rule: 'One payline, combos pay nothing extra, cards do nothing', rules: ['bandit', 'bare', 'sleeve'], hard: true, unlock: { smelts: 5, beaten: 8 }, level: 'brutal', reward: "Opens the chip upgrade Croupier's Cut", perk: 'cut' },
];
// Decks to play through per challenge level
const CH_LEVELS = {
  easy:   { name: 'Easy',   decks: 2 },
  medium: { name: 'Medium', decks: 3 },
  hard:   { name: 'Hard',   decks: 5 },
  expert: { name: 'Expert', decks: 8 },
  brutal: { name: 'Brutal', decks: 12 },
};
CHALLENGES.forEach((t) => { t.goal = CH_LEVELS[t.level].decks; });
// Challenge bonus (chips on cash-out). The bonuses of all challenges MULTIPLY (Pascal, Dec 18).
// One challenge: 1 + score × min(cap, best ÷ goal) + daily × Daily Challenges won on it. At the goal ×1.12, at 2× the goal ×1.24.
const CH_BONUS = { score: 0.12, cap: 2, daily: 0.02, dailyGoal: 1.25 };

// Harlan's Wager: a run with one to three handicaps the player picks from the opened challenges (not the hard ones).
// Play through the decks before you cash out and that cash-out pays extra chips. Bigger handicaps pay more, and so do more at once.
const WAGER = {
  beaten: 3,  // opens after this many beaten challenges
  max: 3, decks: 2,
  pay: { easy: 0.15, medium: 0.3, hard: 0.5, expert: 0.8, brutal: 1.2 }, // extra chips per handicap, by challenge level
  combo: [1, 1.15, 1.35], // on the sum, for 1, 2 or 3 handicaps
};

// After the win: a new pier. The machine and everything the resets touch start over, and one rule of the player's choice
// stays forever, on every pier after it too. Each rule can be picked once.
const PIER_RULES = [
  { id: 'tide',    name: 'High Tide',      desc: 'All income ×10' },
  { id: 'books',   name: 'Open Books',     desc: 'Chips from cash-outs ×3' },
  { id: 'furnace', name: 'Warm Furnace',   desc: 'A smelt keeps your whole chip shop' },
  { id: 'dealer',  name: 'Honest Dealer',  desc: 'Card meter ×2, and no jinx cards ever' },
  { id: 'nights',  name: 'Long Nights',    desc: 'Offline hours ×2 and offline earnings ×2' },
  { id: 'bank',    name: 'Friendly Clerk', desc: '+2 Bank Notes at every break' },
];

// Trophies: milestones in tiers; every tier gives a small permanent boost
const TROPHY_BOOSTS = {
  income: (v) => `income +${Math.round(v * 100)}%`,
  chips:  (v) => `chips +${Math.round(v * 100)}%`,
  card:   (v) => `card points +${Math.round(v * 100)}%`,
  wheel:  (v) => `wheel prizes +${Math.round(v * 100)}%`,
  luck:   (v) => `+${v} luck`,
  free:   (v) => `free spins +${v}× payout`,
};
const TROPHIES = [
  { id: 'spins',    name: 'Spinner',      what: 'spins',                 val: () => state.stats.spins,            tiers: [100, 1e3, 1e4, 1e5, 1e6], boost: 'income', per: 0.02 },
  { id: 'money',    name: 'Millionaire',  what: 'coins at once',         val: () => state.stats.bestMoney || 0,   tiers: [1e6, 1e12, 1e18, 1e24, 1e30], boost: 'income', per: 0.02 },
  { id: 'levels',   name: 'Climber',      what: 'levels in one run',     val: () => state.stats.bestLevels || 0,  tiers: [100, 250, 500, 1000, 2500], boost: 'income', per: 0.03 },
  { id: 'jackpot',  name: 'Lucky Duck',   what: 'jackpots',              val: () => state.stats.jackpots,         tiers: [1, 10, 50, 250, 1000], boost: 'luck', per: 1 },
  { id: 'album',    name: 'Collector',    what: 'cards in your album',   val: () => state.album.length,           tiers: [13, 26, 39, 52], boost: 'card', per: 0.05 },
  { id: 'wheel',    name: 'Regular',      what: 'wheel spins',           val: () => state.stats.wheelSpins || 0,  tiers: [10, 100, 1000, 1e4], boost: 'wheel', per: 0.05 },
  { id: 'free',     name: 'Bonus Hunter', what: 'free-spin rounds',      val: () => state.stats.freeRounds || 0,  tiers: [1, 10, 100, 500], boost: 'free', per: 0.25 },
  { id: 'cashout',  name: 'Cashier',      what: 'cash-outs',             val: () => state.stats.cashouts,         tiers: [1, 5, 25, 100, 500], boost: 'chips', per: 0.03 },
  { id: 'smelt',    name: 'Smelter',      what: 'smelts',                val: () => state.stats.smelts,           tiers: [1, 3, 10, 25], boost: 'chips', per: 0.05 },
  { id: 'smith',    name: 'Master Smith', what: 'best gem tier (1 = Cut … 4 = Legendary)', val: () => bestGemTier(), tiers: [1, 2, 3, 4], boost: 'income', per: 0.03 },
  { id: 'contender',name: 'Contender',    what: 'challenges beaten',     val: () => Object.values(state.challenges).filter((t) => t.done).length, tiers: [1, 3, 6, 10, 16], boost: 'chips', per: 0.04 },
  { id: 'goldsmith',name: 'Goldsmith',    what: 'reels gilded',          val: () => state.stats.gilds,            tiers: [10, 50, 250, 1000, 5000], boost: 'income', per: 0.02 },
  { id: 'wide',     name: 'Wide Machine', what: 'reels on one machine',  val: () => state.stats.bestReels || 0,   tiers: [5, 10, 15, 20, 25], boost: 'income', per: 0.02 },
  { id: 'dealer',   name: 'Dealer',       what: 'cards drawn',           val: () => state.stats.draws || 0,       tiers: [25, 250, 2500, 25000], boost: 'card', per: 0.03 },
  { id: 'decks',    name: 'Deck Master',  what: 'rounds through the deck', val: () => state.stats.rounds || 0,    tiers: [1, 5, 25, 100], boost: 'card', per: 0.05 },
  { id: 'shark',    name: 'Card Shark',   what: 'casino cards unlocked', val: () => SPECIALS.filter(specUnlocked).length, tiers: [5, 10, 20, 35], boost: 'card', per: 0.05 },
  { id: 'exorcist', name: 'Exorcist',     what: 'jinx cards burned',     val: () => state.stats.jinxBurned || 0,  tiers: [1, 10, 50], boost: 'luck', per: 1 },
  { id: 'faithful', name: 'Faithful',     what: 'days in a row',         val: () => state.stats.bestStreak || 0,  tiers: [3, 7, 14, 30], boost: 'wheel', per: 0.05 },
  { id: 'marathon', name: 'Marathon',     what: 'minutes in one run',    val: () => state.stats.bestRunMin || 0,  tiers: [30, 60, 180, 600], boost: 'chips', per: 0.03 },
  { id: 'bigcash',  name: 'High Roller',  what: 'chips in one cash-out', val: () => state.stats.bestChips || 0,    tiers: [100, 1e3, 1e4, 1e5, 1e6], boost: 'chips', per: 0.03 },
  { id: 'climber',  name: 'Ladder Climber', what: 'ladder rungs and stakes', val: () => state.ladder + (state.stakes || 0), tiers: [1, 3, 6, 10, 20], boost: 'chips', per: 0.04 },
  { id: 'grand',    name: 'Grandmaster',  what: 'mastery ranks',         val: () => masteryTotal(),               tiers: [5, 20, 50, 70], boost: 'income', per: 0.05 },
];


// Helpers you earn by beating a challenge. They keep working through cash-outs and smelts.
const AUTOS = {
  burn: { ch: 'sleeve', name: 'Sweeper',       desc: 'Burns jinx cards from your hand as soon as you have the tokens' },
  cash: { ch: 'tight',  name: 'Night Manager', desc: 'Cashes out for you by your own rule (never during a challenge)' },
  smelt: { ch: 'fog',   name: 'Furnace Hand',  desc: 'Smelts as soon as you have the chips and takes the same Foundry Paths again (never during a challenge)' },
};
const AUTO_CASH_MODES = [
  { id: 'off',  name: 'Off' },
  { id: 'time', name: 'After a set number of minutes' },
  { id: 'chips', name: 'Once the run is worth a set number of chips' },
  { id: 'peak', name: 'When chips per minute starts to drop' },
];

// Gull Roost (opens after 2 smelts): gulls breed by themselves up to the roost's size, also while you are away.
// More gulls = more income. The flock flies off at a smelt; roost upgrades (gem shards) stay.
const ROOST = { open: 2, double: 120, cap: 1e3, per: 0.1 };
const ROOST_SHOP = [
  { id: 'breed', name: 'Nesting Boxes', desc: 'Gulls breed ×1.5 faster per level',            cost: (l) => 10 * Math.pow(2.2, l), max: 10 },
  { id: 'nest',  name: 'Bigger Roost',  desc: 'Room for ×10 more gulls per level',            cost: (l) => 15 * Math.pow(2.5, l), max: 12 },
  { id: 'song',  name: 'Gull Song',     desc: 'Each ×10 gulls gives +5% more income per level', cost: (l) => 25 * Math.pow(3, l), max: 8 },
];

// Foundry Paths: after each smelt you pick one of three on every open tier. The picks hold until the next smelt,
// then you choose again. Effects: income/chips/meter are multipliers, luck adds, speed makes spins faster.
const PATHS = [
  { open: 1, opts: [
    { id: 'p1a', name: 'Counting House', desc: 'All income ×2',             fx: { income: 2 } },
    { id: 'p1b', name: 'Card Table',     desc: 'Card meter fills ×2 faster', fx: { meter: 2 } },
    { id: 'p1c', name: 'Horseshoe',      desc: '+12 luck on every payline', fx: { luck: 12 } } ] },
  { open: 3, opts: [
    { id: 'p2a', name: 'Chip Mould',     desc: 'Chips on cash-out ×1.3',    fx: { chips: 1.3 } },
    { id: 'p2b', name: 'Greased Spindle', desc: 'The machine spins 30% faster', fx: { speed: 0.7 } },
    { id: 'p2c', name: 'Night Ledger',   desc: 'All income ×1.75 and card meter ×1.5', fx: { income: 1.75, meter: 1.5 } } ] },
  { open: 5, opts: [
    { id: 'p3a', name: 'Quick Hands',    desc: 'Chips ×1.6 on cash-outs within 5 minutes', fx: { quick: 1.6 } },
    { id: 'p3b', name: 'Slow Burn',      desc: 'Income +10% for every minute of the run, up to ×6', fx: { slow: 0.1 } },
    { id: 'p3c', name: 'Even Keel',      desc: 'All income ×2.5',           fx: { income: 2.5 } } ] },
  { open: 8, opts: [
    { id: 'p4a', name: 'Mint',           desc: 'Chips on cash-out ×1.5',    fx: { chips: 1.5 } },
    { id: 'p4b', name: 'Engine Room',    desc: 'All income ×4',             fx: { income: 4 } },
    { id: 'p4c', name: 'Dealer\'s Choice', desc: 'Card meter fills ×3 faster', fx: { meter: 3 } } ] },
];

// Breaking the bank: the 4th reset, above smelting. Opens once one run has earned the bank's line in coins.
// Resets what a smelt resets plus gold, the vault and High Stakes; pays Bank Notes for the Bank Tree (kept forever).
// Every break raises the line by BANK.growth, so the tree costs more and more play the further you get.
// Each branch's first star is strong (like the old shop's first level), so the first breaks pay off.
// Dec 18 balance (90-day sim): 3 notes per break, +1 per 3 digits past the line (at most +3, or huge overshoots pay too much).
// No wait after a break (Pascal: no time gates), so more play means a faster win. The line climbs ×100 per break:
// sim with ×100 = active (2 h/day) wins ~day 17, casual (25 min/day) ~day 145. Steeper (×300+) and casual players stall.
const BANK = { open: 4, need: 1e36, digits: 3, maxExtra: 3, growth: 100, base: 3, top: 1e300 }; // +1 note per 3 extra digits past the line, at most +3

// The Bank Tree: a star chart of 200 nodes in 4 branches, bought with Bank Notes. A node opens once a node next
// to it is bought; each branch starts next to the centre. The centre node opens when all 200 are bought: buying it wins the game.
// fx keys: income/chips/gold (×), cost (× level prices), smelt (× smelt price), meter (× card meter), luck (+ luck points),
// speed (× time between spins), wheel (× time per wheel spin), notes (+ notes per break), need (× the bank's line),
// startGold (+ gold after a break), shards (+ gem shards per smelt), keepVault / keepStakes (flags)
const TREE_BRANCHES = [
  { id: 'v', name: 'The Vault', color: '#e0a412', angle: 225, blurb: 'income and cheaper levels',
    first: ['Open Account', { income: 10 }],
    small: [{ name: 'Interest', fx: { income: 2 } }, { name: 'Discount', fx: { cost: 0.85 } }],
    notables: [
      ['Big Money', { income: 10 }], ['Compound Interest', { income: 5 }], ['Bulk Buyer', { cost: 0.5 }], ['Old Money', { income: 10 }],
      ['Marble Lobby', { income: 5 }], ['Bargain Bin', { cost: 0.5 }], ['Gilt Ledger', { income: 10 }], ['Private Banking', { income: 20 }],
      ['Wholesale', { cost: 0.25 }], ['Fat Wallet', { income: 25 }], ['Vault Guard', { income: 50 }]],
    keystone: ['The Vault Door', { income: 1000 }] },
  { id: 'p', name: 'The Press', color: '#c8402a', angle: 315, blurb: 'chips on every cash-out',
    first: ['First Print', { chips: 3 }],
    small: [{ name: 'Fresh Ink', fx: { chips: 1.4 } }],
    notables: [
      ['Note Press', { chips: 3 }], ['Night Shift', { chips: 2 }], ['Fresh Plates', { chips: 3 }], ['Watermark', { chips: 4 }],
      ['Serial Numbers', { chips: 2 }], ['Golden Ink', { chips: 3 }], ['Steel Plates', { chips: 5 }], ['Counting House', { chips: 3 }],
      ['Paper Mill', { chips: 4 }], ['Royal Warrant', { chips: 5 }], ['Printing Frenzy', { chips: 10 }]],
    keystone: ['The Mint', { chips: 50, keepStakes: 1 }] },
  { id: 'f', name: 'The Furnace', color: '#e0702a', angle: 45, blurb: 'cheaper smelts, more gold',
    first: ['Pilot Light', { smelt: 0.5 }],
    small: [{ name: 'Fuel', fx: { smelt: 0.8 } }, { name: 'Gilding', fx: { gold: 1.3 } }],
    notables: [
      ['Hot Furnace', { smelt: 0.5 }], ['Gold Rush', { gold: 2 }], ['Nest Egg', { startGold: 50 }], ['Bellows', { smelt: 0.5 }],
      ['Shard Sieve', { shards: 5 }], ['Assay Office', { gold: 2 }], ['White Heat', { smelt: 0.5 }], ['Gold Leaf', { gold: 2 }],
      ['Nugget Jar', { startGold: 250 }], ['Forge Master', { shards: 10 }], ['Crucible', { smelt: 0.25 }]],
    keystone: ['Safe Deposit', { keepVault: 1 }] },
  { id: 'l', name: "The Gull's Luck", color: '#5fa8b8', angle: 135, blurb: 'cards, luck, speed and the bank itself',
    first: ['Spare Change', { notes: 1 }],
    small: [{ name: 'Card Sense', fx: { meter: 1.2 } }, { name: 'Good Omen', fx: { luck: 3 } }, { name: 'Light Touch', fx: { speed: 0.96 } }, { name: 'Wheel Grease', fx: { wheel: 0.9 } }],
    notables: [
      ['Card Sharp', { meter: 2 }], ['Forged Notes', { notes: 1 }], ['Four-Leaf', { luck: 10 }], ['Loose Bricks', { need: 0.1 }],
      ['Greased Reels', { speed: 0.85 }], ['Wheel of Fortune', { wheel: 0.6 }], ['Fast Hands', { meter: 2 }], ['Counterfeit', { notes: 1 }],
      ['Lucky Feather', { luck: 15 }], ['Inside Man', { need: 0.1 }], ['Gull Whisperer', { speed: 0.85 }]],
    keystone: ["Gull's Fortune", { notes: 2, need: 0.01 }] },
];
const TREE_POWER = 1; // Dec 18: Pascal chose a weaker tree to slow active players (tuned by tools/player-sim.js)
const TREE_STEP = 0; // every TREE_STEP stars owned, each star costs 1 note more (0 = flat prices)
const TREE_COST = { small: 1, notable: 2, keystone: 3, crown: 10 };
const TREE_FX_TEXT = {
  income: (v) => `All income ×${v}`, chips: (v) => `Chips from cash-outs ×${v}`, gold: (v) => `Gold from smelts ×${v}`,
  cost: (v) => `Reel levels cost ${Math.round((1 - v) * 100)}% less`, smelt: (v) => `Smelts need ${Math.round((1 - v) * 100)}% fewer chips`,
  meter: (v) => `Card meter fills ×${v} faster`, luck: (v) => `+${v} luck on every reel`, speed: (v) => `Spins ${Math.round((1 - v) * 100)}% faster`,
  wheel: (v) => `Wheel spins come ${Math.round((1 - v) * 100)}% sooner`, notes: (v) => `+${v} Bank Note${v > 1 ? 's' : ''} every break`,
  need: (v) => `The bank breaks at ${Math.round(-Math.log10(v))} fewer digit${v < 0.1 ? 's' : ''}`, startGold: (v) => `Start after a break with +${v} gold`,
  shards: (v) => `+${v} gem shards every smelt`, keepVault: () => 'The vault keeps its levels when you break the bank',
  keepStakes: () => 'High Stakes stay when you break the bank', won: () => 'You own the bank. The game is won',
};
const treeFxText = (fx) => Object.keys(fx).map((k) => TREE_FX_TEXT[k](fx[k])).join(' · ');
// Lay the nodes out: per branch a spine of 12 stars out from the centre, 11 side arms (37 stars, the tip of each a notable)
// and a keystone at the end of the spine: 50 per branch, 200 in all, plus the centre.
const TREE = (() => {
  const nodes = [{ id: 'crown', b: -1, kind: 'crown', name: 'The Bank Itself', fx: { income: 1e6, won: 1 }, x: 0, y: 0, links: [] }];
  const byId = { crown: nodes[0] };
  const add = (n, from) => { n.links = []; nodes.push(n); byId[n.id] = n; if (from) { n.links.push(from.id); from.links.push(n.id); } return n; };
  const ARMS = [2, 3, 3, 4, 3, 4, 4, 3, 4, 4, 3];
  TREE_BRANCHES.forEach((B, bi) => {
    const a0 = (B.angle * Math.PI) / 180;
    let k = 0, nk = 0;
    const smallFx = () => B.small[k++ % B.small.length];
    const spine = [];
    for (let i = 0; i < 12; i++) {
      const r = 62 + i * 46, a = a0 + 0.05 * Math.sin(i * 1.9 + bi * 2);
      const s = i === 0 ? { name: B.first[0], fx: B.first[1] } : smallFx();
      spine.push(add({ id: `${B.id}${i}`, b: bi, kind: 'small', name: s.name, fx: s.fx, x: r * Math.cos(a), y: r * Math.sin(a), root: i === 0 }, spine[i - 1]));
    }
    const kr = 62 + 12 * 46 + 18;
    add({ id: `${B.id}K`, b: bi, kind: 'keystone', name: B.keystone[0], fx: B.keystone[1], x: kr * Math.cos(a0), y: kr * Math.sin(a0) }, spine[11]);
    ARMS.forEach((len, j) => {
      const at = spine[j + 1], side = j % 2 ? -1 : 1;
      let dir = a0 + side * (1.3 - j * 0.02), x = at.x, y = at.y, prev = at;
      for (let m = 0; m < len; m++) {
        const step = 38 + j * 1.2;
        x += step * Math.cos(dir); y += step * Math.sin(dir);
        dir -= side * 0.14; // arms curl outward, away from the centre
        const tip = m === len - 1;
        const s = tip ? null : smallFx(), nb = tip ? B.notables[nk++] : null;
        prev = add({ id: `${B.id}${j + 1}-${m}`, b: bi, kind: tip ? 'notable' : 'small', name: tip ? nb[0] : s.name, fx: tip ? nb[1] : s.fx, x, y }, prev);
      }
    });
  });
  // TREE_POWER weakens every multiplying star (×10 at power 0.5 becomes ×3.2); adding stars (notes, luck, gold...) stay as they are.
  const ADDS = { luck: 1, notes: 1, startGold: 1, shards: 1, keepVault: 1, keepStakes: 1, won: 1 };
  const sig = (v) => Number(v.toPrecision(v < 1 ? 2 : 3));
  for (const n of nodes) {
    n.cost = TREE_COST[n.kind];
    if (TREE_POWER === 1) continue;
    const fx = {};
    for (const k of Object.keys(n.fx)) {
      const v = n.fx[k];
      fx[k] = ADDS[k] ? v : k === 'need' ? Math.pow(10, -Math.max(1, Math.round(-Math.log10(v) * TREE_POWER))) : sig(Math.pow(v, TREE_POWER));
    }
    n.fx = fx;
  }
  return { nodes, byId, size: nodes.length - 1 };
})();
// Foundry milestones: after this many smelts, a smelt no longer takes these away. Each melt-down gets quicker.
const FOUNDRY = [
  { n: 1,  name: 'Oiled Gears',     desc: 'Spin Speed keeps its levels through smelts',                   keep: ['speed'] },
  { n: 2,  name: 'Spare Sleeves',   desc: 'Card Sleeves keeps its levels through smelts',                 keep: ['sleeves'] },
  { n: 3,  name: 'Kindling',        desc: 'Each smelt leaves you 5% of the chips you melted down',         purse: 0.05 },
  { n: 5,  name: 'Loaded Reels',    desc: 'Lucky Reels, Wild Deck and Lucky Tickets keep their levels',   keep: ['luck', 'wild', 'scatter'] },
  { n: 8,  name: 'Picture Rail',    desc: 'Framed cards stay framed through smelts',                       frames: true },
  { n: 12, name: 'Steady Press',    desc: "Chip Press and Croupier's Cut keep their levels",                keep: ['press', 'cut'] },
  { n: 20, name: 'Old Habits',      desc: 'Every other chip upgrade keeps half its levels',                half: true },
];

// Daily bonus: a 7-day streak that resets when you skip a day. Free to claim; an optional ad doubles it.
// Every bonus ever claimed makes the next ones bigger: ×1.0 at the start, +0.1 per claim (dailyMult in core.js).
// give(m) / text(m) take that multiplier. Turbo time is capped so a long-time regular doesn't get a day of turbo.
const dN = (base, m) => Math.max(1, Math.round(base * m));
const dTurbo = (m) => Math.min(120, Math.round(15 * m));
const DAILY = [
  { icon: '🎡', text: (m) => `${dN(3, m)} wheel spins`,             give: (m) => { addSpins(dN(3, m)); } },
  { icon: '💠', text: (m) => `${dN(2, m)} gem shards`,              give: (m) => { state.shards += dN(2, m); } },
  { icon: '🎟️', text: (m) => `${dN(25, m)} wheel tokens`,           give: (m) => { state.tokens += dN(25, m); } },
  { icon: '⚡', text: (m) => `${dTurbo(m)} minutes of turbo`,        give: (m) => { state.turboUntil = Math.max(Date.now(), state.turboUntil) + dTurbo(m) * 60 * 1000; } },
  { icon: '🟡', text: (m) => `+${Math.round(25 * m)}% chips on your next cash-out`, give: (m) => { state.chipBonus += 0.25 * m; } },
  { icon: '💠', text: (m) => `${dN(5, m)} gem shards`,              give: (m) => { state.shards += dN(5, m); } },
  { icon: '🎰', text: (m) => `${dN(10, m)} free spins (×5), ${dN(1, m)} gold and ${dN(10, m)} crowns`, give: (m) => { state.freeSpins += dN(10, m); state.freeMult = Math.max(state.freeMult, 5); state.gold += dN(1, m); state.crowns += dN(10, m); scheduleSpin(); } },
];

// Card families: every casino card belongs to one. Three different cards of a family in your hand switch its bonus on.
const FAMILY_NEED = 3;
const FAMILIES = [
  { id: 'pier',    name: 'Pier',       desc: '+10 luck',             fx: { luck: 10 },
    cards: ['finch', 'clover', 'goose', 'compass', 'coffee', 'penny', 'hourglass', 'sunday', 'rooster', 'newsie', 'celeb', 'insomnia', 'feather', 'pencil', 'nightcap', 'horseshoe', 'blackcat', 'stickerbk', 'heirloom', 'anniv', 'legend', 'regular'] },
  { id: 'casino',  name: 'Casino',     desc: 'chips on cash-out +20%', fx: { chips: 1.2 },
    cards: ['croupier', 'chip', 'pitboss', 'houserule', 'stack', 'generous', 'tablecash', 'shuffle', 'sidebet', 'banker', 'jester', 'seal', 'highroll', 'ledger', 'court', 'loan', 'allin', 'thick', 'lean', 'gamble', 'hidden', 'comped', 'banknote', 'foilace', 'lowball', 'mirror'] },
  { id: 'foundry', name: 'Foundry',    desc: 'all income ×1.5',      fx: { income: 1.5 },
    cards: ['key', 'burner', 'mint', 'magnet', 'leaf', 'cutter', 'eye', 'clock', 'grandm', 'vaultdoor', 'gauntlet', 'overtime', 'oil', 'paste', 'grip', 'lens', 'idol', 'ward', 'pressman', 'bracelet', 'masher', 'contra', 'stopwatch', 'medal'] },
  { id: 'fair',    name: 'Fairground', desc: 'card meter ×1.25',     fx: { meter: 1.25 },
    cards: ['seven', 'wildcard', 'ticket', 'jar', 'spinner', 'cherry', 'bell', 'encore', 'punch', 'pickpocket', 'echo', 'finale', 'plain', 'spoke', 'solo', 'coupon', 'purist', 'twinbell', 'slam', 'nearmiss', 'zero', 'onereel', 'dud', 'ribbon', 'laurel', 'champ', 'tray', 'spincycle'] },
];

// Daily events: one per day by date, plus one on weekends
const EVENTS = [
  { id: 'cherry', icon: '🍒', name: 'Cherry Festival', desc: 'Cherries are worth 5×' },
  { id: 'wild',   icon: '🃏', name: 'Wild Day',        desc: 'Double wild chance' },
  { id: 'scatter',icon: '🎟️', name: 'Lottery Day',     desc: 'Double scatter chance' },
  { id: 'wheel',  icon: '🎡', name: 'Wheel Day',       desc: 'Wheel spins arrive 2× as fast' },
  { id: 'card',   icon: '🎴', name: 'Card Night',      desc: 'Card points ×2' },
  { id: 'gem',    icon: '💠', name: 'Gem Hunt',        desc: 'Jackpots give 2× gem shards' },
  { id: 'golden', icon: '✨', name: 'Golden Day',      desc: 'All income ×1.5' },
];
const WEEKEND_EVENT = { id: 'weekend', icon: '🥂', name: 'Casino Weekend', desc: 'Wheel prizes ×2 and +20% chips on cash-out' };

// Casino cards: unlock into your collection; you choose which go into your deck (limited slots)
// risky: a card with a good and a bad side (it never joins your deck by itself). helps: the challenge it makes easier.
// unlock: { stat, n } a lifetime stat, { trophy, tier }, { daily: n } daily bonuses, or { ch: id } play that challenge once.
const SPECIALS = [
  { id: 'croupier', icon: '🎩', name: 'Croupier',        desc: 'On draw: +2 wheel spins',                          unlock: { stat: 'cashouts', n: 1, what: 'cash-out' } },
  { id: 'chip',     icon: '🪙', name: 'Lucky Chip',      desc: 'On draw: coins worth 60 seconds of income',        unlock: { stat: 'cashouts', n: 2, what: 'cash-outs' } },
  { id: 'seven',    icon: '7️⃣', name: 'Seven Hunter',    desc: 'In hand: Sevens are worth 3×',                     unlock: { stat: 'jackpots', n: 5, what: 'jackpots' } },
  { id: 'finch',    icon: '🐦', name: 'Goldfinch',       desc: 'In hand: gilding gives 2× card points',            unlock: { stat: 'gilds', n: 12, what: 'gilds' } },
  { id: 'pitboss',  icon: '🕴️', name: 'Pit Boss',        desc: 'Each minute in hand: +2% income, up to +40%',      unlock: { stat: 'cashouts', n: 4, what: 'cash-outs' } },
  { id: 'houserule',icon: '🏠', name: 'House Rule',      desc: 'On Full House or better: card meter +10% of a draw', unlock: { stat: 'cashouts', n: 6, what: 'cash-outs' } },
  { id: 'wildcard', icon: '🤡', name: 'Wildcard',        desc: 'In hand: wild chance +1% per reel',                unlock: { stat: 'freeRounds', n: 5, what: 'free-spin rounds' } },
  { id: 'ticket',   icon: '🎫', name: 'Ticket King',     desc: 'In hand: scatter chance +1% per reel',             unlock: { stat: 'freeRounds', n: 15, what: 'free-spin rounds' } },
  { id: 'stack',    icon: '🟡', name: 'Chip Stack',      desc: 'In hand: chips on cash-out +15%',                  unlock: { stat: 'spins', n: 25000, what: 'spins' } },
  { id: 'generous', icon: '🤲', name: 'Generous Dealer', desc: 'On draw: your next 3 draws offer 1 extra card',    unlock: { stat: 'spins', n: 23500, what: 'spins' } },
  { id: 'key',      icon: '🗝️', name: 'Vault Key',       desc: 'Finish a round through the deck with this in hand: +1 gold', unlock: { stat: 'smelts', n: 1, what: 'smelt' } },
  { id: 'tablecash',icon: '🎰', name: 'Table Money',     desc: 'On draw: 3 free spins at ×3',                      unlock: { stat: 'smelts', n: 3, what: 'smelts' } },
  // Later cards
  { id: 'shuffle',  icon: '🔀', name: 'Fresh Shuffle',   desc: 'On draw: card meter +50% of a draw',               unlock: { stat: 'spins', n: 7000, what: 'spins' } },
  { id: 'burner',   icon: '🚀', name: 'Afterburner',     desc: 'On draw: turbo income for 60 seconds',             unlock: { stat: 'spins', n: 11500, what: 'spins' } },
  { id: 'mint',     icon: '💵', name: 'Fresh Mint',      desc: 'On draw: coins worth 3 minutes of income',         unlock: { stat: 'spins', n: 14500, what: 'spins' } },
  { id: 'magnet',   icon: '🧲', name: 'Card Magnet',     desc: 'In hand: card meter fills ×1.5 faster',            unlock: { stat: 'spins', n: 8500, what: 'spins' } },
  { id: 'sidebet',  icon: '🎲', name: 'Side Bet',        desc: 'On draw: +5% chips on your next cash-out',         unlock: { stat: 'spins', n: 16000, what: 'spins' } },
  { id: 'banker',   icon: '🏦', name: 'Night Banker',    desc: 'In hand: income +3% per card in hand, up to +60%', unlock: { stat: 'spins', n: 19000, what: 'spins' } },
  { id: 'jar',      icon: '🫙', name: 'Token Jar',       desc: 'On draw: +10 tokens',                              unlock: { stat: 'wheelSpins', n: 100, what: 'wheel spins' } },
  { id: 'spinner',  icon: '🌀', name: 'Wheel Hand',      desc: 'On draw: +4 wheel spins',                          unlock: { stat: 'spins', n: 20500, what: 'spins' } },
  { id: 'cherry',   icon: '🍒', name: 'Cherry Picker',   desc: 'In hand: Cherries are worth 5×',                   unlock: { stat: 'spins', n: 10000, what: 'spins' } },
  { id: 'bell',     icon: '🔔', name: 'Bell Ringer',     desc: 'In hand: Bells are worth 4×',                      unlock: { stat: 'spins', n: 22000, what: 'spins' } },
  { id: 'encore',   icon: '👏', name: 'Encore',          desc: 'On draw: 5 free spins at ×2',                      unlock: { stat: 'spins', n: 17500, what: 'spins' } },
  { id: 'leaf',     icon: '🍂', name: 'Gold Leaf',       desc: 'On draw: every reel gets up to 10 free levels',    unlock: { stat: 'spins', n: 31000, what: 'spins' } },
  { id: 'eye',      icon: '👁️', name: 'Diamond Eye',     desc: 'In hand: Diamonds are worth 3×',                   unlock: { stat: 'spins', n: 28000, what: 'spins' } },
  { id: 'clover',   icon: '🍀', name: 'Four-Leaf',       desc: 'In hand: +10 luck',                                unlock: { stat: 'spins', n: 29500, what: 'spins' } },
  { id: 'jester',   icon: '🃏', name: 'Jester',          desc: 'In hand: burning a jinx card is free',             unlock: { stat: 'smelts', n: 2, what: 'smelts' } },
  { id: 'cutter',   icon: '💎', name: 'Gem Cutter',      desc: 'On draw: +1 gem shard',                            unlock: { stat: 'smelts', n: 4, what: 'smelts' } },
  { id: 'seal',     icon: '📜', name: 'Royal Seal',      desc: 'In hand: your poker hand bonus is ×1.5',           unlock: { stat: 'smelts', n: 5, what: 'smelts' } },
  { id: 'clock',    icon: '⏰', name: 'Clockwork',       desc: 'In hand: spins 15% faster',                        unlock: { stat: 'smelts', n: 6, what: 'smelts' } },
  { id: 'highroll', icon: '💼', name: 'Briefcase',       desc: 'In hand: chips on cash-out +30%',                  unlock: { stat: 'stakes', n: 1, what: 'High Stakes' } },
  { id: 'grandm',   icon: '🎓', name: 'Grand Master',    desc: 'In hand: every mastery rank counts double',        unlock: { stat: 'mastery', n: 10, what: 'mastery ranks' } },
  { id: 'vaultdoor',icon: '🚪', name: 'Vault Door',      desc: 'On draw: +2 gold',                                 unlock: { stat: 'smelts', n: 10, what: 'smelts' } },
  { id: 'legend',   icon: '👑', name: 'Living Legend',   desc: 'In hand: all income ×2',                           unlock: { stat: 'mastery', n: 40, what: 'mastery ranks' } },
  { id: 'heirloom', icon: '🧳', name: 'Heirloom',        desc: 'Finish a round through the deck with this in hand: +1 frame', unlock: { stat: 'smelts', n: 7, what: 'smelts' } },
  // Trophy cards: unlocked by reaching a trophy tier (tier counts from 1)
  { id: 'goose',    icon: '🏅', name: 'Golden Goose',    desc: 'In hand: all income ×1.75',                        unlock: { trophy: 'jackpot', tier: 3 } },
  { id: 'ledger',   icon: '📖', name: 'Ledger',          desc: 'In hand: chips on cash-out +25%',                  unlock: { trophy: 'cashout', tier: 3 } },
  { id: 'compass',  icon: '🌀', name: 'Compass',         desc: 'In hand: card meter fills ×1.5 faster',            unlock: { trophy: 'decks', tier: 2 } },
  { id: 'medal',    icon: '🏆', name: 'Full Album',      desc: 'In hand: +8 luck',                                 unlock: { trophy: 'album', tier: 4 } },
  { id: 'gauntlet', icon: '🔥', name: 'Gauntlet',        desc: 'In hand: chips on cash-out +40%',                  unlock: { trophy: 'contender', tier: 4 } },
  // Regulars' cards: unlocked by the total number of daily bonuses collected (an achievement announces each)
  { id: 'coffee',   icon: '☕', name: 'Morning Coffee',  desc: 'On draw: +1 wheel spin and card meter +25%',       unlock: { daily: 7 } },
  { id: 'punch',    icon: '🎫', name: 'Punch Card',      desc: 'In hand: chips on cash-out +1% per daily bonus collected, up to +50%', unlock: { daily: 30 } },
  { id: 'regular',  icon: '🗝️', name: "Regular's Key",   desc: 'In hand: all income ×1.5 and +5 luck',             unlock: { daily: 100 } },
  { id: 'anniv',    icon: '🎂', name: 'Anniversary',     desc: 'In hand: all income ×2 and chips on cash-out +50%', unlock: { daily: 365 } },
  // Deck builder cards (Dec 17): mixed cards with a good and a bad side, challenge helpers and cards that reward big or lean decks
  { id: 'penny',    icon: '🪙', name: 'Lucky Penny',     desc: 'In hand: income +15% for every Lucky Penny in your hand (take copies!)', unlock: { stat: 'draws', n: 300, what: 'cards drawn' } },
  { id: 'lowball',  icon: '🔻', name: 'Lowball',         desc: 'In hand: 2s to 5s count as 10 for suit bonuses',  unlock: { stat: 'draws', n: 800, what: 'cards drawn' } },
  { id: 'court',    icon: '🤴', name: 'Court Painter',   desc: 'In hand: income +4% for every J, Q and K in your hand', unlock: { stat: 'rounds', n: 3, what: 'rounds through the deck' } },
  { id: 'overtime', icon: '⏱️', name: 'Overtime',        desc: 'In hand: all income ×2, but spins 30% slower',     unlock: { stat: 'draws', n: 450, what: 'cards drawn' }, risky: true },
  { id: 'loan',     icon: '🦈', name: 'Loan Shark',      desc: 'In hand: all income ×2.5, but chips on cash-out −30%', unlock: { stat: 'cashouts', n: 12, what: 'cash-outs' }, risky: true },
  { id: 'allin',    icon: '🎲', name: 'All In',          desc: 'In hand: chips on cash-out +60%, but all income ×0.6', unlock: { stat: 'cashouts', n: 30, what: 'cash-outs' }, risky: true },
  { id: 'thick',    icon: '📚', name: 'Thick Stack',     desc: 'In hand: income +1% for every card in your deck above 52, up to +60%', unlock: { stat: 'rounds', n: 20, what: 'rounds through the deck' } },
  { id: 'lean',     icon: '🔪', name: 'Lean Deck',       desc: 'In hand: chips on cash-out +40% while your deck holds no more than its minimum', unlock: { stat: 'draws', n: 1100, what: 'cards drawn' } },
  { id: 'pickpocket', icon: '👛', name: 'Pickpocket',    desc: 'On draw: +3 tokens per card in hand, but the card meter loses a quarter of a draw', unlock: { stat: 'wheelSpins', n: 600, what: 'wheel spins' }, risky: true },
  { id: 'gamble',   icon: '🪙', name: 'Double or Nothing', desc: 'On draw: half the time coins worth 10 minutes of income, else lose half your coins', unlock: { stat: 'cashouts', n: 45, what: 'cash-outs' }, risky: true },
  { id: 'blackcat', icon: '🐈', name: 'Black Cat',       desc: 'In hand: +20 luck, but each jinx card in hand costs 40% income instead of 20%', unlock: { stat: 'jinxBurned', n: 3, what: 'jinx cards burned' }, risky: true },
  { id: 'mirror',   icon: '🪞', name: 'Cracked Mirror',  desc: 'In hand: your poker hand bonus counts twice, but suit bonuses do nothing', unlock: { stat: 'draws', n: 1800, what: 'cards drawn' }, risky: true },
  { id: 'echo',     icon: '🔁', name: 'Echo',            desc: 'On draw: repeats what the last casino card you drew did when drawn', unlock: { stat: 'draws', n: 2800, what: 'cards drawn' } },
  { id: 'ward',     icon: '🧿', name: 'Hex Ward',        desc: 'In your deck: 1 fewer jinx card per round through the deck', unlock: { stat: 'jinxBurned', n: 12, what: 'jinx cards burned' } },
  { id: 'idol',     icon: '🗿', name: 'Cursed Idol',     desc: 'In hand: all income ×3, but while it is in your deck 2 extra jinx cards join every round', unlock: { stat: 'smelts', n: 2, what: 'smelts' }, risky: true },
  { id: 'hourglass',icon: '⏳', name: 'Hourglass',       desc: 'In hand: +1 gem shard for every 10 minutes it stays in your hand', unlock: { stat: 'smelts', n: 3, what: 'smelts' } },
  { id: 'finale',   icon: '🎆', name: 'Grand Finale',    desc: 'Finish a round through the deck with this in hand: coins worth 15 minutes of income and +3 wheel spins', unlock: { stat: 'rounds', n: 50, what: 'rounds through the deck' } },
  // Challenge helpers: they unlock when you first play that challenge, and make its goal much easier
  { id: 'plain',    icon: '🫥', name: 'Plain Spin',      desc: 'In hand: paylines without a combo pay ×4, paylines with a combo pay ×0.75', unlock: { ch: 'bare' }, helps: 'bare', risky: true },
  { id: 'spoke',    icon: '🛞', name: 'Broken Spoke',    desc: 'In hand: card meter fills ×1.75 faster, but no wheel spins arrive', unlock: { ch: 'closed' }, helps: 'closed', risky: true },
  { id: 'solo',     icon: '🎤', name: 'Solo Act',        desc: 'In hand: payline 1 earns ×5, every other payline earns nothing', unlock: { ch: 'bandit' }, helps: 'bandit', risky: true },
  { id: 'hidden',   icon: '🂡', name: 'Hidden Ace',      desc: 'In hand: all income ×2.5, but suit bonuses and poker hands do nothing', unlock: { ch: 'sleeve' }, helps: 'sleeve', risky: true },
  { id: 'coupon',   icon: '✂️', name: 'Coupon Book',     desc: 'In hand: reels and levels cost 75% less, but all income ×0.7', unlock: { ch: 'tight' }, helps: 'tight', risky: true },
  { id: 'grip',     icon: '✊', name: 'Iron Grip',       desc: 'In hand: lever pulls earn ×6, but autospin is 50% slower', unlock: { ch: 'lever' }, helps: 'lever', risky: true },
  { id: 'comped',   icon: '🛎️', name: 'Comped Suite',    desc: 'In hand: card meter fills ×3 faster, but all income ×0.4', unlock: { ch: 'house' }, helps: 'house', risky: true },
  { id: 'horseshoe',icon: '🧲', name: 'Bent Horseshoe',  desc: 'In hand: +30 luck, but Cherries pay nothing',      unlock: { ch: 'jinx' }, helps: 'jinx', risky: true },
  { id: 'oil',      icon: '🛢️', name: 'Machine Oil',     desc: 'In hand: spins 40% faster, but levels cost ×2',    unlock: { ch: 'snail' }, helps: 'snail', risky: true },
  { id: 'paste',    icon: '💍', name: 'Paste Jewels',    desc: 'In hand: all income ×2, but your gems do nothing', unlock: { ch: 'nogems' }, helps: 'nogems', risky: true },
  { id: 'lens',     icon: '🔍', name: 'Clear Lens',      desc: 'In hand: card meter fills ×2 faster, but all income ×0.7', unlock: { ch: 'fog' }, helps: 'fog', risky: true },
  { id: 'purist',   icon: '📏', name: 'Purist',          desc: 'In hand: all income ×2, but no wilds or scatters land', unlock: { ch: 'straight' }, helps: 'straight', risky: true },
  // Dec 18: cards from all over the arcade. fx = in hand (income/chips/meter multiply, luck adds, speed multiplies the spin time,
  // sym: [symbol, ×], pull: lever spins ×, plain: paylines without a combo ×); gain = when drawn (spins, tokens, shards, meter in draws,
  // coins in seconds of income, free: [spins, ×]). Unlocks: daily streaks, achievements, challenges won, shop levels, collection.
  // Daily bonus
  { id: 'sunday',   icon: '🥂', name: 'Sunday Best',     desc: 'In hand: all income ×1.4 and +3 luck',            unlock: { weeks: 1 }, fx: { income: 1.4, luck: 3 } },
  { id: 'rooster',  icon: '⏰', name: 'Early Riser',     desc: 'On draw: +2 wheel spins and card meter +30%',     unlock: { streak: 14 }, gain: { spins: 2, meter: 0.3 } },
  // Achievements
  { id: 'twinbell', icon: '🔔', name: 'Twin Bells',      desc: 'In hand: Bells and Stars are worth 3×',           unlock: { ach: 'jj' }, fx: { sym: [[3, 3], [4, 3]] } },
  { id: 'slam',     icon: '🎰', name: 'Grand Slam',      desc: 'In hand: all income ×1.8',                        unlock: { ach: 'fullboard' }, fx: { income: 1.8 } },
  { id: 'nearmiss', icon: '🎲', name: 'Near Miss',       desc: 'In hand: +15 luck',                               unlock: { ach: 'nearly' }, fx: { luck: 15 } },
  { id: 'zero',     icon: '🎡', name: 'Green Zero',      desc: 'On draw: +3 wheel spins and +15 tokens',          unlock: { ach: 'w_zero' }, gain: { spins: 3, tokens: 15 } },
  { id: 'celeb',    icon: '🏅', name: 'Local Celebrity', desc: 'In hand: all income ×2 and chips on cash-out +20%', unlock: { ach: 'goal2' }, fx: { income: 2, chips: 1.2 } },
  { id: 'insomnia', icon: '🌙', name: 'Insomniac',       desc: 'In hand: spins 10% faster and all income ×1.3',   unlock: { ach: 'night' }, fx: { speed: 0.9, income: 1.3 } },
  // Odd Jobs (the silly achievements)
  { id: 'newsie',   icon: '📜', name: 'Newsie',          desc: 'On draw: +5 tokens and card meter +20%',          unlock: { ach: 'm_press' }, gain: { tokens: 5, meter: 0.2 } },
  { id: 'onereel',  icon: '🎰', name: 'One Reel Wonder', desc: 'In hand: all income ×1.5 and spins 10% faster',  unlock: { ach: 'm_onereel' }, fx: { income: 1.5, speed: 0.9 } },
  { id: 'masher',   icon: '✊', name: 'Button Masher',   desc: 'In hand: lever pulls earn ×10',                   unlock: { ach: 'm_mash' }, fx: { pull: 10 } },
  { id: 'dud',      icon: '🫥', name: 'Dud Detector',    desc: 'In hand: paylines without a combo pay ×2',        unlock: { ach: 'm_dry' }, fx: { plain: 2 } },
  { id: 'contra',   icon: '🔀', name: 'Contrarian',      desc: 'In hand: card meter fills ×1.6 faster',           unlock: { ach: 'm_worst' }, fx: { meter: 1.6 } },
  // Challenges won
  { id: 'stopwatch',icon: '⏱️', name: 'Stopwatch',       desc: 'On draw: card meter +60%',                        unlock: { chWins: 3 }, gain: { meter: 0.6 } },
  { id: 'ribbon',   icon: '🏆', name: 'Blue Ribbon',     desc: 'In hand: chips on cash-out +30%',                 unlock: { chWins: 6 }, fx: { chips: 1.3 } },
  { id: 'laurel',   icon: '🏆', name: 'Laurel Wreath',   desc: 'In hand: all income ×2 and card meter ×1.3',      unlock: { chWins: 12 }, fx: { income: 2, meter: 1.3 } },
  { id: 'champ',    icon: '👑', name: 'Champion',        desc: 'In hand: all income ×3',                          unlock: { ach: 'chall' }, fx: { income: 3 } },
  // Shop and wheel upgrades
  { id: 'tray',     icon: '🗃️', name: 'Spare Tray',      desc: 'On draw: +3 wheel spins',                         unlock: { shop: 'tokenShop', id: 'tray', n: 3, what: 'Starter Spins' }, gain: { spins: 3 } },
  { id: 'spincycle',icon: '🎡', name: 'Spin Cycle',      desc: 'On draw: +25 tokens',                             unlock: { shop: 'tokenShop', id: 'multi', n: 2, what: 'Multi-spin' }, gain: { tokens: 25 } },
  { id: 'bracelet', icon: '✨', name: 'Charm Bracelet',  desc: 'In hand: +6 luck and all income ×1.2',            unlock: { shop: 'crownUps', id: 'charm', n: 2, what: 'Lucky Charm (crowns)' }, fx: { luck: 6, income: 1.2 } },
  { id: 'nightcap', icon: '🌙', name: 'Nightcap',        desc: 'On draw: coins worth 5 minutes of income',        unlock: { shop: 'crownUps', id: 'night', n: 1, what: 'Night Owl (crowns)' }, gain: { coins: 300 } },
  { id: 'pressman', icon: '🟡', name: 'Pressman',        desc: 'In hand: chips on cash-out +20%',                 unlock: { shop: 'chipShop', id: 'press', n: 5, what: 'Chip Press' }, fx: { chips: 1.2 } },
  { id: 'feather',  icon: '🐦', name: 'Gull Feather',    desc: 'In hand: all income ×1.5 and +5 luck',            unlock: { shop: 'roost', id: 'song', n: 2, what: 'Gull Song' }, fx: { income: 1.5, luck: 5 } },
  { id: 'banknote', icon: '💵', name: 'Crisp Note',      desc: 'In hand: all income ×2.5 and chips on cash-out +30%', unlock: { stat: 'breaks', n: 1, what: 'break of the bank' }, fx: { income: 2.5, chips: 1.3 } },
  // Collection
  { id: 'foilace',  icon: '✨', name: 'Foil Ace',        desc: 'In hand: all income ×1.5 and card meter ×1.2',    unlock: { foils: 3 }, fx: { income: 1.5, meter: 1.2 } },
  { id: 'stickerbk',icon: '📖', name: 'Sticker Book',    desc: 'On draw: +2 wheel spins and +10 tokens',          unlock: { stickers: 8 }, gain: { spins: 2, tokens: 10 } },
  { id: 'pencil',   icon: '✉️', name: "Wil's Pencil",    desc: 'In hand: +8 luck and card meter ×1.3',            unlock: { story: 'notebook' }, fx: { luck: 8, meter: 1.3 } },
];

const SUITS = [
  { icon: '♥', name: 'Hearts',   red: true,  desc: 'income +4% per card value' },
  { icon: '♦', name: 'Diamonds', red: true,  desc: '+0.1 luck per card value' },
  { icon: '♣', name: 'Clubs',    red: false, desc: 'spins 1% faster per card value' },
  { icon: '♠', name: 'Spades',   red: false, desc: 'card meter +3% per card value' },
];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const HANDS = [
  { id: 'high',     name: 'High Card',       mult: 1 },
  { id: 'pair',     name: 'Pair',            mult: 1.1 },
  { id: 'twopair',  name: 'Two Pair',        mult: 1.25 },
  { id: 'three',    name: 'Three of a Kind', mult: 1.5 },
  { id: 'straight', name: 'Straight',        mult: 2 },
  { id: 'flush',    name: 'Flush',           mult: 2.5 },
  { id: 'full',     name: 'Full House',      mult: 3 },
  { id: 'four',     name: 'Four of a Kind',  mult: 4 },
  { id: 'sflush',   name: 'Straight Flush',  mult: 6 },
  { id: 'royal',    name: 'Royal Flush',     mult: 8 },
];

// Prize wheel: 36 numbered pockets shared by these prizes; 0 always gives a gem shard
const WHEEL_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const PRIZES = [
  { id: 'coins',  icon: '💰', name: 'Coins',       color: '#e0a412', base: 12, desc: (s) => `${fmt(45 * s)} seconds of income` },
  { id: 'card',   icon: '🎴', name: 'Card Points', color: '#2a6f9e', base: 8,  desc: (s) => `${Math.round(20 * s)}% of a card draw` },
  { id: 'tokens', icon: '🎟️', name: 'Tokens',      color: '#7a4fa0', base: 8,  desc: (s) => `${fmt(Math.floor(3 * s))} tokens` },
  { id: 'turbo',  icon: '🔥', name: 'Turbo',       color: '#d9412b', base: 4,  desc: (s) => `income ×${turboMult().toFixed(1)} for ${Math.round(30 * Math.min(s, 20))}s` },
  { id: 'chips',  icon: '🟡', name: 'Chip Bonus',  color: '#2e7d4f', base: 4,  desc: (s) => `+${(5 * Math.min(s, 20)).toFixed(0)}% chips on your next cash-out` },
];
const MIN_COIN_POCKETS = 4;
// Token shop: wheel upgrades
const TOKEN_SHOP = [
  ...PRIZES.filter((p) => p.id !== 'coins').map((p) => ({
    id: 'slot_' + p.id, name: `${p.icon} More ${p.name}`, desc: '+1 pocket on the wheel (taken from Coins)',
    cost: (l) => 3 * Math.pow(1.8, l), canBuy: () => pockets().coins > MIN_COIN_POCKETS,
  })),
  ...PRIZES.map((p) => ({
    id: 'power_' + p.id, name: `${p.icon} Stronger ${p.name}`, desc: 'This prize ×1.5 per level',
    cost: (l) => 4 * Math.pow(2, l),
  })),
  { id: 'multi', name: '🎡 Multi-spin', desc: 'Each turn uses a share of your saved spins: 4% at level 1, slowly up to 43% (prize × n^0.85)', cost: (l) => 10 * Math.pow(2.2, l), max: 25 },
  { id: 'tray',  name: '🗃️ Starter Spins', desc: 'Start every run with 2 more wheel spins',              cost: (l) => 8 * Math.pow(2.5, l), max: 8 },
  { id: 'auto',  name: '🤖 Table Croupier', desc: 'Spins the wheel for you whenever spins are ready', cost: () => 25, max: 1 },
];

// Shop prices are always whole numbers
for (const shop of [CHIP_SHOP, VAULT_SHOP, TOKEN_SHOP]) for (const it of shop) { const f = it.cost; it.cost = (l) => Math.ceil(f(l) - 1e-9); }

// ---------------------------------------------------------------------------
// Collection (Dec 18): rare card variants, stickers, card backs and machine looks you can only earn.
// Everything here is for show, apart from foil cards (a small income bonus while in hand).
// ---------------------------------------------------------------------------
// Each casino card you draw can come out as a variant: foil (does its draw twice, +10% income while in hand)
// or, much rarer, a misprint (only for the collection).
const VARIANTS = { foil: 0.03, misprint: 0.004, foilIncome: 0.1 };

// Stickers: earned by doing things, stuck on the machine (up to STICKER_SLOTS at once). art = an icon or reel print id.
const STICKER_SLOTS = 3;
const STICKERS = [
  { id: 'gull',    name: 'Lucky Gull',    art: 's-pier-seven',    bg: '#efe4cb', how: 'Read Wil\'s first letter',            test: () => (state.story || []).includes('key') },
  { id: 'cherry',  name: 'Cherry Bomb',   art: 's-cherry',        bg: '#f6eedb', how: 'Hit your first jackpot',              test: () => state.stats.jackpots >= 1 },
  { id: 'seven',   name: 'Seven Heaven',  art: 's-seven',         bg: '#e0a412', how: 'Hit five Sevens on one payline',      test: () => !!state.feats.c_mega },
  { id: 'gear',    name: 'Teo\'s Gear',   art: 's-foundry-grapes', bg: '#efe4cb', how: 'Hire the Mechanic',                  test: () => state.ladder >= 2 },
  { id: 'wheel',   name: 'Green Zero',    art: 'i-wheel',         bg: '#6fae5f', how: 'Land on the 0 pocket of the wheel',   test: () => !!state.feats.w_zero },
  { id: 'anchor',  name: 'Anchor',        art: 's-pier-star',     bg: '#5fb3c9', how: 'Smelt for the first time',            test: () => state.stats.smelts >= 1 },
  { id: 'bar',     name: 'Gold Bar',      art: 's-foundry-seven', bg: '#f6eedb', how: 'Hold 100 gold at once',               test: () => (state.feats.bestGold || 0) >= 100 },
  { id: 'skull',   name: 'Jinx Skull',    art: 'e-skull',         bg: '#9aa3a8', how: 'Burn 10 jinx cards',                  test: () => (state.stats.jinxBurned || 0) >= 10 },
  { id: 'trophy',  name: 'Blue Ribbon',   art: 'e-trophy',        bg: '#2a7ab0', how: 'Beat 5 challenges',                   test: () => chWins() >= 5 },
  { id: 'king',    name: 'The King',      art: 's-cards-seven',   bg: '#efe4cb', how: 'Hold a royal flush in your hand',     test: () => !!state.feats.h_royal },
  { id: 'dice',    name: 'Lucky Pair',    art: 's-dice-seven',    bg: '#f6eedb', how: 'Win at Double or Nothing',            test: () => (state.feats.gambleWin || 0) >= 1 },
  { id: 'moon',    name: 'Night Shift',   art: 'e-moon',          bg: '#26304f', how: 'Play between midnight and 4 in the morning', test: () => !!state.feats.night },
  { id: 'letter',  name: 'Love, Wil',     art: 'e-letter',        bg: '#e98f7a', how: 'Read 10 chapters of the story',       test: () => (state.story || []).length >= 10 },
  { id: 'news',    name: 'Extra! Extra!', art: 'e-book',          bg: '#cfc2a4', how: 'An odd job with the Pier Gazette',    test: () => (state.feats.gazette || 0) >= 100 },
  { id: 'bolt',    name: 'Speed Demon',   art: 'e-bolt',          bg: '#e0a412', how: 'An odd job against the clock',        test: () => !!state.feats.speedrun },
  { id: 'gift',    name: 'Regular',       art: 'e-gift',          bg: '#c8402a', how: 'Collect 30 daily bonuses',            test: () => dailyTotal() >= 30 },
  { id: 'frame',   name: 'Gallery',       art: 'e-frame',         bg: '#efe4cb', how: 'Frame 10 cards',                      test: () => Object.keys(state.framed || {}).length >= 10 },
  { id: 'pearl',   name: 'Pearl',         art: 's-pier-diamond',  bg: '#5fb3c9', how: 'Collect a misprint card',             test: () => misprintKinds() >= 1 },
  { id: 'nest',    name: 'Full Nest',     art: 's-pier-seven',    bg: '#9aa3a8', how: 'A million gulls in the roost',        test: () => (state.feats.bestGulls || 0) >= 1e6 },
  { id: 'vault',   name: 'Cracked Vault', art: 'e-lock',          bg: '#2e6b4f', how: 'Break the bank',                      test: () => (state.stats.breaks || 0) >= 1 },
  // Crown shop (Dec 18): stickers you buy with crowns under Shop > Cosmetics. Yours for good, through every reset.
  { id: 'lemon',   name: 'Sour Luck',     art: 's-lemon',         bg: '#e0a412', cost: 1000 },
  { id: 'snake',   name: 'Snake Eyes',    art: 's-dice-cherry',   bg: '#efe4cb', cost: 1000 },
  { id: 'bell',    name: 'Last Call',     art: 's-bell',          bg: '#c8402a', cost: 1100 },
  { id: 'shell',   name: 'Seashell',      art: 's-pier-cherry',   bg: '#e98f7a', cost: 1100 },
  { id: 'ticket',  name: 'Pier Ticket',   art: 'e-ticket',        bg: '#e0a412', cost: 1200 },
  { id: 'spade',   name: 'Black Spade',   art: 's-cards-bell',    bg: '#9aa3a8', cost: 1300 },
  { id: 'buoy',    name: 'Buoy',          art: 's-pier-bell',     bg: '#5fb3c9', cost: 1300 },
  { id: 'wrench',  name: 'Teo\'s Wrench', art: 's-foundry-bell',  bg: '#cfc2a4', cost: 1400 },
  { id: 'queen',   name: 'The Queen',     art: 's-cards-diamond', bg: '#e98f7a', cost: 1500 },
  { id: 'boxcars', name: 'Boxcars',       art: 's-dice-diamond',  bg: '#c8402a', cost: 1600 },
  { id: 'chip',    name: 'High Roller',   art: 'e-chip',          bg: '#2e6b4f', cost: 1800 },
  { id: 'ice',     name: 'Ice Cold',      art: 's-diamond',       bg: '#26304f', cost: 2000 },
];

// Card backs: the back of every card in your deck (Cards tab and the deck pile)
const CARD_BACKS = [
  { id: 'red',     name: 'Tomato Diamond', how: 'Yours from the start',                test: () => true },
  { id: 'ink',     name: 'Ink Lattice',    how: 'Go through the deck 25 times',        test: () => (state.stats.rounds || 0) >= 25 },
  { id: 'gull',    name: 'Gull Crest',     how: 'Read 10 chapters of the story',        test: () => (state.story || []).length >= 10 },
  { id: 'news',    name: 'Newsprint',      how: 'An odd job with the Pier Gazette',     test: () => (state.feats.gazette || 0) >= 100 },
  { id: 'check',   name: 'Mustard Check',  how: 'Collect 10 different foil cards',      test: () => foilKinds() >= 10 },
  { id: 'smudge',  name: 'Black Smudge',   how: 'Burn 50 jinx cards',                   test: () => (state.stats.jinxBurned || 0) >= 50 },
  { id: 'leaf',    name: 'Gold Leaf',      how: 'Gild 1,000 reels',                     test: () => state.stats.gilds >= 1000 },
  { id: 'wil',     name: 'Wil\'s Monogram', how: 'Finish the story',                     test: () => everWon() },
  // Crown shop (Dec 18): bought with crowns under Shop > Cosmetics
  { id: 'stripe',  name: 'Candy Stripe',   cost: 1500 },
  { id: 'dots',    name: 'Mustard Dots',   cost: 1800 },
  { id: 'waves',   name: 'Pier Waves',     cost: 2000 },
  { id: 'plaid',   name: 'Foundry Plaid',  cost: 2500 },
  { id: 'sunburst', name: 'Sunburst',      cost: 3000 },
  { id: 'vane',    name: 'Vane Stripes',   cost: 4000 },
];
// Stickers and card backs for sale in the Crown shop, cheapest first
const LOOK_SHOP = STICKERS.filter((x) => x.cost).map((x) => ({ kind: 'sticker', it: x }))
  .concat(CARD_BACKS.filter((x) => x.cost).map((x) => ({ kind: 'back', it: x })))
  .sort((a, b) => a.it.cost - b.it.cost);

// Machine looks you can't buy: each one is earned (see also the Gilded Gull for every achievement)
SKINS.push(
  { id: 'foil',    name: 'Foil Press',     cost: 0, earned: true, how: '15 different foil cards', c1: '#9aa3a8', c2: '#6f777c', trim: '#c8402a', test: () => foilKinds() >= 15 },
  { id: 'jinxed',  name: 'Jinxed',         cost: 0, earned: true, how: 'Burn 100 jinx cards',     c1: '#3a332b', c2: '#211c16', trim: '#7a4fa0', test: () => (state.stats.jinxBurned || 0) >= 100 },
  { id: 'hatter',  name: 'Paper Hat',      cost: 0, earned: true, how: '10 odd jobs (achievements)', c1: '#efe4cb', c2: '#cfc2a4', trim: '#c8402a', test: () => typeof ACHIEVEMENTS !== 'undefined' && ACHIEVEMENTS.filter((a) => a.cat === 'meme' && state.ach[a.id]).length >= 10 },
  { id: 'vaultgreen', name: 'Vault Green', cost: 0, earned: true, how: 'Break the bank',          c1: '#2e6b4f', c2: '#173628', trim: '#f0c419', test: () => (state.stats.breaks || 0) >= 1 },
  { id: 'pierlights', name: 'Pier Lights', cost: 0, earned: true, how: 'Finish the story',        c1: '#1b3f5e', c2: '#10263a', trim: '#f0c419', test: () => everWon() },
);
SKINS.find((k) => k.id === 'gull').how = 'Every achievement';
