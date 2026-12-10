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

  // Speciale symbolen. Ze vallen los van je geluk: elke rol heeft een eigen kans.
  // Joker: telt als het symbool dat de beste combo maakt. Gratis lot: 3 of meer in één spin (over alle winlijnen) starten free spins.
  special: {
    joker: { icon: '🃏', name: 'Joker',       chance: (l) => 0.01 + 0.005 * l },
    lot:   { icon: '🎟️', name: 'Gratis lot', chance: (l) => 0.02 + 0.005 * l },
  },
  freeSpinsBase: 5,        // free spins bij 3 loten
  freeSpinsPerExtra: 3,    // extra free spins per lot boven de 3
  freeSpinMult: (l) => 3 + 0.5 * l, // winst tijdens free spins
  freeSpinInterval: 450,   // ms tussen free spins
  freeSpinPts: 5,          // kaartpunten per free-spinronde (alleen bij 3+ loten)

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
  // Elke rol is een eigen eenheid met eigen niveaus. g = rolnummer over alle winlijnen (0 = eerste rol, 24 = laatste).
  // Rollen koop je op volgorde; de eerste rol van een nieuwe winlijn kost extra.
  cellPrice: (g) => (g === 0 ? 0 : 10 * Math.pow(6, g) * (g % 5 === 0 ? 3 : 1)),
  cellValue: (g) => Math.pow(2.5, g),                    // winst per niveau van deze rol
  levelBase: (g) => 20 * Math.pow(7, g),                 // prijs van niveau 2 van deze rol
  levelGrowth: 1.12,                                     // elk niveau 12% duurder
  // Vergulden: een rol die zijn plafond haalt, verguld je zelf. Dat geeft ×2 en kaartpunten, en het plafond gaat omhoog.
  goldCap: (n) => 75 * (n + 1),       // maximaal niveau na n keer vergulden: 75, 150, 225 ...
  goldMult: 2,                        // kracht per keer vergulden
  goldPts: 10,                        // kaartpunten per keer vergulden

  // Snelheid: niveau 0 = alleen zelf aan de hendel trekken; niveau 1 zet de automaat aan.
  speedCost: (lvl) => (lvl === 0 ? 20 : 60 * Math.pow(4, lvl - 1)),
  speedInterval: (lvl) => 1600 * Math.pow(0.9, Math.max(0, lvl - 1)), // ms tussen spins (voor klaveren)
  speedMaxLevel: 16,
  minInterval: 200,
  luckCost: (lvl) => 200 * Math.pow(2.8, lvl),
  luckDecay: 0.96, // geluk = 1 + 2 × (1 − 0,96^punten)

  // Cash-out (prestige) naar chips
  cashoutMinLevels: 250,
  chipsFor: (levels) => Math.floor(levels / 5), // lineair: elk niveau telt even zwaar

  // Smeltoven (derde reset) naar een edelsteen en goudstaven
  vipMinChips: 4000,
  barsFor: (chips) => Math.floor(Math.sqrt(chips / 500)),

  // Kaarten
  cardNeed: (drawn) => 4 * Math.pow(1.05, drawn),
  albumBonus: 0.005, // +0,5% inkomen per kaart die je ooit hebt getrokken

  // Roulette (beloningswiel)
  rouletteEvery: 60,       // seconden per gratis roulettespin
  rouletteCap: 10,         // basis-maximum opgespaarde spins
  multiSpinPower: 0.85,    // multispin met n spins = beloning × n^0,85
  tierRewardMult: 4,       // elke nieuwe tafel: alle wielbeloningen ×4
  tierCostMult: 25,        // ... en jeton-upgrades ×25 duurder
  newTableNeed: 15,        // zoveel jeton-upgrades nodig voor een nieuwe tafel

  // Offline
  offlineBaseHours: 6,
  spinAnimMs: 350,
};

// Instellingen: apart opgeslagen, blijven ook na "Alles wissen"
const SETTINGS_KEY = 'idle-slots-settings';
let settings = Object.assign({ sound: true, volume: 0.5, num: 'kort', tutDone: false }, (() => {
  try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; } catch (e) { return {}; }
})());
const saveSettings = () => localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));

// Toernooi-effecten op de kosten van de automaat
for (const key of ['cellPrice', 'levelBase', 'speedCost', 'luckCost']) {
  const base = CONFIG[key];
  CONFIG[key] = (...a) => base(...a) * (inT('kas') ? 10 : 1) * (key === 'levelBase' && hasT('kas') ? 0.8 : 1);
}

// Chip-ladder: eenmalige upgrades die je op volgorde koopt; elke trede opent een nieuw systeem. Reset bij omsmelten.
const LADDER = [
  { id: 'keuze2',   name: 'Kiesbare kaarten',   desc: 'Kies bij elke trekking uit 2 kaarten',                       cost: 10 },
  { id: 'autoniv',  name: 'Monteur',            desc: 'Koopt vanzelf het goedkoopste: niveaus, rollen en snelheid',  cost: 30 },
  { id: 'autogoud', name: 'Goudsmid',           desc: 'Rollen die hun plafond halen, worden vanzelf verguld',        cost: 120 },
  { id: 'keuze3',   name: 'Ruime keuze',        desc: 'Kies bij elke trekking uit 3 kaarten',                       cost: 1500 },
  { id: 'lijst',    name: 'Lijstenmaker',       desc: '+1 lijst bij elke cash-out waarin je het deck rond bent geweest', cost: 40000 },
  { id: 'autokies', name: 'Kaartlezer',         desc: 'Kiest meteen de hoogste kaart uit het aanbod',              cost: 320000 },
];
const hasRung = (id) => LADDER.findIndex((x) => x.id === id) < (state.ladder || 0);
function buyRung() {
  const it = LADDER[state.ladder || 0];
  if (!it || state.chips < it.cost) return;
  state.chips -= it.cost;
  state.ladder = (state.ladder || 0) + 1;
  save(); render();
  flash(`Chip-ladder: ${it.name} geopend`);
}

// Chip-winkel (blijft bij cash-out, reset bij omsmelten)
const CHIP_SHOP = [
  { id: 'huis',     name: 'Huisvoordeel',   desc: 'Al je inkomen ×1,5 per niveau',                 cost: (l) => 2 * Math.pow(3, l) },
  { id: 'kapitaal', name: 'Startkapitaal',  desc: 'Begin na een cash-out met 100 × 10^niveau munten', cost: (l) => 2 * Math.pow(4, l) },
  { id: 'respin',   name: 'Gratis spin',    desc: 'Kans op een gratis extra spin (1 − 0,97^niveau)',   cost: (l) => 3 * Math.pow(2.5, l) },
  { id: 'schudder', name: 'Kaartenschudder',desc: 'Kaartmeter vult ×1,25 sneller per niveau',          cost: (l) => 5 * Math.pow(3, l) },
  { id: 'tafel',    name: 'Roulettetafel',  desc: 'Roulettespins komen 10% sneller per niveau',        cost: (l) => 5 * Math.pow(3, l) },
  { id: 'nacht',    name: 'Nachtdienst',    desc: '+2 uur maximale offline-tijd per niveau',           cost: (l) => 4 * Math.pow(2, l) },
  { id: 'pers',     name: 'Chipspers',      desc: 'Chips bij cash-out ×1,2 per niveau',               cost: (l) => 10 * Math.pow(5, l) },
  { id: 'joker',    name: 'Jokers in het deck', desc: 'Jokerkans +0,5% per rol per niveau',             cost: (l) => 4 * Math.pow(3, l), max: 6 },
  { id: 'lot',      name: 'Loterijbriefjes', desc: 'Kans op een gratis lot +0,5% per rol per niveau',   cost: (l) => 4 * Math.pow(3, l), max: 6 },
  { id: 'bonus',    name: 'Bonusronde',     desc: 'Free spins betalen +0,5× extra per niveau',          cost: (l) => 6 * Math.pow(3, l) },
  { id: 'rente',    name: 'Spaarrekening',  desc: 'Rente op je munten: +2% per uur per niveau, minder naarmate je meer spaart', cost: (l) => 6 * Math.pow(4, l), max: 5 },
  { id: 'talisman', name: 'Gelukstalisman', desc: '1 pechkaart minder per ronde door het deck',         cost: (l) => 8 * Math.pow(6, l), max: 2 },
];

// Smeltwinkel (sintels uit de smeltoven, blijft altijd)
const SMELT_SHOP = [
  { id: 'rij',      name: 'Extra winlijn',     desc: '+1 winlijn op je automaat per niveau',                         cost: (l) => 4 * Math.pow(4, l), max: 2 },
  { id: 'vlot',     name: 'Vlotte croupier',   desc: 'Een trekking kost 15% minder kaartpunten per niveau (sneller door het deck)', cost: (l) => 1 * Math.pow(2, l), max: 5 },
  { id: 'schaar',   name: 'Kaartschaar',       desc: 'Knip 4 gewone kaarten per niveau uit je deck (kleiner deck)',  cost: (l) => 1 * Math.pow(2, l), max: 6 },
  { id: 'gloed',    name: 'Gloeiende oven',    desc: '+1 sintel per keer omsmelten per niveau',                     cost: (l) => 2 * Math.pow(3, l), max: 3 },
  { id: 'geheugen', name: 'Ladderherinnering', desc: 'Na omsmelten staan de eerste treden van de chip-ladder al open (1 per niveau)', cost: (l) => 3 * Math.pow(3, l), max: 3 },
];

// Kluis (goudstaven, blijft altijd)
const VAULT_SHOP = [
  { id: 'gouden',   name: 'Gouden rollen',   desc: 'Al je inkomen ×3 per niveau',                     cost: (l) => 1 * Math.pow(2, l) },
  { id: 'magneet',  name: 'Chipmagneet',    desc: 'Chips bij cash-out ×1,5 per niveau',             cost: (l) => 2 * Math.pow(2, l) },
  { id: 'start',    name: 'Vliegende start', desc: 'Begin elke run met een extra rol op winlijn 1', cost: (l) => 3 * Math.pow(3, l), max: 4 },
  { id: 'album',    name: 'Gouden album',    desc: 'Albumbonus +0,5% extra per kaart per niveau',     cost: (l) => 2 * Math.pow(2.5, l) },
  { id: 'royaal',   name: 'Croupier royaal', desc: 'Alle wielbeloningen ×2 per niveau',                     cost: (l) => 1 * Math.pow(2, l) },
  { id: 'kist',     name: 'Grotere juwelenkist', desc: '+6 plaatsen in je juwelenkist',                     cost: (l) => 2 * Math.pow(2, l), max: 5 },
];

// Juwelen voor de sockets per winlijn (blijven altijd)
const JEWELS = {
  robijn:  { icon: '🔴', name: 'Robijn',  desc: (l) => `winst van deze lijn ×${1 + l}` },
  saffier: { icon: '🔵', name: 'Saffier', desc: (l) => `+${3 * l} gelukspunten op deze lijn` },
  smaragd: { icon: '🟢', name: 'Smaragd', desc: (l) => `kaartpunten van deze lijn ×${(1 + 0.5 * l).toFixed(1)}` },
};

// Smederij: van losse juwelen (💠) slijp je edelstenen. Drie gelijke edelstenen smelt je samen tot één van de volgende slijpvorm.
// Een edelsteen heeft een hoofdeffect (de soort hierboven) en een willekeurig bijeffect dat geldt zolang hij in een socket zit.
const FORGE = {
  cutCost: 2,                   // 💠 per nieuw geslepen edelsteen
  mergeCount: 3,                // zoveel gelijke stenen voor één steen van de volgende vorm
  chestBase: 12,                // plaatsen in de juwelenkist
  breakRefund: 1,               // 💠 terug als je een steen breekt
  tiers: [                      // lvl = sterkte van het hoofdeffect, power = sterkte van het bijeffect
    { name: 'Ruw',          lvl: 1,  power: 1,  color: '#9aa5a0' },
    { name: 'Geslepen',     lvl: 3,  power: 2.5, color: '#5dade2' },
    { name: 'Briljant',     lvl: 7,  power: 6,  color: '#af7ac5' },
    { name: 'Koninklijk',   lvl: 15, power: 15, color: '#f5b041' },
    { name: 'Legendarisch', lvl: 30, power: 40, color: '#ec407a' },
  ],
};
const TRAITS = {
  munt:  { name: 'Muntenregen', base: 0.10, desc: (v) => `inkomen +${pct(v)}` },
  kaart: { name: 'Kaartenhaai', base: 0.10, desc: (v) => `kaartpunten +${pct(v)}` },
  wiel:  { name: 'Croupiersgunst', base: 0.10, desc: (v) => `wielbeloningen +${pct(v)}` },
  chip:  { name: 'Hoge inzet', base: 0.05, desc: (v) => `chips bij cash-out +${pct(v)}` },
  tempo: { name: 'Snelle hand', base: 0.02, desc: (v) => `spins ${pct(v)} sneller` },
};
const pct = (v) => (v * 100 >= 10 ? Math.round(v * 100) : (v * 100).toFixed(1)) + '%';

// Toernooien: een run met een handicap. Je score is het aantal kaarttrekkingen in die run.
// Haal je het doel, dan krijg je eenmalig een blijvende beloning. Je beste score geeft daarnaast blijvend meer chips.
const TOURNEYS = [
  { id: 'kaal',    name: 'Kale kast',         rule: 'Combo\'s betalen niets extra uit',                 unlock: { cashouts: 1 }, goal: 12,
    reward: 'Alle combo-multipliers blijvend ×1,5' },
  { id: 'dicht',   name: 'Gesloten wiel',     rule: 'Het roulettewiel staat stil',                     unlock: { cashouts: 2 }, goal: 20,
    reward: 'Alle wielbeloningen blijvend ×2' },
  { id: 'bandiet', name: 'Eenarmige bandiet', rule: 'Je hebt maar één winlijn',                        unlock: { cashouts: 3 }, goal: 10,
    reward: 'Winlijn 1 verdient blijvend ×10' },
  { id: 'mouw',    name: 'Niets in de mouw',  rule: 'Je kaarten doen niets: geen kleureffecten en geen pokerhand',                           unlock: { cashouts: 5 }, goal: 20,
    reward: 'Elke run begint met 5 willekeurige kaarten' },
  { id: 'kas',     name: 'Krappe kas',        rule: 'Alles in de automaat kost ×10',                   unlock: { cashouts: 8 }, goal: 15,
    reward: 'Niveaus kosten blijvend 20% minder' },
  { id: 'hendel',  name: 'Aan de hendel',     rule: 'Geen automatische spins: trek zelf aan de hendel', unlock: { cashouts: 12 }, goal: 15,
    reward: 'Spins met de hendel verdienen blijvend ×3' },
  { id: 'huis',    name: 'Het huis wint',     rule: 'Al je inkomen ×0,01',                             unlock: { vips: 1 }, goal: 20,
    reward: 'Elke cash-out geeft 1 juweel' },
  { id: 'pech',    name: 'Pechavond',         rule: 'Zeldzame symbolen vallen veel minder vaak',       unlock: { vips: 2 }, goal: 20,
    reward: '+10 gelukspunten op alle winlijnen' },
  { id: 'slak',    name: 'Slakkengang',       rule: 'De automaat draait 4× zo traag',                  unlock: { cashouts: 20 }, goal: 15,
    reward: 'De automaat draait blijvend 15% sneller' },
  { id: 'kaal2',   name: 'Zonder sieraden',   rule: 'Je juwelen werken niet',                          unlock: { vips: 3 }, goal: 20,
    reward: 'Alle juweeleffecten blijvend ×1,5' },
];
// Erelijst: mijlpalen in treden. Elke behaalde trede geeft een kleine blijvende bonus.
const ACH_BOOSTS = {
  inkomen: (v) => `inkomen +${Math.round(v * 100)}%`,
  chips:   (v) => `chips +${Math.round(v * 100)}%`,
  kaart:   (v) => `kaartpunten +${Math.round(v * 100)}%`,
  wiel:    (v) => `wielbeloningen +${Math.round(v * 100)}%`,
  geluk:   (v) => `+${v} gelukspunten`,
  free:    (v) => `free spins +${v}× winst`,
};
const ACHIEVEMENTS = [
  { id: 'spins',   name: 'Draaier',          what: 'spins gedraaid',            val: () => state.stats.spins,             tiers: [100, 1e3, 1e4, 1e5, 1e6], boost: 'inkomen', per: 0.02 },
  { id: 'geld',    name: 'Miljonair',        what: 'munten tegelijk',           val: () => state.stats.bestMoney || 0,    tiers: [1e6, 1e12, 1e18, 1e24, 1e30], boost: 'inkomen', per: 0.02 },
  { id: 'niveaus', name: 'Klimmer',          what: 'niveaus in één run',        val: () => state.stats.bestLevels || 0,   tiers: [100, 250, 500, 1000, 2500], boost: 'inkomen', per: 0.03 },
  { id: 'jackpot', name: 'Geluksvogel',      what: 'jackpots',                  val: () => state.stats.jackpots,          tiers: [1, 10, 50, 250, 1000], boost: 'geluk', per: 1 },
  { id: 'album',   name: 'Verzamelaar',      what: 'kaarten in je album',       val: () => state.album.length,            tiers: [13, 26, 39, 52], boost: 'kaart', per: 0.05 },
  { id: 'wiel',    name: 'Vaste gast',       what: 'roulettespins',             val: () => state.stats.wheelSpins || 0,   tiers: [10, 100, 1000, 1e4], boost: 'wiel', per: 0.05 },
  { id: 'free',    name: 'Bonusjager',       what: 'free-spinrondes',           val: () => state.stats.freeRounds || 0,   tiers: [1, 10, 100, 500], boost: 'free', per: 0.25 },
  { id: 'cashout', name: 'Uitbetaler',       what: 'cash-outs',                 val: () => state.stats.cashouts,          tiers: [1, 5, 25, 100, 500], boost: 'chips', per: 0.03 },
  { id: 'vip',     name: 'Stamgast',         what: 'keer omgesmolten',              val: () => state.stats.vips,              tiers: [1, 3, 10, 25], boost: 'chips', per: 0.05 },
  { id: 'smid',    name: 'Meestersmid',      what: 'als beste slijpvorm (1 = Geslepen … 4 = Legendarisch)', val: () => bestGemTier(), tiers: [1, 2, 3, 4], boost: 'inkomen', per: 0.03 },
  { id: 'toernooi',name: 'Toernooispeler',   what: 'toernooien gehaald',        val: () => Object.values(state.tourneys).filter((t) => t.done).length, tiers: [1, 3, 6, 10], boost: 'chips', per: 0.04 },
];

