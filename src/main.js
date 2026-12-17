import './style.css';
import {
  HEROES, HERO_ORDER, ALLIES, ALLY_ORDER, ENEMIES, SPECIALS, UPGRADES, LEVELS, BONUS_LEVEL, upgradeCost, VIEW_H, WORLD_W,
  SAUCER_X, SAUCER_HW, WORKSHOP_EDGE,
} from './data.js';
import { Battle, GiftRun } from './engine.js';
import { Renderer } from './renderer.js';
import { iconURL } from './art.js';
import {
  initAudio, hookUnlock, setMuted, isMuted, sfx, audioState,
} from './audio.js';
import {
  playTrack, playJingle, setMusicMuted, isMusicMuted, duckMusic, musicStatus, renderOffline, trackNames,
} from './music.js';
import { loadSave, writeSave, resetSave } from './save.js';

const $ = (sel) => document.querySelector(sel);
const params = new URLSearchParams(location.search);
const TIME_SCALE = Math.min(8, Math.max(1, Number(params.get('vitesse')) || 1));
const coarse = window.matchMedia('(pointer: coarse)').matches;

let save = loadSave();
setMuted(!!save.muted);
setMusicMuted(!!save.musicMuted);
hookUnlock();

const els = {
  screen: $('#screen'), battle: $('#battle'), stage: $('#stage'), cv: $('#cv'), modal: $('#modal'),
  banner: $('#banner'), bannerText: $('#banner-text'), bannerSub: $('#banner-sub'), tip: $('#tip'), heroDown: $('#hero-down'),
  pad: { allies: $('#pad-allies'), specials: $('#pad-specials') },
};
const hud = {
  workshop: $('#hud-workshop'), workshopTxt: $('#hud-workshop-txt'), hero: $('#hud-hero'), heroTxt: $('#hud-hero-txt'),
  heroName: $('#hud-hero-name'), wave: $('#hud-wave'), progress: $('#hud-progress'), progressTxt: $('#hud-progress-txt'),
  biscuits: $('#hud-biscuits'), biscuitsBox: $('.biscuits'),
};
$('#hud-biscuit-icon').src = iconURL('biscuit', 40);

const renderer = new Renderer(els.cv);
renderer.setRadar($('#radar'));
let game = null;
let paused = false;
let resultShown = false;
let currentLevel = 1;
let allyButtons = [];
let specialButtons = [];

// ------------------------------------------------------------------ utilitaires d'interface

