import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/** Time of the purchase. Tapping opens the iPhone time picker. */
import { useId } from 'react';
import { formatTimeOfDay, isValidTime } from '../../lib/dates';
const ClockIcon = () => (_jsxs("svg", { width: "20", height: "20", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.7", strokeLinecap: "round", "aria-hidden": "true", children: [_jsx("circle", { cx: "12", cy: "12", r: "8.5" }), _jsx("path", { d: "M12 7.5V12l3 2" })] }));
export function TimeField(props) {
    const id = useId();
    const has = isValidTime(props.value);
    const shown = has ? formatTimeOfDay(props.value) : 'Optional';
    return (_jsxs("div", { className: "field", children: [_jsxs("div", { className: "field-label-row", children: [_jsx("label", { htmlFor: id, className: "field-label", children: "Time" }), has && (_jsx("button", { type: "button", className: "clear-btn", onClick: () => props.onChange(''), children: "Clear" }))] }), _jsxs("div", { className: `select-wrap date-wrap${props.error ? ' invalid' : ''}`, children: [_jsx("span", { className: "select-icon", children: _jsx(ClockIcon, {}) }), _jsx("span", { className: `date-display${has ? '' : ' placeholder'}`, "aria-hidden": "true", children: shown }), _jsx("input", { id: id, className: "date-input-overlay", type: "time", value: props.value, "aria-label": `Time of purchase: ${shown}`, onChange: (e) => props.onChange(e.target.value.slice(0, 5)) })] }), props.error && _jsx("div", { className: "field-error", children: props.error })] }));
}
