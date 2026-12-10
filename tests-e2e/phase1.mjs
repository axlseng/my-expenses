import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const BASE = 'http://127.0.0.1:4173/my-expenses/';
const out = process.argv[2] || '/tmp/shots';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'allow' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(BASE);
await page.waitForSelector('text=Total spent this month');
await page.screenshot({ path: `${out}/home.png` });
const homeText = await page.innerText('main');
console.log('HOME:', JSON.stringify(homeText));
// Settings
await page.click('nav >> text=Settings');
await page.waitForSelector('text=Manage Categories');
await page.screenshot({ path: `${out}/settings.png` });
const items = await page.$$eval('.group-item .t', (els) => els.map((e) => e.textContent));
console.log('SETTINGS ITEMS:', items);
await page.click('text=Data & Backup');
await page.waitForSelector('text=Local Storage');
console.log('DATA:', JSON.stringify(await page.innerText('main')));
await page.screenshot({ path: `${out}/data.png` });
// Expenses + month nav
await page.click('nav >> text=Expenses');
await page.waitForSelector('text=This Month');
const nextDisabled = await page.isDisabled('[aria-label="Next month"]');
await page.click('[aria-label="Previous month"]');
const label = await page.innerText('.month-nav .label');
console.log('EXPENSES next disabled at current month:', nextDisabled, '| after prev:', label);
await page.screenshot({ path: `${out}/expenses.png` });
// Reload on deep link works
await page.reload();
await page.waitForSelector('.month-nav');
console.log('Reload deep link OK:', await page.innerText('.month-nav .label'));
// Wait for SW to control page, then test offline cold launch
await page.evaluate(async () => { await navigator.serviceWorker.ready; });
await page.reload();
const controlled = await page.evaluate(() => !!navigator.serviceWorker.controller);
console.log('SW controlling:', controlled);
const p2 = await ctx.newPage();
await ctx.setOffline(true);
await page.close();
await p2.goto(BASE + '#/settings');
await p2.waitForSelector('text=Manage Categories', { timeout: 10000 });
console.log('OFFLINE cold launch OK');
await p2.goto(BASE);
await p2.waitForSelector('text=Total spent this month');
const cats = await p2.evaluate(() => new Promise((res) => {
  const r = indexedDB.open('my-expenses');
  r.onsuccess = () => { const db = r.result; const t = db.transaction('categories').objectStore('categories').getAll(); t.onsuccess = () => res(t.result.map((c) => c.name)); };
}));
console.log('DB categories offline:', cats);
console.log('ERRORS:', errors);
await browser.close();
