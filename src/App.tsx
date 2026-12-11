import { useCallback, useEffect, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { RecurringReconciler } from './components/RecurringReconciler';
import { BackupReminder } from './components/BackupReminder';
import { ErrorBoundary } from './components/ErrorBoundary';
import { UpdatePrompt } from './components/UpdatePrompt';
import type { ExpensesDB } from './db/database';
import { openDatabase, requestPersistentStorage, type DbError, type PersistState } from './db/open';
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

type Boot =
  | { state: 'loading' }
  | { state: 'ready'; db: ExpensesDB; persist: PersistState }
  | { state: 'error'; error: DbError };

function Routes() {
  const { path } = useLocation();
  if (path === '/') return <Home />;
  if (path === '/expenses') return <Expenses />;
  if (path === '/log') return <LogExpense />;
  if (path.startsWith('/edit/')) {
    const id = decodeURIComponent(path.slice('/edit/'.length));
    return <EditExpense key={id} id={id} />;
  }
  if (path === '/transactions') return <Transactions />;
  if (path === '/expenses/category') return <CategoryTransactions />;
  if (path === '/settings') return <Settings />;
  if (path === '/settings/categories') return <ManageCategories />;
  if (path === '/settings/categories/archived') return <ArchivedCategories />;
  if (path === '/settings/payment-methods') return <ManagePaymentMethods />;
  if (path === '/settings/payment-methods/archived') return <ArchivedPaymentMethods />;
  if (path === '/settings/recurring') return <ManageRecurring />;
  if (path === '/settings/recurring/new') return <AddRecurring />;
  if (path === '/settings/recurring/edit') return <EditRecurring />;
  if (path === '/settings/recurring/paused') return <PausedRecurring />;
  if (path === '/settings/favourites') return <ManageFavourites />;
  if (path === '/settings/favourites/new') return <AddFavourite />;
  if (path === '/settings/favourites/edit') return <EditFavourite />;
  if (path === '/settings/data') return <DataBackup />;
  return <Home />;
}

export function App() {
  const [boot, setBoot] = useState<Boot>({ state: 'loading' });
  const [staleDb, setStaleDb] = useState(false);

  const start = useCallback(async () => {
    setBoot({ state: 'loading' });
    try {
      const db = await openDatabase(() => setStaleDb(true));
      const persist = await requestPersistentStorage();
      setBoot({ state: 'ready', db, persist });
    } catch (e) {
      setBoot({ state: 'error', error: e as DbError });
    }
  }, []);

  useEffect(() => {
    void start();
  }, [start]);

  if (boot.state === 'loading') {
    return (
      <div className="status-screen" aria-busy="true">
        <p>Loading your data…</p>
      </div>
    );
  }
  if (boot.state === 'error') {
    return (
      <div className="status-screen" role="alert">
        <h1 style={{ margin: 0, fontSize: 'var(--fs-lg)' }}>Can’t open your data</h1>
        <p>{boot.error.message}</p>
        <button type="button" className="btn btn-primary" onClick={() => void start()}>
          Try again
        </button>
        {boot.error.detail && (
          <details>
            <summary>Technical details</summary>
            {boot.error.detail}
          </details>
        )}
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <AppProvider db={boot.db} persist={boot.persist}>
        <div className="app">
          <Routes />
        </div>
        <RecurringReconciler />
        <BackupReminder />
        <BottomNav />
        <UpdatePrompt />
        <ToastHost />
        <DialogHost />
        {staleDb && (
          <div className="banner" role="alert">
            <span className="msg">A newer version of the app was opened elsewhere. Reload to continue.</span>
            <button type="button" onClick={() => window.location.reload()}>
              Reload
            </button>
          </div>
        )}
      </AppProvider>
    </ErrorBoundary>
  );
}
