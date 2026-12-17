// Scripted headless playtest: node tools/playtest.cjs [baseUrl] [outDir]
// Drives the real game (keyboard + window.__game hooks) and saves screenshots of each loop step.
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const base = process.argv[2] || 'http://localhost:5173/';
  const out = process.argv[3] || 'shots';
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const logs = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.addInitScript(() => { try { localStorage.clear(); } catch {} });
  await page.goto(base + '?autostart', { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
  const shot = async (name) => { await page.screenshot({ path: path.join(out, name + '.png') }); console.log('shot', name); };
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const hold = async (key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); };
  await page.waitForTimeout(2500);
  await shot('01-dock');
  await hold('KeyW', 2500);
  await shot('02-sailing');
  // teleport next to the first Shallows nest, facing it
  const info = await ev(() => {
    const g = window.__game, n = g.wild.nests.find((q) => q.spot.biome === 0 && q.count > 0);
    const b = g.player.boat, dx = Math.sign(-n.spot.x) || 1;
    b.place(n.spot.x + dx * (n.spot.r + 4), n.spot.z + 6, Math.PI);
    g.cam.snap(b);
    return { nest: n.spot, prompt: !!g.prompt };
  });
  console.log('nest', JSON.stringify(info));
  await page.waitForTimeout(1200);
  await shot('03-at-nest');
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(1800);
  await shot('04-stolen-protector-wakes');
  const st = await ev(() => ({ cargo: window.__game.player.cargo.length, chased: window.__game.chased }));
  console.log('after steal', JSON.stringify(st));
  await hold('KeyS', 600);
  await page.keyboard.down('KeyW'); await page.keyboard.down('KeyA');
  await page.waitForTimeout(1500);
  await page.keyboard.up('KeyA');
  await page.waitForTimeout(2500);
  await page.keyboard.up('KeyW');
  await shot('05-chase');
  // jump home: drop off the egg
  await ev(() => { const g = window.__game, c = g.playerBase.center(); g.player.boat.place(c.x, c.z, Math.PI / 2 * g.playerBase.spot.side); g.cam.snap(g.player.boat); });
  await page.waitForTimeout(2500);
  await shot('06-home-pens');
  console.log('pens', await ev(() => window.__game.playerBase.count()));
  // mill training
  await ev(() => { const g = window.__game, w = g.playerBase.world(9, 26); g.player.boat.place(w.x, w.z, Math.PI); g.cam.snap(g.player.boat); });
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(3000);
  await page.keyboard.press('Space');
  await page.waitForTimeout(1500);
  await shot('07-mill-training');
  await page.keyboard.up('KeyW');
  console.log('power', await ev(() => window.__game.save.power));
  // shop
  await ev(() => { window.__game.save.money += 5000; window.__game.ui.open('shop', 'boats'); });
  await page.waitForTimeout(800);
  await shot('08-shop');
  await ev(() => window.__game.ui.open('index'));
  await page.waitForTimeout(500);
  await shot('09-index');
  await ev(() => window.__game.ui.close());
  // area tour (no gates: areas are open and visible)
  for (const [i, nm] of [[4, '10-frost'], [6, '11-ember'], [8, '12-abyss']]) {
    await ev((b) => { const g = window.__game; const z = -20 - b * 200 + 60; g.player.boat.place(0, z, 0); g.cam.snap(g.player.boat); }, i);
    await page.waitForTimeout(1800);
    await shot(nm);
  }
  console.log(logs.slice(-20).join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
