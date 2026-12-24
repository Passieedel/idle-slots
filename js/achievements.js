'use strict';
// ===========================================================================
// Achievements: a long list of one-time feats, apart from the trophies (which give boosts).
// Some pay a small reward (gem shards, wheel spins, tokens or gold); many are just for show.
// Counters and flags they read live in state.feats (see feat/flag/spinFeats in core.js).
// ===========================================================================
const ACH_CATS = [
  { id: 'goal',     name: 'Milestones' },
  { id: 'machine',  name: 'Machine' },
  { id: 'combos',   name: 'Combos' },
  { id: 'coins',    name: 'Coins' },
  { id: 'reels',    name: 'Reels' },
  { id: 'cards',    name: 'Cards' },
  { id: 'deck',     name: 'Deck Building' },
  { id: 'wheel',    name: 'Wheel' },
  { id: 'prestige', name: 'Prestige' },
  { id: 'challenge',name: 'Challenges' },
  { id: 'mastery',  name: 'Mastery' },
  { id: 'story',    name: 'Story' },
  { id: 'loyal',    name: 'Loyalty' },
  { id: 'daily',    name: 'Regulars' },
  { id: 'collect',  name: 'Collection' },
  { id: 'meme',     name: 'Odd Jobs' },
  { id: 'secret',   name: 'Secrets' },
  { id: 'night',    name: 'After Hours', night: true }, // hidden until the chart is turned over (js/nightchart.js)
];

const ACHIEVEMENTS = [];
const achFv = (k) => () => state.feats[k] || 0;
const achFlag = (k) => () => !!state.feats[k];
// One achievement. Counters pass val + goal (the screen shows a bar); one-off feats pass test.
function achAdd(cat, id, name, desc, o) { ACHIEVEMENTS.push(Object.assign({ cat, id, name, desc }, o)); }
// A family of counter achievements: one per goal, each with its own name and (optional) reward
function achFamily(cat, id, names, goals, val, what, rewards) {
  goals.forEach((goal, i) => achAdd(cat, `${id}${i + 1}`, names[i], `${fmtGoal(goal)} ${goal === 1 ? what.replace(/\b(\w+?)s\b/, '$1') : what}`, { val, goal, reward: rewards ? rewards[i] : null }));
}
const fmtGoal = (n) => (typeof fmt === 'function' ? fmt(n) : String(n));

// --- Machine ---------------------------------------------------------------
achFamily('machine', 'spin', ['First Spin', 'Warming Up', 'Regular Customer', 'Creature of Habit', 'Spin Doctor', 'Ten Thousand Turns', 'Reel Tired', 'Six Digits', 'Half a Million', 'The Millionth Spin', 'Perpetual Motion'],
  [1, 100, 500, 1000, 5000, 1e4, 5e4, 1e5, 5e5, 1e6, 5e6], () => state.stats.spins, 'spins',
  [null, null, null, null, { spins: 3 }, null, null, { shards: 3 }, null, null, { gold: 5 }]);
achFamily('machine', 'pull', ['Hands On', 'Lever Arm', 'Tennis Elbow', 'Iron Grip'], [10, 100, 500, 2000], achFv('pulls'), 'spins by hand',
  [null, null, null, null]);
achFamily('machine', 'free', ['On the House', 'Free Lunch', 'Bonus Round Regular'], [1, 25, 250], () => state.stats.freeRounds || 0, 'free-spin rounds', [null, { spins: 3 }, null]);
achAdd('machine', 'scat5', 'Ticket Storm', 'Five scatters in one spin', { test: achFlag('scat5'), reward: null });
achAdd('machine', 'skin', 'New Paint', 'Give the machine a new colour', { test: () => state.skins.length > 1 });
achAdd('machine', 'skins', 'Full Wardrobe', 'Buy every machine colour', { test: () => SKINS.every((k) => k.earned || state.skins.includes(k.id)) });
achAdd('machine', 'symset', 'Fresh Prints', 'Put new symbols on the reels', { test: () => (state.symSets || []).length > 1 });
achAdd('machine', 'symsets', 'Print Shop', 'Own every reel symbol set', { test: () => SYMBOL_SETS.every((k) => (state.symSets || []).includes(k.id)) });
achAdd('machine', 'pack', 'Theme Night', 'Buy a theme pack', { test: () => THEME_PACKS.some((k) => packOwned(k.id)) });
achAdd('machine', 'mech', 'Hired Help', 'Hire the Mechanic', { test: () => state.ladder >= 2 });

// --- Combos ----------------------------------------------------------------
[['pair', 'Seeing Double'], ['twopair', 'Two by Two'], ['three', 'Third Time Lucky'], ['straight4', 'Small Steps'], ['straight5', 'The Long Road'],
  ['full', 'Full House'], ['four', 'Four on the Floor'], ['jackpot', 'Ding Ding Ding'], ['mega', 'Seven Heaven']].forEach(([k, name], i) =>
  achAdd('combos', 'c_' + k, name, `Hit a ${CONFIG.combos[k].name.toLowerCase()}`, { test: achFlag('c_' + k), reward: i >= 5 ? { shards: 1 } : null }));
achFamily('combos', 'jack', ['Lucky Streak', 'Hot Machine', 'Jackpot Junkie', 'The House Weeps', 'Rigged? Never'], [5, 25, 100, 500, 2500], () => state.stats.jackpots, 'jackpots',
  [null, { shards: 2 }, null, { shards: 5 }, { gold: 5 }]);
achAdd('combos', 'jj', 'Double Trouble', 'Two jackpots in a single spin', { test: achFlag('jj'), reward: null });
achAdd('combos', 'fullboard', 'Full Board', 'Every payline hits a combo in one spin (3+ paylines)', { test: achFlag('fullboard'), reward: { spins: 5 } });
achAdd('combos', 'nearly', 'One Off', 'Four of a kind with the fifth reel just wrong', { test: achFlag('nearly') });

