import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/** Transient message at the bottom (e.g. "Expense saved · Undo"). */
import { useEffect } from 'react';
import { createStore, useStore } from './store';
const store = createStore(null);
let seq = 0;
export function showToast(t) {
    // Charlotte's choice: messages (incl. Undo) last 3 s; errors stay longer so they can be read.
    store.set({ durationMs: t.tone === 'error' ? 6000 : 3000, ...t, id: ++seq });
}
export function hideToast() {
    store.set(null);
}
export function ToastHost() {
    const t = useStore(store);
    useEffect(() => {
        if (!t)
            return;
        const timer = window.setTimeout(() => {
            if (store.get()?.id === t.id)
                store.set(null);
        }, t.durationMs);
        return () => window.clearTimeout(timer);
    }, [t]);
    if (!t)
        return null;
    return (_jsxs("div", { className: `banner toast${t.tone === 'error' ? ' toast-error' : ''}`, role: "status", "aria-live": "polite", children: [_jsx("span", { className: "msg", children: t.message }), t.actionLabel && t.onAction && (_jsx("button", { type: "button", onClick: () => {
                    const fn = t.onAction;
                    store.set(null);
                    fn();
                }, children: t.actionLabel }))] }));
}
