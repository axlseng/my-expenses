/**
 * Saving, editing, deleting and restoring expenses.
 * - A new expense's ID comes from its draft, so a double tap or repeated submit can never
 *   create two records: the second write hits the same primary key and is recognised.
 * - Edits never change the original logging time.
 */
import type { ExpensesDB } from '../db/database';
import type { Transaction, TransactionSource } from '../domain/types';
import { now } from '../lib/clock';
import { dateOfTimestamp, isValidDate, isValidTime, timeOfTimestamp, today } from '../lib/dates';
import { MAX_AMOUNT_CENTS } from '../lib/money';
import { UserError } from './errors';

export const MAX_REMARKS_LENGTH = 200;

export interface TransactionInput {
  amountCents: number;
  categoryId: string;
  paymentMethodId: string;
  transactionDate: string;
  /** 'HH:MM', optional. A new log for today with no time uses the save time. */
  transactionTime?: string | null;
  remarks: string;
}

/** The purchase time to show for a record (falls back to the logging time if logged that same day). */
export function effectiveTime(tx: Transaction): string | null {
  if (tx.transactionTime) return tx.transactionTime;
  return dateOfTimestamp(tx.loggedAt) === tx.transactionDate ? timeOfTimestamp(tx.loggedAt) : null;
}

/**
 * Purchase time rules: a new log for today uses the save time when none is given.
 * Otherwise the time is optional ('' / null = no time); if given it must be valid and not in the future.
 */
function resolveTime(date: string, time: string | null | undefined, savedAt: number, isNew: boolean): string | undefined {
  if (time === null || time === undefined || time === '') {
    return isNew && date === today() ? timeOfTimestamp(savedAt) : undefined;
  }
  if (!isValidTime(time)) throw new UserError('Choose a valid time');
  if (date === today() && time > timeOfTimestamp(savedAt)) throw new UserError('The time cannot be in the future');
  return time;
}

export function checkAmount(cents: number) {
  if (!Number.isSafeInteger(cents) || cents <= 0) throw new UserError('Enter an amount more than S$0.00');
  if (cents > MAX_AMOUNT_CENTS) throw new UserError('Amount is too large (max S$99,999.99)');
}

function checkDate(d: string) {
  if (!isValidDate(d)) throw new UserError('Choose a valid date');
  if (d > today()) throw new UserError('The date cannot be in the future');
}

export function cleanRemarks(r: string): string {
  const s = r.replace(/\s+/g, ' ').trim();
  if (s.length > MAX_REMARKS_LENGTH) throw new UserError(`Remarks are too long (max ${MAX_REMARKS_LENGTH} characters)`);
  return s;
}

export type SaveResult = { status: 'created'; tx: Transaction } | { status: 'already_saved'; tx: Transaction };

/**
 * Creates one expense. Safe to call repeatedly with the same draft ID: only one record is ever stored.
 * Also remembers the payment method for next time and extends the tracking start date if back-dated.
 */
export async function createTransaction(
  db: ExpensesDB,
  draftId: string,
  input: TransactionInput,
  source: Extract<TransactionSource, 'manual' | 'favourite'> = 'manual',
  favouriteId?: string,
): Promise<SaveResult> {
  checkAmount(input.amountCents);
  checkDate(input.transactionDate);
  const remarks = cleanRemarks(input.remarks);
  return db.transaction('rw', [db.transactions, db.categories, db.paymentMethods, db.meta], async () => {
    const existing = await db.transactions.get(draftId);
    if (existing) return { status: 'already_saved', tx: existing } as const;
    const [cat, pm] = await Promise.all([db.categories.get(input.categoryId), db.paymentMethods.get(input.paymentMethodId)]);
    if (!cat) throw new UserError('Choose a category');
    if (cat.archived) throw new UserError(`“${cat.name}” is archived. Choose another category.`);
    if (!pm) throw new UserError('Choose a payment method');
    if (pm.archived) throw new UserError(`“${pm.name}” is archived. Choose another payment method.`);
    const t = now();
    const transactionTime = resolveTime(input.transactionDate, input.transactionTime, t, true);
    const tx: Transaction = {
      id: draftId,
      amountCents: input.amountCents,
      categoryId: cat.id,
      paymentMethodId: pm.id,
      transactionDate: input.transactionDate,
      ...(transactionTime ? { transactionTime } : {}),
      loggedAt: t,
      updatedAt: t,
      remarks,
      source,
      ...(favouriteId ? { favouriteId } : {}),
    };
    await db.transactions.add(tx);
    await db.meta.put({ key: 'lastPaymentMethodId', value: pm.id });
    const start = (await db.meta.get('trackingStartDate'))?.value;
    if (typeof start !== 'string' || input.transactionDate < start) {
      await db.meta.put({ key: 'trackingStartDate', value: input.transactionDate });
    }
    return { status: 'created', tx } as const;
  });
}

