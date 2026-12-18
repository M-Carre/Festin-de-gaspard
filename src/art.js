// Dessin procédural des personnages (pieds en (0,0), regard vers +x). Tout est original.
export const INK = '#3a2216';
const TAU = Math.PI * 2;

function stroke(c, fill, line = INK, lw = 2.5) {
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (line) { c.lineWidth = lw; c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = line; c.stroke(); }
}

export function ell(c, x, y, rx, ry, fill, line = INK, lw = 2.5, rot = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, TAU);
  stroke(c, fill, line, lw);
}

export function poly(c, pts, fill, line = INK, lw = 2.5) {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
  stroke(c, fill, line, lw);
}

export function rr(c, x, y, w, h, r, fill, line = INK, lw = 2.5) {
  const k = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + k, y);
  c.arcTo(x + w, y, x + w, y + h, k);
  c.arcTo(x + w, y + h, x, y + h, k);
  c.arcTo(x, y + h, x, y, k);
  c.arcTo(x, y, x + w, y, k);
  c.closePath();
  stroke(c, fill, line, lw);
}

function limb(c, x1, y1, x2, y2, w, fill) {
  c.lineCap = 'round';
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2);
  c.lineWidth = w + 5; c.strokeStyle = INK; c.stroke();
  c.lineWidth = w; c.strokeStyle = fill; c.stroke();
}

function curveLimb(c, pts, w, fill) {
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  c.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
  c.lineWidth = w + 5; c.strokeStyle = INK; c.stroke();
  c.lineWidth = w; c.strokeStyle = fill; c.stroke();
}

function shadow(c, rx) {
  ell(c, 0, 2, rx, rx * 0.2, 'rgba(10,20,50,.22)', null);
}

function star(c, x, y, r, fill) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r * 0.45 : r;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  c.closePath();
  stroke(c, fill, INK, 1.5);
}

// ---------------------------------------------------------------- héros

function santaHat(c, x, y, rot, scale = 1, color = '#d62839', fur = '#ffffff') {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(scale, scale);
  c.beginPath();
  c.moveTo(-22, 0);
  c.quadraticCurveTo(-18, -34, 10, -40);
  c.quadraticCurveTo(26, -42, 34, -26);
  c.quadraticCurveTo(10, -26, 22, 0);
  c.closePath();
  stroke(c, color);
  rr(c, -26, -6, 52, 13, 6.5, fur);
  ell(c, 34, -26, 7, 7, fur);
  c.restore();
}

export function drawGaspard(c, p) {
  const { t = 0, walk = 0, atk = 0, kind = 'melee', weapon = 0 } = p;
  const sw = Math.sin(t * 11) * walk;
  const bob = Math.abs(Math.sin(t * 11)) * 3.5 * walk + Math.sin(t * 3) * 0.9;
  const swing = atk > 0 ? 1 - atk : 0;
  shadow(c, 36);
  const wag = Math.sin(t * 5) * 7;
  curveLimb(c, [[-24, -34 - bob], [-62, -34], [-54 + wag * 0.3, -74 + wag]], 12, '#f28c28');
  ell(c, -53 + wag * 0.3, -73 + wag, 6, 6, '#c95f10', INK, 2);
  // pattes arrière
  ell(c, -13 - sw * 9, -7, 11, 8, '#e57a1c');
  ell(c, 14 + sw * 9, -7, 11, 8, '#f28c28');
  // corps
  ell(c, 0, -36 - bob, 33, 29, '#f28c28');
  ell(c, 7, -31 - bob, 22, 21, '#ffe0b0', null);
  c.strokeStyle = '#c95f10'; c.lineWidth = 4; c.lineCap = 'round';
  for (const [x, y] of [[-22, -52], [-12, -60], [0, -64]]) {
    c.beginPath(); c.moveTo(x, y - bob); c.lineTo(x + 3, y + 9 - bob); c.stroke();
  }
  // écharpe
  rr(c, 12, -62 - bob, 14, 10, 5, '#2a9d8f');
  // bras avant
  let ax = 26; let ay = -24 - bob;
  if (kind === 'melee' || atk === 0) {
    const ang = atk > 0 ? -1.6 + swing * 3.0 : 0.4 + sw * 0.3;
    ax = 22 + Math.sin(ang) * 22; ay = -42 - bob + Math.cos(ang) * 20;
  } else {
    const ang = -2.2 + swing * 2.0;
    ax = 22 + Math.cos(ang) * 22; ay = -42 - bob + Math.sin(ang) * 22;
  }
  limb(c, 20, -42 - bob, ax, ay, 10, '#f28c28');
  ell(c, ax, ay, 6.5, 6.5, '#ffe0b0');
  if (kind === 'melee' && atk > 0) {
    c.save(); c.translate(ax, ay); c.rotate(-1.4 + swing * 3.2);
    drawWeapon(c, weapon, 1);
    c.restore();
  } else if (kind !== 'melee' && atk > 0 && swing < 0.5) {
    ell(c, ax + 4, ay - 6, 7, 7, '#e63946');
  } else if (atk === 0) {
    c.save(); c.translate(ax, ay); c.rotate(0.9);
    drawWeapon(c, weapon, 0.72);
    c.restore();
  }
  // tête
  const hx = 12; const hy = -72 - bob;
  poly(c, [[hx - 24, hy - 10], [hx - 20, hy - 34], [hx - 4, hy - 20]], '#f28c28');
  poly(c, [[hx + 4, hy - 20], [hx + 22, hy - 34], [hx + 26, hy - 8]], '#f28c28');
  poly(c, [[hx - 20, hy - 14], [hx - 19, hy - 27], [hx - 9, hy - 19]], '#ffb4a2', null);
  ell(c, hx, hy, 29, 23, '#f28c28');
  ell(c, hx + 10, hy + 8, 16, 11, '#ffe0b0', null);
  c.strokeStyle = '#c95f10'; c.lineWidth = 3;
  for (const dx of [-12, -4]) {
    c.beginPath(); c.moveTo(hx + dx, hy - 21); c.lineTo(hx + dx + 1, hy - 12); c.stroke();
  }
  // yeux malicieux
  for (const ex of [hx + 2, hx + 19]) {
    ell(c, ex, hy - 3, 7, 8, '#ffffff', INK, 2);
    ell(c, ex + 2, hy - 2, 3.2, 4.5, '#1b1b1b', null);
    c.beginPath(); c.moveTo(ex - 8, hy - 6); c.lineTo(ex + 8, hy - 11 + (ex > hx + 10 ? 2 : -1));
    c.lineWidth = 4; c.strokeStyle = '#c95f10'; c.stroke();
  }
  poly(c, [[hx + 21, hy + 4], [hx + 30, hy + 4], [hx + 25, hy + 10]], '#ff8fa3', INK, 1.5);
  c.strokeStyle = INK; c.lineWidth = 2; c.lineCap = 'round';
  c.beginPath(); c.moveTo(hx + 25, hy + 10); c.lineTo(hx + 25, hy + 12);
  c.moveTo(hx + 14, hy + 13); c.quadraticCurveTo(hx + 20, hy + 20, hx + 25, hy + 12);
  c.moveTo(hx + 25, hy + 12); c.quadraticCurveTo(hx + 31, hy + 19, hx + 35, hy + 11);
  c.stroke();
  c.lineWidth = 1.4;
  for (const dy of [-1, 3]) {
    c.beginPath(); c.moveTo(hx + 28, hy + 7 + dy); c.lineTo(hx + 44, hy + 4 + dy * 2); c.stroke();
  }
  santaHat(c, hx - 3, hy - 14, -0.12 + Math.sin(t * 5) * 0.03, 1);
}

