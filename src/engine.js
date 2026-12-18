import {
  WORLD_W, BONUS_W, WORKSHOP_EDGE, SPAWN_X, ADVANCE_LIMIT, LANE_MIN, LANE_MAX, BASE_MAX_BISCUITS, START_BISCUITS,
  BASE_REGEN, WORKSHOP_BASE_HP, MAX_ALLIES, HEROES, ALLIES, ALLY_ORDER, ENEMIES, SKILL_BY_ID, LEVELS,
  BONUS_LEVEL, SAUCER_X, SAUCER_HW, SAUCER_BASE_Y, SAUCER_REINFORCE_AT, SAUCER_ZAP_RANGE, SAUCER_ZAP_EVERY,
  saucerBonusCoins, WEAPONS, SENTINEL, GARDIEN, ITEMS, ITEM_ORDER, sanitizeLoadout, slotCount,
} from './data.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
let nextUid = 1;

export const HERO_HOME_X = 215;
export const HERO_MIN_X = 120;
const HERO_RESPAWN = 6;

class Base {
  constructor(vfx) {
    this.vfx = vfx;
    this.t = 0;
    this.ev = [];
    this.fx = [];
    this.floats = [];
    this.input = { left: false, right: false };
    this.worldW = WORLD_W;
    this.heroMaxX = WORLD_W - 60;
  }

  emit(name) {
    this.ev.push(name);
  }

  float(x, y, text, color = '#fff', size = 18) {
    if (!this.vfx) return;
    if (this.floats.length > 60) this.floats.shift();
    this.floats.push({ x, y, text, color, size, t: 0, life: 0.9, vx: rnd(-14, 14) });
  }

  spark(x, y, color, n = 6, speed = 120, opts = {}) {
    if (!this.vfx) return;
    for (let i = 0; i < n; i++) {
      if (this.fx.length > 420) this.fx.shift();
      const a = opts.angle !== undefined ? opts.angle + rnd(-opts.spread || 0, opts.spread || 0) : rnd(0, Math.PI * 2);
      const s = speed * rnd(0.3, 1);
      this.fx.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (opts.up || 0),
        life: rnd(0.35, 0.8) * (opts.life || 1), t: 0, size: rnd(2, 5) * (opts.size || 1),
        color: Array.isArray(color) ? color[(Math.random() * color.length) | 0] : color,
        grav: opts.grav === undefined ? 260 : opts.grav, shape: opts.shape || 'dot', rot: rnd(0, 6),
      });
    }
  }

  updateFx(dt) {
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const p = this.fx[i];
      p.t += dt;
      if (p.t >= p.life) { this.fx.splice(i, 1); continue; }
      p.vy += p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += dt * 6;
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.t += dt;
      f.y -= 38 * dt;
      f.x += f.vx * dt;
      if (f.t >= f.life) this.floats.splice(i, 1);
    }
  }

  makeHero(def) {
    return {
      isHero: true, side: 'ally', id: def.id, def, x: HERO_HOME_X, y: 428, hw: def.hw,
      hp: 0, max: 0, dead: false, respawn: 0, face: 1, cdM: 0, cdR: 0, atkT: 0, atkKind: 'melee',
      walk: 0, anim: 0, inv: 0, hitFlash: 0,
    };
  }

  moveHero(h, dt, speedMul = 1, blockers = null) {
    const dir = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    const old = h.x;
    if (dir) {
      h.x += dir * h.def.speed * speedMul * dt;
      h.walk = Math.min(1, h.walk + dt * 8);
      h.moveDir = dir;
    } else {
      h.walk = Math.max(0, h.walk - dt * 8);
      h.moveDir = 0;
    }
    let max = this.heroMaxX;
    if (blockers) {
      for (const e of blockers) {
        if (e.x > old - 4) max = Math.min(max, e.x - e.hw - h.hw - 2);
      }
      max = Math.max(max, old);
    }
    h.x = clamp(h.x, HERO_MIN_X, max);
    h.anim += dt * (0.4 + h.walk);
  }
}

export class Battle extends Base {
  constructor({
    levelId = 1, heroId = 'gaspard', upgrades = {}, loadout = null, items = {}, vfx = true,
  } = {}) {
    super(vfx);
    this.mode = 'battle';
    this.levelId = levelId;
    this.level = LEVELS[levelId - 1];
    this.up = upgrades;
    this.heroDef = HEROES[heroId];
    this.state = 'playing';
    this.endT = 0;
    this.allies = [];
    this.enemies = [];
    this.projs = [];
    this.effects = [];
    this.kills = 0;
    this.defeated = 0;
    this.coinsEarned = 0;
    this.stormT = 0;
    this.stormTick = 0;
    this.shake = 0;
    this.banner = { text: '', sub: '', t: 0 };
    this.hpMul = this.level.hp;
    this.dmgMul = this.level.dmg;
    this.speedMul = this.level.speed;
    this.rateMul = this.level.rate;
    this.winKind = null;
    this.heroMaxX = SAUCER_X - SAUCER_HW - 4;
    this.saucer = {
      isSaucer: true, side: 'enemy', id: 'saucer', x: SAUCER_X, y: SAUCER_BASE_Y, hw: SAUCER_HW,
      hp: this.level.saucerHp, max: this.level.saucerHp, hit: 0, lastHit: -99, dead: false, gone: false,
      explT: 0, nextBlast: 0, reinf: 0, zapCd: SAUCER_ZAP_EVERY, acc: 0, accT: 0, damageTaken: 0,
    };

    const wsMax = Math.round(WORKSHOP_BASE_HP * (1 + 0.2 * this.lv('atelier')));
    this.workshop = { hp: wsMax, max: wsMax, hit: 0 };
    this.biscuits = START_BISCUITS;
    this.maxBiscuits = BASE_MAX_BISCUITS + 50 * this.lv('panier');
    this.regen = BASE_REGEN * (1 + 0.15 * this.lv('biscuit'));
    this.summonCd = {};
    ALLY_ORDER.forEach((id) => { this.summonCd[id] = 0; });
    this.skills = sanitizeLoadout(loadout || ['tarte', 'blizzard', 'cadeaux'], this.up).slice(0, slotCount(this.up));
    this.specCdMax = this.skills.map((id) => this.specialCooldown(id));
    this.specCd = this.specCdMax.map((c) => c * 0.35);
    this.items = { ...items };
    this.itemCd = {};
    ITEM_ORDER.forEach((id) => { this.itemCd[id] = 0; });
    this.shieldT = 0;
    this.itemsUsed = {};
    this.weaponTier = Math.min(WEAPONS.length - 1, this.lv('weapon'));
    this.weapon = WEAPONS[this.weaponTier];
    this.defs = this.buildDefenses();

    this.hero = this.makeHero(this.heroDef);
    this.hero.max = Math.round(this.heroDef.hp * (1 + 0.15 * this.lv('heroHp')));
    this.hero.hp = this.hero.max;

    this.waveIdx = -1;
    this.waveQueue = [];
    this.waveT = 0;
    this.gapT = 0;
    this.wavesDone = false;
    this.totalEnemies = 0;
    for (const w of this.level.waves) {
      for (const g of w.groups) this.totalEnemies += g[1];
    }
  }

