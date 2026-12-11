/**
 * The hamster buddy on Home (Charlotte's idea, 11 Dec): she starts every Singapore day at
 * version 1 and goes up one version (fuller cheeks) for each expense logged that day, up to 4.
 * "Logged today" = saved today by Charlotte (typed or from a favourite). Auto-generated
 * recurring entries don't count. Deleting (or undoing) an entry lowers the count again.
 */
import type { ExpensesDB } from '../db/database';
import { dateOfTimestamp } from '../lib/dates';
import { now } from '../lib/clock';
import type { DateOnly } from '../lib/dates';

export const HAMSTER_MAX = 4;

export function hamsterVersion(loggedToday: number): number {
  return Math.min(HAMSTER_MAX, 1 + Math.max(0, loggedToday));
}

export async function countLoggedToday(db: ExpensesDB, today: DateOnly): Promise<number> {
  // Singapore days are at most 24 h long; look back 36 h on the index, then check the SG date.
  const rows = await db.transactions.where('loggedAt').aboveOrEqual(now() - 36 * 3600 * 1000).toArray();
  return rows.filter((t) => t.source !== 'recurring' && dateOfTimestamp(t.loggedAt) === today).length;
}
