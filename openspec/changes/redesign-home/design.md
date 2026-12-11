## Context

Início is `SummarySection` of S3-03, mounted by the manager screen through a render slot (R1, R2) with the session credential and an `onUnauthorized` callback. Since then the app gained the frame, `useSessionQuery` (ADR-0003) and the plug pull, and Risco and Avisos already use them. The previous commits of this branch left the S3-03 data hook, its flat colour tokens and its credential plumbing in place on purpose, so that this change replaces them. The visual reference is the home accepted in the preview (`.design-mobile`, 2026-12-10) with the revenue card of option A.

## Goals / Non-Goals

**Goals:**

- Início reads its data the way Risco and Avisos do: no credential in the screen, one place that ends the session on `401`.
- The chart and the week selector never add a request that the cache cannot answer offline.

**Non-Goals:**

- A new endpoint for the 8 weeks (the portal already answers one week per request).
- Moving the weekly-revenue reads into the shared query hook (its key is fixed per mount; see below).

## Decisions

### The summary goes through `useSessionQuery`

`useDashboardSummary` becomes a wrapper over `useSessionQuery("dashboard-summary", getSummary, failure)`, as the churn-risk list is. The states (loading, failed, ready with `fresh` and `refreshError`, quiet refresh on returning to the tab, clearing on sign-out) come from it. A `401` reports the rejected session, which the session hook already turns into the sign-in screen with the expiration notice, so `expireSession`, `credential` and `onUnauthorized` have no reader left and leave the session hook, the manager screen's slot and the route.

- Rejected: keeping the S3-03 hook and only deleting the callbacks (it would keep a second implementation of loading, offline and `401` that must stay in step with the shared one).

### Past and history weeks use a small hook beside it

`useSessionQuery` binds one key per mount, while the selected week changes and the chart reads seven weeks at once. A feature hook reads the stored credential at request time (`sessionStore`), calls `getWeeklyRevenue` (offline cache included) and reports a `401` through `reportSessionRejected`. The selected week and the history reload when the summary is refreshed, and a week that fails keeps its last copy or reads as "sem dados".

- Rejected: one `useSessionQuery` per week (the hook cannot take a new key without remounting, and seven instances would each subscribe to the session signals).
- Rejected: asking the portal for the 8 weeks in one call (no such endpoint; backend out of scope).

### A summary hook per concern, the screen only renders

The screen receives the selected week, the figures and the intents (`selectWeek`, `refresh`, `retry`). The entrance clock (`use-intro`), the count-up and the bar fills are one hook file; with reduced motion they start at their final value.

### Chart interaction does not change the shown week

The reading is local state of the chart: touching or dragging picks a bar and shows the balloon; the selection stays in the card. Pan takes over only after a horizontal move, so scrolling the home and pulling to refresh still work from the chart.

### Tokens

The flat tokens of S3-03 are removed once nothing reads them; the revenue card uses the theme tokens of the frame. `homeMuted` stays, because the light card uses it.

## Risks / Trade-offs

- [Seven extra requests when Início opens] → they run in parallel, answer from the offline cache when the network is down, and a failing week only turns into a gap.
- [Entrance animation state is module-level] → it resets on sign-out and on a rejected session, as the tabs' data does.
- [Tests must wait for animated counters] → the figure carries the real total as its accessible name, and tests read that instead of the counting text.

## Migration Plan

JavaScript only. Rollback is reverting the change; the offline cache keys of S3-03 (`dashboard:summary`, `dashboard:weekly-revenue:<week>`) are unchanged, so existing copies stay readable. `s3-03-app-home-numbers` is archived after this change, which then modifies the `summary` capability it creates.
