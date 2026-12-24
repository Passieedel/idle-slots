'use strict';
// ===========================================================================
// After Hours: the secret layer after the win (Dec 24).
// The Bank Tree is drawn on one side of Wil's star chart. Once the game is won, one star too many shines at its
// edge. Tapping it turns the chart over: on the back are nine constellations, one star for everybody who kept
// Wil company on the pier, and her lantern in the middle. Nothing in the game says so before the player finds it.
//   - Stars cost Bank Notes, so breaking the bank keeps paying after the win. They are kept forever, on every pier.
//   - A constellation only shows once its riddle is solved (counters run from the moment the chart was turned).
//   - Its last star changes a rule of the game, and the finished picture gives a secret casino card.
//   - The lantern opens after all 99 stars. After that it takes oil, without an end.
// Loaded after config.js and before core.js: the secret cards join SPECIALS here (at the end, so saved card ids stay right).
// state.night = { at, base: {counter: value}, found: {id: time}, stars: {id: 1}, lantern: time, oil }, or null
// ===========================================================================
const NIGHT_COST = { small: 2, notable: 4, keystone: 8, crown: 30 };
const NIGHT_OIL = { cost: (l) => 10 + 2 * l, income: 3 };
const NIGHT_CROWN = { income: 1000, chips: 10 };

