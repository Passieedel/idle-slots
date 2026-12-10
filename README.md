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
3. **Roulette**: een Europees roulettewiel. Je krijgt elke 90 seconden een spin en kiest je inzet (rood/zwart, dozijn, één getal).
   De nul geeft altijd een juweel.
4. **Cash-out**: vanaf 250 niveaus wissel je je run in voor **chips**. Chips koop je upgrades mee in de chip-winkel.
5. **VIP-lounge**: vanaf 5000 verdiende chips ruil je chips en chip-winkel in voor **goudstaven** voor de kluis.
6. **Juwelen**: zeldzaam (jackpots, roulette). Zet per winlijn een robijn (winst), saffier (geluk) of smaragd (kaartpunten).

Offline draait de automaat door: aantal spins × de mediaan van je laatste 10 spins, standaard tot 4 uur.

Alle balansgetallen staan in `CONFIG`, `CHIP_SHOP`, `VAULT_SHOP` en `HANDS` bovenaan `game.js`.
