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

import { mkdirSync } from 'node:fs';
mkdirSync('test-results', { recursive: true });

if (wanted.includes('chromium')) await desktopSuite('Chromium', chromium);
if (wanted.includes('firefox')) await desktopSuite('Firefox', firefox);
if (wanted.includes('chromium')) await bonusSuite(chromium);
if (wanted.includes('chromium')) {
  await mobileSuite('iPhone portrait', 'iPhone 13', 'portrait');
  await mobileSuite('iPhone paysage', 'iPhone 13', 'landscape');
  await mobileSuite('iPhone SE portrait', 'iPhone SE', 'portrait');
}

console.log(failures ? `\n${failures} vérification(s) en échec` : '\nToutes les vérifications sont passées');
process.exit(failures ? 1 : 0);