// pts: 11 stars, from the first one that opens to the last (which waits for the other ten); lines join them.
// small: effects the seven plain stars take turns with; big: stars 4, 7 and 10; last: the rule-changing star.
// count + goal: what the riddle asks (see nightCount in core.js). The last two need later piers: that sets the length of
// After Hours without a timer (one pier alone lit nearly everything within a day of the win in tools/player-sim.js).
const CONSTELLATIONS = [
  { id: 'gull', name: 'The Gull', color: '#e8dcc0', card: 'flock',
    riddle: 'She was here before any of us.', how: 'Turn the chart over', count: null, goal: 0,
    note: 'Turn it over, love. The front is the pier. The back is who it was for. I put the gull first, because she came first, and because she would have complained.',
    pts: [[-1, -0.1], [-0.7, -0.5], [-0.35, -0.45], [0, 0], [0.35, -0.45], [0.7, -0.5], [1, -0.1], [0, 0.4], [-0.22, 0.78], [0.22, 0.78], [0, -0.42]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [3, 7], [7, 8], [7, 9], [3, 10]],
    small: [{ income: 2 }, { cost: 0.8 }], big: [{ income: 5 }, { luck: 10 }, { income: 5 }], last: { income: 25, gullKeep: 1 },
    names: ['The gull with one foot', 'Her chicks', 'The baker', "The baker's boy", 'The ferry pilot', 'The girl who sold shells', 'Her sister', 'The deckchair man', 'The donkey', 'The donkey\'s owner', 'The gull herself'] },
  { id: 'lever', name: 'The Lever', color: '#d9412b', card: 'oldlever',
    riddle: 'She never answered to people who only watched. Show her your hands.', how: 'Pull the lever by hand 77 times', count: 'pulls', goal: 77,
    note: 'Teo wanted to make her electric in 1974. I told him a machine should know who it is working for. He fitted the motor anyway, but he left the lever on.',
    pts: [[-0.5, 0.9], [0.5, 0.9], [0.5, 0.45], [-0.5, 0.45], [0, 0.45], [0.15, 0.15], [0.3, -0.15], [0.45, -0.45], [0.28, -0.75], [0.8, -0.65], [0.6, -0.98]],
    lines: [[0, 1], [1, 2], [2, 4], [4, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 8], [7, 9], [8, 10], [9, 10]],
    small: [{ speed: 0.97 }, { income: 2 }], big: [{ speed: 0.9 }, { income: 5 }, { speed: 0.9 }], last: { pull: 25, income: 10 },
    names: ['The fairground boxer', 'The arm wrestler', 'The man who fixed clocks', 'The night porter', 'The organ grinder', 'The boy with a pocket of screws', 'The lift operator', 'The rower', 'The rower\'s rival', 'The left-handed twins', 'Teo, aged eleven'] },
  { id: 'cherries', name: 'The Cherries', color: '#e98f7a', card: 'orchard',
    riddle: 'Five in a row and the bell goes mad. Seven hundred and seventy-seven times, I counted.', how: 'Hit 777 jackpots', count: 'jackpots', goal: 777,
    note: 'A man won the jackpot on his first pull, bought the whole pier an ice cream, and never played again. I think about him more than I think about the ones who kept going.',
    pts: [[0.1, -0.95], [-0.25, -0.4], [0.35, -0.42], [-0.55, 0.1], [-0.88, 0.48], [-0.5, 0.86], [-0.15, 0.48], [0.52, -0.02], [0.25, 0.36], [0.88, 0.34], [0.58, 0.74]],
    lines: [[0, 1], [0, 2], [1, 3], [3, 4], [4, 5], [5, 6], [6, 3], [2, 7], [7, 8], [7, 9], [8, 10], [9, 10]],
    small: [{ luck: 4 }, { income: 2 }], big: [{ luck: 12 }, { shards: 10 }, { luck: 12 }], last: { jack: 5 },
    names: ['The ice cream man', 'The first-pull winner', 'The lucky widow', 'The student with one coin', 'The nun', 'The other nun', 'The bride', 'The best man', 'The jam maker', 'The fruit seller', 'Everyone who had an ice cream'] },
  { id: 'wheel', name: 'The Wheel', color: '#4f9a4a', card: 'bigwheel',
    riddle: 'Red, black, red, black. A hundred turns, and mind your step after.', how: 'Spin the wheel 100 times', count: 'wheelSpins', goal: 100,
    note: 'It came off a carnival that went broke in the rain. They left the wheel as payment for soup. Best soup I ever sold.',
    pts: [[0, -0.92], [0.65, -0.65], [0.92, 0], [0.65, 0.65], [0, 0.92], [-0.65, 0.65], [-0.92, 0], [-0.65, -0.65], [0, -0.46], [0, 0.46], [0, 0]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [0, 8], [4, 9], [8, 10], [9, 10]],
    small: [{ wheel: 0.93 }, { income: 2 }], big: [{ runSpins: 10 }, { wheel: 0.7 }, { runSpins: 15 }], last: { prize: 3 },
    names: ['The carnival owner', 'The fire eater', 'The knife thrower', 'His patient wife', 'The strongman', 'The candyfloss girl', 'The man on stilts', 'The fortune teller', 'The dancing bear', 'The bear\'s friend', 'The soup cook'] },
  { id: 'fan', name: 'The Fan of Cards', color: '#5fb3c9', card: 'fifthsuit',
    riddle: 'Dot swears every deck has a bottom. Go and find it, seven times.', how: 'Play through your deck 7 times', count: 'rounds', goal: 7,
    note: 'Dot\'s mother dealt here before Dot did. She could cut to the queen of hearts with her eyes shut. She only ever cheated for people who needed the bus fare home.',
    pts: [[0, 0.9], [-0.88, -0.18], [-0.62, -0.6], [-0.22, -0.84], [0.22, -0.84], [0.62, -0.6], [0.88, -0.18], [-0.42, 0.34], [0.42, 0.34], [0, 0.3], [0, -0.3]],
    lines: [[0, 7], [7, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 8], [8, 0], [0, 9], [9, 10]],
    small: [{ meter: 1.25 }, { income: 2 }], big: [{ meter: 2 }, { luck: 10 }, { meter: 2 }], last: { family: 1 },
    names: ['The bridge club', 'The card sharp', 'The honest one', 'The sailor on leave', 'His parrot', 'The magician', 'The rabbit', 'The widower at table two', 'The bus driver', 'The queen of hearts', 'Dot\'s mother'] },
  { id: 'key', name: 'The Key', color: '#e0a412', card: 'deed',
    riddle: 'Harlan has it. He will never give it away, but he will bet it.', how: "Win Harlan's Wager", count: 'wagers', goal: 1,
    note: 'Yes, he is on here. He was a skinny boy with a good umbrella, and I let him play for free. You don\'t cross out a bulb because the man forgot he had one.',
    pts: [[0, -0.95], [0.36, -0.7], [0.2, -0.28], [-0.2, -0.28], [-0.36, -0.7], [0, 0], [0, 0.4], [0, 0.92], [0.42, 0.92], [0.36, 0.46], [0, -0.62]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [2, 5], [3, 5], [5, 6], [6, 7], [7, 8], [6, 9], [0, 10]],
    small: [{ chips: 1.3 }, { income: 2 }], big: [{ chips: 2 }, { chips: 2 }, { chips: 3 }], last: { wager: 3 },
    names: ['The locksmith', 'The landlady', 'Her lodger', 'The clerk who counts it all', 'The clerk\'s gran', 'The pawnbroker', 'The postman', 'The tax inspector', 'The rent collector', 'The chip shop owner', 'Harlan, aged nine'] },
  { id: 'flame', name: 'The Flame', color: '#e0702a', card: 'ember',
    riddle: 'Ines does not count days. She counts fires. Seven will do.', how: 'Smelt 7 times', count: 'smelts', goal: 7,
    note: 'Ines melted her wedding ring for the first gear in that machine. She said it was the only part of the marriage worth keeping warm.',
    pts: [[0, 0.95], [-0.45, 0.8], [-0.66, 0.35], [-0.42, -0.1], [-0.2, -0.45], [0, -0.95], [0.25, -0.4], [0.5, 0], [0.66, 0.4], [0.42, 0.8], [0, 0.36]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 0], [0, 10]],
    small: [{ smelt: 0.7 }, { gold: 1.5 }], big: [{ smelt: 0.3 }, { startGold: 500 }, { gold: 4 }], last: { keepShop: 1 },
    names: ['The coal man', 'The coal man\'s horse', 'The glass blower', 'The blacksmith', 'The chestnut seller', 'The lamplighter', 'The stoker', 'The brandy maker', 'The chimney sweep', 'The cook at the Anchor', 'Ines\' husband, briefly'] },
  { id: 'bell', name: 'The Bell', color: '#f0c419', card: 'nightbell',
    riddle: 'The bank across the water had an alarm too. One night it rang three times. I was nowhere near it.', how: 'Break the bank 3 times on a later pier', count: 'farBreaks', goal: 3,
    note: 'All right. I was a little bit near it.',
    pts: [[0, -0.95], [-0.35, -0.6], [-0.45, -0.1], [-0.55, 0.35], [-0.86, 0.6], [0, 0.62], [0.86, 0.6], [0.55, 0.35], [0.45, -0.1], [0.35, -0.6], [0, 0.96]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 0], [5, 10]],
    small: [{ income: 2 }, { chips: 1.4 }], big: [{ notes: 1 }, { need: 0.01 }, { notes: 2 }], last: { notes: 3, need: 0.01 },
    names: ['The night watchman', 'His very deep sleep', 'The bank manager', 'The cleaner with the keys', 'The getaway cyclist', 'The bell ringer', 'The constable', 'The constable\'s dog', 'The witness who saw nothing', 'The newspaper boy', 'Whoever it was'] },
  { id: 'anchor', name: 'The Anchor', color: '#8fb0d8', card: 'anchor',
    riddle: 'You can\'t see this one from the first pier, and not from the second. I had to row on.', how: 'Open a third pier', count: 'piers', goal: 2,
    note: 'I went across the bay once, to see our lights from the other side. I stayed an hour. Then I rowed home, because somebody had to switch them off.',
    pts: [[0, -0.95], [0, -0.6], [-0.45, -0.46], [0.45, -0.46], [0, -0.1], [0, 0.4], [0, 0.92], [-0.5, 0.72], [0.5, 0.72], [-0.92, 0.25], [0.92, 0.25]],
    lines: [[0, 1], [1, 2], [1, 3], [1, 4], [4, 5], [5, 6], [6, 7], [6, 8], [7, 9], [8, 10]],
    small: [{ income: 2 }, { chips: 1.3 }], big: [{ income: 10 }, { offline: 2 }, { pierNotes: 10 }], last: { pierNotes: 25 },
    names: ['The boat builder', 'The lighthouse keeper', 'The cat at the lighthouse', 'The net mender', 'The swimmer', 'The coast guard', 'The boy who waved', 'The woman who waved back', 'The oyster seller', 'The captain of nothing much', 'Somebody across the bay'] },
];

