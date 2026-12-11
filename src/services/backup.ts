/**
 * Full JSON backup and restore.
 *
 * - createBackup reads every store in ONE read transaction (a coherent snapshot).
 * - parseBackup validates everything (types, ranges, unique IDs, references, ledger) BEFORE any
 *   live data is touched. Anything wrong → BackupError, nothing changes.
 * - restoreBackup replaces all stores inside ONE read-write transaction: if anything fails, the
 *   browser rolls the whole transaction back and the previous data stays exactly as it was.
 *   Recurring catch-up runs only after the restore has committed.
 */
import type { ExpensesDB } from '../db/database';
import type {
  Category,
  Favourite,
  MetaKey,
  MetaRecord,
  OccurrenceEntry,
  PaymentMethod,
  RecurringSchedule,
  ScheduleGap,
  ScheduleRevision,
  Transaction,
} from '../domain/types';
import { now } from '../lib/clock';
import { isValidDate, isValidTime, isValidYearMonth, localParts } from '../lib/dates';
import { MAX_AMOUNT_CENTS } from '../lib/money';

export const BACKUP_FORMAT = 'my-expenses-backup';
/** Bump when the backup layout changes; add a migration in MIGRATIONS for the old number. */
export const BACKUP_FORMAT_VERSION = 1;
export const DB_SCHEMA_VERSION = 1;

export interface BackupData {
  categories: Category[];
  paymentMethods: PaymentMethod[];
  transactions: Transaction[];
  schedules: RecurringSchedule[];
  occurrences: OccurrenceEntry[];
  favourites: Favourite[];
  meta: MetaRecord[];
}

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  formatVersion: number;
  schemaVersion: number;
  appVersion: string;
  /** ISO time (UTC) and epoch ms of the export. */
  exportedAt: string;
  exportedAtMs: number;
  timeZone: 'Asia/Singapore';
  counts: Record<keyof BackupData, number>;
  data: BackupData;
}

export class BackupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupError';
  }
}

const STORE_NAMES = ['categories', 'paymentMethods', 'transactions', 'schedules', 'occurrences', 'favourites', 'meta'] as const;
const stores = (db: ExpensesDB) => STORE_NAMES.map((n) => db.table(n));

/** Meta keys that belong in a backup. Transient UI state (e.g. reminder dismissal) is left out. */
const BACKED_UP_META: ReadonlySet<MetaKey> = new Set<MetaKey>([
  'initialisedAt',
  'firstUseAt',
  'trackingStartDate',
  'lastPaymentMethodId',
  'backupReminderEnabled',
  'lastBackupExportedAt',
]);

const pad = (n: number) => String(n).padStart(2, '0');

/** "Expenses_Backup_2026-12-11_0941.json" (Singapore time). */
export function backupFileName(ts: number, kind: 'Backup' | 'Export' = 'Backup', ext = 'json'): string {
  const p = localParts(ts);
  return `Expenses_${kind}_${p.year}-${pad(p.month)}-${pad(p.day)}_${pad(p.hour)}${pad(p.minute)}.${ext}`;
}

export async function readSnapshot(db: ExpensesDB): Promise<BackupData> {
  return db.transaction('r', stores(db), async () => {
    const [categories, paymentMethods, transactions, schedules, occurrences, favourites, meta] = await Promise.all([
      db.categories.toArray(),
      db.paymentMethods.toArray(),
      db.transactions.toArray(),
      db.schedules.toArray(),
      db.occurrences.toArray(),
      db.favourites.toArray(),
      db.meta.toArray(),
    ]);
    return {
      categories,
      paymentMethods,
      transactions,
      schedules,
      occurrences,
      favourites,
      meta: meta.filter((m) => BACKED_UP_META.has(m.key)),
    };
  });
}

