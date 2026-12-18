// Tests de logique sans navigateur : terrain, vitesses, défenses, améliorations, objets, équilibrage, soucoupe-mère, catalogue musical.
// Usage : npm run test:logic
import fs from 'node:fs';
import {
  LEVELS, WORLD_W, WORKSHOP_EDGE, SAUCER_X, SAUCER_HW, ADVANCE_LIMIT, SPAWN_X, HEROES, ALLIES, ENEMIES, UPGRADES, UPGRADE_CATS,
  SENTINEL, ITEMS, ITEM_ORDER, SKILLS, ZONES, ownedSkills, slotCount, sanitizeLoadout, upgradeCost,
} from '../src/data.js';
import { Battle } from '../src/engine.js';
import { JINGLES } from '../src/tracks.js';
import { compileTrack } from '../src/music.js';
import { MORCEAUX } from '../src/catalogue-musique.js';
import {
  seedRandom, playLevel, campaign,
} from '../scripts/simlib.mjs';

let failures = 0;
function check(cond, msg) {
  if (cond) console.log(`  ok   ${msg}`);
  else { failures++; console.log(`  FAIL ${msg}`); }
}

const RUNS = 6;
function winRate(levelId, up, style = 'defense') {
  let wins = 0;
  for (let k = 0; k < RUNS; k++) {
    seedRandom(5000 + levelId * 97 + k * 13);
    if (playLevel(levelId, up, { style }).b.state === 'won') wins++;
  }
  return wins / RUNS;
}


function loseFast(b, frames = 60 * 2) {
  for (let i = 0; i < frames; i++) b.update(1 / 60);
}

console.log('\n== terrain ==');
const OLD_WORLD = 1440;
const OLD_DISTANCE = (OLD_WORLD - 80) - 76 - 150;
const distance = SAUCER_X - SAUCER_HW - WORKSHOP_EDGE;
check(WORLD_W === OLD_WORLD * 2, `largeur du monde ${OLD_WORLD} -> ${WORLD_W} px (x2)`);
check(distance / OLD_DISTANCE >= 2, `distance atelier -> soucoupe ${OLD_DISTANCE} -> ${distance} px (x${(distance / OLD_DISTANCE).toFixed(2)})`);
check(WORLD_W >= SAUCER_X + SAUCER_HW && SPAWN_X < SAUCER_X && ADVANCE_LIMIT < SAUCER_X - SAUCER_HW, 'soucoupe et zone d\'apparition à l\'intérieur du terrain');
check(ZONES.length >= 6 && ZONES[0].from === 0 && ZONES.at(-1).to === WORLD_W && ZONES.every((z, i) => i === 0 || z.from === ZONES[i - 1].to), `${ZONES.length} zones de décor contiguës : ${ZONES.map((z) => z.id).join(', ')}`);

console.log('\n== vitesses (+25 % héros et alliés) ==');
const OLD_SPEED = { gaspard: 150, praline: 245, lutin: 105, canard: 55, renne: 48, cochon: 52 };
for (const id of ['gaspard', 'praline']) check(Math.abs(HEROES[id].speed / OLD_SPEED[id] - 1.25) < 1e-9, `${id} : ${OLD_SPEED[id]} -> ${HEROES[id].speed} px/s`);
for (const id of ['lutin', 'canard', 'renne', 'cochon']) check(Math.abs(ALLIES[id].speed / OLD_SPEED[id] - 1.25) < 1e-9, `${id} : ${OLD_SPEED[id]} -> ${ALLIES[id].speed} px/s`);
check(ENEMIES.radis.speed === 78 && ENEMIES.brocoli.speed === 40 && ENEMIES.chou.speed === 23 && ENEMIES.boss.speed === 17, `vitesses des ennemis inchangées (radis ${ENEMIES.radis.speed}, brocoli ${ENEMIES.brocoli.speed}, chou ${ENEMIES.chou.speed})`);
{
  const b = new Battle({ levelId: 1, vfx: false });
  b.waveIdx = -1; b.gapT = -9999;
  const x0 = b.hero.x;
  b.input.right = true;
  for (let i = 0; i < 60; i++) b.update(1 / 60);
  check(Math.abs((b.hero.x - x0) - HEROES.gaspard.speed) < 4, `le héros parcourt vraiment ${Math.round(b.hero.x - x0)} px en 1 s (attendu ${HEROES.gaspard.speed})`);
  b.biscuits = 300; b.summon('lutin');
  const l = b.allies[0]; const lx = l.x;
  for (let i = 0; i < 60; i++) b.update(1 / 60);
  check(Math.abs((l.x - lx) - ALLIES.lutin.speed) < 6, `le lutin parcourt ${Math.round(l.x - lx)} px en 1 s (attendu ${ALLIES.lutin.speed})`);
}

