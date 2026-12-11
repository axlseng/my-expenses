import { jsx as _jsx } from "react/jsx-runtime";
/**
 * Tiny hash router. URLs look like ".../#/expenses?month=2026-12".
 * Hash URLs always load index.html, so reloading any screen works on static hosting.
 */
import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
/** Scroll position of each screen in the history stack, so going back returns to the same spot. */
const scrollByDepth = new Map();
if ('scrollRestoration' in window.history)
    window.history.scrollRestoration = 'manual';
function currentDepth() {
    return (window.history.state ?? {}).depth ?? 0;
}
/** Runs a screen change inside a short View Transition when the browser supports it. */
function withTransition(kind, inner) {
    const change = () => {
        const before = shownDepth;
        scrollByDepth.set(before, window.scrollY);
        inner();
        const after = currentDepth();
        // A new screen starts at the top; going back restores where you were.
        if (after > before)
            window.scrollTo(0, 0);
        else if (after < before)
            window.scrollTo(0, scrollByDepth.get(after) ?? 0);
    };
    const doc = document;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (kind === 'none' || reduce || typeof doc.startViewTransition !== 'function' || document.visibilityState !== 'visible') {
        flushSync(change);
        return;
    }
    document.documentElement.dataset.nav = kind;
    try {
        const t = doc.startViewTransition(() => flushSync(change));
        t.finished?.finally(() => {
            if (document.documentElement.dataset.nav === kind)
                delete document.documentElement.dataset.nav;
        });
    }
    catch {
        flushSync(change);
    }
}
function parse() {
    const raw = window.location.hash.replace(/^#/, '') || '/';
    const q = raw.indexOf('?');
    return q === -1 ? { path: raw, search: '' } : { path: raw.slice(0, q), search: raw.slice(q + 1) };
}
let cached = null;
let cachedKey = '';
function snapshot() {
    const { path, search } = parse();
    const hs = (window.history.state ?? {});
    const key = `${path}?${search}#${hs.depth ?? 0}`;
    if (!cached || key !== cachedKey || cached.state !== hs.appState) {
        cachedKey = key;
        cached = { path, query: new URLSearchParams(search), state: hs.appState, depth: hs.depth ?? 0 };
    }
    return cached;
}
const listeners = new Set();
function emit() {
    for (const l of listeners)
        l();
}
let shownDepth = (window.history.state ?? {}).depth ?? 0;
function onPopState(e) {
    const depth = currentDepth();
    const kind = 
    // Safari's own edge-swipe already animated the change; don't animate twice.
    e.hasUAVisualTransition ? 'none' : depth < shownDepth ? 'back' : 'forward';
    withTransition(kind, () => {
        emit();
        shownDepth = depth;
    });
}
function subscribe(l) {
    listeners.add(l);
    if (listeners.size === 1) {
        window.addEventListener('popstate', onPopState);
        window.addEventListener('hashchange', emit);
    }
    return () => {
        listeners.delete(l);
        if (listeners.size === 0) {
            window.removeEventListener('popstate', onPopState);
            window.removeEventListener('hashchange', emit);
        }
    };
}
export function useLocation() {
    return useSyncExternalStore(subscribe, snapshot, snapshot);
}
const guards = new Set();
export function addNavigationGuard(g) {
    guards.add(g);
    return () => guards.delete(g);
}
function allowed() {
    for (const g of guards)
        if (!g())
            return false;
    return true;
}
export function navigate(to, opts = {}) {
    if (!opts.force && !allowed())
        return false;
    const current = (window.history.state ?? {});
    const depth = (current.depth ?? 0) + (opts.replace ? 0 : 1);
    const entry = { appState: opts.state, depth };
    const url = `#${to.startsWith('/') ? to : `/${to}`}`;
    const kind = opts.transition ?? (opts.replace ? 'none' : 'forward');
    withTransition(kind, () => {
        if (opts.replace)
            window.history.replaceState(entry, '', url);
        else
            window.history.pushState(entry, '', url);
        shownDepth = depth;
        emit();
    });
    return true;
}
/** Goes back if there is in-app history, otherwise to the fallback path. */
export function goBack(fallback = '/') {
    if (!allowed())
        return;
    const hs = (window.history.state ?? {});
    if ((hs.depth ?? 0) > 0)
        window.history.back();
    else
        navigate(fallback, { replace: true, force: true, transition: 'back' });
}
export function Link(props) {
    const { to, replace, state, transition, ...rest } = props;
    return (_jsx("a", { href: `#${to}`, ...rest, onClick: (e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0)
                return;
            e.preventDefault();
            navigate(to, { replace, state, transition });
        } }));
}
