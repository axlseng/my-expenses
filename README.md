# My Expenses

A personal expense tracker for iPhone. It is a web app (PWA) that you add to the Home Screen. It works offline, needs no account, and costs S$0 to run.

**App link:** https://axlseng.github.io/my-expenses/

All data stays in the app on the phone (IndexedDB). This repository holds only the app's code. Never commit backups, CSV exports or real expenses here (they are git-ignored).

## Using it (for Charlotte)

### Install
1. Open the app link in **Safari** on the iPhone.
2. Tap **Share → Add to Home Screen**, keep "Open as Web App" on, then tap **Add**.
3. Always open it from the Home Screen icon. Safari and the installed app keep separate data.

### Back up every week
1. Go to **Settings → Data & Backup → Create Backup → Save Backup**.
2. Choose **Save to Files → iCloud Drive → My Expenses Backups → Save**.
3. Check that "Last exported backup" shows today. After 7 days without a backup, a reminder appears on Home.

### Restore, or move to a new phone
1. Install the app (see above).
2. Go to **Settings → Data & Backup → Restore Backup** and pick the latest file in iCloud Drive.
3. Check the summary, then tap **Replace My Data** and confirm. Restoring replaces everything; it does not merge.

### Updates
A banner says "A new version of the app is ready". Tap **Reload**. Your data is kept. The version and update time are shown at the bottom of Data & Backup. Never delete and re-add the app to update it, because that deletes its data.

### Backup vs CSV
- A **backup (.json)** restores everything.
- A **CSV** from Export to CSV is a spreadsheet for Excel only and can't be restored.

## For developers

Stack: React + TypeScript + Vite, Dexie (IndexedDB), vite-plugin-pwa (Workbox). Hash routing with a relative base, so it works under the GitHub Pages sub-path.

```sh
npm ci              # install exact versions from the lockfile
npm run dev         # local dev server
npm test            # unit tests (Vitest + fake-indexeddb, separate test databases)
npm run build       # type-check + production build into dist/
```

Browser checks (Playwright, mobile viewport), run against a local copy of `dist/` at http://127.0.0.1:4173/my-expenses/:

```sh
./scripts/serve-local.sh   # copy dist to /tmp/site/my-expenses, then serve /tmp/site on port 4173
node tests-e2e/phase2.mjs /tmp/shots   # also phase3, phase4, phase5, phase6, fit
node tests-e2e/phase7.mjs a            # offline; rebuild + serve, then `phase7.mjs b` (update keeps data); `c` (failed write, overflow)
```

Deploy: every push to `main` builds and publishes to GitHub Pages via `.github/workflows/deploy.yml`.

Database: `src/db/database.ts` (schema versions are append-only; data is never cleared on upgrade). Backup format: `src/services/backup.ts` (`BACKUP_FORMAT_VERSION`; add a migration when it changes).

Status, decisions and test results: [PROJECT_STATUS.md](PROJECT_STATUS.md).
