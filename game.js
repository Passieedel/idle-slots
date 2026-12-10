'use strict';

// ---------------------------------------------------------------------------
// Balans / instellingen. Alles wat je wilt tweaken staat hier bovenaan.
// ---------------------------------------------------------------------------
const CONFIG = {
  maxRows: 5,
  maxCells: 5,

  // Symbolen: waarde = basis-uitbetaling, weight = kans (relatief).
  symbols: [
    { icon: '🍒', value: 1,  weight: 30 },
    { icon: '🍋', value: 2,  weight: 25 },
    { icon: '🍇', value: 3,  weight: 20 },
    { icon: '🔔', value: 5,  weight: 12 },
    { icon: '⭐', value: 10, weight: 8 },
    { icon: '💎', value: 25, weight: 4 },
    { icon: '7️⃣', value: 50, weight: 1 },
  ],

  // Combo-bonus: hoeveel keer hetzelfde symbool in één rij (maakt niet uit waar).
  combo: { 1: 1, 2: 2, 3: 5, 4: 20, 5: 100 },

  // Kosten
  rowCost: (rowIndex) => 500 * Math.pow(100, rowIndex - 1),          // rij 2: 500, rij 3: 50K, ...
  cellCost: (rowIndex, cellsOwned) => 10 * Math.pow(5, cellsOwned - 1) * Math.pow(100, rowIndex),
  levelCost: (rowIndex, level) => 5 * Math.pow(1.6, level - 1) * Math.pow(100, rowIndex),
  levelMult: (level) => level * Math.pow(2, Math.floor(level / 25)), // elke 25 niveaus x2

  speedCost: (lvl) => 50 * Math.pow(2.5, lvl),
  speedInterval: (lvl) => Math.max(250, 2000 * Math.pow(0.88, lvl)), // ms tussen spins
  speedMaxLevel: 17,

  luckCost: (lvl) => 200 * Math.pow(3, lvl),
  luckFactor: 0.12, // per niveau: zeldzame symbolen worden relatief vaker

  spinAnimMs: 350,
  offlineRate: 0.5,           // 50% van je gemiddelde inkomen
  offlineMaxSeconds: 8 * 3600,
  saveKey: 'idle-slots-save-v1',
};

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
function newState() {
  return {
    money: 0,
    rows: [{ cells: 1, level: 1 }],
    speedLvl: 0,
    luckLvl: 0,
    rate: 0,         // gemeten munten/sec (voor offline-inkomen)
    lastSeen: Date.now(),
  };
}

let state = load() || newState();
let results = []; // per rij: array van symbool-indexen
let spinning = false;
let earnLog = []; // [timestamp, amount] voor rate-berekening

// ---------------------------------------------------------------------------
// Hulpfuncties
// ---------------------------------------------------------------------------
const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
function fmt(n) {
  if (n < 1000) return Math.floor(n).toString();
  const tier = Math.floor(Math.log10(n) / 3);
  if (tier >= SUFFIXES.length) return n.toExponential(2);
  const scaled = n / Math.pow(1000, tier);
  return scaled.toFixed(scaled < 10 ? 2 : scaled < 100 ? 1 : 0) + SUFFIXES[tier];
}

function weights() {
  const f = 1 + state.luckLvl * CONFIG.luckFactor;
  return CONFIG.symbols.map((s, i) => s.weight * Math.pow(f, i));
}

function rollSymbol(w) {
  const total = w.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < w.length; i++) {
    r -= w[i];
    if (r < 0) return i;
  }
  return w.length - 1;
}

function scoreRow(symbolIdx, level) {
  const counts = {};
  let base = 0;
  for (const s of symbolIdx) {
    counts[s] = (counts[s] || 0) + 1;
    base += CONFIG.symbols[s].value;
  }
  let bestSym = symbolIdx[0];
  for (const s in counts) {
    const c = counts[s], b = counts[bestSym];
    if (c > b || (c === b && CONFIG.symbols[s].value > CONFIG.symbols[bestSym].value)) bestSym = +s;
  }
  const n = counts[bestSym];
  const combo = CONFIG.combo[n];
  return { win: base * combo * CONFIG.levelMult(level), combo, n, bestSym };
}

