'use strict';

// ===========================================================================
// Idle Slots: Casino Royale-editie
// Alle balansgetallen staan in CONFIG. Pas ze gerust aan.
// ===========================================================================
const CONFIG = {
  saveKey: 'idle-slots-save-v2',
  maxRows: 5,
  maxCells: 5,

  // Symbolen in volgorde van zeldzaamheid. De volgorde telt ook voor "straten".
  symbols: [
    { icon: '🍒', name: 'Kers',     value: 1,  weight: 30 },
    { icon: '🍋', name: 'Citroen',  value: 2,  weight: 24 },
    { icon: '🍇', name: 'Druiven',  value: 3,  weight: 18 },
    { icon: '🔔', name: 'Bel',      value: 5,  weight: 12 },
    { icon: '⭐', name: 'Ster',     value: 8,  weight: 8 },
    { icon: '💎', name: 'Diamant',  value: 15, weight: 5 },
    { icon: '7️⃣', name: 'Zeven',   value: 30, weight: 3 },
  ],

  // Combo's per winlijn. mult = vermenigvuldiger op de rij, pts = punten voor de kaartmeter.
  combos: {
    niets:    { name: '',              mult: 1,    pts: 0 },
    paar:     { name: 'Paar',          mult: 2,    pts: 1 },
    tweepaar: { name: 'Twee paar',     mult: 4,    pts: 2 },
    drie:     { name: 'Drie gelijk',   mult: 6,    pts: 3 },
    straat4:  { name: 'Kleine straat', mult: 8,    pts: 4 },
    straat5:  { name: 'Grote straat',  mult: 20,   pts: 8 },
    vol:      { name: 'Full house',    mult: 30,   pts: 10 },
    carre:    { name: 'Carré',         mult: 77,   pts: 20 },
    jackpot:  { name: 'JACKPOT',       mult: 777,  pts: 60 },
    mega:     { name: 'MEGA JACKPOT',  mult: 7777, pts: 150 },
  },

  // Slotmachine-kosten. r = rij-index (0 = eerste rij).
  rowCost: (r) => 1000 * Math.pow(150, r - 1),
  cellCost: (r, cells) => 25 * Math.pow(6, cells - 1) * Math.pow(150, r),
  levelBase: (r) => 10 * Math.pow(150, r),
  levelGrowth: 1.15,                                     // elk niveau 15% duurder
  levelMult: (lvl) => lvl * Math.pow(2, Math.floor(lvl / 50)), // elke 50 niveaus: gouden rol x2

  speedCost: (lvl) => 100 * Math.pow(3, lvl),
  speedInterval: (lvl) => 2000 * Math.pow(0.9, lvl),    // ms tussen spins (voor klaveren)
  speedMaxLevel: 15,
  minInterval: 200,
  luckCost: (lvl) => 200 * Math.pow(2.8, lvl),
  luckDecay: 0.96, // geluk = 1 + 2 × (1 − 0,96^punten)

  // Cash-out (prestige) naar chips
  cashoutMinLevels: 250,
  chipsFor: (levels) => Math.floor(Math.pow(levels / 20, 1.5)),

  // VIP-lounge (tweede reset) naar goudstaven
  vipMinChips: 5000,
  barsFor: (chips) => Math.floor(Math.sqrt(chips / 500)),

  // Kaarten
  cardNeed: (drawn) => 15 * Math.pow(1.18, drawn),
  albumBonus: 0.005, // +0,5% inkomen per kaart die je ooit hebt getrokken

  // Roulette
  rouletteEvery: 90,       // seconden per gratis roulettespin
  rouletteCap: 10,
  rouletteRewardSecs: 30,  // een inzet van 1 = 30 seconden inkomen

  // Offline
  offlineBaseHours: 4,
  spinAnimMs: 350,
};

// Chip-winkel (blijft bij cash-out, reset bij VIP)
const CHIP_SHOP = [
  { id: 'huis',     name: 'Huisvoordeel',   desc: 'Al je inkomen ×1,5 per niveau',                 cost: (l) => 2 * Math.pow(3, l) },
  { id: 'kapitaal', name: 'Startkapitaal',  desc: 'Begin na een cash-out met 100 × 10^niveau munten', cost: (l) => 2 * Math.pow(4, l) },
  { id: 'respin',   name: 'Gratis spin',    desc: 'Kans op een gratis extra spin (1 − 0,97^niveau)',   cost: (l) => 3 * Math.pow(2.5, l) },
  { id: 'schudder', name: 'Kaartenschudder',desc: 'Kaartmeter vult ×1,25 sneller per niveau',          cost: (l) => 5 * Math.pow(3, l) },
  { id: 'tafel',    name: 'Roulettetafel',  desc: 'Roulettespins komen 10% sneller per niveau',        cost: (l) => 5 * Math.pow(3, l) },
  { id: 'nacht',    name: 'Nachtdienst',    desc: '+2 uur maximale offline-tijd per niveau',           cost: (l) => 4 * Math.pow(2, l) },
  { id: 'pers',     name: 'Chipspers',      desc: 'Chips bij cash-out ×1,2 per niveau',               cost: (l) => 10 * Math.pow(5, l) },
];

// Kluis (goudstaven, blijft altijd)
const VAULT_SHOP = [
  { id: 'gouden',   name: 'Gouden rollen',   desc: 'Al je inkomen ×3 per niveau',                     cost: (l) => 1 * Math.pow(2, l) },
  { id: 'magneet',  name: 'Chipmagneet',    desc: 'Chips bij cash-out ×1,5 per niveau',             cost: (l) => 2 * Math.pow(2, l) },
  { id: 'start',    name: 'Vliegende start', desc: 'Begin elke run met een extra rol op winlijn 1', cost: (l) => 3 * Math.pow(3, l), max: 4 },
  { id: 'album',    name: 'Gouden album',    desc: 'Albumbonus +0,5% extra per kaart per niveau',     cost: (l) => 2 * Math.pow(2.5, l) },
  { id: 'royaal',   name: 'Croupier royaal', desc: 'Roulettewinst ×2 per niveau',                     cost: (l) => 1 * Math.pow(2, l) },
];

