import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getMeta } from '../src/db/meta';
import { setClock } from '../src/lib/clock';
import { archivePaymentMethod } from '../src/services/labels';
import { createTransaction, deleteTransaction, restoreTransaction, updateTransaction, } from '../src/services/transactions';
import { freshDb, sg } from './helpers';
beforeEach(() => setClock(() => sg(2026, 12, 13, 13, 24)));
afterEach(() => setClock(undefined));
describe('creating expenses', () => {
    it('logs S$8.50 Food with remarks as exactly one record', async () => {
        const { db, cats, pms } = await freshDb();
        const food = cats[0];
        const r = await createTransaction(db, 'draft-1', {
            amountCents: 850,
            categoryId: food.id,
            paymentMethodId: pms[0].id,
            transactionDate: '2026-12-13',
            remarks: '  Lunch ',
        });
        expect(r.status).toBe('created');
        const all = await db.transactions.toArray();
        expect(all).toHaveLength(1);
        expect(all[0]).toMatchObject({ amountCents: 850, remarks: 'Lunch', source: 'manual', loggedAt: sg(2026, 12, 13, 13, 24) });
    });
    it('double submit of the same draft stores only one record', async () => {
        const { db, cats, pms } = await freshDb();
        const input = { amountCents: 100, categoryId: cats[0].id, paymentMethodId: pms[0].id, transactionDate: '2026-12-13', remarks: '' };
        const results = await Promise.all([
            createTransaction(db, 'same', input),
            createTransaction(db, 'same', input),
            createTransaction(db, 'same', input),
        ]);
        expect(await db.transactions.count()).toBe(1);
        expect(results.filter((r) => r.status === 'created')).toHaveLength(1);
    });
    it.each([
        [{ amountCents: 0 }, /more than/],
        [{ amountCents: -5 }, /more than/],
        [{ amountCents: 1.5 }, /more than/],
        [{ amountCents: 10_000_000 }, /too large/],
        [{ transactionDate: '2026-12-14' }, /future/],
        [{ transactionDate: '2026-02-30' }, /valid date/],
        [{ categoryId: 'nope' }, /category/],
        [{ paymentMethodId: 'nope' }, /payment/],
    ])('rejects invalid input %j', async (patch, msg) => {
        const { db, cats, pms } = await freshDb();
        const base = { amountCents: 100, categoryId: cats[0].id, paymentMethodId: pms[0].id, transactionDate: '2026-12-13', remarks: '' };
        await expect(createTransaction(db, 'x', { ...base, ...patch })).rejects.toThrow(msg);
        expect(await db.transactions.count()).toBe(0);
    });
    it('rejects an archived payment method for new logs', async () => {
        const { db, cats, pms } = await freshDb();
        await archivePaymentMethod(db, pms[1].id);
        await expect(createTransaction(db, 'x', { amountCents: 100, categoryId: cats[0].id, paymentMethodId: pms[1].id, transactionDate: '2026-12-13', remarks: '' })).rejects.toThrow(/archived/);
    });
    it('remembers the last used payment method and extends tracking start when back-dated', async () => {
        const { db, cats, pms } = await freshDb();
        await createTransaction(db, 'a', { amountCents: 100, categoryId: cats[0].id, paymentMethodId: pms[1].id, transactionDate: '2026-11-20', transactionTime: '09:00', remarks: '' });
        expect(await getMeta(db, 'lastPaymentMethodId')).toBe(pms[1].id);
        expect(await getMeta(db, 'trackingStartDate')).toBe('2026-11-20');
    });
});
describe('editing and deleting', () => {
    it('edit keeps the same id and original logging time', async () => {
        const { db, cats, pms } = await freshDb();
        await createTransaction(db, 't', { amountCents: 8000, categoryId: cats[0].id, paymentMethodId: pms[0].id, transactionDate: '2026-12-13', remarks: '' });
        setClock(() => sg(2026, 12, 14, 9, 0));
        const u = await updateTransaction(db, 't', { amountCents: 2000, categoryId: cats[2].id, paymentMethodId: pms[1].id, transactionDate: '2026-12-10', transactionTime: '19:45', remarks: 'refund partly' });
        expect(u.id).toBe('t');
        expect(u.loggedAt).toBe(sg(2026, 12, 13, 13, 24));
        expect(u.updatedAt).toBe(sg(2026, 12, 14, 9, 0));
        expect(u.transactionTime).toBe('19:45');
        expect(await db.transactions.count()).toBe(1);
        expect((await db.transactions.get('t')).amountCents).toBe(2000);
    });
    it('keeps an already-assigned archived payment method when editing', async () => {
        const { db, cats, pms } = await freshDb();
        await createTransaction(db, 't', { amountCents: 500, categoryId: cats[0].id, paymentMethodId: pms[1].id, transactionDate: '2026-12-13', remarks: '' });
        await archivePaymentMethod(db, pms[1].id);
        await expect(updateTransaction(db, 't', { amountCents: 600, categoryId: cats[0].id, paymentMethodId: pms[1].id, transactionDate: '2026-12-13', transactionTime: '13:24', remarks: '' })).resolves.toBeTruthy();
    });
    it('delete then undo restores the exact record', async () => {
        const { db, cats, pms } = await freshDb();
        await createTransaction(db, 't', { amountCents: 850, categoryId: cats[0].id, paymentMethodId: pms[0].id, transactionDate: '2026-12-13', remarks: 'Lunch' });
        const before = await db.transactions.get('t');
        const removed = await deleteTransaction(db, 't');
        expect(await db.transactions.count()).toBe(0);
        await restoreTransaction(db, removed);
        expect(await db.transactions.get('t')).toEqual(before);
    });
});
describe('purchase time', () => {
    it('today uses the save time automatically', async () => {
        const { db, cats, pms } = await freshDb();
        const r = await createTransaction(db, 'a', { amountCents: 100, categoryId: cats[0].id, paymentMethodId: pms[0].id, transactionDate: '2026-12-13', remarks: '' });
        expect(r.tx.transactionTime).toBe('13:24');
    });
    it('a back-dated expense has an optional time', async () => {
        const { db, cats, pms } = await freshDb();
        const base = { amountCents: 100, categoryId: cats[0].id, paymentMethodId: pms[0].id, transactionDate: '2026-12-07', remarks: '' };
        const noTime = await createTransaction(db, 'b', base);
        expect(noTime.tx.transactionTime).toBeUndefined();
        await expect(createTransaction(db, 'a', { ...base, transactionTime: '25:00' })).rejects.toThrow(/valid time/);
        const r = await createTransaction(db, 'a', { ...base, transactionTime: '19:45' });
        expect(r.tx.transactionTime).toBe('19:45');
        expect(r.tx.loggedAt).toBe(sg(2026, 12, 13, 13, 24));
    });
    it('rejects a later time today', async () => {
        const { db, cats, pms } = await freshDb();
        await expect(createTransaction(db, 'a', { amountCents: 100, categoryId: cats[0].id, paymentMethodId: pms[0].id, transactionDate: '2026-12-13', transactionTime: '18:00', remarks: '' })).rejects.toThrow(/future/);
    });
});
describe('latest-first ordering', () => {
    it('orders by purchase date, then time, then logging order; edits re-sort', async () => {
        const { db, cats, pms } = await freshDb();
        const { latestTransactions } = await import('../src/services/ordering');
        const add = async (id, date, time, loggedH) => {
            setClock(() => sg(2026, 12, 13, loggedH, 0));
            await createTransaction(db, id, { amountCents: 100, categoryId: cats[0].id, paymentMethodId: pms[0].id, transactionDate: date, transactionTime: time, remarks: '' });
        };
        await add('a', '2026-12-13', '08:00', 9); // today 8am
        await add('b', '2026-12-12', '20:00', 10); // yesterday 8pm
        await add('c', '2026-12-13', null, 11); // today, no time given -> uses save time 11:00
        await add('d', '2026-12-10', null, 12); // older, no time
        await add('e', '2026-12-10', null, 13); // same day, logged later
        await add('f', '2026-12-11', '07:00', 14);
        setClock(() => sg(2026, 12, 13, 15, 0));
        expect((await latestTransactions(db, 5)).map((t) => t.id)).toEqual(['c', 'a', 'b', 'f', 'e']);
        // Move the newest back to last week: it must drop down the list.
        await updateTransaction(db, 'c', { amountCents: 100, categoryId: cats[0].id, paymentMethodId: pms[0].id, transactionDate: '2026-12-09', transactionTime: null, remarks: '' });
        expect((await latestTransactions(db, 6)).map((t) => t.id)).toEqual(['a', 'b', 'f', 'e', 'd', 'c']);
    });
});
