/** Settings → Data & Backup: counts, backup status, Create/Restore Backup, CSV export, reminder toggle. */
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { clearRecurringCache } from '../components/RecurringEditor';
import { SubpageHeader } from '../components/SubpageHeader';
import { ChevronRight } from '../components/icons';
import { recordCounts } from '../db/queries';
import { formatDDMMYYYY, formatTime12, dateOfTimestamp } from '../lib/dates';
import { shareOrDownload, type ShareOutcome } from '../lib/shareFile';
import { navigate } from '../router';
import { backupFileName, BackupError, createBackup, parseBackup, readSnapshot, restoreBackup, type BackupFile } from '../services/backup';
import { daysSince, getBackupStatus, recordBackupExported, setReminderEnabled } from '../services/backupStatus';
import { exportCsv } from '../services/csv';
import { describeError } from '../services/errors';
import { reconcileRecurring } from '../services/recurring';
import { useApp } from '../state/AppContext';
import { freshDraft, setDraft } from '../state/logDraft';
import { confirmDialog } from '../ui/Dialog';
import { Sheet } from '../ui/Sheet';
import { showToast } from '../ui/Toast';

const PERSIST_TEXT = {
  granted: 'Protected: your browser agreed to keep this app’s data.',
  denied: 'Not protected: the phone may clear this data if it runs low on space. Keep regular backups.',
  unsupported: 'Your browser doesn’t report storage protection. Keep regular backups.',
  unknown: 'Storage protection couldn’t be checked. Keep regular backups.',
} as const;

const APP_VERSION = __APP_VERSION__;

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
const stamp = (ts: number) => `${formatDDMMYYYY(dateOfTimestamp(ts))}, ${formatTime12(ts)}`;
const ago = (ts: number) => {
  const d = daysSince(ts);
  return d === 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
};

interface Prepared {
  kind: 'backup' | 'csv';
  name: string;
  content: string;
  type: string;
  summary: string;
}