// Juwelen voor de sockets per winlijn (blijven altijd)
const JEWELS = {
  robijn:  { icon: '🔴', name: 'Robijn',  desc: (l) => `winst van deze lijn ×${1 + l}` },
  saffier: { icon: '🔵', name: 'Saffier', desc: (l) => `+${3 * l} gelukspunten op deze lijn` },
  smaragd: { icon: '🟢', name: 'Smaragd', desc: (l) => `kaartpunten van deze lijn ×${(1 + 0.5 * l).toFixed(1)}` },
};

const SUITS = [
  { icon: '♥', name: 'Harten',   red: true,  desc: 'inkomen +4% per kaartwaarde' },
  { icon: '♦', name: 'Ruiten',   red: true,  desc: '+0,1 gelukspunt per kaartwaarde' },
  { icon: '♣', name: 'Klaveren', red: false, desc: 'spins 1% sneller per kaartwaarde' },
  { icon: '♠', name: 'Schoppen', red: false, desc: 'kaartmeter +3% per kaartwaarde' },
];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'V', 'H', 'A'];
const HANDS = [
  { id: 'hoog',    name: 'Hoge kaart',     mult: 1 },
  { id: 'paar',    name: 'Paar',           mult: 1.2 },
  { id: 'tweepaar',name: 'Twee paar',      mult: 1.5 },
  { id: 'drie',    name: 'Drie gelijk',    mult: 2 },
  { id: 'straat',  name: 'Straat',         mult: 3 },
  { id: 'flush',   name: 'Flush',          mult: 4 },
  { id: 'vol',     name: 'Full house',     mult: 6 },
  { id: 'carre',   name: 'Carré',          mult: 10 },
  { id: 'sflush',  name: 'Straight flush', mult: 25 },
  { id: 'royal',   name: 'Royal flush',    mult: 50 },
];

const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const BETS = [
  { id: 'rood',   label: 'Rood',     pays: 1,  wins: (n) => REDS.has(n) },
  { id: 'zwart',  label: 'Zwart',    pays: 1,  wins: (n) => n > 0 && !REDS.has(n) },
  { id: 'even',   label: 'Even',     pays: 1,  wins: (n) => n > 0 && n % 2 === 0 },
  { id: 'oneven', label: 'Oneven',   pays: 1,  wins: (n) => n % 2 === 1 },
  { id: 'laag',   label: '1–18',     pays: 1,  wins: (n) => n >= 1 && n <= 18 },
  { id: 'hoog',   label: '19–36',    pays: 1,  wins: (n) => n >= 19 },
  { id: 'd1',     label: '1e 12',    pays: 2,  wins: (n) => n >= 1 && n <= 12 },
  { id: 'd2',     label: '2e 12',    pays: 2,  wins: (n) => n >= 13 && n <= 24 },
  { id: 'd3',     label: '3e 12',    pays: 2,  wins: (n) => n >= 25 },
  { id: 'getal',  label: 'Eén getal', pays: 35, wins: (n, pick) => n === pick },
];

// ===========================================================================
// State
// ===========================================================================
function freshRun(s) {
  const extra = s ? (s.vault.start || 0) : 0;
  return {
    money: s ? 100 * Math.pow(10, s.fshop.kapitaal || 0) * ((s.fshop.kapitaal || 0) > 0 ? 1 : 0) : 0,
    rows: [{ cells: 1 + extra, level: 1 }],
    speedLvl: 0,
    luckLvl: 0,
    cards: [],           // getrokken kaarten deze run: index 0..51
    meter: 0,
  };
}

function newState() {
  const s = {
    chips: 0, chipsThisVip: 0, fshop: {},
    bars: 0, vault: {},
    jewels: 0, sockets: [null, null, null, null, null],
    album: [],           // kaarten die je ooit hebt getrokken
    rouletteSpins: 1, rouletteTimer: 0,
    stats: { cashouts: 0, vips: 0, jackpots: 0, spins: 0 },
    lastRolls: [],
    lastSeen: Date.now(),
  };
  Object.assign(s, freshRun(null));
  return s;
}

let state = load() || newState();
let results = [];
let spinning = false;
let buyMode = 1; // 1, 10 of 'max'
let rouletteBusy = false;
let bet = { id: 'rood', pick: 17 };
let wheelAngle = 0;
let tab = 'slots';

// ===========================================================================
// Hulpfuncties
// ===========================================================================
const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'UDc', 'DDc', 'TDc', 'QaDc', 'QiDc'];
function fmt(n) {
  if (!isFinite(n)) return '∞';
  if (n < 1000) return (n < 10 && n % 1 ? n.toFixed(1) : Math.floor(n)).toString();
  const tier = Math.floor(Math.log10(n) / 3);
  if (tier >= SUFFIXES.length) return n.toExponential(2).replace('+', '');
  const scaled = n / Math.pow(1000, tier);
  return scaled.toFixed(scaled < 10 ? 2 : scaled < 100 ? 1 : 0) + SUFFIXES[tier];
}
const lvl = (shop, id) => (shop[id] || 0);
const cardSuit = (c) => Math.floor(c / 13);
const cardRank = (c) => (c % 13) + 2; // 2..14
const cardLabel = (c) => RANKS[c % 13] + SUITS[cardSuit(c)].icon;

function suitSum(suit) {
  let sum = 0, n = 0;
  for (const c of state.cards) if (cardSuit(c) === suit) { sum += cardRank(c); n++; }
  return n === 13 ? sum * 2 : sum; // volle kleur: effect dubbel
}

