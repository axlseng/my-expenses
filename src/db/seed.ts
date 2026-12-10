/**
 * Starter definitions for a brand-new database. Only editable labels are seeded:
 * no transactions, schedules, favourites or backup history. Every seeded item can be
 * renamed, reordered, archived or deleted like any user-created one.
 */
import type { Transaction as DexieTransaction } from 'dexie';
import type { Category, MetaRecord, PaymentMethod } from '../domain/types';
import { now } from '../lib/clock';
import { today } from '../lib/dates';
import { newId } from '../lib/ids';

export const STARTER_CATEGORIES: ReadonlyArray<Pick<Category, 'name' | 'emoji' | 'colour'>> = [
  { name: 'Food', emoji: '🍴', colour: '#7796C9' },
  { name: 'Entertainment', emoji: '🎮', colour: '#A595BB' },
  { name: 'Transport', emoji: '🚆', colour: '#C6A16F' },
  { name: 'Shopping', emoji: '🛍️', colour: '#87ADA0' },
];

export const STARTER_PAYMENT_METHODS: ReadonlyArray<string> = ['Credit Card', 'Cash'];

export function buildSeed(): { categories: Category[]; paymentMethods: PaymentMethod[]; meta: MetaRecord[] } {
  const t = now();
  const categories: Category[] = STARTER_CATEGORIES.map((c, i) => ({
    id: newId(),
    ...c,
    sortOrder: i,
    archived: false,
    createdAt: t,
    updatedAt: t,
  }));
  const paymentMethods: PaymentMethod[] = STARTER_PAYMENT_METHODS.map((name, i) => ({
    id: newId(),
    name,
    sortOrder: i,
    archived: false,
    createdAt: t,
    updatedAt: t,
  }));
  const meta: MetaRecord[] = [
    { key: 'initialisedAt', value: t },
    { key: 'firstUseAt', value: t },
    { key: 'trackingStartDate', value: today() },
    { key: 'lastPaymentMethodId', value: paymentMethods[0]?.id ?? null },
    { key: 'backupReminderEnabled', value: true },
    { key: 'lastBackupExportedAt', value: null },
  ];
  return { categories, paymentMethods, meta };
}

export async function seedNewDatabase(tx: DexieTransaction): Promise<void> {
  const seed = buildSeed();
  await tx.table('categories').bulkAdd(seed.categories);
  await tx.table('paymentMethods').bulkAdd(seed.paymentMethods);
  await tx.table('meta').bulkAdd(seed.meta);
}
