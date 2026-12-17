// Log scene: same strip height as Home, title above the strip (her picture), each toy shows the right
// hamster, idle toys stay empty, tap = hop + heart, the form still works below.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const BASE = process.env.BASE || 'http://127.0.0.1:4173/my-expenses/';
const out = process.argv[2] || '/tmp/shots';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ctx = await browser.newContext({ viewport: { width: 430, height: 839 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('requestfailed', (r) => errors.push('failed ' + r.url()));
const check = (n, c) => console.log(c ? 'PASS' : 'FAIL', n);
const ready = () => page.waitForFunction(() => [...document.querySelectorAll('.scene img')].every((i) => i.complete && i.naturalWidth > 0));
await page.goto(BASE);
await page.waitForSelector('[data-testid="scene"]');
const homeBox = await page.locator('[data-testid="scene"]').boundingBox();
await page.click('nav >> text=Log');
await page.waitForSelector('.scene-log'); await ready();
const box = await page.locator('.scene-log').boundingBox();
check(`same strip height as Home (${box.height.toFixed(1)} vs ${homeBox.height.toFixed(1)})`, Math.abs(box.height - homeBox.height) < 0.5 && Math.abs(box.width - 430) < 1);
check('title is on the strip', (await page.$eval('.scene-log .scene-title', (e) => e.textContent)) === 'Log Expense');
check(`strip starts where Home's does (${box.y.toFixed(1)} vs ${homeBox.y.toFixed(1)})`, Math.abs(box.y - homeBox.y) < 0.5);
const states = [
  ['millie-bowl_penny-plants', { millie: 'log-bowl', penny: 'log-plants' }],
  ['millie-plants_penny-bowl', { millie: 'log-plants', penny: 'log-bowl' }],
  ['millie-cork_penny-home', { millie: 'log-cork', penny: 'home-wheel' }],
  ['penny-cork_millie-exp', { millie: 'exp-jar', penny: 'log-cork' }],
  ['both-elsewhere', { millie: 'home-coin', penny: 'exp-bath' }],
];
for (const [name, p] of states) {
  if (false) {}
  await page.evaluate((p) => window.__scene.set(p), p);
  await page.waitForTimeout(200); await ready();
  const shown = await page.$$eval('.scene-log [data-hamster]', (els) => els.map((e) => e.getAttribute('data-toy')).sort());
  const want = Object.entries(p).filter(([, t]) => t.startsWith('log-')).map(([h, t]) => `${h}-${t.slice(4)}`).sort();
  check(`${name}: shows ${JSON.stringify(want)}`, JSON.stringify(shown) === JSON.stringify(want));
  if (p.penny === 'log-bowl') {
    // her mealworm and paws are part of her picture (v0.12.2: cut from her own picture, body runs on behind the bowl so a hop shows no cut edge): most of her must stand clear above the bowl
    const hb = await page.locator('[data-toy="penny-bowl"]').boundingBox();
    const fb = await page.locator('.scene-front[src*="bowl-front"]').boundingBox();
    check('Penny (with her mealworm) stands clear above the bowl', !!hb && !!fb && fb.y - hb.y > hb.height * 0.65);
  }
  await page.screenshot({ path: `${out}/log-${name}.png`, clip: { x: box.x, y: box.y, width: box.width, height: box.height } });
}
await page.evaluate(() => window.__scene.set({ millie: 'log-bowl', penny: 'log-plants' }));
await page.waitForTimeout(150);
await page.click('[data-hamster="penny"]'); await page.waitForTimeout(120);
check('tap: heart', !!(await page.$('.scene-heart')));
await page.click('[data-hamster="millie"]'); await page.waitForTimeout(120);
check('bowl hamster can be tapped', (await page.$$('.scene-heart')).length >= 2);
check('tap: bowl hamster hops (the bouquet picture stays still)', await page.$eval('[data-hamster="millie"]', (b) => /hop-/.test(b.parentElement.className)));
await page.waitForTimeout(1200);
await page.screenshot({ path: `${out}/log-full.png` });
check('form below the strip', await page.$eval('.mode-select', (s) => s.getBoundingClientRect().top >= document.querySelector('.scene-log').getBoundingClientRect().bottom - 1));
// hamsters show up on Expenses for some app opens
let onLog = 0;
for (let i = 0; i < 10; i++) { await page.reload(); await page.waitForSelector('.scene-log'); onLog += (await page.$$('.scene-log [data-hamster]')).length; }
check(`hamsters visit Log across opens (${onLog} visits in 10 opens)`, onLog > 0);
for (const w of [320, 375]) {
  await page.setViewportSize({ width: w, height: 700 }); await page.waitForTimeout(150);
  check(`no sideways overflow at ${w}`, await page.evaluate(() => document.scrollingElement.scrollWidth <= window.innerWidth));
}
check('no errors', errors.length === 0); if (errors.length) console.log(errors);
await browser.close();