console.log('\n== défenses : bonhommes de neige achetés seulement ==');
{
  const none = new Battle({ levelId: 1, vfx: false });
  check(none.defs.length === 0, 'sans amélioration : aucun bonhomme de neige sur le terrain');
  const withS = new Battle({ levelId: 1, vfx: false, upgrades: { sent_slots: 3 } });
  check(withS.defs.length === 3 && withS.defs.every((d) => d.kind === 'sentinelle'), '3 emplacements achetés : 3 sentinelles');
  const withG = new Battle({ levelId: 1, vfx: false, upgrades: { gardien: 1 } });
  check(withG.defs.length === 1 && withG.defs[0].kind === 'gardien', 'gardien de glace acheté : 1 gardien');
  check(new Battle({ levelId: 1, vfx: false, upgrades: { sent_slots: 4 } }).defs.length === SENTINEL.slots.length, `au plus ${SENTINEL.slots.length} sentinelles`);
  const test = (up) => {
    const b = new Battle({ levelId: 1, vfx: false, upgrades: up });
    b.waveIdx = -1; b.gapT = -9999; b.hero.x = 60;
    const e = b.spawnEnemy('chou', 600);
    e.hp = e.max = 1e6;
    for (let i = 0; i < 150; i++) b.update(1 / 60);
    return { lost: e.max - e.hp, b };
  };
  const base = test({});
  const s = test({ sent_slots: 1 });
  const g = test({ gardien: 1 });
  check(base.lost === 0, 'sans défense, l\'alien hors de portée n\'est pas touché');
  check(s.lost > 0, `une sentinelle blesse l'alien (${Math.round(s.lost)} PV)`);
  check(g.lost > 0, `le gardien de glace blesse l'alien (${Math.round(g.lost)} PV)`);
  const slow = (() => { const b = new Battle({ levelId: 1, vfx: false, upgrades: { gardien: 1 } }); b.waveIdx = -1; b.gapT = -9999; b.hero.x = 60; const e = b.spawnEnemy('chou', 880 + 250); e.hp = e.max = 1e6; for (let i = 0; i < 120; i++) b.update(1 / 60); return e.slowT > 0 || e.slowMul < 1; })();
  check(slow, 'les éclats du gardien ralentissent les aliens');
  check(s.b.defs.every((d) => d.hp === undefined), 'les défenses fixes n\'ont pas de points de vie (jamais blessées)');
  const more = test({ sent_slots: 1, sent_dmg: 4 });
  check(more.lost > s.lost, `les boules de neige durcies font plus de dégâts (${Math.round(s.lost)} -> ${Math.round(more.lost)})`);
}

