import { now } from '../lib/clock';
import { today as todaySG } from '../lib/dates';
import { newId } from '../lib/ids';
import { UserError } from './errors';
import { checkAmount, cleanRemarks, createTransaction } from './transactions';
export const MAX_FAVOURITE_NAME = 60;
function clean(input) {
    const name = input.name.replace(/\s+/g, ' ').trim();
    if (!name)
        throw new UserError('Give this favourite a name');
    if (name.length > MAX_FAVOURITE_NAME)
        throw new UserError(`Name is too long (max ${MAX_FAVOURITE_NAME} characters)`);
    checkAmount(input.amountCents);
    return { ...input, name, remarks: cleanRemarks(input.remarks) };
}
async function checkRefs(db, input) {
    const [cat, pm] = await Promise.all([db.categories.get(input.categoryId), db.paymentMethods.get(input.paymentMethodId)]);
    if (!cat)
        throw new UserError('Choose a category');
    if (cat.archived)
        throw new UserError(`“${cat.name}” is archived. Choose another category.`);
    if (!pm)
        throw new UserError('Choose a payment method');
    if (pm.archived)
        throw new UserError(`“${pm.name}” is archived. Choose another payment method.`);
}
export async function listFavourites(db) {
    return db.favourites.orderBy('sortOrder').toArray();
}
/** Adds at the end of the list. No expense is created. */
export async function addFavourite(db, raw) {
    const input = clean(raw);
    return db.transaction('rw', [db.favourites, db.categories, db.paymentMethods], async () => {
        await checkRefs(db, input);
        const all = await db.favourites.toArray();
        const t = now();
        const f = { id: newId(), ...input, sortOrder: all.reduce((m, x) => Math.max(m, x.sortOrder), -1) + 1, createdAt: t, updatedAt: t };
        await db.favourites.add(f);
        return f;
    });
}
/** Edits the template only; past expenses logged from it are unchanged. */
export async function updateFavourite(db, id, raw) {
    const input = clean(raw);
    await db.transaction('rw', [db.favourites, db.categories, db.paymentMethods], async () => {
        const f = await db.favourites.get(id);
        if (!f)
            throw new UserError('This favourite no longer exists');
        await checkRefs(db, input);
        await db.favourites.put({ ...f, ...input, updatedAt: now() });
    });
}
/** Removes the template only. */
export async function deleteFavourite(db, id) {
    await db.transaction('rw', db.favourites, async () => {
        await db.favourites.delete(id);
        const rest = await db.favourites.orderBy('sortOrder').toArray();
        await Promise.all(rest.map((f, i) => (f.sortOrder === i ? null : db.favourites.update(f.id, { sortOrder: i }))));
    });
}
export async function reorderFavourites(db, orderedIds) {
    await db.transaction('rw', db.favourites, async () => {
        const all = await db.favourites.orderBy('sortOrder').toArray();
        const known = new Set(all.map((f) => f.id));
        const ids = orderedIds.filter((id) => known.has(id));
        for (const f of all)
            if (!ids.includes(f.id))
                ids.push(f.id);
        const t = now();
        await Promise.all(ids.map((id, i) => db.favourites.update(id, { sortOrder: i, updatedAt: t })));
    });
}
/** Archived (or missing) references make a favourite unusable until it is edited. */
export function favouriteProblem(f, lookups) {
    const c = lookups.categories.get(f.categoryId);
    const p = lookups.paymentMethods.get(f.paymentMethodId);
    if (!c)
        return 'Its category was removed. Edit it to choose another.';
    if (c.archived)
        return `“${c.name}” is archived. Edit it to choose another category.`;
    if (!p)
        return 'Its payment method was removed. Edit it to choose another.';
    if (p.archived)
        return `“${p.name}” is archived. Edit it to choose another payment method.`;
    return null;
}
/** Confirm: logs one ordinary expense from the template, dated today (normal save + Undo). */
export async function logFavourite(db, favouriteId, draftId) {
    const f = await db.favourites.get(favouriteId);
    if (!f)
        throw new UserError('This favourite no longer exists');
    return createTransaction(db, draftId, { amountCents: f.amountCents, categoryId: f.categoryId, paymentMethodId: f.paymentMethodId, transactionDate: todaySG(), remarks: f.remarks }, 'favourite', f.id);
}
