// Rule checks for js/core.js without a browser. Run: node tests/core.test.js
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const store = {};
const ctx = { console, Math, Date, JSON, localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => delete store[k] }, btoa: (s) => Buffer.from(s, 'binary').toString('base64'), atob: (s) => Buffer.from(s, 'base64').toString('binary'), scheduleSpin: () => {}, encodeURIComponent, decodeURIComponent, unescape, escape };
vm.createContext(ctx);
const src = ['config', 'nightchart', 'core', 'story', 'achievements'].map((f) => fs.readFileSync(require('path').join(__dirname, '..', 'js', f + '.js'), 'utf8')).join('\n') + '\n;this.__ = { get state() { return state; }, set state(v) { state = v; } };';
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
  assert.equal(g('scoreRow([6,6,6,6,WILD]).key'), 'four', 'a wild never becomes a locked Seven');
  g('state.stats.cashouts = 99'); assert.equal(g('scoreRow([6,6,6,6,WILD]).key'), 'mega'); g('state.stats.cashouts = 0');
  assert.equal(g('scoreRow([2,SCATTER,2]).key'), 'pair');
});
t('symbol unlocks', () => {
  assert.equal(g('symCount()'), 4, 'four symbols at the start');
  assert.equal(g('wildChance()'), 0); assert.equal(g('scatterChance()'), 0);
  const w = g('rowWeights(0)'); assert.ok(w[4] === 0 && w[5] === 0 && w[6] === 0);
  for (let i = 0; i < 300; i++) assert.ok(g('rollReel(rowWeights(0))') < 4);
  assert.ok(!g("buyShop('chipShop', CHIP_SHOP, 'chips', 'wild')") || false);
  g('state.stats.cashouts = 1'); assert.equal(g('symCount()'), 5);
  g('state.stats.cashouts = 12'); assert.equal(g('symCount()'), 7); assert.ok(g('wildChance() > 0 && scatterChance() > 0'));
  g('state.stats.cashouts = 0');
});
t('reel tuning shifts odds up', () => {
  g('state.stats.cashouts = 99; state.tune = 0'); const a = g('baseWeights()');
  g('state.chips = 1e9'); assert.ok(g('buyTune()')); assert.equal(g('state.tune'), 1);
  const b = g('baseWeights()'), sum = (x) => x.reduce((p, q) => p + q, 0);
  assert.ok(Math.abs(sum(a) - sum(b)) < 1e-9, 'total weight kept');
  assert.ok(b[0] < a[0] && b[6] > a[6], 'cherry down, seven up');
  g('state.tune = TUNE.max'); assert.ok(!g('buyTune()'), 'max level');
  g('state.tune = 0; state.chips = 0; state.stats.cashouts = 0');
});
t('buy and gild', () => {
  g('state.money = 1e9; buyReel(); buyReel();'); assert.ok(g('autoOn()'), 'autospin is on');
  assert.equal(g('reelCount()'), 3);
  g('state.money = 1e12; buyLevels(0,0,"max")');
  assert.equal(g('state.rows[0].reels[0]'), 100);
  assert.ok(g('canGild(0,0)'));
  assert.ok(g('gild(0,0)'));
  assert.equal(g('reelCap(0,0)'), 200);
  assert.ok(g('state.meter > 0 || state.drawsRun > 0'));
});
t('spin pays', () => {
  const m0 = g('state.money'); const r = g('resolveSpin(true, 1)');
  assert.ok(r.total > 0 && g('state.money') >= m0 + r.total - 1e-6);
});
t('cash out', () => {
  
  for (let i = 0; i < 40 && g('totalLevels()') < g('CONFIG.cashoutMinLevels'); i++) g('state.money = 1e300; gildAll(); buyCheapest(5000);');
  assert.ok(g('totalLevels()') >= g('CONFIG.cashoutMinLevels'), 'levels ' + g('totalLevels()'));
  g('state.earned = 1e9'); const f = g('chipsOnCashout()'); assert.ok(f > 0);
  const res = g('cashOut()'); assert.ok(res.chips >= f);
  assert.equal(g('reelCount()'), 1); assert.equal(g('state.stats.cashouts'), 1);
  assert.equal(g('state.lastRolls.length'), 0);
});
t('chips come from income only', () => {
  const now = Date.now();
  g(`state.runStart = ${now}; state.rows = [{ reels: [200], gold: [1] }]; state.earned = 1e8`); const a = g('chipsOnCashout()');
  g(`state.runStart = ${now} - 60 * 60000`); assert.equal(g('chipsOnCashout()'), a, 'run time does not matter');
  g('state.earned = 1e10'); const b = g('chipsOnCashout()');
  assert.ok(b > 2.5 * a, 'more income, clearly more chips');
  g('state.earned = nextChipCoins()'); assert.ok(Math.abs(g('chipsOnCashout()') / b - 1.1) < 0.02, 'hint: coins for +10% chips');
  g('state.rows = [{ reels: [150], gold: [0] }]'); assert.equal(g('chipsOnCashout()'), 0, 'opens at 200 levels');
  g('state.rows = [{ reels: [200], gold: [1] }]; state.earned = 1e10; collectChips(); state.rows = [{ reels: [200], gold: [1] }]; state.earned = 5e9');
  assert.ok(g('chipsOnCashout()') >= 1, 'a smaller run than the last still cashes out (only 1 chip needed)');
  g('state.earned = 1'); assert.equal(g('chipsOnCashout()'), 0, 'a run worth 0 chips stays closed');
  g('state.lastEarned = 0; state.rows = [{ reels: [150], gold: [0] }]');
  g(`state.runStart = ${now}; state.earned = 0; state.money = 0; for (let i = 0; i < 20; i++) resolveSpin(true, 1)`); assert.ok(g('state.earned') > 0 && Math.abs(g('state.earned - state.money')) <= 1e-9 * g('state.money'), 'spins count as earned');
  g('state.vault.memory = 2'); assert.equal(g('rungCost(1)'), Math.ceil(250 * 0.5625)); g('state.vault.memory = 0');
});
t('ladder and shop', () => {
  g('state.chips = 1e6');
  assert.ok(g('buyRung()')); assert.ok(g('hasRung("choice2")'));
  assert.ok(g('buyShop("chipShop", CHIP_SHOP, "chips", "house")'));
});
t('smelt and gems', () => {
  g('state.chipsThisSmelt = CONFIG.smeltMinChips'); assert.ok(g('canSmelt()'));
  const r = g('smelt()'); assert.ok(r.gold > 0 && r.gem);
  assert.equal(g('state.chips'), 0); assert.equal(g('state.ladder'), 1, 'the ladder stays through a smelt');
  g('state.shards = 100; state.gems = []; for (let i=0;i<3;i++) cutGem("ruby")');
  const ids = g('state.gems.map(x=>x.id)');
  assert.ok(g(`canMerge(${JSON.stringify(ids)})`));
  const m = g(`mergeGems(${JSON.stringify(ids)})`); assert.equal(m.tier, 1);
  assert.ok(g(`socketGem(0, ${m.id})`)); assert.ok(g('gemMult(0, "ruby") > 1'));
});
t('wheel', () => {
  g('state.stats.cashouts = 5; state.wheelSpins = 3; buildPocketMap()');
  const r = g('spinWheel()'); assert.ok(r && r.text); assert.equal(g('state.wheelSpins'), 2);
  // No cap: spins pile up past the old tray of 10, then reset at a cash-out (upgrades stay)
  g('state.hand = []; state.wheelSpins = 0; state.wheelTimer = 0; tickWheel(CONFIG.wheelEvery * 40)'); assert.equal(g('state.wheelSpins'), 40);
  g('addSpins(25)'); assert.equal(g('state.wheelSpins'), 65);
  g('state.tokenShop.tray = 2; state.tokenShop.multi = 1; newRun()'); assert.equal(g('state.wheelSpins'), 4); assert.equal(g('state.tokenShop.multi'), 1);
  // Multi-spin uses a share of the saved spins, small at first and never all of them
  g('state.tokenShop.multi = 0; state.wheelSpins = 100'); assert.equal(g('spinsPerTurn()'), 1);
  g('state.tokenShop.multi = 1'); assert.equal(g('spinsPerTurn()'), 4);
  g('state.tokenShop.multi = 25'); assert.ok(g('spinsPerTurn()') < 50 && g('spinsPerTurn()') > 40);
  g('state.wheelSpins = 3'); assert.equal(g('spinsPerTurn()'), 1);
  g('state.tokenShop = {}');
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
t('ad boost and doubled offline earnings', () => {
  g('state.boostUntil = 0; state.adUses = { day: "", boost: 0, offline: 0 }');
  assert.equal(g('boostNow()'), 1);
  assert.equal(g('addBoost()'), 3600); assert.equal(g('boostNow()'), 2);
  const ips = g('incomePerSec()'); g('state.boostUntil = 0'); assert.ok(Math.abs(ips - 2 * g('incomePerSec()')) <= 1e-9 * ips, 'boost doubles income');
  g('state.boostUntil = 0'); for (let i = 0; i < 4; i++) assert.ok(g('addBoost()'));
  assert.ok(!g('boostReady()'), 'stacks to 4 hours, no wasted ad'); assert.ok(g('boostLeft()') <= 4 * 3600 + 1);
  g('state.boostUntil = Date.now() + 3600e3'); g('state.adUses.boost = CONFIG.adBoost.perDay'); assert.ok(!g('boostReady()'), 'daily limit');
  // offline: 2 hours away, boost covered the first hour -> 1.5x a plain 2 hours
  g('state.lastRolls = [100,100,100]; state.boostUntil = 0; state.lastSeen = Date.now() - 7200e3');
  const plain = g('applyOffline()').earned;
  g('state.offlinePending = 0; state.lastSeen = Date.now() - 7200e3; state.boostUntil = state.lastSeen + 3600e3');
  const o = g('applyOffline()');
  assert.ok(Math.abs(o.earned / plain - 1.5) < 0.01, 'boosted hour pays double offline');
  const m = g('state.money'); assert.ok(g('offlineAdReady()'));
  const extra = g('doubleOffline()'); assert.ok(Math.abs(extra - o.earned) < 1e-6 * o.earned); assert.ok(g('state.money') > m);
  assert.equal(g('doubleOffline()'), 0, 'only once');
  g('state.lastSeen = Date.now() - 120e3; applyOffline()'); assert.ok(!g('offlineAdReady()'), 'short breaks get no offer');
  g('state.boostUntil = 0');
});
t('daily', () => { assert.ok(g('dailyReady()')); assert.ok(g('claimDaily()')); assert.ok(!g('dailyReady()')); });
t('challenge', () => {
  g('state.stats.cashouts = 50; state.stats.smelts = 5'); const id = g('CHALLENGES[0].id');
  g(`startChallenge("${id}")`); assert.equal(g('state.challenge'), id); g('quitChallenge()'); assert.equal(g('state.challenge'), null);
});
t('milestones', () => {
  assert.equal(g('milestonesAt(9)'), 0); assert.equal(g('milestonesAt(10)'), 1); assert.equal(g('milestonesAt(50)'), 3);
  assert.equal(g('milestonesAt(150)'), 5); assert.equal(g('nextMilestone(26)'), 50); assert.equal(g('nextMilestone(120)'), 150); assert.equal(g('milestonesAt(100)'), 4);
  g('state.meter = 0; state.drawsRun = 0; state.offer = null; state.pendingDraws = 0; state.rows = [{ reels: [9], gold: [0] }]; state.money = 1e9; buyLevels(0, 0, 1)');
  assert.ok(g('state.meter > 0 || state.pendingDraws > 0 || state.drawsRun > 0'), 'a milestone gives card points');
});
t('speed and luck are chip upgrades', () => {
  g('state.chipShop = {}; state.speedLvl = 1; state.chips = 1e6');
  const i0 = g('spinInterval()'), p0 = g('luckPoints(0)');
  assert.ok(g('buyShop("chipShop", CHIP_SHOP, "chips", "speed")')); assert.ok(g('spinInterval()') < i0);
  assert.ok(g('buyShop("chipShop", CHIP_SHOP, "chips", "luck")')); assert.equal(g('luckPoints(0)'), p0 + 1);
  g('state.rows = [{ reels: [300], gold: [2] }]; state.earned = 1e9'); assert.ok(g('!!cashOut()')); assert.equal(g('lvl(state.chipShop, "speed")'), 1, 'kept through a cash-out');
});
t('first run: autospin with the 3rd reel', () => {
  g('state.speedLvl = 0; state.rows = [{ reels: [1, 1], gold: [0, 0] }]'); assert.ok(!g('autoOn()'));
  g('addReel()'); assert.ok(g('autoOn()'));
});
t('autospin can be paused to pull by hand (Dec 18)', () => {
  g('state.speedLvl = 1; state.autoOff = true'); assert.ok(g('autoOn()') && !g('autoSpinning()'), 'paused, still autospin for time away');
  const p0 = g('state.feats.pulls || 0'); g('resolveSpin(true)'); assert.equal(g('state.feats.pulls'), p0 + 1, 'hand pull counts');
  g('state.autoOff = false'); assert.ok(g('autoSpinning()'));
});
t('mechanic', () => {
  g('state.ladder = 0; state.money = 1e12; state.rows = [{ reels: [1,1,1,1,1], gold: [0,0,0,0,0] }]');
  assert.equal(g('tickMechanic(4)'), 0, 'not hired before the ladder rung');
  g('state.ladder = 2'); const l0 = g('totalLevels()');
  g('state.money = 1e12'); g('tickMechanic(4)'); assert.ok(g('totalLevels()') > l0);
  g('state.mechanicOff = true'); assert.equal(g('tickMechanic(4)'), 0); g('state.mechanicOff = false');
});
t('deck building', () => {
  g('state.deck = null; state.deckSeen = []; state.specOff = {}; state.chipShop = {}; state.vault = {}; state.cut = []; state.hand = []; state.stats.cashouts = 60; state.stats.smelts = 0');
  g('syncDeck()');
  assert.equal(g('state.deck.length'), g('SPECIALS.filter((sp) => specUnlocked(sp) && !sp.risky).length'), 'every unlocked card that is not mixed joins the deck');
  assert.ok(!g('state.deck.some((id) => specById(id).risky)'), 'mixed cards never join by themselves');
  assert.equal(g('deckMin()'), 52); assert.equal(g('deckCount()'), 52 + g('state.deck.length'));
  // copies: up to copyCap(), each copy is its own card in the deck. Edits go to the planned deck (nextDeck()).
  const id = g('state.deck[0]');
  assert.ok(g(`addCard("${id}")`) && g(`addCard("${id}")`)); assert.equal(g(`copiesOf("${id}", nextDeck())`), 3);
  assert.equal(g(`copiesOf("${id}")`), 1, 'the deck in play keeps its cards until the next run');
  assert.ok(!g(`addCard("${id}")`), 'copy cap'); g('state.chipShop.sleeves = 1'); assert.ok(g(`addCard("${id}")`));
  assert.equal(g(`deckIds().filter((c) => isSpec(c) && specOf(c).id === "${id}").length`), 1, 'draws use the deck in play');
  assert.ok(g('planPending()')); g('applyPlan()'); assert.ok(!g('planPending()'));
  assert.equal(g(`deckIds().filter((c) => isSpec(c) && specOf(c).id === "${id}").length`), 4);
  // number cards come out freely while the deck stays at 52 or more
  g('state.plan = null; state.deck = state.deck.slice(0, 5)'); assert.equal(g('deckCount()'), 57);
  assert.equal(g('cutWhere((c) => cardRank(c) <= 5)'), 5, 'only 5 fit before the minimum'); assert.equal(g('deckCount(nextDeck())'), 52);
  assert.equal(g('state.cut.length'), 0, 'cuts wait for the next run too');
  assert.ok(!g('toggleCut(51)'), 'the deck never drops below 52');
  // at the minimum, taking a casino card out brings the best cut number card back
  g('state.plan = { deck: state.deck.slice(), cut: [0, 1, 2, 3, 12] }'); assert.ok(g(`removeCard("${g('state.deck[0]')}")`));
  assert.equal(g('deckCount(nextDeck())'), 52); assert.ok(!g('nextDeck().cut.includes(12)'), 'the ace is back');
  // trimming takes the weakest number cards out, down to the minimum
  g('state.plan = null'); assert.equal(g('trimDeck()'), 5); assert.equal(g('deckCount(nextDeck())'), 52);
  assert.ok(g('nextDeck().cut.every((c) => cardRank(c) <= 3)'), 'weakest first'); assert.equal(g('trimDeck()'), 0);
  assert.ok(g('toggleCut(nextDeck().cut[0])'), 'a cut card goes back in'); assert.ok(g(`removeCard("${g('state.deck[0]')}")`));
  g('applyPlan()'); assert.equal(g('state.cut.length'), 4);
  // undoing a change leaves no plan
  g('state.chipShop.sleeves = 2'); assert.ok(g(`addCard("${g('state.deck[0]')}")`) && g('planPending()'));
  assert.ok(g(`removeCard("${g('state.deck[0]')}")`)); assert.ok(!g('planPending()'), 'a plan equal to the deck in play is dropped');
  g('state.vault.scissors = 2'); assert.equal(g('deckMin()'), 44); assert.ok(g('toggleCut(51)')); g('applyPlan()');
  // a deck that shrank below its minimum (scissors gone) gets number cards back
  g('state.vault.scissors = 0; syncDeck()'); assert.ok(g('deckCount() >= 52'));
  g('uncutAll(); applyPlan()'); assert.equal(g('state.cut.length'), 0);
  // the deck can grow without limit
  g('for (const sp of SPECIALS.filter(specUnlocked)) addCard(sp.id)'); assert.ok(g('deckCount(nextDeck())') > 60);
  g('state.stats.smelts = 1'); const fresh = g('syncDeck().map((x) => x.id)'); assert.ok(fresh.includes('key'), 'new unlocks are reported');
  assert.ok(g('!inDeck("key") && !inDeck("key", nextDeck())'), 'a new unlock never joins a deck by itself');
  assert.ok(g('state.cardsNew.includes("key")'), 'a new unlock is marked new');
  assert.ok(g('addCard("key") && inDeck("key", nextDeck()) && !state.cardsNew.includes("key")'), 'adding it is the player\'s choice and clears the mark');
  assert.ok(!g('addCard("heirloom")'), 'locked cards cannot be added');
  // a cash-out starts the next run with the planned deck
  g('newRun()'); assert.ok(!g('planPending()')); assert.ok(g('deckCount()') > 60);
  // old saves from the slot deck: unlocked cards that had no room join
  g('state.deck = ["croupier"]; state.deckV = undefined; syncDeck()'); assert.ok(g('inDeck("chip") && inDeck("croupier") && state.deckV === 2'));
  // challenge helpers unlock when the challenge is first played
  g('state.challenges = {}'); assert.ok(!g('specUnlocked(specById("plain"))')); g('state.challenges.bare = { best: 0, done: false }'); assert.ok(g('specUnlocked(specById("plain"))'));
  assert.ok(g('specUnlockText(specById("solo"))').includes('One-Armed Bandit')); delete g('state.challenges').bare;
});
t('mixed and helper cards', () => {
  g('state = newState(); buildPocketMap(); state.stats.cashouts = 1; state.rows = [{ reels: [10, 10, 10], gold: [0, 0, 0] }, { reels: [10, 10, 10], gold: [0, 0, 0] }]');
  const base = g('globalMult()');
  g('state.hand = [specId("overtime")]'); assert.ok(Math.abs(g('globalMult()') / base - 2) < 1e-9);
  const i0 = g('(state.hand = [], spinInterval())'); g('state.hand = [specId("overtime")]'); assert.ok(g('spinInterval()') > i0);
  g('state.hand = [specId("penny"), specId("penny", 1), specId("penny", 2)]'); assert.equal(g('inHandN("penny")'), 3);
  assert.ok(Math.abs(g('globalMult()') / base - 1.45) < 1e-9, 'Lucky Penny stacks per copy');
  g('state.hand = [12, 25, 38, 51, 0]'); const pm = g('pokerMult()'); g('state.hand.push(specId("mirror"))'); assert.equal(g('pokerMult()'), pm * pm); assert.equal(g('suitSum(0)'), 0);
  g('state.hand = [0, 1, specId("lowball")]'); assert.equal(g('suitSum(0)'), 20, '2 and 3 count as 10');
  g('state.hand = [specId("purist")]'); assert.equal(g('wildChance()'), 0);
  g('state.hand = [specId("spoke")]; state.wheelSpins = 0; tickWheel(1000)'); assert.equal(g('state.wheelSpins'), 0);
  // Plain Spin turns Bare Cabinet (no combos) into ×4
  g('state.challenge = "bare"; state.hand = []; Math.random = () => 0.3'); const w0 = g('resolveSpin(false, 1).total');
  g('state.hand = [specId("plain")]'); const w1 = g('resolveSpin(false, 1).total'); g('state.challenge = null');
  assert.ok(Math.abs(w1 / w0 - 4) < 1e-6, `plain spin ×4 (${w1 / w0})`);
  g('state.hand = [specId("solo")]'); const r = g('resolveSpin(false, 1)'); assert.equal(r.lines[1].win, 0, 'Solo Act: only payline 1 pays');
  g('state.hand = []'); const lc = g('levelCost(0, 0, 1)'); g('state.hand = [specId("coupon")]'); assert.ok(Math.abs(g('levelCost(0, 0, 1)') / lc - 0.25) < 1e-9);
  // Cursed Idol and Hex Ward change the jinx count
  g('state.hand = []; state.rounds = 3; state.chipShop = {}; state.deck = []'); assert.equal(g('jinxInDeck()'), 4);
  g('state.deck = ["idol"]; state.stats.smelts = 2'); assert.equal(g('jinxInDeck()'), 10);
  g('state.deck = ["ward"]; state.stats.jinxBurned = 20'); assert.equal(g('jinxInDeck()'), 2);
  // Echo repeats the last on-draw card
  g('state.tokens = 0; state.lastSpec = "jar"; onSpecialDraw("echo")'); assert.equal(g('state.tokens'), 10);
  // Hourglass: a shard per 10 minutes in hand
  g('state.hand = [specId("hourglass")]; state.shards = 0; state.glassSec = 0; for (let i = 0; i < 120; i++) tickHand(5)'); assert.equal(g('state.shards'), 1);
  assert.ok(g('SPECIALS.filter((sp) => sp.helps).every((sp) => CHALLENGES.some((t) => t.id === sp.helps))'));
  assert.equal(new Set(g('SPECIALS.map((sp) => sp.id)')).size, g('SPECIALS.length'), 'card ids are unique');
  assert.equal(new Set(g('ACHIEVEMENTS.map((a) => a.id)')).size, g('ACHIEVEMENTS.length'), 'achievement ids are unique');
});
t('new card effects', () => {
  g('state.hand = []; state.chipBonus = 0; state.tokens = 0');
  const v0 = g('symValue(0)'); g('state.hand = [specId("cherry")]'); assert.equal(g('symValue(0)'), v0 * 5);
  g('state.hand = []'); const m0 = g('meterMult()'); g('state.hand = [specId("magnet")]'); assert.ok(Math.abs(g('meterMult()') / m0 - 1.5) < 1e-9);
  g('state.hand = [specId("jester"), JINX]'); assert.equal(g('burnCost()'), 0);
  g('state.hand = []'); g('onSpecialDraw("sidebet"); onSpecialDraw("jar")'); assert.equal(g('state.chipBonus'), 0.05); assert.equal(g('state.tokens'), 10);
  g('state.rows = [{ reels: [5, 95], gold: [0, 0] }]'); g('onSpecialDraw("leaf")'); assert.deepEqual(g('state.rows[0].reels'), [15, 100]);
  for (const sp of g('SPECIALS.map((x) => x.id)')) assert.equal(typeof g(`onSpecialDraw("${sp}")`), 'string', sp);
});
t('late game: stakes, mastery, challenges, trophies', () => {
  g('state.ladder = LADDER.length; state.stakes = 0; state.chips = 1e9; state.vault.memory = 0');
  const m0 = g('globalMult()'); assert.ok(g('buyStake()')); assert.equal(g('state.stakes'), 1);
  assert.ok(Math.abs(g('globalMult()') / m0 - 2) < 1e-9); assert.equal(g('stakeCost()'), 5e7);
  g('state.stats.smelts = 3; state.gold = 1000; state.mastery = {}');
  const v0 = g('symValue(3)'); assert.ok(g('buyMastery(3)')); assert.equal(g('symValue(3)'), v0 * 1.5); assert.equal(g('state.stats.mastery'), 1);
  g('state.stats.smelts = 2'); assert.ok(!g('buyMastery(3)'), 'mastery is locked before 3 smelts'); g('state.stats.smelts = 3');
  g('state.challenge = "straight"'); assert.equal(g('wildChance()'), 0);
  g('state.challenge = "nogild"; state.rows = [{ reels: [100], gold: [0] }]'); assert.ok(!g('canGild(0, 0)'));
  g('state.challenge = "heavy"'); const heavy = g('levelCost(0, 50, 1)'); g('state.challenge = null'); assert.ok(heavy > g('levelCost(0, 50, 1)'));
  g('state.challenges.flat = { best: 20, done: true }'); assert.equal(g('msMult()'), 2.5); g('delete state.challenges.flat');
  g('state.stats.gilds = 60; checkTrophies()'); assert.ok(g('state.trophies.goldsmith') >= 2);
  assert.ok(g('TROPHIES.length') >= 22 && g('CHALLENGES.length') >= 16 && g('SPECIALS.length') >= 35);
});
t('story chapters', () => {
  g('state.story = []'); assert.equal(g('storyNext().id'), 'key');
  g('markStory("key")'); for (const id of g('STORY.map((c) => c.id)')) assert.equal(typeof g(`STORY.find((c) => c.id === "${id}").when()`), 'boolean', id);
  assert.ok(g('STORY.length') >= 18 && new Set(g('STORY.map((c) => c.id)')).size === g('STORY.length'));
});
t('ads and crowns', () => {
  g('state.crowns = 0; state.ads = { day: "", n: 0, last: 0 }');
  const n = g('rewardAd()'); assert.ok(n >= 5 && n <= 40); assert.ok(!g('adReady()'), 'cooldown after an ad');
  g('state.ads.last = 0'); assert.ok(g('adReady()'));
  g('state.crowns = 5000; state.speedLvl = 5; state.lastRolls = [10, 10, 10]');
  const m0 = g('state.money'); assert.ok(g('useCrownItem("warp1")')); assert.ok(g('state.money') > m0);
  assert.ok(g('buySkin("neon")')); assert.equal(g('state.skin'), 'neon');
  assert.ok(g('buyCrownUpgrade("night")')); assert.equal(g('offlineHours()'), g('CONFIG.offlineBaseHours') + 3 + 2 * g('lvl(state.chipShop, "night")'));
});
t('challenge unlocks vary', () => {
  g('state = newState(); buildPocketMap();');
  assert.equal(g('CHALLENGES.filter(challengeUnlocked).length'), 0, 'none at the start');
  assert.ok(g('CHALLENGES.every((t) => Object.keys(t.unlock).every((k) => CH_UNLOCK[k]))'), 'every unlock key is known');
  assert.ok(new Set(g('CHALLENGES.map((t) => Object.keys(t.unlock).join("+"))')).size >= 8, 'many kinds of unlock');
  g('state.stats.wheelSpins = 100'); assert.ok(g('challengeUnlocked(CHALLENGES.find((x) => x.id === "closed"))'));
  assert.match(g('challengeNeed(CHALLENGES.find((x) => x.id === "nogems"))'), /3 smelts \(now 0\) and 100 achievements/);
});
t('hard challenges and trophy cards', () => {
  g('state = newState(); buildPocketMap(); state.stats.smelts = 3; state.stats.cashouts = 30; state.chips = 1e9;');
  assert.ok(!g('challengeUnlocked(CHALLENGES.find((x) => x.id === "grind"))'), 'hard challenges wait for beaten challenges');
  g('["bare", "closed", "bandit", "sleeve", "lever"].forEach((id) => { state.challenges[id] = { best: 99, done: true }; })');
  assert.equal(g('buyShop("chipShop", CHIP_SHOP, "chips", "vip")'), false, 'locked until the challenge is beaten');
  assert.ok(g('startChallenge("grind")')); assert.ok(g('inC("tight") && inC("snail") && !inC("bare")'), 'combined rules apply');
  g('state.rounds = 12; trackChallenge(); quitChallenge();');
  assert.ok(g('hasPerk("grind")')); assert.ok(!g('hasC("tight")'), 'no reward of the single challenges');
  const before = g('globalMult()'); assert.ok(g('buyShop("chipShop", CHIP_SHOP, "chips", "vip")')); assert.ok(Math.abs(g('globalMult()') / before - 2) < 1e-9);
  g('state.chipsThisSmelt = 1e9; smelt()'); assert.ok(g('hasPerk("grind")'), 'perk survives a smelt');
  const goose = g('SPECIALS.find((x) => x.id === "goose")');
  assert.ok(!g('specUnlocked(SPECIALS.find((x) => x.id === "goose"))')); g('state.trophies.jackpot = 3'); assert.ok(g('specUnlocked(SPECIALS.find((x) => x.id === "goose"))'));
  assert.ok(g('specUnlockText(SPECIALS.find((x) => x.id === "ledger"))').includes('Cashier'));
});
t('test pass fixes (Dec 12)', () => {
  const fresh = () => g('state = newState(); buildPocketMap();');
  // a wheel turbo never shortens a crown turbo
  fresh(); g('state.crowns = 100; useCrownItem("turbo"); grantPrize("turbo", 1)');
  assert.ok(g('state.turboUntil - Date.now()') > 29 * 60e3, 'crown turbo kept');
  // beaten challenges survive a smelt, best scores reset
  fresh(); g('state.challenges = { tight: { best: 15, done: true }, bare: { best: 9, done: false } }; state.chipsThisSmelt = CONFIG.smeltMinChips; smelt()');
  assert.ok(g('hasC("tight")')); assert.equal(g('state.challenges.tight.best'), 0); assert.equal(g('state.challenges.bare'), undefined);
  // taking the last undrawn casino card out of the deck still ends the round
  fresh(); g('state.stats.cashouts = 2; syncDeck(); state.hand = Array.from({length:52},(_,i)=>i).concat([specId("croupier")]); toggleDeck("chip"); applyPlan(); addMeterRaw(cardNeed()*2)');
  assert.equal(g('state.rounds'), 1); assert.ok(g('state.hand.length') >= 1, 'drawing goes on in round 2');
  // starting a challenge pays frames like a cash-out
  fresh(); g('state.stats.cashouts = 3; state.money = 1e12; for (let i = 0; i < 4; i++) buyReel(); for (let c = 0; c < 5; c++) state.rows[0].reels[c] = 60; state.rounds = 2; state.earned = 1e9; startChallenge("bare")');
  assert.equal(g('state.frames'), 2);
  // free spins keep the multi-spin count; the income median ignores turbo
  fresh(); g('state.stats.cashouts = 1; state.speedLvl = 1; state.money = 1e9; for (let i = 0; i < 4; i++) buyReel(); state.freeSpins = 1; state.freeMult = 1;');
  assert.equal(g('resolveSpin(false, 3).k'), 3);
  g('state.freeSpins = 0; state.lastRolls = []; state.turboUntil = Date.now() + 60e3; var r1 = resolveSpin(false, 3)');
  assert.ok(Math.abs(g('state.lastRolls[0] - r1.total / turboMult() / 3')) <= 1e-9 * g('r1.total + 1'), 'stored roll has no turbo and no multi-spin');
});
t('free spins are bounded, count as income and end with the run', () => {
  const real = Math.random; let seed = 7; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // earlier checks pin Math.random
  g('state = newState(); state.chipShop.scatter = 45; state.stats.cashouts = 20; state.speedLvl = 1; state.rows = Array.from({ length: 5 }, () => ({ reels: Array(5).fill(9), gold: Array(5).fill(0) })); state.freeSpins = 5; state.freeMult = 3; state.lastRolls = []');
  g('var free = 0; while (state.freeSpins > 0) { resolveSpin(false, 1); free++; if (free > 500) break; }');
  assert.equal(g('free'), 5 + g('CONFIG.freeSpinRetrigger'), 'a round wins at most a fixed number of extra spins');
  assert.equal(g('state.lastRolls.length'), 10); assert.ok(g('incomePerSec() > 0'), 'free spins count as income');
  g('state.freeSpins = 1; state.freeMult = 4; state.lastRolls = []; var fr = resolveSpin(false, 1)');
  assert.ok(Math.abs(g('state.lastRolls[0] * 4 - fr.total')) <= 1e-9 * g('fr.total + 1'), 'without the free spin bonus');
  g('state.freeSpins = 40; newRun()'); assert.equal(g('state.freeSpins'), 0);
  g('state.freeSpins = 16000'); assert.equal(g('load(JSON.stringify(state)).freeSpins'), g('CONFIG.freeSpinKeep'));
  g('state = newState()'); Math.random = real;
});
t('buying several chip upgrades, and the Furnace Hand', () => {
  g('state = newState(); state.stats.cashouts = 30; state.chips = 1e6');
  const lot = g('shopLot("chipShop", CHIP_SHOP.find((x) => x.id === "house"), "chips", 10)');
  assert.equal(lot.k, 10); assert.equal(g('buyShopLot("chipShop", CHIP_SHOP, "chips", "house", 10)'), lot.cost <= 1e6 ? 10 : 0);
  assert.equal(g('shopLot("chipShop", CHIP_SHOP.find((x) => x.id === "speed"), "chips", 10).k'), 6, 'never past the maximum');
  const k = g('buyShopLot("chipShop", CHIP_SHOP, "chips", "luck", "max")'); assert.ok(k > 1 && g('state.chips >= 0'));
  assert.ok(g('state.chips < CHIP_SHOP.find((x) => x.id === "luck").cost(state.chipShop.luck)'), 'max leaves nothing for another level');
  g('state.chips = 1e6'); assert.ok(g('buyAllShop("chipShop", CHIP_SHOP, "chips")') > 5);
  assert.ok(g('CHIP_SHOP.filter((i) => shopOpen("chipShop", i)).every((i) => i.cost(lvl(state.chipShop, i.id)) > state.chips)'));
  g('state.stats.smelts = 4; state.challenges.fog = { best: 5, done: true }; pickPath(PATHS[0].opts[1].id); state.chipsThisSmelt = smeltNeed() * 2');
  assert.ok(!g('tickAuto().smelt'), 'off until you switch it on');
  const taken = g('state.paths.join()'); g('state.auto.smelt = true'); assert.ok(g('tickAuto().smelt.gold') > 0);
  assert.equal(g('state.stats.smelts'), 5); assert.equal(g('state.paths.join()'), taken, 'same paths again');
  g('state = newState()');
});
t('ads: a note at a break, crowns with every ad, saving for a look, Lock up', () => {
  g('state = newState(); state.stats.smelts = BANK.open; state.speedLvl = 1; state.earned = bankNeed()');
  assert.ok(g('breakAdReady()')); const n = g('notesFor()'); assert.equal(g('breakBank(true).notes'), n + 1); assert.equal(g('state.crowns'), g('CONFIG.adThanks'));
  g('adUses().brk = CONFIG.breakAd.perDay; state.earned = bankNeed()'); assert.ok(!g('breakAdReady()')); const m = g('notesFor()'); assert.equal(g('breakBank(true).notes'), m, 'no third note a day');
  g('state.crowns = 0; addBoost()'); assert.equal(g('state.crowns'), 3);
  g('state.saving = { kind: "pack", id: THEME_PACKS[0].id }'); assert.ok(g('savingItem().cost') >= 1000);
  g('state.crowns = 1e5; buyPack(THEME_PACKS[0].id)'); assert.equal(g('savingItem()'), null, 'bought: nothing to save for');
  g('state.speedLvl = 1; state.lastRolls = [100, 100, 100]; state.boostUntil = 0'); const v = g('lockUpPreview().earned');
  g('state.lastSeen = Date.now() - 1e9'); const o = g('applyOffline().earned'); assert.ok(v > 0 && Math.abs(v - o) < 1e-6 * v, 'the preview is what you get');
  g('state = newState()');
});
t('Harlan\'s Wager, saved decks and card families', () => {
  g('state = newState(); buildPocketMap(); state.stats.smelts = 2; state.stats.cashouts = 30; state.stats.gilds = 10; state.stats.wheelSpins = 200; state.speedLvl = 1');
  assert.ok(!g('wagerOpen()')); g('["bare", "closed", "tight"].forEach((id) => { state.challenges[id] = { best: 9, done: true }; })'); assert.ok(g('wagerOpen()'));
  assert.ok(g('wagerPay(["bare", "bandit"]) > wagerPay(["bandit"])')); assert.ok(!g('startWager(["nogild"])'), 'only opened handicaps'); assert.ok(!g('startWager(["grind"])'));
  assert.ok(g('startWager(["bare", "bandit"])')); assert.ok(g('inC("bare") && inC("bandit") && !inC("closed") && maxRows() === 1'));
  assert.ok(!g('startChallenge("bare")'), 'one at a time');
  g('state.rows[0].reels = Array(5).fill(99); state.earned = 1e15; trackChallenge()'); const plain = g('chipsOnCashout()'); assert.ok(plain > 0);
  g('state.rounds = WAGER.decks; trackChallenge()'); assert.equal(g('state.wagers.won'), 1);
  assert.ok(Math.abs(g('chipsOnCashout()') / plain - 1 - g('wagerPay(["bare", "bandit"])')) < 0.01, 'the bonus lands on this cash-out');
  assert.equal(g('load(JSON.stringify(state)).challenge'), 'wager'); g('cashOut()'); assert.equal(g('state.challenge'), null); assert.ok(!g('inC("bare")')); assert.equal(g('wagerMult()'), 1);
  // decks
  g('state.stats.spins = 1e6; state.deck = []; state.deckV = 2; syncDeck(); addCard("chip"); addCard("cherry"); applyPlan(); saveDeckSlot(0, "Chips"); removeCard("chip"); applyPlan()');
  assert.ok(!g('slotInUse(0)')); assert.ok(g('loadDeckSlot(0)')); assert.ok(!g('state.deck.includes("chip")'), 'waits for the next run'); g('newRun()'); assert.ok(g('state.deck.includes("chip") && slotInUse(0)'));
  g('state.vault = {}; state.decks[1] = { name: "x", deck: ["chip", "nope"], cut: Array.from({ length: 40 }, (_, i) => i) }; loadDeckSlot(1)'); assert.ok(g('deckCount(nextDeck()) >= deckMin()'), 'never under the minimum');
  // families
  assert.equal(g('SPECIALS.filter((s) => FAMILIES.filter((f) => f.cards.includes(s.id)).length !== 1).map((s) => s.id).join()'), '', 'every card has one family');
  assert.equal(g('FAMILIES.reduce((a, f) => a + f.cards.length, 0)'), g('SPECIALS.length'));
  g('state.hand = [specId("chip"), specId("chip", 1), specId("croupier")]'); assert.equal(g('familiesOn().length'), 0, 'copies count once');
  const c0 = g('handFx().chips'); g('state.hand = [specId("chip"), specId("generous"), specId("croupier")]'); assert.ok(Math.abs(g('handFx().chips') / c0 - 1.2) < 1e-9);
  g('state = newState()');
});
t('a second pier after the win', () => {
  g('state = newState(); buildPocketMap(); state.stats.spins = 5000; state.stats.bestReels = 25; state.crowns = 77; state.chips = 9; state.gold = 5; state.vault = { golden: 3 }; state.story = ["key"]; state.ach = { x: 1 }; state.coll.stickers = ["a"]');
  assert.ok(!g('openPier("tide")'), 'only after the win'); g('state.won = Date.now(); state.tree = { c: 1 }');
  assert.ok(!g('openPier("nope")') && !g('openPier(null)')); assert.ok(g('openPier("tide")'));
  assert.equal(g('[state.crowns, state.chips, state.gold, state.won, state.stats.spins, Object.keys(state.vault).length, Object.keys(state.tree).length].join()'), '77,0,0,0,0,0,0');
  assert.ok(g('state.ach.x && state.story.includes("key") && state.coll.stickers.includes("a") && everWon()'));
  g('state.stats.spins = 10; state.stats.bestReels = 3'); assert.equal(g('lifetime(() => state.stats.spins)'), 5010); assert.equal(g('lifetime(() => state.stats.bestReels)'), 25); assert.equal(g('state.stats.spins'), 10);
  assert.ok(g('incomeFactors().some(([n, v]) => n === "High Tide" && v === 10)'));
  g('state = load(JSON.stringify(state)); state.won = 1'); assert.ok(!g('openPier("tide")'), 'each rule once'); assert.ok(g('openPier("nights")'));
  assert.ok(g('pierHas("tide") && pierHas("nights")')); assert.equal(g('offlineHours()'), g('2 * CONFIG.offlineBaseHours')); assert.equal(g('state.pastStats.spins'), 5010);
  g('state.piers.push({ rule: "furnace" }, { rule: "dealer" }, { rule: "bank" }); state.chipShop = { luck: 7 }; state.chipsThisSmelt = 1e9; smelt()'); assert.equal(g('state.chipShop.luck'), 7);
  g('state.rounds = 9'); assert.equal(g('jinxInDeck()'), 0);
  g('state = newState()');
});
t('After Hours: the back of the chart', () => {
  g('state = newState(); buildPocketMap()');
  assert.equal(g('NIGHT.size'), 99); assert.equal(g('CONSTELLATIONS.length'), 9);
  assert.ok(g('CONSTELLATIONS.every((C) => C.pts.length === 11 && C.names.length === 11 && specById(C.card))'));
  assert.equal(g('NIGHT.nodes.filter((n) => treeFxText(n.fx).length < 4).length'), 0, 'every star explains itself');
  // secret until found
  assert.ok(!g('openNight()') && !g('nightSeen()'), 'only after the win');
  assert.ok(g('knownCards().every((c) => !c.night) && knownAch().every((a) => a.cat !== "night")'));
  g('checkAchievements()'); assert.ok(!g('ACHIEVEMENTS.some((a) => a.night && state.ach[a.id])'));
  g('state.won = 1; state.feats.pulls = 500; state.stats.smelts = 90'); assert.ok(g('nightSeen() && openNight()')); assert.ok(!g('openNight()'), 'once');
  assert.equal(g('Object.keys(state.night.found).join()'), 'gull', 'earlier pulls and smelts do not solve a riddle');
  g('checkAchievements()'); assert.ok(g('state.ach.n_found && specUnlocked(specById("blank")) && knownCards().length === SPECIALS.length'));
  // riddles
  g('state.feats.pulls += 77; checkNight()'); assert.ok(g('nightFound("lever") && !nightFound("flame")'));
  g('state.stats.smelts += 7; state.wagers.won = 1; state.stats.jackpots = 777; state.stats.wheelSpins = 100; state.stats.rounds = 7; state.stats.breaks = 3; checkNight()');
  assert.equal(g('CONSTELLATIONS.filter((C) => !nightFound(C.id)).map((C) => C.id).join()'), 'bell,anchor', 'two riddles need later piers');
  // stars
  assert.ok(!g('buyNight("n-gull-0")'), 'needs notes'); g('state.notes = 1e4');
  assert.ok(!g('buyNight("n-gull-5")'), 'not next to a lit star'); assert.ok(!g('buyNight("n-anchor-0")'), 'riddle not solved');
  const i0 = g('treeFx("income")'); assert.ok(g('buyNight("n-gull-0")')); assert.equal(g('treeFx("income")') / i0, 2); assert.ok(!g('buyNight("n-gull-0")'));
  const all = 'for (let i = 0; i < 12; i++) NIGHT.nodes.forEach((n) => { if (n.b >= 0) buyNight(n.id); })';
  assert.ok(!g('nightOpen("n-gull-10")'), 'the last star waits for the other ten'); g(all);
  assert.equal(g('nightStars()'), 77); assert.ok(!g('nightOpen("n-lantern")')); assert.ok(g('specUnlocked(specById("deed")) && !specUnlocked(specById("anchor"))'));
  // the rule-changing stars
  assert.equal(g('familyNeed()'), 2); assert.equal(g('startSpins()'), 25); assert.equal(g('wagerPay(["closed"])'), g('Math.round(WAGER.pay[CHALLENGES.find((c) => c.id === "closed").level] * 300) / 100'));
  g('state.gulls = 500; state.chipShop = { luck: 4 }; state.stats.smelts = 99; state.earned = 1e200; breakBank()'); assert.equal(g('state.gulls'), 500); assert.equal(g('state.chipShop.luck'), 4);
  // a new pier takes the back of the chart along and starts with notes once the anchor is finished
  const n0 = g('JSON.stringify(state.night.stars)'); g('state.won = 1; openPier("tide")'); assert.equal(g('JSON.stringify(state.night.stars)'), n0); assert.ok(g('bankTabOpen() && !bankOpen()'));
  g('checkNight()'); assert.ok(!g('nightFound("bell") || nightFound("anchor")')); g('state.stats.breaks = 3; checkNight()'); assert.ok(g('nightFound("bell") && !nightFound("anchor")'));
  g('state.won = 1; openPier("nights"); checkNight(); state.notes = 1e4'); assert.ok(g('nightFound("anchor")')); g(all); assert.equal(g('nightStars()'), 99);
  assert.ok(!g('buyOil()')); assert.ok(g('buyNight("n-lantern") && nightDone("lantern")'));
  const i1 = g('treeFx("income")'); assert.ok(g('buyOil()')); assert.ok(Math.abs(g('treeFx("income")') / i1 - 3) < 1e-9);
  g('checkAchievements()'); assert.ok(g('state.ach.n_lantern && state.ach.n_star6 && state.ach.n_fin_anchor'));
  g('state.hand = [specId("anchor")]'); assert.ok(g('incomeFactors().some(([n, v]) => n === "Anchor" && Math.abs(v - 5.95) < 1e-9)'));
  g('state.won = 1; openPier("books")'); assert.equal(g('state.notes'), 35);
  // very late saves stay finite
  g('state.stats.breaks = 500'); assert.equal(g('bankNeed()'), 1e300); g('earn(1e308); earn(1e308)'); assert.ok(g('isFinite(state.money) && isFinite(state.earned)'));
  assert.ok(g('load(JSON.stringify(state)).night.stars["n-lantern"]')); assert.equal(g('load(JSON.stringify(newState())).night'), null);
  g('state = newState()');
});
t('achievements', () => {
  assert.ok(g('ACHIEVEMENTS.length') >= 200, 'a long list');
  assert.equal(g('new Set(ACHIEVEMENTS.map((a) => a.id)).size'), g('ACHIEVEMENTS.length'), 'ids are unique');
  g('state.ach = {}; state.feats = {}; state.stats.spins = 0; state.crowns = 0');
  g('state.stats.spins = 500'); const got = g('checkAchievements().map((a) => a.id).join()');
  assert.ok(got.includes('spin3'), 'spin goal reached: ' + got);
  assert.equal(g('state.crowns'), 0, 'achievements never pay crowns (only ads and the daily bonus do)');
  assert.ok(g('ACHIEVEMENTS.every((a) => !a.reward || !a.reward.crowns)'), 'no achievement lists a crown reward');
  assert.equal(g('checkAchievements().filter((a) => a.id === "spin3").length'), 0, 'never twice');
  g('spinFeats([{ combo: { key: "jackpot" }, syms: [6,6,6,6,6] }, { combo: { key: "mega" }, syms: [6,6,6,6,6] }, { combo: { key: "pair" }, syms: [1,1,2] }], 10, 0, true)');
  assert.ok(g('state.feats.jj && state.feats.fullboard && state.feats.pulls === 1'), 'spin feats recorded');
  assert.equal(g('ACHIEVEMENTS.find((a) => a.id === "spin1").desc'), '1 spin');
  assert.ok(!g('buySkin("gull")'), 'the Gilded Gull is not for sale');
  g('for (const a of achBase()) state.ach[a.id] = 1'); g('checkAchievements()');
  assert.ok(g('!!state.ach.goalall && state.skins.includes("gull")'), 'every achievement gives the Gilded Gull');
  assert.ok(g('buySkin("gull")') && g('state.skin') === 'gull');
  g('state.skin = "classic"');
});
t('regulars', () => {
  g('state = newState(); syncDeck(); state.stats.cashouts = 0');
  assert.equal(g('dailyTotal()'), 0);
  for (let i = 0; i < 40 && g('totalLevels()') < g('CONFIG.cashoutMinLevels'); i++) g('state.money = 1e300; gildAll(); buyCheapest(5000);');
  g('state.earned = 1e12');
  const before = g('chipsOnCashout()'); assert.ok(before > 100, 'chips ' + before);
  g('state.daily.last = ""; claimDaily()'); assert.equal(g('dailyTotal()'), 1);
  g('state.daily.total = 50'); assert.equal(g('chipsOnCashout()'), before, 'daily bonuses no longer add chips (Dec 18)');
  assert.ok(Math.abs(g('dailyMult()') - 6) < 1e-9, '×1.0 +0.1 per daily bonus claimed');
  g('state.daily.total = 6'); assert.ok(!g('specUnlocked(specById("coffee"))'));
  g('state.daily.total = 7; checkAchievements(); syncDeck()');
  assert.ok(g('!!state.ach.dtot3 && specUnlocked(specById("coffee")) && state.deckSeen.includes("coffee")'), '7 bonuses: achievement + Morning Coffee');
  assert.ok(g('achRewardText(ACHIEVEMENTS.find((a) => a.id === "dtot3").reward)').includes('Morning Coffee'));
  assert.equal(g('ACHIEVEMENTS.find((a) => a.id === "dtot1").desc'), 'Collect your first daily bonus');
  // a save from before the total counted its streak
  const old = g('(() => { const s = newState(); s.daily = { last: "2026-12-16", streak: 5 }; return JSON.stringify(s); })()');
  assert.equal(g(`load(${JSON.stringify(old)}).daily.total`), 5);
  g('state.daily.streak = 6; state.daily.last = dayKey(new Date(Date.now() - 864e5)); state.daily.weeks = 0; claimDaily()');
  assert.equal(g('state.daily.weeks'), 1, 'day 7 counts a full week');
});
t('run history', () => {
  g('state = newState(); syncDeck()');
  for (let k = 0; k < 12; k++) {
    for (let i = 0; i < 40 && g('totalLevels()') < g('CONFIG.cashoutMinLevels'); i++) g('state.money = 1e300; gildAll(); buyCheapest(5000);');
    g(`state.earned = 1e${9 + k}; state.runStart = Date.now() - ${(k + 1) * 60e3}`); assert.ok(g('cashOut()'));
  }
  assert.equal(g('state.runs.length'), 10, 'only the last 10');
  assert.ok(g('state.runs[0].earned') === 1e20 && Math.abs(g('state.runs[0].min') - 12) < 0.1, 'newest first');
  assert.ok(g('bestRunRate()') > 0);
  assert.equal(g('load(JSON.stringify(Object.assign(newState(), { runs: undefined }))).runs.length'), 0, 'old saves get an empty log');
});
t('foundry milestones', () => {
  g('state = newState(); syncDeck(); state.chipShop = { speed: 4, luck: 6, house: 5, sleeves: 2 }; state.framed = { 3: true }; state.frames = 2');
  g('state.chipsThisSmelt = 1e9; smelt()');
  assert.equal(g('JSON.stringify(state.chipShop)'), '{}', 'first smelt keeps nothing');
  g('state.chipShop = { speed: 4, luck: 6, house: 5, sleeves: 2 }; state.chipsThisSmelt = 1e9; smelt()');
  assert.equal(g('state.chipShop.speed'), 4, 'Spin Speed kept after 1 smelt');
  assert.ok(!g('state.chipShop.luck'));
  g('state.stats.smelts = 20; state.chipShop = { speed: 4, luck: 6, house: 5, sleeves: 2 }; state.framed = { 3: true }; state.chipsThisSmelt = 1e30; state.gems = []'); assert.ok(g('smelt()'));
  assert.equal(g('state.chipShop.luck'), 6); assert.equal(g('state.chipShop.house'), 2, 'half of the rest');
  assert.ok(Math.abs(g('state.chips') / 5e28 - 1) < 1e-6, '5% of melted chips'); assert.ok(g('state.framed[3]'), 'frames stay');
});
t('earned helpers', () => {
  g('state = newState(); syncDeck(); state.stats.cashouts = 10');
  assert.ok(!g('autoOpen("cash")'));
  g('state.challenges.tight = { best: 60, done: true }; state.challenges.sleeve = { best: 30, done: true }');
  assert.ok(g('autoOpen("cash") && autoOpen("burn")'));
  for (let i = 0; i < 40 && g('totalLevels()') < g('CONFIG.cashoutMinLevels'); i++) g('state.money = 1e300; gildAll(); buyCheapest(5000);');
  g('state.earned = 1e12; state.runStart = Date.now() - 5 * 60e3');
  assert.ok(!g('tickAuto().cash'), 'off by default');
  g('state.auto.cash = "time"; state.auto.min = 10'); assert.ok(!g('tickAuto().cash'), 'not before 10 min');
  g('state.auto.min = 4'); const c = g('state.stats.cashouts'); assert.ok(g('tickAuto().cash')); assert.equal(g('state.stats.cashouts'), c + 1);
  // never inside a challenge
  for (let i = 0; i < 40 && g('totalLevels()') < g('CONFIG.cashoutMinLevels'); i++) g('state.money = 1e300; gildAll(); buyCheapest(5000);');
  g('state.earned = 1e12; state.runStart = Date.now() - 60 * 60e3; state.challenge = "bare"'); assert.ok(!g('tickAuto().cash')); g('state.challenge = null');
  // peak: cashes out once the rate has stayed 5% under its best for 20 seconds
  g('state.auto.cash = "peak"; state.peakRate = 1e30; state.dropSec = 0');
  let got = false; for (let i = 0; i < 25 && !got; i++) got = !!g('tickAuto().cash');
  assert.ok(got, 'peak mode cashed out');
  // Sweeper burns jinx cards
  g('state.hand = [JINX, JINX + 1, 5]; state.tokens = 1000; state.burnCount = 0');
  assert.equal(g('tickAuto().burned'), 2); assert.equal(g('jinxInHand()'), 0);
  g('state.auto.burn = false; state.hand = [JINX]'); assert.ok(!g('tickAuto().burned'), 'can be switched off');
});
t('achievement rows', () => {
  g('state = newState(); syncDeck(); state.ach = {}');
  assert.equal(g('achRowTotal()'), 0);
  g('ACHIEVEMENTS.filter((a) => a.cat === "machine").slice(0, 10).forEach((a) => { state.ach[a.id] = 1; })');
  g('ACHIEVEMENTS.filter((a) => a.cat === "coins").slice(0, 9).forEach((a) => { state.ach[a.id] = 1; })');
  assert.equal(g('achRowTotal()'), 1, '10 in one category = 1 row; 9 is not');
  g('achPerkDirty()');
  const own = g('ACHIEVEMENTS.filter((a) => state.ach[a.id] && a.perk[0] === "income").reduce((x, a) => x + a.perk[1], 0)');
  assert.ok(Math.abs(g('achPerk("income")') - own - 0.01) < 1e-9, 'a row adds +1% income to the achievement bonus');
});
t('buy to next milestone', () => {
  g('state = newState(); state.money = 1e30; state.rows[0].reels[0] = 3');
  assert.equal(g('levelsToBuy(0, 0, "next")'), 7, 'level 3 -> 10');
  assert.ok(g('buyLevels(0, 0, "next")')); assert.equal(g('state.rows[0].reels[0]'), 10);
  assert.equal(g('levelsToBuy(0, 0, "next")'), 15, '10 -> 25');
  g('state.money = 0'); assert.ok(!g('buyLevels(0, 0, "next")'), 'all or nothing');
});
t('challenge time records (a record only, no card meter bonus)', () => {
  g('state = newState(); syncDeck(); state.stats.cashouts = 50');
  const id = g('CHALLENGES[0].id'), goal = g('CHALLENGES[0].goal');
  const m0 = g('meterMult()');
  g(`startChallenge("${id}"); state.runStart = Date.now() - 30 * 60e3; state.rounds = ${goal}; trackChallenge()`);
  assert.ok(Math.abs(g(`state.chTimes["${id}"]`) - 30) < 0.1);
  assert.equal(g('meterMult()'), m0, 'no card meter bonus (Pascal, Dec 18)');
  g(`quitChallenge(); startChallenge("${id}"); state.runStart = Date.now() - 10 * 60e3; state.rounds = ${goal}; trackChallenge()`);
  assert.ok(Math.abs(g(`state.chTimes["${id}"]`) - 10) < 0.1, 'faster time kept');
  g('state.chipsThisSmelt = 1e40; state.gems = []; smelt()'); assert.ok(g(`state.chTimes["${id}"]`) > 0, 'kept through smelts');
});
t('challenges are scored in decks, goals by level (Dec 18)', () => {
  g('state = newState(); syncDeck(); state.stats.gilds = 5');
  assert.ok(g('CHALLENGES.every((t) => CH_LEVELS[t.level] && t.goal === CH_LEVELS[t.level].decks)'));
  assert.ok(g('CHALLENGES.find((t) => t.id === "bandit").goal') >= 3, 'One-Armed Bandit asks several decks');
  assert.ok(g('CHALLENGES.filter((t) => t.hard).every((t) => t.goal >= 5)'), 'hard challenges ask many decks');
  g('startChallenge("bandit")');
  g('state.drawsRun = 500; trackChallenge()'); assert.equal(g('state.challenges.bandit.done'), false, 'draws alone no longer count');
  const n = g('deckIds().length');
  g(`state.rounds = 2; state.hand = deckIds().slice(0, ${Math.floor(n / 2)}); trackChallenge()`);
  assert.ok(Math.abs(g('chScore()') - 2.5) < 0.05, 'half a deck counts as half'); assert.equal(g('fmtDecks(2.5)'), '2.5'); assert.equal(g('fmtDecks(3)'), '3');
  assert.equal(g('state.challenges.bandit.done'), false);
  g('state.rounds = 3; state.hand = []; trackChallenge()'); assert.ok(g('state.challenges.bandit.done'));
  g('quitChallenge()');
});
t('old saves: challenge scores move from draws to decks', () => {
  const old = g('JSON.stringify(Object.assign(newState(), { chV: undefined, challenges: { bandit: { best: 40, done: true }, bare: { best: 9, done: false } } }))');
  g(`state = load(${JSON.stringify(old)})`);
  assert.equal(g('state.challenges.bandit.best'), 3); assert.equal(g('state.challenges.bare.best'), 0); assert.equal(g('state.chV'), 2);
});
t('gull roost', () => {
  g('state = newState(); syncDeck()');
  g('tickGulls(3600)'); assert.equal(g('state.gulls'), 1, 'closed before 2 smelts');
  g('state.stats.smelts = 2; tickGulls(120)'); assert.ok(Math.abs(g('state.gulls') - 2) < 1e-6, 'doubles in 2 minutes');
  g('tickGulls(1e6)'); assert.equal(g('state.gulls'), 1000, 'capped by the roost');
  assert.ok(Math.abs(g('gullMult()') - 1.3) < 1e-9);
  g('state.shards = 1e6'); assert.ok(g('buyShop("roost", ROOST_SHOP, "shards", "nest")')); g('tickGulls(1e6)'); assert.equal(g('state.gulls'), 1e4);
  g('state.chipsThisSmelt = 1e40; state.gems = []; smelt()'); assert.equal(g('state.gulls'), 1); assert.equal(g('state.roost.nest'), 1, 'upgrades stay');
});
t('foundry paths', () => {
  g('state = newState(); syncDeck()');
  assert.ok(!g('pickPath("p1a")'), 'closed before the first smelt');
  g('state.stats.smelts = 1'); const m = g('globalMult()');
  assert.ok(g('pickPath("p1a")')); assert.ok(Math.abs(g('globalMult()') / m - 2) < 1e-9, 'income x2');
  assert.ok(!g('pickPath("p1b")'), 'one per tier'); assert.ok(!g('pickPath("p2a")'), 'tier 2 opens at 3 smelts');
  g('state.chipsThisSmelt = 1e40; state.gems = []; smelt()'); assert.equal(g('state.paths.length'), 0, 'choose again after a smelt');
  g('state.stats.smelts = 5; pickPath("p3b"); state.runStart = Date.now() - 200 * 60e3'); assert.equal(g('pathFx("slow")'), 6, 'Slow Burn caps at x6');
});
t('break the bank', () => {
  g('state = newState(); syncDeck(); state.stats.smelts = 6; state.gold = 500; state.vault = { golden: 3 }; state.stakes = 2; state.ladder = 4');
  g('state.earned = 1e35'); assert.ok(!g('breakBank()'));
  g('state.earned = 1e60'); assert.equal(g('notesFor()'), 6, 'extra notes are capped at +3');
  g('state.earned = 1e42'); assert.equal(g('notesFor()'), 5, '3 base + 1 per 3 digits past the line');
  const need0 = g('smeltNeed()');
  const r = g('breakBank()'); assert.equal(r.notes, 5);
  assert.ok(g('smeltNeed()') < need0 / 1000, 'smelt price starts over after a break');
  assert.ok(g('state.gold === 0 && Object.keys(state.vault).length === 0 && state.stakes === 0'), 'gold, vault and stakes reset');
  assert.equal(g('state.ladder'), 4, 'ladder stays'); assert.equal(g('state.stats.smelts'), 6, 'smelt count stays');
  assert.equal(g('bankNeed()'), g('BANK.need * BANK.growth'), 'the line climbs with every break');
  g('state.earned = 1e36'); assert.ok(!g('canBreak()'), 'the old line is not enough any more');
  g('state.earned = 1e60'); assert.ok(g('canBreak()'), 'no wait after a break (Pascal: no time gates)');
});
t('bank tree', () => {
  g('state = newState(); syncDeck(); state.notes = 3; state.stats.smelts = BANK.open');
  assert.equal(g('TREE.size'), 200); assert.equal(g('TREE.nodes.length'), 201);
  assert.equal(g('TREE.nodes.filter((n) => n.root).length'), 4, 'one starting star per branch');
  assert.ok(g('TREE.nodes.every((n) => n.links.every((l) => TREE.byId[l].links.includes(n.id)))'), 'links go both ways');
  assert.ok(!g('buyNode("v1")'), 'a star needs a bought neighbour');
  const m = g('globalMult()'); assert.ok(g('buyNode("v0")')); assert.ok(Math.abs(g('globalMult()') / m - 10) < 1e-9, 'Open Account: income x10');
  assert.ok(g('treeOpen("v1")') && g('buyNode("v1")'));
  g('state.notes = 0'); assert.ok(!g('buyNode("v2")'), 'needs notes');
  // walk the furnace arm to Hot Furnace and check smelt price, then the vault door
  g('state.notes = 1e4'); const need = g('smeltNeed()');
  g('buyNode("f0"); buyNode("f1"); buyNode("f1-0"); buyNode("f1-1")'); assert.equal(g('TREE.byId["f1-1"].name'), 'Hot Furnace');
  assert.ok(Math.abs(g('smeltNeed()') / need - 0.5 * 0.8 * 0.5) < 1e-9);
  assert.ok(!g('treeOpen("crown")'), 'the centre waits for all 200');
  // buy everything: the centre opens, buying it wins, and the flag stays
  for (let i = 0; i < 30; i++) g('TREE.nodes.forEach((n) => { if (n.kind !== "crown") buyNode(n.id); })');
  assert.equal(g('treeCount()'), 200); assert.ok(g('treeOpen("crown")'));
  g('hooks.won = () => { this.__won = 1; }'); assert.ok(g('buyNode("crown")')); assert.ok(g('state.won > 0') && g('this.__won') === 1, 'won');
  assert.ok(g('treeFx("keepVault") && treeFx("keepStakes")'));
  g('state.vault = { golden: 2 }; state.stakes = 3; state.earned = 1e300; breakBank()');
  assert.ok(g('state.vault.golden === 2 && state.stakes === 3'), 'Safe Deposit and The Mint keep vault and stakes');
  assert.ok(g('state.gold') >= 300, 'Nest Egg and Nugget Jar start gold');
  // old saves: notes spent in the old Bank shop come back
  const old = g('(() => { const o = JSON.parse(JSON.stringify(newState())); delete o.tree; o.bank = { bigmoney: 2, hotfurnace: 1 }; o.notes = 1; return JSON.stringify(o); })()');
  const l = g(`state = load(${JSON.stringify(old)})`); assert.equal(l.notes, 1 + 1 + 3 + 3); assert.ok(!l.bank && l.won === 0);
});
t('crown shop: upgrades, symbol sets and theme packs', () => {
  g('state.crowns = 5000; state.crownUps = {}; state.skins = ["classic"]; state.symSets = ["fruit"]; state.skin = "classic"; state.symSet = "fruit";');
  const cap = g('startSpins()'), cool = g('adCooldown()'), bmax = g('boostMax()');
  assert.ok(g('buyCrownUpgrade("tray")') && g('buyCrownUpgrade("reload")') && g('buyCrownUpgrade("battery")'));
  assert.equal(g('startSpins()'), cap + 3); assert.equal(g('adCooldown()'), cool - 30); assert.equal(g('boostMax()'), bmax + 3600);
  const before = g('globalMult()'); g('buyCrownUpgrade("charm")'); assert.ok(Math.abs(g('globalMult()') / before - 1.1) < 1e-9, 'Lucky Charm +10%');
  g("state.crowns = 1e6");
  for (const u of g('CROWN_UPGRADES.map((x) => x.id)')) for (let k = 0; k < 6; k++) g(`buyCrownUpgrade("${u}")`);
  assert.ok(g('CROWN_UPGRADES.every((x) => lvl(state.crownUps, x.id) === x.max)'), 'every upgrade stops at its max');
  // packs: discount on what you don't own yet
  const full = g('SKINS.find((x) => x.id === "harbour").cost + SYMBOL_SETS.find((x) => x.id === "pier").cost');
  assert.ok(g('packCost("pierpack")') < full);
  g('state.crowns = 5000'); assert.ok(g('buySymbolSet("pier")')); assert.equal(g('state.symSet'), 'pier');
  assert.ok(g('packCost("pierpack")') < g('SKINS.find((x) => x.id === "harbour").cost'), 'owned set is not charged again');
  assert.ok(g('buyPack("pierpack")') && g('packOwned("pierpack")') && g('state.skin') === 'harbour');
  assert.equal(g('packCost("pierpack")'), 0);
  // every set has art names for the 7 symbols; old saves get the fruit set
  assert.ok(g('SYMBOL_SETS.every((x) => x.names.length === CONFIG.symbols.length)'));
  const old = g('(() => { const o = JSON.parse(JSON.stringify(state)); delete o.symSets; delete o.symSet; return JSON.stringify(o); })()');
  assert.deepEqual(g(`load(${JSON.stringify(old)}).symSets`), ['fruit']);
  g('state.crowns = 0');
});
t('daily bonus: free, ad doubles, grows ×0.1 per claim (Dec 18)', () => {
  g('state = newState(); state.daily.total = 10; state.daily.streak = 1; state.daily.last = dayKey(new Date(Date.now() - 864e5))');
  assert.ok(Math.abs(g('dailyMult()') - 2) < 1e-9);
  const sh = g('state.shards'); const r = g('claimDaily()');
  assert.equal(r.day, 1); assert.equal(g('state.shards') - sh, 4, 'day 2: 2 shards ×2');
  assert.ok(g('dailyDoubleReady()')); g('doubleDaily()'); assert.equal(g('state.shards') - sh, 8, 'the ad gives it again');
  assert.ok(!g('dailyDoubleReady()') && g('doubleDaily()') === null, 'once a day');
  assert.ok(Math.abs(g('dailyMult()') - 2.1) < 1e-9);
  assert.ok(g('DAILY[3].text(50)').startsWith('120 '), 'turbo time is capped at 2 hours');
});
t('cash-out and card ads (Dec 18)', () => {
  g('state = newState(); syncDeck(); state.stats.cashouts = 1');
  for (let i = 0; i < 40 && g('totalLevels()') < g('CONFIG.cashoutMinLevels'); i++) g('state.money = 1e300; gildAll(); buyCheapest(5000);');
  g('state.earned = 1e12'); const f = g('chipsOnCashout()'); const c0 = g('state.chips');
  const res = g('cashOutWithAd()'); assert.ok(res.ad);
  assert.ok(Math.abs(g('state.chips') - c0 - Math.floor(f * 1.5)) <= 1, '+50% chips'); assert.ok(!g('state.cashAd'));
  assert.equal(g('adUses().cash'), 1);
  g('state.offer = [0, 1]; state.pendingDraws = 0'); assert.ok(g('cardAdReady()')); assert.ok(g('adExtraDraw()'));
  assert.equal(g('state.pendingDraws'), 1); g('adUses().card = CONFIG.cardAd.perDay'); assert.ok(!g('cardAdReady()'));
});
t('challenge bonuses multiply, daily challenge adds (Dec 18)', () => {
  g('state = newState()');
  assert.equal(g('challengeChipMult()'), 1);
  g('state.challenges.bare = { best: CHALLENGES[0].goal, done: true }; state.challenges.closed = { best: 100, done: true }');
  const a = 1 + 0.12, b = 1 + 0.12 * 2;
  assert.ok(Math.abs(g('challengeChipMult()') - a * b) < 1e-9, 'product, capped at 2× the goal');
  g('state.stats.cashouts = 99; state.stats.smelts = 99');
  const dc = g('dailyChallenge()'); assert.ok(dc && dc.goal > dc.t.goal);
  const before = g(`chBonus("${dc.t.id}")`);
  g(`state.challenge = "${dc.t.id}"; state.challenges["${dc.t.id}"] = state.challenges["${dc.t.id}"] || { best: 0, done: false }; state.rounds = ${dc.goal}; trackChallenge()`);
  assert.ok(g('dailyChallenge().done'));
  assert.ok(g(`chBonus("${dc.t.id}")`) > before + 0.019, 'a daily win adds +0.02 for good');
  g('smelt === smelt'); g(`state.chipsThisSmelt = 1e30; state.challenge = null`);
  assert.equal(g(`state.chDaily["${dc.t.id}"]`), 1);
});
t('achievement bonuses add up (Dec 18)', () => {
  g('state = newState()');
  assert.equal(g('achPerk("income")'), 0);
  assert.ok(g('ACHIEVEMENTS.every((a) => a.perk && ACH_PERKS[a.perk[0]] && a.perk[1] > 0)'), 'every achievement has a bonus');
  const inc = g('ACHIEVEMENTS.filter((a) => a.perk[0] === "income").slice(0, 3)');
  g(`${JSON.stringify(inc.map((a) => a.id))}.forEach((id) => { state.ach[id] = 1; }); achPerkDirty()`);
  const sum = inc.reduce((x, a) => x + a.perk[1], 0);
  assert.ok(Math.abs(g('achPerk("income")') - sum) < 1e-12, 'additive');
  assert.ok(g('incomeFactors().some(([k, v]) => k === "Achievements" && Math.abs(v - (1 + ' + sum + ')) < 1e-9)'));
  g('for (const a of ACHIEVEMENTS) if (!a.night) state.ach[a.id] = 1; achPerkDirty()');
  assert.ok(g('achPerk("income")') < 2.5 && g('achPerk("chips")') < 1, 'not too strong with everything');
  g('for (const a of ACHIEVEMENTS) state.ach[a.id] = 1; achPerkDirty()');
  assert.ok(g('achPerk("income")') < 4 && g('achPerk("chips")') < 2, 'After Hours adds to it, within reason');
});
t('Dec 18 cards: unlock routes and data effects', () => {
  g('state = newState(); buildPocketMap(); state.stats.cashouts = 1; state.rows = [{ reels: [10, 10, 10], gold: [0, 0, 0] }]');
  const sp = (id) => `specById("${id}")`;
  assert.ok(g('SPECIALS.every((x) => typeof specUnlockText(x) === "string")'), 'every card explains its unlock');
  assert.ok(!g(`specUnlocked(${sp('slam')})`)); g('state.ach.fullboard = 1'); assert.ok(g(`specUnlocked(${sp('slam')})`), 'achievement route');
  g('state.daily.weeks = 1'); assert.ok(g(`specUnlocked(${sp('sunday')})`), 'daily route');
  g('state.challenges = { bare: { done: true }, closed: { done: true }, bandit: { done: false } }'); assert.ok(!g(`specUnlocked(${sp('stopwatch')})`));
  g('state.challenges.bandit.done = true'); assert.ok(g(`specUnlocked(${sp('stopwatch')})`), 'challenge route');
  g('state.tokenShop.tray = 3; syncDeck()'); assert.ok(g(`specUnlocked(${sp('tray')})`), 'shop route');
  g('state.tokenShop = {}'); assert.ok(g(`specUnlocked(${sp('tray')})`), 'a shop card stays after the shop resets');
  g('state.coll.foils = { croupier: 1, chip: 2, seven: 1 }'); assert.ok(g(`specUnlocked(${sp('foilace')})`), 'collection route');
  // effects from data
  const base = g('globalMult()');
  g('state.hand = [specId("slam")]'); assert.ok(Math.abs(g('globalMult()') / base - 1.8) < 1e-9, 'fx income');
  g('state.hand = []'); const l0 = g('luckPoints(0)'); g('state.hand = [specId("nearmiss")]'); assert.equal(g('luckPoints(0)') - l0, 15, 'fx luck');
  g('state.hand = []'); const v3 = g('symValue(3)'); g('state.hand = [specId("twinbell")]'); assert.equal(g('symValue(3)'), 3 * v3, 'fx symbol');
  g('state.hand = []'); const ch0 = g('handFx().chips'); g('state.hand = [specId("ribbon")]'); assert.equal(g('handFx().chips') / ch0, 1.3);
  const t0 = g('state.tokens'); g('takeCard(specId("zero"))'); assert.ok(g('state.tokens') >= t0 + 15, 'gain on draw');
  assert.ok(g('ON_DRAW.has("zero") && !ON_DRAW.has("slam")'));
});
t('collection: variants, stickers, backs, looks', () => {
  g('state = newState(); buildPocketMap(); state.stats.cashouts = 1');
  g('var realRandom = Math.random; Math.random = () => 0.01');
  g('takeCard(specId("croupier"))'); assert.equal(g('state.coll.foils.croupier'), 1); assert.ok(g('isFoil(state.hand[0])'));
  assert.ok(g('incomeFactors().some(([k]) => k.indexOf("Foil") === 0)'), 'a foil in hand adds income');
  g('Math.random = () => 0.001'); g('takeCard(specId("chip"))'); assert.equal(g('state.coll.misprints.chip'), 1);
  g('Math.random = realRandom'); g('finishRound()'); assert.equal(g('foilsInHand()'), 0);
  // stickers: up to STICKER_SLOTS on the machine
  g('state.story = ["key"]; state.stats.jackpots = 1; state.ladder = 2; state.stats.smelts = 1'); g('checkCollection()');
  assert.ok(g('state.coll.stickers.length') >= 4); assert.equal(g('state.coll.stickerOn.length'), g('STICKER_SLOTS'));
  const off = g('state.coll.stickerOn[0]'); assert.ok(g(`toggleSticker("${off}")`)); assert.ok(!g(`state.coll.stickerOn.includes("${off}")`));
  // backs and earned looks
  g('state.stats.rounds = 25; checkCollection()'); assert.ok(g('state.coll.backs.includes("ink") && pickBack("ink")')); assert.ok(!g('pickBack("wil")'));
  g('state.stats.breaks = 1; checkCollection()'); assert.ok(g('state.skins.includes("vaultgreen") && buySkin("vaultgreen")'));
  assert.ok(!g('buySkin("pierlights")'), 'an earned look cannot be bought');
  // crown shop: stickers and backs for crowns, kept through a smelt
  assert.ok(g('LOOK_SHOP.length') >= 15 && g('LOOK_SHOP.every((l, i, a) => !i || a[i - 1].it.cost <= l.it.cost)'), 'shop sorted by price');
  g("state.crowns = 10"); assert.ok(!g("buyLook(\"sticker\", \"snake\")"), "too expensive");
  g('state.crowns = 1500'); assert.ok(g('buyLook("sticker", "snake")')); assert.equal(g('state.crowns'), 500);
  assert.equal(g('state.coll.stickerOn[state.coll.stickerOn.length - 1]'), 'snake'); assert.ok(g('state.coll.stickerOn.length') <= g('STICKER_SLOTS'));
  assert.ok(!g('buyLook("sticker", "snake")'), 'only once'); assert.ok(!g('buyLook("sticker", "gull")'), 'earned stickers are not for sale');
  g('state.crowns = 2000; buyLook("back", "stripe")'); assert.equal(g('state.coll.back'), 'stripe');
  g('checkCollection()'); assert.ok(!g('state.coll.backs.includes("vane")'), 'shop items are never handed out');
  g("state.chipsThisSmelt = smeltNeed(); state.gems = []"); assert.ok(g("canSmelt()")); { g("smelt()"); assert.ok(g("state.coll.backs.includes(\"stripe\") && state.coll.stickers.includes(\"snake\")"), "kept through a smelt"); }
  // old saves get an empty collection
  const old = g('(() => { const o = JSON.parse(JSON.stringify(state)); delete o.coll; return JSON.stringify(o); })()');
  assert.deepEqual(g(`load(${JSON.stringify(old)}).coll.backs`), ['red']);
});
t('odd jobs and story', () => {
  g('state = newState(); buildPocketMap()');
  assert.ok(g('ACHIEVEMENTS.filter((a) => a.cat === "meme").length') >= 15, 'at least 15 odd jobs');
  assert.ok(g('ACHIEVEMENTS.filter((a) => a.reward && a.reward.card).every((a) => specById(a.reward.card))'), 'card rewards exist');
  const ids = g('ACHIEVEMENTS.map((a) => a.id)'); assert.equal(new Set(ids).size, ids.length, 'achievement ids are unique');
  const cids = g('SPECIALS.map((x) => x.id)'); assert.equal(new Set(cids).size, cids.length, 'card ids are unique');
  // lever mash and the dry spell
  g('state.rows = [{ reels: [1, 1, 1], gold: [0, 0, 0] }]');
  for (let k = 0; k < 30; k++) g('spinFeats([{ combo: { key: "none" }, syms: [0, 1, 2] }], 0, 0, true)');
  assert.ok(g('!!state.feats.mash && !!state.feats.dry'));
  g('state.ach = {}; checkAchievements()'); assert.ok(g('!!state.ach.m_mash && specUnlocked(specById("masher"))'), 'odd job unlocks its card');
  // story: every chapter has text, the last one waits for the real ending
  assert.ok(g('STORY.every((c) => c.text.length >= 2)'));
  g('state.won = 0'); assert.ok(!g('STORY[STORY.length - 1].when()')); g('state.won = Date.now()'); assert.ok(g('STORY[STORY.length - 1].when()'));
  assert.ok(g('GAZETTE.length') >= 140);
  assert.equal(g('new Set(GAZETTE.map((x) => x.t)).size'), g('GAZETTE.length'), 'no headline twice'); assert.ok(g('GAZETTE.every((x) => x.t.length <= 105 && (!x.when || typeof !!x.when() === "boolean"))'));
  { // hints at After Hours: teased before the win, clear after it, gone once the chart is turned
    const keep = g('JSON.stringify(state)'), has = (w) => g(`gazetteLines().some((x) => x.t.includes(${JSON.stringify(w)}))`);
    g('state = newState()'); assert.ok(!has('check the back') && !has('201 lights')); g('state.stats.breaks = 1'); assert.ok(has('check the back') && !has('201 lights'));
    g('state.won = 1'); assert.ok(has('201 lights')); g('openNight()'); assert.ok(!has('check the back') && !has('201 lights')); g(`state = load(${JSON.stringify(keep)})`);
  }
});
t('a full gem chest merges instead of blocking a smelt (Dec 18)', () => {
  g('state = newState(); state.chipsThisSmelt = 1e30; state.gems = []; for (let i = 0; i < chestSize(); i++) state.gems.push(newGem(["ruby", "sapphire", "emerald"][i % 3], 0))');
  assert.ok(g('canSmelt()'), 'three alike can merge');
  const n = g('state.gems.length'); assert.ok(g('smelt()')); assert.ok(g('state.gems.length') < n + 1, 'merged before the new gem');
  g('state.chipsThisSmelt = 1e30; state.gems = []; for (let i = 0; i < chestSize(); i++) state.gems.push(newGem(["ruby", "sapphire", "emerald"][i % 3], FORGE.tiers.length - 1))');
  assert.ok(!g('canSmelt()'), 'nothing to merge: still full');
});
t('every casino card has its own print (cardart.js)', () => {
  const art = fs.readFileSync(require('path').join(__dirname, '..', 'js', 'cardart.js'), 'utf8');
  const drawn = Array.from(art.matchAll(/^    (\w+): /gm), (m) => m[1]);
  assert.equal(Array.from(g('SPECIALS.map((c) => c.id)')).filter((id) => !drawn.includes(id)).join(), '');
  assert.ok(drawn.includes('jinx'));
});
t('daily streak keeps counting past day 7, also when the clocks change', () => {
  g(`var RealDate = Date; var dayAt = (ms) => { Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(ms); } static now() { return ms; } }; };`);
  const keep = g('JSON.stringify(state.daily)');
  g('state.daily = { last: "", streak: 0, total: 0, weeks: 0 }');
  // 23:30 every day, across a night the clock goes back (Oct 25, 2026 in Europe): 24 hours earlier can be the same day
  for (let d = 0; d < 30; d++) { g(`dayAt(new RealDate(2026, 9, ${10 + d}, 23, 30).getTime())`); assert.ok(g('claimDaily()'), 'day ' + d); }
  assert.equal(g('state.daily.streak'), 30); assert.equal(g('state.daily.weeks'), 4); assert.ok(g('state.stats.bestStreak') >= 30);
  assert.equal(g('state.daily.dbl.i'), 1, 'the reward follows the 7-day round');
  g('dayAt(new RealDate(2026, 10, 12, 12).getTime())'); g('claimDaily()'); assert.equal(g('state.daily.streak'), 1, 'a skipped day starts over');
  g('Date = RealDate'); g(`state.daily = ${keep}`);
});
t('numbers: no 1000K, no NaN, no Infinity', () => {
  g('settings.numbers = "short"');
  assert.equal(Array.from(g('[9.96, 999, 1000, 9999, 99960, 999499, 999950, 999999, 1e6, 999.9e9].map(fmt)')).join(' '), '9 999 1.00K 10.0K 100K 999K 1.00M 1.00M 1.00M 1.00T');
  const m = g('state.money'); g('earn(NaN)'); g('earn(-5)'); assert.equal(g('state.money'), m);
  g('earn(Infinity)'); assert.ok(g('isFinite(state.money) && isFinite(state.earned) && isFinite(state.stats.lifeEarned)'));
  g(`state.money = ${m}; state.earned = 1e6; state.stats.lifeEarned = 1e6`);
});
t('a damaged save keeps everything that is still good', () => {
  const good = g('JSON.stringify(state)');
  const broken = (code) => { ctx.raw = good; return g(`(() => { const d = JSON.parse(raw); ${code}; const s = load(JSON.stringify(d)); if (!s) return null; const old = state; state = s; try { syncDeck(); checkTrophies(); checkAchievements(); chipsOnCashout(); trackChallenge(); resolveSpin(); return s.chips === ${g('state.chips')} && s.stats.cashouts === ${g('state.stats.cashouts')} && isFinite(s.money) && s.money >= 0; } finally { state = old; } })()`); };
  for (const c of ['d.money = null', 'd.money = -5', 'd.album = {}', 'd.hand = null', 'd.hand = [99999, "x", 3]', 'd.feats = null', 'd.daily = null', 'd.challenges = null', 'd.challenge = "gone"', 'd.lastSeen = "x"',
    'd.sockets = [{ type: "gone", tier: 99 }]', 'd.gems = [null, { type: "gone" }]', 'd.offer = [88888]', 'd.rows.push("x")', 'd.rows[0].reels[0] = null', 'd.pitSec = -900; d.wheelTimer = -900', 'd.lastRolls = [null, -5]', 'd.coll = null', 'd.night = 5', 'd.plan = {}', 'd.stats.playSec = -5']) assert.equal(broken(c), true, c);
  assert.equal(g('load("{half a sa")'), null);
  g(`localStorage.setItem(CONFIG.saveKey, "{half a sa")`); assert.equal(g('load()'), null);
  assert.equal(g('localStorage.getItem(CONFIG.saveKey + "-unreadable")'), '{half a sa', 'kept aside');
  g('localStorage.removeItem(CONFIG.saveKey)');
});
t('mastery: ranks in one tap, and Buy all takes the cheapest first', () => {
  const keep = g('JSON.stringify(state)');
  g('state.mastery = {}; state.stats.smelts = Math.max(state.stats.smelts, MASTERY.open)');
  const c0 = g('masteryCost(0)');
  g(`state.gold = ${c0}`);
  assert.equal(g('buyMasteryLot(0, 10)'), 0, 'ten ranks cost more than one'); assert.equal(g('state.gold'), c0);
  assert.equal(g('buyMasteryLot(0, "max")'), 1); assert.equal(g('state.gold'), 0);
  g('state.gold = 1e12'); assert.equal(g('buyMasteryLot(0, 10)'), g('Math.min(10, MASTERY.max - 1)'));
  g('state.gold = 1e30; buyAllMastery()'); assert.equal(g('masteryTotal()'), g('CONFIG.symbols.length * MASTERY.max'));
  g(`state = JSON.parse(${JSON.stringify(keep)})`);
});
t('socket best: never earns less, loses no gem', () => {
  const keep = g('JSON.stringify(state)');
  g('state.challenge = null; state.rows = [{ reels: [50, 40, 30], gold: [0, 0, 0] }, { reels: [20, 10], gold: [0, 0] }]; state.sockets = [newGem("emerald", 0), null]; state.gems = []; for (let i = 0; i < 9; i++) state.gems.push(newGem(["ruby", "sapphire", "emerald"][i % 3], i % 4))');
  const ids = 'state.gems.concat(state.sockets).filter(Boolean).map((x) => x.id).sort((a, b) => a - b).join()';
  const all = g(ids), was = g('expectedIncome({})');
  assert.ok(g('socketBest()') > 0); assert.equal(g(ids), all); assert.ok(g('expectedIncome({})') > was); assert.ok(g('state.sockets[0] && state.sockets[1]'));
  assert.equal(g('socketBest()'), 0, 'a second time changes nothing');
  g(`state = JSON.parse(${JSON.stringify(keep)})`);
});
t('native plugins: found on the bridge Android injects, which has no registerPlugin', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../js/native.js'), 'utf8').replace(/Native\.boot\(\);\s*$/, '');
  const AdMob = {};
  const load = (Capacitor) => new Function('window', src + '; return Native;')({ Capacitor });
  const bridge = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { AdMob } };
  assert.equal(load(bridge).plugin('AdMob'), AdMob);
  assert.equal(load(bridge).plugin('Missing'), null);
  assert.equal(load(undefined).plugin('AdMob'), null, 'a browser has no plugins');
});
console.log(n, 'checks passed');
