import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/** Bottom sheet modal. Scrolls when content is long; closes on backdrop tap or Escape. */
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
export function Sheet(props) {
    const ref = useRef(null);
    const { onClose, locked } = props;
    useEffect(() => {
        const prev = document.activeElement;
        ref.current?.focus();
        const onKey = (e) => {
            if (e.key === 'Escape' && !locked)
                onClose();
        };
        document.addEventListener('keydown', onKey);
        document.body.classList.add('modal-open');
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.classList.remove('modal-open');
            prev?.focus?.();
        };
    }, [onClose, locked]);
    return createPortal(_jsx("div", { className: "sheet-backdrop", onMouseDown: (e) => e.target === e.currentTarget && !locked && onClose(), children: _jsxs("div", { className: "sheet", role: "dialog", "aria-modal": "true", "aria-label": props.title, tabIndex: -1, ref: ref, children: [_jsx("div", { className: "sheet-grip", "aria-hidden": "true" }), _jsxs("div", { className: "sheet-head", children: [_jsx("h2", { children: props.title }), _jsx("button", { type: "button", className: "sheet-close", onClick: onClose, disabled: locked, "aria-label": "Close", children: "\u2715" })] }), _jsx("div", { className: "sheet-body", children: props.children })] }) }), document.body);
}
