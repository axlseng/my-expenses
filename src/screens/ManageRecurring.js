import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/** Settings → Manage Recurring Expenses (list, paused list, add and edit pages). */
import { useLiveQuery } from 'dexie-react-hooks';
import { RecurringEditor } from '../components/RecurringEditor';
import { SubpageHeader } from '../components/SubpageHeader';
import { ChevronRight } from '../components/icons';
import { formatCents } from '../lib/money';
import { goBack, navigate, useLocation } from '../router';
import { describeError } from '../services/errors';
import { deleteSchedule, describeNext, describeNextShort, describeRule, dueDate, listSchedules, monthlyScheduledTotal, pauseSchedule, resumeSchedule, undoCreateSchedule, } from '../services/recurring';
import { useDb, useToday } from '../state/AppContext';
import { UNKNOWN_CATEGORY, UNKNOWN_PAYMENT, useLookups } from '../state/lookups';
import { confirmDialog } from '../ui/Dialog';
import { showToast } from '../ui/Toast';
function ScheduleRow({ v, onOpen }) {
    const lookups = useLookups();
    const today = useToday();
    const s = v.schedule;
    const cat = lookups.categories.get(s.categoryId) ?? UNKNOWN_CATEGORY;
    const pm = lookups.paymentMethods.get(s.paymentMethodId) ?? UNKNOWN_PAYMENT;
    return (_jsxs("button", { type: "button", className: "sched-row", onClick: onOpen, "aria-label": `Edit ${s.name}`, children: [_jsx("span", { className: "tx-emoji", "aria-hidden": "true", children: cat.emoji || '•' }), _jsxs("span", { className: "sched-main", children: [_jsx("span", { className: "sched-name", children: s.name }), _jsxs("span", { className: "tx-sub", children: [describeRule(s.rule, s.customDay), s.status === 'active' && !s.needsReview && v.next && _jsxs("span", { className: "muted", children: [" \u00B7 next ", describeNextShort(v.next, today)] })] }), _jsxs("span", { className: "tx-sub muted", children: [cat.name, " \u00B7 ", pm.name] }), s.needsReview && _jsx("span", { className: "fav-flag", children: "\u26A0 Needs review: its category or payment method is archived" })] }), _jsxs("span", { className: "sched-right", children: [_jsx("span", { className: "tx-amount", children: formatCents(s.amountCents) }), _jsx("span", { className: "pencil", "aria-hidden": "true", children: "\u270E" })] })] }));
}
export function ManageRecurring() {
    const db = useDb();
    const today = useToday();
    const list = useLiveQuery(() => listSchedules(db, today), [db, today]);
    const active = (list ?? []).filter((v) => v.schedule.status === 'active');
    const paused = (list ?? []).filter((v) => v.schedule.status === 'paused');
    const total = monthlyScheduledTotal(active.map((v) => v.schedule));
    const valid = active.filter((v) => !v.schedule.needsReview).length;
    return (_jsxs("main", { className: "page", children: [_jsx(SubpageHeader, { title: "Manage Recurring Expenses", fallback: "/settings" }), _jsx("button", { type: "button", className: "btn btn-primary", onClick: () => navigate('/settings/recurring/new'), children: "\uFF0B Add Recurring Expense" }), _jsxs("section", { className: "card summary-card sched-summary", children: [_jsx("div", { className: "label", children: "Total recurring expenses per month" }), _jsx("div", { className: "amount", children: formatCents(total) }), _jsxs("div", { className: "pct", children: [valid, " active recurring expense", valid === 1 ? '' : 's', " \u00B7 scheduled cost, not actual spending"] })] }), _jsxs("div", { className: "list-section-head", children: [_jsx("span", { children: "Recurring Expenses" }), _jsx("span", { className: "count", children: "By scheduled day" })] }), list && active.length === 0 && _jsx("div", { className: "empty", children: "No recurring expenses yet. Add one for bills and subscriptions." }), _jsx("ul", { className: "plain-list", children: active.map((v) => (_jsx("li", { children: _jsx(ScheduleRow, { v: v, onOpen: () => navigate(`/settings/recurring/edit?id=${encodeURIComponent(v.schedule.id)}`) }) }, v.schedule.id))) }), _jsxs("button", { type: "button", className: "group-item archived-link", onClick: () => navigate('/settings/recurring/paused'), children: [_jsx("span", { className: "ico", children: "\u23F8\uFE0F" }), _jsxs("span", { children: [_jsx("div", { className: "t", children: "Paused Recurring Expenses" }), _jsxs("div", { className: "d", children: [paused.length, " paused"] })] }), _jsx(ChevronRight, { className: "chev" })] })] }));
}
export function PausedRecurring() {
    const db = useDb();
    const today = useToday();
    const list = useLiveQuery(() => listSchedules(db, today), [db, today]);
    const paused = (list ?? []).filter((v) => v.schedule.status === 'paused');
    const act = async (fn, msg) => {
        try {
            await fn();
            showToast({ message: msg });
        }
        catch (e) {
            showToast({ message: describeError(e), tone: 'error' });
        }
    };
    return (_jsxs("main", { className: "page", children: [_jsx(SubpageHeader, { title: "Paused Recurring Expenses", fallback: "/settings/recurring" }), _jsx("p", { className: "hint", children: "Paused expenses are not logged. Resuming starts from the next scheduled date; paused months are not added." }), list && paused.length === 0 && _jsx("div", { className: "empty", children: "No paused recurring expenses" }), _jsx("ul", { className: "plain-list", children: paused.map((v) => (_jsxs("li", { className: "paused-item", children: [_jsx(ScheduleRow, { v: v, onOpen: () => navigate(`/settings/recurring/edit?id=${encodeURIComponent(v.schedule.id)}`) }), _jsxs("div", { className: "paused-actions", children: [_jsx("button", { type: "button", className: "small-btn", onClick: () => act(() => resumeSchedule(db, v.schedule.id), `“${v.schedule.name}” resumed`), children: "Resume" }), _jsx("button", { type: "button", className: "small-btn danger", onClick: async () => {
                                        if (await confirmDelete(v.schedule))
                                            await act(() => deleteSchedule(db, v.schedule.id), `“${v.schedule.name}” deleted`);
                                    }, children: "Delete" })] })] }, v.schedule.id))) })] }));
}
function confirmDelete(s) {
    return confirmDialog({
        title: `Delete “${s.name}”?`,
        message: 'It will stop logging from now on. Expenses it already logged stay in your history.',
        confirmLabel: 'Delete Recurring Expense',
        danger: true,
    });
}
export function AddRecurring() {
    const db = useDb();
    const today = useToday();
    return (_jsxs("main", { className: "page", children: [_jsx(SubpageHeader, { title: "Add Recurring Expense", fallback: "/settings/recurring" }), _jsx(RecurringEditor, { mode: "create", saveLabel: "Save Recurring Expense", onCreated: (r) => {
                    const n = r.generated.length;
                    showToast({
                        message: n
                            ? `Recurring expense saved and ${n === 1 ? 'one expense' : `${n} expenses`} logged`
                            : `Recurring expense saved · first one on ${describeNext(dueDate(r.schedule.rule, r.schedule.customDay, r.schedule.startDate.slice(0, 7)), today)}`,
                        actionLabel: 'Undo',
                        onAction: async () => {
                            try {
                                await undoCreateSchedule(db, r.schedule.id, r.generated.map((t) => t.id));
                                showToast({ message: 'Recurring expense removed' });
                            }
                            catch (e) {
                                showToast({ message: describeError(e), tone: 'error' });
                            }
                        },
                    });
                    goBack('/settings/recurring');
                } })] }));
}
export function EditRecurring() {
    const db = useDb();
    const today = useToday();
    const { query } = useLocation();
    const id = query.get('id') ?? '';
    const data = useLiveQuery(async () => {
        const s = await db.schedules.get(id);
        const handled = new Set((await db.occurrences.where('scheduleId').equals(id).toArray()).map((e) => e.key));
        const last = (await db.occurrences.where('scheduleId').equals(id).toArray())
            .filter((e) => e.status === 'generated')
            .map((e) => e.scheduledDate)
            .sort()
            .at(-1);
        return { s: s ?? null, handled, last: last ?? null };
    }, [db, id]);
    if (!data)
        return _jsx("main", { className: "page", children: _jsx(SubpageHeader, { title: "Edit Recurring Expense", fallback: "/settings/recurring" }) });
    const s = data.s;
    if (!s || s.status === 'deleted')
        return (_jsxs("main", { className: "page", children: [_jsx(SubpageHeader, { title: "Edit Recurring Expense", fallback: "/settings/recurring" }), _jsx("div", { className: "empty", children: "This recurring expense no longer exists." })] }));
    const run = async (fn, msg, leave = false) => {
        try {
            await fn();
            showToast({ message: msg });
            if (leave)
                goBack('/settings/recurring');
        }
        catch (e) {
            showToast({ message: describeError(e), tone: 'error' });
        }
    };
    return (_jsxs("main", { className: "page", children: [_jsx(SubpageHeader, { title: "Edit Recurring Expense", fallback: "/settings/recurring", right: _jsx("button", { type: "button", className: "header-danger", onClick: async () => {
                        if (await confirmDelete(s))
                            await run(() => deleteSchedule(db, s.id), `“${s.name}” deleted`, true);
                    }, children: "Delete" }) }), s.needsReview && _jsx("div", { className: "field-note", children: "Its category or payment method is archived, so it isn\u2019t logging. Choose active ones and save." }), _jsxs(RecurringEditor, { mode: "edit", schedule: s, handled: data.handled, saveLabel: "Save Changes", onUpdated: (gen) => {
                    showToast({ message: gen.length ? 'Changes saved and this month’s expense logged' : 'Changes saved. They apply from now on.' });
                    goBack('/settings/recurring');
                }, children: [_jsxs("p", { className: "annual-line", children: ["Last logged: ", data.last ? describeNext(data.last, today) : 'none yet', s.status === 'paused' && ' · Paused'] }), _jsx("div", { className: "sched-actions", children: s.status === 'active' ? (_jsx("button", { type: "button", className: "small-btn", onClick: () => run(() => pauseSchedule(db, s.id), `“${s.name}” paused`), children: "Pause" })) : (_jsx("button", { type: "button", className: "small-btn", onClick: () => run(() => resumeSchedule(db, s.id), `“${s.name}” resumed`), children: "Resume" })) })] }, s.id + s.updatedAt)] }));
}