// --- Coins -----------------------------------------------------------------
achFamily('coins', 'money', ['Pocket Money', 'Rainy Day Fund', 'Millionaire Row', 'Billionaire Bay', 'Trillion Club', 'Quadrillionaire', 'Quintillions', 'Sextillions', 'Septillions', 'Octillions', 'Nonillions', 'Decillionaire'],
  [1e3, 1e5, 1e6, 1e9, 1e12, 1e15, 1e18, 1e21, 1e24, 1e27, 1e30, 1e33], () => state.stats.bestMoney || 0, 'coins at once',
  [null, null, null, { spins: 2 }, null, null, { shards: 3 }, null, null, null, { gold: 3 }, null]);
achFamily('coins', 'ips', ['Trickle', 'Steady Stream', 'Gushing', 'Firehose', 'Flood', 'Tidal Wave'], [100, 1e4, 1e6, 1e9, 1e12, 1e15], achFv('bestIps'), 'coins per second',
  [null, null, null, null, null, { gold: 3 }]);
achFamily('coins', 'bigspin', ['Nice Spin', 'Big Spin', 'Huge Spin', 'Absurd Spin', 'Unreasonable Spin'], [1e4, 1e7, 1e10, 1e15, 1e20], achFv('bestSpin'), 'coins from one spin',
  [null, null, { spins: 3 }, null, { shards: 5 }]);

// --- Reels -----------------------------------------------------------------
achFamily('reels', 'reel', ['Three Wide', 'Five Wide', 'Second Line', 'Ten Reels', 'Fifteen Reels', 'Twenty Reels', 'The Whole Cabinet'], [3, 5, 6, 10, 15, 20, 25], () => state.stats.bestReels || 0, 'reels on one machine',
  [null, null, null, { spins: 3 }, null, null, null]);
achFamily('reels', 'lvl', ['Getting Somewhere', 'Level Headed', 'Two Thousand', 'Five Thousand', 'Ten Thousand Levels'], [50, 500, 2000, 5000, 10000], () => state.stats.bestLevels || 0, 'levels in one run',
  [null, null, null, { shards: 3 }, null]);
achFamily('reels', 'gild', ['Gold Leaf', 'Gilded Age', 'Goldsmith\'s Apprentice', 'Midas Touch', 'Everything Gold', 'Gold Mine'], [1, 25, 100, 500, 2500, 10000], () => state.stats.gilds, 'reels gilded',
  [null, null, null, null, null, { gold: 5 }]);
achFamily('reels', 'gold1', ['Thrice Gilded', 'Five Coats', 'Ten Coats'], [3, 5, 10], () => Math.max(0, ...state.rows.flatMap((r) => r.gold)), 'gilds on one reel', [null, null, null]);

// --- Cards -----------------------------------------------------------------
achFamily('cards', 'draw', ['First Card', 'Card Counter', 'Dealer\'s Friend', 'Ten Thousand Cards'], [10, 100, 1000, 10000], () => state.stats.draws || 0, 'cards drawn', [null, null, null, null]);
achFamily('cards', 'album', ['Scrapbook', 'Half a Deck', 'Thirty Cards', 'Forty Cards', 'The Full Album'], [10, 26, 30, 40, 52], () => state.album.length, 'cards in your album', [null, null, null, null, null]);
HANDS.filter((h) => h.id !== 'high').forEach((h, i) => achAdd('cards', 'h_' + h.id, h.name === 'Pair' ? 'Pocket Pair' : h.name, `Hold a ${h.name.toLowerCase()} in your hand`, { test: achFlag('h_' + h.id), reward: h.id === 'royal' ? null : h.id === 'sflush' ? null : i >= 5 ? { shards: 2 } : null }));
achFamily('cards', 'round', ['Around the Deck', 'Shuffle Master', 'Fifty Rounds'], [3, 10, 50], () => state.stats.rounds || 0, 'rounds through the deck', [null, null, null]);
achFamily('cards', 'spec', ['First Casino Card', 'Card Cabinet', 'Collector\'s Case', 'Every Casino Card'], [1, 15, 25, SPECIALS.filter((sp) => !sp.night && !(sp.unlock.daily > 100)).length], () => SPECIALS.filter((sp) => !sp.night && specUnlocked(sp)).length, 'casino cards unlocked', [null, null, null, { gold: 5 }]);
achFamily('cards', 'jinx', ['Bad Luck Be Gone', 'Jinx Sweeper', 'Curse Breaker'], [3, 25, 100], () => state.stats.jinxBurned || 0, 'jinx cards burned', [null, null, null]);
['Hearts', 'Diamonds', 'Clubs', 'Spades'].forEach((suit, s) =>
  achAdd('cards', 'suit' + s, `All the ${suit}`, `All 13 ${suit.toLowerCase()} in your album`, { val: () => state.album.filter((c) => cardSuit(c) === s).length, goal: 13 }));


// --- Deck Building (Dec 17: a deck of at least 52 cards, no upper limit) ---
achFamily('deck', 'big', ['Thick Deck', 'Brick of Cards', 'Card Tower', 'Deck of Doom', 'Bottomless Deck'], [60, 75, 100, 150, 250], achFv('bestDeck'), 'cards in your deck',
  [null, { spins: 3 }, null, { shards: 5 }, null]);
