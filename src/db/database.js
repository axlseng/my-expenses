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
import Dexie from 'dexie';
import { seedNewDatabase } from './seed';
export const DB_NAME = 'my-expenses';
export class ExpensesDB extends Dexie {
    transactions;
    categories;
    paymentMethods;
    schedules;
    occurrences;
    favourites;
    meta;
    constructor(name = DB_NAME) {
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
