'use strict';
// ===========================================================================
// Art (SVG symbol sprite), sound (Web Audio) and particles
// ===========================================================================
const SPRITE = `
<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;width:0;height:0" aria-hidden="true">
<defs>
  <radialGradient id="g-red" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ff8a8a"/><stop offset=".45" stop-color="#e3122d"/><stop offset="1" stop-color="#7a0010"/></radialGradient>
  <radialGradient id="g-yellow" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#fffbd1"/><stop offset=".45" stop-color="#ffd83a"/><stop offset="1" stop-color="#c98a00"/></radialGradient>
  <radialGradient id="g-purple" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#e2b8ff"/><stop offset=".5" stop-color="#8a2be2"/><stop offset="1" stop-color="#3b0a6b"/></radialGradient>
  <linearGradient id="g-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".4" stop-color="#ffc83d"/><stop offset="1" stop-color="#b06d00"/></linearGradient>
  <linearGradient id="g-leaf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8be28b"/><stop offset="1" stop-color="#1f7a33"/></linearGradient>
  <linearGradient id="g-ice" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8fdff"/><stop offset=".5" stop-color="#5fe0ff"/><stop offset="1" stop-color="#1673c9"/></linearGradient>
  <linearGradient id="g-seven" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6b6b"/><stop offset=".5" stop-color="#e3122d"/><stop offset="1" stop-color="#8a0015"/></linearGradient>
  <linearGradient id="g-wild" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff4fd8"/><stop offset=".5" stop-color="#7b5cff"/><stop offset="1" stop-color="#16c6ff"/></linearGradient>
  <linearGradient id="g-ticket" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset="1" stop-color="#ff8f1f"/></linearGradient>
  <radialGradient id="g-coin" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff6c4"/><stop offset=".5" stop-color="#ffc93c"/><stop offset="1" stop-color="#b37400"/></radialGradient>
</defs>
<symbol id="s-cherry" viewBox="0 0 64 64">
  <path d="M33 10 C30 22 24 30 20 38 M33 10 C36 22 42 28 45 36" stroke="#2f7a2f" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M33 10 C40 4 52 6 54 12 C46 15 38 14 33 10Z" fill="url(#g-leaf)"/>
  <circle cx="20" cy="44" r="12" fill="url(#g-red)"/><circle cx="45" cy="42" r="12" fill="url(#g-red)"/>
  <ellipse cx="16" cy="39" rx="3.5" ry="2.5" fill="#fff" opacity=".7"/><ellipse cx="41" cy="37" rx="3.5" ry="2.5" fill="#fff" opacity=".7"/>
</symbol>
<symbol id="s-lemon" viewBox="0 0 64 64">
  <path d="M8 34 C8 20 22 12 34 12 C46 12 56 22 57 32 C58 44 46 54 32 54 C20 54 8 46 8 34Z" fill="url(#g-yellow)" transform="rotate(-18 32 33)"/>
  <path d="M50 16 l6 -5" stroke="#3b8a2f" stroke-width="3" stroke-linecap="round"/>
  <ellipse cx="24" cy="24" rx="7" ry="3" fill="#fff" opacity=".6" transform="rotate(-30 24 24)"/>
</symbol>
<symbol id="s-grapes" viewBox="0 0 64 64">
  <path d="M32 6 C34 10 36 12 40 12" stroke="#4a3a12" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M34 12 C42 4 54 8 56 14 C48 18 40 17 34 12Z" fill="url(#g-leaf)"/>
  <g fill="url(#g-purple)"><circle cx="22" cy="22" r="8"/><circle cx="38" cy="22" r="8"/><circle cx="14" cy="34" r="8"/><circle cx="30" cy="34" r="8"/><circle cx="46" cy="34" r="8"/><circle cx="22" cy="46" r="8"/><circle cx="38" cy="46" r="8"/><circle cx="30" cy="57" r="7"/></g>
  <g fill="#fff" opacity=".45"><circle cx="19" cy="19" r="2"/><circle cx="35" cy="19" r="2"/><circle cx="27" cy="31" r="2"/><circle cx="43" cy="31" r="2"/><circle cx="19" cy="43" r="2"/></g>
</symbol>
<symbol id="s-bell" viewBox="0 0 64 64">
  <circle cx="32" cy="8" r="4" fill="url(#g-gold)"/>
  <path d="M32 10 C18 10 16 24 16 34 C16 42 12 44 8 48 L56 48 C52 44 48 42 48 34 C48 24 46 10 32 10Z" fill="url(#g-gold)" stroke="#8a5300" stroke-width="1.5"/>
  <circle cx="32" cy="53" r="6" fill="url(#g-gold)" stroke="#8a5300" stroke-width="1.5"/>
  <path d="M24 18 C21 24 21 30 22 36" stroke="#fff" stroke-width="3" opacity=".6" fill="none" stroke-linecap="round"/>
</symbol>
<symbol id="s-star" viewBox="0 0 64 64">
  <path d="M32 4 L40 23 L60 24 L44 37 L50 58 L32 46 L14 58 L20 37 L4 24 L24 23Z" fill="url(#g-gold)" stroke="#a35f00" stroke-width="2" stroke-linejoin="round"/>
  <path d="M32 12 L37 25 L32 40 L27 25Z" fill="#fff" opacity=".35"/>
</symbol>
<symbol id="s-diamond" viewBox="0 0 64 64">
  <path d="M14 10 L50 10 L60 26 L32 58 L4 26Z" fill="url(#g-ice)" stroke="#0e4f8a" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M4 26 L60 26 M14 10 L24 26 L32 58 L40 26 L50 10 M24 26 L32 10 L40 26" stroke="#ffffff" stroke-opacity=".55" stroke-width="1.5" fill="none"/>
  <path d="M16 12 L22 24 L8 25Z" fill="#fff" opacity=".5"/>
</symbol>
<symbol id="s-seven" viewBox="0 0 64 64">
  <text x="32" y="54" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="900" font-size="58" fill="url(#g-seven)" stroke="#ffd24a" stroke-width="3" paint-order="stroke">7</text>
</symbol>
<symbol id="s-wild" viewBox="0 0 64 64">
  <rect x="4" y="12" width="56" height="40" rx="10" fill="url(#g-wild)" stroke="#fff" stroke-width="2.5"/>
  <text x="32" y="40" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="17" fill="#fff" stroke="#3a0f6b" stroke-width="1" paint-order="stroke">WILD</text>
</symbol>
<symbol id="s-scatter" viewBox="0 0 64 64">
  <path d="M6 16 H58 V26 A6 6 0 0 0 58 38 V48 H6 V38 A6 6 0 0 0 6 26Z" fill="url(#g-ticket)" stroke="#9a4a00" stroke-width="2"/>
  <path d="M32 20 L35 28 L43 28 L37 33 L39 41 L32 36 L25 41 L27 33 L21 28 L29 28Z" fill="#fff" stroke="#c25e00" stroke-width="1"/>
</symbol>
<symbol id="s-coin" viewBox="0 0 64 64">
  <circle cx="32" cy="32" r="28" fill="url(#g-coin)" stroke="#9a6200" stroke-width="3"/>
  <circle cx="32" cy="32" r="19" fill="none" stroke="#9a6200" stroke-width="2" opacity=".6"/>
  <text x="32" y="41" text-anchor="middle" font-family="Georgia, serif" font-weight="900" font-size="24" fill="#9a6200">$</text>
</symbol>
<symbol id="s-gem" viewBox="0 0 64 64">
  <path d="M16 8 H48 L60 24 L32 58 L4 24Z" fill="currentColor" stroke="#000" stroke-opacity=".35" stroke-width="2" stroke-linejoin="round"/>
  <path d="M4 24 H60 M16 8 L24 24 L32 58 L40 24 L48 8" stroke="#fff" stroke-opacity=".5" stroke-width="1.5" fill="none"/>
  <path d="M18 10 L23 22 L8 23Z" fill="#fff" opacity=".55"/>
</symbol>
</svg>`;
const SYM_IDS = ['cherry', 'lemon', 'grapes', 'bell', 'star', 'diamond', 'seven', 'wild', 'scatter'];
const symSvg = (i) => `<svg class="sym" viewBox="0 0 64 64" aria-hidden="true"><use href="#s-${SYM_IDS[i]}"/></svg>`;
const coinSvg = () => '<svg viewBox="0 0 64 64" aria-hidden="true"><use href="#s-coin"/></svg>';
const gemSvg = (type, cls = '') => `<svg class="gem-ico ${cls}" viewBox="0 0 64 64" style="color:${GEM_TYPES[type].color}" aria-hidden="true"><use href="#s-gem"/></svg>`;
const symName = (i) => (i === WILD ? 'Wild' : i === SCATTER ? 'Scatter' : CONFIG.symbols[i].name);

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
