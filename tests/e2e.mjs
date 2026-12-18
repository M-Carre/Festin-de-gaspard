// Test de bout en bout dans de vrais navigateurs (Chromium, Firefox, émulation iPhone).
// Usage : npm run dev (dans un autre terminal) puis npm run test:e2e
// Variables : BASE_URL (défaut http://localhost:5173), BROWSERS=chromium,firefox
import { chromium, firefox, devices } from 'playwright';

const BASE = process.env.BASE_URL || 'http://localhost:5173';
const wanted = (process.env.BROWSERS || 'chromium,firefox').split(',');
const SAVE_KEY = 'festin-de-gaspard-v1';

let failures = 0;
function check(cond, msg) {
  if (cond) console.log(`  ok   ${msg}`);
  else { failures++; console.log(`  FAIL ${msg}`); }
}

const game = (page, expr) => page.evaluate(`(() => { const g = window.__festin.game; return ${expr}; })()`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(page, expr, timeout = 30000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (await page.evaluate(`(() => { try { return !!(${expr}); } catch { return false; } })()`)) return true;
    await sleep(100);
  }
  return false;
}

async function holdButton(page, sel, ms) {
  const box = await page.locator(sel).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await sleep(ms);
  await page.mouse.up();
}

async function newPage(browser, contextOptions, errors) {
  const ctx = await browser.newContext(contextOptions);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e.stack || e.message).split('\n').slice(0, 3).join(' | ')));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return { ctx, page };
}

async function playUntilEnd(page, timeout) {
  const t0 = Date.now();
  const allyBtns = page.locator('.ctl.ally');
  const specBtns = page.locator('.ctl.special');
  while (Date.now() - t0 < timeout) {
    if (await page.locator('#modal .panel').count() && await page.locator('#modal:not(.hidden)').count()) return true;
    for (let i = 0; i < 4; i++) await allyBtns.nth(i).dispatchEvent('pointerdown');
    const ns = await specBtns.count();
    for (let i = 0; i < ns; i++) await specBtns.nth(i).dispatchEvent('pointerdown');
    const x = await game(page, 'g && g.hero.x');
    const front = await game(page, 'g && g.enemies.length ? Math.min(...g.enemies.map(e => e.x)) : 0');
    await page.keyboard.up('q');
    await page.keyboard.up('d');
    if (front && x < front - 220) await page.keyboard.down('d');
    else if (front && x > front - 160) await page.keyboard.down('q');
    await sleep(350);
  }
  return false;
}

