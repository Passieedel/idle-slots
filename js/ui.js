'use strict';
// ===========================================================================
// Interface: rendering, animation and input
// ===========================================================================
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
let tab = 'machine';
let buyMode = 'max'; // replaced by the remembered choice in init()
let spinning = false;
let shown = [];          // symbol currently shown on each reel
let machineKey = '';
let gemSel = [];
let wheelLast = ''; // the last prize, shown under the wheel
let wheelBusy = false, wheelAngle = 0;

const TABS = [
  { id: 'machine',    icon: '🎰', name: 'Machine',    open: () => true },
  { id: 'cards',      icon: '🃏', name: 'Cards',      open: () => state.drawsRun > 0 || state.album.length > 0 || state.meter > 0 || state.stats.gilds > 0 },
  { id: 'wheel',      icon: '🎡', name: 'Wheel',      open: () => wheelOpen() },
  { id: 'cashout',    icon: '🟡', name: 'Cash Out',   open: () => totalLevels() >= 100 || state.stats.cashouts > 0 },
  { id: 'challenges', icon: '🏆', name: 'Challenges', open: () => CHALLENGES.some(challengeUnlocked) },
  // Dec 18 (Pascal: new features came in too fast): tabs open one by one over the first hours instead of all in the first minutes
  { id: 'smelter',    icon: '🔥', name: 'Smelter',    open: () => state.stats.smelts > 0 || state.ladder >= GATES.smelterRung || state.chipsThisSmelt >= GATES.smelterShare * smeltNeed() },
  { id: 'bank',       icon: '💰', name: 'Bank',       open: () => bankTabOpen() },
  { id: 'gems',       icon: '💎', name: 'Gems',       open: () => state.gems.length > 0 || state.stats.smelts > 0 || (state.stats.cashouts >= GATES.gemsCashouts && state.shards >= FORGE.cutCost) },
  { id: 'rewards',    icon: '🎁', name: 'Rewards',    open: () => state.stats.cashouts >= GATES.rewardsCashouts || state.daily.total > 0 },
  { id: 'shop',       icon: '👑', name: 'Shop',       open: () => state.stats.cashouts >= GATES.shopCashouts || state.crowns > 0 },
  { id: 'achievements', icon: '🏅', name: 'Achievements', open: () => state.stats.spins >= GATES.achSpins || state.stats.cashouts > 0 },
  { id: 'story',      icon: '✉️', name: 'Story',      open: () => (state.story || []).length > 0 },
  { id: 'collection', icon: '🖼️', name: 'Collection', open: () => state.coll.stickers.length >= 2 || foilKinds() > 0 || misprintKinds() > 0 },
  { id: 'guide',      icon: '📖', name: 'Guide',      open: () => true },
  { id: 'settings',   icon: '⚙️', name: 'Settings',   open: () => true },
  { id: 'stats',      icon: '📊', name: 'Stats',      open: () => true },
];

// The bottom bar shows groups, so a phone never needs more than 6 buttons
const NAV = [
  { id: 'machine',  icon: '🎰', name: 'Machine',  tabs: ['machine'] },
  { id: 'cards',    icon: '🃏', name: 'Cards',    tabs: ['cards'] },
  { id: 'wheel',    icon: '🎡', name: 'Wheel',    tabs: ['wheel'] },
  { id: 'prestige', icon: '🟡', name: 'Prestige', tabs: ['cashout', 'challenges', 'smelter', 'bank', 'gems'] },
  { id: 'shop',     icon: '👑', name: 'Shop',     tabs: ['shop'] },
  { id: 'more',     icon: '☰',  name: 'More',     tabs: ['story', 'rewards', 'achievements', 'collection', 'guide', 'stats', 'settings'] },
];
// Guide, Stats and Settings sit together behind one gear in More, with their own row of buttons
const GEAR = ['guide', 'stats', 'settings'];
let lastGear = 'settings';
const navOf = (t) => NAV.find((n) => n.tabs.includes(t));
const tabSeen = (id) => id === 'machine' || id === 'guide' || id === 'settings' || id === 'stats' || !!state.tabsSeen[id];
const lastSub = {};

// ---------------------------------------------------------------------------
// Flash messages, toasts, modals
// ---------------------------------------------------------------------------
let flashTimer = null;
function flash(msg, icon = '') {
  const el = $('flash');
  el.innerHTML = icon + ink(esc(msg));
  el.classList.add('show');
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => el.classList.remove('show'), 2600);
}
// News for the player. On the Machine it runs in the Pier Gazette strip, elsewhere it sits at the bottom, so the coins stay in view.
// go: the tab (or a function) a tap opens. News about a tab that isn't open yet waits until it is.
let toastQueue = [], toastBusy = false, toastTimer = null, stripNews = null;
let toastHeld = {};
function toast(msg, icon = '✨', go = null) {
  if (typeof go === 'string' && !tabSeen(go)) { toastHeld[go] = (toastHeld[go] || []).concat({ msg, icon, go }).slice(-2); return; }
  toastQueue.push({ msg, icon, go });
  if (!toastBusy) nextToast();
}
function releaseToasts(id) {
  const held = toastHeld[id] || [];
  delete toastHeld[id];
  for (const x of held) toast(x.msg, x.icon, x.go);
}
const newsInStrip = () => tab === 'machine' && settings.gazette !== false;
function nextToast() {
  const t = $('toast');
  clearTimeout(toastTimer);
  t.classList.remove('show'); document.body.classList.remove('toasting');
  const wasStrip = !!stripNews;
  stripNews = null;
  if (!toastQueue.length) { toastBusy = false; if (wasStrip) gazetteTick(true); return; }
  toastBusy = true;
  if (newsInStrip()) {
    stripNews = toastQueue.shift();
    toastTimer = setTimeout(nextToast, stripShow(`<span class="toast-ico">${stripNews.icon}</span> ${esc(stripNews.msg)}${stripNews.go ? ' ›' : ''}`));
    return;
  }
  const items = toastQueue.splice(0, 2);
  t.innerHTML = ink(items.map((x, i) => `<button type="button" class="toast-line" data-i="${i}"><span class="toast-ico">${x.icon}</span><span>${esc(x.msg)}${x.go ? ' ›' : ''}</span></button>`).join(''));
  t.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => openNews(items[+b.dataset.i])));
  t.classList.add('show'); document.body.classList.add('toasting');
  toastTimer = setTimeout(() => { t.classList.remove('show'); document.body.classList.remove('toasting'); toastTimer = setTimeout(nextToast, 350); }, 4200);
}
// A tap on a message: go where it points, or just put it away
function openNews(x) {
  sfx('buy');
  if (x && typeof x.go === 'function') x.go();
  else if (x && x.go) switchTab(x.go);
  nextToast();
}
// One line of text in the strip. What doesn't fit rolls past once. Returns how long it needs (ms).
function stripShow(html) {
  const el = $('gazette'), still = reducedMotion();
  el.classList.remove('hidden');
  el.classList.toggle('still', still);
  el.innerHTML = `<span class="gz-run">${ink(html)}</span>`;
  el.classList.remove('fresh'); void el.offsetWidth; el.classList.add('fresh');
  const run = el.firstChild, over = still ? 0 : run.offsetWidth - (el.clientWidth - 20);
  if (over <= 0) return 4200;
  const ms = over * 22; // about 45 px a second: slow enough to read along
  run.animate([{ transform: 'translateX(0)' }, { transform: `translateX(-${over}px)` }], { duration: ms, delay: 1400, easing: 'linear', fill: 'forwards' });
  return Math.max(4200, ms + 3000);
}
// Modal dialogs replace browser confirm() popups
// One at a time: a dialog that comes while another is open waits for its turn (it used to replace it, and one Enter answered both)
let modalNow = null; // the open one: { tag, done }
const modalWait = [];
function modal(opts) {
  return new Promise((resolve) => { modalWait.push({ opts, resolve }); if (!modalNow) nextModal(); });
}
function nextModal() {
  const w = modalWait.shift();
  if (w) openModal(w.opts, w.resolve);
}
// danger: for what can't be undone. Cancel has the focus, so Enter never says yes by accident
function openModal({ title, body, ok = 'OK', cancel = null, wide = false, onOpen = null, tag = '', danger = false }, resolve) {
  const m = $('modal'), openedAt = performance.now();
  if (typeof body === 'function') body = body();
  m.innerHTML = ink(`<div class="modal-card ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="modal-title">
    ${title ? `<h2 id="modal-title">${title}</h2>` : ""}<div class="modal-body">${body}</div>
    <div class="modal-actions">${cancel ? `<button class="btn ghost" data-r="0">${cancel}</button>` : ''}<button class="btn primary" data-r="1">${ok}</button></div></div>`);
  m.classList.add('show');
  const done = (v) => {
    if (modalNow !== me) return;
    modalNow = null;
    m.classList.remove('show'); m.innerHTML = ''; document.removeEventListener('keydown', onKey); resolve(v);
    nextModal();
  };
  const me = modalNow = { tag, done };
  const onKey = (e) => {
    if (e.key === 'Escape') done(false);
    // Enter on a focused button (Cancel too) is that button's own click; elsewhere it means OK, unless OK is disabled
    if (e.key === 'Enter' && !danger && !(e.target && e.target.closest && e.target.closest('button')) && !m.querySelector('.btn.primary').disabled) done(true);
  };
  document.addEventListener('keydown', onKey);
  m.querySelectorAll('[data-r]').forEach((b) => b.addEventListener('click', () => done(b.dataset.r === '1')));
  m.onclick = (e) => { if (e.target === m && cancel && performance.now() - openedAt > 350) done(false); }; // not the second half of a double tap
  if (onOpen) onOpen(m);
  m.querySelector(danger && cancel ? '.btn.ghost' : '.btn.primary').focus();
}

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------
function renderTabs() {
  const nav = $('tabs');
  nav.innerHTML = NAV.map((n) => `<button class="tab" data-nav="${n.id}" role="tab"><svg class="ti" viewBox="0 0 32 32" aria-hidden="true"><use href="#i-${n.id}"/></svg><span class="tn">${n.name}</span></button>`).join('');
  nav.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => {
    const n = NAV.find((x) => x.id === b.dataset.nav);
    const vis = n.tabs.filter(tabSeen);
    switchTab(vis.includes(lastSub[n.id]) ? lastSub[n.id] : vis[0]);
  }));
}
const AD_NEAR = { machine: 'boost', cashout: 'cash', shop: 'crowns', rewards: 'daily', bank: 'brk' };
function switchTab(id) {
  if (tab === 'machine' && id !== 'machine') $('bigwin').classList.remove('show'); // banners belong to the Machine
  if (id === 'cashout' && tab !== 'cashout') { cashView = 'cash'; ladderOpen = false; }
  if (id !== 'cashout') cashDone = 0;
  if (id === 'smelter' && tab !== 'smelter') smeltView = 'smelt';
  if (GEAR.includes(id)) lastGear = id;
  if (tab === 'cards' && id !== 'cards' && deckSeen) { state.cardsNew = []; deckSeen = false; } // seen: the "new" tags go once the player leaves Cards after looking at the Deck view
  if (id === 'cards' && tab !== 'cards') cardsView = 'hand';
  tab = id;
  if (id === 'guide') state.feats.guide = 1;
  if (id === 'story') feat('storyOpen');
  if (id === 'shop') { const f = state.feats; if (state.crowns < (f.winC || 0)) f.window = 0; f.window = (f.window || 0) + 1; f.winC = state.crowns; }
  if (AD_NEAR[id]) Ads.hint(AD_NEAR[id]);
  const n = navOf(id);
  if (n) lastSub[n.id] = id;
  state.tabsNew = state.tabsNew || {};
  delete state.tabsNew[id];
  renderAll();
  gazetteTick();
  window.scrollTo(0, 0);
}
// Why a tab deserves attention right now (drives the dots)
function tabAlert(id) {
  if (state.tabsNew && state.tabsNew[id]) return 'new';
  if (id === 'cashout') return cashoutWorthIt() ? 'glow' : '';
  if (id === 'rewards') return dailyReady() ? 'glow' : '';
  if (id === 'cards') return state.offer ? 'glow' : '';
  if (id === 'wheel') return state.wheelSpins >= CONFIG.wheelNudge && !lvl(state.tokenShop, 'auto') ? 'glow' : '';
  if (id === 'smelter') return canSmelt() ? 'glow' : '';
  if (id === 'bank') return canBreak() || nightBuy() || TREE.nodes.some((n) => treeOpen(n.id) && state.notes >= nodeCost(n)) ? 'glow' : '';
  return '';
}
// The single most urgent alert among these tabs: something ready to collect beats something new to look at
const ALERT_ORDER = ['cards', 'cashout', 'smelter', 'rewards', 'wheel'];
function topAlert(ids) {
  ids = ids || TABS.map((t) => t.id).filter((id) => tabSeen(id) && !(navOf(id) && navOf(id).tabs.includes(tab)));
  const ready = ALERT_ORDER.filter((id) => ids.includes(id) && tabAlert(id) === 'glow');
  if (ready.length) return { id: ready[0], a: 'glow' };
  const fresh = ids.find((id) => tabAlert(id) === 'new');
  return fresh ? { id: fresh, a: 'new' } : null;
}
// A new player should not wait for a gild to learn the prestige loop
const firstCashoutReady = () => state.stats.cashouts === 0 && chipsOnCashout() >= rungCost(0);
function cashoutWorthIt() {
  const f = chipsOnCashout();
  if (f <= 0) return false;
  const rc = rungCost(state.ladder);
  if (state.stats.cashouts === 0) return state.stats.gilds > 0 || firstCashoutReady();
  return (state.chips < rc && state.chips + f >= rc) || f >= Math.max(state.chips, 0.5 * state.chipsThisSmelt);
}
function updateTabs() {
  state.tabsNew = state.tabsNew || {};
  for (const t of TABS) {
    if (!state.tabsSeen[t.id] && t.open()) {
      state.tabsSeen[t.id] = true;
      if (t.id !== 'machine' && t.id !== 'guide' && t.id !== 'settings' && t.id !== 'stats' && t.id !== 'story') { state.tabsNew[t.id] = true; toast(`New: ${t.name}`, t.icon, t.id); }
      releaseToasts(t.id);
    }
  }
  // A challenge that just opened gets announced once (older saves learn their open list silently)
  if (!state.chOpen) state.chOpen = CHALLENGES.filter(challengeUnlocked).map((t) => t.id);
  else if (state.tabsSeen.challenges) for (const t of CHALLENGES) {
    if (state.chOpen.indexOf(t.id) < 0 && challengeUnlocked(t)) { state.chOpen.push(t.id); state.tabsNew.challenges = true; toast(`New challenge: ${t.name}`, '🏆', 'challenges'); }
  }
  // One alert at a time: only the most urgent tab gets a marker, so the bar never shows a row of dots
  const top = topAlert();
  for (const n of NAV) {
    const b = document.querySelector(`.tab[data-nav="${n.id}"]`);
    if (!b) continue;
    const vis = n.tabs.filter(tabSeen);
    b.classList.toggle('hidden', !vis.length);
    const on = n.tabs.includes(tab);
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', on);
    const mine = top && n.tabs.includes(top.id) && !on;
    b.classList.toggle('glow', !!mine && top.a === 'glow');
    b.classList.toggle('new', !!mine && top.a === 'new');
    const label = n.name + (mine ? (top.a === 'glow' ? ', ready' : ', new') : '');
    if (b.getAttribute('aria-label') !== label) b.setAttribute('aria-label', label);
  }
  // sub-tabs inside a group: again only the most urgent one is marked
  const n = navOf(tab), sub = $('subnav');
  const vis = n ? n.tabs.filter((id) => tabSeen(id) && !GEAR.includes(id)) : [];
  const gear = n && n.id === 'more' ? `<button class="sub gear ${GEAR.includes(tab) ? 'active' : ''}" data-sub="${lastGear}" aria-label="Guide, Stats and Settings">⚙️</button>` : '';
  if (vis.length > 1 || (gear && vis.length)) {
    const subTop = topAlert(vis.filter((id) => id !== tab));
    const html = vis.map((id) => { const t = TABS.find((x) => x.id === id); const a = subTop && subTop.id === id ? subTop.a : ''; return `<button class="sub ${id === tab ? 'active' : ''} ${a}" data-sub="${id}"${id === tab ? ' aria-current="page"' : ''}${a ? ` aria-label="${t.name}, ${a === 'glow' ? 'ready' : 'new'}"` : ''}>${t.icon} ${t.name}</button>`; }).join('') + gear;
    if (sub.dataset.h !== html) { sub.dataset.h = html; sub.innerHTML = ink(html); sub.querySelectorAll('[data-sub]').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.sub))); }
    sub.classList.remove('hidden');
  } else { sub.classList.add('hidden'); sub.dataset.h = ''; }
  const gn = $('gearnav'), inGear = GEAR.includes(tab);
  gn.classList.toggle('hidden', !inGear);
  if (inGear && gn.dataset.h !== tab) {
    gn.dataset.h = tab;
    gn.innerHTML = GEAR.map((id) => `<button class="sub ${id === tab ? 'active' : ''}" data-gear="${id}"${id === tab ? ' aria-current="page"' : ''}>${TABS.find((x) => x.id === id).name}</button>`).join('');
    gn.querySelectorAll('[data-gear]').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.gear)));
  }
  document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('active', p.id === 'panel-' + tab));
}

// ---------------------------------------------------------------------------
// The machine
// ---------------------------------------------------------------------------
function buildMachine() {
  const grid = $('grid');
  const lastFull = state.rows[state.rows.length - 1].reels.length === CONFIG.maxReels;
  const showRows = Math.min(rowCap(), state.rows.length + (lastFull ? 1 : 0));
  let html = '';
  for (let r = 0; r < showRows; r++) {
    const row = state.rows[r];
    const sock = state.sockets[r];
    shown[r] = shown[r] || [];
    html += `<div class="line ${row ? '' : 'locked'}" data-row="${r}" role="group" aria-label="Payline ${r + 1}">
      <button class="socket" data-sock="${r}" title="${sock ? esc(`${gemName(sock)}: ${GEM_TYPES[sock.type].desc(FORGE.tiers[sock.tier].lvl)}`) : 'Empty gem socket'}" aria-label="${sock ? esc(`Payline ${r + 1} gem: ${gemName(sock)}`) : `Payline ${r + 1}: empty gem socket`}">${sock ? gemSvg(sock.type) : '<span class="sock-empty"></span>'}</button>
      <div class="reels">`;
    for (let c = 0; c < CONFIG.maxReels; c++) {
      if (row && c < row.reels.length) {
        if (shown[r][c] === undefined) shown[r][c] = rand(symCount());
        html += `<div class="reel-wrap"><div class="reel" data-r="${r}" data-c="${c}"><div class="strip"><div class="cell">${symSvg(shown[r][c])}</div></div></div>
          <button class="lvl" data-r="${r}" data-c="${c}"><span class="lvl-top"></span><span class="lvl-cost"></span><span class="lvl-bar"><i></i></span></button></div>`;
      } else if (row && c === row.reels.length || (!row && c === 0 && r === state.rows.length && state.rows[r - 1] && state.rows[r - 1].reels.length === CONFIG.maxReels)) {
        html += `<div class="reel-wrap"><button class="reel buy" data-buyreel="1"><span class="plus">+</span><span class="buy-cost"></span></button><div class="lvl ghost"></div></div>`;
      } else {
        html += `<div class="reel-wrap"><div class="reel empty"></div><div class="lvl ghost"></div></div>`;
      }
    }
    html += `</div><div class="line-info">${row ? `<div class="line-win"></div><div class="line-combo"></div><div class="line-lv"></div>` : `<div class="line-combo dim">Payline ${r + 1}</div>`}</div></div>`;
  }
  grid.innerHTML = html;
  grid.querySelectorAll('.lvl[data-r]').forEach((b) => b.addEventListener('click', () => {
    const r = +b.dataset.r, c = +b.dataset.c, gilding = canGild(r, c);
    if (buyLevels(r, c, buyMode)) { sfx(gilding ? 'gild' : 'buy'); if (gilding) sparkle(b.closest('.reel-wrap')); save(); updateUI(); }
    else sfx('error');
  }));
  grid.querySelectorAll('[data-buyreel]').forEach((b) => b.addEventListener('click', () => {
    if (buyReel()) { sfx('buy'); save(); renderMachine(); } else sfx('error');
  }));
  grid.querySelectorAll('[data-sock]').forEach((b) => b.addEventListener('click', () => { if (state.tabsSeen.gems) switchTab('gems'); else flash('Gems unlock after your first jackpot or smelt'); }));
  machineKey = structureKey();
  fitReels();
}
// Old Android WebViews (before Chrome 88) ignore aspect-ratio, so the reels would be 0 px high: size them here
const NO_ASPECT = !(window.CSS && CSS.supports && CSS.supports('aspect-ratio', '1 / 1'));
function fitReels() {
  if (!NO_ASPECT) return;
  document.querySelectorAll('.reel').forEach((r) => { r.style.height = Math.round(r.offsetWidth * (window.innerWidth <= 640 ? 0.85 : 1.05)) + 'px'; });
}
window.addEventListener('resize', () => fitReels());
const structureKey = () => state.rows.map((r) => r.reels.length).join(',') + '|' + rowCap() + '|' + state.sockets.map((g) => (g ? g.id : 0)).join(',');
function renderMachine() { if (structureKey() !== machineKey) buildMachine(); updateUI(); }

