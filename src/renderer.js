import {
  WORLD_W, VIEW_H, WORKSHOP_EDGE, SAUCER_X, SAUCER_HW, SPAWN_X,
} from './data.js';
import {
  INK, DRAWERS, ell, poly, rr, drawPie, drawGiftBox, drawCoal, drawFeastTable, drawBaubleProj,
} from './art.js';

const TAU = Math.PI * 2;
const GROUND_Y = 372;

function seeded(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

export class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    this.c = canvas.getContext('2d');
    this.viewW = WORLD_W;
    this.cam = 0;
    this.scale = 1;
    const r = seeded(42);
    this.stars = Array.from({ length: 70 }, () => ({ x: r() * WORLD_W, y: r() * 200, s: 0.6 + r() * 1.6, p: r() * 6 }));
    this.snow = Array.from({ length: 110 }, () => ({ x: r() * WORLD_W, y: r() * VIEW_H, z: 0.4 + r() * 1.2, p: r() * 6 }));
    this.trees = [];
    for (let i = 0; i < 27; i++) this.trees.push({ x: 230 + i * 48 + r() * 30, h: 90 + r() * 70, layer: 0, hue: r() });
    for (let i = 0; i < 17; i++) this.trees.push({ x: 200 + i * 80 + r() * 40, h: 130 + r() * 60, layer: 1, hue: r() });
    this.hills = Array.from({ length: 19 }, (_, i) => ({ x: i * 90 - 60, h: 40 + r() * 60 }));
    this.time = 0;
    this.shakeX = 0;
    this.manualCam = 0;
    this.manualT = 0;
    this.dragging = false;
    this.hot = { left: null, right: null };
    this.smoke = Array.from({ length: 14 }, () => ({ p: r(), dx: (r() - 0.5) * 40, s: 0.6 + r() }));
  }

  resize(viewW, cssW, cssH) {
    this.viewW = viewW;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.cv.width = Math.round(cssW * dpr);
    this.cv.height = Math.round(cssH * dpr);
    this.cv.style.width = `${cssW}px`;
    this.cv.style.height = `${cssH}px`;
    this.scale = this.cv.width / viewW;
    this.cssScale = cssW / viewW;
  }

  get maxCam() {
    return Math.max(0, (this.worldW || WORLD_W) - this.viewW);
  }

  get manual() {
    return this.manualT > 0;
  }

  panTo(worldX, hold = 5) {
    this.manualCam = Math.max(0, Math.min(this.maxCam, worldX - this.viewW / 2));
    this.manualT = hold;
  }

  panBy(dx, hold = 5) {
    this.manualCam = Math.max(0, Math.min(this.maxCam, (this.manual ? this.manualCam : this.cam) + dx));
    this.manualT = hold;
  }

  recenter() {
    this.manualT = 0;
  }

  updateCamera(game, dt, snap = false) {
    this.worldW = game.worldW || WORLD_W;
    if (snap) { this.manualT = 0; this.dragging = false; }
    const max = this.maxCam;
    if (this.manualT > 0 && !this.dragging) this.manualT -= dt;
    let target = Math.max(0, Math.min(max, game.hero.x - this.viewW * 0.38));
    if (this.manualT > 0) target = this.manualCam;
    if (snap || this.dragging) this.cam = target;
    else this.cam += (target - this.cam) * Math.min(1, dt * (this.manualT > 0 ? 9 : 5));
    this.cam = Math.max(0, Math.min(max, this.cam));
    if (this.viewW >= this.worldW) this.cam = 0;
  }

  draw(game, dt) {
    const c = this.c;
    this.time += dt;
    const t = this.time;
    c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    c.clearRect(0, 0, this.viewW, VIEW_H);
    const cam = this.cam;
    const sh = game.shake > 0 ? (Math.random() - 0.5) * 8 * Math.min(1, game.shake * 3) : 0;

    c.save();
    c.translate(sh, sh * 0.6);
    this.drawSky(c, t, cam);
    this.drawFar(c, t, cam);
    c.save();
    c.translate(-cam, 0);
    this.drawGround(c, t);
    this.drawWorkshop(c, game, t);
    if (game.saucer) this.drawSaucer(c, game, t);
    else this.drawPortal(c, game, t);
    this.drawWorld(c, game, t);
    c.restore();
    this.drawSnow(c, dt, cam, 1);
    this.drawForeground(c, cam);
    c.restore();
    this.drawStorm(c, game, t);
    this.drawFlash(c, game);
    this.drawIndicators(c, game, t);
    if (this.radar && game.mode === 'battle') this.drawRadar(game, t);
  }

  // ------------------------------------------------------------ décor

  drawSky(c, t, cam) {
    const w = this.viewW;
    const g = c.createLinearGradient(0, 0, 0, 380);
    g.addColorStop(0, '#141f4d');
    g.addColorStop(0.5, '#3b57a5');
    g.addColorStop(0.85, '#e8a2a6');
    g.addColorStop(1, '#ffd0a8');
    c.fillStyle = g;
    c.fillRect(0, 0, w, 400);
    for (const s of this.stars) {
      const x = ((s.x - cam * 0.05) % WORLD_W + WORLD_W) % WORLD_W;
      if (x > w) continue;
      c.globalAlpha = 0.45 + 0.5 * Math.sin(t * 2 + s.p);
      c.fillStyle = '#fff';
      c.beginPath(); c.arc(x, s.y, s.s, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      const base = 70 + i * 28;
      c.moveTo(0, base);
      for (let x = 0; x <= w; x += 24) c.lineTo(x, base + Math.sin((x + cam * 0.1) * 0.012 + t * 0.5 + i * 2) * 26 + Math.sin(x * 0.03 + t) * 6);
      for (let x = w; x >= 0; x -= 24) c.lineTo(x, base + 60 + Math.sin((x + cam * 0.1) * 0.01 + t * 0.4 + i) * 20);
      c.closePath();
      const gr = c.createLinearGradient(0, base - 20, 0, base + 90);
      const col = ['120,255,190', '110,200,255', '190,140,255'][i];
      gr.addColorStop(0, `rgba(${col},0)`);
      gr.addColorStop(0.4, `rgba(${col},0.22)`);
      gr.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = gr;
      c.fill();
    }
    const mx = 720 - cam * 0.08;
    const mg = c.createRadialGradient(mx, 95, 10, mx, 95, 110);
    mg.addColorStop(0, 'rgba(255,248,210,.55)');
    mg.addColorStop(1, 'rgba(255,248,210,0)');
    c.fillStyle = mg; c.fillRect(mx - 120, 0, 240, 240);
    ell(c, mx, 95, 30, 30, '#fff7d6', null);
    ell(c, mx - 9, 88, 6, 5, 'rgba(210,200,160,.55)', null);
    ell(c, mx + 10, 102, 8, 6, 'rgba(210,200,160,.45)', null);
    ell(c, mx + 6, 84, 3.5, 3, 'rgba(210,200,160,.5)', null);
  }

  drawFar(c, t, cam) {
    c.save();
    c.translate(-cam * 0.2, 0);
    c.fillStyle = '#9fb6e6';
    c.beginPath(); c.moveTo(-100, 330);
    for (const [x, h] of [[0, 120], [120, 70], [260, 150], [420, 80], [560, 170], [720, 90], [860, 140], [1020, 80], [1180, 150], [1320, 90]]) c.lineTo(x, 330 - h);
    c.lineTo(1420, 330); c.closePath(); c.fill();
    c.fillStyle = '#eaf3ff';
    for (const [x, h] of [[0, 120], [260, 150], [560, 170], [860, 140], [1180, 150]]) {
      c.beginPath(); c.moveTo(x - 32, 330 - h + 48); c.lineTo(x, 330 - h); c.lineTo(x + 32, 330 - h + 48); c.lineTo(x + 14, 330 - h + 40); c.lineTo(x, 330 - h + 52); c.lineTo(x - 14, 330 - h + 40); c.closePath(); c.fill();
    }
    c.restore();
    c.save();
    c.translate(-cam * 0.45, 0);
    c.fillStyle = '#d4e3f7';
    c.beginPath(); c.moveTo(-60, 360);
    for (const h of this.hills) { c.quadraticCurveTo(h.x + 45, 360 - h.h, h.x + 90, 360); }
    c.lineTo(1800, 380); c.lineTo(-60, 380); c.closePath(); c.fill();
    c.restore();
    for (const layer of [0, 1]) {
      c.save();
      c.translate(-cam * (layer ? 0.75 : 0.6), 0);
      for (const tr of this.trees) {
        if (tr.layer !== layer) continue;
        this.drawTree(c, tr.x, layer ? 392 : 372, tr.h * (layer ? 1 : 0.8), t, tr.hue, layer);
      }
      c.restore();
    }
  }

  drawTree(c, x, y, h, t, hue, layer) {
    const w = h * 0.42;
    rr(c, x - 4, y - 10, 8, 12, 2, '#6b4429', null);
    const tiers = 3;
    for (let i = 0; i < tiers; i++) {
      const ty = y - 8 - (i * h) / (tiers + 0.6);
      const tw = w * (1 - i * 0.24);
      const th = (h / tiers) * 1.05;
      poly(c, [[x - tw, ty], [x, ty - th], [x + tw, ty]], layer ? '#1e5d49' : '#2a7357', null);
      poly(c, [[x - tw * 0.55, ty - th * 0.45], [x, ty - th], [x + tw * 0.55, ty - th * 0.45], [x + tw * 0.2, ty - th * 0.36], [x, ty - th * 0.48], [x - tw * 0.2, ty - th * 0.36]], '#f4f9ff', null);
      const cols = ['#ff595e', '#ffca3a', '#6be7ff', '#ff9be0'];
      for (let k = 0; k < 3; k++) {
        const f = (k + 1) / 4;
        const lx = x - tw * (1 - f) + (k % 2 ? 4 : -4) + tw * f * 0.2;
        const ly = ty - th * 0.2 * (k + 1) * 0.7;
        c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 3 + hue * 10 + i + k);
        c.fillStyle = cols[(i + k) % 4];
        c.beginPath(); c.arc(lx, ly, 2.2, 0, TAU); c.fill();
      }
      c.globalAlpha = 1;
    }
    star4(c, x, y - 10 - h * 0.9, 4, '#ffd23f');
  }

  drawGround(c, t) {
    const g = c.createLinearGradient(0, GROUND_Y, 0, VIEW_H);
    g.addColorStop(0, '#f7fbff');
    g.addColorStop(0.35, '#e1edfb');
    g.addColorStop(1, '#b7cdeb');
    c.fillStyle = g;
    c.beginPath(); c.moveTo(0, GROUND_Y + 8);
    for (let x = 0; x <= WORLD_W; x += 40) c.lineTo(x, GROUND_Y + Math.sin(x * 0.02) * 6);
    c.lineTo(WORLD_W, VIEW_H); c.lineTo(0, VIEW_H); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(120,150,200,.25)'; c.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      const y = 392 + i * 22;
      c.moveTo(0, y);
      for (let x = 0; x <= WORLD_W; x += 60) c.quadraticCurveTo(x + 30, y + 5 + (i % 2) * 3, x + 60, y);
      c.stroke();
    }
    // bonhomme de neige, cadeaux, poteaux de sucre d'orge
    this.drawSnowman(c, 352, 388);
    this.drawSnowman(c, 790, 392);
    this.drawSnowman(c, 1120, 388);
    for (let i = 0; i < 10; i++) this.drawCandyPost(c, 290 + i * 118, 452, i % 2);
  }

  drawSnowman(c, x, y) {
    ell(c, x, y - 12, 20, 14, '#fff', '#9fb6e6', 2);
    ell(c, x, y - 34, 14, 12, '#fff', '#9fb6e6', 2);
    ell(c, x, y - 52, 10, 9, '#fff', '#9fb6e6', 2);
    poly(c, [[x, y - 52], [x + 12, y - 50], [x, y - 48]], '#ff8c42', INK, 1.5);
    ell(c, x - 3, y - 54, 1.4, 1.4, INK, null); ell(c, x + 3, y - 54, 1.4, 1.4, INK, null);
    rr(c, x - 9, y - 66, 18, 4, 1, '#d62839', INK, 1.5);
    rr(c, x - 6, y - 78, 12, 13, 2, '#d62839', INK, 1.5);
    rr(c, x - 10, y - 46, 20, 4, 2, '#2a9d8f', INK, 1.5);
  }

  drawCandyPost(c, x, y, k) {
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 34); c.arc(x + 6, y - 34, 6, Math.PI, 0);
    c.lineWidth = 8; c.strokeStyle = INK; c.stroke();
    c.lineWidth = 5; c.strokeStyle = '#fff'; c.stroke();
    c.setLineDash([5, 6]); c.strokeStyle = k ? '#d62839' : '#2a9d48'; c.stroke(); c.setLineDash([]);
  }

  drawWorkshop(c, game, t) {
    const w = game.workshop;
    const hitShake = w.hit > 0 ? Math.sin(t * 90) * 2 : 0;
    const by = 428;
    c.save();
    c.translate(hitShake, 0);
    // fumée
    for (let i = 0; i < 5; i++) {
      const k = (t * 0.35 + i / 5) % 1;
      c.globalAlpha = (1 - k) * 0.5;
      ell(c, 100 + k * 26 + Math.sin(t + i) * 5, by - 190 - k * 70, 7 + k * 12, 7 + k * 12, '#fff', null);
    }
    c.globalAlpha = 1;
    // cheminée
    rr(c, 86, by - 190, 26, 52, 3, '#8c5a3c', INK, 2.5);
    rr(c, 82, by - 196, 34, 10, 3, '#f4f9ff', INK, 2);
    // corps
    rr(c, -20, by - 136, 168, 136, 4, '#a5612f', INK, 3);
    c.strokeStyle = 'rgba(70,35,15,.45)'; c.lineWidth = 1.5;
    for (let y = by - 120; y < by - 5; y += 14) { c.beginPath(); c.moveTo(-20, y); c.lineTo(148, y); c.stroke(); }
    // fenêtres lumineuses
    for (const wx of [8, 98]) {
      const gl = c.createRadialGradient(wx + 16, by - 94, 4, wx + 16, by - 94, 50);
      gl.addColorStop(0, 'rgba(255,220,120,.55)'); gl.addColorStop(1, 'rgba(255,220,120,0)');
      c.fillStyle = gl; c.fillRect(wx - 34, by - 140, 100, 100);
      rr(c, wx, by - 112, 34, 38, 3, '#ffd86b', INK, 2.5);
      c.strokeStyle = INK; c.lineWidth = 2;
      c.beginPath(); c.moveTo(wx + 17, by - 112); c.lineTo(wx + 17, by - 74); c.moveTo(wx, by - 93); c.lineTo(wx + 34, by - 93); c.stroke();
      rr(c, wx - 4, by - 76, 42, 6, 2, '#f4f9ff', INK, 1.8);
    }
    // porte
    c.beginPath(); c.moveTo(48, by); c.lineTo(48, by - 54); c.arc(64, by - 54, 16, Math.PI, 0); c.lineTo(80, by); c.closePath();
    c.fillStyle = '#ffcf6b'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
    // toit
    poly(c, [[-34, by - 128], [64, by - 214], [162, by - 128]], '#c1121f', INK, 3);
    poly(c, [[-34, by - 128], [64, by - 214], [162, by - 128], [150, by - 128], [64, by - 196], [-22, by - 128]], '#f4f9ff', null);
    c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(-34, by - 128); c.lineTo(64, by - 214); c.lineTo(162, by - 128); c.stroke();
    // guirlande
    const cols = ['#ff595e', '#ffca3a', '#6be7ff', '#ff9be0', '#8ac926'];
    for (let i = 0; i <= 12; i++) {
      const f = i / 12;
      const px = -30 + f * 188;
      const py = by - 124 + Math.sin(f * Math.PI * 3) * 4 + 4;
      c.globalAlpha = 0.55 + 0.45 * Math.sin(t * 4 + i * 1.3);
      ell(c, px, py, 3.6, 3.6, cols[i % 5], null);
    }
    c.globalAlpha = 1;
    // étoile du toit
    star4(c, 64, by - 222, 9 + Math.sin(t * 3) * 1.2, '#ffd23f');
    // enseigne
    rr(c, 20, by - 168, 86, 22, 5, '#5c3a21', INK, 2.5);
    c.fillStyle = '#ffe9a8'; c.font = '900 14px ui-rounded, "Trebuchet MS", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('ATELIER', 63, by - 157);
    c.restore();
    // festin
    c.save(); c.translate(130, 452);
    drawFeastTable(c, w.hp / w.max);
    c.restore();
    // barre de PV
    this.hpBar(c, 6, by - 242, 128, 12, w.hp / w.max, '#ff6b6b');
  }

  // ------------------------------------------------------------ soucoupe-mère

  drawSpawnGate(c, t) {
    const x = SPAWN_X + 4;
    const pulse = 0.6 + 0.4 * Math.sin(t * 3);
    const bg = c.createRadialGradient(x, 428, 4, x, 428, 70);
    bg.addColorStop(0, `rgba(160,255,190,${0.55 * pulse})`); bg.addColorStop(1, 'rgba(160,255,190,0)');
    c.fillStyle = bg; c.fillRect(x - 80, 360, 160, 100);
    c.save(); c.translate(x, 428); c.scale(1, 0.3);
    c.strokeStyle = `rgba(190,255,215,${0.5 + 0.3 * pulse})`; c.lineWidth = 5;
    c.beginPath(); c.arc(0, 0, 40 + Math.sin(t * 4) * 3, 0, TAU); c.stroke();
    c.beginPath(); c.arc(0, 0, 24, t, t + 4); c.stroke();
    c.restore();
  }

  drawSaucer(c, game, t) {
    const s = game.saucer;
    const gy = s.y;
    const ratio = Math.max(0, s.hp / s.max);
    if (s.gone) {
      for (const p of this.smoke) {
        const k = (t * 0.25 * p.s + p.p) % 1;
        c.globalAlpha = (1 - k) * 0.45;
        ell(c, s.x + p.dx * (0.5 + k), gy - 10 - k * 120, 12 + k * 26, 10 + k * 18, '#6c7589', null);
      }
      c.globalAlpha = 1;
      return;
    }
    const dying = s.dead;
    const jolt = dying ? (Math.random() - 0.5) * 7 : s.hit > 0 ? (Math.random() - 0.5) * 3.2 : 0;
    const hover = dying ? Math.min(s.explT, 1.5) * 5 : Math.sin(t * 2) * 3;
    if (!dying) this.drawSpawnGate(c, t);

    const k = SAUCER_HW / 62;
    c.save();
    c.translate(s.x + jolt, hover + gy);
    c.scale(k, k);
    c.translate(0, -gy);
    const beam = c.createLinearGradient(0, gy - 70, 0, gy);
    beam.addColorStop(0, 'rgba(170,255,200,.28)'); beam.addColorStop(1, 'rgba(170,255,200,0)');
    c.fillStyle = beam;
    c.beginPath(); c.moveTo(-26, gy - 66); c.lineTo(26, gy - 66); c.lineTo(52, gy); c.lineTo(-52, gy); c.closePath(); c.fill();
    c.lineCap = 'round';
    for (const dx of [-46, 0, 46]) {
      c.beginPath(); c.moveTo(dx * 0.6, gy - 64); c.lineTo(dx * 1.05, gy - 3);
      c.lineWidth = 9; c.strokeStyle = INK; c.stroke();
      c.lineWidth = 5; c.strokeStyle = '#8b94a8'; c.stroke();
      ell(c, dx * 1.05, gy - 2, 11, 4.5, '#6c7589', INK, 2);
    }
    ell(c, 0, gy - 100, 28, 27, 'rgba(130,240,205,.9)', INK, 3);
    ell(c, 0, gy - 98, 9, 10, '#8aff9a', INK, 1.6);
    ell(c, -3, gy - 100, 1.8, 2.4, INK, null); ell(c, 3, gy - 100, 1.8, 2.4, INK, null);
    ell(c, -10, gy - 112, 7, 4, 'rgba(255,255,255,.7)', null);
    ell(c, 0, gy - 68, 46, 15, '#6c7589', INK, 3);
    ell(c, 0, gy - 80, 62, 20, '#9aa5b8', INK, 3.2);
    ell(c, 0, gy - 85, 54, 11, '#c3cad8', null);
    for (let i = -3; i <= 3; i++) {
      const lx = i * 16;
      const ly = gy - 72 + (1 - Math.abs(lx) / 62) * 6;
      c.globalAlpha = 0.55 + 0.45 * Math.sin(t * 6 + i * 1.4);
      ell(c, lx, ly, 3.6, 3.6, ['#ff595e', '#ffca3a', '#6be7ff'][(i + 3) % 3], null);
    }
    c.globalAlpha = 1;
    c.beginPath(); c.moveTo(0, gy - 126); c.lineTo(0, gy - 142); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
    ell(c, 0, gy - 145, 4.5, 4.5, Math.sin(t * 8) > 0 ? '#ff595e' : '#7a1f26', INK, 1.5);

    if (ratio < 0.7) {
      c.strokeStyle = 'rgba(40,30,50,.85)'; c.lineWidth = 2; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(-34, gy - 90); c.lineTo(-26, gy - 82); c.lineTo(-32, gy - 76); c.lineTo(-22, gy - 70); c.stroke();
      if (ratio < 0.4) {
        c.beginPath(); c.moveTo(22, gy - 92); c.lineTo(30, gy - 84); c.lineTo(24, gy - 78); c.lineTo(34, gy - 70); c.stroke();
        c.beginPath(); c.moveTo(-8, gy - 96); c.lineTo(-2, gy - 88); c.lineTo(-10, gy - 82); c.stroke();
      }
    }
    if (ratio < 0.5 || dying) {
      const n = dying ? 9 : ratio < 0.25 ? 6 : 3;
      for (let i = 0; i < n; i++) {
        const k = (t * 0.9 + i / n) % 1;
        const fx = -44 + ((i * 37) % 88);
        c.globalAlpha = (1 - k) * (dying ? 0.8 : 0.6);
        ell(c, fx + Math.sin(t * 3 + i) * 5, gy - 88 - k * 70, 6 + k * 16, 6 + k * 14, ratio < 0.25 || dying ? '#3b3b4a' : '#6c7589', null);
      }
      c.globalAlpha = 1;
    }
    if (ratio < 0.3 || dying) {
      for (let i = 0; i < 4; i++) {
        const fx = -40 + i * 26;
        const fh = 12 + 8 * Math.abs(Math.sin(t * 9 + i * 2));
        poly(c, [[fx - 6, gy - 84], [fx, gy - 84 - fh], [fx + 6, gy - 84]], i % 2 ? '#ffca3a' : '#ff7a3d', null);
      }
    }
    if (s.hit > 0 || (dying && Math.floor(t * 18) % 2)) {
      c.globalAlpha = dying ? 0.5 : (s.hit / 0.14) * 0.5;
      ell(c, 0, gy - 82, 62, 21, '#ffffff', null);
      ell(c, 0, gy - 100, 27, 26, '#ffffff', null);
      c.globalAlpha = 1;
    }
    c.restore();

    if (dying) return;
    const recent = game.t - s.lastHit < 5;
    const bw = 150;
    const bx = s.x - bw / 2;
    const by = gy - 188 * k + 12;
    c.globalAlpha = recent || ratio < 1 ? 1 : 0.5;
    this.hpBar(c, bx, by, bw, 12, ratio, '#7dff9a');
    c.font = '900 13px ui-rounded, "Trebuchet MS", system-ui, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.lineWidth = 3.5; c.strokeStyle = 'rgba(20,14,40,.9)'; c.lineJoin = 'round';
    const label = `Soucoupe-Mère ${Math.max(1, Math.ceil(ratio * 100))} %`;
    c.strokeText(label, s.x, by - 4);
    c.fillStyle = '#ffe9b8'; c.fillText(label, s.x, by - 4);
    c.globalAlpha = 1;
  }

  drawFlash(c, game) {
    const s = game.saucer;
    if (!s || !s.gone) return;
    const k = s.explT - 1.5;
    if (k < 0 || k > 0.6) return;
    c.fillStyle = `rgba(255,250,230,${(1 - k / 0.6) * 0.85})`;
    c.fillRect(0, 0, this.viewW, VIEW_H);
  }

  drawZap(c, e) {
    const p = e.t / e.dur;
    const dx = e.x1 - e.x0;
    const dy = e.y1 - e.y0;
    const n = 7;
    for (const [w, col] of [[7, 'rgba(120,255,170,.5)'], [2.5, '#f2fff6']]) {
      c.globalAlpha = 1 - p;
      c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.lineCap = 'round';
      c.beginPath(); c.moveTo(e.x0, e.y0);
      for (let i = 1; i < n; i++) {
        const f = i / n;
        c.lineTo(e.x0 + dx * f + Math.sin(e.t * 90 + i * 5) * 9, e.y0 + dy * f + Math.cos(e.t * 80 + i * 3) * 9);
      }
      c.lineTo(e.x1, e.y1); c.stroke();
    }
    c.globalAlpha = 1;
    ell(c, e.x1, e.y1, 16 * (1 - p) + 6, 16 * (1 - p) + 6, 'rgba(190,255,215,.6)', null);
  }

  // ------------------------------------------------------------ repères hors écran

  pill(c, x, y, text, color, alpha, dir) {
    const fs = Math.max(15, 13.5 / (this.cssScale || 1));
    c.font = `900 ${fs}px ui-rounded, "Trebuchet MS", system-ui, sans-serif`;
    const tw = c.measureText(text).width;
    const ah = fs * 1.15;
    const w = tw + ah + fs * 0.9;
    const h = fs * 1.9;
    const x0 = dir < 0 ? x : x - w;
    c.globalAlpha = alpha;
    rr(c, x0, y - h / 2, w, h, h / 2, color, INK, 2);
    c.fillStyle = '#fff';
    c.beginPath();
    if (dir < 0) {
      const ax = x0 + fs * 0.6;
      c.moveTo(ax + ah * 0.55, y - ah * 0.5); c.lineTo(ax, y); c.lineTo(ax + ah * 0.55, y + ah * 0.5);
    } else {
      const ax = x0 + w - fs * 0.6;
      c.moveTo(ax - ah * 0.55, y - ah * 0.5); c.lineTo(ax, y); c.lineTo(ax - ah * 0.55, y + ah * 0.5);
    }
    c.closePath(); c.fill();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 3; c.strokeStyle = 'rgba(20,14,40,.85)'; c.lineJoin = 'round';
    const tx = dir < 0 ? x0 + w / 2 + ah * 0.5 : x0 + w / 2 - ah * 0.5;
    c.strokeText(text, tx, y + 1);
    c.fillStyle = '#fff'; c.fillText(text, tx, y + 1);
    c.globalAlpha = 1;
    const pad = 12 / (this.cssScale || 1);
    return { x: x0 - pad, y: y - h / 2 - pad, w: w + pad * 2, h: h + pad * 2 };
  }

  drawIndicators(c, game, t) {
    this.hot.left = null;
    this.hot.right = null;
    if (game.mode !== 'battle' || this.viewW >= game.worldW) return;
    const cam = this.cam;
    const vw = this.viewW;
    let behind = 0;
    let ahead = 0;
    for (const e of game.enemies) {
      if (e.x < cam + 10) behind++;
      else if (e.x > cam + vw - 10) ahead++;
    }
    const y = 262;
    const pulse = 0.75 + 0.25 * Math.sin(t * 8);
    if (cam > 60) {
      const hurt = game.workshop.hit > 0;
      const danger = behind > 0 || hurt;
      const label = behind > 0 ? `Atelier : ${behind} alien${behind > 1 ? 's' : ''} !` : hurt ? 'Atelier touché !' : 'Atelier';
      this.hot.left = this.pill(c, 6, y, label, danger ? '#d6322f' : 'rgba(44,68,145,.9)', danger ? pulse : 0.6, -1);
    }
    const s = game.saucer;
    if (cam + vw < SAUCER_X + SAUCER_HW - 30) {
      let label = 'Soucoupe';
      if (s && !s.dead && s.hp < s.max) label = `Soucoupe ${Math.max(1, Math.ceil((s.hp / s.max) * 100))} %`;
      if (ahead > 0) label = `${ahead} alien${ahead > 1 ? 's' : ''}`;
      const warm = ahead > 0;
      this.hot.right = this.pill(c, vw - 6, y, label, warm ? '#d97a1d' : 'rgba(44,68,145,.9)', warm ? 0.95 : 0.6, 1);
    }
  }

  // ------------------------------------------------------------ radar (carte du champ de bataille)

  setRadar(canvas) {
    this.radar = canvas;
    this.radarCtx = canvas.getContext('2d');
    this.radarW = 0;
    this.radarH = 0;
  }

  radarX(worldX) {
    const pad = 16;
    return pad + (worldX / (this.worldW || WORLD_W)) * (this.radarW - pad * 2);
  }

  radarToWorld(px) {
    const pad = 16;
    return ((px - pad) / (this.radarW - pad * 2)) * (this.worldW || WORLD_W);
  }

  drawRadar(game, t) {
    const cv = this.radar;
    if (!cv) return;
    const w = cv.clientWidth;
    const h = cv.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    this.radarW = w;
    this.radarH = h;
    const c = this.radarCtx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    const cy = h / 2;
    const danger = game.enemies.some((e) => e.x < 330);
    rr(c, 1, 1, w - 2, h - 2, (h - 2) / 2, 'rgba(10,16,44,.78)', danger && Math.sin(t * 8) > 0 ? '#ff6b6b' : 'rgba(255,255,255,.4)', 2);
    c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(this.radarX(0), cy + 6); c.lineTo(this.radarX(this.worldW), cy + 6); c.stroke();
    const x0 = this.radarX(this.cam);
    const x1 = this.radarX(this.cam + this.viewW);
    rr(c, x0, 3, Math.max(6, x1 - x0), h - 6, 5, 'rgba(255,255,255,.16)', '#fff', 1.5);
    const hx = this.radarX(60);
    const wf = game.workshop.hp / game.workshop.max;
    c.fillStyle = wf < 0.35 ? '#ff6b6b' : '#ffcf8a';
    c.beginPath(); c.moveTo(hx - 8, cy + 2); c.lineTo(hx, cy - 7); c.lineTo(hx + 8, cy + 2); c.closePath(); c.fill();
    c.fillStyle = '#a5612f'; c.fillRect(hx - 6, cy + 1, 12, 7);
    const s = game.saucer;
    if (s && !s.gone) {
      const sx = this.radarX(s.x);
      const sr = Math.max(0, s.hp / s.max);
      c.fillStyle = s.dead ? '#ff9e5b' : sr < 0.35 ? '#ff6b6b' : '#9aa5b8';
      c.beginPath(); c.ellipse(sx, cy + 2, 10, 4.5, 0, 0, TAU); c.fill();
      c.fillStyle = '#7ef0c4';
      c.beginPath(); c.ellipse(sx, cy - 2, 5, 4.5, 0, Math.PI, 0); c.fill();
    }
    for (const a of game.allies) {
      c.fillStyle = '#8fd3ff';
      const r = a.hw > 20 ? 3.2 : 2.2;
      c.beginPath(); c.arc(this.radarX(a.x), cy + 6, r, 0, TAU); c.fill();
    }
    for (const e of game.enemies) {
      const big = e.def.hw > 20;
      c.fillStyle = big ? '#ffb347' : '#ff6b6b';
      const r = big ? 3.6 : 2.3;
      c.fillRect(this.radarX(e.x) - r, cy + 6 - r, r * 2, r * 2);
    }
    const hero = game.hero;
    c.fillStyle = hero.dead ? '#888' : '#ffd23f';
    c.strokeStyle = '#3a2216'; c.lineWidth = 1.5;
    c.beginPath(); c.arc(this.radarX(hero.x), cy + 6, 4.2, 0, TAU); c.fill(); c.stroke();
  }

  drawPortal(c, game, t) {
    const x = 905;
    const pulse = 0.6 + 0.4 * Math.sin(t * 3);
    const bg = c.createRadialGradient(x, 428, 4, x, 428, 70);
    bg.addColorStop(0, `rgba(160,255,190,${0.6 * pulse})`); bg.addColorStop(1, 'rgba(160,255,190,0)');
    c.fillStyle = bg; c.fillRect(x - 80, 360, 160, 100);
    c.save(); c.translate(x, 428); c.scale(1, 0.3);
    c.strokeStyle = `rgba(190,255,215,${0.5 + 0.3 * pulse})`; c.lineWidth = 5;
    c.beginPath(); c.arc(0, 0, 44 + Math.sin(t * 4) * 3, 0, TAU); c.stroke();
    c.beginPath(); c.arc(0, 0, 28, t, t + 4); c.stroke();
    c.restore();
    const hover = Math.sin(t * 2) * 6;
    const beam = c.createLinearGradient(0, 270, 0, 430);
    beam.addColorStop(0, 'rgba(170,255,200,.45)'); beam.addColorStop(1, 'rgba(170,255,200,.05)');
    c.fillStyle = beam;
    c.beginPath(); c.moveTo(x - 30, 285 + hover); c.lineTo(x + 30, 285 + hover); c.lineTo(x + 50, 430); c.lineTo(x - 50, 430); c.closePath(); c.fill();
    ell(c, x, 262 + hover, 22, 18, 'rgba(120,240,200,.8)', INK, 2.5);
    ell(c, x, 280 + hover, 58, 17, '#9aa5b8', INK, 3);
    ell(c, x, 276 + hover, 50, 10, '#c3cad8', null);
    for (let i = -2; i <= 2; i++) {
      c.globalAlpha = 0.6 + 0.4 * Math.sin(t * 6 + i);
      ell(c, x + i * 18, 284 + hover, 3.5, 3.5, ['#ff595e', '#ffca3a', '#6be7ff'][(i + 2) % 3], null);
    }
    c.globalAlpha = 1;
    ell(c, x - 7, 258 + hover, 5, 3, 'rgba(255,255,255,.7)', null);
  }

  // ------------------------------------------------------------ monde dynamique

  drawWorld(c, game, t) {
    if (game.mode === 'bonus') { this.drawBonusWorld(c, game, t); return; }
    const drawables = [];
    for (const a of game.allies) drawables.push(a);
    for (const e of game.enemies) drawables.push(e);
    if (!game.hero.dead) drawables.push(game.hero);
    drawables.sort((a, b) => a.y - b.y);
    for (const u of drawables) this.drawUnit(c, u, game);
    this.drawProjectiles(c, game);
    this.drawEffects(c, game, t);
    this.drawFx(c, game);
  }

  drawUnit(c, u, game) {
    const fn = DRAWERS[u.id];
    if (!fn) return;
    const face = u.isHero ? u.face : u.side === 'ally' ? 1 : -1;
    const pop = u.popT ? 1 + Math.sin((u.popT / 0.35) * Math.PI) * 0.25 : 1;
    const flash = u.hitFlash > 0;
    c.save();
    c.translate(u.x + (flash ? (Math.random() - 0.5) * 3 : 0), u.y);
    c.scale(face * pop, pop);
    if (u.inv > 0 && Math.floor(game.t * 14) % 2) c.globalAlpha = 0.45;
    const frozen = u.freezeT > 0;
    const kind = u.isHero ? (u.atkKind === 'throw' || u.atkKind === 'special' ? 'throw' : 'melee') : undefined;
    const atkDur = u.isHero ? (u.atkKind === 'melee' ? 0.25 : 0.22) : 0.28;
    fn(c, {
      t: frozen ? u.anim : u.anim * 1.0, walk: frozen ? 0 : u.walk,
      atk: u.atkT > 0 ? Math.min(1, u.atkT / atkDur) : 0, kind, rage: u.rage,
    });
    if (frozen) {
      c.globalAlpha = 0.5; c.fillStyle = '#bfe6ff';
      rr(c, -u.hw - 6, -(u.def.id === 'boss' ? 170 : 90), u.hw * 2 + 12, u.def.id === 'boss' ? 170 : 90, 10, 'rgba(160,220,255,.55)', '#e8f6ff', 2.5);
      c.globalAlpha = 1;
    } else if (u.slowT > 0 && u.side === 'enemy') {
      c.globalAlpha = 0.25; ell(c, 0, -30, u.hw + 6, 38, '#9fd8ff', null); c.globalAlpha = 1;
    }
    if (flash) {
      c.globalAlpha = 0.35; ell(c, 0, -34, u.hw + 4, 40, '#ffffff', null);
    }
    c.restore();
    if (u.side === 'enemy' && u.hp < u.max) {
      const top = u.def.id === 'boss' ? 200 : u.def.id === 'chou' ? 140 : 84;
      this.hpBar(c, u.x - 18, u.y - top, 36, 5, u.hp / u.max, '#7dff9a', true);
    } else if (u.side === 'ally' && u.hp < u.max) {
      this.hpBar(c, u.x - 16, u.y - 72 - (u.isHero ? 28 : 0), 32, 5, u.hp / u.max, '#7dff9a', true);
    }
    if (u.isHero) {
      this.hpBar(c, u.x - 24, u.y - 118, 48, 6, u.hp / u.max, '#7dff9a', true);
    }
  }

  hpBar(c, x, y, w, h, f, color, small = false) {
    f = Math.max(0, Math.min(1, f));
    rr(c, x, y, w, h, h / 2, 'rgba(20,20,40,.7)', INK, small ? 1.2 : 2);
    if (f > 0) rr(c, x + 1, y + 1, Math.max(h - 2, (w - 2) * f), h - 2, (h - 2) / 2, f < 0.3 ? '#ff6b6b' : color, null);
  }

  drawProjectiles(c, game) {
    for (const p of game.projs) {
      c.save(); c.translate(p.x, p.y);
      if (p.kind === 'bauble') drawBaubleProj(c, p.tint);
      else if (p.kind === 'snow') { ell(c, 0, 0, 6.5, 6.5, '#ffffff', '#8fb7e0', 1.8); }
      else if (p.kind === 'sauce') { ell(c, 0, 0, 7, 7, '#ff6b3d', INK, 1.8); ell(c, -2, -2, 2, 2, '#ffd0a8', null); }
      else if (p.kind === 'raclette') {
        ell(c, 0, 0, 13, 13, '#ffd23f', INK, 2.2); ell(c, -3, -3, 3, 3, '#fff3a6', null);
        for (let i = 1; i <= 3; i++) { c.globalAlpha = 0.25; ell(c, -Math.sign(p.vx) * i * 10, 0, 10 - i * 2, 8 - i * 2, '#ffd23f', null); }
        c.globalAlpha = 1;
      }
      c.restore();
    }
  }

  drawEffects(c, game, t) {
    for (const e of game.effects) {
      if (e.type === 'pie') {
        const p = Math.min(1, e.t / e.dur);
        const x = e.x0 + (e.x1 - e.x0) * p;
        const y = e.y0 + (425 - e.y0) * p - Math.sin(p * Math.PI) * 150;
        c.save(); c.translate(x, y); c.rotate(p * 7); c.scale(1.5, 1.5); drawPie(c, 24); c.restore();
        c.globalAlpha = 0.25; ell(c, e.x1, 428, e.r, 14, '#d62839', null); c.globalAlpha = 1;
      } else if (e.type === 'gift') {
        if (e.t < e.delay) continue;
        const p = Math.min(1, (e.t - e.delay) / e.fall);
        const y = -40 + (e.y - -40) * p * p;
        c.globalAlpha = 0.2 + 0.2 * p; ell(c, e.x, e.y, 22 * p, 6 * p, '#000', null); c.globalAlpha = 1;
        c.save(); c.translate(e.x, y); c.rotate(Math.sin(e.t * 9) * 0.3); drawGiftBox(c, e.color, 1.3); c.restore();
      } else if (e.type === 'zap') {
        this.drawZap(c, e);
      } else if (e.type === 'ring') {
        const p = e.t / e.dur;
        c.globalAlpha = 1 - p; c.strokeStyle = e.color; c.lineWidth = 6 * (1 - p) + 1;
        c.beginPath(); c.ellipse(e.x, e.y, e.r * p, e.r * p * 0.3, 0, 0, TAU); c.stroke(); c.globalAlpha = 1;
      }
    }
  }

  drawFx(c, game) {
    for (const p of game.fx) {
      const k = 1 - p.t / p.life;
      c.globalAlpha = Math.max(0, Math.min(1, k * 1.5));
      c.fillStyle = p.color;
      if (p.shape === 'star') star4(c, p.x, p.y, p.size * 1.6 * k + 1, p.color);
      else if (p.shape === 'confetti') { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillRect(-3, -1.5, 6, 3); c.restore(); }
      else if (p.shape === 'bit') { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillRect(-p.size / 2, -p.size / 2, p.size, p.size); c.restore(); }
      else { c.beginPath(); c.arc(p.x, p.y, p.size * (0.5 + k * 0.5), 0, TAU); c.fill(); }
    }
    c.globalAlpha = 1;
    for (const f of game.floats) {
      const k = f.t / f.life;
      c.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      c.font = `900 ${f.size * (1 + Math.max(0, 0.3 - k) * 1.2)}px ui-rounded, "Trebuchet MS", system-ui, sans-serif`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 4; c.strokeStyle = 'rgba(30,20,50,.85)'; c.lineJoin = 'round';
      c.strokeText(f.text, f.x, f.y);
      c.fillStyle = f.color; c.fillText(f.text, f.x, f.y);
    }
    c.globalAlpha = 1;
  }

  drawBonusWorld(c, game, t) {
    // traîneau qui largue les cadeaux
    const sx = game.sleighX; const sy = 150 + Math.sin(t * 3) * 6;
    c.save(); c.translate(sx, sy);
    rr(c, -34, -6, 68, 20, 8, '#c1121f', INK, 2.5);
    c.beginPath(); c.moveTo(-34, 14); c.quadraticCurveTo(-48, 24, -30, 24); c.lineTo(34, 24);
    c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
    for (let i = 0; i < 3; i++) drawGiftBox(c, ['#4361ee', '#2a9d8f', '#f4a261'][i], 0.55 + i * 0.08);
    c.translate(40, 0);
    for (let i = 0; i < 2; i++) {
      c.save(); c.translate(36 + i * 34, 6 + Math.sin(t * 8 + i) * 3);
      ell(c, 0, 0, 14, 8, '#8b5a33'); ell(c, 14, -6, 7, 6, '#8b5a33'); ell(c, 19, -6, 2, 2, '#ffd23f', null);
      c.restore();
    }
    c.restore();
    for (const g of game.gifts) {
      c.save(); c.translate(g.x, g.y); c.rotate(Math.sin(g.rot) * 0.4);
      if (g.kind === 'coal') drawCoal(c, 1.1);
      else drawGiftBox(c, g.color, g.kind === 'gold' ? 1.25 : 1, g.kind === 'gold');
      c.restore();
    }
    const h = game.hero;
    const fn = DRAWERS[h.id];
    c.save(); c.translate(h.x, h.y); c.scale(h.face, 1);
    fn(c, { t: h.anim, walk: game.stun > 0 ? 0 : h.walk, atk: 0, kind: 'melee' });
    // panier de cadeaux
    c.translate(26, -34);
    rr(c, -2, -10, 30, 22, 6, '#c9974e', INK, 2.5);
    c.strokeStyle = '#8a5a22'; c.lineWidth = 1.5;
    for (let x = 6; x < 26; x += 6) { c.beginPath(); c.moveTo(x, -9); c.lineTo(x, 11); c.stroke(); }
    c.restore();
    if (game.stun > 0) {
      c.font = '900 20px ui-rounded, system-ui'; c.textAlign = 'center'; c.fillStyle = '#fff';
      c.fillText('Aïe !', h.x, h.y - 120);
    }
    this.drawFx(c, game);
  }

  drawSnow(c, dt, cam, vis) {
    c.fillStyle = '#fff';
    const w = this.viewW;
    for (const s of this.snow) {
      s.y += (22 + 36 * s.z) * dt;
      s.x += (Math.sin(this.time * 0.8 + s.p) * 12 - 8) * dt * s.z;
      if (s.y > VIEW_H + 6) { s.y = -6; s.x = Math.random() * WORLD_W; }
      let x = (((s.x - cam * (0.6 + 0.4 * s.z)) % WORLD_W) + WORLD_W) % WORLD_W;
      if (x > w + 6) continue;
      c.globalAlpha = 0.55 + 0.35 * s.z * 0.8;
      c.beginPath(); c.arc(x, s.y, 1 + s.z * 1.5, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
  }

  drawForeground(c, cam) {
    c.save();
    c.translate(-cam * 1.1, 0);
    c.fillStyle = '#f7fbff';
    c.beginPath(); c.moveTo(-60, VIEW_H);
    for (let x = -60; x <= WORLD_W + 120; x += 80) c.quadraticCurveTo(x + 40, 482 + ((x / 80) % 2) * 10, x + 80, 494);
    c.lineTo(WORLD_W + 120, VIEW_H); c.closePath(); c.fill();
    c.restore();
  }

  drawStorm(c, game, t) {
    if (game.mode !== 'battle' || game.stormT <= 0) return;
    const a = Math.min(1, game.stormT / 1.2);
    c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    c.fillStyle = `rgba(190,225,255,${0.2 * a})`;
    c.fillRect(0, 0, this.viewW, VIEW_H);
    c.strokeStyle = `rgba(255,255,255,${0.7 * a})`; c.lineWidth = 2;
    for (let i = 0; i < 70; i++) {
      const x = ((i * 97 + t * 700) % (this.viewW + 200)) - 100;
      const y = (i * 53 + t * 300) % VIEW_H;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x - 26, y + 9); c.stroke();
    }
  }
}

function star4(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 ? r * 0.35 : r;
    const a = -Math.PI / 2 + (i * Math.PI) / 4;
    c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  c.closePath();
  c.fill();
}
