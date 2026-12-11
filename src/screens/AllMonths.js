import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * Expenses → All Months: compare spending across a chosen range of the last 13 months.
 * Range, unticked categories and the selected bar are kept in the address, so coming back
 * from a monthly breakdown restores the same view.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { MonthlyBars } from '../components/MonthlyBars';
import { RangeSlider } from '../components/RangeSlider';
import { CloseIcon } from '../components/icons';
import { formatDDMMYYYY, formatYearMonth, yearMonthOf } from '../lib/dates';
import { formatCents } from '../lib/money';
import { navigate, useLocation } from '../router';
import { aggregateByMonth, averageCompleted, comparisonCategories, monthStatus, normaliseRange, selectedTotal, windowMonths, windowTransactions, } from '../services/allMonths';
import { useDb, useToday } from '../state/AppContext';
import { useLabelLists } from '../state/labelLists';
export function AllMonths() {
    const db = useDb();
    const today = useToday();
    const { query } = useLocation();
    const lists = useLabelLists();
    const current = yearMonthOf(today);
    const months = windowMonths(current);
    const rows = useLiveQuery(() => windowTransactions(db, current), [db, current]);
    const trackingStart = useLiveQuery(async () => (await db.meta.get('trackingStartDate'))?.value, [db]);
    const saved = normaliseRange(query.get('from'), query.get('to'), current);
    const off = new Set((query.get('off') ?? '').split(',').filter(Boolean));
    const savedSel = query.get('sel');
    const [dragRange, setDragRange] = useState(null);
    const [scrubSel, setScrubSel] = useState(null);
    const fromIdx = dragRange?.from ?? months.indexOf(saved.from);
    const toIdx = dragRange?.to ?? months.indexOf(saved.to);
    const range = months.slice(fromIdx, toIdx + 1);
    const selectedMonth = scrubSel ?? (savedSel && range.includes(savedSel) ? savedSel : null);
    const write = (p) => {
        const q = new URLSearchParams();
        q.set('view', 'all');
        q.set('from', p.from ?? saved.from);
        q.set('to', p.to ?? saved.to);
        const o = p.off ?? off;
        if (o.size)
            q.set('off', [...o].join(','));
        const s = p.sel === undefined ? selectedMonth : p.sel;
        if (s)
            q.set('sel', s);
        navigate(`/expenses?${q.toString()}`, { replace: true });
    };
    if (!rows || !lists)
        return _jsx("p", { className: "meta-line", children: "Loading\u2026" });
    const totals = aggregateByMonth(rows);
    const cats = comparisonCategories(lists.categories.active, lists.categories.archived, totals);
    const selectedCats = cats.filter((c) => !off.has(c.id));
    const selSet = new Set(selectedCats.map((c) => c.id));
    const status = (ym) => monthStatus(ym, current, trackingStart);
    const avg = averageCompleted(range, totals, selSet, current, trackingStart);
    const allOn = selectedCats.length === cats.length;
    const toggle = (id) => {
        const next = new Set(off);
        if (next.has(id))
            next.delete(id);
        else
            next.add(id);
        write({ off: next });
    };
    // One row per selected category that has spending somewhere in the chosen range, in the same
    // order as the chart's stack, so rows stay put while sliding from month to month.
    const rowCats = selectedCats.filter((c) => range.some((ym) => status(ym) !== 'nodata' && (totals.get(ym)?.get(c.id) ?? 0) !== 0));
    const catAverage = (id) => {
        const r = averageCompleted(range, totals, new Set([id]), current, trackingStart);
        return r.averageCents === null ? null : Math.round(r.averageCents);
    };
    // Many rows: rows get slimmer and the chart shorter, so chart + rows + average stay on one screen.
    const rowH = rowCats.length <= 8 ? 20 : rowCats.length <= 11 ? 18 : 16;
    const plotHeight = Math.max(90, Math.min(170, 270 - rowCats.length * rowH));
    const notes = [];
    if (range.includes(current))
        notes.push('* month to date');
    const partial = range.find((ym) => status(ym) === 'partial');
    if (partial && trackingStart)
        notes.push(`† tracking started ${formatDDMMYYYY(trackingStart)}`);
    if (range.some((ym) => status(ym) === 'nodata'))
        notes.push('dashed = no data yet');
    return (_jsxs(_Fragment, { children: [_jsx(RangeSlider, { months: months, from: fromIdx, to: toIdx, onChange: (f, t) => setDragRange({ from: f, to: t }), onCommit: (f, t) => {
                    setDragRange(null);
                    write({ from: months[f], to: months[t] });
                } }), _jsxs("div", { className: "am-cats", role: "group", "aria-label": "Categories to compare", children: [_jsx("button", { type: "button", className: `am-cat am-all${allOn ? ' on' : ''}`, "aria-label": allOn ? 'Deselect all categories' : 'Select all categories', onClick: () => write({ off: allOn ? new Set(cats.map((c) => c.id)) : new Set() }), children: "All" }), cats.map((c) => (_jsxs("label", { className: `am-cat${off.has(c.id) ? '' : ' on'}`, children: [_jsx("input", { type: "checkbox", checked: !off.has(c.id), onChange: () => toggle(c.id) }), _jsx("span", { className: "dot", style: { background: c.colour }, "aria-hidden": "true" }), _jsxs("span", { className: "am-cat-name", children: [c.name, c.archived && _jsx("span", { className: "dropdown-hint", children: " (archived)" })] })] }, c.id)))] }), _jsxs("section", { className: "am-chart", "aria-labelledby": "am-chart-head", children: [_jsxs("div", { className: "am-chart-head", children: [_jsx("h2", { id: "am-chart-head", children: "Monthly Spending" }), _jsx("span", { children: "SGD" })] }), selectedCats.length === 0 ? (_jsx("div", { className: "empty", children: "No categories selected. Tick at least one category to see the chart." })) : (_jsx(MonthlyBars, { months: range, totals: totals, categories: selectedCats, status: status, selected: selectedMonth, height: plotHeight, onScrub: (ym) => setScrubSel(ym), onSelect: (ym) => {
                            setScrubSel(null);
                            write({ sel: ym });
                        } })), notes.length > 0 && _jsx("p", { className: "am-notes", children: notes.join('  ·  ') })] }), _jsx(InfoPanel, { ym: selectedCats.length > 0 ? selectedMonth : null, status: selectedMonth ? status(selectedMonth) : 'complete', trackingStart: trackingStart, rowHeight: rowH, rows: rowCats.map((c) => ({
                    cat: c,
                    cents: selectedMonth
                        ? status(selectedMonth) === 'nodata'
                            ? null
                            : (totals.get(selectedMonth)?.get(c.id) ?? 0)
                        : catAverage(c.id),
                })), total: selectedMonth ? selectedTotal(totals, selectedMonth, selSet) : null, avgCents: selectedCats.length === 0 ? null : avg.averageCents, avgSub: selectedCats.length === 0
                    ? 'No categories selected'
                    : avg.averageCents === null
                        ? 'No completed months selected'
                        : `${avg.monthsUsed} completed ${avg.monthsUsed === 1 ? 'month' : 'months'}${allOn ? ', all categories' : `, ${selectedCats.length} of ${cats.length} categories`}`, onClose: () => write({ sel: null }) })] }));
}
/**
 * Panel under the chart, one category per row in a fixed order.
 * Nothing selected: each category's average per completed month.
 * A month selected (or being slid over): that month's amounts and total, plus the average.
 */
