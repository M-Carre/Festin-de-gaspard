// Outils de simulation sans interface : un joueur « robot » affronte les niveaux du moteur de jeu.
import { Battle } from '../src/engine.js';
import {
  LEVELS, UPGRADES, UPGRADE_BY_ID, upgradeCost, SAUCER_X, SAUCER_HW, SKILLS, ownedSkills,
} from '../src/data.js';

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

  const skill = (id) => { const i = b.skills.indexOf(id); return i >= 0 ? b.useSpecial(i) : false; };
  const tanks = foes.filter((e) => e.id === 'chou' || e.id === 'boss').length;
  const near = foes.filter((e) => e.x < h.x + 500).length;
  const push = style === 'poussee';
  if (casual) {
    if (foes.length && Math.random() < 0.5) b.summon(Math.random() < 0.6 ? 'lutin' : 'canard');
    if (near >= 6 && Math.random() < 0.2) skill('tarte');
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
  if (near >= 4 || (push && !b.saucer.dead && h.x > SAUCER_X - 420)) skill('tarte');
  if (near >= 6 || tanks) skill('blizzard');
  if (near >= 8 || foes.some((e) => e.id === 'boss') || (push && h.x > SAUCER_X - 420)) skill('cadeaux');
  if (b.allies.some((a) => a.hp < a.max * 0.5) || h.hp < h.max * 0.5) skill('chant');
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

// Ordre d'achat d'un joueur raisonnable. Un identifiant répété = niveau suivant de la même amélioration.
const PRIORITY = [
  'slots', 'unlock_blizzard', 'sent_slots', 'weapon', 'biscuit', 'ally_canard_dmg', 'sent_slots', 'unlock_cadeaux', 'slots',
  'ally_renne_hp', 'weapon', 'atelier', 'ally_canard_hp', 'sent_slots', 'sent_dmg', 'heroHp', 'sp_tarte', 'ally_lutin_dmg',
  'gardien', 'ally_renne_dmg', 'sent_slots', 'weapon', 'biscuit', 'ally_cochon_hp', 'ally_cochon_dmg', 'sent_dmg', 'gardien',
  'panier', 'sp_blizzard', 'ally_lutin_hp', 'cd_cut', 'heroThrow', 'sp_cadeaux', 'ally_discount',
];
export const BUY_ORDER = (() => {
  const out = [...PRIORITY];
  for (const u of UPGRADES) {
    const have = out.filter((x) => x === u.id).length;
    for (let k = have; k < u.max; k++) out.push(u.id);
  }
  return out;
})();

function available(def, save) {
  if (def.id.startsWith('sp_') && !ownedSkills(save.up).includes(def.skill)) return false;
  if (def.id === 'slots' && (save.up.slots || 0) >= 1 && ownedSkills(save.up).length < (save.up.slots || 0) + 2) return false;
  return true;
}

const levelOf = (save, id) => save.up[id] || 0;
function buy(save, u) {
  save.coins -= upgradeCost(u, levelOf(save, u.id));
  save.up[u.id] = levelOf(save, u.id) + 1;
}

// Candidats dans l'ordre de priorité : chaque occurrence d'un identifiant vaut pour son niveau.
function pending(save) {
  const seen = {};
  const out = [];
  BUY_ORDER.forEach((id, i) => {
    const k = seen[id] || 0;
    seen[id] = k + 1;
    const u = UPGRADE_BY_ID[id];
    if (levelOf(save, id) === k && k < u.max && available(u, save)) out.push({ u, i });
  });
  return out;
}

// strategie 'focus' : suit l'ordre de priorité ; 'dispersion' : le joueur répartit ses pièces sur tout (niveau le plus bas d'abord).
export function spend(save, strategy = 'focus') {
  let bought = true;
  while (bought) {
    bought = false;
    const uniq = pending(save);
    if (strategy === 'dispersion') {
      const all = UPGRADES.filter((u) => levelOf(save, u.id) < u.max && available(u, save)).map((u) => ({ u, i: BUY_ORDER.indexOf(u.id) }));
      all.sort((a, b) => levelOf(save, a.u.id) - levelOf(save, b.u.id) || a.i - b.i);
      for (const { u } of all) {
        if (save.coins >= upgradeCost(u, levelOf(save, u.id))) { buy(save, u); bought = true; break; }
      }
    } else {
      for (const { u } of uniq.slice(0, 5)) {
        if (save.coins >= upgradeCost(u, levelOf(save, u.id))) { buy(save, u); bought = true; break; }
      }
    }
  }
}

// Campagne complète : un joueur dépense toutes ses pièces à chaque échec ou victoire.
export function campaign({ style = 'defense', maxTries = 12, strategy = 'focus' } = {}) {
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
      spend(save, strategy);
    }
    totalTries += tries;
    if (!won) return { rows, reached: lv.id, totalTries, save };
  }
  return { rows, reached: LEVELS.length + 1, totalTries, save };
}
