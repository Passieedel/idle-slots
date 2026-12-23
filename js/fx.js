'use strict';
// ===========================================================================
// Art (SVG symbol sprite), sound (Web Audio) and particles
// ===========================================================================
const SPRITE = `
<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;width:0;height:0" aria-hidden="true">
<!-- Hand-inked symbols: flat print colours, slightly off-register, with a thick ink line on top -->
<symbol id="s-cherry" viewBox="0 0 64 64">
  <g transform="translate(2 2)"><circle cx="20" cy="44" r="11" fill="#d9412b"/><circle cx="44" cy="42" r="11" fill="#d9412b"/><path d="M33 9 C40 3 51 5 54 11 C47 15 39 14 33 9Z" fill="#4f9a4a"/></g>
  <g fill="none" stroke="#211c16" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
    <path d="M33 10 C29 22 24 29 20 34 M33 10 C37 21 41 26 44 31"/><path d="M33 10 C40 4 51 6 54 12 C46 15 39 14 33 10Z"/>
    <path d="M9.5 43 C9 36 15 32 21 33 C28 34 31 40 30.5 45 C30 52 24 56 19 55.5 C13 55 9.8 50 9.5 43Z"/><path d="M33.5 41 C33.5 34 40 30.5 45 31 C51.5 31.5 55 37 54.5 42.5 C54 49 48.5 53.5 43.5 53 C37 52.5 33.5 47 33.5 41Z"/>
    <path d="M15 39 l2 -2 M39 37 l2 -2" stroke="#f6eedb" stroke-width="3"/></g>
</symbol>
<symbol id="s-lemon" viewBox="0 0 64 64">
  <path transform="translate(2 2) rotate(-18 32 33)" d="M9 34 C9 21 21 13 33 13 C46 13 55 22 56 32 C57 44 46 53 32 53 C20 53 9 46 9 34Z" fill="#f0c419"/>
  <g fill="none" stroke="#211c16" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
    <path transform="rotate(-18 32 33)" d="M8 34 C7.5 20 21 12.5 34 12 C46 12 56.5 21 57 32.5 C57.5 45 45 54.5 32 54 C19 53.5 8.5 46 8 34Z"/>
    <path d="M50 16 l6 -6"/><path d="M20 26 C23 22 27 20 31 20" stroke="#fff6d8"/></g>
</symbol>
<symbol id="s-grapes" viewBox="0 0 64 64">
  <g transform="translate(2 2)" fill="#7a4fa0"><circle cx="22" cy="22" r="8"/><circle cx="38" cy="22" r="8"/><circle cx="14" cy="34" r="8"/><circle cx="30" cy="34" r="8"/><circle cx="46" cy="34" r="8"/><circle cx="22" cy="46" r="8"/><circle cx="38" cy="46" r="8"/><circle cx="30" cy="56" r="6.5"/></g>
  <path d="M35 12 C42 5 53 8 55 14 C48 18 40 17 35 12Z" fill="#4f9a4a" stroke="#211c16" stroke-width="3" stroke-linejoin="round"/>
  <g fill="none" stroke="#211c16" stroke-width="2.6"><circle cx="22" cy="22" r="8"/><circle cx="38" cy="22.5" r="8"/><circle cx="14" cy="34" r="8"/><circle cx="30" cy="34" r="8"/><circle cx="46" cy="34.5" r="8"/><circle cx="22" cy="46" r="8"/><circle cx="38" cy="46" r="8"/><circle cx="30" cy="56.5" r="6.5"/><path d="M31 5 C33 9 35 11 38 12" stroke-linecap="round"/></g>
</symbol>
<symbol id="s-bell" viewBox="0 0 64 64">
  <path transform="translate(2 2)" d="M32 10 C18 10 16 24 16 34 C16 42 12 44 8 48 L56 48 C52 44 48 42 48 34 C48 24 46 10 32 10Z" fill="#e0a412"/>
  <g fill="none" stroke="#211c16" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
    <path d="M32 10.5 C18.5 9.5 16.5 24 16 34 C15.5 42 12 44.5 8 48.5 L56 47.5 C52 44 48.5 42 48 34 C47.5 24 45.5 11 32 10.5Z"/><circle cx="32" cy="7" r="3.5"/><path d="M26 49 C26 55 38 55 38 49"/>
    <path d="M24 19 C21.5 24 21 30 22 35" stroke="#fff3c4"/></g>
</symbol>
<symbol id="s-star" viewBox="0 0 64 64">
  <path transform="translate(2 2)" d="M32 5 L40 23 L59 24 L44 37 L49 57 L32 46 L15 57 L20 37 L5 24 L24 23Z" fill="#e0a412"/>
  <path d="M32 4 L40.5 22.5 L60 24 L44.5 37 L50 58 L32 46.5 L14 58 L19.5 37.5 L4 24 L23.5 22.5Z" fill="none" stroke="#211c16" stroke-width="3" stroke-linejoin="round"/>
  <path d="M27 26 L32 15" stroke="#fff3c4" stroke-width="3" stroke-linecap="round"/>
</symbol>
<symbol id="s-diamond" viewBox="0 0 64 64">
  <path transform="translate(2 2)" d="M14 10 L50 10 L60 26 L32 58 L4 26Z" fill="#5fb3c9"/>
  <g fill="none" stroke="#211c16" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><path d="M14 10.5 L50 9.5 L60 26 L32 58 L4 26.5Z"/><path d="M5 26 L59 26 M14 11 L23 26 L32 56 M50 10 L41 26 L32 56" stroke-width="2"/></g>
  <path d="M17 14 L21 22" stroke="#f6eedb" stroke-width="3" stroke-linecap="round"/>
</symbol>
<symbol id="s-seven" viewBox="0 0 64 64">
  <path transform="translate(2 2)" d="M12 10 H54 V18 C44 28 38 40 35 56 H22 C25 40 32 28 40 20 H12Z" fill="#d9412b"/>
  <path d="M12 9.5 H54.5 V18 C44 28 38.5 40 35 56.5 H21.5 C24.5 40 31.5 28 40 20.5 H12.5Z" fill="none" stroke="#211c16" stroke-width="3" stroke-linejoin="round"/>
</symbol>
<symbol id="s-wild" viewBox="0 0 64 64">
  <rect x="7" y="15" width="54" height="38" fill="#2e7d6f" transform="rotate(-4 32 32)"/>
  <rect x="5" y="13" width="54" height="38" fill="none" stroke="#211c16" stroke-width="3" transform="rotate(-4 32 32)"/>
  <text x="32" y="40" text-anchor="middle" font-family="Rockwell, 'Roboto Slab', Georgia, serif" font-weight="900" font-size="17" fill="#f6eedb" stroke="#211c16" stroke-width="1.2" paint-order="stroke" transform="rotate(-4 32 32)">WILD</text>
</symbol>
<symbol id="s-scatter" viewBox="0 0 64 64">
  <path transform="translate(2 2)" d="M6 16 H58 V26 A6 6 0 0 0 58 38 V48 H6 V38 A6 6 0 0 0 6 26Z" fill="#e8873a"/>
  <path d="M6 16.5 H58 V26 A6 6 0 0 0 58 38 V48.5 H6.5 V38 A6 6 0 0 0 6 26Z" fill="none" stroke="#211c16" stroke-width="3" stroke-linejoin="round"/>
  <path d="M32 21 L35 28.5 L43 28.5 L36.5 33.5 L39 41 L32 36.5 L25 41 L27.5 33.5 L21 28.5 L29 28.5Z" fill="#f6eedb" stroke="#211c16" stroke-width="2" stroke-linejoin="round"/>
  <path d="M16 18 V46" stroke="#211c16" stroke-width="1.5" stroke-dasharray="3 3"/>
</symbol>
<symbol id="s-coin" viewBox="0 0 64 64">
  <circle cx="34" cy="34" r="27" fill="#e0a412"/>
  <circle cx="32" cy="32" r="27" fill="none" stroke="#211c16" stroke-width="3.5"/>
  <circle cx="32" cy="32" r="18" fill="none" stroke="#211c16" stroke-width="2" stroke-dasharray="4 3"/>
  <text x="32" y="41" text-anchor="middle" font-family="Rockwell, 'Roboto Slab', Georgia, serif" font-weight="900" font-size="24" fill="#211c16">$</text>
</symbol>
<symbol id="s-gem" viewBox="0 0 64 64">
  <path transform="translate(2 2)" d="M16 8 H48 L60 24 L32 58 L4 24Z" fill="currentColor"/>
  <g fill="none" stroke="#211c16" stroke-width="3" stroke-linejoin="round"><path d="M16 8.5 H48 L60 24 L32 58 L4 24.5Z"/><path d="M5 24 H59 M16 9 L24 24 L32 56 L40 24 L48 9" stroke-width="2"/></g>
</symbol>
<!-- Nav icons, drawn as single ink lines -->
<symbol id="i-machine" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9 H24 V28 H5Z"/><path d="M8 13 H21 V21 H8Z M12.5 13 V21 M16.5 13 V21"/><path d="M24 14 H27 V7"/><circle cx="27" cy="5.5" r="2"/><path d="M8 4 H21"/></g></symbol>
<symbol id="i-cards" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M4 9 L15 6 L19 24 L8 27Z"/><path d="M15 6.5 L26 7 L25 26 L19 25"/><path d="M10 15 l2 3 l3 -4" stroke-linecap="round"/></g></symbol>
<symbol id="i-wheel" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="16" cy="17" r="11"/><circle cx="16" cy="17" r="2.5"/><path d="M16 6 V14.5 M16 19.5 V28 M5 17 H13.5 M18.5 17 H27 M8.5 9.5 L14 15 M18 19 L23.5 24.5 M23.5 9.5 L18 15 M14 19 L8.5 24.5"/><path d="M13 3 H19 L16 7Z" fill="currentColor"/></g></symbol>
<symbol id="i-prestige" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><ellipse cx="16" cy="24" rx="10" ry="4"/><path d="M6 24 V19 M26 24 V19"/><ellipse cx="16" cy="19" rx="10" ry="4"/><ellipse cx="16" cy="11" rx="7" ry="3"/><path d="M9 11 V8 M23 11 V8"/><ellipse cx="16" cy="8" rx="7" ry="3"/></g></symbol>
<symbol id="i-shop" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><path d="M5 11 L10 17 L16 7 L22 17 L27 11 L25 25 H7Z"/><path d="M8 21 H24"/><circle cx="16" cy="5" r="1.5" fill="currentColor"/></g></symbol>
<symbol id="i-more" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 9 H26 M6 16.5 H23 M6 24 H25"/></g></symbol>
<!-- Small ink icons used in text (instead of emoji) -->
<symbol id="e-chip" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="16" cy="16" r="11"/><circle cx="16" cy="16" r="5.5"/><path d="M16 5 V9 M16 23 V27 M5 16 H9 M23 16 H27"/></g></symbol>
<symbol id="e-gold" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 24 L8 14 H24 L28 24Z"/><path d="M10 14 L12 9 H20 L22 14"/><path d="M8 19 H12"/></g></symbol>
<symbol id="e-shard" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M10 7 H22 L27 13 L16 27 L5 13Z"/><path d="M5 13 H27 M12 7 L16 13 L20 7 M16 13 V26"/></g></symbol>
<symbol id="e-ticket" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9 H28 V13 A3 3 0 0 0 28 19 V23 H4 V19 A3 3 0 0 0 4 13Z"/><path d="M20 9 V12 M20 15 V17 M20 20 V23"/></g></symbol>
<symbol id="e-trophy" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M10 5 H22 V12 A6 6 0 0 1 10 12Z"/><path d="M10 7 H5 V9 A4 4 0 0 0 10 13 M22 7 H27 V9 A4 4 0 0 1 22 13"/><path d="M16 18 V23 M11 27 H21 L20 23 H12Z"/></g></symbol>
<symbol id="e-fire" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M16 28 C9 28 6 23 7 18 C8 14 11 12 11 7 C14 9 16 12 15 16 C17 14 18 12 18 9 C23 13 26 18 25 22 C24 26 20 28 16 28Z"/><path d="M16 28 C13 28 12 25 13 22 C14 20 16 19 16 17 C18 19 20 22 19 25"/></g></symbol>
<symbol id="e-gift" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12 H27 V17 H5Z M7 17 V28 H25 V17 M16 12 V28"/><path d="M16 12 C12 4 6 7 9 11 C10 12 13 12 16 12 C19 12 22 12 23 11 C26 7 20 4 16 12Z"/></g></symbol>
<symbol id="e-letter" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8 H28 V25 H4Z"/><path d="M4 8 L16 18 L28 8"/></g></symbol>
<symbol id="e-book" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M16 8 C12 5 7 5 4 7 V26 C7 24 12 24 16 27 C20 24 25 24 28 26 V7 C25 5 20 5 16 8Z"/><path d="M16 8 V27"/></g></symbol>
<symbol id="e-gear" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="16" cy="16" r="4.5"/><path d="M14 4 H18 L19 8 L22 9.5 L25.5 7.5 L28 11 L25 13.5 V18.5 L28 21 L25.5 24.5 L22 22.5 L19 24 L18 28 H14 L13 24 L10 22.5 L6.5 24.5 L4 21 L7 18.5 V13.5 L4 11 L6.5 7.5 L10 9.5 L13 8Z"/></g></symbol>
<symbol id="e-spark" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3 L18.5 13.5 L29 16 L18.5 18.5 L16 29 L13.5 18.5 L3 16 L13.5 13.5Z"/></g></symbol>
<symbol id="e-tv" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9 H28 V25 H4Z"/><path d="M11 3 L16 9 L21 3"/><path d="M13 13 L20 17 L13 21Z" fill="currentColor"/></g></symbol>
<symbol id="e-skull" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4 C9 4 5 8 5 14 C5 18 7 20 9 21 V26 H23 V21 C25 20 27 18 27 14 C27 8 23 4 16 4Z"/><circle cx="11.5" cy="14" r="2.5" fill="currentColor"/><circle cx="20.5" cy="14" r="2.5" fill="currentColor"/><path d="M13 26 V23 M16 26 V23 M19 26 V23"/></g></symbol>
<symbol id="e-frame" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5 H28 V27 H4Z M8 9 H24 V23 H8Z"/><path d="M8 23 L14 16 L18 20 L21 17 L24 21"/></g></symbol>
<symbol id="e-scissors" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="23" r="4"/><circle cx="8" cy="9" r="4"/><path d="M11 21 L28 6 M11 11 L28 26"/></g></symbol>
<symbol id="e-lock" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 14 H26 V28 H6Z"/><path d="M10 14 V10 A6 6 0 0 1 22 10 V14"/><path d="M16 19 V23"/></g></symbol>
<symbol id="e-bolt" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M18 3 L6 18 H15 L13 29 L26 13 H17Z"/></g></symbol>
<symbol id="e-moon" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 4 A12 12 0 1 0 28 22 A10 10 0 0 1 21 4Z"/></g></symbol>
<symbol id="e-bag" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M11 9 H21 L19 5 H13Z M11 9 C5 14 4 20 6 25 C7 27 9 28 12 28 H20 C23 28 25 27 26 25 C28 20 27 14 21 9"/><path d="M16 14 V24 M13 17 C13 15 19 15 19 18 C19 21 13 20 13 22 C13 25 19 24 19 22"/></g></symbol>
<symbol id="e-auto" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M26 12 A11 11 0 0 0 6 11 M6 20 A11 11 0 0 0 26 21"/><path d="M26 5 V12 H19 M6 27 V20 H13"/></g></symbol>
<symbol id="e-box" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11 H28 V27 H4Z M4 11 L8 5 H24 L28 11"/><path d="M12 16 H20"/></g></symbol>
<symbol id="e-medal" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3 L14 13 M22 3 L18 13"/><circle cx="16" cy="20" r="7"/><path d="M16 16 V24"/></g></symbol>
<symbol id="e-cherry" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="22" r="5"/><circle cx="22" cy="23" r="5"/><path d="M10 17 C12 10 16 6 21 4 M22 18 C20 12 20 8 21 4 L26 6"/></g></symbol>
<symbol id="e-warp" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8 L15 16 L4 24Z M16 8 L27 16 L16 24Z"/><path d="M29 8 V24"/></g></symbol>
<symbol id="e-brush" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M27 4 L15 18 L18 21 L29 7Z"/><path d="M14 19 C9 18 6 21 6 25 C6 27 5 28 3 28 C9 30 16 29 17 23Z"/></g></symbol>
<symbol id="e-die" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M5 5 H27 V27 H5Z"/><circle cx="11" cy="11" r="1.6" fill="currentColor"/><circle cx="16" cy="16" r="1.6" fill="currentColor"/><circle cx="21" cy="21" r="1.6" fill="currentColor"/></g></symbol>
<symbol id="e-chart" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5 V27 H28"/><path d="M10 22 V16 M16 22 V10 M22 22 V14"/></g></symbol>
<symbol id="e-bell" viewBox="0 0 32 32"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8 22 C9 18 8 10 16 8 C24 10 23 18 24 22Z M5 22 H27"/><circle cx="16" cy="26" r="2"/><path d="M16 5 V8"/></g></symbol>
</svg>`;
// ---------------------------------------------------------------------------
// Reel symbol sets from the Crown shop (SYMBOL_SETS in config.js). Same print look:
// a flat colour layer a little off-register, with the ink line on top. Ids: s-<set>-<slot>.
// ---------------------------------------------------------------------------
// Print helpers shared by the reel sets below and the casino cards (cardart.js)
const PRINT = (() => {
  const INKC = '#211c16', PAPER = '#f6eedb';
  // one shape printed twice: colour (shifted) and ink line
  const pr = (el, fill, w = 3) => `<g transform="translate(2 2)" fill="${fill}" stroke="${fill}" stroke-width="${w}" stroke-linejoin="round">${el}</g><g fill="none" stroke="${INKC}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${el}</g>`;
  const line = (d, w = 3, c = INKC) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const hi = (d) => line(d, 3, PAPER);
  const word = (txt, x, y, size, rot, fill = PAPER) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Rockwell, 'Roboto Slab', Georgia, serif" font-weight="900" font-size="${size}" fill="${fill}" stroke="${INKC}" stroke-width="1.2" paint-order="stroke" transform="rotate(${rot} ${x} ${y})">${txt}</text>`;
  const star = (cx, cy, r, fill) => { let d = ''; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r; d += (k ? 'L' : 'M') + (cx + rr * Math.cos(a)).toFixed(1) + ' ' + (cy + rr * Math.sin(a)).toFixed(1) + ' '; } return `<path d="${d}Z" fill="${fill}" stroke="${INKC}" stroke-width="2" stroke-linejoin="round"/>`; };
  return { INKC, PAPER, pr, line, hi, word, star };
})();
const REEL_ART = (() => {
  const { INKC, PAPER, pr, line, hi, word, star } = PRINT;
  const sym = (id, body) => `<symbol id="s-${id}" viewBox="0 0 64 64">${body}</symbol>`;
  const SLOTS = ['cherry', 'lemon', 'grapes', 'bell', 'star', 'diamond', 'seven', 'wild', 'scatter'];
  const out = [];
  const set = (name, bodies) => bodies.forEach((b, i) => out.push(sym(name + '-' + SLOTS[i], b)));

  // ---- Dice Den: faces one to six, then a lucky pair
  const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
  const die = (n, cx, cy, size, rot, body, pip) => {
    const h = size / 2, g = size * 0.27, r = size * 0.095;
    const pips = PIPS[n].map(([x, y]) => `<circle cx="${cx + x * g}" cy="${cy + y * g}" r="${r}" fill="${pip}" stroke="${INKC}" stroke-width="${pip === INKC ? 0 : 1.6}"/>`).join('');
    return `<g transform="rotate(${rot} ${cx} ${cy})">${pr(`<path d="M${cx - h} ${cy - h + 3} L${cx - h + 3} ${cy - h} H${cx + h - 3} L${cx + h} ${cy - h + 3} V${cy + h - 3} L${cx + h - 3} ${cy + h} H${cx - h + 3} L${cx - h} ${cy + h - 3}Z"/>`, body)}${pips}${hi(`M${cx - h + 5} ${cy - h + 8} V${cy - h + 14}`)}</g>`;
  };
  set('dice', [
    die(1, 32, 32, 42, -6, PAPER, '#d9412b'),
    die(2, 32, 32, 42, 5, '#f0c419', INKC),
    die(3, 32, 32, 42, -4, '#6fae5f', INKC),
    die(4, 32, 32, 42, 7, '#5fb3c9', INKC),
    die(5, 32, 32, 42, -7, '#7a4fa0', PAPER),
    die(6, 32, 32, 42, 4, '#d9412b', PAPER),
    die(6, 22, 26, 30, -12, '#e0a412', INKC) + die(1, 42, 40, 30, 10, '#d9412b', PAPER),
    `<g transform="rotate(-5 32 32)">${pr('<path d="M10 12 H54 V52 H10Z"/>', '#2e7d6f')}${line('M15 17 H49 V47 H15Z', 1.5)}</g>${word('WILD', 32, 39, 16, -5)}`,
    pr('<path d="M14 20 H50 L45 56 H19Z"/>', '#e8873a') + pr('<path d="M11 14 H53 V21 H11Z"/>', '#8a5a33') + line('M17 48 H47', 2) + star(32, 36, 8, PAPER),
  ]);

  // ---- The Pier: the seaside of the Lucky Gull
  const ribs = [-50, -25, 0, 25, 50].map((a) => { const t = (a - 90) * Math.PI / 180; return `M32 52 L${(32 + 21 * Math.cos(t)).toFixed(1)} ${(30 + 21 * Math.sin(t)).toFixed(1)}`; }).join(' ');
  const fishBody = 'M7 32 C15 20 33 18 45 29 L58 19 L55 32 L58 45 L45 35 C33 46 15 44 7 32Z';
  set('pier', [
    pr('<path d="M32 53 L12 34 C9 20 19 9 32 9 C45 9 55 20 52 34Z M26 53 H38 L36 58 H28Z"/>', '#e98f7a') + line(ribs, 2),
    pr('<path d="M32 5 C35 14 37 20 44 22 C52 24 58 24 58 27 C58 30 49 33 44 38 C42 44 47 53 45 56 C42 58 36 51 32 49 C28 51 22 58 19 56 C17 53 22 44 20 38 C15 33 6 30 6 27 C6 24 12 24 20 22 C27 20 29 14 32 5Z"/>', '#e8873a') + '<g fill="' + INKC + '"><circle cx="32" cy="20" r="1.6"/><circle cx="32" cy="31" r="1.8"/><circle cx="23" cy="28" r="1.4"/><circle cx="41" cy="28" r="1.4"/><circle cx="26" cy="41" r="1.4"/><circle cx="38" cy="41" r="1.4"/></g>',
    pr(`<path d="${fishBody}"/>`, '#5fb3c9') + `<circle cx="17" cy="29" r="2.6" fill="${INKC}"/>` + line('M24 24 C27 29 27 35 24 40 M32 24 V40 M39 27 V37', 2) + hi('M14 26 C18 22 24 21 28 21'),
    pr('<path d="M18 48 L24 16 H40 L46 48Z"/>', '#d9412b') + `<path d="M21.5 30 H42.5 L44 38 H20Z" fill="${PAPER}" stroke="${INKC}" stroke-width="2" stroke-linejoin="round"/>` + pr('<path d="M28 16 V9 H36 V16 M26 9 H38"/>', '#e0a412', 2.6) + line('M6 54 C12 50 16 50 22 54 C28 58 34 58 40 54 C46 50 52 50 58 54', 3, '#2a5f8a') + line('M14 48 H50', 3),
    `<g transform="translate(2 2)">${line('M32 18 V54 M20 26 H44 M10 38 C12 50 22 54 32 54 C42 54 52 50 54 38', 8, '#2a5f8a')}<circle cx="32" cy="11" r="6" fill="none" stroke="#2a5f8a" stroke-width="8"/></g>` + line('M32 18 V54 M20 26 H44 M10 38 C12 50 22 54 32 54 C42 54 52 50 54 38 M5 42 L10 37 L14 43 M59 42 L54 37 L50 43') + `<circle cx="32" cy="11" r="6" fill="none" stroke="${INKC}" stroke-width="3"/>`,
    pr('<path d="M6 36 C10 50 22 56 32 56 C42 56 54 50 58 36Z"/>', '#8fa89a') + pr('<path d="M8 30 C12 14 24 8 32 8 C40 8 52 14 56 30 C46 26 18 26 8 30Z"/>', '#8fa89a') + `<circle cx="32" cy="38" r="9" fill="${PAPER}" stroke="${INKC}" stroke-width="3"/>` + line('M28 35 C29 33 31 32 33 32', 2.5, '#c9bfa8') + line('M16 18 L22 26 M32 10 V25 M48 18 L42 26', 2),
    `<circle cx="40" cy="22" r="14" fill="#e0a412"/>` + pr('<path d="M8 40 C14 32 26 30 36 33 L47 25 C51 22 57 24 57 28 L51 31 C50 40 42 46 30 46 C20 46 12 44 8 40Z"/>', PAPER) + pr('<path d="M20 36 C24 22 34 14 46 12 C42 24 36 32 30 38Z"/>', '#9aa3a8') + `<path d="M56 27 L63 30 L55 32Z" fill="#e0a412" stroke="${INKC}" stroke-width="2" stroke-linejoin="round"/><circle cx="51" cy="27" r="1.8" fill="${INKC}"/>` + line('M24 46 L22 54 M32 46 L33 54', 2.5) + line('M40 14 L46 12 L44 18', 3),
    `<circle cx="34" cy="34" r="21" fill="none" stroke="${PAPER}" stroke-width="11"/><circle cx="34" cy="34" r="21" fill="none" stroke="#d9412b" stroke-width="11" stroke-dasharray="16.5 16.5"/>` + `<circle cx="32" cy="32" r="26.5" fill="none" stroke="${INKC}" stroke-width="3"/><circle cx="32" cy="32" r="15.5" fill="none" stroke="${INKC}" stroke-width="3"/>` + `<g transform="rotate(-8 32 32)"><rect x="4" y="25" width="56" height="15" fill="#2e7d6f" stroke="${INKC}" stroke-width="2.5"/></g>${word('WILD', 32, 38, 14, -8)}`,
    `<g transform="translate(30 34) scale(1.12) rotate(-40) translate(-32 -31)">${pr('<path d="M24 20 C24 14 28 12 28 8 H36 C36 12 40 14 40 20 V54 H24Z"/>', '#6fae5f')}<path d="M28 4 H36 V9 H28Z" fill="#8a5a33" stroke="${INKC}" stroke-width="2.5"/><path d="M27 24 H37 V46 H27Z" fill="${PAPER}" stroke="${INKC}" stroke-width="2"/>${line('M29 30 H35 M29 35 H35 M29 40 H33', 1.5)}</g>` + star(52, 13, 8, '#e0a412'),
  ]);

  // ---- Card Room: four suits, then the court cards
  const card = (rot, color, letter, extra = '') => `<g transform="rotate(${rot} 32 32)">${pr('<path d="M15 7 H49 V57 H15Z"/>', PAPER)}<path d="M18 10 H28 V20 H18Z" fill="${color}" stroke="${INKC}" stroke-width="2"/>${extra}${word(letter, 33, 47, 28, 0, color)}</g>`;
  const crown = (x, y, c) => `<path d="M${x - 9} ${y + 6} L${x - 10} ${y - 4} L${x - 5} ${y + 1} L${x} ${y - 6} L${x + 5} ${y + 1} L${x + 10} ${y - 4} L${x + 9} ${y + 6}Z" fill="${c}" stroke="${INKC}" stroke-width="2" stroke-linejoin="round"/>`;
  set('cards', [
    pr('<circle cx="32" cy="19" r="10"/><circle cx="20" cy="35" r="10"/><circle cx="44" cy="35" r="10"/><path d="M32 30 L26 55 H38Z"/>', '#4f9a4a') + hi('M27 14 C28 12 30 11 32 11'),
    pr('<path d="M32 5 L54 32 L32 59 L10 32Z"/>', '#2a7ab0') + hi('M24 22 L30 14'),
    pr('<path d="M32 56 C20 46 7 36 7 23 C7 14 14 9 21 9 C26 9 30 12 32 17 C34 12 38 9 43 9 C50 9 57 14 57 23 C57 36 44 46 32 56Z"/>', '#d9412b') + hi('M14 20 C15 16 18 14 21 14'),
    pr('<path d="M32 6 C40 18 56 26 56 38 C56 46 50 50 44 50 C40 50 36 48 34 45 L38 57 H26 L30 45 C28 48 24 50 20 50 C14 50 8 46 8 38 C8 26 24 18 32 6Z"/>', '#3a332b') + hi('M18 34 C19 30 22 27 25 25'),
    card(-6, '#e0a412', 'J'),
    card(5, '#7a4fa0', 'Q'),
    card(-4, '#d9412b', 'K', crown(38, 16, '#e0a412')),
    `<g transform="rotate(6 32 32)">${pr('<path d="M15 7 H49 V57 H15Z"/>', '#2e7d6f')}<path d="M18 26 L22 12 L28 22 L32 10 L36 22 L42 12 L46 26Z" fill="#e0a412" stroke="${INKC}" stroke-width="2" stroke-linejoin="round"/><circle cx="22" cy="11" r="2.5" fill="#d9412b" stroke="${INKC}" stroke-width="1.5"/><circle cx="32" cy="9" r="2.5" fill="#d9412b" stroke="${INKC}" stroke-width="1.5"/><circle cx="42" cy="11" r="2.5" fill="#d9412b" stroke="${INKC}" stroke-width="1.5"/></g>${word('WILD', 33, 46, 14, 6)}`,
    ['-18', '0', '18'].map((r) => `<g transform="rotate(${r} 32 56)">${pr('<path d="M22 12 H42 V50 H22Z"/>', '#c8402a', 2.5)}${line('M25 15 L39 47 M39 15 L25 47', 1.2, PAPER)}</g>`).join('') + star(32, 30, 9, PAPER),
  ]);

  // ---- Foundry: from a nut to a gold bar
  const gear = (() => { let d = ''; const n = 8; for (let k = 0; k < n * 4; k++) { const a = (k / (n * 4)) * Math.PI * 2, r = (k % 4 < 2) ? 24 : 18; d += (k ? 'L' : 'M') + (32 + r * Math.cos(a)).toFixed(1) + ' ' + (32 + r * Math.sin(a)).toFixed(1) + ' '; } return d + 'Z'; })();
  const hex = (cx, cy, r) => { let d = ''; for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; d += (k ? 'L' : 'M') + (cx + r * Math.cos(a)).toFixed(1) + ' ' + (cy + r * Math.sin(a)).toFixed(1) + ' '; } return d + 'Z'; };
  set('foundry', [
    pr(`<path d="${hex(32, 32, 24)}"/>`, '#9aa3a8') + `<circle cx="32" cy="32" r="9" fill="${PAPER}" stroke="${INKC}" stroke-width="3"/>` + line('M32 23 C36 24 39 27 40 31', 2) + hi('M16 22 L22 13'),
    `<g transform="rotate(35 32 32)">${pr('<path d="M26 24 H38 V58 H26Z"/>', '#b9b2a3')}${pr(`<path d="${hex(32, 15, 13)}"/>`, '#6f8a99')}${line('M26 30 L38 33 M26 37 L38 40 M26 44 L38 47 M26 51 L38 54', 2)}</g>`,
    pr(`<path d="${gear}"/>`, '#c97a3a') + `<circle cx="32" cy="32" r="7" fill="${PAPER}" stroke="${INKC}" stroke-width="3"/>` + hi('M18 26 C19 22 21 19 24 17'),
    `<g transform="rotate(-40 32 32)">${pr('<path d="M28 22 H36 V56 C36 59 28 59 28 56Z M20 6 C20 16 24 22 32 22 C40 22 44 16 44 6 L38 6 V12 C38 15 26 15 26 12 V6Z"/>', '#6f8a99')}${hi('M31 28 V50')}</g>`,
    `<g transform="rotate(-25 32 32)">${pr('<path d="M29 24 H35 V58 H29Z"/>', '#8a5a33')}${pr('<path d="M12 8 H46 L52 12 V22 L46 26 H12Z"/>', '#4a4640')}${hi('M16 12 H42')}</g>`,
    pr('<path d="M6 16 H54 C54 22 50 26 44 26 V34 H48 L50 42 H40 V36 H24 V42 H14 L16 34 H20 V26 C12 26 8 22 6 16Z"/>', '#4a4640') + pr('<path d="M16 46 H48 V56 H16Z"/>', '#8a5a33') + hi('M12 19 H48'),
    pr('<path d="M10 50 L18 36 H46 L54 50Z"/>', '#e0a412') + pr('<path d="M16 34 L22 22 H42 L48 34Z"/>', '#f0c419') + word('24', 32, 46, 10, 0, INKC) + hi('M25 26 H38'),
    `<g transform="rotate(-6 32 32)">${pr('<path d="M6 14 H58 V50 H6Z"/>', '#6f8a99')}<g fill="${INKC}"><circle cx="11" cy="19" r="2"/><circle cx="53" cy="19" r="2"/><circle cx="11" cy="45" r="2"/><circle cx="53" cy="45" r="2"/></g></g>${word('WILD', 32, 39, 16, -6)}`,
    `<g transform="translate(2 2)">${line('M16 12 V34 C16 46 24 52 32 52 C40 52 48 46 48 34 V12', 12, '#c97a3a')}</g>` + line('M10 12 V34 C10 48 20 58 32 58 C44 58 54 48 54 34 V12 H42 V34 C42 42 38 46 32 46 C26 46 22 42 22 34 V12Z') + `<g fill="${PAPER}" stroke="${INKC}" stroke-width="1.5"><rect x="14" y="18" width="4" height="5"/><rect x="14" y="30" width="4" height="5"/><rect x="46" y="18" width="4" height="5"/><rect x="46" y="30" width="4" height="5"/></g>` + star(32, 24, 8, '#e0a412'),
  ]);
  return `<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;width:0;height:0" aria-hidden="true">${out.join('')}</svg>`;
})();
const SYM_IDS = ['cherry', 'lemon', 'grapes', 'bell', 'star', 'diamond', 'seven', 'wild', 'scatter'];
// The reels use the symbol set picked in the Shop (fruit is the original art, without a prefix)
const symSetNow = () => (typeof state !== 'undefined' && state && state.symSet) || 'fruit';
const symRef = (i, set = symSetNow()) => (set === 'fruit' ? '' : set + '-') + SYM_IDS[i];
const symSvg = (i, set) => `<svg class="sym" viewBox="0 0 64 64" aria-hidden="true"><use href="#s-${symRef(i, set)}"/></svg>`;
const coinSvg = () => '<svg viewBox="0 0 64 64" aria-hidden="true"><use href="#s-coin"/></svg>';
const gemSvg = (type, cls = '') => `<svg class="gem-ico ${cls}" viewBox="0 0 64 64" style="color:${GEM_TYPES[type].color}" aria-hidden="true"><use href="#s-gem"/></svg>`;
// Ink icons instead of emoji: one line-drawn set that matches the print look.
const INK = {
  '🟡': 'e-chip', '🪙': 'e-gold', '💠': 'e-shard', '💎': 'e-shard', '🎟️': 'e-ticket', '🎫': 'e-ticket', '🏆': 'e-trophy', '🏅': 'e-medal',
  '🔥': 'e-fire', '🎁': 'e-gift', '✉️': 'e-letter', '📜': 'e-letter', '📖': 'e-book', '⚙️': 'e-gear', '✨': 'e-spark', '🥂': 'e-spark',
  '📺': 'e-tv', '☠️': 'e-skull', '🖼️': 'e-frame', '✂️': 'e-scissors', '🔒': 'e-lock', '⚡': 'e-bolt', '🚀': 'e-bolt', '🌙': 'e-moon',
  '💰': 'e-bag', '💵': 'e-bag', '🤖': 'e-auto', '🔀': 'e-auto', '🌀': 'e-auto', '🗃️': 'e-box', '🫙': 'e-box', '🍒': 'e-cherry', '🔔': 'e-bell',
  '🎰': 'i-machine', '🃏': 'i-cards', '🎴': 'i-cards', '🎡': 'i-wheel', '👑': 'i-shop', '☰': 'i-more', '⏩': 'e-warp', '⏭️': 'e-warp', '🎨': 'e-brush', '🎲': 'e-die', '📊': 'e-chart',
};
const inkSvg = (id, cls = '') => `<svg class="ink ${cls}" viewBox="0 0 32 32" aria-hidden="true"><use href="#${id}"/></svg>`;
// Older Android WebViews (before Chrome 74) don't know \p{Extended_Pictographic}: there a plain range list stands in
const EMOJI_RE = (() => {
  try { return new RegExp('(?:\\p{Extended_Pictographic}|[☰])\\uFE0F?(?:\\u200D\\p{Extended_Pictographic}\\uFE0F?)*', 'gu'); }
  catch (e) {
    const one = '(?:[\\u2190-\\u21FF\\u2300-\\u23FF\\u2600-\\u27BF\\u2B00-\\u2BFF]|[\\uD83C-\\uD83E][\\uDC00-\\uDFFF])';
    return new RegExp(one + '\\uFE0F?(?:\\u200D' + one + '\\uFE0F?)*', 'g');
  }
})();
const TYPO = new Set(['★', '✓', '✦', '♥', '♦', '♣', '♠', '©', '®', '™', '↔', '↕']);
// Swap emoji for ink icons, only in text (never inside tags or attributes)
function ink(html) {
  return String(html).split(/(<[^>]*>)/).map((part) => (part[0] === '<' ? part : part.replace(EMOJI_RE, (m) => (TYPO.has(m) ? m : inkSvg(INK[m] || INK[m.replace(/️/g, '')] || 'e-spark'))))).join('');
}
const symName = (i) => { if (i === WILD) return 'Wild'; if (i === SCATTER) return 'Scatter'; const set = SYMBOL_SETS.find((x) => x.id === symSetNow()); return set ? set.names[i] : CONFIG.symbols[i].name; };

