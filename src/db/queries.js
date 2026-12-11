const byOrder = (a, b) => a.sortOrder - b.sortOrder || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
export async function listCategories(db) {
    const all = await db.categories.toArray();
    return {
        active: all.filter((c) => !c.archived).sort(byOrder),
        archived: all.filter((c) => c.archived).sort((a, b) => a.name.localeCompare(b.name)),
    };
}
export async function listPaymentMethods(db) {
    const all = await db.paymentMethods.toArray();
    return {
        active: all.filter((p) => !p.archived).sort(byOrder),
        archived: all.filter((p) => p.archived).sort((a, b) => a.name.localeCompare(b.name)),
    };
}
export async function monthTotalCents(db, yearMonth) {
    let total = 0;
    await db.transactions
        .where('transactionDate')
        .between(`${yearMonth}-01`, `${yearMonth}-31`, true, true)
        .each((t) => {
        total += t.amountCents;
    });
    return total;
}
export async function recordCounts(db) {
    const [transactions, categories, paymentMethods, schedules, favourites] = await Promise.all([
        db.transactions.count(),
        db.categories.count(),
        db.paymentMethods.count(),
        db.schedules.where('status').notEqual('deleted').count(),
        db.favourites.count(),
    ]);
    return { transactions, categories, paymentMethods, schedules, favourites };
}