async function desktopSuite(name, browserType) {
  console.log(`\n== ${name} : ordinateur ==`);
  const browser = await browserType.launch();
  const errors = [];
  const { ctx, page } = await newPage(browser, { viewport: { width: 1280, height: 720 } }, errors);
  await page.goto(`${BASE}/?vitesse=6`);

  check(await page.locator('h1').innerText() === 'Le Festin\nde Gaspard' || (await page.locator('h1').innerText()).includes('Festin'), 'menu principal en français');
  await page.click('[data-go=levels]');
  check(await page.locator('[data-level="2"].locked').count() === 1, 'le niveau 2 est verrouillé au départ');
  await page.click('[data-level="1"]');
  check(await waitFor(page, 'window.__festin.game && window.__festin.game.state === "playing"'), 'le niveau 1 se lance');
  check(await page.locator('#cv').isVisible(), 'le canvas de jeu est visible');

  // déplacement
  const x0 = await game(page, 'g.hero.x');
  await page.keyboard.down('d'); await sleep(500); await page.keyboard.up('d');
  const x1 = await game(page, 'g.hero.x');
  check(x1 > x0 + 20, `le héros avance avec D (${Math.round(x0)} -> ${Math.round(x1)})`);
  await page.keyboard.down('ArrowLeft'); await sleep(500); await page.keyboard.up('ArrowLeft');
  const x2 = await game(page, 'g.hero.x');
  check(x2 < x1 - 20, `le héros recule avec la flèche gauche (${Math.round(x1)} -> ${Math.round(x2)})`);
  await holdButton(page, '#btn-right', 400);
  const x3 = await game(page, 'g.hero.x');
  check(x3 > x2 + 15, 'le bouton tactile ▶ déplace le héros');

  // invocation
  await waitFor(page, 'window.__festin.game.biscuits >= 25');
  await page.locator('.ctl.ally').nth(0).click();
  check(await game(page, 'g.allies.length') >= 1, 'un lutin est invoqué depuis l\'atelier');
  check(await page.locator('.ctl.ally').nth(0).evaluate((el) => el.classList.contains('cooling')), 'le temps de recharge de l\'allié est affiché');
  await waitFor(page, 'window.__festin.game.biscuits >= 45');
  await page.keyboard.press('2');
  check(await game(page, 'g.allies.some(a => a.id === "canard")'), 'un canard est invoqué avec la touche 2');

  // compétences : une seule (la Tarte de Noël) au départ
  check(await page.locator('.ctl.special').count() === 1 && await game(page, 'g.skills.join()') === 'tarte', 'au départ : une seule compétence équipée (Tarte de Noël)');
  check(await page.locator('.ctl.item').count() === 0, 'aucun objet en réserve au départ : pas de bouton d\'objet');
  check(await game(page, 'g.defs.length') === 0, 'aucun bonhomme de neige défenseur sur le terrain avant achat');
  await waitFor(page, 'window.__festin.game.specCd[0] <= 0', 20000);
  await page.keyboard.press('a');
  check(await game(page, 'g.specCd[0] > 5'), 'la Tarte de Noël part et se recharge');
  check(await waitFor(page, 'document.querySelector(".ctl.special").classList.contains("cooling")', 3000), 'la recharge de la Tarte est visible sur le bouton');

  // pause
  await page.keyboard.press('p');
  check(await page.locator('#modal:not(.hidden)').count() === 1, 'la pause affiche un menu');
  await page.click('[data-m=resume]');

  // victoire
  check(await playUntilEnd(page, 90000), 'le niveau 1 se termine');
  await page.keyboard.up('d'); await page.keyboard.up('q');
  const title = await page.locator('#modal h2').innerText();
  check(title === 'Victoire !', `écran de victoire (${title})`);
  const save1 = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), SAVE_KEY);
  check(save1.coins > 0 && save1.unlocked === 2 && save1.stars['1'] >= 1, `progression sauvegardée (pièces ${save1.coins}, niveau débloqué ${save1.unlocked})`);

  // amélioration
  await page.click('[data-m=upgrades]');
  const coinsBefore = save1.coins;
  const buy = page.locator('[data-buy="heroHp"]');
  check(await buy.count() === 1, "l'écran d'améliorations s'affiche");
  await buy.click();
  const save2 = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), SAVE_KEY);
  check(await page.locator('.tab').count() === 6, 'l\'atelier propose 6 catégories');
  check(save2.up.heroHp === 1 && save2.coins < coinsBefore, `achat d'une amélioration (${coinsBefore} -> ${save2.coins} pièces)`);
  check(errors.length === 0, `aucune erreur JavaScript avant rechargement${errors.length ? ` : ${errors[0]}` : ''}`);
  await page.reload();
  errors.length = 0;
  const save3 = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), SAVE_KEY);
  check(save3.up.heroHp === 1 && save3.unlocked === 2, 'la sauvegarde survit au rechargement (localStorage)');

  // défaite
  await page.goto(`${BASE}/?vitesse=8`);
  errors.length = 0;
  await page.click('[data-go=levels]');
  check(await page.locator('[data-level="2"].locked').count() === 0, 'le niveau 2 est maintenant débloqué');
  await page.click('[data-level="1"]');
  await waitFor(page, 'window.__festin.game && window.__festin.game.state === "playing"');
  await page.evaluate('(() => { const g = window.__festin.game; g.workshop.hp = 3; g.hero.dead = true; g.hero.respawn = 1e9; })()');
  check(await waitFor(page, 'window.__festin.game.state === "lost"', 60000), 'les aliens peuvent détruire l\'atelier');
  check(await waitFor(page, 'document.querySelector("#modal h2") && document.querySelector("#modal h2").textContent === "Défaite…"', 10000), 'écran de défaite');

  check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` : ${errors[0]}` : ''}`);
  await ctx.close();
  await browser.close();
}

async function bonusSuite(browserType) {
  console.log('\n== niveau bonus ==');
  const browser = await browserType.launch();
  const errors = [];
  const { ctx, page } = await newPage(browser, { viewport: { width: 1100, height: 650 } }, errors);
  await page.addInitScript(([k]) => {
    if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ coins: 0, unlocked: 3, stars: {}, heroes: ['gaspard'], hero: 'gaspard', up: {}, muted: false, bonusBest: 0 }));
  }, [SAVE_KEY]);
  await page.goto(`${BASE}/?vitesse=8`);
  await page.click('[data-go=levels]');
  await page.click('[data-level="bonus"]');
  await waitFor(page, 'window.__festin.game && window.__festin.game.mode === "bonus"');
  const t0 = Date.now();
  while (Date.now() - t0 < 30000 && await game(page, 'g.state') === 'playing') {
    const target = await game(page, 'g.gifts.filter(x => x.kind !== "coal").sort((a, b) => b.y - a.y)[0]?.x ?? g.hero.x');
    const hx = await game(page, 'g.hero.x');
    await page.keyboard.up('q'); await page.keyboard.up('d');
    if (target > hx + 15) await page.keyboard.down('d');
    else if (target < hx - 15) await page.keyboard.down('q');
    await sleep(60);
  }
  await page.keyboard.up('q'); await page.keyboard.up('d');
  check(await waitFor(page, 'document.querySelector("#modal h2") && document.querySelector("#modal h2").textContent === "Bien joué !"', 15000), 'le niveau bonus se termine');
  const s = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), SAVE_KEY);
  check(s.coins > 0, `le niveau bonus rapporte des pièces (${s.coins})`);
  check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` : ${errors[0]}` : ''}`);
  await ctx.close();
  await browser.close();
}

