// Phase 7 browser checks with the real service worker (not blocked):
//   node tests-e2e/phase7.mjs a   → fresh install, log, go OFFLINE, cold reload, use the app, backup offline
//   (rebuild + redeploy locally)
//   node tests-e2e/phase7.mjs b   → same profile: update prompt appears, Reload, data kept
//   node tests-e2e/phase7.mjs c   → failed write keeps the draft; horizontal-overflow sweep at 375 and 430 widths
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const BASE = process.env.BASE || 'http://127.0.0.1:4173/my-expenses/';
const part = process.argv[2] || 'a';
const out = process.argv[3] || '/tmp/shots';
const PROFILE = '/tmp/p7-profile';
// Part a starts from an empty browser profile; b reuses it (it checks the data survives an update).
if ((process.argv[2] || 'a') === 'a') (await import('node:fs')).rmSync(PROFILE, { recursive: true, force: true });
let fails = 0;
const check = (n, c) => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', n); };
const errors = [];
const mk = async (opts = {}) => {
  const ctx = await chromium.launchPersistentContext(PROFILE, { executablePath: '/usr/bin/google-chrome', viewport: { width: 430, height: 839 }, isMobile: true, hasTouch: true, acceptDownloads: true, ...opts });
  const page = ctx.pages()[0] ?? (await ctx.newPage());
  page.on('pageerror', (e) => errors.push(String(e)));
  return { ctx, page };
};
const settle = (page) => page.waitForFunction(() => !document.documentElement.dataset.nav);
const txCount = (page) =>
  page.evaluate(async () => {
    const db = await new Promise((res) => { const r = indexedDB.open('my-expenses'); r.onsuccess = () => res(r.result); });
    const n = await new Promise((res) => { const q = db.transaction('transactions').objectStore('transactions').count(); q.onsuccess = () => res(q.result); });
    db.close();
    return n;
  });
async function logExpense(page, amount, remarks) {
  await page.click('nav >> text=Log');
  await settle(page);
  await page.fill('.amount-input', amount);
  await page.click('.cat-tile:has-text("Food")');
  await page.fill('input[placeholder="Optional"]', remarks);
  await page.click('button:has-text("Save Expense")');
  await page.waitForSelector('.toast >> text=Expense saved', { timeout: 4000 });
}

if (part === 'a') {
  const { ctx, page } = await mk();
  await page.goto(BASE);
  await page.waitForSelector('text=Total spent this month');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForSelector('text=Total spent this month');
  check('service worker controls the page', await page.evaluate(() => !!navigator.serviceWorker.controller));
  await logExpense(page, '8.50', 'Online lunch');
  await page.click('nav >> text=Home');
  await settle(page);
  await ctx.setOffline(true);
  await page.reload();
  check('OFFLINE cold reload opens the app', !!(await page.waitForSelector('text=Total spent this month', { timeout: 5000 }).catch(() => null)));
  check('offline: saved expense still there', await page.isVisible('text=Online lunch'));
  await logExpense(page, '3.20', 'Offline kopi');
  check('offline: logging works (2 expenses)', (await txCount(page)) === 2);
  await page.click('nav >> text=Expenses');
  await settle(page);
  check('offline: This Month chart', !!(await page.waitForSelector('.doughnut', { timeout: 3000 }).catch(() => null)));
  await page.click('.segmented >> text=All Months');
  check('offline: All Months', !!(await page.waitForSelector('.range', { timeout: 3000 }).catch(() => null)));
  await page.goto(BASE + '#/transactions');
  await page.fill('input[type="search"]', 'kopi').catch(() => {});
  await page.waitForTimeout(300);
  check('offline: search finds the offline expense', await page.isVisible('text=Offline kopi'));
  await page.goto(BASE + '#/settings/data');
  await page.waitForSelector('text=Local Storage');
  await page.click('button:has-text("Create Backup")');
  await page.waitForSelector('text=Backup ready');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('button:has-text("Save Backup")')]);
  check('offline: backup file created', /Expenses_Backup_/.test(dl.suggestedFilename()));
  const ver = await page.innerText('.app-version');
  console.log('version line:', ver);
  await ctx.setOffline(false);
  await ctx.close();
}

