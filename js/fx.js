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
    music.out.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.6 * (settings.musicVolume ?? 0.35)), audioCtx.currentTime + 1.5);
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