// Spin scheduling and animation
let spinTimer = null;
function scheduleSpin() {
  clearTimeout(spinTimer);
  if (document.hidden) return; // paused in the background; offline time is paid on return
  if (state.freeSpins > 0) { spinTimer = setTimeout(() => { doSpin(false, multiK()); scheduleSpin(); }, freeSpinDelay()); return; }
  if (!autoSpinning()) { spinBar(0); return; }
  spinBar(spinDelay());
  spinTimer = setTimeout(() => { doSpin(false, multiK()); scheduleSpin(); }, spinDelay());
}
// Fast bar: fills once per spin
function spinBar(ms) {
  const el = $('spin-bar');
  if (!el) return;
  el.style.transition = 'none'; el.style.width = '0%';
  if (!ms) return;
  void el.offsetWidth;
  el.style.transition = `width ${ms}ms linear`; el.style.width = '100%';
}
function doSpin(manual, k = 1) {
  if (spinning && !manual) return;
  if (spinning) return;
  if (structureKey() !== machineKey) buildMachine();
  const res = resolveSpin(manual, k);
  const respin = 1 - Math.pow(0.97, lvl(state.chipShop, 'respin'));
  const ms = animateSpin(res);
  if (respin > 0 && Math.random() < respin) setTimeout(() => doSpin(false), ms + 10); // once the reels stand still, or it would be skipped
  if (res.freeStarted) scheduleSpin();
}
function animateSpin(res) {
  const pace = state.freeSpins > 0 || res.free ? 420 : res.manual ? 900 : spinDelay();
  const fast = pace < 700 || reducedMotion() || document.hidden;
  const base = fast ? Math.min(220, pace * 0.5) : res.manual ? 520 : 380;
  const stagger = fast ? 0 : res.manual ? 120 : 70;
  spinning = true;
  let longest = 0;
  const settlers = [];
  document.querySelectorAll('.line').forEach((ln) => { ln.classList.remove('hit', 'big'); ln.querySelectorAll('.reel').forEach((x) => x.classList.remove('hit')); });
  res.lines.forEach((line, r) => {
    line.syms.forEach((sym, c) => {
      const reel = document.querySelector(`.reel[data-r="${r}"][data-c="${c}"]`);
      if (!reel) return;
      const strip = reel.querySelector('.strip');
      const dur = base + c * stagger + r * (stagger / 3);
      longest = Math.max(longest, dur);
      const n = fast ? 4 : 8 + c * 2;
      const seq = [shown[r][c] || 0];
      for (let i = 1; i < n - 1; i++) seq.push(rand(symCount()));
      seq.push(sym);
      strip.innerHTML = seq.map((s) => `<div class="cell">${symSvg(s)}</div>`).join('');
      shown[r][c] = sym;
      const a = strip.animate([{ transform: 'translateY(0)' }, { transform: `translateY(-${100 * (n - 1)}%)` }],
        { duration: dur, easing: fast ? 'linear' : 'cubic-bezier(.2,.6,.25,1.08)', fill: 'forwards' });
      reel.classList.add('blur');
      const settle = () => {
        if (reel.dataset.settled === '1') return;
        reel.dataset.settled = '1';
        strip.innerHTML = `<div class="cell">${symSvg(sym)}</div>`;
        a.cancel();
        reel.classList.remove('blur');
      };
      reel.dataset.settled = '0';
      a.onfinish = () => { if (reel.dataset.settled !== '1' && !fast) sfx('stop', c); settle(); };
      settlers.push(settle);
    });
  });
  setTimeout(() => { settlers.forEach((f) => f()); spinning = false; showResult(res); }, longest + 30);
  return longest + 30;
}
function showResult(res) {
  let bestMult = 1, bestLineEl = null;
  res.lines.forEach((line, r) => {
    const el = document.querySelector(`.line[data-row="${r}"]`);
    if (!el || !el.querySelector('.line-win')) return; // the run ended during the spin
    const def = CONFIG.combos[line.combo.key];
    line.syms.forEach((s, c) => {
      if (def.mult > 1 && (line.combo.hit.includes(s) || s === SCATTER)) {
        const reel = el.querySelector(`.reel[data-c="${c}"]`);
        if (reel) reel.classList.add('hit');
      } else if (s === SCATTER) { const reel = el.querySelector(`.reel[data-c="${c}"]`); if (reel) reel.classList.add('hit'); }
    });
    el.setAttribute('aria-label', `Payline ${r + 1}: ${line.syms.map(symName).join(', ')}${def.name ? ', ' + def.name : ''}${line.win > 0 ? ', won ' + fmt(line.win) : ''}`);
    el.querySelector('.line-win').textContent = line.win > 0 ? '+' + fmt(line.win) : '';
    el.querySelector('.line-combo').textContent = def.name ? `${def.name} ×${def.mult}` : '';
    if (def.mult > 1) el.classList.add('hit');
    if (def.mult > bestMult) { bestMult = def.mult; bestLineEl = el; }
    if (line.shards) flash(`${def.name}! +${line.shards} gem shard${line.shards > 1 ? 's' : ''} and a wheel spin`);
  });
  const here = tab === 'machine'; // banners and confetti never cover the other tabs
  if (res.freeStarted && here) { sfx('free'); bigWin('FREE SPINS', `${res.freeStarted} spins at ×${state.freeMult}`, 0); }
  if (bestMult >= 20 && bestLineEl) {
    bestLineEl.classList.add('big');
    const n = bestMult >= 777 ? 18 : bestMult >= 77 ? 10 : 5;
    if (here) flyCoins(bestLineEl, $('money'), n);
    buzz(bestMult >= 777 ? [60, 40, 120] : 40);
    const show = here && settings.bigWins !== false;
    if (bestMult >= 7777) { sfx('jackpot'); if (show) { bigWin('MEGA JACKPOT', '+' + fmt(res.total), res.total); confetti(220); shake(); } }
    else if (bestMult >= 777) { sfx('jackpot'); if (show) { bigWin('JACKPOT', '+' + fmt(res.total), res.total); confetti(160); shake(); } }
    else if (bestMult >= 77) { sfx('big'); if (show) { bigWin('BIG WIN', '+' + fmt(res.total), res.total); confetti(70); } }
    else sfx('win', bestMult);
  } else if (bestMult >= (res.manual ? 2 : 6)) sfx('win', bestMult);
  res.lines.forEach((line, r) => {
    const def = CONFIG.combos[line.combo.key];
    if (def.mult >= 6 || (res.manual && line.win > 0)) floatWin(document.querySelector(`.line[data-row="${r}"]`), line.win, def.mult >= 6 ? def.name : '');
  });
  if (res.total > 0) pulse($('money'));
  if (res.manual) buzz(10);
  logSpin(res);
}
// Rising "+amount" and a combo stamp over a payline
function floatWin(el, amount, label) {
  if (!el || reducedMotion() || document.hidden || settings.floaters === false) return;
  // Never stack: one float per payline. A combo stamp replaces a plain number; anything else waits its turn,
  // and at high spin speeds only the big combos get a stamp at all.
  const busy = el.querySelector('.float-win');
  if (busy) {
    if (!label || busy.classList.contains('stamp')) return;
    busy.remove();
  }
  if (label && spinDelay() < 400 && !/jackpot|five|royal/i.test(label)) label = '';
  const f = document.createElement('div');
  f.className = 'float-win' + (label ? ' stamp' : '');
  f.innerHTML = `${label ? `<b>${esc(label)}</b>` : ''}<span>+${fmt(amount)}</span>`;
  el.appendChild(f);
  setTimeout(() => f.remove(), 1300);
}
function bigWin(title, sub, amount) {
  const b = $('bigwin');
  b.innerHTML = `<div class="bw-title">${title}</div><div class="bw-sub">${esc(sub)}</div>`;
  b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  clearTimeout(bigWin.t);
  bigWin.t = setTimeout(() => b.classList.remove('show'), 2300);
  if (amount > 0 && !reducedMotion()) {
    const subEl = b.querySelector('.bw-sub');
    const t0 = performance.now();
    const step = (t) => { const p = Math.min(1, (t - t0) / 1100); subEl.textContent = '+' + fmt(amount * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
}
function shake() { if (reducedMotion()) return; const m = $('cabinet'); m.classList.remove('shake'); void m.offsetWidth; m.classList.add('shake'); }
function sparkle(el) {
  if (!el || reducedMotion()) return;
  const s = document.createElement('div'); s.className = 'sparkle'; el.appendChild(s);
  setTimeout(() => s.remove(), 900);
}

// Recent spins: a small bar chart
let spinLog = [];
function logSpin(res) {
  const best = res.lines.map((l) => l.combo.key).sort((a, b) => CONFIG.combos[b].mult - CONFIG.combos[a].mult)[0] || 'none';
  spinLog.unshift({ total: res.total, best, free: res.free, k: res.k });
  if (spinLog.length > 12) spinLog.length = 12;
  if (tab === 'machine') renderSpinLog();
}
function renderSpinLog() {
  const el = $('spin-log');
  if (!spinLog.length) { el.innerHTML = '<p class="muted small">Your recent spins will show here.</p>'; return; }
  const max = Math.max(...spinLog.map((x) => x.total), 1);
  el.innerHTML = '<div class="bars">' + spinLog.slice().reverse().map((x) => `<div class="bar-col" title="${esc(fmt(x.total) + (CONFIG.combos[x.best].name ? ' · ' + CONFIG.combos[x.best].name : ''))}"><i class="${x.free ? 'free' : CONFIG.combos[x.best].mult >= 20 ? 'big' : ''}" style="height:${Math.max(4, 100 * x.total / max)}%"></i></div>`).join('') + '</div>'
    + `<div class="small muted log-last">Last: <b>${fmt(spinLog[0].total)}</b>${CONFIG.combos[spinLog[0].best].name ? ` · ${CONFIG.combos[spinLog[0].best].name}` : ''}${spinLog[0].k > 1 ? ` · ×${spinLog[0].k} multi-spin` : ''}</div>`;
}

// ---------------------------------------------------------------------------
// Next goal: always tells the player what to aim for
// ---------------------------------------------------------------------------
// Pascal (Dec 18): no cash-out bar, button or pop-up outside the Cash Out tab. Before the first
// cash-out the goal card only points to the tab once, without a button.
const cashoutOpenGoal = () => ({ title: 'Cash Out is open', text: 'Under Prestige, the Cash Out tab trades this run for chips. Chips buy permanent upgrades and open the chip ladder.', p: 1 });
function nextGoal() {
  const L = totalLevels();
  if (state.offer) return { title: 'Pick a card', text: 'A card is waiting for you under the slots and in Cards.', p: 1, cta: 'Pick', act: () => switchTab('machine') };
  if (reelCount() < 3) return { title: `Buy reel ${reelCount() + 1}`, text: state.speedLvl === 0 ? `Pull the lever to win coins. Reel ${CONFIG.autospinAtReels} turns on autospin, so the machine spins by itself.` : 'More reels mean bigger combos. Each reel also pays on its own.', p: state.money / nextReelCost() };
  if (state.stats.cashouts === 0 && firstCashoutReady()) return cashoutOpenGoal();
  if (state.stats.gilds === 0) {
    const best = Math.max(...state.rows.flatMap((row) => row.reels)), cap = CONFIG.goldCap(0);
    const nm = CONFIG.milestones.find((m) => m > best);
    return { title: 'Gild your first reel', text: `Level a reel to ${cap}, then gild it: ×2 power, a higher cap and card points. Every reel also doubles at levels ${CONFIG.milestones.join(', ')}.`, sub: `Best reel Lv ${best}/${cap}${nm && nm < cap ? ` · ×2 at ${nm}` : ''}`, p: best / cap };
  }
  if (state.stats.cashouts === 0) {
    if (L < CONFIG.cashoutMinLevels) return { sub: `${L}/${CONFIG.cashoutMinLevels} levels`, title: `Reach ${fmt(CONFIG.cashoutMinLevels)} levels`, text: `Your reels have ${L} levels in total. At ${fmt(CONFIG.cashoutMinLevels)} you can cash out for chips: a permanent boost for every run after.`, p: L / CONFIG.cashoutMinLevels };
    if (!state.stats.gilds) return { title: 'Gild a reel, then cash out', text: `You could cash out for ${fmt(chipsOnCashout())} chips, but a gilded reel and a few cards first make it worth much more.`, p: Math.max(...state.rows.flatMap((row) => row.reels)) / CONFIG.goldCap(0) };
    return cashoutOpenGoal();
  }
  // The Bank: the big goals of the late game go first once they are within reach
  const late = bankGoal();
  if (late && late.p >= 1) return late;
  const rung = LADDER[state.ladder];
  if (rung && state.chips + chipsOnCashout() >= rungCost(state.ladder) * 0.5) {
    return { title: `Unlock ${rung.name}`, text: `${rung.desc}. Costs ${fmt(rungCost(state.ladder))} chips on the chip ladder. Cash out again to earn more.`, p: (state.chips + chipsOnCashout()) / rungCost(state.ladder), cta: state.chips >= rungCost(state.ladder) ? 'Open ladder' : null, act: () => { switchTab('cashout'); cashView = 'up'; renderCashout(); } };
  }
  if (state.stats.smelts === 0 || state.chipsThisSmelt > smeltNeed() * 0.25) {
    if (canSmelt()) return { title: 'Smelt for gold', text: 'You have earned enough chips to smelt. Gold buys the strongest permanent upgrades.', p: 1, cta: 'Go to Smelter', act: () => switchTab('smelter') };
    const total = state.chipsThisSmelt + chipsOnCashout();
    return { title: bankOpen() ? 'Earn chips toward a smelt' : `Earn chips for smelt ${state.stats.smelts + 1}`, text: `${!bankOpen() && state.stats.smelts > 0 ? `The Bank opens at smelt ${BANK.open}. ` : ''}Smelting needs ${fmt(smeltNeed())} chips earned since your last smelt. Each cash-out adds to it.`, p: total / smeltNeed() };
  }
  if (late) return late;
  const ch = CHALLENGES.find((t) => challengeUnlocked(t) && !hasC(t.id));
  if (ch) return { title: `Beat ${ch.name}`, text: `${ch.rule}. Reward: ${ch.reward.toLowerCase()}.`, p: ((state.challenges[ch.id] || {}).best || 0) / ch.goal, cta: 'Challenges', act: () => switchTab('challenges') };
  return { title: 'Climb higher', text: 'Grow your machine, collect trophies and forge better gems.', p: trophyTotal() / trophyMax() };
}
// Next break or star, from the moment the Bank opens until the tree is complete
function bankGoal() {
  if (!bankOpen()) return null;
  const go = { cta: 'Bank', act: () => switchTab('bank') };
  const stars = state.won ? [] : TREE.nodes.filter((n) => treeOpen(n.id)).sort((a, b) => nodeCost(a) - nodeCost(b));
  const star = stars[0], cost = star ? nodeCost(star) : 0;
  if (star && state.notes >= cost) return Object.assign({ title: star.kind === 'crown' ? 'Light the centre star' : 'Buy a star', text: star.kind === 'crown' ? 'Every other star shines. The one in the middle is yours now.' : `You have ${fmt(state.notes)} Bank Note${state.notes === 1 ? '' : 's'} for the Bank Tree. A star is kept forever. ${treeCount()} of ${TREE.size} so far.`, p: 1 }, go);
  if (canBreak()) return Object.assign({ title: 'Break the Bank', text: `This run earned enough to break the Bank for ${fmt(notesFor())} Bank Notes. Notes buy stars in the Bank Tree.`, p: 1 }, go);
  if (state.won && nightBuy()) return Object.assign({ title: nightOpen('n-lantern') ? 'Light the lantern' : nightDone('lantern') ? 'Fill the lantern' : 'Light a star on the back', text: `You have ${fmt(state.notes)} Bank Notes. The back of the chart: ${nightStars()} of ${NIGHT.size} lights.`, p: 1, cta: 'Bank', act: () => { sky.side = 'back'; switchTab('bank'); } });
  if (state.won) return { title: 'Open the next pier', text: 'You own this one. Start again across the bay with a rule of your choice that stays forever.', p: 1, cta: 'Bank', act: () => switchTab('bank') };
  const need = bankNeed(), p = Math.log10(Math.max(1, state.earned || 0)) / Math.log10(need);
  return { title: `Break the Bank${state.stats.breaks ? ` again (${state.stats.breaks + 1})` : ''}`, text: `Earn ${fmt(need)} coins in one run. A break pays Bank Notes, and notes buy stars. Stars: ${treeCount()} of ${TREE.size}.`, p: Math.min(0.99, p) };
}
function pullLever() {
  if (autoSpinning() && state.freeSpins === 0 && !hasC('lever')) return;
  if (spinning) notePull();
  sfx('lever');
  const lv = $('lever'); lv.classList.remove('pull'); void lv.offsetWidth; lv.classList.add('pull');
  doSpin(true);
}

// ---------------------------------------------------------------------------
// Live update (4× per second)
// ---------------------------------------------------------------------------
let shownMoney = 0;
function tickMoney() {
  const target = state.money;
  if (target < shownMoney || !isFinite(shownMoney)) shownMoney = target;
  else shownMoney += (target - shownMoney) * 0.18;
  if (target - shownMoney < Math.max(0.5, target * 1e-4)) shownMoney = target;
  $('money').textContent = fmt(shownMoney);
  requestAnimationFrame(tickMoney);
}
function pill(id, show, html, label) {
  const el = $(id); el.classList.toggle('hidden', !show);
  if (show && el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; if (label) el.setAttribute('aria-label', label); }
}

function updateUI() {
  const ips = incomePerSec(), intr = interestPerSec();
  $('rate').textContent = `${fmt(ips + intr)}/s`;
  $('mult').textContent = `×${fmt(globalMult())}`;
  // The header keeps to what you spend: wheel spins live on the Wheel tab, shards show once you have cut a gem
  pill('w-chips', state.chips > 0 || state.stats.cashouts > 0, `${inkSvg('e-chip')}<b>${fmt(state.chips)}</b><span class="wl"> chips</span>`, `${fmt(state.chips)} chips`);
  pill('w-gold', state.gold > 0 || state.stats.smelts > 0, `${inkSvg('e-gold')}<b>${fmt(state.gold)}</b><span class="wl"> gold</span>`, `${fmt(state.gold)} gold`);
  pill('w-shards', state.gems.length > 0 || (state.stats.gemsCut || 0) > 0, `${inkSvg('e-shard')}<b>${fmt(state.shards)}</b><span class="wl"> shards</span>`, `${fmt(state.shards)} gem shards`);
  pill('w-tokens', state.tokens > 0 || state.stats.wheelSpins > 0, `${inkSvg('e-ticket')}<b>${fmt(state.tokens)}</b><span class="wl"> tokens</span>`, `${fmt(state.tokens)} tokens`);
  pill('w-crowns', state.tabsSeen.shop || state.crowns > 0, `${inkSvg('i-shop')}<b>${fmt(state.crowns)}</b>`, `${fmt(state.crowns)} crowns`);

  // badges
  const turboLeft = Math.max(0, (state.turboUntil - Date.now()) / 1000);
  const ch = challengeNow();
  const badges = [];
  for (const e of eventsOn()) badges.push(`<span class="badge event" title="${esc(e.desc)}">${e.icon} ${e.name}</span>`);
  if (turboLeft > 0) badges.push(`<span class="badge turbo">🔥 Turbo ×${turboMult().toFixed(1)} · ${fmtTime(turboLeft)}</span>`);
  const bLeft = boostLeft();
  if (bLeft > 0) badges.push(`<span class="badge boost">⚡ Ad Boost ×${CONFIG.adBoost.mult} · ${fmtTime(Math.ceil(bLeft / 60) * 60)}</span>`);
  if (state.freeSpins > 0) badges.push(`<span class="badge free">🎟️ ${state.freeSpins} free spins · ×${state.freeMult}</span>`);
  if (state.chipBonus > 0) badges.push(`<span class="badge chip">🟡 +${Math.round(state.chipBonus * 100)}% chips next cash-out</span>`);
  if (ch) badges.push(`<span class="badge chal">🏆 ${ch.name}: ${fmtDecks(chScore())}/${ch.goal} decks</span>`);
  // Not before the first cash-out: a new player should meet the game first.
  // The ad offer goes last, so in the one-row strip the status badges stay in view
  if (tab === 'machine' && state.stats.cashouts > 0 && settings.adOffers !== false && boostReady()) badges.push(`<button class="badge ad-offer" data-boost="1">📺 ${bLeft > 0 ? '+1 hour' : `×${CONFIG.adBoost.mult} income for 1 hour`}</button>`);
  const bh = badges.join('');
  if (document.body.dataset.tab !== tab) document.body.dataset.tab = tab; // the Machine keeps a fixed badge strip (style.css)
  if ($('badges').dataset.h !== bh) { $('badges').dataset.h = bh; $('badges').innerHTML = ink(bh); }

  // card meter
  const need = cardNeed();
  const showMeter = state.stats.gilds > 0 || state.tabsSeen.cards;
  // On the Machine the bar has its place from the first spin, so nothing moves when the cards begin
  $('meter').classList.toggle('hidden', !(tab === 'machine' || (showMeter && tab === 'cards')));
  $('meter-fill').style.width = Math.min(100, (100 * state.meter) / need) + '%';
  $('meter-fill').setAttribute('aria-valuenow', Math.round(Math.min(100, (100 * state.meter) / need)));
  // .wd: only where there is room for it (style.css)
  const mt = showMeter ? `Card<span class="wd"> meter</span> ${fmt(state.meter)}/${fmt(need)}<span class="wd"> · hand ${state.hand.length}/${deckSize()}${state.rounds ? ` · round ${state.rounds + 1}` : ''}</span> · ${bestHand(normalHand()).name}` : 'Gild a reel to start your cards';
  if ($('meter-text').dataset.h !== mt) { $('meter-text').dataset.h = mt; $('meter-text').innerHTML = `<span>${mt}</span>`; }
  if (state.offer && state.offerAt > Date.now() + AD_HOLD) state.offerAt = Date.now(); // the clock was set back
  if (state.offer && Date.now() - (state.offerAt || 0) > PICK_SECS * 1000) chooseCard(state.offer[rand(state.offer.length)]);
  pickTimer();

  // machine
  if (tab === 'machine') updateMachine();
  updateTabs();
}

const lastMs = {};
function milestonePop(wrap, l) {
  sparkle(wrap);
  if (wrap.querySelector('.ms-pop')) return; // one stamp per reel, never a pile
  const t = document.createElement('div'); t.className = 'ms-pop'; t.textContent = '×2!';
  wrap.appendChild(t); setTimeout(() => t.remove(), 1200);
  if (!milestonePop.quiet) { sfx('gild'); milestonePop.quiet = true; setTimeout(() => { milestonePop.quiet = false; }, 800); }
}
function updateMachine() {
  document.querySelectorAll('.lvl[data-r]').forEach((b) => {
    const r = +b.dataset.r, c = +b.dataset.c;
    if (!state.rows[r]) return;
    const l = state.rows[r].reels[c], cap = reelCap(r, c), gold = reelGold(r, c);
    const wrap = b.closest('.reel-wrap');
    wrap.dataset.gold = Math.min(gold, 5);
    if (canGild(r, c)) {
      b.className = 'lvl gild';
      b.querySelector('.lvl-top').textContent = `Lv ${l}`;
      b.querySelector('.lvl-cost').textContent = 'Gild';
      b.setAttribute('aria-label', `Payline ${r + 1}, reel ${c + 1}: level ${l}, ready to gild`);
      b.querySelector('.lvl-bar i').style.width = '100%';
      b.disabled = false;
      return;
    }
    const k = levelsToBuy(r, c, buyMode);
    const cost = levelCost(gIndex(r, c), l, Math.max(1, k));
    b.className = 'lvl' + (state.money >= cost ? ' can' : '');
    b.querySelector('.lvl-top').innerHTML = `Lv ${l}<span class="lvl-cap">/${cap}</span>`;
    b.querySelector('.lvl-cost').innerHTML = `${k > 1 ? `<span class="lvl-k">+${k}</span>` : ''}${fmt(cost)}`;
    const nx = Math.min(nextMilestone(l), cap), pv = prevMilestone(l);
    b.querySelector('.lvl-bar i').style.width = Math.min(100, (100 * (l - pv)) / Math.max(1, nx - pv)) + '%';
    b.title = nextMilestone(l) <= cap ? `Power ×2 at level ${nextMilestone(l)}` : `Gild at level ${cap}`;
    const key = r + ',' + c, m = milestonesAt(l);
    if (lastMs[key] !== undefined && m > lastMs[key]) milestonePop(wrap, l);
    lastMs[key] = m;
    b.disabled = state.money < cost;
    const al = `Payline ${r + 1}, reel ${c + 1}: level ${l} of ${cap}. Buy ${Math.max(1, k)} level${k > 1 ? 's' : ''} for ${fmt(cost)} coins`;
    if (b.getAttribute('aria-label') !== al) b.setAttribute('aria-label', al);
  });
  document.querySelectorAll('.reel.buy').forEach((b) => {
    const cost = nextReelCost();
    b.querySelector('.buy-cost').textContent = isFinite(cost) ? fmt(cost) : '';
    b.setAttribute('aria-label', isFinite(cost) ? `Buy a new reel for ${fmt(cost)} coins` : 'Buy a new reel');
    b.classList.toggle('can', state.money >= cost);
  });
  document.querySelectorAll('.line[data-row]').forEach((ln) => {
    const row = state.rows[+ln.dataset.row];
    const el = ln.querySelector('.line-lv');
    if (row && el) { const n = row.reels.reduce((a, l) => a + l, 0); el.textContent = `${n} level${n === 1 ? '' : 's'}`; }
  });
  // controls
  const manual = !autoSpinning() || hasC('lever');
  $('lever').classList.toggle('hidden', !manual);
  $('cabinet').classList.toggle('has-lever', manual); // stands in for :has(), which old Android WebViews lack
  $('lever').classList.toggle('hint', manual && state.stats.spins < 20);
  $('spin-hint').classList.toggle('hidden', !(manual && state.stats.spins < 3 && state.stats.cashouts === 0));
  const gr = gildReady();
  $('gild-all').classList.toggle('hidden', gr < 2);
  $('gild-all').textContent = `Gild all (${gr})`;
  const cb = cheapestBuy();
  $('buy-all').disabled = !(gr > 0 || (cb && state.money >= cb.cost));
  $('buy-all').classList.toggle('hidden', mechanicWorking() && hasRung('autogild'));
  $('mech-btn').classList.toggle('hidden', !hasRung('autobuy'));
  $('mech-btn').textContent = state.mechanicOff ? 'Mechanic: off' : 'Mechanic: on';
  $('mech-btn').classList.toggle('on', mechanicWorking());
  $('auto-btn').classList.toggle('hidden', !autoOn());
  $('auto-btn').textContent = state.autoOff ? 'Autospin: off' : 'Autospin: on';
  $('auto-btn').classList.toggle('on', autoSpinning());
  $('lock-btn').classList.toggle('hidden', !autoOn() || !state.stats.cashouts);
  document.querySelectorAll('.mode').forEach((b) => { const on = String(buyMode) === b.dataset.mode; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); });
  // goal
  const goal = $('goal');
  if (state.offer) {
    const pk = 'pick|' + pickKey();
    if (goal.dataset.k !== pk) {
      if (!goal.classList.contains('picking') && goal.offsetHeight) goal.style.height = goal.offsetHeight + 'px'; // keeps its size: nothing under it moves
      goal.dataset.k = pk;
      goal.classList.add('picking');
      goal.innerHTML = pickHtml();
      wirePick(goal);
    }
    return updateBreakdown();
  }
  if (goal.classList.contains('picking')) { goal.classList.remove('picking'); goal.style.height = ''; pickReturn(); }
  const g = nextGoal();
  const gk = g.title + g.text;
  if ($('goal').dataset.k !== gk) {
    $('goal').dataset.k = gk;
    $('goal').innerHTML = `<div class="goal-label">Next goal</div><div class="goal-title">${esc(g.title)}</div><div class="goal-text">${esc(g.text)}</div>
      <div class="goal-foot"><div class="progress"><i></i></div>${g.cta ? `<button class="btn small" id="goal-btn">${g.cta}</button>` : ''}</div>`;
    if (g.cta) $('goal-btn').addEventListener('click', g.act);
  }
  $('goal').querySelector('.progress i').style.width = Math.min(100, Math.max(2, 100 * (g.p || 0))) + '%';
  updateBreakdown();
}
function updateBreakdown() {
  const f = incomeFactors();
  const fh = f.length ? f.map(([n, v]) => `<div class="kv"><span>${esc(n)}</span><b>×${v >= 100 ? fmt(v) : v.toFixed(2)}</b></div>`).join('') : '<p class="small muted">No multipliers yet. Cards, chips and gold add them.</p>';
  if ($('breakdown').innerHTML !== fh) $('breakdown').innerHTML = fh;
}

// Short vibration on phones
function buzz(ms) { if (settings.vibrate !== false && navigator.vibrate && !reducedMotion()) { try { navigator.vibrate(ms); } catch (e) { /* not allowed */ } } }

// ---------------------------------------------------------------------------
// Shop: crowns from optional ads, spent on convenience and looks
// ---------------------------------------------------------------------------
function applySkin() {
  const sk = SKINS.find((x) => x.id === state.skin) || SKINS[0];
  const cab = $('cabinet');
  cab.style.setProperty('--c1', sk.c1); cab.style.setProperty('--c2', sk.c2); cab.style.setProperty('--trim', sk.trim);
  renderStickers();
}
// Plays one rewarded ad. Resolves true when it was watched to the end, false when closed early,
// and null when no ad could be loaded (offline, no ad in stock). The app plays a real ad (js/ads.js);
// a browser shows a short placeholder instead.
async function playAd(what, place) {
  if (!Ads.real) return placeholderAd(what);
  if (Ads.busy) return false;
  flash('Loading ad…');
  const musicWasOn = !!music.timer;
  musicStop();
  const r = await Ads.show(place);
  if (musicWasOn) musicStart();
  if (r === 'rewarded') return true;
  if (r === 'cancelled') { flash(`Watch the whole ad to get ${what}`); return false; }
  return null;
}
async function placeholderAd(what) {
  let left = 5, iv = 0;
  const p = modal({ title: 'Sponsored', body: `<div class="ad-box"><div class="ad-art">📺</div><p>Ad placeholder. The phone app plays a short video here.</p><p class="big-num" id="ad-left">${left}</p></div>`, ok: 'Close', cancel: null, onOpen: (m) => {
    const ok = m.querySelector('.btn.primary'); ok.disabled = true;
    iv = setInterval(() => { left--; const el = $('ad-left'); if (el) el.textContent = left > 0 ? left : '✓'; if (left <= 0) { clearInterval(iv); ok.disabled = false; ok.textContent = 'Collect reward'; } }, 1000);
  } });
  await p;
  clearInterval(iv);
  if (left > 0) { flash(`Watch the whole ad to get ${what}`); return false; }
  return true;
}
async function watchAd() {
  if (!adReady()) return;
  const watched = await playAd('crowns', 'crowns');
  if (watched === null) { flash('No ad available right now. Try again in a minute.'); return; }
  if (!watched) return;
  const n = rewardAd();
  if (n) { sfx('jackpot'); confetti(80); buzz(60); bigWin('+' + n + ' CROWNS', `${adsLeft()} ads left today`, 0); save(); renderAll(); }
}
// Ad Boost: an optional ad for income ×2 for an hour, stacking up to 4 hours
async function watchBoostAd() {
  if (!boostReady()) return;
  const watched = await playAd('the boost', 'boost');
  if (watched === null) { flash('No ad available right now. Try again in a minute.'); return; }
  if (!watched || !addBoost()) return;
  sfx('jackpot'); buzz(40);
  bigWin(`INCOME ×${CONFIG.adBoost.mult}`, `Ad Boost for ${fmtTime(boostLeft())} · +${CONFIG.adThanks} crowns`, 0);
  save(); renderAll();
}
// Lock up: a proper end to a session. Shows what the machine earns while you are away and until when.
const clock = (t) => { const d = new Date(t); const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5); return `${days === 0 ? '' : days === 1 ? 'tomorrow ' : d.toLocaleDateString('en-US', { weekday: 'long' }) + ' '}${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`; };
async function lockUp() {
  const v = lockUpPreview(), ad = settings.adOffers !== false && boostReady();
  let boost = false;
  const ok = await modal({ title: 'Lock up', body: `<p>The machine keeps spinning by itself for ${v.secs / 3600} hours, until <b>${clock(v.until)}</b>.</p>
    <div class="big-num">+${fmt(v.earned)}</div><p class="muted">about this much is waiting by then${v.boostSecs > 0 ? `, with the Ad Boost for the first ${fmtTime(Math.ceil(v.boostSecs / 60) * 60)}` : ''}.</p>
    ${ad ? `<button class="btn ad-offer" id="lock-boost">📺 First hour${v.boostSecs > 0 ? ' more' : ''} at ×${CONFIG.adBoost.mult}</button>` : ''}
    ${Native.isApp ? `<label class="set"><input type="checkbox" id="lock-note" ${settings.notifyFull ? 'checked' : ''}> <span>Tell me when it stops</span></label>` : ''}`,
  ok: 'Lock up', cancel: 'Keep playing',
  onOpen: (m) => {
    const b = m.querySelector('#lock-boost'), n = m.querySelector('#lock-note');
    if (b) b.addEventListener('click', () => { boost = true; m.querySelector('[data-r="0"]').click(); });
    if (n) n.addEventListener('change', () => setNotifyFull(n));
  } });
  if (boost) { await watchBoostAd(); return lockUp(); }
  if (!ok) return;
  save();
  if (Native.isApp) Native.leave(); else flash(`Locked up. The machine runs until ${clock(v.until)}.`);
}
// The one notification of the game; Android asks the player for permission first
async function setNotifyFull(box) {
  settings.notifyFull = box.checked && await Native.askNotify();
  if (box.checked && !settings.notifyFull) { box.checked = false; flash('Notifications are off for this app in your phone settings'); }
  saveSettings();
}
// The Shop has three tabs: Boosts (used once), Upgrades (kept forever) and Cosmetics (looks only)
const SHOP_TABS = [['boosts', '⚡ Boosts'], ['upgrades', '🏅 Upgrades'], ['cosmetics', '🎨 Cosmetics']];
let shopTab = 'boosts';
// A look you can't pay yet: tapping it saves for it instead
const isSaving = (kind, id) => !!state.saving && state.saving.kind === kind && state.saving.id === id;
const saveBtn = (kind, id, cost) => `<button class="btn buy want" data-want="${kind}" data-id="${id}">${isSaving(kind, id) ? 'Saving' : `${fmt(cost)} <small>👑</small>`}</button>`;
function wantTile(kind, id, own, cost) { return !own && state.crowns < cost ? `data-want="${kind}" data-id="${id}"` : `data-${kind}="${id}"`; }
const crownBtn = (attr, id, cost, can, label) => `<button class="btn buy" ${attr}="${id}" ${can ? '' : 'disabled'}>${label || `${fmt(cost)} <small>👑</small>`}</button>`;
function shopBoostsHtml() {
  const bLeft = boostLeft(), bReady = boostReady();
  let html = `<h3>Free with an ad</h3><div class="shop"><div class="item"><div class="item-main"><div class="item-name">⚡ Ad Boost</div>
    <div class="item-desc">Income ×${CONFIG.adBoost.mult}, card meter ×${CONFIG.adBoost.meter} and +${Math.round((CONFIG.adBoost.chips - 1) * 100)}% chips on cash-outs for 1 hour per ad, stacks up to ${boostMax() / 3600} hours. It keeps running while the app is closed. ${bLeft > 0 ? `Running: ${fmtTime(Math.ceil(bLeft / 60) * 60)} left.` : ''} ${boostAdsLeft()} of ${CONFIG.adBoost.perDay} left today.</div></div>
    <button class="btn buy" id="boost-ad" ${bReady ? '' : 'disabled'}>${bReady ? '📺 Watch' : boostAdsLeft() ? 'Full' : 'Tomorrow'}</button></div>
    <div class="item"><div class="item-main"><div class="item-name">💰 Double offline earnings</div>
    <div class="item-desc">When you come back after ${Math.round(CONFIG.offlineAd.minSecs / 60)} minutes or more, the Welcome back screen offers an ad that doubles what the machine earned while you were away. ${Math.max(0, CONFIG.offlineAd.perDay - adUses().offline)} of ${CONFIG.offlineAd.perDay} left today.</div></div></div></div>`;
  html += '<h3>Crown boosts <small class="muted">used once</small></h3><div class="shop">' + CROWN_SHOP.map((it) => {
    const ok = !it.ok || it.ok();
    const desc = it.id === 'turbo' && crownFuse() ? `Income ×2 for ${30 + crownFuse()} minutes` : it.id.startsWith('warp') && lvl(state.crownUps, 'warp') ? `${it.desc} (+${25 * lvl(state.crownUps, 'warp')}% Warp Drive)` : it.desc;
    return `<div class="item ${ok ? '' : 'maxed'}"><div class="item-main"><div class="item-name">${it.icon} ${esc(it.name)}</div><div class="item-desc">${esc(desc)}${ok ? '' : ' <span class="muted">(not open yet)</span>'}</div></div>
      ${crownBtn('data-crown', it.id, it.cost, ok && state.crowns >= it.cost)}</div>`;
  }).join('') + '</div>';
  return html;
}
function shopUpgradesHtml() {
  return '<h3>Crown upgrades <small class="muted">kept forever, also through every reset</small></h3><div class="shop">' + CROWN_UPGRADES.map((it) => {
    const l = lvl(state.crownUps, it.id), maxed = l >= it.max, cost = it.cost(l);
    return `<div class="item ${maxed ? 'maxed' : ''}"><div class="item-main"><div class="item-name">${it.icon} ${esc(it.name)} <span class="lv">Lv ${l}/${it.max}</span></div><div class="item-desc">${esc(it.desc)} per level</div></div>
      ${crownBtn('data-cup', it.id, cost, !maxed && state.crowns >= cost, maxed ? 'MAX' : '')}</div>`;
  }).join('') + '</div>';
}
const setStrip = (set, n = 7) => `<span class="set-strip">${[0, 1, 2, 3, 4, 5, 6, 7, 8].slice(0, n).map((i) => symSvg(i, set)).join('')}</span>`;
// Stickers and card backs for crowns (Dec 18), kept through every reset
const lookHow = (x) => x.cost ? `Crown shop · ${x.cost} crowns` : x.how;
function lookShopHtml() {
  const co = state.coll, ownedN = LOOK_SHOP.filter((l) => (l.kind === 'back' ? co.backs : co.stickers).includes(l.it.id)).length;
  return `<h3>Stickers and card backs <small class="muted">yours for good · swap them in More › Collection · ${ownedN}/${LOOK_SHOP.length} owned</small></h3><div class="look-shop">` + LOOK_SHOP.map(({ kind, it }) => {
    const own = (kind === 'back' ? co.backs : co.stickers).includes(it.id);
    return `<div class="look-tile ${own ? 'owned' : ''}">${kind === 'back' ? backHtml(it.id) : stickerHtml(it)}<b>${esc(it.name)}</b><small class="muted">${kind === 'back' ? 'Card back' : 'Sticker'}</small>
      ${own ? '<span class="check">✓ Owned</span>' : state.crowns < it.cost ? saveBtn(kind, it.id, it.cost) : crownBtn(`data-look="${kind}" data-id`, it.id, it.cost, true)}</div>`;
  }).join('') + '</div>';
}
function shopCosmeticsHtml() {
  let html = '<p class="small muted">Tap a look you can\'t pay yet to save for it.</p><h3>Theme packs <small class="muted">a cabinet and matching reels, cheaper together</small></h3><div class="packs">' + THEME_PACKS.map((pk) => {
    const sk = SKINS.find((x) => x.id === pk.skin), owned = packOwned(pk.id), cost = packCost(pk.id), full = sk.cost + SYMBOL_SETS.find((x) => x.id === pk.set).cost;
    const on = state.skin === pk.skin && state.symSet === pk.set;
    return `<div class="pack ${on ? 'on' : ''}" style="--c1:${sk.c1};--c2:${sk.c2};--trim:${sk.trim}"><div class="pack-art"><span class="skin-swatch"></span>${setStrip(pk.set, 4)}</div>
      <div class="item-main"><div class="item-name">${esc(pk.name)}</div><div class="item-desc">${esc(pk.desc)}.${owned ? '' : ` <s class="muted">${full}</s>`}</div></div>
      ${owned ? `<button class="btn buy" data-pack="${pk.id}" ${on ? 'disabled' : ''}>${on ? 'In use' : 'Use both'}</button>` : state.crowns < cost ? saveBtn('pack', pk.id, cost) : crownBtn('data-pack', pk.id, cost, true)}</div>`;
  }).join('') + '</div>';
  html += '<h3>Reel symbols <small class="muted">new art, same rules</small></h3><div class="symsets">' + SYMBOL_SETS.map((set) => {
    const own = state.symSets.includes(set.id), on = state.symSet === set.id;
    return `<button class="symset ${on ? 'on' : ''} ${!own && state.crowns < set.cost ? 'want' : ''}" ${wantTile('symset', set.id, own, set.cost)}>${setStrip(set.id, 9)}
      <b>${esc(set.name)}</b><span class="small muted">${esc(set.desc)}</span><small>${on ? 'In use' : own ? 'Use' : isSaving('symset', set.id) ? 'Saving' : `${set.cost} 👑`}</small></button>`;
  }).join('') + '</div>';
  html += '<h3>Machine colours</h3><div class="skins">' + SKINS.map((sk) => {
    const own = state.skins.includes(sk.id), on = state.skin === sk.id;
    return `<button class="skin ${on ? 'on' : ''} ${!own && !sk.earned && state.crowns < sk.cost ? 'want' : ''}" ${sk.earned ? `data-skin="${sk.id}"` : wantTile('skin', sk.id, own, sk.cost)} ${!own && sk.earned ? 'disabled' : ''} style="--c1:${sk.c1};--c2:${sk.c2};--trim:${sk.trim}">
      <span class="skin-swatch"></span><b>${esc(sk.name)}</b><small>${on ? 'In use' : own ? 'Use' : sk.earned ? esc(sk.how || 'Earned') : isSaving('skin', sk.id) ? 'Saving' : `${sk.cost} 👑`}</small></button>`;
  }).join('') + '</div>';
  return html + lookShopHtml();
}
// New looks: repaint the cabinet and redraw the reels with the new symbols
function applyLooks() { applySkin(); buildMachine(); }
async function confirmCosmetic(name, cost) {
  return modal({ title: `Buy ${esc(name)}?`, body: `<p>Costs ${cost} crowns. Looks only: it doesn't change the game.</p>`, ok: 'Buy', cancel: 'Cancel' });
}
function savingHtml() {
  const it = savingItem();
  if (!it) return '';
  const have = Math.min(state.crowns, it.cost);
  return `<div class="saving"><div class="kv"><span>${state.crowns >= it.cost ? 'Yours to buy' : 'Saving for'}: <b>${esc(it.name)}</b></span><b>${fmt(have)} of ${fmt(it.cost)}</b></div><div class="progress"><i style="width:${(100 * have) / it.cost}%"></i></div></div>`;
}
function renderShop() {
  const ready = adReady(), left = adsLeft(), wait = adWait();
  let html = `<div class="hero-card crown"><div><h2>👑 Crowns</h2><p>Crowns are the premium currency. You only get them for free: watch an optional ad for a random amount (5 to 40) or claim day 7 of the daily bonus.</p>
    <p class="small muted">${left} of ${CONFIG.adsPerDay} ads left today. Every other ad in the game also gives ${CONFIG.adThanks} crowns.</p>${savingHtml()}</div>
    <div class="hero-side"><div class="big-num">${fmt(state.crowns)}</div><div class="small muted">crowns</div>
    <button id="watch-ad" class="btn primary big" ${ready ? '' : 'disabled'}>${ready ? '📺 Watch ad' : left ? `Next ad in ${fmtTime(wait)}` : 'Back tomorrow'}</button></div></div>`;
  html += '<div class="shop-tabs" role="tablist">' + SHOP_TABS.map(([id, label]) => `<button class="sub ${id === shopTab ? 'active' : ''}" role="tab" aria-selected="${id === shopTab}" data-shoptab="${id}">${label}</button>`).join('') + '</div>';
  html += shopTab === 'upgrades' ? shopUpgradesHtml() : shopTab === 'cosmetics' ? shopCosmeticsHtml() : shopBoostsHtml();
  const p = $('panel-shop');
  p.innerHTML = ink(html);
  $('watch-ad').addEventListener('click', watchAd);
  p.querySelectorAll('[data-shoptab]').forEach((b) => b.addEventListener('click', () => { shopTab = b.dataset.shoptab; renderShop(); }));
  const boost = $('boost-ad'); if (boost) boost.addEventListener('click', watchBoostAd);
  p.querySelectorAll('[data-crown]').forEach((b) => b.addEventListener('click', async () => {
    const it = CROWN_SHOP.find((x) => x.id === b.dataset.crown);
    if (!(await modal({ title: `${it.icon} ${esc(it.name)}?`, body: `<p>${esc(it.desc)}. Costs ${it.cost} crowns.</p>`, ok: 'Use', cancel: 'Cancel' }))) return;
    const r = useCrownItem(it.id);
    if (r) { sfx('cash'); flash(`${it.icon} ${r}`); save(); renderAll(); }
  }));
  p.querySelectorAll('[data-cup]').forEach((b) => b.addEventListener('click', () => { if (buyCrownUpgrade(b.dataset.cup)) { sfx('gild'); save(); renderAll(); } }));
  p.querySelectorAll('[data-skin]').forEach((b) => b.addEventListener('click', async () => {
    const sk = SKINS.find((x) => x.id === b.dataset.skin);
    if (!state.skins.includes(sk.id) && !(await confirmCosmetic(sk.name, sk.cost))) return;
    if (buySkin(sk.id)) { sfx('gild'); applySkin(); save(); renderShop(); }
  }));
  p.querySelectorAll('[data-want]').forEach((b) => b.addEventListener('click', () => {
    const w = { kind: b.dataset.want, id: b.dataset.id };
    state.saving = isSaving(w.kind, w.id) ? null : w;
    const it = savingItem();
    sfx('buy'); flash(it ? `Saving for ${it.name}: ${fmt(state.crowns)} of ${fmt(it.cost)} crowns` : 'No longer saving for this'); save(); renderShop();
  }));
  p.querySelectorAll('[data-symset]').forEach((b) => b.addEventListener('click', async () => {
    const set = SYMBOL_SETS.find((x) => x.id === b.dataset.symset);
    if (!state.symSets.includes(set.id) && !(await confirmCosmetic(set.name + ' reels', set.cost))) return;
    if (buySymbolSet(set.id)) { sfx('gild'); applyLooks(); save(); renderShop(); }
  }));
  p.querySelectorAll('[data-pack]').forEach((b) => b.addEventListener('click', async () => {
    const pk = THEME_PACKS.find((x) => x.id === b.dataset.pack);
    if (packOwned(pk.id)) { state.skin = pk.skin; state.symSet = pk.set; }
    else { if (!(await confirmCosmetic(pk.name, packCost(pk.id)))) return; if (!buyPack(pk.id)) return; sfx('gild'); confetti(40); }
    applyLooks(); save(); renderShop();
  }));
  p.querySelectorAll('[data-look]').forEach((b) => b.addEventListener('click', async () => {
    const kind = b.dataset.look, it = (kind === 'back' ? CARD_BACKS : STICKERS).find((x) => x.id === b.dataset.id);
    if (!(await confirmCosmetic(it.name + (kind === 'back' ? ' card back' : ' sticker'), it.cost))) return;
    if (!buyLook(kind, it.id)) { sfx('error'); return; }
    sfx('gild'); flash(`${it.name} is yours: ${kind === 'back' ? 'it is on your deck now' : 'it is on the machine now'}`);
    renderStickers(); save(); renderAll();
  }));
}

// ---------------------------------------------------------------------------
// Card offer
// ---------------------------------------------------------------------------
// Casino cards carry their own print (js/cardart.js). The colour behind it says what the card does:
// green works when drawn, yellow works while you hold it, red is a mixed card (a good and a bad side).
const specKind = (sp) => (sp.risky ? 'mixed' : /^On draw/.test(sp.desc) ? 'draw' : 'hold');
const specCard = (sp, cls = '', attrs = '', name = false) => `<div class="pcard spec k-${specKind(sp)} ${cls}" ${attrs}><div class="pc-art">${cardArtSvg(sp.id)}</div>${name ? `<div class="pc-name">${esc(sp.name)}</div>` : ''}</div>`;
const specThumb = (sp) => `<span class="spec-thumb k-${specKind(sp)}">${cardArtSvg(sp.id)}</span>`;
function cardHtml(c, extra = '', attrs = '') {
  if (isJinx(c)) return `<div class="pcard jinx ${extra}" ${attrs}><div class="pc-art">${cardArtSvg('jinx')}</div><div class="pc-name">Jinx</div></div>`;
  if (isSpec(c)) return specCard(specOf(c), `${isFoil(c) ? 'foil' : ''} ${extra}`, attrs, true);
  const s = SUITS[cardSuit(c)];
  return `<div class="pcard ${s.red ? 'red' : ''} st${cardSuit(c)} ${extra}" ${attrs} role="img" aria-label="${RANKS[c % 13]} of ${s.name}"><div class="pc-corner">${RANKS[c % 13]}<br>${s.icon}</div><div class="pc-mid">${s.icon}</div><div class="pc-corner br">${RANKS[c % 13]}<br>${s.icon}</div></div>`;
}
function cardEffect(c) {
  if (isJinx(c)) return 'income ×0.8 until the deck comes around';
  if (isSpec(c)) return specOf(c).desc;
  const r = cardRank(c);
  return [`income +${4 * r}%`, `+${(0.1 * r).toFixed(1)} luck`, `spins ${r}% faster`, `card meter +${3 * r}%`][cardSuit(c)];
}
// Card choice (Pascal, Dec 18: the pop-up over the machine was in the way). No pop-up any more: the choice sits in
// the goal card under the slots and at the top of Cards, and the machine keeps playing while it waits.
const PICK_SECS = 30; // the croupier picks for you after this long
const AD_HOLD = 600000; // and waits at most this long for an ad
function pickHtml() {
  if (!state.offer) return '';
  const adOk = settings.adOffers !== false && cardAdReady();
  const head = `<div class="pick-head"><span class="goal-label">Pick a card</span>${state.pendingDraws ? `<small class="muted">${state.pendingDraws} more to draw</small>` : ''}${adOk ? `<button class="link-btn pick-ad" data-pickad="1" title="${CONFIG.cardAd.perDay - (adUses().card || 0)} left today">📺 +1 extra card</button>` : ''}</div>`;
  const row = `<div class="pick-row" style="grid-template-columns:repeat(${state.offer.length},1fr)">` + state.offer.map((c) => `<button class="pick-card" data-card="${c}" title="${esc(cardLabel(c) + ': ' + cardEffect(c))}">${cardHtml(c, 'xs')}<small>${esc(cardEffect(c))}</small></button>`).join('') + '</div>';
  return ink(head + row + `<div class="pick-foot"><div class="progress thin pick-timer"><i></i></div><small class="muted pick-left"></small></div>`);
}
const pickKey = () => (state.offer ? state.offer.join(',') + '|' + state.pendingDraws + '|' + (settings.adOffers !== false && cardAdReady()) : '');
function wirePick(root) {
  root.querySelectorAll('[data-card]').forEach((b) => b.addEventListener('click', () => { if (!state.offer) return; sfx('card'); chooseCard(+b.dataset.card); save(); }));
  root.querySelectorAll('[data-pickad]').forEach((b) => b.addEventListener('click', async () => {
    state.offerAt = Date.now() + AD_HOLD; // no auto-pick while the ad plays
    const watched = await playAd('the extra card', 'card');
    state.offerAt = Date.now();
    if (watched === null) { flash('No ad available right now. Try again in a minute.'); return; }
    if (watched && adExtraDraw(true)) { sfx('card'); flash('🃏 One extra card on its way after this pick'); save(); renderOffer(); }
  }));
  pickTimer();
}
// The croupier's countdown bar in every open choice
function pickTimer() {
  const mp = $('meter-pick');
  mp.classList.toggle('hidden', !state.offer);
  $('meter').classList.toggle('picking', !!state.offer);
  if (!state.offer) return;
  const left = Math.max(0, PICK_SECS - (Date.now() - (state.offerAt || 0)) / 1000);
  const mpt = left > PICK_SECS ? 'Pick a card' : `Pick a card · ${Math.ceil(left)}s`;
  if (mp.textContent !== mpt) mp.textContent = mpt;
  document.querySelectorAll('.pick-timer i').forEach((i) => { i.style.width = Math.min(100, (100 * left) / PICK_SECS) + '%'; });
  document.querySelectorAll('.pick-left').forEach((e) => { e.textContent = left > PICK_SECS ? 'ad playing' : `croupier picks in ${Math.ceil(left)}s`; });
}
// The meter turns into this button while a card waits: on a phone the choice itself sits below the slots, out of view.
// After the pick the screen goes back to where it was, unless the player scrolled on.
let pickBack0 = null;
function goPick() {
  sfx('buy');
  if (tab === 'cards') { cardsView = 'hand'; renderCards(); window.scrollTo(0, 0); return; }
  const g = $('goal').getBoundingClientRect(), from = window.scrollY;
  if (g.top >= $('meter').getBoundingClientRect().bottom && g.bottom <= pageBottom()) return pulse($('goal'));
  const to = Math.max(0, from + g.bottom - pageBottom() + 12);
  pickBack0 = { from, to };
  window.scrollTo({ top: to, behavior: reducedMotion() ? 'auto' : 'smooth' });
}
// The lowest visible pixel: phones have the tab bar there
const pageBottom = () => (getComputedStyle($('tabs')).position === 'fixed' ? $('tabs').getBoundingClientRect().top : window.innerHeight);
function pickReturn() {
  const p = pickBack0; pickBack0 = null;
  if (p && tab === 'machine' && Math.abs(window.scrollY - p.to) < 120) window.scrollTo({ top: p.from, behavior: reducedMotion() ? 'auto' : 'smooth' });
}
function renderOffer() {
  if (tab === 'cards') renderCards();
  if (tab === 'machine') { $('goal').dataset.k = ''; updateMachine(); }
}

// Batch card notifications into one message
let cardBatch = [], cardBatchNew = 0, cardBatchHand = null, cardBatchTimer = null;
function noteCard(label, isNew, hand) {
  if (!cardBatch.length) sfx('card');
  cardBatch.push(label);
  if (isNew) cardBatchNew++;
  if (hand) cardBatchHand = hand;
  clearTimeout(cardBatchTimer);
  cardBatchTimer = setTimeout(() => {
    const n = cardBatch.length;
    let msg = n === 1 ? `🃏 ${cardBatch[0]}` : `🃏 ${n} cards: ${cardBatch.slice(0, 4).join(' ')}${n > 4 ? ' …' : ''}`;
    if (cardBatchHand) msg += ` · your hand is now ${cardBatchHand.name} ×${cardBatchHand.mult}`;
    else if (cardBatchNew) msg += ` · ${cardBatchNew} new in your album`;
    cardBatch = []; cardBatchNew = 0; cardBatchHand = null;
    flash(msg);
  }, 1100);
}

// Game event handlers
hooks.gild = () => {};
hooks.autospin = () => { sfx('gild'); flash('🎰 Autospin is on: the machine now spins by itself'); buzz(30); };
hooks.milestone = (r, c) => { const w = document.querySelector(`.reel[data-r="${r}"][data-c="${c}"]`); if (w && tab === 'machine') { const wrap = w.closest('.reel-wrap'); lastMs[r + ',' + c] = milestonesAt(state.rows[r].reels[c]); milestonePop(wrap); } };
hooks.card = (e) => {
  if (e.jinx) flash('☠️ Jinx card: income ×0.8 until the deck comes around. You can burn it in Cards.');
  else if (e.special) { sfx(e.variant ? 'big' : 'card'); flash(`${e.variant === 'foil' ? 'Foil! ' : e.variant === 'misprint' ? 'Misprint! A collector\'s card: ' : ''}${specById(e.id).name}: ${e.text}`, specThumb(specById(e.id))); if (e.variant) { state.tabsNew = state.tabsNew || {}; if (tabSeen('collection')) state.tabsNew.collection = true; } }
  else noteCard(e.label, e.isNew, e.hand);
  if (tab === 'cards') renderCards();
};
hooks.round = (e) => {
  toast(`Deck complete (round ${state.rounds})! Suit bonuses stack and income gets +${CONFIG.roundBonus * 100}%.${e.key ? ' Vault Key: +1 gold.' : ''}${jinxInDeck() ? ` ${jinxInDeck()} jinx cards are now in the deck.` : ''}`, '🃏');
};
hooks.offer = () => renderOffer();
hooks.won = () => setTimeout(showWon, 600);
hooks.symbolUnlock = (list) => { sfx('gild'); for (const i of list) toast(`New symbol: ${symName(i)} now lands on your reels`, symSvg(i)); };
hooks.cardUnlock = (list) => { sfx('gild'); for (const sp of list) toast(`New casino card: ${sp.name}. ${sp.risky ? 'A mixed card: add' : 'Add'} it to your deck in Cards > Deck if it fits your plan.`, specThumb(sp), () => { switchTab('cards'); cardsView = 'deck'; renderCards(); }); state.tabsNew = state.tabsNew || {}; state.tabsNew.cards = true; };
// Achievements and trophies come in bursts: they wait here and leave as one line, at most every 40 seconds
let achWait = [], achNote = null, achNoteAt = 0;
hooks.achievement = (list) => { if (!achWait.length) sfx('gild'); achWait = achWait.concat(list); noteAch(); };
function noteAch() {
  if (achNote) return;
  achNote = setTimeout(() => { achNote = null; achNoteAt = Date.now(); if (!tabSeen('achievements')) { noteAch(); return; } const l = achWait; achWait = []; if (l.length) achLine(l); }, Math.max(3000, achNoteAt + 40000 - Date.now()));
}
function achLine(list) {
  if (list.length > 1) {
    const sum = {};
    for (const a of list) for (const k of Object.keys(a.reward || {})) if (typeof a.reward[k] === 'number') sum[k] = (sum[k] || 0) + a.reward[k];
    const paid = achRewardText(sum);
    toast(`${list.length} achievements earned${paid ? `: ${paid}` : ''}!`, '🏅', 'achievements');
    return;
  }
  const a = list[0];
  if (a.trophy) toast(a.trophy, '🏅', 'rewards');
  else toast(`Achievement: ${a.name} · ${[achPerkText(a), a.reward ? achRewardText(a.reward) : ''].filter(Boolean).join(', ')}`, '🏅', 'achievements');
}
hooks.trophy = (a, n, have) => { hooks.achievement([{ trophy: `${a.name} ${ROMAN[n - 1]}: ${fmt(a.tiers[n - 1])} ${a.what}. Permanent ${TROPHY_BOOSTS[a.boost](+(a.per * (n - have)).toFixed(2))}.` }]); };
hooks.challengeRecord = ({ t, min, old }) => { sfx('big'); toast(`New record in ${t.name}: ${fmtTime(min * 60)} (was ${fmtTime(old * 60)})`, '🏆', 'challenges'); };
hooks.dailyChallenge = (dc) => { sfx('big'); confetti(80); toast(`Daily Challenge won! ${dc.t.name} bonus is now ×${chBonus(dc.t.id).toFixed(2)} for good.`, '🏆', 'challenges'); };
hooks.challengeDone = (t) => { sfx('big'); confetti(100); toast(`Challenge ${t.name} beaten! Reward: ${t.reward}.`, '🏆', 'challenges'); if (t.id === 'closed') buildWheel(); };
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

// ---------------------------------------------------------------------------
// Panels
// ---------------------------------------------------------------------------
// mode: levels per tap (1, 10 or 'max'); only the chip shop offers the choice
function shopHtml(items, shopKey, currency, unit, mode = 1) {
  return '<div class="shop">' + items.map((it) => {
    const l = lvl(state[shopKey], it.id), maxed = it.max && l >= it.max, { k, cost } = maxed ? { k: 0, cost: 0 } : shopLot(shopKey, it, currency, mode);
    const blocked = it.canBuy && !it.canBuy();
    if (it.needSym && !symOpen(it.needSym === 'wild' ? WILD : SCATTER)) {
      const i = it.needSym === 'wild' ? WILD : SCATTER, n = symNeed(i) - state.stats.cashouts;
      return `<div class="item locked"><div class="item-main"><div class="item-name">${esc(it.name)}</div><div class="item-desc">${esc(it.desc)}</div><div class="item-desc">🔒 The ${symName(i)} symbol joins your reels in ${n} more cash-out${n === 1 ? '' : 's'}</div></div><button class="btn buy" disabled>Locked</button></div>`;
    }
    if (it.perk && !hasPerk(it.perk)) {
      const ch = CHALLENGES.find((t) => t.id === it.perk);
      return `<div class="item locked"><div class="item-main"><div class="item-name">${esc(it.name)}</div><div class="item-desc">${esc(it.desc)}</div><div class="item-desc">🔒 Beat the hard challenge ${esc(ch.name)}</div></div><button class="btn buy" disabled>Locked</button></div>`;
    }
    return `<div class="item ${maxed ? 'maxed' : ''}"><div class="item-main"><div class="item-name">${esc(it.name)} <span class="lv">Lv ${l}${it.max ? '/' + it.max : ''}</span></div><div class="item-desc">${esc(it.desc)}${it.id === 'bankroll' ? ` <span class="muted">(now ${fmt(CONFIG.bankroll(l))}, next ${fmt(CONFIG.bankroll(l + 1))})</span>` : ''}</div></div>
      <button class="btn buy" data-shop="${shopKey}" data-id="${it.id}" data-cur="${currency}" ${maxed || blocked || state[currency] < cost ? 'disabled' : ''}>${maxed ? 'MAX' : `${k > 1 ? `<span class="lvl-k">+${k}</span> ` : ''}${fmt(cost)} <small>${unit}</small>`}</button></div>`;
  }).join('') + '</div>';
}
function wireShop(root, items, mode = 1) {
  root.querySelectorAll('button[data-shop]').forEach((b) => b.addEventListener('click', () => {
    if (buyShopLot(b.dataset.shop, items, b.dataset.cur, b.dataset.id, mode)) { sfx('buy'); save(); renderAll(); } else sfx('error');
  }));
}

// Cards has three views (Pascal, Dec 23: one long page was confusing): the hand you hold, the deck you build, the album.
let cardsView = 'hand', deckSeen = false; // deckSeen: the Deck view was open since you came to Cards
let deckList = 'in';      // Deck view: 'in' (casino cards in the deck), 'add' (not in it), 'num' (number cards), 'lock'
let deckShown = null;     // ids the open list started with: a card you just added or removed stays under your finger
let handsOpen = false;    // the poker hand table stays open across the once-a-second refresh
function openDeckList(id) { deckList = id; deckShown = null; }

function renderCards() {
  syncDeck();
  const fresh = state.cardsNew.length;
  if (cardsView === 'deck') deckSeen = true;
  const views = [['hand', `Hand${state.offer && cardsView !== 'hand' ? ' <span class="tag new-card">pick</span>' : ''}`], ['deck', `Deck${fresh ? ` <span class="tag new-card">${fresh} new</span>` : ''}`], ['album', `Album${state.frames > 0 ? ` <span class="tag new-card">🖼️ ${state.frames}</span>` : ''}`]];
  let html = '<div class="shop-tabs cards-tabs" role="tablist">' + views.map(([id, label]) => `<button class="sub ${id === cardsView ? 'active' : ''}" role="tab" aria-selected="${id === cardsView}" data-cardsview="${id}">${label}</button>`).join('') + '</div>';
  // the card choice comes and goes by itself, so it only shows on Hand: a deck you are editing must not jump
  if (state.offer && cardsView === 'hand') html += `<div class="card pick-box">${pickHtml()}</div>`;
  html += cardsView === 'deck' ? deckViewHtml() : cardsView === 'album' ? albumViewHtml() : handViewHtml();
  const p = $('panel-cards');
  p.innerHTML = ink(html);
  p.querySelectorAll('[data-cardsview]').forEach((b) => b.addEventListener('click', () => {
    cardsView = b.dataset.cardsview;
    if (cardsView === 'deck') openDeckList(state.cardsNew.length || !nextDeck().deck.length ? 'add' : 'in');
    renderCards();
  }));
  if (cardsView === 'deck') wireDeckView(p); else if (cardsView === 'album') wireAlbumView(p); else wireHandView(p);
  wirePick(p);
}

function handViewHtml() {
  const hand = bestHand(normalHand());
  let html = `<div class="panel-head"><div><h2>${esc(hand.name)} <span class="accent">×${hand.mult} income</span></h2>
    <p class="muted">Round ${state.rounds + 1} · ${deckLeft().length} cards left in the deck${jinxLeft() ? ` (${jinxLeft()} jinx)` : ''}${state.rounds ? ` · round bonus ×${(1 + CONFIG.roundBonus * state.rounds).toFixed(2)}` : ''}</p></div>
    ${jinxInHand() ? `<button class="btn" id="burn" ${state.tokens < burnCost() ? 'disabled' : ''}>☠️ Burn a jinx card · ${fmt(burnCost())} tokens</button>` : ''}</div>`;
  html += '<div class="suits suits-row">' + SUITS.map((s, i) => `<div class="suit ${s.red ? 'red' : ''} st${i}"><div class="suit-icon">${s.icon}</div><div><b>${s.name} <span class="suit-val">${suitSum(i)}</span></b><div class="small muted">${s.desc}</div></div></div>`).join('') + '</div>';
  html += '<div class="families">' + FAMILIES.map((f) => { const n = familyCount(f), need = familyNeed(), on = n >= need; return `<div class="family fam-${f.id} ${on ? 'on' : ''}"><b>${f.name} ${Math.min(n, need)}/${need}</b><small>${f.desc}</small></div>`; }).join('') + '</div>';
  // casino cards first: they are the ones with their own effect
  const cards = state.hand.filter(isSpec).concat(state.hand.filter((c) => !isSpec(c)));
  html += `<h3>In your hand <small class="muted">${state.hand.length ? 'tap for details' : ''}</small></h3>
    <div class="hand">${deckPileHtml()}${cards.length ? cards.map((c) => cardHtml(c, 'sm clickable', `data-look="${c}"`)).join('') : '<p class="muted">No cards yet. Gild reels to fill the card meter; a full meter draws a card.</p>'}</div>`;
  html += `<details class="fold" id="hands-fold" ${handsOpen ? 'open' : ''}><summary>Poker hands and how cards work</summary>
    <div class="hands">${HANDS.slice().reverse().map((h) => `<div class="kv ${h.id === hand.id ? 'on' : ''}"><span>${h.name}</span><b>×${h.mult}</b></div>`).join('')}</div>
    <p class="small muted">Gilding fills the card meter; a full meter draws a card. Three different casino cards of one family switch that family's bonus on. When the whole deck is drawn, the cards go back, their suit bonuses stack and income gets +25%. From round 3, jinx cards join the deck.${choiceCount() > 1 ? ` You pick from ${choiceCount()} cards.` : ''}</p></details>`;
  return html;
}
function wireHandView(p) {
  if ($('burn')) $('burn').addEventListener('click', () => { if (burnJinx()) { sfx('buy'); flash('☠️ Jinx burned: it stays out until the deck comes around'); save(); renderCards(); } });
  p.querySelectorAll('[data-look]').forEach((el) => el.addEventListener('click', () => { const c = +el.dataset.look; flash(`${isJinx(c) ? 'Jinx' : isSpec(c) ? specOf(c).name : cardLabel(c)}: ${cardEffect(c)}`, isSpec(c) ? specThumb(specOf(c)) : ''); }));
  $('hands-fold').addEventListener('toggle', (e) => { handsOpen = e.target.open; });
}

// The 52 number cards, one block per suit; big enough to tap on a phone. cell(c) gives [classes, attributes].
function numberGridHtml(cell) {
  return '<div class="num-grid">' + SUITS.map((s, si) => '<div class="num-suit">' + RANKS.map((r, k) => { const c = si * 13 + k, [cls, attrs] = cell(c); return cardHtml(c, 'xs ' + cls, attrs); }).join('') + '</div>').join('') + '</div>';
}
function albumViewHtml() {
  const held = new Set(state.hand), album = new Set(state.album);
  return `<div class="panel-head"><div><h2>Album <span class="accent">${state.album.length}/52</span></h2>
    <p class="muted">Every number card you draw for the first time is kept here for good: +${(CONFIG.albumBonus * (1 + lvl(state.vault, 'album')) * 100).toFixed(1)}% income each.</p></div></div>
    ${state.frames > 0 ? `<div class="callout">🖼️ You have ${state.frames} frame${state.frames > 1 ? 's' : ''}. Tap a card to frame it: its suit bonus then applies forever.</div>` : ''}`
    + numberGridHtml((c) => {
      const fr = state.framed[c] || 0, canFrame = state.frames > 0 && album.has(c);
      return [`${held.has(c) ? 'held' : album.has(c) ? 'owned' : 'missing'} ${fr ? 'framed' : ''} ${canFrame ? 'clickable' : ''}`, `${canFrame ? `data-frame="${c}"` : ''} title="${esc(cardLabel(c) + (fr ? ` · framed ×${fr}` : ''))}"`];
    }) + '<p class="small muted">Red edge: in your hand now. Yellow edge: framed. Faded: not found yet.</p>';
}
function wireAlbumView(p) {
  p.querySelectorAll('[data-frame]').forEach((el) => el.addEventListener('click', () => { const c = +el.dataset.frame; if (frameCard(c)) { sfx('gild'); flash(`🖼️ ${cardLabel(c)} framed: permanent bonus`); save(); renderCards(); } }));
}

// Deck view: one summary with the count, then one list at a time. All edits go to the planned deck (nextDeck()).
function deckViewHtml() {
  const nd = nextDeck(), planned = planPending(), n = deckCount(nd), min = deckMin(), extra = n - min;
  const owned = SPECIALS.filter(specUnlocked), locked = knownCards().filter((sp) => !specUnlocked(sp));
  const lists = [['in', 'In deck', specsInDeckNow(nd.deck).length], ['add', 'Add', owned.filter((sp) => !inDeck(sp.id, nd)).length], ['num', 'Numbers', numbersInDeck(nd)], ['lock', 'Locked', locked.length]];
  let html = `<div class="deck-sum"><div class="deck-sum-n"><b>${n}</b><small>cards</small></div>
    <div class="deck-sum-t"><p>${extra ? `<b>${extra} above the minimum of ${min}.</b> Drawing a card costs ${fmt((Math.pow(1 + CONFIG.deckWeight, extra) - 1) * 100)}% more.` : `<b>Exactly the minimum.</b> Add a casino card to make room to take a number card out.`}</p>
    <p class="small ${planned ? 'accent' : 'muted'}">${planned ? 'Changed. The new deck starts with your next run.' : 'Changes start with your next run.'}</p></div>
    <div class="deck-sum-b"><button class="btn small" id="deck-trim" ${extra && numbersInDeck(nd) ? '' : 'disabled'}>Trim weak numbers</button><button class="btn small" id="plan-undo" ${planned ? '' : 'disabled'}>Undo changes</button></div></div>
    <div class="deck-slots">${state.decks.map((s, i) => `<button class="slot ${s ? (slotInUse(i) ? 'on' : '') : 'empty'}" data-slot="${i}"><b>${s ? esc(s.name) : `Slot ${i + 1}`}</b><small>${s ? (slotInUse(i) ? 'in use' : `${52 - s.cut.length + s.deck.length} cards`) : 'save deck'}</small></button>`).join('')}</div>
    <div class="deck-lists" role="tablist">${lists.map(([id, label, k]) => `<button class="chip-btn ${id === deckList ? 'on' : ''}" role="tab" aria-selected="${id === deckList}" data-decklist="${id}">${label} <b>${k}</b></button>`).join('')}</div>`;
  if (deckList === 'num') {
    const cut = new Set(nd.cut);
    return html + `<div class="list-note"><p class="small muted">Tap a card to take it out or put it back. Faded cards are out.</p><button class="btn small" id="cut-none" ${nd.cut.length ? '' : 'disabled'}>Put all back</button></div>`
      + numberGridHtml((c) => [`clickable ${cut.has(c) ? 'cut' : ''}`, `data-snip="${c}" title="${esc(cardLabel(c))}"`]);
  }
  if (deckList === 'lock') return html + `<div class="deck-rows">${locked.map((sp) => deckRowHtml(sp, nd)).join('') || '<p class="muted">You have every casino card.</p>'}</div>`;
  const isNew = (sp) => state.cardsNew.indexOf(sp.id) >= 0;
  if (!deckShown) {
    const list = owned.filter((sp) => inDeck(sp.id, nd) === (deckList === 'in'));
    deckShown = list.filter(isNew).concat(list.filter((sp) => !isNew(sp))).map((sp) => sp.id);
  }
  // a card unlocked while this list is open joins at the end, so nothing moves
  if (deckList === 'add') for (const sp of owned) if (isNew(sp) && deckShown.indexOf(sp.id) < 0) deckShown.push(sp.id);
  const empty = deckList === 'in' ? 'No casino cards in your deck yet. Pick some under Add.' : owned.length ? 'Every casino card you have is in your deck.' : 'No casino cards yet. Cash out to unlock the first one.';
  return html + `<div class="deck-rows">${deckShown.map((id) => deckRowHtml(specById(id), nd)).join('') || `<p class="muted">${empty}</p>`}</div>`;
}
// One of the three saved decks: use it, or put the deck you see now in it
async function deckSlot(i) {
  const s = state.decks[i], used = slotInUse(i);
  let store = false, name = s ? s.name : '';
  const ok = await modal({ title: s ? esc(s.name) : `Save this deck in slot ${i + 1}`,
    body: `${s && !used ? `<p>${52 - s.cut.length + s.deck.length} cards. It starts with your next run.</p>` : ''}<label class="set">Name <input type="text" id="slot-name" maxlength="14" value="${esc(name)}" placeholder="Deck ${i + 1}"></label>${s && !used ? '<button class="btn" id="slot-store">Save the current deck here instead</button>' : ''}`,
    ok: s && !used ? 'Use this deck' : 'Save', cancel: 'Cancel',
    onOpen: (m) => {
      const inp = m.querySelector('#slot-name'), st = m.querySelector('#slot-store');
      inp.addEventListener('input', () => { name = inp.value; });
      if (st) st.addEventListener('click', () => { store = true; m.querySelector('[data-r="1"]').click(); });
    } });
  if (!ok) return;
  if (s && !used && !store) {
    s.name = name.trim().slice(0, 14) || s.name;
    loadDeckSlot(i); deckShown = null; flash(`${s.name} starts with your next run`);
  } else { saveDeckSlot(i, name); flash(`Saved as ${state.decks[i].name}`); }
  sfx('buy'); save(); renderCards();
}
function deckRowHtml(sp, nd) {
  const open = specUnlocked(sp), n = copiesOf(sp.id, nd);
  const helps = sp.helps ? ` <span class="muted">Good for the challenge ${esc(CHALLENGES.find((t) => t.id === sp.helps).name)}.</span>` : '';
  const tags = (open && !n && state.cardsNew.indexOf(sp.id) >= 0 ? ' <span class="tag new-card">new</span>' : '') + (sp.risky ? ' <span class="tag hard">mixed</span>' : '');
  const act = !open ? '' : n ? `<div class="step"><button class="btn small" data-rem="${sp.id}" aria-label="One ${esc(sp.name)} less">−</button><b aria-label="${n} in deck">${n}</b><button class="btn small" data-add="${sp.id}" ${n >= copyCap() ? 'disabled' : ''} aria-label="One ${esc(sp.name)} more">+</button></div>`
    : `<div class="step"><button class="btn small step-add" data-add="${sp.id}" aria-label="Add ${esc(sp.name)}">Add</button></div>`;
  return `<div class="deck-row ${open ? '' : 'locked'}">${specCard(sp, `xs ${state.coll.foils[sp.id] ? 'foil' : ''}`)}
    <div class="deck-row-t"><b>${esc(sp.name)}</b>${tags} <small class="fam fam-${familyOf(sp.id).id}">${familyOf(sp.id).name}</small><div class="small">${esc(sp.desc)}${helps}</div>${open ? '' : `<div class="small muted">🔒 ${specUnlockText(sp)}</div>`}</div>${act}</div>`;
}
function wireDeckView(p) {
  const done = () => { sfx('buy'); save(); renderCards(); };
  const atMin = () => { sfx('error'); flash(`Your deck needs at least ${deckMin()} cards. Add a casino card first.`); };
  p.querySelectorAll('[data-decklist]').forEach((b) => b.addEventListener('click', () => { openDeckList(b.dataset.decklist); renderCards(); }));
  p.querySelectorAll('[data-snip]').forEach((el) => el.addEventListener('click', () => { if (toggleCut(+el.dataset.snip)) done(); else atMin(); }));
  p.querySelectorAll('[data-add]').forEach((el) => el.addEventListener('click', () => {
    if (addCard(el.dataset.add)) done(); else { sfx('error'); flash(`At most ${copyCap()} copies of one card. More with Card Sleeves (chips) and Deck Box (gold).`); }
  }));
  p.querySelectorAll('[data-rem]').forEach((el) => el.addEventListener('click', () => {
    const cuts = nextDeck().cut.length;
    if (!removeCard(el.dataset.rem)) { atMin(); return; }
    if (nextDeck().cut.length < cuts) flash('A number card went back in to keep your deck at its minimum');
    done();
  }));
  p.querySelectorAll('[data-slot]').forEach((b) => b.addEventListener('click', () => deckSlot(+b.dataset.slot)));
  $('deck-trim').addEventListener('click', () => { const n = trimDeck(); if (n) { flash(`${n} weakest number card${n > 1 ? 's' : ''} taken out`); done(); } else atMin(); });
  $('plan-undo').addEventListener('click', () => { if (dropPlan()) { deckShown = null; flash('Deck changes undone: your next run keeps this deck'); done(); } });
  if ($('cut-none')) $('cut-none').addEventListener('click', () => { if (uncutAll()) done(); });
}

// Cash Out has three views, like Cards: the payout, what chips buy, and the last runs
let cashView = 'cash', ladderOpen = false;
let cashDone = 0; // chips of the cash-out you just did, shown on the tab until you leave it
function renderCashout() {
  const f = chipsOnCashout(), L = totalLevels();
  const views = [['cash', 'Cash out'], ['up', `Upgrades${chipBuys() ? ` <span class="tag new-card">${chipBuys()}</span>` : ''}`], ['log', 'History']];
  let html = '<div class="shop-tabs cards-tabs" role="tablist">' + views.map(([id, label]) => `<button class="sub ${id === cashView ? 'active' : ''}" role="tab" aria-selected="${id === cashView}" data-cashview="${id}">${label}</button>`).join('') + '</div>';
  html += cashView === 'up' ? chipUpgradesHtml() : cashView === 'log' ? runLogHtml() || '<p class="muted">Your last ten runs show here after a cash-out.</p>' : payoutHtml(f, L);
  const p = $('panel-cashout');
  p.innerHTML = ink(html);
  p.querySelectorAll('[data-cashview]').forEach((b) => b.addEventListener('click', () => { cashView = b.dataset.cashview; renderCashout(); }));
  if (cashView === 'up') wireChipUpgrades(p);
  else if (cashView === 'cash') {
    $('cashout').addEventListener('click', () => doCashout(false));
    if ($('cash-ad')) $('cash-ad').addEventListener('click', () => doCashout(true));
    wireAuto(p);
  }
}
// How many different things on the Upgrades view the chips can pay right now
function chipBuys() {
  const c = state.chips;
  return (state.ladder < LADDER.length && c >= rungCost(state.ladder) ? 1 : 0) + (stakesOpen() && c >= stakeCost() ? 1 : 0) + (tuneLevel() < TUNE.max && c >= TUNE.cost(tuneLevel()) ? 1 : 0)
    + CHIP_SHOP.filter((it) => shopOpen('chipShop', it) && c >= it.cost(lvl(state.chipShop, it.id))).length;
}
function payoutHtml(f, L) {
  let html = `<div class="hero-card"><div><h2>Cash Out</h2><p>Trade this run for chips: the more coins it earned, the more chips. Reels, levels and your hand reset. Everything bought with chips stays.</p>
    <div class="run-bonus"><b>Earned this run: ${fmt(state.earned || 0)} coins</b>${state.lastEarned ? ` · last run ${fmt(state.lastEarned)}` : ''}${f > 0 ? ` · ${fmt(nextChipCoins())} for +10% chips` : ''}</div>
    ${state.stats.bestChips ? `<p class="small muted">Best cash-out so far: ${fmt(state.stats.bestChips)} chips.</p>` : ''}${rateHtml(f)}</div>
    <div class="hero-side"><div class="big-num">${f > 0 ? '+' + fmt(f) : L < CONFIG.cashoutMinLevels ? fmt(CONFIG.cashoutMinLevels - L) : '0'}</div><div class="small muted">${f > 0 ? 'chips now' : L < CONFIG.cashoutMinLevels ? 'levels to go' : 'chips so far'}</div>
    <button id="cashout" class="btn primary big" ${f > 0 ? '' : 'disabled'}>Cash out</button>
    ${f > 0 && settings.adOffers !== false && cashAdReady() ? `<button class="btn ad-offer" id="cash-ad">📺 Ad: ${fmt(Math.floor(f * CONFIG.cashoutAd.mult))} chips</button><div class="small muted">${CONFIG.cashoutAd.perDay - (adUses().cash || 0)} of ${CONFIG.cashoutAd.perDay} left today</div>` : ''}
    ${cashDone ? `<div class="cash-done"><b>+${fmt(cashDone)} chips</b> cashed out</div><button class="btn small" data-cashview="up">${chipBuys() ? `${chipBuys()} upgrade${chipBuys() === 1 ? '' : 's'} within reach` : 'See upgrades'}</button>` : ''}
    ${f > 0 && state.challenge ? `<div class="small muted">${state.challenge === 'wager' ? (wagerWon() ? `Wager won: +${Math.round(100 * wagerPay(state.wager.rules))}% chips included` : `Wager not won yet: ${fmtDecks(chScore())}/${WAGER.decks} decks`) : `Ends the challenge ${esc((challengeNow() || {}).name || '')}`}</div>` : ''}</div></div>`;
  if (state.stats.cashouts >= 5) html += autoHtml();
  return html;
}
const chipMode = () => (settings.chipMode === 'max' || settings.chipMode === 10 ? settings.chipMode : 1);
// Levels per tap (one choice for all these shops) and Buy all, on top of a shop
function buyBar(id, can) {
  return `<div class="list-note chip-buy"><div class="modes" role="group" aria-label="Levels per tap">${[1, 10, 'max'].map((m) => `<button class="mode ${chipMode() === m ? 'active' : ''}" data-chipmode="${m}" aria-pressed="${chipMode() === m}">${m === 'max' ? 'Max' : '×' + m}</button>`).join('')}</div><button class="btn small primary" id="${id}" ${can ? '' : 'disabled'}>Buy all</button></div>`;
}
function wireBuyBar(p, id, buy) {
  p.querySelectorAll('[data-chipmode]').forEach((b) => { b.onclick = () => { settings.chipMode = b.dataset.chipmode === 'max' ? 'max' : +b.dataset.chipmode; saveSettings(); renderAll(); }; });
  if ($(id)) $(id).addEventListener('click', () => { const n = buy(); if (n) { sfx('buy'); flash(`${n} upgrade${n === 1 ? '' : 's'} bought, cheapest first`); save(); renderAll(); } else sfx('error'); });
}
const canBuyAny = (key, items, cur) => items.some((it) => shopOpen(key, it) && state[cur] >= it.cost(lvl(state[key], it.id)));
function chipUpgradesHtml() {
  // Only the next step stays in view; the finished and later ones fold away, so the shop below starts sooner
  const steps = LADDER.length, done = Math.min(state.ladder, steps);
  let html = `<h3>Chip ladder <small class="muted">one-time unlocks, in order · ${done}/${steps}</small></h3><div class="ladder">` + LADDER.map((it, i) => {
    if (!ladderOpen && i !== state.ladder) return '';
    const st = i < state.ladder ? 'done' : i === state.ladder ? 'next' : 'locked';
    const btn = i === state.ladder ? `<button class="btn buy" id="rung" ${state.chips < rungCost(i) ? 'disabled' : ''}>${fmt(rungCost(i))} <small>chips</small></button>` : i < state.ladder ? '<span class="check">✓</span>' : `<span class="muted">${fmt(rungCost(i))}</span>`;
    return `<div class="rung ${st}"><div class="rung-n">${i + 1}</div><div class="item-main"><div class="item-name">${esc(it.name)}</div><div class="item-desc">${esc(it.desc)}</div></div>${btn}</div>`;
  }).join('') + `</div><button class="link-btn fold" id="ladder-fold" aria-expanded="${ladderOpen}">${ladderOpen ? 'Show only the next step' : `Show all ${steps} steps`}</button>`;
  if (stakesOpen()) html += `<div class="rung next stakes"><div class="rung-n">${(state.stakes || 0) + 1}</div><div class="item-main"><div class="item-name">High Stakes ${state.stakes ? `<span class="lv">×${state.stakes} so far</span>` : ''}</div>
    <div class="item-desc">Endless rungs: each one gives all income ×${STAKES.income} and chips ×${STAKES.chips}, kept forever. Each costs 5× the last.</div></div>
    <button class="btn buy" id="stake" ${state.chips < stakeCost() ? 'disabled' : ''}>${fmt(stakeCost())} <small>chips</small></button></div>`;
  html += `<h3>Chip upgrades <small class="muted">you have ${fmt(state.chips)} chips · kept through cash-outs</small></h3>${state.speedLvl > 0 ? `<p class="small muted">Autospin: a spin every ${(spinInterval() / 1000).toFixed(2)}s · luck ${luckLevel()}</p>` : ''}${buyBar('chip-all', canBuyAny('chipShop', CHIP_SHOP, 'chips'))}${shopHtml(CHIP_SHOP, 'chipShop', 'chips', 'chips', chipMode())}`;
  html += tuneHtml();
  return html;
}
function wireChipUpgrades(p) {
  if ($('stake')) $('stake').addEventListener('click', () => { if (buyStake()) { sfx('jackpot'); confetti(60); flash(`High Stakes ${state.stakes}: income ×${STAKES.income}, chips ×${STAKES.chips}`); save(); renderAll(); } });
  if ($('rung')) $('rung').addEventListener('click', () => { const it = buyRung(); if (it) { sfx('gild'); flash(`Chip ladder: ${it.name} unlocked`); save(); renderAll(); } });
  wireShop(p, CHIP_SHOP, chipMode());
  wireBuyBar(p, 'chip-all', () => buyAllShop('chipShop', CHIP_SHOP, 'chips'));
  $('ladder-fold').addEventListener('click', () => { ladderOpen = !ladderOpen; renderCashout(); });
  if ($('tune')) $('tune').addEventListener('click', () => { if (buyTune()) { sfx('buy'); save(); renderAll(); } else sfx('error'); });
}
// Reel Tuning: chips → odds slowly shift towards the rarer symbols, kept forever
function tuneHtml() {
  const l = tuneLevel(), maxed = l >= TUNE.max, cost = TUNE.cost(l);
  const odds = (lv) => { const keep = state.tune; state.tune = lv; const w = baseWeights(); state.tune = keep; const t = w.reduce((a, b) => a + b, 0); return w.map((x) => (100 * x) / t); };
  const now = odds(l), next = odds(Math.min(TUNE.max, l + 1)), n = symCount();
  const cells = CONFIG.symbols.slice(0, n).map((_, i) => `<div class="tune-sym"><span class="pay-sym">${symSvg(i)}</span><b>${now[i].toFixed(1)}%</b>${maxed ? '' : `<small class="${next[i] > now[i] + 0.05 ? 'up' : 'muted'}">${next[i].toFixed(1)}%</small>`}</div>`).join('');
  return `<h3>Reel Tuning <small class="muted">kept forever, also through smelts</small></h3>
    <div class="shop"><div class="item ${maxed ? 'maxed' : ''}"><div class="item-main"><div class="item-name">Reel Tuning <span class="lv">Lv ${l}/${TUNE.max}</span></div>
    <div class="item-desc">Each level moves ${Math.round(TUNE.shift * 100)}% of every symbol's odds one step up, so higher symbols land more often. Base odds before luck${maxed ? '' : ', now and after the next level'}:</div>
    <div class="tune-row">${cells}</div></div>
    <button class="btn buy" id="tune" ${maxed || state.chips < cost ? 'disabled' : ''}>${maxed ? 'MAX' : `${fmt(cost)} <small>chips</small>`}</button></div></div>`;
}
// Chips per minute right now against your best run: the moment the rate peaks is a good time to cash out
function rateHtml(f) {
  if (f <= 0) return '';
  const now = chipsPerMin(), best = bestRunRate();
  const cls = best && now >= best ? 'hot' : '';
  return `<div class="rate ${cls}"><b>${fmt(now)}</b> chips per minute now${best ? ` · best run ${fmt(best)}/min${now >= best ? ' · beating it!' : ''}` : ''}</div>`;
}
function runLogHtml() {
  const runs = state.runs || [];
  if (!runs.length) return '';
  const best = bestRunRate();
  return `<h3>Last ${runs.length} run${runs.length === 1 ? '' : 's'} <small class="muted">chips per minute shows which run length pays best</small></h3>
    <table class="runlog"><tr><th>Run</th><th>Time</th><th>Chips</th><th>Per min</th></tr>${runs.map((r, i) => {
      const rate = r.chips / r.min;
      return `<tr class="${!r.ch && rate >= best ? 'best' : ''}"><td>${i === 0 ? 'last' : '−' + i}${r.ch ? ' ★' : ''}</td><td>${fmtTime(r.min * 60)}</td><td>${fmt(r.chips)}</td><td>${fmt(rate)}</td></tr>`;
    }).join('')}</table>${runs.some((r) => r.ch) ? '<p class="small muted">★ = played as a challenge</p>' : ''}`;
}
// The earned helpers (Sweeper, Night Manager)
function autoTick() {
  const r = tickAuto();
  if (r.burned) toast(`Sweeper burned ${r.burned} jinx card${r.burned > 1 ? 's' : ''}`, '🔥');
  if (r.smelt) toast(`Furnace Hand smelted: +${fmt(r.smelt.gold)} gold and a ${gemName(r.smelt.gem)}`, '🔥');
  if (r.cash || r.smelt) {
    sfx('cash'); shown = []; machineKey = '';
    save(); scheduleSpin(); renderAll();
  }
}
function autoHtml() {
  const open = Object.keys(AUTOS).filter(autoOpen);
  const locked = Object.keys(AUTOS).filter((k) => !autoOpen(k));
  const chName = (k) => CHALLENGES.find((t) => t.id === AUTOS[k].ch).name;
  let html = `<h3>Helpers <small class="muted">earned by beating challenges · ${open.length}/${Object.keys(AUTOS).length}</small></h3><div class="shop">`;
  if (autoOpen('cash')) {
    const a = state.auto;
    html += `<div class="item auto"><div class="item-main"><div class="item-name">${AUTOS.cash.name}</div><div class="item-desc">${AUTOS.cash.desc}</div>
      <div class="auto-row"><select id="auto-cash">${AUTO_CASH_MODES.map((m) => `<option value="${m.id}" ${a.cash === m.id ? 'selected' : ''}>${m.name}</option>`).join('')}</select>
      ${a.cash === 'time' ? `<label><input id="auto-min" type="number" min="1" step="1" value="${a.min}"> minutes</label>` : ''}
      ${a.cash === 'chips' ? `<label><input id="auto-chips" type="number" min="1" step="1" value="${a.chips}"> chips</label>` : ''}</div>
      ${a.cash === 'peak' && state.peakRate ? `<div class="small muted">Best this run: ${fmt(state.peakRate)} chips per minute</div>` : ''}</div></div>`;
  }
  if (autoOpen('burn')) html += `<div class="item auto"><div class="item-main"><div class="item-name">${AUTOS.burn.name}</div><div class="item-desc">${AUTOS.burn.desc}</div></div>
    <button class="btn buy" id="auto-burn">${state.auto.burn ? 'On' : 'Off'}</button></div>`;
  if (autoOpen('smelt')) html += `<div class="item auto"><div class="item-main"><div class="item-name">${AUTOS.smelt.name}</div><div class="item-desc">${AUTOS.smelt.desc}</div></div>
    <button class="btn buy" id="auto-smelt">${state.auto.smelt ? 'On' : 'Off'}</button></div>`;
  html += locked.map((k) => `<div class="item maxed"><div class="item-main"><div class="item-name">🔒 ${AUTOS[k].name}</div><div class="item-desc">${AUTOS[k].desc}. Beat the challenge ${esc(chName(k))} to hire.</div></div></div>`).join('');
  return html + '</div>';
}
function wireAuto(p) {
  const sel = p.querySelector('#auto-cash');
  if (sel) sel.addEventListener('change', () => { state.auto.cash = sel.value; state.dropSec = 0; save(); renderAll(); });
  const num = (id, key) => { const el = p.querySelector(id); if (el) el.addEventListener('change', () => { state.auto[key] = Math.max(1, Math.floor(+el.value || 1)); save(); }); };
  num('#auto-min', 'min'); num('#auto-chips', 'chips');
  const b = p.querySelector('#auto-burn');
  if (b) b.addEventListener('click', () => { state.auto.burn = !state.auto.burn; sfx('buy'); save(); renderAll(); });
  const s = p.querySelector('#auto-smelt');
  if (s) s.addEventListener('click', () => { state.auto.smelt = !state.auto.smelt; sfx('buy'); save(); renderAll(); });
}
// Pascal (Dec 18): cashing out lives on the Cash Out tab only: no confirm pop-up, no big-win
// banner, no toasts. The player stays on the tab and sees the new chips there.
async function doCashout(viaAd) {
  if (chipsOnCashout() <= 0) return;
  let watched = false;
  if (viaAd) {
    watched = await playAd('the extra chips', 'cash');
    if (watched === null) flash('No ad available right now. Your run goes on.');
    if (!watched) return; // closed early or no ad: the player didn't ask for a plain cash-out
  }
  const res = watched ? cashOutWithAd() : cashOut();
  if (!res) return;
  sfx('cash');
  cashDone = res.chips;
  shown = []; machineKey = '';
  save(); scheduleSpin(); renderAll();
}

// Harlan's Wager: tap one to three handicaps, see what they pay, take the bet
let wagerPick = null;
function wagerHtml() {
  if (state.challenge === 'wager') {
    const won = wagerWon();
    return `<div class="callout wager"><b>Harlan's Wager${won ? ': won!' : ''}</b> · ${esc(challengeNow().rule)} · ${fmtDecks(chScore())}/${WAGER.decks} decks · ${won ? `cash out for +${Math.round(100 * wagerPay(state.wager.rules))}% chips` : `+${Math.round(100 * wagerPay(state.wager.rules))}% chips if you make it`} <button class="btn small" id="quit">${won ? 'Cash out' : 'Give up'}</button></div>`;
  }
  const open = wagerRules();
  if (!wagerPick) wagerPick = state.wager ? state.wager.rules.slice() : [];
  wagerPick = wagerPick.filter((id) => open.some((t) => t.id === id));
  const pay = wagerPay(wagerPick);
  return `<div class="card wager"><h3>Harlan's Wager ${state.wagers.won ? `<small class="muted">won ${state.wagers.won}× · best +${Math.round(100 * state.wagers.best)}%</small>` : ''}</h3>
    <p class="small">"Pick your own trouble. Play ${WAGER.decks} decks like that and I pay extra on the cash-out." One to three handicaps.</p>
    <div class="wager-rules">${open.map((t) => { const on = wagerPick.includes(t.id); return `<button class="wager-rule ${on ? 'on' : ''}" data-wager="${t.id}" aria-pressed="${on}" ${!on && wagerPick.length >= WAGER.max ? 'disabled' : ''}><span>${esc(t.rule)}</span><b>+${Math.round(100 * WAGER.pay[t.level])}%</b></button>`; }).join('')}</div>
    <div class="wager-foot"><div><b class="wager-sum">+${Math.round(100 * pay)}% chips</b>${wagerPick.length > 1 ? `<div class="small muted">×${WAGER.combo[wagerPick.length - 1]} for ${wagerPick.length} at once</div>` : ''}</div><button class="btn primary" id="wager-go" ${wagerPick.length && !state.challenge ? '' : 'disabled'}>Take the bet</button></div></div>`;
}
function wireWager(p) {
  p.querySelectorAll('[data-wager]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.wager;
    wagerPick = wagerPick.includes(id) ? wagerPick.filter((x) => x !== id) : wagerPick.concat(id);
    sfx('buy'); renderChallenges();
  }));
  if ($('wager-go')) $('wager-go').addEventListener('click', async () => {
    const f = chipsOnCashout(), rules = wagerPick.slice();
    if (!(await modal({ title: "Take Harlan's bet?", body: `<ul class="plain">${CHALLENGES.filter((t) => rules.includes(t.id)).map((t) => `<li>${esc(t.rule)}</li>`).join('')}</ul><p>Play ${WAGER.decks} decks for <b>+${Math.round(100 * wagerPay(rules))}% chips</b>. Your current run ends first${f > 0 ? ` and pays ${fmt(f)} chips` : ''}.</p>`, ok: 'Take the bet', cancel: 'Not yet' }))) return;
    if (!startWager(rules)) return;
    shown = []; machineKey = ''; save(); scheduleSpin(); switchTab('machine'); flash('The bet is on');
  });
}
hooks.wagerWon = (pay) => { sfx('big'); toast(`Harlan's Wager won: this cash-out pays +${Math.round(100 * pay)}% chips`, '🏆'); };
function renderChallenges() {
  let html = `<div class="hero-card slim"><div><h2>Challenges</h2><p>Play a run with a handicap. Your score is the number of decks you play through in that run, so every card in your deck counts. The harder the challenge, the more decks it asks. Hit the goal for a permanent reward.
    Every challenge also gives a chip bonus from your best score: ×${(1 + CH_BONUS.score).toFixed(2)} at the goal, up to ×${(1 + CH_BONUS.score * CH_BONUS.cap).toFixed(2)} at ${CH_BONUS.cap}× the goal.
    These bonuses multiply with each other: now <b>×${fmtMult(challengeChipMult())} chips</b> on every cash-out.
    Your fastest time to each goal is kept as a record.
    Starting a challenge cashes out your current run first. Beaten challenges keep their reward through smelts; smelting only resets your best scores.</p></div></div>`;
  const dc = dailyChallenge();
  if (dc) {
    html += `<div class="callout daily-ch"><b>Daily Challenge: ${esc(dc.t.name)}</b> · play through ${dc.goal} decks today${dc.done ? ' ✓ done, a new one tomorrow' : ''}.
      Each win adds +${CH_BONUS.daily.toFixed(2)} to this challenge's bonus for good (won ${(state.chDaily && state.chDaily[dc.t.id]) || 0}×).
      ${!dc.done && !state.challenge ? `<button class="btn small" data-start="${dc.t.id}">Play it</button>` : ''}</div>`;
  }
  if (wagerOpen() || state.challenge === 'wager') html += wagerHtml();
  if (state.challenge && state.challenge !== 'wager') {
    const t = CHALLENGES.find((x) => x.id === state.challenge), rec = state.challenges[t.id];
    html += `<div class="callout"><b>Playing: ${esc(t.name)}</b> · ${esc(t.rule)} · score ${fmtDecks(chScore())} · best ${fmtDecks(rec.best)} · goal ${t.goal} decks${rec.done ? ' ✓' : ''} <button class="btn small" id="quit">Stop challenge</button></div>`;
  }
  html += '<div class="grid-cards">';
  // Only challenges you have opened are listed; the closest locked one shows as a sealed envelope, the rest stay a surprise
  const locked = CHALLENGES.filter((t) => !challengeUnlocked(t));
  const closeness = (t) => Math.min.apply(null, Object.keys(t.unlock).map((k) => chUnlockValue(k) / t.unlock[k]));
  const next = locked.slice().sort((a, b) => closeness(b) - closeness(a))[0];
  for (const t of CHALLENGES) {
    const open = challengeUnlocked(t), rec = state.challenges[t.id] || { best: 0, done: false };
    if (!open) continue;
    html += `<div class="tile ${rec.done ? 'on' : ''}"><div class="tile-title">${rec.done || (t.hard && hasPerk(t.id)) ? '🏆 ' : ''}${esc(t.name)}${t.hard ? ' <span class="tag hard">hard</span>' : ''} <span class="tag">${CH_LEVELS[t.level].name} · ${t.goal} decks</span></div>
      <div class="small"><b>Rule:</b> ${esc(t.rule)}</div><div class="small"><b>Reward:</b> ${esc(t.reward)}</div>
      <div class="progress"><i style="width:${Math.min(100, (100 * rec.best) / t.goal)}%"></i></div><div class="small muted">Best ${fmtDecks(rec.best)}/${t.goal} decks · bonus ×${chBonus(t.id).toFixed(2)}${state.chTimes[t.id] ? ` · fastest ${fmtTime(state.chTimes[t.id] * 60)}` : ''}</div>
      ${state.challenge === t.id ? '<span class="tag">playing</span>' : `<button class="btn small" data-start="${t.id}" ${state.challenge ? 'disabled' : ''}>Start</button>`}</div>`;
  }
  if (next) html += `<div class="tile locked sealed"><div class="tile-title">🔒 A sealed challenge</div>
      <div class="small">Opens after ${esc(challengeNeed(next))}.</div>
      <div class="small muted">${locked.length > 1 ? `${locked.length - 1} more still hidden.` : 'The last one.'}</div></div>`;
  const p = $('panel-challenges');
  p.innerHTML = ink(html + '</div>');
  wireWager(p);
  if ($('quit')) $('quit').addEventListener('click', async () => {
    const f = chipsOnCashout();
    if (await modal({ title: state.challenge === 'wager' ? (wagerWon() ? 'Collect from Harlan?' : 'Give up the bet?') : 'Stop the challenge?', body: `<p>Your run ends${f > 0 ? ` and you cash out for ${fmt(f)} chips` : ' without chips'}.${state.challenge === 'wager' ? '' : ' Your best score stays.'}</p>`, ok: state.challenge === 'wager' && wagerWon() ? 'Cash out' : 'Stop', cancel: 'Keep going' })) {
      quitChallenge(); shown = []; machineKey = ''; save(); scheduleSpin(); renderAll();
    }
  });
  p.querySelectorAll('[data-start]').forEach((b) => b.addEventListener('click', async () => {
    const t = CHALLENGES.find((x) => x.id === b.dataset.start), f = chipsOnCashout();
    if (await modal({ title: `Start ${esc(t.name)}?`, body: `<p><b>Rule:</b> ${esc(t.rule)}.</p><p>Your current run ends${f > 0 ? ` and you cash out for ${fmt(f)} chips first` : ' without chips'}.</p>`, ok: 'Start', cancel: 'Cancel' })) {
      startChallenge(t.id); shown = []; machineKey = ''; save(); scheduleSpin(); switchTab('machine'); flash(`Challenge started: ${t.name}`);
    }
  }));
}