export function drawPraline(c, p) {
  const { t = 0, walk = 0, atk = 0, kind = 'melee', weapon = 0 } = p;
  const sw = Math.sin(t * 14) * walk;
  const bob = Math.abs(Math.sin(t * 14)) * 3 * walk + Math.sin(t * 3) * 0.7;
  const swing = atk > 0 ? 1 - atk : 0;
  shadow(c, 28);
  const wag = Math.sin(t * 16) * 10;
  curveLimb(c, [[-22, -32 - bob], [-38, -40], [-40 + wag * 0.4, -56 + wag * 0.6]], 8, '#c98a4b');
  ell(c, -13 - sw * 9, -6, 8, 6.5, '#b87636');
  ell(c, 12 + sw * 9, -6, 8, 6.5, '#c98a4b');
  ell(c, 0, -30 - bob, 26, 21, '#d89b58');
  ell(c, 6, -25 - bob, 17, 14, '#fff1d6', null);
  rr(c, 8, -48 - bob, 12, 9, 4, '#d62839');
  let ax; let ay;
  if (kind === 'melee' || atk === 0) {
    const ang = atk > 0 ? -1.6 + swing * 3 : 0.4 + sw * 0.4;
    ax = 16 + Math.sin(ang) * 17; ay = -34 - bob + Math.cos(ang) * 16;
  } else {
    const ang = -2.2 + swing * 2;
    ax = 16 + Math.cos(ang) * 17; ay = -34 - bob + Math.sin(ang) * 17;
  }
  limb(c, 15, -34 - bob, ax, ay, 8, '#d89b58');
  ell(c, ax, ay, 5.5, 5.5, '#fff1d6');
  if (kind === 'melee' && atk > 0) {
    c.save(); c.translate(ax, ay); c.rotate(-1.4 + swing * 3.2);
    drawWeapon(c, weapon, 0.85);
    c.restore();
  } else if (kind !== 'melee' && atk > 0 && swing < 0.5) {
    ell(c, ax + 3, ay - 5, 6, 6, '#2a9d8f');
  } else if (atk === 0) {
    c.save(); c.translate(ax, ay); c.rotate(0.9);
    drawWeapon(c, weapon, 0.62);
    c.restore();
  }
  const hx = 12; const hy = -58 - bob;
  ell(c, hx - 21, hy + 3, 8, 15, '#7a4a22', INK, 2.5, 0.3 + Math.sin(t * 8) * 0.1 * walk);
  ell(c, hx, hy, 22, 19, '#d89b58');
  ell(c, hx + 12, hy + 5, 13, 9, '#fff1d6', null);
  ell(c, hx + 22, hy + 2, 5.5, 4.5, '#1b1b1b', INK, 1.5);
  ell(c, hx + 5, hy - 5, 4.5, 5.5, '#ffffff', INK, 1.8);
  ell(c, hx + 6.5, hy - 4.5, 2.2, 3, '#1b1b1b', null);
  ell(c, hx + 17, hy - 5, 4.5, 5.5, '#ffffff', INK, 1.8);
  ell(c, hx + 18.5, hy - 4.5, 2.2, 3, '#1b1b1b', null);
  c.strokeStyle = INK; c.lineWidth = 2; c.beginPath();
  c.moveTo(hx + 14, hy + 11); c.quadraticCurveTo(hx + 20, hy + 17, hx + 26, hy + 10); c.stroke();
  ell(c, hx + 19, hy + 15, 4, 5, '#ff7b9c', INK, 1.5);
  ell(c, hx + 8, hy - 22, 21, 8, '#2a9d8f', INK, 2.5, -0.1);
  c.save();
  c.translate(hx - 8, hy - 18); c.rotate(-0.2);
  poly(c, [[-14, 0], [26, 0], [-24, -26]], '#2a9d8f');
  c.restore();
  ell(c, hx - 22, hy - 36, 6, 6, '#ffd23f');
  rr(c, hx - 14, hy - 22, 38, 8, 4, '#ffffff');
}

// ---------------------------------------------------------------- alliés

export function drawLutin(c, p) {
  const { t = 0, walk = 0, atk = 0 } = p;
  const sw = Math.sin(t * 14) * walk;
  const bob = Math.abs(Math.sin(t * 14)) * 2.5 * walk;
  const swing = atk > 0 ? 1 - atk : 0;
  shadow(c, 18);
  limb(c, -5, -14 - bob, -6 - sw * 7, -3, 6, '#c1121f');
  limb(c, 5, -14 - bob, 6 + sw * 7, -3, 6, '#c1121f');
  ell(c, -4 - sw * 7, -2, 7, 4, '#6b3e26', INK, 2);
  ell(c, 8 + sw * 7, -2, 7, 4, '#6b3e26', INK, 2);
  poly(c, [[-12, -14 - bob], [12, -14 - bob], [8, -38 - bob], [-8, -38 - bob]], '#2a9d48');
  rr(c, -12, -22 - bob, 24, 5, 2, '#ffd23f', INK, 1.5);
  const ang = atk > 0 ? -1.5 + swing * 2.8 : 0.5;
  const ax = 8 + Math.sin(ang) * 13; const ay = -32 - bob + Math.cos(ang) * 12;
  limb(c, 7, -32 - bob, ax, ay, 5, '#2a9d48');
  ell(c, ax, ay, 4, 4, '#ffd9b5', INK, 1.5);
  c.save(); c.translate(ax, ay); c.rotate(-1.2 + swing * 2.6 + (atk > 0 ? 0 : 0.9));
  limb(c, 0, 0, 24, 0, 4, '#ffffff');
  c.strokeStyle = '#d62839'; c.lineWidth = 3;
  for (let i = 4; i < 22; i += 7) { c.beginPath(); c.moveTo(i, -2.5); c.lineTo(i + 3, 2.5); c.stroke(); }
  c.restore();
  const hy = -46 - bob;
  poly(c, [[-14, hy + 2], [-26, hy - 5], [-12, hy - 8]], '#ffd9b5', INK, 2);
  poly(c, [[14, hy + 2], [26, hy - 5], [12, hy - 8]], '#ffd9b5', INK, 2);
  ell(c, 0, hy, 15, 13, '#ffd9b5');
  ell(c, 5, hy - 1, 3.2, 4, '#ffffff', INK, 1.5); ell(c, 6, hy - 1, 1.6, 2.4, '#1b1b1b', null);
  ell(c, -5, hy - 1, 3.2, 4, '#ffffff', INK, 1.5); ell(c, -4, hy - 1, 1.6, 2.4, '#1b1b1b', null);
  ell(c, 10, hy + 4, 3.5, 2.5, '#ff9aa2', null);
  c.beginPath(); c.arc(2, hy + 5, 4, 0.2, Math.PI - 0.2); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
  c.save(); c.translate(-2, hy - 10); c.rotate(-0.15 + Math.sin(t * 8) * 0.05 * walk);
  poly(c, [[-14, 0], [14, 0], [-22, -34]], '#2a9d48');
  rr(c, -16, -4, 32, 8, 4, '#c1121f', INK, 2);
  ell(c, -22, -34, 5, 5, '#ffd23f', INK, 1.8);
  c.restore();
}

