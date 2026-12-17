// Outils de simulation sans interface : un joueur « robot » affronte les niveaux du moteur de jeu.
import { Battle } from '../src/engine.js';
import { LEVELS, UPGRADES, upgradeCost, SAUCER_X, SAUCER_HW } from '../src/data.js';

export function seedRandom(seed) {
  let a = seed >>> 0;
  Math.random = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function uniformUpgrades(n) {
  const up = {};
  for (const u of UPGRADES) up[u.id] = Math.min(u.max, n);
  return up;
}

// style : 'defense' (reste devant l'atelier), 'poussee' (marche vers la soucoupe et invoque en masse),
// 'occasionnel' (joueur distrait : peu d'actions)
export function bot(b, style) {
  const foes = b.enemies;
  const h = b.hero;
  const front = foes.reduce((m, e) => Math.min(m, e.x), 9999);
  b.input.left = false;
  b.input.right = false;
  const casual = style === 'occasionnel';
  if (style === 'poussee') {
    const edge = SAUCER_X - SAUCER_HW;
    const allyFront = b.allies.reduce((m, a) => Math.max(m, a.x), 0);
    const want = foes.length ? Math.min(front - 150, edge - 40) : edge - 40;
    const safe = Math.min(want, Math.max(allyFront + 20, 220));
    if (h.x < safe - 10) b.input.right = true;
    else if (h.x > safe + 10) b.input.left = true;
  } else if (foes.length) {
    const want = Math.min(front - 170, 720);
    if (h.x < want - 10) b.input.right = true;
    else if (h.x > want + 10) b.input.left = true;
  } else if (h.x > 230) b.input.left = true;

  const tanks = foes.filter((e) => e.id === 'chou' || e.id === 'boss').length;
  const near = foes.filter((e) => e.x < h.x + 500).length;
  const push = style === 'poussee';
  if (casual) {
    if (foes.length && Math.random() < 0.5) b.summon(Math.random() < 0.6 ? 'lutin' : 'canard');
    if (near >= 6 && Math.random() < 0.2) b.useSpecial(0);
    return;
  }
  if (foes.length || push || b.biscuits > 200) {
    const count = (id) => b.allies.filter((a) => a.id === id).length;
    if (count('renne') < (push ? 4 : 2) && (tanks || push)) b.summon('renne');
    if (count('cochon') < (push ? 2 : 1) && b.allies.length >= 3) b.summon('cochon');
    if (count('canard') < (push ? 6 : 4)) b.summon('canard');
    b.summon('lutin');
    if (b.biscuits > 150) { b.summon('renne'); b.summon('cochon'); }
  }
  if (near >= 4 || (push && !b.saucer.dead && h.x > SAUCER_X - 420)) b.useSpecial(0);
  if (near >= 6 || tanks) b.useSpecial(1);
  if (near >= 8 || foes.some((e) => e.id === 'boss') || (push && h.x > SAUCER_X - 420)) b.useSpecial(2);
}

export function playLevel(levelId, upgrades, { hero = 'gaspard', style = 'defense', maxSeconds = 900 } = {}) {
  const b = new Battle({ levelId, heroId: hero, upgrades, vfx: false });
  const dt = 1 / 60;
  const reaction = style === 'occasionnel' ? 52 : style === 'moyen' ? 36 : 18;
  let frames = 0;
  while (b.state === 'playing' && frames < 60 * maxSeconds) {
    frames++;
    if (frames % reaction === 0) bot(b, style);
    b.update(dt);
  }
  return { b, time: frames * dt };
}

// Ordre d'achat d'un joueur raisonnable (économie, alliés polyvalents, puis héros et spéciales).
export const BUY_ORDER = [
  'biscuit', 'ally_canard', 'ally_renne', 'heroDmg', 'atelier', 'ally_lutin', 'sp_tarte', 'heroHp',
  'ally_cochon', 'sp_blizzard', 'sp_cadeaux',
];

export function spend(save) {
  let bought = true;
  while (bought) {
    bought = false;
    // on achète toujours l'amélioration la moins chère de l'ordre de priorité courant (niveau le plus bas d'abord)
    const cands = BUY_ORDER.map((id, i) => ({ u: UPGRADES.find((x) => x.id === id), i }))
      .filter(({ u }) => (save.up[u.id] || 0) < u.max)
      .sort((a, b) => (save.up[a.u.id] || 0) - (save.up[b.u.id] || 0) || a.i - b.i);
    for (const { u } of cands) {
      const cost = upgradeCost(u, save.up[u.id] || 0);
      if (save.coins >= cost) { save.coins -= cost; save.up[u.id] = (save.up[u.id] || 0) + 1; bought = true; break; }
    }
  }
}

// Campagne complète : un joueur dépense toutes ses pièces à chaque échec ou victoire.
export function campaign({ style = 'defense', maxTries = 12 } = {}) {
  const save = { coins: 0, up: {} };
  const rows = [];
  let totalTries = 0;
  for (const lv of LEVELS) {
    let tries = 0;
    let won = false;
    let lastB = null;
    while (!won && tries < maxTries) {
      tries++;
      const { b } = playLevel(lv.id, save.up, { style });
      lastB = b;
      const r = b.result();
      save.coins += r.coins;
      won = r.won;
      rows.push({ level: lv.id, try: tries, won, coins: r.coins, ws: b.workshop.hp / b.workshop.max, by: b.winKind });
      spend(save);
    }
    totalTries += tries;
    if (!won) return { rows, reached: lv.id, totalTries, save };
  }
  return { rows, reached: LEVELS.length + 1, totalTries, save };
}
