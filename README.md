# IN-OUT

React Native CLI personal finance app for tracking income, expenses, transfers,
budgets, reports, and local/cloud backup in offline-first mode.

This repository started as a learning project. Treat the current app as a
working prototype, not a store-ready release. The goal now is to harden it into
a production-grade App Store and Play Store app.

## Fresh Agent Start Here

If this repo is opened in a new chat, read these files first:

1. `README.md` - current project context and architecture summary.
2. `docs/PRODUCTION_ISSUE_BOARD.md` - production blockers and tracked work.
3. `docs/README.md` - docs index and notes about stale/sensitive docs.

Recommended workflow for any new agent:

1. Pick one issue from `docs/PRODUCTION_ISSUE_BOARD.md`.
2. Inspect the current code before editing. Some older docs are stale.
3. Keep the patch scoped to that issue.
4. Run the relevant verification commands.
5. Update the issue status, evidence, and next step in the issue board.

## Product Goal

The app should let a user manage personal money locally and privately:

- Track income, expense, and transfer transactions.
- Maintain money sources such as bank, cash, card, wallet, and other accounts.
- Manage income and expense categories.
- Track monthly/custom-period budgets.
- View dashboard summaries and reports.
- Import/export transaction history.
- Back up and restore local data, including Google Drive backup.
- Work offline by default.
- Be safe enough for real financial data before store release.

## Current Status

Current release readiness: **not production ready**.

Static checks are healthy after installing dependencies, but tests and native
debug signing validation still need to be kept green:

- `npm ci` completed.
- `npm run ts` passed.
- `npm run lint` passed with only a Baseline data freshness warning.
- `npx jest --runInBand` passed with 2 test suites and 2 tests.
- `android\gradlew.bat :app:validateSigningDebug` passed.
- `npm audit` reports 14 vulnerabilities: 1 low, 6 moderate, 6 high, 1 critical.

## Tech Stack

- React Native CLI `0.81.1`
- React `19.1`
- TypeScript
- Redux Toolkit and RTK Query
- Redux Persist
- React Navigation
- AsyncStorage
- React Native FS, Share, Document Picker
- Google Sign-In and Google Drive API calls
- Victory/Skia chart-related packages
- Jest, ESLint, TypeScript compiler

## Runtime Architecture

The app uses RTK Query endpoints in `src/state/api.ts`.

In local/offline mode, those endpoints use a custom base query:

- `src/services/storage/localBaseQuery.ts`
- Main persisted key: `appDb`
- Storage backend: AsyncStorage
- Data shape: one monolithic JSON object containing accounts, categories,
  transactions, budgets, and related collections.

Important current risk: `localBaseQuery` keeps an in-memory cache, but several
other services write directly to AsyncStorage. Import, restore, and reset can
therefore leave the UI or the next mutation using stale cached data.

Services that currently write storage directly include:

- `src/services/storage/dataManagement.ts`
- `src/services/storage/googleDriveBackup.ts`
- `src/services/storage/appInitialization.ts`
- `src/utils/resetDatabase.ts`

This must be fixed before production. All database replacement/reset/import
paths should go through one storage service that can clear local cache, reset
RTK Query state, validate schema, and preserve migrations.

## Core Data Concepts

Current main types live under `src/types/global.ts`.

Key entities:

- `Transaction`: income, expense, or transfer.
- `Account`: money source such as cash, bank, wallet, card, or other.
- `Category`: income/expense classification.
- `Budget`: category budget for a period.

Important current risk: account `openingBalance` is used as the mutable current
balance. Transaction create/update/delete mutates it directly. For production,
starting balance and current balance should be separated, or current balance
should be derived from starting balance plus transaction deltas.

## Main User Flows

- Onboarding: choose currency and create/select first account.
- Dashboard: total balance, income, expenses, trends, accounts, recent history.
- Transactions: list, filter, add, edit, detail, delete.
- Budgets: select period, create/edit/delete category budgets, see progress.
- Reports: period comparison, summaries, charts, export.
- Settings: accounts, categories, preferences, backup/restore, cloud backup.

Several flows exist but need hardening. The issue board tracks known defects.

## Highest Priority Production Blockers

The full tracked list is in `docs/PRODUCTION_ISSUE_BOARD.md`. The top blockers
are:

1. Storage writes are split across multiple services and can corrupt/overwrite
   restored data through stale cache.
2. Account balance logic is unsafe for real money history.
3. CSV import/restore does not fully validate or recalculate balances.
4. Reports silently cap transaction data at 1000 rows.
5. App lock/biometric security is not implemented.
6. Financial data is stored in plaintext AsyncStorage.
7. Google Drive backup uploads unencrypted financial JSON.
8. iOS bundle ID, display name, permissions, and privacy metadata are not
    release-ready.
9. Test coverage is still minimal.
10. Docs contain stale claims and a real-looking backup JSON file.

## Local Development

Install dependencies:

```powershell
npm ci
```

Run Metro:

```powershell
npm start
```

Run Android:

```powershell
npm run android
```

Run iOS on macOS:

```bash
cd ios && pod install && cd ..
npm run ios
```

Optional mock API:

```powershell
npm run api
```

The app is intended to use local storage for offline behavior. Verify the actual
base query before assuming json-server is in use.

## Verification Commands

Use these during fixes:

```powershell
npm run ts
npm run lint
npx jest --runInBand
```

Android build checks:

```powershell
cd android
.\gradlew.bat :app:validateSigningDebug --console=plain --stacktrace
.\gradlew.bat :app:assembleDebug --console=plain
```

Security/dependency check:

```powershell
npm audit
```

## Release Readiness Standard

Before App Store or Play Store submission, the project should have:

- Passing TypeScript, lint, Jest, and Android/iOS build checks.
- Real release signing configuration, not debug signing.
- Final app name, package name, bundle ID, icons, and splash assets.
- A migration-safe local database strategy.
- Derived or reconciled balances with tests.
- Import/export/backup validation and recovery tests.
- App lock or explicit removal of security claims.
- Privacy policy and store privacy answers aligned with actual data behavior.
- No real personal financial backup data committed to the repo.
- Updated docs that match the code.

## Documentation Map

See `docs/README.md` for the docs index and status of older docs.

The old requirements document is useful for product intent, but the code has
drifted. For current implementation truth, inspect the source files and the
production issue board.
