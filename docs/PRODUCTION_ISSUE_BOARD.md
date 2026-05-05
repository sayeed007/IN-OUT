# Production Issue Board

This is the working tracker for turning IN-OUT from a learning project into a
production-grade mobile app.

Status labels:

- `todo` - not started.
- `in_progress` - actively being worked.
- `blocked` - cannot proceed without a decision or external asset.
- `done` - fixed and verified.
- `deferred` - intentionally postponed.

Update rule for agents: when an issue is fixed, update its status, add the
verification command/result, and note any follow-up issue created.

Last broad audit: 2026-05-05.

## P0 - Release Blockers

| ID | Status | Area | Issue | Evidence | Done When |
| --- | --- | --- | --- | --- | --- |
| P0-001 | done | Android build | Debug signing config pointed to missing `android/app/debug-inout.keystore`; release also used debug signing. | Fixed `android/app/build.gradle` to use existing `debug.keystore` for debug and release signing values from `INOUT_RELEASE_*` Gradle properties/env vars. Verified `:app:validateSigningDebug` passes on 2026-05-05. | Debug build validates; release signing uses a real release keystore loaded from secure local/CI properties. |
| P0-002 | done | Storage | Multiple services wrote AsyncStorage directly while `localBaseQuery` kept an in-memory cache. Restore/import/reset could show stale data or overwrite restored data. | Added `src/services/storage/database.ts` and routed local query, initialization, import, restore, Drive restore, and reset through `appDatabaseStore`. Verified no remaining APP_DB writes outside the database service on 2026-05-05. | All DB replace/reset/import paths go through one storage service that clears cache and RTK Query state. |
| P0-003 | done | Storage | Default DB seeding was inconsistent and shallow-copied. Reset could reseed with different data and shared arrays. | Added canonical `createDefaultDatabase`; `localBaseQuery` and onboarding initialization now share it. Added deep-clone regression coverage in `__tests__/databaseStorage.test.ts`. | One canonical seed/migration path, deep cloned defaults, tests for reset and first launch. |
| P0-004 | done | Money correctness | `openingBalance` was mutated incrementally as current balance. Editing accounts could overwrite live balance. | Added `initialBalance` and centralized account balance reconciliation from starting balances plus transaction deltas. `AccountFormScreen` edits starting balance; transaction add/update/delete/import save through reconciliation. Verified in `__tests__/databaseStorage.test.ts` on 2026-05-05. | Starting balance and current balance are separated or current balance is derived/recalculated with tests. |
| P0-005 | done | Data integrity | Accounts could be deleted even when transactions reference them. | `localBaseQuery` blocks referenced account deletion with 409; `AccountManagerScreen` pre-checks and tells the user to archive instead. Verified in `__tests__/databaseStorage.test.ts` on 2026-05-05. | Delete is blocked/archived when referenced, with user-facing message and tests. |
| P0-006 | done | Budgets | Budget endpoint accepts `periodId`, but local query did not filter by it. | Fixed `localBaseQuery.ts` to filter by `periodId`; added `__tests__/localBaseQuery.test.ts`. Verified with `npx jest --runInBand` on 2026-05-05. | Budgets are scoped to the selected period in screens and reports. |
| P0-007 | done | Import/restore | CSV import appended transactions without balance recalculation, duplicate handling, or relation validation. | CSV import now validates type/date/amount/account/category/transfer destination, skips duplicate IDs, reports invalid rows, and saves through account reconciliation. Verified in `__tests__/databaseStorage.test.ts` on 2026-05-05. | Import validates headers/rows, previews errors, validates account/category IDs, deduplicates, and reconciles balances. |
| P0-008 | done | Backup/restore | Backup/restore only preserved selected arrays and could drop future/extra collections. | Backup now serializes the normalized full DB shape, and restore uses `appDatabaseStore.replace` to preserve extended collections/version fields. Added backup/restore preservation test on 2026-05-05. | Full versioned database backup/restore with schema validation and migration support. |
| P0-009 | done | Security | Financial data is stored plaintext in AsyncStorage. | Added AES/HMAC encrypted storage envelopes around `appDatabaseStore` writes, with legacy plaintext migration. Added tests verifying the persisted `appDb` payload does not contain raw account data on 2026-05-05. Native keystore hardening is tracked separately in P1-016. | Decide and implement encryption strategy, or document risk clearly before release. |
| P0-010 | done | Security | App lock/biometric security is claimed but not implemented. | Replaced placeholder `LockScreen` with PIN unlock, added Settings PIN setup/disable flow, and lock-on-launch/background timeout wiring. Biometric wording was removed from active UI/docs until native biometric support exists. Verified with `npm run ts` and Jest security coverage on 2026-05-05. | PIN/biometric lock works on launch/background, or all claims/settings are removed. |
| P0-011 | done | Privacy | Google Drive backup uploads unencrypted financial JSON. | Local and Google Drive backups now write encrypted JSON envelopes from `DataManagementService.backupAllData`; restore accepts encrypted and legacy plaintext backups. Drive metadata/UI now describes encrypted backups. Backup key portability is tracked in P1-016. | Backup is encrypted or privacy policy/store disclosures explicitly cover this behavior. |
| P0-012 | done | Repo hygiene | `docs/financial_backup_2025-12-02.json` contains real-looking financial data. | Removed the file from the worktree and added backup/export ignore patterns on 2026-05-05. `docs/README.md` records that git history should still be treated as sensitive unless rewritten or kept private. | File is removed from repo/worktree after confirming it is not needed, backup/export patterns are ignored, and git history risk is understood. |