const starSVG = (on, size) =>
  `<svg viewBox="0 0 24 24" style="width:${size}px;height:${size}px"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z" fill="${on ? '#ffd23f' : 'rgba(0,0,0,.25)'}" stroke="${on ? '#3a2216' : 'rgba(0,0,0,.35)'}" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
const starsHTML = (n, size = 20) => [0, 1, 2].map((i) => starSVG(i < n, size)).join('');
const coinsHTML = () => `<span class="coins" aria-label="Pièces"><img src="${iconURL('coin', 40)}" alt="" /><span id="coin-count">${save.coins}</span></span>`;

function persist() {
  writeSave(save);
}

function showScreen(html, cls = '') {
  hideBattle();
  playTrack('menu');
  els.screen.classList.remove('hidden');
  els.screen.className = `screen ${cls}`;
  els.screen.innerHTML = html;
  els.screen.scrollTop = 0;
}

function hideBattle() {
  els.battle.classList.add('hidden');
  game = null;
  paused = false;
  duckMusic(false);
  clearInputs();
}

function click(name = 'click') {
  initAudio();
  sfx(name);
}

// ------------------------------------------------------------------ écrans

function screenMenu() {
  showScreen(`
    <div class="wrap menu">
      <img class="logo" src="${iconURL('gaspard', 260)}" alt="Gaspard, le gros chat roux au bonnet de Noël" />
      <h1>Le Festin<br />de Gaspard</h1>
      <p class="sub">Défends l'atelier du Pôle Nord et la grande lasagne de Noël contre les aliens voleurs de nourriture !</p>
      <div class="stack">
        <button class="btn primary big" data-go="levels" type="button">Jouer</button>
        <button class="btn" data-go="upgrades" type="button">Améliorations ${coinsHTML()}</button>
        <button class="btn" data-go="heroes" type="button">Choisir un héros</button>
        <button class="btn" data-go="help" type="button">Comment jouer ?</button>
        <div class="audio-row">
          <button class="btn small ${isMusicMuted() ? 'off' : ''}" data-act="music" type="button" aria-pressed="${!isMusicMuted()}">Musique : ${isMusicMuted() ? 'coupée' : 'activée'}</button>
          <button class="btn small ${isMuted() ? 'off' : ''}" data-act="mute" type="button" aria-pressed="${!isMuted()}">Effets : ${isMuted() ? 'coupés' : 'activés'}</button>
        </div>
        <button class="btn small off" data-act="reset" type="button">Effacer la sauvegarde</button>
      </div>
    </div>`, 'menu-screen');
}

function screenLevels() {
  const hero = HEROES[save.hero];
  const cards = LEVELS.map((lv) => {
    const locked = lv.id > save.unlocked;
    const st = save.stars[lv.id] || 0;
    return `<button class="level-card ${lv.boss ? 'boss' : ''} ${locked ? 'locked' : ''}" data-level="${lv.id}" type="button" ${locked ? 'aria-disabled="true"' : ''}>
      <span class="num">${lv.id}</span>
      <span><span class="name">${lv.nom}</span><br /><span class="meta">${lv.boss ? 'Boss final · ' : ''}${lv.waves.length} vagues${locked ? ' · verrouillé' : ''}</span>
      <span class="stars">${starsHTML(st)}</span></span></button>`;
  }).join('');
  const bonusLocked = save.unlocked < BONUS_LEVEL.unlockAfter + 1;
  showScreen(`
    <div class="wrap">
      <div class="topbar">
        <button class="btn small" data-go="menu" type="button">Retour</button>
        <h2>Choisis un niveau</h2>
        ${coinsHTML()}
      </div>
      <div class="card hero-pick">
        <img src="${iconURL(hero.id, 100)}" alt="" />
        <div class="txt"><b>${hero.nom}</b><br /><span style="opacity:.85">${hero.titre}</span></div>
        <button class="btn small" data-go="heroes" type="button">Changer</button>
      </div>
      <div class="levels-grid">${cards}
        <button class="level-card bonus ${bonusLocked ? 'locked' : ''}" data-level="bonus" type="button">
          <span class="num">★</span>
          <span><span class="name">Niveau bonus : pluie de cadeaux</span><br />
          <span class="meta">${bonusLocked ? `Termine le niveau ${BONUS_LEVEL.unlockAfter} pour le débloquer` : `Attrape des cadeaux pour gagner des pièces · record : ${save.bonusBest}`}</span></span>
        </button>
      </div>
      <button class="btn" data-go="upgrades" type="button">Améliorations</button>
    </div>`);
}

function screenUpgrades() {
  const groups = [...new Set(UPGRADES.map((u) => u.groupe))];
  const html = groups.map((g) => `
    <div class="upg-group"><h3>${g}</h3>
    ${UPGRADES.filter((u) => u.groupe === g).map((u) => {
    const lvl = save.up[u.id] || 0;
    const maxed = lvl >= u.max;
    const cost = upgradeCost(u, lvl);
    const can = save.coins >= cost;
    return `<div class="upg" data-upg="${u.id}">
        <img src="${iconURL(u.icon, 60)}" alt="" />
        <div class="info"><div class="name">${u.nom}</div><div class="desc">${u.desc}</div>
        <div class="pips" aria-label="Niveau ${lvl} sur ${u.max}">${Array.from({ length: u.max }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('')}</div></div>
        ${maxed ? '<span class="btn small off" aria-disabled="true">Maximum</span>'
    : `<button class="btn small ${can ? 'green' : 'off'}" data-buy="${u.id}" type="button"><img src="${iconURL('coin', 40)}" alt="" />${cost}</button>`}
      </div>`;
  }).join('')}</div>`).join('');
  const prev = els.screen.scrollTop;
  showScreen(`
    <div class="wrap">
      <div class="topbar">
        <button class="btn small" data-go="back" type="button">Retour</button>
        <h2>Améliorations</h2>
        ${coinsHTML()}
      </div>
      <p style="margin:0;text-align:center;opacity:.9">Dépense tes pièces pour devenir plus fort avant le prochain niveau.</p>
      ${html}
    </div>`);
  els.screen.scrollTop = prev;
}

function screenHeroes() {
  const cards = HERO_ORDER.map((id) => {
    const h = HEROES[id];
    const owned = save.heroes.includes(id);
    const sel = save.hero === id;
    return `<div class="card hero-card ${sel ? 'sel' : ''}" data-hero-card="${id}">
      <img src="${iconURL(id, 130)}" alt="${h.nom}" />
      <div class="info"><h3>${h.nom}</h3><div style="opacity:.85">${h.titre}</div>
      <div class="perk">${h.perk}</div>
      <p class="stat">PV ${h.hp} · Vitesse ${h.speed >= 200 ? 'très rapide' : 'normale'} · Poêle ${h.melee.dmg} · Lancer ${h.ranged.dmg}</p>
      <p class="stat">${h.desc}</p>
      ${owned
    ? `<button class="btn small ${sel ? 'off' : 'green'}" data-pick="${id}" type="button">${sel ? 'Héros actuel' : 'Choisir'}</button>`
    : `<button class="btn small ${save.coins >= h.cost ? 'primary' : 'off'}" data-unlock="${id}" type="button"><img src="${iconURL('coin', 40)}" alt="" style="width:22px;height:22px" />Débloquer ${h.cost}</button>`}
      </div></div>`;
  }).join('');
  showScreen(`
    <div class="wrap">
      <div class="topbar">
        <button class="btn small" data-go="back" type="button">Retour</button>
        <h2>Choisis ton héros</h2>
        ${coinsHTML()}
      </div>
      ${cards}
    </div>`);
}

function screenHelp() {
  const allies = ALLY_ORDER.map((id) => {
    const a = ALLIES[id];
    return `<div class="row"><img src="${iconURL(id, 60)}" alt="" /><div><b>${a.nom}</b> (${a.cost} biscuits)<br /><span style="opacity:.85">${a.role}</span></div></div>`;
  }).join('');
  const specials = SPECIALS.map((s, i) => `<div class="row"><img src="${iconURL(s.id, 60)}" alt="" /><div><b>${s.nom}</b> <kbd>${s.key.toUpperCase()}</kbd><br /><span style="opacity:.85">${s.desc}</span></div></div>`).join('');
  showScreen(`
    <div class="wrap help">
      <div class="topbar"><button class="btn small" data-go="back" type="button">Retour</button><h2>Comment jouer ?</h2><span style="width:70px"></span></div>
      <div class="card"><h3>Le but</h3>
        <p>Des aliens-aliments mécanisés débarquent de leur soucoupe pour voler le festin de lasagnes de Noël. Protège l'atelier du Père Noël, à gauche, jusqu'à la fin de la dernière vague !</p>
        <p><b>Victoire éclair :</b> la Soucoupe-Mère, tout à droite du terrain, peut être attaquée par tes alliés et ton héros. Elle a énormément de points de vie (et se défend), mais si tu la détruis, tu gagnes tout de suite, avec un gros bonus de pièces. Dès le niveau 3, ne compte pas gagner sans améliorations !</p></div>
      <div class="card"><h3>Déplacer le héros</h3>
        <ul>
          <li>Ordinateur : flèches <kbd>←</kbd> <kbd>→</kbd> ou <kbd>Q</kbd> <kbd>D</kbd>.</li>
          <li>Téléphone : gros boutons ◀ ▶ en bas de l'écran.</li>
          <li>Le terrain est long : la caméra suit ton héros. Fais glisser le doigt ou la souris sur l'écran pour regarder ailleurs, touche la petite carte en haut à droite, ou appuie sur « Revenir au héros » (touche <kbd>C</kbd>). Les pastilles sur les bords te signalent l'atelier ou les aliens hors de l'écran.</li>
          <li>Ton héros attaque tout seul : il lance des boules de Noël de loin et donne des coups de poêle de près.</li>
        </ul></div>
      <div class="card"><h3>Invoquer des alliés</h3>
        <p>Les biscuits se régénèrent sans cesse et grossissent quand tu bats des aliens. Dépense-les pour appeler des alliés (touches <kbd>1</kbd> à <kbd>4</kbd>) :</p>${allies}</div>
      <div class="card"><h3>Attaques spéciales</h3>${specials}<p>Chaque attaque a un temps de recharge affiché sur son bouton.</p></div>
      <div class="card"><h3>Entre les niveaux</h3>
        <p>Gagne des pièces, puis achète des améliorations : PV et dégâts du héros, alliés, attaques spéciales, biscuits et solidité de l'atelier. Le niveau bonus te laisse attraper des cadeaux pour gagner encore plus de pièces.</p>
        <p>Raccourcis : <kbd>P</kbd> pause · <kbd>M</kbd> musique · <kbd>S</kbd> effets sonores (boutons ♪ et haut-parleur en haut de l'écran). Ta progression est sauvegardée automatiquement sur cet appareil.</p></div>
    </div>`);
}

let backTarget = 'menu';
const SCREENS = { menu: screenMenu, levels: screenLevels, upgrades: screenUpgrades, heroes: screenHeroes, help: screenHelp };
let currentScreen = 'menu';
function go(name) {
  if (name === 'back') name = backTarget;
  if (['upgrades', 'heroes', 'help'].includes(name)) backTarget = currentScreen === 'upgrades' || currentScreen === 'heroes' || currentScreen === 'help' ? backTarget : currentScreen;
  else backTarget = 'menu';
  currentScreen = name;
  SCREENS[name]();
}

els.screen.addEventListener('click', (ev) => {
  const t = ev.target.closest('button, [data-level]');
  if (!t) return;
  initAudio();
  if (t.dataset.go) { sfx('click'); go(t.dataset.go); return; }
  if (t.dataset.act === 'mute') {
    save.muted = !save.muted; setMuted(save.muted); persist(); sfx('click'); screenMenu(); return;
  }
  if (t.dataset.act === 'music') {
    save.musicMuted = !isMusicMuted(); setMusicMuted(save.musicMuted); persist(); sfx('click'); screenMenu(); return;
  }
  if (t.dataset.act === 'reset') {
    if (t.dataset.confirm) { save = resetSave(); setMuted(false); setMusicMuted(false); sfx('click'); screenMenu(); return; }
    t.dataset.confirm = '1'; t.textContent = 'Appuie encore pour confirmer'; return;
  }
  if (t.dataset.level) {
    const id = t.dataset.level === 'bonus' ? 'bonus' : Number(t.dataset.level);
    const locked = id === 'bonus' ? save.unlocked < BONUS_LEVEL.unlockAfter + 1 : id > save.unlocked;
    if (locked) { sfx('deny'); return; }
    sfx('click');
    startBattle(id);
    return;
  }
  if (t.dataset.buy) {
    const u = UPGRADES.find((x) => x.id === t.dataset.buy);
    const lvl = save.up[u.id] || 0;
    const cost = upgradeCost(u, lvl);
    if (lvl >= u.max || save.coins < cost) { sfx('deny'); return; }
    save.coins -= cost;
    save.up[u.id] = lvl + 1;
    persist(); sfx('buy'); screenUpgrades(); return;
  }
  if (t.dataset.pick) { save.hero = t.dataset.pick; persist(); sfx('click'); screenHeroes(); return; }
  if (t.dataset.unlock) {
    const h = HEROES[t.dataset.unlock];
    if (save.coins < h.cost) { sfx('deny'); return; }
    save.coins -= h.cost; save.heroes.push(h.id); save.hero = h.id; persist(); sfx('buy'); screenHeroes();
  }
});

// ------------------------------------------------------------------ combat : mise en place

function buildControls(bonus) {
  els.battle.classList.toggle('bonus', bonus);
  els.pad.allies.innerHTML = '';
  els.pad.specials.innerHTML = '';
  allyButtons = [];
  specialButtons = [];
  if (bonus) return;
  ALLY_ORDER.forEach((id, i) => {
    const a = ALLIES[id];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ctl ally';
    b.setAttribute('aria-label', `Invoquer ${a.nom}, ${a.cost} biscuits`);
    b.innerHTML = `<span class="lbl">${a.court}</span><img src="${iconURL(id, 72)}" alt="" /><span class="cost">${a.cost}</span><kbd>${i + 1}</kbd><span class="cdfill"></span><span class="cdtxt"></span>`;
    bindPress(b, () => doSummon(id));
    els.pad.allies.appendChild(b);
    allyButtons.push({ id, el: b, fill: b.querySelector('.cdfill'), txt: b.querySelector('.cdtxt'), state: '' });
  });
  SPECIALS.forEach((s, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `ctl special s${i + 1}`;
    b.setAttribute('aria-label', `Attaque spéciale : ${s.nom}`);
    b.innerHTML = `<span class="lbl">${s.court}</span><img src="${iconURL(s.id, 72)}" alt="" /><kbd>${s.key.toUpperCase()}</kbd><span class="cdfill"></span><span class="cdtxt"></span>`;
    bindPress(b, () => doSpecial(i));
    els.pad.specials.appendChild(b);
    specialButtons.push({ el: b, fill: b.querySelector('.cdfill'), txt: b.querySelector('.cdtxt'), state: '' });
  });
}

function bindPress(el, fn) {
  el.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    initAudio();
    el.classList.add('down');
    fn();
  });
  const up = () => el.classList.remove('down');
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', up);
  el.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); fn(); }
  });
  el.addEventListener('contextmenu', (ev) => ev.preventDefault());
}

function doSummon(id) {
  if (!game || paused || game.mode !== 'battle') return;
  const ok = game.summon(id);
  const btn = allyButtons.find((b) => b.id === id);
  if (!ok && btn) { btn.el.classList.remove('shake'); void btn.el.offsetWidth; btn.el.classList.add('shake'); sfx('deny'); }
}

function doSpecial(i) {
  if (!game || paused || game.mode !== 'battle') return;
  const ok = game.useSpecial(i);
  const btn = specialButtons[i];
  if (!ok && btn) { btn.el.classList.remove('shake'); void btn.el.offsetWidth; btn.el.classList.add('shake'); sfx('deny'); }
}

function startBattle(levelId) {
  initAudio();
  currentLevel = levelId;
  resultShown = false;
  paused = false;
  const bonus = levelId === 'bonus';
  game = bonus
    ? new GiftRun({ heroId: save.hero, upgrades: save.up })
    : new Battle({ levelId, heroId: save.hero, upgrades: save.up });
  els.screen.classList.add('hidden');
  els.battle.classList.remove('hidden');
  els.modal.classList.add('hidden');
  buildControls(bonus);
  playTrack(bonus ? 'bonus' : 'battle');
  duckMusic(false);
  renderer.worldW = game.worldW;
  hud.heroName.textContent = HEROES[save.hero].nom;
  layout();
  renderer.updateCamera(game, 0, true);
  els.banner.style.opacity = 0;
  els.tip.classList.add('hidden');
  els.heroDown.classList.add('hidden');
  tipIdx = -1;
  muteButtonState();
  drag = null;
}

// ------------------------------------------------------------------ disposition adaptative

function layout() {
  if (els.battle.classList.contains('hidden')) return;
  const W = window.innerWidth;
  const H = window.innerHeight;
  const aw = els.stage.clientWidth || W;
  const ah = els.stage.clientHeight || H;
  const worldW = game ? game.worldW : WORLD_W;
  const viewW = Math.max(400, Math.min(worldW, (VIEW_H * aw) / ah));
  const cssH = Math.min(ah, (aw * VIEW_H) / viewW);
  const cssW = (cssH * viewW) / VIEW_H;
  renderer.resize(viewW, Math.round(cssW), Math.round(cssH));
  if (game) renderer.updateCamera(game, 0, true);
}

window.addEventListener('resize', layout);
window.addEventListener('orientationchange', () => setTimeout(layout, 120));
if (window.visualViewport) window.visualViewport.addEventListener('resize', layout);

// ------------------------------------------------------------------ caméra : glisser, carte, repères

let drag = null;
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));

function frontX() {
  if (!game || !game.enemies.length) return SAUCER_X - SAUCER_HW;
  return game.enemies.reduce((m, e) => Math.min(m, e.x), 99999);
}

function hotHit(rect, vx, vy) {
  return rect && vx >= rect.x && vx <= rect.x + rect.w && vy >= rect.y && vy <= rect.y + rect.h;
}

els.cv.addEventListener('pointerdown', (ev) => {
  if (!game || game.mode !== 'battle' || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
  initAudio();
  drag = { id: ev.pointerId, sx: ev.clientX, sy: ev.clientY, cam0: renderer.cam, moved: false };
  try { els.cv.setPointerCapture(ev.pointerId); } catch { /* ignore */ }
});

els.cv.addEventListener('pointermove', (ev) => {
  if (!drag || drag.id !== ev.pointerId || !game) return;
  const dx = ev.clientX - drag.sx;
  if (!drag.moved && Math.abs(dx) < 8) return;
  if (!drag.moved) { drag.moved = true; renderer.dragging = true; }
  renderer.manualCam = clampN(drag.cam0 - dx / (renderer.cssScale || 1), 0, renderer.maxCam);
  renderer.manualT = 5;
});

function endDrag(ev) {
  if (!drag || drag.id !== ev.pointerId) return;
  const d = drag;
  drag = null;
  renderer.dragging = false;
  if (d.moved || !game || ev.type === 'pointercancel') return;
  const r = els.cv.getBoundingClientRect();
  const k = renderer.cssScale || 1;
  const vx = (ev.clientX - r.left) / k;
  const vy = (ev.clientY - r.top) / k;
  if (hotHit(renderer.hot.left, vx, vy)) renderer.panTo(WORKSHOP_EDGE + renderer.viewW * 0.3, 6);
  else if (hotHit(renderer.hot.right, vx, vy)) renderer.panTo(Math.min(frontX(), SAUCER_X) - renderer.viewW * 0.25, 6);
}
els.cv.addEventListener('pointerup', endDrag);
els.cv.addEventListener('pointercancel', endDrag);

els.cv.addEventListener('wheel', (ev) => {
  if (!game || game.mode !== 'battle') return;
  ev.preventDefault();
  const d = Math.abs(ev.deltaX) > Math.abs(ev.deltaY) ? ev.deltaX : ev.deltaY;
  renderer.panBy(d / (renderer.cssScale || 1), 5);
}, { passive: false });

const radarEl = $('#radar');
let radarDrag = false;
function radarPan(ev) {
  if (!game || game.mode !== 'battle') return;
  const r = radarEl.getBoundingClientRect();
  renderer.panTo(renderer.radarToWorld(ev.clientX - r.left), 6);
}
radarEl.addEventListener('pointerdown', (ev) => {
  ev.preventDefault();
  initAudio();
  radarDrag = true;
  try { radarEl.setPointerCapture(ev.pointerId); } catch { /* ignore */ }
  radarPan(ev);
});
radarEl.addEventListener('pointermove', (ev) => { if (radarDrag) radarPan(ev); });
for (const type of ['pointerup', 'pointercancel']) radarEl.addEventListener(type, () => { radarDrag = false; });
$('#btn-recenter').addEventListener('click', () => { initAudio(); sfx('click'); renderer.recenter(); });

// ------------------------------------------------------------------ entrées

function setMove(dir, on) {
  if (!game) return;
  if (dir < 0) game.input.left = on;
  else game.input.right = on;
  const btn = dir < 0 ? $('#btn-left') : $('#btn-right');
  btn.classList.toggle('down', on);
}

function clearInputs() {
  if (game) { game.input.left = false; game.input.right = false; }
  $('#btn-left').classList.remove('down');
  $('#btn-right').classList.remove('down');
  keys.clear();
}

const keys = new Set();

for (const [id, dir] of [['#btn-left', -1], ['#btn-right', 1]]) {
  const el = $(id);
  el.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    initAudio();
    try { el.setPointerCapture(ev.pointerId); } catch { /* ignore */ }
    setMove(dir, true);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    el.addEventListener(type, () => setMove(dir, keys.has(dir < 0 ? 'left' : 'right')));
  }
  el.addEventListener('contextmenu', (ev) => ev.preventDefault());
}

const KEYMAP = {
  arrowleft: 'left', q: 'left', arrowright: 'right', d: 'right',
};

window.addEventListener('keydown', (ev) => {
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (!game || els.battle.classList.contains('hidden')) return;
  const k = ev.key.toLowerCase();
  if (KEYMAP[k]) {
    ev.preventDefault();
    initAudio();
    keys.add(KEYMAP[k]);
    setMove(KEYMAP[k] === 'left' ? -1 : 1, true);
    return;
  }
  if (ev.repeat) return;
  if (k === 'p' || k === 'escape') { ev.preventDefault(); togglePause(); return; }
  if (k === 'm') { toggleMusic(); return; }
  if (k === 's') { toggleMute(); return; }
  if (k === 'c') { renderer.recenter(); return; }
  if (paused) return;
  if (['1', '2', '3', '4'].includes(k)) { ev.preventDefault(); initAudio(); doSummon(ALLY_ORDER[Number(k) - 1]); return; }
  const si = SPECIALS.findIndex((s) => s.key === k);
  if (si >= 0) { ev.preventDefault(); initAudio(); doSpecial(si); }
});

window.addEventListener('keyup', (ev) => {
  const k = KEYMAP[ev.key.toLowerCase()];
  if (!k) return;
  keys.delete(k);
  setMove(k === 'left' ? -1 : 1, false);
});

window.addEventListener('blur', () => { clearInputs(); if (game && !paused && game.state === 'playing') togglePause(true); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game && !paused && game.state === 'playing') { clearInputs(); togglePause(true); }
});
document.addEventListener('gesturestart', (e) => e.preventDefault());
els.battle.addEventListener('contextmenu', (e) => e.preventDefault());

function muteButtonState() {
  $('#btn-mute').classList.toggle('muted', isMuted());
  $('#btn-mute').setAttribute('aria-label', isMuted() ? 'Activer les effets sonores' : 'Couper les effets sonores');
  $('#btn-mute').setAttribute('aria-pressed', String(!isMuted()));
  $('#btn-music').classList.toggle('muted', isMusicMuted());
  $('#btn-music').setAttribute('aria-label', isMusicMuted() ? 'Activer la musique' : 'Couper la musique');
  $('#btn-music').setAttribute('aria-pressed', String(!isMusicMuted()));
}

function toggleMute() {
  initAudio();
  save.muted = !isMuted();
  setMuted(save.muted);
  persist();
  muteButtonState();
  sfx('click');
}

function toggleMusic() {
  initAudio();
  save.musicMuted = !isMusicMuted();
  setMusicMuted(save.musicMuted);
  persist();
  muteButtonState();
  sfx('click');
}

$('#btn-mute').addEventListener('click', toggleMute);
$('#btn-music').addEventListener('click', toggleMusic);
$('#btn-pause').addEventListener('click', () => { initAudio(); sfx('click'); togglePause(); });

function togglePause(force) {
  if (!game || game.state !== 'playing' || resultShown) return;
  paused = force === undefined ? !paused : force;
  duckMusic(paused);
  if (paused) {
    clearInputs();
    els.modal.innerHTML = `<div class="panel" role="dialog" aria-label="Pause">
      <h2>Pause</h2>
      <p>Le festin peut attendre un instant…</p>
      <div class="btns">
        <button class="btn green big" data-m="resume" type="button">Reprendre</button>
        <button class="btn" data-m="retry" type="button">Recommencer</button>
        <button class="btn" data-m="quit" type="button">Quitter le niveau</button>
      </div></div>`;
    els.modal.classList.remove('hidden');
  } else {
    els.modal.classList.add('hidden');
  }
}

els.modal.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-m]');
  if (!t) return;
  initAudio();
  sfx('click');
  const a = t.dataset.m;
  if (a === 'resume') togglePause(false);
  else if (a === 'retry') startBattle(currentLevel);
  else if (a === 'quit') { currentScreen = 'levels'; go('levels'); }
  else if (a === 'next') startBattle(currentLevel + 1);
  else if (a === 'upgrades') { backTarget = 'levels'; currentScreen = 'upgrades'; screenUpgrades(); }
  else if (a === 'menu') { currentScreen = 'levels'; go('levels'); }
});

// ------------------------------------------------------------------ résultats

function finishBattle() {
  resultShown = true;
  clearInputs();
  const r = game.result();
  const bonus = game.mode === 'bonus';
  let record = false;
  save.coins += r.coins;
  if (bonus) {
    if (r.coins > save.bonusBest) { save.bonusBest = r.coins; record = true; }
  } else if (r.won) {
    save.unlocked = Math.min(LEVELS.length, Math.max(save.unlocked, currentLevel + 1));
    save.stars[currentLevel] = Math.max(save.stars[currentLevel] || 0, r.stars);
  }
  persist();
  const last = !bonus && currentLevel === LEVELS.length;
  let title; let text;
  if (bonus) { title = 'Bien joué !'; text = record ? 'Nouveau record de cadeaux !' : 'Quelle belle récolte de cadeaux !'; }
  else if (r.bySaucer) { title = 'Soucoupe détruite !'; text = "Victoire éclair : la Soucoupe-Mère explose en feu d'artifice et les aliens s'enfuient. Le festin est sauvé !"; }
  else if (r.won) { title = 'Victoire !'; text = last ? "Le Roi Camembot est battu : le Pôle Nord est sauvé et le festin aussi !" : "Le festin de lasagnes est sauvé !"; }
  else { title = 'Défaite…'; text = "Les aliens ont emporté le festin. Dépense tes pièces dans l'atelier d'améliorations, puis retente ta chance plus fort !"; }
  const stars = r.won && !bonus ? `<div class="big-stars">${starsHTML(r.stars, 54)}</div>` : '';
  const detail = bonus ? `${game.collected} cadeaux attrapés`
    : r.bySaucer ? `Pièces : ${r.base} (aliens) + ${r.bonus} (niveau et étoiles) + ${r.saucerBonus} (bonus soucoupe)`
      : r.won ? `Pièces : ${r.base} (aliens) + ${r.bonus} (niveau et étoiles)` : `Pièces de consolation : ${r.coins}`;
  const lost = !bonus && !r.won;
  const next = !bonus && r.won && currentLevel < LEVELS.length
    ? '<button class="btn green big" data-m="next" type="button">Niveau suivant</button>' : '';
  els.modal.innerHTML = `<div class="panel" role="dialog" aria-label="${title}">
    <h2 class="${r.won ? 'win' : 'lose'}">${title}</h2>
    ${stars}
    <p>${text}</p>
    <div class="gain"><img src="${iconURL('coin', 48)}" alt="" />+${r.coins}</div>
    <div class="sub-gain">${detail}</div>
    <div class="btns">
      ${next}
      ${lost ? '<button class="btn green big" data-m="upgrades" type="button">Acheter des améliorations</button>' : ''}
      <button class="btn ${next || lost ? '' : 'green'}" data-m="retry" type="button">${r.won ? 'Rejouer' : 'Réessayer'}</button>
      ${lost ? '' : '<button class="btn" data-m="upgrades" type="button">Améliorations</button>'}
      <button class="btn" data-m="menu" type="button">Choisir un niveau</button>
    </div></div>`;
  els.modal.classList.remove('hidden');
}

// ------------------------------------------------------------------ interface en combat

const TIPS = [
  { at: 1, dur: 6, text: coarse ? 'Maintiens ◀ ▶ pour déplacer ton héros. Il attaque tout seul !' : 'Déplace ton héros avec ← → ou Q D. Il attaque tout seul !' },
  { at: 9, dur: 7, text: coarse ? 'Touche un allié en bas pour l\'invoquer (il coûte des biscuits).' : 'Invoque des alliés avec les boutons du bas ou les touches 1 à 4.' },
  { at: 18, dur: 7, text: 'Les attaques spéciales brillent quand elles sont prêtes : utilise-les !' },
  { at: 27, dur: 7, text: coarse ? 'Le terrain est long : glisse le doigt ou touche la carte en haut pour regarder plus loin.' : 'Le terrain est long : glisse à la souris, utilise la molette ou clique sur la carte en haut.' },
  { at: 36, dur: 8, text: 'À droite, la Soucoupe-Mère est attaquable : une très grosse poussée de tes alliés peut la détruire !' },
];
let tipIdx = -1;
const cache = {};
function setText(key, el, val) {
  if (cache[key] !== val) { cache[key] = val; el.textContent = val; }
}
function setWidth(key, el, pct) {
  const v = Math.round(pct * 2) / 2;
  if (cache[key] !== v) { cache[key] = v; el.style.width = `${v}%`; }
}

function updateHud() {
  const g = game;
  const h = g.hero;
  setText('bisc', hud.biscuits, g.mode === 'battle' ? String(Math.floor(g.biscuits)) : String(g.coins));
  if (g.mode === 'battle') {
    setWidth('ws', hud.workshop, (g.workshop.hp / g.workshop.max) * 100);
    setText('wst', hud.workshopTxt, String(Math.ceil(g.workshop.hp)));
    setWidth('hero', hud.hero, h.dead ? 0 : (h.hp / h.max) * 100);
    setText('herot', hud.heroTxt, h.dead ? 'K.O.' : String(Math.ceil(h.hp)));
    const w = g.waveLabel;
    setText('wave', hud.wave, `Vague ${w.n}/${w.total}`);
    setWidth('prog', hud.progress, g.progress * 100);
    setText('progt', hud.progressTxt, `${Math.round(g.progress * 100)} %`);
    for (const b of allyButtons) {
      const def = ALLIES[b.id];
      const cd = g.summonCd[b.id];
      const poor = g.biscuits < def.cost;
      const st = `${cd > 0 ? 'c' : ''}${poor ? 'p' : ''}`;
      if (b.state !== st) {
        b.state = st;
        b.el.classList.toggle('poor', poor);
        b.el.classList.toggle('cooling', cd > 0);
      }
      b.el.style.setProperty('--cd', (cd / def.cd).toFixed(2));
      if (cd > 0) setText(`ab${b.id}`, b.txt, String(Math.ceil(cd)));
    }
    specialButtons.forEach((b, i) => {
      const cd = g.specCd[i];
      const st = cd > 0 ? 'c' : 'r';
      if (b.state !== st) {
        b.state = st;
        b.el.classList.toggle('cooling', cd > 0);
        b.el.classList.toggle('ready', cd <= 0 && !h.dead);
      }
      b.el.style.setProperty('--cd', (cd / g.specCdMax[i]).toFixed(2));
      if (cd > 0) setText(`sp${i}`, b.txt, String(Math.ceil(cd)));
    });
  } else {
    setWidth('hero', hud.hero, (g.timeLeft / g.duration) * 100);
    setText('herot', hud.heroTxt, `${Math.ceil(g.timeLeft)} s`);
    hud.heroName.textContent = 'Temps';
  }
  const manual = renderer.manual && g.mode === 'battle';
  if (cache.recenter !== manual) { cache.recenter = manual; $('#btn-recenter').classList.toggle('hidden', !manual); }
  const b = g.banner;
  if (b.t > 0) {
    els.bannerText.textContent = b.text;
    els.bannerSub.textContent = b.sub;
    els.banner.style.opacity = Math.min(1, b.t / 0.4, (2.4 - b.t) / 0.2 + 0.2);
  } else els.banner.style.opacity = 0;

  if (g.mode === 'battle' && g.levelId === 1) {
    const idx = g.state !== 'playing' ? -1 : TIPS.findIndex((t) => g.t >= t.at && g.t < t.at + t.dur);
    if (idx !== tipIdx) {
      tipIdx = idx;
      if (idx >= 0) { els.tip.textContent = TIPS[idx].text; els.tip.classList.remove('hidden'); } else els.tip.classList.add('hidden');
    }
  }
  if (g.mode === 'battle' && h.dead && g.state === 'playing') {
    els.heroDown.textContent = `${HEROES[save.hero].nom} se repose… retour dans ${Math.ceil(h.respawn)} s`;
    els.heroDown.classList.remove('hidden');
  } else els.heroDown.classList.add('hidden');
}

// ------------------------------------------------------------------ boucle principale

function handleEvent(e) {
  if (e === 'win' || e === 'lose') {
    if (isMusicMuted()) sfx(e);
    else playJingle(e === 'win' ? 'victory' : 'defeat', { delay: game.winKind === 'saucer' ? 1.1 : 0.05, then: 'menu' });
    return;
  }
  if (e === 'boss' && game.mode === 'battle' && game.level.boss && game.waveIdx === game.level.waves.length - 1) playTrack('boss');
  sfx(e);
}

let last = performance.now();
let acc = 0;
const STEP = 1 / 60;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!game || els.battle.classList.contains('hidden')) return;
  if (!paused) {
    acc += dt * TIME_SCALE;
    let guard = 0;
    while (acc >= STEP && guard++ < 40) {
      game.update(STEP);
      acc -= STEP;
    }
    for (const e of game.ev) handleEvent(e);
    game.ev.length = 0;
  }
  renderer.updateCamera(game, dt);
  renderer.draw(game, paused ? 0 : dt);
  updateHud();
  if (!resultShown && game.state !== 'playing' && game.endT > (game.state === 'won' ? (game.winKind === 'saucer' ? 3.8 : 1.8) : 1.3)) finishBattle();
}
requestAnimationFrame(frame);

// poignée de test (lecture seule) pour les tests automatisés
window.__festin = {
  get game() { return game; },
  get save() { return save; },
  get renderer() { return renderer; },
  audio: { audioState, musicStatus, renderOffline, trackNames, isMusicMuted, isMuted },
};

go('menu');
