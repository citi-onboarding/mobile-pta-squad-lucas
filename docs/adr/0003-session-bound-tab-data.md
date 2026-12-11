---
title: ADR-0003
status: accepted
date: 2026-12-09
owners: [João]
tags: [mobile, session, offline, tabs, data]
supersedes: null
superseded_by: null
---

# 0003: Tabs read session data through one shared query that follows the session signals

## Context

With the frame of ADR-0002, the signed-in areas are tabs that stay mounted for the whole session. S3-06 gave the churn-risk list its own hook: loading, failure, refresh, offline copy, quiet refresh on focus, `401`, clearing on sign-out. `contract-alerts` needed the same for Avisos, plus one thing the churn-risk hook never had: a tab mounted before the manager signs in (Avisos, so its badge is ready) has to read as soon as a session exists. S3-03 (the home with portal figures) and later areas will read session data the same way. Copying the hook per feature would let the areas drift on details that matter for privacy (forgetting data when the session ends) and for the offline promise of US-016.

## Decision

- Every signed-in area that reads data needing the session uses `useSessionQuery(key, request, failure)` from `src/shared/hooks`, with a request that goes through `fetchWithCache` (offline-data).
- The query owns the states (`loading`, `signedOut`, `failed`, `ready` with `fresh`, `fetchedAt`, `refreshing`, `refreshError`), joins simultaneous refreshes into one request, refreshes quietly when its tab returns to view, reports a `401` through `reportSessionRejected`, keeps the last ready state per key while the session lasts, and forgets everything on `onSignedOut` and `onSessionRejected`.
- The auth feature announces the start of a session (`announceSignedIn`, sign-in or restore, verified or not) through `src/services/session`; a mounted query loads on it unless it already read with the same credential.
- A tab that must be ready at sign-in without a visit sets `lazy: false` on its `Tabs.Screen`; the frame already keeps unfocused tabs inert and hidden from assistive technology.
- Data that `src/shared` itself needs (the alert count read by the tab bar) lives in `src/shared/<domain>`, never in a feature (R4).

## Consequences

### Positive

- Every tab behaves the same on loading, offline, refresh, expired session and sign-out; the next area gets it by one call.
- No session data outlives the session in memory: forgetting is in one place.
- The badge is right at sign-in with one request, and the restore does not send it twice.

### Negative

- One more request at every sign-in for each eagerly mounted tab, whether or not it is opened.
- The query is generic, so a screen with a very different need (pagination, mutations) would need another tool rather than more options here.
- Module-level state (last ready per key, alert count) must be reset by the session signals; tests that simulate a new launch in the same process call `announceSignedOut()`.

## Alternatives considered

### One hook per feature, as in S3-06

Kept the features independent, but duplicated the session and offline rules in every area; the frame redesign had already flagged the duplication.

### A data library (React Query or similar)

Caching, deduplication and focus refetch out of the box, but a new dependency on top of `fetchWithCache` and the session signals, which would still be needed for offline copies and for forgetting on sign-out.

### Início or the frame reading the contracts for the badge

The home belongs to S3-03 and the frame is shared code; either would read data owned by another area (R2/R4) and the tab would read it again on its first visit.

## References

- `openspec/changes/contract-alerts/` (proposal, design, `alerts` spec).
- `docs/changes/contract-alerts.md`.
- ADR-0002 (signed-in frame), ADR-0001 (session credential boundary).
