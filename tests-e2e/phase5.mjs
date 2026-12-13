// Phase 5 browser check: recurring expenses (Log mode + Settings), Undo, pause/resume, favourites, Save as Favourite.
// Uses the real clock, so it expects to run in December 2026 (dates in checks are computed from "today").
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const BASE = process.env.BASE || 'http://127.0.0.1:4173/my-expenses/';
const out = process.argv[2] || '/tmp/shots';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ctx = await browser.newContext({ viewport: { width: 430, height: 839 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
let fails = 0;
const check = (n, c) => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', n); };
const settle = () => page.waitForFunction(() => !document.documentElement.dataset.nav);
const toast = (t) => page.waitForSelector(`.toast >> text=${t}`, { timeout: 3000 }).then(() => true).catch(() => false);
const noScroll = () => page.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight + 1);
const hold = async (sel) => {
  await settle();
  await page.locator(sel).first().evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(100);
  const box = await page.locator(sel).first().boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(800);
  await page.mouse.up();
};
const mode = async (label) => {
  await settle();
  await page.click('[aria-label="Log type"]');
  await page.click(`[role="option"]:has-text("${label}")`);
  await settle();
};
const count = (store, pred) =>
  page.evaluate(async ([store, pred]) => {
    const db = await new Promise((res) => { const r = indexedDB.open('my-expenses'); r.onsuccess = () => res(r.result); });
    const all = await new Promise((res) => { const q = db.transaction(store).objectStore(store).getAll(); q.onsuccess = () => res(q.result); });
    db.close();
    return all.filter(new Function('x', 'return ' + pred)).length;
  }, [store, pred]);
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Singapore' }).format(new Date());
const dayNum = Number(today.slice(8));

await page.goto(BASE);
await page.waitForSelector('text=Total spent this month');

// ---- Log → Recurring (Monthly)
await page.click('nav >> text=Log');
await mode('Recurring');
check('recurring mode shows Recurs On', await page.isVisible('text=Recurs On'));
await page.fill('.amount-input', '15.98');
await page.click('.cat-tile:has-text("Entertainment")');
await page.click('.seg-3 >> text=Custom day');
await page.fill('.day-input', '5');
check('next date for day 5 is 5 January 2027', (await page.innerText('.recurs-note')).includes('5 January 2027'));
check('"also log this month" offered (5 Dec has passed)', await page.isVisible('text=Also log this month'));
await page.fill('input[placeholder="Required"]', 'Netflix');
check('remarks stay empty when only the name is typed', (await page.inputValue('input[placeholder="Optional"]')) === '');
check('annual line S$191.76', (await page.innerText('.annual-line')).includes('S$191.76'));
await page.check('.check-inline input');
console.log('INFO Log recurring scrolls now (scene strip above; strips beat the one-screen rule, her decision):', !(await noScroll()));
await page.screenshot({ path: `${out}/p5-log-recurring.png` });
await page.click('button:has-text("Save Recurring Expense")');
check('toast: saved and one expense logged', await toast('Recurring expense saved and one expense logged'));
check('one schedule saved', (await count('schedules', "x.status==='active'")) === 1);
check('5 Dec expense generated', (await count('transactions', "x.source==='recurring' && x.transactionDate==='2026-12-05'")) === 1);
check('stays on a fresh Log page in recurring mode', page.url().endsWith('#/log') && (await page.inputValue('input[placeholder="Required"]')) === '');
await page.click('.toast >> text=Undo');
await page.waitForTimeout(400);
check('Undo removes schedule and its expense', (await count('schedules', "x.status==='active'")) === 0 && (await count('transactions', "x.source==='recurring'")) === 0);
check('Undo brings the form back filled in', (await page.inputValue('input[placeholder="Required"]')) === 'Netflix');
// save again without "also log"
if (await page.isChecked('.check-inline input')) await page.uncheck('.check-inline input');
await settle();
await page.click('button:has-text("Save Recurring Expense")');
check('toast: first one on 5 January 2027', await toast('first one on 5 January 2027'));
check('no expense logged this time', (await count('transactions', "x.source==='recurring'")) === 0);

// ---- Settings → Add Recurring: due today logs immediately
await page.goto(BASE + '#/settings/recurring');
await settle();
await page.click('text=Add Recurring Expense');
await settle();
await page.fill('.amount-input', '50');
await page.click('.cat-tile:has-text("Shopping")');
await page.click('.seg-3 >> text=Custom day');
await page.fill('.day-input', String(dayNum));
check('due-today note', (await page.innerText('.recurs-note')).includes('Due today'));
await page.fill('input[placeholder="Required"]', 'Gym');
await page.click('button:has-text("Save Recurring Expense")');
check('due today: one expense logged', await toast('one expense logged'));
check('Gym expense dated today', (await count('transactions', `x.source==='recurring' && x.categoryId && x.amountCents===5000 && x.transactionDate==='${today}' && x.remarks===''`)) === 1);
await settle();
// another, 1st of month
await page.click('text=Add Recurring Expense');
await settle();
await page.fill('.amount-input', '30');
await page.click('.cat-tile:has-text("Transport")');
await page.fill('input[placeholder="Required"]', 'Phone bill');
await page.click('button:has-text("Save Recurring Expense")');
await toast('first one on 1 January');
await settle();
const names = await page.$$eval('.sched-name', (els) => els.map((e) => e.textContent));
check('list sorted by day: Phone bill, Netflix, Gym', JSON.stringify(names) === JSON.stringify(['Phone bill', 'Netflix', 'Gym']));
check('monthly total S$95.98', (await page.innerText('.sched-summary .amount')) === 'S$95.98');
await page.screenshot({ path: `${out}/p5-manage-recurring.png` });

// Pause and resume
await page.click('[aria-label="Edit Netflix"]');
await settle();
check('edit page shows Last logged', await page.isVisible('text=Last logged'));
await page.click('.sched-actions >> text=Pause');
await toast('paused');
await page.goto(BASE + '#/settings/recurring');
await settle();
check('paused one leaves the list, total S$80.00', !(await page.isVisible('[aria-label="Edit Netflix"]')) && (await page.innerText('.sched-summary .amount')) === 'S$80.00');
await page.click('text=Paused Recurring Expenses');
await settle();
check('paused page lists Netflix', await page.isVisible('.paused-item >> text=Netflix'));
await page.click('.paused-item >> text=Resume');
await toast('resumed');
check('resumed', (await count('schedules', "x.status==='active'")) === 3);

// Reload: reconciler must not duplicate
await page.goto(BASE);
await page.waitForSelector('text=Total spent this month');
await page.waitForTimeout(500);
check('reload does not duplicate Gym', (await count('transactions', "x.source==='recurring' && x.amountCents===5000")) === 1);

// Edit expense created by recurring shows its source
await hold('.tx-row:has-text("Shopping")');
await page.waitForSelector('text=Edit Expense');
await settle();
check('edit shows From recurring “Gym”', await page.isVisible('text=From recurring “Gym”'));
check('Edit Expense still fits one screen', await noScroll());
await page.screenshot({ path: `${out}/p5-edit-recurring-tx.png` });
await page.click('text=Edit recurring ›');
await settle();
check('opens the recurring expense', await page.isVisible('text=Edit Recurring Expense'));

// ---- Favourites
await page.goto(BASE + '#/settings/favourites');
await settle();
check('favourites empty state', await page.isVisible('text=No favourites yet'));
for (const [amt, cat, name] of [['2.10', 'Transport', 'MRT'], ['1.80', 'Food', 'Kopi']]) {
  await page.click('text=Add Favourite Expense');
  await settle();
  await page.fill('.amount-input', amt);
  await page.click(`.cat-tile:has-text("${cat}")`);
  await page.fill('input[placeholder="Required"]', name);
  if (name === 'MRT') check('favourite remarks stay empty', (await page.inputValue('input[placeholder="Optional"]')) === '');
  if (name === 'Kopi') await page.fill('input[placeholder="Optional"]', 'Kopi');
  if (name === 'MRT') {
    check('favourite preview shown', await page.isVisible('.fav-preview'));
    check('favourite form fits one screen', await noScroll());
    await page.screenshot({ path: `${out}/p5-fav-form.png` });
  }
  await page.click('button:has-text("Save Favourite")');
  await toast('added to favourites');
  await settle();
}
await page.waitForFunction(() => document.querySelectorAll('.sched-name').length === 2, null, { timeout: 3000 }).catch(() => {});
let favNames = await page.$$eval('.sched-name', (els) => els.map((e) => e.textContent));
check('favourites listed MRT, Kopi', JSON.stringify(favNames) === JSON.stringify(['MRT', 'Kopi']));
await page.focus('[aria-label^="Reorder Kopi"]');
await page.keyboard.press('ArrowUp');
await page.waitForTimeout(300);
favNames = await page.$$eval('.sched-name', (els) => els.map((e) => e.textContent));
check('reorder: Kopi moves up', JSON.stringify(favNames) === JSON.stringify(['Kopi', 'MRT']));
await page.screenshot({ path: `${out}/p5-manage-favs.png` });

// Log → Favourites
await page.click('nav >> text=Log');
await mode('Favourites');
await page.waitForFunction(() => document.querySelectorAll('.fav-card').length === 2, null, { timeout: 3000 }).catch(() => {});
check('favourites shown in Log', (await page.$$('.fav-card')).length === 2);
check('Log favourites order matches (Kopi first)', (await page.locator('.fav-card').first().innerText()).includes('Kopi'));
await page.locator('.fav-card').first().click();
console.log('INFO Log favourites one screen:', await noScroll());
await page.screenshot({ path: `${out}/p5-log-favs.png` });
await page.click('button:has-text("Confirm Expense")');
check('favourite logged toast with Undo', await toast('Expense saved'));
check('Kopi expense today', (await count('transactions', `x.remarks==='Kopi' && x.source==='favourite' && x.transactionDate==='${today}'`)) === 1);
// Edit before logging
await settle();
await page.locator('.fav-card:has-text("MRT")').click();
await page.click('button:has-text("Edit before logging")');
await settle();
check('edit before logging switches to New Log with 2.10', (await page.inputValue('.amount-input')).includes('2.10') && (await page.innerText('[aria-label="Log type"]')).includes('New Log'));

// Save as Favourite from Edit Expense
await page.goto(BASE);
await page.waitForSelector('text=Total spent this month');
await hold('.tx-row:has-text("Kopi")');
await page.waitForSelector('text=Edit Expense');
await settle();
await page.click('[aria-label="Save as Favourite"]');
await settle();
check('Save as Favourite opens prefilled form', (await page.isVisible('text=Add Favourite Expense')) && (await page.inputValue('input[placeholder="Required"]')) === 'Kopi' && (await page.inputValue('.amount-input')).includes('1.80'));

console.log(errors.length ? 'ERRORS ' + errors.join(' | ') : 'no console errors');
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
await browser.close();
