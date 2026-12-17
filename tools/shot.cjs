// Headless screenshot helper: node tools/shot.cjs <url> <out.png> [width] [height] [waitMs] [evalJs]
const { chromium } = require('playwright');
(async () => {
  const [url, out, w = '1280', h = '720', wait = '2500', js] = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 60000 }).catch(() => logs.push('[timeout] __ready'));
  if (js) await page.evaluate(js);
  await page.waitForTimeout(+wait);
  await page.screenshot({ path: out });
  console.log(logs.slice(-25).join('\n'));
  await browser.close();
})();