// Dagelijkse bonus: elke dag één keer ophalen. Haal je hem dagen op rij, dan wordt hij beter (7-daagse cyclus).
// Een dag overslaan zet de reeks terug op dag 1.
const DAILY = [
  { icon: '🎡', text: '3 roulettespins',               give: () => { state.rouletteSpins = Math.min(rouletteCap() + 3, state.rouletteSpins + 3); } },
  { icon: '💠', text: '2 juwelen',                     give: () => { state.jewels += 2; } },
  { icon: '🎟️', text: '1 jeton-pakket (25 jetons)',    give: () => { state.jetons += 25; } },
  { icon: '⚡', text: '15 minuten turbo',              give: () => { state.turboUntil = Math.max(Date.now(), state.turboUntil) + 15 * 60 * 1000; } },
  { icon: '🟡', text: '+25% chipbonus bij je volgende cash-out', give: () => { state.chipBonus += 0.25; } },
  { icon: '💠', text: '5 juwelen',                     give: () => { state.jewels += 5; } },
  { icon: '🎰', text: '10 free spins (×5) en 1 goudstaaf', give: () => { state.freeSpins += 10; state.freeMult = Math.max(state.freeMult, 5); state.bars += 1; scheduleSpin(); } },
];

// Evenementen: elke dag is er één actief, gekozen op datum. In het weekend komt er een tweede bij.
const EVENTS = [
  { id: 'kers',   icon: '🍒', name: 'Kersenfestival',  desc: 'Kersen zijn 5× zoveel waard' },
  { id: 'joker',  icon: '🃏', name: 'Jokerdag',        desc: 'Dubbele kans op jokers' },
  { id: 'lot',    icon: '🎟️', name: 'Loterijdag',      desc: 'Dubbele kans op gratis loten' },
  { id: 'wiel',   icon: '🎡', name: 'Draaidag',        desc: 'Roulettespins komen 2× zo snel' },
  { id: 'kaart',  icon: '🎴', name: 'Kaartenavond',    desc: 'Kaartpunten ×2' },
  { id: 'juweel', icon: '💠', name: 'Juwelenjacht',    desc: 'Jackpots geven 2× zoveel juwelen' },
  { id: 'gouden', icon: '✨', name: 'Gouden dag',       desc: 'Al je inkomen ×1,5' },
];
const WEEKEND_EVENT = { id: 'weekend', icon: '🥂', name: 'Casinoweekend', desc: 'Alle wielbeloningen ×2 en chips bij cash-out +20%' };

// Casinokaarten: speciale kaarten die in je deck komen zodra je ze vrijspeelt. Ze hebben een trigger:
// bij trekken, zolang ze in je hand zitten, bij vergulden, bij een grote combo of per minuut.
const SPECIALS = [
  { id: 'croupier', icon: '🎩', name: 'Croupier',      desc: 'Bij trekken: +2 roulettespins',                        unlock: { stat: 'cashouts', n: 1, what: 'cash-out' } },
  { id: 'fiche',    icon: '🪙', name: 'Fiche',         desc: 'Bij trekken: munten voor 60 seconden inkomen',         unlock: { stat: 'cashouts', n: 2, what: 'cash-outs' } },
  { id: 'zeven',    icon: '7️⃣', name: 'Zevenjager',    desc: 'In je hand: 7️⃣ is 3× zoveel waard',                   unlock: { stat: 'jackpots', n: 3, what: 'jackpots' } },
  { id: 'goudvink', icon: '🐦', name: 'Goudvink',      desc: 'In je hand: vergulden geeft 2× kaartpunten',            unlock: { stat: 'gilds', n: 25, what: 'keer vergulden' } },
  { id: 'pitboss',  icon: '🕴️', name: 'Pitboss',       desc: 'Per minuut in je hand: +2% inkomen, tot +40%',          unlock: { stat: 'cashouts', n: 5, what: 'cash-outs' } },
  { id: 'huisregel',icon: '🏠', name: 'Huisregel',     desc: 'Bij een full house of beter: kaartmeter +10% van een trekking', unlock: { stat: 'cashouts', n: 8, what: 'cash-outs' } },
  { id: 'wild',     icon: '🤡', name: 'Wildcard',      desc: 'In je hand: jokerkans +1% per rol',                    unlock: { stat: 'freeRounds', n: 3, what: 'free-spinrondes' } },
  { id: 'loten',    icon: '🎫', name: 'Lotenkoning',   desc: 'In je hand: kans op een gratis lot +1% per rol',       unlock: { stat: 'freeRounds', n: 10, what: 'free-spinrondes' } },
  { id: 'stapel',   icon: '🟡', name: 'Chipstapel',    desc: 'In je hand: chips bij cash-out +15%',                  unlock: { stat: 'cashouts', n: 12, what: 'cash-outs' } },
  { id: 'gulle',    icon: '🤲', name: 'Gulle deler',   desc: 'Bij trekken: je volgende 3 trekkingen kies je uit 1 kaart meer', unlock: { stat: 'cashouts', n: 20, what: 'cash-outs' } },
  { id: 'sleutel',  icon: '🗝️', name: 'Kluissleutel',  desc: 'Gaat het deck rond met deze kaart in je hand: +1 goudstaaf', unlock: { stat: 'vips', n: 1, what: 'keer omsmelten' } },
  { id: 'tafelgeld',icon: '🎰', name: 'Tafelgeld',     desc: 'Bij trekken: 3 free spins met winst ×3',               unlock: { stat: 'vips', n: 2, what: 'keer omsmelten' } },
];

const TOURNEY_BONUS_PER_DRAW = 0.01; // +1% chips per trekking boven de 5 van je beste toernooiscore

const SUITS = [
  { icon: '♥', name: 'Harten',   red: true,  desc: 'inkomen +4% per kaartwaarde' },
  { icon: '♦', name: 'Ruiten',   red: true,  desc: '+0,1 gelukspunt per kaartwaarde' },
  { icon: '♣', name: 'Klaveren', red: false, desc: 'spins 1% sneller per kaartwaarde' },
  { icon: '♠', name: 'Schoppen', red: false, desc: 'kaartmeter +3% per kaartwaarde' },
];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'V', 'H', 'A'];
const HANDS = [
  { id: 'hoog',    name: 'Hoge kaart',     mult: 1 },
  { id: 'paar',    name: 'Paar',           mult: 1.1 },
  { id: 'tweepaar',name: 'Twee paar',      mult: 1.25 },
  { id: 'drie',    name: 'Drie gelijk',    mult: 1.5 },
  { id: 'straat',  name: 'Straat',         mult: 2 },
  { id: 'flush',   name: 'Flush',          mult: 2.5 },
  { id: 'vol',     name: 'Full house',     mult: 3 },
  { id: 'carre',   name: 'Carré',          mult: 4 },
  { id: 'sflush',  name: 'Straight flush', mult: 6 },
  { id: 'royal',   name: 'Royal flush',    mult: 8 },
];

const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
// Beloningen op het roulettewiel. De 36 genummerde vakken worden verdeeld over deze beloningen;
// de nul geeft altijd een juweel. 'base' = aantal vakken zonder upgrades.
const REWARDS = [
  { id: 'munten', icon: '💰', name: 'Munten',      color: '#d4a017', base: 12, desc: (s) => `${fmt(45 * s)} seconden inkomen` },
  { id: 'kaart',  icon: '🎴', name: 'Kaartpunten', color: '#3a7bd5', base: 8,  desc: (s) => `${Math.round(20 * s)}% van een kaartmeter` },
  { id: 'jetons', icon: '🎟️', name: 'Jetons',      color: '#9b59b6', base: 8,  desc: (s) => `${fmt(Math.floor(3 * s))} jetons` },
  { id: 'turbo',  icon: '🔥', name: 'Turbo',       color: '#e67e22', base: 4,  desc: (s) => `inkomen ×${turboMult().toFixed(1)} voor ${Math.round(30 * Math.min(s, 20))}s` },
  { id: 'chips',  icon: '🟡', name: 'Chipbonus',   color: '#27ae60', base: 4,  desc: (s) => `+${(5 * Math.min(s, 20)).toFixed(0)}% chips bij je volgende cash-out` },
];
const MIN_MUNTEN_POCKETS = 4;

// Jeton-winkel: upgrades voor het wiel. Blijven bij cash-out en VIP, resetten bij een nieuwe tafel.
const JETON_SHOP = [
  ...REWARDS.filter((r) => r.id !== 'munten').map((r) => ({
    id: 'vak_' + r.id, name: `${r.icon} Groter vak: ${r.name}`, desc: '+1 vak op het wiel (gaat van Munten af)',
    cost: (l) => 3 * Math.pow(1.8, l), canBuy: () => pockets().munten > MIN_MUNTEN_POCKETS,
  })),
  ...REWARDS.map((r) => ({
    id: 'kracht_' + r.id, name: `${r.icon} Sterker: ${r.name}`, desc: 'Deze beloning ×1,5 per niveau',
    cost: (l) => 4 * Math.pow(2, l),
  })),
  { id: 'multi', name: '🎡 Multispin', desc: 'Gebruik één spin extra per draai (beloning × n^0,85)', cost: (l) => 10 * Math.pow(3, l), max: 9 },
  { id: 'bak',   name: '🗃️ Grotere bak', desc: '+5 opgespaarde spins maximaal', cost: (l) => 8 * Math.pow(2.5, l), max: 8 },
  { id: 'auto',  name: '🤖 Croupier aan tafel', desc: 'Draait het wiel automatisch zodra er spins zijn', cost: () => 25, max: 1 },
];


// ===========================================================================
// State
// ===========================================================================
function freshRun(s) {
  const extra = s ? (s.vault.start || 0) : 0;
  return {
    money: s ? 100 * Math.pow(10, s.fshop.kapitaal || 0) * ((s.fshop.kapitaal || 0) > 0 ? 1 : 0) : 0,
    rows: [{ cells: Array(1 + extra).fill(1), gold: Array(1 + extra).fill(0) }], // per rol het niveau en hoe vaak verguld
    speedLvl: s ? 1 : 0, // de allereerste run begin je met de hendel; na een cash-out staat de automaat aan
    luckLvl: 0,
    rowLuck: [],         // extra geluk per winlijn (deze run)
    cards: [],           // je hand in deze ronde door het deck: 0..51, vanaf 52 pechkaarten
    rounds: 0,           // hoe vaak je deze run het hele deck rond bent
    suitStack: [0, 0, 0, 0], // opgestapelde kleureffecten van eerdere rondes
    drawsRun: 0,         // trekkingen deze run (bepaalt hoe duur de volgende is)
    pendingDraws: 0,
    offer: null,
    burned: [],          // weggegooide pechkaarten, tot het deck rond is
    burnCount: 0,        // zoveel pechkaarten weggegooid deze run (maakt de volgende duurder)
    extraChoice: 0,      // Gulle deler: zoveel trekkingen met 1 keuze extra
    pitSec: 0,           // Pitboss: seconden in je hand
    meter: 0,
    chipBonus: 0,        // chipbonus van het wiel, geldt voor de volgende cash-out
  };
}

// Rolnummer over alle winlijnen, en hoeveel rollen je hebt
const gIndex = (r, c) => r * CONFIG.maxCells + c;
const cellCount = () => state.rows.reduce((a, row) => a + row.cells.length, 0);
const autoOn = () => state.speedLvl > 0 && !inT('hendel');
// Kracht van een rol: waarde per niveau × niveau × gouden rollen
const cellGold = (r, c) => (state.rows[r].gold && state.rows[r].gold[c]) || 0;
const cellCap = (r, c) => CONFIG.goldCap(cellGold(r, c));
const canGild = (r, c) => state.rows[r].cells[c] >= cellCap(r, c);
const cellPower = (r, c) => CONFIG.cellValue(gIndex(r, c)) * state.rows[r].cells[c] * Math.pow(CONFIG.goldMult, cellGold(r, c));

// Vergulden: ×2 voor deze rol, kaartpunten, en het plafond gaat 75 niveaus omhoog
function gild(r, c, quiet = false) {
  if (!canGild(r, c)) return false;
  const row = state.rows[r];
  if (!row.gold) row.gold = row.cells.map(() => 0);
  while (row.gold.length < row.cells.length) row.gold.push(0);
  row.gold[c]++;
  state.stats.gilds = (state.stats.gilds || 0) + 1;
  addMeter(CONFIG.goldPts * jewelMult(r, 'smaragd') * (inHand('goudvink') ? 2 : 1));
  if (!quiet) { save(); render(); flash(`✨ Rol ${gIndex(r, c) + 1} verguld: ×${CONFIG.goldMult}`); }
  return true;
}
function gildAll() {
  let n = 0;
  state.rows.forEach((row, r) => row.cells.forEach((_, c) => { if (gild(r, c, true)) n++; }));
  if (n) { save(); render(); flash(`✨ ${n} ${n === 1 ? 'rol' : 'rollen'} verguld`); }
}
const gildReady = () => state.rows.reduce((a, row, r) => a + row.cells.filter((_, c) => canGild(r, c)).length, 0);

function startingCards() {
  if (!hasT('mouw') || inT('mouw')) return [];
  const all = Array.from({ length: 52 }, (_, i) => i);
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  return all.slice(0, 5);
}

function newState() {
  const s = {
    chips: 0, chipsThisVip: 0, fshop: {}, ladder: 0,
    bars: 0, vault: {},
    sintels: 0, smshop: {}, cut: [], // smeltwinkel en kaarten die je uit je deck knipte
    jewels: 0, sockets: [null, null, null, null, null],
    gems: [], gemSeq: 0,  // juwelenkist van de smederij
    album: [],           // kaarten die je ooit hebt getrokken
    rouletteSpins: 1, rouletteTimer: 0,
    jetons: 0, jshop: {}, tableTier: 0, autoWheel: true,
    turboUntil: 0, chipBonus: 0,
    freeSpins: 0, freeMult: 1,
    tourney: null, tourneys: {}, // actief toernooi en per toernooi { best, done }
    stats: { cashouts: 0, vips: 0, jackpots: 0, spins: 0, wheelSpins: 0, freeRounds: 0, bestMoney: 0, bestLevels: 0 },
    ach: {},
    framed: {}, frames: 0, // ingelijste kaarten (blijvend) en lijsten die je nog mag gebruiken
    daily: { last: '', streak: 0 }, // dagelijkse bonus: laatste ophaaldag (lokale datum) en reeks              // erelijst: per mijlpaal het aantal behaalde treden
    lastRolls: [],
    lastSeen: Date.now(),
  };
  Object.assign(s, freshRun(null));
  return s;
}

let state = load() || newState();
let results = [];
let spinning = false;
let buyMode = 'max'; // 1, 10 of 'max'
let rouletteBusy = false;
let wheelAngle = 0;
let tab = 'slots';

