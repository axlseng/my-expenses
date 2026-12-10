/**
 * The one transaction row used everywhere:
 *   [emoji]  Category · remarks            S$8.50
 *            Today, 1:24 PM
 *            Payment method  (↻ Recurring)
 */
import type { Transaction } from '../domain/types';
import { dateOfTimestamp, formatRelativeTimestamp, type DateOnly } from '../lib/dates';
import { formatCents } from '../lib/money';
import { UNKNOWN_CATEGORY, UNKNOWN_PAYMENT, type Lookups } from '../state/lookups';
import { SmallRepeatIcon } from './icons';

export function TransactionRow(props: {
  tx: Transaction;
  lookups: Lookups;
  today: DateOnly;
  /** When shown under a purchase-day heading that differs from the logging day, prefix "Logged". */
  showLoggedPrefix?: boolean;
  onOpen: (tx: Transaction) => void;
}) {
  const { tx, lookups, today } = props;
  const cat = lookups.categories.get(tx.categoryId) ?? UNKNOWN_CATEGORY;
  const pm = lookups.paymentMethods.get(tx.paymentMethodId) ?? UNKNOWN_PAYMENT;
  const remarks = tx.remarks.trim();
  const when = formatRelativeTimestamp(tx.loggedAt, today);
  const loggedDifferentDay = props.showLoggedPrefix && dateOfTimestamp(tx.loggedAt) !== tx.transactionDate;
  const amount = formatCents(tx.amountCents);
  const label = `${cat.name}${remarks ? `, ${remarks}` : ''}, ${amount}, logged ${when}, ${pm.name}${
    tx.source === 'recurring' ? ', recurring' : ''
  }. Tap to edit.`;
  return (
    <button type="button" className="tx-row" onClick={() => props.onOpen(tx)} aria-label={label}>
      <span className="tx-emoji" aria-hidden="true">
        {cat.emoji || '•'}
      </span>
      <span className="tx-main" aria-hidden="true">
        <span className="tx-title">
          <span className="cat">{cat.name}</span>
          {remarks && <span className="remarks">· {remarks}</span>}
        </span>
        <span className="tx-sub">
          {loggedDifferentDay ? 'Logged ' : ''}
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
