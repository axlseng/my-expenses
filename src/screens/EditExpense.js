import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/** Edit Expense: same fields as logging, for an existing record. Same ID and logging time are kept. */
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { ExpenseForm } from '../components/ExpenseForm';
import { SubpageHeader } from '../components/SubpageHeader';
import { formatRelativeTimestamp, isValidTime } from '../lib/dates';
import { formatCents, parseAmount } from '../lib/money';
import { addNavigationGuard, goBack, navigate, useLocation } from '../router';
import { describeError } from '../services/errors';
import { deleteTransaction, effectiveTime, restoreTransaction, updateTransaction } from '../services/transactions';
import { useDb, useToday } from '../state/AppContext';
import { useLabelLists } from '../state/labelLists';
import { confirmDialog } from '../ui/Dialog';
import { showToast } from '../ui/Toast';
export function EditExpense({ id }) {
    const db = useDb();
    const today = useToday();
    const loc = useLocation();
    const from = loc.state?.from ?? '/';
    const lists = useLabelLists();
    const original = useLiveQuery(async () => (await db.transactions.get(id)) ?? null, [db, id]);
    const scheduleId = original?.scheduleId;
    const schedule = useLiveQuery(async () => (scheduleId ? ((await db.schedules.get(scheduleId)) ?? null) : null), [db, scheduleId]);
    const [fields, setFields] = useState(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);
    const loadedRef = useRef(null);
    useEffect(() => {
        if (original && !loadedRef.current) {
            loadedRef.current = original;
            setFields({
                amountText: (original.amountCents / 100).toFixed(2),
                categoryId: original.categoryId,
                paymentMethodId: original.paymentMethodId,
                date: original.transactionDate,
                time: effectiveTime(original) ?? '',
                remarks: original.remarks,
            });
        }
    }, [original]);
    const base = loadedRef.current;
    const amount = fields ? parseAmount(fields.amountText) : null;
    const changed = !!base &&
        !!fields &&
        (!amount?.ok ||
            amount.cents !== base.amountCents ||
            fields.categoryId !== base.categoryId ||
            fields.paymentMethodId !== base.paymentMethodId ||
            fields.date !== base.transactionDate ||
            fields.time !== (effectiveTime(base) ?? '') ||
            fields.remarks.trim() !== base.remarks);
    const changedRef = useRef(false);
    changedRef.current = changed && !saving;
    useEffect(() => addNavigationGuard(() => changedRef.current ? window.confirm('Discard your changes to this expense?') : true), []);
    if (original === undefined || !lists) {
        return (_jsx("main", { className: "page", children: _jsx(SubpageHeader, { title: "Edit Expense", fallback: from }) }));
    }
    if (original === null && !loadedRef.current) {
        return (_jsxs("main", { className: "page", children: [_jsx(SubpageHeader, { title: "Edit Expense", fallback: from }), _jsx("div", { className: "empty", children: "This expense no longer exists. It may have been deleted." })] }));
    }
    if (!fields || !base)
        return null;
    const archivedCategory = lists.categories.archived.find((c) => c.id === base.categoryId) ?? null;
    const archivedPm = lists.paymentMethods.archived.find((p) => p.id === base.paymentMethodId) ?? null;
    const timeOk = fields.time === '' || isValidTime(fields.time);
    const valid = !!amount?.ok && !!fields.categoryId && !!fields.paymentMethodId && timeOk;
    const save = async () => {
        if (!valid || !amount?.ok || saving)
            return;
        setSaving(true);
        setError(null);
        try {
            await updateTransaction(db, base.id, {
                amountCents: amount.cents,
                categoryId: fields.categoryId,
                paymentMethodId: fields.paymentMethodId,
                transactionDate: fields.date,
                transactionTime: fields.time || null,
                remarks: fields.remarks,
            });
            changedRef.current = false;
            showToast({ message: 'Changes saved', durationMs: 3000 });
            goBack(from);
        }
        catch (e) {
            setError(describeError(e));
            setSaving(false);
        }
    };
    const remove = async () => {
        const cat = lists.categories.active.concat(lists.categories.archived).find((c) => c.id === base.categoryId);
        const ok = await confirmDialog({
            title: 'Delete this expense?',
            message: `${cat?.name ?? 'Expense'} ${formatCents(base.amountCents)} will be removed from all totals. You can undo right after.`,
            confirmLabel: 'Delete Expense',
            danger: true,
        });
        if (!ok)
            return;
        try {
            const removed = await deleteTransaction(db, base.id);
            changedRef.current = false;
            showToast({
                message: 'Expense deleted',
                actionLabel: 'Undo',
                onAction: async () => {
                    try {
                        await restoreTransaction(db, removed);
                        showToast({ message: 'Expense restored', durationMs: 3000 });
                    }
                    catch (e) {
                        showToast({ message: describeError(e), tone: 'error' });
                    }
                },
            });
            goBack(from);
        }
        catch (e) {
            setError(describeError(e));
        }
    };
    return (_jsxs("main", { className: "page", children: [_jsx(SubpageHeader, { title: "Edit Expense", fallback: from, right: _jsxs("span", { className: "header-actions", children: [_jsx("button", { type: "button", className: "header-link", "aria-label": "Save as Favourite", onClick: () => navigate(`/settings/favourites/new?fromTx=${encodeURIComponent(base.id)}`), disabled: saving, children: "\u2606 Favourite" }), _jsx("button", { type: "button", className: "header-danger", onClick: remove, disabled: saving, children: "Delete" })] }) }), _jsxs("form", { noValidate: true, onSubmit: (e) => {
                    e.preventDefault();
                    void save();
                }, children: [_jsx(ExpenseForm, { fields: fields, onChange: (p) => {
                            setError(null);
                            setFields({ ...fields, ...p });
                        }, activeCategories: lists.categories.active, activePaymentMethods: lists.paymentMethods.active, archivedCategory: archivedCategory, archivedPaymentMethod: archivedPm, today: today, showAmountError: true, showTime: true, timeError: timeOk ? null : 'Choose a valid time' }), _jsxs("p", { className: "meta-line", children: ["Logged ", formatRelativeTimestamp(base.loggedAt, today), base.source === 'recurring' && !schedule ? ' · created automatically by a recurring expense' : ''] }), base.source === 'recurring' && schedule && (_jsxs("p", { className: "meta-line", children: ["From recurring \u201C", schedule.name, "\u201D", schedule.status !== 'deleted' ? (_jsxs(_Fragment, { children: [' · ', _jsx("button", { type: "button", className: "link-btn", onClick: () => navigate(`/settings/recurring/edit?id=${encodeURIComponent(schedule.id)}`), children: "Edit recurring \u203A" })] })) : (' (deleted)')] })), error && (_jsx("div", { className: "form-error", role: "alert", children: error })), _jsx("div", { className: "form-actions", children: _jsx("button", { type: "submit", className: "btn btn-primary", disabled: !valid || !changed || saving, children: saving ? 'Saving…' : 'Save Changes' }) })] })] }));
}