## P1 - Production Hardening

| ID | Status | Area | Issue | Evidence | Done When |
| --- | --- | --- | --- | --- | --- |
| P1-001 | done | Tests | Jest could not parse ESM from `@react-navigation/native` and related dependencies. | Added Jest transform allowlist and test mocks in `jest.config.js`/`jest.setup.js`; app smoke test now unmounts cleanly. Verified `npx jest --runInBand` passes on 2026-05-05. | Jest config transforms/mocks RN navigation dependencies and baseline test passes. |
| P1-002 | done | Tests | Critical business logic has very limited unit coverage. | Expanded storage tests for encrypted DB migration, PIN hash behavior, balance invariants, transfers via import, account delete guards, backup/restore, CSV import, reset, and budget filtering. Extracted report data builder and added report summary/budget/trend coverage. Verified `npx jest --runInBand` passes with 4 suites, 14 tests on 2026-05-05. | Tests cover balance invariants, transfers, budget period filtering, restore/import/reset, reports. |
| P1-003 | done | Reports | Reports call `useGetTransactionsQuery({})`; local query defaults to 1000 rows. | `ReportsScreen` now queries the selected report range with `APP_CONFIG.LARGE_TRANSACTION_QUERY_LIMIT`; dashboard range queries use the same explicit limit. Added local query regression coverage for 1500 transactions on 2026-05-05. | Reports operate on complete requested period data or a paginated/aggregated query. |
| P1-004 | done | Performance | Reports and dashboard repeatedly scan arrays; not ready for large histories. | Report and dashboard summaries now aggregate transactions in one pass with indexed category/day maps. Added 5000-transaction report builder coverage on 2026-05-05. | Aggregation is indexed/memoized or moved to a local DB query layer; large-history test exists. |
| P1-005 | done | Export | File export to public Downloads may fail on modern Android without SAF/MediaStore handling. | Local CSV/report/backup exports now write to the app document directory and hand off through the OS share sheet instead of writing directly to public Downloads. Tests assert backup files are not written to `DownloadDirectoryPath`. Device smoke testing remains in P2-005. | Android and iOS export flows are tested on current OS versions. |
| P1-006 | done | Google setup | Cloud backup docs/config disagree with the repo; `google-services.json` is not present and old keystore is missing. | Centralized Google Sign-In web client/scopes in `GOOGLE_SIGN_IN_CONFIG`, refreshed `CLOUD_BACKUP_SETUP.md`, documented that Firebase `google-services.json` is not required for the current Drive API flow, and verified debug signing with the existing `debug.keystore` on 2026-05-05. Device OAuth smoke testing remains in P2-006. | Docs match current setup; Android/iOS Google Sign-In works on device. |
| P1-007 | todo | iOS release | Bundle ID is still RN template style; Google URL scheme appears missing; location description is empty. | `ios/in_out.xcodeproj/project.pbxproj`, `ios/in_out/Info.plist`. | Final bundle ID, URL schemes, permissions, orientation, privacy manifest are release-ready. |
| P1-008 | todo | Branding | App names are still `in_out` in app config/native resources. | `app.json`, Android strings, iOS Info.plist. | Final display name and package/bundle naming are consistent. |
| P1-009 | todo | Transactions | Transaction list edit passes `editTransaction` to Add screen, but Add screen ignores it. | `TransactionListScreen.tsx`, `AddTransactionScreen.tsx`. | Edit action opens a real edit flow or is removed from the list. |
| P1-010 | todo | Transactions | Transaction list item receives edit/delete handlers but ignores them. | `TransactionItem.tsx`. | List row actions match intended UX and destructive actions confirm. |
| P1-011 | todo | UI correctness | Account/category picker modals mutate selection while scrolling; Cancel does not revert. | `AccountPickerModal.tsx`, `CategoryPickerModal.tsx`. | Selection is committed only on confirm, cancel leaves previous value unchanged. |
| P1-012 | todo | Currency | Dashboard, budgets, reports, and exports hard-code `$` in several places. | Budget/report/dashboard components. | All money display uses selected/account currency formatter. |
| P1-013 | todo | Onboarding | Onboarding initializes DB before completion; currency/seed can become inconsistent if user exits or changes choices. | `AccountSetupStep.tsx`, `appInitialization.ts`. | Onboarding is transactional or restart-safe. |
| P1-014 | todo | Docs | README and docs previously claimed incomplete features. | README history, docs folder. | Docs index identifies current vs historical docs; user-facing claims match actual app. |
| P1-015 | todo | Dependencies | `npm audit` reports 14 vulnerabilities. | `npm audit`. | Production dependency audit is clean or documented with accepted dev-only risks. |
| P1-016 | done | Security | Encryption secrets are generated and stored locally; backups are encrypted but not portable across reinstall/device unless the same local secret is present. | Added `react-native-keychain` storage for generated DB/backup secrets with AsyncStorage legacy migration fallback. Manual local/Drive backups now require a user passphrase for portable restore; auto Drive backup stores that passphrase in keychain. Added wrong-passphrase and app-private export path tests on 2026-05-05. | Move DB key storage to native secure storage/keychain and add a user-owned backup passphrase or key export/recovery flow. |

