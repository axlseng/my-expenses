import 'fake-indexeddb/auto';
import { ExpensesDB } from '../src/db/database';
import { listCategories, listPaymentMethods } from '../src/db/queries';

let n = 0;
/** A brand-new, separate test database (never the real user database). */
export async function freshDb() {
  const db = new ExpensesDB(`test-${Date.now()}-${n++}`);
  await db.open();
  const cats = (await listCategories(db)).active;
  const pms = (await listPaymentMethods(db)).active;
  return { db, cats, pms };
}

/** Singapore wall-clock time as epoch ms (UTC+8). */
export const sg = (y: number, mo: number, d: number, h = 12, mi = 0) => Date.UTC(y, mo - 1, d, h - 8, mi);