// ---------------------------------------------------------------------------
// Spin-loop
// ---------------------------------------------------------------------------
function spin() {
  if (spinning) return;
  spinning = true;
  document.querySelectorAll('.cell.filled').forEach((el) => {
    el.classList.add('spinning');
    el.classList.remove('match');
  });

  // tijdens animatie willekeurige symbolen tonen
  const flicker = setInterval(() => {
    document.querySelectorAll('.cell.spinning').forEach((el) => {
      el.textContent = CONFIG.symbols[Math.floor(Math.random() * CONFIG.symbols.length)].icon;
    });
  }, 60);

  setTimeout(() => {
    clearInterval(flicker);
    const w = weights();
    let total = 0;
    results = state.rows.map((row, r) => {
      const syms = Array.from({ length: row.cells }, () => rollSymbol(w));
      const res = scoreRow(syms, row.level);
      total += res.win;
      showRowResult(r, syms, res);
      return syms;
    });
    state.money += total;
    earnLog.push([Date.now(), total]);
    spinning = false;
    updateUI();
  }, CONFIG.spinAnimMs);
}

let spinTimer = null;
function scheduleSpin() {
  clearTimeout(spinTimer);
  spinTimer = setTimeout(() => { spin(); scheduleSpin(); }, CONFIG.speedInterval(state.speedLvl));
}

// ---------------------------------------------------------------------------
// Aankopen
// ---------------------------------------------------------------------------
function tryBuy(cost, fn) {
  if (state.money < cost) return false;
  state.money -= cost;
  fn();
  save();
  render();
  return true;
}

function buyCell(r) {
  const row = state.rows[r];
  if (row.cells >= CONFIG.maxCells) return;
  tryBuy(CONFIG.cellCost(r, row.cells), () => row.cells++);
}

function buyLevel(r) {
  const row = state.rows[r];
  tryBuy(CONFIG.levelCost(r, row.level), () => row.level++);
}

function buyRow() {
  const n = state.rows.length;
  if (n >= CONFIG.maxRows) return;
  tryBuy(CONFIG.rowCost(n), () => state.rows.push({ cells: 1, level: 1 }));
}

function buySpeed() {
  if (state.speedLvl >= CONFIG.speedMaxLevel) return;
  if (tryBuy(CONFIG.speedCost(state.speedLvl), () => state.speedLvl++)) scheduleSpin();
}

function buyLuck() {
  tryBuy(CONFIG.luckCost(state.luckLvl), () => state.luckLvl++);
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);

function render() {
  const grid = $('grid');
  grid.innerHTML = '';
  for (let r = 0; r < CONFIG.maxRows; r++) {
    const row = state.rows[r];
    const rowEl = document.createElement('div');
    rowEl.className = 'row' + (row ? '' : ' locked');
    rowEl.dataset.row = r;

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
      info.innerHTML = `
        <div class="win"></div>
        <div class="combo"></div>
        <button class="lvl-btn"></button>`;
      info.querySelector('button').addEventListener('click', () => buyLevel(r));
    } else {
      info.innerHTML = `<div class="combo">Winlijn ${r + 1} — vergrendeld</div>`;
    }
    rowEl.appendChild(info);
    grid.appendChild(rowEl);
  }
  renderGlobals();
  updateUI();
}

function renderGlobals() {
  $('globals').innerHTML = `
    <div class="upgrade">
      <div><b>Snelheid</b> <span id="speed-lvl"></span><div class="desc" id="speed-desc"></div></div>
      <button id="speed-btn"></button>
    </div>
    <div class="upgrade">
      <div><b>Geluk</b> <span id="luck-lvl"></span><div class="desc">Zeldzame symbolen vallen vaker</div></div>
      <button id="luck-btn"></button>
    </div>`;
  $('speed-btn').addEventListener('click', buySpeed);
  $('luck-btn').addEventListener('click', buyLuck);
}

function showRowResult(r, syms, res) {
  const rowEl = document.querySelector(`.row[data-row="${r}"]`);
  if (!rowEl) return;
  const cells = rowEl.querySelectorAll('.cell.filled');
  cells.forEach((el, i) => {
    el.classList.remove('spinning');
    el.textContent = CONFIG.symbols[syms[i]].icon;
    if (res.n >= 2 && syms[i] === res.bestSym) el.classList.add('match');
  });
  rowEl.querySelector('.win').textContent = '+' + fmt(res.win);
  rowEl.querySelector('.combo').textContent =
    res.n >= 2 ? `${res.n}× ${CONFIG.symbols[res.bestSym].icon} → combo ×${res.combo}` : '';
  const f = document.createElement('div');
  f.className = 'float';
  f.textContent = '+' + fmt(res.win);
  rowEl.querySelector('.row-info').appendChild(f);
  setTimeout(() => f.remove(), 1000);
}