// Three views, like Cash Out: melt it down, spend the gold, and the gulls once they have moved in
let smeltView = 'smelt';
const goldBuys = () => VAULT_SHOP.filter((it) => shopOpen('vault', it) && state.gold >= it.cost(lvl(state.vault, it.id))).length + (masteryOpen() ? CONFIG.symbols.filter((_, i) => masteryLvl(i) < MASTERY.max && state.gold >= masteryCost(i)).length : 0);
function renderSmelter() {
  if (smeltView === 'roost' && !roostOpen()) smeltView = 'smelt';
  const views = [['smelt', 'Smelt'], ['vault', `Vault${goldBuys() ? ` <span class="tag new-card">${goldBuys()}</span>` : ''}`]].concat(roostOpen() ? [['roost', 'Roost']] : []);
  let html = '<div class="shop-tabs cards-tabs" role="tablist">' + views.map(([id, label]) => `<button class="sub ${id === smeltView ? 'active' : ''}" role="tab" aria-selected="${id === smeltView}" data-smeltview="${id}">${label}</button>`).join('') + '</div>';
  html += smeltView === 'vault' ? vaultHtml() : smeltView === 'roost' ? roostHtml() : smeltHtml();
  const p = $('panel-smelter');
  p.innerHTML = ink(html);
  p.querySelectorAll('[data-smeltview]').forEach((b) => b.addEventListener('click', () => { smeltView = b.dataset.smeltview; renderSmelter(); }));
  if (smeltView === 'smelt') wireSmelt(p);
  else if (smeltView === 'roost') { wireShop(p, ROOST_SHOP, chipMode()); wireBuyBar(p, 'roost-all', () => buyAllShop('roost', ROOST_SHOP, 'shards')); }
  else {
    wireShop(p, VAULT_SHOP, chipMode());
    wireBuyBar(p, 'vault-all', () => buyAllShop('vault', VAULT_SHOP, 'gold'));
    wireBuyBar(p, 'mastery-all', buyAllMastery);
    p.querySelectorAll('[data-master]').forEach((b) => b.addEventListener('click', () => { if (buyMasteryLot(+b.dataset.master, chipMode())) { sfx('gild'); save(); renderAll(); } else sfx('error'); }));
  }
}
function smeltHtml() {
  const can = canSmelt(), full = state.gems.length >= chestSize();
  const gold = smeltGold(), tier = smeltTier();
  let html = `<div class="hero-card fire"><div><h2>🔥 Smelter</h2><p>Once you have earned ${fmt(smeltNeed())} chips since your last smelt, melt everything down:
    chips, the chip shop, framed cards and challenge best scores reset (the chip ladder and challenge rewards stay; foundry milestones below let you keep more). You get gold for the vault and a forged gem (more chips, better gem).</p>
    <div class="progress"><i style="width:${Math.min(100, (100 * state.chipsThisSmelt) / smeltNeed())}%"></i></div>
    <p class="small muted">${fmt(state.chipsThisSmelt)} / ${fmt(smeltNeed())} chips earned</p></div>
    <div class="hero-side"><div class="big-num">${can ? fmt(gold) : '—'}</div><div class="small muted">${can ? `gold + a ${FORGE.tiers[tier].name.toLowerCase()} gem` : full && state.chipsThisSmelt >= smeltNeed() ? 'gem chest is full' : 'not enough chips yet'}</div>
    <button id="smelt" class="btn primary big" ${can ? '' : 'disabled'}>Smelt</button></div></div>`;
  html += `<h3>Foundry milestones <small class="muted">${foundryOn().length}/${FOUNDRY.length} · ${fmt(state.stats.smelts)} smelts so far</small></h3><div class="ladder">` + FOUNDRY.map((m) => {
    const on = state.stats.smelts >= m.n;
    return `<div class="rung ${on ? 'done' : state.stats.smelts + 1 >= m.n ? 'next' : 'locked'}"><div class="rung-n">${m.n}</div><div class="item-main"><div class="item-name">${esc(m.name)}</div><div class="item-desc">${esc(m.desc)}</div></div>${on ? '<span class="check">✓</span>' : `<span class="muted">${m.n} smelt${m.n === 1 ? '' : 's'}</span>`}</div>`;
  }).join('') + '</div>';
  if (state.stats.smelts >= PATHS[0].open) {
    html += `<h3>Foundry Paths <small class="muted">pick one per tier · picks hold until your next smelt, then choose again · tiers open at ${PATHS.map((t) => t.open).join(', ')} smelts</small></h3><div class="paths">`;
    PATHS.forEach((t, i) => {
      const open = pathTierOpen(i), pick = pathTierPick(i);
      html += `<div class="path-tier ${open ? '' : 'locked'}"><div class="path-n" title="${open ? '' : `Opens after ${t.open} smelts`}">${open ? i + 1 : '🔒'}</div>${t.opts.map((o) => {
        const on = pick && pick.id === o.id;
        return `<button class="path ${on ? 'on' : pick ? 'off' : ''}" data-path="${o.id}" ${!open || pick ? 'disabled' : ''}><b>${esc(o.name)}</b><small>${esc(o.desc)}</small></button>`;
      }).join('')}</div>`;
    });
    html += '</div>';
  }
  if (!roostOpen()) html += `<p class="small muted">Gull Roost: opens here after ${ROOST.open} smelts (${state.stats.smelts}/${ROOST.open}).</p>`;
  if (bankOpen()) html += `<p class="small muted">💰 Break the Bank and the Bank Tree have their own tab: Prestige › Bank.</p>`;
  return html;
}
function roostHtml() {
  const full = state.gulls >= gullCap();
  return `<h3>Gull Roost <small class="muted">upgrades with gem shards · you have ${fmt(state.shards)}</small></h3><div class="tile roost"><div class="tile-title"><span id="gull-n">${fmt(state.gulls)}</span> gulls <b>income ×${gullMult().toFixed(2)}</b></div>
      <div class="progress"><i style="width:${(100 * Math.log10(Math.max(1, state.gulls))) / Math.log10(gullCap())}%"></i></div>
      <div class="small muted">${full ? `The roost is full (${fmt(gullCap())}). Build a bigger one.` : `Doubling every ${fmtTime(Math.LN2 / gullRate())} · room for ${fmt(gullCap())}`} · they breed while you are away too · the flock flies off when you smelt</div></div>
    ${buyBar('roost-all', canBuyAny('roost', ROOST_SHOP, 'shards'))}${shopHtml(ROOST_SHOP, 'roost', 'shards', 'shards', chipMode())}`;
}
function vaultHtml() {
  let html = `<h3>Vault <small class="muted">permanent, bought with gold · you have ${fmt(state.gold)}</small></h3>${buyBar('vault-all', canBuyAny('vault', VAULT_SHOP, 'gold'))}${shopHtml(VAULT_SHOP, 'vault', 'gold', 'gold', chipMode())}`;
  html += `<h3>Symbol Mastery <small class="muted">${masteryOpen() ? `${masteryTotal()}/${CONFIG.symbols.length * MASTERY.max} ranks · gold, kept forever` : `opens after ${MASTERY.open} smelts (${state.stats.smelts}/${MASTERY.open})`}</small></h3>`;
  if (masteryOpen()) html += buyBar('mastery-all', CONFIG.symbols.some((_, i) => masteryLvl(i) < MASTERY.max && state.gold >= masteryCost(i))) + '<div class="shop">' + CONFIG.symbols.map((sym, i) => {
    const l = masteryLvl(i), maxed = l >= MASTERY.max, { k, cost } = maxed ? { k: 0, cost: 0 } : masteryLot(i, chipMode());
    return `<div class="item ${maxed ? 'maxed' : ''}"><div class="item-main"><div class="item-name"><span class="mini-sym">${symSvg(i)}</span> ${esc(symName(i))} <span class="lv">Rank ${l}/${MASTERY.max}</span></div><div class="item-desc">${esc(symName(i))} worth ×${(1 + MASTERY.per * masteryRank(i)).toFixed(1)} → ×${(1 + MASTERY.per * (masteryRank(i) + Math.max(1, k) * (inHand('grandm') ? 2 : 1))).toFixed(1)}</div></div>
      <button class="btn buy" data-master="${i}" ${maxed || state.gold < cost ? 'disabled' : ''}>${maxed ? 'MAX' : `${k > 1 ? `<span class="lvl-k">+${k}</span> ` : ''}${fmt(cost)} <small>gold</small>`}</button></div>`;
  }).join('') + '</div>';
  return html;
}
function wireSmelt(p) {
  const gold = smeltGold(), tier = smeltTier();
  $('smelt').addEventListener('click', async () => {
    if (!canSmelt()) return;
    if (!(await modal({ title: 'Smelt everything?', body: `<p>Chips, the chip shop, framed cards, challenge best scores and your run reset. The chip ladder, High Stakes and challenge rewards stay.</p><p>You get <b>${fmt(gold)} gold</b> and a <b>${FORGE.tiers[tier].name.toLowerCase()} gem</b>. Your album, vault, gems, mastery, trophies and wheel stay.</p>`, ok: 'Smelt', cancel: 'Not yet' }))) return;
    const res = smelt();
    if (!res) return;
    sfx('jackpot'); confetti(200); shown = []; machineKey = '';
    bigWin('SMELTED', `+${fmt(res.gold)} gold · ${gemName(res.gem)}`, 0);
    const ms = FOUNDRY.find((m) => m.n === state.stats.smelts);
    if (ms) toast(`Foundry milestone: ${ms.name}. ${ms.desc}.`, '🔥', 'smelter');
    save(); scheduleSpin(); renderAll();
  });
  p.querySelectorAll('[data-path]').forEach((b) => b.addEventListener('click', async () => {
    const o = pathOpts().find((x) => x.id === b.dataset.path);
    if (!o || !(await modal({ title: `Take ${o.name}?`, body: `<p>${esc(o.desc)}. This pick holds until your next smelt.</p>`, ok: 'Take it', cancel: 'Not yet' }))) return;
    if (pickPath(o.id)) { sfx('gild'); save(); renderAll(); }
  }));
}

