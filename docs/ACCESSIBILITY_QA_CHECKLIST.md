# Accessibility QA Checklist

Last updated: 2026-05-06.

## Current Local Improvements

- Shared `Button`, `Card`, `Chip`, `GradientHeader`, `Input`,
  `ConfirmationModal`, `AlertModal`, and floating action buttons expose button
  roles, labels, and selected/disabled state where applicable.
- Core transaction, budget, and dashboard touch targets have explicit labels for
  filter, share, period navigation, create, and transaction-opening actions.

## Manual Screen Reader Pass

Run with TalkBack on Android and VoiceOver on iOS:

1. Onboarding: currency selection, account selection, balance entry, back/next.
2. Dashboard: summary cards, trend chart fallback text, recent transactions.
3. Transactions: search, filters, list rows, edit/delete actions, detail/share.
4. Add/Edit Transaction: type switch, account/category pickers, date, amount.
5. Budgets: period navigation, create/edit/delete, progress values.
6. Reports: period controls, custom comparison, export buttons.
7. Settings: account/category management, app lock, local backup, cloud backup.

## Pass Criteria

- Every interactive control announces a useful label and role.
- Disabled/loading controls announce disabled or loading state.
- Deletion flows announce destructive intent before confirmation.
- Dynamic text at larger font settings does not truncate critical values.
- Color is not the only signal for income, expense, warning, or destructive
  actions.