// ===========================================================================
// Pokerhand van alle getrokken kaarten
// ===========================================================================
function hasStraight(rankSet) {
  const r = new Set(rankSet);
  if (r.has(14)) r.add(1);
  for (let top = 14; top >= 5; top--) {
    let ok = true;
    for (let k = 0; k < 5; k++) if (!r.has(top - k)) { ok = false; break; }
    if (ok) return top;
  }
  return 0;
}

function bestHand(cards) {
  if (cards.length === 0) return HANDS[0];
  const bySuit = [[], [], [], []];
  const rankCount = {};
  for (const c of cards) {
    bySuit[cardSuit(c)].push(cardRank(c));
    rankCount[cardRank(c)] = (rankCount[cardRank(c)] || 0) + 1;
  }
  let sf = 0;
  for (const ranks of bySuit) if (ranks.length >= 5) sf = Math.max(sf, hasStraight(ranks));
  const H = (id) => HANDS.find((h) => h.id === id);
  if (sf === 14) return H('royal');
  if (sf) return H('sflush');
  const counts = Object.values(rankCount).sort((a, b) => b - a);
  if (counts[0] >= 4) return H('carre');
  if (counts[0] >= 3 && counts[1] >= 2) return H('vol');
  if (bySuit.some((s) => s.length >= 5)) return H('flush');
  if (hasStraight(Object.keys(rankCount).map(Number))) return H('straat');
  if (counts[0] >= 3) return H('drie');
  if (counts[0] >= 2 && counts[1] >= 2) return H('tweepaar');
  if (counts[0] >= 2) return H('paar');
  return H('hoog');
}

// ===========================================================================
// Multipliers
// ===========================================================================
function globalMult() {
  const albumPer = CONFIG.albumBonus * (1 + lvl(state.vault, 'album'));
  return Math.pow(1.5, lvl(state.fshop, 'huis'))
    * Math.pow(3, lvl(state.vault, 'gouden'))
    * (1 + 0.04 * suitSum(0))
    * bestHand(state.cards).mult
    * (1 + albumPer * state.album.length);
}

function spinInterval() {
  const base = CONFIG.speedInterval(state.speedLvl) * Math.pow(0.99, suitSum(2));
  return Math.max(CONFIG.minInterval, base);
}

function rowWeights(r) {
  const sock = state.sockets[r];
  // Gelukspunten met afnemende meeropbrengst: geluk loopt van 1 naar maximaal 3.
  const pts = state.luckLvl + 0.1 * suitSum(1) + (sock && sock.type === 'saffier' ? 3 * sock.lvl : 0);
  const luck = 1 + 2 * (1 - Math.pow(CONFIG.luckDecay, pts));
  return CONFIG.symbols.map((s, i) => s.weight * Math.pow(luck, i * 0.3));
}

function jewelMult(r, type) {
  const s = state.sockets[r];
  if (!s || s.type !== type) return 1;
  return type === 'robijn' ? 1 + s.lvl : 1 + 0.5 * s.lvl;
}

function meterMult() {
  return Math.pow(1.25, lvl(state.fshop, 'schudder')) * (1 + 0.03 * suitSum(3));
}

function totalLevels() {
  return state.rows.reduce((a, r) => a + r.level, 0);
}

function chipsOnCashout() {
  const L = totalLevels();
  if (L < CONFIG.cashoutMinLevels) return 0;
  return Math.floor(CONFIG.chipsFor(L) * Math.pow(1.2, lvl(state.fshop, 'pers')) * Math.pow(1.5, lvl(state.vault, 'magneet')));
}

// ===========================================================================
// Combo's op een winlijn
// ===========================================================================
function rollSymbol(w) {
  const total = w.reduce((a, b) => a + b, 0);
  let x = Math.random() * total;
  for (let i = 0; i < w.length; i++) { x -= w[i]; if (x < 0) return i; }
  return w.length - 1;
}

function findRun(syms, len) {
  const set = new Set(syms);
  for (let start = CONFIG.symbols.length - len; start >= 0; start--) {
    let ok = true;
    for (let k = 0; k < len; k++) if (!set.has(start + k)) { ok = false; break; }
    if (ok) return Array.from({ length: len }, (_, k) => start + k);
  }
  return null;
}

function evalRow(syms) {
  const counts = {};
  for (const s of syms) counts[s] = (counts[s] || 0) + 1;
  const groups = Object.entries(counts).map(([s, c]) => ({ s: +s, c })).sort((a, b) => b.c - a.c || b.s - a.s);
  const c0 = groups[0] ? groups[0].c : 0, c1 = groups[1] ? groups[1].c : 0;
  const C = CONFIG.combos;
  const cand = [];
  const sameOf = (k) => groups.filter((g) => g.c >= 2).slice(0, k).map((g) => g.s);
  if (c0 === 5) cand.push({ key: groups[0].s === 6 ? 'mega' : 'jackpot', hit: [groups[0].s] });
  if (c0 >= 4) cand.push({ key: 'carre', hit: [groups[0].s] });
  if (c0 === 3 && c1 === 2) cand.push({ key: 'vol', hit: sameOf(2) });
  if (syms.length === 5) { const run = findRun(syms, 5); if (run) cand.push({ key: 'straat5', hit: run }); }
  if (syms.length >= 4) { const run = findRun(syms, 4); if (run) cand.push({ key: 'straat4', hit: run }); }
  if (c0 >= 3) cand.push({ key: 'drie', hit: [groups[0].s] });
  if (c0 >= 2 && c1 >= 2) cand.push({ key: 'tweepaar', hit: sameOf(2) });
  if (c0 >= 2) cand.push({ key: 'paar', hit: [groups[0].s] });
  cand.push({ key: 'niets', hit: [] });
  cand.sort((a, b) => C[b.key].mult - C[a.key].mult);
  return cand[0];
}

