import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { addMonths, formatYearMonth } from '../lib/dates';
import { ChevronLeft, ChevronRight } from './icons';
export function MonthNav(props) {
    return (_jsxs("div", { className: "month-nav", children: [_jsx("button", { type: "button", className: "icon-btn", "aria-label": "Previous month", onClick: () => props.onChange(addMonths(props.month, -1), 'month-back'), children: _jsx(ChevronLeft, {}) }), _jsx("span", { className: "label", "aria-live": "polite", children: formatYearMonth(props.month) }), _jsx("button", { type: "button", className: "icon-btn", "aria-label": "Next month", disabled: props.month >= props.current, onClick: () => props.onChange(addMonths(props.month, 1), 'month-forward'), children: _jsx(ChevronRight, { size: 24 }) })] }));
}
