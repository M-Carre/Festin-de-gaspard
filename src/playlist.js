// Lecteur de musique de fond : enchaîne les morceaux classiques libres du catalogue.
// Un seul élément <audio>, un morceau chargé à la fois (à la demande), ordre mélangé sans répétition immédiate.
import { MORCEAUX } from './catalogue-musique.js';
import { getAudioContext, getMusicBus, isMusicMutedLevel, onGesture } from './audio.js';

const BASE = (import.meta.env && import.meta.env.BASE_URL) || './';
const PREFETCH_AT = 25;

const state = {
  el: null,
  order: [],
  pos: -1,
  last: null,
  wantPlay: false,
  pauses: new Set(),
  announced: false,
  prefetched: null,
  routed: false,
  errors: 0,
  streak: 0,
  starts: 0,
  lastError: '',
  onTrack: null,
};

const tracks = MORCEAUX;

function urlOf(t) {
  return `${BASE}${t.fichier}`.replace(/^\.\//, './');
}

function shuffle(avoid) {
  const idx = tracks.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  if (avoid != null && idx.length > 1 && idx[0] === avoid) {
    const k = 1 + Math.floor(Math.random() * (idx.length - 1));
    [idx[0], idx[k]] = [idx[k], idx[0]];
  }
  return idx;
}

function currentIndex() {
  return state.pos >= 0 ? state.order[state.pos] : null;
}

export function currentTrack() {
  const i = currentIndex();
  return i == null ? null : tracks[i];
}

function ensureElement() {
  if (state.el || !tracks.length) return state.el;
  const el = new Audio();
  el.preload = 'auto';
  el.setAttribute('playsinline', '');
  el.addEventListener('playing', () => {
    state.streak = 0;
    if (!state.announced) {
      state.announced = true;
      state.starts++;
      if (state.onTrack && !isMusicMutedLevel()) state.onTrack(currentTrack());
    }
  });
  el.addEventListener('ended', () => advance());
  el.addEventListener('error', () => {
    state.errors++;
    state.streak++;
    state.lastError = `Lecture impossible : ${currentTrack() ? currentTrack().id : '?'}`;
    if (state.streak <= tracks.length) setTimeout(() => advance(), 400);
  });
  el.addEventListener('timeupdate', () => prefetch());
  state.el = el;
  return el;
}

function route() {
  if (state.routed || !state.el) return;
  const ctx = getAudioContext();
  const bus = getMusicBus();
  if (!ctx || !bus) return;
  state.routed = true;
  try {
    const src = ctx.createMediaElementSource(state.el);
    src.connect(bus);
    state.viaBus = true;
  } catch {
    state.viaBus = false;
  }
}

function applyVolume() {
  if (!state.el) return;
  if (state.viaBus) state.el.volume = 1;
  else state.el.volume = isMusicMutedLevel() ? 0 : 0.6;
}

function shouldPlay() {
  return state.wantPlay && !state.pauses.size && !isMusicMutedLevel() && !document.hidden;
}

function sync() {
  const el = state.el;
  if (!el || !el.src) return;
  if (shouldPlay()) {
    if (el.paused) {
      const p = el.play();
      if (p && p.catch) p.catch((e) => { state.lastError = String(e && e.name ? e.name : e); });
    }
  } else if (!el.paused) {
    el.pause();
  }
}

function load(index) {
  const el = ensureElement();
  if (!el) return;
  const tr = tracks[index];
  state.announced = false;
  state.prefetched = null;
  el.src = urlOf(tr);
  route();
  applyVolume();
  sync();
}

function advance() {
  if (!tracks.length) return;
  state.last = currentIndex();
  state.pos++;
  if (state.pos >= state.order.length) {
    state.order = shuffle(state.last);
    state.pos = 0;
  }
  load(state.order[state.pos]);
}

function prefetch() {
  const el = state.el;
  if (!el || !isFinite(el.duration) || el.duration - el.currentTime > PREFETCH_AT) return;
  const nextPos = state.pos + 1;
  if (nextPos >= state.order.length || state.prefetched === nextPos) return;
  state.prefetched = nextPos;
  const tr = tracks[state.order[nextPos]];
  if (typeof fetch === 'function') fetch(urlOf(tr)).then((r) => r.blob()).catch(() => {});
}

export function initPlaylist({ onTrack } = {}) {
  state.onTrack = onTrack || null;
  if (!tracks.length) return;
  state.order = shuffle(null);
  document.addEventListener('visibilitychange', () => sync());
  onGesture(startPlaylist);
}

// À appeler dans un geste de l'utilisateur (indispensable sur iPhone).
export function startPlaylist() {
  if (!tracks.length) return;
  state.wantPlay = true;
  ensureElement();
  route();
  if (state.pos < 0) {
    state.pos = 0;
    load(state.order[0]);
  } else {
    applyVolume();
    sync();
  }
}

export function nextTrack() {
  if (!tracks.length) return;
  state.wantPlay = true;
  if (state.pos < 0) { startPlaylist(); return; }
  advance();
}

export function refreshPlaylist() {
  applyVolume();
  sync();
}

export function pausePlaylist(why = 'pause') {
  state.pauses.add(why);
  sync();
}

export function resumePlaylist(why = 'pause') {
  state.pauses.delete(why);
  sync();
}

export function playlistStatus() {
  const el = state.el;
  const tr = currentTrack();
  const playing = !!(el && el.src && !el.paused && !el.ended && el.currentTime > 0);
  return {
    count: tracks.length,
    playing: playing && tr ? tr.id : null,
    track: tr ? { id: tr.id, titre: tr.titreCourt || tr.titre, compositeur: tr.compositeurCourt || tr.compositeur } : null,
    time: el ? el.currentTime : 0,
    duration: el && isFinite(el.duration) ? el.duration : 0,
    paused: el ? el.paused : true,
    errors: state.errors,
    starts: state.starts,
    lastError: state.lastError,
    viaBus: !!state.viaBus,
    order: state.order.map((i) => tracks[i].id),
    pos: state.pos,
  };
}

// Poignée de test : saute presque à la fin du morceau pour vérifier l'enchaînement automatique.
export function seekNearEnd() {
  const el = state.el;
  if (el && isFinite(el.duration)) el.currentTime = Math.max(0, el.duration - 1.2);
}

export const playlistTracks = tracks;
