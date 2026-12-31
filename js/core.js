'use strict';
// ===========================================================================
// Game state and rules (no DOM here, except calls into ui.js hooks)
// ===========================================================================
function freshRun(s) {
  const extra = s ? (s.vault.headstart || 0) : 0;
  const bank = s ? (s.chipShop.bankroll || 0) : 0;
  return {
    money: CONFIG.bankroll(bank),
    rows: [{ reels: Array(1 + extra).fill(1), gold: Array(1 + extra).fill(0) }],
    speedLvl: s ? 1 : 0, // 0 = the very first run, on the lever; after a cash-out autospin is on
    hand: [],             // cards drawn this round through the deck
    rounds: 0,            // full rounds through the deck this run
    suitStack: [0, 0, 0, 0],
    drawsRun: 0,
    pendingDraws: 0,
    offer: null,
    burned: [],
    burnCount: 0,
    extraChoice: 0,
    pitSec: 0,
    foilHand: [],         // casino cards in hand that came out as foil
    meter: 0,
    earned: 0,            // coins earned this run: chips on cash-out come from this
    chipBonus: s ? s.chipBonus : 0,
    runStart: Date.now(),
    chTimed: false,       // this run already set a challenge time
    peakRate: 0,          // best chips per minute seen this run (for the Night Manager)
    dropSec: 0,
    freeSpins: 0, freeMult: 1, freeExtra: 0, // free spins end with the run; freeExtra = won during this round
  };
}

function newState() {
  const s = {
    chips: 0, chipsThisSmelt: 0, chipShop: {}, ladder: 0, lastEarned: 0,
    gold: 0, vault: {}, perks: {},
    shards: 0, sockets: [], gems: [], gemSeq: 0,
    album: [], framed: {}, frames: 0, cut: [], specOff: {}, deck: null, plan: null, deckSeen: [], cardsNew: [], stakes: 0, mastery: {}, story: [],
    wheelSpins: 1, wheelTimer: 0, tokens: 0, tokenShop: {}, autoWheel: true,
    turboUntil: 0, boostUntil: 0, chipBonus: 0,
    challenge: null, challenges: {},
    wager: null, wagers: { won: 0, best: 0 }, // Harlan's Wager: the last picked handicaps { rules, won }, and the record
    decks: [null, null, null], // saved decks: { name, deck, cut }
    stats: { cashouts: 0, smelts: 0, jackpots: 0, spins: 0, wheelSpins: 0, freeRounds: 0, gilds: 0, bestMoney: 0, bestLevels: 0, bestGemTier: 0, bestChips: 0, draws: 0, rounds: 0, jinxBurned: 0, bestStreak: 0, bestRunMin: 0, bestReels: 0, stakes: 0, mastery: 0, breaks: 0 },
    trophies: {},
    auto: { burn: true, cash: 'off', min: 10, chips: 100, smelt: false }, // settings of the helpers in AUTOS
    notes: 0, tree: {}, smeltsAtBreak: 0, won: 0, piers: [], pastStats: null, night: null, // Bank Notes and the Bank Tree (from breaking the bank, kept forever); won = time the centre node was bought
    // night: the back of the chart, once found (js/nightchart.js). Kept on every pier
    // piers: one { rule, at } per pier opened after a win; pastStats: the counters of the earlier piers
    paths: [], // Foundry Paths picked since the last smelt (option ids)
    gulls: 1, roost: {}, // Gull Roost: the flock (reset by a smelt) and its upgrades (kept)
    chTimes: {}, // fastest minutes to each challenge goal (a record only)
    chV: 2,      // challenge scores are decks (was card draws)
    runs: [], // the last 10 cash-outs: { min, chips, earned, at, ch } (newest first)
    coll: { stickers: [], stickerOn: [], backs: ['red'], back: 'red', foils: {}, misprints: {} }, // Collection (stickers, card backs, card variants)
    ach: {}, feats: {}, // achievements earned (id -> time) and the small counters and flags they read
    daily: { last: '', streak: 0, total: 0, weeks: 0 },
    tabsSeen: {},
    crowns: 0, crownUps: {}, skins: ['classic'], skin: 'classic', symSets: ['fruit'], symSet: 'fruit', ads: { day: '', n: 0, last: 0 }, adUses: { day: '', boost: 0, offline: 0 }, offlinePending: 0, saving: null, mechanicOff: false, autoOff: false,
    lastRolls: [],
    lastSeen: Date.now(),
    created: Date.now(),
  };
  Object.assign(s, freshRun(null));
  return s;
}

let settings = Object.assign({ sound: true, volume: 0.5, music: true, musicVolume: 0.35, musicTrack: 'lounge', floaters: true, confirmCashout: true, numbers: 'short', tutorialDone: false, reduceMotion: false }, (() => {
  try { return JSON.parse(localStorage.getItem(CONFIG.settingsKey)) || {}; } catch (e) { return {}; }
})());
function saveSettings() {
  const raw = JSON.stringify(settings);
  try { localStorage.setItem(CONFIG.settingsKey, raw); } catch (e) { /* storage unavailable */ }
  if (typeof Native !== 'undefined') Native.backup(CONFIG.settingsKey, raw);
}

let state = load() || newState();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'UDc', 'DDc', 'TDc', 'QaDc', 'QiDc', 'SxDc', 'SpDc', 'OcDc', 'NoDc', 'Vg'];
function fmt(n) {
  if (!isFinite(n)) return '∞';
  if (n < 0) return '-' + fmt(-n);
  if (n < 1000) return (n < 9.95 && n % 1 ? n.toFixed(1) : Math.floor(n + 1e-9)).toString();
  if (settings.numbers === 'sci' && n >= 1e6) return n.toExponential(2).replace('+', '');
  if (settings.numbers === 'full' && n < 1e15) return Math.floor(n).toLocaleString('en-US');
  let tier = Math.floor(Math.log10(n) / 3), scaled = n / Math.pow(1000, tier);
  if (scaled >= 999.5) { tier++; scaled = 1; } // 999,999 rounds to 1.00M, not to 1000K
  if (tier >= SUFFIXES.length) return n.toExponential(2).replace('+', '');
  return scaled.toFixed(scaled < 9.995 ? 2 : scaled < 99.95 ? 1 : 0) + SUFFIXES[tier];
}
const fmtMult = (v) => (v < 100 ? v.toFixed(2) : fmt(v));
const pct = (v) => (v * 100 >= 10 ? Math.round(v * 100) : (v * 100).toFixed(1)) + '%';
const fmtTime = (s) => (s >= 3600 ? `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m` : s >= 60 ? `${Math.floor(s / 60)}m ${Math.floor(s % 60)}s` : s > 59 ? '1m 0s' : `${Math.ceil(s)}s`);
const lvl = (shop, id) => (shop && shop[id]) || 0;
// Piers (after the win)
const pierCount = () => (state.piers || []).length;
const pierHas = (id) => (state.piers || []).some((p) => p.rule === id);
const everWon = () => !!state.won || pierCount() > 0;
const pierRulesLeft = () => PIER_RULES.filter((r) => !pierHas(r.id));
// Runs fn with the counters of all piers together: sums, except for the "best" ones
const STAT_MAX = /^(best|stakes|mastery)/;
function addStats(a, b) {
  const out = Object.assign({}, a);
  for (const k of Object.keys(b || {})) if (typeof b[k] === 'number') out[k] = STAT_MAX.test(k) ? Math.max(out[k] || 0, b[k]) : (out[k] || 0) + b[k];
  return out;
}
function lifetime(fn) {
  if (!state.pastStats) return fn();
  const own = state.stats;
  state.stats = addStats(own, state.pastStats);
  try { return fn(); } finally { state.stats = own; }
}
// What moves along to a new pier: achievements, story, collection, looks, crowns and what they bought, daily bonus, records, saved decks, helpers' settings
const PIER_KEEP = ['ach', 'feats', 'story', 'coll', 'crowns', 'crownUps', 'skins', 'skin', 'symSets', 'symSet', 'saving', 'ads', 'adUses', 'daily', 'dailyCh', 'chDaily', 'night', 'chTimes', 'wagers', 'decks', 'auto', 'autoWheel', 'boostUntil', 'created'];
function openPier(rule) {
  if (!state.won || (rule ? !pierRulesLeft().some((r) => r.id === rule) : pierRulesLeft().length)) return false;
  const old = state, s = newState();
  for (const k of PIER_KEEP) if (old[k] !== undefined) s[k] = old[k];
  s.piers = (old.piers || []).concat([{ rule: rule || null, at: Date.now() }]);
  s.pastStats = addStats(old.stats, old.pastStats);
  s.notes = treeFx('pierNotes');
  s.deck = []; s.deckV = 2;
  s.tabsSeen = {};
  for (const id of ['machine', 'guide', 'settings', 'stats', 'story', 'achievements', 'collection', 'shop', 'rewards']) if (old.tabsSeen[id]) s.tabsSeen[id] = true;
  state = s;
  state.deckSeen = SPECIALS.filter(specUnlocked).map((sp) => sp.id);
  buildPocketMap();
  return true;
}
// A hard challenge plays the rules of several challenges at once
const CH_RULES = Object.fromEntries(CHALLENGES.filter((t) => t.rules).map((t) => [t.id, t.rules]));
const inC = (id) => state.challenge === id || (state.challenge === 'wager' && state.wager.rules.includes(id)) || (!!state.challenge && !!CH_RULES[state.challenge] && CH_RULES[state.challenge].includes(id));
// Perks from hard challenges are kept forever, also through smelts
// Achievement bonuses (js/achievements.js): additive per kind; 0 when that file isn't loaded
const achP = (k) => (typeof achPerk === 'function' ? achPerk(k) : 0);
const hasPerk = (id) => !!(state.perks && state.perks[id]);
const hasC = (id) => !!(state.challenges[id] && state.challenges[id].done);
const rand = (n) => Math.floor(Math.random() * n);

// ---------------------------------------------------------------------------
// Reels
// ---------------------------------------------------------------------------
const gIndex = (r, c) => r * CONFIG.maxReels + c;
const reelCount = () => state.rows.reduce((a, row) => a + row.reels.length, 0);
const autoOn = () => state.speedLvl > 0 && !inC('lever');
// The player can pause autospin on the Machine to pull the lever by hand (lever achievements).
// Paused only while playing: time away still pays as if the machine spun on.
const autoSpinning = () => autoOn() && !state.autoOff;
const reelGold = (r, c) => state.rows[r].gold[c] || 0;
const reelCap = (r, c) => CONFIG.goldCap(reelGold(r, c));
const canGild = (r, c) => !inC('nogild') && state.rows[r].reels[c] >= reelCap(r, c);
function milestonesAt(l) {
  const m = CONFIG.milestones, last = m[m.length - 1];
  let n = m.filter((x) => l >= x).length;
  if (l > last) n += Math.floor((l - last) / CONFIG.milestoneEvery);
  return n;
}
function nextMilestone(l) {
  const m = CONFIG.milestones, last = m[m.length - 1];
  const nx = m.find((x) => x > l);
  if (nx) return nx;
  return last + CONFIG.milestoneEvery * (Math.floor((l - last) / CONFIG.milestoneEvery) + 1);
}
function prevMilestone(l) { const m = [0, ...CONFIG.milestones].filter((x) => x <= l); const last = CONFIG.milestones[CONFIG.milestones.length - 1]; return l > last ? last + CONFIG.milestoneEvery * Math.floor((l - last) / CONFIG.milestoneEvery) : m[m.length - 1]; }
function milestoneReached(r, c, n) {
  if (n <= 0) return;
  addMeter(CONFIG.milestoneCardPts * n);
  hook('milestone', r, c, n);
}
const goldMult = () => (hasC('nogild') ? 2.5 : CONFIG.goldMult);
const msMult = () => (inC('flat') ? 1 : hasC('flat') ? 2.5 : CONFIG.milestoneMult);
const reelPower = (r, c) => CONFIG.reelValue(gIndex(r, c)) * state.rows[r].reels[c] * Math.pow(goldMult(), reelGold(r, c)) * Math.pow(msMult(), milestonesAt(state.rows[r].reels[c]));
const totalLevels = () => state.rows.reduce((a, row) => a + row.reels.reduce((x, l) => x + l, 0), 0);
const rowCap = () => CONFIG.maxRows + lvl(state.vault, 'payline');
const maxRows = () => (inC('bandit') ? 1 : rowCap());
const gildReady = () => state.rows.reduce((a, row, r) => a + row.reels.filter((_, c) => canGild(r, c)).length, 0);

function gild(r, c) {
  if (!canGild(r, c)) return false;
  state.rows[r].gold[c] = reelGold(r, c) + 1;
  state.stats.gilds++;
  addMeter(CONFIG.goldCardPts * gemMult(r, 'emerald') * (inHand('finch') ? 2 : 1));
  hook('gild', r, c);
  return true;
}
function gildAll() {
  let n = 0;
  state.rows.forEach((row, r) => row.reels.forEach((_, c) => { if (gild(r, c)) n++; }));
  return n;
}

function nextReel() {
  const n = state.rows.length, last = state.rows[n - 1];
  if (last.reels.length < CONFIG.maxReels) return { r: n - 1, c: last.reels.length };
  if (n < maxRows()) return { r: n, c: 0 };
  return null;
}
function addReel() {
  const nr = nextReel();
  if (nr.c === 0) state.rows.push({ reels: [1], gold: [0] });
  else { state.rows[nr.r].reels.push(1); state.rows[nr.r].gold.push(0); }
  // First run: the machine learns to spin on its own once it has a few reels
  if (state.speedLvl === 0 && reelCount() >= CONFIG.autospinAtReels) { state.speedLvl = 1; scheduleSpin(); hook('autospin'); }
}
const nextReelCost = () => { const nr = nextReel(); return nr ? CONFIG.reelPrice(gIndex(nr.r, nr.c)) : Infinity; };

function levelCost(g, level, k) {
  const gr = inC('heavy') ? 1.25 : hasC('heavy') ? CONFIG.levelGrowth - 0.01 : CONFIG.levelGrowth;
  const c0 = CONFIG.levelBase(g) * Math.pow(gr, level - 1) * treeFx('cost');
  return c0 * (Math.pow(gr, k) - 1) / (gr - 1);
}
function levelsToBuy(r, c, mode) {
  const room = reelCap(r, c) - state.rows[r].reels[c];
  if (room <= 0) return 0;
  // 'next': exactly up to the next ×2 milestone (or the gild cap), all or nothing
  if (mode === 'next') return Math.min(room, Math.max(1, nextMilestone(state.rows[r].reels[c]) - state.rows[r].reels[c]));
  if (mode !== 'max') return Math.min(mode, room);
  const gr = inC('heavy') ? 1.25 : hasC('heavy') ? CONFIG.levelGrowth - 0.01 : CONFIG.levelGrowth;
  const c0 = CONFIG.levelBase(gIndex(r, c)) * Math.pow(gr, state.rows[r].reels[c] - 1) * treeFx('cost');
  return Math.min(room, Math.max(1, Math.floor(Math.log(state.money * (gr - 1) / c0 + 1) / Math.log(gr))));
}
function spend(cost) {
  if (!(state.money >= cost)) return false;
  state.money -= cost;
  return true;
}
function buyLevels(r, c, mode) {
  if (canGild(r, c)) return gild(r, c);
  const k = levelsToBuy(r, c, mode);
  if (!k) return false;
  if (!spend(levelCost(gIndex(r, c), state.rows[r].reels[c], k))) return false;
  const m0 = milestonesAt(state.rows[r].reels[c]);
  state.rows[r].reels[c] += k;
  milestoneReached(r, c, milestonesAt(state.rows[r].reels[c]) - m0);
  return true;
}
function buyReel() {
  if (!nextReel() || !spend(nextReelCost())) return false;
  addReel();
  return true;
}
// Speed and luck are chip upgrades (kept through cash-outs)
const speedLevel = () => (state.speedLvl > 0 ? 1 + lvl(state.chipShop, 'speed') : 0);
const luckLevel = () => lvl(state.chipShop, 'luck');
// The cheapest useful purchase (a level or the next reel)
function cheapestBuy() {
  let best = null;
  const consider = (cost, fn) => { if (!best || cost < best.cost) best = { cost, fn }; };
  state.rows.forEach((row, r) => row.reels.forEach((l, c) => {
    if (l < reelCap(r, c)) consider(levelCost(gIndex(r, c), l, 1), () => { state.rows[r].reels[c]++; milestoneReached(r, c, milestonesAt(l + 1) - milestonesAt(l)); });
  }));
  if (nextReel()) consider(nextReelCost(), addReel);
  return best;
}
function buyCheapest(limit) {
  let n = 0;
  while (n < limit) {
    const b = cheapestBuy();
    if (!b || state.money < b.cost) break;
    state.money -= b.cost; b.fn(); n++;
  }
  return n;
}