function InfoPanel(props) {
    const { ym, status } = props;
    const avgText = props.avgCents === null ? '—' : formatCents(Math.round(props.avgCents));
    const sub = !ym
        ? 'Hold and slide on the chart to see a month'
        : status === 'current'
            ? 'Month to date'
            : status === 'partial' && props.trackingStart
                ? `Tracking started ${formatDDMMYYYY(props.trackingStart)}`
                : status === 'nodata'
                    ? 'No data: before you started tracking'
                    : 'Selected categories';
    return (_jsxs("section", { className: `card am-panel${ym ? ' am-detail' : ' am-panel-idle'}`, "aria-label": ym ? `${formatYearMonth(ym)} breakdown` : 'Monthly averages', "aria-live": "polite", children: [_jsxs("div", { className: "am-detail-head", children: [_jsx("div", { className: "am-detail-title", children: ym ? formatYearMonth(ym) : 'Monthly average by category' }), ym && status !== 'nodata' && props.total !== null && _jsx("div", { className: "am-total", children: formatCents(props.total) }), ym && (_jsx("button", { type: "button", className: "am-close", "aria-label": "Close breakdown", onClick: props.onClose, children: _jsx(CloseIcon, { width: 18, height: 18 }) }))] }), _jsxs("div", { className: "am-detail-sub", children: [_jsx("span", { className: "sub", children: sub }), ym && (_jsx("button", { type: "button", className: "am-breakdown-link", onClick: () => navigate(`/expenses?month=${ym}`), children: "View Monthly Breakdown \u203A" }))] }), props.rows.length === 0 ? (_jsx("p", { className: "meta-line", children: "No spending in the selected categories for this period." })) : (_jsx("ul", { className: `am-lines${props.rowHeight < 20 ? ' compact' : ''}`, style: { ['--row-h']: `${props.rowHeight}px` }, children: props.rows.map((l) => (_jsxs("li", { className: l.cents ? '' : 'zero', children: [_jsx("span", { className: "dot", style: { background: l.cat.colour }, "aria-hidden": "true" }), _jsx("span", { className: "name", children: l.cat.name }), _jsx("span", { className: "amt", children: l.cents === null ? '—' : formatCents(l.cents) })] }, l.cat.id))) })), _jsxs("div", { className: "am-avg am-avg-row", children: [_jsxs("div", { children: [_jsx("div", { className: "label", children: "Average monthly spending" }), _jsx("div", { className: "sub", children: props.avgSub })] }), _jsx("div", { className: "amount", children: avgText })] })] }));
}
