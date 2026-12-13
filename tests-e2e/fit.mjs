// Checks Home, Log and Edit fit on one iPhone 15 Pro Max screen (standalone app: 430×932 minus
// 59px top and 34px bottom safe areas = 430×839 usable), and that dropdowns stay on screen.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const BASE = process.env.BASE || 'http://127.0.0.1:4173/my-expenses/';
const out = process.argv[2] || '/tmp/shots';
const H = Number(process.env.H || 839);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ctx = await browser.newContext({ viewport: { width: 430, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
const check = (n, c) => console.log(c ? 'PASS' : 'FAIL', n);
// Log has the scene strip above the form now, so it may scroll (her rule: strips beat the one-screen rule).
const fits = async (name) => {
  const m = await page.evaluate(() => ({ sh: document.documentElement.scrollHeight, ih: window.innerHeight }));
  // 12 Dec: the hamster scene strip comes first, so Home may scroll (Charlotte's choice).
  if (name.startsWith('Home')) return console.log(`INFO ${name} height ${m.sh} (screen ${m.ih}); scrolling allowed`);
  if (name.startsWith('Log')) console.log(`INFO ${name} height ${m.sh} (screen ${m.ih})`);
  else check(`${name} fits (${m.sh} <= ${m.ih})`, m.sh <= m.ih);
};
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
// Seed realistic data directly through the app's own UI flows is slow; write to IndexedDB instead.
await page.evaluate(async () => {
  const open = () => new Promise((res) => { const r = indexedDB.open('my-expenses'); r.onsuccess = () => res(r.result); });
  const db = await open();
  const tx = db.transaction(['categories', 'paymentMethods', 'transactions'], 'readwrite');
  const cats = ['Groceries', 'Bills', 'Health', 'Travel', 'Education', 'Others', 'Subscriptions', 'Insurance'];
  cats.forEach((n, i) => tx.objectStore('categories').add({ id: 'c' + i, name: n, emoji: '📦', colour: '#AAB0B8', sortOrder: 4 + i, archived: false, createdAt: 1, updatedAt: 1 }));
  const pms = ["UOB Lady's Card", 'UOB PV', 'Citi Rewards', 'PayNow', 'Debit Card', 'Bank Transfer', 'DBS Altitude', 'Amex KrisFlyer'];
  pms.forEach((n, i) => tx.objectStore('paymentMethods').add({ id: 'p' + i, name: n, sortOrder: 2 + i, archived: false, createdAt: 1, updatedAt: 1 }));
  const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
  for (let i = 0; i < 6; i++) tx.objectStore('transactions').add({ id: 't' + i, amountCents: 1234 * (i + 1), categoryId: 'c' + (i % 3), paymentMethodId: 'p' + i, transactionDate: today, transactionTime: `0${i}:15`, loggedAt: Date.now() - i * 1000, updatedAt: Date.now(), remarks: i % 2 ? 'Dinner with friends at a very long restaurant name' : '', source: 'manual' });
  await new Promise((r) => (tx.oncomplete = r));
});
await page.reload();
await page.waitForSelector('.tx-row');
await page.screenshot({ path: `${out}/fit-home.png` });
await fits('Home');
check('Home shows 5 recent rows', (await page.$$('.tx-row')).length === 5);

await page.click('nav >> text=Log');
await page.waitForSelector('text=Save Expense');
await page.screenshot({ path: `${out}/fit-log.png` });
await fits('Log (today)');
const y = await page.evaluate(() => new Date(Date.now() + 8 * 3600e3 - 3 * 86400e3).toISOString().slice(0, 10));
await page.fill('input[type="date"]', y);
await page.waitForSelector('input[type="time"]');
await page.screenshot({ path: `${out}/fit-log-backdated.png` });
await fits('Log (back-dated, with Time)');

const inView = async (sel) => page.evaluate((s) => {
  const el = document.querySelector(s); if (!el) return null;
  const r = el.getBoundingClientRect(); const nav = document.querySelector('.bottom-nav').getBoundingClientRect();
  return { top: r.top, bottom: r.bottom, navTop: nav.top, ok: r.top >= 0 && r.bottom <= nav.top, scrollable: el.scrollHeight > el.clientHeight };
}, sel);
await page.click('.field:has-text("Payment Method") button[aria-haspopup="listbox"]');
await page.waitForSelector('.dropdown-list');
await page.screenshot({ path: `${out}/fit-payment-open.png` });
const pl = await inView('.dropdown-list');
console.log('payment list', pl);
check('payment list fully on screen', pl.ok);
await fits('Log with payment list open');
await page.mouse.click(5, 5);
await page.click('.cat-tile:has-text("More")');
await page.waitForSelector('.more-pop');
await page.screenshot({ path: `${out}/fit-more-open.png` });
const mp = await inView('.more-pop');
console.log('more list', mp);
check('More list fully on screen', mp.ok);
await fits('Log with More list open');
await page.mouse.click(5, 5);

await page.click('nav >> text=Home');
await hold('.tx-row');
await page.waitForSelector('text=Edit Expense');
await page.screenshot({ path: `${out}/fit-edit.png` });
await fits('Edit Expense');
console.log('ERRORS', errors);
await browser.close();
