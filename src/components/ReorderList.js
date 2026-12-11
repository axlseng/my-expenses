import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * Touch-friendly drag-to-reorder list.
 * - Drag the ⠿ handle with a finger or mouse (pointer events, works on iPhone).
 * - Keyboard: focus the handle and use ↑ / ↓.
 * - Screen readers: hidden "Move up / Move down" buttons on every row.
 * The new order is reported once, when the drag ends.
 */
import { Fragment, useLayoutEffect, useRef, useState } from 'react';
export function ReorderList(props) {
    const { items, getId } = props;
    const [order, setOrder] = useState(() => items.map(getId));
    const [drag, setDrag] = useState(null);
    const rowRefs = useRef(new Map());
    const scrollTimer = useRef(null);
    const lastPointerY = useRef(0);
    // Follow database updates when not dragging.
    const incoming = items.map(getId).join('|');
    useLayoutEffect(() => {
        if (!drag)
            setOrder(items.map(getId));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [incoming]);
    const byId = new Map(items.map((i) => [getId(i), i]));
    const visible = order.filter((id) => byId.has(id));
    const commit = (ids) => {
        setOrder(ids);
        props.onReorder(ids);
    };
    const move = (index, delta) => {
        const j = index + delta;
        if (j < 0 || j >= visible.length)
            return;
        const ids = [...visible];
        const [x] = ids.splice(index, 1);
        ids.splice(j, 0, x);
        commit(ids);
    };
    const computeTarget = (d, dy) => {
        const pos = d.tops[d.from] + dy;
        let best = d.from;
        let bestDist = Infinity;
        d.tops.forEach((t, j) => {
            const dist = Math.abs(t - pos);
            if (dist < bestDist) {
                bestDist = dist;
                best = j;
            }
        });
        return best;
    };
    const stopAutoScroll = () => {
        if (scrollTimer.current !== null)
            cancelAnimationFrame(scrollTimer.current);
        scrollTimer.current = null;
    };
    const onPointerDown = (e, id, index) => {
        if (e.button !== 0)
            return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        const tops = visible.map((vid) => {
            const el = rowRefs.current.get(vid);
            return el ? el.getBoundingClientRect().top + window.scrollY : 0;
        });
        lastPointerY.current = e.clientY;
        setDrag({ id, from: index, startY: e.clientY + window.scrollY, dy: 0, tops, target: index });
    };
    const updateFromPointer = (clientY) => {
        setDrag((d) => {
            if (!d)
                return d;
            const dy = clientY + window.scrollY - d.startY;
            return { ...d, dy, target: computeTarget(d, dy) };
        });
    };
    const onPointerMove = (e) => {
        if (!drag)
            return;
        lastPointerY.current = e.clientY;
        updateFromPointer(e.clientY);
        // Auto-scroll near the top/bottom edges.
        // Only when the finger is moving towards that edge, so starting a drag near the bottom doesn't jump.
        const edge = 70;
        const h = window.innerHeight;
        const movedUp = e.clientY + window.scrollY < drag.startY - 10;
        const movedDown = e.clientY + window.scrollY > drag.startY + 10;
        const speed = movedUp && e.clientY < edge ? -8 : movedDown && e.clientY > h - edge - 70 ? 8 : 0;
        stopAutoScroll();
        if (speed !== 0) {
            const tick = () => {
                window.scrollBy(0, speed);
                updateFromPointer(lastPointerY.current);
                scrollTimer.current = requestAnimationFrame(tick);
            };
            scrollTimer.current = requestAnimationFrame(tick);
        }
    };
    const onPointerUp = () => {
        stopAutoScroll();
        if (!drag)
            return;
        const ids = [...visible];
        if (drag.target !== drag.from) {
            const [x] = ids.splice(drag.from, 1);
            ids.splice(drag.target, 0, x);
            commit(ids);
        }
        setDrag(null);
    };
    const shiftFor = (i) => {
        if (!drag)
            return 0;
        if (i === drag.from)
            return drag.dy;
        const { from, target, tops } = drag;
        if (from < target && i > from && i <= target)
            return tops[i - 1] - tops[i];
        if (target < from && i >= target && i < from)
            return tops[i + 1] - tops[i];
        return 0;
    };
    return (_jsx("ul", { className: "reorder-list", children: visible.map((id, i) => {
            const item = byId.get(id);
            const label = props.getLabel(item);
            const isDragging = drag?.id === id;
            return (_jsxs(Fragment, { children: [_jsxs("li", { ref: (el) => {
                            if (el)
                                rowRefs.current.set(id, el);
                            else
                                rowRefs.current.delete(id);
                        }, className: `reorder-row${isDragging ? ' dragging' : ''}`, style: {
                            transform: `translateY(${shiftFor(i)}px)`,
                            transition: isDragging || !drag ? 'none' : 'transform 0.15s ease',
                        }, children: [_jsx("button", { type: "button", className: "drag-handle", "aria-label": `Reorder ${label}. Use arrow keys to move.`, onPointerDown: (e) => onPointerDown(e, id, i), onPointerMove: onPointerMove, onPointerUp: onPointerUp, onPointerCancel: onPointerUp, onKeyDown: (e) => {
                                    if (e.key === 'ArrowUp') {
                                        e.preventDefault();
                                        move(i, -1);
                                    }
                                    else if (e.key === 'ArrowDown') {
                                        e.preventDefault();
                                        move(i, 1);
                                    }
                                }, children: _jsxs("svg", { width: "18", height: "18", viewBox: "0 0 24 24", "aria-hidden": "true", fill: "currentColor", children: [_jsx("circle", { cx: "9", cy: "6", r: "1.6" }), _jsx("circle", { cx: "15", cy: "6", r: "1.6" }), _jsx("circle", { cx: "9", cy: "12", r: "1.6" }), _jsx("circle", { cx: "15", cy: "12", r: "1.6" }), _jsx("circle", { cx: "9", cy: "18", r: "1.6" }), _jsx("circle", { cx: "15", cy: "18", r: "1.6" })] }) }), _jsx("div", { className: "reorder-content", children: props.renderRow(item, i) }), _jsxs("button", { type: "button", className: "sr-only", onClick: () => move(i, -1), disabled: i === 0, children: ["Move ", label, " up"] }), _jsxs("button", { type: "button", className: "sr-only", onClick: () => move(i, 1), disabled: i === visible.length - 1, children: ["Move ", label, " down"] })] }), props.separatorAfter?.(i, visible.length)] }, id));
        }) }));
}
