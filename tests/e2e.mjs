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
  page.on('pageerror', (e) => errors.push(e.message));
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
    for (let i = 0; i < 3; i++) await specBtns.nth(i).dispatchEvent('pointerdown');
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

  // attaques spéciales
  await waitFor(page, 'window.__festin.game.specCd[0] <= 0', 20000);
  await page.keyboard.press('a');
  check(await game(page, 'g.specCd[0] > 5'), 'la Tarte de Noël part et se recharge');
  check(await page.locator('.ctl.special').nth(0).evaluate((el) => el.classList.contains('cooling')), 'la recharge de la Tarte est visible sur le bouton');
  await waitFor(page, 'window.__festin.game.specCd[1] <= 0', 20000);
  await page.locator('.ctl.special').nth(1).click();
  check(await game(page, 'g.stormT > 0'), 'le Blizzard du Pôle Nord se déclenche');
  await waitFor(page, 'window.__festin.game.specCd[2] <= 0', 30000);
  await page.keyboard.press('e');
  check(await game(page, 'g.effects.some(e => e.type === "gift")'), 'la Pluie de cadeaux tombe');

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
    check(await waitFor(page, 'window.__festin.audio.musicStatus().playing === "menu" && window.__festin.audio.musicStatus().notes > 0', 6000), 'la musique du menu démarre et joue des notes');
  }
  await press('[data-go=menu]');

  // --- moteur musical : chaque morceau est rendu hors ligne sans exception
  const names = await audio('a.trackNames()');
  check(names.tracks.length === 4 && names.jingles.length === 2, `4 musiques et 2 jingles disponibles (${names.tracks.join(', ')} / ${names.jingles.join(', ')})`);
  for (const n of [...names.tracks, ...names.jingles]) {
    const r = await page.evaluate((nm) => window.__festin.audio.renderOffline(nm, 6), n);
    check(r.peak > 0.02 && r.peak < 3 && r.nonFinite === 0 && r.events > 8, `rendu hors ligne « ${n} » : pic ${r.peak.toFixed(2)}, ${r.events} sons, ${r.bpm} pulsations/min`);
  }

  // --- boutons musique / effets dans le menu
  const isPlaying = (n) => (live ? waitFor(page, `window.__festin.audio.musicStatus().playing === ${JSON.stringify(n)}`, 4000) : Promise.resolve(true));
  await press('[data-act=music]');
  check((await page.locator('[data-act=music]').innerText()).includes('coupée') && await audio('a.musicStatus().playing') === null && await audio('a.isMusicMuted()'), 'menu : « Musique : coupée » arrête la musique');
  await press('[data-act=music]');
  check(await isPlaying('menu') && !(await audio('a.isMusicMuted()')), 'menu : « Musique : activée » la relance');
  await press('[data-act=mute]');
  check((await page.locator('[data-act=mute]').innerText()).includes('coupés') && await isPlaying('menu'), 'menu : couper les effets garde la musique');
  await press('[data-act=mute]');

  // --- combat : champ de bataille agrandi + musique de combat
  await press('[data-go=levels]');
  await press('[data-level="1"]');
  check(await waitFor(page, 'window.__festin.game && window.__festin.game.state === "playing"'), 'le niveau 1 se lance');
  check(await game(page, 'g.worldW') >= 1380, `le terrain fait ${await game(page, 'g.worldW')} px de large (960 avant)`);
  check(await isPlaying('battle'), 'la musique de combat se lance');

  const btn = page.locator('#btn-music');
  await press('#btn-music');
  await waitFor(page, 'window.__festin.audio.musicStatus().playing === null', 2000);
  let st = await audio('a.musicStatus()');
  check(st.muted && st.playing === null && (await btn.getAttribute('aria-pressed')) === 'false', 'le bouton de musique du HUD coupe la musique');
  await press('#btn-music');
  check(await isPlaying('battle'), 'le bouton de musique du HUD la remet en route');
  await press('#btn-mute');
  check(await audio('a.isMuted()') === true && await isPlaying('battle'), 'couper les effets laisse la musique jouer');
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
  check(!live || await waitFor(page, 'window.__festin.audio.musicStatus().jingle === "victory"', 6000), 'le jingle de victoire retentit');
  check(await waitFor(page, '!document.querySelector("#modal").classList.contains("hidden")', 15000), 'l\'écran de résultat s\'affiche après l\'explosion');
  const txt = await page.locator('#modal').innerText();
  check(/Soucoupe/i.test(txt), 'le message de victoire éclair parle de la soucoupe détruite');
  await page.screenshot({ path: `test-results/${label.replace(/\W+/g, '-')}-victoire-soucoupe.png` });
  st = await audio('a.musicStatus()');
  check(st.errors === 0, `aucune exception du moteur audio (${st.notes} notes jouées, ${st.starts} lectures)`);
  check(errors.length === 0, `aucune erreur JavaScript${errors.length ? ` : ${errors[0]}` : ''}`);
  await ctx.close();
  await browser.close();
}

import { mkdirSync } from 'node:fs';
mkdirSync('test-results', { recursive: true });

if (wanted.includes('chromium')) await desktopSuite('Chromium', chromium);
if (wanted.includes('firefox')) await desktopSuite('Firefox', firefox);
if (wanted.includes('chromium')) await bonusSuite(chromium);
if (wanted.includes('chromium')) await featuresSuite('Chromium ordinateur', chromium, { viewport: { width: 1280, height: 720 } });
if (wanted.includes('firefox')) await featuresSuite('Firefox ordinateur', firefox, { viewport: { width: 1280, height: 720 } });
if (wanted.includes('chromium')) {
  await featuresSuite('iPhone portrait', chromium, { ...devices['iPhone 13'] }, true);
  await featuresSuite('iPhone paysage', chromium, { ...devices['iPhone 13 landscape'] }, true);
}
if (wanted.includes('chromium')) {
  await mobileSuite('iPhone portrait', 'iPhone 13', 'portrait');
  await mobileSuite('iPhone paysage', 'iPhone 13', 'landscape');
  await mobileSuite('iPhone SE portrait', 'iPhone SE', 'portrait');
}

console.log(failures ? `\n${failures} vérification(s) en échec` : '\nToutes les vérifications sont passées');
process.exit(failures ? 1 : 0);
