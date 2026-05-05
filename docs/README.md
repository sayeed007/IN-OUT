# Documentation Index

This folder contains both current handoff docs and older planning/setup notes.
Do not assume every file here reflects the current code.

Last refreshed: 2026-05-06 after the accessibility, orientation, store asset,
and device QA tracking batch.

## Current Docs

| File | Status | Purpose |
| --- | --- | --- |
| `../README.md` | current | Main project handoff and production context. |
| `PRODUCTION_ISSUE_BOARD.md` | current | Source of truth for production blockers and progress. |
| `README.md` | current | This docs index. |
| `PROJECT_STRUCTURE.md` | refreshed | Concise current repository structure. |
| `CLOUD_BACKUP_SETUP.md` | refreshed | Current Google Drive backup status and risks. |
| `ACCESSIBILITY_QA_CHECKLIST.md` | current | Manual TalkBack/VoiceOver coverage for production accessibility review. |
| `DEVICE_QA_CHECKLIST.md` | current | Real-device export/share, Google Drive, build, and orientation QA checklist. |
| `STORE_RELEASE_CHECKLIST.md` | current | Store asset, listing, privacy disclosure, screenshot, and release gate checklist. |
| `APP_ICON_CONFIG.md` | refreshed | Current icon generation commands and active Android/iOS asset paths. |

## Historical Or Needs Verification

| File | Status | Notes |
| --- | --- | --- |
| `IncomeExpenseApp_Unified_Requirements.md` | historical product spec | Useful for product intent, but it includes features not fully implemented. |
| `app_folder_structure.md` | stale | Mentions paths/files that no longer match the repo. Use `PROJECT_STRUCTURE.md` instead. |
| `BRANDING_COMPLETE.md` | stale | Mentions old `FinanceApp` branding and generated files that may not match the current app. |
| `how_to_kill_running_port.md` | utility note | Still useful as a local dev note, not project architecture. |

## Removed Sensitive Files

| File | Status | Notes |
| --- | --- | --- |
| `financial_backup_2025-12-02.json` | removed | Real-looking backup data was removed from the worktree on 2026-05-05. Generated backup/export patterns are now ignored. Existing git history should still be treated as sensitive until it is rewritten or the repo remains private. |

## Fresh Chat Prompt

When starting a new chat with an agent, point it to:

```text
Read README.md, docs/README.md, and docs/PRODUCTION_ISSUE_BOARD.md first.
Pick one issue from the board, inspect current code before editing, keep the
patch scoped, run verification, and update the board.
```

## Maintenance Rule

When a doc becomes stale, either refresh it immediately or mark it historical in
this index. The README and issue board should remain short enough for a fresh
agent to understand the project without rereading the entire repository.