// ===========================================================================
// Hulpfuncties
// ===========================================================================
const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'UDc', 'DDc', 'TDc', 'QaDc', 'QiDc'];
function fmt(n) {
  if (!isFinite(n)) return '∞';
  if (n < 1000) return (n < 10 && n % 1 ? n.toFixed(1) : Math.floor(n)).toString();
  if (settings.num === 'wet' && n >= 1e6) return n.toExponential(2).replace('+', '');
  if (settings.num === 'vol' && n < 1e15) return Math.floor(n).toLocaleString('nl-NL');
  const tier = Math.floor(Math.log10(n) / 3);
  if (tier >= SUFFIXES.length) return n.toExponential(2).replace('+', '');
  const scaled = n / Math.pow(1000, tier);
  return scaled.toFixed(scaled < 10 ? 2 : scaled < 100 ? 1 : 0) + SUFFIXES[tier];
}
const lvl = (shop, id) => (shop[id] || 0);
const inT = (id) => state.tourney === id;                         // speel je nu dit toernooi?
const hasT = (id) => !!(state.tourneys[id] && state.tourneys[id].done); // heb je de beloning?
const cardSuit = (c) => Math.floor(c / 13);
const cardRank = (c) => (c % 13) + 2; // 2..14
// Kaart-id's: 0..51 gewone kaarten, vanaf 100 pechkaarten, vanaf 200 casinokaarten (index in SPECIALS)
const PECH = 100, SPEC = 200;
const cardNeed = (n = state.drawsRun || 0) => CONFIG.cardNeed(n) * Math.pow(0.85, lvl(state.smshop, 'vlot'));
const isPech = (c) => c >= PECH && c < SPEC;
const isSpec = (c) => c >= SPEC;
const isNormal = (c) => c < 52;
const specOf = (c) => SPECIALS[c - SPEC];
const cardLabel = (c) => (isPech(c) ? '☠️ Pech' : isSpec(c) ? `${specOf(c).icon} ${specOf(c).name}` : RANKS[c % 13] + SUITS[cardSuit(c)].icon);
const handCards = () => state.cards.filter(isNormal);
const pechInHand = () => state.cards.filter(isPech).length;
const inHand = (id) => state.cards.includes(SPEC + SPECIALS.findIndex((x) => x.id === id));
// Pechkaarten: vanaf de 3e ronde door het deck in één run komen er 2 per ronde bij (minder met de talisman)
const pechPerRound = () => Math.max(0, 2 - lvl(state.fshop, 'talisman'));
const pechInDeck = () => Math.max(0, (state.rounds || 0) - 1) * pechPerRound();
// Kaartschaar: gewone kaarten blijvend uit je deck knippen
const cutSlots = () => 4 * lvl(state.smshop, 'schaar');
let cutMode = false;
function toggleCut(c) {
  const cut = state.cut || (state.cut = []);
  if (cut.includes(c)) state.cut = cut.filter((x) => x !== c);
  else {
    if (cut.length >= cutSlots() || state.cards.includes(c) || deckLeft().length <= 1) return;
    cut.push(c);
  }
  renderCards();
  save();
}
// Weggegooide pechkaarten zijn tot het einde van de ronde uit het deck
const burned = () => state.burned || [];
const pechLeft = () => deckLeft().filter(isPech).length;
const burnCost = () => 25 * Math.pow(2, state.burnCount || 0);
function burnPech() {
  const c = state.cards.find(isPech);
  if (c === undefined || state.jetons < burnCost()) return;
  state.jetons -= burnCost();
  state.burnCount = (state.burnCount || 0) + 1;
  state.cards.splice(state.cards.indexOf(c), 1);
  state.burned = burned().concat(c);
  flash('☠️ Pechkaart weggegooid: hij komt deze ronde niet meer terug');
  renderCards();
  save();
}
const specUnlocked = (sp) => (state.stats[sp.unlock.stat] || 0) >= sp.unlock.n;
const specsInDeck = () => SPECIALS.map((sp, i) => SPEC + i).filter((c) => specUnlocked(specOf(c)) && !(state.specOff || {})[specOf(c).id]);
function deckIds() {
  const cut = new Set(state.cut || []);
  const ids = Array.from({ length: 52 }, (_, i) => i).filter((c) => !cut.has(c)).concat(specsInDeck());
  for (let k = 0; k < pechInDeck(); k++) ids.push(PECH + k);
  return ids;
}
const deckSize = () => deckIds().length;
const choiceCount = () => 1 + (hasRung('keuze2') ? 1 : 0) + (hasRung('keuze3') ? 1 : 0) + ((state.extraChoice || 0) > 0 ? 1 : 0);
const framedCount = () => Object.values(state.framed || {}).reduce((a, n) => a + n, 0);

// Kleureffect: je hand van deze ronde (volle kleur ×2), plus wat eerdere rondes in deze run opstapelden,
// plus ingelijste kaarten (blijvend)
function handSuitSum(suit) {
  let sum = 0, n = 0;
  for (const c of state.cards) if (isNormal(c) && cardSuit(c) === suit) { sum += cardRank(c); n++; }
  return n === 13 ? sum * 2 : sum;
}
function suitSum(suit) {
  if (inT('mouw')) return 0; // toernooi Niets in de mouw: kaarten doen niets
  let framed = 0;
  for (const [c, n] of Object.entries(state.framed || {})) if (cardSuit(+c) === suit) framed += cardRank(+c) * n;
  return handSuitSum(suit) + ((state.suitStack && state.suitStack[suit]) || 0) + framed;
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
    * (inT('mouw') ? 1 : bestHand(handCards()).mult)
    * (1 + 0.25 * (state.rounds || 0))           // elke volle ronde door het deck in deze run
    * Math.pow(0.8, pechInHand())                 // pechkaarten in je hand
    * (1 + albumPer * state.album.length)
    * (Date.now() < state.turboUntil ? turboMult() : 1)
    * (inT('huis') ? 0.01 : 1)
    * (1 + traitSum('munt'))
    * (1 + achBoost('inkomen'))
    * (1 + pitBonus())
    * (eventOn('gouden') ? 1.5 : 1);
}

function spinInterval() {
  const base = CONFIG.speedInterval(state.speedLvl) * Math.pow(0.99, suitSum(2)) * (hasT('slak') ? 0.85 : 1);
  const tempo = 1 / (1 + traitSum('tempo')); // bijeffect Snelle hand mag ook onder de minimale interval komen
  return Math.max(CONFIG.minInterval * (hasT('slak') ? 0.85 : 1), base) * tempo * (inT('slak') ? 4 : 1);
}

function rowWeights(r) {
  const sock = activeSocket(r);
  // Gelukspunten met afnemende meeropbrengst: geluk loopt van 1 naar maximaal 3.
  const pts = state.luckLvl + ((state.rowLuck || [])[r] || 0) + 0.1 * suitSum(1) + (sock && sock.type === 'saffier' ? 3 * sock.lvl : 0) + (hasT('pech') ? 10 : 0) + achBoost('geluk');
  const luck = 1 + 2 * (1 - Math.pow(CONFIG.luckDecay, pts));
  const curse = inT('pech') ? 0.55 : 1; // pechavond: elk zeldzamer symbool nog eens ×0,55
  return CONFIG.symbols.map((s, i) => s.weight * Math.pow(luck, i * 0.3) * Math.pow(curse, i));
}

// Socket zoals hij nu werkt: uit in Zonder sieraden, ×1,5 sterker na die beloning
function activeSocket(r) {
  const s = state.sockets[r];
  if (!s || inT('kaal2')) return null;
  return { type: s.type, lvl: gemLvl(s) * (hasT('kaal2') ? 1.5 : 1) };
}
const gemLvl = (g) => FORGE.tiers[g.tier].lvl;
const traitValue = (g) => TRAITS[g.trait].base * g.q * FORGE.tiers[g.tier].power;
// Som van de bijeffecten van alle edelstenen in een socket
function traitSum(k) {
  if (inT('kaal2')) return 0;
  let v = 0;
  for (const g of state.sockets) if (g && g.trait === k) v += traitValue(g);
  return v;
}

function jewelMult(r, type) {
  const s = activeSocket(r);
  if (!s || s.type !== type) return 1;
  return type === 'robijn' ? 1 + s.lvl : 1 + 0.5 * s.lvl;
}

function meterMult() {
  return Math.pow(1.25, lvl(state.fshop, 'schudder')) * (1 + 0.03 * suitSum(3)) * (1 + traitSum('kaart')) * (1 + achBoost('kaart')) * (eventOn('kaart') ? 2 : 1);
}

function totalLevels() {
  return state.rows.reduce((a, row) => a + row.cells.reduce((x, l) => x + l, 0), 0);
}

function chipsOnCashout() {
  const L = totalLevels();
  if (L < CONFIG.cashoutMinLevels) return 0;
  return Math.floor(CONFIG.chipsFor(L) * Math.pow(1.2, lvl(state.fshop, 'pers')) * Math.pow(1.5, lvl(state.vault, 'magneet'))
    * (1 + state.chipBonus) * tourneyChipMult() * (1 + traitSum('chip')) * (1 + achBoost('chips')) * (eventOn('weekend') ? 1.2 : 1) * (inHand('stapel') ? 1.15 : 1));
}

function tourneyChipMult() {
  let bonus = 0;
  for (const t of TOURNEYS) {
    const r = state.tourneys[t.id];
    if (r) bonus += Math.max(0, r.best - 5) * TOURNEY_BONUS_PER_DRAW;
  }
  return 1 + bonus;
}

// ===========================================================================
// Combo's op een winlijn
// ===========================================================================
// Index 0..6 = gewone symbolen, JOKER en LOT zijn speciaal
const NSYM = 7, JOKER = 7, LOT = 8;
const symIcon = (i) => (i === JOKER ? CONFIG.special.joker.icon : i === LOT ? CONFIG.special.lot.icon : CONFIG.symbols[i].icon);
const jokerChance = () => CONFIG.special.joker.chance(lvl(state.fshop, 'joker')) * (eventOn('joker') ? 2 : 1) + (inHand('wild') ? 0.01 : 0);
const lotChance = () => CONFIG.special.lot.chance(lvl(state.fshop, 'lot')) * (eventOn('lot') ? 2 : 1) + (inHand('loten') ? 0.01 : 0);
function rollCell(w) {
  const x = Math.random();
  if (x < jokerChance()) return JOKER;
  if (x < jokerChance() + lotChance()) return LOT;
  return rollSymbol(w);
}

const symValue = (x) => CONFIG.symbols[x].value * (x === 0 && eventOn('kers') ? 5 : 1) * (x === 6 && inHand('zeven') ? 3 : 1);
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

// Beste uitslag van een winlijn met jokers en loten. Loten tellen niet mee voor de combo;
// elke joker wordt het symbool dat de hoogste uitbetaling geeft. Geeft ook de waarde van de lijn terug.
function scoreRow(syms) {
  const reg = syms.filter((x) => x !== LOT);
  const jokers = reg.filter((x) => x === JOKER).length;
  const plain = reg.filter((x) => x !== JOKER);
  const value = (arr) => arr.reduce((a, x) => a + symValue(x), 0);
  if (!jokers) { const c = evalRow(plain); return { ...c, base: value(plain), as: plain }; }
  let best = null;
  const total = Math.pow(NSYM, jokers);
  for (let n = 0; n < total; n++) {
    const fill = []; let k = n;
    for (let j = 0; j < jokers; j++) { fill.push(k % NSYM); k = Math.floor(k / NSYM); }
    const arr = plain.concat(fill);
    const c = evalRow(arr);
    const score = value(arr) * CONFIG.combos[c.key].mult;
    if (!best || score > best.score) best = { ...c, base: value(arr), as: arr, score, fill: jokers };
  }
  best.hit = best.hit.concat([JOKER]);
  return best;
}