if (part === 'b') {
  const { ctx, page } = await mk();
  await page.goto(BASE);
  await page.waitForSelector('text=Total spent this month');
  check('existing data present before update (2)', (await txCount(page)) === 2);
  const banner = await page.waitForSelector('text=A new version of the app is ready', { timeout: 15000 }).catch(() => null);
  check('update prompt appears', !!banner);
  if (banner) {
    await Promise.all([page.waitForEvent('load', { timeout: 10000 }).catch(() => null), page.click('.banner button:has-text("Reload")')]);
    await page.waitForSelector('text=Total spent this month');
    await page.waitForTimeout(500);
  }
  check('data kept after update (2)', (await txCount(page)) === 2);
  check('same URL', page.url().startsWith(BASE));
  check('no update prompt after reload', !(await page.isVisible('text=A new version of the app is ready')));
  await page.goto(BASE + '#/settings/data');
  await page.waitForSelector('.app-version');
  console.log('version line:', await page.innerText('.app-version'));
  await ctx.close();
}

if (part === 'c') {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const ctx = await browser.newContext({ viewport: { width: 430, height: 839 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(BASE);
  await page.waitForSelector('text=Total spent this month');
  // Failed write: make IndexedDB writes to transactions fail.
  await page.evaluate(() => {
    const orig = IDBObjectStore.prototype.add;
    window.__restoreAdd = () => (IDBObjectStore.prototype.add = orig);
    IDBObjectStore.prototype.add = function (...a) {
      if (this.name === 'transactions') throw new DOMException('Simulated full disk', 'QuotaExceededError');
      return orig.apply(this, a);
    };
  });
  await page.click('nav >> text=Log');
  await settle(page);
  await page.fill('.amount-input', '12.30');
  await page.click('.cat-tile:has-text("Food")');
  await page.fill('input[placeholder="Optional"]', 'Should survive');
  await page.click('button:has-text("Save Expense")');
  await page.waitForTimeout(600);
  check('failed write: no "Expense saved"', !(await page.isVisible('.toast >> text=Expense saved')));
  check('failed write: error shown', await page.isVisible('[role="alert"]'));
  check('failed write: draft kept', (await page.inputValue('.amount-input')).includes('12.30') && (await page.inputValue('input[placeholder="Optional"]')) === 'Should survive');
  check('failed write: nothing stored', (await txCount(page)) === 0);
  await page.evaluate(() => window.__restoreAdd());
  await page.click('button:has-text("Save Expense")');
  check('retry saves', !!(await page.waitForSelector('.toast >> text=Expense saved', { timeout: 3000 }).catch(() => null)));
  check('exactly one record', (await txCount(page)) === 1);

  // Overflow sweep
  const routes = ['#/', '#/log', '#/expenses', '#/expenses?view=all', '#/transactions', '#/settings', '#/settings/categories', '#/settings/payment-methods', '#/settings/recurring', '#/settings/recurring/new', '#/settings/recurring/paused', '#/settings/favourites', '#/settings/favourites/new', '#/settings/data', '#/settings/categories/archived'];
  for (const [w, h] of [[375, 667], [430, 839], [320, 568]]) {
    await page.setViewportSize({ width: w, height: h });
    const bad = [];
    for (const r of routes) {
      await page.goto(BASE + r);
      await page.waitForTimeout(350);
      const o = await page.evaluate(() => document.scrollingElement.scrollWidth - innerWidth);
      if (o > 0) bad.push(`${r} (+${o}px)`);
    }
    check(`no sideways scrolling at ${w}px on ${routes.length} screens${bad.length ? ': ' + bad.join(', ') : ''}`, bad.length === 0);
  }
  await page.setViewportSize({ width: 375, height: 667 });
  for (const r of ['#/', '#/log', '#/settings/data']) {
    await page.goto(BASE + r);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${out}/p7-375-${r.replace(/[#/?=]/g, '_')}.png` });
  }
  await browser.close();
}

console.log(errors.length ? 'ERRORS ' + errors.join(' | ') : 'no page errors');
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
