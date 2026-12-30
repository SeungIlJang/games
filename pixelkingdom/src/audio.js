/*
 * audio.js — WebAudio 로 그때그때 합성하는 효과음(음원 파일 없음).
 *   브라우저 정책상 첫 입력 뒤에야 소리가 난다.
 */
(function () {
  const PK = (window.PK = window.PK || {});
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, master = null, muted = false;
  const last = {};

  function ensure() {
    if (!AC) return false;
    if (!ctx) { ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.3; master.connect(ctx.destination); }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }
  function kick() { ensure(); window.removeEventListener('pointerdown', kick); window.removeEventListener('keydown', kick); }
  window.addEventListener('pointerdown', kick);
  window.addEventListener('keydown', kick);

  const can = (name, ms) => { const t = performance.now(); if (last[name] && t - last[name] < ms) return false; last[name] = t; return true; };
  const rnd = (a, b) => a + Math.random() * (b - a);

  function tone(freq, dur, type, peak, slideTo, delay) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak || 0.25, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.03);
  }
  function noise(dur, peak, freq, type, delay) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + (delay || 0), len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const n = ctx.createBufferSource(); n.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq || 1000;
    const g = ctx.createGain(); g.gain.setValueAtTime(peak || 0.25, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    n.connect(f); f.connect(g); g.connect(master); n.start(t0); n.stop(t0 + dur);
  }
  const arp = (fs, step, dur, type, peak) => fs.forEach((f, i) => tone(f, dur, type, peak, null, i * step));

  const SFX = {
    arrow() { if (can('arrow', 45)) tone(rnd(560, 680), 0.07, 'square', 0.07, 300); },
    bolt() { if (can('bolt', 60)) tone(rnd(820, 960), 0.12, 'triangle', 0.1, 1400); },
    shell() { if (can('shell', 80)) { tone(rnd(130, 160), 0.14, 'sine', 0.18, 70); noise(0.09, 0.07, 500); } },
    sniper() { if (can('sniper', 80)) { noise(0.07, 0.2, 2400, 'highpass'); tone(220, 0.12, 'sawtooth', 0.12, 80); } },
    tesla() { if (can('tesla', 90)) { noise(0.16, 0.14, 3000, 'highpass'); tone(rnd(900, 1300), 0.14, 'sawtooth', 0.07, 300); } },
    pop() { if (can('pop', 40)) tone(rnd(260, 340), 0.045, 'square', 0.045, 170); },
    melee() { if (can('melee', 70)) noise(0.05, 0.08, 1800, 'bandpass'); },
    boom() { if (can('boom', 70)) { noise(0.22, 0.2, 600); tone(95, 0.2, 'sine', 0.15, 50); } },
    death() { if (can('death', 45)) { tone(rnd(360, 440), 0.16, 'sawtooth', 0.08, 110); noise(0.09, 0.05, 1200); } },
    bossDeath() { noise(0.9, 0.35, 500); arp([220, 174, 130, 98, 65], 0.12, 0.5, 'sawtooth', 0.2); },
    leak() { tone(180, 0.3, 'sawtooth', 0.18, 70); },
    build() { arp([523, 659], 0.07, 0.14, 'triangle', 0.16); },
    upgrade() { arp([523, 659, 784], 0.06, 0.15, 'triangle', 0.16); },
    spec() { arp([523, 659, 784, 1046], 0.06, 0.22, 'triangle', 0.18); },
    sell() { tone(900, 0.08, 'square', 0.12, 1250); tone(1250, 0.08, 'square', 0.1, null, 0.07); },
    meteorCast() { tone(1200, 0.5, 'sawtooth', 0.08, 200); },
    meteor() { noise(0.4, 0.35, 700); tone(110, 0.32, 'sine', 0.26, 45); },
    reinf() { arp([392, 523, 659], 0.07, 0.16, 'square', 0.1); },
    heal() { if (can('heal', 300)) arp([523, 659, 784], 0.06, 0.2, 'sine', 0.07); },
    summon() { if (can('summon', 300)) { noise(0.14, 0.12, 800); tone(240, 0.2, 'sawtooth', 0.1, 120); } },
    silence() { tone(400, 0.5, 'sawtooth', 0.14, 90); noise(0.3, 0.1, 400); },
    smash() { noise(0.28, 0.28, 800); tone(120, 0.26, 'sine', 0.22, 52); },
    guard() { arp([392, 494, 587, 784], 0.06, 0.3, 'sine', 0.12); },
    volley() { noise(0.35, 0.16, 3000, 'highpass'); tone(700, 0.25, 'square', 0.06, 300); },
    focus() { arp([659, 880, 1175], 0.05, 0.18, 'square', 0.09); },
    fireball() { noise(0.4, 0.3, 900); tone(160, 0.3, 'sawtooth', 0.16, 60); },
    flood() { noise(0.7, 0.26, 500); noise(0.5, 0.1, 2600, 'highpass', 0.08); tone(90, 0.5, 'sine', 0.14, 50); },
    cleave() { noise(0.16, 0.22, 2600, 'highpass'); tone(520, 0.16, 'sawtooth', 0.1, 160); },
    resolve() { arp([330, 440, 587], 0.06, 0.22, 'sawtooth', 0.1); },
    blades() { for (let i = 0; i < 5; i++) noise(0.06, 0.14, 3400, 'highpass', i * 0.045); tone(900, 0.22, 'square', 0.05, 400); },
    roar() { tone(140, 0.55, 'sawtooth', 0.2, 70); noise(0.45, 0.16, 400); },
    charge() { for (let i = 0; i < 4; i++) noise(0.05, 0.16, 500, 'lowpass', i * 0.06); tone(180, 0.3, 'sawtooth', 0.13, 420); },
    crown() { arp([523, 784, 1046, 1568], 0.07, 0.34, 'triangle', 0.13); },
    lion() { tone(110, 0.6, 'sawtooth', 0.2, 60); tone(165, 0.5, 'square', 0.07, 80); noise(0.5, 0.14, 350); },
    shot() { noise(0.05, 0.22, 3600, 'highpass'); tone(1500, 0.22, 'square', 0.08, 500); tone(110, 0.18, 'sine', 0.14, 60, 0.05); },
    coin() { for (let i = 0; i < 4; i++) tone(1175 + i * 130, 0.1, 'square', 0.08, 1700, i * 0.06); },
    land() { tone(98, 0.4, 'sine', 0.24, 60); noise(0.3, 0.2, 500); arp([392, 587], 0.1, 0.24, 'triangle', 0.1); },
    dragon() { noise(0.9, 0.24, 700); tone(130, 0.8, 'sawtooth', 0.14, 330); tone(196, 0.7, 'sine', 0.12, 392, 0.1); },
    wind() { noise(1.1, 0.24, 1500, 'bandpass'); noise(0.8, 0.12, 700, 'bandpass', 0.2); },
    throw() { tone(150, 0.22, 'sine', 0.2, 620); noise(0.28, 0.26, 600, 'lowpass', 0.24); },
    strike() { if (can('strike', 70)) { noise(0.12, 0.2, 1500); tone(150, 0.12, 'sine', 0.14, 70); } },
    slash() { if (can('slash', 60)) noise(0.09, 0.18, 3200, 'highpass'); },
    rain() { if (can('rain', 200)) noise(0.16, 0.07, 3400, 'highpass'); },
    time() { arp([1568, 1318, 1046, 784], 0.09, 0.3, 'sine', 0.12); tone(196, 0.6, 'triangle', 0.1); },
    levelup() { arp([523, 659, 784, 1046, 1318], 0.07, 0.3, 'triangle', 0.15); },
    wave() { tone(330, 0.32, 'sawtooth', 0.13); tone(440, 0.32, 'sawtooth', 0.1, null, 0.05); },
    bossWave() { arp([110, 104, 98, 92], 0.22, 0.5, 'sawtooth', 0.2); noise(0.9, 0.12, 300); },
    bonus() { tone(988, 0.07, 'square', 0.1); tone(1319, 0.12, 'square', 0.1, null, 0.07); },
    win() { arp([523, 659, 784, 1046, 1318, 1568], 0.12, 0.5, 'triangle', 0.2); },
    lose() { arp([440, 392, 330, 262], 0.16, 0.5, 'sawtooth', 0.15); },
    star() { tone(1318, 0.25, 'triangle', 0.16); tone(1976, 0.3, 'triangle', 0.1, null, 0.06); },
    ui() { if (can('ui', 40)) tone(520, 0.03, 'square', 0.07); },
    deny() { if (can('deny', 120)) tone(160, 0.1, 'square', 0.09, 120); },
    revive() { arp([392, 523, 784], 0.08, 0.25, 'sine', 0.12); },
    uhit() { if (can('uhit', 90)) tone(rnd(150, 190), 0.05, 'square', 0.05, 100); },
    udead() { tone(300, 0.2, 'sawtooth', 0.09, 90); },
    enrage() { arp([98, 147, 196], 0.1, 0.5, 'sawtooth', 0.2); },
  };

  // 소리가 비슷한 기술끼리 나눠 쓴다
  const SAME = { breach: 'smash', conquer: 'resolve', heart: 'guard', horse: 'charge', leap: 'smash', stele: 'crown', fleet: 'meteorCast', squad: 'reinf', rally: 'guard', seven: 'blades', banner: 'charge', rock: 'fireball', multi: 'focus' };
  for (const k in SAME) if (!SFX[k]) SFX[k] = SFX[SAME[k]];

  PK.audio = {
    play(name) { try { const f = SFX[name]; if (f) f(); } catch (e) { /* 소리는 실패해도 게임에 영향이 없다 */ } },
    setMuted(v) { muted = !!v; },
    isMuted() { return muted; },
    state() { return ctx ? ctx.state : 'none'; },
  };
})();
