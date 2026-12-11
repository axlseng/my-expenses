import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setClock } from '../src/lib/clock';
import { archivePaymentMethod } from '../src/services/labels';
import { addFavourite, deleteFavourite, favouriteProblem, listFavourites, logFavourite, reorderFavourites, updateFavourite, } from '../src/services/favourites';
import { freshDb, sg } from './helpers';
beforeEach(() => setClock(() => sg(2026, 12, 9, 8, 15)));
afterEach(() => setClock(undefined));
describe('favourites', () => {
    it('adding creates no expense; confirming logs exactly one, today, and the template stays', async () => {
        const { db, cats, pms } = await freshDb();
        const f = await addFavourite(db, { name: 'MRT', amountCents: 220, categoryId: cats[2].id, paymentMethodId: pms[0].id, remarks: 'MRT' });
        expect(await db.transactions.count()).toBe(0);
        const r = await logFavourite(db, f.id, 'draft-x');
        const again = await logFavourite(db, f.id, 'draft-x'); // double tap
        expect(again.status).toBe('already_saved');
        expect(await db.transactions.count()).toBe(1);
        expect(r.tx).toMatchObject({ amountCents: 220, transactionDate: '2026-12-09', source: 'favourite', favouriteId: f.id, remarks: 'MRT' });
        expect((await db.favourites.get(f.id)).amountCents).toBe(220);
    });
    it('editing or deleting a template leaves logged expenses alone', async () => {
        const { db, cats, pms } = await freshDb();
        const f = await addFavourite(db, { name: 'MRT', amountCents: 220, categoryId: cats[2].id, paymentMethodId: pms[0].id, remarks: '' });
        const r = await logFavourite(db, f.id, 'd1');
        await updateFavourite(db, f.id, { name: 'MRT', amountCents: 260, categoryId: cats[2].id, paymentMethodId: pms[0].id, remarks: '' });
        expect((await db.transactions.get(r.tx.id)).amountCents).toBe(220);
        await deleteFavourite(db, f.id);
        expect(await db.transactions.count()).toBe(1);
        expect(await db.favourites.count()).toBe(0);
    });
    it('reorders and appends', async () => {
        const { db, cats, pms } = await freshDb();
        const base = { amountCents: 100, categoryId: cats[0].id, paymentMethodId: pms[0].id, remarks: '' };
        const a = await addFavourite(db, { ...base, name: 'A' });
        const b = await addFavourite(db, { ...base, name: 'B' });
        const c = await addFavourite(db, { ...base, name: 'C' });
        await reorderFavourites(db, [c.id, a.id, b.id]);
        expect((await listFavourites(db)).map((f) => f.name)).toEqual(['C', 'A', 'B']);
        await addFavourite(db, { ...base, name: 'D' });
        expect((await listFavourites(db)).map((f) => f.name)).toEqual(['C', 'A', 'B', 'D']);
    });
    it('archived payment method flags the favourite and blocks confirming', async () => {
        const { db, cats, pms } = await freshDb();
        const f = await addFavourite(db, { name: 'Lunch', amountCents: 800, categoryId: cats[0].id, paymentMethodId: pms[1].id, remarks: '' });
        expect(await archivePaymentMethod(db, pms[1].id)).toBe(1);
        const p = (await db.paymentMethods.toArray()).map((x) => [x.id, x]);
        const c = (await db.categories.toArray()).map((x) => [x.id, x]);
        expect(favouriteProblem(f, { categories: new Map(c), paymentMethods: new Map(p) })).toMatch(/archived/);
        await expect(logFavourite(db, f.id, 'd2')).rejects.toThrow(/archived/);
        expect(await db.transactions.count()).toBe(0);
    });
    it('requires a name and a valid amount', async () => {
        const { db, cats, pms } = await freshDb();
        await expect(addFavourite(db, { name: ' ', amountCents: 100, categoryId: cats[0].id, paymentMethodId: pms[0].id, remarks: '' })).rejects.toThrow(/name/);
        await expect(addFavourite(db, { name: 'x', amountCents: 0, categoryId: cats[0].id, paymentMethodId: pms[0].id, remarks: '' })).rejects.toThrow(/amount/);
    });
});
