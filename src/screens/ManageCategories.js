import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { CategorySheet } from '../components/CategorySheet';
import { ReorderList } from '../components/ReorderList';
import { SubpageHeader } from '../components/SubpageHeader';
import { ChevronRight } from '../components/icons';
import { navigate } from '../router';
import { describeError } from '../services/errors';
import { reorderCategories, restoreCategory } from '../services/labels';
import { useDb } from '../state/AppContext';
import { useLabelLists } from '../state/labelLists';
import { showToast } from '../ui/Toast';
const QUICK = 5;
export function ManageCategories() {
    const db = useDb();
    const lists = useLabelLists();
    const [sheet, setSheet] = useState(null);
    if (!lists)
        return _jsx("main", { className: "page", children: _jsx(SubpageHeader, { title: "Manage Categories", fallback: "/settings" }) });
    const active = lists.categories.active;
    const quickCount = Math.min(QUICK, active.length);
    const moreCount = Math.max(0, active.length - QUICK);
    return (_jsxs("main", { className: "page", children: [_jsx(SubpageHeader, { title: "Manage Categories", fallback: "/settings" }), _jsx("button", { type: "button", className: "btn btn-primary", onClick: () => setSheet({ cat: null }), children: "\uFF0B Add New Category" }), _jsx("p", { className: "hint", children: "\u283F Drag and drop to reorder categories." }), _jsxs("div", { className: "list-section-head", children: [_jsx("span", { children: "Quick Access" }), _jsxs("span", { className: "count", children: [quickCount, " of 5"] })] }), _jsx("p", { className: "list-section-desc", children: "Shown directly on the Log Expense page." }), active.length === 0 && _jsx("div", { className: "empty", children: "No active categories. Add one to start logging." }), _jsx(ReorderList, { items: active, getId: (c) => c.id, getLabel: (c) => c.name, onReorder: (ids) => reorderCategories(db, ids).catch((e) => showToast({ message: describeError(e), tone: 'error' })), separatorAfter: (i, count) => i === QUICK - 1 && count > QUICK ? (_jsxs("li", { className: "list-separator", "aria-hidden": "false", children: [_jsxs("div", { className: "list-section-head", children: [_jsx("span", { children: "More Categories" }), _jsx("span", { className: "count", children: count - QUICK })] }), _jsx("p", { className: "list-section-desc", children: "Found under the More button." })] })) : null, renderRow: (c) => (_jsxs("button", { type: "button", className: "label-row", onClick: () => setSheet({ cat: c }), "aria-label": `Edit ${c.name}`, children: [_jsx("span", { className: "tx-emoji", "aria-hidden": "true", children: c.emoji }), _jsx("span", { className: "label-name", children: c.name }), _jsx("span", { className: "dot lg", style: { background: c.colour }, "aria-hidden": "true" }), _jsx("span", { className: "pencil", "aria-hidden": "true", children: "\u270E" })] })) }), active.length > 0 && moreCount === 0 && (_jsxs(_Fragment, { children: [_jsxs("div", { className: "list-section-head", style: { marginTop: 18 }, children: [_jsx("span", { children: "More Categories" }), _jsx("span", { className: "count", children: "0" })] }), _jsx("p", { className: "list-section-desc", children: "Categories after the first five appear under the More button." })] })), _jsxs("button", { type: "button", className: "group-item archived-link", onClick: () => navigate('/settings/categories/archived'), children: [_jsx("span", { className: "ico", children: "\uD83D\uDDC4\uFE0F" }), _jsxs("span", { children: [_jsx("div", { className: "t", children: "Archived Categories" }), _jsxs("div", { className: "d", children: [lists.categories.archived.length, " archived"] })] }), _jsx(ChevronRight, { className: "chev" })] }), sheet && (_jsx(CategorySheet, { category: sheet.cat, activeCategories: active, onClose: () => setSheet(null) }))] }));
}
export function ArchivedCategories() {
    const db = useDb();
    const lists = useLabelLists();
    const archived = lists?.categories.archived ?? [];
    return (_jsxs("main", { className: "page", children: [_jsx(SubpageHeader, { title: "Archived Categories", fallback: "/settings/categories" }), _jsx("p", { className: "hint", children: "Archived categories are hidden when logging but stay on past expenses, charts and filters." }), lists && archived.length === 0 && _jsx("div", { className: "empty", children: "No archived categories" }), _jsx("ul", { className: "plain-list", children: archived.map((c) => (_jsxs("li", { className: "label-row static", children: [_jsx("span", { className: "tx-emoji", "aria-hidden": "true", children: c.emoji }), _jsx("span", { className: "label-name", children: c.name }), _jsx("button", { type: "button", className: "small-btn", onClick: async () => {
                                try {
                                    await restoreCategory(db, c.id);
                                    showToast({ message: `“${c.name}” restored to the end of your list` });
                                }
                                catch (e) {
                                    showToast({ message: describeError(e), tone: 'error' });
                                }
                            }, children: "Restore" })] }, c.id))) })] }));
}
