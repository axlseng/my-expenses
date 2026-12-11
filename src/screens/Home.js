import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useLiveQuery } from 'dexie-react-hooks';
import { HomeScene } from '../components/scene/HomeScene';
import { TransactionRow } from '../components/TransactionRow';
import { ChevronRight, PlusCircleIcon } from '../components/icons';
import { yearMonthOf } from '../lib/dates';
import { formatCents } from '../lib/money';
import { navigate } from '../router';
import { useDb, useToday } from '../state/AppContext';
import { UNKNOWN_CATEGORY, useLookups } from '../state/lookups';
import { latestTransactions } from '../services/ordering';
export function Home() {
    const db = useDb();
    const today = useToday();
    const ym = yearMonthOf(today);
    const lookups = useLookups();
    const month = useLiveQuery(async () => {
        const rows = await db.transactions.where('transactionDate').between(`${ym}-01`, `${ym}-31`, true, true).toArray();
        const byCat = new Map();
        let total = 0;
        for (const t of rows) {
            total += t.amountCents;
            byCat.set(t.categoryId, (byCat.get(t.categoryId) ?? 0) + t.amountCents);
        }
        const top = [...byCat.entries()]
            .filter(([, cents]) => cents > 0)
            .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
            .slice(0, 3);
        return { total, top };
    }, [db, ym]);
    // Latest five by purchase date and time (latest first), not by when they were typed in.
    const recent = useLiveQuery(() => latestTransactions(db, 5), [db]);
    const openTx = (tx) => navigate(`/edit/${tx.id}`, { state: { from: '/' } });
    const largest = month?.top[0]?.[1] ?? 0;
    return (_jsxs("main", { className: "page home", children: [_jsx(HomeScene, {}), _jsxs("section", { className: "card total-card", "aria-label": "This month", children: [_jsx("div", { className: "label", children: "Total spent this month" }), _jsx("div", { className: "amount", children: month ? formatCents(month.total) : '…' }), _jsxs("button", { type: "button", className: "btn btn-primary", onClick: () => navigate('/log', { state: { returnTo: '/' } }), children: [_jsx(PlusCircleIcon, { size: 20 }), " Log Expense"] })] }), _jsxs("section", { className: "section", "aria-labelledby": "top-cats", children: [_jsxs("div", { className: "section-head", children: [_jsx("h2", { id: "top-cats", children: "Top Categories" }), _jsxs("button", { type: "button", className: "link-btn", onClick: () => navigate('/expenses'), children: ["View all ", _jsx(ChevronRight, {})] })] }), month && month.top.length === 0 && _jsx("div", { className: "empty", children: "No expenses recorded this month" }), month?.top.map(([catId, cents]) => {
                        const cat = lookups.categories.get(catId) ?? UNKNOWN_CATEGORY;
                        // Bars are relative to the largest category (largest = full width).
                        const pct = largest > 0 ? (cents / largest) * 100 : 0;
                        return (_jsxs("button", { type: "button", className: "cat-bar-row", onClick: () => navigate(`/expenses/category?cat=${encodeURIComponent(catId)}&month=${ym}`), children: [_jsxs("div", { className: "top", children: [_jsxs("span", { className: "name", children: [_jsx("span", { "aria-hidden": "true", children: cat.emoji }), " ", cat.name] }), _jsx("span", { className: "amt", children: formatCents(cents) })] }), _jsx("div", { className: "bar-track", "aria-hidden": "true", children: _jsx("div", { className: "bar-fill", style: { width: `${pct}%`, background: cat.colour } }) })] }, catId));
                    })] }), _jsx("hr", { className: "divider" }), _jsxs("section", { className: "section", "aria-labelledby": "recent", children: [_jsxs("div", { className: "section-head", children: [_jsx("h2", { id: "recent", children: "Recent Expenses" }), _jsxs("button", { type: "button", className: "link-btn", onClick: () => navigate(`/transactions?month=${ym}`), children: ["See all ", _jsx(ChevronRight, {})] })] }), recent && recent.length === 0 && _jsx("div", { className: "empty", children: "No expenses logged yet" }), recent?.map((tx) => (_jsx(TransactionRow, { tx: tx, lookups: lookups, today: today, onOpen: openTx }, tx.id)))] })] }));
}
