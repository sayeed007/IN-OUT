# App Icon Configuration

This document reflects the current `IN-OUT` icon pipeline as of 2026-05-06.

## Current Paths

| Purpose | Path |
| --- | --- |
| Source icon | `assets/icon-source.png` |
| Icon config | `icon-config.json` |
| Android launcher icons | `android/app/src/main/res/mipmap-*/ic_launcher*.png` |
| iOS app icon set | `ios/in_out/Images.xcassets/AppIcon.appiconset/` |
| React Native in-app icon asset | `src/assets/app-icon.png` |

## Commands

```powershell
npm run setup-icons
npm run generate-icons
node scripts/app-branding.js --status
```

`npm run setup-icons` installs Python Pillow if it is missing. The generator
uses `assets/icon-source.png` when present and writes all Android/iOS icon
sizes from that source.

## Store Requirements

- Keep the source icon at 1024x1024 or larger.
- Verify the generated iOS `Icon-1024.png` exists before App Store submission.
- Verify Android icons render on launcher, recents, and app settings screens.
- Re-run `npm run generate-icons` after changing `assets/icon-source.png` or
  `icon-config.json`.

## Current Verification

On 2026-05-06, `npm run setup-icons` installed Pillow and
`npm run generate-icons` generated Android and iOS launcher icons into the
current native asset paths.
