# Google Drive Backup Status

Current status: encrypted backup upload/restore is implemented, but native
Google setup and backup key recovery still need production verification.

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
- Google Drive backups use encrypted JSON produced by
  `DataManagementService.backupAllData`.
- Backup/restore now routes through the shared local database service and
  preserves extended database collections such as attachments, recurring rules,
  and transaction templates.
- Restore accepts encrypted backups and legacy plaintext backup JSON.
- The current backup encryption secret is generated locally. A reinstall or new
  device cannot restore encrypted backups unless a key export/passphrase flow is
  added.

## Production Risks

| Risk | Impact |
| --- | --- |
| Backup key portability | Encrypted Drive backups are not yet portable across reinstall/device without a recovery/key export flow. |
| Restore validation gaps | Restore has basic shape validation; migration/version compatibility still needs stronger tests for old backups. |
| Stale setup docs | Google/Firebase console setup may not match current package/signing config. |
| Missing iOS URL scheme | Google Sign-In may fail on iOS until URL schemes are configured. |

## Required Before Release

1. Fix Android signing/build configuration.
2. Add a user-owned backup passphrase or key export/recovery flow.
3. Add stronger migration handling for old backup versions.
4. Add restore tests for valid backup, old backup, invalid backup, and cancelled
   restore.
5. Confirm Android Google setup with final package name and signing fingerprints.
6. Confirm iOS Google setup with final bundle ID and URL scheme.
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
- Upload an encrypted backup.
- List app-created backups.
- Restore a backup.
- Restart the app and verify restored data is still visible.
- Add a transaction after restore and verify it does not overwrite restored data.
- Sign out and sign in again.

## Privacy Note

Google Drive uploads are no longer plaintext JSON. Store disclosures and the
privacy policy still need to say that encrypted financial backups can be stored
in the user's Google Drive, and that recovery depends on the app's final backup
key/passphrase design.
