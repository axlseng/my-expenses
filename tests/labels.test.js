import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { listCategories, listPaymentMethods } from '../src/db/queries';
import { setClock } from '../src/lib/clock';
import { addCategory, addPaymentMethod, archiveCategory, deleteCategory, deletePaymentMethod, moveAndDeleteCategory, renamePaymentMethod, reorderCategories, restoreCategory, updateCategory, } from '../src/services/labels';
import { createTransaction } from '../src/services/transactions';
import { freshDb, sg } from './helpers';
beforeEach(() => setClock(() => sg(2026, 12, 13)));
afterEach(() => setClock(undefined));
const names = async (db) => (await listCategories(db)).active.map((c) => c.name);
describe('categories', () => {
    it('adds to the end and rejects duplicate names (case/whitespace)', async () => {
        const { db } = await freshDb();
        await addCategory(db, { name: 'Groceries', emoji: '🛒', colour: '#8EAE72' });
        await addCategory(db, { name: 'Bills', emoji: '🧾', colour: '#8298A9' });
        expect(await names(db)).toEqual(['Food', 'Entertainment', 'Transport', 'Shopping', 'Groceries', 'Bills']);
        await expect(addCategory(db, { name: '  food ', emoji: '🍔', colour: '#7796C9' })).rejects.toThrow(/already exists/);
        await expect(addCategory(db, { name: '   ', emoji: '🍔', colour: '#7796C9' })).rejects.toThrow(/name/);
        await expect(addCategory(db, { name: 'X', emoji: '🍔', colour: 'red' })).rejects.toThrow(/colour/);
    });
    it('rejects names clashing with archived categories too', async () => {
        const { db, cats } = await freshDb();
        await archiveCategory(db, cats[3].id);
        await expect(addCategory(db, { name: 'SHOPPING', emoji: '🛍️', colour: '#87ADA0' })).rejects.toThrow(/archived/);
    });
    it('reorders: moving the 6th category to 3rd pushes the old 5th into More', async () => {
        const { db } = await freshDb();
        await addCategory(db, { name: 'Groceries', emoji: '🛒', colour: '#8EAE72' });
        await addCategory(db, { name: 'Bills', emoji: '🧾', colour: '#8298A9' });
        const ids = (await listCategories(db)).active.map((c) => c.id);
        const moved = [...ids];
        const [sixth] = moved.splice(5, 1);
        moved.splice(2, 0, sixth);
        await reorderCategories(db, moved);
        expect(await names(db)).toEqual(['Food', 'Entertainment', 'Bills', 'Transport', 'Shopping', 'Groceries']);
    });
    it('edit changes name/emoji/colour but never touches expenses', async () => {
        const { db, cats, pms } = await freshDb();
        await createTransaction(db, 't', { amountCents: 850, categoryId: cats[0].id, paymentMethodId: pms[0].id, transactionDate: '2026-12-13', remarks: '' });
        await updateCategory(db, cats[0].id, { name: 'Meals', emoji: '🍜', colour: '#65B4C1' });
        const tx = await db.transactions.get('t');
        expect(tx.amountCents).toBe(850);
        expect(tx.categoryId).toBe(cats[0].id);
        expect((await db.categories.get(cats[0].id)).name).toBe('Meals');
    });
    it('archive hides from active list; restore appends to the end', async () => {
        const { db, cats } = await freshDb();
        await archiveCategory(db, cats[0].id);
        expect(await names(db)).toEqual(['Entertainment', 'Transport', 'Shopping']);
        expect((await listCategories(db)).active.map((c) => c.sortOrder)).toEqual([0, 1, 2]);
        await restoreCategory(db, cats[0].id);
        expect(await names(db)).toEqual(['Entertainment', 'Transport', 'Shopping', 'Food']);
    });
    it('starter categories can be deleted when unused', async () => {
        const { db, cats } = await freshDb();
        for (const c of cats)
            await deleteCategory(db, c.id);
        expect(await db.categories.count()).toBe(0);
    });
    it('refuses to delete a used category; move-and-delete reassigns atomically', async () => {
        const { db, cats, pms } = await freshDb();
        for (let i = 0; i < 3; i++) {
            await createTransaction(db, `t${i}`, { amountCents: 100 + i, categoryId: cats[1].id, paymentMethodId: pms[0].id, transactionDate: '2026-12-13', remarks: '' });
        }
        await expect(deleteCategory(db, cats[1].id)).rejects.toThrow(/still used/);
        expect(await db.transactions.count()).toBe(3);
        const moved = await moveAndDeleteCategory(db, cats[1].id, cats[0].id);
        expect(moved).toBe(3);
        const txs = await db.transactions.toArray();
        expect(txs.every((t) => t.categoryId === cats[0].id)).toBe(true);
        expect(txs.map((t) => t.amountCents).sort()).toEqual([100, 101, 102]);
        expect(await db.categories.get(cats[1].id)).toBeUndefined();
    });
});
describe('payment methods', () => {
    it('adds, renames, rejects duplicates, and blocks deleting a used method', async () => {
        const { db, cats, pms } = await freshDb();
        const uob = await addPaymentMethod(db, "UOB Lady's Card");
        expect((await listPaymentMethods(db)).active.map((p) => p.name)).toEqual(['Credit Card', 'Cash', "UOB Lady's Card"]);
        await expect(addPaymentMethod(db, " uob lady's   card ")).rejects.toThrow(/already exists/);
        await renamePaymentMethod(db, uob.id, "UOB Lady's");
        await createTransaction(db, 't', { amountCents: 100, categoryId: cats[0].id, paymentMethodId: uob.id, transactionDate: '2026-12-13', remarks: '' });
        await expect(deletePaymentMethod(db, uob.id)).rejects.toThrow(/Archive it instead/);
        await deletePaymentMethod(db, pms[1].id); // unused starter "Cash"
        expect((await listPaymentMethods(db)).active.map((p) => p.name)).toEqual(['Credit Card', "UOB Lady's"]);
    });
});