// False while an item is maxed or still locked behind something
const shopOpen = (shopKey, it) => !((it.max && lvl(state[shopKey], it.id) >= it.max) || (it.canBuy && !it.canBuy()) || (it.perk && !hasPerk(it.perk)) || (it.needSym && !symOpen(it.needSym === 'wild' ? WILD : SCATTER)));
function buyShop(shopKey, items, currency, id) {
  const it = items.find((i) => i.id === id);
  const shop = state[shopKey];
  const l = lvl(shop, id);
  if (!it || !shopOpen(shopKey, it)) return false;
  const cost = it.cost(l);
  if (state[currency] < cost) return false;
  state[currency] -= cost;
  shop[id] = l + 1;
  if (shopKey === 'tokenShop' && id.startsWith('slot_')) buildPocketMap();
  return true;
}

// Several levels at once: mode is 1, 10 or 'max' (as many as the money pays, at least 1). Returns { k, cost } for the button.
function shopLot(shopKey, it, currency, mode) {
  const l = lvl(state[shopKey], it.id), room = it.max ? it.max - l : Infinity;
  const want = Math.min(room, mode === 'max' ? 500 : mode);
  let k = 0, cost = 0;
  while (k < want) {
    const c = it.cost(l + k);
    if (mode === 'max' && k > 0 && cost + c > state[currency]) break;
    cost += c; k++;
  }
  return { k, cost };
}
function buyShopLot(shopKey, items, currency, id, mode) {
  const it = items.find((i) => i.id === id);
  if (!it || !shopOpen(shopKey, it)) return 0;
  const lot = shopLot(shopKey, it, currency, mode);
  if (state[currency] < lot.cost) return 0;
  let n = 0;
  while (n < lot.k && buyShop(shopKey, items, currency, id)) n++;
  return n;
}
// Buy all: the cheapest upgrade every time, until nothing fits any more. Returns the levels bought.
function buyAllShop(shopKey, items, currency) {
  let n = 0;
  for (; n < 5000; n++) {
    const it = items.filter((i) => shopOpen(shopKey, i)).sort((a, b) => a.cost(lvl(state[shopKey], a.id)) - b.cost(lvl(state[shopKey], b.id)))[0];
    if (!it || !buyShop(shopKey, items, currency, it.id)) break;
  }
  return n;
}

// ---------------------------------------------------------------------------
// Cards
// ---------------------------------------------------------------------------
// Card ids: 0-51 number cards, 100-199 jinx cards, 200+ casino cards (copy k of a casino card = its id + k × COPY)
const JINX = 100, SPEC = 200, COPY = 1000;
const cardSuit = (c) => Math.floor(c / 13);
const cardRank = (c) => (c % 13) + 2;
const isJinx = (c) => c >= JINX && c < SPEC;
const isSpec = (c) => c >= SPEC;
const isNormal = (c) => c >= 0 && c < 52;
const specOf = (c) => SPECIALS[(c - SPEC) % COPY];
const specId = (id, k = 0) => SPEC + SPECIALS.findIndex((x) => x.id === id) + k * COPY;
const cardLabel = (c) => (isJinx(c) ? '☠️ Jinx' : isSpec(c) ? `${specOf(c).icon} ${specOf(c).name}` : RANKS[c % 13] + SUITS[cardSuit(c)].icon);
const normalHand = () => state.hand.filter(isNormal);
const jinxInHand = () => state.hand.filter(isJinx).length;
// Casino cards in hand, counted per card id. Cached: the hand only changes by push/splice or a new array.
let handMemo = { arr: null, len: -1, n: {} };
function handCounts() {
  if (handMemo.arr !== state.hand || handMemo.len !== state.hand.length) {
    const n = {};
    for (const c of state.hand) if (isSpec(c)) { const id = specOf(c).id; n[id] = (n[id] || 0) + 1; }
    handMemo = { arr: state.hand, len: state.hand.length, n };
  }
  return handMemo.n;
}
const inHandN = (id) => handCounts()[id] || 0;
const inHand = (id) => inHandN(id) > 0;
const riskyInHand = () => SPECIALS.filter((sp) => sp.risky && inHand(sp.id)).length;
const cardNeed = (n = state.drawsRun) => CONFIG.cardNeed(n) * Math.pow(0.85, lvl(state.vault, 'dealer')) * deckWeight();
// A deck above its minimum is heavier: every extra card makes a draw a little costlier (big decks are a choice, not free)
const deckWeight = () => Math.pow(1 + CONFIG.deckWeight, Math.max(0, deckCount() - deckMin()));
const jinxPerRound = () => (pierHas('dealer') ? 0 : 1) * Math.max(0, 2 - lvl(state.chipShop, 'charm') - (inDeck('ward') ? 1 : 0));
const jinxInDeck = () => Math.min(SPEC - JINX, Math.max(0, state.rounds - 1) * jinxPerRound() + (inDeck('idol') && !pierHas('dealer') ? 2 * state.rounds : 0)); // jinx ids stay below SPEC
function specUnlocked(sp) {
  const u = sp.unlock;
  if (u.ch) return !!state.challenges[u.ch];
  if (u.night) return nightDone(u.night);
  if (u.daily) return dailyTotal() >= u.daily;
  if (u.trophy) return (state.trophies[u.trophy] || 0) >= u.tier;
  if (u.ach) return !!(state.ach && state.ach[u.ach]);
  if (u.weeks) return ((state.daily && state.daily.weeks) || 0) >= u.weeks;
  if (u.streak) return (state.stats.bestStreak || 0) >= u.streak;
  if (u.chWins) return chWins() >= u.chWins;
  if (u.shop) return lvl(state[u.shop] || {}, u.id) >= u.n || (state.deckSeen || []).indexOf(sp.id) >= 0; // stays after a smelt resets the shop
  if (u.foils) return foilKinds() >= u.foils;
  if (u.stickers) return ((state.coll && state.coll.stickers) || []).length >= u.stickers;
  if (u.story) return (state.story || []).includes(u.story);
  return (state.stats[u.stat] || 0) >= u.n;
}
const chWins = () => Object.values(state.challenges || {}).filter((t) => t && t.done).length;
function specUnlockText(sp) {
  const u = sp.unlock;
  if (u.ch) return `Play the challenge ${CHALLENGES.find((t) => t.id === u.ch).name} once`;
  if (u.night) return u.night === 'lantern' ? 'Light the lantern on the back of the chart' : `Finish ${nightFound(u.night) ? CONSTELLATIONS.find((c) => c.id === u.night).name : 'a constellation you have not found yet'}`;
  if (u.daily) return `Collect ${fmt(u.daily)} daily bonuses (${fmt(dailyTotal())})`;
  if (u.ach) { const a = typeof ACHIEVEMENTS !== 'undefined' && ACHIEVEMENTS.find((x) => x.id === u.ach); return a ? (a.secret && !state.ach[a.id] ? 'Earn a secret achievement' : `Earn the achievement ${a.name}: ${a.desc}`) : 'Earn an achievement'; }
  if (u.weeks) return `Claim day 7 of the daily bonus streak${u.weeks > 1 ? ` ${u.weeks} times` : ''}`;
  if (u.streak) return `Collect the daily bonus ${u.streak} days in a row (best ${state.stats.bestStreak || 0})`;
  if (u.chWins) return `Beat ${u.chWins} challenges (${chWins()})`;
  if (u.shop) return `Buy ${u.what} up to level ${u.n} (${lvl(state[u.shop] || {}, u.id)})`;
  if (u.foils) return `Collect ${u.foils} different foil cards (${foilKinds()})`;
  if (u.stickers) return `Collect ${u.stickers} stickers (${((state.coll && state.coll.stickers) || []).length})`;
  if (u.story) { const i = STORY.findIndex((c) => c.id === u.story); return `Read chapter ${i + 1} of the story`; }
  if (!u.trophy) return `After ${fmt(u.n)} ${u.what} (${fmt(state.stats[u.stat] || 0)})`;
  const tr = TROPHIES.find((x) => x.id === u.trophy);
  return `Trophy ${tr.name} tier ${u.tier}: ${fmt(tr.tiers[u.tier - 1])} ${tr.what} (${fmt(tr.val())})`;
}
// Deck building (Dec 17, like the original's card decks): the deck holds at least deckMin() cards you chose, number cards
// and casino cards together (jinx cards don't count), and has no upper limit. Take number cards out (state.cut) to make room,
// add casino cards, also copies of the same card (state.deck lists one id per copy), or let the deck grow as big as you like.
const deckMin = () => Math.max(1, CONFIG.deckMin - 4 * lvl(state.vault, 'scissors'));
const copyCap = () => CONFIG.deckCopies + lvl(state.chipShop, 'sleeves') + lvl(state.vault, 'deckbox');
const specById = (id) => SPECIALS.find((x) => x.id === id);
// Deck changes wait for the next run (Pascal, Dec 18): the deck you play stays as it is until a cash-out (or any
// other reset that starts a new run). Edits go to state.plan, a copy that becomes the deck then; null = no changes.
// The readers below take d = { deck, cut }: the deck in play by default, or nextDeck() for the planned one.
const liveDeck = () => ({ deck: state.deck || [], cut: state.cut });
const nextDeck = () => state.plan || liveDeck();
const copiesOf = (id, d = liveDeck()) => d.deck.filter((x) => x === id).length;
const inDeck = (id, d = liveDeck()) => d.deck.includes(id);
// Cached briefly: card draws ask for the deck size on every spin, and late decks hold hundreds of cards
let specMemo = { deck: null, n: -1, at: 0, out: null, last: null };
function specsInDeck() {
  const d = state.deck || [], now = Date.now();
  if (specMemo.deck === d && specMemo.n === d.length && specMemo.last === d[d.length - 1] && now - specMemo.at < 500 && now >= specMemo.at) return specMemo.out;
  const out = specsInDeckNow();
  specMemo = { deck: d, n: d.length, at: now, out, last: d[d.length - 1] };
  return out;
}
function specsInDeckNow(list = state.deck || []) {
  const seen = {}, out = [];
  for (const id of list) {
    const sp = specById(id);
    if (!sp || !specUnlocked(sp)) continue;
    const k = seen[id] || 0; seen[id] = k + 1;
    out.push(specId(id, k));
  }
  return out;
}
const numbersInDeck = (d = liveDeck()) => 52 - d.cut.length;
// the cards you chose (no jinx), in play or in d
const deckCount = (d) => (d && d.deck !== state.deck ? numbersInDeck(d) + specsInDeckNow(d.deck).length : numbersInDeck() + specsInDeck().length);
// Reports newly unlocked cards, keeps copies within the cap and both decks at their minimum. Returns new unlocks.
// New cards never join the deck by themselves (Pascal, Dec 18): adding one is always the player's choice in Cards.
function syncDeck() {
  if (!Array.isArray(state.deck)) {
    state.deck = SPECIALS.filter((sp) => specUnlocked(sp) && !sp.risky && !state.specOff[sp.id]).map((sp) => sp.id);
    state.deckSeen = SPECIALS.filter(specUnlocked).map((sp) => sp.id);
    state.deckV = 2;
  }
  if (state.deckV !== 2) { // saves from the slot deck: every unlocked card that had no room joins now
    for (const sp of SPECIALS) if (specUnlocked(sp) && !sp.risky && !inDeck(sp.id)) state.deck.push(sp.id);
    state.deckV = 2;
  }
  const decks = state.plan ? [liveDeck(), state.plan] : [liveDeck()];
  const fresh = SPECIALS.filter((sp) => specUnlocked(sp) && !state.deckSeen.includes(sp.id));
  for (const sp of fresh) { state.deckSeen.push(sp.id); if (state.cardsNew.indexOf(sp.id) < 0) state.cardsNew.push(sp.id); }
  const cap = copyCap();
  for (const d of decks) {
    const n = {};
    const kept = d.deck.filter((id) => (n[id] = (n[id] || 0) + 1) <= cap);
    if (kept.length !== d.deck.length) d.deck.splice(0, d.deck.length, ...kept);
    while (deckCount(d === decks[0] ? undefined : d) < deckMin() && d.cut.length) d.cut.pop();
  }
  if (fresh.length) hook('cardUnlock', fresh);
  return fresh;
}
// The planned deck, made on the first edit
function editPlan() {
  syncDeck();
  if (!state.plan) state.plan = { deck: state.deck.slice(), cut: state.cut.slice() };
  return state.plan;
}
const sameList = (a, b) => a.length === b.length && a.slice().sort().join() === b.slice().sort().join();
// After an edit: a plan that ended up the same as the deck in play is no plan
function tidyPlan() { const p = state.plan; if (p && sameList(p.deck, state.deck) && sameList(p.cut, state.cut)) state.plan = null; }
const planPending = () => { tidyPlan(); return !!state.plan; };
function dropPlan() { const had = !!state.plan; state.plan = null; return had; }
// Saved decks: three slots with a whole deck each. Loading one is a deck change like any other: it starts with the next run.
function saveDeckSlot(i, name) {
  const d = nextDeck();
  state.decks[i] = { name: String(name || '').trim().slice(0, 14) || `Deck ${i + 1}`, deck: d.deck.slice(), cut: d.cut.slice() };
}
function loadDeckSlot(i) {
  const s = state.decks[i];
  if (!s) return false;
  const p = editPlan();
  p.deck = s.deck.filter((id) => { const sp = specById(id); return sp && specUnlocked(sp); });
  p.cut = s.cut.slice();
  syncDeck(); // copy cap and minimum may have changed since
  tidyPlan();
  return true;
}
const slotInUse = (i) => { const s = state.decks[i], d = nextDeck(); return !!s && sameList(s.deck, d.deck) && sameList(s.cut, d.cut); };
// New run: the planned deck becomes the deck
function applyPlan() {
  if (!state.plan) return false;
  state.deck = state.plan.deck; state.cut = state.plan.cut; state.plan = null;
  return true;
}
function addCard(id) {
  const sp = specById(id);
  if (!sp || !specUnlocked(sp)) return false;
  const p = editPlan();
  if (copiesOf(id, p) >= copyCap()) return false;
  p.deck.push(id);
  state.cardsNew = state.cardsNew.filter((x) => x !== id);
  tidyPlan();
  return true;
}
function removeCard(id) {
  const p = editPlan();
  if (!inDeck(id, p)) return false;
  if (deckCount(p) - 1 < deckMin()) { // at the minimum the best number card you took out comes back in its place
    if (!p.cut.length) return false;
    const back = p.cut.reduce((a, c) => (cardRank(c) > cardRank(a) ? c : a));
    p.cut = p.cut.filter((c) => c !== back);
  }
  p.deck.splice(p.deck.lastIndexOf(id), 1);
  tidyPlan();
  return true;
}
// One tap: in the deck → out (all copies), out → in (one copy)
function toggleDeck(id) {
  const p = editPlan();
  if (!inDeck(id, p)) return addCard(id);
  if (deckCount(p) - copiesOf(id, p) < deckMin()) return false;
  p.deck = p.deck.filter((x) => x !== id);
  tidyPlan();
  return true;
}
function deckIds() {
  const cut = new Set(state.cut);
  const ids = [];
  for (let c = 0; c < 52; c++) if (!cut.has(c)) ids.push(c);
  ids.push(...specsInDeck());
  for (let k = 0; k < jinxInDeck(); k++) ids.push(JINX + k);
  return ids;
}
const deckSize = () => deckIds().length;
function deckLeft() {
  const held = new Set(state.hand.concat(state.burned));
  return deckIds().filter((c) => !held.has(c));
}
const jinxLeft = () => deckLeft().filter(isJinx).length;
const burnCost = () => (inHand('jester') ? 0 : 25 * Math.pow(2, state.burnCount));
const choiceCount = () => 1 + (hasRung('choice2') ? 1 : 0) + (hasRung('choice3') ? 1 : 0) + (state.extraChoice > 0 ? 1 : 0);

function handSuitSum(suit) {
  let sum = 0, n = 0;
  const low = inHand('lowball');
  for (const c of state.hand) if (isNormal(c) && cardSuit(c) === suit) { sum += low && cardRank(c) <= 5 ? 10 : cardRank(c); n++; }
  return n === 13 ? sum * 2 : sum; // a full suit in hand counts double
}
const suitsOff = () => inC('sleeve') || inHand('hidden') || inHand('mirror');
function suitSum(suit) {
  if (suitsOff()) return 0;
  let framed = 0;
  for (const [c, n] of Object.entries(state.framed)) if (cardSuit(+c) === suit) framed += cardRank(+c) * n;
  return handSuitSum(suit) + (state.suitStack[suit] || 0) + framed;
}

