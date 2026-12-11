/**
 * Domain model. Every record uses a stable random ID; names are display text only
 * and are never used as keys. Money is always integer cents.
 */
import type { DateOnly, YearMonth } from '../lib/dates';

export type ID = string;
/** Epoch milliseconds. */
export type Timestamp = number;

export interface Category {
  id: ID;
  name: string;
  emoji: string;
  /** CSS hex colour, e.g. "#7796C9". */
  colour: string;
  /** Position in the user's custom order (0 = first). Only meaningful among active categories. */
  sortOrder: number;
  archived: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface PaymentMethod {
  id: ID;
  name: string;
  sortOrder: number;
  archived: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type TransactionSource = 'manual' | 'favourite' | 'recurring';

export interface Transaction {
  id: ID;
  amountCents: number;
  categoryId: ID;
  paymentMethodId: ID;
  /** The purchase day (Singapore calendar). Used for all monthly totals and grouping. */
  transactionDate: DateOnly;
  /**
   * Time of the purchase on transactionDate, 'HH:MM' (24h, Singapore). Expenses logged for today
   * use the save time; back-dated ones use the time the user chose. Optional for older/generated rows.
   */
  transactionTime?: string;
  /** When the record was first saved. Never changes on edit. */
  loggedAt: Timestamp;
  updatedAt: Timestamp;
  /** Optional free text; '' when blank. */
  remarks: string;
  source: TransactionSource;
  /** Favourite template it came from, if any (informational only). */
  favouriteId?: ID;
  /** Recurring schedule it was generated from, if any. */
  scheduleId?: ID;
  /** Unique "scheduleId|YYYY-MM" key for generated recurring occurrences. */
  occurrenceKey?: string;
}

export type ScheduleRule = 'first' | 'last' | 'custom';
export type ScheduleStatus = 'active' | 'paused' | 'deleted';

/** One effective-dated version of a schedule's values. */
export interface ScheduleRevision {
  /** First accounting month these values apply to. */
  effectiveFrom: YearMonth;
  /**
   * The day this version was saved. In its first month, a due date before this day is not
   * generated (edits never backfill). Undefined on the very first version (startDate rules).
   */
  effectiveDate?: DateOnly;
  name: string;
  amountCents: number;
  categoryId: ID;
  paymentMethodId: ID;
  remarks: string;
  rule: ScheduleRule;
  /** 1-31 when rule is 'custom'. */
  customDay?: number;
  createdAt: Timestamp;
}

/** A period during which a schedule generated nothing (paused or blocked). */
export interface ScheduleGap {
  from: DateOnly;
  /** Inclusive end; undefined while still paused/blocked. */
  to?: DateOnly;
  reason: 'paused' | 'blocked';
}

export interface RecurringSchedule {
  id: ID;
  /** Current values (same as the latest revision), kept for easy display. */
  name: string;
  amountCents: number;
  categoryId: ID;
  paymentMethodId: ID;
  remarks: string;
  rule: ScheduleRule;
  customDay?: number;
  status: ScheduleStatus;
  /** True while a referenced category/payment method is archived; generation is blocked. */
  needsReview: boolean;
  /** First day the schedule may generate occurrences. */
  startDate: DateOnly;
  revisions: ScheduleRevision[];
  gaps: ScheduleGap[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type OccurrenceStatus = 'generated' | 'deleted' | 'skipped';

/**
 * Ledger of every monthly occurrence ever handled for a schedule.
 * Keeps deleted/skipped months so they are never re-created (even after restore).
 */
export interface OccurrenceEntry {
  /** "scheduleId|YYYY-MM" — unique per schedule per month. */
  key: string;
  scheduleId: ID;
  period: YearMonth;
  scheduledDate: DateOnly;
  status: OccurrenceStatus;
  transactionId?: ID;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Favourite {
  id: ID;
  name: string;
  amountCents: number;
  categoryId: ID;
  paymentMethodId: ID;
  remarks: string;
  sortOrder: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/** Key/value settings and app metadata. */
export interface MetaRecord {
  key: MetaKey;
  value: unknown;
}

export type MetaKey =
  | 'initialisedAt'
  | 'trackingStartDate'
  | 'lastPaymentMethodId'
  | 'backupReminderEnabled'
  | 'lastBackupExportedAt'
  | 'backupReminderDismissedAt'
  | 'firstUseAt';
