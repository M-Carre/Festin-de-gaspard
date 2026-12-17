// Moteur musical : joue les partitions de tracks.js avec des synthétiseurs Web Audio (aucun fichier audio).
import { TRACKS, JINGLES, trackLengthSteps } from './tracks.js';
import {
  getContext, getAudioContext, getMusicBus, onAudioReady, setMusicMutedLevel, isMusicMutedLevel, setDuck,
} from './audio.js';

const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const LOOKAHEAD = 0.22;
const BAR = 16;

export function noteToMidi(name) {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(name);
  if (!m) throw new Error(`Note inconnue : ${name}`);
  return 12 * (Number(m[3]) + 1) + SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

const midiToFreq = (m) => 440 * 2 ** ((m - 69) / 12);

const QUALITIES = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10] };

function chordTones(sym, oct) {
  const m = /^([A-G])(#|b)?(m7|m|7)?$/.exec(sym);
  if (!m) throw new Error(`Accord inconnu : ${sym}`);
  const root = 12 * (oct + 1) + SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return QUALITIES[m[3] || ''].map((i) => root + i);
}

function parseNotes(str) {
  const out = [];
  let step = 0;
  for (const tok of str.trim().split(/\s+/)) {
    const [n, d] = tok.split(':');
    const dur = Number(d);
    if (!Number.isFinite(dur) || dur <= 0) throw new Error(`Durée invalide : ${tok}`);
    if (n !== 'r') out.push({ step, dur, midi: noteToMidi(n) });
    step += dur;
  }
  return { notes: out, length: step };
}

// Transforme une partition en liste d'événements indexés par pas.
export function compileTrack(def) {
  const total = trackLengthSteps(def);
  const events = Array.from({ length: total }, () => []);
  const add = (step, ev) => { if (step >= 0 && step < total) events[step].push(ev); };
  for (const part of def.melody || []) {
    const { notes, length } = parseNotes(part.notes);
    if (length !== total) throw new Error(`${def.id} : une mélodie fait ${length} pas au lieu de ${total}`);
    for (const n of notes) add(n.step, { k: 'note', voice: part.voice, vol: part.vol, duty: part.duty, midi: n.midi, dur: n.dur });
  }
  const bars = def.chords ? def.chords.length : 0;
  for (let b = 0; b < bars; b++) {
    const sym = def.chords[b];
    const base = b * BAR;
    if (def.pad) {
      const tones = chordTones(sym, 3);
      for (const midi of [...tones.slice(0, 3), tones[0] + 12]) add(base, { k: 'note', voice: 'pad', vol: def.pad.vol, midi, dur: BAR });
    }
    if (def.bass) {
      const t = chordTones(sym, 2);
      const hits = [];
      [...def.bass.pat].forEach((ch, i) => { if (ch !== '.') hits.push([i, ch]); });
      hits.forEach(([i, ch], idx) => {
        const next = idx + 1 < hits.length ? hits[idx + 1][0] : BAR;
        const midi = ch === 'R' ? t[0] : ch === 'O' ? t[0] + 12 : ch === '5' ? t[2] : t[1];
        add(base + i, { k: 'note', voice: def.bass.voice, vol: def.bass.vol, midi, dur: Math.min(next - i, def.bass.max || 4) });
      });
    }
    if (def.arp) {
      const t = chordTones(sym, def.arp.oct);
      const tones = [t[0], t[1], t[2], t[0] + 12];
      [...def.arp.pat].forEach((ch, i) => {
        if (ch === '.') return;
        add(base + i, { k: 'note', voice: def.arp.voice, vol: def.arp.vol, midi: tones[Number(ch) - 1], dur: 1.5 });
      });
    }
    const d = def.drums;
    if (d) {
      for (const lane of ['kick', 'snare', 'hat', 'bell']) {
        const pat = d[lane];
        if (!pat) continue;
        [...pat].forEach((ch, i) => { if (ch !== '.') add(base + i, { k: lane, soft: ch === 'o' }); });
      }
    }
  }
  if (def.drums && def.drums.once) for (const [step, lane] of def.drums.once) add(step, { k: lane, soft: false });
  return { total, events, count: events.reduce((n, e) => n + e.length, 0) };
}

// ------------------------------------------------------------------ synthés

const waves = new WeakMap();
function pulseWave(ctx, duty) {
  let m = waves.get(ctx);
  if (!m) { m = new Map(); waves.set(ctx, m); }
  if (!m.has(duty)) {
    const N = 40;
    const real = new Float32Array(N);
    const imag = new Float32Array(N);
    for (let n = 1; n < N; n++) real[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
    m.set(duty, ctx.createPeriodicWave(real, imag));
  }
  return m.get(duty);
}

const noises = new WeakMap();
function noiseBuffer(ctx) {
  let b = noises.get(ctx);
  if (!b) {
    b = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * 0.6)), ctx.sampleRate);
    const d = b.getChannelData(0);
    let seed = 12345;
    for (let i = 0; i < d.length; i++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; d[i] = (seed / 0x3fffffff) - 1; }
    noises.set(ctx, b);
  }
  return b;
}