export function drawCanard(c, p) {
  const { t = 0, walk = 0, atk = 0 } = p;
  const sw = Math.sin(t * 12) * walk;
  const bob = Math.abs(Math.sin(t * 12)) * 2 * walk + Math.sin(t * 3) * 0.6;
  const swing = atk > 0 ? 1 - atk : 0;
  shadow(c, 24);
  ell(c, -7 - sw * 6, -3, 8, 4, '#ff9f1c', INK, 2);
  ell(c, 8 + sw * 6, -3, 8, 4, '#ff9f1c', INK, 2);
  poly(c, [[-22, -28 - bob], [-34, -34 - bob], [-26, -40 - bob]], '#ffe14d');
  ell(c, 0, -26 - bob, 22, 18, '#ffe14d');
  ell(c, 2, -22 - bob, 14, 11, '#fff3a6', null);
  ell(c, -8, -26 - bob, 11, 8, '#f6c90e', INK, 2, -0.3);
  rr(c, 4, -46 - bob, 12, 8, 4, '#d62839');
  const throwing = atk > 0 && swing < 0.55;
  if (throwing) ell(c, 24, -40 - bob - swing * 10, 6, 6, '#ffffff', '#8fb7e0', 2);
  ell(c, 16, -38 - bob, 14, 13, '#ffe14d');
  ell(c, 21, -42 - bob, 3.5, 4.5, '#ffffff', INK, 1.5); ell(c, 22, -42 - bob, 1.8, 2.5, '#1b1b1b', null);
  poly(c, [[26, -38 - bob], [40, -35 - bob], [26, -31 - bob]], '#ff9f1c', INK, 2);
  c.save(); c.translate(14, -50 - bob); c.rotate(0.1);
  poly(c, [[-11, 0], [11, 0], [-14, -17]], '#d62839');
  rr(c, -12, -3, 24, 6, 3, '#ffffff', INK, 1.5);
  ell(c, -14, -17, 3.5, 3.5, '#ffffff', INK, 1.5);
  c.restore();
}

export function drawRenne(c, p) {
  const { t = 0, walk = 0, atk = 0 } = p;
  const sw = Math.sin(t * 8) * walk;
  const bob = Math.abs(Math.sin(t * 8)) * 2.5 * walk;
  const swing = atk > 0 ? 1 - atk : 0;
  shadow(c, 48);
  limb(c, -24, -26 - bob, -26 - sw * 7, -4, 10, '#7a4a28');
  limb(c, 22, -26 - bob, 24 + sw * 7, -4, 10, '#7a4a28');
  rr(c, -33 - sw * 7, -8, 14, 8, 3, '#2b2d35');
  rr(c, 17 + sw * 7, -8, 14, 8, 3, '#2b2d35');
  limb(c, -12, -26 - bob, -10 + sw * 7, -4, 10, '#8b5a33');
  limb(c, 10, -26 - bob, 12 - sw * 7, -4, 10, '#8b5a33');
  rr(c, -17 + sw * 7, -8, 14, 8, 3, '#2b2d35');
  rr(c, 5 - sw * 7, -8, 14, 8, 3, '#2b2d35');
  ell(c, -2, -42 - bob, 40, 24, '#8b5a33');
  ell(c, 0, -34 - bob, 28, 12, '#d9b38c', null);
  poly(c, [[-26, -54 - bob], [10, -60 - bob], [20, -36 - bob], [-26, -30 - bob]], '#8d99ae');
  c.strokeStyle = '#5c6270'; c.lineWidth = 2;
  for (const x of [-14, -3, 8]) { c.beginPath(); c.moveTo(x, -56 - bob); c.lineTo(x - 2, -34 - bob); c.stroke(); }
  for (const [x, y] of [[-20, -50], [14, -52], [-20, -36]]) ell(c, x, y - bob, 2, 2, '#ffd23f', INK, 1);
  const hx = 34 + Math.sin(swing * Math.PI) * (atk > 0 ? 12 : 0); const hy = -62 - bob;
  ell(c, 24, -54 - bob, 13, 14, '#8b5a33');
  ell(c, hx, hy, 17, 14, '#8b5a33');
  ell(c, hx + 11, hy + 5, 11, 8, '#d9b38c', INK, 2);
  ell(c, hx + 18, hy + 3, 3.6, 3, '#2b2d35', null);
  ell(c, hx + 2, hy - 3, 4.2, 5, '#ffffff', INK, 1.6); ell(c, hx + 3.5, hy - 2, 2, 2.8, '#1b1b1b', null);
  poly(c, [[hx - 14, hy - 4], [hx + 4, hy - 20], [hx + 16, hy - 8], [hx + 14, hy - 2]], '#8d99ae');
  poly(c, [[hx - 2, hy - 20], [hx + 6, hy - 26], [hx + 8, hy - 16]], '#c1c7d4', INK, 2);
  c.strokeStyle = '#d9d2c0'; c.lineWidth = 5; c.lineCap = 'round';
  for (const s of [0, 1]) {
    c.beginPath(); c.moveTo(hx - 4 - s * 8, hy - 14); c.lineTo(hx - 14 - s * 10, hy - 34); c.lineTo(hx - 6 - s * 10, hy - 42);
    c.moveTo(hx - 12 - s * 8, hy - 26); c.lineTo(hx - 2 - s * 8, hy - 34);
    c.stroke();
  }
  ell(c, hx - 8, hy + 12, 5, 5, '#ffd23f', INK, 1.8);
  c.strokeStyle = '#d62839'; c.lineWidth = 6;
  c.beginPath(); c.moveTo(hx - 8, hy + 8); c.lineTo(hx - 10, hy + 12); c.stroke();
}

export function drawCochon(c, p) {
  const { t = 0, walk = 0, atk = 0 } = p;
  const sw = Math.sin(t * 10) * walk;
  const bob = Math.abs(Math.sin(t * 10)) * 2.5 * walk + Math.sin(t * 3) * 0.6;
  const swing = atk > 0 ? 1 - atk : 0;
  shadow(c, 30);
  ell(c, -9 - sw * 7, -5, 8, 6, '#c9747d', INK, 2);
  ell(c, 11 + sw * 7, -5, 8, 6, '#ffa6b0', INK, 2);
  ell(c, 0, -32 - bob, 28, 25, '#ffa6b0');
  rr(c, -20, -50 - bob, 40, 36, 10, '#ffffff', INK, 2.2);
  rr(c, -9, -42 - bob, 18, 20, 4, '#f1f1f1', INK, 1.5);
  c.strokeStyle = '#d62839'; c.lineWidth = 2.5;
  c.beginPath(); c.moveTo(-14, -46 - bob); c.lineTo(-8, -52 - bob); c.moveTo(14, -46 - bob); c.lineTo(8, -52 - bob); c.stroke();
  c.beginPath(); c.arc(-1, -36 - bob, 3, 0, TAU); c.fillStyle = '#d62839'; c.fill();
  const ang = atk > 0 ? -2 + swing * 3.4 : 0.6;
  const ax = 18 + Math.sin(ang) * 16; const ay = -40 - bob + Math.cos(ang) * 14;
  limb(c, 16, -40 - bob, ax, ay, 8, '#ffa6b0');
  c.save(); c.translate(ax, ay); c.rotate(-1.3 + swing * 3 + (atk > 0 ? 0 : 1));
  limb(c, 0, 0, 14, 0, 4, '#5c4033');
  ell(c, 26, 0, 12, 10, '#3d4048'); ell(c, 26, 0, 8, 6, '#5a5e68', null);
  c.restore();
  ell(c, ax, ay, 5, 5, '#ffa6b0');
  const hx = 4; const hy = -66 - bob;
  poly(c, [[hx - 16, hy - 8], [hx - 24, hy - 20], [hx - 8, hy - 14]], '#ffa6b0');
  poly(c, [[hx + 8, hy - 14], [hx + 22, hy - 20], [hx + 20, hy - 6]], '#ffa6b0');
  ell(c, hx, hy, 22, 19, '#ffa6b0');
  ell(c, hx + 14, hy + 5, 12, 9, '#ff8fa3', INK, 2);
  ell(c, hx + 11, hy + 5, 2, 3, '#7a2e3b', null); ell(c, hx + 18, hy + 5, 2, 3, '#7a2e3b', null);
  ell(c, hx + 2, hy - 6, 4, 5, '#ffffff', INK, 1.6); ell(c, hx + 3.5, hy - 5, 2, 3, '#1b1b1b', null);
  ell(c, hx + 14, hy - 7, 4, 5, '#ffffff', INK, 1.6); ell(c, hx + 15.5, hy - 6, 2, 3, '#1b1b1b', null);
  c.strokeStyle = INK; c.lineWidth = 3; c.lineCap = 'round';
  c.beginPath(); c.moveTo(hx + 5, hy + 14); c.quadraticCurveTo(hx + 12, hy + 12, hx + 20, hy + 14); c.stroke();
  rr(c, hx - 14, hy - 36, 30, 24, 10, '#ffffff', INK, 2.2);
  ell(c, hx - 8, hy - 36, 10, 9, '#ffffff'); ell(c, hx + 6, hy - 38, 11, 10, '#ffffff'); ell(c, hx + 17, hy - 32, 8, 8, '#ffffff');
  rr(c, hx - 15, hy - 18, 33, 7, 3, '#ffffff', INK, 2);
}

