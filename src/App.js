import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { RecurringReconciler } from './components/RecurringReconciler';
import { BackupReminder } from './components/BackupReminder';
import { ErrorBoundary } from './components/ErrorBoundary';
import { UpdatePrompt } from './components/UpdatePrompt';
import { openDatabase, requestPersistentStorage } from './db/open';
import { useLocation } from './router';
import { DataBackup } from './screens/DataBackup';
import { Expenses } from './screens/Expenses';
import { Transactions } from './screens/Transactions';
import { CategoryTransactions } from './screens/CategoryTransactions';
import { Home } from './screens/Home';
import { AddRecurring, EditRecurring, ManageRecurring, PausedRecurring } from './screens/ManageRecurring';
import { AddFavourite, EditFavourite, ManageFavourites } from './screens/ManageFavourites';
import { Settings } from './screens/Settings';
import { LogExpense } from './screens/LogExpense';
import { EditExpense } from './screens/EditExpense';
import { ArchivedCategories, ManageCategories } from './screens/ManageCategories';
import { ArchivedPaymentMethods, ManagePaymentMethods } from './screens/ManagePaymentMethods';
import { ToastHost } from './ui/Toast';
import { DialogHost } from './ui/Dialog';
import { AppProvider } from './state/AppContext';
function Routes() {
    const { path } = useLocation();
    if (path === '/')
        return _jsx(Home, {});
    if (path === '/expenses')
        return _jsx(Expenses, {});
    if (path === '/log')
        return _jsx(LogExpense, {});
    if (path.startsWith('/edit/')) {
        const id = decodeURIComponent(path.slice('/edit/'.length));
        return _jsx(EditExpense, { id: id }, id);
    }
    if (path === '/transactions')
        return _jsx(Transactions, {});
    if (path === '/expenses/category')
        return _jsx(CategoryTransactions, {});
    if (path === '/settings')
        return _jsx(Settings, {});
    if (path === '/settings/categories')
        return _jsx(ManageCategories, {});
    if (path === '/settings/categories/archived')
        return _jsx(ArchivedCategories, {});
    if (path === '/settings/payment-methods')
        return _jsx(ManagePaymentMethods, {});
    if (path === '/settings/payment-methods/archived')
        return _jsx(ArchivedPaymentMethods, {});
    if (path === '/settings/recurring')
        return _jsx(ManageRecurring, {});
    if (path === '/settings/recurring/new')
        return _jsx(AddRecurring, {});
    if (path === '/settings/recurring/edit')
        return _jsx(EditRecurring, {});
    if (path === '/settings/recurring/paused')
        return _jsx(PausedRecurring, {});
    if (path === '/settings/favourites')
        return _jsx(ManageFavourites, {});
    if (path === '/settings/favourites/new')
        return _jsx(AddFavourite, {});
    if (path === '/settings/favourites/edit')
        return _jsx(EditFavourite, {});
    if (path === '/settings/data')
        return _jsx(DataBackup, {});
    return _jsx(Home, {});
}
export function App() {
    const [boot, setBoot] = useState({ state: 'loading' });
    const [staleDb, setStaleDb] = useState(false);
    const start = useCallback(async () => {
        setBoot({ state: 'loading' });
        try {
            const db = await openDatabase(() => setStaleDb(true));
            const persist = await requestPersistentStorage();
            setBoot({ state: 'ready', db, persist });
        }
        catch (e) {
            setBoot({ state: 'error', error: e });
        }
    }, []);
    useEffect(() => {
        void start();
    }, [start]);
    if (boot.state === 'loading') {
        return (_jsx("div", { className: "status-screen", "aria-busy": "true", children: _jsx("p", { children: "Loading your data\u2026" }) }));
    }
    if (boot.state === 'error') {
        return (_jsxs("div", { className: "status-screen", role: "alert", children: [_jsx("h1", { style: { margin: 0, fontSize: 'var(--fs-lg)' }, children: "Can\u2019t open your data" }), _jsx("p", { children: boot.error.message }), _jsx("button", { type: "button", className: "btn btn-primary", onClick: () => void start(), children: "Try again" }), boot.error.detail && (_jsxs("details", { children: [_jsx("summary", { children: "Technical details" }), boot.error.detail] }))] }));
    }
    return (_jsx(ErrorBoundary, { children: _jsxs(AppProvider, { db: boot.db, persist: boot.persist, children: [_jsx("div", { className: "app", children: _jsx(Routes, {}) }), _jsx(RecurringReconciler, {}), _jsx(BackupReminder, {}), _jsx(BottomNav, {}), _jsx(UpdatePrompt, {}), _jsx(ToastHost, {}), _jsx(DialogHost, {}), staleDb && (_jsxs("div", { className: "banner", role: "alert", children: [_jsx("span", { className: "msg", children: "A newer version of the app was opened elsewhere. Reload to continue." }), _jsx("button", { type: "button", onClick: () => window.location.reload(), children: "Reload" })] }))] }) }));
}