  lv(id) {
    return this.up[id] || 0;
  }

  specialCooldown(id) {
    const base = SKILL_BY_ID[id].cd;
    const cut = this.lv('cd_cut') ? 0.8 : 1;
    return Math.max(base * 0.45, base * (1 - 0.05 * this.lv(`sp_${id}`)) * cut);
  }

  specialMul(id) {
    return (1 + 0.18 * this.lv(`sp_${id}`)) * this.heroDef.specialMul;
  }

  allyHpMul(id) {
    return 1 + 0.14 * this.lv(`ally_${id}_hp`);
  }

  allyDmgMul(id) {
    return 1 + 0.14 * this.lv(`ally_${id}_dmg`);
  }

  allyCost(id) {
    const c = ALLIES[id].cost;
    return this.lv('ally_discount') ? Math.round(c * 0.8) : c;
  }

  get meleeMul() {
    return this.weapon.mul;
  }

  get throwMul() {
    return (1 + 0.15 * this.lv('heroThrow')) * (1 + (this.weapon.mul - 1) * 0.5);
  }

  get waveLabel() {
    return { n: Math.max(1, this.waveIdx + 1), total: this.level.waves.length };
  }

  get progress() {
    return clamp(this.defeated / this.totalEnemies, 0, 1);
  }

  // ---------- vagues ----------

  startWave(idx) {
    this.waveIdx = idx;
    this.waveT = 0;
    this.gapT = 0;
    const wave = this.level.waves[idx];
    const q = [];
    for (const [type, n, every, start = 0] of wave.groups) {
      for (let i = 0; i < n; i++) q.push({ at: 0.6 + (start + i * every) * this.rateMul, type });
    }
    q.sort((a, b) => a.at - b.at);
    this.waveQueue = q;
    const last = idx === this.level.waves.length - 1;
    const hasBoss = wave.groups.some((g) => g[0] === 'boss');
    this.banner = {
      text: hasBoss ? 'Le Roi Camembot arrive !' : last ? 'Dernière vague !' : `Vague ${idx + 1}`,
      sub: hasBoss ? 'Protégez le festin !' : '',
      t: 2.4,
    };
    this.emit(hasBoss ? 'boss' : 'wave');
  }

  updateWaves(dt) {
    if (this.wavesDone) return;
    if (this.waveIdx >= 0) {
      this.waveT += dt;
      while (this.waveQueue.length && this.waveQueue[0].at <= this.waveT) {
        this.spawnEnemy(this.waveQueue.shift().type);
      }
    }
    if (this.waveQueue.length === 0) {
      this.gapT += dt;
      const cleared = this.enemies.length === 0;
      const need = this.waveIdx < 0 ? 3 : cleared ? 1.8 : 8;
      if (this.gapT >= need) {
        if (this.waveIdx + 1 >= this.level.waves.length) this.wavesDone = true;
        else this.startWave(this.waveIdx + 1);
      }
    }
  }

  spawnEnemy(type, x = SPAWN_X, minion = false) {
    const def = ENEMIES[type];
    const u = {
      uid: nextUid++, side: 'enemy', id: type, def, x: x + rnd(-6, 6), y: rnd(LANE_MIN, LANE_MAX),
      hw: def.hw, hp: def.hp * this.hpMul, max: def.hp * this.hpMul,
      dmg: def.dmg * this.dmgMul, cd: rnd(0.2, def.atkCd), slowT: 0, slowMul: 1,
      freezeT: 0, anim: rnd(0, 10), walk: 0, atkT: 0, hitFlash: 0, minion,
      lobCd: def.lob ? 2 : 0, summonT: def.summon ? def.summon.every * 0.7 : 0, rage: false,
    };
    this.enemies.push(u);
    this.spark(x, 410, ['#9dffb0', '#c7ffe0', '#ffffff'], 10, 150, { up: 80, grav: 120 });
    this.emit('spawn');
    return u;
  }

  // ---------- économie / invocations ----------

  summon(id) {
    const def = ALLIES[id];
    if (!def || this.state !== 'playing') return false;
    const cost = this.allyCost(id);
    if (this.summonCd[id] > 0 || this.biscuits < cost || this.allies.length >= MAX_ALLIES) return false;
    this.biscuits -= cost;
    this.summonCd[id] = def.cd;
    const mh = this.allyHpMul(id);
    const md = this.allyDmgMul(id);
    const u = {
      uid: nextUid++, side: 'ally', id, def, x: WORKSHOP_EDGE + 14 + rnd(0, 8), y: rnd(LANE_MIN, LANE_MAX),
      hw: def.hw, hp: def.hp * mh, max: def.hp * mh, dmg: def.dmg * md, cd: 0.2, slowT: 0, slowMul: 1,
      freezeT: 0, anim: rnd(0, 10), walk: 0, atkT: 0, hitFlash: 0, healT: def.heal ? def.heal.every : 0, popT: 0.35,
    };
    this.allies.push(u);
    this.spark(u.x, u.y - 20, ['#ffd86b', '#ffffff', '#ff7a7a', '#7affb0'], 12, 140, { up: 90, shape: 'star' });
    this.emit('summon');
    return true;
  }

  // ---------- attaques spéciales ----------