// ===========================================================================
// Spin
// ===========================================================================
function spin() {
  if (spinning) return;
  spinning = true;
  document.querySelectorAll('.cell.filled').forEach((el) => { el.classList.add('spinning'); el.classList.remove('match'); });
  const flicker = setInterval(() => {
    document.querySelectorAll('.cell.spinning').forEach((el) => {
      el.textContent = CONFIG.symbols[Math.floor(Math.random() * CONFIG.symbols.length)].icon;
    });
  }, 60);
  setTimeout(() => {
    clearInterval(flicker);
    resolveSpin(true);
    spinning = false;
    // gratis extra spin?
    const p = 1 - Math.pow(0.97, lvl(state.fshop, 'respin'));
    if (p > 0 && Math.random() < p) { flash('Gratis spin!'); setTimeout(spin, 150); }
  }, CONFIG.spinAnimMs);
}

function resolveSpin(show) {
  const gm = globalMult();
  let total = 0;
  results = state.rows.map((row, r) => {
    const syms = Array.from({ length: row.cells }, () => rollSymbol(rowWeights(r)));
    const combo = evalRow(syms);
    const def = CONFIG.combos[combo.key];
    const base = syms.reduce((a, s) => a + CONFIG.symbols[s].value, 0);
    const win = base * def.mult * CONFIG.levelMult(row.level) * jewelMult(r, 'robijn') * gm;
    total += win;
    addMeter(def.pts * jewelMult(r, 'smaragd'));
    if (combo.key === 'jackpot' || combo.key === 'mega') {
      const j = combo.key === 'mega' ? 5 : 1;
      state.jewels += j;
      state.stats.jackpots++;
      state.rouletteSpins = Math.min(CONFIG.rouletteCap, state.rouletteSpins + 1);
      flash(`${def.name}! +${j} juweel en een roulettespin`);
    }
    if (show) showRowResult(r, syms, combo, win);
    return syms;
  });
  state.money += total;
  state.stats.spins++;
  state.lastRolls.push(total);
  if (state.lastRolls.length > 10) state.lastRolls.shift();
  return total;
}

let spinTimer = null;
function scheduleSpin() {
  clearTimeout(spinTimer);
  spinTimer = setTimeout(() => { spin(); scheduleSpin(); }, spinInterval());
}

function medianRoll() {
  const a = [...state.lastRolls].sort((x, y) => x - y);
  if (!a.length) return 0;
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}
const incomePerSec = () => medianRoll() / (spinInterval() / 1000);

// ===========================================================================
// Kaarten
// ===========================================================================
function addMeter(pts) {
  if (!pts) return;
  state.meter += pts * meterMult();
  let guard = 0;
  while (state.cards.length < 52 && state.meter >= CONFIG.cardNeed(state.cards.length) && guard++ < 60) {
    state.meter -= CONFIG.cardNeed(state.cards.length);
    drawCard();
  }
  if (state.cards.length >= 52) state.meter = 0;
}

function drawCard() {
  const left = [];
  for (let c = 0; c < 52; c++) if (!state.cards.includes(c)) left.push(c);
  if (!left.length) return;
  const before = bestHand(state.cards);
  const c = left[Math.floor(Math.random() * left.length)];
  state.cards.push(c);
  const isNew = !state.album.includes(c);
  if (isNew) state.album.push(c);
  const after = bestHand(state.cards);
  let msg = `Kaart getrokken: ${cardLabel(c)}${isNew ? ' (nieuw in je album)' : ''}`;
  if (after.mult > before.mult) msg += ` · Je hand is nu ${after.name} ×${after.mult}`;
  flash(msg);
  if (tab === 'kaarten') renderCards();
}

// ===========================================================================
// Aankopen
// ===========================================================================
function spend(cost, fn) {
  if (state.money < cost) return false;
  state.money -= cost; fn(); save(); render(); return true;
}

function levelCostFor(r, level, k) {
  const g = CONFIG.levelGrowth;
  const c0 = CONFIG.levelBase(r) * Math.pow(g, level - 1);
  return c0 * (Math.pow(g, k) - 1) / (g - 1);
}
function levelsToBuy(r) {
  const row = state.rows[r];
  if (buyMode !== 'max') return buyMode;
  const g = CONFIG.levelGrowth;
  const c0 = CONFIG.levelBase(r) * Math.pow(g, row.level - 1);
  return Math.max(1, Math.floor(Math.log(state.money * (g - 1) / c0 + 1) / Math.log(g)));
}

function buyLevel(r) {
  const k = levelsToBuy(r);
  spend(levelCostFor(r, state.rows[r].level, k), () => { state.rows[r].level += k; });
}
function buyCell(r) {
  const row = state.rows[r];
  if (row.cells >= CONFIG.maxCells) return;
  spend(CONFIG.cellCost(r, row.cells), () => row.cells++);
}
function buyRow() {
  const n = state.rows.length;
  if (n >= CONFIG.maxRows) return;
  spend(CONFIG.rowCost(n), () => state.rows.push({ cells: 1, level: 1 }));
}
function buySpeed() {
  if (state.speedLvl >= CONFIG.speedMaxLevel) return;
  if (spend(CONFIG.speedCost(state.speedLvl), () => state.speedLvl++)) scheduleSpin();
}
function buyLuck() { spend(CONFIG.luckCost(state.luckLvl), () => state.luckLvl++); }

function buyShop(shop, items, currency, id) {
  const it = items.find((i) => i.id === id);
  const l = lvl(state[shop], id);
  if (it.max && l >= it.max) return;
  const cost = it.cost(l);
  if (state[currency] < cost) return;
  state[currency] -= cost;
  state[shop][id] = l + 1;
  save(); render();
}

const jewelUpgradeCost = (l) => Math.pow(2, l); // slijpen: 2, 4, 8, 16 ...

