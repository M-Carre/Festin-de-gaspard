// Décors le long du terrain : 6 zones d'ambiance, plusieurs plans en parallaxe, variations selon le niveau.
// Tout est dessiné en code. Seuls les éléments visibles sont dessinés (indexés par position), les motifs
// complexes sont mis en cache dans de petits canevas pour rester fluide sur iPhone.
import {
  WORLD_W, VIEW_H, ZONES, SAUCER_X,
} from './data.js';
import {
  INK, ell, poly, rr, drawGiftBox,
} from './art.js';

const TAU = Math.PI * 2;
export const GROUND_Y = 372;

const hash = (i, s = 0) => {
  const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export function zoneAt(x) {
  for (const z of ZONES) if (x < z.to) return z;
  return ZONES[ZONES.length - 1];
}

// Teintes de ciel, de neige et de météo selon le niveau.
export const THEMES = {
  1: {
    nom: 'Crépuscule', sky: ['#2b2f6f', '#7d5fae', '#f0a3a8', '#ffd7a8'], stars: 0.45, aurora: 0.3, auroraCols: ['120,255,190', '255,180,220', '160,170,255'],
    snow: 70, wind: -8, ground: ['#fbf8ff', '#e6e9fb', '#bccae9'], far: '#b7b4e6', hill: '#e2dcf2', moon: 0.9, haze: null,
  },
  2: {
    nom: 'Nuit bleue', sky: ['#141f4d', '#3b57a5', '#e8a2a6', '#ffd0a8'], stars: 1, aurora: 0.5, auroraCols: ['120,255,190', '110,200,255', '190,140,255'],
    snow: 110, wind: -8, ground: ['#f7fbff', '#e1edfb', '#b7cdeb'], far: '#9fb6e6', hill: '#d4e3f7', moon: 1, haze: null,
  },
  3: {
    nom: 'Nuit glacée', sky: ['#0a2745', '#1f6f8f', '#78d0c6', '#d9f7f1'], stars: 0.9, aurora: 0.95, auroraCols: ['90,255,200', '80,230,255', '150,255,170'],
    snow: 90, wind: -6, ground: ['#f2fcff', '#d9f1fa', '#a9d3ec'], far: '#8fc3dc', hill: '#cbe7f2', moon: 0.8, haze: 'rgba(170,240,255,.10)',
  },
  4: {
    nom: 'Tempête de neige', sky: ['#2a3347', '#58667f', '#98a5ba', '#cfd6e2'], stars: 0, aurora: 0, auroraCols: ['200,220,255', '200,220,255', '200,220,255'],
    snow: 230, wind: -70, ground: ['#f1f4f9', '#dbe2ee', '#b0bdd4'], far: '#8793ad', hill: '#c3ccdb', moon: 0.25, haze: 'rgba(225,232,245,.16)',
  },
  5: {
    nom: 'Aurore boréale', sky: ['#150a3a', '#43207a', '#c04a9a', '#ffb3a0'], stars: 1, aurora: 1.35, auroraCols: ['255,120,220', '90,255,200', '140,160,255'],
    snow: 100, wind: -10, ground: ['#fcf6ff', '#e7defa', '#b9aee6'], far: '#9a86d6', hill: '#d6caf0', moon: 0.7, haze: null,
  },
  6: {
    nom: 'Ciel envahi', sky: ['#16041f', '#3b0f3f', '#8a1f4a', '#ff8a5c'], stars: 0.5, aurora: 0.55, auroraCols: ['120,255,160', '255,90,120', '120,255,160'],
    snow: 90, wind: -14, ground: ['#f6f0f6', '#ddd0e4', '#b3a2c8'], far: '#8d5a9a', hill: '#c7b0d4', moon: 0.3, haze: 'rgba(255,90,110,.07)', alien: true,
  },
  bonus: {
    nom: 'Veille de Noël', sky: ['#1a1450', '#4a3a98', '#e29bb0', '#ffe0a8'], stars: 1, aurora: 0.45, auroraCols: ['255,210,120', '120,255,190', '190,140,255'],
    snow: 90, wind: -8, ground: ['#fffaf2', '#f1e7e8', '#cdbfdc'], far: '#a89ad8', hill: '#e6dcf0', moon: 1, haze: null,
  },
};

export class Decor {
  constructor() {
    this.theme = THEMES[2];
    this.themeKey = 2;
    this.sprites = new Map();
    this.spriteScale = 1;
    this.stars = Array.from({ length: 90 }, (_, i) => ({ x: hash(i, 1), y: hash(i, 2) * 210, s: 0.6 + hash(i, 3) * 1.6, p: hash(i, 4) * 6 }));
    this.snow = Array.from({ length: 240 }, (_, i) => ({ x: hash(i, 5), y: hash(i, 6) * VIEW_H, z: 0.4 + hash(i, 7) * 1.2, p: hash(i, 8) * 6 }));
    this.sparks = Array.from({ length: 26 }, (_, i) => ({ x: hash(i, 9), y: hash(i, 10), p: hash(i, 11) * 6 }));
  }

  setLevel(key) {
    const k = THEMES[key] ? key : 2;
    this.themeKey = k;
    this.theme = THEMES[k];
    this.skyCache = null;
  }

  setScale(scale) {
    const s = Math.min(2.5, Math.max(0.75, scale));
    if (Math.abs(s - this.spriteScale) > this.spriteScale * 0.2) {
      this.spriteScale = s;
      this.sprites.clear();
    }
  }

  sprite(key, w, h, ox, oy, fn) {
    let s = this.sprites.get(key);
    if (!s) {
      const k = this.spriteScale;
      const cv = document.createElement('canvas');
      cv.width = Math.ceil(w * k);
      cv.height = Math.ceil(h * k);
      const g = cv.getContext('2d');
      g.scale(k, k);
      g.translate(ox, oy);
      fn(g);
      s = { cv, w: cv.width / k, h: cv.height / k, ox, oy };
      this.sprites.set(key, s);
    }
    return s;
  }

  blit(c, s, x, y, alpha = 1) {
    if (alpha !== 1) c.globalAlpha = alpha;
    c.drawImage(s.cv, x - s.ox, y - s.oy, s.w, s.h);
    if (alpha !== 1) c.globalAlpha = 1;
  }

  // ------------------------------------------------------------ plans lointains (ciel, montagnes, collines)

  drawSky(c, t, cam, vw) {
    const th = this.theme;
    const g = c.createLinearGradient(0, 0, 0, 380);
    g.addColorStop(0, th.sky[0]);
    g.addColorStop(0.5, th.sky[1]);
    g.addColorStop(0.85, th.sky[2]);
    g.addColorStop(1, th.sky[3]);
    c.fillStyle = g;
    c.fillRect(0, 0, vw, 400);
    if (th.stars > 0) {
      c.fillStyle = '#fff';
      for (const s of this.stars) {
        const x = ((s.x * vw * 1.4 - cam * 0.03) % vw + vw) % vw;
        c.globalAlpha = th.stars * (0.4 + 0.5 * Math.sin(t * 2 + s.p));
        c.beginPath(); c.arc(x, s.y, s.s, 0, TAU); c.fill();
      }
      c.globalAlpha = 1;
    }
    if (th.aurora > 0) this.drawAurora(c, t, cam, vw);
    if (th.moon > 0.2) {
      const mx = vw * 0.74 - cam * 0.04;
      const mg = c.createRadialGradient(mx, 95, 10, mx, 95, 110);
      mg.addColorStop(0, `rgba(255,248,210,${0.55 * th.moon})`);
      mg.addColorStop(1, 'rgba(255,248,210,0)');
      c.fillStyle = mg; c.fillRect(mx - 120, 0, 240, 240);
      c.globalAlpha = th.moon;
      ell(c, mx, 95, 30, 30, '#fff7d6', null);
      ell(c, mx - 9, 88, 6, 5, 'rgba(210,200,160,.55)', null);
      ell(c, mx + 10, 102, 8, 6, 'rgba(210,200,160,.45)', null);
      ell(c, mx + 6, 84, 3.5, 3, 'rgba(210,200,160,.5)', null);
      c.globalAlpha = 1;
    }
    this.drawSky2(c, t, cam, vw);
    if (th.alien) this.drawAlienSky(c, t, cam, vw);
  }

  drawAurora(c, t, cam, vw) {
    const th = this.theme;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      const base = 70 + i * 28;
      c.moveTo(0, base);
      for (let x = 0; x <= vw; x += 32) c.lineTo(x, base + Math.sin((x + cam * 0.1) * 0.012 + t * 0.5 + i * 2) * 26 + Math.sin(x * 0.03 + t) * 6);
      for (let x = vw; x >= 0; x -= 32) c.lineTo(x, base + 60 + Math.sin((x + cam * 0.1) * 0.01 + t * 0.4 + i) * 20);
      c.closePath();
      const gr = c.createLinearGradient(0, base - 20, 0, base + 90);
      const col = th.auroraCols[i];
      const a = Math.min(0.6, 0.22 * th.aurora);
      gr.addColorStop(0, `rgba(${col},0)`);
      gr.addColorStop(0.4, `rgba(${col},${a})`);
      gr.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = gr;
      c.fill();
    }
  }

  // Détails animés du ciel : traîneau du Père Noël au loin, étoile filante, rennes de la tempête.
  drawSky2(c, t, cam, vw) {
    const k = this.themeKey;
    if (k === 1 || k === 2 || k === 5 || k === 'bonus') {
      const period = 38;
      const p = (t % period) / period;
      const sx = -80 + p * (vw + 160);
      const sy = 120 + Math.sin(p * TAU * 1.5) * 16 - p * 20;
      c.save(); c.translate(sx, sy); c.scale(0.5, 0.5);
      c.globalAlpha = 0.85;
      rr(c, -20, -4, 40, 12, 5, '#c1121f', null);
      c.strokeStyle = '#7a1f1f'; c.lineWidth = 2; c.beginPath(); c.moveTo(-22, 10); c.quadraticCurveTo(-30, 16, -16, 16); c.lineTo(20, 16); c.stroke();
      ell(c, -2, -9, 7, 6, '#ffd23f', null);
      for (let i = 0; i < 3; i++) {
        const rx = 34 + i * 22;
        ell(c, rx, 4 + Math.sin(t * 6 + i) * 2, 9, 5, '#6b4429', null);
        ell(c, rx + 9, -1 + Math.sin(t * 6 + i) * 2, 4, 3.5, '#6b4429', null);
        if (i === 2) ell(c, rx + 12, -1, 2, 2, '#ff4d4d', null);
      }
      c.globalAlpha = 0.35; c.fillStyle = '#fff3c4';
      for (let i = 1; i < 9; i++) { c.beginPath(); c.arc(-24 - i * 9, 12 + Math.sin(i) * 2, 3 - i * 0.28, 0, TAU); c.fill(); }
      c.restore();
    }
    if (this.theme.stars > 0.3) {
      const period = 11;
      const p = ((t + 3) % period) / 1.4;
      if (p < 1) {
        const x0 = vw * 0.2 + ((Math.floor((t + 3) / period) * 197) % (vw * 0.5));
        c.strokeStyle = `rgba(255,255,255,${1 - p})`; c.lineWidth = 2;
        c.beginPath(); c.moveTo(x0 + p * 150, 30 + p * 60); c.lineTo(x0 + p * 150 - 30, 30 + p * 60 - 12); c.stroke();
      }
    }
  }

  drawAlienSky(c, t, cam, vw) {
    // projecteurs verts de la flotte et éclairs lointains
    for (let i = 0; i < 3; i++) {
      const bx = ((i * 330 + 140 - cam * 0.07) % (vw + 200) + vw + 200) % (vw + 200) - 60;
      const sway = Math.sin(t * 0.6 + i * 2) * 60;
      const g = c.createLinearGradient(bx, 40, bx + sway, 360);
      g.addColorStop(0, 'rgba(140,255,170,.28)'); g.addColorStop(1, 'rgba(140,255,170,0)');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(bx - 6, 40); c.lineTo(bx + 6, 40); c.lineTo(bx + sway + 46, 360); c.lineTo(bx + sway - 46, 360); c.closePath(); c.fill();
      ell(c, bx, 38, 20, 6, 'rgba(160,170,190,.8)', null);
      ell(c, bx, 33, 9, 6, 'rgba(120,255,200,.8)', null);
    }
    const f = (Math.sin(t * 0.9) * Math.sin(t * 2.3 + 1)) ** 8;
    if (f > 0.15) { c.fillStyle = `rgba(255,200,230,${f * 0.35})`; c.fillRect(0, 0, vw, 400); }
  }

  // mappe une abscisse du monde vers l'écran pour un plan de parallaxe p
  mapX(xw, camC, vw, p) {
    return vw / 2 + (xw - camC) * p;
  }

  forRange(camC, vw, p, spacing, margin, fn) {
    const half = vw / 2 / p + margin;
    const i0 = Math.floor((camC - half) / spacing);
    const i1 = Math.ceil((camC + half) / spacing);
    for (let i = i0; i <= i1; i++) {
      const xw = i * spacing + (hash(i, 12) - 0.5) * spacing * 0.7;
      if (xw < -60 || xw > WORLD_W + 60) continue;
      fn(i, xw, this.mapX(xw, camC, vw, p));
    }
  }

  drawFar(c, t, cam, vw, worldW) {
    const th = this.theme;
    const camC = cam + vw / 2;
    // montagnes
    c.fillStyle = th.far;
    c.beginPath(); c.moveTo(-10, 330);
    const pm = 0.18;
    for (let sx = -10; sx <= vw + 30; sx += 20) {
      const xw = camC + (sx - vw / 2) / pm;
      const h = 70 + 70 * Math.abs(Math.sin(xw * 0.0036 + 1.3)) + 38 * Math.abs(Math.sin(xw * 0.0097 + 0.4));
      c.lineTo(sx, 330 - h);
    }
    c.lineTo(vw + 30, 330); c.closePath(); c.fill();
    // neige sur les sommets (repérée sur les maxima)
    c.fillStyle = 'rgba(255,255,255,.85)';
    for (let sx = -10; sx <= vw + 30; sx += 20) {
      const xw = camC + (sx - vw / 2) / pm;
      const h = 70 + 70 * Math.abs(Math.sin(xw * 0.0036 + 1.3)) + 38 * Math.abs(Math.sin(xw * 0.0097 + 0.4));
      if (h > 150) {
        c.beginPath(); c.moveTo(sx - 22, 330 - h + 40); c.lineTo(sx, 330 - h); c.lineTo(sx + 22, 330 - h + 40); c.lineTo(sx + 8, 330 - h + 34); c.lineTo(sx, 330 - h + 44); c.lineTo(sx - 8, 330 - h + 34); c.closePath(); c.fill();
      }
    }
    // collines
    c.fillStyle = th.hill;
    c.beginPath(); c.moveTo(-10, 380);
    const ph = 0.4;
    for (let sx = -10; sx <= vw + 30; sx += 20) {
      const xw = camC + (sx - vw / 2) / ph;
      c.lineTo(sx, 362 - (26 + 28 * Math.abs(Math.sin(xw * 0.0052 + 0.7)) + 14 * Math.sin(xw * 0.017)));
    }
    c.lineTo(vw + 30, 380); c.closePath(); c.fill();
    this.drawZoneSkyline(c, t, camC, vw);
  }

  // Silhouettes distantes propres à chaque zone (p = 0,5).
  drawZoneSkyline(c, t, camC, vw) {
    const p = 0.5;
    this.forRange(camC, vw, p, 170, 150, (i, xw, sx) => {
      const z = zoneAt(xw);
      const r = hash(i, 20);
      c.globalAlpha = 0.85;
      if (z.id === 'atelier') {
        // sapins lointains décorés
        this.tree(c, sx, 366, 82 + r * 46, t, r, 2);
      } else if (z.id === 'village') {
        if (r > 0.25) this.farHouse(c, sx, 366, r);
        else this.tree(c, sx, 366, 70 + r * 60, t, r, 2);
      } else if (z.id === 'foret') {
        this.tree(c, sx, 366, 100 + r * 70, t, r, 3);
      } else if (z.id === 'pont') {
        this.tree(c, sx, 366, 56 + r * 40, t, r, 3);
      } else if (z.id === 'lac') {
        if (r > 0.45) this.tree(c, sx, 368, 40 + r * 28, t, r, 3);
      } else {
        // soucoupe : arbres calcinés et antennes
        this.deadTree(c, sx, 368, 40 + r * 30, r);
        if (r > 0.7) this.antenna(c, sx + 30, 368, t, r);
      }
      c.globalAlpha = 1;
    });
  }

  tree(c, x, y, h, t, hue, layer) {
    const key = `tree${layer}-${Math.round(h / 8)}-${Math.round(hue * 3)}`;
    const w = h * 0.42;
    const s = this.sprite(key, w * 2 + 20, h + 40, w + 10, h + 26, (g) => this.paintTree(g, 0, 0, h, hue, layer));
    this.blit(c, s, x, y);
    if (layer < 3) {
      const cols = ['#ff595e', '#ffca3a', '#6be7ff', '#ff9be0'];
      for (let k = 0; k < 2; k++) {
        c.globalAlpha = 0.45 + 0.5 * Math.sin(t * 3 + hue * 10 + k * 2);
        c.fillStyle = cols[(k + Math.round(hue * 4)) % 4];
        c.beginPath(); c.arc(x + (k ? 5 : -6), y - h * (0.32 + 0.2 * k) , 2.4, 0, TAU); c.fill();
      }
      c.globalAlpha = 1;
    }
  }

  paintTree(c, x, y, h, hue, layer) {
    const w = h * 0.42;
    const body = layer === 1 ? '#1e5d49' : layer === 2 ? '#2a7357' : '#18493d';
    rr(c, x - 4, y - 10, 8, 12, 2, '#6b4429', null);
    for (let i = 0; i < 3; i++) {
      const ty = y - 8 - (i * h) / 3.6;
      const tw = w * (1 - i * 0.24);
      const th = (h / 3) * 1.05;
      poly(c, [[x - tw, ty], [x, ty - th], [x + tw, ty]], body, layer < 3 ? INK : null, 1.6);
      poly(c, [[x - tw * 0.55, ty - th * 0.45], [x, ty - th], [x + tw * 0.55, ty - th * 0.45], [x + tw * 0.2, ty - th * 0.36], [x, ty - th * 0.48], [x - tw * 0.2, ty - th * 0.36]], '#f4f9ff', null);
    }
    c.fillStyle = '#ffd23f';
    c.beginPath();
    for (let i = 0; i < 8; i++) { const rr2 = i % 2 ? 1.6 : 4; const a = -Math.PI / 2 + (i * Math.PI) / 4; c.lineTo(x + Math.cos(a) * rr2, y - 10 - h * 0.9 + Math.sin(a) * rr2); }
    c.closePath(); c.fill();
  }

  deadTree(c, x, y, h, r) {
    const s = this.sprite(`dead${Math.round(h / 6)}-${Math.round(r * 4)}`, 80, h + 20, 40, h + 10, (g) => {
      g.strokeStyle = '#3b2f45'; g.lineCap = 'round'; g.lineWidth = 5;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -h); g.stroke();
      g.lineWidth = 3;
      for (const [dy, dx, up] of [[0.45, -22, 14], [0.62, 20, 12], [0.8, -14, 10]]) { g.beginPath(); g.moveTo(0, -h * dy); g.lineTo(dx, -h * dy - up); g.stroke(); }
      g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(-2, -h * 0.7); g.lineTo(-2, -h * 0.98); g.stroke();
    });
    this.blit(c, s, x, y);
  }

  antenna(c, x, y, t, r) {
    c.strokeStyle = '#5a5e68'; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 64); c.moveTo(x - 10, y - 50); c.lineTo(x + 10, y - 50); c.moveTo(x - 7, y - 40); c.lineTo(x + 7, y - 40); c.stroke();
    ell(c, x, y - 66, 4, 4, Math.sin(t * 5 + r * 9) > 0 ? '#7dff9a' : '#245a35', null);
  }

  farHouse(c, x, y, r) {
    const k = Math.floor(r * 3);
    const s = this.sprite(`fhouse${k}`, 110, 100, 55, 90, (g) => this.paintHouse(g, k, 0.8));
    this.blit(c, s, x, y);
  }

  paintHouse(c, k, sc = 1) {
    c.save(); c.scale(sc, sc);
    const wall = ['#b97a4a', '#d9a05b', '#8c5a3c'][k % 3];
    const roof = ['#c1121f', '#2a6f97', '#7b2d8e'][k % 3];
    rr(c, -34, -46, 68, 46, 3, wall, INK, 2.4);
    c.strokeStyle = 'rgba(60,30,10,.35)'; c.lineWidth = 1.2;
    for (let y = -38; y < -2; y += 9) { c.beginPath(); c.moveTo(-34, y); c.lineTo(34, y); c.stroke(); }
    poly(c, [[-42, -44], [0, -82], [42, -44]], roof, INK, 2.6);
    poly(c, [[-42, -44], [0, -82], [42, -44], [34, -44], [0, -72], [-34, -44]], '#f4f9ff', null);
    rr(c, 14, -86, 12, 22, 2, '#7a4a30', INK, 2);
    rr(c, 11, -90, 18, 6, 2, '#f4f9ff', INK, 1.6);
    for (const wx of [-26, 10]) {
      const gl = c.createRadialGradient(wx + 8, -28, 2, wx + 8, -28, 26);
      gl.addColorStop(0, 'rgba(255,220,120,.6)'); gl.addColorStop(1, 'rgba(255,220,120,0)');
      c.fillStyle = gl; c.fillRect(wx - 18, -54, 52, 52);
      rr(c, wx, -36, 16, 18, 2, '#ffd86b', INK, 2);
      c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); c.moveTo(wx + 8, -36); c.lineTo(wx + 8, -18); c.moveTo(wx, -27); c.lineTo(wx + 16, -27); c.stroke();
    }
    c.beginPath(); c.moveTo(-8, 0); c.lineTo(-8, -20); c.arc(0, -20, 8, Math.PI, 0); c.lineTo(8, 0); c.closePath(); c.fillStyle = '#7a4a30'; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
    c.restore();
  }

  // ------------------------------------------------------------ plans intermédiaires (parallaxe 0,7)

  drawMid(c, t, cam, vw) {
    const camC = cam + vw / 2;
    const p = 0.72;
    this.forRange(camC, vw, p, 120, 160, (i, xw, sx) => {
      const z = zoneAt(xw);
      const r = hash(i, 30);
      const y = 386;
      if (z.id === 'atelier') {
        if (r < 0.55) this.tree(c, sx, y, 110 + r * 80, t, r, 1);
        else if (r < 0.8) this.giftStack(c, sx, y, r);
      } else if (z.id === 'village') {
        if (r < 0.62) this.house(c, sx, y, r, t);
        else if (r < 0.85) this.lamp(c, sx, y + 2, t, 0.9);
        else this.tree(c, sx, y, 100 + r * 50, t, r, 1);
      } else if (z.id === 'foret') {
        this.tree(c, sx, y, 120 + r * 90, t, r, 1);
        if (r > 0.6) this.tree(c, sx + 36, y + 2, 90 + r * 50, t, r + 0.3, 1);
      } else if (z.id === 'pont') {
        if (r < 0.5) this.tree(c, sx, y - 6, 70 + r * 60, t, r, 3);
      } else if (z.id === 'lac') {
        if (r < 0.4) this.reeds(c, sx, y - 8, r, t);
        else if (r < 0.55) this.tree(c, sx, y - 6, 54 + r * 40, t, r, 3);
      } else if (r < 0.55) {
        this.deadTree(c, sx, y, 60 + r * 50, r);
      } else if (r < 0.8) {
        this.debris(c, sx, y, r, t);
      }
    });
  }

  house(c, x, y, r, t) {
    const k = Math.floor(r * 4) % 3;
    const s = this.sprite(`house${k}`, 130, 120, 65, 110, (g) => this.paintHouse(g, k, 1));
    this.blit(c, s, x, y);
    for (let i = 0; i < 3; i++) {
      const q = (t * 0.3 + i / 3 + r) % 1;
      c.globalAlpha = (1 - q) * 0.45;
      ell(c, x + 20 + Math.sin(t + i) * 4 + q * 10, y - 100 - q * 44, 5 + q * 9, 5 + q * 9, '#fff', null);
    }
    c.globalAlpha = 1;
  }

  lamp(c, x, y, t, k = 1) {
    const flick = 0.85 + 0.15 * Math.sin(t * 7 + x);
    const gl = c.createRadialGradient(x, y - 62 * k, 2, x, y - 62 * k, 52 * k);
    gl.addColorStop(0, `rgba(255,225,140,${0.55 * flick})`); gl.addColorStop(1, 'rgba(255,225,140,0)');
    c.fillStyle = gl; c.fillRect(x - 56 * k, y - 120 * k, 112 * k, 112 * k);
    const s = this.sprite(`lamp${k}`, 40, 90, 20, 80, (g) => {
      g.save(); g.scale(k, k);
      rr(g, -3, -60, 6, 62, 2, '#2f3340', INK, 1.6);
      rr(g, -9, -4, 18, 5, 2, '#2f3340', INK, 1.4);
      rr(g, -8, -72, 16, 14, 3, '#ffe9a8', INK, 2);
      poly(g, [[-11, -72], [0, -80], [11, -72]], '#2f3340', INK, 1.6);
      g.restore();
    });
    this.blit(c, s, x, y);
  }

  giftStack(c, x, y, r) {
    const cols = ['#e63946', '#2a9d8f', '#f4a261', '#4361ee', '#b5179e'];
    c.save(); c.translate(x, y);
    c.save(); c.translate(-18, 0); drawGiftBox(c, cols[Math.floor(r * 5) % 5], 1.5); c.restore();
    c.save(); c.translate(16, 0); drawGiftBox(c, cols[Math.floor(r * 9) % 5], 1.2); c.restore();
    c.save(); c.translate(-2, -42); drawGiftBox(c, cols[Math.floor(r * 13) % 5], 1); c.restore();
    c.restore();
  }

  reeds(c, x, y, r, t) {
    c.strokeStyle = '#8a7a52'; c.lineWidth = 2.2; c.lineCap = 'round';
    for (let k = -3; k <= 3; k++) {
      const sw = Math.sin(t * 1.4 + k + r * 5) * 3;
      c.beginPath(); c.moveTo(x + k * 5, y); c.quadraticCurveTo(x + k * 5 + sw * 0.5, y - 20, x + k * 5 + sw + (k % 2) * 3, y - 34 - (k % 3) * 6); c.stroke();
    }
    c.fillStyle = '#6b4429';
    for (const k of [-2, 0, 2]) { c.beginPath(); c.ellipse(x + k * 5 + Math.sin(t * 1.4 + k + r * 5) * 3, y - 38 - (k % 3 + 3) % 3 * 6, 2.6, 6, 0, 0, TAU); c.fill(); }
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x - 14, y + 1); c.lineTo(x + 14, y + 1); c.stroke();
  }

  debris(c, x, y, r, t) {
    const s = this.sprite(`debris${Math.floor(r * 6)}`, 80, 60, 40, 50, (g) => {
      poly(g, [[-30, 0], [-22, -18], [-6, -26], [10, -14], [24, -4], [30, 0]], '#8b94a8', INK, 2);
      poly(g, [[-22, -18], [-6, -26], [-2, -14]], 'rgba(255,255,255,.45)', null);
      rr(g, -8, -10, 14, 6, 2, '#5a5e68', INK, 1.4);
    });
    this.blit(c, s, x, y);
    c.globalAlpha = 0.5 + 0.4 * Math.sin(t * 4 + r * 9);
    ell(c, x + 8, y - 18, 3, 3, '#7dff9a', null);
    c.globalAlpha = 1;
  }

  // ------------------------------------------------------------ sol (coordonnées du monde)

  zoneGround(c, vw, cam) {
    const th = this.theme;
    const g = c.createLinearGradient(0, GROUND_Y, 0, VIEW_H);
    g.addColorStop(0, th.ground[0]);
    g.addColorStop(0.35, th.ground[1]);
    g.addColorStop(1, th.ground[2]);
    return g;
  }

  drawGround(c, t, cam, vw, worldW, game) {
    const x0 = Math.max(0, cam - 60);
    const x1 = Math.min(worldW, cam + vw + 60);
    const g = this.zoneGround(c, vw, cam);
    // neige de base
    c.fillStyle = g;
    c.beginPath(); c.moveTo(x0, GROUND_Y + 8);
    for (let x = Math.floor(x0 / 40) * 40; x <= x1 + 40; x += 40) c.lineTo(x, GROUND_Y + Math.sin(x * 0.02) * 6);
    c.lineTo(x1 + 40, VIEW_H); c.lineTo(x0, VIEW_H); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(120,150,200,.25)'; c.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      const y = 392 + i * 22;
      const xs = Math.floor(x0 / 60) * 60;
      c.moveTo(xs, y);
      for (let x = xs; x <= x1 + 60; x += 60) c.quadraticCurveTo(x + 30, y + 5 + (i % 2) * 3, x + 60, y);
      c.stroke();
    }
    // revêtements propres à chaque zone
    for (const z of ZONES) {
      if (z.to < x0 - 40 || z.from > x1 + 40) continue;
      if (z.id === 'pont') this.groundBridge(c, t, z, x0, x1);
      else if (z.id === 'lac') this.groundLake(c, t, z, x0, x1);
      else if (z.id === 'soucoupe') this.groundCrash(c, t, z, x0, x1);
      else if (z.id === 'village') this.groundVillage(c, t, z, x0, x1);
      else if (z.id === 'atelier') this.groundYard(c, t, z, x0, x1);
      else this.groundForest(c, t, z, x0, x1);
    }
    this.drawPropsBack(c, t, x0, x1, game);
  }

  groundYard(c, t, z, x0, x1) {
    // chemin de neige tassée et lanternes en sucre d'orge devant l'atelier
    c.fillStyle = 'rgba(200,215,240,.5)';
    c.beginPath(); c.ellipse(Math.max(x0, 200) + 160, 460, 380, 26, 0, 0, TAU); c.fill();
  }

  groundVillage(c, t, z, x0, x1) {
    c.fillStyle = 'rgba(190,205,235,.45)';
    const from = Math.max(z.from, x0 - 100); const to = Math.min(z.to, x1 + 100);
    for (let x = Math.floor(from / 90) * 90; x < to; x += 90) {
      rr(c, x + 6, 410 + (x / 90 % 2) * 6, 70, 9, 4, 'rgba(160,180,215,.35)', null);
    }
  }

  groundForest(c, t, z, x0, x1) {
    c.fillStyle = 'rgba(150,175,210,.3)';
    const from = Math.max(z.from, x0 - 60); const to = Math.min(z.to, x1 + 60);
    for (let x = Math.floor(from / 70) * 70; x < to; x += 70) {
      const r = hash(x, 40);
      c.beginPath(); c.ellipse(x + 30, 425 + r * 40, 18 + r * 14, 3.5, 0, 0, TAU); c.fill();
    }
  }

  groundBridge(c, t, z, x0, x1) {
    const a = z.from; const b = z.to;
    const from = Math.max(a, x0 - 60); const to = Math.min(b, x1 + 60);
    // ravin gelé sous le pont (zone en dessous du tablier)
    c.fillStyle = '#16335e';
    c.fillRect(from, 456, to - from, VIEW_H - 456);
    const rg = c.createLinearGradient(0, 456, 0, VIEW_H);
    rg.addColorStop(0, '#2f6aa8'); rg.addColorStop(1, '#0d2147');
    c.fillStyle = rg; c.fillRect(from, 456, to - from, VIEW_H - 456);
    c.strokeStyle = 'rgba(190,235,255,.25)'; c.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      c.beginPath();
      for (let x = Math.floor(from / 24) * 24; x <= to; x += 24) c.lineTo(x, 486 + k * 16 + Math.sin(x * 0.05 + t * 0.6 + k) * 3);
      c.stroke();
    }
    // piles de pierre et arche
    for (let x = Math.floor(from / 170) * 170 + 40; x < to; x += 170) {
      if (x < a + 30 || x > b - 30) continue;
      rr(c, x - 16, 456, 32, VIEW_H - 456, 3, '#7b8598', INK, 2.4);
      c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(x - 14, 458, 28, 6);
      c.strokeStyle = 'rgba(60,70,90,.5)'; c.lineWidth = 1.4;
      for (let y = 470; y < VIEW_H; y += 16) { c.beginPath(); c.moveTo(x - 16, y); c.lineTo(x + 16, y); c.stroke(); }
    }
    for (let x = Math.floor(from / 85) * 85; x < to; x += 85) {
      const h = 14 + hash(x, 41) * 20;
      poly(c, [[x - 5, 456], [x + 5, 456], [x, 456 + h]], 'rgba(220,245,255,.85)', null);
    }
    // tablier en planches
    const deck = c.createLinearGradient(0, 400, 0, 456);
    deck.addColorStop(0, '#e7e2d6'); deck.addColorStop(1, '#cdbfa3');
    c.fillStyle = deck;
    c.fillRect(from, 396, to - from, 60);
    c.fillStyle = '#7a5a3a'; c.fillRect(from, 450, to - from, 8);
    c.strokeStyle = 'rgba(110,80,50,.4)'; c.lineWidth = 1.6;
    for (let x = Math.floor(from / 34) * 34; x <= to; x += 34) { c.beginPath(); c.moveTo(x, 400); c.lineTo(x - 6, 450); c.stroke(); }
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(from, 399); c.lineTo(to, 399); c.stroke();
    // rampes d'accès (fondu avec la neige)
    const fl = c.createLinearGradient(a, 0, a + 60, 0);
    fl.addColorStop(0, 'rgba(240,247,255,1)'); fl.addColorStop(1, 'rgba(240,247,255,0)');
    c.fillStyle = fl; c.fillRect(a, 396, 60, 60);
    const fr = c.createLinearGradient(b - 60, 0, b, 0);
    fr.addColorStop(0, 'rgba(240,247,255,0)'); fr.addColorStop(1, 'rgba(240,247,255,1)');
    c.fillStyle = fr; c.fillRect(b - 60, 396, 60, 60);
  }

  groundLake(c, t, z, x0, x1) {
    const from = Math.max(z.from, x0 - 60); const to = Math.min(z.to, x1 + 60);
    const g = c.createLinearGradient(0, 392, 0, VIEW_H);
    g.addColorStop(0, 'rgba(210,245,255,.95)'); g.addColorStop(0.5, 'rgba(160,215,245,.95)'); g.addColorStop(1, 'rgba(110,170,225,.95)');
    c.fillStyle = g;
    const a = z.from; const b = z.to;
    c.beginPath();
    c.moveTo(from, 384);
    for (let x = Math.floor(from / 30) * 30; x <= to; x += 30) {
      const edge = Math.min(1, Math.min(x - a, b - x) / 80);
      c.lineTo(x, 392 - edge * 8 + Math.sin(x * 0.04) * 2);
    }
    c.lineTo(to, VIEW_H); c.lineTo(from, VIEW_H); c.closePath(); c.fill();
    // reflets et fissures
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2;
    for (let x = Math.floor(from / 120) * 120; x < to; x += 120) {
      const r = hash(x, 42);
      const sx = x + r * 60; const sy = 410 + r * 60;
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + 24, sy + 6); c.lineTo(sx + 38, sy - 2); c.moveTo(sx + 24, sy + 6); c.lineTo(sx + 30, sy + 20); c.stroke();
    }
    c.fillStyle = 'rgba(255,255,255,.35)';
    for (let x = Math.floor(from / 200) * 200; x < to; x += 200) {
      const r = hash(x, 43);
      c.beginPath(); c.ellipse(x + 80, 420 + r * 40, 70, 4, -0.05, 0, TAU); c.fill();
    }
    // éclats de glace qui scintillent
    for (const s of this.sparks) {
      const wx = z.from + s.x * (z.to - z.from);
      if (wx < x0 || wx > x1) continue;
      const a2 = 0.5 + 0.5 * Math.sin(t * 3 + s.p);
      if (a2 < 0.7) continue;
      c.fillStyle = `rgba(255,255,255,${a2})`;
      const y = 400 + s.y * 100;
      c.fillRect(wx - 1, y - 5, 2, 10); c.fillRect(wx - 5, y - 1, 10, 2);
    }
  }

  groundCrash(c, t, z, x0, x1) {
    const from = Math.max(z.from, x0 - 60); const to = Math.min(z.to, x1 + 60);
    // neige brûlée, traces vertes d'atterrissage
    for (let x = Math.floor(from / 90) * 90; x < to; x += 90) {
      const r = hash(x, 44);
      const near = Math.min(1, (x - z.from) / (z.to - z.from));
      c.fillStyle = `rgba(60,50,75,${0.1 + near * 0.18})`;
      c.beginPath(); c.ellipse(x + 40, 410 + r * 55, 40 + r * 30, 6 + r * 4, 0, 0, TAU); c.fill();
      if (r > 0.55) { c.fillStyle = `rgba(125,255,154,${0.1 + near * 0.12})`; c.beginPath(); c.ellipse(x + 20, 430 + r * 30, 20 + r * 14, 4, 0, 0, TAU); c.fill(); }
    }
    // cratère d'impact devant la soucoupe
    const cx = SAUCER_X - 20;
    if (cx > x0 - 300 && cx < x1 + 300) {
      c.fillStyle = 'rgba(70,60,95,.28)';
      c.beginPath(); c.ellipse(cx, 452, 250, 20, 0, 0, TAU); c.fill();
      c.fillStyle = 'rgba(125,255,154,.18)';
      c.beginPath(); c.ellipse(cx, 450, 170, 12, 0, 0, TAU); c.fill();
    }
  }

  // ------------------------------------------------------------ accessoires posés au sol, derrière la ligne de combat

  drawPropsBack(c, t, x0, x1, game) {
    const step = 90;
    for (let x = Math.floor((x0 - 100) / step) * step; x < x1 + 100; x += step) {
      const i = Math.round(x / step);
      const z = zoneAt(x);
      const r = hash(i, 50);
      const xx = x + r * 40;
      if (xx < 170 || xx > SAUCER_X - 120) continue;
      if (z.id === 'atelier') {
        if (i % 2 === 0) this.candyPost(c, xx, 452, i % 4 === 0 ? 1 : 0);
        if (r > 0.6) this.sleigh(c, xx, 392);
      } else if (z.id === 'village') {
        if (i % 3 === 0) this.lamp(c, xx, 396, t, 1.15);
        else if (r > 0.45) this.fence(c, xx, 394, 74);
        else if (r < 0.2) this.mailbox(c, xx, 394);
      } else if (z.id === 'foret') {
        if (r > 0.5) this.stump(c, xx, 398, r);
        else if (r < 0.25) this.sapling(c, xx, 398, r, t);
      } else if (z.id === 'pont') {
        // poteaux et lanternes du pont : voir drawBridgeBack
      } else if (z.id === 'lac') {
        if (r > 0.7) this.fishHole(c, xx, 408, r);
      } else if (z.id === 'soucoupe') {
        if (r > 0.45) this.pod(c, xx, 400, r, t);
      }
    }
    this.drawBridgeBack(c, t, x0, x1);
    this.drawGate(c, t, x0, x1);
  }

  drawBridgeBack(c, t, x0, x1) {
    const z = ZONES.find((q) => q.id === 'pont');
    if (z.to < x0 - 60 || z.from > x1 + 60) return;
    const from = Math.max(z.from + 14, x0 - 30); const to = Math.min(z.to - 14, x1 + 30);
    // garde-corps arrière
    rr(c, z.from + 10, 372, z.to - z.from - 20, 7, 3, '#8d5a2b', INK, 2);
    for (let x = Math.floor(from / 58) * 58; x < to; x += 58) {
      if (x < z.from + 12 || x > z.to - 12) continue;
      rr(c, x - 4, 372, 8, 30, 2, '#8d5a2b', INK, 1.8);
      c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(x - 5, 370, 10, 4);
    }
    for (let x = z.from + 40; x < z.to - 10; x += 174) {
      if (x < x0 - 40 || x > x1 + 40) continue;
      this.lantern(c, x, 372, t);
    }
    // portiques d'entrée et de sortie
    for (const px of [z.from + 6, z.to - 6]) {
      if (px < x0 - 40 || px > x1 + 40) continue;
      rr(c, px - 5, 330, 10, 70, 2, '#6b4429', INK, 2);
      rr(c, px - 14, 326, 28, 8, 3, '#f4f9ff', INK, 1.8);
      this.lantern(c, px, 340, t);
    }
  }

  lantern(c, x, y, t) {
    const flick = 0.8 + 0.2 * Math.sin(t * 6 + x);
    const gl = c.createRadialGradient(x, y - 14, 2, x, y - 14, 44);
    gl.addColorStop(0, `rgba(255,214,120,${0.5 * flick})`); gl.addColorStop(1, 'rgba(255,214,120,0)');
    c.fillStyle = gl; c.fillRect(x - 46, y - 60, 92, 92);
    rr(c, x - 6, y - 26, 12, 16, 3, '#ffd86b', INK, 1.8);
    rr(c, x - 8, y - 29, 16, 4, 2, '#2f3340', INK, 1.4);
    c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y - 10); c.lineTo(x, y); c.stroke();
  }

  drawGate(c, t, x0, x1) {
    // portail de neige : repère de transition entre le chemin du village et la forêt (arche de sapin)
    const x = ZONES[2].from + 8;
    if (x < x0 - 80 || x > x1 + 80) return;
    c.strokeStyle = INK; c.lineWidth = 9; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - 44, 398); c.lineTo(x - 44, 330); c.quadraticCurveTo(x, 290, x + 44, 330); c.lineTo(x + 44, 398); c.stroke();
    c.strokeStyle = '#2a7357'; c.lineWidth = 6; c.stroke();
    c.setLineDash([2, 9]); c.strokeStyle = '#ff595e'; c.lineWidth = 4; c.stroke(); c.setLineDash([]);
    c.fillStyle = '#ffd23f'; ell(c, x, 309, 6, 6, '#ffd23f', INK, 1.5);
    for (let i = 0; i < 6; i++) {
      c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 4 + i);
      ell(c, x - 40 + i * 16, 332 - Math.sin((i / 5) * Math.PI) * 24, 2.6, 2.6, ['#ffca3a', '#6be7ff', '#ff9be0'][i % 3], null);
    }
    c.globalAlpha = 1;
  }

  candyPost(c, x, y, k) {
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 34); c.arc(x + 6, y - 34, 6, Math.PI, 0);
    c.lineWidth = 8; c.strokeStyle = INK; c.stroke();
    c.lineWidth = 5; c.strokeStyle = '#fff'; c.stroke();
    c.setLineDash([5, 6]); c.strokeStyle = k ? '#d62839' : '#2a9d48'; c.stroke(); c.setLineDash([]);
  }

  sleigh(c, x, y) {
    c.save(); c.translate(x, y);
    rr(c, -34, -26, 60, 20, 8, '#c1121f', INK, 2.4);
    rr(c, -34, -30, 14, 24, 6, '#9a0f1b', INK, 2);
    c.beginPath(); c.moveTo(-36, -2); c.quadraticCurveTo(-52, 6, -34, 8); c.lineTo(28, 8); c.quadraticCurveTo(40, 8, 34, -2);
    c.lineWidth = 4; c.strokeStyle = INK; c.stroke(); c.lineWidth = 2; c.strokeStyle = '#d9b44a'; c.stroke();
    for (const [gx, col] of [[-10, '#2a9d8f'], [6, '#ffca3a']]) { c.save(); c.translate(gx, -26); drawGiftBox(c, col, 0.55); c.restore(); }
    c.restore();
  }

  fence(c, x, y, w) {
    c.strokeStyle = INK; c.lineWidth = 4; c.lineCap = 'round';
    for (const dy of [-12, -24]) { c.beginPath(); c.moveTo(x, y + dy); c.lineTo(x + w, y + dy); c.stroke(); }
    c.strokeStyle = '#d9c9a8'; c.lineWidth = 2.4;
    for (const dy of [-12, -24]) { c.beginPath(); c.moveTo(x, y + dy); c.lineTo(x + w, y + dy); c.stroke(); }
    for (let px = x; px <= x + w; px += w / 3) {
      rr(c, px - 3, y - 34, 6, 36, 2, '#d9c9a8', INK, 1.8);
      c.fillStyle = '#f4f9ff'; c.fillRect(px - 4, y - 37, 8, 5);
    }
  }

  mailbox(c, x, y) {
    rr(c, x - 2, y - 28, 4, 30, 1, '#5c3a21', INK, 1.6);
    rr(c, x - 12, y - 44, 24, 16, 6, '#c1121f', INK, 2);
    rr(c, x - 12, y - 48, 24, 6, 3, '#f4f9ff', INK, 1.6);
    c.fillStyle = '#ffd23f'; c.fillRect(x + 8, y - 60, 3, 14); c.fillRect(x + 8, y - 60, 9, 6);
  }

  stump(c, x, y, r) {
    ell(c, x, y, 17 + r * 6, 6, 'rgba(10,20,50,.2)', null);
    rr(c, x - 12, y - 16, 24, 18, 3, '#7a4a30', INK, 2);
    ell(c, x, y - 16, 12, 4.5, '#d9b27a', INK, 1.8);
    ell(c, x, y - 16, 6, 2.2, null, 'rgba(120,80,40,.6)', 1.2);
    ell(c, x, y - 19, 14, 4, '#f4f9ff', null);
  }

  sapling(c, x, y, r, t) {
    this.tree(c, x, y, 44 + r * 30, t, r, 1);
  }

  fishHole(c, x, y, r) {
    ell(c, x, y, 20, 5, '#102a52', INK, 1.8);
    ell(c, x - 2, y - 1, 15, 3, '#1c4e8c', null);
    c.strokeStyle = '#6b4429'; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x + 22, y + 2); c.lineTo(x + 36, y - 26); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x + 36, y - 26); c.lineTo(x + 20, y - 2); c.stroke();
  }

  pod(c, x, y, r, t) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.5 + r * 8);
    const gl = c.createRadialGradient(x, y - 16, 3, x, y - 16, 40);
    gl.addColorStop(0, `rgba(125,255,154,${0.35 + pulse * 0.25})`); gl.addColorStop(1, 'rgba(125,255,154,0)');
    c.fillStyle = gl; c.fillRect(x - 44, y - 60, 88, 88);
    ell(c, x, y + 1, 22, 5, 'rgba(10,20,50,.25)', null);
    ell(c, x, y - 14, 15, 18, 'rgba(110,235,170,.85)', INK, 2.2);
    ell(c, x - 4, y - 20, 4, 6, 'rgba(255,255,255,.55)', null);
    rr(c, x - 14, y - 2, 28, 5, 2, '#5a5e68', INK, 1.6);
  }

  // ------------------------------------------------------------ premier plan (devant la ligne de combat)

  drawFront(c, t, cam, vw, worldW) {
    const x0 = Math.max(0, cam - 60);
    const x1 = Math.min(worldW, cam + vw + 60);
    const z = ZONES.find((q) => q.id === 'pont');
    if (z.to > x0 && z.from < x1 && worldW > 2000) {
      const from = Math.max(z.from + 10, x0 - 30); const to = Math.min(z.to - 10, x1 + 30);
      rr(c, z.from + 10, 440, z.to - z.from - 20, 8, 3, '#8d5a2b', INK, 2);
      for (let x = Math.floor(from / 58) * 58 + 29; x < to; x += 58) {
        if (x < z.from + 12 || x > z.to - 12) continue;
        rr(c, x - 4, 440, 8, 28, 2, '#8d5a2b', INK, 1.8);
        c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(x - 5, 438, 10, 4);
      }
    }
  }

  // Éléments très proches (parallaxe > 1) : bordures basses, branches en haut. Jamais devant la ligne de combat.
  drawForeground(c, t, cam, vw, worldW) {
    const camC = cam + vw / 2;
    const p = 1.18;
    c.fillStyle = this.theme.ground[0];
    c.beginPath(); c.moveTo(-60, VIEW_H);
    for (let x = -60; x <= vw + 120; x += 80) {
      const wx = x + cam * p;
      c.quadraticCurveTo(x + 40, 482 + ((wx / 80) % 2 + 2) % 2 * 10, x + 80, 494);
    }
    c.lineTo(vw + 120, VIEW_H); c.closePath(); c.fill();
    this.forRange(camC, vw, p, 150, 120, (i, xw, sx) => {
      const z = zoneAt(xw);
      const r = hash(i, 60);
      if (z.id === 'foret') {
        // branches de sapin qui pendent du haut de l'écran
        c.globalAlpha = 0.92;
        const len = 26 + r * 30;
        for (let k = -2; k <= 2; k++) poly(c, [[sx + k * 14 - 10, 0], [sx + k * 14 + 10, 0], [sx + k * 14, len - Math.abs(k) * 8]], '#14503f', null);
        poly(c, [[sx - 26, 0], [sx + 26, 0], [sx, 14]], '#f4f9ff', null);
        c.globalAlpha = 1;
        if (r > 0.4) this.rock(c, sx, 506, r);
      } else if (z.id === 'village' && r > 0.35) {
        this.rock(c, sx, 508, r);
      } else if (z.id === 'atelier' && r > 0.5) {
        this.rock(c, sx, 510, r);
      } else if (z.id === 'lac' && r > 0.5) {
        c.fillStyle = 'rgba(255,255,255,.5)';
        c.beginPath(); c.ellipse(sx, 516, 60, 5, 0, 0, TAU); c.fill();
      } else if (z.id === 'soucoupe' && r > 0.4) {
        poly(c, [[sx - 20, 540], [sx - 8, 500], [sx + 4, 520], [sx + 14, 494], [sx + 26, 540]], '#4a4e57', INK, 2);
        c.globalAlpha = 0.5 + 0.4 * Math.sin(t * 4 + r * 9);
        ell(c, sx + 14, 500, 3, 3, '#7dff9a', null);
        c.globalAlpha = 1;
      }
    });
  }

  rock(c, x, y, r) {
    ell(c, x, y, 22 + r * 14, 9 + r * 4, '#cfdcf0', 'rgba(90,110,150,.6)', 2);
    ell(c, x - 6, y - 3, 12, 4, 'rgba(255,255,255,.8)', null);
  }

  // ------------------------------------------------------------ neige qui tombe et brume

  drawSnow(c, dt, cam, vw, level) {
    const th = this.theme;
    const n = Math.min(this.snow.length, th.snow);
    c.fillStyle = '#fff';
    const span = vw + 60;
    for (let k = 0; k < n; k++) {
      const s = this.snow[k];
      s.y += (22 + 36 * s.z) * dt * (th.wind < -40 ? 1.6 : 1);
      s.x += ((Math.sin((this.time || 0) * 0.8 + s.p) * 12) + th.wind) * dt * s.z / span;
      s.x -= Math.floor(s.x);
      if (s.y > VIEW_H + 6) { s.y = -6; s.x = Math.random(); }
      const x = ((((s.x * span) - cam * (0.6 + 0.4 * s.z)) % span) + span) % span - 30;
      c.globalAlpha = 0.55 + 0.35 * s.z * 0.8;
      c.beginPath(); c.arc(x, s.y, 1 + s.z * 1.5, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
    if (th.haze) { c.fillStyle = th.haze; c.fillRect(0, 150, vw, VIEW_H - 150); }
  }

  tick(dt) {
    this.time = (this.time || 0) + dt;
  }
}