// ---------------------------------------------------------------- ennemis (aliments mécanisés)

function metal(c, x, y, w, h, r = 3) {
  rr(c, x, y, w, h, r, '#9aa5b8', INK, 2.2);
  rr(c, x + 2, y + 2, w - 4, Math.max(2, h * 0.3), 2, 'rgba(255,255,255,.35)', null);
}

function glowEye(c, x, y, r, color, t) {
  ell(c, x, y, r + 2.5, r + 2.5, 'rgba(255,60,60,0.22)', null);
  ell(c, x, y, r, r, color, INK, 1.8);
  ell(c, x - r * 0.3, y - r * 0.3, r * 0.3, r * 0.3, '#fff', null);
}

export function drawRadis(c, p) {
  const { t = 0, walk = 0, atk = 0 } = p;
  const bob = Math.abs(Math.sin(t * 16)) * 3 * walk;
  shadow(c, 18);
  c.save(); c.translate(0, -9 - bob); c.rotate(t * 10 * walk);
  ell(c, 0, 0, 9, 9, '#5b6475', INK, 2.2);
  c.strokeStyle = '#c3cad8'; c.lineWidth = 2;
  for (let i = 0; i < 3; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(-8, 0); c.lineTo(8, 0); c.stroke(); }
  c.restore();
  ell(c, 0, -32 - bob, 14, 19, '#e0245e');
  ell(c, -4, -38 - bob, 5, 9, 'rgba(255,255,255,.25)', null);
  poly(c, [[-6, -44], [-14, -62], [-2, -50]].map(([x, y]) => [x, y - bob]), '#3aa655', INK, 2);
  poly(c, [[0, -48], [0, -68], [6, -48]].map(([x, y]) => [x, y - bob]), '#49c068', INK, 2);
  poly(c, [[4, -46], [16, -62], [10, -44]].map(([x, y]) => [x, y - bob]), '#3aa655', INK, 2);
  rr(c, -13, -42 - bob, 26, 11, 5, '#2b2d35', INK, 2);
  glowEye(c, -3, -36.5 - bob, 3, '#ff4d4d', t);
  glowEye(c, 7, -36.5 - bob, 3, '#ff4d4d', t);
  const k = atk > 0 ? 1 - atk : 0;
  limb(c, 8, -28 - bob, 16 + k * 8, -24 - bob, 4, '#9aa5b8');
  poly(c, [[16 + k * 8, -27 - bob], [24 + k * 8, -24 - bob], [16 + k * 8, -21 - bob]], '#c3cad8', INK, 1.8);
}

export function drawBrocoli(c, p) {
  const { t = 0, walk = 0, atk = 0 } = p;
  const sw = Math.sin(t * 10) * walk;
  const bob = Math.abs(Math.sin(t * 10)) * 2.5 * walk;
  shadow(c, 26);
  limb(c, -7, -26 - bob, -8 - sw * 8, -5, 7, '#7b8598');
  limb(c, 8, -26 - bob, 9 + sw * 8, -5, 7, '#9aa5b8');
  rr(c, -16 - sw * 8, -8, 17, 8, 3, '#4a5160');
  rr(c, 1 + sw * 8, -8, 17, 8, 3, '#4a5160');
  metal(c, -15, -50 - bob, 30, 28, 6);
  ell(c, 0, -36 - bob, 4, 4, '#4fe38a', INK, 1.5);
  rr(c, -4, -56 - bob, 8, 8, 2, '#c2ce8e');
  const hy = -66 - bob;
  for (const [x, y, r, col] of [[-14, hy + 2, 11, '#2c8a3e'], [14, hy + 2, 11, '#2c8a3e'], [-6, hy - 8, 13, '#37a24b'], [8, hy - 8, 13, '#37a24b'], [0, hy + 2, 14, '#43b958']]) {
    ell(c, x, y, r, r, col, INK, 2);
  }
  rr(c, -9, hy - 1, 22, 10, 5, '#23262e', INK, 2);
  glowEye(c, -2, hy + 4, 3, '#ff4d4d', t);
  glowEye(c, 8, hy + 4, 3, '#ff4d4d', t);
  const k = atk > 0 ? 1 - atk : 0;
  const ang = atk > 0 ? -1.2 + k * 2.6 : 0.5;
  const ax = 13 + Math.sin(ang) * 14; const ay = -44 - bob + Math.cos(ang) * 12;
  limb(c, 13, -44 - bob, ax, ay, 6, '#9aa5b8');
  c.save(); c.translate(ax, ay); c.rotate(-1.1 + k * 2.4 + (atk > 0 ? 0 : 0.8));
  limb(c, 0, 0, 22, 0, 4, '#5a5e68');
  ell(c, 25, 0, 5, 5, '#6be7ff', INK, 1.5);
  if (atk > 0) { c.strokeStyle = '#d9f9ff'; c.lineWidth = 2; c.beginPath(); c.moveTo(28, -3); c.lineTo(34, 2); c.lineTo(30, 4); c.lineTo(37, 9); c.stroke(); }
  c.restore();
}

export function drawTomate(c, p) {
  const { t = 0, walk = 0, atk = 0 } = p;
  const hover = Math.sin(t * 4) * 3;
  shadow(c, 24);
  const flame = 8 + Math.sin(t * 30) * 3;
  poly(c, [[-10, -22 + hover], [10, -22 + hover], [0, -22 + hover + flame + 6]], '#ffb347', null);
  poly(c, [[-5, -22 + hover], [5, -22 + hover], [0, -22 + hover + flame]], '#fff3a6', null);
  ell(c, 0, -26 + hover, 22, 7, '#7b8598', INK, 2.2);
  ell(c, 0, -29 + hover, 16, 4, '#c3cad8', null);
  ell(c, 0, -48 + hover, 23, 21, '#e8392e');
  ell(c, -8, -56 + hover, 7, 8, 'rgba(255,255,255,.3)', null);
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * TAU) / 10; const r = i % 2 ? 4 : 11;
    c.lineTo(Math.cos(a) * r, -68 + hover + Math.sin(a) * r * 0.5);
  }
  c.closePath(); stroke(c, '#3aa655', INK, 2);
  ell(c, 8, -50 + hover, 10, 10, '#23262e', INK, 2);
  ell(c, 8, -50 + hover, 6.5, 6.5, '#6be7ff', INK, 1.5);
  ell(c, 9.5, -52 + hover, 2.4, 2.4, '#ffffff', null);
  const k = atk > 0 ? 1 - atk : 0;
  const rec = atk > 0 ? -Math.sin(k * Math.PI) * 6 : 0;
  rr(c, 10 + rec, -44 + hover, 26, 10, 4, '#7b8598', INK, 2);
  rr(c, 34 + rec, -46 + hover, 8, 14, 3, '#4a5160', INK, 2);
  if (atk > 0 && k < 0.5) ell(c, 46 + rec, -39 + hover, 8 * (1 - k * 2) + 2, 8 * (1 - k * 2) + 2, '#ffd86b', null);
}