function socketJewel(r, type) {
  const s = state.sockets[r];
  if (!s) {
    if (state.jewels < 1) return;
    state.jewels -= 1;
    state.sockets[r] = { type, lvl: 1 };
  } else if (s.type !== type) {
    s.type = type; // wisselen is gratis, het niveau blijft
  } else {
    const cost = jewelUpgradeCost(s.lvl);
    if (state.jewels < cost) return;
    state.jewels -= cost;
    s.lvl++;
  }
  save(); render();
}

// ===========================================================================
// Resets
// ===========================================================================
function cashout() {
  const f = chipsOnCashout();
  if (f <= 0) return;
  if (!confirm(`Cash-out: je winlijnen, niveaus, upgrades en kaarten van deze run gaan weg.\nJe krijgt ${fmt(f)} chips. Doorgaan?`)) return;
  state.chips += f;
  state.chipsThisVip += f;
  state.stats.cashouts++;
  Object.assign(state, freshRun(state));
  results = [];
  save(); render(); scheduleSpin();
  flash(`+${fmt(f)} chips`);
}

function goVip() {
  const b = CONFIG.barsFor(state.chipsThisVip);
  if (state.chipsThisVip < CONFIG.vipMinChips || b <= 0) return;
  if (!confirm(`VIP-lounge: je chips, de chip-winkel en je huidige run gaan weg.\nJe krijgt ${b} goudstaven en 3 juwelen. Album, kluis en juwelen blijven. Doorgaan?`)) return;
  state.bars += b;
  state.jewels += 3;
  state.chips = 0; state.chipsThisVip = 0; state.fshop = {};
  state.stats.vips++;
  Object.assign(state, freshRun(state));
  results = [];
  save(); render(); scheduleSpin();
  flash(`Welkom in de VIP-lounge: +${b} goudstaven`);
}

// ===========================================================================
// Roulette
// ===========================================================================
function rouletteSecs() {
  return CONFIG.rouletteEvery * Math.pow(0.9, lvl(state.fshop, 'tafel'));
}
function tickRoulette(dt) {
  if (state.rows.length < 2) return; // roulette opent bij de tweede winlijn
  if (state.rouletteSpins >= CONFIG.rouletteCap) { state.rouletteTimer = 0; return; }
  state.rouletteTimer += dt;
  const need = rouletteSecs();
  while (state.rouletteTimer >= need && state.rouletteSpins < CONFIG.rouletteCap) {
    state.rouletteTimer -= need;
    state.rouletteSpins++;
  }
}
function rouletteStake() {
  return Math.max(10, incomePerSec() * CONFIG.rouletteRewardSecs) * Math.pow(2, lvl(state.vault, 'royaal'));
}

function spinRoulette() {
  if (rouletteBusy || state.rouletteSpins < 1) return;
  rouletteBusy = true;
  state.rouletteSpins--;
  const idx = Math.floor(Math.random() * WHEEL.length);
  const n = WHEEL[idx];
  const seg = 360 / WHEEL.length;
  const target = -(idx * seg);
  const cur = ((wheelAngle % 360) + 360) % 360;
  wheelAngle += 360 * 5 + ((target - cur) % 360 + 360) % 360 - 360;
  const wheel = $('wheel');
  wheel.style.transition = 'transform 3.2s cubic-bezier(.15,.7,.2,1)';
  wheel.style.transform = `rotate(${wheelAngle}deg)`;
  $('roulette-result').textContent = 'Rien ne va plus...';
  updateUI();
  setTimeout(() => {
    const b = BETS.find((x) => x.id === bet.id);
    const won = b.wins(n, bet.pick);
    const color = n === 0 ? 'groen' : REDS.has(n) ? 'rood' : 'zwart';
    let msg = `${n} ${color}. `;
    if (n === 0) {
      state.jewels += 1;
      msg += 'De nul! Het huis geeft je 1 juweel.';
    } else if (won) {
      const prize = rouletteStake() * (b.pays + 1);
      state.money += prize;
      msg += `Gewonnen: +${fmt(prize)} munten`;
      if (b.id === 'getal') { state.jewels += 1; msg += ' en 1 juweel!'; }
    } else {
      msg += 'Helaas, verloren.';
    }
    $('roulette-result').textContent = msg;
    rouletteBusy = false;
    save(); updateUI();
  }, 3300);
}

// ===========================================================================
// Rendering
// ===========================================================================
const $ = (id) => document.getElementById(id);

function render() {
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('active', p.id === 'panel-' + tab));
  renderGrid();
  renderUpgrades();
  if (tab === 'kaarten') renderCards();
  if (tab === 'roulette') renderRouletteBets();
  if (tab === 'chips') renderChips();
  if (tab === 'vip') renderVip();
  updateUI();
}

function renderGrid() {
  const grid = $('grid');
  grid.innerHTML = '';
  for (let r = 0; r < CONFIG.maxRows; r++) {
    const row = state.rows[r];
    const rowEl = document.createElement('div');
    rowEl.className = 'row' + (row ? '' : ' locked');
    rowEl.dataset.row = r;
    const sock = state.sockets[r];
    const sockEl = document.createElement('button');
    sockEl.className = 'socket';
    sockEl.title = sock ? `${JEWELS[sock.type].name} niv ${sock.lvl}: ${JEWELS[sock.type].desc(sock.lvl)}` : 'Lege juwelensocket';
    sockEl.textContent = sock ? JEWELS[sock.type].icon : '◇';
    sockEl.addEventListener('click', () => { tab = 'vip'; render(); });
    rowEl.appendChild(sockEl);

    const reels = document.createElement('div');
    reels.className = 'reels';
    for (let c = 0; c < CONFIG.maxCells; c++) {
      const cell = document.createElement('div');
      if (row && c < row.cells) {
        cell.className = 'cell filled';
        const sym = results[r] && results[r][c];
        cell.textContent = CONFIG.symbols[sym ?? 0].icon;
      } else if (row && c === row.cells) {
        cell.className = 'cell empty buy-cell';
        cell.dataset.row = r;
        cell.addEventListener('click', () => buyCell(r));
      } else {
        cell.className = 'cell empty unavailable';
      }
      reels.appendChild(cell);
    }
    rowEl.appendChild(reels);
    const info = document.createElement('div');
    info.className = 'row-info';
    if (row) {
      info.innerHTML = '<div class="win"></div><div class="combo"></div><button class="lvl-btn"></button>';
      info.querySelector('button').addEventListener('click', () => buyLevel(r));
    } else {
      info.innerHTML = `<div class="combo">Winlijn ${r + 1}, vergrendeld</div>`;
    }
    rowEl.appendChild(info);
    grid.appendChild(rowEl);
  }
}

