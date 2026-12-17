// Effets sonores légers générés avec la Web Audio API (aucun fichier audio).
let ctx = null;
let master = null;
let muted = false;
const lastPlayed = {};

export function initAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.5;
}

export function isMuted() {
  return muted;
}

function tone({ f = 440, f2 = null, type = 'sine', dur = 0.15, vol = 0.2, delay = 0, attack = 0.005 }) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f, t0);
  if (f2) osc.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

let noiseBuf = null;
function noise({ dur = 0.15, vol = 0.2, delay = 0, f = 1200, f2 = null, q = 0.8, type = 'bandpass' }) {
  if (!ctx || muted) return;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t0 = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const filt = ctx.createBiquadFilter();
  filt.type = type;
  filt.Q.value = q;
  filt.frequency.setValueAtTime(f, t0);
  if (f2) filt.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filt).connect(g).connect(master);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

const SOUNDS = {
  click: () => tone({ f: 660, f2: 880, dur: 0.07, vol: 0.12, type: 'triangle' }),
  shot: () => tone({ f: 520, f2: 880, dur: 0.09, vol: 0.09, type: 'triangle' }),
  enemyShot: () => tone({ f: 300, f2: 140, dur: 0.12, vol: 0.08, type: 'sawtooth' }),
  melee: () => { noise({ dur: 0.08, vol: 0.18, f: 900, f2: 300 }); tone({ f: 180, f2: 90, dur: 0.08, vol: 0.12, type: 'square' }); },
  hit: () => noise({ dur: 0.05, vol: 0.09, f: 2200, q: 1.5 }),
  hurt: () => tone({ f: 220, f2: 140, dur: 0.1, vol: 0.08, type: 'square' }),
  kill: () => { tone({ f: 420, f2: 120, dur: 0.18, vol: 0.12, type: 'square' }); noise({ dur: 0.12, vol: 0.1, f: 1500, f2: 400 }); },
  bigKill: () => { tone({ f: 200, f2: 40, dur: 0.4, vol: 0.2, type: 'sawtooth' }); noise({ dur: 0.35, vol: 0.2, f: 1200, f2: 150 }); },
  summon: () => [523, 659, 784].forEach((f, i) => tone({ f, dur: 0.09, vol: 0.12, delay: i * 0.055, type: 'triangle' })),
  heal: () => tone({ f: 700, f2: 1100, dur: 0.18, vol: 0.07, type: 'sine' }),
  allyDown: () => tone({ f: 330, f2: 110, dur: 0.22, vol: 0.1, type: 'triangle' }),
  heroDown: () => { tone({ f: 400, f2: 80, dur: 0.6, vol: 0.18, type: 'sawtooth' }); },
  respawn: () => [392, 523, 659].forEach((f, i) => tone({ f, dur: 0.12, vol: 0.12, delay: i * 0.07, type: 'triangle' })),
  workshopHit: () => { tone({ f: 120, f2: 60, dur: 0.18, vol: 0.18, type: 'square' }); noise({ dur: 0.12, vol: 0.12, f: 500 }); },
  spawn: () => tone({ f: 200, f2: 520, dur: 0.18, vol: 0.05, type: 'sine' }),
  wave: () => [392, 392, 523].forEach((f, i) => tone({ f, dur: 0.16, vol: 0.14, delay: i * 0.14, type: 'triangle' })),
  boss: () => { tone({ f: 110, f2: 70, dur: 0.9, vol: 0.25, type: 'sawtooth' }); tone({ f: 165, f2: 82, dur: 0.9, vol: 0.15, type: 'square' }); },
  tarte: () => tone({ f: 300, f2: 700, dur: 0.6, vol: 0.14, type: 'sine' }),
  boom: () => { noise({ dur: 0.45, vol: 0.35, f: 700, f2: 60, type: 'lowpass', q: 0.5 }); tone({ f: 120, f2: 35, dur: 0.4, vol: 0.3, type: 'sine' }); },
  blizzard: () => { noise({ dur: 1.4, vol: 0.22, f: 400, f2: 3000, q: 0.6 }); [1319, 1568, 2093].forEach((f, i) => tone({ f, dur: 0.4, vol: 0.05, delay: 0.1 + i * 0.12 })); },
  cadeaux: () => [784, 988, 1175, 1568].forEach((f, i) => tone({ f, dur: 0.25, vol: 0.1, delay: i * 0.08, type: 'triangle' })),
  giftHit: () => { noise({ dur: 0.18, vol: 0.18, f: 1000, f2: 200, type: 'lowpass' }); tone({ f: 160, f2: 60, dur: 0.15, vol: 0.14 }); },
  coin: () => { tone({ f: 988, dur: 0.07, vol: 0.12, type: 'square' }); tone({ f: 1319, dur: 0.18, vol: 0.12, delay: 0.07, type: 'square' }); },
  gold: () => [1047, 1319, 1568, 2093].forEach((f, i) => tone({ f, dur: 0.12, vol: 0.12, delay: i * 0.05, type: 'square' })),
  coal: () => tone({ f: 150, f2: 70, dur: 0.3, vol: 0.2, type: 'sawtooth' }),
  buy: () => { tone({ f: 784, dur: 0.08, vol: 0.14, type: 'square' }); tone({ f: 1175, dur: 0.2, vol: 0.14, delay: 0.08, type: 'square' }); },
  deny: () => tone({ f: 200, f2: 150, dur: 0.15, vol: 0.12, type: 'square' }),
  win: () => [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone({ f, dur: 0.22, vol: 0.15, delay: i * 0.13, type: 'triangle' })),
  lose: () => [392, 349, 330, 262].forEach((f, i) => tone({ f, dur: 0.35, vol: 0.15, delay: i * 0.22, type: 'sawtooth' })),
};

const MIN_GAP = { hit: 0.04, shot: 0.05, melee: 0.05, kill: 0.04, hurt: 0.08, spawn: 0.15, enemyShot: 0.08, heal: 0.2, coin: 0.03 };

export function sfx(name) {
  if (!ctx || muted) return;
  const fn = SOUNDS[name];
  if (!fn) return;
  const now = ctx.currentTime;
  if (lastPlayed[name] !== undefined && now - lastPlayed[name] < (MIN_GAP[name] || 0.02)) return;
  lastPlayed[name] = now;
  fn();
}
