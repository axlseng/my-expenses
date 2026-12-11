import { jsx as _jsx } from "react/jsx-runtime";
/**
 * App-wide context: the open database, today's Singapore date (refreshed on
 * midnight rollover and when the app comes back to the foreground), and storage status.
 */
import { createContext, useContext, useEffect, useState } from 'react';
import { now } from '../lib/clock';
import { today as computeToday } from '../lib/dates';
const Ctx = createContext(null);
export function useApp() {
    const v = useContext(Ctx);
    if (!v)
        throw new Error('useApp outside provider');
    return v;
}
export function useDb() {
    return useApp().db;
}
export function useToday() {
    return useApp().today;
}
/** Calls fn when the app resumes (becomes visible / regains focus). */
export function useOnResume(fn) {
    useEffect(() => {
        const onVis = () => {
            if (document.visibilityState === 'visible')
                fn();
        };
        document.addEventListener('visibilitychange', onVis);
        window.addEventListener('focus', fn);
        window.addEventListener('pageshow', fn);
        return () => {
            document.removeEventListener('visibilitychange', onVis);
            window.removeEventListener('focus', fn);
            window.removeEventListener('pageshow', fn);
        };
    }, [fn]);
}
export function AppProvider(props) {
    const [today, setToday] = useState(computeToday);
    useEffect(() => {
        let timer;
        const refresh = () => {
            setToday((prev) => {
                const t = computeToday();
                return t === prev ? prev : t;
            });
            window.clearTimeout(timer);
            // Re-check a little after the next minute boundary; cheap and survives clock changes.
            timer = window.setTimeout(refresh, 60_000 - (now() % 60_000) + 500);
        };
        refresh();
        const onVis = () => document.visibilityState === 'visible' && refresh();
        document.addEventListener('visibilitychange', onVis);
        window.addEventListener('focus', refresh);
        window.addEventListener('pageshow', refresh);
        return () => {
            window.clearTimeout(timer);
            document.removeEventListener('visibilitychange', onVis);
            window.removeEventListener('focus', refresh);
            window.removeEventListener('pageshow', refresh);
        };
    }, []);
    return _jsx(Ctx.Provider, { value: { db: props.db, today, persist: props.persist }, children: props.children });
}