achFamily('deck', 'cut', ['Trim the Fat', 'Lean Deck', 'Bare Bones'], [4, 13, 26], achFv('mostCut'), 'number cards taken out of your deck', [null, null, null]);
achAdd('deck', 'nonum', 'No Numbers', 'A deck without a single number card', { test: () => state.cut.length >= 52, reward: null });
achFamily('deck', 'copy', ['Seeing Doubles', 'Full Set', 'Photocopier'], [2, 4, 8], achFv('maxCopies'), 'copies of one casino card in your deck', [null, { shards: 2 }, null]);
achFamily('deck', 'risky', ['Walk on the Wild Side', 'Playing with Fire', 'Devil May Care'], [1, 3, 5], achFv('riskyHand'), 'mixed cards in your hand at once', [null, { spins: 3 }, null]);
achFamily('deck', 'penny', ['Spare Change', 'Penny Jar'], [3, 6], achFv('pennies'), 'Lucky Pennies in your hand at once', [null, null]);
achAdd('deck', 'cheat', 'Cheat Sheet', "Reach a challenge's goal with the card that helps it in your hand", { test: achFlag('cheat'), reward: null });
achFamily('deck', 'helper', ['Study Guide', 'Tutor', 'Every Trick in the Book'], [3, 7, SPECIALS.filter((sp) => sp.helps).length], () => SPECIALS.filter((sp) => sp.helps && specUnlocked(sp)).length, 'challenge helper cards unlocked',
  [null, { shards: 3 }, { gold: 3 }]);
achFamily('deck', 'mixed', ['Two-Faced', 'Mixed Bag', 'Every Shade of Grey'], [3, 10, SPECIALS.filter((sp) => sp.risky && !sp.night).length], () => SPECIALS.filter((sp) => sp.risky && !sp.night && specUnlocked(sp)).length, 'mixed cards unlocked',
  [null, null, { gold: 3 }]);
achFamily('deck', 'gwin', ['Beginner\'s Luck', 'Let It Ride'], [1, 10], achFv('gambleWin'), 'wins at Double or Nothing', [null, null]);
achAdd('deck', 'gloss', 'Easy Come, Easy Go', 'Lose at Double or Nothing', { test: () => (state.feats.gambleLoss || 0) > 0 });
achFamily('deck', 'echo', ['Say That Again', 'Echo Chamber'], [1, 25], achFv('echoes'), 'casino cards repeated by Echo', [null, { spins: 5 }]);
achFamily('deck', 'finale', ['Curtain Call', 'Standing Ovation'], [1, 20], achFv('finales'), 'rounds finished with Grand Finale in hand', [null, null]);

// --- Wheel -----------------------------------------------------------------
achFamily('wheel', 'wspin', ['First Turn', 'Round and Round', 'Dizzy', 'Wheel Wizard'], [1, 50, 500, 5000], () => state.stats.wheelSpins || 0, 'wheel spins', [null, null, null, { gold: 3 }]);
PRIZES.forEach((p) => achAdd('wheel', 'w_' + p.id, `${p.name} Pocket`, `Land on a ${p.name.toLowerCase()} pocket`, { test: achFlag('w_' + p.id) }));
achAdd('wheel', 'w_zero', 'Green Zero', 'Land on the 0 pocket', { test: achFlag('w_zero'), reward: { shards: 2 } });
achAdd('wheel', 'wsame', 'Same Again', 'The wheel stops on the same number twice in a row', { test: achFlag('wsame'), reward: null });
achFamily('wheel', 'tok', ['Token Jar', 'Token Vault'], [100, 1000], achFv('bestTokens'), 'tokens at once', [null, { spins: 5 }]);

// --- Prestige --------------------------------------------------------------
achFamily('prestige', 'cash', ['Paid Out', 'Repeat Customer', 'Cash Cow', 'Cash-Out King', 'A Thousand Exits'], [2, 10, 50, 250, 1000], () => state.stats.cashouts, 'cash-outs',
  [null, null, null, { shards: 5 }, { gold: 10 }]);
achFamily('prestige', 'bigc', ['A Handful', 'Pocketful', 'Bucketful', 'Barrowful', 'Truckload', 'Warehouse', 'Fort Knox'], [10, 50, 500, 5000, 5e4, 5e5, 5e6], () => state.stats.bestChips || 0, 'chips in one cash-out',
  [null, null, null, null, null, null, { gold: 5 }]);
LADDER.forEach((r, i) => achAdd('prestige', 'rung' + i, `Rung ${i + 1}: ${r.name}`, `Unlock ${r.name} on the chip ladder`, { test: () => state.ladder > i, reward: i === LADDER.length - 1 ? null : null }));
achFamily('prestige', 'stake', ['Raising the Stakes', 'High Roller Table', 'Back Room', 'No Limit'], [1, 5, 10, 25], () => state.stats.stakes || 0, 'rungs of High Stakes', [null, null, null, { gold: 10 }]);
achFamily('prestige', 'smelt', ['Into the Fire', 'Second Melt', 'Foundry Regular', 'Fifteen Smelts', 'Furnace Heart'], [1, 2, 5, 15, 50], () => state.stats.smelts, 'smelts',
  [{ shards: 3 }, null, null, null, { gold: 10 }]);
