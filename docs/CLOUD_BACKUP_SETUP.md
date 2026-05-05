# Google Drive Backup Status

Current status: implemented as a prototype, not production-ready.

The app contains Google Sign-In and Drive backup code in:

- `src/services/storage/googleDriveBackup.ts`
- `src/screens/settings/components/CloudBackupSettings.tsx`
- `src/services/storage/scheduledBackup.ts`

Before relying on this feature, verify it on a real Android device and a real
iOS device. The previous version of this doc claimed setup was complete, but
the current repo does not support that claim.

## Current Findings

- `googleDriveBackup.ts` configures Google Sign-In with a hard-coded web client
  ID and Drive file scope.
- The repo does not currently show `android/app/google-services.json`.
- Android debug signing now validates with `debug.keystore`.
- Release signing still requires secure `INOUT_RELEASE_*` Gradle properties or
  environment variables.
- Google Drive backups use JSON produced by `DataManagementService.backupAllData`.
- Backup/restore currently preserves only accounts, categories, transactions,
  and budgets.
- Backups are not encrypted before upload.

## Production Risks

| Risk | Impact |
| --- | --- |
| Unencrypted backup JSON | User financial data is readable in the backup file. |
| Split restore paths | Drive restore writes AsyncStorage directly and can leave RTK/local cache stale. |
| Lossy restore schema | Future collections such as attachments or metadata can be dropped. |
| Stale setup docs | Google/Firebase console setup may not match current package/signing config. |
| Missing iOS URL scheme | Google Sign-In may fail on iOS until URL schemes are configured. |

## Required Before Release

1. Fix Android signing/build configuration.
2. Decide whether Drive backups must be encrypted. For financial data, encryption
   is strongly recommended.
3. Move backup/restore through the same versioned storage service used by local
   import/restore.
4. Preserve the full database shape and schema version during backup/restore.
5. Add restore tests for valid backup, old backup, invalid backup, and cancelled
   restore.
6. Confirm Android Google setup with final package name and signing fingerprints.
7. Confirm iOS Google setup with final bundle ID and URL scheme.
8. Update privacy policy and store privacy answers to match actual backup data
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
- Upload a backup.
- List app-created backups.
- Restore a backup.
- Restart the app and verify restored data is still visible.
- Add a transaction after restore and verify it does not overwrite restored data.
- Sign out and sign in again.

## Privacy Note

Do not ship Google Drive backup while it uploads plaintext financial data unless
that behavior is intentional, disclosed, and accepted. Prefer encrypting the
backup before upload.
