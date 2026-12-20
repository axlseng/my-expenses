# PROJECT_STATUS — My Expenses

Last updated: 2026-12-11 (Singapore). Read this first when resuming work.

## Where things are
- Source: GitHub `axlseng/my-expenses` (public), branch `main`. Every push to main runs tests + build and deploys to
  **https://axlseng.github.io/my-expenses/** (GitHub Actions → Pages). A copy is also kept at `/mnt/project-files/my-expenses-app/`.
- Product spec: `/mnt/project-files/MASTER_BUILD_PROMPT.md`. Charlotte's answered decisions override it where they differ (see below).

## Decisions from Charlotte that change the spec (answered 11 Dec 2026)
1. After saving: opened from Home's Log Expense button → return to Home. Opened from the bottom Log tab → stay on a fresh, empty Log page. Undo toast in both cases.
2. Transactions filters: Category and Payment are multi-select checkboxes (OR within a filter, AND across filters).
3. All Months: bar breakdown opens by **press-and-hold**, sliding the finger scrubs between months (no plain tap). Breakdown card still has View Monthly Breakdown.
4. Starter categories (in order): Food, Entertainment, Transport, Shopping. Starter payment methods: Credit Card, Cash. All fully editable/deletable (normal reference-safety rules).
5. This Month list: percentage shown under the category name.
6. Recurring name field required; Remarks pre-filled from it.
7. Category emojis (not line icons).
8. Keep all spec extras (Undo, Save as Favourite, archive, backup reminder, "also log this month", archived-reference warnings).
9–11. PWA on GitHub Pages, public repo; Charlotte adds her own card names in the app.
12. iPhone on iOS 27.2.1; Windows laptop available (not required).
13. Test part by part: send a test link + short checklist after each main phase from Phase 2 on.
14. Real logging starts only after the backup/restore checkpoint.
15. Name "My Expenses". 16. Custom cartoon icon from her photo later. 17. Always Singapore time.
18. Start fresh, no import. 19. Monthly recurring only. 20. No app lock.
- (Feedback 11 Dec) Transaction rows show the **purchase** date and time, not the logging time. New logs for today use the save time automatically; back-dated logs require a Time; Edit always shows Time. Stored as `transactionTime` ('HH:MM'); Home Recent is still ordered by logging time. Edit shows "Logged …" underneath.
- (Feedback 11 Dec) All native <select> pickers replaced by a dark custom Dropdown (iOS flashed white).
- (Feedback 11 Dec, round 2) **Ordering:** every list is latest-first by purchase date, then purchase time, then logging order (`src/services/ordering.ts`). Home Recent = latest 5 by that rule (replaces spec's "by logging time"). **Time is optional** for back-dated logs and edits (Clear button); today's new logs still get the save time automatically.
- (Feedback 11 Dec, round 2) **No scrolling** on Home, Log and Edit at iPhone 15 Pro Max size (430×932, minus safe areas). Date + Time share one row; Edit's Delete is in the header. Dropdowns/More popover open up or down to stay on screen and scroll internally (`usePopoverPlacement`). Checked by `tests-e2e/fit.mjs` (also passes at 820px height; Home content ≈814px). Larger iOS text sizes may still need scrolling.
- Function first, beautify later. All visual tokens live in `src/styles/theme.css`.

## Small defaults chosen
- Max single amount S$99,999.99. No future dates for ordinary expenses. Delete uses immediate Undo.

## Phase progress
| Phase | Status | Notes |
|---|---|---|
| 1 Foundation | Done | Project, DB schema v1 (all stores), seed, date/money helpers, theme, nav, Home (live, empty states), Settings main list, Data & Backup counts, PWA manifest/icons/service worker, error screens |
| 2 Core logging | Done (Charlotte tested on her phone, OK) | Log (New Log; Favourites mode placeholder; Recurring checkbox comes in Phase 5), tiles + More popover, inline add category/payment, payment default/fallback, date picker (no future), Undo toast, Edit (same id/loggedAt, archived refs kept), Delete + Undo, Manage Categories (drag/keyboard/screen-reader reorder, Quick Access separator, archive/restore, delete or move-and-delete), Manage Payment Methods (same, delete blocked when used) |
| 3 Home & This Month | Done (Charlotte tested, OK) | Home live total/top 3/recent 5 (top-3 rows open the category list); This Month doughnut, month arrows, category rows with % under the name; category transaction list with summary card; Transactions: search (category, remarks, payment, amount), multi-select Category and Payment filters (OR within, AND across), Date filter (all/today/yesterday/last 7/specific/range), filtered vs month total, day groups with subtotals newest first, no-match + Clear filters, filters kept in the address so they survive editing |
| 4 All Months | Done (Charlotte tested, OK) | Rolling 13-month Time Period slider (two snapping handles, can't cross, single month allowed, tap track to move nearest handle, keyboard arrows), category checkboxes in two columns with Select/Deselect all, stacked bars in stable category order (y-axis from 0, value labels up to 6 bars, 13 bars fit 375px), current month faded with *, first partial tracking month marked †, months before tracking shown as dashed "No data" (not zero), press-and-hold (0.4 s) then slide across bars for a live breakdown card with View Monthly Breakdown, completed-month average (zero months count; current, partial-first and no-data months excluded). Range, unticked categories and selected bar live in the address so Back from a breakdown restores them. |
| 5 Recurring & favourites | Done (Charlotte tested, OK) | Monthly recurring (1st / last day / custom 1–31, short months use their last day), auto-logging on open/resume/date change with catch-up, ledger so deleted generated expenses never come back, "also log this month" option, due-today logs on save, edits apply from today (past expenses unchanged), pause/resume (paused months skipped), delete, archived category/payment flags the schedule "Needs review" and stops it; Log → Recurring (Monthly) and Favourites modes with Undo; Settings → Manage Recurring (monthly total, list by day, Paused page) and Manage Favourites (reorder, add/edit/delete, preview); Edit Expense → ☆ Favourite (Save as Favourite) and "From recurring … · Edit recurring" |
| 6 Data & Backup | Done (Charlotte tested on iPhone incl. iCloud save + restore, OK) | Versioned JSON backup from one coherent snapshot (all stores incl. recurring revisions, pause history and ledger tombstones, favourites, preferences, tracking start); two-tap flow (prepare, then Save Backup opens the iPhone share sheet → Save to Files; download fallback); cancel never records a backup; Last exported backup + age. Restore: file picker, full validation before touching data (types, ranges, dates, colours, unique IDs, references, ledger), rejects newer/corrupt files, review screen (backup vs phone counts), optional safety backup of current data, confirm, all-or-nothing replace in one transaction, verify counts, reset drafts, recurring catch-up after commit. CSV: all months, Excel-friendly (BOM, CRLF), quoting, formula protection, archived labels. Weekly reminder banner on Home only (on by default, Later hides 7 days, toggle in Data & Backup). |
| 7 Testing/refinement | Done | Acceptance matrix below; offline cold start, update with existing data, failed-write and overflow sweeps added; App version + update time shown in Data & Backup |
| 8 Deployment | Done | Live at https://axlseng.github.io/my-expenses/ (Actions deploy on push to main, verified). Installed and tested on Charlotte's iPhone. README.md has install, weekly backup, restore/new phone, updates. Her guide (Claude Doc): https://claude.ai/artifact/3K7vdyW1cWzvNtkyqzLEmf |

## Tech stack
React 19 + TypeScript 7 + Vite 8, Dexie 4 (IndexedDB) with dexie-react-hooks live queries, vite-plugin-pwa 2 (Workbox, `prompt` update mode), Vitest 5 + fake-indexeddb, Playwright (global install) for mobile-viewport browser checks. Hash routing via a tiny custom router (`src/router.tsx`). Relative base `./` so any GitHub Pages sub-path works.

## Key design points
- DB name `my-expenses`; schema versions are append-only (`src/db/database.ts`). Seeding happens only in Dexie's `populate` event (brand-new DB), never on errors/upgrades/restore.
- Open failures are classified (`src/db/open.ts`) and shown with Try again; never treated as empty data, no reset button.
- Money is integer cents (`src/lib/money.ts`). Dates use Singapore calendar via Intl (`src/lib/dates.ts`); `src/lib/clock.ts` is injectable for tests.
- Transaction id is meant to be generated per draft so a double-submit hits the primary-key constraint (storage-level duplicate prevention). Recurring occurrences also have a unique `occurrenceKey` index.

## Commands (run in this folder)
- `npm install` — install dependencies (lockfile pinned)
- `npm test` — unit/integration tests
- `npm run build` — type-check + production build into `dist/`
- `./scripts/serve-local.sh` then `http-server -p 4173 /tmp/site` — serve the build under /my-expenses/
- `node tests-e2e/phase1.mjs /tmp/shots`, `node tests-e2e/phase2.mjs /tmp/shots`, `phase3.mjs`, `phase4.mjs`, `phase5.mjs`, `phase6.mjs`, `phase7.mjs a|b|c` (a, rebuild, then b), `fit.mjs` — mobile-viewport browser checks
- `./scripts/sync-to-project-files.sh` — copy source to the project files folder

## Tweaks after Phase 4 (11 Dec 2026, Charlotte's request)
- Toasts (incl. Expense saved · Undo) now last 3 s; error messages 6 s.
- Month arrows (This Month and Transactions): only the content slides; the title, This Month/All Months tabs, month arrows (and on Transactions the header, search and filter chips) stay still. Done with per-element view-transition names that apply only during month changes.
- All Months panel (third round): one category per row in the chart's stack order (rows = selected categories with spending in the range, zeros muted), so rows stay put while sliding. Idle shows each category's average per completed month. The overall average is a large number at the bottom; View Monthly Breakdown is a small link. Rows get slimmer (20/18/16px) and the chart shorter (170 down to 90px) as categories grow, so 13 rows still fit 430×839. phase4 47/47.
- (superseded) All Months one-screen panel (second round): chart height 160px; the breakdown, month total, average and View Monthly Breakdown share one fixed-height (250px) panel under the chart, so sliding across bars never moves anything. Categories show in 2 columns × 5 rows, largest first; beyond 10 the last line reads "+N more". Idle state shows the average and the hold hint. Fits 430×839 with the panel ending at ~752px (nav at 775). phase4 47/47.
- All Months made compact: Time Period is one header line (range + count) over the slider; categories became a single horizontally scrolling row of toggle chips with an "All" chip (still real checkboxes underneath). Controls now end at ~240px of a 739px screen. phase4 41/41, phase3 35/35.

## Phase 7 results (11 Dec 2026): acceptance matrix (spec section 14)
Automated = runs here (unit tests in a fake database, browser tests in mobile-sized Chrome). iPhone = checked by Charlotte on her phone.
| Section | Covered by | Result |
|---|---|---|
| A First launch, logging, navigation | database/transactions/money tests; phase2, phase5, fit; phase7 c (failed write keeps draft, no false success, retry saves once) | Pass (automated + iPhone) |
| B Category/payment management | labels tests; phase2 | Pass (automated + iPhone) |
| C Dates, Home, monthly lists | dates (13/12/2026 relative labels), analytics (S$1,245.80, 39.50), filters, ordering; phase3 | Pass (automated + iPhone) |
| D All Months | allMonths tests (13 ticks, rollover, 133.33 average); phase4 | Pass (automated + iPhone) |
| E Recurring | recurring tests (day 31/leap, 8-expense catch-up, parallel runs, failed commit + retry, ledger, edits, pause, archive); phase5 | Pass (automated + iPhone) |
| F Favourites | favourites tests; phase5 | Pass (automated + iPhone) |
| G Backup, persistence, deployment | backup tests (round trip, rejections, rollback, CSV, reminder); phase6; phase7 a (real service worker, OFFLINE cold reload, log/charts/search/backup offline), phase7 b (new build → update prompt → Reload → data kept, same URL), phase7 c (no sideways scrolling on 15 screens at 320/375/430px) | Pass; iCloud save/restore checked on iPhone |
- Totals: `npm test` 145/145; phase2 43, phase3 35, phase4 47, phase5 40, phase6 35, phase7 a/b/c all pass, fit 9.
- Production bundle checked: no test fixtures, fake database or test helpers; only library debug strings.
- Small phones (iPhone SE 375×667) work without sideways scrolling; Log scrolls slightly there (one-screen rule applies to her 15 Pro Max).

## Phase 6 results (11 Dec 2026)
- `npm test` 141/141 (adds 21: file naming, full snapshot contents, round trip into a clean separate database with identical records and ledger, deleted occurrence stays deleted after restore and catch-up happens once, no seeding over restore, rejections for non-JSON, other files, newer version, missing reference, duplicate ID, bad/fractional amount, bad date, bad colour, ledger without its expense, missing list, simulated mid-restore failure leaves data identical, last-used payment repair, CSV quoting/formula/BOM/all-months/archived, reminder 7-day/first-use/Later/toggle).
- `tests-e2e/phase6.mjs` (430×839): 35/35 incl. screen fits one page, backup download + contents, CSV download + escaping, restore review counts, cancel keeps data, restore replaces data and returns Home, corrupt/newer/broken files rejected with data unchanged, reminder on Home only, Later, toggle off.
- Regression: phase2-5 and fit pass.
- Not testable here: the real iPhone share sheet → Save to Files → iCloud Drive, and picking the file back from iCloud. Charlotte must do this once before real logging.

## Tweak after Phase 5 (11 Dec 2026, Charlotte's request)
- This Month: "View All Transactions" now shows without scrolling. The doughnut shrinks (190px down to 140px) as categories grow and the gaps above the list are tighter; category rows are unchanged. Up to 6 categories fit fully on 430×839; with more, the button sticks just above the bottom bar and the list scrolls under it (`tests-e2e/this-month-fit.mjs N`).
- Remarks are no longer copied from the Name for recurring expenses and favourites (this replaces her earlier decision 6 "prefill remarks"). Remarks stay empty unless she types them, and expenses created from them carry only those remarks.

## Phase 5 results (11 Dec 2026)
- `npm test` 120/120 (adds 24 recurring/favourite tests: due dates incl. 31st in short months and leap years, 8-month catch-up, idempotent parallel runs, deleted generated expense not recreated, edits from today, pause/resume gaps, archive blocking, favourite logging).
- `tests-e2e/phase5.mjs` (430×839): 40/40 incl. Log → Recurring with also-log + Undo restoring the form, due-today save, list order and total, pause/resume, reload doesn't duplicate, recurring source line on Edit, favourites add/reorder/log/edit before logging, Save as Favourite prefill, and one-screen fit for Log recurring, Log favourites, favourite form and Edit Expense.
- Regression: phase2, phase3, phase4, fit all pass.

## Phase 4 results (11 Dec 2026)
- `npm test` 96/96 (adds 13-month window incl. January rollover, month status, selected totals, spec average example 100/0/300 + current 500 = S$133.33, partial-first exclusion, axis scale, range clamping).
- `tests-e2e/phase4.mjs` (iPhone 15 Pro Max, then 375px): 40/40 incl. default Jul-Dec, Home key to 13 months, mouse drag live update, handles can't cross, overlapping handles expand by direction, Food-only average, deselect-all empty state, tap = hint only, hold-and-slide Sep → Oct → Nov, breakdown opens November with all categories, Back restores range/filter/selection, no horizontal overflow with 13 bars.
- Regression: phase2 43/43, phase3 34/34, fit 9/9.
- Haptic tick confirmed NOT to work on Charlotte's iOS 27 (expected); she's fine without it.

## Feel tweaks after Phase 3 (11 Dec 2026, Charlotte's request)
- Transactions open for editing only by **press and hold (0.6 s)** on Home, category lists and Transactions. A quick tap shows "Press and hold to edit"; moving the finger (scrolling) cancels; keyboard/screen-reader activation still opens directly. The click from lifting the finger is swallowed so it can't press anything on the Edit screen.
- **Haptic tick** on release (`src/lib/haptics.ts`): iPhone Safari has no vibration API; the only known way is toggling a hidden native switch (`<input type=checkbox switch>`) during a user gesture. Reports say Apple restricted this in iOS 26.5+, so it may not buzz on iOS 27. Untested on a real iPhone.
- **Subtle slides** between screens via the View Transitions API (iOS 18+): forward = new screen slides in ~40px from the right with a fade (0.24 s), back = from the left, month arrows slide in their direction, bottom tabs cross-fade, bottom bar stays still. Off when the phone's Reduce Motion is on. New screens open at the top; Back returns to the previous scroll position.
- Checks: `npm test` 86/86; phase2 43/43, phase3 34/34 (adds tap-hint, hold, move-cancels, swallowed release click, transition directions), fit 9/9.

## Phase 3 results (10 Dec 2026)
- `npm test` 86/86 (adds summary/percent maths, filters, search, day grouping, URL round trip).
- `tests-e2e/phase3.mjs` (iPhone 15 Pro Max viewport): 28/28. Spec C sample 7-9 Dec: total S$106.90, day totals 16.20/52.40/38.30, Food + Lady's Card = S$39.50, multi-select OR, specific date, edit keeps filters, search remarks/amount, no-match/clear, month arrows, empty month.
- Regression: phase2 e2e 43/43 (the "toast shown" check is timing-sensitive and failed once in 4 runs under load); fit.mjs all pass at 839px.

## Round 2 fixes (11 Dec 2026)
- `npm test` 76/76; `tests-e2e/phase2.mjs` 43/43; `tests-e2e/fit.mjs` all pass at 839px and 820px.

## Fixes after Charlotte's first phone test (11 Dec 2026)
- Bug: adding a payment method from Settings did nothing (`onSaved?.(await add())` skipped the add when no callback). Fixed + e2e check.
- Purchase time feature and custom dropdowns (see decisions). `npm test` 75/75; phase2 e2e 41/41; phase1 e2e offline OK.

## Phase 2 results (11 Dec 2026)
- `npm test`: 71/71 passed (adds create/double-submit/validation/edit/delete-undo, category & payment add/duplicate/reorder/archive/restore/delete/move-and-delete).
- `tests-e2e/phase2.mjs` (Chrome, iPhone SE viewport): 35/35 checks passed, no console errors. Covers spec A (log 8.50 Food Lunch, Undo restores draft, double tap = 1 record, Home return, inline add keeps draft, More selection saves real category, invalid amounts, edit same id/loggedAt, delete+Undo exact record) and B (drag 6th→3rd updates grid and persists, move & delete keeps expenses, archived last-used method falls back visibly).
- Deployed 11 Dec 2026 via `.github/workflows/deploy.yml`; CI tests passed; live URL loads (checked in a cloud browser). Not yet tested on Charlotte's iPhone.

## Earlier results (Phase 1)
- `npm test`: 48/48 passed (money parsing/formatting, Singapore dates incl. spec's 13 Dec rolling-label case, leap years, DB seed-once, duplicate-id and occurrence-key rejection, error classification).
- `npm run build`: passed; 16 precached files (~448 KB).
- Browser check (Chrome, iPhone 13 viewport, served under `/my-expenses/`): Home S$0.00 with empty states, Settings has exactly 5 items, month navigation + next disabled at current month, deep-link reload works, service worker controls page, **offline cold launch works**, seeded categories present offline, no console errors.
- Not yet tested on a real iPhone.

## Known limitations / to do
- Sharing to Files relies on iOS Safari's file sharing; if the share sheet doesn't appear the app falls back to a download (saved in Files → Downloads).
- A generated recurring expense has no time of its own; Edit shows its logging time like other time-less expenses.
- Edit Expense "discard changes?" uses the browser's native confirm; iPhone back-swipe is not intercepted.
- `npm audit` reports moderate issues in build-only tooling (workbox-build/minimatch); nothing shipped to the phone.

## Deviations from the brief
- See Charlotte's decisions above (1, 2, 3, 4 change spec behaviour by her choice).
- Log screen: "Recurring (Monthly)" is an option in the Log type dropdown (New Log / Recurring (Monthly) / Favourites) instead of a separate checkbox, to keep the screen to one page. Recurring name and remarks sit side by side.
- Manage Recurring rows show "next 5 Jan" (short date) so a row fits one line.

## Beautify: hamster (11 Dec, v0.7.0)
- App icon: Charlotte's hamster holding a coin, pixel art, Version 1 on baby pink (`public/*icon*.png`, `favicon.png`).
- Home: the same hamster sits in the total card next to the amount. She starts every Singapore day at Version 1 and gets one step fuller cheeks per expense logged that day (typed or from a favourite; auto recurring entries don't count; deleting/Undo lowers it), up to Version 4. Tap her for a count message.
- iPhone can't change a Home Screen web app's icon after it's added, so only the in-app hamster grows (her choice).
- Pictures are made by `scripts/hamster/make_icons.py` (art in `scripts/hamster/draw_hamster.py`, V=1..4 = cheek size).
- Tests: `tests/hamster.test.ts`, `tests-e2e/hamster.mjs`; Home still fits 430×839 with 3 top categories + 5 recent rows (`fit.mjs`).

## Hamster scenes, step 1: Home shelf (12 Dec, v0.8.0)
- Replaces the v0.7.0 growing-cheeks tile (Charlotte: drop it; her new art style replaces the old Millie). App icon is still the old baby-pink Millie for now.
- Art comes from Charlotte's own design pictures. `scripts/scene/build.py` makes the empty shelf (wheel opening redrawn so the spokes can spin, door emptied, Millie-with-coin removed), `sprites.py` cuts Millie and Penny out with rembg (u2net / isnet-general-use), `compose.py` previews all states. Output: `public/scene/home/`.
- `src/services/scene.ts`: toys list (Home: wheel, coin, hideout); each app open (cold start, or back after 5 s+ away) both hamsters go to different random toys; switching tabs never moves them.
- `src/components/scene/HomeScene.tsx`: full-width strip (1428x517 design, ~156 pt tall on a 430 pt phone); only the wheel animates (spokes spin, runner bobs, motion lines blink); tapping a hamster = hop + heart. The cloth hangs over the total card.
- Home now scrolls a little when full (strips take priority, her call). `fit.mjs` reports Home's height instead of failing.
- Tests: `tests/scene.test.ts`, `tests-e2e/scene.mjs` (16 checks).
- v0.8.1 (12 Dec, her notes): smoother wheel (round spokes picture, no clipping, GPU transform, 2.4 s per turn, turns anticlockwise under right-facing runners); Millie's orange is now a streak from her left ear (viewer's right) to her eye on all three pictures (`scripts/scene/streak.py`); Millie peeking and running are mirrored so the streak is on the correct side.
- v0.8.2 (12 Dec): Millie runs to the left again (opposite Penny; wheel turns clockwise for her), levelled by 9°; ruby red eyes on all Millie pictures (`scripts/scene/millie_fix.py`).

## v0.8.3 — Millie stretches out on the wheel (11 Dec)
- Running Millie rebuilt from Penny's stretched running pose in the mock-up, recoloured to Millie's cream with dark outline, ruby eye and ear-to-eye streak (scripts/scene/millie_run.py). Back leg now extended; faces left, wheel turns clockwise.

## v0.8.4 — Millie's colours on the wheel; clear status bar (12 Dec)
- Running Millie: Millie's own cream (palette from the coin Millie, no more Penny grey), pink paws, feet, ears and nose, far ear added, body 10% longer (Syrian). scripts/scene/millie_run.py.
- iOS 26+/27 blurred the top of the page under the status bar in the Home Screen app. Fix: an opaque fixed `.status-shield` bar (index.html) covering exactly env(safe-area-inset-top) in the page colour, which makes WebKit use a solid edge instead of the blur (see github.com/rexdotsh/ios-pwa-top-blur). Status-bar meta stays "black", so no reinstall needed.

## v0.8.5 — Running Millie colour and length (12 Dec)
- Fur palette resampled from her Millie design sheet (warm white with peach shadows), Penny's mottled grey texture softened first. Far ear plain white (no inner ear). Body another 10% longer, added only behind the head so the eye and ears keep their shape. Lone dark specks cleaned.

## v0.8.6 — Fix stale build; Millie all cream; frame lower (12 Dec)
- BUG FOUND: a `tsc -b` run (11 Dec, v0.8.3) emitted .js copies next to every .ts/.tsx and they were committed. Vite resolves .js before .tsx, so v0.8.3–0.8.5 shipped an old HomeScene (old sprite boxes, so Millie's longer body was squashed back). Removed all emitted .js + tsbuildinfo, added "noEmit": true to tsconfig.json and ignore rules. Never run `tsc -b`; use `npm run typecheck`.
- Running Millie: whole body the same cream as her lower belly (no grey shading left).
- Poodle frame moved 80 px (design) lower on the wall, out of the iOS status-bar blur (scripts/scene/move_frame.py); Millie's coin sparkle moved down beside her face so it doesn't overlap the frame.

## v0.8.7 — Tidy-ups (12 Dec)
- Removed the status-shield strip: it did not stop the iOS 27 status-bar blur on her phone (she confirmed). The frame stays lower instead.
- Coin Millie: removed the faint greyer disc and rim left on her forehead from the old patch; streak untouched. Poodle portrait: white spots in/around the mouth painted face brown. scripts/scene/fix_spots.py (one-off, already applied to the PNGs).

## v0.8.8 — Poodle forehead (12 Dec)
- Poodle portrait: forehead about 18% shorter (head top lowered ~7 px, eyes and below unchanged), per her reference photos. scripts/scene/poodle_forehead.py (one-off, already applied).

## v0.8.9 — Poodle hair and tail (12 Dec)
- Poodle portrait: slimmer tail (squeezed towards its centre, thin at the tip, background inpainted), a few small tufts on the head outline and faint curly texture on the head and ears (face centre left smooth). scripts/scene/poodle_hair.py (one-off, already applied).

## v0.9.0 — Expenses tab cage scene (12 Dec)
- Expenses tab now has its scene strip (same 1428x517 design size and on-screen height as Home): sand bath, coco peat jar, water bowl, plus log, dried flowers and bedding, from her design sheet. Title "Expenses" is drawn on the strip (HTML text, same spot as Home's).
- Millie and Penny reuse the Home sprites so they look the same on every tab: sand bath = peek pose with happy closed eyes sunk in the sand (white motion lines blink); jar = coin pose sitting in the coco peat (coin hidden); bowl = peek pose, paws on the far rim, eyes shut while drinking. Sand/peat "front" layers sit over them.
- TOYS now has 6 toys (home-wheel/coin/hideout, exp-bath/jar/bowl); each app open puts the two hamsters on two different random toys across both tabs. Tab switches never move them.
- Art scripts: scripts/scene/expenses/ (bg.py cleans the strip: title, Penny, Millie removed; sprites.py builds the poses; boxes.json). Source sheet is low-res (strip ~506px wide), so the background is upscaled ~2.8x and a little softer than Home.
- Tests: tests-e2e/expenses-scene.mjs (15 checks). phase4.mjs one-screen checks for 13 categories became INFO (strip above, her decision); this-month-fit uses the strip.

## v0.9.1 — Expenses scene copied exactly from her sheet (12 Dec)
- Her rule: on Expenses, copy her drawings and movements exactly (do NOT rebuild hamsters from Home sprites).
- Background re-cut from her larger sheet (1326x1660; strip crop (417,60.59)-(1015,277.09) -> 1428x517). Empty sand and jar glass filled from her "None (idle)" pictures (bg2.py).
- Sprites cut straight from her sheet (sprites2.py): Penny-in-bath and Millie-in-jar from the strip itself; Millie-bath, Penny-jar, Millie-bowl, Penny-bowl from her interaction cells, scaled so each toy matches the strip's toy. Her arcs (bath) and yellow lines (jar, bowl) blink.
- Movements from her captions: bath = dig wiggle + sand grains flicking up; jar = slow breathing rest; bowl = licking bob. Reduced-motion turns them off.
- At the bowl the hamster leans past the right edge of the strip (her bowl sits at the far right); the strip clips it.

## v0.9.2 — Millie's left ear in the sand bath completed (her note; rembg had cut it off) (13 Dec)

## v0.10.0 — Log tab foraging corner (14 Dec)
- Log tab gets its scene strip, cut from her Log sheet (forage plants, food bowl with feed, cork bark; stump, leaves, bedding). Same 1428x517 size/height as the other strips (her strip was a little taller, so ~20% of the top leaves/bottom bedding is cropped). Title "Log Expense" stays above the strip, as in her picture.
- Her drawings, cut straight from the sheet (scripts/scene/log/): Penny foraging + Millie eating dehydrated tofu come from the strip itself; Millie foraging, Penny eating a mealworm and both hiding under the cork come from her interaction cells, scaled to the strip's toys. Leaves stay in front of whoever forages (plants-front.png).
- Movements: foraging = little nibbling dip; eating = nibble bob; cork = slow breathing; her lines blink.
- TOYS now 9 (log-plants, log-bowl, log-cork added). Log may scroll now (fit.mjs / phase5 one-screen checks for Log became INFO, her strips-first rule). New test: tests-e2e/log-scene.mjs (15 checks).

## v0.10.1 — Scene consistency fixes from her phone screenshots (13 Dec)
- Log: "Log Expense" title now sits on the strip like Home/Expenses; strip starts and is as tall as the others (e2e checks both).
- Sharper Log + Expenses art: her sheets upscaled x4 with Real-ESRGAN (scripts/scene/common/esr.py) before cropping.
- Millie's orange streak standardised to the Home coin pose on every drawn Millie (scripts/scene/common/streak.py).
- Standard hamster size = Home's; Log/Expenses hamsters scaled to match (eye spacing). Size option still open with her (A shrink only = this build; B zoom scenes out; C bigger Home).
- Log: forage plants complete when empty (her own idle plant cell); Penny's mealworm redrawn and shown in front of the bowl (scripts/scene/log/worm.py).

## v0.10.2 — Her review of v0.10.1 (14 Dec)
- Expenses + Log hamsters 1.2x bigger than Home (her call: they looked small next to the toys). Eye spacing now 48 Millie / 43.2 Penny.
- Log food bowl 0.8x (scripts/scene/log/shrink_bowl.py fills the uncovered wall/stump/bedding); Penny now sits up behind it holding her mealworm upright in both paws (penny_bowl.py; worm is part of her picture, no overlay).
- Expenses drinking water reverted to the v0.9.2 look (scripts/scene/expenses/water.py).

## v0.10.3 — Sizes follow her interaction pictures (15 Dec)
- Hamsters on Expenses + Log now 1.5x Home size (eyes 60 Millie / 54 Penny) so hamster-vs-toy matches her cells (jar, bowl, bath, food bowl, cork).
- Log: food bowl back to her original size (same look as her cell at this hamster size); forage plants now her idle patch at the cells' scale (FP 1.88) with Millie/Penny inside it like her pictures; old big plant cluster replaced by wall, stump and bedding (scripts/scene/log/build.py).
- Penny still sits up holding her mealworm upright (penny_bowl.py, scaled with Z).

## v0.11.0 — Settings tab underground burrows (16 Dec)
- From her Settings sheet (x4 sharpened): two burrows, Millie's (bigger, left) and Penny's. Toys set-millie / set-penny are owner-only (Toy.only), so each hamster only sleeps in her own burrow; shuffle respects it (unit test).
- Title + her gear on the strip; same height/start as the other tabs. Her picture was narrower than the strip, so soil, grass and some of her flowers continue left/right (compose.py).
- Sleepers breathe slowly, her zzz bob; tap = a puff of zzz floating up. Millie gets the coin streak (sprites.py).
- Scripts scripts/scene/settings/; e2e tests-e2e/settings-scene.mjs (15 PASS).

## v0.11.1 — Expenses water bowl in front of the drinker (16 Dec)
- Her note: body overlapped the bowl and looked unreal. Now the bowl's walls and near rim (millie-/penny-bowl-front.png) sit in front, so they drink from behind it with only the head over the rim; rim edge rounded and outlined where it crosses the chest (scripts/scene/expenses/bowl_front.py).

## v0.11.2 — Millie's streak from her real photos (17 Dec)
- New streak (scripts/scene/common/streak2.py, apply.py): soft light-apricot fur from the crown between her ears, down past her left ear (viewer's right) to just above that eye; old tan patches colour-corrected back to cream (Lab). Applied to every drawn Millie except the side-on wheel sprite (already ear-to-eye).

## v0.11.3 — Streak runs from her right ear to her right eye (17 Dec)
- Her correction: the streak goes from the (on-screen) right ear down to the right eye, not from the top middle of the head. streak2.paint_ear() paints along ear base -> just above the right eye.

## v0.11.4 — Streak a touch wider, from the left side of her right ear to the right side of her right eye (17 Dec)

## v0.11.5 — Streak curves around her head with soft, uneven fur edges (17 Dec)

## v0.11.6 — Streak ends pinned per picture: left edge of right ear (low) to right edge of right eye (streak2.anchors/paint_ends) (17 Dec)

## v0.12.0 — Log bouquet from her screenshot + smaller food bowl (17 Dec)
- Forage plants replaced by her bouquet (lilies, baby's breath, peonies; baby pink, baby blue, white), taken from her own screenshot (x4 sharpened): empty state from her 3rd panel, Penny-in-bouquet and Millie-in-bouquet from her 1st/2nd panels (whole picture, static; only the hamster area is tappable -> heart, no hop there).
- Food bowl 0.85x (shrink_bowl.py), Penny/Millie at the bowl re-placed; Millie sprites carry the v0.11.6 streak.

## v0.12.1 — Penny eats her mealworm more realistically (17 Dec)
- At the Log food bowl, Penny now has short furry forearms rising from her chest, pink palms with three small fingers (tiny pale claws) curled round the front of the worm, a small mouth with two little incisors biting the worm's tip, and slightly plump chewing cheeks (scripts/scene/log/penny_eat.py).

## v0.12.2 — Penny at the bowl taken straight from her picture + smaller food bowl (17 Dec)
- Her ask: make Penny eating the mealworm look exactly like her picture. Penny (smile, pink paws, upright mealworm) and her yellow lines are now cut from that picture (scripts/scene/log/cut_penny.py, place_penny.py), sized to the standard Log hamster (eye spacing 54) and set at her picture's spot behind the far rim. Her body runs on behind the bowl so a hop never shows a cut edge. (v0.12.1's hand-drawn paws are replaced.)
- Food bowl 0.85x -> 0.72x of the original (shrink_bowl.py 0.72, then ring.py refills only the ring it uncovers on the finished background). Millie at the bowl and her lines moved down 23 design px with the rim.

## v0.13.0 — New app icon from her drawing (20 Dec)
- Icon = her drawing of Penny, her poodle and Millie on watercolour paper (scripts/icon/make_icons.py, square crop around the three; maskable icon uses a wider crop for Android's safe circle; signature never in the crop). Replaces the v0.7.0 pixel Millie icon (scripts/hamster/ kept for history).
- iPhone keeps the icon from when the app was added, so she needs a new Home Screen icon: backup -> add new icon -> restore into it -> check -> only then remove the old icon.
