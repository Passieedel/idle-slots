// Long-term player sim: plays the real rules (js/config.js, core.js, story.js, achievements.js) on a virtual clock
// for many days, with sessions and offline time in between, for three kinds of players.
// Run: node tools/player-sim.js <profile> [days=30] [seed=1] [ads=1]
//   profile: active | casual | offline     ads=0: the player never watches an ad
//   SET='CONFIG.smeltMinChips = 1e6' tries other numbers, like tools/balance-sim.js.
// Prints a day-by-day log of milestones and a summary (first time each system opens, gaps without news,
// best chips per minute by run length, the share of income from boosts).
const fs = require('fs'), vm = require('vm'), path = require('path');
const profileName = process.argv[2] || 'active', days = +process.argv[3] || 30, seed = +process.argv[4] || 1, ads = process.argv[5] !== '0';

// Sessions per day: [hour of day, minutes]. Between sessions the game is closed (offline earnings).
const PROFILES = {
  // Plays four times a day, two hours in total, watches every ad on offer, plays challenges and the Daily Challenge
  active:  { sessions: [[8, 20], [12.5, 30], [18, 40], [22, 30]], challenges: true, cashout: 'peak' },
  // Two short visits a day, takes the free and the obvious ads (daily, welcome back), no challenge hunting
  casual:  { sessions: [[9, 10], [20, 15]], challenges: false, cashout: 'peak', adKinds: ['daily', 'offline', 'boost'] },
  // Opens the app three times a day for a few minutes: collect, cash out, buy, close
  offline: { sessions: [[7.5, 3], [13, 3], [21.5, 4]], challenges: false, cashout: 'now', adKinds: ['offline', 'daily', 'boost', 'cash'] },
};
const P = PROFILES[profileName];
if (!P) { console.error('profile: active | casual | offline'); process.exit(1); }
const adOn = (k) => ads && (!P.adKinds || P.adKinds.includes(k));

