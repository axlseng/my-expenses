import { useLiveQuery } from 'dexie-react-hooks';
import { SubpageHeader } from '../components/SubpageHeader';
import { recordCounts } from '../db/queries';
import { useApp } from '../state/AppContext';

const PERSIST_TEXT = {
  granted: 'Protected: your browser agreed to keep this app’s data.',
  denied: 'Not protected: your browser may clear this data if the phone runs low on space. Keep regular backups.',
  unsupported: 'Your browser does not report storage protection. Keep regular backups.',
  unknown: 'Storage protection status could not be checked. Keep regular backups.',
} as const;

/** Data & Backup. Real counts now; backup, restore and CSV export arrive in Phase 6. */
export function DataBackup() {
  const { db, persist } = useApp();
  const counts = useLiveQuery(() => recordCounts(db), [db]);
  const rows: Array<[string, number | undefined]> = [
    ['Transactions', counts?.transactions],
    ['Categories', counts?.categories],
    ['Payment methods', counts?.paymentMethods],
    ['Recurring expenses', counts?.schedules],
    ['Favourites', counts?.favourites],
  ];
  return (
    <main className="page">
      <SubpageHeader title="Data & Backup" fallback="/settings" />
      <section className="card">
        <h2 style={{ fontSize: 'var(--fs-md)', margin: '0 0 4px' }}>Local Storage</h2>
        <p className="placeholder-note" style={{ marginTop: 0 }}>
          All your app data is stored on this device.
        </p>
        {rows.map(([label, n]) => (
          <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
            <span style={{ color: 'var(--text-2)' }}>{label}</span>
            <span>{n ?? '…'}</span>
          </div>
        ))}
        <p className="placeholder-note" style={{ marginBottom: 0 }}>
          {PERSIST_TEXT[persist]}
        </p>
      </section>
      <p className="placeholder-note" style={{ marginTop: 16 }}>
        Create Backup, Restore Backup and Export to CSV are built in Phase 6.
      </p>
    </main>
  );
}
