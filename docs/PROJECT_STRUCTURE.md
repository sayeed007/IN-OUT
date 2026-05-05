# Current Project Structure

This is a concise map of the current repository. It is intended for orientation,
not as a complete file listing.

## Root

| Path                     | Purpose                                                                                |
| ------------------------ | -------------------------------------------------------------------------------------- |
| `App.tsx`                | Root React Native app setup, providers, navigation container, app initialization call. |
| `index.js`               | React Native entrypoint.                                                               |
| `package.json`           | Scripts and dependencies.                                                              |
| `app.json`               | React Native app name/displayName.                                                     |
| `android/`               | Android native project.                                                                |
| `ios/`                   | iOS native project.                                                                    |
| `src/`                   | Application source.                                                                    |
| `docs/`                  | Handoff docs, production issue board, historical docs.                                 |
| `server/db.json`         | json-server mock database for development experiments.                                 |
| `__tests__/App.test.tsx` | Current Jest smoke test.                                                               |

## Source Tree

| Path                        | Purpose                                                                                                                          |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/navigation/`       | Root stack, tabs, settings stack, tab bar components, navigation types.                                                          |
| `src/app/providers/`        | Store and app-level providers.                                                                                                   |
| `src/components/`           | Shared form, layout, list, modal, and UI components.                                                                             |
| `src/screens/auth/`         | Onboarding and PIN lock screen.                                                                                                  |
| `src/screens/dashboard/`    | Dashboard screen and summary/chart components.                                                                                   |
| `src/screens/transactions/` | Transaction list, add, edit modal, detail, filters, supporting components.                                                       |
| `src/screens/budgets/`      | Budget screen, creation modal, budget progress cards.                                                                            |
| `src/screens/reports/`      | Reports screen, report hook, period selector, charts, export buttons.                                                            |
| `src/screens/settings/`     | Settings, account/category management, backup/cloud/danger/preferences components.                                               |
| `src/state/`                | Redux store, RTK Query API, app/preferences slices.                                                                              |
| `src/services/storage/`     | Local DB base query, encrypted database serialization, app initialization, import/export, Google Drive backup, scheduled backup. |
| `src/services/security/`    | Encryption envelope helpers and PIN/security secret management.                                                                  |
| `src/theme/`                | Theme colors and theme provider.                                                                                                 |
| `src/types/`                | Global and navigation TypeScript types.                                                                                          |
| `src/utils/`                | Environment constants, reset/debug utilities, helper functions.                                                                  |

## Native Areas To Review Before Release

| Path                                          | Notes                                                                                                                                 |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `android/app/build.gradle`                    | Debug signing now uses `debug.keystore`; release signing expects secure `INOUT_RELEASE_*` Gradle properties or environment variables. |
| `android/app/src/main/AndroidManifest.xml`    | Permissions, backup behavior, and portrait-only orientation should be reviewed before release.                                         |
| `android/app/src/main/res/values/strings.xml` | Android display name is `IN-OUT`.                                                                                                     |
| `ios/in_out.xcodeproj/project.pbxproj`        | iOS bundle identifier is `com.inout.app`; target/project names still follow the original RN template.                                 |
| `ios/in_out/Info.plist`                       | iOS display name, Google URL scheme, portrait-only orientation support, and font registration.                                         |
| `ios/in_out/PrivacyInfo.xcprivacy`            | Privacy manifest must match final data usage.                                                                                         |

## Architecture Hotspots

| Path                                        | Why It Matters                                                          |
| ------------------------------------------- | ----------------------------------------------------------------------- |
| `src/state/api.ts`                          | Defines RTK Query endpoints and cache tags.                             |
| `src/services/storage/localBaseQuery.ts`    | Local REST-like query implementation over the encrypted database store. |
| `src/services/storage/dataManagement.ts`    | CSV export/import and encrypted local backup/restore.                   |
| `src/services/storage/googleDriveBackup.ts` | Google Sign-In and encrypted Drive backup/restore.                      |
| `src/services/storage/appInitialization.ts` | Onboarding status, default seeding, migration helpers.                  |
| `src/utils/resetDatabase.ts`                | Direct AsyncStorage reset helper.                                       |

## Known Mismatches

- Some older docs mention files that do not exist anymore.
- PIN app lock is implemented; biometric support is intentionally not claimed until a native biometric package is wired in.
- Attachments are in the data model/spec but are not a production-ready feature.
- Google Drive setup still requires final device verification against real Android/iOS OAuth credentials.
- The app is intentionally portrait-only until a separate tablet/landscape UI pass is planned and tested.