async function mobileSuite(label, deviceName, orientation) {
  console.log(`\n== ${label} ==`);
  const browser = await chromium.launch();
  const errors = [];
  const dev = devices[deviceName];
  const viewport = orientation === 'landscape' ? { width: dev.viewport.height, height: dev.viewport.width } : dev.viewport;
  const { ctx, page } = await newPage(browser, { ...dev, viewport, defaultBrowserType: undefined }, errors);
  await page.goto(`${BASE}/?vitesse=3`);
  const noOverflow = async (when) => {
    const m = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth, cw: window.innerWidth, sh: document.documentElement.scrollHeight, ch: window.innerHeight,
    }));
    check(m.sw <= m.cw && m.sh <= m.ch, `aucun débordement ni scroll (${when}) ${m.sw}x${m.sh} / ${m.cw}x${m.ch}`);
  };
  await noOverflow('menu');
  await page.tap('[data-go=levels]');
  await page.tap('[data-level="1"]');
  await waitFor(page, 'window.__festin.game && window.__festin.game.state === "playing"');
  await noOverflow('combat');

  const vp = page.viewportSize();
  const inside = async (sel) => {
    const boxes = await page.locator(sel).evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }));
    return boxes.every(([l, t, r, b]) => l >= -1 && t >= -1 && r <= vp.width + 1 && b <= vp.height + 1);
  };
  check(await inside('.ctl'), 'tous les boutons de commande sont dans l\'écran');
  check(await inside('#cv'), 'le canvas est entièrement dans l\'écran');
  const sizes = await page.locator('.ctl.move, .ctl.ally, .ctl.special').evaluateAll((els) => els.map((e) => Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height)));
  check(Math.min(...sizes) >= 44, `les boutons font au moins 44 px (min ${Math.round(Math.min(...sizes))})`);

  // contrôles tactiles
  const x0 = await game(page, 'g.hero.x');
  const box = await page.locator('#btn-right').boundingBox();
  const cdp = await ctx.newCDPSession(page);
  const pt = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt] });
  await sleep(600);
  const xMid = await game(page, 'g.hero.x');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  check(xMid > x0 + 20, `appui long tactile sur ▶ déplace le héros (${Math.round(x0)} -> ${Math.round(xMid)})`);
  await sleep(150);
  const xStop = await game(page, 'g.hero.x');
  await sleep(300);
  check(Math.abs((await game(page, 'g.hero.x')) - xStop) < 1, 'le héros s\'arrête quand on relâche');

  await waitFor(page, 'window.__festin.game.biscuits >= 25');
  await page.locator('.ctl.ally').nth(0).tap();
  check(await game(page, 'g.allies.length') >= 1, 'invocation d\'un allié au toucher');
  await waitFor(page, 'window.__festin.game.specCd[0] <= 0', 20000);
  await page.locator('.ctl.special').nth(0).tap();
  check(await game(page, 'g.specCd[0] > 5'), 'attaque spéciale au toucher');
  await noOverflow('combat après actions');
  await page.screenshot({ path: `test-results/${label.replace(/\W+/g, '-')}.png` });
  check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` : ${errors[0]}` : ''}`);
  await ctx.close();
  await browser.close();
}


async function featuresSuite(label, browserType, contextOptions, touch = false) {
  console.log(`\n== ${label} : soucoupe, terrain, caméra et musique ==`);
  const browser = await browserType.launch();
  const errors = [];
  const video = process.env.VIDEO_DIR && label === 'Chromium ordinateur';
  const { ctx, page } = await newPage(browser, video ? { ...contextOptions, recordVideo: { dir: process.env.VIDEO_DIR, size: contextOptions.viewport } } : contextOptions, errors);
  if (video) {
    await page.addInitScript(() => {
      addEventListener('DOMContentLoaded', () => {
        const d = document.createElement('div');
        d.style.cssText = 'position:fixed;width:18px;height:18px;border-radius:50%;background:rgba(255,40,40,.7);border:2px solid #fff;pointer-events:none;z-index:99999;transform:translate(-50%,-50%);left:-50px;top:-50px';
        document.body.appendChild(d);
        addEventListener('mousemove', (e) => { d.style.left = `${e.clientX}px`; d.style.top = `${e.clientY}px`; }, true);
      });
    });
  }
  await page.addInitScript((key) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ unlocked: 6, coins: 500 }));
  }, SAVE_KEY);
  await page.goto(`${BASE}/?vitesse=8`);
  const press = (sel) => (touch ? page.locator(sel).tap() : page.locator(sel).click());
  const audio = (expr) => page.evaluate(`(() => { const a = window.__festin.audio; return ${expr}; })()`);
  const cdp = touch ? await ctx.newCDPSession(page) : null;

  // --- déverrouillage audio au premier geste (iOS : il faut un toucher)
  check(await audio('a.audioState().ctx') === 'absent', 'aucun son créé avant le premier geste');
  await press('[data-go=levels]');
  // Firefox sous Linux sans carte son (CI) ne démarre jamais un AudioContext, même après un geste.
  const canRun = await waitFor(page, 'window.__festin.audio.audioState().ctx === "running"', 5000);
  if (!canRun && browserType === firefox) console.log('  info  Firefox sans périphérique audio : lecture réelle impossible ici, on vérifie le rendu hors ligne et l\'absence d\'erreur');
  const live = canRun || browserType !== firefox;
  if (live) {
    check(canRun, 'le premier toucher/clic réveille le moteur audio (contexte « running »)');
    check(await waitFor(page, 'window.__festin.audio.musicStatus().playing && window.__festin.audio.musicStatus().time > 0.1', 8000), 'un morceau classique démarre au premier geste et avance');
    const st0 = await audio('a.musicStatus()');
    check(st0.count >= 20 && st0.errors === 0 && st0.track && st0.track.titre && st0.track.compositeur, `catalogue de ${st0.count} morceaux, lecture en cours : « ${st0.track && st0.track.titre} » (${st0.track && st0.track.compositeur})`);
    // message discret : titre + compositeur, 1 s fixe puis fondu d'environ 1,25 s
    const toast = () => page.evaluate(() => { const t = document.querySelector('#music-toast'); const cs = getComputedStyle(t); return { cls: t.className, op: Number(cs.opacity), pe: cs.pointerEvents, txt: t.textContent }; });
    await page.evaluate(() => window.__festin.audio.nextTrack());
    const t0 = Date.now();
    const stNew = await audio('a.musicStatus()');
    await waitFor(page, `document.querySelector("#music-toast").classList.contains("show") && document.querySelector("#music-toast").textContent.includes(${JSON.stringify(stNew.track.titre)})`, 4000);
    const a = await toast();
    check(a.cls.includes('show') && a.pe === 'none' && a.txt.includes(stNew.track.compositeur) && a.txt.includes(stNew.track.titre), `le message de morceau s'affiche (« ${a.txt} ») sans bloquer les clics`);
    await sleep(Math.max(0, 600 - (Date.now() - t0)));
    const b0 = await toast();
    check(b0.op > 0.9 && !b0.cls.includes('fade'), 'le message reste pleinement visible pendant la première seconde');
    await sleep(Math.max(0, 1700 - (Date.now() - t0)));
    const c0 = await toast();
    check(c0.cls.includes('fade') && c0.op < 0.95 && c0.op > 0, `puis il s'estompe (opacité ${c0.op.toFixed(2)})`);
    await sleep(Math.max(0, 2900 - (Date.now() - t0)));
    const d0 = await toast();
    check(!d0.cls.includes('show') && d0.op === 0, 'et il disparaît complètement');
    // enchaînement automatique sans répétition immédiate
    const idBefore = (await audio('a.musicStatus()')).playing;
    await page.evaluate(() => window.__festin.audio.seekNearEnd());
    const chained = await waitFor(page, `window.__festin.audio.musicStatus().playing && window.__festin.audio.musicStatus().playing !== ${JSON.stringify(idBefore)}`, 8000);
    check(chained, 'à la fin d\'un morceau, le suivant démarre tout seul');
    const ord = (await audio('a.musicStatus()')).order;
    check(new Set(ord).size === ord.length && ord.length >= 20, 'ordre mélangé : chaque morceau une seule fois par tour');
    check(await waitFor(page, 'document.querySelector("#music-toast").classList.contains("show")', 3000), 'le message réapparaît pour le nouveau morceau');
  }
  await press('[data-go=menu]');

  // --- moteur musical : chaque morceau est rendu hors ligne sans exception
  const names = await audio('a.trackNames()');
  check(names.jingles.length === 2, `2 jingles disponibles (${names.jingles.join(', ')})`);
  for (const n of names.jingles) {
    const r = await page.evaluate((nm) => window.__festin.audio.renderOffline(nm, 6), n);
    check(r.peak > 0.02 && r.peak < 3 && r.nonFinite === 0 && r.events > 8, `rendu hors ligne « ${n} » : pic ${r.peak.toFixed(2)}, ${r.events} sons, ${r.bpm} pulsations/min`);
  }

  // --- boutons musique / effets dans le menu
  const isPlaying = () => (live ? waitFor(page, 'window.__festin.audio.musicStatus().playing', 6000) : Promise.resolve(true));
  await press('[data-act=music]');
  check((await page.locator('[data-act=music]').innerText()).includes('coupée') && await audio('a.musicStatus().playing') === null && await audio('a.isMusicMuted()'), 'menu : « Musique : coupée » arrête la musique');
  await press('[data-act=music]');
  check(await isPlaying() && !(await audio('a.isMusicMuted()')), 'menu : « Musique : activée » la relance');
  await press('[data-act=mute]');
  check((await page.locator('[data-act=mute]').innerText()).includes('coupés') && await isPlaying(), 'menu : couper les effets garde la musique');
  await press('[data-act=mute]');

  // --- combat : champ de bataille agrandi + musique de combat
  await press('[data-go=levels]');
  await press('[data-level="1"]');
  check(await waitFor(page, 'window.__festin.game && window.__festin.game.state === "playing"'), 'le niveau 1 se lance');
  check(await game(page, 'g.worldW') === 2880, `le terrain fait ${await game(page, 'g.worldW')} px de large (1440 avant, doublé)`);
  check(await isPlaying(), 'la musique continue en combat (sans coupure)');

  const btn = page.locator('#btn-music');
  await press('#btn-music');
  await waitFor(page, '!window.__festin.audio.musicStatus().playing', 2000);
  let st = await audio('a.musicStatus()');
  check(st.muted && st.playing === null && (await btn.getAttribute('aria-pressed')) === 'false', 'le bouton de musique du HUD coupe la musique');
  await press('#btn-music');
  check(await isPlaying(), 'le bouton de musique du HUD la remet en route');
  await press('#btn-mute');
  check(await audio('a.isMuted()') === true && await isPlaying(), 'couper les effets laisse la musique jouer');
  await press('#btn-mute');
  check(await audio('a.isMuted()') === false, 'les effets sonores se réactivent');

  // --- caméra : glisser, carte, retour au héros
  await page.evaluate(() => { const g = window.__festin.game; g.enemies.length = 0; g.waveQueue.length = 0; g.gapT = -9999; });
  await sleep(400);
  const cam = () => page.evaluate(() => ({ c: window.__festin.renderer.cam, m: window.__festin.renderer.manual, max: window.__festin.renderer.maxCam }));
  const c0 = await cam();
  check(c0.max > 200, `la caméra peut parcourir ${Math.round(c0.max)} px de terrain en plus de l'écran`);
  const cvBox = await page.locator('#cv').boundingBox();
  const sx = cvBox.x + cvBox.width * 0.7; const sy = cvBox.y + cvBox.height * 0.45;
  const ex = cvBox.x + cvBox.width * 0.2;
  if (touch) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: sx, y: sy, id: 3 }] });
    for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: sx + (ex - sx) * i / 8, y: sy, id: 3 }] }); await sleep(20); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await page.mouse.move(sx, sy); await page.mouse.down();
    for (let i = 1; i <= 8; i++) { await page.mouse.move(sx + (ex - sx) * i / 8, sy); await sleep(20); }
    await page.mouse.up();
  }
  await sleep(200);
  const c1 = await cam();
  check(c1.m && c1.c > c0.c + 60, `glisser sur le terrain déplace la caméra (${Math.round(c0.c)} -> ${Math.round(c1.c)})`);
  check(await page.locator('#btn-recenter:not(.hidden)').count() === 1, 'le bouton « Revenir au héros » apparaît');
  await press('#btn-recenter');
  await sleep(300);
  check(!(await cam()).m, 'le bouton ramène la caméra sur le héros');
  const rb = await page.locator('#radar').boundingBox();
  if (rb && rb.width > 10) {
    if (touch) await page.locator('#radar').tap({ position: { x: rb.width * 0.95, y: rb.height / 2 } });
    else await page.locator('#radar').click({ position: { x: rb.width * 0.95, y: rb.height / 2 } });
    await sleep(300);
    const c2 = await cam();
    check(c2.m && c2.c > c0.max * 0.7, `toucher la carte envoie la caméra à droite, vers la soucoupe (${Math.round(c2.c)}/${Math.round(c2.max)})`);
  } else check(false, 'la carte du champ de bataille est visible');
  await page.screenshot({ path: `test-results/${label.replace(/\W+/g, '-')}-soucoupe.png` });

  // --- soucoupe-mère : un lutin traverse le terrain et l'attaque
  await page.evaluate(() => { const g = window.__festin.game; g.biscuits = 500; g.summonCd.lutin = 0; g.summon('lutin'); g.summonCd.lutin = 0; g.summon('lutin'); });
  check(await waitFor(page, 'window.__festin.game.saucer.hp < window.__festin.game.saucer.max', 40000), 'des alliés arrivés à droite attaquent la soucoupe-mère');
  const hpInfo = await game(page, '({ hp: g.saucer.hp, max: g.saucer.max })');
  check(hpInfo.max === 6000, `la soucoupe du niveau 1 a ${hpInfo.max} PV (il lui en reste ${Math.round(hpInfo.hp)})`);
  check(await game(page, 'g.state') === 'playing', 'la partie continue tant que la soucoupe tient');

  // --- 0 PV : victoire immédiate malgré les vagues restantes
  await page.evaluate(() => { const g = window.__festin.game; g.saucer.reinf = 6; g.saucer.hp = 10; });
  check(await waitFor(page, 'window.__festin.game.state === "won"', 30000), 'à 0 PV, victoire immédiate');
  const end = await game(page, '({ kind: g.winKind, wave: g.waveIdx, waves: g.level.waves.length, foes: g.enemies.length })');
  check(end.kind === 'saucer' && end.foes === 0, `victoire « soucoupe » (aliens restants : ${end.foes}, vague ${end.wave + 1}/${end.waves})`);
  check(!live || await waitFor(page, 'window.__festin.audio.musicStatus().jingle === "victory"', 6000), 'le jingle de victoire retentit (la musique classique fait une pause)');
  check(await waitFor(page, '!document.querySelector("#modal").classList.contains("hidden")', 15000), 'l\'écran de résultat s\'affiche après l\'explosion');
  const txt = await page.locator('#modal').innerText();
  check(/Soucoupe/i.test(txt), 'le message de victoire éclair parle de la soucoupe détruite');
  await page.screenshot({ path: `test-results/${label.replace(/\W+/g, '-')}-victoire-soucoupe.png` });
  st = await audio('a.musicStatus()');
  check(st.errors === 0, `aucune erreur de lecture audio (${st.starts} morceaux démarrés)`);
  check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` : ${errors[0]}` : ''}`);
  await ctx.close();
  await browser.close();
}


async function atelierSuite(label, browserType, contextOptions, touch = false) {
  console.log(`\n== ${label} : atelier, défenses, objets ==`);
  const browser = await browserType.launch();
  const errors = [];
  const { ctx, page } = await newPage(browser, contextOptions, errors);
  await page.addInitScript((key) => {
    if (!localStorage.getItem(key)) {
      localStorage.setItem(key, JSON.stringify({
        ver: 2, coins: 3000, unlocked: 3, stars: {}, heroes: ['gaspard'], hero: 'gaspard', up: {}, items: {}, loadout: ['tarte'], muted: true, musicMuted: true, bonusBest: 0,
      }));
    }
  }, SAVE_KEY);
  await page.goto(`${BASE}/?vitesse=4`);
  const press = (sel) => (touch ? page.locator(sel).tap() : page.locator(sel).click());
  const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), SAVE_KEY);
  const overflow = async (when) => {
    const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: window.innerWidth }));
    check(m.sw <= m.cw, `pas de défilement horizontal (${when}) ${m.sw} / ${m.cw}`);
  };

  await press('[data-go=upgrades]');
  const tabs = await page.locator('.tab').evaluateAll((els) => els.map((e) => [e.dataset.tab, e.getBoundingClientRect().height, e.getBoundingClientRect().width]));
  check(tabs.length === 6 && tabs.map((t) => t[0]).join() === 'heros,amis,defenses,atelier,competences,objets', `6 catégories : ${tabs.map((t) => t[0]).join(', ')}`);
  check(Math.min(...tabs.flatMap((t) => [t[1], t[2]])) >= 44, 'les onglets sont assez grands pour le doigt (44 px)');
  await overflow('atelier');

  // héros : armes qui se remplacent
  await press('[data-tab=heros]');
  check((await page.locator('.info-card').innerText()).includes('Cuillère'), 'arme de départ : cuillère en bois');
  await press('[data-buy=weapon]');
  check((await saved()).up.weapon === 1 && (await page.locator('.info-card').innerText()).includes('Rouleau'), 'achat du rouleau à pâtisserie : il remplace la cuillère');
  await press('[data-buy=weapon]'); await press('[data-buy=weapon]');
  check((await saved()).up.weapon === 3 && (await page.locator('.info-card').innerText()).includes('Louche') && await page.locator('[data-buy=weapon]').count() === 0, 'jusqu\'à la louche dorée, puis plus d\'achat possible');

  // défenses : seulement après achat
  await press('[data-tab=defenses]');
  check((await page.locator('.info-card').innerText()).includes('aucun'), 'défenses : aucun bonhomme de neige tant que rien n\'est acheté');
  await overflow('défenses');
  await press('[data-buy=sent_slots]'); await press('[data-buy=sent_slots]');
  await press('[data-buy=gardien]');
  const s1 = await saved();
  check(s1.up.sent_slots === 2 && s1.up.gardien === 1, 'achat de 2 sentinelles et du gardien de glace');

  // compétences
  await press('[data-tab=competences]');
  check(await page.locator('.upg[data-upg=sp_chant].locked').count() === 1 && await page.locator('[data-buy=sp_chant]').count() === 0, 'une amélioration de compétence non possédée est verrouillée');
  check(await page.locator('.slot[data-slot]').count() === 1 && await page.locator('.slot.locked').count() === 2, '1 emplacement de compétence utilisable, 2 verrouillés');
  await press('[data-buy=slots]');
  await press('[data-buy=unlock_blizzard]');
  const s2 = await saved();
  check(s2.up.slots === 1 && s2.up.unlock_blizzard === 1 && s2.loadout.join() === 'tarte,blizzard', `nouvelle compétence équipée automatiquement (${s2.loadout.join(', ')})`);
  await press('.slot[data-slot="0"]');
  check((await saved()).loadout.join() === 'blizzard,tarte', 'toucher un emplacement échange les compétences');
  await overflow('compétences');

  // objets
  await press('[data-tab=objets]');
  await press('[data-buyitem=soin]'); await press('[data-buyitem=soin]'); await press('[data-buyitem=etoile]');
  const s3 = await saved();
  check(s3.items.soin === 2 && s3.items.etoile === 1 && s3.coins < s1.coins, `objets achetés : ${s3.items.soin} chocolats, ${s3.items.etoile} étoile`);

  // amis et atelier
  await press('[data-tab=amis]');
  await press('[data-buy=ally_lutin_hp]'); await press('[data-buy=ally_lutin_dmg]'); await press('[data-buy=ally_discount]');
  await press('[data-tab=atelier]');
  await press('[data-buy=biscuit]'); await press('[data-buy=panier]');
  const s4 = await saved();
  check(s4.up.ally_lutin_hp === 1 && s4.up.ally_lutin_dmg === 1 && s4.up.ally_discount === 1 && s4.up.biscuit === 1 && s4.up.panier === 1, 'amis, économies, four à biscuits et panier achetés');

  // combat : défenses, compétences équipées, objets
  await press('[data-go=back]');
  await press('[data-go=levels]');
  await press('[data-level="1"]');
  check(await waitFor(page, 'window.__festin.game && window.__festin.game.state === "playing"'), 'le niveau 1 se lance avec les achats');
  check(await game(page, 'g.defs.filter(d => d.kind === "sentinelle").length') === 2 && await game(page, 'g.defs.some(d => d.kind === "gardien")'), 'les bonhommes de neige achetés sont sur le terrain');
  check(await game(page, 'g.skills.join()') === 'blizzard,tarte' && await page.locator('.ctl.special').count() === 2, 'deux compétences équipées, dans l\'ordre choisi');
  check(await page.locator('.ctl.item').count() === 2, 'deux boutons d\'objets (chocolat, étoile)');
  check(await game(page, 'g.allyCost("lutin")') === 20, 'le lutin coûte 20 biscuits (-20 %)');
  const sizes = await page.locator('.ctl.item, .ctl.special').evaluateAll((els) => els.map((e) => Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height)));
  check(Math.min(...sizes) >= 44, `boutons de compétence et d'objet d'au moins 44 px (${Math.round(Math.min(...sizes))})`);
  const vp = page.viewportSize();
  const inside = await page.locator('.ctl.item, .ctl.special, .ctl.ally, .ctl.move').evaluateAll((els, v) => els.every((e) => { const r = e.getBoundingClientRect(); return r.left >= -1 && r.top >= -1 && r.right <= v.width + 1 && r.bottom <= v.height + 1; }), vp);
  check(inside, 'tous les boutons restent dans l\'écran');
  await page.evaluate(() => { const g = window.__festin.game; g.specCd.fill(0); g.hero.hp = 60; });
  await press('.ctl.special >> nth=0');
  check(await game(page, 'g.stormT > 0'), 'la première compétence équipée (Blizzard) se déclenche');
  await press('.ctl.item >> nth=0');
  check(await game(page, 'g.hero.hp > 60 && g.items.soin === 1') && (await saved()).items.soin === 1, 'le chocolat chaud soigne et le stock est mis à jour dans la sauvegarde');
  check(await waitFor(page, 'document.querySelector(".ctl.item").classList.contains("cooling")', 3000), 'la recharge de l\'objet est visible');
  await press('.ctl.item >> nth=1');
  check(await game(page, 'g.shieldT > 4'), 'l\'étoile protectrice rend les amis invincibles');
  if (!touch) {
    await page.keyboard.press('z');
    check(await game(page, 'g.effects.some(e => e.type === "pie")'), 'la touche Z lance la deuxième compétence');
  }
  await page.evaluate(() => { const g = window.__festin.game; g.enemies.length = 0; g.waveQueue.length = 0; g.gapT = -9999; g.hero.x = 700; });
  const e = await page.evaluate(() => { const g = window.__festin.game; const u = g.spawnEnemy('chou', 900); u.hp = u.max = 1e6; return u.uid; });
  await sleep(4000);
  check(await page.evaluate((uid) => { const g = window.__festin.game; const u = g.enemies.find((x) => x.uid === uid); return u && u.hp < u.max; }, e), 'les défenses attaquent vraiment les aliens à portée');
  check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` : ${errors[0]}` : ''}`);
  await ctx.close();
  await browser.close();
}

