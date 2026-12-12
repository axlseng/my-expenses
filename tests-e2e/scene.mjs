// Home scene: renders, both hamsters on different toys, wheel spins, tap = hop + heart, reshuffle on reopen.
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
await page.goto(BASE);
await page.waitForSelector('[data-testid="scene"]');
await page.waitForFunction(() => [...document.querySelectorAll('.scene img')].every((i) => i.complete && i.naturalWidth > 0));
const toys = () => page.$$eval('[data-hamster]', (els) => els.map((e) => e.getAttribute('data-toy')));
const placement = () => page.evaluate(() => JSON.stringify(window.__scene.get()));
await page.evaluate(() => window.__scene.set({ millie: 'home-wheel', penny: 'home-coin' }));
await page.waitForTimeout(150);
let t = await toys();
check('both hamsters shown', t.length === 2);
check('on different toys', new Set(t.map((s) => s.split('-')[1])).size === 2);
const box = await page.locator('[data-testid="scene"]').boundingBox();
check(`strip is full width (${box.width}) and ~156 tall (${box.height.toFixed(1)})`, Math.abs(box.width - 430) < 1 && Math.abs(box.height - 155.7) < 1.5);
const states = [
  ['idle-none', null],
  ['millie-wheel_penny-coin', { millie: 'home-wheel', penny: 'home-coin' }],
  ['penny-wheel_millie-hideout', { penny: 'home-wheel', millie: 'home-hideout' }],
  ['millie-coin_penny-hideout', { millie: 'home-coin', penny: 'home-hideout' }],
];
for (const [name, p] of states.slice(1)) {
  await page.evaluate((p) => window.__scene.set(p), p);
  await page.waitForTimeout(250);
  await page.waitForFunction(() => [...document.querySelectorAll('.scene img')].every((i) => i.complete && i.naturalWidth > 0));
  await page.screenshot({ path: `${out}/scene-${name}.png`, clip: { x: 0, y: 0, width: 430, height: 200 } });
}
// wheel spins only while someone runs
await page.evaluate(() => window.__scene.set({ millie: 'home-wheel', penny: 'home-coin' }));
await page.waitForTimeout(100);
const a1 = await page.$eval('.scene-disk img', (i) => getComputedStyle(i).transform);
await page.waitForTimeout(300);
const a2 = await page.$eval('.scene-disk img', (i) => getComputedStyle(i).transform);
check('wheel spins', a1 !== a2);
check('coin is not on the shelf while held', !(await page.$('[data-testid="coin-idle"]')));
await page.evaluate(() => window.__scene.set({ millie: 'home-hideout', penny: 'home-coin' }));
await page.waitForTimeout(100);
check('no wheel animation when empty', !(await page.$('.scene-disk')));
check('idle coin hidden only when held', !(await page.$('[data-testid="coin-idle"]')));
await page.evaluate(() => window.__scene.set({ millie: 'home-hideout', penny: 'home-wheel' }));
await page.waitForTimeout(100);
check('idle coin back on shelf', !!(await page.$('[data-testid="coin-idle"]')));
// tap = hop + heart
await page.click('[data-hamster="penny"]');
await page.waitForTimeout(120);
check('heart appears on tap', !!(await page.$('.scene-heart')));
check('hop starts', await page.$eval('[data-hamster="penny"]', (b) => /hop-/.test(b.parentElement.className)));
await page.screenshot({ path: `${out}/scene-tap.png`, clip: { x: 0, y: 0, width: 430, height: 200 } });
await page.click('[data-hamster="millie"]');
await page.waitForTimeout(120);
check('peeking hamster can be tapped', (await page.$$('.scene-heart')).length >= 1);
// switching tabs never moves them
const before = await placement();
await page.click('nav >> text=Expenses'); await page.waitForTimeout(400);
await page.click('nav >> text=Home'); await page.waitForSelector('[data-testid="scene"]');
check('switching tabs keeps them in place', (await placement()) === before);
// reopening the app reshuffles (simulate several reloads: at least one change)
const seen = new Set();
for (let i = 0; i < 6; i++) { await page.reload(); await page.waitForSelector('[data-testid="scene"]'); seen.add(await placement()); }
check(`opening the app reshuffles (${seen.size} different layouts in 6 opens)`, seen.size > 1);
// full page screenshot (Home with the scene)
await page.evaluate(() => window.__scene.set({ penny: 'home-wheel', millie: 'home-coin' }));
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/scene-home-full.png` });
for (const w of [320, 375]) {
  await page.setViewportSize({ width: w, height: 700 }); await page.waitForTimeout(150);
  check(`no sideways overflow at ${w}`, await page.evaluate(() => document.scrollingElement.scrollWidth <= window.innerWidth));
}
check('no errors', errors.length === 0); if (errors.length) console.log(errors);
await browser.close();
