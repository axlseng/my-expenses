import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * Log Expense. "New Log" (default), "Recurring (Monthly)" or "Favourites".
 * Opened from Home's Log Expense button → returns to Home after saving.
 * Opened from the bottom Log tab → stays here with a fresh empty form after saving.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { ExpenseForm } from '../components/ExpenseForm';
import { Dropdown } from '../components/form/Dropdown';
import { FavouritePicker } from '../components/FavouritePicker';
import { emptyRecurringState, RecurringEditor, setRecurringCache } from '../components/RecurringEditor';
import { describeNext, dueDate, undoCreateSchedule } from '../services/recurring';
import { getMeta } from '../db/meta';
import { isValidTime } from '../lib/dates';
import { formatCents, parseAmount } from '../lib/money';
import { navigate, useLocation } from '../router';
import { describeError } from '../services/errors';
import { createTransaction, deleteTransaction } from '../services/transactions';
import { useDb, useToday } from '../state/AppContext';
import { useLabelLists } from '../state/labelLists';
import { freshDraft, getDraft, setDraft } from '../state/logDraft';
import { showToast } from '../ui/Toast';
/** First date a newly created schedule will log: its due date in its start month. */
function firstDue(s) {
    return dueDate(s.rule, s.customDay, s.startDate.slice(0, 7));
}
/** Remembered while the app is open, so switching tabs keeps the chosen mode. */
let rememberedMode = 'new';
export function LogExpense() {
    const db = useDb();
    const today = useToday();
    const loc = useLocation();
    const returnTo = loc.state?.returnTo ?? null;
    const lists = useLabelLists();
    const lastPm = useLiveQuery(() => getMeta(db, 'lastPaymentMethodId'), [db]);
    const [draft, setLocalDraft] = useState(getDraft);
    const [mode, setModeState] = useState(() => loc.state?.mode ?? rememberedMode);
    const setMode = (m) => {
        rememberedMode = m;
        setModeState(m);
    };
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);
    const [touched, setTouched] = useState(false);
    const savingRef = useRef(false);
    // Navigating to /log with a mode (e.g. Undo of a recurring save) while already here: switch mode and
    // remount the recurring form so it picks up the restored entry.
    const [formVersion, setFormVersion] = useState(0);
    const firstState = useRef(loc.state);
    useEffect(() => {
        if (loc.state === firstState.current)
            return;
        const m = loc.state?.mode;
        if (m) {
            setMode(m);
            setFormVersion((v) => v + 1);
        }
    }, [loc.state]);
    const update = (d) => {
        setDraft(d);
        setLocalDraft(d);
    };
    const activeCats = lists?.categories.active ?? [];
    const activePms = lists?.paymentMethods.active ?? [];
    // Resolve the payment method: draft choice → last used → first active. Report a visible fallback.
    let paymentId = draft.paymentMethodId;
    let paymentNote = null;
    if (lists && lastPm !== undefined) {
        const isActive = (id) => !!id && activePms.some((p) => p.id === id);
        if (!isActive(paymentId)) {
            const wanted = paymentId ?? lastPm;
            if (isActive(lastPm) && paymentId === null)
                paymentId = lastPm;
            else {
                paymentId = activePms[0]?.id ?? null;
                const archived = wanted ? lists.paymentMethods.archived.find((p) => p.id === wanted) : undefined;
                if (archived && paymentId)
                    paymentNote = `“${archived.name}” is archived, so ${activePms[0].name} is selected.`;
            }
        }
    }
    // A category that was archived/deleted meanwhile is simply unselected.
    const categoryId = draft.categoryId && activeCats.some((c) => c.id === draft.categoryId) ? draft.categoryId : null;
    const date = draft.date && draft.date <= today ? draft.date : today;
    const backDated = date !== today;
    const fields = {
        amountText: draft.amountText,
        categoryId,
        paymentMethodId: paymentId,
        date,
        time: backDated ? draft.time : '',
        remarks: draft.remarks,
    };
    const amount = parseAmount(draft.amountText);
    const timeOk = !backDated || draft.time === '' || isValidTime(draft.time);
    const valid = amount.ok && !!categoryId && !!paymentId && timeOk;
    const onChange = (patch) => {
        setError(null);
        if ('amountText' in patch)
            setTouched(true);
        const next = { ...draft };
        if (patch.amountText !== undefined)
            next.amountText = patch.amountText;
        if (patch.categoryId !== undefined)
            next.categoryId = patch.categoryId;
        if (patch.paymentMethodId !== undefined)
            next.paymentMethodId = patch.paymentMethodId;
        if (patch.date !== undefined)
            next.date = patch.date === today ? null : patch.date;
        if (patch.time !== undefined)
            next.time = patch.time;
        if (patch.remarks !== undefined)
            next.remarks = patch.remarks;
        update(next);
    };
    // Keep the screen in sync if Undo restores a draft while this screen is open.
    useEffect(() => {
        const onRestore = () => setLocalDraft(getDraft());
        window.addEventListener('my-expenses:draft-restored', onRestore);
        return () => window.removeEventListener('my-expenses:draft-restored', onRestore);
    }, []);
    const save = async () => {
        if (savingRef.current)
            return; // ignore double taps
        setTouched(true);
        if (!valid || !amount.ok)
            return;
        savingRef.current = true;
        setSaving(true);
        setError(null);
        const savedDraft = { ...draft, paymentMethodId: paymentId, categoryId, date: draft.date };
        try {
            const r = await createTransaction(db, draft.id, {
                amountCents: amount.cents,
                categoryId: categoryId,
                paymentMethodId: paymentId,
                transactionDate: date,
                transactionTime: backDated && draft.time ? draft.time : null,
                remarks: draft.remarks,
            });
            const cat = activeCats.find((c) => c.id === r.tx.categoryId);
            // Fresh draft for the next entry; payment method stays remembered.
            update(freshDraft(r.tx.paymentMethodId));
            setTouched(false);
            showToast({
                message: `Expense saved · ${cat?.emoji ?? ''} ${cat?.name ?? ''} ${formatCents(r.tx.amountCents)}`,
                actionLabel: 'Undo',
                onAction: async () => {
                    try {
                        await deleteTransaction(db, r.tx.id);
                        setDraft(savedDraft);
                        window.dispatchEvent(new Event('my-expenses:draft-restored'));
                        navigate('/log', { force: true, state: returnTo ? { returnTo } : undefined, transition: 'fade' });
                        showToast({ message: 'Expense removed. Your entry is back in the form.', durationMs: 3000 });
                    }
                    catch (e) {
                        showToast({ message: describeError(e), tone: 'error' });
                    }
                },
            });
            if (returnTo)
                navigate(returnTo, { replace: true, force: true, transition: 'back' });
            else
                window.scrollTo({ top: 0 });
        }
        catch (e) {
            setError(describeError(e));
        }
        finally {
            savingRef.current = false;
            setSaving(false);
        }
    };
    return (_jsxs("main", { className: "page", children: [_jsx("h1", { className: "page-title", children: "Log Expense" }), _jsx("div", { className: "mode-select", children: _jsx(Dropdown, { ariaLabel: "Log type", value: mode, options: [
                        { value: 'new', label: 'New Log' },
                        { value: 'recurring', label: 'Recurring (Monthly)' },
                        { value: 'favourites', label: 'Favourites' },
                    ], onChange: (v) => setMode(v) }) }), mode === 'favourites' ? (_jsx(FavouritePicker, { onLogged: (r) => {
                    const cat = activeCats.find((c) => c.id === r.tx.categoryId);
                    showToast({
                        message: `Expense saved · ${cat?.emoji ?? ''} ${cat?.name ?? ''} ${formatCents(r.tx.amountCents)}`,
                        actionLabel: 'Undo',
                        onAction: async () => {
                            try {
                                await deleteTransaction(db, r.tx.id);
                                showToast({ message: 'Expense removed' });
                            }
                            catch (e) {
                                showToast({ message: describeError(e), tone: 'error' });
                            }
                        },
                    });
                    if (returnTo)
                        navigate(returnTo, { replace: true, force: true, transition: 'back' });
                }, onEditBeforeLogging: (f) => {
                    update({ ...freshDraft(f.paymentMethodId), amountText: (f.amountCents / 100).toFixed(2), categoryId: f.categoryId, remarks: f.remarks });
                    setMode('new');
                } })) : mode === 'recurring' ? (_jsx(RecurringEditor, { mode: "create", cacheKey: "log", saveLabel: "Save Recurring Expense", initial: {
                    ...emptyRecurringState(),
                    amountText: draft.amountText,
                    categoryId,
                    paymentMethodId: paymentId,
                    remarks: draft.remarks,
                    remarksTouched: draft.remarks !== '',
                }, onCreated: (r, saved) => {
                    const n = r.generated.length;
                    showToast({
                        message: n
                            ? `Recurring expense saved and ${n === 1 ? 'one expense' : `${n} expenses`} logged`
                            : `Recurring expense saved · first one on ${describeNext(firstDue(r.schedule), today)}`,
                        actionLabel: 'Undo',
                        onAction: async () => {
                            try {
                                await undoCreateSchedule(db, r.schedule.id, r.generated.map((t) => t.id));
                                setRecurringCache('log', saved);
                                navigate('/log', { force: true, state: { mode: 'recurring', ...(returnTo ? { returnTo } : {}) }, transition: 'fade' });
                                showToast({ message: 'Recurring expense removed. Your entry is back in the form.' });
                            }
                            catch (e) {
                                showToast({ message: describeError(e), tone: 'error' });
                            }
                        },
                    });
                    update(freshDraft(paymentId));
                    if (returnTo)
                        navigate(returnTo, { replace: true, force: true, transition: 'back' });
                    else
                        window.scrollTo({ top: 0 });
                } }, formVersion)) : (_jsxs("form", { onSubmit: (e) => {
                    e.preventDefault();
                    void save();
                }, noValidate: true, children: [_jsx(ExpenseForm, { fields: fields, onChange: onChange, activeCategories: activeCats, activePaymentMethods: activePms, paymentNote: paymentNote, today: today, showAmountError: touched, showTime: backDated, timeError: timeOk ? null : 'Choose a valid time' }), activePms.length === 0 && lists && (_jsx("div", { className: "field-note", children: "Add a payment method to log expenses." })), error && (_jsx("div", { className: "form-error", role: "alert", children: error })), _jsx("div", { className: "form-actions", children: _jsx("button", { type: "submit", className: "btn btn-primary", disabled: !valid || saving, children: saving ? 'Saving…' : 'Save Expense' }) })] }))] }));
}