export function drawChou(c, p) {
  const { t = 0, walk = 0, atk = 0 } = p;
  const sw = Math.sin(t * 6) * walk;
  const bob = Math.abs(Math.sin(t * 6)) * 3 * walk;
  const k = atk > 0 ? 1 - atk : 0;
  shadow(c, 50);
  limb(c, -16, -40 - bob, -18 - sw * 8, -8, 16, '#5c6475');
  limb(c, 18, -40 - bob, 20 + sw * 8, -8, 16, '#7b8598');
  rr(c, -32 - sw * 8, -12, 30, 12, 4, '#2b2d35');
  rr(c, 6 + sw * 8, -12, 30, 12, 4, '#2b2d35');
  rr(c, -34, -82 - bob, 68, 48, 10, '#8d99ae', INK, 2.6);
  rr(c, -30, -78 - bob, 60, 12, 6, 'rgba(255,255,255,.3)', null);
  c.save(); c.beginPath(); c.rect(-34, -50 - bob, 68, 10); c.clip();
  c.fillStyle = '#ffd23f'; c.fillRect(-34, -50 - bob, 68, 10);
  c.fillStyle = '#2b2d35';
  for (let x = -40; x < 40; x += 16) { c.beginPath(); c.moveTo(x, -40 - bob); c.lineTo(x + 8, -50 - bob); c.lineTo(x + 16, -50 - bob); c.lineTo(x + 8, -40 - bob); c.fill(); }
  c.restore();
  for (const [x, y] of [[-28, -74], [28, -74], [-28, -38], [28, -38]]) ell(c, x, y - bob, 2.5, 2.5, '#4a5160', INK, 1.2);
  ell(c, -8, -100 - bob, 34, 30, '#9b5fc0');
  ell(c, -8, -100 - bob, 34, 30, null, INK, 2.6);
  c.strokeStyle = '#d8b4f0'; c.lineWidth = 3; c.lineCap = 'round';
  for (const [x1, y1, x2, y2] of [[-30, -92, -6, -116], [-22, -82, 12, -112], [-34, -104, -14, -122], [-2, -76, 20, -100]]) {
    c.beginPath(); c.moveTo(x1, y1 - bob); c.quadraticCurveTo((x1 + x2) / 2 + 6, (y1 + y2) / 2 - 6 - bob, x2, y2 - bob); c.stroke();
  }
  rr(c, -4, -104 - bob, 36, 16, 7, '#23262e', INK, 2.2);
  glowEye(c, 6, -96 - bob, 4.5, '#ff4d4d', t);
  glowEye(c, 20, -96 - bob, 4.5, '#ff4d4d', t);
  rr(c, -46, -92 - bob, 16, 10, 3, '#5a5e68', INK, 2);
  const ax = 30 + k * 24; const ay = -64 - bob + Math.sin(k * 3) * 8;
  limb(c, 26, -66 - bob, ax, ay, 12, '#7b8598');
  ell(c, ax + 8, ay, 14, 13, '#5a5e68');
  ell(c, ax + 8, ay, 8, 7, '#8d99ae', null);
}

export function drawBoss(c, p) {
  const { t = 0, walk = 0, atk = 0, rage = false } = p;
  const sw = Math.sin(t * 4) * walk;
  const bob = Math.abs(Math.sin(t * 4)) * 4 * walk + Math.sin(t * 2) * 1.5;
  const k = atk > 0 ? 1 - atk : 0;
  shadow(c, 96);
  for (const [lx, dir] of [[-46, -1], [-14, 1], [20, -1], [52, 1]]) {
    const off = sw * 10 * dir;
    limb(c, lx, -62 - bob, lx + off, -10, 14, dir > 0 ? '#7b8598' : '#5c6475');
    rr(c, lx - 16 + off, -14, 34, 14, 5, '#2b2d35');
  }
  c.save(); c.translate(0, -110 - bob);
  ell(c, 0, 0, 78, 52, '#f2d46b');
  ell(c, 0, 0, 78, 52, null, INK, 3);
  ell(c, -10, -18, 56, 24, 'rgba(255,255,255,.28)', null);
  ell(c, -40, 14, 12, 8, '#d9b440', INK, 2); ell(c, 24, 28, 9, 6, '#d9b440', INK, 2);
  ell(c, 50, -6, 10, 7, '#d9b440', INK, 2); ell(c, -8, 26, 7, 5, '#d9b440', INK, 2);
  ell(c, -58, -20, 8, 6, '#d9b440', INK, 2);
  rr(c, -78, 20, 156, 16, 6, '#8d99ae', INK, 2.5);
  c.fillStyle = '#4a5160';
  for (let x = -70; x < 70; x += 20) { c.beginPath(); c.arc(x + 6, 28, 2.5, 0, TAU); c.fill(); }
  const rx = rage ? 1 : 0;
  rr(c, -8, -30, 66, 26, 10, '#23262e', INK, 2.5);
  glowEye(c, 8, -17, rage ? 9 : 7, rage ? '#ff1f1f' : '#ff6b3d', t);
  glowEye(c, 38, -17, rage ? 9 : 7, rage ? '#ff1f1f' : '#ff6b3d', t);
  c.strokeStyle = INK; c.lineWidth = 4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(0, -32 - rx * 2); c.lineTo(22, -26); c.moveTo(48, -32 - rx * 2); c.lineTo(28, -26); c.stroke();
  c.beginPath(); c.moveTo(12, 8); c.quadraticCurveTo(30, 0 + k * 8, 50, 8); c.stroke();
  poly(c, [[-24, -48], [-20, -74], [-10, -56], [0, -82], [10, -56], [20, -74], [24, -48]], '#ffd23f', INK, 2.6);
  for (const x of [-20, 0, 20]) ell(c, x, -70 - (x === 0 ? 10 : 0), 4, 4, '#d62839', INK, 1.5);
  limb(c, 0, -52, 0, -92, 3, '#8d99ae');
  ell(c, 0, -96, 5, 5, rage ? '#ff1f1f' : '#6be7ff', INK, 1.5);
  c.restore();
  const ax = 62 + k * 40; const ay = -104 - bob + Math.sin(k * Math.PI) * 14;
  limb(c, 56, -104 - bob, ax, ay, 18, '#7b8598');
  ell(c, ax + 14, ay, 22, 20, '#5a5e68');
  poly(c, [[ax + 24, ay - 14], [ax + 44, ay - 4], [ax + 28, ay - 2]], '#c3cad8', INK, 2);
  poly(c, [[ax + 24, ay + 12], [ax + 44, ay + 4], [ax + 28, ay + 2]], '#c3cad8', INK, 2);
  if (rage) {
    c.strokeStyle = 'rgba(255,60,40,.6)'; c.lineWidth = 3;
    for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-60 + i * 36, -170 - bob); c.lineTo(-56 + i * 36, -186 - bob - (i % 2) * 8); c.stroke(); }
  }
}

export const DRAWERS = {
  gaspard: drawGaspard, praline: drawPraline, sentinelle: drawSentinelle, gardien: drawGardien,
  lutin: drawLutin, canard: drawCanard, renne: drawRenne, cochon: drawCochon,
  radis: drawRadis, brocoli: drawBrocoli, tomate: drawTomate, chou: drawChou, boss: drawBoss,
};

// ---------------------------------------------------------------- objets et icônes

