/**
 * Opens the database and reports a clear state. A failure to open is NEVER treated
 * as an empty database, and nothing is ever reset automatically.
 */
import Dexie from 'dexie';
import { ExpensesDB } from './database';

export type DbErrorKind = 'blocked' | 'newer_version' | 'quota' | 'unavailable' | 'unknown';

export interface DbError {
  kind: DbErrorKind;
  message: string;
  detail?: string;
}

export function classifyDbError(err: unknown): DbError {
  const name = (err as { name?: string })?.name ?? '';
  const inner = (err as { inner?: { name?: string } })?.inner?.name ?? '';
  const detail = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  const has = (n: string) => name === n || inner === n;
  if (has('VersionError')) {
    return {
      kind: 'newer_version',
      message:
        'Your data was saved by a newer version of the app. Close the app fully and reopen it to load the latest version. Your data has not been changed.',
      detail,
    };
  }
  if (has('BlockedError') || has('DatabaseClosedError')) {
    return {
      kind: 'blocked',
      message:
        'The app is open somewhere else (another tab or window) and is blocking an update. Close the other copies, then tap Try again.',
      detail,
    };
  }
  if (has('QuotaExceededError')) {
    return {
      kind: 'quota',
      message:
        'Your phone is out of storage space for this app. Free up some space, then tap Try again. Your saved data has not been changed.',
      detail,
    };
  }
  if (has('MissingAPIError') || has('InvalidStateError') || has('SecurityError')) {
    return {
      kind: 'unavailable',
      message:
        'This browser is not allowing the app to store data (for example in Private Browsing). Open the installed app from your Home Screen instead.',
      detail,
    };
  }
  return {
    kind: 'unknown',
    message: 'Your data could not be loaded. Nothing has been deleted. Tap Try again, or close and reopen the app.',
    detail,
  };
}

let instance: ExpensesDB | null = null;

/** The app's database. Only valid after openDatabase() has succeeded. */
export function getDb(): ExpensesDB {
  if (!instance) throw new Error('Database not open yet');
  return instance;
}

/** For tests: use a specific database instance. */
export function setDbForTesting(db: ExpensesDB | null): void {
  instance = db;
}

export async function openDatabase(onVersionChange?: () => void): Promise<ExpensesDB> {
  if (instance?.isOpen()) return instance;
  const db = new ExpensesDB();
  db.on('versionchange', () => {
    // A newer version of the app opened the database elsewhere. Close ours so it can upgrade,
    // and ask the user to reload. (Dexie closes automatically; we just notify.)
    onVersionChange?.();
  });
  db.on('blocked', () => {
    // Upgrade is waiting for another open copy; open() keeps waiting, the UI shows a hint.
  });
  try {
    await db.open();
  } catch (err) {
    db.close();
    throw classifyDbError(err);
  }
  instance = db;
  return db;
}

export type PersistState = 'granted' | 'denied' | 'unsupported' | 'unknown';

/**
 * Asks the browser to keep this app's storage (not guaranteed). Returns the result
 * so the Data & Backup screen can report it honestly.
 */
export async function requestPersistentStorage(): Promise<PersistState> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) return 'unsupported';
    if (navigator.storage.persisted && (await navigator.storage.persisted())) return 'granted';
    return (await navigator.storage.persist()) ? 'granted' : 'denied';
  } catch {
    return 'unknown';
  }
}

export { Dexie };