  useSpecial(i) {
    const h = this.hero;
    if (this.state !== 'playing' || h.dead || !this.skills[i] || this.specCd[i] > 0) return false;
    const id = this.skills[i];
    const mul = this.specialMul(id);
    this.specCd[i] = this.specCdMax[i];
    h.atkT = 0.35;
    h.atkKind = 'special';
    if (id === 'tarte') {
      let bestX = Math.min(h.x + 260, SAUCER_X - SAUCER_HW);
      let bestN = 0;
      for (const e of this.enemies) {
        if (e.x < h.x - 20 || e.x > h.x + 520) continue;
        let n = 0;
        for (const o of this.enemies) if (Math.abs(o.x - e.x) < 110) n++;
        if (n > bestN) { bestN = n; bestX = e.x; }
      }
      if (bestN === 0 && !this.saucer.dead && this.saucer.x - this.saucer.hw - h.x < 520) bestX = this.saucer.x - this.saucer.hw + 10;
      this.effects.push({ type: 'pie', t: 0, dur: 0.75, x0: h.x + h.face * 20, y0: h.y - 70, x1: bestX, dmg: 125 * mul, r: 125 });
      this.emit('tarte');
    } else if (id === 'blizzard') {
      const dur = 5 + this.lv('sp_blizzard') * 0.6;
      this.stormT = dur;
      this.stormTick = 0;
      this.stormMul = mul;
      for (const e of this.enemies) {
        e.freezeT = Math.max(e.freezeT, 1.5 * Math.min(1.6, mul));
        e.slowT = Math.max(e.slowT, dur);
        e.slowMul = 0.45;
        this.spark(e.x, e.y - 30, ['#ffffff', '#bfe6ff', '#8fd3ff'], 8, 90, { grav: 40 });
      }
      this.effects.push({ type: 'storm', t: 0, dur });
      this.emit('blizzard');
    } else if (id === 'cadeaux') {
      const n = 11;
      for (let k = 0; k < n; k++) {
        let x;
        const s = this.saucer;
        if (this.enemies.length && Math.random() < 0.6) {
          x = this.enemies[(Math.random() * this.enemies.length) | 0].x + rnd(-24, 24);
        } else if (!s.dead && s.x - s.hw - h.x < 600 && Math.random() < 0.7) {
          x = s.x - s.hw + rnd(0, 40);
        } else {
          x = rnd(h.x + 60, Math.min(SAUCER_X - SAUCER_HW, h.x + 640));
        }
        this.effects.push({
          type: 'gift', t: 0, delay: k * 0.11, fall: 0.5, x: clamp(x, 170, SAUCER_X - 10), y: rnd(LANE_MIN + 5, LANE_MAX + 5),
          dmg: 78 * mul, r: 62, color: ['#e63946', '#2a9d8f', '#f4a261', '#4361ee', '#b5179e'][k % 5],
        });
      }
      this.emit('cadeaux');
    } else if (id === 'chant') {
      const amt = 0.3 * mul;
      const heal = (t) => {
        if (t.dead) return;
        const add = Math.min(t.max - t.hp, t.max * amt);
        if (add <= 0) return;
        t.hp += add;
        this.float(t.x, t.y - 85, `+${Math.round(add)}`, '#8dffb0', 15);
      };
      this.allies.forEach(heal);
      heal(h);
      const w = this.workshop;
      w.hp = Math.min(w.max, w.hp + w.max * 0.06 * mul);
      for (const a of [...this.allies, h]) this.spark(a.x, a.y - 50, ['#ffd86b', '#ffffff', '#8dffb0'], 7, 70, { grav: -50, shape: 'star' });
      this.effects.push({ type: 'carol', t: 0, dur: 1.6, x: h.x, y: h.y });
      this.emit('chant');
    }
    return true;
  }

  // ---------- objets consommables ----------

  useItem(id) {
    if (this.state !== 'playing' || !ITEMS[id] || (this.items[id] || 0) <= 0 || this.itemCd[id] > 0) return false;
    const h = this.hero;
    if (id === 'soin') {
      const heal = (t) => {
        if (t.dead) return;
        const add = Math.min(t.max - t.hp, t.max * 0.45);
        if (add <= 0) return;
        t.hp += add;
        this.float(t.x, t.y - 85, `+${Math.round(add)}`, '#8dffb0', 15);
      };
      this.allies.forEach(heal);
      heal(h);
      const w = this.workshop;
      w.hp = Math.min(w.max, w.hp + w.max * 0.1);
      for (const a of [...this.allies, h]) this.spark(a.x, a.y - 50, ['#c98a5a', '#ffffff', '#8dffb0'], 6, 70, { grav: -50 });
      this.emit('heal');
    } else if (id === 'etoile') {
      this.shieldT = 6;
      this.effects.push({ type: 'ring', t: 0, dur: 0.8, x: h.x, y: h.y - 4, r: 150, color: '#ffe680' });
      this.emit('cadeaux');
    } else if (id === 'panier') {
      this.biscuits = Math.min(this.maxBiscuits, this.biscuits + 120);
      this.float(h.x, h.y - 100, '+120', '#ffcf8a', 20);
      this.spark(h.x, h.y - 60, ['#d9a05b', '#ffe08a', '#ffffff'], 14, 150, { up: 110, shape: 'star' });
      this.emit('coin');
    }
    this.items[id]--;
    this.itemsUsed[id] = (this.itemsUsed[id] || 0) + 1;
    this.itemCd[id] = ITEMS[id].cd;
    return true;
  }

  // ---------- défenses fixes (bonshommes de neige achetés à l'atelier) ----------

  buildDefenses() {
    const defs = [];
    const n = Math.min(SENTINEL.slots.length, this.lv('sent_slots'));
    for (let i = 0; i < n; i++) {
      defs.push({
        kind: 'sentinelle', x: SENTINEL.slots[i], y: 392, cd: 0.6 + i * 0.25, atkT: 0, face: 1, shots: 0,
      });
    }
    const g = this.lv('gardien');
    if (g > 0) {
      defs.push({
        kind: 'gardien', x: GARDIEN.x, y: 392, cd: 1, atkT: 0, face: 1, shots: 0, tier: g,
      });
    }
    return defs;
  }