export function drawPie(c, r = 26) {
  ell(c, 0, 0, r, r * 0.55, '#d9a05b', INK, 2.5);
  ell(c, 0, -r * 0.18, r * 0.9, r * 0.45, '#ffe9bd', INK, 2);
  ell(c, 0, -r * 0.26, r * 0.55, r * 0.25, '#e63946', null);
  star(c, 0, -r * 0.4, r * 0.28, '#ffd23f');
  for (const a of [0.6, 2.2, 3.6, 5.2]) ell(c, Math.cos(a) * r * 0.55, -r * 0.2 + Math.sin(a) * r * 0.2, 2.6, 2.6, '#2a9d48', null);
}

export function drawGiftBox(c, color, s = 1, gold = false) {
  c.save(); c.scale(s, s);
  rr(c, -15, -28, 30, 28, 4, gold ? '#ffd23f' : color, INK, 2.5);
  rr(c, -17, -34, 34, 10, 3, gold ? '#ffe680' : color, INK, 2.5);
  c.fillStyle = gold ? '#d62839' : '#ffd23f';
  c.fillRect(-3, -34, 6, 34);
  c.beginPath(); c.ellipse(-6, -39, 7, 5, -0.5, 0, TAU); c.ellipse(6, -39, 7, 5, 0.5, 0, TAU);
  c.fillStyle = gold ? '#d62839' : '#ffd23f'; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
  c.restore();
}

export function drawCoal(c, s = 1) {
  c.save(); c.scale(s, s);
  poly(c, [[-14, -4], [-10, -22], [2, -28], [14, -18], [12, -2]], '#3d3d44', INK, 2.5);
  poly(c, [[-4, -22], [2, -26], [6, -18]], '#6b6b75', null);
  ell(c, 0, -34, 4, 6, '#ff6b3d', null);
  c.restore();
}

export function drawSnowflake(c, r = 22, col = '#cfeaff') {
  c.strokeStyle = INK; c.lineCap = 'round';
  for (const [w, col2] of [[r * 0.28, INK], [r * 0.14, col]]) {
    c.lineWidth = w; c.strokeStyle = col2;
    for (let i = 0; i < 6; i++) {
      c.save(); c.rotate((i * Math.PI) / 3);
      c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -r);
      c.moveTo(0, -r * 0.55); c.lineTo(-r * 0.3, -r * 0.8);
      c.moveTo(0, -r * 0.55); c.lineTo(r * 0.3, -r * 0.8);
      c.stroke(); c.restore();
    }
  }
}

export function drawBiscuit(c, r = 12) {
  ell(c, 0, 0, r, r, '#d9a05b', INK, 2);
  for (const [x, y] of [[-0.35, -0.3], [0.3, -0.1], [-0.1, 0.4], [0.2, 0.45]]) ell(c, x * r, y * r, r * 0.14, r * 0.14, '#5c3a21', null);
  c.beginPath(); c.arc(0, 0, r * 0.75, 3.6, 5.2); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.5)'; c.stroke();
}

export function drawCoin(c, r = 12) {
  ell(c, 0, 0, r, r, '#ffd23f', INK, 2);
  ell(c, 0, 0, r * 0.68, r * 0.68, null, '#c9971a', 1.6);
  star(c, 0, 0, r * 0.45, '#fff0a6');
}

function drawHeart(c, s = 1) {
  c.save(); c.scale(s, s);
  c.beginPath(); c.moveTo(0, 10); c.bezierCurveTo(-26, -8, -12, -26, 0, -12); c.bezierCurveTo(12, -26, 26, -8, 0, 10);
  stroke(c, '#e63946', INK, 2.5); c.restore();
}

function drawFist(c, s = 1) {
  c.save(); c.scale(s, s);
  limb(c, -14, -2, 8, -26, 6, '#8d99ae');
  ell(c, 12, -20, 15, 13, '#4a4e57'); ell(c, 12, -20, 9, 7, '#6c717d', null);
  c.restore();
}

function drawAtelierIcon(c, s = 1) {
  c.save(); c.scale(s, s);
  rr(c, -20, -22, 40, 26, 3, '#9b5a2e', INK, 2.5);
  poly(c, [[-26, -20], [0, -42], [26, -20]], '#c1121f', INK, 2.5);
  rr(c, -5, -14, 10, 18, 3, '#ffd86b', INK, 2);
  c.restore();
}

export function drawFeastTable(c, fill = 1) {
  rr(c, -46, -24, 92, 8, 3, '#e8e2d0', INK, 2.2);
  c.fillStyle = '#c1121f'; c.beginPath(); c.moveTo(-46, -16); c.lineTo(46, -16); c.lineTo(40, 0); c.lineTo(-40, 0); c.closePath(); c.fill(); c.lineWidth = 2.2; c.strokeStyle = INK; c.stroke();
  c.strokeStyle = '#fff'; c.lineWidth = 2;
  for (let x = -34; x <= 34; x += 17) { c.beginPath(); c.moveTo(x, -15); c.lineTo(x * 0.9, -1); c.stroke(); }
  rr(c, -34, -36, 68, 14, 4, '#f4f1e8', INK, 2.2);
  const layers = ['#ffd978', '#e8503a', '#f5e0a0', '#d83a2a'];
  const w = 60 * Math.max(0.12, fill);
  for (let i = 0; i < 4; i++) { c.fillStyle = layers[i]; c.fillRect(-30, -34 + i * 2.8, w, 3); }
  c.strokeStyle = INK; c.lineWidth = 1.6; c.strokeRect(-30, -34, w, 11.2);
  ell(c, -26, -35, 4, 3, '#2a9d48', null); ell(c, 4, -35, 4, 3, '#2a9d48', null);
  rr(c, 38, -42, 6, 18, 2, '#ffffff', INK, 1.8);
  ell(c, 41, -46, 3, 5, '#ffb347', null);
}

export function drawBaubleProj(c, tint = 0) {
  const cols = ['#e63946', '#2a9d8f', '#4361ee', '#ffb703'];
  rr(c, -2, -11, 4, 4, 1, '#ffd23f', INK, 1.2);
  ell(c, 0, 0, 8, 8, cols[tint % 4]);
  ell(c, -2.5, -2.5, 2.5, 2.5, 'rgba(255,255,255,.8)', null);
  c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-6, 2); c.lineTo(6, 2); c.stroke();
}

// ---------------------------------------------------------------- armes du héros (0 cuillère, 1 rouleau, 2 poêle, 3 louche dorée)

export function drawWeapon(c, tier = 0, k = 1) {
  c.save();
  c.scale(k, k);
  if (tier === 0) {
    limb(c, 0, 0, 24, 0, 4, '#b8854e');
    ell(c, 33, 0, 11, 8.5, '#d9a468');
    ell(c, 34, -1, 6.5, 4.5, '#b8854e', null);
  } else if (tier === 1) {
    limb(c, -4, 0, 4, 0, 4, '#8d5a2b');
    rr(c, 4, -7, 28, 14, 6, '#e8c58b', INK, 2.4);
    c.strokeStyle = 'rgba(120,80,30,.45)'; c.lineWidth = 1.5;
    for (const x of [10, 17, 24]) { c.beginPath(); c.moveTo(x, -6); c.lineTo(x, 6); c.stroke(); }
    limb(c, 32, 0, 40, 0, 4, '#8d5a2b');
    ell(c, 41, 0, 4.2, 4.2, '#d9a468', INK, 1.8);
  } else if (tier === 2) {
    limb(c, 0, 0, 22, 0, 4, '#8d99ae');
    ell(c, 32, 0, 14, 14, '#4a4e57');
    ell(c, 32, 0, 9, 9, '#6c717d', null);
    ell(c, 28, -4, 3, 2.2, 'rgba(255,255,255,.35)', null);
  } else {
    limb(c, 0, 0, 30, 0, 4, '#e6b422');
    ell(c, 40, 3, 12, 11, '#ffd23f');
    ell(c, 42, 4, 7.5, 7, '#f3a51d', null);
    ell(c, 37, -2, 3.6, 2.4, 'rgba(255,255,255,.75)', null);
    ell(c, 0, 0, 4, 4, '#d62839', INK, 1.5);
  }
  c.restore();
}

