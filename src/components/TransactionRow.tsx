/**
 * The one transaction row used everywhere:
 *   [emoji]  Category · remarks            S$8.50
 *            Today, 1:24 PM      (purchase date and time)
 *            Payment method  (↻ Recurring)
 */
import type { Transaction } from '../domain/types';
import { formatPurchaseDateTime, type DateOnly } from '../lib/dates';
import { effectiveTime } from '../services/transactions';
import { formatCents } from '../lib/money';
import { UNKNOWN_CATEGORY, UNKNOWN_PAYMENT, type Lookups } from '../state/lookups';
import { showToast } from '../ui/Toast';
import { SmallRepeatIcon } from './icons';
import { useLongPress } from './useLongPress';

export function TransactionRow(props: {
  tx: Transaction;
  lookups: Lookups;
  today: DateOnly;
  onOpen: (tx: Transaction) => void;
}) {
  const { tx, lookups, today } = props;
  const { pressing, handlers } = useLongPress(
    () => props.onOpen(tx),
    () => showToast({ message: 'Press and hold to edit', durationMs: 1800 }),
  );
  const cat = lookups.categories.get(tx.categoryId) ?? UNKNOWN_CATEGORY;
  const pm = lookups.paymentMethods.get(tx.paymentMethodId) ?? UNKNOWN_PAYMENT;
  const remarks = tx.remarks.trim();
  const when = formatPurchaseDateTime(tx.transactionDate, effectiveTime(tx), today);
  const amount = formatCents(tx.amountCents);
  const label = `${cat.name}${remarks ? `, ${remarks}` : ''}, ${amount}, ${when}, ${pm.name}${
    tx.source === 'recurring' ? ', recurring' : ''
  }. Activate to edit.`;
  return (
    <button type="button" className={`tx-row${pressing ? ' pressing' : ''}`} {...handlers} aria-label={label}>
      <span className="tx-emoji" aria-hidden="true">
        {cat.emoji || '•'}
      </span>
      <span className="tx-main" aria-hidden="true">
        <span className="tx-title">
          <span className="cat">{cat.name}</span>
          {remarks && <span className="remarks">· {remarks}</span>}
        </span>
        <span className="tx-sub">
          {when}
        </span>
        <span className="tx-sub">
          {pm.name}
          {tx.source === 'recurring' && (
            <span className="recurring-mark">
              <SmallRepeatIcon /> Recurring
            </span>
          )}
        </span>
      </span>
      <span className="tx-amount" aria-hidden="true">
        {amount}
      </span>
    </button>
  );
}
