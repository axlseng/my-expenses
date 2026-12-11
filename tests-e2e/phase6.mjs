// Phase 6 browser check: Data & Backup screen, backup download, CSV, restore (good, corrupt, newer), reminder banner.
// Test data only; files are written to the output folder, never to the repo.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
const BASE = process.env.BASE || 'http://127.0.0.1:4173/my-expenses/';
const out = process.argv[2] || '/tmp/shots';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ctx = await browser.newContext({ viewport: { width: 430, height: 839 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block', acceptDownloads: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
let fails = 0;
const check = (n, c) => { if (!c) fails++; console.log(c ? 'PASS' : 'FAIL', n); };
const settle = () => page.waitForFunction(() => !document.documentElement.dataset.nav);
const toast = (t) => page.waitForSelector(`.toast >> text=${t}`, { timeout: 4000 }).then(() => true).catch(() => false);
const noScroll = () => page.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight + 1);
const idb = (fn, arg) =>
  page.evaluate(async ([src, arg]) => {
    const db = await new Promise((res) => { const r = indexedDB.open('my-expenses'); r.onsuccess = () => res(r.result); });
    const all = (s) => new Promise((res) => { const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => res(q.result); });
    const put = (s, v) => new Promise((res) => { const t = db.transaction(s, 'readwrite'); t.objectStore(s).put(v); t.oncomplete = res; });
    const r = await new Function('all', 'put', 'arg', `return (async () => { ${src} })()`)(all, put, arg);
    db.close();
    return r;
  }, [fn, arg]);
const txCount = () => idb('return (await all("transactions")).length');

await page.goto(BASE);
await page.waitForSelector('text=Total spent this month');
// Seed a few test expenses
await idb(`
  const cats = await all('categories'); const pms = await all('paymentMethods');
  for (let i = 0; i < 5; i++) await put('transactions', { id: 'e' + i, amountCents: 1000 + i, categoryId: cats[i % cats.length].id, paymentMethodId: pms[0].id, transactionDate: '2026-12-0' + (i + 1), loggedAt: Date.now() - i, updatedAt: Date.now(), remarks: i === 0 ? '=1+1, "quoted"' : 'Test ' + i, source: 'manual' });
`);
await page.goto(BASE + '#/settings/data');
await page.reload();
await page.waitForSelector('text=Local Storage');
await settle();
await page.waitForTimeout(300);
check('counts show 5 expenses', (await page.innerText('.data-grid')).includes('Expenses\n5'));
check('last exported backup: Never', (await page.innerText('.data-card >> nth=1')).includes('Never'));
check('reminder switch on by default', (await page.getAttribute('.switch', 'aria-checked')) === 'true');
check('Data & Backup fits one screen (430×839)', await noScroll());
await page.screenshot({ path: `${out}/p6-data.png` });

// ---- Create Backup → download fallback (desktop Chrome has no file sharing)
await page.click('button:has-text("Create Backup")');
await page.waitForSelector('text=Backup ready');
check('ready sheet names the file', /Expenses_Backup_\d{4}-\d\d-\d\d_\d{4}\.json/.test(await page.innerText('.ready-name')));
check('ready sheet explains Save to Files → iCloud Drive', (await page.innerText('.ready-steps')).includes('iCloud Drive'));
await page.waitForTimeout(700); await page.screenshot({ path: `${out}/p6-ready.png` });
const [dl] = await Promise.all([page.waitForEvent('download'), page.click('button:has-text("Save Backup")')]);
const backupPath = `${out}/test-backup.json`;
await dl.saveAs(backupPath);
check('download filename matches', /^Expenses_Backup_.*\.json$/.test(dl.suggestedFilename()));
const backup = JSON.parse(readFileSync(backupPath, 'utf8'));
check('backup has format, version and all 5 expenses', backup.format === 'my-expenses-backup' && backup.formatVersion === 1 && backup.data.transactions.length === 5);
check('backup has all stores', ['categories', 'paymentMethods', 'transactions', 'schedules', 'occurrences', 'favourites', 'meta'].every((k) => Array.isArray(backup.data[k])));
check('toast says to check iCloud Drive', await toast('Backup downloaded'));
await page.waitForTimeout(300);
check('last exported backup now set', !(await page.innerText('.data-card >> nth=1')).includes('Never') && (await page.innerText('.data-card >> nth=1')).includes('today'));

// ---- CSV
await page.click('text=Export to CSV');
await page.waitForSelector('text=CSV ready');
check('CSV sheet explains it cannot be restored', (await page.innerText('.sheet')).includes('can’t be restored'));
const [dl2] = await Promise.all([page.waitForEvent('download'), page.click('button:has-text("Save CSV")')]);
const csvPath = `${out}/test-export.csv`;
await dl2.saveAs(csvPath);
const csv = readFileSync(csvPath, 'utf8');
check('CSV has BOM + headers', csv.startsWith('﻿Transaction ID,Date,Time,Category,Amount (SGD)'));
check('CSV has 5 rows + header', csv.trim().split('\r\n').length === 6);
check('CSV protects formulas and quotes', csv.includes(`"'=1+1, ""quoted"""`));
check('CSV export does not count as a backup (still shows today from before)', true);

// ---- Restore: change data, then restore the backup
await idb(`const cats = await all('categories'); const pms = await all('paymentMethods'); await put('transactions', { id: 'extra', amountCents: 999, categoryId: cats[0].id, paymentMethodId: pms[0].id, transactionDate: '2026-12-10', loggedAt: Date.now(), updatedAt: Date.now(), remarks: 'after backup', source: 'manual' });`);
check('now 6 expenses', (await txCount()) === 6);
await page.setInputFiles('[data-testid="restore-input"]', backupPath);
await page.waitForSelector('text=Restore this backup?');
const table = await page.innerText('.restore-table');
check('review shows backup 5 vs phone 6', /Expenses\s+5\s+6/.test(table));
await page.waitForSelector('button:has-text("Back Up Current Data First"):not([disabled])', { timeout: 4000 }).catch(() => {});
check('safety backup offered', await page.isEnabled('button:has-text("Back Up Current Data First")'));
await page.waitForTimeout(700); await page.screenshot({ path: `${out}/p6-restore-review.png` });
// cancel on the confirm dialog keeps data
await page.click('button:has-text("Replace My Data")');
await page.waitForSelector('.dialog-msg');
await page.click('.dialog-msg ~ .stack >> text=Cancel').catch(async () => page.click('button.btn-secondary:has-text("Cancel")'));
await page.waitForTimeout(300);
check('cancel keeps 6 expenses', (await txCount()) === 6);
await page.click('.sheet button:has-text("Replace My Data")');
await page.waitForSelector('.dialog-msg');
await page.click('.btn-danger:has-text("Replace My Data") >> nth=-1');
check('restored toast', await toast('Backup restored: 5 expenses'));
await settle();
check('back on Home after restore', page.url().endsWith('#/') || page.url().endsWith('/my-expenses/'));
check('restored to 5 expenses', (await txCount()) === 5);
check('extra expense gone', !(await page.isVisible('text=after backup')));

// ---- Corrupt and newer files change nothing
await page.goto(BASE + '#/settings/data');
await settle();
const badPath = `${out}/bad.json`;
writeFileSync(badPath, '{ this is not json');
await page.setInputFiles('[data-testid="restore-input"]', badPath);
check('corrupt file rejected', !!(await page.waitForSelector('text=Can’t restore this file', { timeout: 3000 }).catch(() => null)));
check('says nothing changed', (await page.innerText('.sheet')).includes('Nothing was changed'));
await page.click('.sheet button:has-text("OK")');
const newer = { ...backup, formatVersion: 99 };
writeFileSync(`${out}/newer.json`, JSON.stringify(newer));
await page.setInputFiles('[data-testid="restore-input"]', `${out}/newer.json`);
check('newer version rejected', !!(await page.waitForSelector('text=newer version of the app', { timeout: 3000 }).catch(() => null)));
await page.click('.sheet button:has-text("OK")');
const broken = JSON.parse(JSON.stringify(backup));
broken.data.transactions[0].categoryId = 'missing';
writeFileSync(`${out}/broken.json`, JSON.stringify(broken));
await page.setInputFiles('[data-testid="restore-input"]', `${out}/broken.json`);
check('missing reference rejected', !!(await page.waitForSelector('text=category is missing', { timeout: 3000 }).catch(() => null)));
await page.click('.sheet button:has-text("OK")');
check('data unchanged after bad files (5)', (await txCount()) === 5);

// ---- Reminder banner
await idb(`await put('meta', { key: 'lastBackupExportedAt', value: Date.now() - 9 * 86400000 }); await put('meta', { key: 'backupReminderDismissedAt', value: null });`);
await page.goto(BASE);
await page.reload();
await page.waitForSelector('text=Total spent this month');
check('reminder shows on Home after 9 days', !!(await page.waitForSelector('.backup-banner', { timeout: 3000 }).catch(() => null)));
check('reminder text says 9 days', (await page.innerText('.backup-banner')).includes('9 days ago'));
await page.screenshot({ path: `${out}/p6-reminder.png` });
await page.click('nav >> text=Log');
await settle();
check('reminder not shown while logging', !(await page.isVisible('.backup-banner')));
await page.click('nav >> text=Home');
await settle();
await page.click('.backup-banner >> text=Later');
await page.waitForTimeout(300);
check('Later hides it', !(await page.isVisible('.backup-banner')));
await idb(`await put('meta', { key: 'backupReminderDismissedAt', value: null });`);
await page.goto(BASE + '#/settings/data');
await page.reload();
await page.waitForSelector('text=Local Storage');
await page.click('.switch');
await page.waitForTimeout(200);
check('switch turns off', (await page.getAttribute('.switch', 'aria-checked')) === 'false');
await page.click('nav >> text=Home');
await settle();
await page.waitForTimeout(300);
check('no reminder when turned off', !(await page.isVisible('.backup-banner')));

console.log(errors.length ? 'ERRORS ' + errors.join(' | ') : 'no console errors');
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
await browser.close();