function hasStraight(ranks) {
  const r = new Set(ranks);
  if (r.has(14)) r.add(1);
  for (let top = 14; top >= 5; top--) {
    let ok = true;
    for (let k = 0; k < 5; k++) if (!r.has(top - k)) { ok = false; break; }
    if (ok) return top;
  }
  return 0;
}
function bestHand(cards) {
  const H = (id) => HANDS.find((h) => h.id === id);
  if (!cards.length) return H('high');
  const bySuit = [[], [], [], []], rankCount = {};
  for (const c of cards) { bySuit[cardSuit(c)].push(cardRank(c)); rankCount[cardRank(c)] = (rankCount[cardRank(c)] || 0) + 1; }
  let sf = 0;
  for (const ranks of bySuit) if (ranks.length >= 5) sf = Math.max(sf, hasStraight(ranks));
  if (sf === 14) return H('royal');
  if (sf) return H('sflush');
  const counts = Object.values(rankCount).sort((a, b) => b - a);
  if (counts[0] >= 4) return H('four');
  if (counts[0] >= 3 && counts[1] >= 2) return H('full');
  if (bySuit.some((s) => s.length >= 5)) return H('flush');
  if (hasStraight(Object.keys(rankCount).map(Number))) return H('straight');
  if (counts[0] >= 3) return H('three');
  if (counts[0] >= 2 && counts[1] >= 2) return H('twopair');
  if (counts[0] >= 2) return H('pair');
  return H('high');
}

function addMeter(pts) { if (pts) addMeterRaw(pts * meterMult()); }
function addMeterRaw(pts) {
  state.meter += pts;
  let guard = 0;
  while (state.meter >= cardNeed() && guard++ < 60) {
    state.meter -= cardNeed();
    state.drawsRun++;
    state.pendingDraws++;
  }
  processDraws();
}
const cardScore = (c) => (isJinx(c) ? -1 : isSpec(c) ? 20 : cardRank(c));
function processDraws() {
  syncDeck();
  let guard = 0;
  while (state.pendingDraws > 0 && !state.offer && guard++ < 60) {
    const left = deckLeft();
    if (!left.length) {
      if (state.hand.length) { finishRound(); continue; } // e.g. the last undrawn casino card was taken out of the deck
      state.pendingDraws = 0; break;
    }
    const k = Math.min(choiceCount(), left.length);
    const pick = [];
    while (pick.length < k) pick.push(left.splice(rand(left.length), 1)[0]);
    state.pendingDraws--;
    if (state.extraChoice > 0) state.extraChoice--;
    if (k === 1 || pick.every(isJinx)) takeCard(pick[0]);
    else if (hasRung('autopick')) takeCard(pick.reduce((a, c) => (cardScore(c) > cardScore(a) ? c : a)));
    else { state.offer = pick; state.offerAt = Date.now(); hook('offer'); }
  }
}
function chooseCard(c) {
  if (!state.offer || !state.offer.includes(c)) return;
  const scores = state.offer.map(cardScore);
  if (Math.min(...scores) < Math.max(...scores) && cardScore(c) === Math.min(...scores)) feat('worst');
  state.offer = null;
  takeCard(c);
  processDraws();
  hook('offer');
}
function takeCard(c) {
  const before = bestHand(normalHand());
  state.hand.push(c);
  state.stats.draws = (state.stats.draws || 0) + 1;
  if (wheelOpen() && !inHand('spoke')) addSpins(1); // the wheel gets spins from cards and time
  if (isJinx(c)) hook('card', { jinx: true, label: cardLabel(c) });
  else if (isSpec(c)) {
    const id = specOf(c).id, variant = rollVariant(c);
    let text = onSpecialDraw(id);
    if (variant === 'foil' && ON_DRAW.has(id)) text += ', and again (foil): ' + onSpecialDraw(id);
    if (ON_DRAW.has(id)) state.lastSpec = id;
    hook('card', { special: true, id, label: cardLabel(c), text, variant });
  }
  else {
    const isNew = !state.album.includes(c);
    if (isNew) state.album.push(c);
    const after = bestHand(normalHand());
    flag('h_' + after.id);
    hook('card', { label: cardLabel(c), card: c, isNew, hand: after.mult > before.mult ? after : null });
  }
  if (deckLeft().length === 0) finishRound();
}
function finishRound() {
  state.suitStack = [0, 1, 2, 3].map((s) => (state.suitStack[s] || 0) + handSuitSum(s));
  const key = inHand('key'), heir = inHand('heirloom'), finale = inHand('finale');
  if (finale) { earn(Math.max(500, incomePerSec() * 900)); addSpins(3); feat('finales'); }
  state.rounds++;
  state.stats.rounds = (state.stats.rounds || 0) + 1;
  state.hand = [];
  state.foilHand = [];
  state.burned = [];
  state.pitSec = 0;
  state.glassSec = 0;
  if (key) state.gold += 1;
  if (heir) state.frames += 1;
  hook('round', { key, heir, finale });
}
function onSpecialDraw(id) {
  switch (id) {
    case 'croupier': addSpins(2); return '+2 wheel spins';
    case 'chip': { const v = Math.max(50, incomePerSec() * 60); earn(v); return `+${fmt(v)} coins`; }
    case 'generous': state.extraChoice += 3; return 'your next 3 draws offer 1 extra card';
    case 'tablecash':
      state.freeMult = state.freeSpins ? Math.max(state.freeMult, 3) : 3;
      state.freeSpins += 3; scheduleSpin(); return '3 free spins at ×3';
    case 'shuffle': state.meter += 0.5 * cardNeed(); return 'card meter +50%';
    case 'burner': state.turboUntil = Math.max(Date.now(), state.turboUntil) + 60e3; return `turbo ×${turboMult().toFixed(1)} for 60s`;
    case 'mint': { const v = Math.max(100, incomePerSec() * 180); earn(v); return `+${fmt(v)} coins`; }
    case 'sidebet': state.chipBonus += 0.05; return '+5% chips on your next cash-out';
    case 'jar': state.tokens += 10; return '+10 tokens';
    case 'spinner': addSpins(4); return '+4 wheel spins';
    case 'encore':
      state.freeMult = state.freeSpins ? Math.max(state.freeMult, 2) : 2;
      state.freeSpins += 5; scheduleSpin(); return '5 free spins at ×2';
    case 'leaf': {
      let n = 0;
      state.rows.forEach((row, r) => row.reels.forEach((l, c) => {
        const k = Math.max(0, Math.min(10, reelCap(r, c) - l));
        if (k) { row.reels[c] += k; n += k; milestoneReached(r, c, milestonesAt(l + k) - milestonesAt(l)); }
      }));
      return `+${n} free levels`;
    }
    case 'cutter': state.shards += 1; return '+1 gem shard';
    case 'vaultdoor': state.gold += 2; return '+2 gold';
    case 'pickpocket': { const n = 3 * state.hand.length; state.tokens += n; state.meter = Math.max(0, state.meter - 0.25 * cardNeed()); return `+${n} tokens, card meter −25%`; }
    case 'gamble':
      if (Math.random() < 0.5) { const v = Math.max(500, incomePerSec() * 600); earn(v); feat('gambleWin'); return `Won: +${fmt(v)} coins`; }
      if (state.money > 1e12) flag('farm');
      state.money = state.money / 2; feat('gambleLoss'); return 'Lost: half your coins are gone';
    case 'echo': {
      const last = state.lastSpec;
      if (!last || last === 'echo' || !ON_DRAW.has(last)) return 'nothing to repeat yet';
      feat('echoes'); return `${specById(last).name} again: ${onSpecialDraw(last)}`;
    }
    case 'coffee': addSpins(1); state.meter += 0.25 * cardNeed(); return '+1 wheel spin, card meter +25%';
    default: { const sp = specById(id); return sp.gain ? applyGain(sp.gain) : sp.desc; }
  }
}
// Casino cards that do something when drawn (Echo can repeat these)
const ON_DRAW = new Set(['croupier', 'chip', 'generous', 'tablecash', 'shuffle', 'burner', 'mint', 'sidebet', 'jar', 'spinner', 'encore', 'leaf', 'cutter', 'vaultdoor', 'coffee', 'pickpocket', 'gamble']);
for (const sp of SPECIALS) if (sp.gain) ON_DRAW.add(sp.id);
// Time-based card effects; called every tick with the seconds passed
function tickHand(dt) {
  const d = Math.min(5, dt);
  if (inHand('pitboss')) state.pitSec += d;
  if (inHand('hourglass')) {
    state.glassSec = (state.glassSec || 0) + d;
    while (state.glassSec >= 600) { state.glassSec -= 600; state.shards += 1; }
  }
}
const pitBonus = () => (inHand('pitboss') ? Math.min(0.4, 0.02 * Math.floor(state.pitSec / 60)) : 0);
function burnJinx() {
  const c = state.hand.find(isJinx);
  if (c === undefined || state.tokens < burnCost()) return false;
  state.tokens -= burnCost();
  state.burnCount++;
  state.stats.jinxBurned = (state.stats.jinxBurned || 0) + 1;
  state.hand.splice(state.hand.indexOf(c), 1);
  state.burned.push(c);
  return true;
}
// Take a number card out of the planned deck (or put it back). The deck has to stay at its minimum.
function toggleCut(c) {
  if (!isNormal(c)) return false;
  const p = editPlan();
  if (p.cut.includes(c)) { p.cut = p.cut.filter((x) => x !== c); tidyPlan(); return true; }
  if (deckCount(p) - 1 < deckMin()) return false;
  p.cut.push(c);
  tidyPlan();
  return true;
}
// Many at once: take out every number card that passes test (as far as the minimum allows), or put them all back
function cutWhere(test) {
  let n = 0;
  for (let c = 0; c < 52; c++) if (test(c) && !nextDeck().cut.includes(c) && toggleCut(c)) n++;
  return n;
}
// Take out the weakest number cards until the planned deck is at its minimum
function trimDeck() {
  let n = 0;
  const low = Array.from({ length: 52 }, (_, c) => c).filter((c) => !nextDeck().cut.includes(c)).sort((a, b) => cardRank(a) - cardRank(b));
  for (const c of low) { if (!toggleCut(c)) break; n++; }
  return n;
}
function uncutAll() { const p = editPlan(), n = p.cut.length; p.cut = []; tidyPlan(); return n; }
function frameCard(c) {
  if (!(state.frames > 0) || !isNormal(c) || !state.album.includes(c)) return false;
  state.frames--;
  state.framed[c] = (state.framed[c] || 0) + 1;
  return true;
}

// ---------------------------------------------------------------------------
// Multipliers
// ---------------------------------------------------------------------------
// Each income factor with a label, so the UI can explain where income comes from
function incomeFactors() {
  const albumPer = CONFIG.albumBonus * (1 + lvl(state.vault, 'album'));
  const f = [
    ['House Edge', Math.pow(2, lvl(state.chipShop, 'house'))],
    ['Golden Reels', Math.pow(3, lvl(state.vault, 'golden'))],
    ['Hearts', 1 + 0.04 * suitSum(0)],
    [`Poker hand (${bestHand(normalHand()).name})`, pokerMult()],
    ['Deck rounds', 1 + CONFIG.roundBonus * state.rounds],
    ['Jinx cards', Math.pow(inHand('blackcat') ? 0.6 : 0.8, jinxInHand())],
    ['Album', 1 + albumPer * state.album.length],
    ['Turbo', Date.now() < state.turboUntil ? turboMult() : 1],
    ['Ad Boost', boostNow()],
    ['Lucky Charm', 1 + 0.1 * lvl(state.crownUps, 'charm')],
    ['High Tide', pierHas('tide') ? 10 : 1],
    ['Challenge', inC('house') ? 0.01 : 1],
    ['Gem traits', 1 + traitSum('coin')],
    ['Trophies', 1 + trophyBoost('income')],
    ['Pit Boss', 1 + pitBonus()],
    ['Night Banker', inHand('banker') ? 1 + Math.min(0.6, 0.03 * state.hand.length) : 1],
    ['Royal Seal', inHand('seal') && !inC('sleeve') && !inHand('hidden') ? 1.5 : 1],
    ['Golden Day', eventOn('golden') ? 1.5 : 1],
    ['High Stakes', Math.pow(STAKES.income, state.stakes || 0)],
    ['Rush Hour', (inC('rush') ? 3 : 1) * (hasC('rush') ? 1.5 : 1)],
    ['Living Legend', inHand('legend') ? 2 : 1],
    ['VIP Table', Math.pow(2, lvl(state.chipShop, 'vip'))],
    ['Golden Goose', inHand('goose') ? 1.75 : 1],
    ["Regular's Key", inHand('regular') ? 1.5 : 1],
    ['Anniversary', inHand('anniv') ? 2 : 1],
    ...deckCardFactors(),
    ...fxCardFactors(),
    ['Gull Roost', gullMult()],
    ['Bank Tree', treeFx('income')],
    ['Foundry Paths', pathFx('income') * pathFx('slow')],
    ['Achievements', 1 + achP('income')],
  ];
  return f.filter(([, v]) => Math.abs(v - 1) > 1e-9);
}
// The deck builder cards (Dec 17) that change income, each on its own line
function deckCardFactors() {
  const f = [];
  const add = (id, v) => { if (inHand(id)) f.push([specById(id).name, v]); };
  add('penny', 1 + 0.15 * inHandN('penny'));
  add('court', 1 + 0.04 * state.hand.filter((c) => isNormal(c) && c % 13 >= 9 && c % 13 <= 11).length);
  add('overtime', 2); add('loan', 2.5); add('allin', 0.6); add('idol', 3);
  add('thick', 1 + Math.min(0.6, 0.01 * Math.max(0, deckCount() - 52)));
  add('hidden', 2.5); add('coupon', 0.7); add('comped', 0.4); add('paste', 2); add('lens', 0.7); add('purist', 2);
  return f;
}
// Poker hand bonus: nothing in Nothing Up the Sleeve or with Hidden Ace, squared with Cracked Mirror
function pokerMult() {
  if (inC('sleeve') || inHand('hidden')) return 1;
  const m = bestHand(normalHand()).mult;
  return inHand('mirror') ? m * m : m;
}
const globalMult = () => incomeFactors().reduce((a, [, v]) => a * v, 1);

function spinInterval() {
  const base = CONFIG.speedInterval(speedLevel()) * Math.pow(0.99, suitSum(2)) * (hasC('snail') ? 0.85 : 1);
  const tempo = 1 / (1 + traitSum('tempo'));
  return Math.max(CONFIG.minInterval * (hasC('snail') ? 0.85 : 1), base) * tempo * (inC('snail') ? 4 : 1) * (inHand('clock') ? 0.85 : 1) * pathFx('speed')
    * (inHand('overtime') ? 1.3 : 1) * (inHand('grip') ? 1.5 : 1) * (inHand('oil') ? 0.6 : 1) * handFx().speed * treeFx('speed') / (1 + achP('speed'));
}
// Above 2 spins per second the machine spins slower, but every spin counts multiple times
const multiK = () => { const i = spinInterval(); return i < 500 ? Math.ceil(500 / i) : 1; };
const spinDelay = () => spinInterval() * multiK();
// Free spins are never slower than the machine itself
const freeSpinDelay = () => (autoSpinning() ? Math.min(CONFIG.freeSpinInterval, spinDelay()) : CONFIG.freeSpinInterval);

