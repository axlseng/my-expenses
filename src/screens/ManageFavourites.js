import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/** Settings → Manage Favourite Expenses (reorderable list, add and edit pages). */
import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import { ExpenseForm } from '../components/ExpenseForm';
import { ReorderList } from '../components/ReorderList';
import { SubpageHeader } from '../components/SubpageHeader';
import { TransactionRow } from '../components/TransactionRow';
import { getMeta } from '../db/meta';
import { formatCents, parseAmount } from '../lib/money';
import { goBack, navigate, useLocation } from '../router';
import { describeError } from '../services/errors';
import { addFavourite, deleteFavourite, favouriteProblem, listFavourites, MAX_FAVOURITE_NAME, reorderFavourites, updateFavourite, } from '../services/favourites';
import { timeOfTimestamp } from '../lib/dates';
import { now } from '../lib/clock';
import { useDb, useToday } from '../state/AppContext';
import { useLabelLists } from '../state/labelLists';
import { UNKNOWN_CATEGORY, UNKNOWN_PAYMENT, useLookups } from '../state/lookups';
import { confirmDialog } from '../ui/Dialog';
import { showToast } from '../ui/Toast';
export function ManageFavourites() {
    const db = useDb();
    const lookups = useLookups();
    const favs = useLiveQuery(() => listFavourites(db), [db]);
    return (_jsxs("main", { className: "page", children: [_jsx(SubpageHeader, { title: "Manage Favourite Expenses", fallback: "/settings" }), _jsx("button", { type: "button", className: "btn btn-primary", onClick: () => navigate('/settings/favourites/new'), children: "\uFF0B Add Favourite Expense" }), _jsx("p", { className: "hint", children: "\u283F Drag and drop to reorder. Log \u2192 Favourites uses the same order." }), favs && favs.length === 0 && _jsx("div", { className: "empty", children: "No favourites yet. Save the expenses you log often, like your MRT ride or lunch." }), favs && (_jsx(ReorderList, { items: favs, getId: (f) => f.id, getLabel: (f) => f.name, onReorder: (ids) => reorderFavourites(db, ids).catch((e) => showToast({ message: describeError(e), tone: 'error' })), renderRow: (f) => {
                    const cat = lookups.categories.get(f.categoryId) ?? UNKNOWN_CATEGORY;
                    const pm = lookups.paymentMethods.get(f.paymentMethodId) ?? UNKNOWN_PAYMENT;
                    const problem = favouriteProblem(f, lookups);
                    return (_jsxs("button", { type: "button", className: "sched-row", onClick: () => navigate(`/settings/favourites/edit?id=${encodeURIComponent(f.id)}`), "aria-label": `Edit ${f.name}`, children: [_jsx("span", { className: "tx-emoji", "aria-hidden": "true", children: cat.emoji || '•' }), _jsxs("span", { className: "sched-main", children: [_jsx("span", { className: "sched-name", children: f.name }), _jsx("span", { className: "tx-sub", children: cat.name }), _jsx("span", { className: "tx-sub muted", children: pm.name }), problem && _jsx("span", { className: "fav-flag", children: "\u26A0 Needs review" })] }), _jsxs("span", { className: "sched-right", children: [_jsx("span", { className: "tx-amount", children: formatCents(f.amountCents) }), _jsx("span", { className: "pencil", "aria-hidden": "true", children: "\u270E" })] })] }));
                } }))] }));
}
function FavouriteForm(props) {
    const db = useDb();
    const today = useToday();
    const lists = useLabelLists();
    const lookups = useLookups();
    const lastPm = useLiveQuery(() => getMeta(db, 'lastPaymentMethodId'), [db]);
    const f = props.favourite;
    const [st, setSt] = useState(() => ({
        name: f?.name ?? '',
        amountText: f ? (f.amountCents / 100).toFixed(2) : '',
        categoryId: f?.categoryId ?? null,
        paymentMethodId: f?.paymentMethodId ?? null,
        remarks: f?.remarks ?? '',
        remarksTouched: f ? f.remarks !== f.name : false,
        ...props.initial,
    }));
    const [touched, setTouched] = useState(false);
    const [error, setError] = useState(null);
    const [saving, setSaving] = useState(false);
    const savingRef = useRef(false);
    if (!lists)
        return null;
    const activeCats = lists.categories.active;
    const activePms = lists.paymentMethods.active;
    const archivedCat = lists.categories.archived.find((c) => c.id === st.categoryId) ?? null;
    const archivedPm = lists.paymentMethods.archived.find((p) => p.id === st.paymentMethodId) ?? null;
    let paymentId = st.paymentMethodId;
    if (!paymentId && lastPm !== undefined)
        paymentId = activePms.some((p) => p.id === lastPm) ? lastPm : (activePms[0]?.id ?? null);
    const amount = parseAmount(st.amountText);
    const nameOk = st.name.trim() !== '';
    const valid = amount.ok && nameOk && !!st.categoryId && !archivedCat && !!paymentId && !archivedPm;
    const fields = { amountText: st.amountText, categoryId: st.categoryId, paymentMethodId: paymentId, date: today, time: '', remarks: st.remarks };
    const set = (p) => {
        setError(null);
        setSt((s) => ({ ...s, ...p }));
    };
    const save = async () => {
        if (savingRef.current)
            return;
        setTouched(true);
        if (!valid || !amount.ok)
            return;
        savingRef.current = true;
        setSaving(true);
        const input = { name: st.name, amountCents: amount.cents, categoryId: st.categoryId, paymentMethodId: paymentId, remarks: st.remarks };
        try {
            if (f) {
                await updateFavourite(db, f.id, input);
                showToast({ message: 'Favourite saved. Past expenses are unchanged.' });
            }
            else {
                await addFavourite(db, input);
                showToast({ message: `“${input.name.trim()}” added to favourites` });
            }
            goBack('/settings/favourites');
        }
        catch (e) {
            setError(describeError(e));
        }
        finally {
            savingRef.current = false;
            setSaving(false);
        }
    };
    // Sample of how a logged expense will look (not stored).
    const sample = amount.ok && st.categoryId && paymentId
        ? {
            id: 'preview',
            amountCents: amount.cents,
            categoryId: st.categoryId,
            paymentMethodId: paymentId,
            transactionDate: today,
            transactionTime: timeOfTimestamp(now()),
            loggedAt: now(),
            updatedAt: now(),
            remarks: st.remarks.trim(),
            source: 'favourite',
        }
        : null;
    return (_jsxs("main", { className: "page", children: [_jsx(SubpageHeader, { title: props.title, fallback: "/settings/favourites", right: f ? (_jsx("button", { type: "button", className: "header-danger", onClick: async () => {
                        const ok = await confirmDialog({
                            title: `Delete “${f.name}”?`,
                            message: 'Only the favourite is removed. Expenses you logged with it stay.',
                            confirmLabel: 'Delete Favourite Expense',
                            danger: true,
                        });
                        if (!ok)
                            return;
                        try {
                            await deleteFavourite(db, f.id);
                            showToast({ message: `“${f.name}” deleted` });
                            goBack('/settings/favourites');
                        }
                        catch (e) {
                            showToast({ message: describeError(e), tone: 'error' });
                        }
                    }, children: "Delete" })) : undefined }), _jsxs("form", { noValidate: true, onSubmit: (e) => {
                    e.preventDefault();
                    void save();
                }, children: [_jsx(ExpenseForm, { fields: fields, onChange: (p) => set({
                            ...(p.amountText !== undefined ? { amountText: p.amountText } : {}),
                            ...(p.categoryId !== undefined ? { categoryId: p.categoryId } : {}),
                            ...(p.paymentMethodId !== undefined ? { paymentMethodId: p.paymentMethodId } : {}),
                            ...(p.remarks !== undefined ? { remarks: p.remarks, remarksTouched: true } : {}),
                        }), activeCategories: activeCats, activePaymentMethods: activePms, archivedCategory: archivedCat, archivedPaymentMethod: archivedPm, today: today, showAmountError: touched, hideDate: true, nameField: {
                            label: 'Name',
                            value: st.name,
                            maxLength: MAX_FAVOURITE_NAME,
                            error: touched && !nameOk ? 'Required' : null,
                            onChange: (name) => set({ name }),
                        } }), (archivedCat || archivedPm) && _jsxs("div", { className: "field-note", children: ["Choose an active ", archivedCat ? 'category' : 'payment method', " to use this favourite."] }), sample && (_jsxs("div", { className: "fav-preview", "aria-label": "Preview of a logged expense", children: [_jsx("span", { className: "annual-line", children: "Preview (not saved)" }), _jsx("div", { className: "fav-preview-row", "aria-hidden": "true", children: _jsx(TransactionRow, { tx: sample, lookups: lookups, today: today, onOpen: () => { } }) })] })), error && (_jsx("div", { className: "form-error", role: "alert", children: error })), _jsx("div", { className: "form-actions", children: _jsx("button", { type: "submit", className: "btn btn-primary", disabled: !valid || saving, children: saving ? 'Saving…' : f ? 'Save Changes' : 'Save Favourite' }) })] })] }));
}
export function AddFavourite() {
    const db = useDb();
    const { query } = useLocation();
    const fromTx = query.get('fromTx');
    const tx = useLiveQuery(async () => (fromTx ? ((await db.transactions.get(fromTx)) ?? null) : null), [db, fromTx]);
    if (fromTx && tx === undefined)
        return null;
    const initial = tx
        ? {
            name: tx.remarks,
            amountText: (tx.amountCents / 100).toFixed(2),
            categoryId: tx.categoryId,
            paymentMethodId: tx.paymentMethodId,
            remarks: tx.remarks,
            remarksTouched: false,
        }
        : undefined;
    return _jsx(FavouriteForm, { title: "Add Favourite Expense", initial: initial }, fromTx ?? 'new');
}
export function EditFavourite() {
    const db = useDb();
    const { query } = useLocation();
    const id = query.get('id') ?? '';
    const f = useLiveQuery(async () => (await db.favourites.get(id)) ?? null, [db, id]);
    if (f === undefined)
        return null;
    if (!f)
        return (_jsxs("main", { className: "page", children: [_jsx(SubpageHeader, { title: "Edit Favourite Expense", fallback: "/settings/favourites" }), _jsx("div", { className: "empty", children: "This favourite no longer exists." })] }));
    return _jsx(FavouriteForm, { title: "Edit Favourite Expense", favourite: f }, f.id);
}
