## Context

The app has one route (`src/app/index.tsx` renders `ManagerApp` under a `Slot`). `useManagerSession` in `src/features/auth` owns the session lifecycle: it restores and verifies the stored session, ends it on `401` at reopening (`endLocalSession`: secure store and cached copies) and shows the expired message. `fetchWithCache` (`src/shared/utils`) already returns `{ data, fetchedAt, fresh }` and falls back to the stored copy only on connectivity failures and timeouts. The backend contract is `GET /api/v1/churn-risk` from S3-01 (backend PR #34, still open), callable by `MANAGER` with a Bearer credential. Motivation: see proposal.md.

## Goals / Non-Goals

**Goals:**

- A `churn-risk` feature that respects R1–R7: route in `src/app`, screen, hook and service in the feature, network only through `httpClient`.
- One owner for ending a session: the auth hook, even when the `401` comes from another feature.
- Navigation that later S3-03 work can extend (the home card) without reshaping the layout again.

**Non-Goals:**

- A shared session context or global data store.
- Moving existing auth texts or helpers to `src/shared` beyond what this change needs.

## Decisions

### D1. Stack navigation in the root layout

`src/app/_layout.tsx` renders an expo-router `Stack` instead of `Slot`. The index screen hides the header (it keeps its current look); `churn-risk` shows a native header titled "Clientes em risco" with the back action. Android back and the browser back return to the home.

Rejected: keeping `Slot` with a manual "Voltar" button — no platform back gesture on Android, and S3-03 would have to replace it anyway.

### D2. Session-rejected signal in `src/services/session`

`src/services/session` exposes a tiny publish/subscribe pair: `reportSessionRejected()` and `onSessionRejected(listener)` returning an unsubscribe function. `useManagerSession` subscribes while mounted; when the state is `signedIn`, it ends the local session (`endLocalSession`, which also clears cached copies), ignores any check in flight (same counter used by sign-out) and moves to `signedOut` with `messages.expired`. Otherwise it ignores the signal. The churn-risk hook reports the signal on `401` and the screen returns to `/`, removing the list from history.

Rejected: (b) the churn feature clears the secure store and cache itself — duplicates the S1-05 rule and leaves the auth hook showing a home whose session no longer exists; (c) only navigating to `/` — the home stays mounted under the stack, so no check runs again. The signal lives in `src/services` because R2 forbids feature-to-feature imports and R4 lets both features depend on services.

### D3. Credential read from the session store

The churn-risk hook reads the credential with `sessionStore.load()` before each request. No stored session (deep link or web reload) renders a redirect to `/`, where the existing sign-in flow takes over, and no request is sent.

Rejected: a React context exposing the session from the auth feature — it would need a provider in `src/providers` that imports a feature (R4) or a new shared session layer, larger than this card.

### D4. Service validates before caching

`getChurnRisk(credential)` calls `fetchWithCache("churn-risk", request)`, where `request` calls `httpClient.get("/api/v1/churn-risk", { credential })` and validates the body with a guard that reads only the fields the screen uses (including `lastPurchaseDate`, a date string or `null`). An invalid body throws inside `request`, so it is neither cached nor masked by an older copy (`fetchWithCache` rethrows non-network errors). The service returns the translated list (`items`, `calculatedAt`) plus `fetchedAt` and `fresh`.

### D5. Hook state

`useChurnRisk` keeps one of: `loading`, `failed` (reason), `ready` (list, `fetchedAt`, `fresh`, `refreshing`, `refreshError`). The first load and "Tentar novamente" go through `loading`; a pull-to-refresh keeps `ready` with `refreshing: true`. A refresh failure keeps the list and sets `refreshError` (D5 follows João's decision); a connectivity failure is not a failure here, because `fetchWithCache` returns the stored copy with `fresh: false`, which drives the offline notice. `401` reports the session signal instead of showing an error. Failure reasons: connectivity or timeout without copy → the network text; anything else → the server text, both copied from the S1-05 wording in the feature's `messages.ts` (R2 forbids importing them from auth).

### D6. Dates in the device time zone, formatted by hand

`calculatedAt` (ISO instant) and `fetchedAt` (Date) are formatted with local `getDate`/`getMonth`/`getHours` and zero padding: `dd/MM/yyyy` for calculation dates; `HH:mm` or `dd/MM às HH:mm` for the offline notice, comparing the local calendar day with the current time. Manual formatting avoids depending on Hermes `Intl` locale data. `lastPurchaseDate` is a calendar date (`YYYY-MM-DD`), not an instant: it is formatted by splitting the string, because `new Date("2026-09-23")` is UTC midnight and would show the previous day in Recife. Tests build instants from local date parts, so they hold in any CI time zone.

### D7. Rendering

The list is a `FlatList` keyed by `customerId` with a `RefreshControl`, inside the safe area. The band label is text with `text-danger` (`HIGH`) or `text-warning` (`MEDIUM`) and a border of the same token — never color alone (R6, accessibility). Offline and refresh-error notices sit in a container that is always mounted with `accessibilityLiveRegion="polite"`, as the auth home does. The home gets a secondary `Button` "Clientes em risco" that calls `router.push("/churn-risk")`; the auth feature knows only the route path, not the churn-risk feature.

### D9. Header refresh button (team decision, WD of 2026-12-07)

The screen sets `headerRight` through `<Stack.Screen options>` rendered by `ChurnRiskList`, so the route file keeps no logic (R1). The button is a shared `RefreshButton` in `src/shared/components` (props `onPress`, `busy`, `accessibilityLabel`), because the decision covers the other mobile screens of the sprint and R2 forbids sharing it from a feature. Its icon is a circular arrow drawn with `react-native-svg` (already a dependency) in the `brand` token color; it rotates with `Animated` while `busy`. While busy it is disabled with `accessibilityState: { disabled, busy }`, so a press during a request is ignored. The hook exposes one `busy` value: `loading`, or `ready` with `refreshing`. In `ready` the button calls `refresh` (same path as the pull, D5); in `failed` it calls `retry`. The 44 px target comes from padding and `hitSlop`.

### D8. Tests at the boundary

Service and hook behavior are tested through the rendered list with `@test/mocks/http`. Navigation and the session signal are tested with `expo-router/testing-library`'s `renderRouter`, mounting `ManagerApp` at `index` and the churn-risk screen at `churn-risk` under a `Stack`, so the real stack, back action and redirect are exercised without touching `src/app` files under test.

## Risks / Trade-offs

- [S3-01 is not merged; its contract may change in review] → the guard reads only seven fields; manual checks run against the backend branch `S3-01-churn-risk-list` with seed data (no ERP key).
- [The list request may answer `401` after the manager left the list] → the auth hook ignores the signal unless signed in; ending an already ended session is harmless.
- [The native header is not a text node under Jest] → the tests find the button by its role and label inside the rendered header; if the native-stack mock does not render `headerRight`, the tests fall back to the props of the header subview, as they already do for the title.
- [S3-03 also edits the home] → the "Clientes em risco" button is one isolated element, replaced by the card; conflicts are limited to `home.tsx`.
- [Customer and seller names stored unencrypted] → same policy as every cached query (S1-05), removed with the session, including a `401` from this list.

## Migration Plan

JavaScript only; no new native build, dependency, permission or environment variable. Rollback is reverting the change.