function renderUpgrades() {
  $('globals').innerHTML = `
    <div class="upgrade"><div><b>Snelheid</b> <span id="speed-lvl"></span><div class="desc" id="speed-desc"></div></div><button id="speed-btn"></button></div>
    <div class="upgrade"><div><b>Geluk</b> <span id="luck-lvl"></span><div class="desc">Zeldzame symbolen vallen vaker</div></div><button id="luck-btn"></button></div>`;
  $('speed-btn').addEventListener('click', buySpeed);
  $('luck-btn').addEventListener('click', buyLuck);
}

function showRowResult(r, syms, combo, win) {
  const rowEl = document.querySelector(`.row[data-row="${r}"]`);
  if (!rowEl) return;
  const def = CONFIG.combos[combo.key];
  rowEl.querySelectorAll('.cell.filled').forEach((el, i) => {
    el.classList.remove('spinning');
    el.textContent = CONFIG.symbols[syms[i]].icon;
    if (combo.hit.includes(syms[i])) el.classList.add('match');
  });
  rowEl.querySelector('.win').textContent = '+' + fmt(win);
  rowEl.querySelector('.combo').textContent = def.name ? `${def.name} ×${def.mult}` : '';
  rowEl.classList.toggle('big', def.mult >= 30);
  if (def.mult >= 2) {
    const f = document.createElement('div');
    f.className = 'float' + (def.mult >= 30 ? ' gold' : '');
    f.textContent = '+' + fmt(win);
    rowEl.querySelector('.row-info').appendChild(f);
    setTimeout(() => f.remove(), 1000);
  }
}

function renderCards() {
  const hand = bestHand(state.cards);
  const drawn = new Set(state.cards);
  const album = new Set(state.album);
  let html = `<div class="hand-box"><div>Beste pokerhand van je getrokken kaarten</div>
    <div class="hand-name">${hand.name} <span>×${hand.mult} inkomen</span></div></div><div class="deck">`;
  SUITS.forEach((s, si) => {
    html += `<div class="suit-row"><div class="suit-head ${s.red ? 'red' : ''}">${s.icon} ${s.name}<small>${s.desc}, nu ${suitSum(si)}</small></div><div class="suit-cards">`;
    for (let k = 0; k < 13; k++) {
      const c = si * 13 + k;
      const cls = drawn.has(c) ? 'have' : album.has(c) ? 'album' : '';
      html += `<div class="pcard ${cls} ${s.red ? 'red' : ''}">${RANKS[k]}<br>${s.icon}</div>`;
    }
    html += '</div></div>';
  });
  html += `</div><p class="hint">Combo's vullen de kaartmeter. Elke volle meter trekt een kaart uit het deck van 52.
    Een volle kleur verdubbelt het effect van die kleur. Kaarten gaan weg bij een cash-out, maar elke kaart die je ooit trok
    staat in je album (dof) en geeft blijvend +${(CONFIG.albumBonus * (1 + lvl(state.vault, 'album')) * 100).toFixed(1)}% inkomen.
    Album: ${state.album.length}/52.</p>
    <table class="paytable">${HANDS.slice().reverse().map((h) => `<tr><td>${h.name}</td><td>×${h.mult}</td></tr>`).join('')}</table>`;
  $('cards').innerHTML = html;
}

function buildWheel() {
  const R = 150, r0 = 100, seg = (2 * Math.PI) / WHEEL.length;
  let svg = `<svg viewBox="-160 -160 320 320" width="300" height="300">`;
  svg += `<circle r="158" fill="#5a3410" stroke="#d4a017" stroke-width="4"/>`;
  WHEEL.forEach((n, i) => {
    const a0 = i * seg - seg / 2 - Math.PI / 2, a1 = a0 + seg;
    const p = (a, rr) => `${(rr * Math.cos(a)).toFixed(2)},${(rr * Math.sin(a)).toFixed(2)}`;
    const fill = n === 0 ? '#0f7a3a' : REDS.has(n) ? '#c0152a' : '#151515';
    svg += `<path d="M${p(a0, r0)} L${p(a0, R)} A${R},${R} 0 0 1 ${p(a1, R)} L${p(a1, r0)} A${r0},${r0} 0 0 0 ${p(a0, r0)}Z" fill="${fill}" stroke="#d4a017" stroke-width="0.8"/>`;
    const am = i * seg - Math.PI / 2, deg = (i * 360) / WHEEL.length;
    svg += `<text x="${(127 * Math.cos(am)).toFixed(2)}" y="${(127 * Math.sin(am)).toFixed(2)}" transform="rotate(${deg} ${(127 * Math.cos(am)).toFixed(2)} ${(127 * Math.sin(am)).toFixed(2)})" fill="#fff" font-size="11" font-weight="700" text-anchor="middle" dominant-baseline="middle">${n}</text>`;
  });
  svg += `<circle r="${r0}" fill="#2a1a08" stroke="#d4a017" stroke-width="3"/><circle r="40" fill="#d4a017"/><circle r="14" fill="#8a6510"/></svg>`;
  $('wheel').innerHTML = svg;
}

