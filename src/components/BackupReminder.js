import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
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
    if (path !== '/' || !status || !reminderDue(status))
        return null;
    const msg = status.lastExportedAt
        ? `Your last backup was ${daysSince(status.lastExportedAt)} days ago.`
        : 'You haven’t backed up yet.';
    return (_jsxs("div", { className: "banner backup-banner", role: "status", children: [_jsxs("span", { className: "msg", children: [_jsx("strong", { children: "Back up your expenses?" }), " ", msg] }), _jsx("button", { type: "button", onClick: () => void dismissReminder(db), children: "Later" }), _jsx("button", { type: "button", className: "banner-primary", onClick: () => navigate('/settings/data'), children: "Back Up" })] }));
}