// ---------------------------------------------------------------- défenses fixes : bonshommes de neige achetés à l'atelier

function snowBall(c, x, y, rx, ry, rim = '#8fb7e0') {
  ell(c, x, y, rx, ry, '#ffffff', rim, 2.4);
  ell(c, x - rx * 0.3, y - ry * 0.3, rx * 0.35, ry * 0.3, 'rgba(190,220,255,.6)', null);
}

export function drawSentinelle(c, p) {
  const { t = 0, atk = 0 } = p;
  const kick = atk > 0 ? Math.sin(atk * Math.PI) : 0;
  const sway = Math.sin(t * 2.2) * 1.2;
  // socle doré : montre que ce bonhomme est une défense, pas un simple décor
  ell(c, 0, 4, 34, 9, 'rgba(10,20,60,.3)', null);
  ell(c, 0, 1, 28, 7, '#c1121f', INK, 2.2);
  ell(c, 0, -1, 22, 4.5, '#ffd23f', null);
  snowBall(c, 0, -18, 22, 17);
  snowBall(c, sway * 0.5, -42, 16, 14);
  snowBall(c, sway, -62, 12, 11);
  rr(c, -15, -52 + sway * 0.3, 30, 7, 3.5, '#2a9d8f', INK, 2);
  rr(c, -5, -52, 9, 18, 3, '#2a9d8f', INK, 2);
  for (const y of [-40, -29]) ell(c, 0, y, 2.2, 2.2, INK, null);
  for (const dx of [-4.5, 4.5]) ell(c, sway + dx, -65, 1.7, 1.9, INK, null);
  poly(c, [[sway + 2, -62], [sway + 17, -59.5], [sway + 2, -57]], '#ff8c42', INK, 1.6);
  rr(c, sway - 14, -75, 28, 5, 2, '#d62839', INK, 2);
  rr(c, sway - 9, -91, 18, 17, 3, '#d62839', INK, 2);
  rr(c, sway - 9, -80, 18, 4, 1, '#ffd23f', null);
  star(c, sway, -97, 6, '#ffd23f');
  // bras-branche et lance-boules de neige
  c.lineCap = 'round';
  c.beginPath(); c.moveTo(-14, -42); c.lineTo(-30, -52 - sway); c.lineWidth = 6; c.strokeStyle = INK; c.stroke();
  c.lineWidth = 3; c.strokeStyle = '#8d5a2b'; c.stroke();
  c.save(); c.translate(12, -42);
  c.rotate(-0.35 + kick * 0.25);
  rr(c, -2 - kick * 5, -8, 34, 16, 6, '#8d99ae', INK, 2.4);
  rr(c, 28 - kick * 5, -10, 8, 20, 3, '#5a5e68', INK, 2);
  ell(c, 6 - kick * 5, 0, 4, 4, '#ffd23f', INK, 1.5);
  if (atk > 0 && atk > 0.5) ell(c, 42, 0, 7 * (atk - 0.5) * 2 + 2, 7 * (atk - 0.5) * 2 + 2, '#ffffff', null);
  c.restore();
}

export function drawGardien(c, p) {
  const { t = 0, atk = 0 } = p;
  const kick = atk > 0 ? Math.sin(atk * Math.PI) : 0;
  const glow = 0.5 + 0.5 * Math.sin(t * 3);
  ell(c, 0, 4, 40, 10, 'rgba(10,20,60,.3)', null);
  ell(c, 0, 1, 33, 8, '#1d4e89', INK, 2.4);
  ell(c, 0, -1, 26, 5, '#8fd3ff', null);
  const g = c.createRadialGradient(0, -48, 6, 0, -48, 80);
  g.addColorStop(0, `rgba(150,225,255,${0.35 + glow * 0.25})`); g.addColorStop(1, 'rgba(150,225,255,0)');
  c.fillStyle = g; c.fillRect(-80, -130, 160, 160);
  ell(c, 0, -20, 27, 21, '#cfeeff', '#4a9fd8', 2.8);
  ell(c, 0, -52, 20, 17, '#dff4ff', '#4a9fd8', 2.8);
  ell(c, 0, -78, 15, 14, '#eefaff', '#4a9fd8', 2.8);
  for (const [x, y, rx, ry] of [[-9, -26, 7, 4], [8, -58, 6, 3.5], [-4, -82, 5, 3]]) ell(c, x, y, rx, ry, 'rgba(255,255,255,.7)', null);
  for (const [x, y] of [[-8, -80], [8, -80]]) ell(c, x, y, 2.6, 3, '#1d4e89', null);
  poly(c, [[0, -76], [15, -72], [0, -69]], '#8fd3ff', '#4a9fd8', 1.6);
  rr(c, -18, -65, 36, 8, 4, '#4361ee', INK, 2);
  poly(c, [[-14, -90], [-8, -112], [-2, -92], [0, -120], [3, -92], [10, -112], [14, -90]], '#bfe9ff', '#2c6aa8', 2.4);
  star(c, 0, -125, 6, '#fff3a6');
  c.lineCap = 'round';
  c.beginPath(); c.moveTo(-22, -52); c.lineTo(-42, -64); c.lineWidth = 7; c.strokeStyle = INK; c.stroke();
  c.lineWidth = 3.5; c.strokeStyle = '#8fd3ff'; c.stroke();
  c.save(); c.translate(18, -52); c.rotate(-0.2 + kick * 0.2);
  poly(c, [[-4 - kick * 6, -9], [30 - kick * 6, -12], [38 - kick * 6, 0], [30 - kick * 6, 12], [-4 - kick * 6, 9]], '#8fd3ff', '#2c6aa8', 2.4);
  poly(c, [[6 - kick * 6, -4], [30 - kick * 6, -6], [30 - kick * 6, 6], [6 - kick * 6, 4]], '#e6f7ff', null);
  c.restore();
}

// ---------------------------------------------------------------- icônes d'objets et de catégories

function drawMug(c, s = 1) {
  c.save(); c.scale(s, s);
  rr(c, -15, -24, 28, 28, 7, '#d62839', INK, 2.5);
  c.beginPath(); c.arc(15, -11, 8, -1.4, 1.4); c.lineWidth = 5; c.strokeStyle = INK; c.stroke();
  c.lineWidth = 2.4; c.strokeStyle = '#d62839'; c.stroke();
  ell(c, -1, -24, 13, 4.5, '#6b3a1e', INK, 2);
  ell(c, -1, -25, 8, 2.4, '#a1622f', null);
  for (const x of [-6, 3]) { c.beginPath(); c.moveTo(x, -30); c.quadraticCurveTo(x + 4, -36, x, -42); c.lineWidth = 2.5; c.strokeStyle = 'rgba(255,255,255,.8)'; c.stroke(); }
  rr(c, -15, -12, 28, 5, 2, '#fff', null);
  c.restore();
}

function drawStarShield(c, s = 1) {
  c.save(); c.scale(s, s);
  c.beginPath();
  c.moveTo(0, 8); c.bezierCurveTo(-22, -2, -22, -18, -22, -24); c.lineTo(0, -30); c.lineTo(22, -24);
  c.bezierCurveTo(22, -18, 22, -2, 0, 8); c.closePath();
  stroke(c, '#4361ee', INK, 2.6);
  star(c, 0, -14, 12, '#ffd23f');
  c.restore();
}

