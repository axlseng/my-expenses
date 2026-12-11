import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/** Promise-based confirmation dialog: `if (await confirmDialog({...})) { ... }` */
import { createStore, useStore } from './store';
import { Sheet } from './Sheet';
const store = createStore(null);
export function confirmDialog(opts) {
    return new Promise((resolve) => {
        store.get()?.resolve(false);
        store.set({ confirmLabel: 'OK', cancelLabel: 'Cancel', ...opts, resolve });
    });
}
export function DialogHost() {
    const d = useStore(store);
    if (!d)
        return null;
    const close = (ok) => {
        store.set(null);
        d.resolve(ok);
    };
    return (_jsxs(Sheet, { title: d.title, onClose: () => close(false), children: [_jsx("div", { className: "dialog-msg", children: d.message }), _jsxs("div", { className: "stack", children: [_jsx("button", { type: "button", className: `btn ${d.danger ? 'btn-danger' : 'btn-primary'}`, onClick: () => close(true), children: d.confirmLabel }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: () => close(false), children: d.cancelLabel })] })] }));
}