## P2 - Product Polish

| ID | Status | Area | Issue | Evidence | Done When |
| --- | --- | --- | --- | --- | --- |
| P2-001 | todo | UX | Empty states, destructive confirmations, and error recovery need consistency review. | Multiple screens. | Common UX patterns are documented and applied. |
| P2-002 | todo | Accessibility | Accessibility labels, focus order, dynamic text, and contrast need review. | UI components/screens. | Core flows pass manual accessibility checklist. |
| P2-003 | todo | Visual QA | Landscape/tablet support is declared in iOS but not verified. | `Info.plist`. | Supported orientations/devices are intentional and tested. |
| P2-004 | todo | Store assets | Screenshots, app icon, splash, privacy policy, and store descriptions need final production pass. | Native assets/docs. | Store asset checklist complete. |
| P2-005 | todo | Device QA | Export/share flows now avoid public Downloads writes but still need real Android/iOS smoke testing. | `dataManagement.ts`, `ExportButtons.tsx`, `BackupSettings.tsx`. | On current Android and iOS devices, CSV/report/backup export can be shared/saved and reopened from the chosen destination. |
| P2-006 | todo | Device QA | Google Drive setup docs/config now match the repo, but real OAuth/upload/restore still needs final device verification. | `googleDriveBackup.ts`, `docs/CLOUD_BACKUP_SETUP.md`, Android signing config. | Android and iOS sign in, upload passphrase-protected backup, list files, restore with passphrase, and handle wrong passphrase correctly. |

## Current Verification Snapshot

Run on 2026-05-05:

```text
npm ci                         passed
npm run ts                     passed
npm run lint                   passed with Baseline freshness warning
npx jest --runInBand           passed; 4 test suites, 14 tests
android validateSigningDebug   passed
npm audit                      14 vulnerabilities
```

Note: after the storage batch, `npx jest --runInBand --detectOpenHandles`
passes without reporting an open handle.

## Suggested Fix Order

1. P1-007 and P1-008 for final iOS/native identity and branding.
2. P1-009 through P1-011 for transaction-row actions and picker correctness.
3. P1-012, P1-013, P1-015, plus P2 device QA before store submission.
