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
- `npx jest --runInBand` passed with 6 test suites and 23 tests.
- `android\gradlew.bat :app:validateSigningDebug` passed.
- `android\gradlew.bat :app:compileDebugKotlin` passed.
- `npm audit` passed with 0 vulnerabilities.

## Tech Stack

- React Native CLI `0.81.1`
- React `19.1`
- TypeScript
- Redux Toolkit and RTK Query
- Redux Persist
- React Navigation
- AsyncStorage
- CryptoJS encrypted payload envelopes for local DB and backup files
- React Native Keychain for generated local encryption secrets and saved backup
  passphrase support
- React Native FS, Share, Document Picker
- Google Sign-In and Google Drive API calls
- Victory/Skia chart-related packages
- Jest, ESLint, TypeScript compiler

## Runtime Architecture

The app uses RTK Query endpoints in `src/state/api.ts`.

In local/offline mode, those endpoints use a custom base query:

- `src/services/storage/localBaseQuery.ts`
- Main persisted key: `appDb`
- Storage backend: AsyncStorage with encrypted database payloads
- Data shape: one monolithic JSON object containing accounts, categories,
  transactions, budgets, and related collections.

The storage service now centralizes database load/save/reset/restore paths,
normalizes the database shape, reconciles balances, and migrates legacy
plaintext `appDb` payloads into encrypted envelopes.

## Core Data Concepts

Current main types live under `src/types/global.ts`.

Key entities:

- `Transaction`: income, expense, or transfer.
- `Account`: money source such as cash, bank, wallet, card, or other.
- `Category`: income/expense classification.
- `Budget`: category budget for a period.

Accounts now keep `initialBalance` as the editable starting balance and derive
`openingBalance` as the current reconciled balance from transaction deltas.

## Main User Flows

- Onboarding: choose currency and create/select first account.
- Dashboard: total balance, income, expenses, trends, accounts, recent history.
- Transactions: list, filter, add, edit, detail, delete.
- Budgets: select period, create/edit/delete category budgets, see progress.
- Reports: period comparison, summaries, charts, export.
- Settings: accounts, categories, preferences, backup/restore, cloud backup.

Several flows exist but need hardening. The issue board tracks known defects.

## Highest Priority Production Blockers

The full tracked list is in `docs/PRODUCTION_ISSUE_BOARD.md`. The remaining
near-term production work is:

1. TalkBack and VoiceOver accessibility QA on real devices.
2. Real Android/iOS device QA for export/share and Google Drive backup/restore.
3. Final store screenshots, privacy policy, and listing content approval.
4. Release signing, OAuth clients, privacy answers, and store submission checks.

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

build apk

```bash
cd android
./gradlew assembleRelease
```

AAB / Play Store bundle release

```bash
cd android
.\gradlew bundleRelease
```

Optional mock API:

```powershell
npm run api
```

The app is intended to use local storage for offline behavior. Verify the actual
base query before assuming json-server is in use.

## Sample Test Data

Two importable sample files are available under `sample-data/`:

- `sample-data/two-month-test-backup.json` - full restore file with accounts,
  categories, budgets, and two months of transactions.
- `sample-data/two-month-test-transactions.csv` - transaction-only CSV for the
  import flow after onboarding/default data has been created.

The JSON backup covers April and May 2026 in BDT, while the CSV import sample
covers March and April 2026. Each month has `100000` income and `99000` expense
across salary, freelance income, rent, groceries, dining, transport, utilities,
shopping, healthcare, education, personal care, and entertainment categories.

Use the JSON file when you need a clean end-to-end app state. Use the CSV file
when you specifically want to test transaction import against an existing local
database.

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

Android release build commands:

```powershell
cd android
.\gradlew.bat :app:assembleRelease --console=plain --stacktrace
.\gradlew.bat :app:bundleRelease --console=plain --stacktrace
```

Release outputs are generated under `android\app\build\outputs\apk\release\`
and `android\app\build\outputs\bundle\release\` when signing is configured.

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
- PIN app lock and clear handling for unsupported biometric claims.
- Real Android/iOS smoke tests for export/share and Google Drive backup/restore.
- Privacy policy and store privacy answers aligned with actual data behavior.
- No real personal financial backup data committed to the repo.
- Updated docs that match the code.

## Documentation Map

See `docs/README.md` for the docs index and status of older docs.

The old requirements document is useful for product intent, but the code has
drifted. For current implementation truth, inspect the source files and the
production issue board.
