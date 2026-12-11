/**
 * Recurring (monthly) expense engine.
 *
 * A schedule is a template, not an expense. Each month it is due, exactly one ordinary
 * transaction is generated, keyed "scheduleId|YYYY-MM" in an occurrence ledger that also remembers
 * deleted/skipped months, so nothing is ever created twice or re-created after you delete it.
 * reconcileRecurring() runs on launch, on resume and at midnight and catches up every missed month.
 */
import type { ExpensesDB } from '../db/database';
import type { OccurrenceEntry, RecurringSchedule, ScheduleRevision, ScheduleRule, Transaction } from '../domain/types';
import { now } from '../lib/clock';
import {
  addDays,
  addMonths,
  daysInMonth,
  firstDayOfMonth,
  formatYearMonth,
  makeDate,
  parseYearMonth,
  today as todaySG,
  yearMonthOf,
  type DateOnly,
  type YearMonth,
} from '../lib/dates';
import { newId } from '../lib/ids';
import { UserError } from './errors';
import { checkAmount, cleanRemarks } from './transactions';

export const MAX_NAME_LENGTH = 60;

export interface ScheduleInput {
  name: string;
  amountCents: number;
  categoryId: string;
  paymentMethodId: string;
  remarks: string;
  rule: ScheduleRule;
  customDay?: number;
}

// ---------- Calendar ----------

/** The due date of a rule in a given month. Day 31 → 28/29 Feb, 30 Apr, 31 Mar (never drifts). */
export function dueDate(rule: ScheduleRule, customDay: number | undefined, ym: YearMonth): DateOnly {
  const { year, month } = parseYearMonth(ym);
  const dim = daysInMonth(year, month);
  const day = rule === 'first' ? 1 : rule === 'last' ? dim : Math.min(customDay ?? 1, dim);
  return makeDate(year, month, day);
}

export function isValidCustomDay(d: unknown): d is number {
  return typeof d === 'number' && Number.isInteger(d) && d >= 1 && d <= 31;
}

