import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/** Bottom sheets for the Transactions filters: multi-select lists and the date filter. */
import { useState } from 'react';
import { formatPickerDate, isValidDate } from '../lib/dates';
import { Sheet } from '../ui/Sheet';
export function MultiSelectSheet(props) {
    const [sel, setSel] = useState(new Set(props.selected));
    const toggle = (id) => {
        const next = new Set(sel);
        if (next.has(id))
            next.delete(id);
        else
            next.add(id);
        setSel(next);
    };
    return (_jsxs(Sheet, { title: props.title, onClose: props.onClose, children: [_jsxs("div", { className: "check-list", role: "group", "aria-label": props.title, children: [_jsxs("label", { className: "check-row", children: [_jsx("input", { type: "checkbox", checked: sel.size === 0, onChange: () => setSel(new Set()) }), _jsx("span", { className: "check-box", "aria-hidden": "true" }), _jsx("span", { children: props.allLabel })] }), props.options.map((o) => (_jsxs("label", { className: "check-row", children: [_jsx("input", { type: "checkbox", checked: sel.has(o.id), onChange: () => toggle(o.id) }), _jsx("span", { className: "check-box", "aria-hidden": "true" }), o.prefix, _jsxs("span", { children: [o.label, o.hint && _jsxs("span", { className: "dropdown-hint", children: [" ", o.hint] })] })] }, o.id)))] }), _jsx("div", { className: "form-actions", children: _jsx("button", { type: "button", className: "btn btn-primary", onClick: () => {
                        // Keep the list's order; ticking everything is the same as "all".
                        const ids = props.options.map((o) => o.id).filter((id) => sel.has(id));
                        props.onApply(ids.length === props.options.length ? [] : ids);
                        props.onClose();
                    }, children: "Apply" }) })] }));
}
export function DateFilterSheet(props) {
    const [kind, setKind] = useState(props.value.kind);
    const [date, setDate] = useState(props.value.kind === 'date' ? props.value.date : props.today);
    const [from, setFrom] = useState(props.value.kind === 'range' ? props.value.from : props.today);
    const [to, setTo] = useState(props.value.kind === 'range' ? props.value.to : props.today);
    const options = [
        ['all', 'All dates'],
        ['today', 'Today'],
        ['yesterday', 'Yesterday'],
        ['last7', 'Last 7 days'],
        ['date', 'Specific date'],
        ['range', 'Date range'],
    ];
    const dateInput = (label, v, set) => (_jsxs("label", { className: "date-pick", children: [_jsx("span", { children: label }), _jsxs("span", { className: "select-wrap date-wrap", children: [_jsx("span", { className: "date-display", style: { paddingLeft: 14 }, children: isValidDate(v) ? formatPickerDate(v, props.today) : 'Choose' }), _jsx("input", { className: "date-input-overlay", type: "date", max: props.today, value: v, onChange: (e) => e.target.value && set(e.target.value) })] })] }));
    return (_jsxs(Sheet, { title: "Date", onClose: props.onClose, children: [_jsx("div", { className: "check-list", role: "radiogroup", "aria-label": "Date filter", children: options.map(([k, label]) => (_jsxs("label", { className: "check-row", children: [_jsx("input", { type: "radio", name: "date-filter", checked: kind === k, onChange: () => setKind(k) }), _jsx("span", { className: "radio-dot", "aria-hidden": "true" }), _jsx("span", { children: label })] }, k))) }), kind === 'date' && _jsx("div", { className: "date-picks", children: dateInput('Date', date, setDate) }), kind === 'range' && (_jsxs("div", { className: "date-picks field-row", children: [dateInput('From', from, setFrom), dateInput('To', to, setTo)] })), _jsx("p", { className: "meta-line", children: "Dates are purchase dates, within the month you are viewing." }), _jsx("div", { className: "form-actions", children: _jsx("button", { type: "button", className: "btn btn-primary", onClick: () => {
                        const f = kind === 'date'
                            ? { kind, date }
                            : kind === 'range'
                                ? { kind, from: from <= to ? from : to, to: from <= to ? to : from }
                                : { kind };
                        props.onApply(f);
                        props.onClose();
                    }, children: "Apply" }) })] }));
}
