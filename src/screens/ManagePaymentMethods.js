import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { PaymentSheet } from '../components/PaymentSheet';
import { ReorderList } from '../components/ReorderList';
import { SubpageHeader } from '../components/SubpageHeader';
import { ChevronRight } from '../components/icons';
import { navigate } from '../router';
import { describeError } from '../services/errors';
import { reorderPaymentMethods, restorePaymentMethod } from '../services/labels';
import { useDb } from '../state/AppContext';
import { useLabelLists } from '../state/labelLists';
import { showToast } from '../ui/Toast';
export function ManagePaymentMethods() {
    const db = useDb();
    const lists = useLabelLists();
    const [sheet, setSheet] = useState(null);
    if (!lists)
        return _jsx("main", { className: "page", children: _jsx(SubpageHeader, { title: "Manage Payment Methods", fallback: "/settings" }) });
    const active = lists.paymentMethods.active;
    return (_jsxs("main", { className: "page", children: [_jsx(SubpageHeader, { title: "Manage Payment Methods", fallback: "/settings" }), _jsx("button", { type: "button", className: "btn btn-primary", onClick: () => setSheet({ pm: null }), children: "\uFF0B Add New Payment Method" }), _jsx("p", { className: "hint", children: "\u283F Drag and drop to reorder payment methods." }), _jsxs("div", { className: "list-section-head", children: [_jsx("span", { children: "Payment Methods" }), _jsx("span", { className: "count", children: active.length })] }), active.length === 0 && _jsx("div", { className: "empty", children: "No payment methods. Add one to start logging." }), _jsx(ReorderList, { items: active, getId: (p) => p.id, getLabel: (p) => p.name, onReorder: (ids) => reorderPaymentMethods(db, ids).catch((e) => showToast({ message: describeError(e), tone: 'error' })), renderRow: (p) => (_jsxs("button", { type: "button", className: "label-row", onClick: () => setSheet({ pm: p }), "aria-label": `Edit ${p.name}`, children: [_jsx("span", { className: "label-name", children: p.name }), _jsx("span", { className: "pencil", "aria-hidden": "true", children: "\u270E" })] })) }), _jsxs("button", { type: "button", className: "group-item archived-link", onClick: () => navigate('/settings/payment-methods/archived'), children: [_jsx("span", { className: "ico", children: "\uD83D\uDDC4\uFE0F" }), _jsxs("span", { children: [_jsx("div", { className: "t", children: "Archived Payment Methods" }), _jsxs("div", { className: "d", children: [lists.paymentMethods.archived.length, " archived"] })] }), _jsx(ChevronRight, { className: "chev" })] }), sheet && _jsx(PaymentSheet, { method: sheet.pm, onClose: () => setSheet(null) })] }));
}
export function ArchivedPaymentMethods() {
    const db = useDb();
    const lists = useLabelLists();
    const archived = lists?.paymentMethods.archived ?? [];
    return (_jsxs("main", { className: "page", children: [_jsx(SubpageHeader, { title: "Archived Payment Methods", fallback: "/settings/payment-methods" }), _jsx("p", { className: "hint", children: "Archived methods are hidden when logging but stay on past expenses and in filters." }), lists && archived.length === 0 && _jsx("div", { className: "empty", children: "No archived payment methods" }), _jsx("ul", { className: "plain-list", children: archived.map((p) => (_jsxs("li", { className: "label-row static", children: [_jsx("span", { className: "label-name", children: p.name }), _jsx("button", { type: "button", className: "small-btn", onClick: async () => {
                                try {
                                    await restorePaymentMethod(db, p.id);
                                    showToast({ message: `“${p.name}” restored to the end of your list` });
                                }
                                catch (e) {
                                    showToast({ message: describeError(e), tone: 'error' });
                                }
                            }, children: "Restore" })] }, p.id))) })] }));
}
