import { afterEach, describe, expect, it } from 'vitest';
import { setClock } from '../src/lib/clock';
import { countLoggedToday, hamsterVersion } from '../src/services/hamster';
import { addFavourite, logFavourite } from '../src/services/favourites';
import { createSchedule, reconcileRecurring } from '../src/services/recurring';
import { createTransaction, deleteTransaction } from '../src/services/transactions';
import { freshDb, sg } from './helpers';

const at = (y: number, m: number, d: number, h = 9, mi = 0) => setClock(() => sg(y, m, d, h, mi));
afterEach(() => setClock(undefined));

describe('hamster buddy', () => {
  it('goes up one version per log and stops at 4', () => {
    expect([0, 1, 2, 3, 4, 9].map(hamsterVersion)).toEqual([1, 2, 3, 4, 4, 4]);
  });

  it('counts only what was logged today (Singapore), not recurring, and drops on delete', async () => {
    const { db, cats, pms } = await freshDb();
    const base = { amountCents: 500, categoryId: cats[0]!.id, paymentMethodId: pms[0]!.id, remarks: '' };
    at(2026, 12, 10, 23, 50);
    await createTransaction(db, 'yesterday', { ...base, transactionDate: '2026-12-10' });
    at(2026, 12, 11, 0, 5);
    expect(await countLoggedToday(db, '2026-12-11')).toBe(0); // new day: back to version 1
    await createTransaction(db, 'a', { ...base, transactionDate: '2026-12-11' });
    await createTransaction(db, 'b', { ...base, transactionDate: '2026-12-01' }); // back-dated still counts
    await createSchedule(db, { name: 'Gym', amountCents: 9000, categoryId: cats[0]!.id, paymentMethodId: pms[0]!.id, remarks: '', rule: 'custom', customDay: 5 });
    await reconcileRecurring(db, '2026-12-11');
    expect(await countLoggedToday(db, '2026-12-11')).toBe(2);
    await deleteTransaction(db, 'a');
    expect(await countLoggedToday(db, '2026-12-11')).toBe(1);
    const fav = await addFavourite(db, { name: 'MRT', ...base });
    await logFavourite(db, fav.id, 'c'); // logging a favourite counts too
    expect(await countLoggedToday(db, '2026-12-11')).toBe(2);
  });
});
