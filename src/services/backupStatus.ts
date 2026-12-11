/** Backup reminder rules and the "last exported backup" record. */
import type { ExpensesDB } from '../db/database';
import { getMeta, setMeta } from '../db/meta';
import { now } from '../lib/clock';

export const DAY_MS = 86_400_000;
export const REMIND_AFTER_DAYS = 7;

export interface BackupStatus {
  lastExportedAt: number | null;
  reminderEnabled: boolean;
  firstUseAt: number | null;
  dismissedAt: number | null;
}

export async function getBackupStatus(db: ExpensesDB): Promise<BackupStatus> {
  const [last, enabled, first, dismissed] = await Promise.all([
    getMeta<number | null>(db, 'lastBackupExportedAt'),
    getMeta<boolean>(db, 'backupReminderEnabled'),
    getMeta<number>(db, 'firstUseAt'),
    getMeta<number | null>(db, 'backupReminderDismissedAt'),
  ]);
  return {
    lastExportedAt: typeof last === 'number' ? last : null,
    reminderEnabled: enabled !== false,
    firstUseAt: typeof first === 'number' ? first : null,
    dismissedAt: typeof dismissed === 'number' ? dismissed : null,
  };
}

/**
 * Due when reminders are on and there has been no backup in 7 days (or, with no backup ever,
 * 7 days after first use). "Later" hides it for 7 days.
 */
export function reminderDue(s: BackupStatus, t: number = now()): boolean {
  if (!s.reminderEnabled) return false;
  const limit = REMIND_AFTER_DAYS * DAY_MS;
  const since = s.lastExportedAt ?? s.firstUseAt;
  if (since === null || t - since < limit) return false;
  if (s.dismissedAt !== null && t - s.dismissedAt < limit && s.dismissedAt > (s.lastExportedAt ?? 0)) return false;
  return true;
}

export function daysSince(ts: number, t: number = now()): number {
  return Math.max(0, Math.floor((t - ts) / DAY_MS));
}

export async function recordBackupExported(db: ExpensesDB): Promise<void> {
  await setMeta(db, 'lastBackupExportedAt', now());
}
export async function dismissReminder(db: ExpensesDB): Promise<void> {
  await setMeta(db, 'backupReminderDismissedAt', now());
}
export async function setReminderEnabled(db: ExpensesDB, on: boolean): Promise<void> {
  await setMeta(db, 'backupReminderEnabled', on);
}