FORGE.tiers.slice(1).forEach((t, i) => achAdd('prestige', 'gem' + i, `${t.name} Gem`, `Forge a ${t.name.toLowerCase()} gem`, { test: () => bestGemTier() >= i + 1, reward: i >= 2 ? null : null }));
achFamily('prestige', 'brk', ['Broke the Bank', 'Serial Safecracker', 'The Bank Gave Up'], [1, 5, 25], () => state.stats.breaks || 0, 'times breaking the bank', [null, null, null]);
achFamily('prestige', 'tree', ['First Star', 'Stargazer', 'Constellation', 'Half the Sky', 'Night Chart', 'Every Star'], [1, 10, 25, 100, 150, 200], () => (typeof treeCount === 'function' ? treeCount() : 0), 'stars in the Bank Tree', [null, null, null, null, null, null]);
achAdd('prestige', 'keystone', 'Keystone', 'Buy a keystone at the end of a Bank Tree branch', { test: () => ['vK', 'pK', 'fK', 'lK'].some((id) => state.tree && state.tree[id]) });
achAdd('prestige', 'won', 'Own the Bank', 'Buy the centre star of the Bank Tree and win the game', { test: () => everWon(), reward: null });
achAdd('prestige', 'pier2', 'Across the Bay', 'Open a second pier', { test: () => pierCount() >= 1, reward: null });
achFamily('prestige', 'roost', ['A Few Gulls', 'A Flock', 'The Sky Goes Dark'], [100, 1e6, 1e12], achFv('bestGulls'), 'gulls in the roost at once');
achFamily('prestige', 'paths', ['Fork in the Road', 'Pathfinder'], [1, 4], () => (state.paths || []).length, 'Foundry Paths picked since a smelt');
achFamily('prestige', 'goldh', ['Gold Nugget', 'Gold Bar', 'Gold Reserve'], [10, 100, 1000], achFv('bestGold'), 'gold at once', [null, null, null]);
achAdd('prestige', 'chips10x', 'Tenfold', 'Cash out for 10× your best cash-out so far', { test: achFlag('chips10x'), reward: null });
achAdd('prestige', 'chip1', 'Pocket Lint', 'Cash out for exactly 1 chip', { test: achFlag('chip1'), secret: true });
achAdd('prestige', 'quick', 'In and Out', 'Cash out less than 3 minutes into a run', { test: achFlag('quick') });

// --- Challenges ------------------------------------------------------------
CHALLENGES.forEach((t) => achAdd('challenge', 'ch_' + t.id, t.name, `Beat the challenge ${t.name}`, { test: () => !!(state.challenges[t.id] && state.challenges[t.id].done), reward: t.hard ? { gold: 5 } : null }));
achAdd('challenge', 'chall', 'Gauntlet Runner', 'Beat every challenge', { test: () => CHALLENGES.every((t) => state.challenges[t.id] && state.challenges[t.id].done), reward: null });
achAdd('challenge', 'chtwice', 'Overachiever', 'Score twice the goal in a challenge', { test: () => CHALLENGES.some((t) => state.challenges[t.id] && state.challenges[t.id].best >= 2 * t.goal), reward: null });
achAdd('challenge', 'chcash', 'Handicap Payday', 'Cash out from inside a challenge', { test: achFlag('chcash') });

// --- Mastery ---------------------------------------------------------------
CONFIG.symbols.forEach((sym, i) => {
  achAdd('mastery', `m${i}a`, `${sym.name} Student`, `Mastery rank 1 for ${sym.name}`, { test: () => masteryLvl(i) >= 1 });
  achAdd('mastery', `m${i}b`, `${sym.name} Expert`, `Mastery rank 5 for ${sym.name}`, { test: () => masteryLvl(i) >= 5 });
  achAdd('mastery', `m${i}c`, `${sym.name} Master`, `Mastery rank ${MASTERY.max} for ${sym.name}`, { test: () => masteryLvl(i) >= MASTERY.max, reward: null });
});

// --- Story -----------------------------------------------------------------
if (typeof STORY !== 'undefined') STORY.forEach((ch, i) => achAdd('story', 'st_' + ch.id, ch.title, i === STORY.length - 1 ? 'Read Wil\'s very last letter' : 'Read this chapter of the story', { test: () => (state.story || []).includes(ch.id), reward: i === STORY.length - 1 ? null : null }));

// --- Loyalty ---------------------------------------------------------------
achFamily('loyal', 'streak', ['Back Again', 'A Full Week', 'Fortnight', 'Month of Luck', 'Two Months', 'Hundred-Day Habit'], [2, 7, 14, 30, 60, 100], () => state.stats.bestStreak || 0, 'days in a row',
  [null, null, null, null, null, { gold: 10 }]);
achFamily('loyal', 'days', ['A Week of Visits', 'Thirty Days', 'Hundred Days', 'A Year at the Gull'], [7, 30, 100, 365], achFv('days'), 'days played', [null, null, null, null]);
EVENTS.concat([WEEKEND_EVENT]).forEach((e) => achAdd('loyal', 'e_' + e.id, e.name, `Play during a ${e.name}`, { test: achFlag('e_' + e.id) }));
achAdd('loyal', 'away1', 'Coffee Break', 'Come back after an hour away', { test: () => (state.feats.awayMin || 0) >= 60 });
achAdd('loyal', 'away8', 'Good Night\'s Sleep', 'Come back after 8 hours away', { test: () => (state.feats.awayMin || 0) >= 480, reward: { spins: 3 } });
achFamily('loyal', 'run', ['Long Shift', 'Double Shift', 'All-Nighter'], [120, 300, 1440], () => state.stats.bestRunMin || 0, 'minutes in one run', [null, null, null]);

// --- Regulars: daily bonuses collected in total. Only for show, apart from the four that announce a new casino card.
achFamily('daily', 'dtot', ['First Visit', 'Three Visits', 'Familiar Face', 'Two Weeks Running', 'Saved a Stool', 'Known by Name', 'Fifty Mornings',
  'Part of the Furniture', 'Hundred Visits', 'Old Hand', 'Two Hundred Days', 'Pier Veteran', 'A Year of Mornings', 'Local Institution', 'Two Years In', 'A Thousand Mornings'],
  [1, 3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 250, 365, 500, 730, 1000], dailyTotal, 'daily bonuses collected',
  [null, null, { card: 'coffee' }, null, null, { card: 'punch' }, null, null, { card: 'regular' }, null, null, null, { card: 'anniv' }]);
