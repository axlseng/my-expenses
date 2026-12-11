import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * Two-handle month range slider over the rolling 13-month timeline.
 * Handles snap to months, can't cross, and may sit on the same month (a single month).
 * Drag a handle, or tap the track to move the nearest handle there. Keyboard: arrow keys.
 */
import { useRef, useState } from 'react';
import { formatYearMonth, formatYearMonthShort, monthShort, parseYearMonth } from '../lib/dates';
export function RangeSlider(props) {
    const { months, from, to } = props;
    const n = months.length;
    const trackRef = useRef(null);
    const drag = useRef(null);
    const [active, setActive] = useState(null);
    const idxAt = (clientX) => {
        const r = trackRef.current.getBoundingClientRect();
        const ratio = (clientX - r.left) / r.width;
        return Math.max(0, Math.min(n - 1, Math.round(ratio * (n - 1))));
    };
    const pct = (i) => (n === 1 ? 0 : (i / (n - 1)) * 100);
    const apply = (which, idx, base) => {
        const next = which === 'from' ? { from: Math.min(idx, base.to), to: base.to } : { from: base.from, to: Math.max(idx, base.from) };
        return next;
    };
    const onPointerDown = (e) => {
        if (e.button !== 0)
            return;
        const idx = idxAt(e.clientX);
        trackRef.current.setPointerCapture(e.pointerId);
        let which;
        if (from === to && Math.abs(idx - from) <= 1)
            which = 'pending'; // overlapping: decide by direction
        else
            which = Math.abs(idx - from) < Math.abs(idx - to) ? 'from' : Math.abs(idx - from) > Math.abs(idx - to) ? 'to' : idx < from ? 'from' : 'to';
        drag.current = { which, id: e.pointerId, startIdx: idx, from, to };
        if (which !== 'pending') {
            setActive(which);
            const next = apply(which, idx, { from, to });
            drag.current.from = next.from;
            drag.current.to = next.to;
            props.onChange(next.from, next.to);
        }
        e.preventDefault();
    };
    const onPointerMove = (e) => {
        const d = drag.current;
        if (!d || e.pointerId !== d.id)
            return;
        const idx = idxAt(e.clientX);
        if (d.which === 'pending') {
            if (idx === d.startIdx && idx === d.from)
                return;
            d.which = idx < d.from ? 'from' : 'to';
            setActive(d.which);
        }
        const next = apply(d.which, idx, d);
        if (next.from !== d.from || next.to !== d.to) {
            d.from = next.from;
            d.to = next.to;
            props.onChange(next.from, next.to);
        }
    };
    const end = (e) => {
        const d = drag.current;
        if (!d || e.pointerId !== d.id)
            return;
        drag.current = null;
        setActive(null);
        props.onCommit(d.from, d.to);
    };
    const onKey = (which) => (e) => {
        const cur = which === 'from' ? from : to;
        let idx = cur;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown')
            idx = cur - 1;
        else if (e.key === 'ArrowRight' || e.key === 'ArrowUp')
            idx = cur + 1;
        else if (e.key === 'Home')
            idx = 0;
        else if (e.key === 'End')
            idx = n - 1;
        else
            return;
        e.preventDefault();
        const next = apply(which, Math.max(0, Math.min(n - 1, idx)), { from, to });
        props.onChange(next.from, next.to);
        props.onCommit(next.from, next.to);
    };
    const count = to - from + 1;
    // Year markers under the first month and under each January.
    const years = months
        .map((ym, i) => ({ ym, i }))
        .filter(({ ym, i }) => i === 0 || parseYearMonth(ym).month === 1)
        .map(({ ym, i }) => ({ i, year: parseYearMonth(ym).year }));
    return (_jsxs("section", { className: "range", "aria-labelledby": "range-head", children: [_jsxs("div", { className: "range-head", children: [_jsx("h2", { id: "range-head", children: "Time Period" }), _jsxs("span", { className: "range-ends", children: [formatYearMonthShort(months[from]), from !== to && ` – ${formatYearMonthShort(months[to])}`] }), _jsxs("span", { className: "range-count", children: [count, " ", count === 1 ? 'month' : 'months'] })] }), _jsxs("div", { className: "range-track-wrap", ref: trackRef, onPointerDown: onPointerDown, onPointerMove: onPointerMove, onPointerUp: end, onPointerCancel: end, children: [_jsx("div", { className: "range-track", "aria-hidden": "true" }), _jsx("div", { className: "range-fill", "aria-hidden": "true", style: { left: `${pct(from)}%`, width: `${pct(to) - pct(from)}%` } }), months.map((ym, i) => (_jsx("span", { className: `range-tick${i >= from && i <= to ? ' on' : ''}`, style: { left: `${pct(i)}%` }, "aria-hidden": "true" }, ym))), ['from', 'to'].map((which) => {
                        const i = which === 'from' ? from : to;
                        return (_jsx("span", { role: "slider", tabIndex: 0, className: `range-handle${active === which ? ' active' : ''}`, style: { left: `${pct(i)}%`, zIndex: which === 'to' && to === n - 1 && from === to ? 1 : which === 'from' && from === to ? 2 : 1 }, "aria-label": which === 'from' ? 'Start month' : 'End month', "aria-valuemin": 0, "aria-valuemax": n - 1, "aria-valuenow": i, "aria-valuetext": formatYearMonth(months[i]), onKeyDown: onKey(which) }, which));
                    })] }), _jsx("div", { className: "range-labels", "aria-hidden": "true", children: months.map((ym, i) => (_jsx("span", { className: i >= from && i <= to ? 'on' : '', style: { left: `${pct(i)}%` }, children: monthShort(parseYearMonth(ym).month)[0] }, ym))) }), _jsx("div", { className: "range-years", "aria-hidden": "true", children: years.map(({ i, year }) => (_jsx("span", { style: { left: `${pct(i)}%` }, children: `\u2019${String(year).slice(2)}` }, year))) })] }));
}
