import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/** Doughnut chart drawn with SVG. Segments follow the given order; empty data shows a neutral ring. */
import { formatCents } from '../lib/money';
export function Doughnut(props) {
    const size = props.size ?? 200;
    const stroke = size < 160 ? 20 : 26;
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    const gap = props.segments.length > 1 ? 2 : 0; // small gap between slices
    let offset = 0;
    const desc = props.total > 0
        ? props.segments.map((s) => `${s.label} ${formatCents(s.cents)}`).join(', ')
        : 'No spending this month';
    return (_jsxs("figure", { className: "doughnut", style: { width: size, height: size }, "aria-label": `Total ${formatCents(props.total)}. ${desc}`, role: "img", children: [_jsx("svg", { width: size, height: size, viewBox: `0 0 ${size} ${size}`, "aria-hidden": "true", children: _jsxs("g", { transform: `rotate(-90 ${size / 2} ${size / 2})`, children: [_jsx("circle", { cx: size / 2, cy: size / 2, r: r, fill: "none", stroke: "#2a2a2a", strokeWidth: stroke }), props.total > 0 &&
                            props.segments.map((s) => {
                                const len = (s.cents / props.total) * c;
                                const dash = Math.max(0, len - gap);
                                const el = (_jsx("circle", { cx: size / 2, cy: size / 2, r: r, fill: "none", stroke: s.colour, strokeWidth: stroke, strokeDasharray: `${dash} ${c - dash}`, strokeDashoffset: -offset }, s.key));
                                offset += len;
                                return el;
                            })] }) }), _jsxs("figcaption", { className: size < 160 ? 'doughnut-center small' : 'doughnut-center', "aria-hidden": "true", children: [_jsx("span", { className: "label", children: size < 160 ? "Total" : "Total expenses" }), _jsx("span", { className: "value", children: formatCents(props.total) })] })] }));
}
