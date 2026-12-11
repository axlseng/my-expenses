import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { goBack } from '../router';
import { BackIcon } from './icons';
export function SubpageHeader(props) {
    return (_jsxs("header", { className: "subpage-header", children: [_jsx("button", { type: "button", className: "icon-btn", "aria-label": "Back", onClick: () => goBack(props.fallback), children: _jsx(BackIcon, {}) }), _jsx("h1", { children: props.title }), props.right && _jsx("div", { style: { marginLeft: 'auto' }, children: props.right })] }));
}
