import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/** Purchase date. Shows "Today" etc.; tapping opens the iPhone date picker. No future dates. */
import { useId } from 'react';
import { formatPickerDate, isValidDate } from '../../lib/dates';
import { CalendarIcon, ChevronDown } from '../icons';
export function DateField(props) {
    const id = useId();
    return (_jsxs("div", { className: "field", children: [_jsx("label", { htmlFor: id, className: "field-label", children: props.label ?? 'Date' }), _jsxs("div", { className: "select-wrap date-wrap", children: [_jsx(CalendarIcon, { className: "select-icon" }), _jsx("span", { className: "date-display", "aria-hidden": "true", children: formatPickerDate(props.value, props.today) }), _jsx(ChevronDown, { className: "select-chev" }), _jsx("input", { id: id, className: "date-input-overlay", type: "date", max: props.today, value: props.value, "aria-label": `${props.label ?? 'Date'}: ${formatPickerDate(props.value, props.today)}`, onChange: (e) => {
                            const v = e.target.value;
                            // Clearing the picker or choosing a future day falls back to today.
                            if (!v || !isValidDate(v))
                                props.onChange(props.today);
                            else
                                props.onChange(v > props.today ? props.today : v);
                        } })] })] }));
}
