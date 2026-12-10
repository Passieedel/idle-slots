# Idle Slots Casino

Een idle casinospel met een fruitautomaat als kern. Open `index.html` in je browser; geen build-stap nodig.
Voortgang wordt opgeslagen in `localStorage` (sleutel `idle-slots-save-v2`).

## Lagen

1. **Slots**: tot 5 winlijnen met elk tot 5 rollen. Elke lijn betaalt apart uit op basis van een combo:
   paar ×2, twee paar ×4, drie gelijk ×6, kleine straat ×8, grote straat ×20, full house ×30, carré ×77,
   jackpot ×777 en mega jackpot (vijf keer 7️⃣) ×7777. Niveaus kosten 15% meer per stuk; elke 50 niveaus verdubbelt een lijn.
2. **Kaarten**: combo's vullen de kaartmeter. Een volle meter trekt een kaart uit een deck van 52.
   Elke kleur geeft een eigen bonus, en de beste pokerhand van al je getrokken kaarten vermenigvuldigt je inkomen
   (tot ×50 voor een royal flush). Elke kaart die je ooit trok, staat in je album en geeft blijvend inkomen.
3. **Roulettewiel**: elke 60 seconden (en bij elke jackpot) krijg je een spin die altijd uitbetaalt. De 36 vakken zijn verdeeld over
   munten, kaartpunten, jetons, turbo (tijdelijk hoger inkomen) en chipbonus (meer chips bij je volgende cash-out); de nul geeft een juweel.
   Met **jetons** maak je vakken groter of sterker, koop je multispin, een grotere bak en een croupier die automatisch draait.
   Na 15 jeton-upgrades kun je naar een **nieuwe tafel**: upgrades resetten, alle wielbeloningen ×4.
4. **Cash-out**: vanaf 250 niveaus wissel je je run in voor **chips**. Chips koop je upgrades mee in de chip-winkel.
5. **VIP-lounge**: vanaf 5000 verdiende chips ruil je chips en chip-winkel in voor **goudstaven** voor de kluis.
6. **Juwelen**: zeldzaam (jackpots, roulette). Zet per winlijn een robijn (winst), saffier (geluk) of smaragd (kaartpunten).

Offline draait de automaat door: aantal spins × de mediaan van je laatste 10 spins, standaard tot 4 uur.

Alle balansgetallen staan in `CONFIG`, `CHIP_SHOP`, `VAULT_SHOP`, `REWARDS`, `JETON_SHOP` en `HANDS` bovenaan `game.js`.