function renderRouletteBets() {
  $('bets').innerHTML = BETS.map((b) => `<button class="bet ${bet.id === b.id ? 'active' : ''} ${b.id}" data-bet="${b.id}">${b.label}<small>${b.pays}:1</small></button>`).join('')
    + `<label class="pick ${bet.id === 'getal' ? '' : 'hidden'}">Getal <input id="pick" type="number" min="0" max="36" value="${bet.pick}"></label>`;
  $('bets').querySelectorAll('.bet').forEach((el) => el.addEventListener('click', () => { bet.id = el.dataset.bet; renderRouletteBets(); updateUI(); }));
  const pick = $('pick');
  if (pick) pick.addEventListener('change', () => { bet.pick = Math.max(0, Math.min(36, +pick.value || 0)); });
}

function shopHtml(items, shop, currency, unit) {
  return items.map((it) => {
    const l = lvl(state[shop], it.id);
    const maxed = it.max && l >= it.max;
    const cost = it.cost(l);
    return `<div class="upgrade"><div><b>${it.name}</b> niv ${l}<div class="desc">${it.desc}</div></div>
      <button data-shop="${shop}" data-id="${it.id}" data-cur="${currency}" ${maxed || state[currency] < cost ? 'disabled' : ''}>${maxed ? 'MAX' : fmt(cost) + ' ' + unit}</button></div>`;
  }).join('');
}
function wireShop(root, items) {
  root.querySelectorAll('button[data-shop]').forEach((b) => b.addEventListener('click', () => buyShop(b.dataset.shop, items, b.dataset.cur, b.dataset.id)));
}

function renderChips() {
  const L = totalLevels(), f = chipsOnCashout();
  $('chips-panel').innerHTML = `
    <div class="reset-box"><h3>Cash-out</h3>
      <p>Wissel je run in voor chips. Je krijgt chips op basis van het totaal aantal niveaus van je winlijnen (nu ${L}, minimaal ${CONFIG.cashoutMinLevels}).</p>
      <button id="cashout" class="big-btn" ${f > 0 ? '' : 'disabled'}>${f > 0 ? `Cash-out voor ${fmt(f)} chips` : `Nog ${CONFIG.cashoutMinLevels - L} niveaus nodig`}</button></div>
    <h3>Chip-winkel <small>(je hebt ${fmt(state.chips)} chips)</small></h3>${shopHtml(CHIP_SHOP, 'fshop', 'chips', 'chips')}`;
  const b = $('cashout'); if (b) b.addEventListener('click', cashout);
  wireShop($('chips-panel'), CHIP_SHOP);
}

function renderVip() {
  const bars = CONFIG.barsFor(state.chipsThisVip);
  const can = state.chipsThisVip >= CONFIG.vipMinChips && bars > 0;
  let sockets = '';
  for (let r = 0; r < CONFIG.maxRows; r++) {
    const s = state.sockets[r];
    sockets += `<div class="sock-row"><b>Winlijn ${r + 1}</b> <span>${s ? `${JEWELS[s.type].icon} ${JEWELS[s.type].name} niv ${s.lvl}: ${JEWELS[s.type].desc(s.lvl)}` : 'leeg'}</span><div>`;
    for (const [type, j] of Object.entries(JEWELS)) {
      let label, cost;
      if (!s) { label = `${j.icon} zetten`; cost = 1; }
      else if (s.type !== type) { label = `${j.icon} wissel`; cost = 0; }
      else { label = `${j.icon} slijpen`; cost = jewelUpgradeCost(s.lvl); }
      sockets += `<button data-sock="${r}" data-type="${type}" ${state.jewels < cost ? 'disabled' : ''}>${label}${cost ? ` (${cost} 💠)` : ''}</button>`;
    }
    sockets += '</div></div>';
  }
  $('vip-panel').innerHTML = `
    <div class="reset-box vip"><h3>VIP-lounge</h3>
      <p>Verdien sinds je laatste VIP-bezoek minstens ${fmt(CONFIG.vipMinChips)} chips (nu ${fmt(state.chipsThisVip)}).
      Dan ruil je chips en chip-winkel in voor goudstaven. Album, kluis en juwelen blijven.</p>
      <button id="vip" class="big-btn" ${can ? '' : 'disabled'}>${can ? `Naar de VIP-lounge voor ${bars} goudstaven` : 'Nog niet genoeg chips'}</button></div>
    <h3>De kluis <small>(je hebt ${fmt(state.bars)} goudstaven)</small></h3>${shopHtml(VAULT_SHOP, 'vault', 'bars', '🪙')}
    <h3>Juwelen <small>(je hebt ${state.jewels} 💠)</small></h3>
    <p class="hint">Juwelen vind je bij een jackpot (mega jackpot: 5), op één getal of de nul bij roulette, en bij elk VIP-bezoek (3). Zet per winlijn één juweel; slijpen maakt het sterker. Wisselen van soort is gratis.</p>
    ${sockets}`;
  const b = $('vip'); if (b) b.addEventListener('click', goVip);
  wireShop($('vip-panel'), VAULT_SHOP);
  $('vip-panel').querySelectorAll('button[data-sock]').forEach((el) => el.addEventListener('click', () => socketJewel(+el.dataset.sock, el.dataset.type)));
}

function renderPaytable() {
  $('paytable').innerHTML = CONFIG.symbols.map((s) => `<tr><td>${s.icon} ${s.name}</td><td>${s.value}</td></tr>`).join('');
  $('combotable').innerHTML = Object.values(CONFIG.combos).filter((c) => c.name)
    .sort((a, b) => b.mult - a.mult).map((c) => `<tr><td>${c.name}</td><td>×${c.mult}</td></tr>`).join('');
}

