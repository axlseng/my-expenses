/** Minimal observable store for app-wide UI (toasts, dialogs). */
import { useSyncExternalStore } from 'react';
export function createStore(initial) {
    let value = initial;
    const listeners = new Set();
    return {
        get: () => value,
        set(next) {
            value = next;
            for (const l of listeners)
                l();
        },
        subscribe(l) {
            listeners.add(l);
            return () => listeners.delete(l);
        },
    };
}
export function useStore(store) {
    return useSyncExternalStore(store.subscribe, store.get, store.get);
}
