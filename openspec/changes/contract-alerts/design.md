## Context

After `redesign-app-frame`, the signed-in app is a `Tabs` navigator inside one frame (`src/shared/components/frame/`), with Início and Risco. Each screen publishes its title, action and active tab through `AppShell`. The churn-risk feature owns its own request hook (`use-churn-risk.ts`): loading, failure, refresh, offline copy through `fetchWithCache`, a quiet refresh when its tab returns to view, and clearing on `onSignedOut` / `onSessionRejected`. The preview (`.design-mobile`, accepted by João on 2026-12-09) has the Avisos tab working against a simulated server; this change carries it over test-first.

Constraints: R1–R7; the frame lives in `src/shared` and cannot import a feature (R4); the backend's `GET /api/v1/contracts` already answers the manager with the classification of each contract.

## Goals / Non-Goals

**Goals:**

- The badge is right after signing in without the manager visiting Avisos, with a single contracts request per sign-in.
- One way to read session-bound data for every tab, so Avisos and Risco behave the same on loading, failure, refresh, offline and sign-out.
- A detail sheet both Avisos and Risco can use.

**Non-Goals:**

- Background refresh while the app is closed, or push notifications.
- Moving the churn-risk screen to the new sheet (that is `redesign-churn-risk`).

## Decisions

### Contract-alert rules and the count live in `src/shared/contract-alerts`

The request, the response guard, the filter (`NOTICE_OVERDUE`, `NOTIFY_BY`), the priority order and the alert count sit in `src/shared/contract-alerts`. The count is a small external store (`useSyncExternalStore`) set by every successful read (fresh or offline copy) and cleared on `onSignedOut` and `onSessionRejected`; the frame's tab bar reads it with `useAlertCount()`.

- Rejected: the rules inside `src/features/alerts` (the tab bar, in `src/shared`, could not read the count — R4) and a count passed by props from the route (R1: no logic in `src/app`).
- Rejected: recomputing the classification on the device. The backend owns it (`status.kind`, `daysUntilDeadline`), as the web banner does; two calculations could disagree.

### Avisos mounts with the app and reads on "session started"

The route declares the Avisos tab with `lazy: false`, so it mounts with the navigator, before the first tab change. A new signal pair in `src/services/session`, `announceSignedIn()` / `onSignedIn()`, built on the existing `createSignal`, is emitted by the auth feature when a session starts (sign-in or restore). The session-bound query of a mounted tab loads on it; without it, a tab mounted while the sign-in form was shown would stay empty.

- Rejected: Início requesting the contracts (Início belongs to S3-03, and two features would read the same data — R2); a separate request in the frame (two requests per sign-in, one of them invisible to the tab).
- Trade-off: one more request at every sign-in, even if the manager never opens Avisos. Accepted: it is what the badge needs.

### `useSessionQuery` in `src/shared/hooks`

A generic hook takes a cache key, the request and the failure messages, and returns the states of the S3-06 hook (`loading`, `signedOut`, `failed`, `ready` with `fresh`, `fetchedAt`, `refreshing`, `refreshError`), `retry` and `refresh`. It loads on mount and on `onSignedIn`, refreshes quietly on focus after the first load, joins simultaneous refreshes into one request, keeps the last ready state per key for the session, reports a `401` through `reportSessionRejected`, and forgets everything on `onSignedOut` and `onSessionRejected`. Avisos uses it here; the churn-risk hook moves to it in the batch's Refactor, under its existing tests.

- Rejected: copying the churn-risk hook into the alerts feature (the frame redesign already noted the duplication).

### Own bottom sheet

`BottomSheet` and `SheetRow` in `src/shared/components`, built on React Native `Animated`, `Modal` and `react-native-gesture-handler` (already installed): dimmed backdrop, drag to close, "Fechar", tap outside, Android back and Esc through `onRequestClose`, focus on the title on native, its own `ThemeScope` because a `Modal` is a portal on web. With reduced motion it opens and closes without sliding.

- Rejected: `@gorhom/bottom-sheet` (a new dependency on Reanimated for two read-only sheets).

### Response guard

The whole list is rejected when any contract is outside the contract (missing field, unknown `status.kind`, date not `YYYY-MM-DD`), as the churn-risk list does: never a partial list.

## Risks / Trade-offs

- [The badge reads the cached copy when offline, so it may show an old count] → the Avisos screen shows the same copy with its fetch time; the badge follows the next successful read.
- [`lazy: false` mounts Avisos behind Início and its controls could be reached] → the frame already makes unfocused tabs inert on web and hidden from assistive technology.
- [Orders in finance stay unavailable for US-017] → the block says so and the pull request declares the backend dependency.

## Migration Plan

JavaScript only: no native build. Rollback is reverting the change; no stored data migrates (the cache key is new and lives under the existing prefix).
