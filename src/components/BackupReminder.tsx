/**
 * Gentle weekly backup reminder. Shown only on Home (never while logging), only when reminders
 * are on and the last backup is 7+ days old. "Later" hides it for 7 days.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { navigate, useLocation } from '../router';
import { daysSince, dismissReminder, getBackupStatus, reminderDue } from '../services/backupStatus';
import { useDb, useOnResume, useToday } from '../state/AppContext';

export function BackupReminder() {
  const db = useDb();
  const { path } = useLocation();
  const today = useToday();
  const [tick, setTick] = useState(0);
  useOnResume(() => setTick((t) => t + 1));
  const status = useLiveQuery(() => getBackupStatus(db), [db, today, tick]);
  if (path !== '/' || !status || !reminderDue(status)) return null;
  const msg = status.lastExportedAt
    ? `Your last backup was ${daysSince(status.lastExportedAt)} days ago.`
    : 'You haven’t backed up yet.';
  return (
    <div className="banner backup-banner" role="status">
      <span className="msg">
        <strong>Back up your expenses?</strong> {msg}
      </span>
      <button type="button" onClick={() => void dismissReminder(db)}>
        Later
      </button>
      <button type="button" className="banner-primary" onClick={() => navigate('/settings/data')}>
        Back Up
      </button>
    </div>
  );
}
