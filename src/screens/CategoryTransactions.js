import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/** All expenses of one category in one month, grouped by purchase day. */
import { useLiveQuery } from 'dexie-react-hooks';
import { DayGroupedList } from '../components/DayGroupedList';
import { SubpageHeader } from '../components/SubpageHeader';
import { formatYearMonth } from '../lib/dates';
import { formatCents } from '../lib/money';
import { navigate, useLocation } from '../router';
import { formatPercent, monthTransactions } from '../services/analytics';
import { useDb, useToday } from '../state/AppContext';
import { UNKNOWN_CATEGORY, useLookups } from '../state/lookups';
import { currentAddress, monthFromQuery } from '../state/monthParam';
export function CategoryTransactions() {
    const db = useDb();
    const today = useToday();
    const { query } = useLocation();
    const lookups = useLookups();
    const ym = monthFromQuery(query, today);
    const catId = query.get('cat') ?? '';
    const cat = lookups.categories.get(catId) ?? UNKNOWN_CATEGORY;
    const data = useLiveQuery(async () => {
        const all = await monthTransactions(db, ym);
        const rows = all.filter((t) => t.categoryId === catId);
        const monthTotal = all.reduce((a, t) => a + t.amountCents, 0);
        const total = rows.reduce((a, t) => a + t.amountCents, 0);
        return { rows, total, percent: monthTotal > 0 ? (total / monthTotal) * 100 : 0 };
    }, [db, ym, catId]);
    return (_jsxs("main", { className: "page", children: [_jsx(SubpageHeader, { title: `${cat.emoji} ${cat.name}`, fallback: `/expenses?month=${ym}` }), _jsx("p", { className: "page-subtitle", style: { marginTop: -4 }, children: formatYearMonth(ym) }), _jsxs("section", { className: "card summary-card", children: [_jsxs("div", { className: "label", children: ["Total spent on ", cat.name] }), _jsx("div", { className: "amount", children: formatCents(data?.total ?? 0) }), _jsx("div", { className: "bar-track", "aria-hidden": "true", children: _jsx("div", { className: "bar-fill", style: { width: `${Math.min(100, data?.percent ?? 0)}%`, background: cat.colour } }) }), _jsxs("div", { className: "pct", children: [formatPercent(data?.percent ?? 0), " of monthly expenses"] })] }), _jsx("div", { className: "section-head", style: { marginTop: 14 }, children: _jsx("h2", { children: "Transactions" }) }), data && data.rows.length === 0 && _jsxs("div", { className: "empty", children: ["No ", cat.name, " expenses in ", formatYearMonth(ym)] }), data && (_jsx(DayGroupedList, { rows: data.rows, lookups: lookups, today: today, onOpen: (t) => navigate(`/edit/${t.id}`, { state: { from: currentAddress() } }) }))] }));
}