import { mkdirSync } from 'node:fs';
mkdirSync('test-results', { recursive: true });

const only = (process.env.ONLY || 'desktop,bonus,atelier,features,mobile').split(',');
const chr = wanted.includes('chromium');
const ff = wanted.includes('firefox');
if (only.includes('desktop')) {
  if (chr) await desktopSuite('Chromium', chromium);
  if (ff) await desktopSuite('Firefox', firefox);
}
if (only.includes('bonus') && chr) await bonusSuite(chromium);
if (only.includes('atelier')) {
  if (chr) await atelierSuite('Chromium ordinateur', chromium, { viewport: { width: 1280, height: 720 } });
  if (ff) await atelierSuite('Firefox ordinateur', firefox, { viewport: { width: 1280, height: 720 } });
  if (chr) {
    await atelierSuite('iPhone portrait', chromium, { ...devices['iPhone 13'] }, true);
    await atelierSuite('iPhone paysage', chromium, { ...devices['iPhone 13 landscape'] }, true);
  }
}
if (only.includes('features')) {
  if (chr) await featuresSuite('Chromium ordinateur', chromium, { viewport: { width: 1280, height: 720 } });
  if (ff) await featuresSuite('Firefox ordinateur', firefox, { viewport: { width: 1280, height: 720 } });
  if (chr) {
    await featuresSuite('iPhone portrait', chromium, { ...devices['iPhone 13'] }, true);
    await featuresSuite('iPhone paysage', chromium, { ...devices['iPhone 13 landscape'] }, true);
  }
}
if (only.includes('mobile') && chr) {
  await mobileSuite('iPhone portrait', 'iPhone 13', 'portrait');
  await mobileSuite('iPhone paysage', 'iPhone 13', 'landscape');
  await mobileSuite('iPhone SE portrait', 'iPhone SE', 'portrait');
}

console.log(failures ? `\n${failures} vérification(s) en échec` : '\nToutes les vérifications sont passées');
process.exit(failures ? 1 : 0);
