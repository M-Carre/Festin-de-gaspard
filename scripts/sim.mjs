// Simulation sans interface pour vérifier l'équilibrage : un joueur « robot » affronte chaque niveau.
import { Battle } from '../src/engine.js';
import { LEVELS, UPGRADES, upgradeCost } from '../src/data.js';

function playLevel(levelId, upgrades, heroId = 'gaspard', skill = 1, casual = false) {
  const b = new Battle({ levelId, heroId, upgrades, vfx: false });
  const dt = 1 / 60;
  let frames = 0;
  const reaction = Math.round(18 / skill);
  while (b.state === 'playing' && frames < 60 * 600) {
    frames++;
    if (frames % reaction === 0) bot(b, casual);
    b.update(dt);
  }
  return { b, time: frames * dt };
}

function bot(b, casual = false) {
  const foes = b.enemies;
  const h = b.hero;
  const front = foes.reduce((m, e) => Math.min(m, e.x), 999);
  b.input.left = false;
  b.input.right = false;
  if (foes.length) {
    const want = Math.min(front - 170, 520);
    if (h.x < want - 10) b.input.right = true;
    else if (h.x > want + 10) b.input.left = true;
  } else if (h.x > 230) b.input.left = true;

  const nearBig = foes.filter((e) => e.x < 700);
  const tanks = foes.filter((e) => e.id === 'chou' || e.id === 'boss').length;
  if (!casual && foes.length) {
    const count = (id) => b.allies.filter((a) => a.id === id).length;
    if (count('renne') < 2 && tanks) b.summon('renne');
    if (count('cochon') < 1 && b.allies.length >= 3) b.summon('cochon');
    if (count('canard') < 4) b.summon('canard');
    b.summon('lutin');
    if (b.biscuits > 150) { b.summon('renne'); b.summon('cochon'); }
  }
  if (casual) {
    if (foes.length && Math.random() < 0.5) b.summon(Math.random() < 0.6 ? 'lutin' : 'canard');
    if (nearBig.length >= 6 && Math.random() < 0.2) b.useSpecial(0);
    return;
  }
  if (nearBig.length >= 4) b.useSpecial(0);
  if (nearBig.length >= 6 || tanks) b.useSpecial(1);
  if (nearBig.length >= 8 || foes.some((e) => e.id === 'boss')) b.useSpecial(2);
}

function ups(n) {
  const up = {};
  for (const u of UPGRADES) up[u.id] = Math.min(u.max, n);
  return up;
}

const mode = process.argv[2] || 'all';
const casual = process.argv[3] === 'casual';
const configs = mode === 'all' ? [0, 1, 2, 3] : [Number(mode)];
for (const n of configs) {
  const row = [];
  for (const lv of LEVELS) {
    const wins = [];
    for (let k = 0; k < 3; k++) {
      const { b, time } = playLevel(lv.id, ups(n), 'gaspard', casual ? 0.35 : 1, casual);
      wins.push(`${b.state === 'won' ? 'V' : 'D'}${Math.round(b.workshop.hp / b.workshop.max * 100)}%/${Math.round(time)}s`);
    }
    row.push(`N${lv.id}:${wins.join(',')}`);
  }
  console.log(`${casual ? 'occasionnel' : 'expert'} améliorations niv.${n}  ${row.join('  ')}`);
}
