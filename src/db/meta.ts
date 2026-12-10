import type { MetaKey } from '../domain/types';
import type { ExpensesDB } from './database';

export async function getMeta<T>(db: ExpensesDB, key: MetaKey): Promise<T | undefined> {
  const rec = await db.meta.get(key);
  return rec?.value as T | undefined;
}

export async function setMeta(db: ExpensesDB, key: MetaKey, value: unknown): Promise<void> {
  await db.meta.put({ key, value });
}
