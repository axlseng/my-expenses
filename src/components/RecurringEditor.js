import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * The one recurring-expense form, used by Log → Recurring (Monthly) and by
 * Settings → Add / Edit Recurring Expense, so both behave identically.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import { getMeta } from '../db/meta';
import { formatYearMonth, yearMonthOf } from '../lib/dates';
import { newId } from '../lib/ids';
import { formatCents, parseAmount } from '../lib/money';
import { describeError } from '../services/errors';
import { applyEdit, createSchedule, creationPlan, describeNext, isValidCustomDay, MAX_NAME_LENGTH, nextScheduledDate, updateSchedule, } from '../services/recurring';
import { useDb, useToday } from '../state/AppContext';
import { useLabelLists } from '../state/labelLists';
import { ExpenseForm } from './ExpenseForm';
export function emptyRecurringState() {
    return { amountText: '', categoryId: null, paymentMethodId: null, remarks: '', remarksTouched: false, name: '', rule: 'first', dayText: '', alsoLog: false };
}
export function stateFromSchedule(s) {
    return {
        amountText: (s.amountCents / 100).toFixed(2),
        categoryId: s.categoryId,
        paymentMethodId: s.paymentMethodId,
        remarks: s.remarks,
        remarksTouched: s.remarks !== s.name,
        name: s.name,
        rule: s.rule,
        dayText: s.customDay ? String(s.customDay) : '',
        alsoLog: false,
    };
}
/** Log-tab form state survives switching tabs (like the New Log draft). */
const cache = new Map();
export function clearRecurringCache(key) {
    cache.delete(key);
}
export function setRecurringCache(key, s) {
    cache.set(key, s);
}
const SHORT = (d) => `${Number(d.slice(8))} ${formatYearMonth(yearMonthOf(d)).split(' ')[0].slice(0, 3)}`;
export function RecurringEditor(props) {
    const db = useDb();
    const today = useToday();
    const lists = useLabelLists();
    const lastPm = useLiveQuery(() => getMeta(db, 'lastPaymentMethodId'), [db]);
    const [st, setSt] = useState(() => (props.cacheKey && cache.get(props.cacheKey)) || props.initial || (props.schedule ? stateFromSchedule(props.schedule) : emptyRecurringState()));
    const [touched, setTouched] = useState(false);
    const [error, setError] = useState(null);
    const [saving, setSaving] = useState(false);
    const savingRef = useRef(false);
    const idRef = useRef(newId());
    const update = (patch) => {
        setError(null);
        setSt((prev) => {
            const next = { ...prev, ...patch };
            if (props.cacheKey)
                cache.set(props.cacheKey, next);
            return next;
        });
    };
    const activeCats = lists?.categories.active ?? [];
    const activePms = lists?.paymentMethods.active ?? [];
    const archivedCat = lists?.categories.archived.find((c) => c.id === st.categoryId) ?? null;
    const archivedPm = lists?.paymentMethods.archived.find((p) => p.id === st.paymentMethodId) ?? null;
    let paymentId = st.paymentMethodId;
    if (lists && lastPm !== undefined && !paymentId)
        paymentId = activePms.some((p) => p.id === lastPm) ? lastPm : (activePms[0]?.id ?? null);
    const amount = parseAmount(st.amountText);
    const day = Number(st.dayText);
    const dayOk = st.rule !== 'custom' || isValidCustomDay(day);
    const customDay = st.rule === 'custom' && dayOk ? day : undefined;
    const nameOk = st.name.trim().length > 0;
    const refsOk = !!st.categoryId && !archivedCat && !!paymentId && !archivedPm;
    const valid = amount.ok && nameOk && dayOk && refsOk;
    // Preview of what saving will do.
    let nextLine = '';
    let plan = null;
    if (dayOk) {
        if (props.mode === 'create') {
            plan = creationPlan(st.rule, customDay, today, st.alsoLog);
            nextLine = plan.isToday ? 'Due today: it will be logged when you save' : `Next: ${describeNext(plan.next, today)}`;
        }
        else if (props.schedule) {
            if (props.schedule.status === 'paused')
                nextLine = 'Paused';
            else {
                const input = {
                    name: st.name || props.schedule.name,
                    amountCents: amount.ok ? amount.cents : props.schedule.amountCents,
                    categoryId: st.categoryId ?? props.schedule.categoryId,
                    paymentMethodId: paymentId ?? props.schedule.paymentMethodId,
                    remarks: st.remarks,
                    rule: st.rule,
                    customDay,
                };
                const after = { ...applyEdit(props.schedule, input, today, 0), needsReview: false, gaps: props.schedule.gaps.map((g) => (g.to === undefined && g.reason === 'blocked' ? { ...g, to: today } : g)) };
                const n = nextScheduledDate(after, props.handled ?? new Set(), today);
                nextLine = n ? `Next: ${describeNext(n, today)}` : '';
            }
        }
    }
    const fields = {
        amountText: st.amountText,
        categoryId: st.categoryId,
        paymentMethodId: paymentId,
        date: today,
        time: '',
        remarks: st.remarks,
    };
    const save = async () => {
        if (savingRef.current)
            return;
        setTouched(true);
        if (!valid || !amount.ok) {
            if (!nameOk)
                setError('Give this recurring expense a name');
            else if (!dayOk)
                setError('Enter a day from 1 to 31');
            return;
        }
        savingRef.current = true;
        setSaving(true);
        const input = {
            name: st.name,
            amountCents: amount.cents,
            categoryId: st.categoryId,
            paymentMethodId: paymentId,
            remarks: st.remarks,
            rule: st.rule,
            customDay,
        };
        try {
            if (props.mode === 'create') {
                const saved = { ...st, paymentMethodId: paymentId };
                const r = await createSchedule(db, input, { alsoLogThisMonth: !!plan?.passed && st.alsoLog, id: idRef.current });
                idRef.current = newId();
                if (props.cacheKey)
                    cache.delete(props.cacheKey);
                setSt({ ...emptyRecurringState(), paymentMethodId: paymentId });
                setTouched(false);
                props.onCreated?.(r, saved);
            }
            else if (props.schedule) {
                const gen = await updateSchedule(db, props.schedule.id, input);
                props.onUpdated?.(gen);
            }
        }
        catch (e) {
            setError(describeError(e));
        }
        finally {
            savingRef.current = false;
            setSaving(false);
        }
    };
    const recursOn = (_jsxs("div", { className: "field recurs-field", children: [_jsxs("div", { className: "field-label-row", children: [_jsx("span", { className: "field-label", id: "recurs-label", children: "Recurs On" }), st.rule === 'custom' && (_jsxs("label", { className: "day-input-wrap", children: [_jsx("span", { children: "Day" }), _jsx("input", { className: "day-input", inputMode: "numeric", pattern: "[0-9]*", maxLength: 2, value: st.dayText, placeholder: "1\u201331", "aria-label": "Day of the month (1 to 31)", "aria-invalid": touched && !dayOk, onChange: (e) => update({ dayText: e.target.value.replace(/\D/g, '').slice(0, 2) }) })] }))] }), _jsx("div", { className: "segmented seg-3", role: "radiogroup", "aria-labelledby": "recurs-label", children: [
                    ['first', '1st of month'],
                    ['last', 'Last day'],
                    ['custom', 'Custom day'],
                ].map(([r, label]) => (_jsx("button", { type: "button", role: "radio", "aria-checked": st.rule === r, "aria-pressed": st.rule === r, onClick: () => update({ rule: r }), children: label }, r))) }), _jsx("div", { className: "recurs-note", children: !dayOk && st.dayText !== '' ? (_jsx("span", { className: "field-error", children: "Enter a day from 1 to 31" })) : (_jsxs(_Fragment, { children: [_jsx("span", { children: nextLine }), st.rule === 'custom' && day >= 29 && day <= 31 && _jsx("span", { className: "muted", children: " \u00B7 shorter months use their last day" })] })) }), props.mode === 'create' && plan?.passed && (_jsxs("label", { className: "check-inline", children: [_jsx("input", { type: "checkbox", checked: st.alsoLog, onChange: (e) => update({ alsoLog: e.target.checked }) }), _jsxs("span", { children: ["Also log this month\u2019s expense (", SHORT(plan.thisMonth), ")", _jsx("span", { className: "muted", children: " \u00B7 existing logs aren\u2019t checked" })] })] }))] }));
    return (_jsxs("form", { onSubmit: (e) => {
            e.preventDefault();
            void save();
        }, noValidate: true, children: [_jsx(ExpenseForm, { fields: fields, onChange: (p) => update({
                    ...(p.amountText !== undefined ? { amountText: p.amountText } : {}),
                    ...(p.categoryId !== undefined ? { categoryId: p.categoryId } : {}),
                    ...(p.paymentMethodId !== undefined ? { paymentMethodId: p.paymentMethodId } : {}),
                    ...(p.remarks !== undefined ? { remarks: p.remarks, remarksTouched: true } : {}),
                }), activeCategories: activeCats, activePaymentMethods: activePms, archivedCategory: archivedCat, archivedPaymentMethod: archivedPm, today: today, showAmountError: touched, hideDate: true, dateSlot: recursOn, nameField: {
                    label: 'Name',
                    value: st.name,
                    maxLength: MAX_NAME_LENGTH,
                    error: touched && !nameOk ? 'Required' : null,
                    onChange: (name) => update({ name }),
                } }), (archivedCat || archivedPm) && _jsxs("div", { className: "field-note", children: ["Choose an active ", archivedCat ? 'category' : 'payment method', " to keep this recurring."] }), amount.ok && _jsxs("p", { className: "annual-line", children: [formatCents(amount.cents * 12), " a year (12 monthly payments)"] }), props.children, error && (_jsx("div", { className: "form-error", role: "alert", children: error })), _jsx("div", { className: "form-actions", children: _jsx("button", { type: "submit", className: "btn btn-primary", disabled: saving || !valid, children: saving ? 'Saving…' : props.saveLabel }) })] }));
}