const NIGHT_FX_TEXT = {
  gullKeep: () => 'The flock stays through smelts and breaks', pull: (v) => `Lever pulls earn ×${v}`, jack: (v) => `Jackpots pay ×${v}`,
  runSpins: (v) => `Every run starts with +${v} wheel spins`, prize: (v) => `Wheel prizes ×${v}`,
  family: () => 'Two cards of a family in your hand are enough', wager: (v) => `Harlan's Wager pays ×${v}`,
  keepShop: () => 'Breaking the bank keeps your chip shop', offline: (v) => `Offline earnings ×${v}`,
  pierNotes: (v) => `A new pier starts with +${v} Bank Notes`, lantern: () => 'Every light is on',
};
Object.assign(TREE_FX_TEXT, NIGHT_FX_TEXT);

// The nodes, in the same shape as TREE: nine pictures in a ring around the lantern
const NIGHT = (() => {
  const nodes = [{ id: 'n-lantern', b: -1, kind: 'crown', name: "Wil's Lantern", fx: Object.assign({ lantern: 1 }, NIGHT_CROWN), cost: NIGHT_COST.crown, x: 0, y: 0, links: [] }];
  const byId = { 'n-lantern': nodes[0] };
  CONSTELLATIONS.forEach((C, bi) => {
    const a = -Math.PI / 2 + (bi * 2 * Math.PI) / CONSTELLATIONS.length, cx = 455 * Math.cos(a), cy = 455 * Math.sin(a), size = 122;
    let k = 0;
    C.pts.forEach(([x, y], i) => {
      const last = i === 10, big = i === 3 || i === 6 || i === 9;
      const kind = last ? 'keystone' : big ? 'notable' : 'small';
      const n = { id: `n-${C.id}-${i}`, b: bi, kind, name: C.names[i], fx: last ? C.last : big ? C.big[i / 3 - 1] : C.small[k++ % C.small.length],
        cost: NIGHT_COST[kind], x: cx + x * size, y: cy + y * size, links: [], root: i === 0, last };
      nodes.push(n); byId[n.id] = n;
    });
    for (const [p, q] of C.lines) { const A = byId[`n-${C.id}-${p}`], B = byId[`n-${C.id}-${q}`]; A.links.push(B.id); B.links.push(A.id); }
    C.x = cx; C.y = cy;
  });
  return { nodes, byId, size: nodes.length - 1 };
})();

