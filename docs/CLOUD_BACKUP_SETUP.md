# Google Drive Backup Status

Current status: encrypted backup upload/restore is implemented with
passphrase-protected portable backups. Native Google OAuth still needs final
device verification.

The app contains Google Sign-In and Drive backup code in:

- `src/services/storage/googleDriveBackup.ts`
- `src/screens/settings/components/CloudBackupSettings.tsx`
- `src/services/storage/scheduledBackup.ts`
- `src/services/security/appSecurity.ts`

Before relying on this feature, verify it on a real Android device and a real
iOS device. The previous version of this doc claimed setup was complete, but
the current repo does not support that claim.

Use `docs/DEVICE_QA_CHECKLIST.md` as the source of truth for the release-blocking
Android/iOS Drive backup verification pass.

## Current Findings

- Google Sign-In uses `GOOGLE_SIGN_IN_CONFIG` from `src/utils/env.ts` for the
  web/iOS client IDs and Drive file scope.
- Current package/bundle IDs are `com.inout.app` on Android and iOS.
- The current Drive API flow does not use Firebase, so
  `android/app/google-services.json` is not required by this repo.
- Android debug signing now validates with `debug.keystore`.
- Release signing still requires secure `INOUT_RELEASE_*` Gradle properties or
  environment variables.
- Google Drive backups use encrypted JSON produced by
  `DataManagementService.backupAllData`.
- Manual local and Drive backups use a user passphrase so the backup can be
  restored after reinstall or on another device.
- Automatic Drive backups require a saved backup passphrase stored in the native
  keychain/keystore through `react-native-keychain`.
- Backup/restore now routes through the shared local database service and
  preserves extended database collections such as attachments, recurring rules,
  and transaction templates.
- Restore accepts encrypted backups and legacy plaintext backup JSON.

## Production Risks

| Risk                        | Impact                                                                                                          |
| --------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Forgotten backup passphrase | Passphrase-protected backups cannot be recovered if the user forgets the passphrase.                            |
| Restore validation gaps     | Restore has basic shape validation; migration/version compatibility still needs stronger tests for old backups. |
| OAuth client mismatch       | Google/Firebase console setup may not match current package/bundle IDs and signing config.                      |
| Device-only validation      | OAuth, Drive upload, and Drive restore still require real Android/iOS device testing.                           |

## Required Before Release

1. Verify release signing values are present in secure local/CI configuration.
2. Confirm the final Google OAuth clients for Android and iOS with release
   package/bundle IDs and signing fingerprints.
3. Add stronger migration handling for old backup versions.
4. Add restore tests for valid backup, old backup, invalid backup, and cancelled
   restore.
5. Confirm Android Google setup with final package name and signing fingerprints.
6. Confirm iOS Google setup with final bundle ID, iOS client ID, and URL scheme.
7. Update privacy policy and store privacy answers to match actual backup data
   behavior.

## Manual Verification Checklist

Android:

```powershell
cd android
.\gradlew.bat :app:validateSigningDebug --console=plain --stacktrace
cd ..
npm run android
```

iOS:

```bash
cd ios
pod install
cd ..
npm run ios
```

Feature checks:

- Sign in with Google.
- Upload a passphrase-protected encrypted backup.
- List app-created backups.
- Restore a backup with the correct passphrase.
- Confirm wrong passphrase is rejected with a clear error.
- Restart the app and verify restored data is still visible.
- Add a transaction after restore and verify it does not overwrite restored data.
- Sign out and sign in again.

## Privacy Note

Google Drive uploads are no longer plaintext JSON. Store disclosures and the
privacy policy still need to say that encrypted financial backups can be stored
in the user's Google Drive and that recovery depends on the user's backup
passphrase.