// ---------------------------------------------------------------------------
// Break the Bank + the Bank Tree: a star chart you drag and pinch
// ---------------------------------------------------------------------------
// side: the Bank Tree is on the front; the back is the After Hours chart (js/nightchart.js)
const sky = { cx: 0, cy: 0, scale: 0, sel: null, pts: {}, moved: 0, built: false, side: 'front' };
const isBack = () => sky.side === 'back' && !!state.night;
const chartNow = () => (isBack() ? NIGHT : TREE);
const chartGroups = () => (isBack() ? CONSTELLATIONS : TREE_BRANCHES);
const starHas = (id) => (isBack() ? nightHas(id) : treeHas(id));
const starOpen = (id) => (isBack() ? nightOpen(id) : treeOpen(id));
const starCost = (n) => (isBack() ? n.cost : nodeCost(n));
// Anything on the back you can pay for now
const nightBuy = () => !!state.night && ((nightDone('lantern') && state.notes >= oilCost()) || NIGHT.nodes.some((n) => state.notes >= n.cost && nightOpen(n.id)));
let nightWatch = 0; // seconds in a row on the back of the chart
const EXTRA_STAR = { x: 640, y: -30 };
const TREE_KIND = { small: 'Star', notable: 'Notable star', keystone: 'Keystone', crown: 'The centre' };
// A star polygon: n points, outer radius r, inner radius ri
function starPath(x, y, n, r, ri) {
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n, rr = i % 2 ? ri : r;
    d += (i ? 'L' : 'M') + (x + rr * Math.cos(a)).toFixed(1) + ' ' + (y + rr * Math.sin(a)).toFixed(1);
  }
  return d + 'Z';
}
const nodeShape = (n) => (n.kind === 'crown' ? starPath(n.x, n.y, 8, 34, 15) : n.kind === 'keystone' ? starPath(n.x, n.y, 6, 20, 9) : n.kind === 'notable' ? starPath(n.x, n.y, 5, 13, 6) : starPath(n.x, n.y, 4, 10, 3.5));
const nodeColor = (n) => (n.b < 0 ? '#f6eedb' : chartGroups()[n.b].color);
function nodeState(n) {
  if (starHas(n.id)) return 'own';
  if (starOpen(n.id)) return state.notes >= starCost(n) ? 'open afford' : 'open';
  return isBack() && n.b >= 0 && !nightFound(CONSTELLATIONS[n.b].id) ? 'locked unseen' : 'locked';
}
function buildSky() {
  // the backdrop: faint fixed stars, the same every time
  let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let bg = '';
  for (let i = 0; i < 260; i++) bg += `<circle cx="${(r() * 1500 - 750).toFixed(0)}" cy="${(r() * 1500 - 750).toFixed(0)}" r="${(0.6 + r() * 1.4).toFixed(1)}" opacity="${(0.15 + r() * 0.5).toFixed(2)}"/>`;
  const T = chartNow(), back = isBack();
  let links = '';
  for (const n of T.nodes) for (const l of n.links) if (n.id < l) { const m = T.byId[l]; links += `<line data-a="${n.id}" data-b="${l}" x1="${n.x.toFixed(1)}" y1="${n.y.toFixed(1)}" x2="${m.x.toFixed(1)}" y2="${m.y.toFixed(1)}" style="--c:${nodeColor(n.b < 0 ? m : n)}"/>`; }
  if (!back) for (const n of T.nodes) if (n.root) links += `<line class="root" data-a="crown" data-b="${n.id}" x1="0" y1="0" x2="${n.x.toFixed(1)}" y2="${n.y.toFixed(1)}" style="--c:${nodeColor(n)}"/>`;
  const nodes = T.nodes.map((n) => `<g class="node ${n.kind}" data-node="${n.id}" style="--c:${nodeColor(n)}"><circle class="hit" cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${n.kind === 'crown' ? 40 : 22}"/><path d="${nodeShape(n)}"/></g>`).join('');
  // after the win one star too many shines at the edge of the front: the way to the back
  const extra = !back && nightSeen() ? `<g class="node extra" data-node="extra"><circle class="hit" cx="${EXTRA_STAR.x}" cy="${EXTRA_STAR.y}" r="34"/><path d="${starPath(EXTRA_STAR.x, EXTRA_STAR.y, 4, 11, 3.5)}"/></g>` : '';
  const labels = back ? CONSTELLATIONS.map((C) => `<text class="cname" data-cname="${C.id}" x="${C.x.toFixed(0)}" y="${(C.y + 158).toFixed(0)}" fill="${C.color}"></text>`).join('') : TREE_BRANCHES.map((B) => { const a = (B.angle * Math.PI) / 180, d = 690; return `<text x="${(d * Math.cos(a)).toFixed(0)}" y="${(d * Math.sin(a)).toFixed(0)}" fill="${B.color}">${esc(B.name.toUpperCase())}</text>`; }).join('');
  $('sky').innerHTML = `<svg id="sky-svg" xmlns="http://www.w3.org/2000/svg" aria-label="${back ? 'The back of the chart' : 'Bank Tree'}"><g class="bgstars">${bg}</g><g class="labels">${labels}</g><g class="links">${links}</g><circle class="sel-ring" r="0" cx="0" cy="0"/><g class="nodes">${nodes}${extra}</g></svg>
    <div class="sky-zoom"><button data-z="in" aria-label="Zoom in">+</button><button data-z="out" aria-label="Zoom out">−</button><button data-z="fit" aria-label="Show the whole tree">◎</button></div>
    ${state.night ? `<button class="sky-flip" id="sky-flip">Turn the chart over</button>` : ''}
    <div class="sky-info" id="sky-info"></div>`;
  $('sky').classList.toggle('back', back);
  if ($('sky-flip')) $('sky-flip').addEventListener('click', () => flipChart());
  const svg = $('sky-svg'), box = $('sky');
  const zoomAt = (f, px, py) => {
    const rect = box.getBoundingClientRect(), W = rect.width, H = rect.height;
    const ux = sky.cx + (px - W / 2) / sky.scale, uy = sky.cy + (py - H / 2) / sky.scale;
    const ns = Math.max(skyFit() * 0.8, Math.min(6, sky.scale * f));
    sky.cx = ux - (px - W / 2) / ns; sky.cy = uy - (py - H / 2) / ns; sky.scale = ns;
    skyView();
  };
  box.querySelectorAll('[data-z]').forEach((b) => b.addEventListener('click', () => {
    const rect = box.getBoundingClientRect();
    if (b.dataset.z === 'fit') { sky.cx = 0; sky.cy = skyRest(); sky.scale = skyFit(); skyView(); } else zoomAt(b.dataset.z === 'in' ? 1.5 : 1 / 1.5, rect.width / 2, rect.height / 2);
  }));
  svg.addEventListener('wheel', (e) => { e.preventDefault(); const rect = box.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - rect.left, e.clientY - rect.top); }, { passive: false });
  let pinch = 0;
  svg.addEventListener('pointerdown', (e) => { svg.setPointerCapture(e.pointerId); sky.pts[e.pointerId] = { x: e.clientX, y: e.clientY }; sky.moved = 0; const k = Object.keys(sky.pts); if (k.length === 2) { const a = sky.pts[k[0]], b = sky.pts[k[1]]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } });
  svg.addEventListener('pointermove', (e) => {
    const p = sky.pts[e.pointerId];
    if (!p) return;
    const k = Object.keys(sky.pts);
    if (k.length === 1) {
      sky.cx -= (e.clientX - p.x) / sky.scale; sky.cy -= (e.clientY - p.y) / sky.scale;
      sky.moved += Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y);
      p.x = e.clientX; p.y = e.clientY; skyView();
    } else if (k.length === 2) {
      p.x = e.clientX; p.y = e.clientY; sky.moved += 99;
      const a = sky.pts[k[0]], b = sky.pts[k[1]], d = Math.hypot(a.x - b.x, a.y - b.y), rect = box.getBoundingClientRect();
      if (pinch > 0) zoomAt(d / pinch, (a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top);
      pinch = d;
    }
  });
  const up = (e) => {
    if (!sky.pts[e.pointerId]) return;
    delete sky.pts[e.pointerId]; pinch = 0;
    if (sky.moved < 8 && e.type === 'pointerup') {
      // the chart captures the pointer (for dragging), so e.target is always the chart itself: look up what is under the finger
      const hit = document.elementFromPoint(e.clientX, e.clientY), g = hit && hit.closest('[data-node]');
      if (g && g.dataset.node === 'extra') { turnChart(); return; }
      if (g && g.dataset.node === 'n-lantern' && !nightHas('n-lantern')) feat('moth');
      if (g) { sky.sel = g.dataset.node; sfx('tick'); renderSkyState(); showStarCard(); }
    }
  };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  sky.built = true;
  sky.key = skyKey();
}
// What the drawing depends on, apart from the colours: another side, or the extra star, means drawing it again
const skyKey = () => sky.side + (state.night ? 1 : nightSeen() ? 2 : 0);
// The back sits a little higher in its frame, so the info card doesn't cover the lowest pictures
const skyRest = () => (isBack() ? 170 : 0);
const skyFit = () => { const b = $('sky').getBoundingClientRect(); return Math.max(0.05, Math.min(b.width, b.height) / 1420); };
function skyView() {
  const box = $('sky'), svg = $('sky-svg');
  if (!svg) return;
  const W = box.clientWidth || 300, H = box.clientHeight || 300;
  if (!sky.scale) sky.scale = Math.max(skyFit(), Math.min(W, H) / (isBack() ? 1420 : 760)); // start close enough to tap the first stars
  const lim = 760; sky.cx = Math.max(-lim, Math.min(lim, sky.cx)); sky.cy = Math.max(-lim, Math.min(lim, sky.cy));
  svg.setAttribute('viewBox', `${(sky.cx - W / 2 / sky.scale).toFixed(1)} ${(sky.cy - H / 2 / sky.scale).toFixed(1)} ${(W / sky.scale).toFixed(1)} ${(H / sky.scale).toFixed(1)}`);
}
// Colours and the info card follow the save, without rebuilding the chart (so it keeps its place)
function renderSkyState() {
  const svg = $('sky-svg');
  if (!svg) return;
  const T = chartNow(), back = isBack();
  svg.querySelectorAll('[data-node]').forEach((g) => { const nd = T.byId[g.dataset.node]; if (!nd) return; const c = 'node ' + nd.kind + ' ' + nodeState(nd) + (sky.sel === g.dataset.node ? ' sel' : ''); if (g.getAttribute('class') !== c) g.setAttribute('class', c); });
  svg.querySelectorAll('line[data-a]').forEach((l) => { const a = starHas(l.dataset.a), b = starHas(l.dataset.b); const c = back && !nightFound(CONSTELLATIONS[T.byId[l.dataset.a].b].id) ? 'unseen' : (l.classList.contains('root') ? 'root ' : '') + (a && b ? 'lit' : a || b || l.classList.contains('root') ? 'half' : ''); if (l.getAttribute('class') !== c) l.setAttribute('class', c); });
  const ring = svg.querySelector('.sel-ring'), n = sky.sel && T.byId[sky.sel];
  if (back) svg.querySelectorAll('[data-cname]').forEach((x) => { const C = CONSTELLATIONS.find((c) => c.id === x.dataset.cname), v = nightFound(C.id) ? C.name.toUpperCase() : '?'; if (x.textContent !== v) x.textContent = v; });
  if (n) { ring.setAttribute('cx', n.x); ring.setAttribute('cy', n.y); ring.setAttribute('r', n.kind === 'crown' ? 44 : n.kind === 'keystone' ? 28 : n.kind === 'notable' ? 20 : 15); } else ring.setAttribute('r', 0);
  const info = $('sky-info');
  if (!n) { info.innerHTML = '<span class="muted">Tap a star to see what it does. Drag to move, pinch or scroll to zoom.</span>'; return; }
  const st = nodeState(n), B = chartGroups()[n.b];
  if (st === 'locked unseen') {
    info.innerHTML = `<div class="si-main"><div class="si-kind">In pencil, in Wil's hand</div><div class="si-name">“${esc(B.riddle)}”</div><div class="small muted">${fmt(Math.min(B.goal, nightCount(B)))} of ${fmt(B.goal)}</div></div>`;
    return;
  }
  if (back && n.kind === 'crown' && st === 'own') { oilInfo(info); return; }
  const why = st === 'own' ? 'Bought' : st.indexOf('open') === 0 ? '' : n.kind === 'crown' ? `Opens when all ${T.size} stars are bought (${back ? nightStars() : treeCount()}/${T.size})` : n.last ? `Light the other ten first (${nightStarsOf(B.id)}/10)` : 'Buy a star next to it first';
  info.innerHTML = ink(`<div class="si-main"><div class="si-kind" style="color:${nodeColor(n)}">${TREE_KIND[n.kind]}${B ? ' · ' + esc(B.name) : ''}</div><div class="si-name">${esc(n.name)}</div><div class="si-fx">${esc(treeFxText(n.fx))}</div>${why ? `<div class="small muted">${why}</div>` : ''}</div>
    ${st === 'own' ? '<span class="check">✓</span>' : `<button class="btn buy" id="sky-buy" ${st === 'open afford' ? '' : 'disabled'}>${starCost(n)} <small>note${starCost(n) > 1 ? 's' : ''}</small></button>`}`);
  const b = $('sky-buy');
  if (b) b.addEventListener('click', () => {
    if (!(back ? buyNight(n.id) : buyNode(n.id))) { sfx('error'); return; }
    sfx(n.kind === 'small' ? 'buy' : 'gild'); buzz(20);
    if (n.kind === 'keystone') { confetti(80); toast(back ? `${B.name} is finished. ${treeFxText(n.fx)}.` : `Keystone: ${n.name}. ${treeFxText(n.fx)}.`, back ? '🌙' : '💰'); }
    // hop to a neighbour that just opened, so buying a chain is tap, tap, tap
    const next = n.links.map((l) => T.byId[l]).find((m) => starOpen(m.id)) || (back && n.b >= 0 ? T.nodes.find((m) => m.b === n.b && starOpen(m.id)) : null);
    if (next && n.kind !== 'crown') sky.sel = next.id;
    if (back ? nightOpen('n-lantern') : treeOpen('crown')) sky.sel = back ? 'n-lantern' : 'crown';
    save(); renderAll();
  });
}
// The lit lantern takes oil, without an end
function oilInfo(info) {
  const l = state.night.oil, c = oilCost();
  info.innerHTML = ink(`<div class="si-main"><div class="si-kind">The lantern</div><div class="si-name">Wil's Lantern</div><div class="si-fx">${l} flask${l === 1 ? '' : 's'} of oil: all income ×${fmt(Math.pow(NIGHT_OIL.income, l))}. The next one: ×${NIGHT_OIL.income} more.</div></div><button class="btn buy" id="sky-oil" ${state.notes >= c ? '' : 'disabled'}>${c} <small>notes</small></button>`);
  $('sky-oil').addEventListener('click', () => { if (buyOil()) { sfx('gild'); buzz(20); save(); renderAll(); } else sfx('error'); });
}
function flipChart(side = sky.side === 'back' ? 'front' : 'back') {
  sky.side = side; sky.sel = null; sky.cx = 0; sky.cy = skyRest(); sky.scale = 0; sky.built = false;
  feat('flips'); sfx('card');
  renderBank();
  if (!settings.reduceMotion) { const el = $('sky'); el.classList.remove('flip'); void el.offsetWidth; el.classList.add('flip'); }
}
// The first time: the extra star comes off, and the chart turns over
async function turnChart() {
  if (!nightSeen()) return;
  sfx('gild');
  if (!(await modal({ title: '', body: nightLetter('The star too many', 'The chart', ['This one was never on the chart. You put a finger on it and it moves. It is not a star at all. It is a pinhole, and there is light coming through it from the other side.']), ok: 'Turn it over', cancel: 'Leave it' }))) return;
  if (!openNight()) return;
  save(); flipChart('back'); confetti(120);
  sky.sel = 'n-gull-0'; renderAll();
}
const nightLetter = (title, from, text) => `<div class="letter"><div class="letter-head"><span class="letter-n">After hours</span><span class="letter-from">${esc(from)}</span></div><h2 class="letter-title">${esc(title)}</h2>${text.map((t) => `<p>${esc(t)}</p>`).join('')}</div>`;
hooks.night = (list) => {
  if (list.some((C) => C.count)) toast(list.length > 1 ? `${list.length} pictures appeared on the back of the chart` : `${list[0].name} appeared on the back of the chart`, '🌙');
  if (tab === 'bank') renderBank();
};
hooks.lantern = () => setTimeout(showLantern, 600);
// The list under the back of the chart: what was found, what is still a riddle, and Wil's notes
function nightListHtml() {
  return `<div class="night-list">${CONSTELLATIONS.map((C) => {
    const found = nightFound(C.id), n = nightStarsOf(C.id), done = nightDone(C.id);
    return `<div class="night-row ${found ? '' : 'unseen'} ${done ? 'done' : ''}" style="--c:${C.color}"><div class="night-row-h"><b>${found ? esc(C.name) : '?'}</b><small>${found ? `${n}/11${done ? ' ✓' : ''}` : `${fmt(Math.min(C.goal, nightCount(C)))}/${fmt(C.goal)}`}</small></div>
      <p>${found ? esc(C.note) : `“${esc(C.riddle)}”`}</p>${found ? `<small class="muted">Finished: ${esc(treeFxText(C.last))}, and the casino card ${done ? esc(specById(C.card).name) : '?'}</small>` : ''}</div>`;
  }).join('')}</div>`;
}
// Phones: the chart ends just above the tab bar, so the card of the star you tap (at its lower edge) is always in view
function fitSky() {
  const el = $('sky');
  if (window.innerWidth > 640) { if (el.style.height) el.style.height = ''; return; }
  const h = Math.max(300, Math.floor(pageBottom() - (el.getBoundingClientRect().top + window.scrollY) - 14)) + 'px';
  if (el.style.height !== h) el.style.height = h;
}
// Scrolled up or a very small screen: bring the card into view after a tap on a star
function showStarCard() {
  const over = $('sky-info').getBoundingClientRect().bottom + 10 - pageBottom();
  if (over > 0) window.scrollBy(0, over);
}
function renderBank() {
  const p = $('panel-bank');
  if (!p.querySelector('#sky')) { p.innerHTML = '<div class="sky-head" id="sky-head"></div><div class="sky" id="sky"></div><div class="sky-legend" id="sky-legend"></div><div id="night-list"></div><div id="bank-top"></div>'; sky.built = false; }
  const can = canBreak(), need = bankNeed(), digits = Math.log10(Math.max(1, state.earned || 0));
  const grow = Math.round(Math.log10(BANK.growth));
  let html = '';
  if (nightDone('lantern')) html += `<div class="hero-card won-card"><div><h2>Every light is on</h2><p>${NIGHT.size} people on two shores, and you. Wil's lantern has burned since ${new Date(state.night.lantern).toLocaleDateString()}.</p></div><div class="hero-side"><button id="lantern-again" class="btn">See it again</button></div></div>`;
  if (state.won) html += `<div class="hero-card won-card"><div><h2>You own the bank</h2><p>Every star is yours and the centre is lit.${nightSeen() ? ' Dot has counted them twice, though, and she keeps ending up with one too many.' : ''} The game is won (${new Date(state.won).toLocaleDateString()}). Play on as long as you like.</p></div><div class="hero-side"><button id="won-again" class="btn">See the ending</button></div></div>${pierHtml()}`;
  html += `<div class="hero-card bankbreak"><div><h2>Break the Bank</h2><p>Earn ${fmt(need)} coins in one run and the bank can't hold it. Breaking it resets everything a smelt does, plus your gold, the vault and High Stakes, and the smelt price starts low again. You get Bank Notes for the Bank Tree: ${BANK.base || 1}, plus 1 for every ${BANK.digits} digits past the line${BANK.maxExtra ? ` (up to +${BANK.maxExtra})` : ''}${treeFx('notes') ? `, plus ${treeFx('notes')} from the tree` : ''}. Each break moves the line ${grow} digit${grow === 1 ? '' : 's'} further.</p>
    <div class="progress"><i style="width:${Math.min(100, (100 * digits) / Math.log10(need))}%"></i></div><p class="small muted">This run: ${fmt(state.earned || 0)} / ${fmt(need)} coins${state.stats.breaks ? ` · broken ${state.stats.breaks}×` : ''}</p></div>
    <div class="hero-side"><div class="big-num">${can ? '+' + notesFor() : '—'}</div><div class="small muted">${can ? 'bank notes' : 'not yet'}</div><button id="break" class="btn primary big" ${can ? '' : 'disabled'}>Break it</button>
    ${settings.adOffers !== false && breakAdReady() ? `<button class="btn ad-offer" id="break-ad">📺 Ad: +${notesFor() + CONFIG.breakAd.notes} notes</button><div class="small muted">${CONFIG.breakAd.perDay - (adUses().brk || 0)} of ${CONFIG.breakAd.perDay} left today</div>` : ''}</div></div>`;
  const top = $('bank-top'), inked = ink(html);
  if (top.dataset.h !== inked) {
    top.dataset.h = inked; top.innerHTML = inked;
    if ($('lantern-again')) $('lantern-again').addEventListener('click', showLantern);
    if ($('won-again')) $('won-again').addEventListener('click', showWon);
    top.querySelectorAll('[data-pier]').forEach((b) => b.addEventListener('click', () => nextPier(b.dataset.pier)));
    const doBreak = async (viaAd) => {
      if (!canBreak()) return;
      if (!(await modal({ title: 'Break the bank?', body: `<p>Chips, the chip shop, gold, ${treeFx('keepVault') ? '' : 'the vault, '}${treeFx('keepStakes') ? '' : 'High Stakes, '}Foundry Paths, the flock and your run reset.</p><p>You get <b>${fmt(notesFor() + (viaAd ? CONFIG.breakAd.notes : 0))} Bank Notes</b> for the Bank Tree. The chip ladder, gems, mastery, album, trophies and achievements stay. The next break needs ${fmt(bankNeed() * BANK.growth)} coins.</p>`, ok: 'Break it', cancel: 'Not yet' }))) return;
      let watched = false;
      if (viaAd) {
        watched = await playAd('the extra Bank Note', 'brk');
        if (watched === null) { flash('No ad available right now. Try again in a minute.'); return; }
        if (!watched) return;
      }
      const res = breakBank(watched);
      if (!res) return;
      sfx('jackpot'); confetti(250); shown = []; machineKey = '';
      bigWin('BANK BROKEN', `+${fmt(res.notes)} Bank Note${res.notes > 1 ? 's' : ''}`, 0);
      save(); scheduleSpin(); renderAll();
    };
    $('break').addEventListener('click', () => doBreak(false));
    if ($('break-ad')) $('break-ad').addEventListener('click', () => doBreak(true));
  }
  if (sky.side === 'back' && !state.night) sky.side = 'front';
  const back = isBack();
  const head = back ? `<h3>The back of the chart <small class="muted">${nightStars()}/${NIGHT.size} lights · you have ${fmt(state.notes)} Bank Note${state.notes === 1 ? '' : 's'} · kept forever, on every pier</small></h3>` : `<h3>Bank Tree <small class="muted">${treeCount()}/${TREE.size} stars · you have ${fmt(state.notes)} Bank Note${state.notes === 1 ? '' : 's'} · kept forever</small></h3>`;
  const legend = back ? '' : TREE_BRANCHES.map((B, i) => `<span><i style="background:${B.color}"></i>${esc(B.name)} <b>${treeBranchCount(i)}/50</b> <small class="muted">${esc(B.blurb)}</small></span>`).join('');
  if ($('sky-legend').dataset.h !== legend) { $('sky-legend').dataset.h = legend; $('sky-legend').innerHTML = legend; }
  if ($('sky-head').dataset.h !== head) { $('sky-head').dataset.h = head; $('sky-head').innerHTML = head; }
  const list = back ? nightListHtml() : '', nl = $('night-list');
  if (nl.dataset.h !== list) { nl.dataset.h = list; nl.innerHTML = list; }
  fitSky();
  if (!sky.built || sky.key !== skyKey()) buildSky();
  skyView();
  renderSkyState();
}
// After the win: the next pier, with one rule that stays forever
function pierHtml() {
  const left = pierRulesLeft(), n = pierCount() + 2;
  return `<div class="card pier"><h3>Pier ${n} <small class="muted">whenever you like</small></h3>
    <p class="small">There is a dark pier across the bay, and Harlan knows who has the key. You start there with an empty machine and one rule that stays yours for good.</p>
    <div class="pier-rules">${left.length ? left.map((r) => `<button class="pier-rule" data-pier="${r.id}"><b>${r.name}</b><small>${r.desc}</small></button>`).join('') : '<button class="pier-rule" data-pier=""><b>Open the next pier</b><small>You have every rule already</small></button>'}</div>
    <p class="small muted">Comes along: achievements and their bonuses, story, collection, looks, crowns and crown upgrades, saved decks${state.night ? ', the back of the chart' : ''}. Starts over: everything else, the Bank Tree too.</p></div>`;
}
// Another save took over (import, reset, next pier): forget everything the screen remembers of the old one
function freshScreen() {
  shown = []; machineKey = ''; spinLog = []; shownMoney = state.money;
  gemSel = []; wagerPick = null; wheelLast = ''; deckShown = null; deckSeen = false; achWait = []; toastHeld = {}; cashDone = 0; pickBack0 = null;
  sky.built = false; sky.side = 'front'; sky.sel = null; sky.scale = 0;
  for (const k of Object.keys(lastMs)) delete lastMs[k];
  for (const k of Object.keys(lastSub)) delete lastSub[k];
  applySkin(); buildWheel();
}
async function nextPier(id) {
  const r = PIER_RULES.find((x) => x.id === id), n = pierCount() + 2;
  if (!(await modal({ title: `Open pier ${n}?`, body: `${r ? `<p><b>${r.name}</b>: ${r.desc}. Yours forever.</p>` : ''}<p>Coins, chips, gold, the vault, gems, the wheel, challenges, your album and the Bank Tree start over. This can't be undone.</p>`, ok: 'Open it', cancel: 'Stay here', danger: true }))) return;
  if (!openPier(id || null)) return;
  freshScreen();
  sfx('jackpot'); confetti(200);
  save(); scheduleSpin(); switchTab('machine');
  bigWin(`PIER ${n}`, r ? r.name : 'The lights come on', 0);
}
// The ending: buying the centre star
// Both endings: one at a time, and Escape or the phone's back button closes them
const endingOpen = () => document.querySelector('.won-screen');
function showLantern() {
  if (endingOpen()) return;
  const ov = document.createElement('div');
  ov.className = 'won-screen lantern-screen';
  let lights = '';
  for (const n of NIGHT.nodes) if (n.b >= 0) lights += `<circle cx="${(50 + n.x / 13).toFixed(1)}%" cy="${(50 + n.y / 13).toFixed(1)}%" r="${n.last ? 3 : 1.8}" fill="${CONSTELLATIONS[n.b].color}" style="animation-delay:${(0.02 * NIGHT.nodes.indexOf(n)).toFixed(2)}s"/>`;
  ov.innerHTML = `<svg class="won-stars" aria-hidden="true">${lights}</svg>` + ink(`<div class="won-inner"><div class="won-kicker">After hours</div><h1>EVERY LIGHT<br>IS ON</h1>
    ${NIGHT_ENDING.map((t) => `<p>${esc(t)}</p>`).join('')}
    <div class="won-stats"><div><b>${NIGHT.size}</b><small>lights</small></div><div><b>${pierCount() + 1}</b><small>pier${pierCount() ? 's' : ''}</small></div><div><b>${fmt(NIGHT_COUNTS.breaks())}</b><small>banks broken</small></div></div>
    <p class="small">The lantern burns on oil now. Bank Notes will do.</p>
    <button class="btn primary big" id="won-close">Stay a while</button></div>`);
  document.body.appendChild(ov);
  sfx('jackpot'); confetti(300); buzz(120);
  ov.querySelector('#won-close').addEventListener('click', () => { ov.remove(); renderAll(); });
}
function showWon() {
  if (endingOpen()) return;
  const ov = document.createElement('div');
  ov.className = 'won-screen';
  const played = Math.max(0, (Date.now() - (state.created || Date.now())) / 1000);
  const ach = typeof ACHIEVEMENTS !== 'undefined' ? ACHIEVEMENTS.filter((a) => state.ach && state.ach[a.id]).length : 0;
  let seed = 11, stars = ''; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 160; i++) stars += `<circle cx="${(r() * 100).toFixed(1)}%" cy="${(r() * 100).toFixed(1)}%" r="${(0.5 + r() * 1.6).toFixed(1)}" fill="${r() < 0.15 ? '#e0a412' : '#dfe6ff'}" opacity="${(0.2 + r() * 0.6).toFixed(2)}"/>`;
  ov.innerHTML = `<svg class="won-stars" aria-hidden="true">${stars}</svg>` + ink(`<div class="won-inner"><div class="won-kicker">The Lucky Gull</div><h1>YOU OWN<br>THE BANK</h1>
    <p>Two hundred stars, one centre. The bank on the high street is yours now, vault, ledgers and all. You won the game.</p>
    <div class="won-stats"><div><b>${fmtTime(played)}</b><small>since your first spin</small></div><div><b>${fmt(state.stats.breaks || 0)}</b><small>banks broken</small></div><div><b>${fmt(state.stats.smelts)}</b><small>smelts</small></div><div><b>${fmt(state.stats.cashouts)}</b><small>cash-outs</small></div><div><b>${fmt(state.stats.spins)}</b><small>spins</small></div>${ach ? `<div><b>${ach}</b><small>achievements</small></div>` : ''}</div>
    <p class="small">Play on as long as you like. When you are ready, a dark pier across the bay is waiting in Prestige › Bank.</p>
    <button class="btn primary big" id="won-close">Keep playing</button></div>`);
  document.body.appendChild(ov);
  sfx('jackpot'); confetti(300); buzz(120);
  ov.querySelector('#won-close').addEventListener('click', () => { ov.remove(); renderAll(); });
}

