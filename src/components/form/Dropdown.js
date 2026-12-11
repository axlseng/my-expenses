import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * Dark custom dropdown (replaces the native picker, which flashes white on iPhone).
 * Opens a list under the field; tap outside or press Escape to close.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown } from '../icons';
import { usePopoverPlacement } from './usePopoverPlacement';
export function Dropdown(props) {
    const id = useId();
    const [open, setOpen] = useState(false);
    const wrapRef = useRef(null);
    const listRef = useRef(null);
    const btnRef = useRef(null);
    const placement = usePopoverPlacement(open, btnRef, props.options.length + (props.action ? 1 : 0));
    const current = props.options.find((o) => o.value === props.value);
    useEffect(() => {
        if (!open)
            return;
        const onDown = (e) => {
            if (wrapRef.current && !wrapRef.current.contains(e.target))
                setOpen(false);
        };
        const onKey = (e) => e.key === 'Escape' && setOpen(false);
        document.addEventListener('pointerdown', onDown);
        document.addEventListener('keydown', onKey);
        listRef.current?.querySelector('[aria-selected="true"]')?.focus({ preventScroll: true });
        return () => {
            document.removeEventListener('pointerdown', onDown);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);
    return (_jsxs("div", { className: props.label ? 'field' : undefined, ref: wrapRef, children: [props.label && (_jsx("span", { className: "field-label", id: `${id}-label`, children: props.label })), _jsxs("div", { className: "dropdown", children: [_jsxs("button", { ref: btnRef, type: "button", className: "select-wrap dropdown-btn", "aria-haspopup": "listbox", "aria-expanded": open, "aria-labelledby": props.label ? `${id}-label ${id}-value` : undefined, "aria-label": props.label ? undefined : props.ariaLabel, onClick: () => setOpen((o) => !o), children: [props.icon && _jsx("span", { className: "select-icon", children: props.icon }), _jsxs("span", { id: `${id}-value`, className: `dropdown-value${props.icon ? ' with-icon' : ''}${current ? '' : ' placeholder'}`, children: [current ? current.label : props.placeholder ?? 'Choose', current?.hint && _jsxs("span", { className: "dropdown-hint", children: [" ", current.hint] })] }), _jsx(ChevronDown, { className: "select-chev", style: { transform: open ? 'rotate(180deg)' : undefined } })] }), open && (_jsxs("div", { className: "dropdown-list", style: placement, role: "listbox", ref: listRef, "aria-label": props.label ?? props.ariaLabel, children: [props.options.map((o) => (_jsxs("button", { type: "button", role: "option", "aria-selected": o.value === props.value, className: "more-item", onClick: () => {
                                    props.onChange(o.value);
                                    setOpen(false);
                                }, children: [_jsx("span", { className: "dropdown-check", "aria-hidden": "true", children: o.value === props.value ? '✓' : '' }), _jsxs("span", { children: [o.label, o.hint && _jsxs("span", { className: "dropdown-hint", children: [" ", o.hint] })] })] }, o.value))), props.action && (_jsxs("button", { type: "button", className: "more-item more-add", onClick: () => {
                                    setOpen(false);
                                    props.action.onSelect();
                                }, children: [_jsx("span", { className: "dropdown-check", "aria-hidden": "true", children: "\uFF0B" }), _jsx("span", { children: props.action.label })] }))] }))] }), props.note && _jsx("div", { className: "field-note", children: props.note })] }));
}
