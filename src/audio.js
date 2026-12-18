// Audio du jeu : effets sonores générés avec la Web Audio API ; la musique classique (fichiers MP3) passe par le circuit « musique ».
// Deux circuits indépendants (effets et musique) passent par un compresseur commun.
let ctx = null;
let master = null;
let sfxBus = null;
let musicBus = null;
let sfxMuted = false;
let musicMuted = false;
let duck = false;
let unlocked = false;
let unlockHooked = false;
const readyListeners = [];
const gestureListeners = [];
const lastPlayed = {};

const MUSIC_LEVEL = 0.6;
const SFX_LEVEL = 0.5;

function applyLevels() {
  if (sfxBus) sfxBus.gain.value = sfxMuted ? 0 : SFX_LEVEL;
  if (musicBus) musicBus.gain.value = musicMuted ? 0 : MUSIC_LEVEL * (duck ? 0.35 : 1);
}

function silentKick() {
  // Un son muet joué dans le geste de l'utilisateur termine le déverrouillage sur iOS.
  try {
    const buf = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start(0);
  } catch { /* ignore */ }
}

export function initAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      comp.connect(ctx.destination);
      master = comp;
      sfxBus = ctx.createGain();
      sfxBus.connect(master);
      musicBus = ctx.createGain();
      musicBus.connect(master);
      applyLevels();
      ctx.onstatechange = () => { if (ctx.state === 'running') notifyReady(); };
    }
    if (ctx.state !== 'running') {
      const p = ctx.resume();
      if (p && p.then) p.then(() => { if (ctx.state === 'running') { silentKick(); notifyReady(); } }).catch(() => {});
      silentKick();
    } else if (!unlocked) {
      silentKick();
      notifyReady();
    }
    return true;
  } catch {
    return false;
  }
}

function notifyReady() {
  unlocked = true;
  for (const fn of readyListeners) {
    try { fn(); } catch { /* ignore */ }
  }
}

export function onAudioReady(fn) {
  readyListeners.push(fn);
  if (unlocked && ctx && ctx.state === 'running') fn();
}

// Déverrouillage au premier toucher ou clic (iOS exige un geste utilisateur) ; on garde l'écoute
// pour relancer le son si le système l'interrompt (appel téléphonique, verrouillage de l'écran...).
export function onGesture(fn) {
  gestureListeners.push(fn);
}

export function hookUnlock() {
  if (unlockHooked) return;
  unlockHooked = true;
  const handler = () => {
    initAudio();
    for (const fn of gestureListeners) {
      try { fn(); } catch { /* ignore */ }
    }
  };
  for (const ev of ['touchend', 'pointerup', 'pointerdown', 'mousedown', 'click', 'keydown']) {
    window.addEventListener(ev, handler, { capture: true, passive: true });
  }
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) { try { ctx.suspend(); } catch { /* ignore */ } } else { try { ctx.resume(); } catch { /* ignore */ } }
  });
}

export function getContext() {
  return ctx && ctx.state === 'running' ? ctx : null;
}

export function getAudioContext() {
  return ctx;
}

export function getMusicBus() {
  return musicBus;
}

export function audioState() {
  return { ctx: ctx ? ctx.state : 'absent', unlocked, sfxMuted, musicMuted };
}

export function setMuted(m) {
  sfxMuted = !!m;
  applyLevels();
}

export function isMuted() {
  return sfxMuted;
}

export function setMusicMutedLevel(m) {
  musicMuted = !!m;
  applyLevels();
}

export function isMusicMutedLevel() {
  return musicMuted;
}

export function setDuck(on) {
  duck = !!on;
  applyLevels();
}

