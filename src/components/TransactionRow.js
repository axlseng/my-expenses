import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { formatPurchaseDateTime } from '../lib/dates';
import { effectiveTime } from '../services/transactions';
import { formatCents } from '../lib/money';
import { UNKNOWN_CATEGORY, UNKNOWN_PAYMENT } from '../state/lookups';
import { showToast } from '../ui/Toast';
import { SmallRepeatIcon } from './icons';
import { useLongPress } from './useLongPress';
export function TransactionRow(props) {
    const { tx, lookups, today } = props;
    const { pressing, handlers } = useLongPress(() => props.onOpen(tx), () => showToast({ message: 'Press and hold to edit', durationMs: 1800 }));
    const cat = lookups.categories.get(tx.categoryId) ?? UNKNOWN_CATEGORY;
    const pm = lookups.paymentMethods.get(tx.paymentMethodId) ?? UNKNOWN_PAYMENT;
    const remarks = tx.remarks.trim();
    const when = formatPurchaseDateTime(tx.transactionDate, effectiveTime(tx), today);
    const amount = formatCents(tx.amountCents);
    const label = `${cat.name}${remarks ? `, ${remarks}` : ''}, ${amount}, ${when}, ${pm.name}${tx.source === 'recurring' ? ', recurring' : ''}. Activate to edit.`;
    return (_jsxs("button", { type: "button", className: `tx-row${pressing ? ' pressing' : ''}`, ...handlers, "aria-label": label, children: [_jsx("span", { className: "tx-emoji", "aria-hidden": "true", children: cat.emoji || '•' }), _jsxs("span", { className: "tx-main", "aria-hidden": "true", children: [_jsxs("span", { className: "tx-title", children: [_jsx("span", { className: "cat", children: cat.name }), remarks && _jsxs("span", { className: "remarks", children: ["\u00B7 ", remarks] })] }), _jsx("span", { className: "tx-sub", children: when }), _jsxs("span", { className: "tx-sub", children: [pm.name, tx.source === 'recurring' && (_jsxs("span", { className: "recurring-mark", children: [_jsx(SmallRepeatIcon, {}), " Recurring"] }))] })] }), _jsx("span", { className: "tx-amount", "aria-hidden": "true", children: amount })] }));
}