function evalRow(syms) {
  if (inT('kaal')) return { key: 'niets', hit: [] };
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
function spin(manual = false, k = 1) {
  if (spinning) return;
  spinning = true;
  document.querySelectorAll('.cell.filled').forEach((el) => { el.classList.add('spinning'); el.classList.remove('match'); });
  const flicker = setInterval(() => {
    document.querySelectorAll('.cell.spinning').forEach((el) => {
      el.textContent = symIcon(Math.floor(Math.random() * NSYM));
    });
  }, 60);
  setTimeout(() => {
    clearInterval(flicker);
    resolveSpin(true, manual && !state.freeSpins, k);
    spinning = false;
    // gratis extra spin?
    const p = 1 - Math.pow(0.97, lvl(state.fshop, 'respin'));
    if (p > 0 && Math.random() < p) setTimeout(spin, 150); // gratis extra spin, zonder melding
  }, CONFIG.spinAnimMs);
}

function resolveSpin(show, manual = false, k = 1) {
  const free = state.freeSpins > 0;
  if (free) { state.freeSpins--; k = 1; }
  const gm = globalMult() * (free ? state.freeMult : 1) * k;
  let total = 0, lots = 0;
  results = state.rows.map((row, r) => {
    const syms = Array.from({ length: row.cells.length }, () => rollCell(rowWeights(r)));
    lots += syms.filter((x) => x === LOT).length;
    const combo = scoreRow(syms);
    const def = CONFIG.combos[combo.key];
    // Elke rol telt mee met zijn eigen kracht; een joker telt als het symbool dat hij werd, een lot als 0
    const fill = combo.as.slice(combo.as.length - (combo.fill || 0));
    let fi = 0, base = 0;
    syms.forEach((x, c) => {
      const v = x === LOT ? 0 : x === JOKER ? symValue(fill[fi++] ?? 0) : symValue(x);
      base += v * cellPower(r, c);
    });
    const comboMult = def.mult > 1 && hasT('kaal') ? def.mult * 1.5 : def.mult;
    const win = base * comboMult * jewelMult(r, 'robijn') * gm
      * (r === 0 && hasT('bandiet') ? 10 : 1) * (manual && hasT('hendel') ? 3 : 1);
    total += win;
    if (def.mult >= CONFIG.combos.vol.mult && inHand('huisregel')) addMeterRaw(0.1 * cardNeed());
    if (combo.key === 'jackpot' || combo.key === 'mega') {
      const j = (combo.key === 'mega' ? 5 : 1) * (eventOn('juweel') ? 2 : 1);
      state.jewels += j;
      state.stats.jackpots++;
      state.rouletteSpins = Math.min(CONFIG.rouletteCap, state.rouletteSpins + 1);
      flash(`${def.name}! +${j} juweel en een roulettespin`);
      if (show) sfx('jackpot');
    }
    if (show) showRowResult(r, syms, combo, win);
    return syms;
  });
  state.money += total;
  state.stats.spins++;

  logSpin(total, results, free, k);
  if (show) { const bm = Math.max(...results.map((s) => CONFIG.combos[scoreRow(s).key].mult)); if (bm >= (manual ? 6 : 20) && bm < CONFIG.combos.jackpot.mult) sfx('win', bm); }
  if (lots >= 3) {
    const n = CONFIG.freeSpinsBase + CONFIG.freeSpinsPerExtra * (lots - 3);
    if (!state.freeSpins) state.freeMult = CONFIG.freeSpinMult(lvl(state.fshop, 'bonus')) + achBoost('free');
    state.freeSpins += n;
    state.stats.freeRounds = (state.stats.freeRounds || 0) + 1;
    addMeter(CONFIG.freeSpinPts);
    if (show) flash(`🎟️ ${lots} loten! ${n} free spins met winst ×${state.freeMult}`);
    scheduleSpin();
  }
  if (!free) { // free spins tellen niet mee voor offline-inkomen
    state.lastRolls.push(total);
    if (state.lastRolls.length > 10) state.lastRolls.shift();
  }
  return total;
}

// Multi-spin: sneller dan 2 spins per seconde draait de automaat trager, maar elke spin telt meervoudig
const multiK = () => { const i = spinInterval(); return i < 500 ? Math.ceil(500 / i) : 1; };
const spinDelay = () => spinInterval() * multiK();
let spinTimer = null;
function scheduleSpin() {
  clearTimeout(spinTimer);
  if (state.freeSpins > 0) { spinTimer = setTimeout(() => { spin(); scheduleSpin(); }, CONFIG.freeSpinInterval); return; }
  if (!autoOn()) return; // zonder automaat (of in het hendel-toernooi) trek je zelf aan de hendel; free spins lopen wel
  spinTimer = setTimeout(() => { spin(false, multiK()); scheduleSpin(); }, spinDelay());
}

function medianRoll() {
  const a = [...state.lastRolls].sort((x, y) => x - y);
  if (!a.length) return 0;
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}
const incomePerSec = () => (autoOn() ? medianRoll() / (spinDelay() / 1000) : 0);

// Overzicht van de laatste 10 spins (alleen voor deze sessie)
let spinLog = [];
function logSpin(total, res, free, k) {
  const best = res.map((s) => scoreRow(s).key).sort((a, b) => CONFIG.combos[b].mult - CONFIG.combos[a].mult)[0] || 'niets';
  spinLog.unshift({ total, best, free, k });
  if (spinLog.length > 10) spinLog.length = 10;
  renderSpinLog();
}
function renderSpinLog() {
  const el = $('spin-log');
  if (!el) return;
  if (!spinLog.length) { el.innerHTML = ''; return; }
  const max = Math.max(...spinLog.map((x) => x.total), 1);
  el.innerHTML = '<h2>Laatste 10 spins</h2>' + spinLog.map((x) => `<div class="log-row"><span class="log-bar" style="width:${Math.max(2, 100 * x.total / max)}%"></span>
    <span class="log-txt">${fmt(x.total)}${x.k > 1 ? ` <i>×${x.k}</i>` : ''}${x.free ? ' 🎟️' : ''} · ${CONFIG.combos[x.best].name}</span></div>`).join('');
}

// Rente: afnemend; boven een uur inkomen aan munten groeit de rente bijna niet meer
const interestRate = () => 0.02 * lvl(state.fshop, 'rente'); // per uur
function interestPerSec() {
  const rate = interestRate();
  if (!rate || state.money <= 0) return 0;
  const cap = Math.max(1, 3600 * incomePerSec());
  return (rate / 3600) * state.money / (1 + state.money / cap);
}

// ===========================================================================
// Kaarten
// ===========================================================================
function addMeter(pts) {
  if (!pts) return;
  addMeterRaw(pts * meterMult());
}
function addMeterRaw(pts) {
  state.meter += pts;
  let guard = 0;
  while (state.meter >= cardNeed() && guard++ < 60) {
    state.meter -= cardNeed();
    state.drawsRun = (state.drawsRun || 0) + 1;
    state.pendingDraws = (state.pendingDraws || 0) + 1;
  }
  processDraws();
}

function deckLeft() {
  const held = new Set(state.cards.concat(burned()));
  return deckIds().filter((c) => !held.has(c));
}
// Hoe graag de kaartlezer een kaart kiest: casinokaarten eerst, dan de hoogste gewone kaart, pech nooit
const cardScore = (c) => (isPech(c) ? -1 : isSpec(c) ? 20 : cardRank(c));
// Trekkingen afhandelen: met 1 keuze direct, anders een aanbod waaruit je kiest
function processDraws() {
  let guard = 0;
  while ((state.pendingDraws || 0) > 0 && !state.offer && guard++ < 60) {
    const left = deckLeft();
    const k = Math.min(choiceCount(), left.length);
    const pick = [];
    while (pick.length < k) { const c = left.splice(Math.floor(Math.random() * left.length), 1)[0]; pick.push(c); }
    state.pendingDraws--;
    if (state.extraChoice > 0) state.extraChoice--;
    if (k === 1 || pick.every(isPech)) takeCard(pick[0]);
    else if (hasRung('autokies')) takeCard(pick.reduce((a, c) => (cardScore(c) > cardScore(a) ? c : a)));
    else { state.offer = pick; state.offerAt = Date.now(); renderOffer(); }
  }
}
function chooseCard(c) {
  if (!state.offer || !state.offer.includes(c)) return;
  state.offer = null;
  takeCard(c);
  processDraws();
  renderOffer();
  save();
}
function takeCard(c) {
  if (!cardBatch.length) sfx('card');
  const before = bestHand(handCards());
  state.cards.push(c);
  let msg;
  if (isPech(c)) msg = 'Pechkaart getrokken: inkomen ×0,8 tot het deck rond is (weggooien kan bij Kaarten)';
  else if (isSpec(c)) msg = `${cardLabel(c)}: ${onSpecialDraw(specOf(c).id)}`;
  else {
    const isNew = !state.album.includes(c);
    if (isNew) state.album.push(c);
    const after = bestHand(handCards());
    noteCard(cardLabel(c), isNew, after.mult > before.mult ? after : null);
  }
  if (deckLeft().length === 0) {
    // ronde rond: effecten van deze hand stapelen op, de kaarten gaan terug in het deck
    state.suitStack = [0, 1, 2, 3].map((s) => ((state.suitStack && state.suitStack[s]) || 0) + handSuitSum(s));
    const key = inHand('sleutel');
    state.rounds = (state.rounds || 0) + 1;
    state.cards = [];
    state.burned = [];
    state.pitSec = 0;
    if (key) state.bars += 1;
    msg = `🃏 Deck rond (ronde ${state.rounds})! Kleureffecten stapelen op, inkomen +25%. Bij je cash-out mag je een kaart inlijsten.`
      + (pechInDeck() ? ` Er zitten nu ${pechInDeck()} pechkaarten in het deck.` : '');
  }
  if (msg) flash(msg);
  if (tab === 'kaarten') renderCards();
}
// Getrokken kaarten worden samengevoegd tot één melding, zodat er geen regen van meldingen komt
let cardBatch = [], cardBatchNew = 0, cardBatchHand = null, cardBatchTimer = null;
function noteCard(label, isNew, hand) {
  cardBatch.push(label);
  if (isNew) cardBatchNew++;
  if (hand) cardBatchHand = hand;
  clearTimeout(cardBatchTimer);
  cardBatchTimer = setTimeout(flushCards, 1200);
}
function flushCards() {
  const n = cardBatch.length;
  if (!n) return;
  let msg = n === 1 ? `🃏 ${cardBatch[0]}` : `🃏 ${n} kaarten: ${cardBatch.slice(0, 4).join(' ')}${n > 4 ? ' …' : ''}`;
  if (cardBatchHand) msg += ` · je hand is nu ${cardBatchHand.name} ×${cardBatchHand.mult}`;
  else if (cardBatchNew) msg += ` · ${cardBatchNew} nieuw in je album`;
  cardBatch = []; cardBatchNew = 0; cardBatchHand = null;
  flash(msg);
}
// Trigger 'bij trekken' van casinokaarten; geeft de tekst voor de melding terug
function onSpecialDraw(id) {
  switch (id) {
    case 'croupier': state.rouletteSpins = Math.min(rouletteCap() + 2, state.rouletteSpins + 2); return '+2 roulettespins';
    case 'fiche': { const v = Math.max(50, incomePerSec() * 60); state.money += v; return `+${fmt(v)} munten`; }
    case 'gulle': state.extraChoice = (state.extraChoice || 0) + 3; return 'je volgende 3 trekkingen kies je uit 1 kaart meer';
    case 'tafelgeld':
      if (!state.freeSpins) state.freeMult = 3; else state.freeMult = Math.max(state.freeMult, 3);
      state.freeSpins += 3; scheduleSpin(); return '3 free spins';
    default: return specOf(SPEC + SPECIALS.findIndex((x) => x.id === id)).desc;
  }
}
const pitBonus = () => (inHand('pitboss') ? Math.min(0.4, 0.02 * Math.floor((state.pitSec || 0) / 60)) : 0);
function toggleSpec(id) {
  state.specOff = state.specOff || {};
  state.specOff[id] = !state.specOff[id];
  save(); renderCards();
}

function frameCard(c) {
  if (!(state.frames > 0) || !isNormal(c) || !state.album.includes(c)) return;
  state.frames--;
  state.framed[c] = (state.framed[c] || 0) + 1;
  save(); renderCards();
  flash(`🖼️ ${cardLabel(c)} ingelijst: blijvend effect`);
}
function renderOffer() {
  const el = $('offer');
  if (!el) return;
  if (!state.offer) { el.classList.add('hidden'); el.innerHTML = ''; return; }
  el.classList.remove('hidden');
  el.innerHTML = `<div class="offer-title">Kies een kaart${state.pendingDraws ? ` (nog ${state.pendingDraws} te trekken)` : ''}</div><div class="offer-cards">`
    + state.offer.map((c) => {
      const red = isNormal(c) && SUITS[cardSuit(c)].red;
      const r = isNormal(c) ? cardRank(c) : 0;
      const effect = isPech(c) ? 'inkomen ×0,8' : isSpec(c) ? specOf(c).desc : [`inkomen +${4 * r}%`, `+${(0.1 * r).toFixed(1).replace('.', ',')} geluk`, `spins ${r}% sneller`, `kaartmeter +${3 * r}%`][cardSuit(c)];
      return `<button class="pcard have big ${red ? 'red' : ''}" data-card="${c}">${cardLabel(c)}<small>${effect}</small></button>`;
    }).join('') + '</div>';
  el.querySelectorAll('button[data-card]').forEach((b) => b.addEventListener('click', () => chooseCard(+b.dataset.card)));
}

// ===========================================================================
// Aankopen
// ===========================================================================
function spend(cost, fn) {
  if (state.money < cost) return false;
  state.money -= cost; fn(); save(); render(); return true;
}

function levelCostFor(g, level, k) {
  const gr = CONFIG.levelGrowth;
  const c0 = CONFIG.levelBase(g) * Math.pow(gr, level - 1);
  return c0 * (Math.pow(gr, k) - 1) / (gr - 1);
}
function levelsToBuy(r, c) {
  const room = cellCap(r, c) - state.rows[r].cells[c]; // tot het plafond; daarna eerst vergulden
  if (room <= 0) return 0;
  if (buyMode !== 'max') return Math.min(buyMode, room);
  const gr = CONFIG.levelGrowth;
  const c0 = CONFIG.levelBase(gIndex(r, c)) * Math.pow(gr, state.rows[r].cells[c] - 1);
  return Math.min(room, Math.max(1, Math.floor(Math.log(state.money * (gr - 1) / c0 + 1) / Math.log(gr))));
}

function buyLevel(r, c) {
  if (canGild(r, c)) { gild(r, c); return; }
  const k = levelsToBuy(r, c);
  if (!k) return;
  spend(levelCostFor(gIndex(r, c), state.rows[r].cells[c], k), () => { state.rows[r].cells[c] += k; });
}
const rowCap = () => CONFIG.maxRows + lvl(state.smshop, 'rij');
const maxRows = () => (inT('bandiet') ? 1 : rowCap());
// De volgende rol: in de laatste winlijn, of de eerste rol van een nieuwe winlijn
function nextCell() {
  const n = state.rows.length, last = state.rows[n - 1];
  if (last.cells.length < CONFIG.maxCells) return { r: n - 1, c: last.cells.length };
  if (n < maxRows()) return { r: n, c: 0 };
  return null;
}
function buyCellRaw() {
  const nc = nextCell();
  if (nc.c === 0) state.rows.push({ cells: [1], gold: [0] });
  else { const row = state.rows[nc.r]; row.cells.push(1); if (row.gold) row.gold.push(0); }
}
function buyCell() {
  const nc = nextCell();
  if (!nc) return;
  spend(CONFIG.cellPrice(gIndex(nc.r, nc.c)), buyCellRaw);
}
const buyRow = buyCell;
function buySpeed() {
  if (state.speedLvl >= CONFIG.speedMaxLevel) return;
  if (inT('hendel')) return;
  if (spend(CONFIG.speedCost(state.speedLvl), () => state.speedLvl++)) scheduleSpin();
}
function buyLuck() { spend(CONFIG.luckCost(state.luckLvl), () => state.luckLvl++); }
// Geluk voor één winlijn: goedkoper dan algemeen geluk, maar telt alleen op die lijn
const rowLuckCost = (r) => CONFIG.luckCost((state.rowLuck || [])[r] || 0) * 0.4 * Math.pow(10, r);
function buyRowLuck(r) {
  if (!state.rows[r]) return;
  spend(rowLuckCost(r), () => { state.rowLuck = state.rowLuck || []; state.rowLuck[r] = (state.rowLuck[r] || 0) + 1; });
}

function buyShop(shop, items, currency, id) {
  const it = items.find((i) => i.id === id);
  const l = lvl(state[shop], id);
  if (it.max && l >= it.max) return;
  const cost = it.cost(l);
  if (state[currency] < cost) return;
  state[currency] -= cost;
  state[shop][id] = l + 1;
  sfx('buy');
  save(); render();
}

// ===========================================================================
// Smederij
// ===========================================================================
const chestSize = () => FORGE.chestBase + 6 * lvl(state.vault, 'kist');
let forgeSel = []; // geselecteerde edelstenen (id's) in de smederij

function newGem(type, tier = 0) {
  const keys = Object.keys(TRAITS);
  return { id: ++state.gemSeq, type, tier, trait: keys[Math.floor(Math.random() * keys.length)], q: +(0.5 + Math.random()).toFixed(2) };
}
function cutGem(type) {
  if (state.jewels < FORGE.cutCost || state.gems.length >= chestSize()) return;
  state.jewels -= FORGE.cutCost;
  const g = newGem(type);
  state.gems.push(g);
  save(); render();
  flash(`Geslepen: ${gemName(g)}`);
}
const gemName = (g) => `${FORGE.tiers[g.tier].name} ${JEWELS[g.type].name.toLowerCase()}`;
const findGem = (id) => state.gems.find((g) => g.id === id);

// Samensmelten: drie stenen van dezelfde soort en vorm. Het beste bijeffect gaat mee, met een kleine kwaliteitsbonus.
function canMerge(ids) {
  if (ids.length !== FORGE.mergeCount) return false;
  const gs = ids.map(findGem);
  if (gs.some((g) => !g)) return false;
  return gs.every((g) => g.type === gs[0].type && g.tier === gs[0].tier) && gs[0].tier < FORGE.tiers.length - 1;
}
function mergeGems(ids) {
  if (!canMerge(ids)) return;
  const gs = ids.map(findGem);
  const best = gs.reduce((a, g) => (traitValue(g) > traitValue(a) ? g : a));
  const out = { id: ++state.gemSeq, type: best.type, tier: best.tier + 1, trait: best.trait, q: +Math.min(2, best.q + 0.1).toFixed(2) };
  state.gems = state.gems.filter((g) => !ids.includes(g.id));
  state.gems.push(out);
  forgeSel = [out.id];
  save(); render();
  flash(`Samengesmolten: ${gemName(out)}`);
}
// Vind automatisch drie gelijke stenen (zwakste bijeffecten eerst) en smelt ze samen
function autoMerge() {
  let n = 0;
  for (let t = 0; t < FORGE.tiers.length - 1; t++) {
    for (const type of Object.keys(JEWELS)) {
      let pool = state.gems.filter((g) => g.type === type && g.tier === t).sort((a, b) => traitValue(a) - traitValue(b));
      while (pool.length >= FORGE.mergeCount) {
        const ids = pool.slice(-FORGE.mergeCount).map((g) => g.id); // de beste drie, zodat het beste bijeffect meegaat
        mergeGems(ids); n++;
        pool = state.gems.filter((g) => g.type === type && g.tier === t).sort((a, b) => traitValue(a) - traitValue(b));
      }
    }
  }
  forgeSel = [];
  if (!n) flash('Geen drie gelijke stenen om samen te smelten');
  render();
}
function breakGem(id) {
  const g = findGem(id);
  if (!g) return;
  const back = FORGE.breakRefund * Math.pow(FORGE.mergeCount, g.tier);
  if (g.tier > 0 && !confirm(`${gemName(g)} breken voor ${back} 💠?`)) return;
  state.gems = state.gems.filter((x) => x.id !== id);
  state.jewels += back;
  forgeSel = forgeSel.filter((x) => x !== id);
  save(); render();
}
// Zet de geselecteerde steen in de socket van winlijn r; de oude steen gaat terug naar de kist
function socketGem(r) {
  if (forgeSel.length !== 1) return;
  const g = findGem(forgeSel[0]);
  if (!g) return;
  const old = state.sockets[r];
  if (old && state.gems.length >= chestSize() + 1) return;
  state.gems = state.gems.filter((x) => x.id !== g.id);
  if (old) state.gems.push(old);
  state.sockets[r] = g;
  forgeSel = [];
  save(); render();
}
function unsocket(r) {
  const old = state.sockets[r];
  if (!old || state.gems.length >= chestSize()) return;
  state.gems.push(old);
  state.sockets[r] = null;
  save(); render();
}

// Oude saves zonder vergulding: elke 75 niveaus telt als één keer verguld
function migrateGold(s) {
  for (const row of s.rows || []) if (!row.gold) row.gold = row.cells.map((l) => Math.floor(l / 75));
}

// Oude saves: niveaus per winlijn worden verdeeld over de rollen van die lijn; de automaat blijft aan
function migrateRows(s) {
  if (!s.rows || !s.rows.length || Array.isArray(s.rows[0].cells)) return;
  s.rows = s.rows.map((row) => {
    const n = row.cells, per = Math.max(1, Math.floor(row.level / n));
    return { cells: Array.from({ length: n }, (_, i) => per + (i < row.level - per * n ? 1 : 0)) };
  });
  migrateGold(s);
  s.speedLvl = (s.speedLvl || 0) + 1;
}

// Oude saves: een socket met een niveau wordt een edelsteen van de passende vorm (naar boven afgerond)
function migrateSockets(s) {
  s.sockets = s.sockets.map((k) => {
    if (!k || k.tier !== undefined) return k;
    let tier = FORGE.tiers.findIndex((t) => t.lvl >= k.lvl);
    if (tier < 0) tier = FORGE.tiers.length - 1;
    const keys = Object.keys(TRAITS);
    return { id: ++s.gemSeq, type: k.type, tier, trait: keys[Math.floor(Math.random() * keys.length)], q: 1 };
  });
}

// ===========================================================================
// Resets
// ===========================================================================
function newRun() {
  Object.assign(state, freshRun(state));
  state.cards = startingCards();
  for (const c of state.cards) if (!state.album.includes(c)) state.album.push(c);
  results = [];
}

function cashout() {
  const f = chipsOnCashout();
  if (f <= 0) return;
  const t = state.tourney ? TOURNEYS.find((x) => x.id === state.tourney) : null;
  if (!confirm(`Cash-out: je winlijnen, niveaus, upgrades en kaarten van deze run gaan weg.${t ? `\nHiermee eindigt ook het toernooi ${t.name}.` : ''}\nJe krijgt ${fmt(f)} chips. Doorgaan?`)) return;
  state.chips += f;
  state.chipsThisVip += f;
  sfx('cash');
  state.stats.cashouts++;
  let extra = '';
  if (state.rounds > 0) { state.frames = (state.frames || 0) + state.rounds + (hasRung('lijst') ? 1 : 0); extra += ` en ${state.rounds} lijst${state.rounds > 1 ? 'en' : ''} om een kaart in te lijsten`; }
  if (hasT('huis')) { state.jewels += 1; extra += ' en 1 juweel'; }
  state.tourney = null;
  newRun();
  save(); render(); scheduleSpin();
  flash(`+${fmt(f)} chips${extra}`);
}

// ===========================================================================
// Toernooien
// ===========================================================================
// ===========================================================================
// Dagelijks: bonus en evenementen
// ===========================================================================
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayNumber = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
function eventsToday(d = new Date()) {
  const ev = [EVENTS[dayNumber(d) % EVENTS.length]];
  if (d.getDay() === 0 || d.getDay() === 6) ev.push(WEEKEND_EVENT);
  return ev;
}
let evCache = { key: '', ids: new Set() };
function eventOn(id) {
  const k = dayKey();
  if (evCache.key !== k) evCache = { key: k, ids: new Set(eventsToday().map((e) => e.id)) };
  return evCache.ids.has(id);
}
const dailyReady = () => state.daily.last !== dayKey();
function dailyStreakDay() {
  // welke dag van de reeks je vandaag ophaalt (0-6)
  const yesterday = dayKey(new Date(Date.now() - 86400000));
  const cont = state.daily.last === yesterday;
  return cont ? state.daily.streak % DAILY.length : 0;
}
function claimDaily() {
  if (!dailyReady()) return;
  const i = dailyStreakDay();
  DAILY[i].give();
  state.daily.streak = i === 0 ? 1 : state.daily.streak + 1;
  state.daily.last = dayKey();
  save(); render();
  flash(`${DAILY[i].icon} Dag ${i + 1}: ${DAILY[i].text}`);
}
function renderDaily() {
  const ready = dailyReady();
  const today = ready ? dailyStreakDay() : (state.daily.streak - 1) % DAILY.length;
  let html = `<div class="reset-box"><h3>Dagelijkse bonus</h3>
    <p>Haal elke dag je bonus op. Dagen op rij worden steeds beter; sla je een dag over, dan begin je weer bij dag 1.
    Je reeks: ${state.daily.streak} ${state.daily.streak === 1 ? 'dag' : 'dagen'}.</p><div class="daily-row">`;
  DAILY.forEach((d, i) => {
    const cls = i < today || (!ready && i === today) ? 'got' : i === today ? 'now' : '';
    html += `<div class="daily ${cls}"><div class="dnum">Dag ${i + 1}</div><div class="dicon">${d.icon}</div><div class="desc">${d.text}</div></div>`;
  });
  html += `</div><button id="claim-daily" class="big-btn" ${ready ? '' : 'disabled'}>${ready ? `Ophalen: ${DAILY[today].text}` : 'Morgen weer een bonus'}</button></div>`;
  html += '<h3>Evenementen vandaag</h3><div class="tgrid">';
  for (const e of eventsToday()) html += `<div class="tcard done"><h4>${e.icon} ${e.name}</h4><div class="rule">${e.desc}</div><div class="desc">De hele dag actief</div></div>`;
  html += '</div><h3>Komende dagen</h3><div class="tgrid">';
  for (let k = 1; k <= 6; k++) {
    const d = new Date(Date.now() + k * 86400000);
    const names = eventsToday(d).map((e) => `${e.icon} ${e.name}`).join(' + ');
    html += `<div class="tcard"><h4>${d.toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'short' })}</h4><div class="desc">${names}</div></div>`;
  }
  $('daily-panel').innerHTML = html + '</div>';
  $('claim-daily').addEventListener('click', claimDaily);
}

// ===========================================================================
// Erelijst
// ===========================================================================
function bestGemTier() {
  let t = 0;
  for (const g of state.gems.concat(state.sockets)) if (g && g.tier > t) t = g.tier;
  return Math.max(t, state.stats.bestGemTier || 0);
}
function achBoost(type) {
  let v = 0;
  for (const a of ACHIEVEMENTS) if (a.boost === type) v += (state.ach[a.id] || 0) * a.per;
  return v;
}
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
function checkAchievements() {
  const st = state.stats;
  if (state.money > (st.bestMoney || 0)) st.bestMoney = state.money;
  const L = totalLevels(); if (L > (st.bestLevels || 0)) st.bestLevels = L;
  st.bestGemTier = bestGemTier();
  for (const a of ACHIEVEMENTS) {
    const have = state.ach[a.id] || 0;
    let n = have;
    while (n < a.tiers.length && a.val() >= a.tiers[n]) n++;
    if (n > have) {
      state.ach[a.id] = n;
      toast(`🎖️ ${a.name} ${ROMAN[n - 1]}: ${fmt(a.tiers[n - 1])} ${a.what}. Blijvend ${ACH_BOOSTS[a.boost](+(a.per * (n - have)).toFixed(2))}.`);
      save();
    }
  }
}
const achTotal = () => ACHIEVEMENTS.reduce((s, a) => s + (state.ach[a.id] || 0), 0);
const achMax = () => ACHIEVEMENTS.reduce((s, a) => s + a.tiers.length, 0);

function renderAch() {
  const types = Object.keys(ACH_BOOSTS).filter((k) => achBoost(k) > 0).map((k) => ACH_BOOSTS[k](+achBoost(k).toFixed(2)));
  let html = `<p class="hint">Mijlpalen met treden. Elke trede die je haalt geeft een kleine bonus die altijd blijft, ook na cash-out en VIP.
    Je hebt ${achTotal()} van de ${achMax()} treden.${types.length ? ` Samen: ${types.join(', ')}.` : ''}</p><div class="tgrid">`;
  for (const a of ACHIEVEMENTS) {
    const n = state.ach[a.id] || 0;
    const next = a.tiers[n];
    const cur = a.val();
    const prog = next ? Math.min(1, cur / next) : 1;
    html += `<div class="tcard ${n === a.tiers.length ? 'done' : ''}">
      <h4>${n ? '🎖️ ' : ''}${a.name} ${n ? ROMAN[n - 1] : ''}</h4>
      <div class="pips">${a.tiers.map((t, i) => `<span class="pip ${i < n ? 'on' : ''}" title="${fmt(t)}"></span>`).join('')}</div>
      <div class="desc">${next ? `Volgende: ${fmt(next)} ${a.what} (nu ${fmt(cur)})` : 'Alle treden gehaald'}</div>
      <div class="bar"><div style="width:${(prog * 100).toFixed(1)}%"></div></div>
      <div class="desc">Per trede: ${ACH_BOOSTS[a.boost](a.per)}</div></div>`;
  }
  $('ach-panel').innerHTML = html + '</div>';
}

function tourneyUnlocked(t) {
  return (state.stats.cashouts >= (t.unlock.cashouts || 0)) && (state.stats.vips >= (t.unlock.vips || 0));
}
function startTourney(id) {
  const t = TOURNEYS.find((x) => x.id === id);
  if (!t || !tourneyUnlocked(t) || state.tourney) return;
  const f = chipsOnCashout();
  if (!confirm(`Toernooi ${t.name}: ${t.rule}.\nJe huidige run stopt${f > 0 ? ` en je casht eerst uit voor ${fmt(f)} chips` : ' zonder chips'}. Doorgaan?`)) return;
  if (f > 0) { state.chips += f; state.chipsThisVip += f; state.stats.cashouts++; }
  state.tourney = id;
  if (!state.tourneys[id]) state.tourneys[id] = { best: 0, done: false };
  newRun();
  save(); render(); scheduleSpin();
  flash(`Toernooi gestart: ${t.name}`);
}
function quitTourney() {
  if (!state.tourney) return;
  const f = chipsOnCashout();
  if (!confirm(`Toernooi stoppen? Je run stopt${f > 0 ? ` en je casht uit voor ${fmt(f)} chips` : ' zonder chips'}. Je beste score blijft staan.`)) return;
  if (f > 0) { state.chips += f; state.chipsThisVip += f; state.stats.cashouts++; }
  state.tourney = null;
  newRun();
  save(); render(); scheduleSpin();
}
function trackTourney() {
  if (!state.tourney) return;
  const t = TOURNEYS.find((x) => x.id === state.tourney);
  const rec = state.tourneys[t.id];
  const L = state.drawsRun || 0; // score = aantal kaarttrekkingen in deze run
  if (L > rec.best) rec.best = L;
  if (!rec.done && L >= t.goal) {
    rec.done = true;
    toast(`🏆 Toernooi ${t.name} gehaald! Blijvende beloning: ${t.reward}. Speel door voor een hogere score, of stop wanneer je wilt.`);
    if (t.id === 'dicht') { buildWheel(); }
    save();
  }
}

// Omsmelten: de derde reset. Chips, chip-winkel en -ladder, ingelijste kaarten en toernooien gaan weg.
// Je krijgt een gesmede edelsteen (hoe meer chips, hoe hoger de vorm) en goudstaven voor de kluis.
const smeltTier = () => Math.max(0, Math.min(FORGE.tiers.length - 1, Math.floor(Math.log(Math.max(1, state.chipsThisVip / CONFIG.vipMinChips)) / Math.log(8))));
const canSmelt = () => state.chipsThisVip >= CONFIG.vipMinChips && CONFIG.barsFor(state.chipsThisVip) > 0 && state.gems.length < chestSize();
const sintelsFor = () => 1 + smeltTier() + lvl(state.smshop, 'gloed');
function goVip() {
  if (!canSmelt()) return;
  const b = CONFIG.barsFor(state.chipsThisVip), tier = smeltTier();
  if (!confirm(`Omsmelten: je chips, chip-winkel, chip-ladder, ingelijste kaarten, toernooien en je huidige run gaan weg.\nJe krijgt een ${FORGE.tiers[tier].name.toLowerCase()} edelsteen, ${b} goudstaven en ${sintelsFor()} sintels. Album, kluis, edelstenen, erelijst en wiel blijven. Doorgaan?`)) return;
  const types = Object.keys(JEWELS);
  const g = newGem(types[Math.floor(Math.random() * types.length)], tier);
  state.gems.push(g);
  const sn = sintelsFor();
  state.bars += b;
  state.sintels = (state.sintels || 0) + sn;
  state.chips = 0; state.chipsThisVip = 0; state.fshop = {}; state.ladder = lvl(state.smshop, 'geheugen');
  state.framed = {}; state.frames = 0;
  state.tourneys = {}; state.tourney = null;
  state.stats.vips++;
  newRun();
  save(); render(); scheduleSpin();
  flash(`🔥 Omgesmolten: ${gemName(g)}, +${b} goudstaven en +${sn} sintels`);
}

// ===========================================================================
// Roulette
// ===========================================================================
function rouletteSecs() {
  return CONFIG.rouletteEvery * Math.pow(0.9, lvl(state.fshop, 'tafel')) / (eventOn('wiel') ? 2 : 1);
}
const rouletteCap = () => CONFIG.rouletteCap + 5 * lvl(state.jshop, 'bak');
const rouletteOpen = () => !inT('dicht') && (state.rows.length >= 2 || state.stats.cashouts > 0);

function tickRoulette(dt) {
  if (!rouletteOpen()) return; // het wiel opent bij de tweede winlijn
  if (state.rouletteSpins >= rouletteCap()) { state.rouletteTimer = 0; return; }
  state.rouletteTimer += dt;
  const need = rouletteSecs();
  while (state.rouletteTimer >= need && state.rouletteSpins < rouletteCap()) {
    state.rouletteTimer -= need;
    state.rouletteSpins++;
  }
}

// Verdeling van de 36 genummerde vakken over de beloningen
function pockets() {
  const p = {};
  let used = 0;
  for (const r of REWARDS) if (r.id !== 'munten') { p[r.id] = r.base + lvl(state.jshop, 'vak_' + r.id); used += p[r.id]; }
  p.munten = 36 - used;
  return p;
}
// Welk vak hoort bij welke beloning: verspreid over het wiel zodat gelijke vakken niet naast elkaar liggen.
let pocketMap = [];
function buildPocketMap() {
  const p = pockets();
  const list = [];
  const left = Object.assign({}, p);
  for (let i = 0; i < 36; i++) {
    let best = null, bestScore = -1;
    for (const r of REWARDS) {
      if (!left[r.id]) continue;
      const score = left[r.id] / p[r.id] + (list[list.length - 1] === r.id ? -1 : 0);
      if (score > bestScore) { bestScore = score; best = r.id; }
    }
    list.push(best); left[best]--;
  }
  pocketMap = [null, ...list]; // index 0 = de nul
}

const wheelMult = () => Math.pow(CONFIG.tierRewardMult, state.tableTier) * Math.pow(2, lvl(state.vault, 'royaal')) * (hasT('dicht') ? 2 : 1) * (1 + traitSum('wiel')) * (1 + achBoost('wiel')) * (eventOn('weekend') ? 2 : 1);
const rewardStrength = (id) => Math.pow(1.5, lvl(state.jshop, 'kracht_' + id)) * wheelMult();
const turboMult = () => 2 + 0.5 * lvl(state.jshop, 'kracht_turbo');
const spinsPerDraw = () => 1 + lvl(state.jshop, 'multi');

function grantReward(id, n) {
  const k = Math.pow(n, CONFIG.multiSpinPower);
  const s = rewardStrength(id) * k;
  switch (id) {
    case 'munten': {
      const v = Math.max(25, incomePerSec()) * 45 * s;
      state.money += v; return `+${fmt(v)} munten`;
    }
    case 'kaart': {
      const before = state.drawsRun || 0;
      addMeterRaw(cardNeed(before) * 0.2 * s);
      const got = (state.drawsRun || 0) - before;
      return `kaartmeter +${Math.round(20 * s)}%` + (got ? ` (${got} trekking${got > 1 ? 'en' : ''})` : '');
    }
    case 'jetons': {
      const v = Math.max(1, Math.floor(3 * s));
      state.jetons += v; return `+${fmt(v)} jetons`;
    }
    case 'turbo': {
      const secs = 30 * Math.min(s, 20);
      state.turboUntil = Math.min(Math.max(Date.now(), state.turboUntil) + secs * 1000, Date.now() + 15 * 60 * 1000);
      return `turbo ×${turboMult().toFixed(1)} voor ${Math.round(secs)}s extra`;
    }
    case 'chips': {
      const v = 0.05 * Math.min(s, 20);
      state.chipBonus += v; return `+${Math.round(v * 100)}% chipbonus (nu +${Math.round(state.chipBonus * 100)}%)`;
    }
    case 'juweel': {
      state.jewels += 1; return '1 juweel';
    }
  }
  return '';
}

function spinRoulette() {
  if (rouletteBusy || state.rouletteSpins < 1 || !rouletteOpen()) return;
  rouletteBusy = true;
  sfx('wheel');
  const n = Math.min(spinsPerDraw(), state.rouletteSpins);
  state.rouletteSpins -= n;
  state.stats.wheelSpins = (state.stats.wheelSpins || 0) + n;
  const idx = Math.floor(Math.random() * WHEEL.length);
  const num = WHEEL[idx];
  const seg = 360 / WHEEL.length;
  const target = -(idx * seg);
  const cur = ((wheelAngle % 360) + 360) % 360;
  wheelAngle += 360 * 4 + ((target - cur) % 360 + 360) % 360;
  const wheel = $('wheel');
  const ms = tab === 'roulette' ? 2600 : 400;
  wheel.style.transition = `transform ${ms / 1000}s cubic-bezier(.15,.7,.2,1)`;
  wheel.style.transform = `rotate(${wheelAngle}deg)`;
  $('roulette-result').textContent = n > 1 ? `Multispin ×${n}... rien ne va plus` : 'Rien ne va plus...';
  updateUI();
  setTimeout(() => {
    const id = num === 0 ? 'juweel' : pocketMap[num];
    const r = REWARDS.find((x) => x.id === id);
    const txt = grantReward(id, n);
    const msg = `${num}: ${r ? r.icon + ' ' + r.name : '💠 De nul'}. ${txt}`;
    $('roulette-result').textContent = msg;
    if (tab !== 'roulette') flash(`🎡 ${msg}`);
    rouletteBusy = false;
    save(); updateUI();
  }, ms + 100);
}

function autoWheel() {
  if (lvl(state.jshop, 'auto') && state.autoWheel && !rouletteBusy && state.rouletteSpins >= 1) spinRoulette();
}

function buyJeton(id) {
  const it = JETON_SHOP.find((i) => i.id === id);
  const l = lvl(state.jshop, id);
  if ((it.max && l >= it.max) || (it.canBuy && !it.canBuy())) return;
  const cost = jetonCost(it, l);
  if (state.jetons < cost) return;
  state.jetons -= cost;
  state.jshop[id] = l + 1;
  if (id.startsWith('vak_')) { buildPocketMap(); buildWheel(); }
  save(); render();
}
const jetonCost = (it, l) => Math.ceil(it.cost(l) * Math.pow(CONFIG.tierCostMult, state.tableTier));
const jetonLevels = () => Object.entries(state.jshop).filter(([k]) => k !== 'auto').reduce((a, [, v]) => a + v, 0);

function newTable() {
  if (jetonLevels() < CONFIG.newTableNeed) return;
  if (!confirm(`Nieuwe tafel: al je jeton-upgrades (behalve de croupier) en jetons gaan weg.\nAlle wielbeloningen worden ×${CONFIG.tierRewardMult}, jeton-upgrades worden ×${CONFIG.tierCostMult} duurder. Doorgaan?`)) return;
  const auto = lvl(state.jshop, 'auto');
  state.jshop = auto ? { auto } : {};
  state.jetons = 0;
  state.tableTier++;
  buildPocketMap(); buildWheel();
  save(); render();
  flash(`Welkom aan tafel ${state.tableTier + 1}: wielbeloningen ×${fmt(wheelMult())}`);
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
  if (tab === 'roulette') renderJetons();
  if (tab === 'chips') renderChips();
  if (tab === 'vip') renderVip();
  if (tab === 'toernooien') renderTourneys();
  if (tab === 'smederij') renderForge();
  renderOffer();
  if (tab === 'erelijst') renderAch();
  if (tab === 'dagelijks') renderDaily();
  if (tab === 'instellingen') renderSettings();
  updateUI();
}

function renderGrid() {
  const grid = $('grid');
  grid.innerHTML = '';
  // Alleen de volgende vergrendelde winlijn laten zien, niet alle lege lijnen
  const shownRows = Math.min(rowCap(), state.rows.length + 1);
  for (let r = 0; r < shownRows; r++) {
    const row = state.rows[r];
    const rowEl = document.createElement('div');
    rowEl.className = 'row' + (row ? '' : ' locked');
    rowEl.dataset.row = r;
    const sock = state.sockets[r];
    const sockEl = document.createElement('button');
    sockEl.className = 'socket';
    sockEl.title = sock ? `${gemName(sock)}: ${JEWELS[sock.type].desc(gemLvl(sock))}, ${TRAITS[sock.trait].desc(traitValue(sock))}` : 'Lege juwelensocket';
    if (sock) sockEl.style.borderColor = FORGE.tiers[sock.tier].color;
    sockEl.textContent = sock ? JEWELS[sock.type].icon : '◇';
    sockEl.addEventListener('click', () => { tab = 'smederij'; render(); });
    rowEl.appendChild(sockEl);

    const reels = document.createElement('div');
    reels.className = 'reels';
    for (let c = 0; c < CONFIG.maxCells; c++) {
      const cell = document.createElement('div');
      const wrap = document.createElement('div');
      wrap.className = 'cell-wrap';
      if (row && c < row.cells.length) {
        cell.className = 'cell filled';
        const sym = results[r] && results[r][c];
        cell.textContent = symIcon(sym ?? 0);
        const lb = document.createElement('button');
        lb.className = 'cell-lvl';
        lb.dataset.row = r; lb.dataset.col = c;
        lb.addEventListener('click', () => buyLevel(r, c));
        wrap.append(cell, lb);
      } else if (row && c === row.cells.length) {
        cell.className = 'cell empty buy-cell';
        cell.addEventListener('click', () => buyCell());
        wrap.append(cell);
      } else {
        cell.className = 'cell empty unavailable';
        wrap.append(cell);
      }
      reels.appendChild(wrap);
    }
    rowEl.appendChild(reels);
    const info = document.createElement('div');
    info.className = 'row-info';
    if (row) {
      info.innerHTML = `<div class="win"></div><div class="combo"></div><div class="row-lv desc"></div>${state.stats.cashouts > 0 ? `<button class="row-luck" data-rl="${r}"></button>` : ''}`;
      if (info.querySelector('.row-luck')) info.querySelector('.row-luck').addEventListener('click', () => buyRowLuck(r));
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
  // Bij een rustig tempo stoppen de rollen een voor een, van links naar rechts
  const stagger = spinDelay() >= 900 ? 70 : 0;
  rowEl.querySelectorAll('.cell.filled').forEach((el, i) => {
    const show = () => {
      el.classList.remove('spinning');
      el.textContent = symIcon(syms[i]);
      el.classList.toggle('special', syms[i] >= NSYM);
      if (combo.hit.includes(syms[i]) || syms[i] === LOT) el.classList.add('match');
    };
    if (stagger && i) { el.textContent = symIcon(Math.floor(Math.random() * NSYM)); setTimeout(show, i * stagger); } else show();
  });
  rowEl.querySelector('.win').textContent = '+' + fmt(win);
  rowEl.querySelector('.combo').textContent = def.name ? `${def.name} ×${def.mult}` : '';
  // Kleine winsten staan gewoon naast de lijn; alleen een grote combo krijgt een feestje
  if (def.mult >= 20) celebrate(rowEl, win, def);
}

// Grote winst: de lijn licht op, een zwevend bedrag en munten die naar je totaal vliegen
function celebrate(rowEl, win, def) {
  rowEl.classList.remove('big'); void rowEl.offsetWidth; rowEl.classList.add('big');
  const info = rowEl.querySelector('.row-info');
  info.querySelectorAll('.float').forEach((x) => x.remove());
  const f = document.createElement('div');
  f.className = 'float' + (def.mult >= 30 ? ' gold' : '');
  f.textContent = '+' + fmt(win);
  info.appendChild(f);
  setTimeout(() => f.remove(), 1400);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const from = rowEl.getBoundingClientRect(), to = $('money').getBoundingClientRect();
  const n = def.mult >= 777 ? 14 : def.mult >= 77 ? 9 : 5;
  for (let i = 0; i < n; i++) {
    const c = document.createElement('div');
    c.className = 'coin-fly';
    c.textContent = '🪙';
    const x0 = from.left + from.width * (0.2 + 0.6 * Math.random()), y0 = from.top + from.height / 2;
    c.style.left = x0 + 'px'; c.style.top = y0 + 'px';
    document.body.appendChild(c);
    c.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${(to.left - x0) * 0.5 + (Math.random() - 0.5) * 120}px, ${(to.top - y0) * 0.4 - 40}px) scale(1.2)`, opacity: 1, offset: 0.4 },
      { transform: `translate(${to.left + 20 - x0}px, ${to.top + 10 - y0}px) scale(0.6)`, opacity: 0.2 },
    ], { duration: 900 + i * 60, easing: 'ease-in', fill: 'forwards' }).onfinish = () => { c.remove(); pulseMoney(); };
  }
  if (def.mult >= 777) bigBanner(def.name);
}
function pulseMoney() { const m = $('money'); m.classList.remove('pulse'); void m.offsetWidth; m.classList.add('pulse'); }
function bigBanner(text) {
  const b = document.createElement('div');
  b.className = 'big-banner';
  b.textContent = text;
  document.body.appendChild(b);
  setTimeout(() => b.remove(), 2200);
}

// Het muntentotaal telt rustig op naar het echte bedrag (bij uitgeven springt het meteen omlaag)
let shownMoney = 0;
function tickMoney() {
  const target = state.money;
  if (target < shownMoney || !isFinite(shownMoney)) shownMoney = target;
  else shownMoney += (target - shownMoney) * 0.15;
  if (target - shownMoney < Math.max(1, target * 1e-4)) shownMoney = target;
  $('money').textContent = fmt(shownMoney);
  requestAnimationFrame(tickMoney);
}

function renderCards() {
  const hand = bestHand(handCards());
  const drawn = new Set(state.cards);
  const album = new Set(state.album);
  let html = `<div class="hand-box"><div>Beste pokerhand in je hand</div>
    <div class="hand-name">${hand.name} <span>×${hand.mult} inkomen</span></div>
    <div class="desc">Ronde ${(state.rounds || 0) + 1} door het deck · ${deckLeft().length} kaarten over${pechLeft() ? ` (waarvan ${pechLeft()} pech)` : ''}${state.rounds ? ` · rondebonus ×${(1 + 0.25 * state.rounds).toFixed(2)}` : ''}${pechInHand() ? ` · ${pechInHand()} pechkaart${pechInHand() > 1 ? 'en' : ''} in je hand` : ''}</div>
    ${pechInHand() ? `<button id="burn-pech" ${state.jetons < burnCost() ? 'disabled' : ''}>☠️ Gooi een pechkaart weg · ${fmt(burnCost())} 🎟️</button>` : ''}</div>`;
  if (state.frames > 0) html += `<p class="hint frame-hint">🖼️ Je hebt ${state.frames} lijst${state.frames > 1 ? 'en' : ''}. Klik een kaart uit je album om hem in te lijsten: zijn kleureffect geldt dan altijd.</p>`;
  html += '<h3>Casinokaarten</h3><p class="hint">Speciale kaarten die in je deck komen zodra je ze vrijspeelt. Klik op een vrijgespeelde kaart om hem uit je deck te halen of terug te zetten.</p><div class="tgrid spec-grid">';
  SPECIALS.forEach((sp, i) => {
    const open = specUnlocked(sp), off = (state.specOff || {})[sp.id], held = state.cards.includes(SPEC + i);
    html += `<div class="tcard spec ${open ? '' : 'locked'} ${held ? 'done' : ''} ${off ? 'off' : ''}" ${open ? `data-spec="${sp.id}"` : ''}>
      <h4>${sp.icon} ${sp.name}${held ? ' · in je hand' : ''}</h4><div class="desc">${sp.desc}</div>
      <div class="desc">${open ? (off ? 'Uit je deck' : 'In je deck') : `🔒 Na ${sp.unlock.n} ${sp.unlock.what} (nu ${state.stats[sp.unlock.stat] || 0})`}</div></div>`;
  });
  html += '</div>';
  if (cutSlots() > 0) html += `<p class="hint">✂️ Kaartschaar: ${(state.cut || []).length}/${cutSlots()} kaarten uit je deck geknipt (deck nu ${deckSize()} kaarten).
    <button id="cut-mode">${cutMode ? 'Klaar met knippen' : 'Kaarten knippen'}</button>${cutMode ? ' Klik een kaart om hem uit je deck te knippen of terug te zetten.' : ''}</p>`;
  html += '<div class="deck">';
  SUITS.forEach((s, si) => {
    html += `<div class="suit-row"><div class="suit-head ${s.red ? 'red' : ''}">${s.icon} ${s.name}<small>${s.desc}, nu ${suitSum(si)}</small></div><div class="suit-cards">`;
    for (let k = 0; k < 13; k++) {
      const c = si * 13 + k;
      const cls = drawn.has(c) ? 'have' : album.has(c) ? 'album' : '';
      const fr = (state.framed || {})[c] || 0;
      const isCut = (state.cut || []).includes(c);
      const canFrame = !cutMode && state.frames > 0 && album.has(c);
      const attr = cutMode ? `data-snip="${c}"` : canFrame ? `data-frame="${c}"` : '';
      html += `<div class="pcard ${cls} ${s.red ? 'red' : ''} ${fr ? 'framed' : ''} ${canFrame || cutMode ? 'frameable' : ''} ${isCut ? 'cut' : ''}" ${attr} title="${fr ? `${fr}× ingelijst` : ''}">${RANKS[k]}<br>${s.icon}${fr ? `<i>${fr}</i>` : ''}</div>`;
    }
    html += '</div></div>';
  });
  html += `</div><p class="hint">Elke keer dat je een rol verguldt, vult de kaartmeter. Een volle meter geeft een trekking${choiceCount() > 1 ? `: je kiest uit ${choiceCount()} kaarten` : ''}.
    Een volle kleur in je hand verdubbelt het effect van die kleur. Heb je het hele deck getrokken, dan gaan de kaarten terug en stapelen hun effecten op
    (+25% inkomen per ronde). Vanaf de derde ronde komen er pechkaarten in het deck (${pechPerRound()} per ronde);
    een pechkaart in je hand kun je voor jetons weggooien, en de Gelukstalisman in de chip-winkel haalt ze weg. Bij je cash-out krijg je per ronde een lijst:
    een ingelijste kaart werkt altijd. Elke kaart die je ooit trok staat in je album en geeft blijvend +${(CONFIG.albumBonus * (1 + lvl(state.vault, 'album')) * 100).toFixed(1)}% inkomen.
    Album: ${state.album.length}/52 · ingelijst: ${framedCount()}.</p>
    <table class="paytable">${HANDS.slice().reverse().map((h) => `<tr><td>${h.name}</td><td>×${h.mult}</td></tr>`).join('')}</table>`;
  $('cards').innerHTML = html;
  if ($('burn-pech')) $('burn-pech').addEventListener('click', burnPech);
  if ($('cut-mode')) $('cut-mode').addEventListener('click', () => { cutMode = !cutMode; renderCards(); });
  $('cards').querySelectorAll('[data-snip]').forEach((el) => el.addEventListener('click', () => toggleCut(+el.dataset.snip)));
  $('cards').querySelectorAll('[data-frame]').forEach((el) => el.addEventListener('click', () => frameCard(+el.dataset.frame)));
  $('cards').querySelectorAll('[data-spec]').forEach((el) => el.addEventListener('click', () => toggleSpec(el.dataset.spec)));
}

function buildWheel() {
  const R = 150, rIn = 112, r0 = 78, seg = (2 * Math.PI) / WHEEL.length;
  const p = (a, rr) => `${(rr * Math.cos(a)).toFixed(2)},${(rr * Math.sin(a)).toFixed(2)}`;
  const arc = (a0, a1, ro, ri, fill, sw) => `<path d="M${p(a0, ri)} L${p(a0, ro)} A${ro},${ro} 0 0 1 ${p(a1, ro)} L${p(a1, ri)} A${ri},${ri} 0 0 0 ${p(a0, ri)}Z" fill="${fill}" stroke="#d4a017" stroke-width="${sw}"/>`;
  let svg = `<svg viewBox="-160 -160 320 320" width="320" height="320">`;
  svg += `<circle r="158" fill="#5a3410" stroke="#d4a017" stroke-width="4"/>`;
  WHEEL.forEach((n, i) => {
    const a0 = i * seg - seg / 2 - Math.PI / 2, a1 = a0 + seg;
    const fill = n === 0 ? '#0f7a3a' : REDS.has(n) ? '#c0152a' : '#151515';
    svg += arc(a0, a1, R, rIn, fill, 0.8);
    const rw = n === 0 ? { color: '#0f7a3a', icon: '💠' } : REWARDS.find((x) => x.id === pocketMap[n]);
    svg += arc(a0, a1, rIn, r0, rw.color, 0.6);
    const am = i * seg - Math.PI / 2, deg = (i * 360) / WHEEL.length;
    const t = (rr, size, txt, col) => {
      const x = (rr * Math.cos(am)).toFixed(2), y = (rr * Math.sin(am)).toFixed(2);
      return `<text x="${x}" y="${y}" transform="rotate(${deg} ${x} ${y})" fill="${col}" font-size="${size}" font-weight="700" text-anchor="middle" dominant-baseline="middle">${txt}</text>`;
    };
    svg += t(131, 11, n, '#fff') + t(95, 12, rw.icon, '#fff');
  });
  svg += `<circle r="${r0}" fill="#2a1a08" stroke="#d4a017" stroke-width="3"/><circle r="32" fill="#d4a017"/><circle r="12" fill="#8a6510"/></svg>`;
  $('wheel').innerHTML = svg;
}

function renderJetons() {
  const p = pockets();
  const legend = REWARDS.map((r) => `<div class="legend-row"><span class="dot" style="background:${r.color}"></span>
    <b>${r.icon} ${r.name}</b> <span>${p[r.id]}/37 vakken · ${r.desc(rewardStrength(r.id))}</span></div>`).join('')
    + `<div class="legend-row"><span class="dot" style="background:#0f7a3a"></span><b>💠 De nul</b> <span>1/37 · 1 juweel</span></div>`;
  const shop = JETON_SHOP.map((it) => {
    const l = lvl(state.jshop, it.id);
    const maxed = (it.max && l >= it.max) || (it.canBuy && !it.canBuy());
    const cost = jetonCost(it, l);
    return `<div class="upgrade"><div><b>${it.name}</b> niv ${l}<div class="desc">${it.desc}</div></div>
      <button data-jeton="${it.id}" ${maxed || state.jetons < cost ? 'disabled' : ''}>${maxed ? 'MAX' : fmt(cost) + ' 🎟️'}</button></div>`;
  }).join('');
  const canTable = jetonLevels() >= CONFIG.newTableNeed;
  $('jeton-panel').innerHTML = `
    <h3>Op het wiel</h3>${legend}
    <h3>Jeton-winkel <small>(je hebt ${fmt(state.jetons)} jetons · tafel ${state.tableTier + 1}, beloningen ×${fmt(wheelMult())})</small></h3>
    <div class="jgrid">${shop}</div>
    <div class="reset-box"><h3>Nieuwe tafel</h3>
      <p>Na ${CONFIG.newTableNeed} jeton-upgrades (nu ${jetonLevels()}) schuif je aan bij een hogere tafel: jeton-upgrades en jetons gaan weg,
      alle wielbeloningen worden ×${CONFIG.tierRewardMult} en upgrades ×${CONFIG.tierCostMult} duurder. De croupier blijft.</p>
      <button id="new-table" class="big-btn" ${canTable ? '' : 'disabled'}>Naar tafel ${state.tableTier + 2}</button></div>`;
  $('jeton-panel').querySelectorAll('button[data-jeton]').forEach((b) => b.addEventListener('click', () => buyJeton(b.dataset.jeton)));
  $('new-table').addEventListener('click', newTable);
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

function ladderHtml() {
  const n = state.ladder || 0;
  return '<div class="ladder">' + LADDER.map((it, i) => {
    const st = i < n ? 'done' : i === n ? 'next' : 'locked';
    const btn = i === n ? `<button id="buy-rung" ${state.chips < it.cost ? 'disabled' : ''}>${fmt(it.cost)} chips</button>` : i < n ? '<span>✓</span>' : `<span>${fmt(it.cost)}</span>`;
    return `<div class="rung ${st}"><div><b>${i + 1}. ${it.name}</b><div class="desc">${it.desc}</div></div>${btn}</div>`;
  }).join('') + '</div>';
}

function renderChips() {
  const L = totalLevels(), f = chipsOnCashout();
  $('chips-panel').innerHTML = `
    <div class="reset-box"><h3>Cash-out</h3>
      <p>Wissel je run in voor chips: 1 chip per 5 niveaus van al je rollen samen (nu ${L}, minimaal ${CONFIG.cashoutMinLevels})${state.chipBonus > 0 ? `, plus +${Math.round(state.chipBonus * 100)}% chipbonus van het wiel` : ''}.</p>
      <button id="cashout" class="big-btn" ${f > 0 ? '' : 'disabled'}>${f > 0 ? `Cash-out voor ${fmt(f)} chips` : `Nog ${CONFIG.cashoutMinLevels - L} niveaus nodig`}</button></div>
    <h3>Chip-ladder <small>(op volgorde, elke trede opent iets nieuws)</small></h3>${ladderHtml()}
    <h3>Chip-winkel <small>(je hebt ${fmt(state.chips)} chips)</small></h3>${shopHtml(CHIP_SHOP, 'fshop', 'chips', 'chips')}`;
  const b = $('cashout'); if (b) b.addEventListener('click', cashout);
  const rb = $('buy-rung'); if (rb) rb.addEventListener('click', buyRung);
  wireShop($('chips-panel'), CHIP_SHOP);
}

function renderVip() {
  $('vip-panel').innerHTML = `
    <p class="hint">Goudstaven krijg je bij het omsmelten in de ⚒️ Smederij. De kluis blijft altijd.</p>
    <h3>De kluis <small>(je hebt ${fmt(state.bars)} goudstaven)</small></h3>${shopHtml(VAULT_SHOP, 'vault', 'bars', '🪙')}
    <p class="hint">Je juwelen slijp en zet je in de ⚒️ Smederij.</p>`;
  wireShop($('vip-panel'), VAULT_SHOP);
}

function gemHtml(g, extra = '') {
  const t = FORGE.tiers[g.tier];
  return `<div class="gem ${forgeSel.includes(g.id) ? 'sel' : ''}" data-gem="${g.id}" style="border-color:${t.color}">
    <div class="gem-top"><span class="gem-icon">${JEWELS[g.type].icon}</span><b style="color:${t.color}">${t.name}</b></div>
    <div class="desc">${JEWELS[g.type].name}: ${JEWELS[g.type].desc(gemLvl(g))}</div>
    <div class="desc">✦ ${TRAITS[g.trait].name}: ${TRAITS[g.trait].desc(traitValue(g))}</div>${extra}</div>`;
}

function renderForge() {
  const full = state.gems.length >= chestSize();
  const sb = CONFIG.barsFor(state.chipsThisVip), st = smeltTier();
  let html = `<div class="reset-box vip"><h3>🔥 Smeltoven</h3>
    <p>Verdien sinds je laatste keer omsmelten minstens ${fmt(CONFIG.vipMinChips)} chips (nu ${fmt(state.chipsThisVip)}). Dan smelt je alles om:
    chips, chip-winkel, chip-ladder, ingelijste kaarten en toernooien gaan weg. Je krijgt een gesmede edelsteen (meer chips = betere vorm) goudstaven voor de kluis en sintels voor de smeltwinkel.</p>
    <button id="smelt" class="big-btn" ${canSmelt() ? '' : 'disabled'}>${canSmelt() ? `Omsmelten: ${FORGE.tiers[st].name.toLowerCase()} edelsteen, ${sb} goudstaven en ${sintelsFor()} sintels` : full && state.chipsThisVip >= CONFIG.vipMinChips ? 'Je juwelenkist is vol' : 'Nog niet genoeg chips'}</button></div>
    ${state.stats.vips > 0 || state.sintels > 0 ? `<h3>Smeltwinkel <small>(je hebt ${fmt(state.sintels || 0)} 🔥 sintels)</small></h3>
    <p class="hint">Sintels krijg je bij elke keer omsmelten (meer bij een betere edelsteen). Wat je hier koopt blijft altijd.</p>
    <div id="smelt-shop">${shopHtml(SMELT_SHOP, 'smshop', 'sintels', '🔥')}</div>` : ''}
    <p class="hint">Slijp losse juwelen (💠) tot edelstenen. Elke steen heeft een hoofdeffect op zijn winlijn en een willekeurig bijeffect
    dat geldt voor je hele automaat zolang de steen in een socket zit. Smelt ${FORGE.mergeCount} stenen van dezelfde soort en vorm samen tot één steen
    van de volgende vorm (${FORGE.tiers.map((t) => t.name).join(' → ')}); het beste bijeffect gaat mee.
    Losse juwelen vind je bij jackpots en op de nul van het roulettewiel.</p>
    <div class="forge-actions">`;
  for (const [type, j] of Object.entries(JEWELS)) {
    html += `<button data-cut="${type}" ${state.jewels < FORGE.cutCost || full ? 'disabled' : ''}>${j.icon} ${j.name} slijpen (${FORGE.cutCost} 💠)</button>`;
  }
  html += `<button id="auto-merge">🔥 Alles samensmelten</button></div>`;
  // sockets
  html += '<h3>Sockets</h3><div class="sock-list">';
  for (let r = 0; r < rowCap(); r++) {
    const g = state.sockets[r];
    html += `<div class="sock-slot"><b>Winlijn ${r + 1}</b>${g ? gemHtml(g) : '<div class="gem empty">leeg</div>'}
      <div><button data-put="${r}" ${forgeSel.length === 1 ? '' : 'disabled'}>Plaats selectie</button>
      ${g ? `<button data-out="${r}" ${full ? 'disabled' : ''}>Uitnemen</button>` : ''}</div></div>`;
  }
  html += '</div>';
  // chest
  const sel = forgeSel.map(findGem).filter(Boolean);
  html += `<h3>Juwelenkist <small>(${state.gems.length}/${chestSize()})</small></h3>
    <div class="forge-actions"><button id="merge-sel" ${canMerge(forgeSel) ? '' : 'disabled'}>Selectie samensmelten (${sel.length}/${FORGE.mergeCount})</button>
    <button id="break-sel" ${sel.length === 1 ? '' : 'disabled'}>Selectie breken${sel.length === 1 ? ` (+${FORGE.breakRefund * Math.pow(FORGE.mergeCount, sel[0].tier)} 💠)` : ''}</button></div>
    <p class="hint">Klik een steen om hem te selecteren. Eén steen kun je in een socket zetten of breken, drie gelijke kun je samensmelten.</p><div class="gem-grid">`;
  const sorted = [...state.gems].sort((a, b) => b.tier - a.tier || a.type.localeCompare(b.type) || traitValue(b) - traitValue(a));
  for (const g of sorted) html += gemHtml(g);
  html += '</div>';
  const p = $('forge-panel');
  p.innerHTML = html;
  p.querySelectorAll('button[data-cut]').forEach((b) => b.addEventListener('click', () => cutGem(b.dataset.cut)));
  p.querySelectorAll('button[data-put]').forEach((b) => b.addEventListener('click', () => socketGem(+b.dataset.put)));
  p.querySelectorAll('button[data-out]').forEach((b) => b.addEventListener('click', () => unsocket(+b.dataset.out)));
  p.querySelectorAll('.gem-grid .gem[data-gem]').forEach((el) => el.addEventListener('click', () => {
    const id = +el.dataset.gem;
    if (forgeSel.includes(id)) forgeSel = forgeSel.filter((x) => x !== id);
    else { forgeSel.push(id); if (forgeSel.length > FORGE.mergeCount) forgeSel.shift(); }
    renderForge();
  }));
  $('auto-merge').addEventListener('click', autoMerge);
  $('smelt').addEventListener('click', goVip);
  if ($('smelt-shop')) wireShop($('smelt-shop'), SMELT_SHOP);
  $('merge-sel').addEventListener('click', () => mergeGems(forgeSel));
  $('break-sel').addEventListener('click', () => breakGem(forgeSel[0]));
}

// Ladder-automaten: vanzelf vergulden en (elke seconde) het goedkoopste niveau kopen
let autoLast = 0;
function autoTick() {
  if (hasRung('autogoud')) state.rows.forEach((row, r) => row.cells.forEach((_, c) => { if (canGild(r, c)) gild(r, c, true); }));
  if (hasRung('autoniv') && Date.now() - autoLast > 500) {
    autoLast = Date.now();
    if (buyCheapest(25)) renderGrid();
  }
}
// Het goedkoopste kopen (niveau, nieuwe rol of snelheid), zo vaak als het geld toelaat. Geeft het aantal aankopen terug.
function cheapestBuy() {
  let best = null;
  const consider = (cost, fn) => { if (!best || cost < best.cost) best = { cost, fn }; };
  state.rows.forEach((row, r) => row.cells.forEach((l, c) => {
    if (l < cellCap(r, c)) consider(levelCostFor(gIndex(r, c), l, 1), () => { state.rows[r].cells[c]++; });
  }));
  const nc = nextCell();
  if (nc) consider(CONFIG.cellPrice(gIndex(nc.r, nc.c)), () => buyCellRaw());
  if (state.speedLvl < CONFIG.speedMaxLevel && !inT('hendel')) consider(CONFIG.speedCost(state.speedLvl), () => { state.speedLvl++; scheduleSpin(); });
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
function buyAll() {
  let g = 0;
  state.rows.forEach((row, r) => row.cells.forEach((_, c) => { if (gild(r, c, true)) g++; }));
  const n = buyCheapest(5000);
  if (n || g) { save(); render(); flash(`⚡ ${n} aankopen${g ? ` en ${g} keer verguld` : ''}`); }
}

function renderTourneys() {
  const cur = state.tourney ? TOURNEYS.find((x) => x.id === state.tourney) : null;
  let html = `<p class="hint">Een toernooi is een run met een handicap. Je score is het aantal kaarten dat je in die run trekt.
    Haal je het doel, dan krijg je een blijvende beloning. Elke trekking boven de 5 in je beste score geeft daarnaast blijvend +1% chips
    (nu in totaal ×${tourneyChipMult().toFixed(2)}). Een cash-out beëindigt het toernooi.</p>`;
  if (cur) {
    const rec = state.tourneys[cur.id];
    html += `<div class="reset-box vip"><h3>Bezig: ${cur.name}</h3><p>${cur.rule}. Score nu ${state.drawsRun || 0} · beste ${rec.best} · doel ${cur.goal}${rec.done ? ' (gehaald)' : ''}.</p>
      <button id="quit-tourney" class="danger">Toernooi stoppen</button></div>`;
  }
  html += '<div class="tgrid">';
  for (const t of TOURNEYS) {
    const rec = state.tourneys[t.id];
    const open = tourneyUnlocked(t);
    const need = t.unlock.vips ? `${t.unlock.vips}× omsmelten` : `${t.unlock.cashouts} cash-out${t.unlock.cashouts > 1 ? 's' : ''}`;
    html += `<div class="tcard ${rec && rec.done ? 'done' : ''} ${open ? '' : 'locked'} ${state.tourney === t.id ? 'active' : ''}">
      <h4>${rec && rec.done ? '🏆 ' : ''}${t.name}</h4>
      <div class="rule">${open ? t.rule : '🔒 Opent na ' + need}</div>
      <div class="desc">Doel: ${t.goal} trekkingen · beste: ${rec ? rec.best : 0}</div>
      <div class="desc">Beloning: ${t.reward}</div>
      ${open && !state.tourney ? `<button data-tourney="${t.id}">Start toernooi</button>` : ''}</div>`;
  }
  html += '</div>';
  $('tourney-panel').innerHTML = html;
  $('tourney-panel').querySelectorAll('button[data-tourney]').forEach((b) => b.addEventListener('click', () => startTourney(b.dataset.tourney)));
  const q = $('quit-tourney'); if (q) q.addEventListener('click', quitTourney);
}

const pct2 = (v) => (v * 100).toFixed(1) + '%';
function renderPaytable() {
  $('paytable').innerHTML = CONFIG.symbols.map((s) => `<tr><td>${s.icon} ${s.name}</td><td>${s.value}</td></tr>`).join('')
    + `<tr><td>${CONFIG.special.joker.icon} Joker</td><td>telt als het beste symbool (${pct2(jokerChance())} per rol)</td></tr>`
    + `<tr><td>${CONFIG.special.lot.icon} Gratis lot</td><td>3+ in één spin: free spins (${pct2(lotChance())} per rol)</td></tr>`;
  $('combotable').innerHTML = Object.values(CONFIG.combos).filter((c) => c.name)
    .sort((a, b) => b.mult - a.mult).map((c) => `<tr><td>${c.name}</td><td>×${c.mult}</td></tr>`).join('');
}

let lastUI = Date.now();
function updateUI() {
  const now = Date.now();
  if (inHand('pitboss')) state.pitSec = (state.pitSec || 0) + Math.min(5, (now - lastUI) / 1000);
  lastUI = now;
  $('rate').textContent = fmt(incomePerSec()) + (interestPerSec() > 0 ? ` (+${fmt(interestPerSec())} rente)` : '');
  $('h-chips').textContent = fmt(state.chips);
  $('h-bars').textContent = fmt(state.bars);
  $('h-jewels').textContent = state.jewels;
  $('h-mult').textContent = fmt(globalMult());

  const nc = nextCell();
  const ncCost = nc ? CONFIG.cellPrice(gIndex(nc.r, nc.c)) : 0;
  document.querySelectorAll('.buy-cell').forEach((el) => {
    el.innerHTML = `+ rol<br>${fmt(ncCost)}`;
    el.classList.toggle('affordable', state.money >= ncCost);
  });
  document.querySelectorAll('.cell-lvl').forEach((btn) => {
    const r = +btn.dataset.row, c = +btn.dataset.col;
    const l = state.rows[r].cells[c];
    const gold = cellGold(r, c);
    btn.classList.toggle('gold', gold > 0);
    btn.classList.toggle('ready', canGild(r, c));
    btn.title = `Rol ${gIndex(r, c) + 1}: ×${fmt(cellPower(r, c))} per symboolpunt, ${gold}× verguld, plafond ${cellCap(r, c)}`;
    if (canGild(r, c)) { btn.innerHTML = `niv ${l}<br>✨ Vergulden`; btn.disabled = false; return; }
    const k = levelsToBuy(r, c);
    const cost = levelCostFor(gIndex(r, c), l, k);
    btn.innerHTML = `niv ${l}/${cellCap(r, c)}<br>${k > 1 ? `+${k}: ` : "↑ "}${fmt(cost)}`;
    btn.disabled = state.money < cost;
  });
  document.querySelectorAll('.row').forEach((rowEl) => {
    const row = state.rows[+rowEl.dataset.row];
    const el = rowEl.querySelector('.row-lv');
    if (row && el) { const n = row.cells.reduce((a, l) => a + l, 0); el.textContent = `${n} ${n === 1 ? "niveau" : "niveaus"}`; }
    const lb = rowEl.querySelector('.row-luck');
    if (row && lb) {
      const r = +rowEl.dataset.row, c = rowLuckCost(r);
      lb.textContent = `🍀 ${(state.rowLuck || [])[r] || 0} · ${fmt(c)}`;
      lb.title = 'Geluk voor alleen deze winlijn';
      lb.disabled = state.money < c;
    }
  });
  const gr = gildReady();
  $('gild-all').classList.toggle('hidden', gr < 2);
  $('gild-all').textContent = `✨ Alles vergulden (${gr})`;
  const cb = cheapestBuy();
  $('buy-all').disabled = !(gr > 0 || (cb && state.money >= cb.cost));
  $('buy-all').classList.toggle('hidden', hasRung('autoniv') && hasRung('autogoud'));
  const rb = $('buy-row');
  if (inT('bandiet') && state.rows[0].cells.length >= CONFIG.maxCells) { rb.textContent = 'Eenarmige bandiet: maar één winlijn'; rb.disabled = true; }
  else if (!nc) { rb.textContent = 'Alle 25 rollen open'; rb.disabled = true; }
  else if (nc.c === 0) { rb.textContent = `Nieuwe winlijn, ${fmt(ncCost)}`; rb.disabled = state.money < ncCost; }
  else { rb.textContent = `Rol ${gIndex(nc.r, nc.c) + 1} kopen, ${fmt(ncCost)}`; rb.disabled = state.money < ncCost; }

  const sMax = state.speedLvl >= CONFIG.speedMaxLevel;
  $('speed-lvl').textContent = `niv ${state.speedLvl}`;
  $('speed-desc').textContent = inT('hendel') ? 'Uit in dit toernooi' : state.speedLvl === 0 ? 'Zet de automaat aan: hij draait dan zelf' : multiK() > 1 ? `Multi-spin: elke ${(spinDelay() / 1000).toFixed(2)}s een spin die ×${multiK()} telt` : `Spin elke ${(spinInterval() / 1000).toFixed(2)}s`;
  $('speed-btn').textContent = sMax ? 'MAX' : fmt(CONFIG.speedCost(state.speedLvl));
  $('speed-btn').disabled = sMax || inT('hendel') || state.money < CONFIG.speedCost(state.speedLvl);
  $('luck-lvl').textContent = `niv ${state.luckLvl}`;
  $('luck-btn').textContent = fmt(CONFIG.luckCost(state.luckLvl));
  $('luck-btn').disabled = state.money < CONFIG.luckCost(state.luckLvl);

  // kaartmeter
  const need = cardNeed();
  const pct = Math.min(100, (state.meter / need) * 100);
  $('meter-fill').style.width = pct + '%';
  $('meter-text').textContent = `Kaartmeter ${fmt(state.meter)} / ${fmt(need)} · hand ${state.cards.length}/${deckSize()}${state.rounds ? ` · ronde ${state.rounds + 1}` : ''} · ${bestHand(handCards()).name}${state.offer ? ' · kies een kaart!' : ''}`;
  if (state.offer && Date.now() - (state.offerAt || 0) > 30000) chooseCard(state.offer[Math.floor(Math.random() * state.offer.length)]); // na 30 s kiest de croupier

  // cash-out hint
  const f = chipsOnCashout();
  $('tab-chips').classList.toggle('glow', f > 0);
  const open = rouletteOpen();
  $('tab-roulette').classList.toggle('locked', !open);
  $('roulette-spins').textContent = `${state.rouletteSpins}/${rouletteCap()}`;
  $('h-spins').textContent = state.rouletteSpins;
  $('h-jetons').textContent = fmt(state.jetons);
  $('roulette-next').textContent = !open ? 'Het wiel opent bij je tweede winlijn'
    : state.rouletteSpins >= rouletteCap() ? 'Bak is vol' : `volgende spin over ${Math.ceil(rouletteSecs() - state.rouletteTimer)}s`;
  const n = Math.min(spinsPerDraw(), Math.max(1, state.rouletteSpins));
  $('spin-roulette').textContent = n > 1 ? `Draai het wiel (×${n})` : 'Draai het wiel';
  $('spin-roulette').disabled = !open || rouletteBusy || state.rouletteSpins < 1;
  const hasAuto = lvl(state.jshop, 'auto') > 0;
  $('auto-wheel').classList.toggle('hidden', !hasAuto);
  $('auto-wheel').textContent = state.autoWheel ? '🤖 Croupier: aan' : '🤖 Croupier: uit';
  const turboLeft = Math.max(0, (state.turboUntil - Date.now()) / 1000);
  $('turbo').textContent = turboLeft > 0 ? `🔥 Turbo ×${turboMult().toFixed(1)} nog ${Math.ceil(turboLeft)}s` : '';
  $('turbo').classList.toggle('hidden', turboLeft <= 0);
  $('event-badge').textContent = eventsToday().map((e) => `${e.icon} ${e.name}`).join(' · ');
  $('tab-dagelijks').classList.toggle('glow', dailyReady());
  $('free-badge').textContent = state.freeSpins > 0 ? `🎟️ Free spins: nog ${state.freeSpins} · winst ×${state.freeMult}` : '';
  const tt = state.tourney ? TOURNEYS.find((x) => x.id === state.tourney) : null;
  $('tourney-badge').textContent = tt ? `🏆 ${tt.name}: ${state.drawsRun || 0}/${tt.goal}` : '';
  $('hendel').classList.toggle('pulse', !autoOn() && state.stats.spins < 30);
  $('hendel').disabled = spinning;
  updateTabs();
  // de hendel alleen zolang je zelf draait (of als hij in een toernooi of met de hendelbeloning telt)
  $('hendel').classList.toggle('hidden', autoOn() && !hasT('hendel') && state.freeSpins === 0);
  document.querySelector('.meter').classList.toggle('hidden', !((state.stats.gilds || 0) > 0 || (state.tabsSeen || {}).kaarten));
  $('level-hint').classList.toggle('hidden', (state.stats.gilds || 0) > 0);
  $('chipbonus').textContent = state.chipBonus > 0 ? `🟡 Chipbonus +${Math.round(state.chipBonus * 100)}%` : '';
  document.querySelectorAll('.buymode').forEach((b) => b.classList.toggle('active', String(buyMode) === b.dataset.mode));
}

// Tabs verschijnen pas als hun onderdeel opengaat; eenmaal gezien blijven ze staan
const TAB_OPEN = {
  kaarten: () => (state.drawsRun || 0) > 0 || state.album.length > 0 || state.meter > 0,
  roulette: () => rouletteOpen(),
  chips: () => totalLevels() >= 100 || state.stats.cashouts > 0,
  toernooien: () => TOURNEYS.some(tourneyUnlocked),
  smederij: () => state.jewels > 0 || state.gems.length > 0 || state.sockets.some(Boolean) || state.chipsThisVip >= CONFIG.vipMinChips,
  vip: () => state.bars > 0 || state.stats.vips > 0,
  dagelijks: () => state.stats.spins >= 40 || state.stats.cashouts > 0,
  erelijst: () => Object.keys(state.ach || {}).length > 0,
};
function updateTabs() {
  state.tabsSeen = state.tabsSeen || {};
  document.querySelectorAll('.tab').forEach((b) => {
    const t = b.dataset.tab, test = TAB_OPEN[t];
    if (!test) return;
    if (!state.tabsSeen[t] && test()) { state.tabsSeen[t] = true; b.classList.add('new'); }
    b.classList.toggle('hidden', !state.tabsSeen[t]);
  });
}

// ===========================================================================
// Opslaan, offline
// ===========================================================================
function save() {
  state.lastSeen = Date.now();
  localStorage.setItem(CONFIG.saveKey, JSON.stringify(state));
}
function load(raw = localStorage.getItem(CONFIG.saveKey)) {
  try {
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.rows) || !data.stats) return null;
    const s = Object.assign(newState(), data);
    s.stats = Object.assign(newState().stats, s.stats);
    // oude pechkaart-id's (52..99) naar de nieuwe nummering
    s.cards = (s.cards || []).map((c) => (c >= 52 && c < 100 ? c + 48 : c));
    if (s.offer) s.offer = s.offer.map((c) => (c >= 52 && c < 100 ? c + 48 : c));
    migrateSockets(s);
    migrateRows(s);
    migrateGold(s);
    if (!s.tabsSeen && s.stats.cashouts > 0) s.tabsSeen = { kaarten: true, chips: true, dagelijks: true };
    return s;
  } catch (e) { return null; }
}

function applyOffline() {
  const maxSecs = (CONFIG.offlineBaseHours + 2 * lvl(state.fshop, 'nacht')) * 3600;
  const secs = Math.min(maxSecs, (Date.now() - state.lastSeen) / 1000);
  if (secs < 10) return;
  const spins = autoOn() ? Math.floor(secs / (spinDelay() / 1000)) : 0;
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
// Toasts komen in een rij en worden niet over elkaar heen getoond; staan er veel klaar, dan worden ze samengevoegd
let toastQueue = [], toastBusy = false;
function toast(msg) {
  toastQueue.push(msg);
  if (!toastBusy) nextToast();
}
function nextToast() {
  const t = $('toast');
  if (!toastQueue.length) { toastBusy = false; t.classList.remove('show'); return; }
  toastBusy = true;
  let msg = toastQueue.shift();
  if (toastQueue.length >= 2) { msg = [msg, ...toastQueue].join('\n'); toastQueue = []; }
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => { t.classList.remove('show'); setTimeout(nextToast, 400); }, 4500);
}

// ===========================================================================
// Geluid: eigen korte toontjes met de Web Audio API (geen geluidsbestanden)
// ===========================================================================
let audio = null;
function tone(freq, dur = 0.08, type = 'sine', when = 0, gain = 1) {
  if (!settings.sound || settings.volume <= 0) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const t = audio.currentTime + when;
    const o = audio.createOscillator(), v = audio.createGain();
    o.type = type; o.frequency.value = freq;
    v.gain.setValueAtTime(0.0001, t);
    v.gain.exponentialRampToValueAtTime(0.15 * settings.volume * gain, t + 0.01);
    v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(v).connect(audio.destination);
    o.start(t); o.stop(t + dur + 0.02);
  } catch (e) { /* geen geluid beschikbaar */ }
}
const SOUNDS = {
  lever: () => { tone(180, 0.06, 'square', 0, 0.5); tone(120, 0.08, 'square', 0.05, 0.4); },
  win: (m) => { const n = m >= 50 ? 4 : m >= 10 ? 3 : 2; for (let i = 0; i < n; i++) tone(523 * Math.pow(1.26, i), 0.12, 'triangle', i * 0.08); },
  jackpot: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.18, 'triangle', i * 0.09)),
  card: () => { tone(900, 0.04, 'triangle'); tone(1200, 0.05, 'triangle', 0.04); },
  cash: () => [392, 523, 659, 784].forEach((f, i) => tone(f, 0.2, 'sine', i * 0.07)),
  buy: () => tone(660, 0.05, 'sine', 0, 0.5),
  wheel: () => { for (let i = 0; i < 6; i++) tone(700 - i * 60, 0.03, 'square', i * 0.06, 0.3); },
};
function sfx(name, ...a) { if (SOUNDS[name]) SOUNDS[name](...a); }

// ===========================================================================
// Instellingen, opslag exporteren en importeren
// ===========================================================================
function exportSave() {
  save();
  return btoa(unescape(encodeURIComponent(JSON.stringify(state))));
}
function importSave(code) {
  let raw;
  try { raw = decodeURIComponent(escape(atob(code.trim()))); } catch (e) { return false; }
  const s = load(raw);
  if (!s) return false;
  state = s; results = [];
  save(); render(); scheduleSpin();
  return true;
}
function renderSettings() {
  const p = $('settings-panel');
  p.innerHTML = `<div class="reset-box"><h3>🔊 Geluid</h3>
      <label><input type="checkbox" id="set-sound" ${settings.sound ? 'checked' : ''}> Geluidseffecten aan</label>
      <label>Volume <input type="range" id="set-volume" min="0" max="1" step="0.05" value="${settings.volume}"></label></div>
    <div class="reset-box"><h3>🔢 Getallen</h3>
      ${[['kort', 'Kort (1.23M, 4.56B)'], ['wet', 'Wetenschappelijk (1.23e6)'], ['vol', 'Voluit (1.234.567)']].map(([k, t]) =>
        `<label><input type="radio" name="set-num" value="${k}" ${settings.num === k ? 'checked' : ''}> ${t}</label>`).join('')}
      <p class="hint">Voorbeeld: ${fmt(1234567)} · ${fmt(9.87e21)}</p></div>
    <div class="reset-box"><h3>💾 Opslag</h3>
      <p class="hint">Kopieer je code om je spel te bewaren of op een ander apparaat verder te spelen. Plak een code en klik op Importeren om hem te laden.</p>
      <textarea id="save-code" rows="4" spellcheck="false" placeholder="Je opslagcode"></textarea>
      <div class="forge-actions"><button id="save-export">Exporteren</button><button id="save-copy">Kopiëren</button><button id="save-import">Importeren</button></div>
      <p class="hint" id="save-msg"></p></div>
    <div class="reset-box"><h3>📖 Uitleg</h3><p class="hint">Bekijk de korte rondleiding nog een keer.</p>
      <button id="tut-again">Rondleiding starten</button></div>`;
  $('set-sound').addEventListener('change', (e) => { settings.sound = e.target.checked; saveSettings(); sfx('buy'); });
  $('set-volume').addEventListener('change', (e) => { settings.volume = +e.target.value; saveSettings(); sfx('win', 10); });
  p.querySelectorAll('input[name="set-num"]').forEach((r) => r.addEventListener('change', () => { settings.num = r.value; saveSettings(); render(); }));
  $('save-export').addEventListener('click', () => { $('save-code').value = exportSave(); $('save-msg').textContent = 'Je opslagcode staat hierboven.'; });
  $('save-copy').addEventListener('click', () => {
    if (!$('save-code').value) $('save-code').value = exportSave();
    $('save-code').select();
    (navigator.clipboard ? navigator.clipboard.writeText($('save-code').value) : Promise.reject()).then(
      () => { $('save-msg').textContent = 'Gekopieerd.'; }, () => { $('save-msg').textContent = 'Selecteer de code en kopieer hem zelf.'; });
  });
  $('save-import').addEventListener('click', () => {
    const code = $('save-code').value;
    if (!code.trim()) { $('save-msg').textContent = 'Plak eerst een opslagcode.'; return; }
    if (!confirm('Importeren vervangt je huidige spel. Doorgaan?')) return;
    const ok = importSave(code);
    renderSettings();
    $('save-msg').textContent = ok ? 'Geladen!' : 'Die code klopt niet.';
  });
  $('tut-again').addEventListener('click', () => startTutorial());
}

// ===========================================================================
// Rondleiding: een paar korte stappen bij de eerste keer spelen
// ===========================================================================
const TUTORIAL = [
  { tab: 'slots', title: 'Welkom aan tafel!', text: 'Trek aan de hendel om te spinnen. Elke winlijn betaalt voor de symbolen die je rolt, en meer van hetzelfde geeft een combo.' },
  { tab: 'slots', title: 'Groeien', text: 'Koop extra rollen en winlijnen, en geef elke rol niveaus. Met de Snelheid-upgrade draait je automaat vanzelf.' },
  { tab: 'slots', title: 'Vergulden', text: 'Bereikt een rol zijn plafond, dan verguld je hem: ×2 winst, een hoger plafond en punten voor de kaartmeter.' },
  { tab: 'kaarten', title: 'Kaarten', text: 'Een volle kaartmeter geeft een kaart. Je hand telt als pokerhand en elke kleur geeft een eigen bonus.' },
  { tab: 'chips', title: 'Cash-out', text: 'Heb je genoeg niveaus, dan wissel je je run in voor chips. Daarmee koop je blijvende upgrades en open je de chip-ladder.' },
  { tab: 'slots', title: 'Veel plezier!', text: 'Later komen roulette, toernooien, de smederij en de smeltoven erbij. Deze uitleg vind je terug bij ⚙️ Instellingen.' },
];
let tutStep = -1;
function startTutorial() { tutStep = 0; showTutorial(); }
function showTutorial() {
  const box = $('tutorial');
  if (tutStep < 0 || tutStep >= TUTORIAL.length) {
    box.classList.remove('show');
    if (tutStep >= TUTORIAL.length) { settings.tutDone = true; saveSettings(); tutStep = -1; }
    return;
  }
  const s = TUTORIAL[tutStep];
  tab = s.tab; render();
  box.innerHTML = `<div class="tut-card"><small>${tutStep + 1}/${TUTORIAL.length}</small><h3>${s.title}</h3><p>${s.text}</p>
    <div class="forge-actions"><button id="tut-skip">Overslaan</button><button id="tut-next" class="big-btn">${tutStep === TUTORIAL.length - 1 ? 'Spelen' : 'Volgende'}</button></div></div>`;
  box.classList.add('show');
  $('tut-next').addEventListener('click', () => { tutStep++; showTutorial(); });
  $('tut-skip').addEventListener('click', () => { tutStep = TUTORIAL.length; showTutorial(); });
}

// ===========================================================================
// Start
// ===========================================================================
document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; b.classList.remove('new'); render(); }));
document.querySelectorAll('.buymode').forEach((b) => b.addEventListener('click', () => {
  buyMode = b.dataset.mode === 'max' ? 'max' : +b.dataset.mode; updateUI();
}));
$('buy-row').addEventListener('click', buyRow);
$('spin-roulette').addEventListener('click', spinRoulette);
$('hendel').addEventListener('click', () => { sfx('lever'); spin(true); });
$('gild-all').addEventListener('click', gildAll);
$('buy-all').addEventListener('click', buyAll);
$('auto-wheel').addEventListener('click', () => { state.autoWheel = !state.autoWheel; updateUI(); });
$('reset').addEventListener('click', () => {
  if (!confirm('Alles wissen en opnieuw beginnen? Ook chips, goudstaven, juwelen en album gaan weg.')) return;
  localStorage.removeItem(CONFIG.saveKey);
  state = newState(); results = [];
  render(); scheduleSpin();
});
window.addEventListener('beforeunload', save);

applyOffline();
buildPocketMap();
buildWheel();
renderPaytable();
render();
scheduleSpin();
shownMoney = state.money;
requestAnimationFrame(tickMoney);
if (!settings.tutDone && state.stats.spins === 0 && state.stats.cashouts === 0) startTutorial();
let lastTick = Date.now();
let ticks = 0;
setInterval(() => {
  const now = Date.now();
  const dt = (now - lastTick) / 1000;
  tickRoulette(dt);
  state.money += interestPerSec() * dt;
  lastTick = now;
  trackTourney();
  checkAchievements();
  autoTick();
  if (++ticks % 4 === 0) { if (tab === 'toernooien') renderTourneys(); if (tab === 'erelijst') renderAch(); if (tab === 'chips') renderChips(); if (tab === 'vip') renderVip(); if (tab === 'roulette') renderJetons(); }
  if (ticks % 8 === 0) autoWheel();
  updateUI();
}, 250);
setInterval(save, 5000);
