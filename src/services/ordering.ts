/**
 * "Latest first" ordering used by every transaction list (Charlotte's rule, 11 Dec 2026):
 *   1. purchase date, newest first
 *   2. purchase time, latest first (records without a time come after timed ones that day)
 *   3. the order they were logged, latest first
 *   4. ID, for a stable result
 */
import type { ExpensesDB } from '../db/database';
import type { Transaction } from '../domain/types';

export function compareLatestFirst(a: Transaction, b: Transaction): number {
  if (a.transactionDate !== b.transactionDate) return a.transactionDate < b.transactionDate ? 1 : -1;
  const ta = a.transactionTime ?? '';
  const tb = b.transactionTime ?? '';
  if (ta !== tb) return ta < tb ? 1 : -1;
  if (a.loggedAt !== b.loggedAt) return b.loggedAt - a.loggedAt;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

/** The newest `n` expenses by purchase date/time. Reads only the most recent days. */
export async function latestTransactions(db: ExpensesDB, n: number): Promise<Transaction[]> {
  const picked: Transaction[] = [];
  let boundary: string | null = null;
  // Walk dates newest first; once we have n records, finish that whole day (times can reorder it), then stop.
  await db.transactions
    .orderBy('transactionDate')
    .reverse()
    .until((t) => boundary !== null && t.transactionDate < boundary)
    .each((t) => {
      picked.push(t);
      if (picked.length >= n && boundary === null) boundary = t.transactionDate;
    });
  return picked.sort(compareLatestFirst).slice(0, n);
}
