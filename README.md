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
3. **Roulettewiel**: elke 60 seconden (en bij elke jackpot) krijg je een spin die altijd uitbetaalt. De 36 vakken zijn verdeeld over
   munten, kaartpunten, jetons, turbo (tijdelijk hoger inkomen) en chipbonus (meer chips bij je volgende cash-out); de nul geeft een juweel.
   Met **jetons** maak je vakken groter of sterker, koop je multispin, een grotere bak en een croupier die automatisch draait.
   Na 15 jeton-upgrades kun je naar een **nieuwe tafel**: upgrades resetten, alle wielbeloningen ×4.
4. **Cash-out**: vanaf 250 niveaus wissel je je run in voor **chips**. Chips koop je upgrades mee in de chip-winkel.
5. **VIP-lounge**: vanaf 5000 verdiende chips ruil je chips en chip-winkel in voor **goudstaven** voor de kluis.
6. **Toernooien**: na je eerste cash-out opent het eerste toernooi, daarna één voor één bij 2, 3, 5, 8 12 en 20 cash-outs
   en bij je eerste, tweede en derde VIP-bezoek. Een toernooi is een run met een handicap (geen combo's, geen wiel, één winlijn, geen kaarten,
   alles ×10 duurder, alleen handmatig spinnen, inkomen ×0,01, pech met zeldzame symbolen, een 4× tragere automaat of juwelen die niet werken). Je score is het hoogste totaal aan niveaus.
   Haal je het doel, dan krijg je eenmalig een blijvende beloning. Elk niveau boven de 100 in je beste score geeft blijvend +0,1% chips.
   Een cash-out of "Toernooi stoppen" beëindigt het toernooi.
7. **Smederij**: juwelen (💠) vind je bij jackpots, op de nul van het roulettewiel en bij elk VIP-bezoek. Voor 2 💠 slijp je een edelsteen
   (robijn = winst, saffier = geluk, smaragd = kaartpunten op zijn winlijn) met een willekeurig bijeffect (inkomen, kaartpunten,
   wielbeloningen, chips of spinsnelheid) dat geldt zolang de steen in een socket zit. Drie stenen van dezelfde soort en vorm smelt je samen
   tot de volgende vorm: Ruw → Geslepen → Briljant → Koninklijk → Legendarisch. Het beste bijeffect gaat mee. De juwelenkist heeft 12 plaatsen
   (meer via de kluis).

**Speciale symbolen**: elke rol kan een 🃏 joker (1%) of een 🎟️ gratis lot (2%) worden, los van je geluk.
Een joker telt als het symbool dat de beste combo maakt. Drie of meer loten in één spin, over al je winlijnen samen, geven 5 free spins
(+3 per extra lot) met winst ×3. Met chips koop je meer jokers, meer loten en een sterkere bonusronde.

**Erelijst**: 11 mijlpalen met elk 4 of 5 treden (spins, munten, niveaus in één run, jackpots, album, roulettespins, free-spinrondes,
cash-outs, VIP-bezoeken, beste edelsteen en gehaalde toernooien). Elke trede geeft een kleine bonus die altijd blijft: inkomen, chips,
kaartpunten, wielbeloningen, geluk of free-spinwinst.

**Dagelijks**: elke dag een bonus in een 7-daagse reeks (roulettespins, juwelen, jetons, turbo, chipbonus en op dag 7 free spins en
een goudstaaf). Sla je een dag over, dan begin je weer bij dag 1. Elke dag is er ook een evenement, gekozen op datum (kersen ×5,
dubbele jokers of loten, snellere roulette, kaartpunten ×2, dubbele juwelen of inkomen ×1,5). In het weekend komt het Casinoweekend erbij.

Offline draait de automaat door: aantal spins × de mediaan van je laatste 10 spins, standaard tot 4 uur.

Alle balansgetallen staan in `CONFIG`, `CHIP_SHOP`, `VAULT_SHOP`, `REWARDS`, `JETON_SHOP`, `HANDS`, `TOURNEYS`, `FORGE`, `TRAITS`, `ACHIEVEMENTS`, `DAILY` en `EVENTS` bovenaan `game.js`.