let now = Date.UTC(2026, 0, 5, 0); // a Monday
class VDate extends Date { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } }
let s = seed; const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
const M = Object.create(Math); M.random = rnd;
const store = {};
const ctx = { console, Math: M, Date: VDate, JSON, localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: () => {} }, scheduleSpin: () => {}, btoa: () => '', atob: () => '', encodeURIComponent, decodeURIComponent, escape, unescape };
vm.createContext(ctx);
const files = ['config', 'nightchart', 'core', 'story', 'achievements'].concat(fs.existsSync(path.join(__dirname, '..', 'js', 'skilltree.js')) ? ['skilltree'] : []);
// PRE='TREE_POWER = 0.5' swaps a const in config.js before it runs (for values used while the data is built).
const pre = (src) => (process.env.PRE || '').split(';').filter(Boolean).reduce((t, a) => { const k = a.split('=')[0].trim(); return t.replace(new RegExp('const ' + k + ' = [^;]+;'), 'const ' + a.trim() + ';'); }, src);
vm.runInContext(pre(files.map((f) => fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8')).join('\n')), ctx);
const scripts = new Map(); // compiled once: most calls repeat every second
const g = (code) => { let sc = scripts.get(code); if (!sc) { sc = new vm.Script(code); if (scripts.size < 5000) scripts.set(code, sc); } return sc.runInContext(ctx); };
if (process.env.SET) g(process.env.SET);
g('state = newState(); state.runStart = Date.now(); buildPocketMap();');
const S = () => g('state');
const t0 = now;
const day = () => (now - t0) / 864e5;
const log = [];
const ev = (msg) => log.push(`day ${day().toFixed(2).padStart(6)}  ${msg}`);
const firsts = {}; const first = (k, msg) => { if (!(k in firsts)) { firsts[k] = day(); ev(msg || k); } };
const news = []; // times of anything new (for gaps without news)
const mark = () => news.push(day());
const runs = [];
let activeSec = 0, boostSec = 0, adsWatched = { boost: 0, offline: 0, cash: 0, card: 0, daily: 0, crowns: 0 };

function spendChips() {
  for (;;) {
    const rc = g('rungCost(state.ladder)'), st = S();
    if (g('state.ladder < LADDER.length') && st.chips >= rc) { g('buyRung()'); ev(`rung ${st.ladder}: ${g('LADDER[state.ladder-1].name')}`); mark(); continue; }
    if (g('stakesOpen()') && st.chips >= g('stakeCost()')) { g('buyStake()'); continue; }
    const target = g('state.ladder < LADDER.length') ? rc : g('stakeCost()');
    const reserve = target <= 3 * st.chips ? target * 0.5 : 0;
    const opts = g('CHIP_SHOP.filter((i) => !(i.max && lvl(state.chipShop, i.id) >= i.max) && !(i.perk && !hasPerk(i.perk)) && !(i.needSym && !symOpen(i.needSym === "wild" ? WILD : SCATTER))).map((i) => [i.id, i.cost(lvl(state.chipShop, i.id))]).concat(tuneLevel() < TUNE.max ? [["tune", TUNE.cost(tuneLevel())]] : [])').sort((a, b) => a[1] - b[1]);
    const o = opts.find(([, c]) => c <= st.chips - reserve);
    if (!o) break;
    if (o[0] === 'tune') g('buyTune()'); else g(`buyShop('chipShop', CHIP_SHOP, 'chips', '${o[0]}')`);
  }
}
function spendShop(items, key, cur) {
  for (;;) {
    const opts = g(`${items}.filter((i) => !(i.max && lvl(state.${key}, i.id) >= i.max)).map((i) => [i.id, i.cost(lvl(state.${key}, i.id))])`).sort((a, b) => a[1] - b[1]);
    if (!opts.length || opts[0][1] > S()[cur]) break;
    g(`buyShop('${key}', ${items}, '${cur}', '${opts[0][0]}')`);
  }
}
// Bank Notes: the skill tree (cheapest open star first, the centre when it opens), or the old Bank shop
function spendNotes() {
  if (g('typeof buyNode === "function"')) {
    spendNight();
    for (;;) {
      // a sensible player: Bank Note and bank-line stars first, else the branch with the fewest stars (spread out), cheapest first
      const id = g(`(() => { const o = TREE.nodes.filter((n) => treeOpen(n.id) && state.notes >= nodeCost(n)); if (!o.length) return '';
        const own = (b) => TREE.nodes.filter((n) => n.b === b && state.tree && state.tree[n.id]).length;
        const key = (n) => (n.fx.notes || n.fx.need ? -1e6 : 0) + own(n.b) * 10 + nodeCost(n);
        o.sort((a, b) => key(a) - key(b)); return o[0].id; })()`);
      if (!id) break;
      g(`buyNode('${id}')`); mark();
      if (S().won) first('won', 'WON: the centre node is bought');
    }
  } else if (g('typeof BANK_SHOP !== "undefined"')) spendShop('BANK_SHOP', 'bank', 'notes');
}
// After Hours (js/nightchart.js): the player turns the chart over right after the win and lights what they can.
// Wagers and lever pulls are not played here: the wager counts as won a day after the chart is turned, 10 pulls per minute.
let nightDay = 0;
function spendNight() {
  if (g('nightSeen()')) { g('openNight()'); nightDay = day(); first('night', 'the chart is turned over'); mark(); }
  if (!S().night) return;
  g('feat("pulls", 10)');
  if (day() > nightDay + 1 && !S().wagers.won) S().wagers.won = 1;
  for (const C of g('checkNight()')) { ev(`riddle solved: ${C.name}`); mark(); }
  for (;;) {
    const id = g(`(() => { const o = NIGHT.nodes.filter((n) => nightOpen(n.id) && state.notes >= n.cost); if (!o.length) return ''; o.sort((a, b) => a.cost - b.cost || a.b - b.b); return o[0].id; })()`);
    if (!id) break;
    g(`buyNight('${id}')`); mark();
    if (/-10$/.test(id)) ev(`finished ${id}, ${g('nightStars()')} stars, break ${S().stats.breaks}, pier ${g('pierCount()') + 1}`);
    if (id === 'n-lantern') first('lantern', 'THE LANTERN IS LIT');
  }
  while (g('nightDone("lantern")') && g('buyOil()')) mark();
  // the next pier: once won here, with every riddle solved that can be, and every star behind them lit
  if (S().won && g('pierCount() < 6 && CONSTELLATIONS.every((C) => nightFound(C.id) || C.count === "piers" || (C.count === "farBreaks" && !pierCount())) && !NIGHT.nodes.some((n) => nightOpen(n.id))')) {
    ev(`PIER ${g('pierCount()') + 2} after ${S().stats.breaks} breaks`); mark();
    g('openPier(pierRulesLeft()[0].id)');
  }
}
function spendCrowns() {
  // Crown upgrades first (kept forever), cheapest first
  spendShop('CROWN_UPGRADES', 'crownUps', 'crowns');
}
function pickPaths() { g('PATHS').forEach((t, i) => { if (g(`pathTierOpen(${i}) && !pathTierPick(${i})`)) g(`pickPath('${t.opts[0].id}')`); }); }
function housekeeping() {
  if (g('roostOpen()')) { first('roost', 'Gull Roost opens'); spendShop('ROOST_SHOP', 'roost', 'shards'); }
  if (g('masteryOpen()')) first('mastery', 'Symbol Mastery opens');
  if (g('typeof bankOpen === "function" && bankOpen()')) first('bank', 'Break the Bank shown');
  if (g('wheelOpen()')) first('wheel', 'wheel opens');
  if (g('CHALLENGES.some(challengeUnlocked)')) first('challenges', 'challenges open');
  pickPaths();
  g('syncDeck(); for (const id of state.cardsNew.slice()) if (!specById(id).risky) addCard(id); cutWhere((c) => cardRank(c) <= 5)');
  if (S().gold > 0) spendShop('VAULT_SHOP', 'vault', 'gold');
  // a full gem chest blocks smelting: merge, then break the weakest unsocketed gems
  if (g('state.gems.length >= chestSize() - 1')) {
    g('autoMerge()');
    g('while (state.gems.length >= chestSize() - 1) { const free = state.gems.filter((x) => !state.sockets.includes(x.id)).sort((a, b) => traitValue(a) - traitValue(b)); if (!free.length || !breakGem(free[0].id)) break; }');
  }
  if (S().notes > 0 || S().won || S().night) spendNotes();
  spendCrowns();
  const got = g('checkAchievements().length'); if (got) mark();
}
function doCashout(rm) {
  const f = g('chipsOnCashout()');
  const viaAd = adOn('cash') && g('cashAdReady()');
  if (viaAd) adsWatched.cash++;
  const inCh = S().challenge;
  g(viaAd ? 'cashOutWithAd()' : 'cashOut()');
  if (!inCh) runs.push({ min: rm, chips: f * (viaAd ? 1.5 : 1) });
  first('cashout', 'first cash-out');
  spendChips();
  if (g('canSmelt()')) { const r = g('smelt()'); ev(`SMELT ${S().stats.smelts}: ${r.gold} gold`); mark(); first('smelt' + S().stats.smelts); }
}
let freeAcc = 0;
let lastRate = 0, rateDrops = 0, minuteMark = 0, chStart = 0;
function chooseChallenge() {
  if (!P.challenges || S().challenge) return;
  const dc = g('dailyChallenge()');
  let id = null;
  if (dc && !dc.done) id = dc.t.id;
  else id = g('(CHALLENGES.find((t) => challengeUnlocked(t) && !(state.challenges[t.id] && state.challenges[t.id].done)) || {}).id || null');
  if (!id) return;
  if (g('chipsOnCashout()') > 0) doCashout(g('runMinutes()'));
  if (g(`startChallenge('${id}')`)) { chStart = now; minuteMark = 0; lastRate = 0; rateDrops = 0; }
}
const wall0 = Date.now === undefined ? 0 : require('perf_hooks').performance.now();
function second() {
  if (process.env.MAXWALL && require('perf_hooks').performance.now() - wall0 > +process.env.MAXWALL * 1000) process.exit(0);
  now += 1000; activeSec++;
  const st = S();
  if (g('boostNow() > 1')) boostSec++;
  // Like the app: while there are free spins, only free spins run
  if (S().freeSpins > 0) {
    freeAcc += 1000 / g('freeSpinDelay()');
    const k = g('multiK()');
    while (freeAcc >= 1) { freeAcc--; if (S().freeSpins > 0) g(`resolveSpin(false, ${k})`); }
  } else if (g('autoOn()')) {
    S().__acc = (S().__acc || 0) + 1000 / g('spinDelay()');
    const k = g('multiK()'); const respin = 1 - Math.pow(0.97, g("lvl(state.chipShop,'respin')"));
    while (S().__acc >= 1) { S().__acc--; g(`resolveSpin(false, ${k})`); if (rnd() < respin) g('resolveSpin(false, 1)'); }
  } else g('resolveSpin(true, 1); resolveSpin(true, 1)');
  g('tickWheel(1); tickGulls(1); tickHand(1); state.money += interestPerSec(); tickMechanic(1); tickAuto(); trackChallenge();');
  if (activeSec % 10 === 0) g('checkTrophies()');
  if (activeSec % 5 === 0) g('buyCheapest(1000); if (gildReady()) gildAll();'); // the Mechanic also buys each second
  if (st.offer) {
    if (adOn('card') && g('cardAdReady()')) { g('adExtraDraw()'); adsWatched.card++; }
    g('chooseCard(state.offer.reduce((a, c) => (cardScore(c) > cardScore(a) ? c : a)))');
  }
  if (st.wheelSpins > 0 && activeSec % 10 === 0) g('spinWheel()');
  if (adOn('boost') && activeSec % 60 === 0 && g('boostReady()')) { g('addBoost()'); adsWatched.boost++; }
  if (adOn('crowns') && activeSec % 150 === 0 && g('adReady()')) { g('rewardAd()'); adsWatched.crowns++; }
  if (activeSec % 60 === 30) housekeeping();
  if (g('typeof canBreak === "function" && canBreak()') && activeSec % 60 === 45) {
    const viaAd = adOn('brk') && g('breakAdReady()'); if (viaAd) adsWatched.brk = (adsWatched.brk || 0) + 1;
    const r = g(`breakBank(${viaAd})`); ev(`BREAK ${S().stats.breaks}: +${r && r.notes} notes`); mark(); first('break' + S().stats.breaks);
    spendNotes(); spendChips(); minuteMark = 0; lastRate = 0; rateDrops = 0;
    return;
  }
  // Challenge runs: play to the goal (or the Daily Challenge goal), give up after 25 minutes
  if (st.challenge) {
    const t = g(`CHALLENGES.find((x) => x.id === '${st.challenge}')`), dc = g('dailyChallenge()');
    const goal = dc && dc.t.id === st.challenge && !dc.done ? dc.goal : t.goal;
    if (g('chScore()') >= goal || (now - chStart) / 60000 > 25) {
      if (process.env.CHLOG) console.log(`CH ${st.challenge} day ${((now - t0) / 864e5).toFixed(1)} decks ${g('chScore()').toFixed(1)}/${goal} deck ${g('deckIds().length')} min ${((now - chStart) / 60000).toFixed(1)}`);
      if (st.challenges[st.challenge].done) first('ch_' + st.challenge, `challenge beaten: ${t.name}`), mark();
      g('quitChallenge()'); spendChips(); minuteMark = 0; lastRate = 0; rateDrops = 0;
    }
    return;
  }
  const rm = g('runMinutes()');
  if (rm >= minuteMark + 1) {
    minuteMark = Math.floor(rm);
    const f = g('chipsOnCashout()'), rate = f / rm;
    if (f > 0 && (st.stats.cashouts > 0 || f >= g('rungCost(0)'))) {
      rateDrops = rate < lastRate * 1.01 ? rateDrops + 1 : 0;
      const rungReady = g('state.ladder < LADDER.length') && st.chips < g('rungCost(state.ladder)') && f + st.chips >= g('rungCost(state.ladder)');
      if (st.stats.cashouts === 0 || rungReady || rateDrops >= 2 || rm >= 45) { doCashout(rm); minuteMark = 0; lastRate = 0; rateDrops = 0; return; }
    }
    lastRate = rate;
  }
}
function session(minutes) {
  // coming back: offline earnings, the welcome-back ad, the daily bonus (+ its ad)
  const off = g('applyOffline()');
  if (off && adOn('offline') && g('offlineAdReady()')) { g('doubleOffline()'); adsWatched.offline++; }
  g('state.offlinePending = 0');
  if (g('state.stats.cashouts >= GATES.rewardsCashouts && dailyReady()')) { g('claimDaily()'); if (adOn('daily') && g('dailyDoubleReady()')) { g('doubleDaily()'); adsWatched.daily++; } }
  minuteMark = Math.floor(g('runMinutes()'));
  if (P.cashout === 'now') { // short visit: buy what the offline coins pay for, cash out if worth it
    g('for (let i = 0; i < 50; i++) { buyCheapest(500); if (gildReady()) gildAll(); }');
    housekeeping();
  }
  chooseChallenge();
  const end = now + minutes * 60000;
  while (now < end) {
    second();
    if (P.cashout === 'now' && end - now < 30000 && !S().challenge && g('chipsOnCashout()') > 0 && g('runMinutes()') >= 1) {
      // leave a bit of the run going when it's young: cash out only when it beats the last one
      const rm = g('runMinutes()'), f = g('chipsOnCashout()');
      if (f >= (S().runs[0] ? S().runs[0].chips * 0.9 : 0) || rm > 600) doCashout(rm);
    }
  }
  housekeeping();
  g('state.lastSeen = Date.now()');
}

// SAVE_WON=/tmp/won.json writes the game at the end of the day it is won, and stops there
// SAVE_AT=10 SAVE=/tmp/d10.json writes the game after day 10; LOAD=/tmp/d10.json starts from such a file (days count on from there)
let d0 = 0;
if (process.env.LOAD) { const o = JSON.parse(fs.readFileSync(process.env.LOAD, 'utf8')); now = t0 + o.day * 864e5; d0 = o.day; g(`state = load(${JSON.stringify(JSON.stringify(o.state))})`); }
const snapshots = {};
for (let d = d0; d < days; d++) {
  for (const [h, minutes] of P.sessions) {
    const at = t0 + d * 864e5 + h * 3600e3;
    if (at > now) now = at;
    session(minutes);
  }
  if (process.env.PROGRESS && S().night) process.stderr.write(`day ${d + 1}: pier ${g('pierCount()') + 1}, night ${g('nightStars()')}, oil ${S().night.oil}, best ${S().stats.bestMoney.toExponential(1)}, `);
  if (process.env.PROGRESS) process.stderr.write(`day ${d + 1}: smelts ${S().stats.smelts}, breaks ${S().stats.breaks || 0}, stars ${g('typeof treeCount === "function" ? treeCount() : 0')}\n`);
  if (process.env.SAVE_AT && +process.env.SAVE_AT === d + 1) fs.writeFileSync(process.env.SAVE, JSON.stringify({ day: d + 1, state: S() }));
  if (process.env.SAVE_WON && S().won) { fs.writeFileSync(process.env.SAVE_WON, JSON.stringify({ day: d + 1, state: S() })); console.log(log.join('\n')); process.exit(0); }
  if ([7, 14, 30, 60, 90].includes(d + 1)) {
    const st = S();
    snapshots[d + 1] = { smelts: st.stats.smelts, breaks: st.stats.breaks || 0, ladder: st.ladder, stakes: st.stakes || 0, cashouts: st.stats.cashouts,
      ach: g('achCount()'), chDone: g('Object.values(state.challenges).filter((t) => t.done).length'), cards: g('SPECIALS.filter(specUnlocked).length'),
      gold: Math.round(st.gold), notes: st.notes || 0, tree: g('typeof treeCount === "function" ? treeCount() : null'), won: !!(st.won || (st.stats && st.stats.won)), night: g('nightStars()'), oil: st.night ? st.night.oil : 0, pier: g('pierCount()') + 1 };
  }
}

const st = S();
console.log(`=== ${profileName} player, ${days} days, ads ${ads ? 'on' : 'off'}, seed ${seed} ===`);
console.log(log.join('\n'));
// gaps without anything new
news.sort((a, b) => a - b);
let gap = 0, gapAt = 0;
for (let i = 1; i < news.length; i++) if (news[i] - news[i - 1] > gap) { gap = news[i] - news[i - 1]; gapAt = news[i - 1]; }
const tail = days - (news.length ? news[news.length - 1] : 0);
console.log(`\nactive play ${(activeSec / 3600).toFixed(1)} h over ${days} days; Ad Boost on ${(100 * boostSec / Math.max(1, activeSec)).toFixed(0)}% of active time`);
console.log(`ads watched: ${JSON.stringify(adsWatched)}`);
console.log(`longest gap without news: ${gap.toFixed(2)} days (from day ${gapAt.toFixed(2)}); since the last news: ${tail.toFixed(2)} days`);
const buckets = [[0, 3], [3, 6], [6, 10], [10, 20], [20, 45], [45, 1e9]];
const recent = runs.slice(-60);
console.log('chips per minute by run length (last 60 runs): ' + buckets.map(([a, b]) => { const r = recent.filter((x) => x.min >= a && x.min < b); return r.length ? `${a}-${b === 1e9 ? '+' : b} min: ${(r.reduce((x, y) => x + y.chips / y.min, 0) / r.length).toPrecision(3)} (${r.length})` : null; }).filter(Boolean).join(' · '));
console.log('snapshots: ' + JSON.stringify(snapshots));
console.log('firsts (day): ' + JSON.stringify(Object.fromEntries(Object.entries(firsts).map(([k, v]) => [k, +v.toFixed(2)]))));
console.log('income factors: ' + g('incomeFactors()').map(([k, v]) => `${k} x${v < 1e4 ? v.toFixed(2) : v.toExponential(1)}`).join(', '));
console.log(`challenge bonus x${g('challengeChipMult()').toFixed(2)}, achievement bonuses: ${g('achPerkLines().join(", ")')}`);
