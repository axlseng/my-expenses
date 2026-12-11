/**
 * CSV export of the complete expense history (all months). For spreadsheets only;
 * a full restore needs the JSON backup.
 */
import type { ExpensesDB } from '../db/database';
import type { Category, PaymentMethod, RecurringSchedule, Transaction } from '../domain/types';
import { localParts } from '../lib/dates';
import { centsToPlain } from '../lib/money';
import { effectiveTime } from './transactions';

export const CSV_HEADERS = [
  'Transaction ID',
  'Date',
  'Time',
  'Category',
  'Amount (SGD)',
  'Payment Method',
  'Remarks',
  'Source',
  'Recurring Name',
  'Recurring ID',
  'Logged At',
  'Last Updated',
] as const;

const pad = (n: number) => String(n).padStart(2, '0');
function stamp(ts: number): string {
  const p = localParts(ts);
  return `${p.year}-${pad(p.month)}-${pad(p.day)} ${pad(p.hour)}:${pad(p.minute)}`;
}

/** Stop spreadsheet apps treating user text as a formula (=, +, -, @, tab, CR). */
export function protectFormula(s: string): string {
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
}

/** RFC 4180 quoting. */
export function csvField(s: string): string {
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const SOURCE_LABEL = { manual: 'Manual', favourite: 'Favourite', recurring: 'Recurring' } as const;

export function buildCsv(
  transactions: Transaction[],
  categories: Category[],
  paymentMethods: PaymentMethod[],
  schedules: RecurringSchedule[],
): string {
  const cat = new Map(categories.map((c) => [c.id, c]));
  const pm = new Map(paymentMethods.map((p) => [p.id, p]));
  const sch = new Map(schedules.map((s) => [s.id, s]));
  // Newest first: purchase date, then time, then logging order (same as the app's lists).
  const rows = [...transactions].sort(
    (a, b) =>
      b.transactionDate.localeCompare(a.transactionDate) ||
      (effectiveTime(b) ?? '').localeCompare(effectiveTime(a) ?? '') ||
      b.loggedAt - a.loggedAt ||
      (a.id < b.id ? -1 : 1),
  );
  const lines = [CSV_HEADERS.join(',')];
  for (const t of rows) {
    const c = cat.get(t.categoryId);
    const p = pm.get(t.paymentMethodId);
    const s = t.scheduleId ? sch.get(t.scheduleId) : undefined;
    const text = [
      t.id,
      t.transactionDate,
      effectiveTime(t) ?? '',
      c ? c.name + (c.archived ? ' (archived)' : '') : 'Unknown category',
      centsToPlain(t.amountCents),
      p ? p.name + (p.archived ? ' (archived)' : '') : 'Unknown payment method',
      t.remarks,
      SOURCE_LABEL[t.source] ?? t.source,
      s?.name ?? '',
      t.scheduleId ?? '',
      stamp(t.loggedAt),
      stamp(t.updatedAt),
    ];
    // Amount (index 4) is numeric and never protected; everything else is treated as text.
    lines.push(text.map((v, i) => csvField(i === 4 ? v : protectFormula(v))).join(','));
  }
  // BOM so Excel opens UTF-8 (emoji, accents) correctly; CRLF line endings.
  return '﻿' + lines.join('\r\n') + '\r\n';
}

export async function exportCsv(db: ExpensesDB): Promise<{ csv: string; count: number }> {
  return db.transaction('r', [db.transactions, db.categories, db.paymentMethods, db.schedules], async () => {
    const [t, c, p, s] = await Promise.all([db.transactions.toArray(), db.categories.toArray(), db.paymentMethods.toArray(), db.schedules.toArray()]);
    return { csv: buildCsv(t, c, p, s), count: t.length };
  });
}
