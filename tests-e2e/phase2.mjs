// Phase 2 browser check: logging, Undo, edit, delete, categories/payment management, reorder.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const BASE = process.env.BASE || 'http://127.0.0.1:4173/my-expenses/';
const out = process.argv[2] || '/tmp/shots';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ctx = await browser.newContext({ ...devices['iPhone SE'], serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('dialog', (d) => { console.log('NATIVE DIALOG:', d.message()); d.accept(); });
const log = (...a) => console.log(...a);
const count = () => page.evaluate(() => new Promise((res) => {
  const r = indexedDB.open('my-expenses');
  r.onsuccess = () => { const q = r.result.transaction('transactions').objectStore('transactions').getAll(); q.onsuccess = () => { res(q.result); r.result.close(); }; };
}));
const check = (name, cond) => log(cond ? 'PASS' : 'FAIL', name);

await page.goto(BASE);
await page.waitForSelector('text=Total spent this month');

// --- Log from Home: S$8.50 Food, Lunch; returns to Home
await page.click('main >> text=Log Expense');
await page.waitForSelector('text=Save Expense');
check('Save disabled at start', await page.isDisabled('button:has-text("Save Expense")'));
check('no category selected by default', (await page.$$('.cat-tile[aria-checked="true"]')).length === 0);
const tiles = await page.$$eval('.cat-tile .cat-name', (els) => els.map((e) => e.textContent));
log('tiles:', tiles);
await page.screenshot({ path: `${out}/p2-log-empty.png` });
await page.fill('.amount-input', '8.5');
await page.click('.cat-tile:has-text("Food")');
await page.fill('input[placeholder="Optional"]', 'Lunch');
check('Save enabled when valid', !(await page.isDisabled('button:has-text("Save Expense")')));
// double-tap save
await Promise.all([page.click('button:has-text("Save Expense")'), page.click('button:has-text("Save Expense")').catch(() => {})]);
await page.waitForSelector('text=Total spent this month');
await page.waitForTimeout(300);
let txs = await count();
check('exactly one record after double tap', txs.length === 1);
check('stored 850 cents', txs[0]?.amountCents === 850);
check('returned to Home', (await page.innerText('main')).includes('S$8.50'));
log('home recent:', (await page.innerText('.tx-row')).replace(/\n/g, ' | '));
check('toast shown', await page.isVisible('text=Expense saved'));
await page.screenshot({ path: `${out}/p2-home-after-save.png` });

// --- Undo restores draft
await page.click('.toast >> text=Undo');
await page.waitForSelector('text=Save Expense');
await page.waitForTimeout(300);
txs = await count();
check('undo removed record', txs.length === 0);
check('draft restored amount', (await page.inputValue('.amount-input')) === '8.50');
check('draft restored remarks', (await page.inputValue('input[placeholder="Optional"]')) === 'Lunch');
check('draft restored category', (await page.innerText('.cat-tile[aria-checked="true"]')).includes('Food'));

// Save again (opened via Undo with returnTo Home)
await page.click('button:has-text("Save Expense")');
await page.waitForSelector('text=Total spent this month');
txs = await count();
check('saved again', txs.length === 1);

// --- Log from bottom tab stays on fresh Log page; inline add category & payment keep draft
await page.click('nav >> text=Log');
await page.waitForSelector('text=Save Expense');
check('fresh form after save', (await page.inputValue('.amount-input')) === '');
await page.fill('.amount-input', '39.90');
await page.fill('input[placeholder="Optional"]', 'Uniqlo');
await page.click('.cat-tile:has-text("More")');
await page.screenshot({ path: `${out}/p2-more-open.png` });
const moreItems = await page.$$eval('.more-item', (els) => els.map((e) => e.textContent.trim()));
log('More items (should only be Add New with 4 categories):', moreItems);
await page.click('text=Add New Category');
await page.waitForSelector('text=New Category');
await page.fill('input[placeholder="Enter category name"]', 'Groceries');
await page.click('.emoji-btn[aria-label="🛒"]');
await page.screenshot({ path: `${out}/p2-new-category.png` });
await page.click('button:has-text("Add Category")');
await page.waitForSelector('text=New Category', { state: 'detached' });
check('new category auto-selected', (await page.innerText('.cat-tile[aria-checked="true"]')).includes('Groceries'));
check('draft amount kept after inline add', (await page.inputValue('.amount-input')) === '39.90');
// add a 6th category to test More selection
await page.click('.cat-tile:has-text("More")');
await page.click('text=Add New Category');
await page.fill('input[placeholder="Enter category name"]', 'Bills');
await page.click('button:has-text("Add Category")');
await page.waitForSelector('text=New Category', { state: 'detached' });
const moreTile = await page.innerText('.cat-tile[aria-checked="true"]');
check('6th category selected shows on More tile', moreTile.includes('Bills'));
// Add payment inline
await page.selectOption('select.select >> nth=1', '__add_new__');
await page.waitForSelector('.sheet-head >> text=New Payment Method');
await page.fill('input[placeholder^="e.g."]', "UOB Lady's Card");
await page.click('button:has-text("Add Payment Method")');
await page.waitForSelector('.sheet', { state: 'detached' });
const pmVal = await page.$eval('select.select >> nth=1', (s) => s.options[s.selectedIndex].text);
check('new payment auto-selected', pmVal === "UOB Lady's Card");
check('remarks kept', (await page.inputValue('input[placeholder="Optional"]')) === 'Uniqlo');
await page.click('button:has-text("Save Expense")');
await page.waitForSelector('text=Expense saved');
check('stayed on Log page after bottom-tab save', await page.isVisible('h1:has-text("Log Expense")'));
txs = await count();
const bills = txs.find((t) => t.amountCents === 3990);
check('saved actual category, not "More"', !!bills && bills.categoryId !== 'More');
check('payment remembered for next log', (await page.$eval('select.select >> nth=1', (s) => s.options[s.selectedIndex].text)) === "UOB Lady's Card");

// invalid amounts
for (const v of ['0', '8.505', '.', 'abc']) {
  await page.fill('.amount-input', v);
  await page.click('.cat-tile:has-text("Food")');
  check(`invalid amount "${v}" cannot save`, await page.isDisabled('button:has-text("Save Expense")'));
}
await page.fill('.amount-input', '');

// --- Edit from Home
await page.click('nav >> text=Home');
await page.waitForSelector('text=Recent Expenses');
log('home total:', await page.innerText('.total-card .amount'));
await page.click('.tx-row >> nth=0');
await page.waitForSelector('text=Edit Expense');
await page.screenshot({ path: `${out}/p2-edit.png` });
const before = (await count()).find((t) => t.amountCents === 3990);
await page.fill('.amount-input', '20');
await page.click('button:has-text("Save Changes")');
await page.waitForSelector('text=Total spent this month');
const after = (await count()).find((t) => t.id === before.id);
check('edit kept same id', !!after);
check('edit kept loggedAt', after.loggedAt === before.loggedAt);
check('edit changed amount', after.amountCents === 2000);
log('home total after edit:', await page.innerText('.total-card .amount'));

// --- Delete with Undo
await page.click('.tx-row >> nth=0');
await page.waitForSelector('text=Edit Expense');
await page.click('button:has-text("Delete Expense")');
await page.click('.sheet >> button:has-text("Delete Expense")');
await page.waitForSelector('text=Expense deleted');
check('deleted', (await count()).length === 1);
await page.click('.toast >> text=Undo');
await page.waitForTimeout(400);
const restored = (await count()).find((t) => t.id === before.id);
check('undo delete restores exact record', JSON.stringify(restored) === JSON.stringify(after));

// --- Manage categories: reorder by dragging Bills (6th) to 3rd
await page.click('nav >> text=Settings');
await page.click('text=Manage Categories');
await page.waitForSelector('text=Quick Access');
await page.screenshot({ path: `${out}/p2-manage-cats.png`, fullPage: true });
const names = () => page.$$eval('.reorder-row .label-name', (els) => els.map((e) => e.textContent));
log('before:', await names());
await page.evaluate(() => document.querySelectorAll('.drag-handle')[5].scrollIntoView({ block: 'center' }));
const handles = await page.$$('.drag-handle');
const h6 = await handles[5].boundingBox();
const h3 = await handles[2].boundingBox();
await page.mouse.move(h6.x + h6.width / 2, h6.y + h6.height / 2);
await page.mouse.down();
for (let i = 1; i <= 10; i++) await page.mouse.move(h6.x + h6.width / 2, h6.y + h6.height / 2 + ((h3.y - h6.y) * i) / 10);
await page.mouse.up();
await page.waitForTimeout(400);
const afterNames = await names();
log('after drag:', afterNames);
check('drag moved Bills to 3rd', afterNames[2] === 'Bills');
// Log grid reflects order
await page.click('nav >> text=Log');
await page.waitForSelector('.cat-tile:has-text("Bills")');
const tiles2 = await page.$$eval('.cat-tile .cat-name', (els) => els.map((e) => e.textContent));
log('log tiles after reorder:', tiles2);
check('grid order follows settings', tiles2[2] === 'Bills' && tiles2[5] === 'More');
await page.reload();
await page.waitForSelector('text=Save Expense');
const tiles3 = await page.$$eval('.cat-tile .cat-name', (els) => els.map((e) => e.textContent));
check('order persists after reload', tiles3[2] === 'Bills');

// --- Delete used category -> move & delete
await page.click('nav >> text=Settings');
await page.click('text=Manage Categories');
await page.click('[aria-label="Edit Food"]');
await page.click('button:has-text("Delete Category")');
await page.waitForSelector('text=Move them to');
await page.screenshot({ path: `${out}/p2-move-delete.png` });
await page.selectOption('#move-to', { label: '🎮 Entertainment' });
await page.click('button:has-text("Move & Delete")');
await page.locator('.sheet').last().locator('button:has-text("Move & Delete")').click();
await page.waitForTimeout(500);
const allTx = await count();
check('no expenses lost after move & delete', allTx.length === 2);
// --- Archive payment method used, then Log falls back visibly
await page.click('[aria-label="Back"]');
await page.click('text=Manage Payment Methods');
await page.click(`[aria-label="Edit UOB Lady's Card"]`);
await page.click('button:has-text("Delete Payment Method")');
await page.waitForSelector("text=Can’t delete this one");
await page.click('button:has-text("Archive Instead")');
await page.waitForTimeout(300);
await page.click('nav >> text=Log');
await page.waitForSelector('text=Save Expense');
const note = await page.$eval('.field-note', (e) => e.textContent).catch(() => null);
log('payment fallback note:', note);
check('archived last-used method falls back visibly', !!note && note.includes('archived'));
await page.screenshot({ path: `${out}/p2-log-fallback.png`, fullPage: true });
log('ERRORS:', errors);
await browser.close();
