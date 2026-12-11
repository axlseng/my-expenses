import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/** Expenses tab: "This Month" (doughnut + categories) and "All Months" (Phase 4). */
import { useLiveQuery } from 'dexie-react-hooks';
import { Doughnut } from '../components/Doughnut';
import { MonthNav } from '../components/MonthNav';
import { AllMonths } from './AllMonths';
import { ChevronRight } from '../components/icons';
import { yearMonthOf } from '../lib/dates';
import { formatCents } from '../lib/money';
import { navigate, useLocation } from '../router';
import { formatPercent, monthTransactions, summarise } from '../services/analytics';
import { useDb, useToday } from '../state/AppContext';
import { UNKNOWN_CATEGORY, useLookups } from '../state/lookups';
import { monthFromQuery } from '../state/monthParam';
export function Expenses() {
    const db = useDb();
    const today = useToday();
    const { query } = useLocation();
    const lookups = useLookups();
    const current = yearMonthOf(today);
    const ym = monthFromQuery(query, today);
    const view = query.get('view') === 'all' ? 'all' : 'month';
    const summary = useLiveQuery(async () => summarise(await monthTransactions(db, ym)), [db, ym]);
    const go = (params, transition = 'fade') => {
        const p = new URLSearchParams();
        p.set('month', params.month ?? ym);
        if ((params.view ?? view) === 'all')
            p.set('view', 'all');
        navigate(`/expenses?${p.toString()}`, { replace: true, transition });
    };
    // Shrink the doughnut as categories grow so "View All Transactions" stays on screen (430×839).
    const nCats = summary?.categories.length ?? 0;
    const doughnutSize = Math.max(140, Math.min(190, 515 - 56 * Math.max(nCats, 1)));
    return (_jsxs("main", { className: view === 'all' ? 'page' : 'page this-month', children: [_jsx("h1", { className: "page-title", style: { marginBottom: 10 }, children: "Expenses" }), _jsxs("div", { className: "segmented", role: "group", "aria-label": "Range", children: [_jsx("button", { type: "button", "aria-pressed": view === 'month', onClick: () => go({ view: 'month' }), children: "This Month" }), _jsx("button", { type: "button", "aria-pressed": view === 'all', onClick: () => go({ view: 'all' }), children: "All Months" })] }), view === 'all' ? (_jsx(AllMonths, {})) : (_jsxs(_Fragment, { children: [_jsx(MonthNav, { month: ym, current: current, onChange: (m, t) => go({ month: m }, t) }), _jsx("div", { className: "doughnut-wrap", children: _jsx(Doughnut, { size: doughnutSize, total: summary?.total ?? 0, segments: (summary?.categories ?? []).map((c) => {
                                const cat = lookups.categories.get(c.categoryId) ?? UNKNOWN_CATEGORY;
                                return { key: c.categoryId, cents: c.cents, colour: cat.colour, label: cat.name };
                            }) }) }), _jsxs("section", { "aria-labelledby": "cat-head", children: [_jsx("div", { className: "section-head", children: _jsx("h2", { id: "cat-head", children: "Categories" }) }), summary && summary.categories.length === 0 && _jsx("div", { className: "empty", children: "No expenses recorded this month" }), _jsx("ul", { className: "plain-list", children: summary?.categories.map((c) => {
                                    const cat = lookups.categories.get(c.categoryId) ?? UNKNOWN_CATEGORY;
                                    return (_jsx("li", { children: _jsxs("button", { type: "button", className: "cat-row", onClick: () => navigate(`/expenses/category?cat=${encodeURIComponent(c.categoryId)}&month=${ym}`), children: [_jsxs("span", { className: "cat-row-emoji", "aria-hidden": "true", children: [cat.emoji, _jsx("span", { className: "dot cat-row-dot", style: { background: cat.colour } })] }), _jsxs("span", { className: "cat-row-main", children: [_jsx("span", { className: "cat-row-name", children: cat.name }), _jsxs("span", { className: "cat-row-pct", children: [formatPercent(c.percent), " of total"] })] }), _jsx("span", { className: "cat-row-amt", children: formatCents(c.cents) }), _jsx(ChevronRight, { className: "chev" })] }) }, c.categoryId));
                                }) })] }), _jsx("div", { className: "form-actions tm-actions", children: _jsx("button", { type: "button", className: "btn btn-secondary", onClick: () => navigate(`/transactions?month=${ym}`), children: "View All Transactions" }) })] }))] }));
}
