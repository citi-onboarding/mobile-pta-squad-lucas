## Why

Fernanda checks the commercial team between customer visits, often without connectivity. US-016 requires that, from the home, she opens the customers at risk of churn and sees customer, seller, risk band and main reason, refreshes them from the portal backend (never the ERP, RN-14), and, without internet, still sees the last list with the time it was fetched. The churn-risk list endpoint exists since S3-01 (backend PR #34) and the cached query since S1-05, so card S3-06 closes the app.

## What Changes

- A churn-risk list for the signed-in manager, read from `GET /api/v1/churn-risk` with the session credential, keeping the server order (highest probability first). Each row shows customer, seller ("Sem vendedor" when none), the band as a text label and the main reason. The calculation date appears at the top, and a row repeats its own date when it differs (RN-20). Each row also shows the customer's last purchase date, when there is one, as in the prototype.
- Pull-to-refresh and a refresh button at the right of the screen header query the portal backend again (team decision, WD of 2026-12-07: the button, keeping the gesture too). The button spins and is disabled while a query runs.
- Without connectivity or on timeout, the last fetched list is shown with "Sem conexão. Mostrando dados de [hora]" (`HH:mm` when fetched today, `dd/MM às HH:mm` otherwise). Without a stored list, an error with "Tentar novamente".
- Loading, empty ("no risk", "not calculated yet") and error states. A failed refresh keeps the list on screen with an error notice.
- The current home gains a "Clientes em risco" action that opens the list; the system back action returns to the home. This action is temporary: the S3-03 home card replaces it.
- A `401` answer to any portal data query ends the local session exactly as an expired session does on reopening (credential, identity and cached copies removed; sign-in with "Sua sessão expirou. Entre novamente.").

Non-goals:

- Home indicators (weekly revenue, overdue customers, risk counters) and the home card: S3-03.
- Seller and segment filters, outreach contact (`POST`/`DELETE .../contacted`), probability and 12-month revenue display.
- Alerts (US-017), a tab bar, push notifications, background refresh, and connectivity detection through a network-state dependency.
- Any change to the backend contract.

## Capabilities

### New Capabilities

- `churn-risk`: the manager's list of customers at high or medium churn risk, with refresh, offline fallback and calculation dates.

### Modified Capabilities

- `auth`: a portal data query answered with `401` ends the local session with the expired-session outcome, not only the session check on reopening.

## Impact

- **Code:** new feature `src/features/churn-risk` (service, hook, list, tests); a shared `RefreshButton` in `src/shared/components` for the header refresh of this and the other mobile screens of the sprint; route `src/app/churn-risk.tsx`; `src/app/_layout.tsx` moves from `Slot` to a stack; a session-rejected signal in `src/services/session` consumed by `useManagerSession`; a "Clientes em risco" action on the auth home.
- **API contract:** consumes `GET /api/v1/churn-risk` (S3-01) unchanged; only `items[].customerId`, `customerName`, `seller`, `band`, `mainReason`, `calculatedAt`, `lastPurchaseDate` and the top-level `calculatedAt` are read. A response outside that shape is an error.
- **Navigation and deep links:** new route `/churn-risk`, reachable from the home; without a session it leads to sign-in. Android and web back return to the home.
- **Environment:** not applicable; uses the existing `EXPO_PUBLIC_API_URL`.
- **Security and privacy:** the list (customer and seller names) is cached unencrypted in app storage, like any cached query, and removed when the session ends, including a `401` from this list.
- **Native build:** not needed; JavaScript only. `expo-router` stacks are already installed; no new dependency, config plugin or permission.
- **Platform differences:** none in behavior; the header button refreshes on every platform, and pull-to-refresh adds the touch gesture on Android and iOS.
- **Accessibility:** band identified by text, not only color (colors from `tokens.json`); the offline and error notices are announced; actions carry role and label, and the refresh button announces when it is busy; safe areas respected.
- **Documentation:** `docs/changes/s3-06-churn-risk.md` at consolidation, with the ADR evaluation.
