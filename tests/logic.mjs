// Tests de logique sans navigateur : équilibrage, soucoupe-mère, taille du terrain, partitions musicales.
// Usage : npm run test:logic
import {
  LEVELS, WORLD_W, WORKSHOP_EDGE, SAUCER_X, SAUCER_HW, ADVANCE_LIMIT, SPAWN_X,
} from '../src/data.js';
import { Battle } from '../src/engine.js';
import { TRACKS, JINGLES } from '../src/tracks.js';
import { compileTrack } from '../src/music.js';
import {
  seedRandom, uniformUpgrades, playLevel, campaign,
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

console.log('\n== terrain ==');
const OLD_DISTANCE = 900 - 150;
const distance = SAUCER_X - SAUCER_HW - WORKSHOP_EDGE;
check(distance / OLD_DISTANCE >= 1.45 && distance / OLD_DISTANCE <= 1.65, `distance banquet -> soucoupe ${OLD_DISTANCE} -> ${distance} px (+${Math.round((distance / OLD_DISTANCE - 1) * 100)} %)`);
check(WORLD_W >= SAUCER_X + SAUCER_HW && SPAWN_X < SAUCER_X && ADVANCE_LIMIT < SAUCER_X - SAUCER_HW, `largeur du monde ${WORLD_W} px (ancienne : 960), soucoupe et zone d'apparition à l'intérieur`);

console.log('\n== équilibrage : sans amélioration ==');
const none = uniformUpgrades(0);
for (const lv of LEVELS) {
  const wr = winRate(lv.id, none);
  if (lv.id <= 2) check(wr === 1, `niveau ${lv.id} faisable sans amélioration (${Math.round(wr * 100)} % de victoires du robot expert)`);
  else check(wr === 0, `niveau ${lv.id} perdu de façon fiable sans amélioration (${Math.round(wr * 100)} % de victoires du robot expert)`);
}
const casual = (() => { let w = 0; for (let k = 0; k < RUNS; k++) { seedRandom(900 + k); if (playLevel(2, none, { style: 'occasionnel' }).b.state === 'won') w++; } return w / RUNS; })();
check(casual < 1, `niveau 2 déjà tendu pour un joueur distrait (${Math.round(casual * 100)} % de victoires)`);

console.log('\n== équilibrage : avec améliorations ==');
const needed = { 3: 2, 4: 3, 5: 3, 6: 5 };
for (const [lvl, n] of Object.entries(needed)) {
  const wr = winRate(Number(lvl), uniformUpgrades(n));
  check(wr >= 0.8, `niveau ${lvl} gagnable avec les améliorations au niveau ${n} (${Math.round(wr * 100)} % de victoires)`);
}
for (const style of ['defense', 'moyen']) {
  const worst = [];
  for (let k = 0; k < 6; k++) {
    seedRandom(300 + k * 41);
    const r = campaign({ style });
    worst.push(r.reached > LEVELS.length ? Math.max(...Object.values(r.rows.reduce((m, x) => { m[x.level] = x.try; return m; }, {}))) : 99);
  }
  check(Math.max(...worst) <= 6, `campagne « ${style} » terminée avec achats réguliers, au plus ${Math.max(...worst)} essais sur un même niveau (sans grind)`);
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
  const b = playLevel(1, uniformUpgrades(6), { style: 'poussee' }).b;
  console.log(`  info  poussée de niveau 1, améliorations 6 : soucoupe ${b.winKind === 'saucer' ? 'détruite' : `à ${Math.round((b.saucer.hp / b.saucer.max) * 100)} % de ses PV`}`);
}

console.log('\n== partitions musicales ==');
for (const def of [...Object.values(TRACKS), ...Object.values(JINGLES)]) {
  let ok = true; let info = '';
  try {
    const c = compileTrack(def);
    info = `${c.total} pas, ${c.count} événements, ${((c.total * 60) / def.bpm / 4).toFixed(1)} s`;
    ok = c.count > 50 || !def.loop;
  } catch (e) { ok = false; info = e.message; }
  check(ok, `${def.id} (« ${def.titre} », ${def.bpm} pulsations/min) : ${info}`);
}

console.log(failures ? `\n${failures} vérification(s) en échec` : '\nToutes les vérifications logiques sont passées');
process.exit(failures ? 1 : 0);