function luckPoints(r) {
  const g = activeGem(r);
  return luckLevel() + 0.1 * suitSum(1) + (g && g.type === 'sapphire' ? 3 * g.lvl : 0) + (hasC('jinx') ? 10 : 0) + trophyBoost('luck') + (inHand('clover') ? 10 : 0) + (inHand('medal') ? 8 : 0) + (inHand('regular') ? 5 : 0) + pathFx('luck')
    + (inHand('blackcat') ? 20 : 0) + (inHand('horseshoe') ? 30 : 0) + handFx().luck + treeFx('luck') + achP('luck');
}
const luckFactor = (pts) => 1 + 2 * (1 - Math.pow(CONFIG.luckDecay, pts));
// Symbol unlocks: the reels start with the first few symbols, the rest join after a number of cash-outs (kept forever).
const symNeed = (i) => (i === WILD ? CONFIG.wildUnlock : i === SCATTER ? CONFIG.scatterUnlock : CONFIG.symbols[i].unlock || 0);
const symOpen = (i) => state.stats.cashouts >= symNeed(i);
function symCount() { let n = 0; while (n < CONFIG.symbols.length && symOpen(n)) n++; return Math.max(1, n); }
// Reel Tuning: every level moves part of each symbol's weight one step up (the top open symbol keeps its share).
const tuneLevel = () => Math.min(TUNE.max, state.tune || 0);
const tuneShift = () => TUNE.shift * tuneLevel();
function baseWeights() {
  const n = symCount(), f = tuneShift();
  const w = CONFIG.symbols.map((s, i) => (i < n ? s.weight : 0));
  return w.map((x, i) => (i >= n ? 0 : x * (i === n - 1 ? 1 : 1 - f) + (i > 0 ? w[i - 1] * f : 0)));
}
function buyTune() {
  const l = tuneLevel();
  if (l >= TUNE.max || state.chips < TUNE.cost(l)) return false;
  state.chips -= TUNE.cost(l); state.tune = l + 1;
  return true;
}
function rowWeights(r) {
  const luck = luckFactor(luckPoints(r));
  const curse = inC('jinx') ? 0.55 : 1;
  return baseWeights().map((x, i) => x * Math.pow(luck, i * 0.3) * Math.pow(curse, i));
}
function activeGem(r) {
  const s = state.sockets[r];
  if (!s || gemsOff()) return null;
  return { type: s.type, lvl: FORGE.tiers[s.tier].lvl * (hasC('nogems') ? 1.5 : 1) };
}
const traitValue = (g) => TRAITS[g.trait].base * g.q * FORGE.tiers[g.tier].power;
const gemsOff = () => inC('nogems') || inHand('paste');
function traitSum(k) {
  if (gemsOff()) return 0;
  let v = 0;
  for (const g of state.sockets) if (g && g.trait === k) v += traitValue(g);
  return v;
}
function gemMult(r, type) {
  const g = activeGem(r);
  if (!g || g.type !== type) return 1;
  return type === 'ruby' ? 1 + g.lvl : 1 + 0.5 * g.lvl;
}
// Breaking the bank (4th reset)
const bankOpen = () => (state.stats.breaks || 0) > 0 || state.stats.smelts >= BANK.open;
const bankTabOpen = () => bankOpen() || !!state.night || (state.notes || 0) > 0; // the chart comes along to a new pier
// The line climbs ×BANK.growth with every break; the Gull's Luck branch pulls it back down a little
const bankNeed = () => Math.min(BANK.top, BANK.need * Math.pow(BANK.growth, state.stats.breaks || 0) * treeFx('need'));
const canBreak = () => bankOpen() && (state.earned || 0) >= bankNeed(); // only once the Bank is open (BANK.open smelts)
const notesFor = () => (canBreak() ? (BANK.base || 1) + Math.min(BANK.maxExtra || 99, Math.floor((Math.log10(state.earned) - Math.log10(bankNeed())) / BANK.digits)) + treeFx('notes') + (pierHas('bank') ? 2 : 0) : 0);
const breakAdReady = () => canBreak() && (adUses().brk || 0) < CONFIG.breakAd.perDay;
function breakBank(viaAd = false) {
  if (!canBreak()) return null;
  let notes = notesFor();
  if (viaAd && breakAdReady()) { notes += CONFIG.breakAd.notes; adUses().brk = (adUses().brk || 0) + 1; adThanks(); }
  state.notes += notes;
  state.stats.breaks = (state.stats.breaks || 0) + 1;
  state.smeltsAtBreak = state.stats.smelts;
  const kept = foundryKeep(0), shopBefore = state.chipShop;
  state.chips = 0; state.chipsThisSmelt = 0; state.chipShop = kept.shop; state.lastEarned = 0;
  if (treeFx('keepShop')) state.chipShop = shopBefore;
  if (!kept.frames) { state.framed = {}; state.frames = 0; }
  state.gold = treeFx('startGold');
  if (!treeFx('keepVault')) state.vault = {};
  if (!treeFx('keepStakes')) state.stakes = 0;
  state.paths = []; if (!treeFx('gullKeep')) state.gulls = 1; state.challenge = null;
  newRun();
  return { notes };
}
// The Bank Tree. Effects are summed once per change, not on every spin.
const TREE_ADD = { luck: 1, notes: 1, startGold: 1, shards: 1, keepVault: 1, keepStakes: 1, won: 1, gullKeep: 1, runSpins: 1, family: 1, keepShop: 1, pierNotes: 1, lantern: 1 };
let treeCache = null;
function treeFx(k) {
  const ns = state.night && state.night.stars, oil = (state.night && state.night.oil) || 0;
  if (!treeCache || treeCache.ref !== state.tree || treeCache.ns !== ns || treeCache.oil !== oil) {
    const fx = {};
    const addFx = (n) => { for (const key of Object.keys(n.fx)) fx[key] = TREE_ADD[key] ? (fx[key] || 0) + n.fx[key] : (fx[key] || 1) * n.fx[key]; };
    for (const id of Object.keys(state.tree || {})) if (TREE.byId[id]) addFx(TREE.byId[id]);
    for (const id of Object.keys(ns || {})) if (NIGHT.byId[id]) addFx(NIGHT.byId[id]); // both sides of the chart count together
    if (oil) fx.income = (fx.income || 1) * Math.pow(NIGHT_OIL.income, oil);
    treeCache = { ref: state.tree, ns, oil, fx };
  }
  const v = treeCache.fx[k];
  return v === undefined ? (TREE_ADD[k] ? 0 : 1) : v;
}
const treeHas = (id) => !!(state.tree && state.tree[id]);
const treeCount = () => Object.keys(state.tree || {}).filter((id) => id !== 'crown' && TREE.byId[id]).length;
const treeBranchCount = (b) => TREE.nodes.filter((n) => n.b === b && treeHas(n.id)).length;
// A node can be bought once a neighbour is bought (each branch's first star sits next to the centre); the centre needs all 200
function treeOpen(id) {
  const n = TREE.byId[id];
  if (!n || treeHas(id)) return false;
  if (n.kind === 'crown') return treeCount() >= TREE.size;
  return !!n.root || n.links.some(treeHas);
}
// A star's price: its base (TREE_COST) plus 1 note for every TREE_STEP stars you already own, so the tree gets dearer as it fills.
const nodeCost = (n) => (typeof n === 'string' ? TREE.byId[n] : n).cost + (TREE_STEP ? Math.floor(treeCount() / TREE_STEP) : 0);
function buyNode(id) {
  const n = TREE.byId[id], cost = nodeCost(n);
  if (!treeOpen(id) || state.notes < cost) return false;
  state.notes -= cost;
  state.tree = Object.assign({}, state.tree);
  state.tree[id] = 1;
  if (n.kind === 'crown' && !state.won) { state.won = Date.now(); hook('won'); }
  return true;
}
// The back of the chart (js/nightchart.js): the secret layer after the win
const NIGHT_COUNTS = {
  pulls: () => state.feats.pulls || 0,
  jackpots: () => lifetime(() => state.stats.jackpots || 0),
  wheelSpins: () => lifetime(() => state.stats.wheelSpins || 0),
  rounds: () => lifetime(() => state.stats.rounds || 0),
  wagers: () => state.wagers.won || 0,
  smelts: () => lifetime(() => state.stats.smelts || 0),
  breaks: () => lifetime(() => state.stats.breaks || 0),
};
const nightSeen = () => everWon() && !state.night; // the star too many on the front of the chart
// Turning the chart over: the riddles count from here
function openNight() {
  if (!nightSeen()) return false;
  const base = {};
  for (const k of Object.keys(NIGHT_COUNTS)) base[k] = NIGHT_COUNTS[k]();
  state.night = { at: Date.now(), base, found: {}, stars: {}, lantern: 0, oil: 0 };
  checkNight();
  return true;
}
const nightFound = (id) => !!(state.night && state.night.found[id]);
// How far a riddle is, from 0 to its goal. Piers count whenever they were opened.
const nightCount = (C) => (C.count === 'piers' ? pierCount() : C.count === 'farBreaks' ? (pierCount() ? state.stats.breaks || 0 : 0) : C.count ? Math.max(0, NIGHT_COUNTS[C.count]() - (state.night.base[C.count] || 0)) : 0);
function checkNight() {
  if (!state.night) return [];
  const got = CONSTELLATIONS.filter((C) => !state.night.found[C.id] && nightCount(C) >= C.goal);
  for (const C of got) state.night.found[C.id] = Date.now();
  if (got.length) hook('night', got);
  return got;
}
const nightHas = (id) => !!(state.night && state.night.stars[id]);
const nightStars = () => (state.night ? Object.keys(state.night.stars).filter((id) => id !== 'n-lantern' && NIGHT.byId[id]).length : 0);
const nightStarsOf = (id) => NIGHT.nodes.filter((n) => n.b >= 0 && CONSTELLATIONS[n.b].id === id && nightHas(n.id)).length;
// A finished constellation, or the lit lantern
const nightDone = (id) => (id === 'lantern' ? nightHas('n-lantern') : nightHas(`n-${id}-10`));
function nightOpen(id) {
  const n = NIGHT.byId[id];
  if (!n || !state.night || nightHas(id)) return false;
  if (n.kind === 'crown') return nightStars() >= NIGHT.size;
  const C = CONSTELLATIONS[n.b];
  if (!nightFound(C.id)) return false;
  return n.last ? nightStarsOf(C.id) >= 10 : !!n.root || n.links.some(nightHas);
}
function buyNight(id) {
  const n = NIGHT.byId[id];
  if (!nightOpen(id) || state.notes < n.cost) return false;
  state.notes -= n.cost;
  state.night.stars = Object.assign({}, state.night.stars);
  state.night.stars[id] = 1;
  if (n.kind === 'crown') { state.night.lantern = Date.now(); hook('lantern'); }
  return true;
}
const oilCost = () => NIGHT_OIL.cost(state.night ? state.night.oil : 0);
function buyOil() {
  if (!nightDone('lantern') || state.notes < oilCost()) return false;
  state.notes -= oilCost();
  state.night.oil++;
  return true;
}
const nightCards = () => NIGHT_CARDS.filter(specUnlocked).length;
// Cards the player may know about: the secret ones stay out of lists and counts until the chart is turned
const knownCards = () => SPECIALS.filter((sp) => !sp.night || state.night);
// Foundry Paths
const pathOpts = () => PATHS.reduce((a, t) => a.concat(t.opts), []);
const pathOn = () => pathOpts().filter((o) => (state.paths || []).includes(o.id));
const pathTierOpen = (i) => state.stats.smelts >= PATHS[i].open;
const pathTierPick = (i) => PATHS[i].opts.find((o) => (state.paths || []).includes(o.id));
function pathFx(key) {
  let m = 1;
  for (const o of pathOn()) {
    const v = o.fx[key];
    if (v === undefined) continue;
    if (key === 'luck') m += v; else if (key === 'slow') m *= Math.min(6, 1 + v * runMinutes()); else if (key === 'quick') m *= runMinutes() <= 5 ? v : 1; else m *= v;
  }
  return key === 'luck' ? m - 1 : m;
}
function pickPath(id) {
  const i = PATHS.findIndex((t) => t.opts.some((o) => o.id === id));
  if (i < 0 || !pathTierOpen(i) || pathTierPick(i)) return false;
  state.paths = (state.paths || []).concat([id]);
  return true;
}
// Gull Roost
const roostOpen = () => state.stats.smelts >= ROOST.open;
const gullCap = () => ROOST.cap * Math.pow(10, lvl(state.roost, 'nest'));
const gullRate = () => (Math.LN2 / ROOST.double) * Math.pow(1.5, lvl(state.roost, 'breed')); // per second
const gullMult = () => (roostOpen() ? 1 + (ROOST.per + 0.05 * lvl(state.roost, 'song')) * Math.log10(Math.max(1, state.gulls)) : 1);
function tickGulls(dt) {
  if (!roostOpen() || state.gulls >= gullCap()) return;
  state.gulls = Math.min(gullCap(), Math.max(1, state.gulls) * Math.exp(gullRate() * dt));
}
const meterMult = () => (Date.now() < (state.boostUntil || 0) ? CONFIG.adBoost.meter : 1) * (1 + achP('card')) * (1 + 0.05 * lvl(state.crownUps, 'sharp')) * pathFx('meter') * Math.pow(1.25, lvl(state.chipShop, 'shuffler')) * (1 + 0.03 * suitSum(3)) * (1 + traitSum('card')) * (1 + trophyBoost('card')) * (eventOn('card') ? 2 : 1) * (inHand('magnet') ? 1.5 : 1) * (inHand('compass') ? 1.5 : 1) * Math.pow(1.5, lvl(state.chipShop, 'hot'))
  * (inC('fog') ? 1 / 3 : 1) * (hasC('fog') ? 1.25 : 1) * (inC('rush') ? 0.25 : 1)
  * (inHand('spoke') ? 1.75 : 1) * (inHand('comped') ? 3 : 1) * (inHand('lens') ? 2 : 1) * handFx().meter * treeFx('meter') * (pierHas('dealer') ? 2 : 1);

const runMinutes = () => Math.max(0, (Date.now() - state.runStart) / 60000);
function chipsOnCashout() {
  const L = totalLevels();
  if (L < CONFIG.cashoutMinLevels) return 0;
  return Math.floor(CONFIG.chipsFor(state.earned || 0) * Math.pow(1.4, lvl(state.chipShop, 'press')) * Math.pow(1.5, lvl(state.vault, 'magnet'))
    * (1 + state.chipBonus) * challengeChipMult() * (1 + traitSum('chip')) * (1 + trophyBoost('chips'))
    * (eventOn('weekend') ? 1.2 : 1) * (inHand('stack') ? 1.15 : 1)
    * Math.pow(STAKES.chips, state.stakes || 0) * (inHand('highroll') ? 1.3 : 1)
    * Math.pow(1.25, lvl(state.chipShop, 'cut')) * (inHand('ledger') ? 1.25 : 1) * (inHand('gauntlet') ? 1.4 : 1)
    * (state.cashAd ? CONFIG.cashoutAd.mult : 1) * wagerMult() * (pierHas('books') ? 3 : 1) * (Date.now() < (state.boostUntil || 0) ? CONFIG.adBoost.chips : 1) * (inHand('punch') ? 1 + punchBonus() : 1) * (inHand('anniv') ? 1.5 : 1)
    * pathFx('chips') * pathFx('quick') * (1 + achP('chips')) * treeFx('chips')
    * (inHand('loan') ? 0.7 : 1) * (inHand('allin') ? 1.6 : 1) * (inHand('lean') && deckCount() <= deckMin() ? 1.4 : 1) * handFx().chips);
}
// Regular's bonus: every daily bonus ever collected makes the daily bonus 0.1× bigger (×1.0 at the start)
const dailyTotal = () => (state.daily && state.daily.total) || 0;
const dailyMult = (n = dailyTotal()) => 1 + CONFIG.dailyGrow * n;
const punchBonus = () => Math.min(0.5, 0.01 * dailyTotal());
// Total coins this run must reach for 10% more chips than now
const nextChipCoins = () => Math.pow(Math.max(10, state.earned || 0), Math.pow(1.1, 1 / CONFIG.chipPower));
// Challenge bonuses multiply (Pascal, Dec 18): total = 1 × challenge A × challenge B × ...
// Each challenge: 1 + CH_BONUS.score × (best score / goal, up to CH_BONUS.cap), plus CH_BONUS.daily for every Daily Challenge won on it.
// Best scores start over at a smelt; Daily Challenge wins are kept forever.
function chBonus(id) {
  const t = CHALLENGES.find((x) => x.id === id), r = state.challenges[id];
  const score = r && t ? CH_BONUS.score * Math.min(CH_BONUS.cap, r.best / t.goal) : 0;
  return 1 + score + CH_BONUS.daily * ((state.chDaily && state.chDaily[id]) || 0);
}
const challengeChipMult = () => CHALLENGES.reduce((a, t) => a * chBonus(t.id), 1);

// Daily Challenge: one unlocked challenge a day (same for everyone on that date) with a higher goal.
// Reaching it adds CH_BONUS.daily to that challenge's bonus for good.
function dailyChallenge(d = new Date()) {
  const open = CHALLENGES.filter((t) => challengeUnlocked(t));
  if (!open.length) return null;
  const n = dayNumber(d), t = open[(n * 7 + 3) % open.length];
  return { t, goal: Math.ceil(t.goal * CH_BONUS.dailyGoal), day: dayKey(d), done: !!(state.dailyCh && state.dailyCh.day === dayKey(d) && state.dailyCh.done) };
}
function trackDailyChallenge() {
  const dc = dailyChallenge();
  if (!dc || dc.done || state.challenge !== dc.t.id || chScore() < dc.goal) return;
  state.dailyCh = { day: dc.day, done: true };
  state.chDaily = state.chDaily || {};
  state.chDaily[dc.t.id] = (state.chDaily[dc.t.id] || 0) + 1;
  state.stats.dailyChs = (state.stats.dailyChs || 0) + 1;
  hook('dailyChallenge', dc);
}