export function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${s}`;
}

/** "1st of every month", "5th of every month", "Last day of every month" */
export function describeRule(rule: ScheduleRule, customDay?: number): string {
  if (rule === 'first') return '1st of every month';
  if (rule === 'last') return 'Last day of every month';
  return `${ordinal(customDay ?? 1)} of every month`;
}

/** Sort key by scheduled calendar day: 1st first, last day last. */
export function ruleSortKey(rule: ScheduleRule, customDay?: number): number {
  return rule === 'first' ? 1 : rule === 'last' ? 32 : (customDay ?? 1);
}

// ---------- Pure schedule logic ----------

export function occurrenceKey(scheduleId: string, ym: YearMonth): string {
  return `${scheduleId}|${ym}`;
}

/** The version of the schedule's values that applies to a month (latest effectiveFrom ≤ month). */
export function revisionFor(s: RecurringSchedule, ym: YearMonth): ScheduleRevision | undefined {
  let best: ScheduleRevision | undefined;
  for (const r of s.revisions) if (r.effectiveFrom <= ym && (!best || r.effectiveFrom >= best.effectiveFrom)) best = r;
  return best;
}

export function inGap(s: RecurringSchedule, d: DateOnly): boolean {
  return s.gaps.some((g) => d >= g.from && (g.to === undefined || d <= g.to));
}

/** Month's due date if this schedule would generate it (ignoring the ledger), else null. */
function candidate(s: RecurringSchedule, ym: YearMonth): { date: DateOnly; rev: ScheduleRevision } | null {
  const rev = revisionFor(s, ym);
  if (!rev) return null;
  const date = dueDate(rev.rule, rev.customDay, ym);
  if (date < s.startDate) return null;
  if (rev.effectiveDate && ym === rev.effectiveFrom && date < rev.effectiveDate) return null;
  if (inGap(s, date)) return null;
  return { date, rev };
}

/** Occurrences that are due by `today` and not yet in the ledger. */
export function dueOccurrences(
  s: RecurringSchedule,
  handled: Set<string>,
  today: DateOnly,
): Array<{ key: string; period: YearMonth; date: DateOnly; rev: ScheduleRevision }> {
  if (s.status !== 'active' || s.needsReview) return [];
  const out = [];
  const last = yearMonthOf(today);
  for (let ym = yearMonthOf(s.startDate); ym <= last; ym = addMonths(ym, 1)) {
    const key = occurrenceKey(s.id, ym);
    if (handled.has(key)) continue;
    const c = candidate(s, ym);
    if (!c || c.date > today) continue;
    out.push({ key, period: ym, date: c.date, rev: c.rev });
  }
  return out;
}

/** Next date this schedule will generate an expense (today counts if not yet generated). */
export function nextScheduledDate(s: RecurringSchedule, handled: Set<string>, today: DateOnly): DateOnly | null {
  if (s.status !== 'active' || s.needsReview) return null;
  let ym = yearMonthOf(today);
  const start = yearMonthOf(s.startDate);
  if (start > ym) ym = start;
  for (let i = 0; i < 36; i++, ym = addMonths(ym, 1)) {
    if (handled.has(occurrenceKey(s.id, ym))) continue;
    const c = candidate(s, ym);
    if (c && c.date >= today) return c.date;
  }
  return null;
}

/** What creating a schedule today would do (shown in the form before saving). */
export function creationPlan(rule: ScheduleRule, customDay: number | undefined, today: DateOnly, alsoLogThisMonth = false) {
  const cur = yearMonthOf(today);
  const thisMonth = dueDate(rule, customDay, cur);
  const passed = thisMonth < today;
  const isToday = thisMonth === today;
  const startDate = passed ? (alsoLogThisMonth ? firstDayOfMonth(cur) : firstDayOfMonth(addMonths(cur, 1))) : today;
  const next = passed ? dueDate(rule, customDay, addMonths(cur, 1)) : thisMonth;
  return { thisMonth, passed, isToday, startDate, next, logsNow: isToday || (passed && alsoLogThisMonth) };
}

/** The schedule after an edit saved today: new values apply from this month on, never backfilled. */
export function applyEdit(s: RecurringSchedule, input: ScheduleInput, today: DateOnly, t: number): RecurringSchedule {
  const cur = yearMonthOf(today);
  const existing = s.revisions.find((r) => r.effectiveFrom === cur);
  const kept = s.revisions.filter((r) => r.effectiveFrom < cur);
  const rev: ScheduleRevision = {
    effectiveFrom: cur,
    effectiveDate: today,
    name: input.name,
    amountCents: input.amountCents,
    categoryId: input.categoryId,
    paymentMethodId: input.paymentMethodId,
    remarks: input.remarks,
    rule: input.rule,
    ...(input.rule === 'custom' ? { customDay: input.customDay } : {}),
    createdAt: t,
  };
  // A schedule whose first month hasn't started yet keeps its later start.
  const futureStart = s.revisions.length > 0 && kept.length === 0 && !existing;
  return {
    ...current(s, input),
    revisions: [...kept, futureStart ? { ...rev, effectiveFrom: yearMonthOf(s.startDate), effectiveDate: undefined } : rev].map(stripUndefined),
    updatedAt: t,
  };
}

function stripUndefined<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
}

function current(s: RecurringSchedule, input: ScheduleInput): RecurringSchedule {
  const { customDay: _c, ...rest } = s;
  void _c;
  return {
    ...rest,
    name: input.name,
    amountCents: input.amountCents,
    categoryId: input.categoryId,
    paymentMethodId: input.paymentMethodId,
    remarks: input.remarks,
    rule: input.rule,
    ...(input.rule === 'custom' ? { customDay: input.customDay } : {}),
  };
}

function cleanInput(input: ScheduleInput): ScheduleInput {
  const name = input.name.replace(/\s+/g, ' ').trim();
  if (!name) throw new UserError('Give this recurring expense a name');
  if (name.length > MAX_NAME_LENGTH) throw new UserError(`Name is too long (max ${MAX_NAME_LENGTH} characters)`);
  checkAmount(input.amountCents);
  if (input.rule === 'custom' && !isValidCustomDay(input.customDay)) throw new UserError('Enter a day from 1 to 31');
  if (!['first', 'last', 'custom'].includes(input.rule)) throw new UserError('Choose when it recurs');
  return { ...input, name, remarks: cleanRemarks(input.remarks) };
}

async function checkRefs(db: ExpensesDB, input: ScheduleInput) {
  const [cat, pm] = await Promise.all([db.categories.get(input.categoryId), db.paymentMethods.get(input.paymentMethodId)]);
  if (!cat) throw new UserError('Choose a category');
  if (cat.archived) throw new UserError(`“${cat.name}” is archived. Choose another category.`);
  if (!pm) throw new UserError('Choose a payment method');
  if (pm.archived) throw new UserError(`“${pm.name}” is archived. Choose another payment method.`);
}

// ---------- Database operations ----------

const STORES = (db: ExpensesDB) => [db.schedules, db.occurrences, db.transactions, db.categories, db.paymentMethods, db.meta];

async function handledKeys(db: ExpensesDB, scheduleId: string): Promise<Set<string>> {
  return new Set((await db.occurrences.where('scheduleId').equals(scheduleId).primaryKeys()) as string[]);
}

/**
 * Generates every due, not-yet-handled occurrence (inside one database transaction per run).
 * Also flags schedules whose category/payment method was archived (blocked until reviewed).
 * Safe to run any number of times, in parallel, or after a failure.
 */
export async function reconcileRecurring(db: ExpensesDB, today: DateOnly = todaySG()): Promise<{ generated: Transaction[]; flagged: number }> {
  const run = () =>
    db.transaction('rw', STORES(db), async () => {
      const generated: Transaction[] = [];
      let flagged = 0;
      const schedules = await db.schedules.where('status').equals('active').toArray();
      for (const s of schedules) {
        if (s.needsReview) continue;
        const [cat, pm] = await Promise.all([db.categories.get(s.categoryId), db.paymentMethods.get(s.paymentMethodId)]);
        if (!cat || cat.archived || !pm || pm.archived) {
          // Block like a pause: no catch-up later for the blocked period.
          await db.schedules.put({ ...s, needsReview: true, gaps: [...s.gaps, { from: today, reason: 'blocked' }], updatedAt: now() });
          flagged++;
          continue;
        }
        for (const o of dueOccurrences(s, await handledKeys(db, s.id), today)) {
          const t = now();
          const tx: Transaction = {
            id: newId(),
            amountCents: o.rev.amountCents,
            categoryId: o.rev.categoryId,
            paymentMethodId: o.rev.paymentMethodId,
            transactionDate: o.date,
            loggedAt: t,
            updatedAt: t,
            remarks: o.rev.remarks,
            source: 'recurring',
            scheduleId: s.id,
            occurrenceKey: o.key,
          };
          await db.transactions.add(tx); // unique occurrenceKey index: a parallel run fails here
          const entry: OccurrenceEntry = {
            key: o.key,
            scheduleId: s.id,
            period: o.period,
            scheduledDate: o.date,
            status: 'generated',
            transactionId: tx.id,
            createdAt: t,
            updatedAt: t,
          };
          await db.occurrences.add(entry);
          generated.push(tx);
        }
      }
      if (generated.length) {
        const earliest = generated.reduce((a, t) => (t.transactionDate < a ? t.transactionDate : a), generated[0]!.transactionDate);
        const start = (await db.meta.get('trackingStartDate'))?.value;
        if (typeof start !== 'string' || earliest < start) await db.meta.put({ key: 'trackingStartDate', value: earliest });
      }
      return { generated, flagged };
    });
  try {
    return await run();
  } catch (e) {
    // Another tab/run got there first: nothing was half-written; run again against the new ledger.
    if ((e as { name?: string })?.name === 'ConstraintError') return run();
    throw e;
  }
}

/** Creates a schedule (and today's / this month's occurrence when due) in one step. */
export async function createSchedule(
  db: ExpensesDB,
  rawInput: ScheduleInput,
  opts: { alsoLogThisMonth?: boolean; id?: string } = {},
  today: DateOnly = todaySG(),
): Promise<{ schedule: RecurringSchedule; generated: Transaction[] }> {
  const input = cleanInput(rawInput);
  const plan = creationPlan(input.rule, input.customDay, today, !!opts.alsoLogThisMonth);
  return db.transaction('rw', STORES(db), async () => {
    await checkRefs(db, input);
    const id = opts.id ?? newId();
    if (await db.schedules.get(id)) throw new UserError('This recurring expense was already saved');
    const t = now();
    const s: RecurringSchedule = {
      id,
      name: input.name,
      amountCents: input.amountCents,
      categoryId: input.categoryId,
      paymentMethodId: input.paymentMethodId,
      remarks: input.remarks,
      rule: input.rule,
      ...(input.rule === 'custom' ? { customDay: input.customDay } : {}),
      status: 'active',
      needsReview: false,
      startDate: plan.startDate,
      revisions: [
        stripUndefined({
          effectiveFrom: yearMonthOf(plan.startDate),
          name: input.name,
          amountCents: input.amountCents,
          categoryId: input.categoryId,
          paymentMethodId: input.paymentMethodId,
          remarks: input.remarks,
          rule: input.rule,
          customDay: input.rule === 'custom' ? input.customDay : undefined,
          createdAt: t,
        }),
      ],
      gaps: [],
      createdAt: t,
      updatedAt: t,
    };
    await db.schedules.add(s);
    const r = await reconcileOne(db, s, today);
    return { schedule: s, generated: r };
  });
}

/** Generates due occurrences for one schedule (caller holds the transaction). */
async function reconcileOne(db: ExpensesDB, s: RecurringSchedule, today: DateOnly): Promise<Transaction[]> {
  const out: Transaction[] = [];
  for (const o of dueOccurrences(s, await handledKeys(db, s.id), today)) {
    const t = now();
    const tx: Transaction = {
      id: newId(),
      amountCents: o.rev.amountCents,
      categoryId: o.rev.categoryId,
      paymentMethodId: o.rev.paymentMethodId,
      transactionDate: o.date,
      loggedAt: t,
      updatedAt: t,
      remarks: o.rev.remarks,
      source: 'recurring',
      scheduleId: s.id,
      occurrenceKey: o.key,
    };
    await db.transactions.add(tx);
    await db.occurrences.add({ key: o.key, scheduleId: s.id, period: o.period, scheduledDate: o.date, status: 'generated', transactionId: tx.id, createdAt: t, updatedAt: t });
    out.push(tx);
  }
  if (out.length) {
    const start = (await db.meta.get('trackingStartDate'))?.value;
    const earliest = out[0]!.transactionDate;
    if (typeof start !== 'string' || earliest < start) await db.meta.put({ key: 'trackingStartDate', value: earliest });
  }
  return out;
}

/** Undo right after creating: removes the schedule and only what that save generated. */
export async function undoCreateSchedule(db: ExpensesDB, id: string, generatedIds: string[]): Promise<void> {
  await db.transaction('rw', [db.schedules, db.occurrences, db.transactions], async () => {
    await db.transactions.bulkDelete(generatedIds);
    await db.occurrences.where('scheduleId').equals(id).delete();
    await db.schedules.delete(id);
  });
}

/** Saves an edit. Due occurrences are first generated with the old values; changes apply from now on. */
export async function updateSchedule(db: ExpensesDB, id: string, rawInput: ScheduleInput, today: DateOnly = todaySG()): Promise<Transaction[]> {
  const input = cleanInput(rawInput);
  await reconcileRecurring(db, today);
  return db.transaction('rw', STORES(db), async () => {
    const s = await db.schedules.get(id);
    if (!s || s.status === 'deleted') throw new UserError('This recurring expense no longer exists');
    await checkRefs(db, input);
    let next = applyEdit(s, input, today, now());
    if (next.needsReview) {
      // References are valid again: end the blocked period from today (no catch-up for it).
      next = { ...next, needsReview: false, gaps: next.gaps.map((g) => (g.reason === 'blocked' && g.to === undefined ? { ...g, to: addDays(today, -1) } : g)) };
    }
    await db.schedules.put(next);
    return next.status === 'active' ? reconcileOne(db, next, today) : [];
  });
}

export async function pauseSchedule(db: ExpensesDB, id: string, today: DateOnly = todaySG()): Promise<void> {
  await reconcileRecurring(db, today);
  await db.transaction('rw', db.schedules, async () => {
    const s = await db.schedules.get(id);
    if (!s || s.status !== 'active') return;
    await db.schedules.put({ ...s, status: 'paused', gaps: [...s.gaps, { from: today, reason: 'paused' }], updatedAt: now() });
  });
}

/** Resumes from today: months missed while paused are not backfilled. */
export async function resumeSchedule(db: ExpensesDB, id: string, today: DateOnly = todaySG()): Promise<Transaction[]> {
  return db.transaction('rw', STORES(db), async () => {
    const s = await db.schedules.get(id);
    if (!s || s.status !== 'paused') return [];
    const yesterday = addDays(today, -1);
    const gaps = s.gaps.map((g) => (g.reason === 'paused' && g.to === undefined ? { ...g, to: yesterday < g.from ? addDays(g.from, -1) : yesterday } : g));
    const next: RecurringSchedule = { ...s, status: 'active', gaps, updatedAt: now() };
    await db.schedules.put(next);
    return next.needsReview ? [] : reconcileOne(db, next, today);
  });
}

/** Stops the schedule for good. Expenses it already created are kept. */
export async function deleteSchedule(db: ExpensesDB, id: string, today: DateOnly = todaySG()): Promise<void> {
  await reconcileRecurring(db, today);
  await db.transaction('rw', db.schedules, async () => {
    const s = await db.schedules.get(id);
    if (!s) return;
    await db.schedules.put({ ...s, status: 'deleted', updatedAt: now() });
  });
}

export interface ScheduleView {
  schedule: RecurringSchedule;
  next: DateOnly | null;
  lastGenerated: DateOnly | null;
}

/** Schedules (not deleted) with next / last dates, sorted by scheduled day. */
export async function listSchedules(db: ExpensesDB, today: DateOnly = todaySG()): Promise<ScheduleView[]> {
  const [schedules, ledger] = await Promise.all([db.schedules.toArray(), db.occurrences.toArray()]);
  const byId = new Map<string, OccurrenceEntry[]>();
  for (const e of ledger) {
    const l = byId.get(e.scheduleId) ?? [];
    l.push(e);
    byId.set(e.scheduleId, l);
  }
  return schedules
    .filter((s) => s.status !== 'deleted')
    .map((s) => {
      const entries = byId.get(s.id) ?? [];
      const handled = new Set(entries.map((e) => e.key));
      const gen = entries.filter((e) => e.status === 'generated').map((e) => e.scheduledDate).sort();
      return { schedule: s, next: nextScheduledDate(s, handled, today), lastGenerated: gen.at(-1) ?? null };
    })
    .sort(
      (a, b) =>
        ruleSortKey(a.schedule.rule, a.schedule.customDay) - ruleSortKey(b.schedule.rule, b.schedule.customDay) ||
        a.schedule.name.localeCompare(b.schedule.name) ||
        a.schedule.createdAt - b.schedule.createdAt,
    );
}

/** Total scheduled monthly cost of active, valid schedules (not actual spending). */
export function monthlyScheduledTotal(list: RecurringSchedule[]): number {
  return list.filter((s) => s.status === 'active' && !s.needsReview).reduce((a, s) => a + s.amountCents, 0);
}

/** "Today", "1 January", "1 January 2028" (year only when not this year). */
export function describeNext(d: DateOnly | null, today: DateOnly): string {
  if (!d) return '—';
  if (d === today) return 'Today';
  const [month, year] = formatYearMonth(yearMonthOf(d)).split(' ');
  const day = Number(d.slice(8));
  return `${day} ${month}${year !== today.slice(0, 4) ? ` ${year}` : ''}`;
}

/** Compact form for list rows: "5 Jan", or "5 Jan 2028" when it is a year or more away. */
export function describeNextShort(d: DateOnly | null, today: DateOnly): string {
  if (!d) return '—';
  if (d === today) return 'today';
  const months = (Number(d.slice(0, 4)) - Number(today.slice(0, 4))) * 12 + Number(d.slice(5, 7)) - Number(today.slice(5, 7));
  const label = new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  return months >= 11 ? `${label} ${d.slice(0, 4)}` : label;
}
