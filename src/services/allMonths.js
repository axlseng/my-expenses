import { addMonths, firstDayOfMonth, lastDayOfMonth, yearMonthOf } from '../lib/dates';
export const WINDOW_MONTHS = 13;
export const DEFAULT_RANGE_MONTHS = 6;
/** The 13 months shown on the timeline, oldest first; the last one is the current month. */
export function windowMonths(current) {
    return Array.from({ length: WINDOW_MONTHS }, (_, i) => addMonths(current, i - (WINDOW_MONTHS - 1)));
}
export function monthStatus(ym, current, trackingStart) {
    if (ym === current)
        return 'current';
    if (ym > current)
        return 'nodata';
    if (!trackingStart)
        return 'nodata';
    const startYm = yearMonthOf(trackingStart);
    if (ym < startYm)
        return 'nodata';
    if (ym === startYm && trackingStart !== firstDayOfMonth(ym))
        return 'partial';
    return 'complete';
}
export function aggregateByMonth(rows) {
    const out = new Map();
    for (const t of rows) {
        const ym = t.transactionDate.slice(0, 7);
        let m = out.get(ym);
        if (!m)
            out.set(ym, (m = new Map()));
        m.set(t.categoryId, (m.get(t.categoryId) ?? 0) + t.amountCents);
    }
    return out;
}
export async function windowTransactions(db, current) {
    const months = windowMonths(current);
    return db.transactions.where('transactionDate').between(firstDayOfMonth(months[0]), lastDayOfMonth(current), true, true).toArray();
}
/** Sum of the selected categories for one month. */
export function selectedTotal(totals, ym, selected) {
    const m = totals.get(ym);
    if (!m)
        return 0;
    let sum = 0;
    for (const [cat, cents] of m)
        if (selected.has(cat))
            sum += cents;
    return sum;
}
/** Average of selected-category totals over completed tracked months in the range (zero months count). */
export function averageCompleted(months, totals, selected, current, trackingStart) {
    let sum = 0;
    let n = 0;
    for (const ym of months) {
        if (monthStatus(ym, current, trackingStart) !== 'complete')
            continue;
        sum += selectedTotal(totals, ym, selected);
        n++;
    }
    return { averageCents: n === 0 ? null : sum / n, monthsUsed: n };
}
/**
 * Categories offered as checkboxes, in a stable order (also the stack order, bottom first):
 * active categories in their saved order, then archived ones that have spending in the window.
 */
export function comparisonCategories(active, archived, totals) {
    const used = new Set();
    for (const m of totals.values())
        for (const [id, cents] of m)
            if (cents !== 0)
                used.add(id);
    return [...active, ...archived.filter((c) => used.has(c.id))];
}
/** "Nice" y-axis maximum and tick step for a chart whose largest bar is maxCents. */
export function niceScale(maxCents) {
    if (maxCents <= 0)
        return { max: 10000, step: 2500 }; // S$0–100 empty axis
    const rough = maxCents / 4;
    const pow = 10 ** Math.floor(Math.log10(rough));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= rough);
    return { max: Math.ceil(maxCents / step) * step, step };
}
/** Clamp a stored range to the window; falls back to the default latest six months. */
export function normaliseRange(from, to, current) {
    const months = windowMonths(current);
    const first = months[0];
    const def = { from: addMonths(current, -(DEFAULT_RANGE_MONTHS - 1)), to: current };
    if (!from || !to || !/^\d{4}-\d{2}$/.test(from) || !/^\d{4}-\d{2}$/.test(to))
        return def;
    const f = from < first ? first : from > current ? current : from;
    const t = to < first ? first : to > current ? current : to;
    return f <= t ? { from: f, to: t } : def;
}