export function countsOf(d: BackupData): Record<keyof BackupData, number> {
  return {
    categories: d.categories.length,
    paymentMethods: d.paymentMethods.length,
    transactions: d.transactions.length,
    schedules: d.schedules.filter((s) => s.status !== 'deleted').length,
    occurrences: d.occurrences.length,
    favourites: d.favourites.length,
    meta: d.meta.length,
  };
}

export async function createBackup(db: ExpensesDB, appVersion: string): Promise<{ file: BackupFile; json: string; name: string }> {
  const data = await readSnapshot(db);
  const t = now();
  const file: BackupFile = {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: DB_SCHEMA_VERSION,
    appVersion,
    exportedAt: new Date(t).toISOString(),
    exportedAtMs: t,
    timeZone: 'Asia/Singapore',
    counts: countsOf(data),
    data,
  };
  return { file, json: JSON.stringify(file), name: backupFileName(t) };
}

// ---------------------------------------------------------------- validation

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown, max = 500): v is string => typeof v === 'string' && v.length <= max;
const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 100;
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
const isTs = (v: unknown): v is number => isNum(v) && v >= 0 && v < 8.64e15;
const isCents = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0 && (v as number) <= MAX_AMOUNT_CENTS;
const COLOUR = /^#[0-9a-fA-F]{6}$/;

class Checker {
  constructor(private what: string) {}
  fail(i: number, msg: string): never {
    throw new BackupError(`${this.what} #${i + 1}: ${msg}`);
  }
}

function uniqueIds<T>(rows: T[], key: (r: T) => string, what: string): Set<string> {
  const seen = new Set<string>();
  for (const r of rows) {
    const k = key(r);
    if (seen.has(k)) throw new BackupError(`${what}: the ID ${k} appears twice`);
    seen.add(k);
  }
  return seen;
}

function arr(data: Obj, name: keyof BackupData): unknown[] {
  const v = data[name];
  if (!Array.isArray(v)) throw new BackupError(`The backup has no ${name} list`);
  return v;
}

function checkLabelBase(r: unknown, i: number, c: Checker): Obj {
  if (!isObj(r)) c.fail(i, 'not a record');
  if (!isId(r.id)) c.fail(i, 'missing ID');
  if (!isStr(r.name, 200) || r.name.trim() === '') c.fail(i, 'missing name');
  if (!isNum(r.sortOrder)) c.fail(i, 'bad order');
  if (!isBool(r.archived)) c.fail(i, 'bad archived flag');
  if (!isTs(r.createdAt) || !isTs(r.updatedAt)) c.fail(i, 'bad timestamps');
  return r;
}

const SOURCES = new Set(['manual', 'favourite', 'recurring']);
const RULES = new Set(['first', 'last', 'custom']);
const STATUSES = new Set(['active', 'paused', 'deleted']);
const OCC = new Set(['generated', 'deleted', 'skipped']);

function checkRuleFields(r: Obj, i: number, c: Checker) {
  if (!isStr(r.name, 200) || r.name.trim() === '') c.fail(i, 'missing name');
  if (!isCents(r.amountCents)) c.fail(i, 'amount out of range');
  if (!isId(r.categoryId) || !isId(r.paymentMethodId)) c.fail(i, 'missing category or payment method');
  if (!isStr(r.remarks, 1000)) c.fail(i, 'bad remarks');
  if (!RULES.has(r.rule as string)) c.fail(i, 'bad repeat rule');
  if (r.rule === 'custom' && !(Number.isInteger(r.customDay) && (r.customDay as number) >= 1 && (r.customDay as number) <= 31))
    c.fail(i, 'bad day of month');
}

/** Old backup layouts → current layout. Empty while only version 1 exists. */
const MIGRATIONS: Record<number, (f: Obj) => Obj> = {};

/**
 * Parse and fully validate a backup file's text. Never touches the database.
 * Throws BackupError with a plain-language reason.
 */
