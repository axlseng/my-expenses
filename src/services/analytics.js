export async function monthTransactions(db, ym) {
    return db.transactions.where('transactionDate').between(`${ym}-01`, `${ym}-31`, true, true).toArray();
}
export function summarise(rows) {
    const by = new Map();
    let total = 0;
    for (const t of rows) {
        total += t.amountCents;
        by.set(t.categoryId, (by.get(t.categoryId) ?? 0) + t.amountCents);
    }
    const categories = [...by.entries()]
        .filter(([, c]) => c > 0)
        .map(([categoryId, cents]) => ({ categoryId, cents, percent: total > 0 ? (cents / total) * 100 : 0 }))
        .sort((a, b) => b.cents - a.cents || (a.categoryId < b.categoryId ? -1 : 1));
    return { total, categories };
}
/** "38.9%" — one decimal place. */
export function formatPercent(p) {
    if (!Number.isFinite(p))
        return '0.0%';
    return `${(Math.round(p * 10) / 10).toFixed(1)}%`;
}