function envelope(ctx, dest, t, { vol, a = 0.004, d = 0.08, s = 0.7, dur, r = 0.06 }) {
  const g = ctx.createGain();
  const sus = Math.max(0.0001, vol * s);
  const tDecay = t + a + d;
  const tHold = Math.max(tDecay, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + a);
  g.gain.exponentialRampToValueAtTime(sus, tDecay);
  g.gain.setValueAtTime(sus, tHold);
  g.gain.exponentialRampToValueAtTime(0.0001, tHold + r);
  g.connect(dest);
  return { g, end: tHold + r };
}

function filterTo(ctx, dest, t, lp, lpEnd, q = 0.7) {
  if (!lp) return dest;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.Q.value = q;
  f.frequency.setValueAtTime(lp, t);
  if (lpEnd) f.frequency.exponentialRampToValueAtTime(lpEnd, t + 0.3);
  f.connect(dest);
  return f;
}

function osc(ctx, dest, t, end, { type, f, wave, detune = 0, vibrato = 0 }) {
  const o = ctx.createOscillator();
  if (wave) o.setPeriodicWave(wave);
  else o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (detune) o.detune.setValueAtTime(detune, t);
  if (vibrato) {
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 5.6;
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(f * vibrato, t + 0.18);
    lfo.connect(depth).connect(o.frequency);
    lfo.start(t);
    lfo.stop(end + 0.05);
  }
  o.connect(dest);
  o.start(t);
  o.stop(end + 0.05);
}

function bell(ctx, dest, t, f, vol, decay, soft = false) {
  const partials = soft ? [[1, 1, 1], [2, 0.18, 0.5]] : [[1, 1, 1], [2, 0.3, 0.55], [4.1, 0.12, 0.22]];
  for (const [ratio, amp, dk] of partials) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol * amp, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay * dk);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f * ratio, t);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + decay * dk + 0.05);
  }
}

const VOICES = {
  bell: (ctx, dest, t, ev, f, secs) => bell(ctx, dest, t, f, ev.vol, Math.max(0.9, secs * 1.6)),
  softbell: (ctx, dest, t, ev, f, secs) => bell(ctx, dest, t, f, ev.vol, Math.max(1.4, secs * 1.5), true),
  bellsoft: (ctx, dest, t, ev, f, secs) => bell(ctx, dest, t, f, ev.vol, Math.max(0.5, secs * 2), true),
  pulse: (ctx, dest, t, ev, f, secs) => {
    const { g, end } = envelope(ctx, filterTo(ctx, dest, t, 3200), t, { vol: ev.vol, a: 0.006, d: 0.07, s: 0.65, dur: secs * 0.92, r: 0.05 });
    osc(ctx, g, t, end, { wave: pulseWave(ctx, ev.duty || 0.25), f, vibrato: secs > 0.3 ? 0.004 : 0 });
  },
  brass: (ctx, dest, t, ev, f, secs) => {
    const { g, end } = envelope(ctx, filterTo(ctx, dest, t, 700, 2600, 1.2), t, { vol: ev.vol, a: 0.02, d: 0.12, s: 0.75, dur: secs * 0.95, r: 0.08 });
    osc(ctx, g, t, end, { type: 'sawtooth', f, detune: -7 });
    osc(ctx, g, t, end, { type: 'sawtooth', f, detune: 7, vibrato: secs > 0.3 ? 0.003 : 0 });
  },
  pluck: (ctx, dest, t, ev, f, secs) => {
    const { g, end } = envelope(ctx, filterTo(ctx, dest, t, 4200, 900, 1), t, { vol: ev.vol, a: 0.003, d: 0.09, s: 0.18, dur: Math.min(secs, 0.18), r: 0.05 });
    osc(ctx, g, t, end, { wave: pulseWave(ctx, 0.5), f });
    osc(ctx, g, t, end, { type: 'triangle', f: f * 2 });
  },
  bass: (ctx, dest, t, ev, f, secs) => {
    const { g, end } = envelope(ctx, filterTo(ctx, dest, t, 720), t, { vol: ev.vol, a: 0.005, d: 0.1, s: 0.55, dur: secs * 0.85, r: 0.05 });
    osc(ctx, g, t, end, { type: 'triangle', f });
    osc(ctx, g, t, end, { type: 'sine', f: f / 2 });
  },
  pad: (ctx, dest, t, ev, f, secs) => {
    const { g, end } = envelope(ctx, filterTo(ctx, dest, t, 1100), t, { vol: ev.vol, a: Math.min(0.35, secs * 0.4), d: 0.3, s: 0.8, dur: secs, r: Math.min(0.5, secs * 0.3) });
    osc(ctx, g, t, end, { type: 'triangle', f, detune: -6 });
    osc(ctx, g, t, end, { type: 'triangle', f, detune: 6 });
  },
};