export function parseBackup(text: string): BackupFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError('This file isn’t a valid backup (it can’t be read as JSON). It may be damaged or the wrong file.');
  }
  if (!isObj(raw) || raw.format !== BACKUP_FORMAT) throw new BackupError('This file isn’t a My Expenses backup.');
  let version = raw.formatVersion;
  if (!Number.isInteger(version) || (version as number) < 1) throw new BackupError('This backup has no valid version number.');
  if ((version as number) > BACKUP_FORMAT_VERSION)
    throw new BackupError('This backup was made by a newer version of the app. Update the app (close and reopen it), then try again.');
  let f: Obj = raw;
  while ((version as number) < BACKUP_FORMAT_VERSION) {
    const m = MIGRATIONS[version as number];
    if (!m) throw new BackupError(`Backups of version ${version} can’t be restored by this app.`);
    f = m(f);
    version = f.formatVersion;
  }
  if (!isTs(f.exportedAtMs)) throw new BackupError('This backup has no valid export date.');
  if (!isObj(f.data)) throw new BackupError('This backup has no data section.');
  const d = f.data;

  // Labels
  const cc: Checker = new Checker('Category');
  const categories = arr(d, 'categories').map((r, i) => {
    const o = checkLabelBase(r, i, cc);
    if (!isStr(o.emoji, 40)) cc.fail(i, 'bad emoji');
    if (!isStr(o.colour) || !COLOUR.test(o.colour)) cc.fail(i, 'bad colour');
    return o as unknown as Category;
  });
  const pc: Checker = new Checker('Payment method');
  const paymentMethods = arr(d, 'paymentMethods').map((r, i) => checkLabelBase(r, i, pc) as unknown as PaymentMethod);
  const catIds = uniqueIds(categories, (c) => c.id, 'Categories');
  const pmIds = uniqueIds(paymentMethods, (p) => p.id, 'Payment methods');
  if (categories.length === 0) throw new BackupError('This backup has no categories.');
  if (paymentMethods.length === 0) throw new BackupError('This backup has no payment methods.');

  // Schedules
  const sc: Checker = new Checker('Recurring expense');
  const schedules = arr(d, 'schedules').map((r, i) => {
    if (!isObj(r)) sc.fail(i, 'not a record');
    if (!isId(r.id)) sc.fail(i, 'missing ID');
    checkRuleFields(r, i, sc);
    if (!STATUSES.has(r.status as string)) sc.fail(i, 'bad status');
    if (!isBool(r.needsReview)) sc.fail(i, 'bad review flag');
    if (!isValidDate(r.startDate)) sc.fail(i, 'bad start date');
    if (!isTs(r.createdAt) || !isTs(r.updatedAt)) sc.fail(i, 'bad timestamps');
    if (!catIds.has(r.categoryId as string) || !pmIds.has(r.paymentMethodId as string)) sc.fail(i, 'its category or payment method is missing');
    if (!Array.isArray(r.revisions) || r.revisions.length === 0) sc.fail(i, 'has no history');
    (r.revisions as unknown[]).forEach((rev) => {
      if (!isObj(rev)) sc.fail(i, 'bad history entry');
      checkRuleFields(rev, i, sc);
      if (!isValidYearMonth(rev.effectiveFrom)) sc.fail(i, 'bad history month');
      if (rev.effectiveDate !== undefined && !isValidDate(rev.effectiveDate)) sc.fail(i, 'bad history date');
      if (!isTs(rev.createdAt)) sc.fail(i, 'bad history timestamp');
      if (!catIds.has(rev.categoryId as string) || !pmIds.has(rev.paymentMethodId as string)) sc.fail(i, 'its history refers to a missing category or payment method');
    });
    if (!Array.isArray(r.gaps)) sc.fail(i, 'bad pause history');
    (r.gaps as unknown[]).forEach((g) => {
      if (!isObj(g) || !isValidDate(g.from) || (g.to !== undefined && !isValidDate(g.to)) || (g.reason !== 'paused' && g.reason !== 'blocked'))
        sc.fail(i, 'bad pause history');
    });
    return r as unknown as RecurringSchedule & { revisions: ScheduleRevision[]; gaps: ScheduleGap[] };
  });
  const schedIds = uniqueIds(schedules, (s) => s.id, 'Recurring expenses');

  // Transactions
  const tc: Checker = new Checker('Expense');
  const transactions = arr(d, 'transactions').map((r, i) => {
    if (!isObj(r)) tc.fail(i, 'not a record');
    if (!isId(r.id)) tc.fail(i, 'missing ID');
    if (!isCents(r.amountCents)) tc.fail(i, 'amount out of range');
    if (!catIds.has(r.categoryId as string)) tc.fail(i, 'its category is missing');
    if (!pmIds.has(r.paymentMethodId as string)) tc.fail(i, 'its payment method is missing');
    if (!isValidDate(r.transactionDate)) tc.fail(i, 'bad date');
    if (r.transactionTime !== undefined && r.transactionTime !== null && !isValidTime(r.transactionTime)) tc.fail(i, 'bad time');
    if (!isTs(r.loggedAt) || !isTs(r.updatedAt)) tc.fail(i, 'bad timestamps');
    if (!isStr(r.remarks, 1000)) tc.fail(i, 'bad remarks');
    if (!SOURCES.has(r.source as string)) tc.fail(i, 'bad source');
    if (r.favouriteId !== undefined && !isId(r.favouriteId)) tc.fail(i, 'bad favourite link');
    if (r.scheduleId !== undefined && !schedIds.has(r.scheduleId as string)) tc.fail(i, 'its recurring expense is missing');
    if (r.occurrenceKey !== undefined && !isStr(r.occurrenceKey, 200)) tc.fail(i, 'bad recurring key');
    return r as unknown as Transaction;
  });
  const txIds = uniqueIds(transactions, (t) => t.id, 'Expenses');
  uniqueIds(
    transactions.filter((t) => t.occurrenceKey !== undefined),
    (t) => t.occurrenceKey!,
    'Recurring expense months',
  );

  // Occurrence ledger
  const oc: Checker = new Checker('Recurring ledger entry');
  const occurrences = arr(d, 'occurrences').map((r, i) => {
    if (!isObj(r)) oc.fail(i, 'not a record');
    if (!isStr(r.key, 200) || !schedIds.has(r.scheduleId as string)) oc.fail(i, 'refers to a missing recurring expense');
    if (r.key !== `${r.scheduleId}|${r.period}`) oc.fail(i, 'key doesn’t match its month');
    if (!isValidYearMonth(r.period) || !isValidDate(r.scheduledDate)) oc.fail(i, 'bad month or date');
    if (!OCC.has(r.status as string)) oc.fail(i, 'bad status');
    if (r.status === 'generated' && !txIds.has(r.transactionId as string)) oc.fail(i, 'its expense is missing');
    if (!isTs(r.createdAt) || !isTs(r.updatedAt)) oc.fail(i, 'bad timestamps');
    return r as unknown as OccurrenceEntry;
  });
  uniqueIds(occurrences, (o) => o.key, 'Recurring ledger');

  // Favourites
  const fc: Checker = new Checker('Favourite');
  const favourites = arr(d, 'favourites').map((r, i) => {
    if (!isObj(r)) fc.fail(i, 'not a record');
    if (!isId(r.id)) fc.fail(i, 'missing ID');
    if (!isStr(r.name, 200) || r.name.trim() === '') fc.fail(i, 'missing name');
    if (!isCents(r.amountCents)) fc.fail(i, 'amount out of range');
    if (!catIds.has(r.categoryId as string) || !pmIds.has(r.paymentMethodId as string)) fc.fail(i, 'its category or payment method is missing');
    if (!isStr(r.remarks, 1000) || !isNum(r.sortOrder)) fc.fail(i, 'bad remarks or order');
    if (!isTs(r.createdAt) || !isTs(r.updatedAt)) fc.fail(i, 'bad timestamps');
    return r as unknown as Favourite;
  });
  uniqueIds(favourites, (x) => x.id, 'Favourites');

  // Meta: keep known keys with valid values; repair preferences that point at missing items.
  const metaIn = arr(d, 'meta');
  const meta = new Map<MetaKey, unknown>();
  for (const m of metaIn) {
    if (!isObj(m) || typeof m.key !== 'string' || !BACKED_UP_META.has(m.key as MetaKey)) continue;
    meta.set(m.key as MetaKey, m.value);
  }
  const ts = meta.get('trackingStartDate');
  if (ts !== undefined && !isValidDate(ts)) throw new BackupError('This backup has an invalid tracking start date.');
  const activePms = paymentMethods.filter((p) => !p.archived).sort((a, b) => a.sortOrder - b.sortOrder);
  const lastPm = meta.get('lastPaymentMethodId');
  if (typeof lastPm !== 'string' || !activePms.some((p) => p.id === lastPm)) meta.set('lastPaymentMethodId', activePms[0]?.id ?? null);
  if (typeof meta.get('backupReminderEnabled') !== 'boolean') meta.set('backupReminderEnabled', true);
  for (const k of ['initialisedAt', 'firstUseAt'] as const) if (!isTs(meta.get(k))) meta.set(k, f.exportedAtMs);
  if (!isValidDate(meta.get('trackingStartDate'))) {
    const earliest = transactions.map((t) => t.transactionDate).sort()[0];
    if (earliest) meta.set('trackingStartDate', earliest);
  }

  const data: BackupData = {
    categories,
    paymentMethods,
    transactions,
    schedules,
    occurrences,
    favourites,
    meta: [...meta.entries()].map(([key, value]) => ({ key, value })),
  };
  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: DB_SCHEMA_VERSION,
    appVersion: isStr(f.appVersion, 50) ? f.appVersion : '',
    exportedAt: new Date(f.exportedAtMs as number).toISOString(),
    exportedAtMs: f.exportedAtMs as number,
    timeZone: 'Asia/Singapore',
    counts: countsOf(data),
    data,
  };
}

