# Store Release Checklist

Last updated: 2026-05-06.

## App Identity

| Item | Current Value | Status |
| --- | --- | --- |
| Display name | `IN-OUT` | Ready for review |
| Android application ID | `com.inout.app` | Ready for review |
| iOS bundle ID | `com.inout.app` | Ready for review |
| Supported orientation | Portrait only | Ready for review |
| Local/offline mode | Primary data mode | Ready for disclosure |

## Assets

| Item | Path / Owner | Status |
| --- | --- | --- |
| Source app icon | `assets/icon-source.png` | Present |
| Android launcher icons | `android/app/src/main/res/mipmap-*` | Generated 2026-05-06 |
| iOS app icons | `ios/in_out/Images.xcassets/AppIcon.appiconset/` | Generated 2026-05-06 |
| In-app icon | `src/assets/app-icon.png` | Generated 2026-05-06 |
| Splash screen | `ios/in_out/LaunchScreen.storyboard`, app startup UI | In-app branding refreshed; needs device visual QA |
| Store screenshots | App Store Connect / Play Console | Blocked until device screenshots |

## Privacy And Store Disclosure Draft

Use this as a technical source for final store/privacy wording:

- Financial data is stored locally on the device.
- The local app database is encrypted before being written to AsyncStorage.
- Manual local backups and Google Drive backups are encrypted with a
  user-provided passphrase.
- Google Drive backup is optional and uploads encrypted backup files to the
  user's own Google Drive.
- The app does not operate a backend for financial transaction storage.
- The app uses Google Sign-In only for the optional Drive backup feature.
- A forgotten backup passphrase cannot be recovered by the app.

Final privacy policy text still needs owner/legal approval before store
submission.

## Store Listing Draft

Short description:

```text
Track income, expenses, transfers, budgets, and reports privately in offline-first mode.
```

Long description:

```text
IN-OUT is a personal finance tracker for managing income, expenses, transfers,
accounts, category budgets, reports, and encrypted backups. Your financial
history is stored locally by default, with optional passphrase-protected backup
and restore through local files or Google Drive.
```

## Release Gate

- Complete `docs/DEVICE_QA_CHECKLIST.md` on Android and iOS.
- Capture final screenshots from the same build intended for submission.
- Confirm privacy policy and store privacy answers match the exact release
  behavior.
- Confirm release signing and Google OAuth clients use final production values.
