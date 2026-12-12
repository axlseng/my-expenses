// Phase 4 browser check: All Months range slider, categories, stacked bars, press-hold-slide breakdown, average.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const BASE = process.env.BASE || 'http://127.0.0.1:4173/my-expenses/';
const out = process.argv[2] || '/tmp/shots';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ctx = await browser.newContext({ ...devices['iPhone 15 Pro Max'], serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const check = (n, c) => console.log(c ? 'PASS' : 'FAIL', n);
const settle = () => page.waitForFunction(() => !document.documentElement.dataset.nav);
const text = (s) => page.innerText(s);
const slots = () => page.$$eval('.mbar-slot', (els) => els.map((e) => e.dataset.month));
const avg = () => text('.am-avg .amount');

await page.goto(BASE);
await page.waitForSelector('text=Total spent this month');
await page.evaluate(async () => {
  const db = await new Promise((res) => { const r = indexedDB.open('my-expenses'); r.onsuccess = () => res(r.result); });
  const cats = await new Promise((res) => { const q = db.transaction('categories').objectStore('categories').getAll(); q.onsuccess = () => res(q.result); });
  const id = (n) => cats.find((c) => c.name === n).id;
  const tx = db.transaction(['transactions', 'meta'], 'readwrite');
  tx.objectStore('meta').put({ key: 'trackingStartDate', value: '2026-03-14' });
  const rows = [
    ['2026-03-20', 'Food', 5000],
    ['2026-07-05', 'Food', 2000],
    ['2026-08-05', 'Shopping', 8000],
    ['2026-09-02', 'Food', 6000],
    ['2026-09-12', 'Shopping', 4000],
    ['2026-11-11', 'Food', 30000],
    ['2026-12-02', 'Food', 45000],
    ['2026-12-05', 'Shopping', 5000],
  ];
  rows.forEach(([d, c, a], i) => tx.objectStore('transactions').add({ id: 'm' + i, amountCents: a, categoryId: id(c), paymentMethodId: 'x', transactionDate: d, loggedAt: Date.now() - i, updatedAt: Date.now(), remarks: '', source: 'manual' }));
  await new Promise((r) => (tx.oncomplete = r));
});
await page.goto(BASE + '#/expenses');
await page.waitForSelector('.doughnut');
await page.click('.segmented >> text=All Months');
await page.waitForSelector('.range');
await settle();

check('13 timeline ticks', (await page.$$('.range-tick')).length === 13);
check('default 6 months', (await text('.range-count')) === '6 months');
check('ends Jul 2026 – Dec 2026', (await text('.range-ends')) === 'Jul 2026 – Dec 2026');
const topEnd = await page.evaluate(() => ({ b: document.querySelector('.am-cats').getBoundingClientRect().bottom, h: window.innerHeight }));
console.log('controls end at', topEnd);
// 12 Dec: the scene strip sits above everything (her call: strips beat the one-screen rule), so the controls start ~110px lower.
check('time period + categories fit in the top ~55% of the screen (scene strip above)', topEnd.b <= topEnd.h * 0.55);
check('year markers 2025 and 2026', (await text('.range-years')).includes('\u201925') && (await text('.range-years')).includes('\u201926'));
check('6 bars Jul..Dec', JSON.stringify(await slots()) === JSON.stringify(['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']));
check('current month bar faded + asterisk', !!(await page.$('.mbar-slot[data-month="2026-12"] .mbar.current')) && (await text('.mbars-x')).includes('Dec*'));
check('value labels shown for 6 bars', (await text('.mbar-slot[data-month="2026-11"]')).includes('S$300'));
check('zero month shows S$0', (await text('.mbar-slot[data-month="2026-10"]')).includes('S$0'));
check('stacked segments in Sep (2)', (await page.$$('.mbar-slot[data-month="2026-09"] .mbar-seg')).length === 2);
check('average (20+80+100+0+300)/5 = S$100.00', (await avg()) === 'S$100.00');
check('average says 5 completed months', (await text('.am-avg .sub')).includes('5 completed months'));
await page.screenshot({ path: `${out}/p4-default.png` });

// Keyboard: start handle to the very start → all 13 months
await page.focus('[aria-label="Start month"]');
await page.keyboard.press('Home');
await page.waitForTimeout(150);
check('13 months after Home', (await text('.range-count')) === '13 months' && (await slots()).length === 13);
check('no-data slots Dec 2025..Feb 2026', (await page.$$('.mbar-nodata')).length === 3);
check('March marked partial (†)', (await text('.mbars-x')).includes('M†'));
check('notes explain partial + no data', (await text('.am-notes')).includes('tracking started 14/03/2026') && (await text('.am-notes')).includes('no data'));
check('13-month average: Apr-Nov tracked (zeros count), partial Mar and no-data excluded = 500/8 = S$62.50', (await avg()) === 'S$62.50' && (await text('.am-avg .sub')).includes('8 completed months'));
check('address keeps range', page.url().includes('from=2025-12'));
await page.screenshot({ path: `${out}/p4-13.png` });

// Drag the start handle back right to Sep (mouse drag on the track)
const pos = async (i) => {
  const r = await page.locator('.range-track-wrap').boundingBox();
  return { x: r.x + (r.width * i) / 12, y: r.y + r.height / 2 };
};
let a = await pos(0), b = await pos(9);
await page.mouse.move(a.x, a.y);
await page.mouse.down();
await page.mouse.move(b.x, b.y, { steps: 8 });
check('chart updates live while dragging', (await slots()).length === 4);
await page.mouse.up();
await page.waitForTimeout(150);
check('Sep–Dec = 4 months', (await text('.range-count')) === '4 months' && (await text('.range-ends')).includes('Sep 2026'));
check('average (100+0+300)/3 = S$133.33', (await avg()) === 'S$133.33');

// Drag end handle onto start (single month), then back out again
a = await pos(12); b = await pos(9);
await page.mouse.move(a.x, a.y);
await page.mouse.down();
await page.mouse.move(b.x - 30, b.y, { steps: 8 });
await page.mouse.up();
await page.waitForTimeout(150);
check('handles cannot cross: single month Sep', (await text('.range-count')) === '1 month' && (await slots()).join() === '2026-09');
a = await pos(9); b = await pos(11);
await page.mouse.move(a.x, a.y);
await page.mouse.down();
await page.mouse.move(b.x, b.y, { steps: 8 });
await page.mouse.up();
await page.waitForTimeout(150);
check('overlapping handles: dragging right expands end (Sep–Nov)', (await text('.range-count')) === '3 months' && (await slots()).join() === '2026-09,2026-10,2026-11');
await page.focus('[aria-label="End month"]');
await page.keyboard.press('ArrowRight');
await page.waitForTimeout(150);
check('keyboard end → Dec', (await slots()).at(-1) === '2026-12');

// Categories: Food only, deselect all, select all
await page.click('.am-cat:has-text("Shopping")');
await page.click('.am-cat:has-text("Entertainment")');
await page.click('.am-cat:has-text("Transport")');
await page.waitForTimeout(150);
check('Food only average (60+0+300)/3 = S$120.00', (await avg()) === 'S$120.00');
check('single category → plain bars (1 segment in Sep)', (await page.$$('.mbar-slot[data-month="2026-09"] .mbar-seg')).length === 1);
check('context says 1 of 4 categories', (await text('.am-avg .sub')).includes('1 of 4 categories'));
await page.click('.am-all');
await page.waitForTimeout(150);
await page.click('.am-all');
await page.waitForTimeout(150);
check('deselect all → empty chart state', (await text('.am-chart')).includes('No categories selected') && (await avg()) === '—');
await page.click('.am-all');
await page.waitForTimeout(150);
check('select all restores', (await slots()).length === 4 && (await avg()) === 'S$133.33');

// Quick tap on chart = hint only
const area = await page.locator('.mbars-area').boundingBox();
const slotX = (i, n = 4) => area.x + (area.width * (i + 0.5)) / n;
await page.mouse.click(slotX(2), area.y + area.height - 20);
check('tap shows hold hint', !!(await page.waitForSelector('text=Press and hold, then slide across the bars', { timeout: 2000 }).catch(() => null)));
check('tap selects nothing', !(await page.$('.am-detail')));

// Press, hold, slide from Sep to Nov, release
await page.mouse.move(slotX(0), area.y + area.height - 20);
await page.mouse.down();
await page.waitForTimeout(550);
check('holding shows Sep detail live', (await text('.am-detail-title')) === 'September 2026');
await page.mouse.move(slotX(1), area.y + area.height - 20, { steps: 4 });
check('sliding to Oct updates detail', (await text('.am-detail-title')) === 'October 2026' && (await text('.am-total')) === 'S$0.00');
await page.mouse.move(slotX(2), area.y + area.height - 20, { steps: 4 });
await page.mouse.up();
await page.waitForTimeout(150);
check('released on November', (await text('.am-detail-title')) === 'November 2026');
check('Nov total S$300.00', (await text('.am-total')).includes('S$300.00'));
check('selected bar highlighted', !!(await page.$('.mbar-slot[data-month="2026-11"].selected')));
check('average shown inside the breakdown panel', (await text('.am-detail')).includes('S$133.33'));
await page.screenshot({ path: `${out}/p4-detail.png` });
await page.screenshot({ path: `${out}/p4-detail-full.png`, fullPage: true });

// Food-only filter changes the detail, but the monthly breakdown shows all categories
await page.click('.am-cat:has-text("Shopping")');
await page.waitForTimeout(150);
await page.click('text=View Monthly Breakdown');
await page.waitForSelector('.doughnut');
await settle();
check('opens This Month for November with all categories', (await text('.month-nav .label')) === 'November 2026' && (await text('.doughnut')).includes('S$300.00'));
await page.goBack();
await page.waitForSelector('.range');
await settle();
check('back restores range, filter and selected month', (await text('.range-count')) === '4 months' && (await text('.am-detail-title')) === 'November 2026' && !(await page.isChecked('.am-cat:has-text("Shopping") input')));
await page.click('[aria-label="Close breakdown"]');
await page.waitForTimeout(150);
check('close hides detail', !(await page.$('.am-detail')));

// One screen on her phone (430×839 usable): chart + breakdown + average all visible while sliding,
// and the panel keeps the same size whatever the number of categories.
await page.setViewportSize({ width: 430, height: 839 });
await page.evaluate(async () => {
  const db = await new Promise((res) => { const r = indexedDB.open('my-expenses'); r.onsuccess = () => res(r.result); });
  const tx = db.transaction(['categories', 'transactions'], 'readwrite');
  for (let i = 0; i < 12; i++) {
    tx.objectStore('categories').add({ id: 'xc' + i, name: 'Extra category ' + i, emoji: '📦', colour: '#AAB0B8', sortOrder: 10 + i, archived: false, createdAt: 1, updatedAt: 1 });
    tx.objectStore('transactions').add({ id: 'xt' + i, amountCents: 1000 + i, categoryId: 'xc' + i, paymentMethodId: 'x', transactionDate: '2026-10-1' + i % 9, loggedAt: 1, updatedAt: 1, remarks: '', source: 'manual' });
  }
  await new Promise((r) => (tx.oncomplete = r));
});
await page.reload();
await page.waitForSelector('.mbars-area');
await page.evaluate(() => window.scrollTo(0, 0));
const geo = async () => page.evaluate(() => {
  const p = document.querySelector('.am-panel').getBoundingClientRect();
  const nav = document.querySelector('.bottom-nav').getBoundingClientRect();
  const c = document.querySelector('.mbars-area').getBoundingClientRect();
  return { panelTop: p.top, panelBottom: p.bottom, h: p.height, navTop: nav.top, chartTop: c.top, scrollY: window.scrollY };
});
const g0 = await geo();
console.log('idle', g0);
// With 13 categories the panel runs under the bottom bar now that the scene strip is there (allowed by her, 12 Dec); typical months fit.
console.log(g0.panelBottom <= g0.navTop ? 'PASS' : 'INFO', 'idle: chart and averages above the bottom bar with 13 categories', Math.round(g0.panelBottom), Math.round(g0.navTop));
check('average is the big number in the panel', await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.am-avg-row .amount')).fontSize) >= 20));
const area2 = await page.locator('.mbars-area').boundingBox();
const sx = (i) => area2.x + (area2.width * (i + 0.5)) / 4;
await page.mouse.move(sx(0), area2.y + area2.height - 10);
await page.mouse.down();
await page.waitForTimeout(550);
const gSep = await geo();
await page.mouse.move(sx(1), area2.y + area2.height - 10, { steps: 4 });
const gOct = await geo();
const col = await page.$$eval('.am-lines li', (els) => ({ n: els.length, lefts: new Set(els.map((e) => Math.round(e.getBoundingClientRect().left))).size, names: els.map((e) => e.querySelector('.name').textContent) }));
console.log('rows', col);
check('every category with spending is listed, one column, fixed order', col.n === 13 && col.lefts === 1 && col.names[0] === 'Food' && col.names[1] === 'Extra category 0' && col.names[12] === 'Extra category 11');
await page.mouse.move(sx(2), area2.y + area2.height - 10, { steps: 4 });
const gNov = await geo();
await page.mouse.up();
console.log('sliding', gSep, gOct, gNov);
check('while sliding: no scrolling', [gSep, gOct, gNov].every((g) => g.scrollY === 0));
console.log([gSep, gOct, gNov].every((g) => g.panelBottom <= g.navTop) ? 'PASS' : 'INFO', 'while sliding: whole breakdown on screen with 13 categories');
check('panel keeps the same size for every month while sliding', gSep.h === gOct.h && gOct.h === gNov.h);
await page.screenshot({ path: `${out}/p4-onescreen.png` });

// Screen fits / no horizontal overflow with 13 bars on a small phone
await page.setViewportSize({ width: 375, height: 667 });
await page.focus('[aria-label="Start month"]');
await page.keyboard.press('Home');
await page.waitForTimeout(200);
const ov = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
check('13 bars on 375px: no horizontal overflow', ov && (await slots()).length === 13);
await page.screenshot({ path: `${out}/p4-small-13.png`, fullPage: true });

check('no console errors', errors.length === 0);
if (errors.length) console.log(errors);
await browser.close();
