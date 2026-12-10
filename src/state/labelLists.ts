import { useLiveQuery } from 'dexie-react-hooks';
import { listCategories, listPaymentMethods } from '../db/queries';
import type { Category, PaymentMethod } from '../domain/types';
import { useDb } from './AppContext';

export interface LabelLists {
  categories: { active: Category[]; archived: Category[] };
  paymentMethods: { active: PaymentMethod[]; archived: PaymentMethod[] };
}

/** Active (in Settings order) and archived categories/payment methods. Undefined while loading. */
export function useLabelLists(): LabelLists | undefined {
  const db = useDb();
  return useLiveQuery(async () => {
    const [categories, paymentMethods] = await Promise.all([listCategories(db), listPaymentMethods(db)]);
    return { categories, paymentMethods };
  }, [db]);
}
