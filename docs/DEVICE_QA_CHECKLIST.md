# Device QA Checklist

Last updated: 2026-05-06.

These checks require real Android and iOS devices or store-equivalent test
environments. They cannot be closed by TypeScript/Jest alone.

## Build Smoke

Android:

```powershell
cd android
.\gradlew.bat :app:validateSigningDebug --console=plain --stacktrace
.\gradlew.bat :app:assembleDebug --console=plain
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

## Export And Share

Run on Android and iOS:

1. Create at least one income, expense, transfer, budget, and category.
2. Export transaction CSV from Backup settings.
3. Export full encrypted backup with a passphrase.
4. Export report CSV and report HTML/PDF handoff from Reports.
5. Share each export to Files/Drive/another app.
6. Open the shared CSV/report/backup from the destination.
7. Restore the encrypted backup with the correct passphrase.
8. Confirm a wrong passphrase is rejected with a clear message.
9. Restart the app and verify restored data remains visible.

## Google Drive Backup

Run on Android and iOS with final OAuth clients:

1. Sign in with Google.
2. Create a manual passphrase-protected Drive backup.
3. List app-created backup files.
4. Restore with the correct passphrase.
5. Confirm wrong passphrase handling.
6. Enable scheduled Drive backup with a saved passphrase.
7. Sign out and sign in again.
8. Verify release signing fingerprints are registered for Android.
9. Verify iOS bundle ID and URL scheme match the Google client.

## Orientation And Device Class

The app is intentionally portrait-only as of 2026-05-06.

- Android: `android:screenOrientation="portrait"`.
- iOS: `UISupportedInterfaceOrientations` contains portrait only.

Test on at least one compact phone and one large phone/tablet-size device in
portrait orientation before release.
