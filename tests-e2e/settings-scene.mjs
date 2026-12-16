// Settings scene: same strip as Home, title on the strip, each hamster only in her own burrow,
// empty burrows when she is elsewhere, tap = zzz puff, menu still works below.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const BASE = process.env.BASE || 'http://127.0.0.1:4173/my-expenses/';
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
await page.click('nav >> text=Settings');
await page.waitForSelector('.scene-settings'); await ready();
const box = await page.locator('.scene-settings').boundingBox();
check(`same strip height as Home (${box.height.toFixed(1)} vs ${homeBox.height.toFixed(1)})`, Math.abs(box.height - homeBox.height) < 0.5);
check('strip starts where Home\'s does', Math.abs(box.y - homeBox.y) < 0.5);
check('title is on the strip', (await page.$eval('.scene-settings .scene-title', (e) => e.textContent.trim())) === 'Settings');
const states = [
  [{ millie: 'set-millie', penny: 'set-penny' }, ['millie-burrow', 'penny-burrow']],
  [{ millie: 'set-millie', penny: 'home-wheel' }, ['millie-burrow']],
  [{ millie: 'exp-jar', penny: 'set-penny' }, ['penny-burrow']],
  [{ millie: 'log-bowl', penny: 'home-coin' }, []],
];
for (const [p, want] of states) {
  await page.evaluate((p) => window.__scene.set(p), p); await page.waitForTimeout(150); await ready();
  const shown = await page.$$eval('.scene-settings [data-hamster]', (els) => els.map((e) => e.getAttribute('data-toy')).sort());
  check(`${JSON.stringify(p)} shows ${JSON.stringify(want)}`, JSON.stringify(shown) === JSON.stringify(want));
}
const mb = await page.evaluate(() => 0);
await page.evaluate(() => window.__scene.set({ millie: 'set-millie', penny: 'set-penny' })); await page.waitForTimeout(150);
const m = await page.locator('[data-hamster="millie"]').boundingBox(); const p_ = await page.locator('[data-hamster="penny"]').boundingBox();
check('Millie is bigger and in the left burrow', m.width > p_.width && m.x < p_.x);
await page.click('[data-hamster="penny"]'); await page.waitForTimeout(150);
check('tap: zzz puff', !!(await page.$('.scene-zzz-pop')));
check('menu below the strip', await page.$eval('.group', (g) => g.getBoundingClientRect().top >= document.querySelector('.scene-settings').getBoundingClientRect().bottom - 1));
await page.click('text=Manage Categories'); await page.waitForTimeout(400);
check('menu still opens', /categories/.test(page.url()));
let visits = 0;
await page.goto(BASE + '#/settings');
for (let i = 0; i < 12; i++) { await page.reload(); await page.waitForSelector('.scene-settings'); visits += (await page.$$('.scene-settings [data-hamster]')).length; }
check(`hamsters visit their burrows across opens (${visits} in 12)`, visits > 0);
for (const w of [320, 375]) {
  await page.setViewportSize({ width: w, height: 700 }); await page.waitForTimeout(150);
  check(`no sideways overflow at ${w}`, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
}
check('no errors', errors.length === 0); if (errors.length) console.log(errors);
await browser.close();
