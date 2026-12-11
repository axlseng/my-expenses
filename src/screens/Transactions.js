import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * All transactions in a month, with search and Category / Payment / Date filters.
 * Filters live in the address, so opening an expense and coming back keeps them.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { DayGroupedList } from '../components/DayGroupedList';
import { DateFilterSheet, MultiSelectSheet } from '../components/FilterSheets';
import { MonthNav } from '../components/MonthNav';
import { SubpageHeader } from '../components/SubpageHeader';
import { ChevronDown } from '../components/icons';
import { formatDDMMYYYY, formatYearMonth, yearMonthOf } from '../lib/dates';
import { formatCents } from '../lib/money';
import { navigate, useLocation } from '../router';
import { monthTransactions } from '../services/analytics';
import { applyFilters, dateRange, filtersFromParams, filtersToParams, isFiltered, NO_FILTERS, } from '../services/filters';
import { useDb, useToday } from '../state/AppContext';
import { useLabelLists } from '../state/labelLists';
import { useLookups } from '../state/lookups';
import { currentAddress, monthFromQuery } from '../state/monthParam';
const DATE_LABELS = { all: 'Date', today: 'Today', yesterday: 'Yesterday', last7: 'Last 7 days' };
export function Transactions() {
    const db = useDb();
    const today = useToday();
    const { query } = useLocation();
    const lookups = useLookups();
    const lists = useLabelLists();
    const current = yearMonthOf(today);
    const ym = monthFromQuery(query, today);
    const filters = filtersFromParams(query);
    const [search, setSearch] = useState(filters.search);
    const [sheet, setSheet] = useState(null);
    const rows = useLiveQuery(() => monthTransactions(db, ym), [db, ym]);
    const write = (f, month = ym, transition = 'none') => {
        const p = new URLSearchParams();
        p.set('month', month);
        filtersToParams(f, p);
        navigate(`/transactions?${p.toString()}`, { replace: true, force: true, transition });
    };
    // Debounce search into the address.
    useEffect(() => {
        if (search === filters.search)
            return;
        const t = window.setTimeout(() => write({ ...filters, search }), 200);
        return () => window.clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [search]);
    const matching = rows ? applyFilters(rows, { ...filters, search }, lookups, today) : [];
    const monthTotal = (rows ?? []).reduce((a, t) => a + t.amountCents, 0);
    const matchTotal = matching.reduce((a, t) => a + t.amountCents, 0);
    const filtered = isFiltered({ ...filters, search });
    // Is the chosen date filter (partly) outside the month being viewed?
    const range = dateRange(filters.date, today);
    const outside = range && (range.to < `${ym}-01` || range.from > `${ym}-31`);
    const partly = range && !outside && (range.from < `${ym}-01` || range.to > `${ym}-31`);
    const allCats = lists ? [...lists.categories.active, ...lists.categories.archived] : [];
    const usedCatIds = new Set((rows ?? []).map((t) => t.categoryId));
    const catOptions = allCats
        .filter((c) => !c.archived || usedCatIds.has(c.id) || filters.categoryIds.includes(c.id))
        .map((c) => ({ id: c.id, label: c.name, prefix: _jsx("span", { "aria-hidden": "true", children: c.emoji }), hint: c.archived ? '(archived)' : undefined }));
    const usedPmIds = new Set((rows ?? []).map((t) => t.paymentMethodId));
    const pmOptions = (lists ? [...lists.paymentMethods.active, ...lists.paymentMethods.archived] : [])
        .filter((p) => !p.archived || usedPmIds.has(p.id) || filters.paymentMethodIds.includes(p.id))
        .map((p) => ({ id: p.id, label: p.name, hint: p.archived ? '(archived)' : undefined }));
    const chipLabel = (base, ids, names) => ids.length === 0 ? base : ids.length === 1 ? names.get(ids[0])?.name ?? base : `${base} (${ids.length})`;
    const d = filters.date;
    const dateChip = d.kind === 'date' ? formatDDMMYYYY(d.date).slice(0, 5) : d.kind === 'range' ? `${formatDDMMYYYY(d.from).slice(0, 5)}–${formatDDMMYYYY(d.to).slice(0, 5)}` : DATE_LABELS[d.kind];
    return (_jsxs("main", { className: "page", children: [_jsx(SubpageHeader, { title: "Transactions", fallback: `/expenses?month=${ym}` }), _jsx(MonthNav, { month: ym, current: current, onChange: (m, t) => write({ ...filters, search }, m, t) }), _jsxs("div", { className: "search-box", children: [_jsxs("svg", { width: "18", height: "18", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.8", "aria-hidden": "true", children: [_jsx("circle", { cx: "11", cy: "11", r: "6.5" }), _jsx("path", { d: "m20 20-4.2-4.2", strokeLinecap: "round" })] }), _jsx("input", { type: "search", className: "search-input", placeholder: "Search transactions", "aria-label": "Search transactions", value: search, enterKeyHint: "search", onChange: (e) => setSearch(e.target.value) })] }), _jsxs("div", { className: "chips", role: "group", "aria-label": "Filters", children: [_jsxs("button", { type: "button", className: `chip${filters.categoryIds.length ? ' on' : ''}`, onClick: () => setSheet('cat'), children: [chipLabel('Category', filters.categoryIds, lookups.categories), " ", _jsx(ChevronDown, { width: 16, height: 16 })] }), _jsxs("button", { type: "button", className: `chip${filters.paymentMethodIds.length ? ' on' : ''}`, onClick: () => setSheet('pm'), children: [chipLabel('Payment', filters.paymentMethodIds, lookups.paymentMethods), " ", _jsx(ChevronDown, { width: 16, height: 16 })] }), _jsxs("button", { type: "button", className: `chip${d.kind !== 'all' ? ' on' : ''}`, onClick: () => setSheet('date'), children: [dateChip, " ", _jsx(ChevronDown, { width: 16, height: 16 })] })] }), filtered && (_jsx("button", { type: "button", className: "link-btn clear-filters", onClick: () => {
                    setSearch('');
                    write(NO_FILTERS);
                }, children: "Clear filters" })), (outside || partly) && (_jsx("div", { className: "field-note", children: outside
                    ? `The chosen date is outside ${formatYearMonth(ym)}. Use the month arrows to view that month.`
                    : `Only the days within ${formatYearMonth(ym)} are shown.` })), _jsx("section", { className: "card total-strip", "aria-live": "polite", children: filtered ? (_jsxs(_Fragment, { children: [_jsx("div", { className: "label", children: "Total of filtered transactions" }), _jsx("div", { className: "amount", children: formatCents(matchTotal) }), _jsxs("div", { className: "sub", children: [matching.length, " matching \u00B7 month total ", formatCents(monthTotal)] })] })) : (_jsxs(_Fragment, { children: [_jsx("div", { className: "label", children: "Total expenses" }), _jsx("div", { className: "amount", children: formatCents(monthTotal) }), _jsx("div", { className: "sub", children: formatYearMonth(ym) })] })) }), rows && rows.length === 0 && _jsxs("div", { className: "empty", children: ["No expenses in ", formatYearMonth(ym)] }), rows && rows.length > 0 && matching.length === 0 && (_jsxs("div", { className: "empty", children: ["No transactions match.", ' ', _jsx("button", { type: "button", className: "inline-link", onClick: () => {
                            setSearch('');
                            write(NO_FILTERS);
                        }, children: "Clear filters" })] })), rows && (_jsx(DayGroupedList, { rows: matching, lookups: lookups, today: today, onOpen: (t) => navigate(`/edit/${t.id}`, { state: { from: currentAddress() } }) })), sheet === 'cat' && (_jsx(MultiSelectSheet, { title: "Category", allLabel: "All categories", options: catOptions, selected: filters.categoryIds, onApply: (ids) => write({ ...filters, search, categoryIds: ids }), onClose: () => setSheet(null) })), sheet === 'pm' && (_jsx(MultiSelectSheet, { title: "Payment Method", allLabel: "All methods", options: pmOptions, selected: filters.paymentMethodIds, onApply: (ids) => write({ ...filters, search, paymentMethodIds: ids }), onClose: () => setSheet(null) })), sheet === 'date' && (_jsx(DateFilterSheet, { value: filters.date, today: today, onApply: (date) => write({ ...filters, search, date }), onClose: () => setSheet(null) }))] }));
}
