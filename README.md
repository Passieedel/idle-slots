# Idle Slots

Een idle game in de stijl van "dobbelsteen-idle" games, maar dan met een fruitautomaat.
Je begint met één vakje. Per winlijn (rij) kun je tot 5 vakjes kopen, en je kunt tot 5 winlijnen ontgrendelen.
De automaat draait vanzelf; elke rij betaalt apart uit.

## Spelen

Open `index.html` in je browser. Geen build-stap nodig. Voortgang wordt automatisch opgeslagen in `localStorage`.

## Regels

- **Rij-winst** = som van de symboolwaarden × combo-bonus × niveau-multiplier van die rij.
- **Combo-bonus**: hoe vaak het meest voorkomende symbool in de rij staat (positie maakt niet uit).
- **Snelheid**: korter interval tussen spins. **Geluk**: zeldzame symbolen vallen vaker.
- **Offline**: 50% van je gemiddelde inkomen, maximaal 8 uur.

Alle getallen (symbolen, kosten, multipliers) staan in `CONFIG` bovenaan `game.js`.