function gemTile(g, extra = '') {
  const t = FORGE.tiers[g.tier];
  return `<div class="gem ${gemSel.includes(g.id) ? 'sel' : ''} ${extra}" data-gem="${g.id}" ${extra === 'in' ? '' : `role="button" tabindex="0" aria-pressed="${gemSel.includes(g.id)}"`} style="--tier:${t.color}">
    <div class="gem-top">${gemSvg(g.type)}<div><b style="color:${t.color}">${t.name}</b><div class="small">${GEM_TYPES[g.type].name}</div></div></div>
    <div class="small">${esc(GEM_TYPES[g.type].desc(t.lvl))}</div><div class="small muted">✦ ${TRAITS[g.trait].name}: ${esc(TRAITS[g.trait].desc(traitValue(g)))}</div></div>`;
}
// Everything you can do with the gem you tapped last, right under it
function gemActs(g) {
  const sel = gemSel.map(findGem).filter(Boolean), one = sel.length === 1;
  const lines = state.rows.map((_, r) => { const s = state.sockets[r]; return `<button class="btn small gem-put" data-put="${r}" aria-label="Put in payline ${r + 1}${s ? `, now ${esc(gemName(s))}` : ', empty'}">${r + 1}${s ? gemSvg(s.type, 'sm') : ''}</button>`; }).join('');
  return `<div class="gem-acts">${one ? `<div class="small"><b>Put in payline</b></div><div class="row-btns">${lines}</div>` : ''}
    <div class="row-btns"><button class="btn small" id="merge" ${canMerge(gemSel) ? '' : 'disabled'}>Merge (${sel.length}/${FORGE.mergeCount})</button>${one ? `<button class="btn small" id="gem-break">Break (+${FORGE.breakRefund * Math.pow(FORGE.mergeCount, g.tier)} 💠)</button>` : ''}</div></div>`;
}
function renderGems() {
  const full = state.gems.length >= chestSize();
  let html = `<div class="hero-card slim"><div><h2>Gems</h2><p>Cut gem shards (💠, from jackpots and the wheel's zero) into gems. Each gem boosts its payline and has a random trait that boosts your whole machine while socketed.
    Merge ${FORGE.mergeCount} gems of the same type and tier into one of the next tier (${FORGE.tiers.map((t) => t.name).join(' → ')}); the best trait carries over.</p>
    <div class="row-btns">${Object.entries(GEM_TYPES).map(([k, t]) => `<button class="btn" data-cut="${k}" ${state.shards < FORGE.cutCost || full ? 'disabled' : ''}>${gemSvg(k, 'sm')} Cut ${t.name} · ${FORGE.cutCost} 💠</button>`).join('')}
    <button class="btn" id="automerge">🔥 Merge all</button></div></div></div>`;
  gemSel = gemSel.filter(findGem);
  html += `<div class="gem-bar"><h3>Sockets</h3><button class="btn small primary" id="gem-best" ${state.gems.length ? '' : 'disabled'}>Socket best for income</button></div><div class="sockets">`;
  for (let r = 0; r < rowCap(); r++) {
    const g = state.sockets[r];
    html += `<div class="sock-slot"><div class="small muted">Payline ${r + 1}${state.rows[r] ? '' : ' (locked)'}</div>${g ? gemTile(g, 'in') : '<div class="gem empty">empty</div>'}
      ${g ? `<div class="row-btns"><button class="btn small" data-out="${r}" ${full ? 'disabled' : ''}>Remove</button></div>` : ''}</div>`;
  }
  html += `</div><h3>Gem chest <small class="muted">${state.gems.length}/${chestSize()}</small></h3>
    <p class="small muted">Tap a gem to socket, merge or break it. Tap three matching ones to merge them.</p><div class="gem-grid">`;
  const sorted = [...state.gems].sort((a, b) => b.tier - a.tier || a.type.localeCompare(b.type) || traitValue(b) - traitValue(a));
  html += sorted.map((g) => (g.id === gemSel[gemSel.length - 1] ? `<div class="gem-open">${gemTile(g)}${gemActs(g)}</div>` : gemTile(g))).join('') || '<p class="muted">Your chest is empty.</p>';
  const p = $('panel-gems');
  p.innerHTML = ink(html + '</div>');
  const done = () => { save(); renderGems(); };
  p.querySelectorAll('[data-cut]').forEach((b) => b.addEventListener('click', () => { const g = cutGem(b.dataset.cut); if (g) { sfx('gild'); flash(`Cut: ${gemName(g)}`); done(); } }));
  p.querySelectorAll('[data-put]').forEach((b) => b.addEventListener('click', () => { if (socketGem(+b.dataset.put, gemSel[0])) { gemSel = []; sfx('buy'); done(); } }));
  p.querySelectorAll('[data-out]').forEach((b) => b.addEventListener('click', () => { if (unsocket(+b.dataset.out)) done(); }));
  p.querySelectorAll('.gem-grid .gem[data-gem]').forEach((el) => { el.addEventListener('keydown', (e) => { if (e.key === 'Enter') el.click(); }); el.addEventListener('click', () => {
    const id = +el.dataset.gem, top = el.getBoundingClientRect().top;
    if (gemSel.includes(id)) gemSel = gemSel.filter((x) => x !== id); else { gemSel.push(id); if (gemSel.length > FORGE.mergeCount) gemSel.shift(); }
    renderGems();
    // The buttons under the previous gem folded away: keep the tapped one under the finger
    const now = p.querySelector(`.gem-grid [data-gem="${id}"]`);
    if (now) window.scrollBy(0, now.getBoundingClientRect().top - top);
  }); });
  $('gem-best').addEventListener('click', () => { const n = socketBest(); gemSel = []; flash(n ? `${n} gem${n === 1 ? '' : 's'} moved into place` : 'Your best gems are already in'); if (n) sfx('gild'); done(); });
  $('automerge').addEventListener('click', () => { const n = autoMerge(); gemSel = []; flash(n ? `Merged ${n} time${n > 1 ? 's' : ''}` : 'No three matching gems to merge'); if (n) sfx('gild'); done(); });
  if ($('merge')) $('merge').addEventListener('click', () => { const g = mergeGems(gemSel); if (g) { gemSel = [g.id]; sfx('gild'); flash(`Merged: ${gemName(g)}`); done(); } });
  if ($('gem-break')) $('gem-break').addEventListener('click', async () => {
    const g = findGem(gemSel[0]); if (!g) return;
    if (g.tier > 0 && !(await modal({ title: `Break ${gemName(g)}?`, body: `<p>You get ${FORGE.breakRefund * Math.pow(FORGE.mergeCount, g.tier)} gem shards back.</p>`, ok: 'Break', cancel: 'Keep' }))) return;
    breakGem(g.id); gemSel = []; done();
  });
}