// ---------------------------------------------------------------------------
// Rolling and scoring
// ---------------------------------------------------------------------------
const NSYM = 7, WILD = 7, SCATTER = 8;
const wildChance = () => (!symOpen(WILD) ? 0 : inC('straight') || inHand('purist') ? 0 : (hasC('straight') ? 0.005 : 0) + CONFIG.wildChance(lvl(state.chipShop, 'wild')) * (eventOn('wild') ? 2 : 1) + (inHand('wildcard') ? 0.01 : 0));
const scatterChance = () => (!symOpen(SCATTER) ? 0 : inC('straight') || inHand('purist') ? 0 : (hasC('straight') ? 0.005 : 0) + CONFIG.scatterChance(lvl(state.chipShop, 'scatter')) * (eventOn('scatter') ? 2 : 1) + (inHand('ticket') ? 0.01 : 0));
function rollSymbol(w) {
  const total = w.reduce((a, b) => a + b, 0);
  let x = Math.random() * total;
  for (let i = 0; i < w.length; i++) { x -= w[i]; if (x < 0) return i; }
  return w.length - 1;
}
function rollReel(w) {
  const x = Math.random();
  if (x < wildChance()) return WILD;
  if (x < wildChance() + scatterChance()) return SCATTER;
  return rollSymbol(w);
}
const symValue = (x) => CONFIG.symbols[x].value * (x === 0 && eventOn('cherry') ? 5 : 1) * (x === 6 && inHand('seven') ? 3 : 1)
  * (1 + MASTERY.per * masteryRank(x))
  * (x === 0 && inHand('cherry') ? 5 : 1) * (x === 3 && inHand('bell') ? 4 : 1) * (x === 5 && inHand('eye') ? 3 : 1)
  * (x === 0 && inHand('horseshoe') ? 0 : 1) * (handFx().sym[x] || 1);

function findRun(syms, len) {
  const set = new Set(syms);
  for (let start = NSYM - len; start >= 0; start--) {
    let ok = true;
    for (let k = 0; k < len; k++) if (!set.has(start + k)) { ok = false; break; }
    if (ok) return Array.from({ length: len }, (_, k) => start + k);
  }
  return null;
}
function evalRow(syms) {
  if (inC('bare')) return { key: 'none', hit: [] };
  const counts = {};
  for (const s of syms) counts[s] = (counts[s] || 0) + 1;
  const groups = Object.entries(counts).map(([s, c]) => ({ s: +s, c })).sort((a, b) => b.c - a.c || b.s - a.s);
  const c0 = groups[0] ? groups[0].c : 0, c1 = groups[1] ? groups[1].c : 0;
  const sameOf = (k) => groups.filter((g) => g.c >= 2).slice(0, k).map((g) => g.s);
  const cand = [{ key: 'none', hit: [] }];
  if (c0 === 5) cand.push({ key: groups[0].s === 6 ? 'mega' : 'jackpot', hit: [groups[0].s] });
  if (c0 >= 4) cand.push({ key: 'four', hit: [groups[0].s] });
  if (c0 === 3 && c1 === 2) cand.push({ key: 'full', hit: sameOf(2) });
  if (syms.length === 5) { const run = findRun(syms, 5); if (run) cand.push({ key: 'straight5', hit: run }); }
  if (syms.length >= 4) { const run = findRun(syms, 4); if (run) cand.push({ key: 'straight4', hit: run }); }
  if (c0 >= 3) cand.push({ key: 'three', hit: [groups[0].s] });
  if (c0 >= 2 && c1 >= 2) cand.push({ key: 'twopair', hit: sameOf(2) });
  if (c0 >= 2) cand.push({ key: 'pair', hit: [groups[0].s] });
  cand.sort((a, b) => CONFIG.combos[b.key].mult - CONFIG.combos[a.key].mult);
  return cand[0];
}
// Best result for a payline. Scatters don't count; each wild becomes the symbol that pays most.
function scoreRow(syms) {
  const reg = syms.filter((x) => x !== SCATTER);
  const wilds = reg.filter((x) => x === WILD).length;
  const plain = reg.filter((x) => x !== WILD);
  const value = (arr) => arr.reduce((a, x) => a + symValue(x), 0);
  if (!wilds) return { ...evalRow(plain), as: plain, fill: 0 };
  let best = null;
  const ns = symCount(), total = Math.pow(ns, wilds); // a wild only stands in for symbols you have unlocked
  for (let n = 0; n < total; n++) {
    const fill = []; let k = n;
    for (let j = 0; j < wilds; j++) { fill.push(k % ns); k = Math.floor(k / ns); }
    const arr = plain.concat(fill);
    const c = evalRow(arr);
    const score = value(arr) * CONFIG.combos[c.key].mult;
    if (!best || score > best.score) best = { ...c, as: arr, score, fill: wilds };
  }
  best.hit = best.hit.concat([WILD]);
  return best;
}

// One spin of the machine. Returns the full result for the UI to animate.
function resolveSpin(manual = false, k = 1) {
  const free = state.freeSpins > 0;
  const payMult = free ? state.freeMult : 1;
  if (free) state.freeSpins--; else state.freeExtra = 0;
  const gm = globalMult() * payMult * k;
  let total = 0, scatters = 0;
  const lines = state.rows.map((row, r) => {
    const syms = row.reels.map(() => rollReel(rowWeights(r)));
    scatters += syms.filter((x) => x === SCATTER).length;
    const combo = scoreRow(syms);
    const def = CONFIG.combos[combo.key];
    const fill = combo.as.slice(combo.as.length - combo.fill);
    let fi = 0, base = 0;
    syms.forEach((x, c) => {
      const v = x === SCATTER ? 0 : x === WILD ? symValue(fill[fi++] || 0) : symValue(x);
      base += v * reelPower(r, c);
    });
    const comboMult = def.mult > 1 && hasC('bare') ? def.mult * 1.5 : def.mult;
    const win = base * comboMult * gemMult(r, 'ruby') * gm * (r === 0 ? (hasC('bandit') ? 10 : 1) * (1 + achP('first')) : 1) * (manual && hasC('lever') ? 3 : 1)
      * (manual && inHand('grip') ? 6 : 1) * (inHand('solo') ? (r === 0 ? 5 : 0) : 1) * (inHand('plain') ? (combo.key === 'none' ? 4 : 0.75) : 1)
      * (combo.key === 'jackpot' || combo.key === 'mega' ? treeFx('jack') : 1) * (manual ? handFx().pull * treeFx('pull') : 1) * (combo.key === 'none' ? handFx().plain : 1);
    total += win;
    if (def.mult >= CONFIG.combos.full.mult && inHand('houserule')) addMeterRaw(0.1 * cardNeed());
    let shards = 0;
    if (combo.key === 'jackpot' || combo.key === 'mega') {
      shards = (combo.key === 'mega' ? 5 : 1) * (eventOn('gem') ? 2 : 1);
      state.shards += shards;
      state.stats.jackpots++;
      addSpins(1);
    }
    return { syms, combo, win, shards };
  });
  earn(total);
  state.stats.spins++;
  spinFeats(lines, total, scatters, manual);
  let freeStarted = 0;
  if (scatters >= 3) {
    freeStarted = CONFIG.freeSpinsBase + CONFIG.freeSpinsPerExtra * (scatters - 3);
    if (free) { // won during free spins: a few extra, up to a fixed number per round
      freeStarted = Math.min(freeStarted, Math.max(0, CONFIG.freeSpinRetrigger - state.freeExtra));
      state.freeExtra += freeStarted;
    } else state.freeMult = CONFIG.freeSpinMult(lvl(state.chipShop, 'bonus')) + trophyBoost('free');
    state.freeSpins += freeStarted;
    state.stats.freeRounds++;
    addMeter(CONFIG.freeSpinCardPts);
  }
  state.lastRolls.push(Math.min(COIN_TOP, total / payMult / turboNow() / boostNow() / k) || 0); if (state.lastRolls.length > 10) state.lastRolls.shift();
  return { lines, total, free, k, scatters, freeStarted, manual };
}

// Achievement counters and flags (read by js/achievements.js)
function feat(k, n = 1) { state.feats[k] = (state.feats[k] || 0) + n; }
function featMax(k, v) { if (!(v <= (state.feats[k] || 0))) state.feats[k] = v; }
function flag(k) { state.feats[k] = 1; }
let pullTimes = [], drySpins = 0;
// Every tap on the lever counts for the masher, also one while the reels still turn (a pull takes longer than 1/3 second)
function notePull() {
  const t = Date.now(); pullTimes.push(t); pullTimes = pullTimes.filter((x) => t - x <= 10000);
  if (pullTimes.length >= 30) flag('mash');
}
function spinFeats(lines, total, scatters, manual) {
  if (manual) {
    feat('pulls');
    notePull();
  }
  drySpins = reelCount() >= 3 && lines.every((l) => l.combo.key === 'none') ? drySpins + 1 : 0;
  if (drySpins >= 10) flag('dry');
  let jackpots = 0;
  for (const l of lines) { flag('c_' + l.combo.key); if (l.combo.key === 'jackpot' || l.combo.key === 'mega') jackpots++; }
  if (lines.length >= 3 && lines.every((l) => l.combo.key !== 'none')) flag('fullboard');
  if (jackpots >= 2) flag('jj');
  if (jackpots && !settings.sound) flag('quietjack');
  if (scatters >= 5) flag('scat5');
  if (lines.some((l) => l.combo.key === 'four' && l.syms.length === 5 && new Set(l.syms).size === 2)) flag('nearly');
  featMax('bestSpin', total);
}

// All coin income goes through here, so a cash-out knows what the run earned
// Amounts stop at COIN_TOP: past 1e308 a number turns into Infinity, which a save can't hold. Anything that isn't a gain adds nothing.
const COIN_TOP = 1e305;
const addCoins = (a, v) => Math.min(COIN_TOP, (a || 0) + (v > 0 ? v : 0));
function earn(v) { state.money = addCoins(state.money, v); state.earned = addCoins(state.earned, v); state.stats.lifeEarned = addCoins(state.stats.lifeEarned, v); }
function medianRoll() {
  const a = [...state.lastRolls].sort((x, y) => x - y);
  if (!a.length) return 0;
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}
// lastRolls hold one plain spin (no turbo, no Ad Boost, no multi-spin, no free spin bonus), so offline time and Time Warp never pay a boost that has run out
const turboNow = () => (Date.now() < state.turboUntil ? turboMult() : 1);
const boostNow = () => (Date.now() < (state.boostUntil || 0) ? CONFIG.adBoost.mult : 1);
const baseIncomePerSec = () => (autoOn() ? medianRoll() * multiK() / (spinDelay() / 1000) : 0);
const incomePerSec = () => baseIncomePerSec() * turboNow() * boostNow();
const interestRate = () => 0.02 * lvl(state.chipShop, 'interest');
function interestPerSec() {
  const rate = interestRate();
  if (!rate || state.money <= 0) return 0;
  const cap = Math.max(1, 3600 * incomePerSec());
  return (rate / 3600) * state.money / (1 + state.money / cap);
}

// ---------------------------------------------------------------------------
// Chip ladder, cash-out, challenges, smelting
// ---------------------------------------------------------------------------
const hasRung = (id) => LADDER.findIndex((x) => x.id === id) < state.ladder;
const rungCost = (i) => (LADDER[i] ? Math.ceil(LADDER[i].cost * Math.pow(0.75, lvl(state.vault, 'memory'))) : Infinity);
function buyRung() {
  const it = LADDER[state.ladder];
  if (!it || state.chips < rungCost(state.ladder)) return null;
  state.chips -= rungCost(state.ladder);
  state.ladder++;
  return it;
}
// High Stakes: endless rungs after the ladder
const stakesOpen = () => state.ladder >= LADDER.length;
const stakeCost = () => Math.ceil(STAKES.cost(state.stakes || 0) * Math.pow(0.75, lvl(state.vault, 'memory')));
function buyStake() {
  if (!stakesOpen() || state.chips < stakeCost()) return false;
  state.chips -= stakeCost();
  state.stakes = (state.stakes || 0) + 1;
  state.stats.stakes = Math.max(state.stats.stakes || 0, state.stakes);
  return true;
}
// Symbol Mastery: gold sink after a few smelts
const masteryOpen = () => state.stats.smelts >= MASTERY.open;
const masteryLvl = (i) => (state.mastery && state.mastery[i]) || 0;
const masteryRank = (i) => masteryLvl(i) * (inHand('grandm') ? 2 : 1);
const masteryTotal = () => CONFIG.symbols.reduce((a, _, i) => a + masteryLvl(i), 0);
const masteryCost = (i) => MASTERY.cost(i, masteryLvl(i));
function buyMastery(i) {
  if (!masteryOpen() || !CONFIG.symbols[i] || masteryLvl(i) >= MASTERY.max || state.gold < masteryCost(i)) return false;
  state.gold -= masteryCost(i);
  state.mastery = state.mastery || {};
  state.mastery[i] = masteryLvl(i) + 1;
  state.stats.mastery = masteryTotal();
  return true;
}
// Several ranks at once, like shopLot. Returns { k, cost } for the button.
function masteryLot(i, mode) {
  const l = masteryLvl(i), want = Math.min(MASTERY.max - l, mode === 'max' ? Infinity : mode);
  let k = 0, cost = 0;
  while (k < want) {
    const c = MASTERY.cost(i, l + k);
    if (mode === 'max' && k > 0 && cost + c > state.gold) break;
    cost += c; k++;
  }
  return { k, cost };
}
function buyMasteryLot(i, mode) {
  const lot = masteryLot(i, mode);
  if (state.gold < lot.cost) return 0;
  let n = 0;
  while (n < lot.k && buyMastery(i)) n++;
  return n;
}
function buyAllMastery() {
  let n = 0;
  for (; n < 5000; n++) {
    const i = CONFIG.symbols.map((_, x) => x).filter((x) => masteryLvl(x) < MASTERY.max).sort((a, b) => masteryCost(a) - masteryCost(b))[0];
    if (i === undefined || !buyMastery(i)) break;
  }
  return n;
}
function startingCards() {
  if (!hasC('sleeve') || inC('sleeve')) return [];
  const all = Array.from({ length: 52 }, (_, i) => i);
  for (let i = all.length - 1; i > 0; i--) { const j = rand(i + 1); [all[i], all[j]] = [all[j], all[i]]; }
  return all.slice(0, 5);
}
function newRun() {
  const last = state.earned || 0;
  Object.assign(state, freshRun(state));
  applyPlan();
  // Achievement bonus "head start": begin with a share of what the last run earned
  if (achP('start') > 0) state.money = addCoins(state.money, last * Math.min(0.05, achP('start')));
  state.chipBonus = 0;
  state.lastRolls = [];
  state.hand = startingCards();
  state.wheelSpins = startSpins(); state.wheelTimer = 0; // wheel spins reset every cash-out (upgrades stay)
  for (const c of state.hand) if (!state.album.includes(c)) state.album.push(c);
}
function collectChips() {
  const f = chipsOnCashout();
  if (f > 0) {
    if (f === 1) flag('chip1');
    if (totalLevels() === CONFIG.cashoutMinLevels) flag('paper');
    if (state.stats.bestChips > 0 && f >= 10 * state.stats.bestChips) flag('chips10x');
    if (state.stats.cashouts > 0 && runMinutes() < 3) flag('quick');
    if (state.challenge) flag('chcash');
    state.lastEarned = state.earned;
    logRun(f);
    state.frames += state.rounds > 0 ? state.rounds + (hasRung('framer') ? 1 : 0) : 0;
    if (hasC('house')) state.shards += 1; state.stats.bestRunMin = Math.max(state.stats.bestRunMin || 0, Math.floor(runMinutes())); state.chips = addCoins(state.chips, f); state.chipsThisSmelt = addCoins(state.chipsThisSmelt, f); state.stats.cashouts++; state.stats.bestChips = Math.max(state.stats.bestChips, f);
    const fresh = [...CONFIG.symbols.keys(), WILD, SCATTER].filter((i) => symNeed(i) === state.stats.cashouts);
    if (fresh.length) hook('symbolUnlock', fresh); }
  return f;
}
// Run history: lets the player see which run length pays best
function logRun(chips) {
  const min = Math.max(0.05, runMinutes());
  state.runs = [{ min: +min.toFixed(2), chips, earned: state.earned || 0, at: Date.now(), ch: state.challenge || null }].concat(state.runs || []).slice(0, CONFIG.runLog);
}
const chipsPerMin = () => { const f = chipsOnCashout(); return f > 0 ? f / Math.max(0.05, runMinutes()) : 0; };
// Best chips per minute in the log (challenges left out: they are slower on purpose)
const bestRunRate = () => Math.max(0, ...(state.runs || []).filter((r) => !r.ch).map((r) => r.chips / r.min));
function cashOut() {
  if (chipsOnCashout() <= 0) return null;
  const frames = state.rounds > 0 ? state.rounds + (hasRung('framer') ? 1 : 0) : 0, shards = hasC('house') ? 1 : 0;
  const f = collectChips();
  state.challenge = null;
  newRun();
  return { chips: f, frames, shards };
}