function drum(ctx, dest, t, lane, soft) {
  const v = soft ? 0.5 : 1;
  if (lane === 'kick') {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.55 * v, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + 0.26);
    return;
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  let dur; let level;
  if (lane === 'snare') {
    f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.9; dur = 0.15; level = 0.2;
    const o = ctx.createOscillator();
    const og = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(210, t);
    o.frequency.exponentialRampToValueAtTime(130, t + 0.09);
    og.gain.setValueAtTime(0.0001, t);
    og.gain.linearRampToValueAtTime(0.16 * v, t + 0.003);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    o.connect(og).connect(dest);
    o.start(t);
    o.stop(t + 0.12);
  } else if (lane === 'hat') {
    f.type = 'highpass'; f.frequency.value = 7200; f.Q.value = 0.7; dur = soft ? 0.03 : 0.045; level = 0.07;
  } else {
    f.type = 'bandpass'; f.frequency.value = 5600; f.Q.value = 4; dur = 0.12; level = 0.08;
  }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(level * v, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(dest);
  src.start(t);
  src.stop(t + dur + 0.03);
  if (lane === 'bell') {
    // grelot : deuxième tintement rapproché
    const s2 = ctx.createBufferSource();
    s2.buffer = noiseBuffer(ctx);
    const f2 = ctx.createBiquadFilter();
    const g2 = ctx.createGain();
    f2.type = 'bandpass'; f2.frequency.value = 6800; f2.Q.value = 5;
    g2.gain.setValueAtTime(0.0001, t + 0.045);
    g2.gain.linearRampToValueAtTime(0.06 * v, t + 0.048);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    s2.connect(f2).connect(g2).connect(dest);
    s2.start(t + 0.045);
    s2.stop(t + 0.18);
  }
}

function playEvents(ctx, dest, evs, time, stepDur) {
  let n = 0;
  for (const ev of evs) {
    if (ev.k === 'note') {
      const secs = ev.dur * stepDur;
      VOICES[ev.voice](ctx, dest, time, ev, midiToFreq(ev.midi), secs);
    } else {
      drum(ctx, dest, time, ev.k, ev.soft);
    }
    n++;
  }
  return n;
}

// ------------------------------------------------------------------ séquenceur

const stats = { notes: 0, errors: 0, lastError: '', starts: 0 };

class Sequencer {
  constructor(ctx, bus, def, { startAt, fadeIn = 0, onEnd = null }) {
    this.ctx = ctx;
    this.def = def;
    this.comp = compileTrack(def);
    this.stepDur = 60 / def.bpm / 4;
    this.step = 0;
    this.next = startAt;
    this.out = ctx.createGain();
    if (fadeIn) {
      this.out.gain.setValueAtTime(0.0001, startAt);
      this.out.gain.linearRampToValueAtTime(1, startAt + fadeIn);
    }
    this.out.connect(bus);
    this.timer = null;
    this.stopped = false;
    this.onEnd = onEnd;
    this.lengthSecs = this.comp.total * this.stepDur;
  }

  start() {
    this.pump();
    this.timer = setInterval(() => this.pump(), 30);
  }

  pump() {
    if (this.stopped) return;
    try {
      const now = this.ctx.currentTime;
      if (this.next < now - 0.15) this.next = now + 0.05;
      while (this.next < now + LOOKAHEAD) {
        stats.notes += playEvents(this.ctx, this.out, this.comp.events[this.step], this.next, this.stepDur);
        this.next += this.stepDur;
        this.step++;
        if (this.step >= this.comp.total) {
          if (!this.def.loop) { this.finish(); return; }
          this.step = 0;
        }
      }
    } catch (e) {
      stats.errors++;
      stats.lastError = String(e && e.message ? e.message : e);
      this.stop(0);
    }
  }

  finish() {
    clearInterval(this.timer);
    this.timer = null;
    this.stopped = true;
    const wait = Math.max(0, this.next - this.ctx.currentTime) + 1.2;
    setTimeout(() => { try { this.out.disconnect(); } catch { /* ignore */ } }, wait * 1000);
    if (this.onEnd) setTimeout(this.onEnd, Math.max(0, this.next - this.ctx.currentTime) * 1000 + 250);
  }

  stop(fade = 0.4) {
    if (this.stopped && !this.timer) return;
    this.stopped = true;
    clearInterval(this.timer);
    this.timer = null;
    try {
      const t = this.ctx.currentTime;
      this.out.gain.cancelScheduledValues(t);
      this.out.gain.setValueAtTime(Math.max(0.0001, this.out.gain.value), t);
      this.out.gain.linearRampToValueAtTime(0.0001, t + Math.max(0.01, fade));
    } catch { /* ignore */ }
    setTimeout(() => { try { this.out.disconnect(); } catch { /* ignore */ } }, (fade + 1.5) * 1000);
  }
}

// ------------------------------------------------------------------ gestion de la musique du jeu

let wanted = null;
let seq = null;
let seqName = null;
let jingle = null;
let jingleTimer = null;

function stopSeq(fade = 0.5) {
  if (seq) seq.stop(fade);
  seq = null;
  seqName = null;
}

function sync() {
  if (isMusicMutedLevel() || jingle) { if (isMusicMutedLevel()) stopSeq(0.05); return; }
  const ctx = getContext();
  const bus = getMusicBus();
  if (!ctx || !bus || !wanted) return;
  if (seq && seqName === wanted) return;
  stopSeq(0.6);
  seqName = wanted;
  seq = new Sequencer(ctx, bus, TRACKS[wanted], { startAt: ctx.currentTime + 0.06, fadeIn: 0.5 });
  stats.starts++;
  seq.start();
}

onAudioReady(sync);

function cancelJingle() {
  if (jingleTimer) { clearTimeout(jingleTimer); jingleTimer = null; }
  if (jingle) { jingle.stop(0.2); jingle = null; }
}

export function playTrack(name) {
  if (!TRACKS[name]) return;
  cancelJingle();
  wanted = name;
  sync();
}

export function stopMusic() {
  cancelJingle();
  wanted = null;
  stopSeq(0.4);
}

// Joue un jingle (victoire / défaite) puis revient à la piste `then`.
export function playJingle(name, { delay = 0, then = 'menu' } = {}) {
  const def = JINGLES[name];
  if (!def) return;
  cancelJingle();
  wanted = then;
  const ctx = getContext();
  const bus = getMusicBus();
  if (isMusicMutedLevel() || !ctx || !bus) { sync(); return; }
  stopSeq(0.3);
  jingle = new Sequencer(ctx, bus, def, { startAt: ctx.currentTime + delay + 0.05, onEnd: null });
  stats.starts++;
  const total = delay + jingle.lengthSecs + 0.9;
  jingle.start();
  jingleTimer = setTimeout(() => { jingleTimer = null; jingle = null; sync(); }, total * 1000);
}

export function setMusicMuted(m) {
  setMusicMutedLevel(m);
  if (m) { stopSeq(0.05); if (jingle) { jingle.stop(0.05); jingle = null; } } else sync();
}

export function isMusicMuted() {
  return isMusicMutedLevel();
}

export function duckMusic(on) {
  setDuck(on);
}

export function musicStatus() {
  const ctx = getAudioContext();
  return {
    wanted, playing: seq ? seqName : null, jingle: jingle ? jingle.def.id : null, muted: isMusicMutedLevel(),
    ctx: ctx ? ctx.state : 'absent', notes: stats.notes, errors: stats.errors, lastError: stats.lastError, starts: stats.starts,
  };
}

export function trackNames() {
  return { tracks: Object.keys(TRACKS), jingles: Object.keys(JINGLES) };
}

// Rendu hors ligne (tests) : renvoie pic, niveau moyen et nombre d'événements pour vérifier le moteur sans carte son.
export async function renderOffline(name, seconds = 8, sampleRate = 22050) {
  const def = TRACKS[name] || JINGLES[name];
  if (!def) throw new Error(`Piste inconnue : ${name}`);
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const oc = new OAC(1, Math.ceil(seconds * sampleRate), sampleRate);
  const bus = oc.createGain();
  bus.connect(oc.destination);
  const comp = compileTrack(def);
  const stepDur = 60 / def.bpm / 4;
  let step = 0;
  let t = 0.02;
  let events = 0;
  while (t < seconds) {
    events += playEvents(oc, bus, comp.events[step], t, stepDur);
    t += stepDur;
    step++;
    if (step >= comp.total) { if (!def.loop) break; step = 0; }
  }
  const buf = await oc.startRendering();
  const data = buf.getChannelData(0);
  let peak = 0; let sum = 0; let bad = 0;
  for (let i = 0; i < data.length; i++) {
    const a = Math.abs(data[i]);
    if (!Number.isFinite(a)) { bad++; continue; }
    if (a > peak) peak = a;
    sum += data[i] * data[i];
  }
  return {
    name, peak, rms: Math.sqrt(sum / data.length), events, loopSeconds: comp.total * stepDur, bpm: def.bpm, steps: comp.total,
    nonFinite: bad,
  };
}