console.log('\n== améliorations : chaque axe a un effet ==');
{
  const A = (up) => new Battle({ levelId: 1, vfx: false, upgrades: up, loadout: ['tarte', 'blizzard', 'cadeaux'] });
  const b0 = A({});
  check(b0.meleeMul === 1 && A({ weapon: 1 }).meleeMul > 1 && A({ weapon: 3 }).meleeMul > A({ weapon: 2 }).meleeMul, `armes : ×${A({ weapon: 1 }).meleeMul} / ×${A({ weapon: 2 }).meleeMul} / ×${A({ weapon: 3 }).meleeMul}`);
  check(A({ heroHp: 3 }).hero.max > b0.hero.max, 'pelage douillet : PV du héros en hausse');
  check(A({ heroThrow: 3 }).throwMul > b0.throwMul, 'boules dorées : dégâts du lancer en hausse');
  for (const id of ['lutin', 'canard', 'renne', 'cochon']) {
    const hp = A({ [`ally_${id}_hp`]: 3 }); hp.biscuits = 300; hp.summon(id);
    const dm = A({ [`ally_${id}_dmg`]: 3 }); dm.biscuits = 300; dm.summon(id);
    const base = A({}); base.biscuits = 300; base.summon(id);
    check(hp.allies[0].max > base.allies[0].max && dm.allies[0].dmg > base.allies[0].dmg, `${id} : PV ${Math.round(base.allies[0].max)} -> ${Math.round(hp.allies[0].max)}, attaque ${base.allies[0].dmg.toFixed(1)} -> ${dm.allies[0].dmg.toFixed(1)}`);
  }
  check(A({ ally_discount: 1 }).allyCost('renne') === Math.round(ALLIES.renne.cost * 0.8), `livre de recettes : renne ${ALLIES.renne.cost} -> ${A({ ally_discount: 1 }).allyCost('renne')} biscuits (-20 %)`);
  check(A({ atelier: 3 }).workshop.max > b0.workshop.max, 'murs de l\'atelier : PV de l\'atelier en hausse');
  check(A({ panier: 3 }).maxBiscuits > b0.maxBiscuits, `grand panier : capacité ${b0.maxBiscuits} -> ${A({ panier: 3 }).maxBiscuits}`);
  const regen = (up) => { const b = A(up); b.waveIdx = -1; b.gapT = -9999; b.biscuits = 0; loseFast(b, 600); return b.biscuits; };
  check(regen({ biscuit: 4 }) > regen({}), `four plus rapide : ${Math.round(regen({}))} -> ${Math.round(regen({ biscuit: 4 }))} biscuits en 10 s`);
  check(b0.skills.length === 1 && b0.skills[0] === 'tarte', 'au départ : un seul emplacement avec la Tarte de Noël');
  check(A({ slots: 2, unlock_blizzard: 1, unlock_cadeaux: 1 }).skills.length === 3, 'emplacements achetés : 3 compétences emportées');
  check(slotCount({}) === 1 && slotCount({ slots: 1 }) === 2 && slotCount({ slots: 2 }) === 3, 'nombre d\'emplacements 1 / 2 / 3');
  check(ownedSkills({}).join() === 'tarte' && ownedSkills({ unlock_chant: 1 }).includes('chant'), 'les compétences ne sont possédées qu\'une fois achetées');
  check(sanitizeLoadout(['blizzard', 'blizzard', 'cadeaux'], { slots: 2 }).join() === 'tarte', 'un équipement invalide est ramené aux compétences possédées');
  const cdBase = A({ slots: 2, unlock_blizzard: 1 }).specCdMax[1];
  check(A({ slots: 2, unlock_blizzard: 1, cd_cut: 1 }).specCdMax[1] < cdBase, `sablier : recharge ${cdBase.toFixed(1)} -> ${A({ slots: 2, unlock_blizzard: 1, cd_cut: 1 }).specCdMax[1].toFixed(1)} s (-20 %)`);
  check(A({ slots: 2, unlock_blizzard: 1, sp_blizzard: 3 }).specCdMax[1] < cdBase, 'amélioration de compétence : recharge réduite');
  // compétences : effets
  const dmgTarte = (up) => { const b = A(up); b.waveIdx = -1; b.gapT = -9999; b.hero.x = 400; const e = b.spawnEnemy('chou', 700); e.hp = e.max = 1e5; b.specCd.fill(0); b.useSpecial(0); loseFast(b, 90); return e.max - e.hp; };
  check(dmgTarte({}) > 0 && dmgTarte({ sp_tarte: 3 }) > dmgTarte({}), `tarte : ${Math.round(dmgTarte({}))} -> ${Math.round(dmgTarte({ sp_tarte: 3 }))} dégâts (amélioration)`);
  {
    const b = new Battle({ levelId: 1, vfx: false, upgrades: { slots: 1, unlock_chant: 1 }, loadout: ['tarte', 'chant'] });
    b.waveIdx = -1; b.gapT = -9999;
    b.specCd.fill(0); b.hero.hp = 50; const h0 = b.hero.hp;
    check(b.skills[1] === 'chant' && b.useSpecial(1), 'le Chant de Noël est équipable et utilisable');
    loseFast(b, 30);
    check(b.hero.hp > h0, `chant de Noël : le héros est soigné (${Math.round(h0)} -> ${Math.round(b.hero.hp)} PV)`);
  }
  {
    const b = new Battle({ levelId: 1, vfx: false, upgrades: { slots: 1, unlock_blizzard: 1 }, loadout: ['tarte', 'blizzard'] });
    b.waveIdx = -1; b.gapT = -9999;
    const e = b.spawnEnemy('brocoli', 600);
    b.specCd.fill(0); b.useSpecial(1); loseFast(b, 5);
    check(e.freezeT > 0 || e.slowT > 0, 'blizzard : les aliens sont gelés ou ralentis');
  }
  check(UPGRADES.every((u) => UPGRADE_CATS.some((c) => c.id === u.cat)) && UPGRADE_CATS.length === 6, `${UPGRADES.length} améliorations réparties en ${UPGRADE_CATS.length} catégories`);
  check(UPGRADES.every((u) => { for (let l = 0; l < u.max; l++) if (!(upgradeCost(u, l) > 0)) return false; return true; }), 'chaque palier a un prix');
}