function drawBasket(c, s = 1) {
  c.save(); c.scale(s, s);
  rr(c, -20, -18, 40, 22, 6, '#c9974e', INK, 2.5);
  c.strokeStyle = '#8a5a22'; c.lineWidth = 1.6;
  for (let x = -12; x <= 12; x += 8) { c.beginPath(); c.moveTo(x, -17); c.lineTo(x, 3); c.stroke(); }
  c.beginPath(); c.arc(0, -18, 15, Math.PI, 0); c.lineWidth = 5; c.strokeStyle = INK; c.stroke();
  c.lineWidth = 2.6; c.strokeStyle = '#c9974e'; c.stroke();
  for (const [x, y] of [[-10, -22], [0, -26], [10, -22]]) { c.save(); c.translate(x, y); drawBiscuit(c, 8); c.restore(); }
  c.restore();
}

function drawBook(c, s = 1) {
  c.save(); c.scale(s, s);
  rr(c, -20, -24, 40, 30, 4, '#2a9d48', INK, 2.5);
  rr(c, -16, -20, 32, 22, 2, '#fff4dc', INK, 1.6);
  c.strokeStyle = '#c1121f'; c.lineWidth = 2;
  for (const y of [-14, -9, -4]) { c.beginPath(); c.moveTo(-11, y); c.lineTo(11, y); c.stroke(); }
  poly(c, [[-4, 6], [-4, 14], [2, 10], [8, 14], [8, 6]], '#d62839', INK, 1.8);
  c.restore();
}

function drawSlot(c, s = 1) {
  c.save(); c.scale(s, s);
  rr(c, -20, -24, 40, 36, 8, 'rgba(255,255,255,.18)', INK, 2.5);
  c.setLineDash([5, 4]); c.strokeStyle = '#ffd23f'; c.lineWidth = 3; c.strokeRect(-14, -18, 28, 24); c.setLineDash([]);
  c.fillStyle = '#ffd23f'; c.fillRect(-2.5, -13, 5, 14); c.fillRect(-8, -8.5, 16, 5);
  c.restore();
}

function drawHourglass(c, s = 1) {
  c.save(); c.scale(s, s);
  rr(c, -16, -30, 32, 6, 3, '#8d5a2b', INK, 2);
  rr(c, -16, 8, 32, 6, 3, '#8d5a2b', INK, 2);
  c.beginPath(); c.moveTo(-12, -24); c.lineTo(12, -24); c.lineTo(2, -8); c.lineTo(12, 8); c.lineTo(-12, 8); c.lineTo(-2, -8); c.closePath();
  stroke(c, 'rgba(190,230,255,.75)', INK, 2.4);
  poly(c, [[-9, -23], [9, -23], [1, -10], [-1, -10]], '#ffd23f', null);
  poly(c, [[-9, 7], [9, 7], [4, 0], [-4, 0]], '#ffd23f', null);
  c.restore();
}

function drawNotes(c, s = 1) {
  c.save(); c.scale(s, s);
  c.fillStyle = INK; c.strokeStyle = INK; c.lineCap = 'round';
  ell(c, -10, 8, 7, 5.5, '#d62839', INK, 2, -0.3); ell(c, 10, 2, 7, 5.5, '#2a9d48', INK, 2, -0.3);
  c.lineWidth = 3; c.beginPath(); c.moveTo(-5, 7); c.lineTo(-5, -20); c.lineTo(15, -26); c.lineTo(15, 0); c.stroke();
  c.lineWidth = 6; c.beginPath(); c.moveTo(-5, -20); c.lineTo(15, -26); c.stroke();
  c.lineWidth = 2.4; c.strokeStyle = '#ffd23f'; c.beginPath(); c.moveTo(-5, -20); c.lineTo(15, -26); c.stroke();
  c.restore();
}

function drawBauble(c, s = 1) {
  c.save(); c.scale(s, s);
  drawBaubleProj(c, 0);
  c.scale(1.6, 1.6);
  c.restore();
}

function drawPanIcon(c, s = 1) {
  c.save(); c.scale(s, s); c.translate(-8, 0); c.rotate(-0.35);
  drawWeapon(c, 2, 1);
  c.restore();
}

export const ICONS = {
  gaspard: { fn: (c) => drawGaspard(c, { t: 0.3 }), box: [-6, -62, 136] },
  praline: { fn: (c) => drawPraline(c, { t: 0.3 }), box: [2, -48, 100] },
  lutin: { fn: (c) => drawLutin(c, { t: 0.3 }), box: [2, -46, 98] },
  canard: { fn: (c) => drawCanard(c, { t: 0.3 }), box: [2, -36, 84] },
  renne: { fn: (c) => drawRenne(c, { t: 0.3 }), box: [6, -50, 120] },
  cochon: { fn: (c) => drawCochon(c, { t: 0.3 }), box: [8, -52, 112] },
  tarte: { fn: (c) => drawPie(c, 28), box: [0, 0, 64] },
  blizzard: { fn: (c) => drawSnowflake(c, 26), box: [0, 0, 64] },
  cadeaux: { fn: (c) => drawGiftBox(c, '#e63946', 1.3), box: [0, -20, 64] },
  coin: { fn: (c) => drawCoin(c, 14), box: [0, 0, 36] },
  biscuit: { fn: (c) => drawBiscuit(c, 14), box: [0, 0, 36] },
  heart: { fn: (c) => drawHeart(c, 1.2), box: [0, -6, 64] },
  fist: { fn: (c) => drawFist(c, 1.2), box: [0, -20, 64] },
  atelier: { fn: (c) => drawAtelierIcon(c, 1.3), box: [0, -20, 70] },
  sentinelle: { fn: (c) => drawSentinelle(c, { t: 0.3 }), box: [0, -52, 128] },
  gardien: { fn: (c) => drawGardien(c, { t: 0.3 }), box: [0, -62, 148] },
  cuillere: { fn: (c) => { c.translate(-18, 6); c.rotate(-0.6); drawWeapon(c, 0, 1.15); }, box: [0, 0, 64] },
  rouleau: { fn: (c) => { c.translate(-18, 6); c.rotate(-0.6); drawWeapon(c, 1, 1.05); }, box: [0, 0, 64] },
  poele: { fn: (c) => { c.translate(-18, 6); c.rotate(-0.6); drawWeapon(c, 2, 1.1); }, box: [0, 0, 64] },
  louche: { fn: (c) => { c.translate(-18, 6); c.rotate(-0.6); drawWeapon(c, 3, 1.1); }, box: [0, 0, 64] },
  soin: { fn: (c) => drawMug(c, 1.3), box: [0, -10, 58] },
  etoile: { fn: (c) => drawStarShield(c, 1.3), box: [0, -10, 60] },
  panier: { fn: (c) => drawBasket(c, 1.2), box: [0, -10, 64] },
  livre: { fn: (c) => drawBook(c, 1.2), box: [0, -8, 64] },
  slot: { fn: (c) => drawSlot(c, 1.2), box: [0, -6, 64] },
  sablier: { fn: (c) => drawHourglass(c, 1.2), box: [0, -8, 64] },
  chant: { fn: (c) => drawNotes(c, 1.3), box: [0, -8, 64] },
  bauble: { fn: (c) => drawBauble(c, 2.2), box: [0, 0, 44] },
};

const iconCache = {};
export function iconURL(kind, size = 64) {
  const key = `${kind}@${size}`;
  if (iconCache[key]) return iconCache[key];
  const def = ICONS[kind];
  if (!def) return '';
  const dpr = 2;
  const cv = document.createElement('canvas');
  cv.width = size * dpr; cv.height = size * dpr;
  const c = cv.getContext('2d');
  const [cx, cy, span] = def.box;
  const sc = (size * dpr * 0.9) / span;
  c.translate(size * dpr / 2 - cx * sc, size * dpr / 2 - cy * sc);
  c.scale(sc, sc);
  def.fn(c);
  iconCache[key] = cv.toDataURL('image/png');
  return iconCache[key];
}
