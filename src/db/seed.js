import { now } from '../lib/clock';
import { today } from '../lib/dates';
import { newId } from '../lib/ids';
export const STARTER_CATEGORIES = [
    { name: 'Food', emoji: '🍴', colour: '#7796C9' },
    { name: 'Entertainment', emoji: '🎮', colour: '#A595BB' },
    { name: 'Transport', emoji: '🚆', colour: '#C6A16F' },
    { name: 'Shopping', emoji: '🛍️', colour: '#87ADA0' },
];
export const STARTER_PAYMENT_METHODS = ['Credit Card', 'Cash'];
export function buildSeed() {
    const t = now();
    const categories = STARTER_CATEGORIES.map((c, i) => ({
        id: newId(),
        ...c,
        sortOrder: i,
        archived: false,
        createdAt: t,
        updatedAt: t,
    }));
    const paymentMethods = STARTER_PAYMENT_METHODS.map((name, i) => ({
        id: newId(),
        name,
        sortOrder: i,
        archived: false,
        createdAt: t,
        updatedAt: t,
    }));
    const meta = [
        { key: 'initialisedAt', value: t },
        { key: 'firstUseAt', value: t },
        { key: 'trackingStartDate', value: today() },
        { key: 'lastPaymentMethodId', value: paymentMethods[0]?.id ?? null },
        { key: 'backupReminderEnabled', value: true },
        { key: 'lastBackupExportedAt', value: null },
    ];
    return { categories, paymentMethods, meta };
}
export async function seedNewDatabase(tx) {
    const seed = buildSeed();
    await tx.table('categories').bulkAdd(seed.categories);
    await tx.table('paymentMethods').bulkAdd(seed.paymentMethods);
    await tx.table('meta').bulkAdd(seed.meta);
}