// ---------------------------------------------------------------------------
// Sound: short synthesized tones, no audio files
// ---------------------------------------------------------------------------
let audioCtx = null;
function tone(freq, dur = 0.08, type = 'sine', when = 0, gain = 1, slideTo = 0) {
  if (!settings.sound || settings.volume <= 0) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const t = audioCtx.currentTime + when;
    const o = audioCtx.createOscillator(), v = audioCtx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    v.gain.setValueAtTime(0.0001, t);
    v.gain.exponentialRampToValueAtTime(0.12 * settings.volume * gain, t + 0.008);
    v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(v).connect(audioCtx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  } catch (e) { /* no audio */ }
}
const SOUNDS = {
  lever: () => { tone(220, 0.09, 'square', 0, 0.35, 90); tone(140, 0.12, 'triangle', 0.06, 0.5); },
  stop: (i = 0) => tone(520 + i * 40, 0.035, 'square', 0, 0.18),
  win: (m) => { const n = m >= 30 ? 4 : m >= 8 ? 3 : 2; for (let i = 0; i < n; i++) tone(659 * Math.pow(1.26, i), 0.14, 'triangle', i * 0.07, 0.8); },
  big: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.2, 'triangle', i * 0.085)),
  jackpot: () => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.25, 'triangle', i * 0.09)); [1047, 1319, 1568].forEach((f) => tone(f, 0.8, 'sine', 0.6, 0.6)); },
  coin: () => tone(1800 + Math.random() * 400, 0.05, 'sine', 0, 0.25),
  card: () => { tone(900, 0.04, 'triangle', 0, 0.5); tone(1300, 0.05, 'triangle', 0.035, 0.5); },
  cash: () => [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'sine', i * 0.07)),
  buy: () => tone(740, 0.05, 'sine', 0, 0.35, 980),
  gild: () => { tone(1047, 0.12, 'triangle', 0, 0.6); tone(1568, 0.2, 'sine', 0.06, 0.5); },
  tick: () => tone(1200, 0.02, 'square', 0, 0.15),
  free: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.15, 'square', i * 0.06, 0.35)),
  error: () => tone(180, 0.12, 'sawtooth', 0, 0.3),
};
function sfx(name, ...a) { if (SOUNDS[name]) SOUNDS[name](...a); }

