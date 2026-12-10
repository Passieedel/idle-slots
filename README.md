# Idle Slots Casino

Een idle casinospel met een fruitautomaat als kern. Open `index.html` in je browser; geen build-stap nodig.
Voortgang wordt opgeslagen in `localStorage` (sleutel `idle-slots-save-v2`).

## Lagen

1. **Slots**: tot 5 winlijnen met elk tot 5 rollen, 25 rollen in totaal. Je koopt ze op volgorde; elke rol is een eigen eenheid met
   eigen niveaus en een hogere waarde per niveau dan de vorige. Een winlijn betaalt de som van (symboolwaarde × kracht van de rol) × combo:
   paar ×2, twee paar ×4, drie gelijk ×6, kleine straat ×8, grote straat ×20, full house ×30, carré ×77,
   jackpot ×777 en mega jackpot (vijf keer 7️⃣) ×7777. Niveaus kosten 12% meer per stuk. Een rol heeft een plafond (75, 150, 225 ...); daar verguld je hem zelf voor ×2 en kaartpunten.
   Je begint met zelf aan de hendel trekken; de eerste snelheidsupgrade zet de automaat aan.
2. **Kaarten**: vergulden vult de kaartmeter; een volle meter geeft een trekking uit het deck van 52 in je hand. Met de chip-winkel
   kies je later uit 2 of 3 kaarten. Elke kleur geeft een eigen bonus, een volle kleur telt dubbel, en de beste pokerhand in je hand
   vermenigvuldigt je inkomen (tot ×50 voor een royal flush). Is het hele deck getrokken, dan gaan de kaarten terug, stapelen de
   kleureffecten op en krijg je +25% inkomen per ronde; vanaf de derde ronde komen er pechkaarten (inkomen ×0,8) in het deck.
   Bij je cash-out krijg je per ronde een lijst: een ingelijste kaart werkt altijd. Elke kaart die je ooit trok staat in je album.
   **Casinokaarten** (12 stuks) komen in je deck zodra je ze vrijspeelt (cash-outs, jackpots, vergulden, free spins, omsmelten).
   Ze werken bij trekken (roulettespins, munten, free spins, extra keuze), zolang ze in je hand zitten (7️⃣ ×3, meer jokers of loten,
   meer chips, dubbele kaartpunten bij vergulden), per minuut (Pitboss) of bij een full house of beter. Je kunt ze uit je deck halen.
   **Pechkaarten** (vanaf de 3e ronde door het deck, 2 per ronde) kun je uit je hand weggooien voor jetons (25, daarna steeds ×2 per run);
   ze komen die ronde niet terug. De **Gelukstalisman** in de chip-winkel haalt er 1 per ronde weg per niveau (max 2: geen pech meer).
   **Smeltwinkel** (in de Smederij): elke keer omsmelten geeft 🔥 sintels (1 + vorm van de edelsteen). Daarmee koop je blijvend
   extra winlijnen (tot 7), een goedkopere trekking, de Kaartschaar (gewone kaarten uit je deck knippen), meer sintels en
   chip-ladder-treden die na omsmelten al openstaan.
   **Kleine gemakken:** rente op je munten (Spaarrekening in de chip-winkel, tot 10% per uur, afnemend boven een uur inkomen),
   multi-spin (sneller dan 2 spins per seconde draait de automaat trager maar telt elke spin meervoudig), 🍀 geluk per winlijn
   (bij elke winlijn, alleen voor die lijn, deze run) en een overzicht van je laatste 10 spins naast de automaat.
   **⚙️ Instellingen:** geluidseffecten (eigen toontjes via Web Audio, aan/uit en volume), getalnotatie (kort, wetenschappelijk, voluit),
   opslag exporteren en importeren als code, en een korte rondleiding die bij de eerste keer spelen opent.
   Instellingen staan apart in `localStorage` (`idle-slots-settings`).
3. **Roulettewiel**: elke 60 seconden (en bij elke jackpot) krijg je een spin die altijd uitbetaalt. De 36 vakken zijn verdeeld over
   munten, kaartpunten, jetons, turbo (tijdelijk hoger inkomen) en chipbonus (meer chips bij je volgende cash-out); de nul geeft een juweel.
   Met **jetons** maak je vakken groter of sterker, koop je multispin, een grotere bak en een croupier die automatisch draait.
   Na 15 jeton-upgrades kun je naar een **nieuwe tafel**: upgrades resetten, alle wielbeloningen ×4.