// Prize wheel
function buildWheel() {
  buildPocketMap();
  const svg = $('wheel-svg');
  if (!svg) return;
  const R = 150, cx = 160, cy = 160, n = 37;
  let out = `<circle cx="${cx}" cy="${cy}" r="${R + 8}" fill="#211c16"/>`;
  WHEEL_ORDER.forEach((num, i) => {
    const a0 = ((i - 0.5) / n) * Math.PI * 2 - Math.PI / 2, a1 = ((i + 0.5) / n) * Math.PI * 2 - Math.PI / 2;
    const p = (a, r) => `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
    const prize = num === 0 ? null : PRIZES.find((z) => z.id === pocketMap[num]);
    const col = num === 0 || inC('closed') ? (num === 0 ? '#2e7d4f' : '#444') : prize.color;
    out += `<path d="M${cx},${cy} L${p(a0, R)} A${R},${R} 0 0 1 ${p(a1, R)} Z" fill="${col}" stroke="#211c16" stroke-width="2"/>`;
    const am = (a0 + a1) / 2;
    out += `<text x="${cx + (R - 16) * Math.cos(am)}" y="${cy + (R - 16) * Math.sin(am)}" fill="#fff" font-size="10" font-weight="700" text-anchor="middle" dominant-baseline="middle" transform="rotate(${(am * 180) / Math.PI + 90} ${cx + (R - 16) * Math.cos(am)} ${cy + (R - 16) * Math.sin(am)})">${num}</text>`;
    { const ic = INK[num === 0 ? '💠' : prize.icon] || INK[(prize.icon || '').replace(/\uFE0F/g, '')] || 'e-spark';
      out += `<use href="#${ic}" x="${cx + (R - 42) * Math.cos(am) - 6}" y="${cy + (R - 42) * Math.sin(am) - 6}" width="12" height="12" style="color:#211c16"/>`; }
  });
  out += `<circle cx="${cx}" cy="${cy}" r="34" fill="#e0a412" stroke="#211c16" stroke-width="4"/><circle cx="${cx}" cy="${cy}" r="9" fill="#211c16"/>`;
  svg.innerHTML = out;
  svg.style.transform = `rotate(${wheelAngle}deg)`;
}
function renderWheel() {
  const open = wheelOpen(), n = Math.min(spinsPerTurn(), Math.max(1, state.wheelSpins));
  const p = pockets();
  let html = `<div class="wheel-layout"><div class="wheel-col"><div class="wheel-wrap"><div class="pointer"></div><div class="wheel-shadow"><svg id="wheel-svg" viewBox="0 0 320 320"></svg></div></div>
    <div class="wheel-status"><b>${fmt(state.wheelSpins)}</b> spin${state.wheelSpins === 1 ? '' : 's'} saved${lvl(state.tokenShop, 'multi') ? ` · Multi-spin ${Math.round(multiShare() * 1000) / 10}%` : ''} · <span id="wheel-next"></span></div>
    <div class="row-btns center"><button id="spin-wheel" class="btn primary big" ${!open || wheelBusy || state.wheelSpins < 1 ? 'disabled' : ''}>${n > 1 ? `Spin ×${n}` : 'Spin the wheel'}</button>
    ${lvl(state.tokenShop, 'auto') ? `<button id="auto-wheel" class="btn">${state.autoWheel ? '🤖 Auto: on' : '🤖 Auto: off'}</button>` : ''}</div>
    <div id="wheel-result" class="wheel-result">${esc(wheelLast)}</div></div><div class="wheel-side">
    <h3>Prizes</h3><div class="prizes">${PRIZES.map((z) => `<div class="kv"><span><i class="dot" style="background:${z.color}"></i>${z.icon} ${z.name} <small class="muted">${p[z.id]} pockets</small></span><b>${esc(z.desc(prizeStrength(z.id)))}</b></div>`).join('')}
    <div class="kv"><span><i class="dot" style="background:#2e7d4f"></i>💠 Zero</span><b>1 gem shard</b></div></div>
    <p class="small muted">Wheel spins arrive over time (one every ${fmtTime(wheelSecs())}) and every card draw and jackpot adds one. Every spin pays. Save up as many as you like, but unspent spins are gone at your next cash-out.</p>
    <h3>Token shop <small class="muted">you have ${fmt(state.tokens)} tokens</small></h3>${buyBar('token-all', canBuyAny('tokenShop', TOKEN_SHOP, 'tokens'))}${shopHtml(TOKEN_SHOP, 'tokenShop', 'tokens', 'tokens', chipMode())}</div></div>`;
  const panel = $('panel-wheel');
  panel.innerHTML = ink(html);
  buildWheel();
  $('spin-wheel').addEventListener('click', doWheel);
  if ($('auto-wheel')) $('auto-wheel').addEventListener('click', () => { state.autoWheel = !state.autoWheel; save(); renderWheel(); });
  wireShop(panel, TOKEN_SHOP, chipMode());
  wireBuyBar(panel, 'token-all', () => buyAllShop('tokenShop', TOKEN_SHOP, 'tokens'));
  updateWheelStatus();
}
function updateWheelStatus() {
  const el = $('wheel-next');
  if (!el) return;
  el.textContent = !wheelOpen() ? (inC('closed') ? 'locked in this challenge' : `opens after ${GATES.wheelCashouts} cash-outs`) : `next in ${fmtTime(wheelSecs() - state.wheelTimer)}`;
}
function doWheel() {
  if (wheelBusy) return;
  const res = spinWheel();
  if (!res) return;
  wheelBusy = true;
  const idx = WHEEL_ORDER.indexOf(res.number);
  const target = -(idx * 360) / 37;
  const svg = $('wheel-svg');
  const quick = tab !== 'wheel' || reducedMotion();
  const turns = quick ? 0 : 4;
  wheelAngle = wheelAngle - (((wheelAngle - target) % 360) + 360) % 360 + 360 * turns;
  if (svg) { svg.style.transition = quick ? 'none' : 'transform 3.2s cubic-bezier(.12,.7,.15,1)'; svg.style.transform = `rotate(${wheelAngle}deg)`; }
  if (!quick) { let t = 0; const iv = setInterval(() => { sfx('tick'); if (++t > 18) clearInterval(iv); }, 150); }
  setTimeout(() => {
    wheelBusy = false;
    sfx('win', 8);
    const label = `${res.number === 0 ? '💠 Zero' : `${res.prize.icon} ${res.prize.name}`} (${res.number})${res.n > 1 ? ` ×${res.n}` : ''}: ${res.text}`;
    wheelLast = label;
    if (tab !== 'wheel') flash(`🎡 ${label}`);
    save();
    if (tab === 'wheel') renderWheel();
  }, quick ? 60 : 3300);
}
function autoWheelTick() {
  if (lvl(state.tokenShop, 'auto') && state.autoWheel && !wheelBusy && state.wheelSpins >= 1 && wheelOpen()) doWheel();
}

// Regular's bonus: every daily bonus ever collected, the permanent chip bonus it gives and the next card on the way
function regularsHtml() {
  const n = dailyTotal();
  const next = ACHIEVEMENTS.find((a) => a.cat === 'daily' && a.id.indexOf('dtot') === 0 && !state.ach[a.id]);
  const card = SPECIALS.find((sp) => sp.unlock.daily && !specUnlocked(sp));
  const pct = next ? Math.min(100, (100 * n) / next.goal) : 100;
  return `<div class="tile regulars"><div class="tile-title">Regular's bonus <b>daily bonus ×${dailyMult().toFixed(1)}</b></div>
    <div class="small">${fmt(n)} daily bonus${n === 1 ? '' : 'es'} collected in total · ${fmt((state.daily && state.daily.weeks) || 0)} full week${(state.daily && state.daily.weeks) === 1 ? '' : 's'}. Every bonus you claim makes the next ones ${CONFIG.dailyGrow}× bigger, for good: it stays through every reset.</div>
    ${next ? `<div class="progress"><i style="width:${pct.toFixed(1)}%"></i></div><div class="small muted">Next: ${esc(next.name)} at ${fmt(next.goal)}${next.reward && next.reward.card ? ` · unlocks the casino card ${esc(specById(next.reward.card).name)}` : ''}</div>` : '<div class="small muted">Every Regulars achievement earned.</div>'}
    ${card && !(next && next.reward && next.reward.card === card.id) ? `<div class="small muted">Next casino card: ${esc(card.name)} at ${fmt(card.unlock.daily)}</div>` : ''}</div>`;
}

function renderRewards() {
  const ready = dailyReady();
  const today = ready ? dailyStreakDay() : (state.daily.streak - 1) % DAILY.length;
  let html = `<div class="hero-card slim"><div><h2>Daily bonus</h2><p>A free bonus every day, ×${dailyMult().toFixed(1)} from your Regular's bonus. Consecutive days get better; skip a day and the streak starts over. After claiming, an optional ad doubles it. Streak: ${state.daily.streak} day${state.daily.streak === 1 ? '' : 's'}.</p>
    <div class="daily">${DAILY.map((d, i) => `<div class="day ${i < today || (!ready && i === today) ? 'got' : i === today ? 'now' : ''}"><div class="small muted">Day ${i + 1}</div><div class="day-icon">${d.icon}</div><div class="small">${esc(d.text(dailyMult()))}</div></div>`).join('')}</div>
    ${ready ? `<button id="claim" class="btn primary big">Claim: ${esc(dailyNextText())}</button>`
    : dailyDoubleReady() && settings.adOffers !== false ? `<button id="claim-dbl" class="btn primary big">📺 Watch an ad to get it again: ${esc(DAILY[state.daily.dbl.i].text(state.daily.dbl.m))}</button>`
    : '<button class="btn primary big" disabled>Come back tomorrow</button>'}</div></div>`;
  html += regularsHtml();
  html += '<h3>Events</h3><div class="grid-cards">';
  for (const e of eventsOn()) html += `<div class="tile on"><div class="tile-title">${e.icon} ${e.name}</div><div class="small">${e.desc}</div><div class="small muted">Active all day today</div></div>`;
  for (let k = 1; k <= 3; k++) {
    const d = dayFrom(k);
    html += `<div class="tile"><div class="tile-title">${d.toLocaleDateString('en-US', { weekday: 'long' })}</div><div class="small">${eventsOn(d).map((e) => `${e.icon} ${e.name}`).join(' + ')}</div></div>`;
  }
  const boosts = Object.keys(TROPHY_BOOSTS).filter((k) => trophyBoost(k) > 0).map((k) => TROPHY_BOOSTS[k](+trophyBoost(k).toFixed(2)));
  html += `</div><h3>Trophies <small class="muted">${trophyTotal()}/${trophyMax()} tiers${boosts.length ? ' · ' + boosts.join(', ') : ''}</small></h3><div class="grid-cards">`;
  for (const a of TROPHIES) {
    const n = state.trophies[a.id] || 0, next = a.tiers[n], cur = a.val();
    html += `<div class="tile ${n === a.tiers.length ? 'on' : ''}"><div class="tile-title">${n ? '🏅 ' : ''}${a.name} ${n ? ROMAN[n - 1] : ''}</div>
      <div class="pips">${a.tiers.map((t, i) => `<span class="pip ${i < n ? 'on' : ''}" title="${fmt(t)}"></span>`).join('')}</div>
      <div class="small">${next ? `Next: ${fmt(next)} ${a.what} (${fmt(cur)})` : 'All tiers done'}</div>
      <div class="progress"><i style="width:${next ? Math.min(100, (100 * cur) / next) : 100}%"></i></div><div class="small muted">Each tier: ${TROPHY_BOOSTS[a.boost](a.per)}</div></div>`;
  }
  const p = $('panel-rewards');
  p.innerHTML = ink(html + '</div>');
  if ($('claim')) $('claim').addEventListener('click', () => {
    const r = claimDaily(); if (r) { sfx('cash'); confetti(60); flash(`${r.reward.icon} Day ${r.day + 1}: ${r.text}`); save(); renderAll(); } });
  if ($('claim-dbl')) $('claim-dbl').addEventListener('click', async () => {
    if (!dailyDoubleReady()) return;
    const watched = await playAd('the second bonus', 'daily');
    if (watched === null) { flash('No ad available right now. Try again in a minute.'); return; }
    if (!watched) return;
    const text = doubleDaily(true); if (text) { sfx('jackpot'); confetti(80); buzz(60); bigWin('DOUBLED!', text, 0); save(); renderAll(); } });
}

// Achievements: one-time feats in categories; some pay a small reward, many are just for show
let achCat = 'all';
const bootAt = Date.now();
function renderAchievements() {
  const known = knownAch(), total = known.length, done = achCount();
  const nextMs = ACHIEVEMENTS.find((a) => a.cat === 'goal' && !state.ach[a.id]);
  const cats = ACH_CATS.filter((c) => !c.night || state.night).map((c) => {
    const list = ACHIEVEMENTS.filter((a) => a.cat === c.id);
    return { ...c, n: list.filter((a) => state.ach[a.id]).length, of: list.length };
  });
  const rows = achRowTotal();
  let html = `<div class="hero-card slim"><div><h2>Achievements</h2><p>One-time feats from every corner of the arcade. Every achievement gives a small bonus for good, through every reset; bonuses of the same kind add up. Secret ones show once you find them and give double. Every ${ACH_ROW.size} you earn within one category is a full row: +${Math.round(ACH_ROW.bonus * 100)}% income on top.</p>
    ${achPerkLines().length ? `<p class="small ach-totals"><b>Your bonuses:</b> ${achPerkLines().map(esc).join(' · ')}</p>` : ''}
    <div class="progress"><i style="width:${(100 * done) / total}%"></i></div><p class="small muted">${done} of ${total} earned · ${rows} full row${rows === 1 ? '' : 's'}: income +${Math.round(rows * ACH_ROW.bonus * 100)}%${nextMs ? ` · next milestone: ${esc(nextMs.name)} at ${nextMs.goal}` : ''}</p></div></div>
    <div class="ach-cats"><button class="chip-btn ${achCat === 'all' ? 'on' : ''}" data-achcat="all">All ${done}/${total}</button>${cats.map((c) => `<button class="chip-btn ${achCat === c.id ? 'on' : ''}" data-achcat="${c.id}">${esc(c.name)} ${c.n}/${c.of}${c.id !== 'goal' && c.n >= ACH_ROW.size ? ` <b>+${Math.floor(c.n / ACH_ROW.size)}%</b>` : ''}</button>`).join('')}</div>`;
  const shown = known.filter((a) => achCat === 'all' || a.cat === achCat)
    .map((a, i) => ({ a, i, got: !!state.ach[a.id] }))
    .sort((x, y) => (y.got - x.got) || x.i - y.i);
  html += '<div class="ach-list">' + shown.map(({ a, got }) => {
    const hidden = a.secret && !got;
    const cur = a.val ? Math.min(lifetime(a.val), a.goal) : 0;
    const bar = a.val && !got ? `<div class="progress thin"><i style="width:${Math.max(2, (100 * cur) / a.goal)}%"></i></div><div class="small muted">${fmt(cur)} / ${fmt(a.goal)}</div>` : '';
    return `<div class="ach ${got ? 'got' : ''} ${hidden ? 'hidden-ach' : ''}"><div class="ach-mark">${got ? '✓' : hidden ? '?' : ''}</div>
      <div class="ach-main"><div class="ach-name">${hidden ? 'Secret achievement' : esc(a.name)}</div><div class="small">${hidden ? 'Keep playing to find it.' : esc(a.desc)}</div>${hidden ? '' : bar}</div>
      ${!hidden ? `<div class="ach-reward small">${esc([achPerkText(a), a.reward ? achRewardText(a.reward) : ''].filter(Boolean).join(' + '))}</div>` : ''}</div>`;
  }).join('') + '</div>';
  const p = $('panel-achievements');
  p.innerHTML = html;
  p.querySelectorAll('[data-achcat]').forEach((b) => b.addEventListener('click', () => { achCat = b.dataset.achcat; renderAchievements(); }));
}

function renderGuide() {
  const w = rowWeights(0), tw = w.reduce((a, b) => a + b, 0);
  const lockTxt = (i) => { const n = symNeed(i) - state.stats.cashouts; return `${n} more cash-out${n === 1 ? '' : 's'}`; };
  const payRow = (i, name, val, odds) => (symOpen(i)
    ? `<div class="pay"><span class="pay-sym">${symSvg(i)}</span><span>${esc(name)}</span><b>${val}</b><small class="muted">${odds}</small></div>`
    : `<div class="pay locked"><span class="pay-sym">${symSvg(i)}</span><span>${esc(name)} <small class="muted">· locked</small></span><b>${val}</b><small class="muted">${lockTxt(i)}</small></div>`);
  let html = '<div class="guide"><div><h2>Symbols</h2><div class="paytable">' + CONFIG.symbols.map((s, i) => payRow(i, symName(i), symValue(i), `${(100 * w[i] / tw).toFixed(1)}%`)).join('')
    + payRow(WILD, 'Wild', 'any', pct(wildChance())) + payRow(SCATTER, 'Scatter', 'bonus', pct(scatterChance())) + `</div>
      ${symCount() < CONFIG.symbols.length || !symOpen(WILD) || !symOpen(SCATTER) ? '<p class="small muted">You start with four symbols. The others join your reels as you cash out, and stay forever.</p>' : ''}
      <p class="small muted">A line pays the sum of each reel's symbol value × reel power, times the combo, gem and income multipliers. 3+ scatters in one spin (all lines together) start free spins.</p></div>`;
  html += '<div><h2>Combos</h2><div class="hands">' + Object.entries(CONFIG.combos).filter(([k]) => k !== 'none').reverse().map(([, c]) => `<div class="kv"><span>${c.name}</span><b>×${c.mult}</b></div>`).join('') + '</div>'
    + `<p class="small muted">A straight is a run of neighbouring symbols, like ${[0, 1, 2, 3].map(symName).join('-')}. Five of the top symbol (${symName(6)}) is the Mega Jackpot.</p>
      <h2>How it works</h2><p class="small"><b>Run:</b> buy reels and levels, gild reels at their cap.<br><b>Cash Out:</b> from ${CONFIG.cashoutMinLevels} levels, trade the run for chips.<br>
      <b>Smelt:</b> after ${fmt(smeltNeed())} chips, melt everything into gold and a gem.<br><b>Cards:</b> gilding fills the card meter; your hand forms a poker hand.<br><b>Deck builder:</b> your deck holds at least 52 cards and has no upper limit. Swap weak number cards for casino cards (also copies) under Cards > Deck.<br>
      ${bankOpen() ? '<b>Break the Bank:</b> earn the bank\'s line in one run, break it for Bank Notes and spend them on the Bank Tree. Buy all 200 stars and the centre star opens: buying it wins the game. After that you can open a new pier with one rule that stays forever.<br>' : ''}
      <b>Offline:</b> your machine keeps earning (median of your last 10 spins) for up to ${offlineHours()} hours.<br>
      <b>Milestones:</b> every reel's power doubles at levels ${CONFIG.milestones.join(', ')} and every ${CONFIG.milestoneEvery} after that.<br>
      <b>Speed and luck:</b> chip upgrades on the Cash Out tab. Your first run starts on the lever; from the 3rd reel on the machine spins by itself.<br>
      <b>Keys:</b> Space = lever, B = buy all, G = gild all, 1–6 = tabs.</p></div>`;
  html += '<div><button class="btn" id="tut">Replay tutorial</button></div></div>';
  $('panel-guide').innerHTML = ink(html);
  $('tut').addEventListener('click', startTutorial);
}

// ---------------------------------------------------------------------------
// Story: letters pop up as chapters unlock; reread them in More > Story
// ---------------------------------------------------------------------------
const letterHtml = (ch, n) => `<div class="letter"><div class="letter-head"><span class="letter-n">Chapter ${n}</span><span class="letter-from">${esc(ch.from)}</span></div>
  <h2 class="letter-title">${esc(ch.title)}</h2>${ch.text.map((t) => `<p>${esc(t)}</p>`).join('')}</div>`;
let storyBusy = false;
// The Pier Gazette: a new line every 12 seconds on the Machine screen (Settings can hide it)
let gazetteAt = 0, gazetteLast = -1, gazetteTaps = [];
function gazetteTick(force) {
  const el = $('gazette');
  if (!el || typeof GAZETTE === 'undefined') return;
  const show = settings.gazette !== false && tab === 'machine' && !stripNews;
  el.classList.toggle('hidden', settings.gazette === false || tab !== 'machine');
  if (!show || (!force && Date.now() - gazetteAt < 12000)) return;
  const lines = gazetteLines();
  let i = rand(lines.length);
  if (lines.length > 1 && lines[i] === GAZETTE[gazetteLast]) i = (i + 1) % lines.length;
  gazetteLast = GAZETTE.indexOf(lines[i]);
  const need = stripShow(`<b>Pier Gazette</b> ${esc(state.stats.spins < 20 ? 'Lights on at the old arcade. Somebody found the key.' : lines[i].t)}`);
  gazetteAt = Date.now() + Math.max(0, need - 12000);
}
async function storyTick() {
  if (storyBusy || $('modal').classList.contains('show') || state.offer || document.hidden) return;
  const ch = storyNext();
  if (!ch) return;
  storyBusy = true;
  markStory(ch.id); save();
  sfx('card');
  if (settings.storyPopups === false) { storyBusy = false; updateTabs(); toast(`New letter: ${ch.title}`, '✉️', 'story'); return; }
  await modal({ title: '', body: letterHtml(ch, state.story.indexOf(ch.id) + 1), ok: ch.id === 'key' ? 'Pull the lever' : 'Keep playing' });
  storyBusy = false;
  updateTabs();
}
function renderStory() {
  // Chapters are numbered in the order you read them, so the numbers never skip
  const read = (state.story || []).map((id) => STORY.find((c) => c.id === id)).filter(Boolean);
  let html = `<div class="hero-card slim"><div><h2>The Lucky Gull</h2><p>${read.length} of ${STORY.length} chapters. New chapters arrive as the arcade comes back to life.</p></div></div><div class="letters">`;
  read.forEach((ch, i) => { html += letterHtml(ch, i + 1); });
  for (let i = read.length; i < STORY.length; i++) html += `<div class="letter locked"><div class="letter-head"><span class="letter-n">Chapter ${i + 1}</span></div><p class="muted">Not yet. Keep playing.</p></div>`;
  $('panel-story').innerHTML = ink(html + '</div>');
}

// ---------------------------------------------------------------------------
// Collection: stickers on the machine, card backs, foil and misprint cards, earned machine looks
// ---------------------------------------------------------------------------
const artSvg = (art, cls = '') => `<svg class="${cls}" viewBox="${art[0] === 's' ? '0 0 64 64' : '0 0 32 32'}" aria-hidden="true"><use href="#${art}"/></svg>`;
const stickerHtml = (st, cls = '') => `<span class="sticker ${cls}" style="--sbg:${st.bg}">${artSvg(st.art)}</span>`;
function renderStickers() {
  const el = $('stickers');
  if (!el) return;
  el.innerHTML = (state.coll.stickerOn || []).map((id, i) => { const st = STICKERS.find((x) => x.id === id); return st ? stickerHtml(st, 'slot' + i) : ''; }).join('');
}
const backHtml = (id, cls = '') => `<div class="cardback cb-${id} ${cls}"><span></span></div>`;
// The draw pile beside your hand: a few card backs and how many cards are left
function deckPileHtml() {
  const left = deckLeft().length;
  return `<div class="pile" title="${left} cards left in the deck">${left > 2 ? backHtml(state.coll.back, 'sm p3') : ''}${left > 1 ? backHtml(state.coll.back, 'sm p2') : ''}${left ? backHtml(state.coll.back, 'sm') : ''}<b>${left}</b></div>`;
}
function renderCollection() {
  const co = state.coll, earned = SKINS.filter((k) => k.earned);
  let html = `<div class="hero-card slim"><div><h2>Collection</h2><p>Stickers for the machine, card backs, rare card prints and machine looks you can't buy. Most are earned; some stickers and card backs are sold for crowns in Shop › Cosmetics. Looks only, apart from foil cards: a foil does its draw twice and adds +${Math.round(VARIANTS.foilIncome * 100)}% income while it is in your hand.</p>
    <p class="small muted">${co.stickers.length}/${STICKERS.length} stickers · ${co.backs.length}/${CARD_BACKS.length} card backs · ${foilKinds()} foil and ${misprintKinds()} misprint cards · ${earned.filter((k) => state.skins.includes(k.id)).length}/${earned.length} earned looks</p></div></div>`;
  html += `<h3>Stickers <small class="muted">tap to stick one on the machine (up to ${STICKER_SLOTS})</small></h3><div class="sticker-grid">` + STICKERS.map((st) => {
    const own = co.stickers.includes(st.id), on = co.stickerOn.includes(st.id);
    return `<button class="sticker-tile ${own ? '' : 'locked'} ${on ? 'on' : ''}" ${own ? `data-sticker="${st.id}"` : 'disabled'}>${own || st.cost ? stickerHtml(st) : '<span class="sticker blank">?</span>'}
      <b>${own || st.cost ? esc(st.name) : 'Not yet'}</b><small class="muted">${on ? 'On the machine' : esc(lookHow(st))}</small></button>`;
  }).join('') + '</div>';
  html += '<h3>Card backs</h3><div class="back-grid">' + CARD_BACKS.map((b) => {
    const own = co.backs.includes(b.id), on = co.back === b.id;
    return `<button class="back-tile ${own ? '' : 'locked'} ${on ? 'on' : ''}" ${own ? `data-back="${b.id}"` : 'disabled'}>${own || b.cost ? backHtml(b.id) : '<div class="cardback blank"><span>?</span></div>'}
      <b>${own || b.cost ? esc(b.name) : 'Not yet'}</b><small class="muted">${on ? 'In use' : esc(lookHow(b))}</small></button>`;
  }).join('') + '</div>';
  html += '<h3>Machine looks you can\'t buy</h3><div class="skins">' + earned.map((sk) => {
    const own = state.skins.includes(sk.id), on = state.skin === sk.id;
    return `<button class="skin ${on ? 'on' : ''}" data-skin="${sk.id}" ${own ? '' : 'disabled'} style="--c1:${sk.c1};--c2:${sk.c2};--trim:${sk.trim}">
      <span class="skin-swatch"></span><b>${esc(sk.name)}</b><small>${on ? 'In use' : own ? 'Use' : esc(sk.how)}</small></button>`;
  }).join('') + '</div>';
  const open = SPECIALS.filter(specUnlocked);
  html += `<h3>Rare prints <small class="muted">${Math.round(VARIANTS.foil * 100)}% of casino card draws come out foil, ${(VARIANTS.misprint * 100).toFixed(1)}% misprinted</small></h3><div class="print-grid">` + open.map((sp) => {
    const f = co.foils[sp.id] || 0, m = co.misprints[sp.id] || 0;
    return `<div class="print ${f ? 'has-foil' : ''} ${m ? 'has-mis' : ''}">${specCard(sp, `xs ${f ? 'foil' : ''}`)}<span class="small">${esc(sp.name)}</span>
      <small class="muted">${f ? `foil ×${f}` : 'no foil'}${m ? ` · misprint ×${m}` : ''}</small></div>`;
  }).join('') + (open.length ? '' : '<p class="small muted">Unlock casino cards first.</p>') + '</div>';
  const p = $('panel-collection');
  p.innerHTML = ink(html);
  p.querySelectorAll('[data-sticker]').forEach((b) => b.addEventListener('click', () => { if (toggleSticker(b.dataset.sticker)) { sfx('buy'); renderStickers(); save(); renderCollection(); } }));
  p.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', () => { if (pickBack(b.dataset.back)) { sfx('card'); save(); renderCollection(); } }));
  p.querySelectorAll('[data-skin]').forEach((b) => b.addEventListener('click', () => { if (buySkin(b.dataset.skin)) { sfx('gild'); applySkin(); save(); renderCollection(); } }));
}
hooks.collect = (list) => {
  sfx('gild');
  if (list.length > 2) toast(`${list.length} new things for your Collection`, '🖼️', 'collection');
  else for (const x of list) toast(`New ${x.kind}: ${x.name}`, '🖼️', 'collection');
  state.tabsNew = state.tabsNew || {};
  if (tabSeen('collection')) state.tabsNew.collection = true;
  renderStickers();
};

const TEXT_SIZES = [['normal', 'Normal'], ['large', 'Large'], ['larger', 'Larger'], ['largest', 'Largest']];
function applyTextSize() {
  document.documentElement.style.fontSize = { large: '112.5%', larger: '125%', largest: '140%' }[settings.textSize] || '';
  document.documentElement.dataset.text = settings.textSize || 'normal';
}
// Theme: paper (light), night (dark) or whatever the phone uses
const THEMES = [['light', 'Paper'], ['dark', 'Night'], ['auto', 'Match phone']];
const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
function applyTheme() {
  const t = settings.theme || 'light';
  const dark = t === 'dark' || (t === 'auto' && !!darkQuery && darkQuery.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#0d0b09' : '#211c16');
  document.documentElement.classList.toggle('suits4', !!settings.fourSuits);
}
if (darkQuery) { const onScheme = () => { if (settings.theme === 'auto') applyTheme(); }; if (darkQuery.addEventListener) darkQuery.addEventListener('change', onScheme); else if (darkQuery.addListener) darkQuery.addListener(onScheme); }
// Screen wake lock (Chrome 84+); asked again when the game comes back to the front
let wakeLock = null;
function keepAwake() {
  if (!settings.keepAwake) { if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; } return; }
  if (wakeLock || document.hidden || !navigator.wakeLock) return;
  navigator.wakeLock.request('screen').then((l) => { wakeLock = l; l.addEventListener('release', () => { wakeLock = null; }); }, () => {});
}
function renderSettings() {
  const chk = (id, on, label, note = '') => `<label class="set"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}> <span>${label}${note ? `<small class="muted"> · ${note}</small>` : ''}</span></label>`;
  const range = (id, v, label) => `<label class="set">${label} <input type="range" id="${id}" min="0" max="1" step="0.05" value="${v}"></label>`;
  let html = `<div class="settings"><section class="set-group"><h2>Sound</h2>
    ${chk('set-music', settings.music, 'Background music', 'made live by the game, no audio files')}
    ${range('set-mvol', settings.musicVolume == null ? 0.35 : settings.musicVolume, 'Music volume')}
    <div class="set">Track: ${Object.entries(MUSIC_TRACKS).map(([k, t]) => `<label><input type="radio" name="track" value="${k}" ${(settings.musicTrack || 'lounge') === k ? 'checked' : ''}> ${esc(t.name)}</label>`).join(' ')}</div>
    ${chk('set-sound', settings.sound, 'Sound effects')}
    ${range('set-volume', settings.volume, 'Effects volume')}</section>
    <section class="set-group"><h2>Play</h2>
    ${chk('set-vibe', settings.vibrate !== false, 'Vibrate on big wins', 'phones')}
    ${chk('set-floaters', settings.floaters !== false, 'Floating win numbers and combo names')}
    ${chk('set-motion', settings.reduceMotion, 'Reduce motion', 'fewer animations')}
    ${chk('set-gazette', settings.gazette !== false, 'Pier Gazette', 'news line on the Machine screen')}
    ${chk('set-bigwins', settings.bigWins !== false, 'Big win celebrations', 'the BIG WIN and JACKPOT banners')}
    ${chk('set-story', settings.storyPopups !== false, 'Open story letters when they arrive', 'off: a short note, read them in More > Story')}
    ${chk('set-welcome', settings.welcomeBack !== false, 'Welcome back summary', 'off: a short note instead of a window')}
    ${navigator.wakeLock ? chk('set-awake', !!settings.keepAwake, 'Keep the screen on', 'while the game is open') : ''}
    ${Native.isApp ? chk('set-notify', !!settings.notifyFull, 'Tell me when the machine stops', 'one notification at the end of your offline hours') : ''}
    <div class="set">Numbers: ${[['short', '1.23M'], ['sci', '1.23e6'], ['full', '1,234,567']].map(([k, t]) => `<label><input type="radio" name="num" value="${k}" ${settings.numbers === k ? 'checked' : ''}> ${t}</label>`).join(' ')}</div>
    </section>
    <section class="set-group"><h2>Look and reading</h2>
    <div class="set" role="radiogroup" aria-label="Theme">Theme: ${THEMES.map(([k, t]) => `<label><input type="radio" name="theme" value="${k}" ${(settings.theme || 'light') === k ? 'checked' : ''}> ${t}</label>`).join(' ')}</div>
    <div class="set" role="radiogroup" aria-label="Text size">Text size: ${TEXT_SIZES.map(([k, t]) => `<label><input type="radio" name="tsize" value="${k}" ${(settings.textSize || 'normal') === k ? 'checked' : ''}> ${t}</label>`).join(' ')}</div>
    ${chk('set-suits4', !!settings.fourSuits, 'Four-colour card suits', 'each suit its own colour and pattern, easier with colour blindness')}</section>
    <section class="set-group"><h2>Ad offers</h2><p class="small muted">Ads are always your choice and never needed to progress.</p>
    ${chk('set-offers', settings.adOffers !== false, 'Show ad offers in the game', 'boost button and double-it offer; the Shop always has them')}</section>
    <section class="set-group"><h2>Save</h2><p class="small muted">Your game saves on this device by itself. Copy your save code to back it up or move it to another device; paste a code and press Import to load it.</p>
    <textarea id="save-code" rows="3" spellcheck="false" placeholder="Save code"></textarea>
    <div class="row-btns"><button class="btn" id="exp">Export</button><button class="btn" id="copy">Copy</button><button class="btn" id="imp">Import</button></div>
    <p class="small" id="save-msg"></p><button class="btn danger" id="reset">Reset everything</button></section>
    ${Ads.real || CONFIG.privacyUrl ? `<section class="set-group"><h2>Privacy and ads</h2><p class="small muted">Ads only play when you choose to watch one. Your save stays on this device.</p>
    <div class="row-btns">${Ads.real && Ads.privacyOptions ? '<button class="btn" id="ad-privacy">Ad privacy choices</button>' : ''}${CONFIG.privacyUrl ? `<a class="btn" href="${esc(CONFIG.privacyUrl)}" target="_blank" rel="noopener">Privacy policy</a>` : ''}</div></section>` : ''}
    ${CONFIG.discordUrl || CONFIG.testers.length ? `<section class="set-group"><h2>People</h2>${CONFIG.discordUrl ? `<div class="row-btns"><a class="btn" href="${esc(CONFIG.discordUrl)}" target="_blank" rel="noopener">Join the Discord</a></div>` : ''}
    ${CONFIG.testers.length ? `<p class="small"><b>Founding Testers</b><br>${CONFIG.testers.map(esc).join(' · ')}</p>` : ''}</section>` : ''}
    <p class="small muted">Idle Slots · all art, music and sound are original and made in the game itself.</p></div>`;
  const p = $('panel-settings');
  p.innerHTML = ink(html);
  $('set-music').addEventListener('change', (e) => { settings.music = e.target.checked; saveSettings(); if (settings.music) musicStart(); else musicStop(); });
  $('set-mvol').addEventListener('input', (e) => { settings.musicVolume = +e.target.value; saveSettings(); musicVolume(); });
  p.querySelectorAll('input[name="track"]').forEach((r) => r.addEventListener('change', () => { settings.musicTrack = r.value; state.feats.track = (state.feats.track || 0) + 1; saveSettings(); musicStop(); setTimeout(musicStart, 300); }));
  $('set-floaters').addEventListener('change', (e) => { settings.floaters = e.target.checked; saveSettings(); });
  $('set-sound').addEventListener('change', (e) => { settings.sound = e.target.checked; saveSettings(); sfx('buy'); });
  $('set-volume').addEventListener('change', (e) => { settings.volume = +e.target.value; saveSettings(); sfx('win', 8); });
  $('set-motion').addEventListener('change', (e) => { settings.reduceMotion = e.target.checked; saveSettings(); });
  $('set-gazette').addEventListener('change', (e) => { settings.gazette = e.target.checked; saveSettings(); gazetteTick(true); });
  $('set-vibe').addEventListener('change', (e) => { settings.vibrate = e.target.checked; saveSettings(); buzz(40); });
  const toggle = (id, key, after) => $(id).addEventListener('change', (e) => { settings[key] = e.target.checked; saveSettings(); if (after) after(); });
  toggle('set-bigwins', 'bigWins');
  toggle('set-story', 'storyPopups');
  toggle('set-welcome', 'welcomeBack');
  if ($('set-awake')) toggle('set-awake', 'keepAwake', keepAwake);
  toggle('set-offers', 'adOffers', updateUI);
  if ($('set-notify')) $('set-notify').addEventListener('change', (e) => setNotifyFull(e.target));
  p.querySelectorAll('input[name="theme"]').forEach((r) => r.addEventListener('change', () => { settings.theme = r.value; saveSettings(); applyTheme(); }));
  toggle('set-suits4', 'fourSuits', () => { applyTheme(); renderAll(); });
  p.querySelectorAll('input[name="tsize"]').forEach((r) => r.addEventListener('change', () => { settings.textSize = r.value; saveSettings(); applyTextSize(); }));
  p.querySelectorAll('input[name="num"]').forEach((r) => r.addEventListener('change', () => { settings.numbers = r.value; saveSettings(); renderAll(); }));
  if ($('ad-privacy')) $('ad-privacy').addEventListener('click', () => Ads.openPrivacyOptions());
  $('exp').addEventListener('click', () => { $('save-code').value = exportSave(); state.feats.export = 1; $('save-msg').textContent = 'Your save code is above.'; });
  $('copy').addEventListener('click', () => {
    if (!$('save-code').value) $('save-code').value = exportSave();
    $('save-code').select();
    (navigator.clipboard ? navigator.clipboard.writeText($('save-code').value) : Promise.reject()).then(() => { $('save-msg').textContent = 'Copied.'; }, () => { $('save-msg').textContent = 'Select the code and copy it yourself.'; });
  });
  $('imp').addEventListener('click', async () => {
    const code = $('save-code').value;
    if (!code.trim()) { $('save-msg').textContent = 'Paste a save code first.'; return; }
    if (!(await modal({ title: 'Import this save?', body: '<p>It replaces your current game.</p>', ok: 'Import', cancel: 'Cancel', danger: true }))) return;
    const ok = importSave(code);
    if (ok) { freshScreen(); save(); scheduleSpin(); renderAll(); }
    if ($('save-msg')) $('save-msg').textContent = ok ? 'Loaded!' : 'That code is not valid.';
  });
  $('reset').addEventListener('click', async () => {
    if (!(await modal({ title: 'Reset everything?', body: '<p>All progress is deleted: chips, gold, gems, album and trophies. This cannot be undone.</p>', ok: 'Delete everything', cancel: 'Cancel', danger: true }))) return;
    try { localStorage.removeItem(CONFIG.saveKey); } catch (e) { /* ignore */ }
    state = newState(); freshScreen();
    save(); scheduleSpin(); switchTab('machine');
  });
}

// Stats: everything the game counts, in one place (More > Stats)
function renderStats() {
  const st = addStats(state.stats, state.pastStats), f = state.feats || {};
  const row = (k, v) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
  const n = (x) => fmt(x || 0);
  const days = Math.max(1, Math.round((Date.now() - (state.created || Date.now())) / 86400000));
  const beaten = CHALLENGES.filter((c) => (state.challenges[c.id] || {}).done).length;
  const achN = typeof achCount === 'function' ? achCount() : 0;
  const groups = [
    ['Time', [
      ['Playtime', fmtTime(st.playSec || 0)],
      ['Playing since', `${new Date(state.created || Date.now()).toLocaleDateString()} (${days} day${days === 1 ? '' : 's'})`],
      ['This run', fmtTime(runMinutes() * 60)],
      ['Longest run', fmtTime((st.bestRunMin || 0) * 60)],
      ['Daily bonuses', `${n(dailyTotal())} · best streak ${n(st.bestStreak)}`],
    ]],
    ['Prestige', [
      ['Prestiges in total', n(st.cashouts + st.smelts + (st.breaks || 0))],
      ['Cash-outs', n(st.cashouts)],
      ['Best cash-out', `${n(st.bestChips)} chips`],
      ['Smelts', n(st.smelts)],
      ['Bank breaks', n(st.breaks)],
      ...(pierCount() ? [['Pier', `${pierCount() + 1} · ${state.piers.map((p) => (PIER_RULES.find((r) => r.id === p.rule) || {}).name).filter(Boolean).join(', ')}`]] : []),
      ['Chip ladder', `${state.ladder} rung${state.ladder === 1 ? '' : 's'}`],
    ]],
    ['Coins', [
      ['Earned in total', n(Math.max(st.lifeEarned || 0, state.earned || 0))],
      ['Earned this run', n(state.earned)],
      ['Income now', `${n(incomePerSec() + interestPerSec())}/s`],
      ['Income multiplier', `×${fmt(globalMult())}`],
      ['Best single spin', n(f.bestSpin)],
    ]],
    ['Machine', [
      ['Spins', n(st.spins)],
      ['Lever pulls', n(f.pulls)],
      ['Jackpots', n(st.jackpots)],
      ['Free-spin rounds', n(st.freeRounds)],
      ['Gilds', n(st.gilds)],
      ['Most reels at once', n(st.bestReels)],
    ]],
    ['Cards and wheel', [
      ['Card draws', n(st.draws)],
      ['Rounds through the deck', n(st.rounds)],
      ['Album', `${state.album.length} cards`],
      ['Jinx cards burned', n(st.jinxBurned)],
      ['Wheel spins', n(st.wheelSpins)],
      ['Gems cut', n(st.gemsCut)],
    ]],
    ['Goals', [
      ['Challenges beaten', `${beaten} of ${CHALLENGES.length}`],
      ['Achievements', `${achN} of ${typeof ACHIEVEMENTS !== 'undefined' ? knownAch().length : 0}`],
      ...(state.night ? [['Lights on the back of the chart', `${nightStars()} of ${NIGHT.size}`]] : []),
      ['Trophy tiers', `${trophyTotal()} of ${trophyMax()}`],
      ['Story chapters', `${(state.story || []).length} of ${STORY.length}`],
      ['Ad Boosts watched', n(f.boosts)],
      ['Crowns from ads', n(st.adCrowns)],
    ]],
  ];
  let html = `<div class="hero-card slim"><div><h2>📊 Stats</h2><p class="small">Everything the arcade has counted since you first pulled the lever.</p></div></div><div class="stats-grid">`;
  for (const [title, rows] of groups) html += `<section class="stats-box"><h3>${title}</h3>${rows.map(([k, v]) => row(k, v)).join('')}</section>`;
  // every bonus that multiplies income right now
  const fx = incomeFactors().filter(([, v]) => Math.abs(v - 1) > 1e-9);
  html += `<section class="stats-box wide"><h3>Income bonuses now</h3>${fx.length ? fx.map(([k, v]) => row(esc(k), `×${v >= 100 ? fmt(v) : v.toFixed(2)}`)).join('') : '<p class="small muted">No bonuses yet.</p>'}</section></div>`;
  const p = $('panel-stats'), h = ink(html);
  if (p.dataset.h !== h) { p.dataset.h = h; p.innerHTML = h; }
}

function renderAll() {
  updateTabs();
  if (tab === 'machine') { renderMachine(); renderSpinLog(); }
  if (tab === 'cards') renderCards();
  if (tab === 'wheel') renderWheel();
  if (tab === 'cashout') renderCashout();
  if (tab === 'challenges') renderChallenges();
  if (tab === 'smelter') renderSmelter();
  if (tab === 'bank') renderBank();
  if (tab === 'gems') renderGems();
  if (tab === 'rewards') renderRewards();
  if (tab === 'achievements') renderAchievements();
  if (tab === 'shop') renderShop();
  if (tab === 'guide') renderGuide();
  if (tab === 'settings') renderSettings();
  if (tab === 'stats') renderStats();
  if (tab === 'story') renderStory();
  if (tab === 'collection') renderCollection();
  renderOffer();
  updateUI();
}

// ---------------------------------------------------------------------------
// Tutorial
// ---------------------------------------------------------------------------
const TUTORIAL = [
  ['Welcome to Idle Slots!', 'Pull the lever to spin. Every payline pays for the symbols on it, and matching symbols make combos.'],
  ['Grow your machine', 'Buy reels and level them up. Pull the lever at first; with your 3rd reel the machine spins by itself, even while you are away.'],
  ['Gild at the cap', 'A reel that reaches its level cap can be gilded: ×2 power, a higher cap, and points toward a card.'],
  ['Cards and chips', 'Cards form a poker hand that multiplies your income. Later you cash out the whole run for chips: permanent upgrades.'],
  ['Follow the goal', 'The Next goal card always shows what to aim for. New tabs appear as you unlock them. Have fun!'],
];
async function startTutorial() {
  for (let i = 0; i < TUTORIAL.length; i++) {
    const ok = await modal({ title: TUTORIAL[i][0], body: `<p>${TUTORIAL[i][1]}</p><div class="steps">${TUTORIAL.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>`, ok: i === TUTORIAL.length - 1 ? "Let's play" : 'Next', cancel: 'Skip' });
    if (!ok) break;
  }
  settings.tutorialDone = true;
  saveSettings();
}

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------
// Welcome-back dialog for offline earnings (fresh start or return from the background)
let welcomeOff = null; // what the open Welcome back dialog is about
async function welcomeBack(off) {
  if (!off || !(off.earned > 0)) return;
  if (welcomeOff) { // away again before the last one was collected: one dialog for both
    for (const k of ['earned', 'away', 'spins', 'boosted', 'wheel']) welcomeOff[k] = (welcomeOff[k] || 0) + (off[k] || 0);
    welcomeOff.capped = welcomeOff.capped || off.capped;
    if (modalNow && modalNow.tag === 'welcome') modalNow.done('again');
    return;
  }
  // Just gone for a moment: a line of news is enough
  if (off.away < CONFIG.offlineAd.minSecs) { toast(`+${fmt(off.earned)} while you were away`, '💰'); return; }
  let offer = settings.adOffers !== false && offlineAdReady();
  if (offer) Ads.hint('offline');
  const done = () => { state.offlinePending = 0; sfx('cash'); flyCoins($('cabinet'), $('money'), 12); };
  if (settings.welcomeBack === false) { toast(`Welcome back! +${fmt(off.earned)} while you were away`, '💰'); done(); return; }
  welcomeOff = off;
  let ok;
  do {
    offer = settings.adOffers !== false && offlineAdReady();
    ok = await modal({ title: 'Welcome back!', tag: 'welcome', body: () => `<p>You were away for ${fmtTime(off.away)}${off.capped ? ` (the machine runs up to ${fmtTime(off.maxSecs)} offline)` : ''}.</p>
    <div class="big-num">+${fmt(off.earned)}</div><p class="muted">${fmt(off.spins)} spins${off.boosted > 0 ? `, ${fmtTime(off.boosted)} of it with the Ad Boost` : ''}${off.wheel ? ` and ${off.wheel} wheel spin${off.wheel > 1 ? 's' : ''}` : ''}.</p>
    ${offer ? `<p class="small muted">Watch an optional ad to make it +${fmt(off.earned + state.offlinePending * (CONFIG.offlineAd.mult - 1))}.</p>` : ''}`,
  ok: offer ? `📺 Double it` : 'Collect', cancel: offer ? 'Collect' : null });
  } while (ok === 'again');
  welcomeOff = null;
  if (!ok || !offer) { done(); return; }
  const watched = await playAd('double earnings', 'offline');
  if (watched === null) flash('No ad available right now. You keep what you earned.');
  const extra = watched ? doubleOffline() : 0;
  done();
  if (extra > 0) { confetti(60); buzz(60); bigWin('DOUBLED!', `+${fmt(extra)} extra`, extra); }
  save(); renderAll();
}
// The once-a-second panel refresh waits while the player is using the panel
let lastInput = 0;
function panelIdle() {
  const p = $('panel-' + tab);
  if (!p || Date.now() - lastInput < 1500) return false;
  if (p.querySelector(':hover') || p.contains(document.activeElement)) return false;
  return !$('modal').classList.contains('show');
}
function init() {
  document.body.insertAdjacentHTML('afterbegin', SPRITE + REEL_ART + CARD_ART);
  renderTabs();
  $('lever').addEventListener('click', pullLever);
  $('meter-pick').addEventListener('click', goPick);
  $('badges').addEventListener('click', (e) => { if (e.target.closest('[data-boost]')) watchBoostAd(); });
  document.querySelector('.brand .logo').addEventListener('click', () => { state.feats.logo = (state.feats.logo || 0) + 1; });
  $('buy-all').addEventListener('click', () => {
    const g = gildAll(), n = buyCheapest(5000);
    if (n || g) { sfx(g ? 'gild' : 'buy'); pulse($('buy-all')); buzz(15); save(); renderMachine(); } else sfx('error');
  });
  $('gild-all').addEventListener('click', () => { const n = gildAll(); if (n) { sfx('gild'); flash(`✨ ${n} reel${n > 1 ? 's' : ''} gilded`); save(); updateUI(); } });
  if (settings.buyMode === 'next' || settings.buyMode === 'max' || +settings.buyMode > 0) buyMode = settings.buyMode === 'next' || settings.buyMode === 'max' ? settings.buyMode : +settings.buyMode;
  document.querySelectorAll('.mode').forEach((b) => b.addEventListener('click', () => { buyMode = b.dataset.mode === 'max' || b.dataset.mode === 'next' ? b.dataset.mode : +b.dataset.mode; settings.buyMode = buyMode; saveSettings(); updateUI(); }));
  applyTextSize(); applyTheme(); keepAwake();
  $('breakdown-toggle').addEventListener('click', () => $('breakdown-box').classList.toggle('open'));
  $('gazette').addEventListener('click', () => { if (stripNews) { openNews(stripNews); return; } state.feats.gazette = (state.feats.gazette || 0) + 1; const t = Date.now(); gazetteTaps = gazetteTaps.filter((x) => t - x < 10000).concat(t); if (gazetteTaps.length >= 10) state.feats.gzburst = 1; sfx('buy'); gazetteTick(true); });
  $('auto-btn').addEventListener('click', () => { state.autoOff = !state.autoOff; sfx('buy'); save(); scheduleSpin(); updateUI(); });
  $('lock-btn').addEventListener('click', lockUp);
  $('mech-btn').addEventListener('click', () => { state.mechanicOff = !state.mechanicOff; sfx('buy'); save(); updateUI(); });
  applySkin();
  if (!Native.isApp && 'serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
  document.addEventListener('keydown', (e) => {
    if (endingOpen()) { if (e.key === 'Escape') $('won-close').click(); return; }
    if ($('modal').classList.contains('show') || (e.target.matches && e.target.matches('input, textarea, select'))) return;
    if (e.code === 'Space') { e.preventDefault(); if (!(e.repeat && spinning)) pullLever(); }
    else if (e.key === 'b' || e.key === 'B') $('buy-all').click();
    else if (e.key === 'g' || e.key === 'G') $('gild-all').click();
    else if (/^[1-6]$/.test(e.key)) { const vis = NAV.filter((n) => n.tabs.some(tabSeen)); const n = vis[+e.key - 1]; if (n) document.querySelector(`.tab[data-nav="${n.id}"]`).click(); }
  });
  let hiddenAt = 0, hiddenByAd = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); hiddenByAd = Ads.busy; save(); musicStop(); clearTimeout(spinTimer); return; }
    if (audioCtx) musicStart();
    // Back from the background (app switch, locked phone): pay the time away like a fresh start would
    if (hiddenAt) { state.lastSeen = hiddenAt; hiddenAt = 0; const off = applyOffline(); if (!(hiddenByAd && off && off.away < CONFIG.offlineAd.minSecs)) welcomeBack(off); save(); } // no Welcome back after an ad
    keepAwake();
    scheduleSpin(); renderAll();
  });
  // A tap or key press in the last 1.5 s, or focus inside the panel, holds off the once-a-second refresh
  document.addEventListener('pointerdown', () => { lastInput = Date.now(); }, true);
  document.addEventListener('keydown', () => { lastInput = Date.now(); }, true);
  const firstTouch = () => { musicStart(); document.removeEventListener('pointerdown', firstTouch); document.removeEventListener('keydown', firstTouch); };
  document.addEventListener('pointerdown', firstTouch); document.addEventListener('keydown', firstTouch);
  window.addEventListener('beforeunload', () => { if (!document.hidden) save(); }); // a hidden page saved when it went away

  state.offlinePending = 0; // an offer from before the game was closed is gone
  const off = applyOffline();
  buildPocketMap();
  shownMoney = state.money;
  renderAll();
  scheduleSpin();
  requestAnimationFrame(tickMoney);
  welcomeBack(off);

  let last = Date.now(), ticks = 0;
  setInterval(() => {
    const now = Date.now(), dt = Math.max(0, (now - last) / 1000); // 0 when the clock was set back
    last = now;
    if (document.hidden) return; // paused in the background; the time away is paid on return
    state.stats.playSec = (state.stats.playSec || 0) + Math.min(dt, 5);
    tickWheel(dt);
    tickGulls(dt);
    state.money = addCoins(state.money, interestPerSec() * dt);
    tickHand(dt);
    trackChallenge();
    checkTrophies();
    if (ticks % 4 === 0) { nightWatch = tab === 'bank' && isBack() && !document.hidden ? nightWatch + 1 : 0; if (nightWatch >= 300) state.feats.nightWatch = 1; }
    if (ticks % 4 === 2) { if (Date.now() - Math.max(lastInput, bootAt) > 600000) state.feats.idle = 1; checkAchievements(); }
    if (hasRung('autogild') && gildReady()) { gildAll(); }
    if (ticks % 4 === 1) autoTick();
    if (ticks % 8 === 0) syncDeck();
    if (ticks % 8 === 4) storyTick();
    if (ticks % 4 === 3) gazetteTick();
    if (tickMechanic(dt) && structureKey() !== machineKey && tab === 'machine') buildMachine();
    if (++ticks % 4 === 0) {
      if (tab === 'wheel') updateWheelStatus();
      if (tab === 'stats' && panelIdle()) renderStats();
      if (panelIdle()) {
        if (tab === 'cards') renderCards();
        if (tab === 'cashout' || tab === 'smelter' || tab === 'bank' || tab === 'challenges' || tab === 'rewards' || tab === 'shop' || tab === 'achievements') renderAll();
      }
    }
    if (ticks % 8 === 0) autoWheelTick();
    updateUI();
  }, 250);
  setInterval(() => { if (!document.hidden) save(); }, 5000);
}
init();
