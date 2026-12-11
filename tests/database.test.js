import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { ExpensesDB } from '../src/db/database';
import { getMeta } from '../src/db/meta';
import { listCategories, listPaymentMethods } from '../src/db/queries';
import { setClock } from '../src/lib/clock';
let n = 0;
const freshName = () => `test-db-${Date.now()}-${n++}`;
afterEach(() => setClock(undefined));
describe('database initialisation', () => {
    it('seeds starter labels only, exactly once, with no transactions', async () => {
        setClock(() => Date.UTC(2026, 11, 13, 2, 0)); // 10:00 SGT 13 Dec 2026
        const name = freshName();
        const db = new ExpensesDB(name);
        await db.open();
        const cats = await listCategories(db);
        expect(cats.active.map((c) => c.name)).toEqual(['Food', 'Entertainment', 'Transport', 'Shopping']);
        const pms = await listPaymentMethods(db);
        expect(pms.active.map((p) => p.name)).toEqual(['Credit Card', 'Cash']);
        expect(await db.transactions.count()).toBe(0);
        expect(await db.schedules.count()).toBe(0);
        expect(await db.favourites.count()).toBe(0);
        expect(await getMeta(db, 'trackingStartDate')).toBe('2026-12-13');
        expect(await getMeta(db, 'lastPaymentMethodId')).toBe(pms.active[0].id);
        expect(await getMeta(db, 'lastBackupExportedAt')).toBeNull();
        // User deletes every starter label; reopening must NOT re-seed them.
        await db.categories.clear();
        await db.paymentMethods.clear();
        db.close();
        const again = new ExpensesDB(name);
        await again.open();
        expect(await again.categories.count()).toBe(0);
        expect(await again.paymentMethods.count()).toBe(0);
        again.close();
    });
    it('keeps existing data when reopened', async () => {
        const name = freshName();
        const db = new ExpensesDB(name);
        await db.open();
        const cat = (await listCategories(db)).active[0];
        const pm = (await listPaymentMethods(db)).active[0];
        await db.transactions.add({
            id: 't1',
            amountCents: 850,
            categoryId: cat.id,
            paymentMethodId: pm.id,
            transactionDate: '2026-12-13',
            loggedAt: 1,
            updatedAt: 1,
            remarks: 'Lunch',
            source: 'manual',
        });
        db.close();
        const again = new ExpensesDB(name);
        await again.open();
        expect(await again.transactions.count()).toBe(1);
        expect(await again.categories.count()).toBe(4);
        again.close();
    });
    it('rejects a second record with the same id (duplicate save protection)', async () => {
        const db = new ExpensesDB(freshName());
        await db.open();
        const t = {
            id: 'same-id',
            amountCents: 100,
            categoryId: 'c',
            paymentMethodId: 'p',
            transactionDate: '2026-12-13',
            loggedAt: 1,
            updatedAt: 1,
            remarks: '',
            source: 'manual',
        };
        await db.transactions.add(t);
        await expect(db.transactions.add(t)).rejects.toThrow();
        expect(await db.transactions.count()).toBe(1);
        db.close();
    });
    it('enforces one generated transaction per recurring occurrence key', async () => {
        const db = new ExpensesDB(freshName());
        await db.open();
        const base = {
            amountCents: 9000,
            categoryId: 'c',
            paymentMethodId: 'p',
            transactionDate: '2027-01-01',
            loggedAt: 1,
            updatedAt: 1,
            remarks: '',
            source: 'recurring',
            scheduleId: 's1',
            occurrenceKey: 's1|2027-01',
        };
        await db.transactions.add({ ...base, id: 'a' });
        await expect(db.transactions.add({ ...base, id: 'b' })).rejects.toThrow();
        // Ordinary transactions without a key are unaffected by the unique index.
        await db.transactions.add({ ...base, id: 'c', source: 'manual', occurrenceKey: undefined, scheduleId: undefined });
        await db.transactions.add({ ...base, id: 'd', source: 'manual', occurrenceKey: undefined, scheduleId: undefined });
        expect(await db.transactions.count()).toBe(3);
        db.close();
    });
});
