import { useLiveQuery } from 'dexie-react-hooks';
import { listCategories, listPaymentMethods } from '../db/queries';
import { useDb } from './AppContext';
/** Active (in Settings order) and archived categories/payment methods. Undefined while loading. */
export function useLabelLists() {
    const db = useDb();
    return useLiveQuery(async () => {
        const [categories, paymentMethods] = await Promise.all([listCategories(db), listPaymentMethods(db)]);
        return { categories, paymentMethods };
    }, [db]);
}