export function DataBackup() {
  const { db, persist } = useApp();
  const counts = useLiveQuery(() => recordCounts(db), [db]);
  const status = useLiveQuery(() => getBackupStatus(db), [db]);
  const dataSize = useLiveQuery(async () => new Blob([JSON.stringify(await readSnapshot(db))]).size, [db]);
  const [busy, setBusy] = useState<null | 'backup' | 'csv' | 'read'>(null);
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [restore, setRestore] = useState<RestoreState | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const prepareBackup = async () => {
    setBusy('backup');
    try {
      const b = await createBackup(db, APP_VERSION);
      const c = b.file.counts;
      setPrepared({
        kind: 'backup',
        name: b.name,
        content: b.json,
        type: 'application/json',
        summary: `${c.transactions} expenses, ${c.categories} categories, ${c.paymentMethods} payment methods, ${c.schedules} recurring, ${c.favourites} favourites`,
      });
    } catch (e) {
      showToast({ message: `Couldn’t create the backup: ${describeError(e)}`, tone: 'error' });
    } finally {
      setBusy(null);
    }
  };

  const prepareCsv = async () => {
    setBusy('csv');
    try {
      const r = await exportCsv(db);
      setPrepared({
        kind: 'csv',
        name: backupFileName(Date.now(), 'Export', 'csv'),
        content: r.csv,
        type: 'text/csv',
        summary: `${r.count} expense${r.count === 1 ? '' : 's'}, all months`,
      });
    } catch (e) {
      showToast({ message: `Couldn’t create the CSV: ${describeError(e)}`, tone: 'error' });
    } finally {
      setBusy(null);
    }
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy('read');
    try {
      const text = await file.text();
      const backup = parseBackup(text);
      const current = await recordCounts(db);
      setRestore({ step: 'review', fileName: file.name, backup, current });
    } catch (e) {
      setRestore({ step: 'error', fileName: file.name, message: e instanceof BackupError ? e.message : describeError(e) });
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const rows: Array<[string, string]> = [
    ['Expenses', String(counts?.transactions ?? '…')],
    ['Categories', String(counts?.categories ?? '…')],
    ['Payment methods', String(counts?.paymentMethods ?? '…')],
    ['Recurring', String(counts?.schedules ?? '…')],
    ['Favourites', String(counts?.favourites ?? '…')],
    ['Data size (est.)', dataSize === undefined ? '…' : formatSize(dataSize)],
  ];

  return (
    <main className="page data-page">
      <SubpageHeader title="Data & Backup" fallback="/settings" />
      <section className="card data-card">
        <h2>Local Storage</h2>
        <p className="data-note">All your app data is stored on this phone only.</p>
        <div className="data-grid">
          {rows.map(([label, n]) => (
            <div key={label} className="data-cell">
              <span>{label}</span>
              <strong>{n}</strong>
            </div>
          ))}
        </div>
        <p className="data-note">{PERSIST_TEXT[persist]}</p>
      </section>

      <section className="card data-card">
        <h2>Backup Status</h2>
        <div className="data-row">
          <span>Last exported backup</span>
          <strong>{status === undefined ? '…' : status.lastExportedAt ? stamp(status.lastExportedAt) : 'Never'}</strong>
        </div>
        <p className={status?.lastExportedAt && daysSince(status.lastExportedAt) < 7 ? 'data-note' : 'data-note warn'}>
          {status?.lastExportedAt ? `Backup exported ${ago(status.lastExportedAt)}` : 'No backup yet. Create one so your data is safe if this phone is lost.'}
        </p>
      </section>

      <button type="button" className="btn btn-primary data-main-btn" onClick={() => void prepareBackup()} disabled={busy !== null}>
        {busy === 'backup' ? 'Preparing…' : 'Create Backup'}
      </button>

      <div className="group data-group">
        <button type="button" className="group-item compact" onClick={() => fileRef.current?.click()} disabled={busy !== null}>
          <span className="ico">⤓</span>
          <span>
            <div className="t">{busy === 'read' ? 'Checking file…' : 'Restore Backup'}</div>
            <div className="d">Replace this phone’s data with a backup file</div>
          </span>
          <ChevronRight className="chev" />
        </button>
        <button type="button" className="group-item compact" onClick={() => void prepareCsv()} disabled={busy !== null}>
          <span className="ico">▦</span>
          <span>
            <div className="t">{busy === 'csv' ? 'Preparing…' : 'Export to CSV'}</div>
            <div className="d">All expenses for Excel (not for restoring)</div>
          </span>
          <ChevronRight className="chev" />
        </button>
        <div className="group-item compact toggle-row">
          <span className="ico">⏰</span>
          <span>
            <div className="t" id="remind-label">
              Backup reminders
            </div>
            <div className="d">Remind me every 7 days</div>
          </span>
          <button
            type="button"
            role="switch"
            className="switch"
            aria-checked={status?.reminderEnabled ?? true}
            aria-labelledby="remind-label"
            onClick={() => void setReminderEnabled(db, !(status?.reminderEnabled ?? true))}
          />
        </div>
      </div>

      <p className="app-version">
        App version {APP_VERSION} · updated {stamp(__BUILD_TIME__)}
      </p>

      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        hidden
        data-testid="restore-input"
        onChange={(e) => void onFile(e.target.files?.[0])}
      />

      {prepared && (
        <ReadySheet
          p={prepared}
          onClose={() => setPrepared(null)}
          onDone={async (outcome) => {
            if (prepared.kind === 'backup') await recordBackupExported(db);
            setPrepared(null);
            showToast({
              message:
                prepared.kind === 'backup'
                  ? outcome === 'shared'
                    ? 'Backup exported. Check it’s in iCloud Drive → My Expenses Backups.'
                    : 'Backup downloaded. Move it to iCloud Drive → My Expenses Backups.'
                  : outcome === 'shared'
                    ? 'CSV exported'
                    : 'CSV downloaded',
              durationMs: 5000,
            });
          }}
        />
      )}
      {restore && <RestoreSheet state={restore} setState={setRestore} />}
    </main>
  );
}

function ReadySheet(props: { p: Prepared; onClose: () => void; onDone: (o: ShareOutcome) => void }) {
  const { p } = props;
  const [cancelled, setCancelled] = useState(false);
  const [sharing, setSharing] = useState(false);
  const size = new Blob([p.content]).size;
  return (
    <Sheet title={p.kind === 'backup' ? 'Backup ready' : 'CSV ready'} onClose={props.onClose} locked={sharing}>
      <div className="ready-file">
        <div className="ready-name">{p.name}</div>
        <div className="data-note">
          {formatSize(size)} · {p.summary}
        </div>
      </div>
      {p.kind === 'backup' ? (
        <ol className="ready-steps">
          <li>Tap Save Backup.</li>
          <li>
            Choose <strong>Save to Files</strong>, then <strong>iCloud Drive → My Expenses Backups</strong>. The first time, create that folder with the folder
            button.
          </li>
          <li>Tap Save.</li>
        </ol>
      ) : (
        <p className="data-note">A spreadsheet of every expense. To move your data to another phone, use Create Backup instead: CSV can’t be restored.</p>
      )}
      {cancelled && <p className="field-note">Not saved. Tap the button to try again.</p>}
      <button
        type="button"
        className="btn btn-primary"
        disabled={sharing}
        onClick={async () => {
          setSharing(true);
          setCancelled(false);
          try {
            const outcome = await shareOrDownload(p.content, p.name, p.type);
            if (outcome === 'cancelled') setCancelled(true);
            else props.onDone(outcome);
          } catch (e) {
            showToast({ message: describeError(e), tone: 'error' });
          } finally {
            setSharing(false);
          }
        }}
      >
        {p.kind === 'backup' ? 'Save Backup' : 'Save CSV'}
      </button>
    </Sheet>
  );
}

type RestoreState =
  | { step: 'error'; fileName: string; message: string }
  | { step: 'review'; fileName: string; backup: BackupFile; current: Awaited<ReturnType<typeof recordCounts>> }
  | { step: 'restoring'; fileName: string; backup: BackupFile; current: Awaited<ReturnType<typeof recordCounts>> };

function RestoreSheet(props: { state: RestoreState; setState: (s: RestoreState | null) => void }) {
  const { db } = useApp();
  const { state, setState } = props;
  const [safety, setSafety] = useState<{ name: string; json: string } | null>(null);
  const [safetySaved, setSafetySaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = () => setState(null);

  // Prepare a safety backup of the current data in advance, so the Save tap can share it at once.
  useEffect(() => {
    if (state.step !== 'review' || safety) return;
    let live = true;
    createBackup(db, APP_VERSION)
      .then((b) => live && setSafety({ name: b.name, json: b.json }))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [db, state.step, safety]);

  if (state.step === 'error') {
    return (
      <Sheet title="Can’t restore this file" onClose={close}>
        <p className="restore-file">{state.fileName}</p>
        <div className="form-error" role="alert">
          {state.message}
        </div>
        <p className="data-note">Nothing was changed. Your current data is exactly as it was.</p>
        <button type="button" className="btn btn-secondary" onClick={close}>
          OK
        </button>
      </Sheet>
    );
  }

  const b = state.backup;
  const c = b.counts;
  const cur = state.current;
  const compare: Array<[string, number, number]> = [
    ['Expenses', c.transactions, cur.transactions],
    ['Categories', c.categories, cur.categories],
    ['Payment methods', c.paymentMethods, cur.paymentMethods],
    ['Recurring', c.schedules, cur.schedules],
    ['Favourites', c.favourites, cur.favourites],
  ];
  const restoring = state.step === 'restoring';

  const doRestore = async () => {
    const ok = await confirmDialog({
      title: 'Replace all data on this phone?',
      message: `Your ${cur.transactions} current expenses and settings will be replaced by the backup from ${stamp(b.exportedAtMs)}. This can’t be undone.`,
      confirmLabel: 'Replace My Data',
      danger: true,
    });
    if (!ok) return;
    setError(null);
    setState({ ...state, step: 'restoring' });
    try {
      const after = await restoreBackup(db, b);
      setDraft(freshDraft());
      clearRecurringCache('log');
      let extra = '';
      try {
        const r = await reconcileRecurring(db);
        if (r.generated.length) extra = ` · ${r.generated.length} missed recurring expense${r.generated.length === 1 ? '' : 's'} logged`;
      } catch {
        /* the restore itself succeeded; the app retries recurring on next open */
      }
      setState(null);
      showToast({ message: `Backup restored: ${after.transactions} expenses${extra}`, durationMs: 5000 });
      navigate('/', { replace: true, force: true, transition: 'fade' });
    } catch (e) {
      setState({ ...state, step: 'review' });
      setError(`Restore failed: ${describeError(e)} Your previous data has been kept.`);
    }
  };

  return (
    <Sheet title="Restore this backup?" onClose={close} locked={restoring}>
      <p className="restore-file">
        {state.fileName}
        <br />
        Backup from <strong>{stamp(b.exportedAtMs)}</strong>
      </p>
      <table className="restore-table">
        <thead>
          <tr>
            <th />
            <th>In backup</th>
            <th>On phone now</th>
          </tr>
        </thead>
        <tbody>
          {compare.map(([l, a, n]) => (
            <tr key={l}>
              <td>{l}</td>
              <td>{a}</td>
              <td>{n}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="restore-warn">Restoring replaces everything on this phone with the backup. It doesn’t merge.</p>
      <button
        type="button"
        className="btn btn-secondary"
        disabled={!safety || restoring}
        onClick={async () => {
          if (!safety) return;
          const o = await shareOrDownload(safety.json, safety.name, 'application/json');
          if (o !== 'cancelled') {
            setSafetySaved(true);
            await recordBackupExported(db);
          }
        }}
      >
        {safetySaved ? '✓ Current data backed up' : safety ? 'Back Up Current Data First' : 'Preparing safety backup…'}
      </button>
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
      <button type="button" className="btn btn-danger" disabled={restoring} onClick={() => void doRestore()} style={{ marginTop: 10 }}>
        {restoring ? 'Restoring…' : 'Replace My Data'}
      </button>
    </Sheet>
  );
}
