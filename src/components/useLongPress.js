/**
 * Press-and-hold for transaction rows: hold ~0.6 s to open, a quick tap only shows a hint.
 * Moving the finger (scrolling) cancels. Keyboard and screen readers still open on activate.
 */
import { useEffect, useRef, useState } from 'react';
import { haptic, isHapticElement } from '../lib/haptics';
export const HOLD_MS = 600;
const MOVE_TOLERANCE = 10;
/**
 * Swallows the click that follows the finger lifting (same spot, right after), so it can't
 * press whatever is under the finger on the newly opened screen.
 */
function swallowClickAt(x, y) {
    const stop = (e) => {
        if (isHapticElement(e.target))
            return;
        if (Math.hypot(e.clientX - x, e.clientY - y) > 20)
            return;
        e.preventDefault();
        e.stopPropagation();
        done();
    };
    const done = () => {
        document.removeEventListener('click', stop, true);
        window.clearTimeout(timer);
    };
    document.addEventListener('click', stop, true);
    const timer = window.setTimeout(done, 700);
}
export function useLongPress(onHold, onShortTap) {
    const [pressing, setPressing] = useState(false);
    const st = useRef(null);
    const holdRef = useRef(onHold);
    holdRef.current = onHold;
    const cancel = () => {
        if (st.current)
            window.clearTimeout(st.current.timer);
        st.current = null;
        setPressing(false);
    };
    useEffect(() => () => cancel(), []);
    const finishFired = (e) => {
        // The finger is lifting now: the one moment iPhone lets a web app tick the Taptic Engine.
        haptic();
        swallowClickAt(e.clientX, e.clientY);
        window.removeEventListener('pointerup', finishFired, true);
    };
    return {
        pressing,
        handlers: {
            onPointerDown: (e) => {
                if (e.button !== 0 || !e.isPrimary)
                    return;
                const s = { x: e.clientX, y: e.clientY, fired: false, id: e.pointerId, timer: 0 };
                s.timer = window.setTimeout(() => {
                    s.fired = true;
                    st.current = null;
                    setPressing(false);
                    // The row may unmount as the next screen opens, so listen on the window for the lift.
                    window.addEventListener('pointerup', finishFired, true);
                    window.setTimeout(() => window.removeEventListener('pointerup', finishFired, true), 5000);
                    holdRef.current();
                }, HOLD_MS);
                st.current = s;
                setPressing(true);
            },
            onPointerMove: (e) => {
                const s = st.current;
                if (s && e.pointerId === s.id && Math.hypot(e.clientX - s.x, e.clientY - s.y) > MOVE_TOLERANCE)
                    cancel();
            },
            onPointerUp: (e) => {
                const s = st.current;
                if (s && e.pointerId === s.id) {
                    cancel();
                    onShortTap();
                }
            },
            onPointerCancel: cancel,
            onPointerLeave: cancel,
            onContextMenu: (e) => e.preventDefault(),
            onClick: (e) => {
                // detail 0 = keyboard / screen-reader activation (no finger involved): open straight away.
                if (e.detail === 0)
                    holdRef.current();
            },
        },
    };
}