console.log('\n== objets consommables ==');
{
  const mk = (items) => { const b = new Battle({ levelId: 1, vfx: false, items }); b.waveIdx = -1; b.gapT = -9999; return b; };
  check(!mk({}).useItem('soin'), 'sans stock, l\'objet est inutilisable');
  const b = mk({ soin: 2, etoile: 1, panier: 1 });
  b.hero.hp = 100; b.biscuits = 10;
  b.biscuits = 10;
  check(b.useItem('soin') && b.hero.hp > 100 && b.items.soin === 1, `chocolat chaud : PV 100 -> ${Math.round(b.hero.hp)}, stock restant ${b.items.soin}`);
  check(!b.useItem('soin'), 'recharge de 20 s entre deux chocolats');
  check(b.useItem('panier') && b.biscuits >= 120, `panier de biscuits : ${Math.round(b.biscuits)} biscuits`);
  b.summon('lutin');
  const l = b.allies[0];
  check(b.useItem('etoile') && b.shieldT > 5, 'étoile protectrice : invincibilité activée');
  const hp0 = l.hp; b.hurt(l, 30);
  check(l.hp === hp0, 'un allié protégé ne perd aucun PV');
  loseFast(b, 60 * 7);
  b.hurt(l, 5);
  check(l.hp < hp0, 'la protection finit après ~6 s');
  check(ITEM_ORDER.every((id) => ITEMS[id].cost > 0 && ITEMS[id].cd > 0), 'objets : prix et recharge définis');
}

console.log('\n== sauvegarde : migration d\'une ancienne partie ==');
{
  const store = {};
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } };
  const { loadSave } = await import('../src/save.js');
  store['festin-de-gaspard-v1'] = JSON.stringify({ coins: 120, unlocked: 4, up: { heroDmg: 4, heroHp: 2, ally_lutin: 3, sp_tarte: 1, atelier: 2 } });
  const sv = loadSave();
  check(sv.ver === 2 && sv.coins === 120 && sv.unlocked === 4, 'progression conservée (pièces, niveaux)');
  check(sv.up.weapon === 2 && sv.up.heroHp === 2 && sv.up.ally_lutin_hp === 3 && sv.up.ally_lutin_dmg === 3 && sv.up.atelier === 2 && sv.up.sp_tarte === 1, 'anciennes améliorations converties vers les nouveaux axes');
  check(sv.up.slots === 2 && sv.loadout.length === 3 && ownedSkills(sv.up).length >= 3, 'les 3 compétences et emplacements de l\'ancienne version sont conservés');
  delete store['festin-de-gaspard-v1'];
  const fresh = loadSave();
  check(fresh.ver === 2 && Object.keys(fresh.up).length === 0 && fresh.loadout.join() === 'tarte', 'nouvelle partie : rien d\'acheté, Tarte de Noël seulement');
}

console.log('\n== équilibrage : sans amélioration ==');
const none = {};
for (const lv of LEVELS) {
  const wr = winRate(lv.id, none);
  if (lv.id <= 2) check(wr === 1, `niveau ${lv.id} faisable sans amélioration (${Math.round(wr * 100)} % de victoires du robot expert)`);
  else check(wr === 0, `niveau ${lv.id} perdu de façon fiable sans amélioration (${Math.round(wr * 100)} % de victoires du robot expert)`);
}
const casual = (() => { let w = 0; for (let k = 0; k < RUNS; k++) { seedRandom(900 + k); if (playLevel(2, none, { style: 'occasionnel' }).b.state === 'won') w++; } return w / RUNS; })();
check(casual < 1, `niveau 2 déjà tendu pour un joueur distrait (${Math.round(casual * 100)} % de victoires)`);