/**
 * Replace ALL app data with a validated backup, atomically. Returns the counts read back after
 * the commit. Throws (and leaves the previous data untouched) on any failure.
 * `failAfterClear` is for tests only: simulates a crash midway to prove the rollback.
 */
export async function restoreBackup(db: ExpensesDB, b: BackupFile, opts: { failAfterClear?: boolean } = {}): Promise<Record<keyof BackupData, number>> {
  const d = b.data;
  await db.transaction('rw', stores(db), async () => {
    await Promise.all(stores(db).map((t) => t.clear()));
    if (opts.failAfterClear) throw new Error('Simulated failure during restore');
    await db.categories.bulkAdd(d.categories);
    await db.paymentMethods.bulkAdd(d.paymentMethods);
    await db.schedules.bulkAdd(d.schedules);
    await db.transactions.bulkAdd(d.transactions);
    await db.occurrences.bulkAdd(d.occurrences);
    await db.favourites.bulkAdd(d.favourites);
    // The restored data matches the file that was just restored, so it counts as backed up.
    const meta = d.meta.filter((m) => m.key !== 'lastBackupExportedAt');
    meta.push({ key: 'lastBackupExportedAt', value: b.exportedAtMs });
    await db.meta.bulkAdd(meta);
  });
  // Verify what actually committed.
  const after = countsOf(await readSnapshot(db));
  const expected = countsOf(d);
  for (const k of ['categories', 'paymentMethods', 'transactions', 'schedules', 'occurrences', 'favourites'] as const) {
    if (after[k] !== expected[k]) throw new BackupError(`Restore check failed: expected ${expected[k]} ${k}, found ${after[k]}.`);
  }
  return after;
}