/**
 * Edits an existing expense in place (same ID, same logging time).
 * An archived category/payment method may stay if it was already assigned, but cannot be newly chosen.
 */
export async function updateTransaction(db: ExpensesDB, id: string, input: TransactionInput): Promise<Transaction> {
  checkAmount(input.amountCents);
  checkDate(input.transactionDate);
  const remarks = cleanRemarks(input.remarks);
  return db.transaction('rw', [db.transactions, db.categories, db.paymentMethods, db.meta], async () => {
    const old = await db.transactions.get(id);
    if (!old) throw new UserError('This expense no longer exists. It may have been deleted.');
    const [cat, pm] = await Promise.all([db.categories.get(input.categoryId), db.paymentMethods.get(input.paymentMethodId)]);
    if (!cat) throw new UserError('Choose a category');
    if (cat.archived && cat.id !== old.categoryId) throw new UserError(`“${cat.name}” is archived. Choose another category.`);
    if (!pm) throw new UserError('Choose a payment method');
    if (pm.archived && pm.id !== old.paymentMethodId)
      throw new UserError(`“${pm.name}” is archived. Choose another payment method.`);
    const t = now();
    const transactionTime = resolveTime(input.transactionDate, input.transactionTime, t, false);
    const { transactionTime: _drop, ...rest } = old;
    void _drop;
    const updated: Transaction = {
      ...rest,
      amountCents: input.amountCents,
      categoryId: cat.id,
      paymentMethodId: pm.id,
      transactionDate: input.transactionDate,
      ...(transactionTime ? { transactionTime } : {}),
      remarks,
      updatedAt: t,
    };
    await db.transactions.put(updated);
    const start = (await db.meta.get('trackingStartDate'))?.value;
    if (typeof start !== 'string' || input.transactionDate < start) {
      await db.meta.put({ key: 'trackingStartDate', value: input.transactionDate });
    }
    return updated;
  });
}

/**
 * Deletes one expense and returns exactly what was removed so Undo can put it back.
 * For a generated recurring occurrence, its ledger entry is marked "deleted" so it is never re-created.
 */
export async function deleteTransaction(db: ExpensesDB, id: string): Promise<Transaction> {
  return db.transaction('rw', [db.transactions, db.occurrences], async () => {
    const tx = await db.transactions.get(id);
    if (!tx) throw new UserError('This expense was already deleted');
    await db.transactions.delete(id);
    if (tx.occurrenceKey) {
      const entry = await db.occurrences.get(tx.occurrenceKey);
      if (entry) await db.occurrences.put({ ...entry, status: 'deleted', updatedAt: now() });
    }
    return tx;
  });
}

/** Undo for deleteTransaction: restores the exact same record (and its ledger status). */
export async function restoreTransaction(db: ExpensesDB, tx: Transaction): Promise<void> {
  await db.transaction('rw', [db.transactions, db.occurrences], async () => {
    if (await db.transactions.get(tx.id)) return; // already back
    await db.transactions.add(tx);
    if (tx.occurrenceKey) {
      const entry = await db.occurrences.get(tx.occurrenceKey);
      if (entry) await db.occurrences.put({ ...entry, status: 'generated', transactionId: tx.id, updatedAt: now() });
    }
  });
}
