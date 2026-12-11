/**
 * All Months comparison: rolling 13-month window, per-month per-category totals,
 * month status (no data / first partial / complete / current) and the completed-month average.
 */
import type { Category, Transaction } from '../domain/types';
import type { ExpensesDB } from '../db/database';
import { addMonths, firstDayOfMonth, lastDayOfMonth, yearMonthOf, type DateOnly, type YearMonth } from '../lib/dates';

export const WINDOW_MONTHS = 13;
export const DEFAULT_RANGE_MONTHS = 6;

/** The 13 months shown on the timeline, oldest first; the last one is the current month. */
export function windowMonths(current: YearMonth): YearMonth[] {
  return Array.from({ length: WINDOW_MONTHS }, (_, i) => addMonths(current, i - (WINDOW_MONTHS - 1)));
}

/**
 * - nodata: before tracking began (not counted as zero)
 * - partial: first tracking month that didn't start on the 1st (shown, but not in the average)
 * - complete: a finished, fully tracked month (zero spending counts as zero)
 * - current: this month so far (shown faded, never in the average)
 */
export type MonthStatus = 'nodata' | 'partial' | 'complete' | 'current';

export function monthStatus(ym: YearMonth, current: YearMonth, trackingStart: DateOnly | undefined): MonthStatus {
  if (ym === current) return 'current';
  if (ym > current) return 'nodata';
  if (!trackingStart) return 'nodata';
  const startYm = yearMonthOf(trackingStart);
  if (ym < startYm) return 'nodata';
  if (ym === startYm && trackingStart !== firstDayOfMonth(ym)) return 'partial';
  return 'complete';
}

/** month → categoryId → cents */
export type MonthCategoryTotals = Map<YearMonth, Map<string, number>>;

export function aggregateByMonth(rows: Transaction[]): MonthCategoryTotals {
  const out: MonthCategoryTotals = new Map();
  for (const t of rows) {
    const ym = t.transactionDate.slice(0, 7);
    let m = out.get(ym);
    if (!m) out.set(ym, (m = new Map()));
    m.set(t.categoryId, (m.get(t.categoryId) ?? 0) + t.amountCents);
  }
  return out;
}

export async function windowTransactions(db: ExpensesDB, current: YearMonth): Promise<Transaction[]> {
  const months = windowMonths(current);
  return db.transactions.where('transactionDate').between(firstDayOfMonth(months[0]!), lastDayOfMonth(current), true, true).toArray();
}

/** Sum of the selected categories for one month. */
export function selectedTotal(totals: MonthCategoryTotals, ym: YearMonth, selected: Set<string>): number {
  const m = totals.get(ym);
  if (!m) return 0;
  let sum = 0;
  for (const [cat, cents] of m) if (selected.has(cat)) sum += cents;
  return sum;
}

export interface AverageResult {
  /** Average in cents (unrounded); null when no completed months are in the range. */
  averageCents: number | null;
  monthsUsed: number;
}

/** Average of selected-category totals over completed tracked months in the range (zero months count). */
export function averageCompleted(
  months: YearMonth[],
  totals: MonthCategoryTotals,
  selected: Set<string>,
  current: YearMonth,
  trackingStart: DateOnly | undefined,
): AverageResult {
  let sum = 0;
  let n = 0;
  for (const ym of months) {
    if (monthStatus(ym, current, trackingStart) !== 'complete') continue;
    sum += selectedTotal(totals, ym, selected);
    n++;
  }
  return { averageCents: n === 0 ? null : sum / n, monthsUsed: n };
}

/**
 * Categories offered as checkboxes, in a stable order (also the stack order, bottom first):
 * active categories in their saved order, then archived ones that have spending in the window.
 */
export function comparisonCategories(active: Category[], archived: Category[], totals: MonthCategoryTotals): Category[] {
  const used = new Set<string>();
  for (const m of totals.values()) for (const [id, cents] of m) if (cents !== 0) used.add(id);
  return [...active, ...archived.filter((c) => used.has(c.id))];
}

/** "Nice" y-axis maximum and tick step for a chart whose largest bar is maxCents. */
export function niceScale(maxCents: number): { max: number; step: number } {
  if (maxCents <= 0) return { max: 10000, step: 2500 }; // S$0–100 empty axis
  const rough = maxCents / 4;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= rough)!;
  return { max: Math.ceil(maxCents / step) * step, step };
}

/** Clamp a stored range to the window; falls back to the default latest six months. */
export function normaliseRange(from: string | null, to: string | null, current: YearMonth): { from: YearMonth; to: YearMonth } {
  const months = windowMonths(current);
  const first = months[0]!;
  const def = { from: addMonths(current, -(DEFAULT_RANGE_MONTHS - 1)), to: current };
  if (!from || !to || !/^\d{4}-\d{2}$/.test(from) || !/^\d{4}-\d{2}$/.test(to)) return def;
  const f = from < first ? first : from > current ? current : from;
  const t = to < first ? first : to > current ? current : to;
  return f <= t ? { from: f, to: t } : def;
}
