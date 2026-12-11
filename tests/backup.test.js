import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getMeta } from '../src/db/meta';
import { setClock } from '../src/lib/clock';
import { BackupError, backupFileName, createBackup, parseBackup, readSnapshot, restoreBackup } from '../src/services/backup';
import { reminderDue } from '../src/services/backupStatus';
import { buildCsv, csvField, protectFormula } from '../src/services/csv';
import { addFavourite } from '../src/services/favourites';
import { archiveCategory } from '../src/services/labels';
import { createSchedule, pauseSchedule, reconcileRecurring, resumeSchedule } from '../src/services/recurring';
import { createTransaction, deleteTransaction } from '../src/services/transactions';
import { freshDb, sg } from './helpers';
const at = (y, m, d, h = 9, mi = 41) => setClock(() => sg(y, m, d, h, mi));
beforeEach(() => at(2026, 12, 11));
afterEach(() => setClock(undefined));
/** A populated database covering every store and the tricky recurring states. */
async function populated() {
    const f = await freshDb();
    const { db, cats, pms } = f;
    at(2026, 10, 3);
    const gym = await createSchedule(db, { name: 'Gym', amountCents: 9000, categoryId: cats[0].id, paymentMethodId: pms[0].id, remarks: '', rule: 'custom', customDay: 5 });
    at(2026, 12, 11);
    await reconcileRecurring(db, '2026-12-11'); // Oct 5, Nov 5 and Dec 5 generated
    const gen = await db.transactions.filter((t) => t.source === 'recurring').toArray();
    expect(gen).toHaveLength(3);
    await deleteTransaction(db, gen.find((t) => t.transactionDate === '2026-11-05').id); // tombstone
    await pauseSchedule(db, gym.schedule.id);
    await resumeSchedule(db, gym.schedule.id);
    await createTransaction(db, 'd1', { amountCents: 850, categoryId: cats[1].id, paymentMethodId: pms[1].id, transactionDate: '2026-12-10', remarks: 'Kopi ☕, "large"\nwith milk' });
    await createTransaction(db, 'd2', { amountCents: 1200, categoryId: cats[2].id, paymentMethodId: pms[0].id, transactionDate: '2025-01-15', remarks: '=SUM(A1)' });
    await addFavourite(db, { name: 'MRT', amountCents: 210, categoryId: cats[2].id, paymentMethodId: pms[0].id, remarks: '' });
    await archiveCategory(db, cats[3].id);
    return f;
}
describe('backup file', () => {
    it('names files in Singapore time', () => {
        expect(backupFileName(sg(2026, 12, 11, 9, 41))).toBe('Expenses_Backup_2026-12-11_0941.json');
        expect(backupFileName(sg(2026, 12, 11, 23, 5), 'Export', 'csv')).toBe('Expenses_Export_2026-12-11_2305.csv');
    });
    it('includes every store, the ledger with tombstones, revisions, gaps and preferences', async () => {
        const { db } = await populated();
        const { file, json } = await createBackup(db, '0.6.0');
        expect(file.format).toBe('my-expenses-backup');
        expect(file.formatVersion).toBe(1);
        expect(file.data.transactions).toHaveLength(4); // Oct + Dec generated + 2 manual
        expect(file.data.occurrences.map((o) => o.status).sort()).toEqual(['deleted', 'generated', 'generated']);
        expect(file.data.schedules[0].gaps.length).toBeGreaterThan(0);
        expect(file.data.categories.some((c) => c.archived)).toBe(true);
        expect(file.data.favourites).toHaveLength(1);
        expect(file.data.meta.map((m) => m.key)).toContain('trackingStartDate');
        expect(JSON.parse(json).data.transactions).toHaveLength(4);
    });
});
describe('round trip', () => {
    it('restores into a clean separate database with identical records, then catches up once', async () => {
        const { db } = await populated();
        const { json } = await createBackup(db, '0.6.0');
        const before = await readSnapshot(db);
        const target = (await freshDb()).db;
        const parsed = parseBackup(json);
        await restoreBackup(target, parsed);
        const after = await readSnapshot(target);
        const byId = (a) => [...a].sort((x, y) => (x.id < y.id ? -1 : 1));
        expect(byId(after.transactions)).toEqual(byId(before.transactions));
        expect(byId(after.categories)).toEqual(byId(before.categories));
        expect(byId(after.paymentMethods)).toEqual(byId(before.paymentMethods));
        expect(byId(after.schedules)).toEqual(byId(before.schedules));
        expect(byId(after.favourites)).toEqual(byId(before.favourites));
        expect([...after.occurrences].sort((a, b) => (a.key < b.key ? -1 : 1))).toEqual([...before.occurrences].sort((a, b) => (a.key < b.key ? -1 : 1)));
        expect(await getMeta(target, 'trackingStartDate')).toBe(await getMeta(db, 'trackingStartDate'));
        expect(await getMeta(target, 'lastBackupExportedAt')).toBe(parsed.exportedAtMs);
        // the deleted November occurrence never comes back; nothing duplicated
        expect((await reconcileRecurring(target, '2026-12-11')).generated).toHaveLength(0);
        // a month later, exactly one new occurrence
        at(2027, 1, 6);
        expect((await reconcileRecurring(target, '2027-01-06')).generated).toHaveLength(1);
        expect((await reconcileRecurring(target, '2027-01-06')).generated).toHaveLength(0);
    });
    it('restores over existing data and does not seed defaults', async () => {
        const { db } = await populated();
        const { json } = await createBackup(db, '0.6.0');
        const { db: other } = await freshDb();
        await createTransaction(other, 'x', { amountCents: 100, categoryId: (await other.categories.toArray())[0].id, paymentMethodId: (await other.paymentMethods.toArray())[0].id, transactionDate: '2026-12-01', remarks: 'old' });
        await restoreBackup(other, parseBackup(json));
        expect(await other.transactions.count()).toBe(4);
        expect(await other.transactions.filter((t) => t.remarks === 'old').count()).toBe(0);
        expect(await other.categories.count()).toBe(4);
    });
});
describe('validation never touches data', () => {
    async function expectRejected(mutate, msg) {
        const { db } = await populated();
        const { json } = await createBackup(db, '0.6.0');
        const f = JSON.parse(json);
        mutate(f);
        expect(() => parseBackup(JSON.stringify(f))).toThrow(msg);
    }
    it('rejects non-JSON and other files', () => {
        expect(() => parseBackup('not json {')).toThrow(BackupError);
        expect(() => parseBackup('{"hello":1}')).toThrow(/isn’t a My Expenses backup/);
    });
    it('rejects newer versions', () => expectRejected((f) => (f.formatVersion = 99), /newer version/));
    it('rejects missing references', () => expectRejected((f) => (f.data.transactions[0].categoryId = 'nope'), /category is missing/));
    it('rejects duplicate IDs', () => expectRejected((f) => f.data.transactions.push({ ...f.data.transactions[0] }), /appears twice/));
    it('rejects bad amounts', () => expectRejected((f) => (f.data.transactions[0].amountCents = -5), /amount out of range/));
    it('rejects fractional cents', () => expectRejected((f) => (f.data.transactions[0].amountCents = 10.5), /amount out of range/));
    it('rejects bad dates', () => expectRejected((f) => (f.data.transactions[0].transactionDate = '2026-02-30'), /bad date/));
    it('rejects bad colours', () => expectRejected((f) => (f.data.categories[0].colour = 'red'), /bad colour/));
    it('rejects a generated ledger entry without its expense', () => expectRejected((f) => (f.data.transactions = f.data.transactions.filter((t) => t.source !== 'recurring')), /expense is missing/));
    it('rejects a missing list', () => expectRejected((f) => delete f.data.favourites, /no favourites list/));
    it('a failure midway through restore keeps the previous data intact', async () => {
        const { db } = await populated();
        const backup = parseBackup((await createBackup(db, '0.6.0')).json);
        const { db: other } = await freshDb();
        await createTransaction(other, 'keep', { amountCents: 100, categoryId: (await other.categories.toArray())[0].id, paymentMethodId: (await other.paymentMethods.toArray())[0].id, transactionDate: '2026-12-01', remarks: 'keep me' });
        const snap = await readSnapshot(other);
        await expect(restoreBackup(other, backup, { failAfterClear: true })).rejects.toThrow();
        expect(await readSnapshot(other)).toEqual(snap);
    });
    it('repairs a last-used payment method that no longer exists', async () => {
        const { db } = await populated();
        const f = JSON.parse((await createBackup(db, '0.6.0')).json);
        f.data.meta = f.data.meta.map((m) => (m.key === 'lastPaymentMethodId' ? { ...m, value: 'gone' } : m));
        const parsed = parseBackup(JSON.stringify(f));
        expect(parsed.data.meta.find((m) => m.key === 'lastPaymentMethodId').value).toBe(f.data.paymentMethods.find((p) => !p.archived && p.sortOrder === 0).id);
    });
});
describe('CSV', () => {
    it('quotes, protects formulas, includes all months and archived labels, newest first', async () => {
        const { db } = await populated();
        const snap = await readSnapshot(db);
        const csv = buildCsv(snap.transactions, snap.categories, snap.paymentMethods, snap.schedules);
        expect(csv.startsWith('﻿Transaction ID,Date,Time,Category,Amount (SGD)')).toBe(true);
        const lines = csv.split('\r\n');
        expect(lines.filter((l) => /^[0-9a-z-]+,\d{4}-/.test(l))).toHaveLength(4); // 4 rows (one remark spans lines inside quotes)
        expect(csv).toContain('"Kopi ☕, ""large"" with milk"');
        expect(csv).toContain(",'=SUM(A1),");
        expect(csv).toContain(',8.50,');
        expect(csv).toContain('2025-01-15'); // older than 13 months still exported
        expect(csv).toContain('Recurring,Gym,');
        expect(csv.indexOf('2026-12-10')).toBeLessThan(csv.indexOf('2025-01-15'));
    });
    it('helpers', () => {
        expect(protectFormula('+65 9123')).toBe("'+65 9123");
        expect(protectFormula('-5')).toBe("'-5");
        expect(protectFormula('@home')).toBe("'@home");
        expect(protectFormula('Lunch')).toBe('Lunch');
        expect(csvField('a,b')).toBe('"a,b"');
        expect(csvField('plain')).toBe('plain');
        expect(csvField('a\nb')).toBe('"a\nb"');
    });
    it('labels archived categories', async () => {
        const { db, cats, pms } = await freshDb();
        await createTransaction(db, 'z', { amountCents: 500, categoryId: cats[3].id, paymentMethodId: pms[0].id, transactionDate: '2026-12-01', remarks: '' });
        await archiveCategory(db, cats[3].id);
        const s = await readSnapshot(db);
        expect(buildCsv(s.transactions, s.categories, s.paymentMethods, s.schedules)).toContain('Shopping (archived)');
    });
});
describe('reminder', () => {
    const D = 86_400_000;
    const t = sg(2026, 12, 20);
    it('due after 7 days without a backup, or 7 days after first use with none', () => {
        expect(reminderDue({ reminderEnabled: true, lastExportedAt: t - 8 * D, firstUseAt: t - 30 * D, dismissedAt: null }, t)).toBe(true);
        expect(reminderDue({ reminderEnabled: true, lastExportedAt: t - 6 * D, firstUseAt: t - 30 * D, dismissedAt: null }, t)).toBe(false);
        expect(reminderDue({ reminderEnabled: true, lastExportedAt: null, firstUseAt: t - 8 * D, dismissedAt: null }, t)).toBe(true);
        expect(reminderDue({ reminderEnabled: true, lastExportedAt: null, firstUseAt: t - 2 * D, dismissedAt: null }, t)).toBe(false);
    });
    it('respects the toggle and Later', () => {
        expect(reminderDue({ reminderEnabled: false, lastExportedAt: null, firstUseAt: t - 30 * D, dismissedAt: null }, t)).toBe(false);
        expect(reminderDue({ reminderEnabled: true, lastExportedAt: null, firstUseAt: t - 30 * D, dismissedAt: t - 2 * D }, t)).toBe(false);
        expect(reminderDue({ reminderEnabled: true, lastExportedAt: null, firstUseAt: t - 30 * D, dismissedAt: t - 8 * D }, t)).toBe(true);
    });
});