  updateDefenses(dt) {
    for (const d of this.defs) {
      d.atkT = Math.max(0, d.atkT - dt);
      d.cd -= dt;
      const gardien = d.kind === 'gardien';
      const spec = gardien ? GARDIEN : SENTINEL;
      const tier = gardien ? d.tier : 1;
      let range = spec.range;
      if (gardien) range += 25 * (tier - 1);
      let best = null;
      let bd = Infinity;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const dist = Math.abs(e.x - d.x);
        if (dist <= range && dist < bd) { bd = dist; best = e; }
      }
      const sc = this.saucer;
      if (!best && sc && !sc.dead && Math.abs(sc.x - sc.hw - d.x) <= range) best = sc;
      if (!best) continue;
      d.face = best.x >= d.x ? 1 : -1;
      if (d.cd > 0) continue;
      let dmg; let cdMax;
      if (gardien) {
        dmg = spec.dmg * (1 + 0.4 * (tier - 1)) * (tier === 3 ? 1.1 : 1);
        cdMax = spec.cd * (tier === 3 ? 0.8 : 1);
      } else {
        dmg = spec.dmg * (1 + 0.22 * this.lv('sent_dmg'));
        cdMax = spec.cd;
      }
      d.cd = cdMax;
      d.atkT = 0.3;
      d.shots++;
      const owner = { x: d.x, y: d.y, hw: 18, side: 'ally' };
      this.shoot(owner, best.x, dmg, spec.projSpeed, {
        range, kind: gardien ? 'ice' : 'snow', y: d.y - 58, big: gardien,
        slow: gardien ? { mul: Math.max(0.3, spec.slow - 0.08 * (tier - 1)), t: spec.slowT + 0.6 * (tier - 1) } : null,
      });
    }
  }

  aoe(x, r, dmg, opts = {}) {
    for (const e of this.enemies.slice()) {
      if (e.dead) continue;
      if (Math.abs(e.x - x) <= r + e.hw) {
        this.hurt(e, dmg, opts);
        if (opts.freeze) e.freezeT = Math.max(e.freezeT, opts.freeze);
      }
    }
    const s = this.saucer;
    if (s && !s.dead && !opts.noSaucer && Math.abs(s.x - x) <= r + s.hw - 14) this.hurtSaucer(dmg, opts);
  }

  // ---------- dégâts ----------

  hurt(t, amount, opts = {}) {
    if (t.isSaucer) { this.hurtSaucer(amount, opts); return; }
    if (t.dead) return;
    if (t.isHero && t.inv > 0) return;
    if (t.side === 'ally' && this.shieldT > 0) { t.hitFlash = 0; return; }
    t.hp -= amount;
    t.hitFlash = 0.12;
    if (t.side === 'enemy') {
      this.float(t.x + rnd(-8, 8), t.y - 70, String(Math.round(amount)), opts.big ? '#ffd23f' : '#ffffff', opts.big ? 24 : 17);
      this.spark(t.x, t.y - 35, ['#ffffff', '#ffe08a'], 3, 100);
    } else {
      this.float(t.x + rnd(-8, 8), t.y - 80, String(Math.round(amount)), '#ff8b8b', 16);
      this.spark(t.x, t.y - 35, ['#ff8b8b', '#ffffff'], 2, 80);
    }
    if (t.hp > 0) { this.emit(t.side === 'enemy' ? 'hit' : 'hurt'); return; }
    t.dead = true;
    if (t.isHero) {
      t.respawn = HERO_RESPAWN;
      this.spark(t.x, t.y - 40, ['#ffd86b', '#ffffff', '#ff7a7a'], 18, 200, { up: 120, shape: 'star' });
      this.emit('heroDown');
    } else if (t.side === 'enemy') {
      const def = t.def;
      const gain = Math.round(def.reward * this.heroDef.biscuitMul);
      this.biscuits = Math.min(this.maxBiscuits, this.biscuits + gain);
      this.coinsEarned += def.coins;
      this.kills++;
      if (!t.minion) this.defeated++;
      this.float(t.x, t.y - 95, `+${gain}`, '#ffcf8a', 15);
      this.spark(t.x, t.y - 35, ['#9dffb0', '#ffe08a', '#c7c7d1', '#ffffff'], def.hw > 20 ? 26 : 12, 190, { up: 120, shape: 'bit' });
      if (def.id === 'boss') this.shake = 0.8;
      this.emit(def.hw > 20 ? 'bigKill' : 'kill');
    } else {
      this.spark(t.x, t.y - 35, ['#ffd86b', '#ffffff', '#ff7a7a'], 12, 160, { up: 100, shape: 'star' });
      this.emit('allyDown');
    }
  }

  hurtSaucer(amount, opts = {}) {
    const s = this.saucer;
    if (!s || s.dead || this.state !== 'playing') return;
    s.hp -= amount;
    s.damageTaken += amount;
    s.hit = 0.14;
    s.lastHit = this.t;
    s.acc += amount;
    if (this.t - s.accT > 0.45) {
      this.float(s.x + rnd(-26, 10), s.y - 135, String(Math.round(s.acc)), opts.big ? '#ffd23f' : '#ffffff', opts.big ? 24 : 19);
      s.acc = 0;
      s.accT = this.t;
    }
    this.spark(s.x - s.hw + rnd(0, 30), s.y - rnd(15, 80), ['#ffd86b', '#ffffff', '#c3cad8'], 2, 110, { up: 40 });
    if (s.hp > 0) {
      this.emit('saucerHit');
      const ratio = s.hp / s.max;
      let crossed = -1;
      while (s.reinf < SAUCER_REINFORCE_AT.length && ratio <= SAUCER_REINFORCE_AT[s.reinf]) {
        crossed = s.reinf;
        s.reinf++;
      }
      if (crossed >= 0) this.callReinforcements(crossed);
      return;
    }
    this.destroySaucer();
  }

  callReinforcements(i) {
    const s = this.saucer;
    const lv = this.levelId;
    const n = 2 + Math.ceil(lv / 2);
    const types = ['radis', 'brocoli'];
    if (lv >= 3) types.push('tomate');
    for (let k = 0; k < n; k++) this.spawnEnemy(types[k % types.length], s.x - s.hw - 4 - k * 14, true);
    if (lv >= 5 && (i === 3 || i === 5)) this.spawnEnemy('chou', s.x - s.hw - 30, true);
    this.banner = { text: 'La soucoupe appelle des renforts !', sub: '', t: 1.6 };
    this.shake = Math.max(this.shake, 0.25);
    this.emit('wave');
  }

  destroySaucer() {
    const s = this.saucer;
    s.dead = true;
    s.hp = 0;
    s.explT = 0;
    s.nextBlast = 0;
    for (const e of this.enemies) {
      this.spark(e.x, e.y - 35, ['#9dffb0', '#ffe08a', '#c7c7d1', '#ffffff'], 14, 200, { up: 130, shape: 'bit' });
    }
    for (const e of this.enemies) e.dead = true;
    this.enemies = [];
    this.projs.length = 0;
    this.state = 'won';
    this.winKind = 'saucer';
    this.endT = 0;
    this.saucerBonus = saucerBonusCoins(this.levelId);
    this.banner = { text: 'Soucoupe détruite !', sub: `Victoire éclair ! +${this.saucerBonus} pièces`, t: 3.4 };
    this.shake = 1.2;
    this.emit('saucerBoom');
    this.emit('win');
  }

  updateSaucer(dt) {
    const s = this.saucer;
    s.hit = Math.max(0, s.hit - dt);
    if (s.dead) {
      s.explT += dt;
      if (this.vfx) this.updateSaucerBlasts();
      return;
    }
    s.zapCd -= dt;
    if (s.zapCd > 0) return;
    const edge = s.x - s.hw;
    let target = null;
    for (const a of this.allies) {
      if (a.dead || edge - a.x > SAUCER_ZAP_RANGE) continue;
      if (!target || a.x > target.x) target = a;
    }
    const h = this.hero;
    if (!h.dead && edge - h.x < SAUCER_ZAP_RANGE * 0.8 && (!target || h.x > target.x + 30)) target = h;
    if (!target) { s.zapCd = 0.5; return; }
    s.zapCd = SAUCER_ZAP_EVERY;
    const dmg = this.level.zap;
    this.hurt(target, dmg);
    for (const a of this.allies) if (a !== target && !a.dead && Math.abs(a.x - target.x) < 55) this.hurt(a, dmg * 0.6);
    this.effects.push({ type: 'zap', t: 0, dur: 0.4, x0: s.x - s.hw + 14, y0: s.y - 56, x1: target.x, y1: target.y - 40 });
    this.emit('zap');
  }

  updateSaucerBlasts() {
    const s = this.saucer;
    while (s.nextBlast <= s.explT && s.nextBlast < 1.5) {
      s.nextBlast += 0.14;
      const x = s.x + rnd(-s.hw, s.hw) * 0.9;
      const y = s.y - rnd(20, 120);
      this.spark(x, y, ['#ffd23f', '#ff9e5b', '#ff595e', '#ffffff'], 16, 230, { up: 60, grav: 120, life: 1.2 });
      this.spark(x, y, ['#c3cad8', '#9aa5b8'], 5, 150, { shape: 'bit', up: 100 });
      this.effects.push({ type: 'ring', t: 0, dur: 0.45, x, y, r: 46, color: '#ffd86b' });
      this.emit('saucerPop');
    }
    if (!s.gone && s.explT >= 1.5) {
      s.gone = true;
      this.spark(s.x, s.y - 70, ['#ffffff', '#ffd23f', '#ff9e5b', '#ff595e', '#9dffb0'], 70, 460, { up: 200, grav: 160, life: 1.8, size: 1.6 });
      this.spark(s.x, s.y - 70, ['#c3cad8', '#9aa5b8', '#6c7589'], 30, 380, { shape: 'bit', up: 260, life: 1.6, size: 1.8 });
      this.spark(s.x, s.y - 70, ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#ff9be0'], 50, 330, { shape: 'confetti', up: 220, grav: 140, life: 2 });
      this.effects.push({ type: 'ring', t: 0, dur: 0.9, x: s.x, y: s.y - 20, r: 360, color: '#ffe3a8' });
      this.effects.push({ type: 'ring', t: 0, dur: 0.6, x: s.x, y: s.y - 20, r: 200, color: '#ffffff' });
      this.shake = 1.1;
      this.emit('saucerBoom');
    }
  }

  hurtWorkshop(amount) {
    const w = this.workshop;
    if (w.hp <= 0) return;
    w.hp = Math.max(0, w.hp - amount);
    w.hit = 0.25;
    this.float(WORKSHOP_EDGE - 20, 330, String(Math.round(amount)), '#ff8b8b', 18);
    this.spark(WORKSHOP_EDGE - 10, 360, ['#ffd86b', '#ff9e5b'], 3, 90);
    this.emit('workshopHit');
  }

  // ---------- projectiles ----------

  shoot(owner, tx, dmg, speed, opts = {}) {
    const dir = tx >= owner.x ? 1 : -1;
    this.projs.push({
      side: owner.side, x: owner.x + dir * (owner.hw + 6), y: opts.y || owner.y - 48, y0: opts.y || owner.y - 48,
      vx: dir * speed, dmg, kind: opts.kind || 'ball', t: 0,
      life: ((opts.range || 300) + 80) / speed, big: !!opts.big, tint: opts.tint || 0, slow: opts.slow || null,
    });
    this.emit(owner.side === 'enemy' ? 'enemyShot' : 'shot');
  }

  updateProjs(dt) {
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const p = this.projs[i];
      if (!p) continue;
      p.t += dt;
      p.x += p.vx * dt;
      p.y = p.y0 - Math.sin(Math.min(1, p.t / p.life) * Math.PI) * 14;
      let gone = p.t >= p.life || p.x < -20 || p.x > this.worldW + 20;
      if (!gone && p.side === 'ally') {
        for (const e of this.enemies) {
          if (!e.dead && Math.abs(e.x - p.x) <= e.hw + 6) {
            this.hurt(e, p.dmg, { big: p.big });
            if (p.slow && !e.dead) { e.slowMul = e.slowT > 0 ? Math.min(e.slowMul, p.slow.mul) : p.slow.mul; e.slowT = Math.max(e.slowT, p.slow.t); }
            this.spark(p.x, p.y, p.slow ? ['#bfe6ff', '#ffffff', '#8fd3ff'] : ['#ffffff', '#cfe9ff'], 5, 120);
            gone = true;
            break;
          }
        }
        const sc = this.saucer;
        if (!gone && sc && !sc.dead && Math.abs(sc.x - p.x) <= sc.hw - 4) {
          this.hurtSaucer(p.dmg, { big: p.big });
          this.spark(p.x, p.y, ['#ffffff', '#cfe9ff'], 4, 110);
          gone = true;
        }
      } else if (!gone) {
        const h = this.hero;
        let hit = null;
        const dir = Math.sign(p.vx);
        for (const a of this.allies) {
          if (!a.dead && Math.abs(a.x - p.x) <= a.hw + 6) { hit = a; break; }
        }
        if (!hit && !h.dead && Math.abs(h.x - p.x) <= h.hw + 6) hit = h;
        if (hit) {
          this.hurt(hit, p.dmg);
          this.spark(p.x, p.y, ['#ff9e5b', '#ffd86b'], 6, 130);
          gone = true;
        } else if (dir < 0 && p.x <= WORKSHOP_EDGE + 6) {
          this.hurtWorkshop(p.dmg);
          gone = true;
        }
      }
      if (gone) this.projs.splice(i, 1);
    }
  }

  // ---------- effets ----------

  updateEffects(dt) {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.t += dt;
      let done = false;
      if (e.type === 'pie') {
        if (e.t >= e.dur) {
          this.aoe(e.x1, e.r, e.dmg, { big: true });
          this.spark(e.x1, 420, ['#f6d6a0', '#ffffff', '#d9534f', '#ffe08a'], 36, 300, { up: 160 });
          this.effects.push({ type: 'ring', t: 0, dur: 0.5, x: e.x1, y: 425, r: e.r, color: '#ffe3a8' });
          this.shake = Math.max(this.shake, 0.25);
          this.emit('boom');
          done = true;
        }
      } else if (e.type === 'gift') {
        if (e.t >= e.delay + e.fall) {
          this.aoe(e.x, e.r, e.dmg, { big: true });
          this.spark(e.x, e.y, [e.color, '#ffd86b', '#ffffff'], 18, 240, { up: 140, shape: 'star' });
          this.effects.push({ type: 'ring', t: 0, dur: 0.35, x: e.x, y: e.y, r: e.r, color: e.color });
          this.emit('giftHit');
          done = true;
        }
      } else if (e.type === 'storm' || e.type === 'ring' || e.type === 'zap' || e.type === 'carol') {
        if (e.t >= e.dur) done = true;
      }
      if (done) this.effects.splice(i, 1);
    }
    if (this.stormT > 0) {
      this.stormT -= dt;
      this.stormTick -= dt;
      if (this.stormTick <= 0) {
        this.stormTick = 0.5;
        for (const e of this.enemies.slice()) {
          this.hurt(e, 6 * this.stormMul);
          e.slowT = Math.max(e.slowT, 0.6);
          e.slowMul = 0.45;
        }
      }
    }
  }

  // ---------- unités ----------

  nearestFoe(u) {
    let best = null;
    let bd = Infinity;
    if (u.side === 'enemy') {
      for (const a of this.allies) {
        const d = Math.abs(a.x - u.x) - a.hw - u.hw;
        if (d < bd) { bd = d; best = a; }
      }
      const h = this.hero;
      if (!h.dead) {
        const d = Math.abs(h.x - u.x) - h.hw - u.hw;
        if (d < bd) { bd = d; best = h; }
      }
    } else {
      for (const e of this.enemies) {
        const d = Math.abs(e.x - u.x) - e.hw - u.hw;
        if (d < bd) { bd = d; best = e; }
      }
      const s = this.saucer;
      if (s && !s.dead && !(best && bd <= u.def.range)) {
        const d = Math.abs(s.x - u.x) - s.hw - u.hw;
        if (d <= u.def.range || !best) { bd = d; best = s; }
      }
    }
    return { t: best, d: bd };
  }

  tickUnit(u, dt) {
    u.hitFlash = Math.max(0, u.hitFlash - dt);
    u.atkT = Math.max(0, u.atkT - dt);
    if (u.popT) u.popT = Math.max(0, u.popT - dt);
    if (u.freezeT > 0) {
      u.freezeT -= dt;
      return 0;
    }
    let slow = 1;
    if (u.slowT > 0) {
      u.slowT -= dt;
      slow = u.slowMul;
    }
    u.cd -= dt * slow;
    return slow;
  }

  updateAlly(u, dt) {
    const slow = this.tickUnit(u, dt);
    if (!slow) return;
    const def = u.def;
    if (def.heal) {
      u.healT -= dt;
      if (u.healT <= 0) {
        u.healT = def.heal.every;
        const amt = def.heal.amount * this.allyDmgMul(u.id);
        const heal = (t) => {
          if (t.dead || t.hp >= t.max || Math.abs(t.x - u.x) > def.heal.radius) return;
          t.hp = Math.min(t.max, t.hp + amt);
          this.float(t.x, t.y - 85, `+${Math.round(amt)}`, '#8dffb0', 14);
          this.spark(t.x, t.y - 40, ['#8dffb0', '#ffffff'], 4, 60, { grav: -40 });
        };
        this.allies.forEach(heal);
        heal(this.hero);
        this.spark(u.x, u.y - 40, ['#ffd86b', '#fff3c4'], 5, 80, { grav: -60 });
        this.emit('heal');
      }
    }
    const { t, d } = this.nearestFoe(u);
    if (t && d <= def.range) {
      u.walk = Math.max(0, u.walk - dt * 6);
      if (u.cd <= 0) {
        u.cd = def.atkCd;
        u.atkT = 0.25;
        if (def.projSpeed) {
          this.shoot(u, t.x, u.dmg, def.projSpeed, { range: def.range, kind: 'snow' });
        } else {
          this.hurt(t, u.dmg);
          this.emit('melee');
        }
      }
    } else {
      u.x = Math.min(ADVANCE_LIMIT, u.x + def.speed * slow * dt);
      u.walk = Math.min(1, u.walk + dt * 6);
    }
    u.anim += dt * (0.5 + u.walk * 1.5);
  }

  updateEnemy(u, dt) {
    const slow = this.tickUnit(u, dt);
    if (!slow) return;
    const def = u.def;
    let speedMul = slow;
    if (def.id === 'boss') {
      if (!u.rage && u.hp < u.max * 0.5) {
        u.rage = true;
        this.banner = { text: 'Le Roi Camembot est furieux !', sub: '', t: 2 };
        this.shake = 0.5;
        this.emit('boss');
      }
      if (u.rage) speedMul *= 1.35;
      u.summonT -= dt * slow;
      if (u.summonT <= 0) {
        u.summonT = def.summon.every * (u.rage ? 0.6 : 1);
        for (let k = 0; k < def.summon.n; k++) this.spawnEnemy(def.summon.type, u.x - 20 - k * 22, true);
      }
    }
    const { t, d } = this.nearestFoe(u);
    const wd = u.x - u.hw - WORKSHOP_EDGE;
    if (def.lob) {
      u.lobCd -= dt * slow;
      if (u.lobCd <= 0 && t && d <= def.lob.range && d > def.range) {
        u.lobCd = def.lob.cd;
        u.atkT = 0.3;
        this.shoot(u, t.x, def.lob.dmg * this.dmgMul, def.lob.speed, {
          range: def.lob.range, kind: 'raclette', big: true, y: u.y - 90,
        });
      }
    }
    if (t && d <= def.range) {
      u.walk = Math.max(0, u.walk - dt * 6);
      if (u.cd <= 0) {
        u.cd = def.atkCd;
        u.atkT = 0.28;
        if (def.projSpeed) this.shoot(u, t.x, u.dmg, def.projSpeed, { range: def.range, kind: 'sauce' });
        else {
          this.hurt(t, u.dmg);
          if (def.id === 'boss') this.shake = Math.max(this.shake, 0.18);
        }
      }
    } else if (wd <= def.range) {
      u.walk = Math.max(0, u.walk - dt * 6);
      if (u.cd <= 0) {
        u.cd = def.atkCd;
        u.atkT = 0.28;
        if (def.projSpeed) this.shoot(u, WORKSHOP_EDGE, u.dmg, def.projSpeed, { range: def.range, kind: 'sauce' });
        else this.hurtWorkshop(u.dmg);
      }
    } else {
      u.x -= def.speed * speedMul * this.speedMul * dt;
      u.walk = Math.min(1, u.walk + dt * 6);
    }
    u.anim += dt * (0.5 + u.walk * 1.5);
  }

  updateHero(dt) {
    const h = this.hero;
    h.hitFlash = Math.max(0, h.hitFlash - dt);
    h.atkT = Math.max(0, h.atkT - dt);
    h.inv = Math.max(0, h.inv - dt);
    if (h.dead) {
      h.respawn -= dt;
      if (h.respawn <= 0) {
        h.dead = false;
        h.hp = h.max;
        h.x = HERO_HOME_X;
        h.inv = 2;
        this.spark(h.x, h.y - 40, ['#ffd86b', '#ffffff'], 20, 200, { up: 100, shape: 'star' });
        this.emit('respawn');
      }
      return;
    }
    this.moveHero(h, dt, 1, this.enemies);
    h.cdM -= dt;
    h.cdR -= dt;
    const def = h.def;
    let target = null;
    let td = Infinity;
    for (const e of this.enemies) {
      const d = Math.abs(e.x - h.x) - e.hw - h.hw;
      if (d < td) { td = d; target = e; }
    }
    const sc = this.saucer;
    if (sc && !sc.dead && !(target && td <= def.ranged.range)) {
      const d = Math.abs(sc.x - h.x) - sc.hw - h.hw;
      if (d <= def.ranged.range || !target) { td = d; target = sc; }
    }
    if (target && td <= def.ranged.range) {
      h.face = target.x >= h.x ? 1 : -1;
      if (td <= def.melee.range) {
        if (h.cdM <= 0) {
          h.cdM = def.melee.cd;
          h.atkT = 0.25;
          h.atkKind = 'melee';
          const dmg = def.melee.dmg * this.meleeMul;
          this.hurt(target, dmg, { big: true });
          if (!target.isSaucer) {
            for (const o of this.enemies.slice()) {
              if (o !== target && !o.dead && Math.abs(o.x - target.x) < 60) this.hurt(o, dmg * 0.5);
            }
          }
          this.spark(target.x - h.face * target.hw, target.y - 40, ['#ffd86b', '#ffffff'], 6, 160, { shape: 'star' });
          this.emit('melee');
        }
      } else if (h.cdR <= 0) {
        h.cdR = def.ranged.cd;
        h.atkT = 0.22;
        h.atkKind = 'throw';
        this.shoot(h, target.x, def.ranged.dmg * this.throwMul, def.ranged.speed, {
          range: def.ranged.range, kind: 'bauble', y: h.y - 62, tint: (Math.random() * 4) | 0,
        });
      }
    } else if (h.moveDir) {
      h.face = h.moveDir;
    }
  }

  // ---------- boucle ----------

  update(dt) {
    this.t += dt;
    this.shake = Math.max(0, this.shake - dt);
    this.banner.t = Math.max(0, this.banner.t - dt);
    this.workshop.hit = Math.max(0, this.workshop.hit - dt);
    if (this.state !== 'playing') {
      this.endT += dt;
      this.updateSaucer(dt);
      this.updateFx(dt);
      this.updateEffects(dt);
      this.updateProjs(dt);
      if (this.state === 'won' && this.vfx && this.endT < (this.winKind === 'saucer' ? 4 : 2.5) && Math.random() < 0.4) {
        this.spark(rnd(100, 850), rnd(60, 200), ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#ff9be0'], 3, 90, { shape: 'confetti', grav: 120 });
      }
      return;
    }
    this.biscuits = Math.min(this.maxBiscuits, this.biscuits + this.regen * dt);
    for (const id of ALLY_ORDER) this.summonCd[id] = Math.max(0, this.summonCd[id] - dt);
    for (let i = 0; i < this.specCd.length; i++) this.specCd[i] = Math.max(0, this.specCd[i] - dt);
    for (const id of ITEM_ORDER) this.itemCd[id] = Math.max(0, this.itemCd[id] - dt);
    this.shieldT = Math.max(0, this.shieldT - dt);

    this.updateWaves(dt);
    this.updateHero(dt);
    this.updateSaucer(dt);
    this.updateDefenses(dt);
    for (const a of this.allies.slice()) this.updateAlly(a, dt);
    for (const e of this.enemies.slice()) this.updateEnemy(e, dt);
    this.updateProjs(dt);
    this.updateEffects(dt);
    this.allies = this.allies.filter((a) => !a.dead);
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.updateFx(dt);

    if (this.state !== 'playing') return;
    if (this.workshop.hp <= 0) {
      this.state = 'lost';
      this.endT = 0;
      this.emit('lose');
    } else if (this.wavesDone && this.enemies.length === 0) {
      this.state = 'won';
      this.endT = 0;
      this.emit('win');
    }
  }

  stars() {
    if (this.winKind === 'saucer') return 3;
    const f = this.workshop.hp / this.workshop.max;
    return f >= 0.75 ? 3 : f >= 0.4 ? 2 : 1;
  }

  result() {
    const won = this.state === 'won';
    const stars = won ? this.stars() : 0;
    const base = this.coinsEarned;
    const bySaucer = won && this.winKind === 'saucer';
    const bonus = won ? this.level.reward + stars * 15 : 0;
    const saucerBonus = bySaucer ? this.saucerBonus : 0;
    const coins = won ? base + bonus + saucerBonus : this.consolationCoins();
    return { won, stars, kills: this.coinsEarned, coins, base, bonus, saucerBonus, bySaucer };
  }

  consolationCoins() {
    const share = this.waveIdx < 0 ? 0 : Math.min(1, (this.waveIdx + this.progress) / this.level.waves.length);
    return Math.round(this.coinsEarned * 0.7 + this.level.reward * 0.35 * Math.max(share, this.progress));
  }
}

