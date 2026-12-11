// Rule checks for js/core.js without a browser. Run: node tests/core.test.js
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const store = {};
const ctx = { console, Math, Date, JSON, localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => delete store[k] }, btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), scheduleSpin: () => {}, encodeURIComponent, decodeURIComponent, unescape, escape };
vm.createContext(ctx);
const src = ['config', 'core'].map((f) => fs.readFileSync(require('path').join(__dirname, '..', 'js', f + '.js'), 'utf8')).join('\n') + '\n;this.__ = { get state() { return state; }, set state(v) { state = v; } };';
vm.runInContext(src, ctx);
const g = (code) => vm.runInContext(code, ctx);
let n = 0; const t = (name, f) => { f(); n++; console.log('ok', name); };
t('combos', () => {
  assert.equal(g('evalRow([6,6,6,6,6]).key'), 'mega');
  assert.equal(g('evalRow([1,1,1,1,1]).key'), 'jackpot');
  assert.equal(g('evalRow([1,1,1,2,2]).key'), 'full');
  assert.equal(g('evalRow([0,1,2,3,4]).key'), 'straight5');
  assert.equal(g('evalRow([0,1,2,3,6]).key'), 'straight4');
  assert.equal(g('evalRow([1,1,2,2,5]).key'), 'twopair');
  assert.equal(g('evalRow([3,3]).key'), 'pair');
  assert.equal(g('scoreRow([6,6,6,6,WILD]).key'), 'mega');
  assert.equal(g('scoreRow([2,SCATTER,2]).key'), 'pair');
});
t('buy and gild', () => {
  g('state.money = 1e9; buySpeed(); buyReel(); buyReel();');
  assert.equal(g('reelCount()'), 3);
  g('state.money = 1e12; buyLevels(0,0,"max")');
  assert.equal(g('state.rows[0].reels[0]'), 75);
  assert.ok(g('canGild(0,0)'));
  assert.ok(g('gild(0,0)'));
  assert.equal(g('reelCap(0,0)'), 150);
  assert.ok(g('state.meter > 0 || state.drawsRun > 0'));
});
t('spin pays', () => {
  const m0 = g('state.money'); const r = g('resolveSpin(true, 1)');
  assert.ok(r.total > 0 && g('state.money') >= m0 + r.total - 1e-6);
});
t('cash out', () => {
  g('state.money = 1e30; for (let i=0;i<30;i++) buyCheapest(500); gildAll(); buyCheapest(5000);');
  assert.ok(g('totalLevels()') >= 250, 'levels ' + g('totalLevels()'));
  const f = g('chipsOnCashout()'); assert.ok(f > 0);
  const res = g('cashOut()'); assert.ok(res.chips >= f);
  assert.equal(g('reelCount()'), 1); assert.equal(g('state.stats.cashouts'), 1);
  assert.equal(g('state.lastRolls.length'), 0);
});
t('ladder and shop', () => {
  g('state.chips = 1e6');
  assert.ok(g('buyRung()')); assert.ok(g('hasRung("choice2")'));
  assert.ok(g('buyShop("chipShop", CHIP_SHOP, "chips", "house")'));
});
t('smelt and gems', () => {
  g('state.chipsThisSmelt = 1e5'); assert.ok(g('canSmelt()'));
  const r = g('smelt()'); assert.ok(r.gold > 0 && r.gem);
  assert.equal(g('state.chips'), 0); assert.equal(g('state.ladder'), 0);
  g('state.shards = 100; state.gems = []; for (let i=0;i<3;i++) cutGem("ruby")');
  const ids = g('state.gems.map(x=>x.id)');
  assert.ok(g(`canMerge(${JSON.stringify(ids)})`));
  const m = g(`mergeGems(${JSON.stringify(ids)})`); assert.equal(m.tier, 1);
  assert.ok(g(`socketGem(0, ${m.id})`)); assert.ok(g('gemMult(0, "ruby") > 1'));
});
t('wheel', () => {
  g('state.stats.cashouts = 5; state.wheelSpins = 3; buildPocketMap()');
  const r = g('spinWheel()'); assert.ok(r && r.text); assert.equal(g('state.wheelSpins'), 2);
});
t('cards', () => {
  assert.equal(g('bestHand([0,13,26,39,1]).id'), 'four');
  g('state.meter = 0; addMeter(cardNeed() * 3); processDraws()');
  if (g('state.offer')) g('chooseCard(state.offer[0])');
  assert.ok(g('state.hand.length') >= 1);
});
t('save roundtrip', () => {
  g('state.money = 12345; save()');
  const code = g('exportSave()');
  g('state.money = 1'); assert.ok(g(`importSave(${JSON.stringify(code)})`));
  assert.equal(Math.round(g('state.money')), 12345);
  assert.ok(!g('importSave("garbage")'));
});
t('offline', () => {
  g('state.speedLvl = 3; state.lastRolls = [100,100,100]; state.lastSeen = Date.now() - 3600e3');
  const o = g('applyOffline()'); assert.ok(o && o.earned > 0 && o.spins > 0);
});
t('daily', () => { assert.ok(g('dailyReady()')); assert.ok(g('claimDaily()')); assert.ok(!g('dailyReady()')); });
t('challenge', () => {
  g('state.stats.cashouts = 50; state.stats.smelts = 5'); const id = g('CHALLENGES[0].id');
  g(`startChallenge("${id}")`); assert.equal(g('state.challenge'), id); g('quitChallenge()'); assert.equal(g('state.challenge'), null);
});
console.log(n, 'checks passed');