function updateUI() {
  $('money').textContent = fmt(state.money);
  $('rate').textContent = fmt(currentRate());

  document.querySelectorAll('.buy-cell').forEach((el) => {
    const r = +el.dataset.row;
    const cost = CONFIG.cellCost(r, state.rows[r].cells);
    el.innerHTML = `+ vakje<br>${fmt(cost)}`;
    el.classList.toggle('affordable', state.money >= cost);
  });

  document.querySelectorAll('.row').forEach((rowEl) => {
    const r = +rowEl.dataset.row;
    const row = state.rows[r];
    if (!row) return;
    const btn = rowEl.querySelector('.lvl-btn');
    const cost = CONFIG.levelCost(r, row.level);
    btn.textContent = `Niv ${row.level} (×${fmt(CONFIG.levelMult(row.level))}) ↑ ${fmt(cost)}`;
    btn.disabled = state.money < cost;
  });

  const rb = $('buy-row');
  if (state.rows.length >= CONFIG.maxRows) {
    rb.textContent = 'Alle 5 winlijnen ontgrendeld';
    rb.disabled = true;
  } else {
    const cost = CONFIG.rowCost(state.rows.length);
    rb.textContent = `Nieuwe winlijn kopen — ${fmt(cost)}`;
    rb.disabled = state.money < cost;
  }

  const sMax = state.speedLvl >= CONFIG.speedMaxLevel;
  $('speed-lvl').textContent = `niv ${state.speedLvl}`;
  $('speed-desc').textContent = `Spin elke ${(CONFIG.speedInterval(state.speedLvl) / 1000).toFixed(2)}s`;
  $('speed-btn').textContent = sMax ? 'MAX' : fmt(CONFIG.speedCost(state.speedLvl));
  $('speed-btn').disabled = sMax || state.money < CONFIG.speedCost(state.speedLvl);

  $('luck-lvl').textContent = `niv ${state.luckLvl}`;
  $('luck-btn').textContent = fmt(CONFIG.luckCost(state.luckLvl));
  $('luck-btn').disabled = state.money < CONFIG.luckCost(state.luckLvl);
}

function renderPaytable() {
  $('paytable').innerHTML = CONFIG.symbols
    .map((s) => `<tr><td>${s.icon}</td><td>${s.value}</td></tr>`).join('');
  $('combotable').innerHTML = Object.entries(CONFIG.combo)
    .filter(([n]) => n > 1)
    .map(([n, m]) => `<tr><td>${n} gelijk</td><td>×${m}</td></tr>`).join('');
}

// ---------------------------------------------------------------------------
// Inkomen per seconde, opslaan, offline-inkomen
// ---------------------------------------------------------------------------
function currentRate() {
  const now = Date.now();
  earnLog = earnLog.filter(([t]) => now - t < 30000);
  if (earnLog.length === 0) return 0;
  const sum = earnLog.reduce((a, [, v]) => a + v, 0);
  const span = Math.max(5, (now - earnLog[0][0]) / 1000 + CONFIG.speedInterval(state.speedLvl) / 1000);
  return sum / span;
}

function save() {
  state.rate = Math.max(currentRate(), state.rate * 0.5);
  state.lastSeen = Date.now();
  localStorage.setItem(CONFIG.saveKey, JSON.stringify(state));
}

function load() {
  try {
    const raw = localStorage.getItem(CONFIG.saveKey);
    if (!raw) return null;
    return Object.assign(newState(), JSON.parse(raw));
  } catch (e) {
    return null;
  }
}

function applyOffline() {
  const secs = Math.min(CONFIG.offlineMaxSeconds, (Date.now() - state.lastSeen) / 1000);
  if (secs < 10 || !state.rate) return;
  const earned = state.rate * secs * CONFIG.offlineRate;
  state.money += earned;
  toast(`Welkom terug! Je verdiende ${fmt(earned)} munten terwijl je weg was.`);
}

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 5000);
}

$('reset').addEventListener('click', () => {
  if (!confirm('Weet je zeker dat je opnieuw wilt beginnen? Je voortgang gaat verloren.')) return;
  localStorage.removeItem(CONFIG.saveKey);
  state = newState();
  results = [];
  earnLog = [];
  render();
});
$('buy-row').addEventListener('click', buyRow);
window.addEventListener('beforeunload', save);

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------
applyOffline();
renderPaytable();
render();
scheduleSpin();
setInterval(updateUI, 250);
setInterval(save, 5000);