function tone({ f = 440, f2 = null, type = 'sine', dur = 0.15, vol = 0.2, delay = 0, attack = 0.005 }) {
  if (!ctx || sfxMuted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f, t0);
  if (f2) osc.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(sfxBus);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

let noiseBuf = null;
function noise({ dur = 0.15, vol = 0.2, delay = 0, f = 1200, f2 = null, q = 0.8, type = 'bandpass' }) {
  if (!ctx || sfxMuted) return;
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
  src.connect(filt).connect(g).connect(sfxBus);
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
  chant: () => [659, 784, 988, 1319, 988, 1319, 1568].forEach((f, i) => tone({ f, dur: 0.3, vol: 0.09, delay: i * 0.1, type: 'sine' })),
  cadeaux: () => [784, 988, 1175, 1568].forEach((f, i) => tone({ f, dur: 0.25, vol: 0.1, delay: i * 0.08, type: 'triangle' })),
  giftHit: () => { noise({ dur: 0.18, vol: 0.18, f: 1000, f2: 200, type: 'lowpass' }); tone({ f: 160, f2: 60, dur: 0.15, vol: 0.14 }); },
  coin: () => { tone({ f: 988, dur: 0.07, vol: 0.12, type: 'square' }); tone({ f: 1319, dur: 0.18, vol: 0.12, delay: 0.07, type: 'square' }); },
  gold: () => [1047, 1319, 1568, 2093].forEach((f, i) => tone({ f, dur: 0.12, vol: 0.12, delay: i * 0.05, type: 'square' })),
  coal: () => tone({ f: 150, f2: 70, dur: 0.3, vol: 0.2, type: 'sawtooth' }),
  buy: () => { tone({ f: 784, dur: 0.08, vol: 0.14, type: 'square' }); tone({ f: 1175, dur: 0.2, vol: 0.14, delay: 0.08, type: 'square' }); },
  deny: () => tone({ f: 200, f2: 150, dur: 0.15, vol: 0.12, type: 'square' }),
  win: () => [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone({ f, dur: 0.22, vol: 0.15, delay: i * 0.13, type: 'triangle' })),
  lose: () => [392, 349, 330, 262].forEach((f, i) => tone({ f, dur: 0.35, vol: 0.15, delay: i * 0.22, type: 'sawtooth' })),
  saucerHit: () => { tone({ f: 900, f2: 380, dur: 0.09, vol: 0.1, type: 'square' }); noise({ dur: 0.06, vol: 0.08, f: 3200, q: 2 }); },
  saucerPop: () => { noise({ dur: 0.28, vol: 0.2, f: 1600, f2: 120, type: 'lowpass', q: 0.6 }); tone({ f: 240, f2: 60, dur: 0.22, vol: 0.18, type: 'sawtooth' }); },
  saucerBoom: () => {
    noise({ dur: 1.4, vol: 0.45, f: 1400, f2: 40, type: 'lowpass', q: 0.5 });
    tone({ f: 140, f2: 28, dur: 1.2, vol: 0.4, type: 'sine' });
    [523, 659, 784, 1047].forEach((f, i) => tone({ f, dur: 0.3, vol: 0.1, delay: 0.5 + i * 0.09, type: 'triangle' }));
  },
  zap: () => { tone({ f: 1500, f2: 180, dur: 0.3, vol: 0.12, type: 'sawtooth' }); noise({ dur: 0.25, vol: 0.12, f: 4000, f2: 600, q: 1.2 }); },
};


const MIN_GAP = {
  hit: 0.04, shot: 0.05, melee: 0.05, kill: 0.04, hurt: 0.08, spawn: 0.15, enemyShot: 0.08, heal: 0.2, coin: 0.03,
  saucerHit: 0.09, saucerPop: 0.1, zap: 0.2,
};

export function sfx(name) {
  if (!ctx || sfxMuted || ctx.state !== 'running') return;
  const fn = SOUNDS[name];
  if (!fn) return;
  const now = ctx.currentTime;
  if (lastPlayed[name] !== undefined && now - lastPlayed[name] < (MIN_GAP[name] || 0.02)) return;
  lastPlayed[name] = now;
  fn();
}
