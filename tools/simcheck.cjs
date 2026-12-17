// Balance check: steal an egg in area N with Speed S, flee home, report caught/escaped.
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 320, height: 200 } });
  await page.addInitScript(() => { try { localStorage.clear(); } catch {} });
  await page.goto((process.argv[2] || 'http://localhost:5173/') + '?autostart');
  await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
  const res = await page.evaluate(() => {
    const g = window.__game, out = [];
    g.input.axes = () => ({ throttle: 1, steer: 0 });
    const BIO = [0, 1, 2, 3, 5, 7, 9];
    for (const area of BIO) {
      for (const mode of ['slow', 'ok']) {
        const req = [0, 100, 1.5e3, 2e4, 2.5e5, 3e6, 4e7, 5e8, 7e9, 1e11][area];
        g.save.power = mode === 'slow' ? req * 0.15 : req * 1.15;
        g.player.cargo.length = 0; g.player.meshes.clear();
        const n = g.wild.nests.find((q) => q.spot.biome === area && q.count > 0 && q.protector.mode === 'sleep');
        if (!n) { out.push({ area, mode, err: 'no nest' }); continue; }
        const b = g.player.boat;
        b.place(n.spot.x * 0.5, n.spot.z + n.spot.r + 5, Math.PI);
        g.snatch(g.player, n);
        let caught = false, t = 0;
        const has = () => g.player.cargo.some((i) => g.wild.eggHome.get(i.uid) === n);
        const L = g.land;
        g.input.axes = () => {
          const fx = -Math.sin(b.heading), fz = -Math.cos(b.heading), look = 14;
          let hd = Math.atan2(-(0 - b.x) * 0.3, -40);
          if (L.sample(b.x + fx * look, b.z + fz * look) < b.def.radius + 2) {
            const l = L.sample(b.x + (fx * 0.7 - fz * 0.7) * look, b.z + (fz * 0.7 + fx * 0.7) * look), r = L.sample(b.x + (fx * 0.7 + fz * 0.7) * look, b.z + (fz * 0.7 - fx * 0.7) * look);
            hd = b.heading + (l > r ? 1.2 : -1.2);
          }
          let d = hd - b.heading; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
          return { throttle: 1, steer: Math.max(-1, Math.min(1, -d * 2.2)) };
        };
        for (; t < 40; t += 1 / 30) { g.step(1 / 30); if (!has()) { caught = true; break; } if (g.player.safe) break; }
        const pr = n.protector; out.push({ gap: Math.round(Math.hypot(pr.x - b.x, pr.z - b.z)), area, mode, stat: Math.round(g.statNow()), boat: +b.maxSpeed.toFixed(1), prot: +n.protector.top.toFixed(1), caught, t: +t.toFixed(1), safe: g.player.safe });
        n.protector.mode = 'return';
        for (let k = 0; k < 600 && n.protector.mode !== 'sleep'; k++) g.step(1 / 30);
      }
    }
    return out;
  });
  for (const r of res) console.log(JSON.stringify(r));
  await browser.close();
})();