achFamily('daily', 'dweek', ['Seventh Day', 'A Month of Sundays', 'Season Ticket', 'Every Week a Year'], [1, 4, 13, 52], () => (state.daily && state.daily.weeks) || 0, 'full weeks claimed (day 7 of the streak)');
ACHIEVEMENTS.find((a) => a.id === 'dtot1').desc = 'Collect your first daily bonus';
// Past a year of bonuses: still there to earn, but the milestones (and the Gilded Gull) don't wait for them
ACHIEVEMENTS.filter((a) => (a.id.indexOf('dtot') === 0 && a.goal > 365) || a.id === 'dweek4').forEach((a) => { a.extra = true; });

// --- Secrets (hidden until earned) -----------------------------------------
achAdd('secret', 'logo', 'Lucky Number', 'Tap the 7 seven times', { test: () => (state.feats.logo || 0) >= 7, secret: true, reward: null });
achAdd('secret', 'night', 'Night Owl', 'Play between midnight and 4 in the morning', { test: achFlag('night'), secret: true });
achAdd('secret', 'early', 'Early Bird', 'Play between 5 and 7 in the morning', { test: achFlag('early'), secret: true });
achAdd('secret', 'quietjack', 'Silent Jackpot', 'Hit a jackpot with the sound off', { test: achFlag('quietjack'), secret: true });
achAdd('secret', 'export', 'Belt and Braces', 'Export your save', { test: achFlag('export'), secret: true });
achAdd('secret', 'track', 'Change the Record', 'Pick another music track', { test: achFlag('track'), secret: true });
achAdd('secret', 'broke', 'Down to the Last Coin', 'Spend until less than 1% of your coins is left, with over a million spent', { test: achFlag('broke'), secret: true });
achAdd('secret', 'guide', 'Read the Manual', 'Open the guide', { test: achFlag('guide'), secret: true });
achAdd('secret', 'gazette', 'Read All About It', 'Tap the Pier Gazette for the next headline', { test: () => (state.feats.gazette || 0) >= 1, secret: true });
achAdd('secret', 'gazette25', 'Hold the Front Page', 'Tap the Pier Gazette 25 times', { test: () => (state.feats.gazette || 0) >= 25, secret: true });
achAdd('secret', 'idle', 'Hands Off', 'Leave the game open for 10 minutes without a tap', { test: achFlag('idle'), secret: true, reward: { spins: 2 } });
achAdd('secret', 'allcats', 'Completionist', 'Earn an achievement in every category', { test: () => ACH_CATS.filter((c) => c.id !== 'secret' && c.id !== 'goal' && !c.night).every((c) => ACHIEVEMENTS.some((a) => a.cat === c.id && state.ach[a.id])), secret: true, reward: null });

// --- Collection (Dec 18): card variants, stickers, card backs, earned machine looks ---------
achFamily('collect', 'foil', ['Shiny!', 'Foil Collector', 'Hall of Mirrors'], [1, 10, 25], () => foilKinds(), 'different foil cards', [null, null, { gold: 5 }]);
achAdd('collect', 'foilhand', 'Holo Hand', 'Three foil cards in your hand at once', { test: () => (state.feats.foilHand || 0) >= 3, secret: true, reward: null });
achAdd('collect', 'misprint', 'Printer\'s Error', 'Draw a misprint card', { test: () => misprintKinds() >= 1, secret: true, reward: null });
achFamily('collect', 'misp', ['Spot the Difference', 'Error Collector'], [3, 10], () => misprintKinds(), 'different misprint cards', [null, null]);
achFamily('collect', 'stick', ['Sticky Fingers', 'Sticker Book', 'Every Sticker'], [1, 10, STICKERS.length], () => state.coll.stickers.length, 'stickers collected', [null, { spins: 5 }, null]);
achFamily('collect', 'back', ['New Backs', 'Every Back'], [3, CARD_BACKS.length], () => state.coll.backs.length, 'card backs collected', [null, null]);
achFamily('collect', 'look', ['Earned, Not Bought', 'Showroom'], [1, SKINS.filter((k) => k.test).length], () => SKINS.filter((k) => k.test && state.skins.indexOf(k.id) >= 0).length, 'machine looks earned', [null, null]);
achAdd('collect', 'lookbuy', 'Window Shopping', 'Buy a sticker or card back in the Crown shop', { val: achFv('looksBought'), goal: 1 });
achAdd('collect', 'stickmove', 'Sticker Bomb', 'Move your stickers around 30 times', { val: achFv('stickerMoves'), goal: 30 });

