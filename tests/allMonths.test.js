import { describe, expect, it } from 'vitest';
import { aggregateByMonth, averageCompleted, comparisonCategories, monthStatus, niceScale, normaliseRange, selectedTotal, windowMonths, } from '../src/services/allMonths';
let n = 0;
const tx = (categoryId, cents, date) => ({
    id: `t${n++}`,
    amountCents: cents,
    categoryId,
    paymentMethodId: 'p',
    transactionDate: date,
    loggedAt: 0,
    updatedAt: 0,
    remarks: '',
    source: 'manual',
});
const cat = (id, sortOrder, archived = false) => ({ id, name: id, emoji: '', colour: '#000000', sortOrder, archived, createdAt: 0, updatedAt: 0 });
describe('rolling 13-month window', () => {
    it('December 2026 shows Dec 2025 through Dec 2026', () => {
        const w = windowMonths('2026-12');
        expect(w).toHaveLength(13);
        expect(w[0]).toBe('2025-12');
        expect(w[12]).toBe('2026-12');
    });
    it('rolls over in January', () => {
        const w = windowMonths('2027-01');
        expect(w[0]).toBe('2026-01');
        expect(w[12]).toBe('2027-01');
    });
    it('default range is the latest six months; stored ranges are clamped', () => {
        expect(normaliseRange(null, null, '2026-12')).toEqual({ from: '2026-07', to: '2026-12' });
        expect(normaliseRange('2024-01', '2026-11', '2026-12')).toEqual({ from: '2025-12', to: '2026-11' });
        expect(normaliseRange('2026-09', '2026-09', '2026-12')).toEqual({ from: '2026-09', to: '2026-09' });
        expect(normaliseRange('2026-10', '2026-08', '2026-12')).toEqual({ from: '2026-07', to: '2026-12' });
        expect(normaliseRange('junk', '2026-08', '2026-12')).toEqual({ from: '2026-07', to: '2026-12' });
    });
});
describe('month status', () => {
    it('marks no data before tracking, first partial month, complete and current', () => {
        const start = '2026-09-14';
        expect(monthStatus('2026-08', '2026-12', start)).toBe('nodata');
        expect(monthStatus('2026-09', '2026-12', start)).toBe('partial');
        expect(monthStatus('2026-10', '2026-12', start)).toBe('complete');
        expect(monthStatus('2026-12', '2026-12', start)).toBe('current');
        expect(monthStatus('2026-09', '2026-12', '2026-09-01')).toBe('complete');
        expect(monthStatus('2026-12', '2026-12', '2026-12-05')).toBe('current');
    });
});
describe('totals and average', () => {
    const rows = [
        tx('food', 4000, '2026-09-03'),
        tx('shop', 6000, '2026-09-20'),
        // October: nothing (tracked zero)
        tx('food', 30000, '2026-11-11'),
        tx('food', 50000, '2026-12-02'),
        tx('shop', 1234, '2026-12-05'),
    ];
    const totals = aggregateByMonth(rows);
    const all = new Set(['food', 'shop']);
    it('sums selected categories only', () => {
        expect(selectedTotal(totals, '2026-09', all)).toBe(10000);
        expect(selectedTotal(totals, '2026-09', new Set(['food']))).toBe(4000);
        expect(selectedTotal(totals, '2026-10', all)).toBe(0);
        expect(selectedTotal(totals, '2026-12', new Set())).toBe(0);
    });
    it('spec example: completed 100, 0, 300 and current 500 gives S$133.33, not S$225.00', () => {
        const months = ['2026-09', '2026-10', '2026-11', '2026-12'];
        const food = new Set(['food', 'shop']);
        const r = averageCompleted(months, totals, food, '2026-12', '2026-09-01');
        expect(r.monthsUsed).toBe(3);
        expect(Math.round(r.averageCents)).toBe(13333);
    });
    it('excludes the first partial month and months before tracking', () => {
        const months = windowMonths('2026-12');
        const r = averageCompleted(months, totals, all, '2026-12', '2026-09-14');
        expect(r.monthsUsed).toBe(2); // Oct (zero) and Nov
        expect(r.averageCents).toBe(15000);
    });
    it('no completed months → null', () => {
        expect(averageCompleted(['2026-12'], totals, all, '2026-12', '2026-09-01')).toEqual({ averageCents: null, monthsUsed: 0 });
    });
});
describe('categories and scale', () => {
    it('lists active in order then archived with spending only', () => {
        const totals = aggregateByMonth([tx('old', 500, '2026-05-01')]);
        const list = comparisonCategories([cat('a', 0), cat('b', 1)], [cat('old', 9, true), cat('unused', 10, true)], totals);
        expect(list.map((c) => c.id)).toEqual(['a', 'b', 'old']);
    });
    it('picks round axis steps', () => {
        expect(niceScale(124580)).toEqual({ max: 150000, step: 50000 });
        expect(niceScale(0)).toEqual({ max: 10000, step: 2500 });
        expect(niceScale(850)).toEqual({ max: 1000, step: 250 });
    });
});
