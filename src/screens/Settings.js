import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { ChevronRight, CardIcon, DatabaseIcon, RepeatIcon, StarIcon, TagIcon } from '../components/icons';
import { navigate } from '../router';
const ITEMS = [
    { to: '/settings/categories', title: 'Manage Categories', desc: 'Add, edit and reorder categories', Icon: TagIcon },
    { to: '/settings/payment-methods', title: 'Manage Payment Methods', desc: 'Add, edit and reorder methods', Icon: CardIcon },
    { to: '/settings/recurring', title: 'Manage Recurring Expenses', desc: 'Manage automatically logged expenses', Icon: RepeatIcon },
    { to: '/settings/favourites', title: 'Manage Favourite Expenses', desc: 'Create, edit and reorder favourites', Icon: StarIcon },
];
export function Settings() {
    return (_jsxs("main", { className: "page", children: [_jsx("h1", { className: "page-title", style: { marginBottom: 18 }, children: "Settings" }), _jsx("div", { className: "group", children: ITEMS.map(({ to, title, desc, Icon }) => (_jsxs("button", { type: "button", className: "group-item", onClick: () => navigate(to), children: [_jsx("span", { className: "ico", children: _jsx(Icon, {}) }), _jsxs("span", { children: [_jsx("div", { className: "t", children: title }), _jsx("div", { className: "d", children: desc })] }), _jsx(ChevronRight, { className: "chev" })] }, to))) }), _jsx("div", { className: "group", children: _jsxs("button", { type: "button", className: "group-item", onClick: () => navigate('/settings/data'), children: [_jsx("span", { className: "ico", children: _jsx(DatabaseIcon, {}) }), _jsxs("span", { children: [_jsx("div", { className: "t", children: "Data & Backup" }), _jsx("div", { className: "d", children: "Export, back up and restore your data" })] }), _jsx(ChevronRight, { className: "chev" })] }) })] }));
}
