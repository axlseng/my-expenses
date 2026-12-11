import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getMeta } from '../src/db/meta';
import { setClock } from '../src/lib/clock';
import { archiveCategory } from '../src/services/labels';
import { createSchedule, creationPlan, deleteSchedule, describeRule, dueDate, isValidCustomDay, listSchedules, monthlyScheduledTotal, pauseSchedule, reconcileRecurring, resumeSchedule, undoCreateSchedule, updateSchedule, } from '../src/services/recurring';
import { createTransaction, deleteTransaction, restoreTransaction, updateTransaction } from '../src/services/transactions';
import { freshDb, sg } from './helpers';
const at = (d) => {
    const [y, m, day] = d.split('-').map(Number);
    setClock(() => sg(y, m, day, 9, 0));
    return d;
};
beforeEach(() => at('2026-12-09'));
afterEach(() => setClock(undefined));
async function setup() {
    const f = await freshDb();
    const input = (over = {}) => ({
        name: 'Gym',
        amountCents: 9000,
        categoryId: f.cats[0].id,
        paymentMethodId: f.pms[0].id,
        remarks: 'Gym',
        rule: 'first',
        ...over,
    });
    return { ...f, input };
}
const recurringTx = (db) => db.transactions.filter((t) => t.source === 'recurring').toArray();
describe('calendar', () => {
    it('day 31 follows real month lengths and returns to 31', () => {
        expect(dueDate('custom', 31, '2027-01')).toBe('2027-01-31');
        expect(dueDate('custom', 31, '2027-02')).toBe('2027-02-28');
        expect(dueDate('custom', 31, '2027-03')).toBe('2027-03-31');
        expect(dueDate('custom', 31, '2027-04')).toBe('2027-04-30');
        expect(dueDate('custom', 31, '2028-02')).toBe('2028-02-29');
        expect(dueDate('last', undefined, '2028-02')).toBe('2028-02-29');
        expect(dueDate('last', undefined, '2026-12')).toBe('2026-12-31');
        expect(dueDate('first', undefined, '2027-01')).toBe('2027-01-01');
    });
    it('validates custom days', () => {
        expect(isValidCustomDay(0)).toBe(false);
        expect(isValidCustomDay(32)).toBe(false);
        expect(isValidCustomDay(1.5)).toBe(false);
        expect(isValidCustomDay(1)).toBe(true);
        expect(isValidCustomDay(31)).toBe(true);
    });
    it('describes rules', () => {
        expect(describeRule('first')).toBe('1st of every month');
        expect(describeRule('custom', 5)).toBe('5th of every month');
        expect(describeRule('custom', 22)).toBe('22nd of every month');
        expect(describeRule('custom', 11)).toBe('11th of every month');
        expect(describeRule('last')).toBe('Last day of every month');
    });
});
describe('creating schedules', () => {
    it('1st rule created on 9 Dec: no December expense, next is 1 Jan', async () => {
        const { db, input } = await setup();
        const plan = creationPlan('first', undefined, '2026-12-09');
        expect(plan).toMatchObject({ passed: true, next: '2027-01-01', logsNow: false });
        const r = await createSchedule(db, input(), {}, '2026-12-09');
        expect(r.generated).toHaveLength(0);
        expect(await recurringTx(db)).toHaveLength(0);
        const [v] = await listSchedules(db, '2026-12-09');
        expect(v.next).toBe('2027-01-01');
    });
    it('"Also log this month" creates 1 December once', async () => {
        const { db, input } = await setup();
        const r = await createSchedule(db, input(), { alsoLogThisMonth: true }, '2026-12-09');
        expect(r.generated.map((t) => t.transactionDate)).toEqual(['2026-12-01']);
        await reconcileRecurring(db, '2026-12-09');
        await reconcileRecurring(db, '2026-12-31');
        expect(await recurringTx(db)).toHaveLength(1);
    });
    it('due today logs one occurrence today; future day logs nothing yet', async () => {
        const { db, input } = await setup();
        const a = await createSchedule(db, input({ name: 'Today', rule: 'custom', customDay: 9 }), {}, '2026-12-09');
        expect(a.generated.map((t) => t.transactionDate)).toEqual(['2026-12-09']);
        const b = await createSchedule(db, input({ name: 'Later', rule: 'custom', customDay: 20 }), {}, '2026-12-09');
        expect(b.generated).toHaveLength(0);
        await reconcileRecurring(db, '2026-12-09');
        expect(await recurringTx(db)).toHaveLength(1);
    });
    it('rejects blank name, bad day and archived references', async () => {
        const { db, input, cats } = await setup();
        await expect(createSchedule(db, input({ name: '  ' }))).rejects.toThrow(/name/);
        await expect(createSchedule(db, input({ rule: 'custom', customDay: 32 }))).rejects.toThrow(/1 to 31/);
        await archiveCategory(db, cats[0].id);
        await expect(createSchedule(db, input())).rejects.toThrow(/archived/);
    });
    it('undo removes the schedule and only what that save created', async () => {
        const { db, input, cats, pms } = await setup();
        await createTransaction(db, 'manual-1', { amountCents: 500, categoryId: cats[0].id, paymentMethodId: pms[0].id, transactionDate: '2026-12-09', remarks: '' });
        const r = await createSchedule(db, input({ rule: 'custom', customDay: 9 }), {}, '2026-12-09');
        await undoCreateSchedule(db, r.schedule.id, r.generated.map((t) => t.id));
        expect(await db.schedules.count()).toBe(0);
        expect(await db.occurrences.count()).toBe(0);
        expect((await db.transactions.toArray()).map((t) => t.id)).toEqual(['manual-1']);
    });
});
describe('catch-up while the app was closed (1 Jan – 10 Mar 2027)', () => {
    it('creates exactly eight expenses, idempotently, without touching the last-used payment method', async () => {
        const { db, input, pms } = await setup();
        at('2026-12-25');
        await createSchedule(db, input({ name: 'Gym', amountCents: 9000, rule: 'first' }), {}, '2026-12-25');
        await createSchedule(db, input({ name: 'ChatGPT', amountCents: 2800, rule: 'custom', customDay: 5, paymentMethodId: pms[1].id }), {}, '2026-12-25');
        await createSchedule(db, input({ name: 'Netflix', amountCents: 2098, rule: 'custom', customDay: 20 }), {}, '2026-12-25');
        const lastPmBefore = await getMeta(db, 'lastPaymentMethodId');
        at('2027-03-10');
        await Promise.all([reconcileRecurring(db, '2027-03-10'), reconcileRecurring(db, '2027-03-10'), reconcileRecurring(db, '2027-03-10')]);
        await reconcileRecurring(db, '2027-03-10');
        const txs = await recurringTx(db);
        expect(txs).toHaveLength(8);
        expect(txs.map((t) => t.transactionDate).sort()).toEqual([
            '2027-01-01', '2027-01-05', '2027-01-20', '2027-02-01', '2027-02-05', '2027-02-20', '2027-03-01', '2027-03-05',
        ]);
        expect(txs.every((t) => t.loggedAt === sg(2027, 3, 10, 9, 0))).toBe(true);
        expect(await db.occurrences.count()).toBe(8);
        expect(await getMeta(db, 'lastPaymentMethodId')).toEqual(lastPmBefore);
    });
});
describe('failed commit', () => {
    it('a failed write records nothing, and the next run generates each occurrence exactly once', async () => {
        const { db, input } = await setup();
        at('2026-12-25');
        await createSchedule(db, input({ name: 'Gym', rule: 'first' }), {}, '2026-12-25');
        at('2027-02-10');
        let failNext = true;
        const hook = () => {
            if (failNext) {
                failNext = false;
                throw new Error('Simulated disk error');
            }
        };
        db.transactions.hook('creating', hook);
        await expect(reconcileRecurring(db, '2027-02-10')).rejects.toThrow();
        expect(await recurringTx(db)).toHaveLength(0);
        expect(await db.occurrences.count()).toBe(0);
        await reconcileRecurring(db, '2027-02-10');
        await reconcileRecurring(db, '2027-02-10');
        db.transactions.hook('creating').unsubscribe(hook);
        expect((await recurringTx(db)).map((t) => t.transactionDate).sort()).toEqual(['2027-01-01', '2027-02-01']);
        expect(await db.occurrences.count()).toBe(2);
    });
});
describe('ledger: delete, undo, edits', () => {
    it('a deleted occurrence stays deleted; undo restores the same record and ledger', async () => {
        const { db, input } = await setup();
        const r = await createSchedule(db, input({ rule: 'custom', customDay: 9 }), {}, '2026-12-09');
        const tx = r.generated[0];
        await deleteTransaction(db, tx.id);
        await reconcileRecurring(db, '2026-12-09');
        await reconcileRecurring(db, '2026-12-20');
        expect(await recurringTx(db)).toHaveLength(0);
        expect((await db.occurrences.get(tx.occurrenceKey)).status).toBe('deleted');
        await restoreTransaction(db, tx);
        expect((await db.transactions.get(tx.id)).id).toBe(tx.id);
        expect((await db.occurrences.get(tx.occurrenceKey)).status).toBe('generated');
    });
    it('editing a generated expense (date/amount) never creates another one', async () => {
        const { db, input } = await setup();
        const r = await createSchedule(db, input({ rule: 'custom', customDay: 9 }), {}, '2026-12-09');
        const tx = r.generated[0];
        await updateTransaction(db, tx.id, { amountCents: 1, categoryId: tx.categoryId, paymentMethodId: tx.paymentMethodId, transactionDate: '2026-11-30', remarks: '' });
        await reconcileRecurring(db, '2026-12-31');
        expect(await recurringTx(db)).toHaveLength(1);
    });
    it('a new monthly amount applies from now on; history keeps the old amount', async () => {
        const { db, input } = await setup();
        at('2026-10-01');
        const r = await createSchedule(db, input({ rule: 'first' }), {}, '2026-10-01');
        expect(r.generated[0].amountCents).toBe(9000);
        at('2026-11-15');
        await reconcileRecurring(db, '2026-11-15');
        await updateSchedule(db, r.schedule.id, input({ amountCents: 9900 }), '2026-11-15');
        at('2027-01-02');
        await reconcileRecurring(db, '2027-01-02');
        const byDate = Object.fromEntries((await recurringTx(db)).map((t) => [t.transactionDate, t.amountCents]));
        expect(byDate).toEqual({ '2026-10-01': 9000, '2026-11-01': 9000, '2026-12-01': 9900, '2027-01-01': 9900 });
    });
    it('changing the day after this month was logged does not log twice', async () => {
        const { db, input } = await setup();
        const r = await createSchedule(db, input({ rule: 'custom', customDay: 5 }), { alsoLogThisMonth: true }, '2026-12-09');
        await updateSchedule(db, r.schedule.id, input({ rule: 'custom', customDay: 20 }), '2026-12-09');
        await reconcileRecurring(db, '2026-12-31');
        expect((await recurringTx(db)).map((t) => t.transactionDate)).toEqual(['2026-12-05']);
    });
    it('changing to a later day before it is due applies this month', async () => {
        const { db, input } = await setup();
        const r = await createSchedule(db, input({ rule: 'custom', customDay: 20 }), {}, '2026-12-09');
        await updateSchedule(db, r.schedule.id, input({ rule: 'custom', customDay: 15 }), '2026-12-09');
        await reconcileRecurring(db, '2026-12-31');
        expect((await recurringTx(db)).map((t) => t.transactionDate)).toEqual(['2026-12-15']);
    });
    it('changing to a day already past this month does not backfill; next month instead', async () => {
        const { db, input } = await setup();
        at('2026-11-20');
        const r = await createSchedule(db, input({ rule: 'custom', customDay: 25 }), {}, '2026-11-20');
        at('2026-11-25');
        await reconcileRecurring(db, '2026-11-25'); // Nov 25 generated
        at('2026-12-09');
        await updateSchedule(db, r.schedule.id, input({ rule: 'custom', customDay: 3 }), '2026-12-09');
        await reconcileRecurring(db, '2026-12-31');
        const [v] = await listSchedules(db, '2026-12-31');
        expect((await recurringTx(db)).map((t) => t.transactionDate)).toEqual(['2026-11-25']);
        expect(v.next).toBe('2027-01-03');
    });
});
describe('pause, resume, delete, archived references', () => {
    it('paused months are not backfilled on resume', async () => {
        const { db, input } = await setup();
        at('2026-10-01');
        const r = await createSchedule(db, input({ rule: 'first' }), {}, '2026-10-01');
        at('2026-10-15');
        await pauseSchedule(db, r.schedule.id, '2026-10-15');
        at('2027-01-10');
        await reconcileRecurring(db, '2027-01-10');
        expect(await recurringTx(db)).toHaveLength(1);
        await resumeSchedule(db, r.schedule.id, '2027-01-10');
        const [v] = await listSchedules(db, '2027-01-10');
        expect(v.next).toBe('2027-02-01');
        at('2027-02-01');
        await reconcileRecurring(db, '2027-02-01');
        expect((await recurringTx(db)).map((t) => t.transactionDate).sort()).toEqual(['2026-10-01', '2027-02-01']);
    });
    it('deleting a schedule keeps its expenses and stops future ones', async () => {
        const { db, input } = await setup();
        const r = await createSchedule(db, input({ rule: 'custom', customDay: 9 }), {}, '2026-12-09');
        await deleteSchedule(db, r.schedule.id, '2026-12-09');
        await reconcileRecurring(db, '2027-03-01');
        expect(await recurringTx(db)).toHaveLength(1);
        expect(await listSchedules(db, '2027-03-01')).toHaveLength(0);
    });
    it('archived category blocks generation until reviewed, without catch-up', async () => {
        const { db, input, cats } = await setup();
        at('2026-10-01');
        const r = await createSchedule(db, input({ rule: 'first' }), {}, '2026-10-01');
        at('2026-10-20');
        expect(await archiveCategory(db, cats[0].id)).toBe(1); // reports the affected template
        expect((await db.schedules.get(r.schedule.id)).needsReview).toBe(true);
        at('2026-12-15');
        await reconcileRecurring(db, '2026-12-15');
        expect(await recurringTx(db)).toHaveLength(1);
        const [v] = await listSchedules(db, '2026-12-15');
        expect(v.schedule.needsReview).toBe(true);
        expect(v.next).toBeNull();
        await updateSchedule(db, r.schedule.id, input({ categoryId: cats[1].id }), '2026-12-15');
        at('2027-01-01');
        await reconcileRecurring(db, '2027-01-01');
        const txs = await recurringTx(db);
        expect(txs.map((t) => t.transactionDate).sort()).toEqual(['2026-10-01', '2027-01-01']);
        expect(txs.find((t) => t.transactionDate === '2027-01-01').categoryId).toBe(cats[1].id);
    });
    it('list is sorted by day; the monthly total counts active, valid schedules only', async () => {
        const { db, input } = await setup();
        const a = await createSchedule(db, input({ name: 'Netflix', amountCents: 2098, rule: 'custom', customDay: 20 }), {}, '2026-12-09');
        await createSchedule(db, input({ name: 'Rent', amountCents: 100000, rule: 'last' }), {}, '2026-12-09');
        await createSchedule(db, input({ name: 'Gym', amountCents: 9000, rule: 'first' }), {}, '2026-12-09');
        await pauseSchedule(db, a.schedule.id, '2026-12-09');
        const list = await listSchedules(db, '2026-12-09');
        expect(list.map((v) => v.schedule.name)).toEqual(['Gym', 'Netflix', 'Rent']);
        expect(monthlyScheduledTotal(list.map((v) => v.schedule))).toBe(109000);
    });
});