// Challenge unlocks: every key in t.unlock must be reached. Most keys are lifetime stats; a few are counted here.
const CH_UNLOCK = {
  cashouts: ['cash-out', 'cash-outs'], smelts: ['smelt', 'smelts'], spins: ['spin', 'spins'], gilds: ['gild', 'gilds'],
  jackpots: ['jackpot', 'jackpots'], wheelSpins: ['wheel spin', 'wheel spins'], draws: ['card draw', 'card draws'],
  freeRounds: ['free-spin round', 'free-spin rounds'], gemsCut: ['gem cut', 'gems cut'], rounds: ['round through the deck', 'rounds through the deck'],
  ach: ['achievement', 'achievements'], daily: ['daily bonus', 'daily bonuses'], beaten: ['challenge beaten', 'challenges beaten'], ladder: ['ladder rung', 'ladder rungs'],
};
function chUnlockValue(k) {
  if (k === 'ach') return typeof achCount === 'function' ? achCount() : 0;
  if (k === 'daily') return dailyTotal();
  if (k === 'beaten') return CHALLENGES.filter((c) => (state.challenges[c.id] || {}).done).length;
  if (k === 'ladder') return state.ladder;
  return state.stats[k] || 0;
}
const challengeUnlocked = (t) => Object.keys(t.unlock).every((k) => chUnlockValue(k) >= t.unlock[k]);
// What is still missing, e.g. "3 more smelts" (for the one locked challenge the list hints at)
function challengeNeed(t) {
  return Object.keys(t.unlock).filter((k) => chUnlockValue(k) < t.unlock[k]).map((k) => {
    const n = t.unlock[k], w = CH_UNLOCK[k] || [k, k];
    return `${fmt(n)} ${n === 1 ? w[0] : w[1]} (now ${fmt(Math.min(n, chUnlockValue(k)))})`;
  }).join(' and ');
}
function startChallenge(id) {
  const t = CHALLENGES.find((x) => x.id === id);
  if (!t || !challengeUnlocked(t) || state.challenge) return false;
  collectChips();
  state.challenge = id;
  if (!state.challenges[id]) state.challenges[id] = { best: 0, done: false };
  newRun();
  return true;
}
// Harlan's Wager: state.challenge is 'wager' and state.wager.rules holds the picked handicaps
const wagerOpen = () => chUnlockValue('beaten') >= WAGER.beaten;
const wagerRules = () => CHALLENGES.filter((t) => !t.hard && challengeUnlocked(t) && (t.id !== 'nogems' || state.sockets.some((x) => x)));
function wagerPay(rules) {
  const ts = CHALLENGES.filter((t) => rules.includes(t.id));
  return ts.length ? Math.round(ts.reduce((a, t) => a + WAGER.pay[t.level], 0) * WAGER.combo[ts.length - 1] * treeFx('wager') * 100) / 100 : 0;
}
const wagerWon = () => state.challenge === 'wager' && chScore() >= WAGER.decks;
const wagerMult = () => (wagerWon() ? 1 + wagerPay(state.wager.rules) : 1);
function startWager(rules) {
  const open = wagerRules().map((t) => t.id);
  rules = open.filter((id) => rules.includes(id));
  if (!wagerOpen() || state.challenge || !rules.length || rules.length > WAGER.max) return false;
  collectChips();
  state.challenge = 'wager';
  state.wager = { rules, won: false };
  newRun();
  return true;
}
// What is being played: a challenge from the list, or the wager in the same shape
function challengeNow() {
  if (state.challenge !== 'wager') return CHALLENGES.find((t) => t.id === state.challenge) || null;
  const ts = CHALLENGES.filter((t) => state.wager.rules.includes(t.id));
  return { id: 'wager', name: "Harlan's Wager", rule: ts.map((t) => t.rule).join(' · '), goal: WAGER.decks };
}
function quitChallenge() {
  if (!state.challenge) return false;
  collectChips();
  state.challenge = null;
  newRun();
  return true;
}
// Challenge score: decks played through this run, plus the share of the current deck already drawn (2 decks and a half = 2.5)
function chScore() {
  const n = deckIds().length;
  return state.rounds + (n ? Math.min(0.99, (state.hand.length + state.burned.length) / n) : 0);
}
const fmtDecks = (v) => (Math.floor(v * 10) / 10).toFixed(Math.abs(v - Math.round(v)) < 1e-9 ? 0 : 1);
function trackChallenge() {
  if (!state.challenge) return;
  if (state.challenge === 'wager') {
    if (!state.wager.won && wagerWon()) {
      const pay = wagerPay(state.wager.rules);
      state.wager.won = true;
      state.wagers = { won: state.wagers.won + 1, best: Math.max(state.wagers.best, pay) };
      hook('wagerWon', pay);
    }
    return;
  }
  const t = CHALLENGES.find((x) => x.id === state.challenge);
  const rec = state.challenges[t.id];
  const score = chScore();
  if (score > rec.best) rec.best = score;
  // Time record: how fast the goal was reached (kept through smelts in state.chTimes; just a record, no bonus)
  if (score >= t.goal && !state.chTimed) {
    state.chTimed = true;
    if (SPECIALS.some((sp) => sp.helps === t.id && inHand(sp.id))) flag('cheat');
    state.chTimes = state.chTimes || {};
    const min = +Math.max(0.05, runMinutes()).toFixed(2), old = state.chTimes[t.id];
    if (!old || min < old) { state.chTimes[t.id] = min; if (old) hook('challengeRecord', { t, min, old }); }
  }
  trackDailyChallenge();
  if (!rec.done && score >= t.goal) { rec.done = true; if (t.hard) { state.perks = state.perks || {}; state.perks[t.id] = true; } hook('challengeDone', t); }
}

const chestSize = () => FORGE.chestBase + 6 * lvl(state.vault, 'chest');
const smeltTier = () => Math.max(0, Math.min(FORGE.tiers.length - 1, Math.floor(Math.log(Math.max(1, state.chipsThisSmelt / smeltNeed())) / Math.log(8))));
// The smelt price climbs with the smelts since the last break of the bank (a break starts the climb over)
const smeltNeed = () => CONFIG.smeltMinChips * Math.pow(CONFIG.smeltGrowth, state.stats.smelts - (state.smeltsAtBreak || 0)) * treeFx('smelt');
const smeltGold = () => CONFIG.goldFor(state.chipsThisSmelt) * treeFx('gold');
// A full gem chest no longer blocks a smelt when three alike gems can be merged first (the sim found players stuck there)
const canAutoMerge = () => { const n = {}; return state.gems.some((g) => g.tier < FORGE.tiers.length - 1 && (n[g.type + g.tier] = (n[g.type + g.tier] || 0) + 1) >= FORGE.mergeCount); };
const canSmelt = () => state.chipsThisSmelt >= smeltNeed() && (state.gems.length < chestSize() || canAutoMerge());
// What the foundry milestones let you keep (milestones count the smelts done before this one)
const foundryOn = () => FOUNDRY.filter((m) => state.stats.smelts >= m.n);
function foundryKeep(melted) {
  const on = foundryOn(), shop = {}, keep = new Set();
  let purse = 0, frames = false, half = false;
  for (const m of on) { (m.keep || []).forEach((id) => keep.add(id)); purse += m.purse || 0; frames = frames || !!m.frames; half = half || !!m.half; }
  for (const id of Object.keys(state.chipShop)) {
    const l = state.chipShop[id] || 0;
    if (keep.has(id)) shop[id] = l; else if (half && Math.floor(l / 2) > 0) shop[id] = Math.floor(l / 2);
  }
  return { shop, chips: Math.floor(purse * melted), frames };
}
function smelt() {
  if (!canSmelt()) return null;
  if (state.gems.length >= chestSize()) autoMerge();
  const gold = smeltGold(), tier = smeltTier();
  const types = Object.keys(GEM_TYPES);
  const g = newGem(types[rand(types.length)], tier);
  state.gems.push(g);
  state.gold = addCoins(state.gold, gold);
  const kept = foundryKeep(state.chipsThisSmelt);
  if (pierHas('furnace')) kept.shop = state.chipShop;
  state.chips = kept.chips; state.chipsThisSmelt = 0; state.chipShop = kept.shop; state.lastEarned = 0;
  if (!kept.frames) { state.framed = {}; state.frames = 0; }
  // Beaten challenges keep their reward forever; best scores (the chip bonus) start over
  state.challenges = Object.fromEntries(Object.entries(state.challenges).filter(([, t]) => t.done).map(([id]) => [id, { best: 0, done: true }])); state.challenge = null;
  state.stats.smelts++;
  state.shards += treeFx('shards');
  if (!treeFx('gullKeep')) state.gulls = 1; state.paths = [];
  newRun();
  return { gold, gem: g };
}

// ---------------------------------------------------------------------------
// Gems
// ---------------------------------------------------------------------------
function newGem(type, tier = 0) {
  const keys = Object.keys(TRAITS);
  return { id: ++state.gemSeq, type, tier, trait: keys[rand(keys.length)], q: +(0.5 + Math.random()).toFixed(2) };
}
const gemName = (g) => `${FORGE.tiers[g.tier].name} ${GEM_TYPES[g.type].name}`;
const findGem = (id) => state.gems.find((g) => g.id === id);
function cutGem(type) {
  if (state.shards < FORGE.cutCost || state.gems.length >= chestSize()) return null;
  state.shards -= FORGE.cutCost;
  state.stats.gemsCut = (state.stats.gemsCut || 0) + 1;
  const g = newGem(type);
  state.gems.push(g);
  return g;
}
function canMerge(ids) {
  if (ids.length !== FORGE.mergeCount) return false;
  const gs = ids.map(findGem);
  if (gs.some((g) => !g)) return false;
  return gs.every((g) => g.type === gs[0].type && g.tier === gs[0].tier) && gs[0].tier < FORGE.tiers.length - 1;
}
function mergeGems(ids) {
  if (!canMerge(ids)) return null;
  const gs = ids.map(findGem);
  const best = gs.reduce((a, g) => (traitValue(g) > traitValue(a) ? g : a));
  const out = { id: ++state.gemSeq, type: best.type, tier: best.tier + 1, trait: best.trait, q: +Math.min(2, best.q + 0.1).toFixed(2) };
  state.gems = state.gems.filter((g) => !ids.includes(g.id));
  state.gems.push(out);
  return out;
}
function autoMerge() {
  let n = 0;
  for (let t = 0; t < FORGE.tiers.length - 1; t++) {
    for (const type of Object.keys(GEM_TYPES)) {
      const pool = () => state.gems.filter((g) => g.type === type && g.tier === t).sort((a, b) => traitValue(a) - traitValue(b));
      let p = pool();
      while (p.length >= FORGE.mergeCount) { mergeGems(p.slice(-FORGE.mergeCount).map((g) => g.id)); n++; p = pool(); }
    }
  }
  return n;
}
function breakGem(id) {
  const g = findGem(id);
  if (!g) return 0;
  const back = FORGE.breakRefund * Math.pow(FORGE.mergeCount, g.tier);
  state.gems = state.gems.filter((x) => x.id !== id);
  state.shards += back;
  return back;
}
function socketGem(r, id) {
  const g = findGem(id);
  if (!g) return false;
  const old = state.sockets[r];
  state.gems = state.gems.filter((x) => x.id !== g.id);
  if (old) state.gems.push(old);
  state.sockets[r] = g;
  return true;
}
function unsocket(r) {
  const old = state.sockets[r];
  if (!old || state.gems.length >= chestSize()) return false;
  state.gems.push(old);
  state.sockets[r] = null;
  return true;
}
// What the machine should earn per second with the gems as they are now. incomePerSec() looks back at real spins, so it can't compare gems.
// Every line plays the same 500 dealt spins, which keeps two gems comparable; seen remembers a line per luck gem.
const DEALT = (() => { let x = 11; return Array.from({ length: 500 * CONFIG.maxReels }, () => ((x = (x * 16807) % 2147483647) / 2147483647)); })();
function expectedIncome(seen) {
  let total = 0;
  state.rows.forEach((row, r) => {
    const g = activeGem(r), key = r + (g && g.type === 'sapphire' ? '|' + g.lvl : '');
    if (seen[key] === undefined) {
      const w = rowWeights(r), all = w.reduce((a, b) => a + b, 0), wild = wildChance(), scat = scatterChance();
      let sum = 0;
      for (let n = 0; n < 500; n++) {
        const syms = row.reels.map((_, c) => { const d = DEALT[n * CONFIG.maxReels + c]; if (d < wild) return WILD; if (d < wild + scat) return SCATTER; let x = ((d - wild - scat) / (1 - wild - scat)) * all, i = 0; while (i < w.length - 1 && (x -= w[i]) >= 0) i++; return i; });
        const combo = scoreRow(syms), fill = combo.as.slice(combo.as.length - combo.fill);
        let fi = 0, base = 0;
        syms.forEach((x, c) => { base += (x === SCATTER ? 0 : x === WILD ? symValue(fill[fi++] || 0) : symValue(x)) * reelPower(r, c); });
        sum += base * CONFIG.combos[combo.key].mult;
      }
      seen[key] = (sum / 500) * (r === 0 && hasC('bandit') ? 10 : 1);
    }
    total += seen[key] * gemMult(r, 'ruby');
  });
  return (total * globalMult()) / spinDelay();
}
// Fill the open paylines with the gems that earn the most, one at a time. Returns how many sockets changed.
function socketBest() {
  const rows = state.rows.map((_, r) => r), before = rows.map((r) => state.sockets[r] || null);
  let pool = state.gems.concat(before.filter(Boolean));
  const lines = {};
  for (const r of rows) state.sockets[r] = null;
  const free = rows.slice();
  while (free.length && pool.length) {
    // Same type, tier and trait: only the best of those can win
    const seen = {}, tries = pool.slice().sort((a, b) => b.tier - a.tier || traitValue(b) - traitValue(a) || a.id - b.id).filter((g) => { const k = g.type + g.tier + g.trait; return seen[k] ? false : (seen[k] = true); });
    let top = null;
    for (const r of free) {
      for (const g of tries) {
        state.sockets[r] = g;
        const v = expectedIncome(lines);
        if (!top || v > top.v) top = { r, g, v };
      }
      state.sockets[r] = null;
    }
    state.sockets[top.r] = top.g;
    free.splice(free.indexOf(top.r), 1);
    pool = pool.filter((g) => g !== top.g);
  }
  state.gems = pool;
  return rows.filter((r) => (state.sockets[r] || null) !== before[r]).length;
}
function bestGemTier() {
  let t = 0;
  for (const g of state.gems.concat(state.sockets)) if (g && g.tier > t) t = g.tier;
  return Math.max(t, state.stats.bestGemTier || 0);
}