export class GiftRun extends Base {
  constructor({ heroId = 'gaspard', upgrades = {}, vfx = true } = {}) {
    super(vfx);
    this.mode = 'bonus';
    this.worldW = BONUS_W;
    this.heroMaxX = BONUS_W - 60;
    this.workshop = { hp: 1, max: 1, hit: 0 };
    this.shake = 0;
    this.stormT = 0;
    this.projs = [];
    this.effects = [];
    this.up = upgrades;
    this.heroDef = HEROES[heroId];
    this.hero = this.makeHero(this.heroDef);
    this.hero.y = 432;
    this.duration = BONUS_LEVEL.duration;
    this.timeLeft = this.duration;
    this.state = 'playing';
    this.endT = 0;
    this.gifts = [];
    this.spawnT = 1;
    this.coins = 0;
    this.collected = 0;
    this.stun = 0;
    this.sleighX = -200;
    this.banner = { text: 'Attrapez les cadeaux !', sub: 'Évitez les morceaux de charbon', t: 2.5 };
  }

  update(dt) {
    this.t += dt;
    this.banner.t = Math.max(0, this.banner.t - dt);
    const h = this.hero;
    h.hitFlash = Math.max(0, h.hitFlash - dt);
    if (this.state !== 'playing') {
      this.endT += dt;
      this.updateFx(dt);
      return;
    }
    this.timeLeft -= dt;
    this.stun = Math.max(0, this.stun - dt);
    this.moveHero(h, dt, this.stun > 0 ? 0.25 : 1);
    if (this.stun === 0 && h.moveDir) h.face = h.moveDir;
    this.sleighX += 150 * dt;
    if (this.sleighX > BONUS_W + 200) this.sleighX = -200;

    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      const prog = 1 - this.timeLeft / this.duration;
      this.spawnT = lerp(0.75, 0.38, prog) * rnd(0.8, 1.2);
      const r = Math.random();
      const kind = r < 0.16 ? 'coal' : r < 0.3 ? 'gold' : 'gift';
      const x = clamp(h.x + rnd(-300, 300), 50, BONUS_W - 50);
      this.gifts.push({
        x, y: -30, vy: rnd(150, 240) + prog * 60, kind, rot: rnd(0, 6), vr: rnd(-3, 3),
        color: ['#e63946', '#2a9d8f', '#f4a261', '#4361ee', '#b5179e'][(Math.random() * 5) | 0],
      });
    }
    for (let i = this.gifts.length - 1; i >= 0; i--) {
      const g = this.gifts[i];
      g.y += g.vy * this.dtScale(dt);
      g.rot += g.vr * dt;
      const catchY = h.y - 50;
      if (g.y >= catchY - 20 && g.y <= catchY + 40 && Math.abs(g.x - h.x) < h.hw + 22 && !h.dead) {
        this.gifts.splice(i, 1);
        if (g.kind === 'coal') {
          this.coins = Math.max(0, this.coins - 10);
          this.stun = 1;
          h.hitFlash = 0.3;
          this.float(h.x, h.y - 90, '-10', '#ff8b8b', 24);
          this.spark(h.x, h.y - 60, ['#333', '#666', '#999'], 14, 180, { up: 100 });
          this.emit('coal');
        } else {
          const v = g.kind === 'gold' ? 20 : 5;
          this.coins += v;
          this.collected++;
          this.float(h.x, h.y - 90, `+${v}`, g.kind === 'gold' ? '#ffd23f' : '#fff', g.kind === 'gold' ? 28 : 20);
          this.spark(h.x, h.y - 60, [g.color, '#ffd86b', '#ffffff'], 12, 200, { up: 120, shape: 'star' });
          this.emit(g.kind === 'gold' ? 'gold' : 'coin');
        }
      } else if (g.y > 440) {
        this.gifts.splice(i, 1);
        this.spark(g.x, 440, [g.color, '#ffffff'], 5, 90);
      }
    }
    this.updateFx(dt);
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.state = 'won';
      this.endT = 0;
      this.emit('win');
    }
  }

  dtScale(dt) {
    return dt;
  }

  result() {
    return { won: true, stars: 0, coins: this.coins, kills: this.collected, base: this.coins, bonus: 0 };
  }
}

export { HEROES, ALLIES, ENEMIES };
