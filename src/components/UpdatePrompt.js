import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
/**
 * Shows "New version available" when an app update has downloaded.
 * The update is applied only when the user taps Reload, so nothing half-typed is lost.
 */
export function UpdatePrompt() {
    const { needRefresh: [needRefresh, setNeedRefresh], offlineReady: [offlineReady, setOfflineReady], updateServiceWorker, } = useRegisterSW({
        onRegisteredSW(_url, reg) {
            // Check for updates when the app is reopened, and hourly while open.
            if (!reg)
                return;
            const check = () => {
                if (navigator.onLine)
                    reg.update().catch(() => undefined);
            };
            document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check());
            window.setInterval(check, 60 * 60 * 1000);
        },
    });
    useEffect(() => {
        if (!offlineReady)
            return;
        const t = window.setTimeout(() => setOfflineReady(false), 4000);
        return () => window.clearTimeout(t);
    }, [offlineReady, setOfflineReady]);
    if (needRefresh) {
        return (_jsxs("div", { className: "banner", role: "status", children: [_jsx("span", { className: "msg", children: "A new version of the app is ready. Save anything you are typing first." }), _jsx("button", { type: "button", onClick: () => setNeedRefresh(false), children: "Later" }), _jsx("button", { type: "button", onClick: () => updateServiceWorker(true), children: "Reload" })] }));
    }
    if (offlineReady) {
        return (_jsxs("div", { className: "banner", role: "status", children: [_jsx("span", { className: "msg", children: "The app is ready to work offline." }), _jsx("button", { type: "button", onClick: () => setOfflineReady(false), children: "OK" })] }));
    }
    return null;
}