function updateUI() {
  $('money').textContent = fmt(state.money);
  $('rate').textContent = fmt(incomePerSec());
  $('h-chips').textContent = fmt(state.chips);
  $('h-bars').textContent = fmt(state.bars);
  $('h-jewels').textContent = state.jewels;
  $('h-mult').textContent = fmt(globalMult());

  document.querySelectorAll('.buy-cell').forEach((el) => {
    const r = +el.dataset.row;
    const cost = CONFIG.cellCost(r, state.rows[r].cells);
    el.innerHTML = `+ rol<br>${fmt(cost)}`;
    el.classList.toggle('affordable', state.money >= cost);
  });
  document.querySelectorAll('.row').forEach((rowEl) => {
    const r = +rowEl.dataset.row;
    const row = state.rows[r];
    if (!row) return;
    const k = levelsToBuy(r);
    const cost = levelCostFor(r, row.level, k);
    const btn = rowEl.querySelector('.lvl-btn');
    btn.textContent = `Niv ${row.level} (×${fmt(CONFIG.levelMult(row.level))}) +${k} ↑ ${fmt(cost)}`;
    btn.disabled = state.money < cost;
  });
  const rb = $('buy-row');
  if (state.rows.length >= CONFIG.maxRows) { rb.textContent = 'Alle 5 winlijnen open'; rb.disabled = true; }
  else { const c = CONFIG.rowCost(state.rows.length); rb.textContent = `Nieuwe winlijn, ${fmt(c)}`; rb.disabled = state.money < c; }

  const sMax = state.speedLvl >= CONFIG.speedMaxLevel;
  $('speed-lvl').textContent = `niv ${state.speedLvl}`;
  $('speed-desc').textContent = `Spin elke ${(spinInterval() / 1000).toFixed(2)}s`;
  $('speed-btn').textContent = sMax ? 'MAX' : fmt(CONFIG.speedCost(state.speedLvl));
  $('speed-btn').disabled = sMax || state.money < CONFIG.speedCost(state.speedLvl);
  $('luck-lvl').textContent = `niv ${state.luckLvl}`;
  $('luck-btn').textContent = fmt(CONFIG.luckCost(state.luckLvl));
  $('luck-btn').disabled = state.money < CONFIG.luckCost(state.luckLvl);

  // kaartmeter
  const need = CONFIG.cardNeed(state.cards.length);
  const pct = state.cards.length >= 52 ? 100 : Math.min(100, (state.meter / need) * 100);
  $('meter-fill').style.width = pct + '%';
  $('meter-text').textContent = state.cards.length >= 52 ? 'Deck compleet!' : `Kaartmeter ${fmt(state.meter)} / ${fmt(need)} · ${state.cards.length}/52 kaarten · ${bestHand(state.cards).name}`;

  // cash-out hint
  const f = chipsOnCashout();
  $('tab-chips').classList.toggle('glow', f > 0);
  const open = state.rows.length >= 2;
  $('tab-roulette').classList.toggle('locked', !open);
  $('roulette-spins').textContent = state.rouletteSpins;
  $('roulette-next').textContent = !open ? 'Opent bij je tweede winlijn'
    : state.rouletteSpins >= CONFIG.rouletteCap ? 'Maximum bereikt' : `Volgende spin over ${Math.ceil(rouletteSecs() - state.rouletteTimer)}s`;
  $('roulette-stake').textContent = fmt(rouletteStake());
  $('spin-roulette').disabled = !open || rouletteBusy || state.rouletteSpins < 1;
  document.querySelectorAll('.buymode').forEach((b) => b.classList.toggle('active', String(buyMode) === b.dataset.mode));
}

// ===========================================================================
// Opslaan, offline
// ===========================================================================
function save() {
  state.lastSeen = Date.now();
  localStorage.setItem(CONFIG.saveKey, JSON.stringify(state));
}
function load() {
  try {
    const raw = localStorage.getItem(CONFIG.saveKey);
    if (!raw) return null;
    const s = Object.assign(newState(), JSON.parse(raw));
    s.stats = Object.assign(newState().stats, s.stats);
    return s;
  } catch (e) { return null; }
}

function applyOffline() {
  const maxSecs = (CONFIG.offlineBaseHours + 2 * lvl(state.fshop, 'nacht')) * 3600;
  const secs = Math.min(maxSecs, (Date.now() - state.lastSeen) / 1000);
  if (secs < 10) return;
  const spins = Math.floor(secs / (spinInterval() / 1000));
  const earned = spins * medianRoll();
  state.money += earned;
  const before = state.rouletteSpins;
  tickRoulette(secs);
  if (earned > 0) toast(`Welkom terug! Je automaat draaide ${fmt(spins)} keer en verdiende ${fmt(earned)} munten`
    + (state.rouletteSpins > before ? `, plus ${state.rouletteSpins - before} roulettespins.` : '.'));
}

let flashTimer = null;
function flash(msg) {
  const el = $('flash');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => el.classList.remove('show'), 2500);
}
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 6000);
}

// ===========================================================================
// Start
// ===========================================================================
document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; render(); }));
document.querySelectorAll('.buymode').forEach((b) => b.addEventListener('click', () => {
  buyMode = b.dataset.mode === 'max' ? 'max' : +b.dataset.mode; updateUI();
}));
$('buy-row').addEventListener('click', buyRow);
$('spin-roulette').addEventListener('click', spinRoulette);
$('reset').addEventListener('click', () => {
  if (!confirm('Alles wissen en opnieuw beginnen? Ook chips, goudstaven, juwelen en album gaan weg.')) return;
  localStorage.removeItem(CONFIG.saveKey);
  state = newState(); results = [];
  render(); scheduleSpin();
});
window.addEventListener('beforeunload', save);

applyOffline();
buildWheel();
renderPaytable();
render();
scheduleSpin();
let lastTick = Date.now();
let ticks = 0;
setInterval(() => {
  const now = Date.now();
  tickRoulette((now - lastTick) / 1000);
  lastTick = now;
  if (++ticks % 4 === 0) { if (tab === 'chips') renderChips(); if (tab === 'vip') renderVip(); }
  updateUI();
}, 250);
setInterval(save, 5000);
