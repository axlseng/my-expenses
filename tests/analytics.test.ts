import { describe, expect, it } from 'vitest';
import type { Category, PaymentMethod, Transaction } from '../src/domain/types';
import { formatPercent, summarise } from '../src/services/analytics';
import { applyFilters, groupByDay, matchesSearch, NO_FILTERS, filtersFromParams, filtersToParams } from '../src/services/filters';
import type { Lookups } from '../src/state/lookups';

const cat = (id: string, name: string): Category => ({ id, name, emoji: '', colour: '#000000', sortOrder: 0, archived: false, createdAt: 0, updatedAt: 0 });
const pm = (id: string, name: string): PaymentMethod => ({ id, name, sortOrder: 0, archived: false, createdAt: 0, updatedAt: 0 });
const lookups: Lookups = {
  categories: new Map([
    ['food', cat('food', 'Food')],
    ['shop', cat('shop', 'Shopping')],
    ['tran', cat('tran', 'Transport')],
    ['ent', cat('ent', 'Entertainment')],
    ['oth', cat('oth', 'Others')],
  ]),
  paymentMethods: new Map([
    ['lady', pm('lady', "UOB Lady's Card")],
    ['pv', pm('pv', 'UOB PV')],
    ['cash', pm('cash', 'Cash')],
  ]),
};
let n = 0;
const tx = (categoryId: string, cents: number, date: string, paymentMethodId = 'lady', remarks = '', time?: string): Transaction => ({
  id: `t${n++}`,
  amountCents: cents,
  categoryId,
  paymentMethodId,
  transactionDate: date,
  ...(time ? { transactionTime: time } : {}),
  loggedAt: n,
  updatedAt: n,
  remarks,
  source: 'manual',
});

describe('month summary (spec test C fixture)', () => {
  const rows = [tx('food', 48500, '2026-12-01'), tx('shop', 33500, '2026-12-02'), tx('tran', 22500, '2026-12-03'), tx('ent', 12500, '2026-12-04'), tx('oth', 7580, '2026-12-05')];
  it('totals S$1,245.80 and ranks categories', () => {
    const s = summarise(rows);
    expect(s.total).toBe(124580);
    expect(s.categories.map((c) => c.categoryId)).toEqual(['food', 'shop', 'tran', 'ent', 'oth']);
    expect(formatPercent(s.categories[0]!.percent)).toBe('38.9%');
    expect(s.categories[1]!.cents / s.categories[0]!.cents).toBeCloseTo(0.6907, 3);
    expect(s.categories[2]!.cents / s.categories[0]!.cents).toBeCloseTo(0.4639, 3);
  });
  it('handles an empty month without dividing by zero', () => {
    expect(summarise([])).toEqual({ total: 0, categories: [] });
  });
});

describe('transactions filters (spec test C, 7–9 Dec sample)', () => {
  const rows = [
    tx('food', 850, '2026-12-09', 'lady', 'Lunch', '13:24'),
    tx('food', 550, '2026-12-09', 'cash', 'Coffee', '09:30'),
    tx('tran', 220, '2026-12-09', 'pv', '', '09:15'),
    tx('shop', 3990, '2026-12-08', 'pv', 'Uniqlo', '20:42'),
    tx('food', 1250, '2026-12-08', 'lady', '', '18:30'),
    tx('ent', 1500, '2026-12-07', 'cash', 'Darts', '21:15'),
    tx('food', 1850, '2026-12-07', 'lady', 'Dinner with friends', '19:45'),
    tx('food', 480, '2026-12-07', 'cash', '', '12:15'),
  ];
  const sum = (r: Transaction[]) => r.reduce((a, t) => a + t.amountCents, 0);
  const today = '2026-12-09';
  it('day groups and subtotals', () => {
    const g = groupByDay(rows);
    expect(g.map((d) => [d.date, d.total])).toEqual([
      ['2026-12-09', 1620],
      ['2026-12-08', 5240],
      ['2026-12-07', 3830],
    ]);
    expect(sum(rows)).toBe(10690);
    expect(g[0]!.items.map((t) => t.remarks)).toEqual(['Lunch', 'Coffee', '']);
  });
  it('Food + Lady’s = 39.50', () => {
    const r = applyFilters(rows, { ...NO_FILTERS, categoryIds: ['food'], paymentMethodIds: ['lady'] }, lookups, today);
    expect(r.map((t) => t.amountCents)).toEqual([850, 1250, 1850]);
    expect(sum(r)).toBe(3950);
  });
  it('multi-select is "either" within a filter', () => {
    const r = applyFilters(rows, { ...NO_FILTERS, categoryIds: ['food', 'ent'] }, lookups, today);
    expect(r).toHaveLength(6);
  });
  it('search matches category, remarks, payment and amount forms', () => {
    const s = (q: string) => applyFilters(rows, { ...NO_FILTERS, search: q }, lookups, today).length;
    expect(s('uniqlo')).toBe(1);
    expect(s('FOOD')).toBe(5);
    expect(s('uob pv')).toBe(2);
    expect(s('39.90')).toBe(1);
    expect(s('39.9')).toBe(1);
    expect(s('S$39.90')).toBe(1);
    expect(s('nothing here')).toBe(0);
  });
  it('date filters: today, yesterday, last 7 days, specific date, range', () => {
    const d = (date: Parameters<typeof applyFilters>[1]['date']) => sum(applyFilters(rows, { ...NO_FILTERS, date }, lookups, today));
    expect(d({ kind: 'today' })).toBe(1620);
    expect(d({ kind: 'yesterday' })).toBe(5240);
    expect(d({ kind: 'last7' })).toBe(10690);
    expect(d({ kind: 'date', date: '2026-12-07' })).toBe(3830);
    expect(d({ kind: 'range', from: '2026-12-08', to: '2026-12-07' })).toBe(9070);
  });
  it('combined filters use AND', () => {
    const r = applyFilters(rows, { search: 'dinner', categoryIds: ['food'], paymentMethodIds: ['lady'], date: { kind: 'date', date: '2026-12-07' } }, lookups, today);
    expect(r.map((t) => t.amountCents)).toEqual([1850]);
  });
  it('round-trips through the URL', () => {
    const f = { search: 'a b', categoryIds: ['x', 'y'], paymentMethodIds: ['p'], date: { kind: 'range' as const, from: '2026-12-01', to: '2026-12-05' } };
    const p = new URLSearchParams();
    filtersToParams(f, p);
    expect(filtersFromParams(new URLSearchParams(p.toString()))).toEqual(f);
  });
  it('amount search does not match unrelated amounts', () => {
    expect(matchesSearch(tx('food', 3990, '2026-12-01'), '9.90', lookups)).toBe(false);
  });
});