// ---------------------------------------------------------------------------
// Particles
// ---------------------------------------------------------------------------
const reducedMotion = () => settings.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
function flyCoins(fromEl, toEl, n) {
  if (reducedMotion() || !fromEl || !toEl) return;
  const from = fromEl.getBoundingClientRect(), to = toEl.getBoundingClientRect();
  if (!from.width || !to.width) return;
  for (let i = 0; i < n; i++) {
    const c = document.createElement('div');
    c.className = 'coin-fly';
    c.innerHTML = coinSvg();
    const x0 = from.left + from.width * (0.1 + 0.8 * Math.random()), y0 = from.top + from.height * (0.3 + 0.4 * Math.random());
    c.style.left = x0 + 'px'; c.style.top = y0 + 'px';
    document.body.appendChild(c);
    const tx = to.left + to.width / 2 - x0, ty = to.top + to.height / 2 - y0;
    const anim = c.animate([
      { transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 },
      { transform: `translate(calc(-50% + ${(Math.random() - 0.5) * 140}px), calc(-50% + ${-40 - Math.random() * 60}px)) scale(1.1)`, opacity: 1, offset: 0.3 },
      { transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(.5)`, opacity: 0.9 },
    ], { duration: 750 + i * 45 + Math.random() * 150, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' });
    anim.onfinish = () => { c.remove(); if (i % 2 === 0) sfx('coin'); pulse(toEl); };
  }
}
function pulse(el) { if (!el) return; el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse'); }

// Confetti on a full-screen canvas, used for big wins
let confettiParts = [], confettiRaf = 0;
function confetti(n = 120) {
  if (reducedMotion()) return;
  const cv = document.getElementById('fx-canvas');
  const ctx = cv.getContext('2d');
  const dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  const colors = ['#ffd34d', '#ff4d6d', '#4dd2ff', '#7dff8a', '#c08bff', '#ffffff'];
  for (let i = 0; i < n; i++) {
    confettiParts.push({ x: innerWidth / 2 + (Math.random() - 0.5) * 200, y: innerHeight * 0.4, vx: (Math.random() - 0.5) * 14, vy: -6 - Math.random() * 10,
      r: 4 + Math.random() * 5, c: colors[rand(colors.length)], a: Math.random() * 6, va: (Math.random() - 0.5) * 0.4, life: 1 });
  }
  if (confettiRaf) return;
  const step = () => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    confettiParts = confettiParts.filter((p) => p.life > 0 && p.y < innerHeight + 20);
    for (const p of confettiParts) {
      p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va; p.life -= 0.006;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.globalAlpha = Math.min(1, p.life * 2);
      ctx.fillStyle = p.c; ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
      ctx.restore();
    }
    if (confettiParts.length) confettiRaf = requestAnimationFrame(step);
    else { confettiRaf = 0; ctx.clearRect(0, 0, innerWidth, innerHeight); }
  };
  confettiRaf = requestAnimationFrame(step);
}

// ---------------------------------------------------------------------------
// Background music: original, generated live with Web Audio (no audio files).
// A soft pad, a walking bass, a light hi-hat and a music-box melody that is
// written fresh every few bars from the track's scale.
// ---------------------------------------------------------------------------
const MUSIC_TRACKS = {
  lounge: { name: 'Back Room Lounge', bpm: 84, lead: 'triangle', density: 0.42, swing: 0.12,
    chords: [[57, 60, 64, 67], [62, 65, 69, 72], [55, 59, 62, 65], [60, 64, 67, 71]], scale: [69, 72, 74, 76, 79, 81, 84] },
  night: { name: 'Night Shift', bpm: 68, lead: 'sine', density: 0.3, swing: 0.08,
    chords: [[50, 57, 60, 64], [55, 58, 62, 65], [53, 57, 60, 64], [52, 55, 59, 62]], scale: [62, 65, 67, 69, 72, 74, 77] },
  arcade: { name: 'Penny Arcade', bpm: 112, lead: 'square', density: 0.5, swing: 0,
    chords: [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]], scale: [72, 74, 76, 79, 81, 84, 86] },
};
const music = { timer: null, out: null, next: 0, step: 0, motif: [], noise: null };
const midiHz = (n) => 440 * Math.pow(2, (n - 69) / 12);
const musicTrack = () => MUSIC_TRACKS[settings.musicTrack] || MUSIC_TRACKS.lounge;
function musicVoice(freq, t, dur, type, gain, cutoff) {
  const o = audioCtx.createOscillator(), v = audioCtx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  v.gain.setValueAtTime(0.0001, t);
  v.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.08, dur / 4));
  v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node = o;
  if (cutoff) { const f = audioCtx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; o.connect(f); node = f; }
  node.connect(v).connect(music.out);
  o.start(t); o.stop(t + dur + 0.05);
}
function musicHat(t, gain) {
  if (!music.noise) {
    music.noise = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.05, audioCtx.sampleRate);
    const d = music.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  }
  const s = audioCtx.createBufferSource(), f = audioCtx.createBiquadFilter(), v = audioCtx.createGain();
  s.buffer = music.noise; f.type = 'highpass'; f.frequency.value = 7000; v.gain.value = gain;
  s.connect(f).connect(v).connect(music.out); s.start(t);
}
function writeMotif(tr) {
  // 4 bars of eighth notes; a random walk over the scale that leans on chord tones
  const m = []; let k = 2 + Math.floor(Math.random() * 3);
  for (let i = 0; i < 32; i++) {
    if (Math.random() > tr.density || (i % 8 === 7 && Math.random() < 0.6)) { m.push(null); continue; }
    k = Math.max(0, Math.min(tr.scale.length - 1, k + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)]));
    m.push(tr.scale[k]);
  }
  return m;
}
function musicStep(i, t) {
  const tr = musicTrack(), e = 30 / tr.bpm, bar = Math.floor(i / 8), pos = i % 8;
  const chord = tr.chords[bar % tr.chords.length];
  if (pos === 0 && bar % 8 === 0) { music.motif = writeMotif(tr); music.motifB = writeMotif(tr); }
  if (pos === 0) chord.forEach((n) => musicVoice(midiHz(n), t, e * 8.2, 'triangle', 0.035, 900));
  if (pos === 0 || pos === 4) musicVoice(midiHz(chord[0] - 12 + (pos === 4 ? 7 : 0)), t, e * 3, 'sine', 0.16, 600);
  if (pos === 6 && Math.random() < 0.5) musicVoice(midiHz(chord[0] - 12 + 5), t, e * 1.5, 'sine', 0.1, 600);
  if (pos % 2 === 1) musicHat(t + e * tr.swing, 0.035);
  const motif = Math.floor(bar / 4) % 2 ? music.motifB : music.motif;
  const n = motif && motif[(bar % 4) * 8 + pos];
  if (n) musicVoice(midiHz(n), t + (pos % 2 ? e * tr.swing : 0), e * 1.8, tr.lead, tr.lead === 'square' ? 0.025 : 0.06, tr.lead === 'square' ? 2400 : 0);
}
function musicTick() {
  if (!audioCtx || !music.out) return;
  const e = 30 / musicTrack().bpm;
  if (music.next < audioCtx.currentTime) music.next = audioCtx.currentTime + 0.05;
  while (music.next < audioCtx.currentTime + 0.35) { musicStep(music.step, music.next); music.next += e; music.step++; }
}
function musicStart() {
  if (!settings.music || music.timer) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    music.out = audioCtx.createGain();
    music.out.gain.value = 0.0001;
    music.out.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.6 * (settings.musicVolume == null ? 0.35 : settings.musicVolume)), audioCtx.currentTime + 1.5);
    music.out.connect(audioCtx.destination);
    music.next = 0; music.step = 0;
    music.timer = setInterval(musicTick, 100);
    musicTick();
  } catch (e) { music.timer = null; }
}
function musicStop() {
  if (!music.timer) return;
  clearInterval(music.timer); music.timer = null;
  const out = music.out; music.out = null;
  try { out.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.25); setTimeout(() => out.disconnect(), 1500); } catch (e) { /* ignore */ }
}
function musicVolume() { if (music.out && audioCtx) music.out.gain.setTargetAtTime(Math.max(0.0001, 0.6 * settings.musicVolume), audioCtx.currentTime, 0.1); }
