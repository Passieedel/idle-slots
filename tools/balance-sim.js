// Balance sim: plays the real rules from js/config.js + js/core.js on a virtual clock.
// Run: node tools/balance-sim.js [hours=14] [seed=1] [ach=1] [path=0] [deck=1]   (deck=0: never trims number cards)   (ach=0 leaves achievement rewards out, to compare;
//   path = which Foundry Path option to take on every tier: 0, 1 or 2)
// Also plays the late systems: Gull Roost (shards on the cheapest roost upgrade), Foundry Paths, Break the Bank (Bank Notes cheapest first).
// Player model: active player. Buys the cheapest coin upgrade every second, gilds, picks the best card,
// spins the wheel, cashes out once the cash-out buys the next rung, or chips per minute stop rising, then buys the next ladder rung
// if affordable, else chip-shop upgrades cheapest first (keeping savings for a rung that is close). Smelts when it can.
const fs = require('fs'), vm = require('vm'), path = require('path');
const hours = +process.argv[2] || 14, seed = +process.argv[3] || 1, withAch = process.argv[4] !== '0', pathPick = +process.argv[5] || 0, deckPlay = process.argv[6] !== '0';
let now = Date.UTC(2026, 0, 6, 12); // a Tuesday, no weekend events
class VDate extends Date { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } }
let s = seed; const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
const M = Object.create(Math); M.random = rnd;
const store = {};
const ctx = { console, Math: M, Date: VDate, JSON, localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: () => {} }, scheduleSpin: () => {}, btoa: () => '', atob: () => '', encodeURIComponent, decodeURIComponent, unescape, escape };
vm.createContext(ctx);
const src = ['config', 'nightchart', 'core', 'story'].concat(withAch ? ['achievements'] : []).map((f) => fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8')).join('\n')
  + '\n;this.__ = { get state() { return state; }, set state(v) { state = v; } };';
vm.runInContext(src, ctx);
const g = (code) => vm.runInContext(code, ctx);
if (process.env.SET) g(process.env.SET); // try other numbers: SET='CONFIG.smeltMinChips = 1e5' node tools/balance-sim.js
g('state = newState(); state.runStart = Date.now(); buildPocketMap();');
if (process.env.BOOST) g('state.boostUntil = 1e15'); // BOOST=1: the Ad Boost runs all the time
const S = () => g('state');

const log = [], cashouts = [], buys = [];
let spinAcc = 0, lastRate = 0, rateDrops = 0, minuteMark = 0;
const T = () => (now - t0) / 60000; const t0 = now;
const ev = (msg) => log.push(`${T().toFixed(1).padStart(6)} min  ${msg}`);

function spendChips() {
  let n = 0, spent = 0;
  for (;;) {
    const rc = g('rungCost(state.ladder)'), st = S();
    if (g('state.ladder < LADDER.length') && st.chips >= rc) { g('buyRung()'); ev(`rung ${st.ladder}: ${g('LADDER[state.ladder-1].name')} (${rc})`); continue; }
    if (g('stakesOpen()') && st.chips >= g('stakeCost()')) { g('buyStake()'); continue; }
    // keep savings when the next rung (or stake) is within 3× of what we have
    const target = g('state.ladder < LADDER.length') ? rc : g('stakeCost()');
    const reserve = target <= 3 * st.chips ? target * 0.5 : 0;
    const opts = g('CHIP_SHOP.filter((i) => !(i.max && lvl(state.chipShop, i.id) >= i.max) && !(i.perk && !hasPerk(i.perk)) && !(i.needSym && !symOpen(i.needSym === "wild" ? WILD : SCATTER))).map((i) => [i.id, i.cost(lvl(state.chipShop, i.id))]).concat(tuneLevel() < TUNE.max ? [["tune", TUNE.cost(tuneLevel())]] : [])').sort((a, b) => a[1] - b[1]);
    const o = opts.find(([, c]) => c <= st.chips - reserve);
    if (!o) break;
    if (o[0] === 'tune') g('buyTune()'); else g(`buyShop('chipShop', CHIP_SHOP, 'chips', '${o[0]}')`); n++; spent += o[1];
  }
  return { n, spent };
}
function spendGold() {
  for (;;) {
    const opts = g('VAULT_SHOP.filter((i) => !(i.max && lvl(state.vault, i.id) >= i.max)).map((i) => [i.id, i.cost(lvl(state.vault, i.id))])').sort((a, b) => a[1] - b[1]);
    if (!opts.length || opts[0][1] > S().gold) break;
    g(`buyShop('vault', VAULT_SHOP, 'gold', '${opts[0][0]}')`);
  }
}

function spendShop(items, key, cur) {
  for (;;) {
    const opts = g(`${items}.filter((i) => !(i.max && lvl(state.${key}, i.id) >= i.max)).map((i) => [i.id, i.cost(lvl(state.${key}, i.id))])`).sort((a, b) => a[1] - b[1]);
    if (!opts.length || opts[0][1] > S()[cur]) break;
    g(`buyShop('${key}', ${items}, '${cur}', '${opts[0][0]}')`);
  }
}
function pickPaths() {
  g('PATHS').forEach((t, i) => { if (g(`pathTierOpen(${i}) && !pathTierPick(${i})`)) { g(`pickPath('${t.opts[pathPick].id}')`); ev(`path ${i + 1}: ${t.opts[pathPick].name}`); } });
}
// Bank Tree: cheapest open star first, notables and keystones before plain stars of the same price
function spendTree() {
  for (;;) {
    const id = g(`(() => { const o = TREE.nodes.filter((n) => treeOpen(n.id) && state.notes >= n.cost); o.sort((a, b) => a.cost - b.cost); return o.length ? o[0].id : ''; })()`);
    if (!id) break;
    g(`buyNode('${id}')`);
  }
}
let freeAcc = 0;
let roostAt = -1, bankAt = -1;
for (let sec = 0; sec < hours * 3600; sec++) {
  now += 1000;
  const st = S();
  // spins
  // Like the app: while there are free spins, only free spins run
  if (S().freeSpins > 0) {
    freeAcc += 1000 / g('freeSpinDelay()');
    const k = g('multiK()');
    while (freeAcc >= 1) { freeAcc--; if (S().freeSpins > 0) g(`resolveSpin(false, ${k})`); }
  } else if (g('autoOn()')) {
    spinAcc += 1000 / g('spinDelay()');
    const k = g('multiK()'); const respin = 1 - Math.pow(0.97, g("lvl(state.chipShop,'respin')"));
    while (spinAcc >= 1) { spinAcc--; g(`resolveSpin(false, ${k})`); if (rnd() < respin) g('resolveSpin(false, 1)'); }
  } else { g('resolveSpin(true, 1); resolveSpin(true, 1)'); } // lever: 2 pulls a second
  g('tickWheel(1); tickGulls(1); tickHand(1); state.money += interestPerSec();');
  if (sec % 60 === 15) {
    if (g('roostOpen()')) { if (roostAt < 0) { roostAt = T(); ev('Gull Roost opens'); } spendShop('ROOST_SHOP', 'roost', 'shards'); }
    pickPaths();
    if (deckPlay) g('syncDeck(); for (const id of state.cardsNew.slice()) if (!specById(id).risky) addCard(id); cutWhere((c) => cardRank(c) <= 5)'); // a deck builder adds every new card (they never join by themselves) and trims the 2s to 5s
    if (g('bankOpen()') && bankAt < 0) { bankAt = T(); ev('Break the Bank shown (BANK.open smelts)'); }
    for (let ch; (ch = g('storyNext()'));) { g(`markStory('${ch.id}')`); ev(`story: ${ch.title}`); }
  }
  g('buyCheapest(200); if (gildReady()) gildAll();');
  if (st.offer) g('chooseCard(state.offer.reduce((a, c) => (cardScore(c) > cardScore(a) ? c : a)))');
  if (st.wheelSpins > 0 && sec % 10 === 0) g('spinWheel()');
  if (withAch && sec % 60 === 30) { const got = g('checkAchievements().length'); if (got && g('state.gold') > 0) spendGold(); }
  // cash-out decision, once a minute
  const rm = g('runMinutes()');
  if (rm >= minuteMark + 1) {
    minuteMark = Math.floor(rm);
    const f = g('chipsOnCashout()');
    const first = st.stats.cashouts === 0;
    const rate = f / rm;
    if (f > 0 && (!first || f >= g('rungCost(0)'))) {
      rateDrops = rate < lastRate * 1.01 ? rateDrops + 1 : 0;
      const rungReady = g('state.ladder < LADDER.length') && st.chips < g('rungCost(state.ladder)') && f + st.chips >= g('rungCost(state.ladder)');

      if (first || rungReady || rateDrops >= 2 || rm >= 45) {
        const E = st.earned, L = g('totalLevels()');
        g('cashOut()');
        const b = spendChips();
        cashouts.push({ t: T(), min: rm, chips: f, E, L, buys: b.n, spent: b.spent, left: S().chips, shop: Object.values(S().chipShop).reduce((a, x) => a + x, 0) });
        minuteMark = 0; lastRate = 0; rateDrops = 0;
        if (g('canSmelt()')) { const r = g('smelt()'); ev(`SMELT ${S().stats.smelts}: ${r.gold} gold · draws ${S().stats.draws}, rounds ${S().stats.rounds}, cash-outs ${S().stats.cashouts}, wheel spins ${S().stats.wheelSpins}, jinx burned ${S().stats.jinxBurned}, deck ${g('deckCount()')} (${g('specsInDeck().length')} casino), cards unlocked ${g('SPECIALS.filter(specUnlocked).length')}`); spendGold(); spendChips(); pickPaths(); }
        continue;
      }
    }
    lastRate = rate;
  }
  // Break the Bank as soon as a run can (the player model takes the first chance)
  if (sec % 60 === 45 && g('canBreak()')) {
    const E = S().earned, r = g('breakBank()');
    ev(`BREAK ${S().stats.breaks}: +${r.notes} notes (run earned ${E.toExponential(2)}), tree ${g('treeCount()')}/200, next line ${g('bankNeed()').toExponential(0)}`);
    spendTree(); spendChips(); minuteMark = 0; lastRate = 0; rateDrops = 0;
    continue;
  }
}

const st = S();
console.log(`=== ${hours} h sim, seed ${seed} ===`);
console.log(log.join('\n'));
console.log('\ncash-outs (min = run length; buys = chip-shop levels bought right after; spent/got):');
for (const c of cashouts) console.log(`${c.t.toFixed(0).padStart(5)} min  run ${c.min.toFixed(0).padStart(2)} min  +${String(c.chips).padStart(9)} chips  buys ${String(c.buys).padStart(2)}  spent ${String(Math.round(c.spent)).padStart(8)}  shop lvls ${String(c.shop).padStart(3)}  levels ${c.L}  earned ${c.E.toExponential(2)}`);
const runs = cashouts.map((c) => c.min);
const sum = (a) => a.reduce((x, y) => x + y, 0);
console.log(`\nSUMMARY cashouts ${cashouts.length}, run length ${Math.min(...runs).toFixed(0)}-${Math.max(...runs).toFixed(0)} min, smelts ${st.stats.smelts}, ladder ${st.ladder}, stakes ${st.stakes}`);
const first5 = cashouts.slice(0, 5);
console.log(`first 5 cash-outs: chip-shop levels bought ${first5.map((c) => c.buys).join(', ')}`);
console.log(`avg chip-shop levels bought per cash-out: ${(sum(cashouts.map((c) => c.buys)) / cashouts.length).toFixed(1)}`);
console.log('chip shop now: ' + JSON.stringify(st.chipShop));
console.log(`late systems: gulls ${st.gulls.toExponential(2)} (roost ${JSON.stringify(st.roost)}, income x${g('gullMult()').toFixed(2)}), paths ${JSON.stringify(st.paths)}, breaks ${st.stats.breaks || 0}, notes left ${st.notes}, tree ${g('treeCount()')}/200${st.won ? ' WON at ' + ((st.won - t0) / 3600000).toFixed(1) + ' h' : ''}, best run earned so far ${Math.max(...cashouts.map((c) => c.E)).toExponential(2)}`);
console.log('income factors: ' + g('incomeFactors()').map(([k, v]) => `${k} x${v.toFixed(2)}`).join(', '));
if (withAch) console.log(`achievements ${g('achCount()')}/${g('ACHIEVEMENTS.length')}, crowns ${st.crowns}, shards ${st.shards}, gold in vault ${JSON.stringify(st.vault)}`);
