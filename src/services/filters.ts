/** Search, filters and day grouping for transaction lists. */
import type { Transaction } from '../domain/types';
import { addDays, type DateOnly } from '../lib/dates';
import { centsToPlain } from '../lib/money';
import type { Lookups } from '../state/lookups';
import { compareLatestFirst } from './ordering';

export type DateFilter =
  | { kind: 'all' }
  | { kind: 'today' }
  | { kind: 'yesterday' }
  | { kind: 'last7' }
  | { kind: 'date'; date: DateOnly }
  | { kind: 'range'; from: DateOnly; to: DateOnly };

export interface Filters {
  search: string;
  /** Empty = all categories. Otherwise match ANY of these. */
  categoryIds: string[];
  /** Empty = all payment methods. Otherwise match ANY of these. */
  paymentMethodIds: string[];
  date: DateFilter;
}

export const NO_FILTERS: Filters = { search: '', categoryIds: [], paymentMethodIds: [], date: { kind: 'all' } };

export function isFiltered(f: Filters): boolean {
  return f.search.trim() !== '' || f.categoryIds.length > 0 || f.paymentMethodIds.length > 0 || f.date.kind !== 'all';
}

/** Inclusive purchase-date range for a date filter, or null for "all dates". */
export function dateRange(f: DateFilter, today: DateOnly): { from: DateOnly; to: DateOnly } | null {
  switch (f.kind) {
    case 'all':
      return null;
    case 'today':
      return { from: today, to: today };
    case 'yesterday': {
      const y = addDays(today, -1);
      return { from: y, to: y };
    }
    case 'last7':
      return { from: addDays(today, -6), to: today };
    case 'date':
      return { from: f.date, to: f.date };
    case 'range':
      return f.from <= f.to ? { from: f.from, to: f.to } : { from: f.to, to: f.from };
  }
}

/** Case-insensitive search across category, remarks, payment method and amount (39.9 / 39.90 / S$39.90). */
export function matchesSearch(t: Transaction, query: string, lookups: Lookups): boolean {
  const q = query.trim().toLocaleLowerCase();
  if (!q) return true;
  const cat = lookups.categories.get(t.categoryId)?.name ?? '';
  const pm = lookups.paymentMethods.get(t.paymentMethodId)?.name ?? '';
  const hay = `${cat}\n${t.remarks}\n${pm}`.toLocaleLowerCase();
  if (hay.includes(q)) return true;
  const num = q.replace(/^s?\$\s*/, '').replace(/,/g, '');
  if (/^\d*\.?\d*$/.test(num) && /\d/.test(num)) {
    const plain = centsToPlain(t.amountCents); // "39.90"
    if (plain.startsWith(num)) return true; // "39", "39.9", "39.90"
    if (!num.includes('.') && plain === `${num}.00`) return true;
    const n = Number(num);
    if (Number.isFinite(n) && Math.round(n * 100) === t.amountCents && /^\d*(\.\d{0,2})?$/.test(num)) return true;
  }
  return false;
}

export function applyFilters(rows: Transaction[], f: Filters, lookups: Lookups, today: DateOnly): Transaction[] {
  const range = dateRange(f.date, today);
  const cats = new Set(f.categoryIds);
  const pms = new Set(f.paymentMethodIds);
  return rows.filter(
    (t) =>
      (cats.size === 0 || cats.has(t.categoryId)) &&
      (pms.size === 0 || pms.has(t.paymentMethodId)) &&
      (!range || (t.transactionDate >= range.from && t.transactionDate <= range.to)) &&
      matchesSearch(t, f.search, lookups),
  );
}

export interface DayGroup {
  date: DateOnly;
  total: number;
  items: Transaction[];
}

/** Groups by purchase date (newest day first), latest-first inside each day, with day subtotals. */
export function groupByDay(rows: Transaction[]): DayGroup[] {
  const sorted = [...rows].sort(compareLatestFirst);
  const groups: DayGroup[] = [];
  for (const t of sorted) {
    let g = groups[groups.length - 1];
    if (!g || g.date !== t.transactionDate) {
      g = { date: t.transactionDate, total: 0, items: [] };
      groups.push(g);
    }
    g.items.push(t);
    g.total += t.amountCents;
  }
  return groups;
}

// ---- URL (so filters survive editing a row and coming back)

export function filtersToParams(f: Filters, p: URLSearchParams): void {
  if (f.search) p.set('q', f.search);
  if (f.categoryIds.length) p.set('cat', f.categoryIds.join(','));
  if (f.paymentMethodIds.length) p.set('pm', f.paymentMethodIds.join(','));
  const d = f.date;
  if (d.kind === 'date') p.set('d', `date:${d.date}`);
  else if (d.kind === 'range') p.set('d', `range:${d.from}:${d.to}`);
  else if (d.kind !== 'all') p.set('d', d.kind);
}

export function filtersFromParams(p: URLSearchParams): Filters {
  const list = (k: string) => (p.get(k) ?? '').split(',').filter(Boolean);
  const raw = p.get('d') ?? 'all';
  let date: DateFilter = { kind: 'all' };
  if (raw === 'today' || raw === 'yesterday' || raw === 'last7') date = { kind: raw };
  else if (raw.startsWith('date:')) date = { kind: 'date', date: raw.slice(5) };
  else if (raw.startsWith('range:')) {
    const [, from, to] = raw.split(':');
    if (from && to) date = { kind: 'range', from, to };
  }
  return { search: p.get('q') ?? '', categoryIds: list('cat'), paymentMethodIds: list('pm'), date };
}
