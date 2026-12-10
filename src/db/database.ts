/**
 * Local IndexedDB database (via Dexie). This is the single source of truth for all screens.
 *
 * Schema versions are append-only: never edit or delete an existing version block.
 * To change indexes later, add `this.version(N + 1).stores({...})` with an upgrade
 * function that transforms data in place. Data is never cleared on upgrade.
 *
 * Stores (indexes listed; other fields are stored but not indexed):
 *   transactions   id, transactionDate, loggedAt, categoryId, paymentMethodId, scheduleId, &occurrenceKey
 *   categories     id, sortOrder
 *   paymentMethods id, sortOrder
 *   schedules      id, status
 *   occurrences    key (scheduleId|YYYY-MM), scheduleId, transactionId
 *   favourites     id, sortOrder
 *   meta           key
 */
import Dexie, { type EntityTable } from 'dexie';
import type {
  Category,
  Favourite,
  MetaRecord,
  OccurrenceEntry,
  PaymentMethod,
  RecurringSchedule,
  Transaction,
} from '../domain/types';
import { seedNewDatabase } from './seed';

export const DB_NAME = 'my-expenses';

export class ExpensesDB extends Dexie {
  transactions!: EntityTable<Transaction, 'id'>;
  categories!: EntityTable<Category, 'id'>;
  paymentMethods!: EntityTable<PaymentMethod, 'id'>;
  schedules!: EntityTable<RecurringSchedule, 'id'>;
  occurrences!: EntityTable<OccurrenceEntry, 'key'>;
  favourites!: EntityTable<Favourite, 'id'>;
  meta!: EntityTable<MetaRecord, 'key'>;

  constructor(name: string = DB_NAME) {
    super(name);
    this.version(1).stores({
      transactions: 'id, transactionDate, loggedAt, categoryId, paymentMethodId, scheduleId, &occurrenceKey',
      categories: 'id, sortOrder',
      paymentMethods: 'id, sortOrder',
      schedules: 'id, status',
      occurrences: 'key, scheduleId, transactionId',
      favourites: 'id, sortOrder',
      meta: 'key',
    });
    // Runs exactly once, only when the database is created for the very first time.
    // It never runs on upgrades, on errors or after a restore.
    this.on('populate', (tx) => seedNewDatabase(tx));
  }
}
