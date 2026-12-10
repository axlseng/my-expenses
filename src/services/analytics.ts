/**
 * Monthly figures. Everything is computed from the stored transactions (by purchase date),
 * in integer cents. Percentages are only rounded for display.
 */
import type { ExpensesDB } from '../db/database';
import type { Transaction } from '../domain/types';
import type { YearMonth } from '../lib/dates';

export interface CategoryTotal {
  categoryId: string;
  cents: number;
  /** Unrounded share of the month total, 0–100. 0 when the month total is 0. */
  percent: number;
}

export interface MonthSummary {
  total: number;
  /** Categories with spending, highest first (ties by id for stability). */
  categories: CategoryTotal[];
}

export async function monthTransactions(db: ExpensesDB, ym: YearMonth): Promise<Transaction[]> {
  return db.transactions.where('transactionDate').between(`${ym}-01`, `${ym}-31`, true, true).toArray();
}

export function summarise(rows: Transaction[]): MonthSummary {
  const by = new Map<string, number>();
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
export function formatPercent(p: number): string {
  if (!Number.isFinite(p)) return '0.0%';
  return `${(Math.round(p * 10) / 10).toFixed(1)}%`;
}
