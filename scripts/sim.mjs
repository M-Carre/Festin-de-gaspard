// Simulation sans interface de l'équilibrage (« npm run sim »).
//   node scripts/sim.mjs               tableau : niveaux x niveaux d'amélioration (robot expert)
//   node scripts/sim.mjs campagne      campagne complète avec achats réalistes
//   node scripts/sim.mjs soucoupe      poussée vers la soucoupe-mère
import { LEVELS } from '../src/data.js';
import {
  seedRandom, uniformUpgrades, playLevel, campaign,
} from './simlib.mjs';

const mode = process.argv[2] || 'tableau';
const RUNS = Number(process.env.RUNS || 4);

function cell(levelId, up, style) {
  let wins = 0; let saucer = 0; let hp = 0; let time = 0; let sdmg = 0;
  for (let k = 0; k < RUNS; k++) {
    seedRandom(1000 * levelId + 17 * k + 3);
    const { b, time: t } = playLevel(levelId, up, { style });
    if (b.state === 'won') wins++;
    if (b.winKind === 'saucer') saucer++;
    hp += b.workshop.hp / b.workshop.max;
    sdmg += 1 - b.saucer.hp / b.saucer.max;
    time += t;
  }
  return `${wins}/${RUNS}${saucer ? `(S${saucer})` : ''} ${Math.round((hp / RUNS) * 100)}% ${Math.round(time / RUNS)}s sc-${Math.round((sdmg / RUNS) * 100)}%`;
}

if (mode === 'tableau' || mode === 'soucoupe') {
  const styles = mode === 'soucoupe' ? ['poussee'] : [process.argv[3] || 'defense'];
  const ups = mode === 'soucoupe' ? [0, 2, 4, 6] : [0, 1, 2, 3, 4, 5, 6];
  console.log(`${RUNS} parties par case. Format : victoires/parties(S = soucoupe détruite) PV atelier moyens, durée.`);
  for (const style of styles) {
    for (const n of ups) {
      const up = uniformUpgrades(n);
      const row = LEVELS.map((lv) => `N${lv.id}:${cell(lv.id, up, style)}`).join('  ');
      console.log(`${style.padEnd(11)} amél. niv.${n}  ${row}`);
    }
  }
} else if (mode === 'campagne') {
  const style = process.argv[3] || 'defense';
  const N = Number(process.env.CAMPAGNES || 5);
  const tot = [];
  for (let k = 0; k < N; k++) {
    seedRandom(77 + k * 131);
    const r = campaign({ style, strategy: process.env.STRATEGIE || 'focus' });
    const per = {};
    for (const row of r.rows) per[row.level] = row.try;
    tot.push(per);
    console.log(`campagne ${k + 1} (${style}) : ${r.reached > LEVELS.length ? 'terminée' : `bloquée au niveau ${r.reached}`}, essais par niveau : ${Object.entries(per).map(([l, t]) => `N${l}=${t}`).join(' ')}`);
  }
}
