import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * Stacked monthly bar chart. To see a month's exact breakdown: press and hold on the chart,
 * then slide left/right across the bars (a quick tap only shows a hint). Keyboard: arrow keys.
 */
import { useEffect, useRef, useState } from 'react';
import { formatYearMonth, monthShort, parseYearMonth } from '../lib/dates';
import { niceScale, selectedTotal } from '../services/allMonths';
import { showToast } from '../ui/Toast';
export const SCRUB_HOLD_MS = 400;
const MOVE_TOLERANCE = 10;
function axisLabel(cents) {
    const d = cents / 100;
    if (d >= 1000)
        return `${(d / 1000).toLocaleString('en-SG', { maximumFractionDigits: 1 })}k`;
    return d.toLocaleString('en-SG', { maximumFractionDigits: 0 });
}
function barLabel(cents) {
    return `S$${Math.round(cents / 100).toLocaleString('en-SG')}`;
}
export function MonthlyBars(props) {
    const { months, totals, categories } = props;
    const n = months.length;
    const sel = new Set(categories.map((c) => c.id));
    const barTotals = months.map((ym) => (props.status(ym) === 'nodata' ? 0 : selectedTotal(totals, ym, sel)));
    const { max, step } = niceScale(Math.max(0, ...barTotals));
    const ticks = [];
    for (let v = 0; v <= max; v += step)
        ticks.push(v);
    const showValues = n <= 6;
    const areaRef = useRef(null);
    const [holding, setHolding] = useState(false);
    const [scrubbing, setScrubbing] = useState(false);
    const cb = useRef(props);
    cb.current = props;
    const idxAt = (clientX) => {
        const r = areaRef.current.getBoundingClientRect();
        return Math.max(0, Math.min(n - 1, Math.floor(((clientX - r.left) / r.width) * n)));
    };
    // Touch: native listeners so the page stops scrolling only once scrubbing has started.
    useEffect(() => {
        const el = areaRef.current;
        if (!el)
            return;
        let st = null;
        const monthsNow = () => cb.current.months;
        const pick = (x) => {
            const ym = monthsNow()[idxAt(x)];
            if (st && ym !== st.last) {
                st.last = ym;
                cb.current.onScrub(ym);
            }
        };
        const start = (e) => {
            if (e.touches.length !== 1)
                return;
            const t = e.touches[0];
            const s = { x: t.clientX, y: t.clientY, timer: 0, scrub: false, last: null };
            s.timer = window.setTimeout(() => {
                s.scrub = true;
                setHolding(false);
                setScrubbing(true);
                pick(s.x);
            }, SCRUB_HOLD_MS);
            st = s;
            setHolding(true);
        };
        const move = (e) => {
            if (!st)
                return;
            const t = e.touches[0];
            if (st.scrub) {
                e.preventDefault(); // keep the page still while sliding across bars
                pick(t.clientX);
            }
            else if (Math.hypot(t.clientX - st.x, t.clientY - st.y) > MOVE_TOLERANCE) {
                window.clearTimeout(st.timer);
                st = null;
                setHolding(false);
            }
        };
        const end = (e) => {
            if (!st)
                return;
            window.clearTimeout(st.timer);
            if (st.scrub) {
                e.preventDefault(); // no click afterwards
                if (st.last)
                    cb.current.onSelect(st.last);
            }
            else if (e.type === 'touchend') {
                showToast({ message: 'Press and hold, then slide across the bars', durationMs: 2200 });
            }
            st = null;
            setHolding(false);
            setScrubbing(false);
        };
        el.addEventListener('touchstart', start, { passive: true });
        el.addEventListener('touchmove', move, { passive: false });
        el.addEventListener('touchend', end, { passive: false });
        el.addEventListener('touchcancel', end);
        return () => {
            el.removeEventListener('touchstart', start);
            el.removeEventListener('touchmove', move);
            el.removeEventListener('touchend', end);
            el.removeEventListener('touchcancel', end);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [n]);
    // Mouse (computers and automated tests): same press-hold-slide behaviour with pointer events.
    const mouse = useRef(null);
    const mDown = (e) => {
        if (e.pointerType === 'touch' || e.button !== 0)
            return;
        const s = { x: e.clientX, timer: 0, scrub: false, last: null, id: e.pointerId };
        areaRef.current.setPointerCapture(e.pointerId);
        s.timer = window.setTimeout(() => {
            s.scrub = true;
            setHolding(false);
            setScrubbing(true);
            s.last = months[idxAt(s.x)];
            props.onScrub(s.last);
        }, SCRUB_HOLD_MS);
        mouse.current = s;
        setHolding(true);
    };
    const mMove = (e) => {
        const s = mouse.current;
        if (!s || e.pointerId !== s.id)
            return;
        s.x = e.clientX;
        if (!s.scrub)
            return;
        const ym = months[idxAt(e.clientX)];
        if (ym !== s.last) {
            s.last = ym;
            props.onScrub(ym);
        }
    };
    const mUp = (e) => {
        const s = mouse.current;
        if (!s || e.pointerId !== s.id)
            return;
        window.clearTimeout(s.timer);
        mouse.current = null;
        setHolding(false);
        setScrubbing(false);
        if (s.scrub && s.last)
            props.onSelect(s.last);
        else if (e.type === 'pointerup')
            showToast({ message: 'Press and hold, then slide across the bars', durationMs: 2200 });
    };
    const onKey = (e) => {
        const i = props.selected ? months.indexOf(props.selected) : -1;
        if (e.key === 'ArrowRight')
            props.onSelect(months[Math.min(n - 1, i + 1)]);
        else if (e.key === 'ArrowLeft')
            props.onSelect(months[i <= 0 ? 0 : i - 1]);
        else if (e.key === 'Escape')
            props.onSelect(null);
        else
            return;
        e.preventDefault();
    };
    const firstOfYear = (i) => i === 0 || parseYearMonth(months[i]).month === 1;
    return (_jsxs("div", { className: "mbars", children: [_jsxs("div", { className: "mbars-plot", style: props.height ? { height: props.height } : undefined, children: [_jsx("div", { className: "mbars-axis", "aria-hidden": "true", children: ticks.map((v) => (_jsx("span", { style: { bottom: `${(v / max) * 100}%` }, children: axisLabel(v) }, v))) }), _jsxs("div", { ref: areaRef, className: `mbars-area${holding ? ' holding' : ''}${scrubbing ? ' scrubbing' : ''}`, tabIndex: 0, role: "group", "aria-label": "Monthly spending chart. Use the left and right arrow keys to see each month's breakdown.", onPointerDown: mDown, onPointerMove: mMove, onPointerUp: mUp, onPointerCancel: mUp, onContextMenu: (e) => e.preventDefault(), onKeyDown: onKey, children: [ticks.map((v) => (_jsx("span", { className: "mbars-grid", style: { bottom: `${(v / max) * 100}%` }, "aria-hidden": "true" }, v))), months.map((ym, i) => {
                                const status = props.status(ym);
                                const total = barTotals[i];
                                const isSel = props.selected === ym;
                                const m = totals.get(ym);
                                return (_jsx("div", { className: `mbar-slot${isSel ? ' selected' : ''}${props.selected && !isSel ? ' dim' : ''}`, "data-month": ym, "aria-hidden": "true", children: status === 'nodata' ? (_jsx("div", { className: "mbar-nodata", children: showValues ? 'No data' : '' })) : (_jsxs("div", { className: `mbar${status === 'current' ? ' current' : ''}`, style: { height: `${(total / max) * 100}%` }, children: [showValues && _jsx("span", { className: "mbar-value", children: barLabel(total) }), categories.map((c) => {
                                                const cents = m?.get(c.id) ?? 0;
                                                if (cents <= 0 || total <= 0)
                                                    return null;
                                                return _jsx("span", { className: "mbar-seg", style: { height: `${(cents / total) * 100}%`, background: c.colour } }, c.id);
                                            })] })) }, ym));
                            })] })] }), _jsx("div", { className: "mbars-x", "aria-hidden": "true", children: months.map((ym, i) => {
                    const status = props.status(ym);
                    const { month, year } = parseYearMonth(ym);
                    const label = n <= 7 ? monthShort(month) : monthShort(month).slice(0, n <= 9 ? 3 : 1);
                    return (_jsxs("span", { className: props.selected === ym ? 'on' : '', children: [label, status === 'current' ? '*' : status === 'partial' ? '†' : '', _jsx("small", { children: firstOfYear(i) ? `'${String(year).slice(2)}` : ' ' })] }, ym));
                }) }), _jsx("p", { className: "sr-only", "aria-live": "polite", children: props.selected ? `${formatYearMonth(props.selected)} selected` : '' })] }));
}