// Secret casino cards. night: true keeps a card out of the Locked list and out of the counts until the chart is turned.
// unlock: { night: id } a finished constellation, { night: 'lantern' }, or an After Hours achievement.
const NIGHT_CARDS = [
  { id: 'blank',     icon: '🃏', name: 'Blank Card',        desc: 'On draw: card meter +100% of a draw',                   unlock: { ach: 'n_found' }, gain: { meter: 1 }, fam: 'casino' },
  { id: 'clerk',     icon: '📜', name: 'The Clerk',         desc: 'In hand: chips on cash-out ×1.5 and card meter ×1.5',   unlock: { ach: 'n_star2' }, fx: { chips: 1.5, meter: 1.5 }, fam: 'casino' },
  { id: 'flock',     icon: '🐦', name: 'White Flock',       desc: 'In hand: all income ×4',                                unlock: { night: 'gull' }, fx: { income: 4 }, fam: 'pier' },
  { id: 'oldlever',  icon: '✊', name: 'The First Lever',   desc: 'In hand: lever pulls earn ×50 and spins 15% faster',    unlock: { night: 'lever' }, fx: { pull: 50, speed: 0.85 }, fam: 'foundry' },
  { id: 'orchard',   icon: '🍒', name: 'The Orchard',       desc: 'In hand: Cherries are worth 25× and +10 luck',          unlock: { night: 'cherries' }, fx: { sym: [[0, 25]], luck: 10 }, fam: 'fair' },
  { id: 'bigwheel',  icon: '🎡', name: 'The Big Wheel',     desc: 'On draw: +10 wheel spins and +50 tokens',               unlock: { night: 'wheel' }, gain: { spins: 10, tokens: 50 }, fam: 'fair' },
  { id: 'fifthsuit', icon: '🎴', name: 'The Fifth Suit',    desc: 'In hand: card meter fills ×2.5 faster',                 unlock: { night: 'fan' }, fx: { meter: 2.5 }, fam: 'casino' },
  { id: 'deed',      icon: '📜', name: 'The Deed',          desc: 'In hand: chips on cash-out ×2.5',                       unlock: { night: 'key' }, fx: { chips: 2.5 }, fam: 'casino' },
  { id: 'ember',     icon: '🔥', name: 'The Last Ember',    desc: 'On draw: +8 gem shards',                                unlock: { night: 'flame' }, gain: { shards: 8 }, fam: 'foundry' },
  { id: 'nightbell', icon: '🔔', name: 'The Night Bell',    desc: 'In hand: all income ×3 and chips on cash-out ×1.5',     unlock: { night: 'bell' }, fx: { income: 3, chips: 1.5 }, fam: 'foundry' },
  { id: 'anchor',    icon: '🌙', name: 'Anchor',            desc: 'In hand: income +5% for every star on the back of the chart', unlock: { night: 'anchor' }, fx: { perStar: 0.05 }, fam: 'pier' },
  { id: 'umbrella',  icon: '✨', name: 'The Good Umbrella', desc: 'In hand: chips on cash-out ×2 and +10 luck',            unlock: { ach: 'n_wag2' }, fx: { chips: 2, luck: 10 }, fam: 'pier' },
  { id: 'strongbox', icon: '💰', name: 'Strongbox',         desc: 'On draw: coins worth 20 minutes of income',             unlock: { ach: 'n_brk1' }, gain: { coins: 1200 }, fam: 'foundry' },
  { id: 'ferry',     icon: '🌙', name: 'The Night Ferry',   desc: 'In hand: all income ×8, but spins 30% slower',          unlock: { ach: 'n_pier1' }, fx: { income: 8, speed: 1.3 }, risky: true, fam: 'pier' },
  { id: 'undertow',  icon: '🌀', name: 'Undertow',          desc: 'In hand: chips on cash-out ×4, but all income ×0.25',   unlock: { ach: 'n_coin2' }, fx: { chips: 4, income: 0.25 }, risky: true, fam: 'fair' },
  { id: 'lantern',   icon: '🔥', name: "Wil's Lantern",     desc: 'In hand: all income ×10, chips on cash-out ×3 and +20 luck', unlock: { night: 'lantern' }, fx: { income: 10, chips: 3, luck: 20 }, fam: 'pier' },
];
for (const c of NIGHT_CARDS) {
  c.night = true;
  SPECIALS.push(c);
  FAMILIES.find((f) => f.id === c.fam).cards.push(c.id);
}

// The letter that ends it, shown when the lantern is lit
const NIGHT_ENDING = [
  'Ninety-nine lights on two shores. Every one of them somebody who once sat down next to an old woman and her machine and stayed for one more spin.',
  '"I kept one bulb back," the last note says. It is taped inside the lantern, where only the person lighting it would look. "I didn\'t know your name when I drew this. I only knew that somebody would come."',
  '"It\'s yours. It always was. Now the pier is full." — Wil',
];
