// Measures This Month at 430×839 with N categories (node tests-e2e/this-month-fit.mjs 6). Button bottom must be <= nav top.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const BASE = 'http://127.0.0.1:4173/my-expenses/';
const N = Number(process.argv[2] || 4);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ctx = await browser.newContext({ viewport: { width: 430, height: 839 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
await page.goto(BASE);
await page.waitForSelector('text=Total spent this month');
await page.evaluate(async (N) => {
  const db = await new Promise((res) => { const r = indexedDB.open('my-expenses'); r.onsuccess = () => res(r.result); });
  const cats = await new Promise((res) => { const q = db.transaction('categories').objectStore('categories').getAll(); q.onsuccess = () => res(q.result); });
  const tx = db.transaction(['transactions', 'categories'], 'readwrite');
  const ids = cats.map((c) => c.id);
  for (let i = cats.length; i < N; i++) { const id = 'xc' + i; ids.push(id); tx.objectStore('categories').add({ ...cats[0], id, name: 'Cat ' + i, sortOrder: 100 + i }); }
  ids.slice(0, N).forEach((id, i) => tx.objectStore('transactions').add({ id: 't' + i, amountCents: 1000 * (i + 1), categoryId: id, paymentMethodId: 'x', transactionDate: '2026-12-0' + (1 + (i % 9)), loggedAt: Date.now() - i, updatedAt: Date.now(), remarks: '', source: 'manual' }));
  await new Promise((r) => (tx.oncomplete = r));
}, N);
await page.goto(BASE + '#/expenses'); await page.reload();
await page.waitForSelector('.doughnut');
await page.waitForTimeout(400);
const m = await page.evaluate(() => {
  const b = (s) => document.querySelector(s)?.getBoundingClientRect();
  return { title: b('.page-title').bottom, seg: b('.segmented').bottom, mnav: b('.month-nav').bottom, dough: b('.doughnut-wrap').bottom, head: b('.section-head').bottom, row: b('.cat-row').height, btn: b('.form-actions .btn').bottom, last: [...document.querySelectorAll('.cat-row')].pop().getBoundingClientRect().bottom, nav: b('.bottom-nav').top, scroll: document.scrollingElement.scrollHeight };
});
console.log(N, JSON.stringify(m));
await page.screenshot({ path: `/tmp/shots/tm-${N}.png` });
await browser.close();
