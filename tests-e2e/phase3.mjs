// Phase 3 browser check: This Month doughnut and category list, Transactions filters/search,
// day groups and totals, filters kept after editing. Spec sample: 7-9 December 2026.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const BASE = process.env.BASE || 'http://127.0.0.1:4173/my-expenses/';
const out = process.argv[2] || '/tmp/shots';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ctx = await browser.newContext({ ...devices['iPhone 15 Pro Max'], serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('dialog', (d) => d.accept());
const check = (n, c) => console.log(c ? 'PASS' : 'FAIL', n);
const total = () => page.innerText('.total-strip .amount');

// Press and hold a row (~0.8 s) like a finger would.
const hold = async (sel) => {
  // Wait for any screen slide to finish (touches during the 0.2 s slide don't reach the page).
  await page.waitForFunction(() => !document.documentElement.dataset.nav);
  await page.locator(sel).first().evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(100);
  const box = await page.locator(sel).first().boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(800);
  await page.mouse.up();
};

await page.goto(BASE);
await page.waitForSelector('text=Total spent this month');
await page.evaluate(async () => {
  const db = await new Promise((res) => { const r = indexedDB.open('my-expenses'); r.onsuccess = () => res(r.result); });
  const cats = await new Promise((res) => { const q = db.transaction('categories').objectStore('categories').getAll(); q.onsuccess = () => res(q.result); });
  const id = (n) => cats.find((c) => c.name === n).id;
  const tx = db.transaction(['paymentMethods', 'transactions'], 'readwrite');
  tx.objectStore('paymentMethods').add({ id: 'lady', name: "Lady's Card", sortOrder: 5, archived: false, createdAt: 1, updatedAt: 1 });
  tx.objectStore('paymentMethods').add({ id: 'pv', name: 'PV Card', sortOrder: 6, archived: false, createdAt: 1, updatedAt: 1 });
  const rows = [
    ['2026-12-09', 'Food', 850, 'lady', 'Lunch', '12:30'],
    ['2026-12-09', 'Food', 550, 'pv', 'Kopi', '09:10'],
    ['2026-12-09', 'Transport', 220, 'pv', 'MRT', '08:40'],
    ['2026-12-08', 'Shopping', 3990, 'lady', 'Shoes', ''],
    ['2026-12-08', 'Food', 1250, 'lady', 'Dinner', '19:00'],
    ['2026-12-07', 'Entertainment', 1500, 'pv', 'Movie', '20:00'],
    ['2026-12-07', 'Food', 1850, 'lady', 'Brunch', '11:00'],
    ['2026-12-07', 'Food', 480, 'pv', 'Snack', '15:00'],
    ['2026-11-20', 'Food', 9999, 'pv', 'November meal', '12:00'],
  ];
  rows.forEach(([d, c, a, p, r, t], i) => tx.objectStore('transactions').add({ id: 's' + i, amountCents: a, categoryId: id(c), paymentMethodId: p, transactionDate: d, ...(t ? { transactionTime: t } : {}), loggedAt: Date.now() - (20 - i) * 60000, updatedAt: Date.now(), remarks: r, source: 'manual' }));
  await new Promise((r) => (tx.oncomplete = r));
});
await page.reload();
await page.waitForSelector('.tx-row');

// Screen changes use a View Transition (slide) when supported.
await page.evaluate(() => {
  window.__vt = [];
  const orig = document.startViewTransition?.bind(document);
  if (orig) document.startViewTransition = (cb) => { window.__vt.push(document.documentElement.dataset.nav); return orig(cb); };
});
// Home → Expenses
await page.click('nav >> text=Expenses');
await page.waitForSelector('.doughnut');
const exp = await page.innerText('main');
check('doughnut total 106.90', exp.includes('S$106.90'));
const catRows = await page.$$eval('.cat-row', (els) => els.map((e) => e.innerText.replace(/\n/g, ' | ')));
console.log(catRows);
check('Food first with 46.6% (49.80)', catRows[0]?.includes('Food') && catRows[0]?.includes('46.6% of total') && catRows[0]?.includes('S$49.80'));
await page.screenshot({ path: `${out}/p3-expenses.png` });

// Category list for Food
await page.click('.cat-row:has-text("Food")');
await page.waitForSelector('.summary-card');
const vt = await page.evaluate(() => window.__vt);
console.log('transitions', vt);
check('tab switch fades, opening a category slides forward', vt[0] === 'fade' && vt[1] === 'forward');
const food = await page.innerText('main');
check('Food month total 49.80', food.includes('S$49.80'));
check('Food list has 5 rows', (await page.$$('.tx-row')).length === 5);
const heads = await page.$$eval('.day-head', (els) => els.map((e) => e.innerText.replace(/\n/g, ' ')));
console.log('food days', heads);
check('Food day groups newest first', heads[0]?.includes('9 December') && heads[2]?.includes('7 December'));
await page.screenshot({ path: `${out}/p3-food.png` });

// Back, then View All Transactions
await page.click('button[aria-label="Back"]');
await page.waitForSelector('.doughnut');
await page.click('text=View All Transactions');
await page.waitForSelector('.total-strip');
check('all total 106.90', (await total()) === 'S$106.90');
const dayHeads = await page.$$eval('.day-head', (els) => els.map((e) => e.innerText.replace(/\n/g, ' ')));
console.log(dayHeads);
check('day subtotals 16.20 / 52.40 / 38.30', dayHeads[0]?.includes('S$16.20') && dayHeads[1]?.includes('S$52.40') && dayHeads[2]?.includes('S$38.30'));
const first = await page.$$eval('.tx-row', (els) => els.slice(0, 3).map((e) => e.innerText.replace(/\n/g, ' ')));
console.log('first rows', first);
check('9 Dec sorted by time (Lunch first)', first[0]?.includes('Lunch'));

// Category filter Food
await page.click('.chip:has-text("Category")');
await page.click('.sheet .check-row:has-text("Food")');
await page.click('.sheet >> text=Apply');
await page.waitForTimeout(200);
check('Food filter 49.80', (await total()) === 'S$49.80');
// Payment filter Lady's
await page.click('.chip:has-text("Payment")');
await page.click(".sheet .check-row:has-text(\"Lady's Card\")");
await page.click('.sheet >> text=Apply');
await page.waitForTimeout(200);
check("Food + Lady's = 39.50", (await total()) === 'S$39.50');
check('3 rows', (await page.$$('.tx-row')).length === 3);
check('address keeps filters', page.url().includes('cat=') && page.url().includes('pm=lady'));
await page.screenshot({ path: `${out}/p3-filtered.png` });

// Multi-select OR: add Transport → 39.50 still (Transport was PV)
await page.click('.chip:has-text("Food")');
await page.click('.sheet .check-row:has-text("Transport")');
await page.click('.sheet >> text=Apply');
await page.waitForTimeout(200);
check('Food|Transport with Lady = 39.50', (await total()) === 'S$39.50');
// Add PV to payment → Food|Transport any of the two cards = 49.80 + 2.20
await page.click('.chip:has-text("Lady")');
await page.click('.sheet .check-row:has-text("PV Card")');
await page.click('.sheet >> text=Apply');
await page.waitForTimeout(200);
check('Food|Transport, Lady|PV = 52.00', (await total()) === 'S$52.00');

// Date: specific 8 Dec
await page.click('.chip:has-text("Date")');
await page.click('.sheet .check-row:has-text("Specific date")');
await page.fill('.sheet input[type="date"]', '2026-12-08');
await page.click('.sheet >> text=Apply');
await page.waitForTimeout(200);
check('… on 8 Dec = 12.50', (await total()) === 'S$12.50');

// A quick tap only shows the hint; holding opens Edit.
await page.click('.tx-row');
check('tap shows hold hint', !!(await page.waitForSelector('text=Press and hold to edit', { timeout: 2000 }).catch(() => null)));
check('tap does not open edit', !(await page.$('text=Save Changes')));
// Scrolling-like movement cancels the hold.
{
  const box = await page.locator('.tx-row').first().boundingBox();
  await page.mouse.move(box.x + 50, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + 50, box.y + 60, { steps: 4 });
  await page.waitForTimeout(800);
  await page.mouse.up();
  check('moving finger cancels hold', !(await page.$('text=Save Changes')));
}
// Edit that row, change amount, come back: filters kept
await hold('.tx-row');
await page.waitForSelector('text=Save Changes');
check('haptic switch present (iPhone path) or vibrate used', await page.evaluate(() => typeof navigator.vibrate === 'function' || !!document.querySelector('#haptic-tick input[switch]')));
check('release click did not hit Edit page (still unchanged)', (await page.inputValue('.amount-input')) === '12.50');
await page.fill('.amount-input', '13');
await page.click('text=Save Changes');
await page.waitForSelector('.total-strip');
await page.waitForTimeout(200);
check('back on filtered list after edit', (await total()) === 'S$13.00' && page.url().includes('d=date'));

// Clear filters, then search
await page.click('text=Clear filters');
await page.waitForTimeout(300);
check('cleared → 107.40', (await total()) === 'S$107.40');
await page.fill('.search-input', 'mrt');
await page.waitForTimeout(400);
check('search remarks mrt = 2.20', (await total()) === 'S$2.20');
await page.fill('.search-input', '8.5');
await page.waitForTimeout(400);
check('search amount 8.5 = 8.50', (await total()) === 'S$8.50');
await page.fill('.search-input', 'zzz');
await page.waitForTimeout(400);
check('no-match message', (await page.innerText('main')).includes('No transactions match'));
await page.click('.empty >> text=Clear filters');
await page.waitForTimeout(300);
check('cleared again', (await total()) === 'S$107.40' && (await page.inputValue('.search-input')) === '');

// Month navigation to November
await page.click('button[aria-label="Previous month"]');
await page.waitForTimeout(300);
check('November total 99.99', (await total()) === 'S$99.99');
check('previous month slides back', (await page.evaluate(() => window.__vt.at(-1))) === 'month-back');
check('during month slides the header, arrows, search and filters stay still', await page.evaluate(() => {
  document.documentElement.dataset.nav = 'month-back';
  const n = (s) => getComputedStyle(document.querySelector(s)).viewTransitionName;
  const ok = n('.subpage-header') === 'vt-head' && n('.month-nav') === 'vt-month' && n('.search-box') === 'vt-search' && n('.chips') === 'vt-chips' && n('.total-strip') === 'none';
  delete document.documentElement.dataset.nav;
  return ok;
}));
check('next enabled in Nov', !(await page.isDisabled('button[aria-label="Next month"]')));
await page.click('button[aria-label="Next month"]');
await page.waitForTimeout(300);
check('next disabled in current month', await page.isDisabled('button[aria-label="Next month"]'));

// Home top category row opens list
await page.click('nav >> text=Home');
await page.waitForSelector('.cat-bar-row');
await page.click('.cat-bar-row >> nth=0');
await page.waitForSelector('.summary-card');
check('Home bar opens category list', (await page.innerText('main')).includes('Food'));

// Expenses empty month
await page.click('nav >> text=Expenses');
await page.waitForSelector('.doughnut');
await page.click('button[aria-label="Previous month"]');
await page.click('button[aria-label="Previous month"]');
await page.waitForTimeout(300);
check('October empty total 0', (await page.innerText('main')).includes('S$0.00'));
await page.screenshot({ path: `${out}/p3-empty-month.png` });

check('no console errors', errors.length === 0);
if (errors.length) console.log(errors);
await browser.close();