// ---------------------------------------------------------------------------
// Prize wheel
// ---------------------------------------------------------------------------
const wheelSecs = () => CONFIG.wheelEvery * Math.pow(0.9, lvl(state.chipShop, 'table')) / (eventOn('wheel') ? 2 : 1) * treeFx('wheel');
// Pascal, Dec 18: no cap on stored wheel spins, save them up as long as you like. They reset at every cash-out;
// only the wheel upgrades carry over. The old tray upgrades now hand out spins at the start of each run.
const addSpins = (n) => { state.wheelSpins += n; };
const startSpins = () => treeFx('runSpins') + CONFIG.wheelStartPer.token * lvl(state.tokenShop, 'tray') + CONFIG.wheelStartPer.crown * lvl(state.crownUps, 'tray');
const wheelOpen = () => !inC('closed') && state.stats.cashouts >= GATES.wheelCashouts;
function tickWheel(dt) {
  if (!wheelOpen() || inHand('spoke')) return;
  state.wheelTimer += dt;
  const need = wheelSecs();
  if (state.wheelTimer >= need) { const k = Math.floor(state.wheelTimer / need); state.wheelTimer -= k * need; state.wheelSpins += k; }
}
function pockets() {
  const p = {};
  let used = 0;
  for (const z of PRIZES) if (z.id !== 'coins') { p[z.id] = z.base + lvl(state.tokenShop, 'slot_' + z.id); used += p[z.id]; }
  p.coins = 36 - used;
  return p;
}
let pocketMap = [];
function buildPocketMap() {
  const p = pockets(), list = [], left = Object.assign({}, p);
  for (let i = 0; i < 36; i++) {
    let best = null, bestScore = -1;
    for (const z of PRIZES) {
      if (!left[z.id]) continue;
      const score = left[z.id] / p[z.id] + (list[list.length - 1] === z.id ? -1 : 0);
      if (score > bestScore) { bestScore = score; best = z.id; }
    }
    list.push(best); left[best]--;
  }
  pocketMap = [null, ...list];
}
const wheelMult = () => treeFx('prize') * (1 + achP('wheel')) * Math.pow(2, lvl(state.vault, 'royal')) * (hasC('closed') ? 2 : 1) * (1 + traitSum('wheel')) * (1 + trophyBoost('wheel')) * (eventOn('weekend') ? 2 : 1);
const prizeStrength = (id) => Math.pow(1.5, lvl(state.tokenShop, 'power_' + id)) * wheelMult();
const turboMult = () => 2 + 0.5 * lvl(state.tokenShop, 'power_turbo');
// Multi-spin (Pascal, Dec 18): each turn uses a share of your saved spins. Starts small, grows slowly, never reaches all of them.
const multiShare = (l = lvl(state.tokenShop, 'multi')) => CONFIG.multiSpin.max * (1 - Math.pow(CONFIG.multiSpin.keep, l));
const spinsPerTurn = () => Math.max(1, Math.floor(state.wheelSpins * multiShare() + 1e-9));
function grantPrize(id, n) {
  const s = prizeStrength(id) * Math.pow(n, CONFIG.wheelMultiPower);
  switch (id) {
    case 'coins': { const v = Math.max(25, incomePerSec()) * 45 * s; earn(v); return `+${fmt(v)} coins`; }
    case 'card': {
      const before = state.drawsRun;
      addMeterRaw(cardNeed(before) * 0.2 * s);
      const got = state.drawsRun - before;
      return `card meter +${Math.round(20 * s)}%` + (got ? ` (${got} draw${got > 1 ? 's' : ''})` : '');
    }
    case 'tokens': { const v = Math.max(1, Math.floor(3 * s)); state.tokens += v; return `+${fmt(v)} tokens`; }
    case 'turbo': {
      const secs = 30 * Math.min(s, 20);
      state.turboUntil = Math.max(state.turboUntil, Math.min(Math.max(Date.now(), state.turboUntil) + secs * 1000, Date.now() + 15 * 60 * 1000)); // the wheel stacks up to 15 min, never shortens a turbo
      return `turbo ×${turboMult().toFixed(1)} for ${Math.round(secs)}s`;
    }
    case 'chips': { const b = 0.05 * Math.min(s, 20); state.chipBonus += b; return `+${Math.round(b * 100)}% chips on your next cash-out`; }
    default: return '';
  }
}
// Spin the wheel: picks a pocket, grants its prize, returns details for the animation
function spinWheel() {
  if (!wheelOpen() || state.wheelSpins < 1) return null;
  const n = Math.min(spinsPerTurn(), state.wheelSpins);
  state.wheelSpins -= n;
  state.stats.wheelSpins += n;
  const number = rand(37);
  let text, prize;
  if (number === 0) { state.shards += n; text = `+${n} gem shard${n > 1 ? 's' : ''}`; prize = null; }
  else { prize = PRIZES.find((z) => z.id === pocketMap[number]); text = grantPrize(prize.id, n); }
  flag('w_' + (prize ? prize.id : 'zero'));
  if (state.feats.lastPocket === number) flag('wsame');
  state.feats.lastPocket = number;
  return { number, prize, text, n };
}

// ---------------------------------------------------------------------------
// Trophies, daily, events
// ---------------------------------------------------------------------------
function trophyBoost(type) {
  let v = 0;
  for (const a of TROPHIES) if (a.boost === type) v += (state.trophies[a.id] || 0) * a.per;
  return v;
}
// Story: the next chapter whose condition is met and that has not been shown yet
function storyNext() {
  if (typeof STORY === 'undefined') return null;
  state.story = state.story || [];
  return STORY.find((ch) => !state.story.includes(ch.id) && ch.when()) || null;
}
function markStory(id) { state.story = state.story || []; if (!state.story.includes(id)) state.story.push(id); }
function checkTrophies() {
  checkNight();
  const st = state.stats;
  if (state.money > st.bestMoney) st.bestMoney = state.money;
  const L = totalLevels(); if (L > st.bestLevels) st.bestLevels = L;
  st.bestReels = Math.max(st.bestReels || 0, reelCount());
  st.bestGemTier = bestGemTier();
  for (const a of TROPHIES) {
    const have = state.trophies[a.id] || 0;
    let n = have;
    while (n < a.tiers.length && a.val() >= a.tiers[n]) n++;
    if (n > have) { state.trophies[a.id] = n; hook('trophy', a, n, have); }
  }
}
const trophyTotal = () => TROPHIES.reduce((s, a) => s + (state.trophies[a.id] || 0), 0);
const trophyMax = () => TROPHIES.reduce((s, a) => s + a.tiers.length, 0);

const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayNumber = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
function eventsOn(d = new Date()) {
  const ev = [EVENTS[dayNumber(d) % EVENTS.length]];
  if (d.getDay() === 0 || d.getDay() === 6) ev.push(WEEKEND_EVENT);
  return ev;
}
let evCache = { key: '', ids: new Set() };
function eventOn(id) {
  const m = Math.floor(Date.now() / 30000); // the date is looked up at most every 30 seconds, not on every spin
  if (evCache.m !== m) { const k = dayKey(); if (evCache.key !== k) evCache = { key: k, ids: new Set(eventsOn().map((e) => e.id)) }; evCache.m = m; }
  return evCache.ids.has(id);
}
const dailyReady = () => state.daily.last !== dayKey();
// The date n days from now. By calendar, not by 24 hours: a day has 23 or 25 hours when the clocks change.
const dayFrom = (n) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); };
const streakAlive = () => state.daily.last === dayKey(dayFrom(-1));
const dailyStreakDay = () => (streakAlive() ? state.daily.streak % DAILY.length : 0);
function claimDaily() {
  if (!dailyReady()) return null;
  const i = dailyStreakDay(), m = dailyMult();
  DAILY[i].give(m);
  state.daily.dbl = { day: dayKey(), i, m }; // an optional ad can give the same bonus once more today
  state.daily.streak = streakAlive() ? state.daily.streak + 1 : 1; // keeps counting past day 7; only the reward starts over
  state.stats.bestStreak = Math.max(state.stats.bestStreak || 0, state.daily.streak);
  state.daily.last = dayKey();
  state.daily.total = (state.daily.total || 0) + 1;
  if (i === DAILY.length - 1) state.daily.weeks = (state.daily.weeks || 0) + 1;
  return { day: i, reward: DAILY[i], m, text: DAILY[i].text(m) };
}
// What the next claim gives (for the Rewards screen)
const dailyNextText = () => DAILY[dailyStreakDay()].text(dailyMult());
const dailyDoubleReady = () => !!(state.daily.dbl && state.daily.dbl.day === dayKey());
// watched: the ad already played, so the bonus is paid even when midnight passed meanwhile
function doubleDaily(watched = false) {
  if (!(watched ? state.daily.dbl : dailyDoubleReady())) return null;
  const { i, m } = state.daily.dbl;
  state.daily.dbl = null;
  DAILY[i].give(m);
  feat('dailyDoubled');
  adThanks();
  return DAILY[i].text(m);
}

// ---------------------------------------------------------------------------
// Save, load, offline
// ---------------------------------------------------------------------------
function save() {
  state.lastSeen = Date.now();
  const raw = JSON.stringify(state);
  try { localStorage.setItem(CONFIG.saveKey, raw); } catch (e) { /* storage unavailable */ }
  if (typeof Native !== 'undefined') Native.backup(CONFIG.saveKey, raw);
}
function load(raw) {
  try {
    if (raw === undefined) {
      raw = localStorage.getItem(CONFIG.saveKey);
      // A save that can't be read is about to be written over by a new game: keep it aside, so it isn't lost for good
      if (raw && !load(raw)) localStorage.setItem(CONFIG.saveKey + '-unreadable', raw);
    }
    if (!raw) return null;
    const data = mendSave(JSON.parse(raw));
    if (!data || !Array.isArray(data.rows) || !data.stats || !data.rows[0] || !Array.isArray(data.rows[0].reels)) return null;
    const base = newState();
    const s = Object.assign(base, data);
    s.stats = Object.assign(newState().stats, data.stats);
    s.ads = Object.assign({ day: '', n: 0, last: 0 }, data.ads);
    if (!Array.isArray(s.symSets)) s.symSets = ['fruit'];
    if (!SYMBOL_SETS.some((x) => x.id === s.symSet)) s.symSet = 'fruit';
    if (!Array.isArray(s.runs)) s.runs = [];
    s.chTimes = s.chTimes || {};
    // Challenges scored card draws before Dec 18; now decks. Beaten ones count as the goal, the rest start over.
    if (data.chV !== 2) { for (const t of CHALLENGES) if (s.challenges && s.challenges[t.id]) s.challenges[t.id].best = s.challenges[t.id].done ? t.goal : 0; s.chV = 2; }
    s.freeSpins = Math.min(CONFIG.freeSpinKeep, s.freeSpins || 0); // before 1.3.1 free spins could refill themselves forever
    if (!Array.isArray(s.piers)) s.piers = [];
    if (s.night) s.night = Object.assign({ at: 0, base: {}, found: {}, stars: {}, lantern: 0, oil: 0 }, s.night);
    if (!Array.isArray(s.decks) || s.decks.length !== 3) s.decks = [null, null, null];
    if (s.challenge === 'wager' && !(s.wager && Array.isArray(s.wager.rules))) s.challenge = null;
    if (!Array.isArray(s.paths)) s.paths = [];
    s.notes = s.notes || 0; s.stats.breaks = s.stats.breaks || 0;
    s.tree = s.tree && typeof s.tree === 'object' ? s.tree : {}; s.won = s.won || 0;
    // The Bank shop became the Bank Tree (Dec 18): every note spent in the old shop comes back
    if (s.bank) {
      const old = { bigmoney: [1, 3], notepress: [1, 3], goldrush: [2, 3], hotfurnace: [3, 4], nestegg: [2, 4] };
      for (const id of Object.keys(old)) for (let l = 0; l < (s.bank[id] || 0); l++) s.notes += Math.ceil(old[id][0] * Math.pow(old[id][1], l));
      delete s.bank;
    }
    s.roost = s.roost || {}; if (!(s.gulls >= 1)) s.gulls = 1;
    s.auto = Object.assign(newState().auto, data.auto);
    s.coll = Object.assign(newState().coll, data.coll);
    if (!Array.isArray(s.foilHand)) s.foilHand = [];
    // Saves from before the daily total: count the current streak as collected bonuses
    s.daily = Object.assign({ last: '', streak: 0 }, data.daily);
    if (typeof s.daily.total !== 'number') s.daily.total = s.daily.last ? Math.max(1, s.daily.streak || 0) : 0;
    if (typeof s.daily.weeks !== 'number') s.daily.weeks = Math.floor((s.daily.streak || 0) / DAILY.length);
    for (const row of s.rows) { row.gold = row.gold || []; while (row.gold.length < row.reels.length) row.gold.push(0); }
    return s;
  } catch (e) { return null; }
}
// Repairs a damaged save (half-written, edited by hand, or made by an older bug) before the game reads it: anything of the
// wrong type falls back to a new game's value, so one bad field never costs the player the rest. Runs before most of this
// file is set up: use only the data in config.js here.
function mendSave(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.rows)) return d;
  const base = newState(), now = Date.now();
  const kind = (v) => (Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v);
  const num = (v) => typeof v === 'number' && isFinite(v);
  const mend = (o, b) => {
    for (const k of Object.keys(b)) {
      if (o[k] === undefined || b[k] === null) continue;
      if (kind(o[k]) !== kind(b[k]) || (typeof b[k] === 'number' && !num(o[k]))) o[k] = b[k];
    }
  };
  mend(d, base);
  if (d.stats && kind(d.stats) === 'object') mend(d.stats, base.stats);
  for (const k of ['daily', 'ads', 'adUses', 'coll', 'auto', 'wagers']) if (d[k]) mend(d[k], base[k]);
  // Counters and levels: only real numbers
  for (const k of ['stats', 'feats', 'chipShop', 'vault', 'roost', 'tokenShop', 'crownUps', 'mastery', 'trophies', 'framed']) for (const q of Object.keys(d[k] || {})) if (d[k][q] === null || (typeof d[k][q] === 'number' && !(d[k][q] >= 0))) delete d[k][q];
  for (const k of Object.keys(d)) if (typeof d[k] === 'number' && !(d[k] >= 0)) d[k] = num(base[k]) ? base[k] : 0;
  for (const k of ['night', 'pastStats', 'plan', 'wager', 'saving']) if (d[k] !== undefined && kind(d[k]) !== 'object') d[k] = null;
  // Reels
  const rows = d.rows.filter((r) => r && Array.isArray(r.reels) && r.reels.length);
  d.rows = rows;
  for (const r of rows) { r.reels = r.reels.slice(0, CONFIG.maxReels).map((l) => (l >= 1 ? l : 1)); r.gold = (Array.isArray(r.gold) ? r.gold : []).map((g) => (g > 0 ? g : 0)); }
  if (Array.isArray(d.lastRolls)) d.lastRolls = d.lastRolls.filter((v) => num(v) && v >= 0);
  // Cards and gems that don't exist
  const number = (c) => c >= 0 && c < 52 && c % 1 === 0;
  const card = (c) => typeof c === 'number' && c % 1 === 0 && (number(c) || (c >= 100 && (c < 200 || (c - 200) % 1000 < SPECIALS.length)));
  for (const k of ['hand', 'burned', 'foilHand']) if (d[k]) d[k] = d[k].filter(card);
  for (const k of ['album', 'cut']) if (d[k]) d[k] = d[k].filter(number);
  if (d.offer !== undefined && !(Array.isArray(d.offer) && d.offer.length && d.offer.every(card))) d.offer = null;
  if (d.deck !== undefined && !Array.isArray(d.deck)) d.deck = null;
  if (d.plan && !(Array.isArray(d.plan.deck) && Array.isArray(d.plan.cut))) d.plan = null;
  if (Array.isArray(d.decks)) d.decks = d.decks.map((x) => (x && Array.isArray(x.deck) && Array.isArray(x.cut) ? x : null));
  const gem = (g) => !!(g && GEM_TYPES[g.type] && FORGE.tiers[g.tier] && TRAITS[g.trait] && num(g.q));
  if (d.gems) d.gems = d.gems.filter(gem);
  if (d.sockets) d.sockets = d.sockets.map((g) => (gem(g) ? g : null));
  // Challenges
  if (d.challenge && d.challenge !== 'wager' && !CHALLENGES.some((t) => t.id === d.challenge)) d.challenge = null;
  for (const id of Object.keys(d.challenges || {})) { const r = d.challenges[id]; if (!r || typeof r !== 'object') delete d.challenges[id]; else if (!num(r.best)) r.best = 0; }
  if (d.challenge && d.challenge !== 'wager' && d.challenges && !d.challenges[d.challenge]) d.challenges[d.challenge] = { best: 0, done: false };
  // Moments that lie in the future (the phone's clock was changed): count from now
  for (const k of ['runStart', 'offerAt', 'created']) if (d[k] > now) d[k] = now;
  if (d.ads && d.ads.last > now) d.ads.last = 0;
  if (d.boostUntil > now) { const most = CONFIG.adBoost.maxSecs + 3600 * ((d.crownUps || {}).battery || 0); d.boostUntil = Math.min(d.boostUntil, now + most * 1000); }
  return d;
}
const exportSave = () => { save(); return btoa(unescape(encodeURIComponent(JSON.stringify(state)))); };
function importSave(code) {
  let raw;
  try { raw = decodeURIComponent(escape(atob(code.trim()))); } catch (e) { return false; }
  const s = load(raw);
  if (!s) return false;
  state = s;
  return true;
}
// What the machine earns by itself in secs seconds from a moment on
function offlinePay(secs, from) {
  const spins = autoOn() ? Math.floor(secs / (spinDelay() / 1000)) : 0;
  // The Ad Boost keeps running while away: the part of the offline time it covered pays its multiplier
  const boostSecs = Math.max(0, Math.min(secs, ((state.boostUntil || 0) - from) / 1000));
  const boosted = autoOn() ? Math.min(spins, Math.floor(boostSecs / (spinDelay() / 1000))) : 0;
  return { spins, boostSecs, earned: (spins + boosted * (CONFIG.adBoost.mult - 1)) * multiK() * medianRoll() * treeFx('offline') * (1 + 0.2 * lvl(state.crownUps, 'mat') + achP('offline')) * (pierHas('nights') ? 2 : 1) };
}
// Lock up: what the machine will have earned when it stops, and when that is
function lockUpPreview() {
  const secs = offlineHours() * 3600;
  return Object.assign(offlinePay(secs, Date.now()), { secs, until: Date.now() + secs * 1000 });
}
function applyOffline() {
  const maxSecs = offlineHours() * 3600;
  const away = (Date.now() - state.lastSeen) / 1000;
  const secs = Math.min(maxSecs, away);
  if (secs < 30) return null;
  featMax('awayMin', away / 60);
  const { spins, boostSecs, earned } = offlinePay(secs, state.lastSeen);
  earn(earned);
  // Whole-away earnings an ad can double (once, see doubleOffline)
  // A short absence leaves an open offer alone: a long ad puts the game in the background too
  if (secs >= CONFIG.offlineAd.minSecs) state.offlinePending = addCoins(state.offlinePending, earned);
  const before = state.wheelSpins;
  tickWheel(secs);
  tickGulls(away); // gulls breed through the whole time away, not just the paid offline hours
  return { secs, away, capped: away > maxSecs, earned, spins, boosted: boostSecs, wheel: state.wheelSpins - before, maxSecs };
}