4. **Cash-out**: vanaf 250 niveaus wissel je je run in voor **chips**: 1 chip per 5 niveaus. Met chips beklim je de **chip-ladder**
   (op volgorde, elke trede opent iets nieuws: kiesbare kaarten, vanzelf vergulden, kies uit 3, automatische niveaus, extra lijst,
   automatisch kiezen) en koop je upgrades in de chip-winkel.
5. **Smeltoven** (in de Smederij): vanaf 4000 verdiende chips smelt je alles om. Chips, chip-winkel, chip-ladder, ingelijste kaarten en
   toernooien gaan weg; je krijgt een gesmede edelsteen (meer chips = betere vorm) en **goudstaven** voor de kluis.
6. **Toernooien**: na je eerste cash-out opent het eerste toernooi, daarna één voor één bij 2, 3, 5, 8 12 en 20 cash-outs
   en bij de eerste, tweede en derde keer omsmelten. Een toernooi is een run met een handicap (geen combo's, geen wiel, één winlijn, kaarten zonder effect,
   alles ×10 duurder, alleen handmatig spinnen, inkomen ×0,01, pech met zeldzame symbolen, een 4× tragere automaat of juwelen die niet werken). Je score is het aantal kaarttrekkingen in die run.
   Haal je het doel, dan krijg je eenmalig een blijvende beloning. Elke trekking boven de 5 in je beste score geeft blijvend +1% chips.
   Een cash-out of "Toernooi stoppen" beëindigt het toernooi.
7. **Smederij**: losse juwelen (💠) vind je bij jackpots en op de nul van het roulettewiel. Voor 2 💠 slijp je een edelsteen
   (robijn = winst, saffier = geluk, smaragd = kaartpunten op zijn winlijn) met een willekeurig bijeffect (inkomen, kaartpunten,
   wielbeloningen, chips of spinsnelheid) dat geldt zolang de steen in een socket zit. Drie stenen van dezelfde soort en vorm smelt je samen
   tot de volgende vorm: Ruw → Geslepen → Briljant → Koninklijk → Legendarisch. Het beste bijeffect gaat mee. De juwelenkist heeft 12 plaatsen
   (meer via de kluis).

**Speciale symbolen**: elke rol kan een 🃏 joker (1%) of een 🎟️ gratis lot (2%) worden, los van je geluk.
Een joker telt als het symbool dat de beste combo maakt. Drie of meer loten in één spin, over al je winlijnen samen, geven 5 free spins
(+3 per extra lot) met winst ×3. Met chips koop je meer jokers, meer loten en een sterkere bonusronde.

**Erelijst**: 11 mijlpalen met elk 4 of 5 treden (spins, munten, niveaus in één run, jackpots, album, roulettespins, free-spinrondes,
cash-outs, keer omsmelten, beste edelsteen en gehaalde toernooien). Elke trede geeft een kleine bonus die altijd blijft: inkomen, chips,
kaartpunten, wielbeloningen, geluk of free-spinwinst.

**Dagelijks**: elke dag een bonus in een 7-daagse reeks (roulettespins, juwelen, jetons, turbo, chipbonus en op dag 7 free spins en
een goudstaaf). Sla je een dag over, dan begin je weer bij dag 1. Elke dag is er ook een evenement, gekozen op datum (kersen ×5,
dubbele jokers of loten, snellere roulette, kaartpunten ×2, dubbele juwelen of inkomen ×1,5). In het weekend komt het Casinoweekend erbij.

Offline draait de automaat door: aantal spins × de mediaan van je laatste 10 spins, standaard tot 6 uur. Daarvoor moet de automaat aan staan.

Alle balansgetallen staan in `CONFIG`, `CHIP_SHOP`, `VAULT_SHOP`, `REWARDS`, `JETON_SHOP`, `HANDS`, `TOURNEYS`, `FORGE`, `TRAITS`, `LADDER`, `SMELT_SHOP`, `SPECIALS`, `ACHIEVEMENTS`, `DAILY` en `EVENTS` bovenaan `game.js`.
