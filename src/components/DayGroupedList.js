import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { formatDayHeading } from '../lib/dates';
import { formatCents } from '../lib/money';
import { groupByDay } from '../services/filters';
import { TransactionRow } from './TransactionRow';
export function DayGroupedList(props) {
    const groups = groupByDay(props.rows);
    return (_jsx("div", { className: "day-groups", children: groups.map((g) => (_jsxs("section", { className: "day-group", "aria-label": formatDayHeading(g.date, props.today), children: [_jsxs("div", { className: "day-head", children: [_jsx("span", { children: formatDayHeading(g.date, props.today) }), _jsx("span", { className: "day-total", children: formatCents(g.total) })] }), g.items.map((t) => (_jsx(TransactionRow, { tx: t, lookups: props.lookups, today: props.today, onOpen: props.onOpen }, t.id)))] }, g.date))) }));
}
