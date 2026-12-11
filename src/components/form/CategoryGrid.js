import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * 2×3 category tiles: the first five active categories (Settings order), then "More".
 * More opens a list of the remaining active categories, ending with "+ Add New Category".
 */
import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from '../icons';
import { usePopoverPlacement } from './usePopoverPlacement';
export function CategoryGrid(props) {
    const quick = props.active.slice(0, 5);
    const rest = props.active.slice(5);
    const [open, setOpen] = useState(false);
    const wrapRef = useRef(null);
    const gridRef = useRef(null);
    const placement = usePopoverPlacement(open, gridRef, rest.length + 1);
    const selectedInMore = rest.find((c) => c.id === props.selectedId) ??
        (props.selectedArchived && props.selectedArchived.id === props.selectedId ? props.selectedArchived : null);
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
        return () => {
            document.removeEventListener('pointerdown', onDown);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);
    const slots = [...quick];
    while (slots.length < 5)
        slots.push(null);
    return (_jsxs("div", { className: "cat-grid-wrap", ref: wrapRef, children: [_jsxs("div", { className: "cat-grid", role: "radiogroup", "aria-label": "Category", ref: gridRef, children: [slots.map((c, i) => c ? (_jsxs("button", { type: "button", role: "radio", "aria-checked": props.selectedId === c.id, className: "cat-tile", onClick: () => {
                            setOpen(false);
                            props.onSelect(c.id);
                        }, children: [_jsx("span", { className: "cat-emoji", "aria-hidden": "true", children: c.emoji }), _jsx("span", { className: "cat-name", children: c.name }), props.selectedId === c.id && _jsx("span", { className: "tick", "aria-hidden": "true", children: "\u2713" })] }, c.id)) : (_jsx("div", { className: "cat-tile cat-tile-empty", "aria-hidden": "true" }, `empty-${i}`))), _jsx("button", { type: "button", className: "cat-tile", "aria-haspopup": "listbox", "aria-expanded": open, "aria-checked": !!selectedInMore, role: "radio", "aria-label": selectedInMore ? `More categories, selected: ${selectedInMore.name}` : 'More categories', onClick: () => setOpen((o) => !o), children: selectedInMore ? (_jsxs(_Fragment, { children: [_jsx("span", { className: "cat-emoji", "aria-hidden": "true", children: selectedInMore.emoji }), _jsxs("span", { className: "cat-name", children: [selectedInMore.name, _jsx(ChevronDown, { width: 14, height: 14, style: { verticalAlign: '-2px', marginLeft: 2 } })] }), _jsx("span", { className: "tick", "aria-hidden": "true", children: "\u2713" })] })) : (_jsxs(_Fragment, { children: [_jsx("span", { className: "cat-emoji more-dots", "aria-hidden": "true", children: "\u2022\u2022\u2022" }), _jsx("span", { className: "cat-name", children: "More" })] })) })] }), open && (_jsxs("div", { className: "more-pop", style: placement, role: "listbox", "aria-label": "More categories", children: [rest.map((c) => (_jsxs("button", { type: "button", role: "option", "aria-selected": props.selectedId === c.id, className: "more-item", onClick: () => {
                            props.onSelect(c.id);
                            setOpen(false);
                        }, children: [_jsx("span", { "aria-hidden": "true", children: c.emoji }), _jsx("span", { children: c.name }), props.selectedId === c.id && _jsx("span", { className: "tick-inline", children: "\u2713" })] }, c.id))), _jsxs("button", { type: "button", className: "more-item more-add", onClick: () => {
                            setOpen(false);
                            props.onAddNew();
                        }, children: [_jsx("span", { "aria-hidden": "true", children: "\uFF0B" }), _jsx("span", { children: "Add New Category" })] })] }))] }));
}