console.log('\n== équilibrage : campagne avec achats réguliers ==');
for (const strategy of ['focus', 'dispersion']) {
  for (const style of ['defense', 'moyen']) {
    const worst = [];
    for (let k = 0; k < 4; k++) {
      seedRandom(300 + k * 41);
      const r = campaign({ style, strategy });
      worst.push(r.reached > LEVELS.length ? Math.max(...Object.values(r.rows.reduce((m, x) => { m[x.level] = x.try; return m; }, {}))) : 99);
    }
    check(Math.max(...worst) <= 6, `campagne « ${style} », achats « ${strategy} » : au plus ${Math.max(...worst)} essais sur un même niveau (sans grind)`);
  }
}
{
  seedRandom(11);
  const b = playLevel(4, none).b;
  const r = b.result();
  check(r.coins >= 40, `une défaite au niveau 4 rapporte encore ${r.coins} pièces (de quoi acheter des améliorations)`);
}

console.log('\n== soucoupe-mère ==');
{
  const b = new Battle({ levelId: 2, vfx: true });
  const s = b.saucer;
  check(s.max === LEVELS[1].saucerHp && s.max >= 6000, `la soucoupe du niveau 2 a ${s.max} PV`);
  check(LEVELS.every((l, i) => i === 0 || l.saucerHp > LEVELS[i - 1].saucerHp), `PV de la soucoupe croissants : ${LEVELS.map((l) => l.saucerHp).join(' / ')}`);
  b.enemies.length = 0;
  b.waveIdx = -1;
  b.gapT = -999;
  const lutin = (() => { b.biscuits = 300; b.summon('lutin'); return b.allies[0]; })();
  lutin.x = ADVANCE_LIMIT - 200;
  for (let i = 0; i < 60 * 14; i++) b.update(1 / 60);
  check(lutin.x >= ADVANCE_LIMIT - 20, `un lutin traverse le terrain jusqu'à la soucoupe (x = ${Math.round(lutin.x)})`);
  check(s.hp < s.max, `un lutin au corps-à-corps abîme la soucoupe (${Math.round(s.max - s.hp)} PV perdus)`);
}
{
  const b = new Battle({ levelId: 3, vfx: true, upgrades: {} });
  b.waveIdx = -1; b.gapT = -9999;
  b.biscuits = 300; b.summon('canard');
  const canard = b.allies[0];
  canard.x = SAUCER_X - SAUCER_HW - 200;
  for (let i = 0; i < 60 * 6; i++) b.update(1 / 60);
  check(b.saucer.hp < b.saucer.max && canard.x < ADVANCE_LIMIT, `un canard tire sur la soucoupe à distance (${Math.round(b.saucer.max - b.saucer.hp)} PV perdus)`);
}
{
  const b = new Battle({ levelId: 3, vfx: true });
  b.waveIdx = -1; b.gapT = -9999;
  b.hero.x = SAUCER_X - SAUCER_HW - 60;
  for (let i = 0; i < 60 * 5; i++) b.update(1 / 60);
  check(b.saucer.hp < b.saucer.max, `le héros attaque la soucoupe (${Math.round(b.saucer.max - b.saucer.hp)} PV perdus)`);
}
{
  const b = new Battle({ levelId: 4, vfx: true });
  for (let i = 0; i < 60 * 6; i++) b.update(1 / 60);
  check(b.waveIdx === 0 && b.enemies.length > 0 && !b.wavesDone, `vague 1 en cours (${b.enemies.length} aliens), il reste ${LEVELS[3].waves.length - 1} vagues à venir`);
  b.biscuits = 300;
  for (const id of ['lutin', 'canard', 'renne', 'cochon']) { b.summonCd[id] = 0; b.summon(id); }
  for (const a of b.allies) a.x = ADVANCE_LIMIT - 20;
  b.enemies.length = 0;
  b.waveQueue.length = 0;
  b.gapT = -9999;
  const far = b.spawnEnemy('chou', 700);
  far.hp = 1e9;
  check(b.enemies.length === 1, 'un alien costaud reste en vie au milieu du terrain pendant la poussée');
  b.saucer.hp = 40;
  b.saucer.reinf = 6;
  for (let i = 0; i < 60 * 20 && b.state === 'playing'; i++) b.update(1 / 60);
  const r = b.result();
  check(b.state === 'won' && b.winKind === 'saucer', 'PV de la soucoupe à 0 : victoire immédiate');
  check(b.waveIdx < LEVELS[3].waves.length - 1 && !b.wavesDone, `la victoire arrive avant la fin des vagues (vague ${b.waveIdx + 1}/${LEVELS[3].waves.length} seulement apparue)`);
  check(b.enemies.length === 0 && b.saucer.dead, 'les aliens encore présents sont balayés');
  check(r.won && r.bySaucer && r.stars === 3 && r.saucerBonus > 0, `bonus festif de victoire éclair : ${r.saucerBonus} pièces, ${r.stars} étoiles`);
  for (let i = 0; i < 60 * 3; i++) b.update(1 / 60);
  check(b.saucer.gone && b.fx.length >= 0 && b.state === 'won', "l'explosion de la soucoupe se déroule puis la soucoupe disparaît");
}
{
  seedRandom(21);
  const b = playLevel(1, { sent_slots: 4, gardien: 2, weapon: 3, biscuit: 4 }, { style: 'poussee' }).b;
  console.log(`  info  poussée de niveau 1, défenses et armes : soucoupe ${b.winKind === 'saucer' ? 'détruite' : `à ${Math.round((b.saucer.hp / b.saucer.max) * 100)} % de ses PV`}`);
}