// --- Odd Jobs (Dec 18): silly, sometimes hard. Some give a casino card or a sticker, some nothing at all. ---------
achAdd('meme', 'm_burst', 'Breaking News', 'Tap the Pier Gazette 10 times within 10 seconds', { test: achFlag('gzburst') });
achAdd('meme', 'm_press', 'Stop the Presses', 'Tap the Pier Gazette 100 times', { val: achFv('gazette'), goal: 100, reward: { card: 'newsie' } });
achAdd('meme', 'm_onereel', 'One Reel Wonder', 'Earn a million coins in one run with just one reel on the machine', { test: achFlag('onereel'), reward: { card: 'onereel' } });
achAdd('meme', 'm_mash', 'Button Masher', 'Pull the lever 30 times within 10 seconds', { test: achFlag('mash'), reward: { card: 'masher' } });
achAdd('meme', 'm_dry', 'Dry Spell', '10 spins in a row without a single combo, with 3 reels or more', { test: achFlag('dry'), reward: { card: 'dud' } });
achAdd('meme', 'm_worst', 'Contrarian', 'Pick the weakest card of an offer 25 times', { val: achFv('worst'), goal: 25, reward: { card: 'contra' } });
achAdd('meme', 'm_paper', 'Paper Hands', `Cash out at exactly ${CONFIG.cashoutMinLevels} levels`, { test: achFlag('paper'), secret: true });
achAdd('meme', 'm_hoard', 'Dragon\'s Hoard', 'Sit on 500 crowns at once', { test: () => state.crowns >= 500 });
achAdd('meme', 'm_window', 'Window Shopper', 'Open the Shop 30 times without spending a crown', { val: achFv('window'), goal: 30, secret: true });
achAdd('meme', 'm_logo', 'Seventy-Seven', 'Tap the 7 in the logo 77 times', { val: achFv('logo'), goal: 77, secret: true, reward: null });
achAdd('meme', 'm_dj', 'Indecisive DJ', 'Change the music track 10 times', { val: achFv('track'), goal: 10 });
achAdd('meme', 'm_jinx5', 'Cursed Hand', 'Five jinx cards in your hand at once', { test: () => (state.feats.jinxHand || 0) >= 5, secret: true });
achAdd('meme', 'm_speed', 'Speed Run', `${CONFIG.cashoutMinLevels} levels within 2 minutes of a new run`, { test: achFlag('speedrun') });
achAdd('meme', 'm_book', 'Bookworm', 'Open the Story 20 times', { val: achFv('storyOpen'), goal: 20 });
achAdd('meme', 'm_gone', 'Gone Fishing', 'Come back after three days away', { test: () => (state.feats.awayMin || 0) >= 4320, secret: true });
achAdd('meme', 'm_farm', 'Bet the Farm', 'Lose at Double or Nothing while holding over a trillion coins', { test: achFlag('farm'), secret: true });
achAdd('meme', 'm_mute', 'Silent Treatment', 'Play 30 minutes with the music and the sound off', { val: () => Math.floor((state.feats.muteSec || 0) / 60), goal: 30 });
achAdd('meme', 'm_fashion', 'Fashion Victim', 'Change the machine colour 20 times', { val: achFv('skinSwap'), goal: 20 });

// --- After Hours (Dec 24): the secret layer after the win. None of it shows before the chart is turned over,
// and none of it counts for the milestones or the Gilded Gull. All of it needs state.night.
const nightVal = (fn) => () => (state.night ? fn() : 0);
const nightTest = (fn) => () => !!state.night && !!fn();
const nAdd = (id, name, desc, o) => achAdd('night', id, name, desc, o);
const nFam = (id, names, goals, val, what, rewards) => achFamily('night', id, names, goals, nightVal(val), what, rewards);
nAdd('n_found', 'The Other Side', 'Turn Wil\'s chart over', { test: nightTest(() => true), reward: { card: 'blank' } });
nFam('n_star', ['Company', 'A Full Table', 'Standing Room', 'The Whole Promenade', 'Nearly Everybody', 'Nobody Left Out'], [1, 10, 25, 50, 75, 99], () => nightStars(), 'stars on the back of the chart', [null, { card: 'clerk' }]);
CONSTELLATIONS.filter((C) => C.count).forEach((C) => nAdd('n_see_' + C.id, `Found: ${C.name}`, C.how, { test: () => nightFound(C.id) }));
CONSTELLATIONS.forEach((C) => nAdd('n_fin_' + C.id, `${C.name}, Finished`, `Light every star of ${C.name}`, { test: () => nightDone(C.id), reward: { card: C.card } }));
nAdd('n_lantern', 'The Last Bulb', 'Light the lantern in the middle', { test: () => nightDone('lantern'), reward: { card: 'lantern' } });
nFam('n_oil', ['Topped Up', 'Burning Bright', 'Seen from Sea', 'Seen from Space', 'Brighter than the Day'], [1, 5, 10, 25, 50], () => state.night.oil, 'flasks of oil in the lantern');
nFam('n_pier', ['Third Pier Lucky', 'Pier Pressure', 'Coastline', 'Landlord of the Sea'], [3, 4, 6, 8], () => pierCount() + 1, 'piers opened', [{ card: 'ferry' }]);
nAdd('n_rules', 'House Rules', 'Collect every pier rule', { test: nightTest(() => !pierRulesLeft().length) });
nAdd('n_again', 'Second Nature', 'Light the centre star again on a later pier', { test: nightTest(() => pierCount() > 0 && state.won) });
nFam('n_brk', ['Repeat Offender', 'Known to the Police', 'The Bank Sends Flowers'], [60, 80, 120], NIGHT_COUNTS.breaks, 'times breaking the bank', [{ card: 'strongbox' }]);
nFam('n_smelt', ['Two Hundred Fires', 'Ines Buys a Fan', 'The Sun Is Jealous'], [200, 400, 800], NIGHT_COUNTS.smelts, 'smelts');
nFam('n_coin', ['Googol', 'Out of Zeros', 'The Calculator Gave Up', 'More than Atoms'], [1e100, 1e140, 1e180, 1e220], () => state.stats.bestMoney || 0, 'coins at once', [null, { card: 'undertow' }]);
nFam('n_wag', ['Harlan Sighs', 'Harlan Sells the Umbrella', 'Harlan Laughs'], [3, 10, 25], NIGHT_COUNTS.wagers, 'wagers won', [null, { card: 'umbrella' }]);
nAdd('n_triple', 'Three Hands Behind Your Back', 'Win Harlan\'s Wager with three handicaps at once', { test: nightTest(() => state.wager && state.wager.won && state.wager.rules.length === 3) });
nFam('n_spin', ['Ten Million Turns', 'Still Going', 'She Never Sleeps'], [1e7, 2.5e7, 1e8], () => state.stats.spins, 'spins');
nFam('n_jack', ['Hearing Bells', 'Always Hearing Bells', 'What Bells?'], [25000, 1e5, 5e5], NIGHT_COUNTS.jackpots, 'jackpots');
nFam('n_wheel', ['Wheelwright', 'Perpetual Carnival'], [10000, 50000], NIGHT_COUNTS.wheelSpins, 'wheel spins');
nFam('n_round', ['Dot Needs a Chair', 'Dot Needs a Holiday'], [250, 1000], NIGHT_COUNTS.rounds, 'rounds through the deck');
nFam('n_card', ['Night Dealer', 'Midnight Deck', 'Every Secret Card'], [5, 10, NIGHT_CARDS.length], () => nightCards(), 'After Hours cards unlocked');
nAdd('n_hand', 'Midnight Hand', 'Five different After Hours cards in your hand at once', { test: nightTest(() => NIGHT_CARDS.filter((c) => inHand(c.id)).length >= 5) });
nAdd('n_flip', 'Which Way Is Up', 'Turn the chart over 30 times', { val: nightVal(() => state.feats.flips || 0), goal: 30 });
nAdd('n_moth', 'Moth', 'Tap the lantern 20 times before it burns', { test: nightTest(() => (state.feats.moth || 0) >= 20), secret: true });
nAdd('n_watch', 'Keeper of the Lights', 'Look at the back of the chart for five minutes in a row', { test: nightTest(() => state.feats.nightWatch), secret: true });
ACHIEVEMENTS.filter((a) => a.cat === 'night').forEach((a) => { a.extra = true; a.night = true; });
// Achievements the player may know about
const knownAch = () => ACHIEVEMENTS.filter((a) => !a.night || state.night);

