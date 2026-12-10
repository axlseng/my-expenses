/**
 * The Log Expense draft. Kept for the whole app session (and across a reload), so switching tabs
 * or adding a category inline never loses what was typed. A brand-new app session starts fresh.
 */
import type { DateOnly } from '../lib/dates';
import { newId } from '../lib/ids';

export interface LogDraft {
  /** Becomes the saved expense's ID: makes saving the same draft twice impossible. */
  id: string;
  amountText: string;
  categoryId: string | null;
  paymentMethodId: string | null;
  /** null = "today" (follows the calendar if the app stays open past midnight). */
  date: DateOnly | null;
  /** Purchase time 'HH:MM' for back-dated logs; '' = not chosen (today uses the save time). */
  time: string;
  remarks: string;
}

const KEY = 'my-expenses.logDraft.v1';

export function freshDraft(paymentMethodId: string | null = null): LogDraft {
  return { id: newId(), amountText: '', categoryId: null, paymentMethodId, date: null, time: '', remarks: '' };
}

function load(): LogDraft | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as LogDraft;
    return typeof d?.id === 'string' ? { ...d, time: typeof d.time === 'string' ? d.time : '' } : null;
  } catch {
    return null;
  }
}

let current: LogDraft = (typeof sessionStorage !== 'undefined' && load()) || freshDraft();

export function getDraft(): LogDraft {
  return current;
}

export function setDraft(d: LogDraft): void {
  current = d;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    /* storage full or unavailable: the in-memory draft still works */
  }
}

/** True if the user has typed or chosen anything worth keeping. */
export function isDraftModified(d: LogDraft): boolean {
  return d.amountText.trim() !== '' || d.categoryId !== null || d.remarks.trim() !== '' || d.date !== null;
}