console.log('\n== jingles ==');
for (const def of Object.values(JINGLES)) {
  let ok = true; let info = '';
  try {
    const c = compileTrack(def);
    info = `${c.total} pas, ${c.count} événements, ${((c.total * 60) / def.bpm / 4).toFixed(1)} s`;
    ok = c.count > 8;
  } catch (e) { ok = false; info = e.message; }
  check(ok, `${def.id} (« ${def.titre} ») : ${info}`);
}

console.log('\n== catalogue de musique classique libre ==');
{
  const ids = new Set(MORCEAUX.map((m) => m.id));
  check(MORCEAUX.length >= 20, `${MORCEAUX.length} morceaux au catalogue (au moins 20 demandés)`);
  check(ids.size === MORCEAUX.length, 'identifiants uniques');
  let totalBytes = 0; let missing = [];
  for (const m of MORCEAUX) {
    const f = `public/${m.fichier}`;
    if (!fs.existsSync(f)) { missing.push(m.id); continue; }
    totalBytes += fs.statSync(f).size;
  }
  check(missing.length === 0, missing.length ? `fichiers manquants : ${missing.join(', ')}` : 'tous les fichiers audio existent dans public/musique');
  check(totalBytes < 60 * 1024 * 1024, `taille totale des morceaux : ${(totalBytes / 1048576).toFixed(1)} Mo`);
  const bad = MORCEAUX.filter((m) => !m.titre || !m.compositeur || !m.licence || !m.source || !m.urlLicence);
  check(bad.length === 0, bad.length ? `champs manquants : ${bad.map((m) => m.id).join(', ')}` : 'chaque morceau indique titre, compositeur, licence, source');
  const nc = MORCEAUX.filter((m) => /\b(NC|ND)\b|NonCommercial|NoDerivs/i.test(m.licence));
  check(nc.length === 0, 'aucune licence NC ou ND');
  const by = MORCEAUX.filter((m) => /\bBY\b/i.test(m.licence) && !m.attribution);
  check(by.length === 0, 'les licences BY ont une mention d\'attribution');
  const credits = fs.existsSync('CREDITS-MUSIQUE.md') ? fs.readFileSync('CREDITS-MUSIQUE.md', 'utf8') : '';
  check(MORCEAUX.every((m) => credits.includes(m.id) || credits.includes(m.titre)), 'CREDITS-MUSIQUE.md cite chaque morceau');
  const shortTitles = MORCEAUX.filter((m) => !m.titreCourt || m.titreCourt.length > 50);
  check(shortTitles.length === 0, 'chaque morceau a un titre court pour le message à l\'écran');
}

console.log(failures ? `\n${failures} vérification(s) en échec` : '\nToutes les vérifications logiques sont passées');
process.exit(failures ? 1 : 0);