// ---------------------------------------------------------------------------
// Offline time
// ---------------------------------------------------------------------------
const offlineHours = () => (CONFIG.offlineBaseHours + 2 * lvl(state.chipShop, 'night') + 3 * lvl(state.crownUps, 'night')) * (pierHas('nights') ? 2 : 1);

// ---------------------------------------------------------------------------
// Mechanic: buys the cheapest upgrade for you
// ---------------------------------------------------------------------------
// Earned helpers (AUTOS): open once their challenge is beaten
const autoOpen = (k) => { const r = state.challenges[AUTOS[k].ch]; return !!(r && r.done); };
// Called by the UI every second. Returns { burned, cash, smelt } when a helper did something.
function tickAuto() {
  const out = {};
  if (autoOpen('burn') && state.auto.burn) {
    let n = 0;
    while (jinxInHand() > 0 && state.tokens >= burnCost() && n < 5 && burnJinx()) n++;
    if (n) out.burned = n;
  }
  const f = chipsOnCashout();
  if (f > 0) state.peakRate = Math.max(state.peakRate || 0, chipsPerMin());
  if (autoOpen('cash') && state.auto.cash !== 'off' && !state.challenge && f > 0 && autoCashDue(f)) out.cash = cashOut();
  if (autoOpen('smelt') && state.auto.smelt && !state.challenge && canSmelt()) {
    const paths = state.paths.slice();
    out.smelt = smelt();
    for (const id of paths) pickPath(id);
  }
  return out;
}
function autoCashDue(f) {
  const a = state.auto;
  if (a.cash === 'time') return runMinutes() >= Math.max(1, +a.min || 0);
  if (a.cash === 'chips') return f >= Math.max(1, +a.chips || 0);
  // peak: give the run 2 minutes, then cash out once the rate falls 5% under its best
  // (it must stay under for 20 seconds: chips come in whole steps, so the rate wobbles)
  if (a.cash === 'peak') {
    const low = runMinutes() >= 2 && state.peakRate > 0 && chipsPerMin() < 0.95 * state.peakRate;
    state.dropSec = low ? (state.dropSec || 0) + 1 : 0;
    return state.dropSec >= 20;
  }
  return false;
}
const mechanicWorking = () => hasRung('autobuy') && !state.mechanicOff;
// Called every tick by the UI with the seconds passed; returns purchases made
let mechanicClock = 0;
function tickMechanic(dt) {
  if (!mechanicWorking()) return 0;
  mechanicClock += dt;
  let n = 0;
  while (mechanicClock >= 1) { mechanicClock -= 1; n += buyCheapest(10); }
  return n;
}

// ---------------------------------------------------------------------------
// Crowns (premium currency) and rewarded ads
// ---------------------------------------------------------------------------
function adsLeft() {
  if (state.ads.day !== dayKey()) return CONFIG.adsPerDay;
  return Math.max(0, CONFIG.adsPerDay - state.ads.n);
}
const adCooldown = () => Math.max(0, CONFIG.adCooldown - 30 * lvl(state.crownUps, 'reload'));
const adWait = () => Math.max(0, Math.min(adCooldown(), adCooldown() - (Date.now() - state.ads.last) / 1000));
const adReady = () => adsLeft() > 0 && adWait() <= 0;
// Called after the ad finished playing. Returns the random amount of crowns.
function rewardAd() {
  if (!adReady()) return 0;
  if (state.ads.day !== dayKey()) state.ads = { day: dayKey(), n: 0, last: 0 };
  state.ads.n++; state.ads.last = Date.now();
  const tot = CONFIG.adCrowns.reduce((a, [, w]) => a + w, 0);
  let x = Math.random() * tot, amount = CONFIG.adCrowns[0][0];
  for (const [a, w] of CONFIG.adCrowns) { x -= w; if (x <= 0) { amount = a; break; } }
  amount = Math.round(amount * (1 + 0.25 * lvl(state.crownUps, 'adboost')));
  state.crowns += amount;
  state.stats.adCrowns = (state.stats.adCrowns || 0) + amount;
  return amount;
}
// Extra ad offers: Ad Boost and doubling offline earnings. Each has its own daily limit, apart from the crown ads.
function adUses() {
  if (!state.adUses || state.adUses.day !== dayKey()) state.adUses = { day: dayKey(), boost: 0, offline: 0, cash: 0, card: 0 };
  return state.adUses;
}
// Every ad with its own reward also pays a few crowns
function adThanks() {
  state.crowns += CONFIG.adThanks;
  state.stats.adCrowns = (state.stats.adCrowns || 0) + CONFIG.adThanks;
}
// Cash-out ad: +50% chips on this cash-out (a few times a day)
const cashAdReady = () => (adUses().cash || 0) < CONFIG.cashoutAd.perDay && chipsOnCashout() > 0;
function cashOutWithAd() {
  if (!cashAdReady()) return cashOut();
  adUses().cash = (adUses().cash || 0) + 1;
  state.cashAd = true;
  const res = cashOut();
  state.cashAd = false;
  if (res) { res.ad = true; feat('cashAds'); adThanks(); }
  return res;
}
// Card ad: while a card offer is open, one more draw on top (it doesn't count as a challenge draw)
const cardAdReady = () => !!state.offer && (adUses().card || 0) < CONFIG.cardAd.perDay;
// watched: the ad already played, so the draw is paid even when the card was picked meanwhile
function adExtraDraw(watched = false) {
  if (!watched && !cardAdReady()) return false;
  adUses().card = (adUses().card || 0) + 1;
  state.pendingDraws++;
  if (!state.offer) processDraws();
  feat('cardAds');
  adThanks();
  return true;
}
const boostLeft = () => Math.max(0, ((state.boostUntil || 0) - Date.now()) / 1000);
const boostAdsLeft = () => Math.max(0, CONFIG.adBoost.perDay - adUses().boost);
// Ready when an ad adds the full hour (never a wasted ad) and today's boost ads aren't used up
const boostMax = () => CONFIG.adBoost.maxSecs + 3600 * lvl(state.crownUps, 'battery');
const boostReady = () => boostAdsLeft() > 0 && boostLeft() + CONFIG.adBoost.secs <= boostMax();
function addBoost() {
  if (!boostReady()) return 0;
  adUses().boost++;
  state.boostUntil = Date.now() + (boostLeft() + CONFIG.adBoost.secs) * 1000;
  feat('boosts');
  adThanks();
  return CONFIG.adBoost.secs;
}
const offlineAdReady = () => state.offlinePending > 0 && adUses().offline < CONFIG.offlineAd.perDay;
function doubleOffline() {
  if (!offlineAdReady()) return 0;
  adUses().offline++;
  const extra = state.offlinePending * (CONFIG.offlineAd.mult - 1);
  state.offlinePending = 0;
  earn(extra);
  feat('doubled');
  adThanks();
  return extra;
}
function timeWarp(secs) {
  const spins = autoOn() ? Math.floor(secs / (spinDelay() / 1000)) : 0;
  const v = spins * multiK() * medianRoll() * (1 + 0.25 * lvl(state.crownUps, 'warp'));
  earn(v);
  tickWheel(secs);
  return `+${fmt(v)} coins`;
}
function useCrownItem(id) {
  const it = CROWN_SHOP.find((x) => x.id === id);
  if (!it || (it.ok && !it.ok()) || state.crowns < it.cost) return null;
  state.crowns -= it.cost;
  return it.use();
}
function buyCrownUpgrade(id) { return buyShop('crownUps', CROWN_UPGRADES, 'crowns', id); }
const crownFuse = () => 15 * lvl(state.crownUps, 'fuse'); // extra minutes on a shop Turbo
// Reel symbol sets (looks only): buy once, then switch freely
function buySymbolSet(id) {
  const set = SYMBOL_SETS.find((x) => x.id === id);
  if (!set) return false;
  if (!state.symSets.includes(id)) { if (state.crowns < set.cost) return false; state.crowns -= set.cost; state.symSets.push(id); }
  state.symSet = id;
  return true;
}
// Theme pack price: the parts you don't own yet, with the pack discount
function packCost(id) {
  const pk = THEME_PACKS.find((x) => x.id === id);
  if (!pk) return 0;
  const sk = SKINS.find((x) => x.id === pk.skin), set = SYMBOL_SETS.find((x) => x.id === pk.set);
  const full = (state.skins.includes(sk.id) ? 0 : sk.cost) + (state.symSets.includes(set.id) ? 0 : set.cost);
  return Math.ceil(full * PACK_DISCOUNT / 5) * 5;
}
const packOwned = (id) => { const pk = THEME_PACKS.find((x) => x.id === id); return !!pk && state.skins.includes(pk.skin) && state.symSets.includes(pk.set); };
// Buys what's missing of a pack and puts both parts on
// The look the player saves crowns for: { kind, id } in state.saving. Null once it is owned (or never picked).
function savingItem() {
  const s = state.saving;
  if (!s) return null;
  const from = (list, own, label) => { const it = list.find((x) => x.id === s.id); return it && it.cost && !own.includes(s.id) ? { kind: s.kind, id: s.id, name: it.name + label, cost: it.cost } : null; };
  if (s.kind === 'pack') { const pk = THEME_PACKS.find((x) => x.id === s.id); return pk && !packOwned(s.id) ? { kind: s.kind, id: s.id, name: pk.name, cost: packCost(s.id) } : null; }
  if (s.kind === 'symset') return from(SYMBOL_SETS, state.symSets, ' reels');
  if (s.kind === 'skin') return from(SKINS, state.skins, ' machine');
  if (s.kind === 'back') return from(CARD_BACKS, state.coll.backs, ' card back');
  if (s.kind === 'sticker') return from(STICKERS, state.coll.stickers, ' sticker');
  return null;
}
function buyPack(id) {
  const pk = THEME_PACKS.find((x) => x.id === id);
  if (!pk) return false;
  const cost = packCost(id);
  if (state.crowns < cost) return false;
  state.crowns -= cost;
  if (!state.skins.includes(pk.skin)) state.skins.push(pk.skin);
  if (!state.symSets.includes(pk.set)) state.symSets.push(pk.set);
  state.skin = pk.skin; state.symSet = pk.set;
  return true;
}
function buySkin(id) {
  const sk = SKINS.find((x) => x.id === id);
  if (!sk) return false;
  if (sk.earned && !state.skins.includes(id)) return false;
  if (!state.skins.includes(id)) { if (state.crowns < sk.cost) return false; state.crowns -= sk.cost; state.skins.push(id); }
  if (state.skin !== id) feat('skinSwap');
  state.skin = id;
  return true;
}

// ---------------------------------------------------------------------------
// Dec 18 casino cards: effects from data (fx while in hand, gain when drawn). Copies don't stack, like most cards.
// ---------------------------------------------------------------------------
const familyOf = (id) => FAMILIES.find((f) => f.cards.includes(id));
const familyCount = (fam) => { const n = handCounts(); return fam.cards.reduce((a, id) => a + (n[id] ? 1 : 0), 0); };
const familyNeed = () => FAMILY_NEED - treeFx('family');
const familiesOn = () => FAMILIES.filter((f) => familyCount(f) >= familyNeed());
let fxMemo = { n: null, foils: -1, v: null };
function handFx() {
  const n = handCounts(), foils = foilsInHand();
  if (fxMemo.n === n && fxMemo.foils === foils) return fxMemo.v;
  const v = { income: 1, chips: 1, meter: 1, speed: 1, luck: 0, pull: 1, plain: 1, sym: {} };
  for (const id in n) {
    const sp = specById(id), f = sp && sp.fx;
    if (!f) continue;
    for (const k of ['income', 'chips', 'meter', 'speed', 'pull', 'plain']) if (f[k]) v[k] *= f[k];
    if (f.luck) v.luck += f.luck;
    if (f.sym) for (const [x, m] of f.sym) v.sym[x] = (v.sym[x] || 1) * m;
  }
  for (const fam of familiesOn()) { const f = fam.fx; if (f.chips) v.chips *= f.chips; if (f.meter) v.meter *= f.meter; if (f.luck) v.luck += f.luck; }
  fxMemo = { n, foils, v };
  return v;
}
function fxCardFactors() {
  const f = [];
  for (const id in handCounts()) { const sp = specById(id); if (sp && sp.fx && sp.fx.income) f.push([sp.name, sp.fx.income]); if (sp && sp.fx && sp.fx.perStar) f.push([sp.name, 1 + sp.fx.perStar * nightStars()]); }
  for (const fam of familiesOn()) if (fam.fx.income) f.push([`${fam.name} family`, fam.fx.income]);
  const foils = foilsInHand();
  if (foils) f.push([`Foil cards (${foils})`, 1 + VARIANTS.foilIncome * foils]);
  return f;
}
function applyGain(g) {
  const out = [];
  if (g.spins) { addSpins(g.spins); out.push(`+${g.spins} wheel spins`); }
  if (g.tokens) { state.tokens += g.tokens; out.push(`+${g.tokens} tokens`); }
  if (g.shards) { state.shards += g.shards; out.push(`+${g.shards} gem shards`); }
  if (g.meter) { state.meter += g.meter * cardNeed(); out.push(`card meter +${Math.round(g.meter * 100)}%`); }
  if (g.coins) { const v = Math.max(100, incomePerSec() * g.coins); earn(v); out.push(`+${fmt(v)} coins`); }
  return out.join(', ');
}

// ---------------------------------------------------------------------------
// Collection: card variants, stickers, card backs and earned machine looks
// ---------------------------------------------------------------------------
const foilKinds = () => Object.keys((state.coll && state.coll.foils) || {}).length;
const misprintKinds = () => Object.keys((state.coll && state.coll.misprints) || {}).length;
const foilsInHand = () => (state.foilHand || []).filter((c) => state.hand.indexOf(c) >= 0).length;
const isFoil = (c) => (state.foilHand || []).indexOf(c) >= 0 && state.hand.indexOf(c) >= 0;
// A casino card can come out of the deck as a foil or (rarer) a misprint
function rollVariant(c) {
  const id = specOf(c).id, r = Math.random(), co = state.coll;
  if (r < VARIANTS.misprint) { co.misprints[id] = (co.misprints[id] || 0) + 1; return 'misprint'; }
  if (r < VARIANTS.misprint + VARIANTS.foil) {
    co.foils[id] = (co.foils[id] || 0) + 1;
    state.foilHand.push(c);
    featMax('foilHand', foilsInHand());
    return 'foil';
  }
  return null;
}
// Hands out stickers, card backs and earned machine looks once their condition is met (checked with the achievements)
function checkCollection() {
  const co = state.coll, got = [];
  for (const st of STICKERS) if (st.test && co.stickers.indexOf(st.id) < 0 && st.test()) {
    co.stickers.push(st.id);
    if (co.stickerOn.length < STICKER_SLOTS) co.stickerOn.push(st.id);
    got.push({ kind: 'sticker', name: st.name });
  }
  for (const b of CARD_BACKS) if (b.test && co.backs.indexOf(b.id) < 0 && b.test()) { co.backs.push(b.id); got.push({ kind: 'card back', name: b.name }); }
  for (const sk of SKINS) if (sk.test && state.skins.indexOf(sk.id) < 0 && sk.test()) { state.skins.push(sk.id); got.push({ kind: 'machine look', name: sk.name }); }
  if (got.length) hook('collect', got);
  return got;
}
function toggleSticker(id) {
  const co = state.coll, i = co.stickerOn.indexOf(id);
  if (i >= 0) { co.stickerOn.splice(i, 1); return true; }
  if (co.stickers.indexOf(id) < 0) return false;
  if (co.stickerOn.length >= STICKER_SLOTS) co.stickerOn.shift();
  co.stickerOn.push(id);
  feat('stickerMoves');
  return true;
}
// Crown shop: buy a sticker or card back with crowns. It goes on the machine (or onto your deck) right away.
function buyLook(kind, id) {
  const co = state.coll, own = kind === 'back' ? co.backs : co.stickers;
  const it = (kind === 'back' ? CARD_BACKS : STICKERS).find((x) => x.id === id);
  if (!it || !it.cost || own.indexOf(id) >= 0 || state.crowns < it.cost) return false;
  state.crowns -= it.cost;
  own.push(id);
  if (kind === 'back') co.back = id;
  else { if (co.stickerOn.length >= STICKER_SLOTS) co.stickerOn.shift(); co.stickerOn.push(id); }
  feat('looksBought');
  return true;
}
function pickBack(id) {
  if (state.coll.backs.indexOf(id) < 0) return false;
  state.coll.back = id;
  return true;
}

// The UI registers handlers for game events (gild, card, round, offer, trophy, challengeDone)
const hooks = {};
function hook(name, ...a) { if (hooks[name]) hooks[name](...a); }
