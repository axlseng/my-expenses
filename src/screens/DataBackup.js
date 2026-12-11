import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/** Settings → Data & Backup: counts, backup status, Create/Restore Backup, CSV export, reminder toggle. */
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { clearRecurringCache } from '../components/RecurringEditor';
import { SubpageHeader } from '../components/SubpageHeader';
import { ChevronRight } from '../components/icons';
import { recordCounts } from '../db/queries';
import { formatDDMMYYYY, formatTime12, dateOfTimestamp } from '../lib/dates';
import { shareOrDownload } from '../lib/shareFile';
import { navigate } from '../router';
import { backupFileName, BackupError, createBackup, parseBackup, readSnapshot, restoreBackup } from '../services/backup';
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
};
const APP_VERSION = __APP_VERSION__;
export function formatSize(bytes) {
    if (bytes < 1024)
        return `${bytes} B`;
    if (bytes < 1024 * 1024)
        return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
const stamp = (ts) => `${formatDDMMYYYY(dateOfTimestamp(ts))}, ${formatTime12(ts)}`;
const ago = (ts) => {
    const d = daysSince(ts);
    return d === 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
};
export function DataBackup() {
    const { db, persist } = useApp();
    const counts = useLiveQuery(() => recordCounts(db), [db]);
    const status = useLiveQuery(() => getBackupStatus(db), [db]);
    const dataSize = useLiveQuery(async () => new Blob([JSON.stringify(await readSnapshot(db))]).size, [db]);
    const [busy, setBusy] = useState(null);
    const [prepared, setPrepared] = useState(null);
    const [restore, setRestore] = useState(null);
    const fileRef = useRef(null);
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
        }
        catch (e) {
            showToast({ message: `Couldn’t create the backup: ${describeError(e)}`, tone: 'error' });
        }
        finally {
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
        }
        catch (e) {
            showToast({ message: `Couldn’t create the CSV: ${describeError(e)}`, tone: 'error' });
        }
        finally {
            setBusy(null);
        }
    };
    const onFile = async (file) => {
        if (!file)
            return;
        setBusy('read');
        try {
            const text = await file.text();
            const backup = parseBackup(text);
            const current = await recordCounts(db);
            setRestore({ step: 'review', fileName: file.name, backup, current });
        }
        catch (e) {
            setRestore({ step: 'error', fileName: file.name, message: e instanceof BackupError ? e.message : describeError(e) });
        }
        finally {
            setBusy(null);
            if (fileRef.current)
                fileRef.current.value = '';
        }
    };
    const rows = [
        ['Expenses', String(counts?.transactions ?? '…')],
        ['Categories', String(counts?.categories ?? '…')],
        ['Payment methods', String(counts?.paymentMethods ?? '…')],
        ['Recurring', String(counts?.schedules ?? '…')],
        ['Favourites', String(counts?.favourites ?? '…')],
        ['Data size (est.)', dataSize === undefined ? '…' : formatSize(dataSize)],
    ];
    return (_jsxs("main", { className: "page data-page", children: [_jsx(SubpageHeader, { title: "Data & Backup", fallback: "/settings" }), _jsxs("section", { className: "card data-card", children: [_jsx("h2", { children: "Local Storage" }), _jsx("p", { className: "data-note", children: "All your app data is stored on this phone only." }), _jsx("div", { className: "data-grid", children: rows.map(([label, n]) => (_jsxs("div", { className: "data-cell", children: [_jsx("span", { children: label }), _jsx("strong", { children: n })] }, label))) }), _jsx("p", { className: "data-note", children: PERSIST_TEXT[persist] })] }), _jsxs("section", { className: "card data-card", children: [_jsx("h2", { children: "Backup Status" }), _jsxs("div", { className: "data-row", children: [_jsx("span", { children: "Last exported backup" }), _jsx("strong", { children: status === undefined ? '…' : status.lastExportedAt ? stamp(status.lastExportedAt) : 'Never' })] }), _jsx("p", { className: status?.lastExportedAt && daysSince(status.lastExportedAt) < 7 ? 'data-note' : 'data-note warn', children: status?.lastExportedAt ? `Backup exported ${ago(status.lastExportedAt)}` : 'No backup yet. Create one so your data is safe if this phone is lost.' })] }), _jsx("button", { type: "button", className: "btn btn-primary data-main-btn", onClick: () => void prepareBackup(), disabled: busy !== null, children: busy === 'backup' ? 'Preparing…' : 'Create Backup' }), _jsxs("div", { className: "group data-group", children: [_jsxs("button", { type: "button", className: "group-item compact", onClick: () => fileRef.current?.click(), disabled: busy !== null, children: [_jsx("span", { className: "ico", children: "\u2913" }), _jsxs("span", { children: [_jsx("div", { className: "t", children: busy === 'read' ? 'Checking file…' : 'Restore Backup' }), _jsx("div", { className: "d", children: "Replace this phone\u2019s data with a backup file" })] }), _jsx(ChevronRight, { className: "chev" })] }), _jsxs("button", { type: "button", className: "group-item compact", onClick: () => void prepareCsv(), disabled: busy !== null, children: [_jsx("span", { className: "ico", children: "\u25A6" }), _jsxs("span", { children: [_jsx("div", { className: "t", children: busy === 'csv' ? 'Preparing…' : 'Export to CSV' }), _jsx("div", { className: "d", children: "All expenses for Excel (not for restoring)" })] }), _jsx(ChevronRight, { className: "chev" })] }), _jsxs("div", { className: "group-item compact toggle-row", children: [_jsx("span", { className: "ico", children: "\u23F0" }), _jsxs("span", { children: [_jsx("div", { className: "t", id: "remind-label", children: "Backup reminders" }), _jsx("div", { className: "d", children: "Remind me every 7 days" })] }), _jsx("button", { type: "button", role: "switch", className: "switch", "aria-checked": status?.reminderEnabled ?? true, "aria-labelledby": "remind-label", onClick: () => void setReminderEnabled(db, !(status?.reminderEnabled ?? true)) })] })] }), _jsxs("p", { className: "app-version", children: ["App version ", APP_VERSION, " \u00B7 updated ", stamp(__BUILD_TIME__)] }), _jsx("input", { ref: fileRef, type: "file", accept: ".json,application/json", hidden: true, "data-testid": "restore-input", onChange: (e) => void onFile(e.target.files?.[0]) }), prepared && (_jsx(ReadySheet, { p: prepared, onClose: () => setPrepared(null), onDone: async (outcome) => {
                    if (prepared.kind === 'backup')
                        await recordBackupExported(db);
                    setPrepared(null);
                    showToast({
                        message: prepared.kind === 'backup'
                            ? outcome === 'shared'
                                ? 'Backup exported. Check it’s in iCloud Drive → My Expenses Backups.'
                                : 'Backup downloaded. Move it to iCloud Drive → My Expenses Backups.'
                            : outcome === 'shared'
                                ? 'CSV exported'
                                : 'CSV downloaded',
                        durationMs: 5000,
                    });
                } })), restore && _jsx(RestoreSheet, { state: restore, setState: setRestore })] }));
}
function ReadySheet(props) {
    const { p } = props;
    const [cancelled, setCancelled] = useState(false);
    const [sharing, setSharing] = useState(false);
    const size = new Blob([p.content]).size;
    return (_jsxs(Sheet, { title: p.kind === 'backup' ? 'Backup ready' : 'CSV ready', onClose: props.onClose, locked: sharing, children: [_jsxs("div", { className: "ready-file", children: [_jsx("div", { className: "ready-name", children: p.name }), _jsxs("div", { className: "data-note", children: [formatSize(size), " \u00B7 ", p.summary] })] }), p.kind === 'backup' ? (_jsxs("ol", { className: "ready-steps", children: [_jsx("li", { children: "Tap Save Backup." }), _jsxs("li", { children: ["Choose ", _jsx("strong", { children: "Save to Files" }), ", then ", _jsx("strong", { children: "iCloud Drive \u2192 My Expenses Backups" }), ". The first time, create that folder with the folder button."] }), _jsx("li", { children: "Tap Save." })] })) : (_jsx("p", { className: "data-note", children: "A spreadsheet of every expense. To move your data to another phone, use Create Backup instead: CSV can\u2019t be restored." })), cancelled && _jsx("p", { className: "field-note", children: "Not saved. Tap the button to try again." }), _jsx("button", { type: "button", className: "btn btn-primary", disabled: sharing, onClick: async () => {
                    setSharing(true);
                    setCancelled(false);
                    try {
                        const outcome = await shareOrDownload(p.content, p.name, p.type);
                        if (outcome === 'cancelled')
                            setCancelled(true);
                        else
                            props.onDone(outcome);
                    }
                    catch (e) {
                        showToast({ message: describeError(e), tone: 'error' });
                    }
                    finally {
                        setSharing(false);
                    }
                }, children: p.kind === 'backup' ? 'Save Backup' : 'Save CSV' })] }));
}
function RestoreSheet(props) {
    const { db } = useApp();
    const { state, setState } = props;
    const [safety, setSafety] = useState(null);
    const [safetySaved, setSafetySaved] = useState(false);
    const [error, setError] = useState(null);
    const close = () => setState(null);
    // Prepare a safety backup of the current data in advance, so the Save tap can share it at once.
    useEffect(() => {
        if (state.step !== 'review' || safety)
            return;
        let live = true;
        createBackup(db, APP_VERSION)
            .then((b) => live && setSafety({ name: b.name, json: b.json }))
            .catch(() => { });
        return () => {
            live = false;
        };
    }, [db, state.step, safety]);
    if (state.step === 'error') {
        return (_jsxs(Sheet, { title: "Can\u2019t restore this file", onClose: close, children: [_jsx("p", { className: "restore-file", children: state.fileName }), _jsx("div", { className: "form-error", role: "alert", children: state.message }), _jsx("p", { className: "data-note", children: "Nothing was changed. Your current data is exactly as it was." }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: close, children: "OK" })] }));
    }
    const b = state.backup;
    const c = b.counts;
    const cur = state.current;
    const compare = [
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
        if (!ok)
            return;
        setError(null);
        setState({ ...state, step: 'restoring' });
        try {
            const after = await restoreBackup(db, b);
            setDraft(freshDraft());
            clearRecurringCache('log');
            let extra = '';
            try {
                const r = await reconcileRecurring(db);
                if (r.generated.length)
                    extra = ` · ${r.generated.length} missed recurring expense${r.generated.length === 1 ? '' : 's'} logged`;
            }
            catch {
                /* the restore itself succeeded; the app retries recurring on next open */
            }
            setState(null);
            showToast({ message: `Backup restored: ${after.transactions} expenses${extra}`, durationMs: 5000 });
            navigate('/', { replace: true, force: true, transition: 'fade' });
        }
        catch (e) {
            setState({ ...state, step: 'review' });
            setError(`Restore failed: ${describeError(e)} Your previous data has been kept.`);
        }
    };
    return (_jsxs(Sheet, { title: "Restore this backup?", onClose: close, locked: restoring, children: [_jsxs("p", { className: "restore-file", children: [state.fileName, _jsx("br", {}), "Backup from ", _jsx("strong", { children: stamp(b.exportedAtMs) })] }), _jsxs("table", { className: "restore-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", {}), _jsx("th", { children: "In backup" }), _jsx("th", { children: "On phone now" })] }) }), _jsx("tbody", { children: compare.map(([l, a, n]) => (_jsxs("tr", { children: [_jsx("td", { children: l }), _jsx("td", { children: a }), _jsx("td", { children: n })] }, l))) })] }), _jsx("p", { className: "restore-warn", children: "Restoring replaces everything on this phone with the backup. It doesn\u2019t merge." }), _jsx("button", { type: "button", className: "btn btn-secondary", disabled: !safety || restoring, onClick: async () => {
                    if (!safety)
                        return;
                    const o = await shareOrDownload(safety.json, safety.name, 'application/json');
                    if (o !== 'cancelled') {
                        setSafetySaved(true);
                        await recordBackupExported(db);
                    }
                }, children: safetySaved ? '✓ Current data backed up' : safety ? 'Back Up Current Data First' : 'Preparing safety backup…' }), error && (_jsx("div", { className: "form-error", role: "alert", children: error })), _jsx("button", { type: "button", className: "btn btn-danger", disabled: restoring, onClick: () => void doRestore(), style: { marginTop: 10 }, children: restoring ? 'Restoring…' : 'Replace My Data' })] }));
}
