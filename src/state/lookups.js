import { useLiveQuery } from 'dexie-react-hooks';
import { useDb } from './AppContext';
const EMPTY = { categories: new Map(), paymentMethods: new Map() };
/** All categories and payment methods (active and archived) keyed by ID. Updates live. */
export function useLookups() {
    const db = useDb();
    return (useLiveQuery(async () => {
        const [cats, pms] = await Promise.all([db.categories.toArray(), db.paymentMethods.toArray()]);
        return {
            categories: new Map(cats.map((c) => [c.id, c])),
            paymentMethods: new Map(pms.map((p) => [p.id, p])),
        };
    }, [db]) ?? EMPTY);
}
/** Fallbacks used if a reference is ever missing, so a row still renders. */
export const UNKNOWN_CATEGORY = { name: 'Unknown category', emoji: '❔', colour: '#AAB0B8' };
export const UNKNOWN_PAYMENT = { name: 'Unknown method' };