// --- Milestones: the long goal. Counted over all other achievements; the last one gives a machine colour you can't buy.
const achBase = () => ACHIEVEMENTS.filter((a) => a.cat !== 'goal' && !a.extra);
const achBaseCount = () => achBase().filter((a) => state.ach[a.id]).length;
[[50, 'Getting Noticed', null], [100, 'Local Legend', null], [150, 'Talk of the Pier', null], [200, 'Hall of Fame', null]].forEach(([n, name, reward], i) =>
  achAdd('goal', 'goal' + (i + 1), name, `Earn ${n} achievements`, { val: achBaseCount, goal: n, reward }));
achAdd('goal', 'goalall', 'The Gilded Gull', 'Earn every achievement', { val: achBaseCount, goal: 0, reward: { skin: 'gull' } });
ACHIEVEMENTS[ACHIEVEMENTS.length - 1].goal = achBase().length;

// ---------------------------------------------------------------------------
// Checking and rewards
// ---------------------------------------------------------------------------
// Lifetime counters run on over every pier (see lifetime in core.js)
const achDone = (a) => lifetime(() => (a.val ? a.val() >= a.goal : a.test()));
function achRewardText(r) {
  if (!r) return '';
  return Object.keys(r).map((k) => {
    if (k === 'skin') return `the ${SKINS.find((x) => x.id === r.skin).name} machine colour`;
    if (k === 'card') return `the casino card ${specById(r.card).name}`;
    const n = r[k];
    return `+${n} ${{ crowns: 'crown', shards: 'gem shard', spins: 'wheel spin', tokens: 'token', gold: 'gold' }[k]}${n > 1 && k !== 'gold' ? 's' : ''}`;
  }).join(' and ');
}
function grantAchReward(r) {
  if (!r) return;
  // no crowns here: crowns only come from ads and the daily bonus (Pascal, Dec 18)
  if (r.shards) state.shards += r.shards;
  if (r.spins) state.wheelSpins += r.spins;
  if (r.tokens) state.tokens += r.tokens;
  if (r.gold) state.gold += r.gold;
  if (r.skin && !state.skins.includes(r.skin)) state.skins.push(r.skin);
  // r.card: nothing to give here; the card unlocks by itself (daily total or unlock: { ach }, see specUnlocked)
}
// Called with the trophy check. Also keeps the counters that only a look at the clock or the state can give.
function checkAchievements() {
  const f = state.feats, now = new Date();
  featMax('bestIps', incomePerSec());
  featMax('bestTokens', state.tokens);
  featMax('bestGold', state.gold);
  featMax('bestGulls', state.gulls || 1);
  featMax('bestDeck', deckCount());
  featMax('mostCut', state.cut.length);
  featMax('maxCopies', Math.max(0, ...SPECIALS.map((sp) => copiesOf(sp.id))));
  featMax('riskyHand', riskyInHand());
  featMax('pennies', inHandN('penny'));
  featMax('jinxHand', jinxInHand());
  if (reelCount() === 1 && (state.earned || 0) >= 1e6) f.onereel = 1;
  if (state.stats.cashouts > 0 && totalLevels() >= CONFIG.cashoutMinLevels && runMinutes() < 2) f.speedrun = 1;
  const muteNow = Date.now();
  if (typeof settings !== 'undefined' && !settings.sound && !settings.music && f.muteAt && muteNow > f.muteAt && muteNow - f.muteAt < 5000) f.muteSec = (f.muteSec || 0) + (muteNow - f.muteAt) / 1000;
  f.muteAt = muteNow;
  if (typeof checkCollection === 'function') checkCollection();
  const day = dayKey(now);
  if (f.lastDay !== day) { f.lastDay = day; f.days = (f.days || 0) + 1; }
  const h = now.getHours();
  if (h < 4) f.night = 1;
  if (h >= 5 && h < 7) f.early = 1;
  for (const e of eventsOn(now)) f['e_' + e.id] = 1;
  // a big spend in the same run (a cash-out also empties the purse, but starts a new run)
  if (f.prevMoney > 1e6 && state.money < 0.01 * f.prevMoney && (state.earned || 0) >= (f.prevEarned || 0)) f.broke = 1;
  f.prevMoney = state.money; f.prevEarned = state.earned || 0;
  const got = [];
  for (let pass = 0; pass < 2; pass++) { // a second pass catches Completionist in the same check
    for (const a of ACHIEVEMENTS) {
      if (state.ach[a.id] || !achDone(a)) continue;
      state.ach[a.id] = Date.now();
      grantAchReward(a.reward);
      got.push(a);
    }
  }
  if (got.length) { achPerkDirty(); hook('achievement', got); }
  return got;
}
// ---------------------------------------------------------------------------
// Achievement bonuses (Pascal, Dec 18: achievements must feel rewarding). Every achievement gives a small
// permanent bonus of one kind; bonuses of the same kind ADD up (+1% and +2% income = +3%), and the total per
// kind is one factor in the game. Challenges are the opposite: their bonuses multiply (see chBonus in core.js).
// The kind comes from the category (taking turns when a category has two), the size from how far up its
// family the achievement is (Spinner 1, 2, 3 ...). An achievement may also name its own: perk: ['card', 0.02].
// Every 10 achievements in one category add +1% income on top (the old achievement rows).
// ---------------------------------------------------------------------------
const ACH_PERKS = {
  income:  { per: 0.01,   text: (v) => `+${pctA(v)} income` },
  first:   { per: 0.03,   text: (v) => `+${pctA(v)} income from payline 1` },
  chips:   { per: 0.008,  text: (v) => `+${pctA(v)} chips on cash-out` },
  card:    { per: 0.008,  text: (v) => `card meter +${pctA(v)}` },
  luck:    { per: 0.15,   text: (v) => `+${+v.toFixed(2)} luck` },
  wheel:   { per: 0.025,  text: (v) => `wheel prizes +${pctA(v)}` },
  offline: { per: 0.02,   text: (v) => `offline earnings +${pctA(v)}` },
  speed:   { per: 0.003,  text: (v) => `spins ${pctA(v)} faster` },
  start:   { per: 0.0004, text: (v) => `start each run with ${pctA(v)} of the last run's coins` },
};
const pctA = (v) => { const p = v * 100; return (p >= 10 ? Math.round(p) : p >= 1 ? +p.toFixed(1) : +p.toFixed(2)) + '%'; };
const ACH_CAT_PERKS = {
  goal: ['income', 'chips'], machine: ['speed', 'first'], combos: ['luck', 'first'], coins: ['income', 'start'], reels: ['first', 'income'],
  cards: ['card', 'luck'], deck: ['card', 'chips'], wheel: ['wheel', 'card'], prestige: ['chips', 'start'], challenge: ['chips', 'card'],
  mastery: ['income', 'luck'], meme: ['luck', 'income'], story: ['start', 'offline'], loyal: ['offline', 'wheel'], daily: ['offline', 'income'], secret: ['income', 'luck'], night: ['income', 'chips', 'card'],
};
const ACH_ROW = { size: 10, bonus: 0.01 };
(function assignPerks() {
  const fam = {}, turn = {};
  for (const a of ACHIEVEMENTS) {
    const f = a.id.replace(/\d+$/, '');
    const rank = fam[f] = fam[f] === undefined ? 0 : fam[f] + 1;
    if (a.perk) continue;
    const kinds = ACH_CAT_PERKS[a.cat] || ['income'];
    // a family keeps one kind; families and one-offs take turns
    let kind;
    if (rank > 0) kind = ACHIEVEMENTS.find((x) => x.id.replace(/\d+$/, '') === f && x.perk).perk[0];
    else { turn[a.cat] = (turn[a.cat] || 0) + 1; kind = kinds[(turn[a.cat] - 1) % kinds.length]; }
    const size = (1 + 0.5 * Math.min(rank, 4)) * (a.secret ? 2 : 1) * (a.cat === 'goal' ? 5 : 1) * (a.night ? 3 : a.extra ? 0.5 : 1);
    a.perk = [kind, ACH_PERKS[kind].per * size];
  }
})();
const achRows = (cat) => Math.floor(ACHIEVEMENTS.filter((a) => a.cat === cat && state.ach[a.id]).length / ACH_ROW.size);
const achRowTotal = () => ACH_CATS.filter((c) => c.id !== 'goal').reduce((n, c) => n + achRows(c.id), 0);
// Totals per kind, cached until the next achievement (or another save is loaded)
let achPerkVer = 0, achPerkCache = { s: null, ver: -1, v: {} };
function achPerk(kind) {
  if (achPerkCache.s !== state || achPerkCache.ver !== achPerkVer) {
    const v = {};
    for (const a of ACHIEVEMENTS) if (state.ach[a.id] && a.perk) v[a.perk[0]] = (v[a.perk[0]] || 0) + a.perk[1];
    v.income = (v.income || 0) + ACH_ROW.bonus * achRowTotal();
    achPerkCache = { s: state, ver: achPerkVer, v };
  }
  return achPerkCache.v[kind] || 0;
}
const achPerkDirty = () => { achPerkVer++; };
const achPerkText = (a) => (a.perk ? ACH_PERKS[a.perk[0]].text(a.perk[1]) : '');
// The bonuses this save has, one line per kind (for the Achievements screen)
const achPerkLines = () => Object.keys(ACH_PERKS).filter((k) => achPerk(k) > 0).map((k) => ACH_PERKS[k].text(achPerk(k)));
const achCount = () => ACHIEVEMENTS.filter((a) => state.ach[a.id]).length;
