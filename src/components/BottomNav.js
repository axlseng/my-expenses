import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Link, useLocation } from '../router';
import { GearIcon, HomeIcon, PieIcon, PlusCircleIcon } from './icons';
const ITEMS = [
    { to: '/', label: 'Home', Icon: HomeIcon, match: (p) => p === '/' },
    { to: '/expenses', label: 'Expenses', Icon: PieIcon, match: (p) => p.startsWith('/expenses') || p.startsWith('/transactions') },
    { to: '/log', label: 'Log', Icon: PlusCircleIcon, match: (p) => p.startsWith('/log') },
    { to: '/settings', label: 'Settings', Icon: GearIcon, match: (p) => p.startsWith('/settings') },
];
export function BottomNav() {
    const { path } = useLocation();
    return (_jsx("nav", { className: "bottom-nav", "aria-label": "Main", children: _jsx("ul", { children: ITEMS.map(({ to, label, Icon, match }) => {
                const active = match(path);
                return (_jsx("li", { children: _jsxs(Link, { to: to, transition: "fade", "aria-current": active ? 'page' : undefined, children: [_jsx(Icon, {}), _jsx("span", { children: label })] }) }, to));
            }) }) }));
}
