---
change_id: s1-05-offline-data
date: 2026-11-28
status: in-progress
owners: []
tags: [offline, cache, storage, mobile]
related_adrs: []
openspec_change: openspec/changes/archive/2026-11-28-s1-05-offline-data/
---

# Offline data

## Objective

Let the manager see the last numbers loaded, with the time they were fetched, when there is no connectivity (US-016, card S1-05), by delivering the cached-query function the indicator screens of sprints 2 and 3 will build on.

## Change made

- `src/shared/utils/fetch-with-cache.ts`: `fetchWithCache(key, request)` runs a read request and returns `{ data, fetchedAt, fresh }`. On success it stores the response with its receive time (a storage failure is swallowed) and returns it fresh. Only a connectivity failure or timeout (`HttpError.isNetworkError`) falls back to the stored copy, returned as not fresh with its original time; without a readable copy the original error is rethrown. Any other error is rethrown and leaves the copy untouched.
- `src/services/storage`: `cacheStorage` (`read`, `write`, `clearAll`) over `@react-native-async-storage/async-storage`, with the `offline-data:` key prefix, JSON with `fetchedAt` as an ISO string, and any unparsable or malformed value read as absent. `clearAll` removes only prefixed keys.
- `src/shared/utils/clear-cached-data.ts`: `clearCachedData()`, called by `useManagerSession` through `endLocalSession()` on every path that ends the local session (sign-out, `401` on restore, refused role on restore and on sign-in). A failure to clear never blocks the user.
- `test/setup.ts` registers the library's official Jest mock and empties it between tests.

## Resulting behavior

- A successful query returns fresh data with the time it was received and keeps that copy; a newer response replaces it.
- Without connectivity (or on timeout), the stored copy is returned as not fresh with its original time; copies are kept per key; an unreadable copy counts as absent.
- Without a copy and without connectivity, the call fails with the connectivity error.
- `401` and `500` answers are never masked by the copy, which stays stored.
- When the local session ends, all copies are removed and values stored outside the cached queries are untouched.

## Impact

- **Native build:** adds `@react-native-async-storage/async-storage` 2.2.0 (exact, matches the SDK's bundled native modules), a native module. A store build needs a **new native build**; it cannot ship as a JavaScript-only update. Expo Go already includes it. `app.json` is unchanged by this dependency.
- **UI and navigation:** none; no screen, banner or pull-to-refresh (consumed later by the indicator features).
- **API contract:** none of its own; it wraps any read request made through `src/services/http`.
- **Security and privacy:** copies are business data, not credentials, stored unencrypted in the app storage (browser storage on web) and removed when the session ends, so one user's data is not shown to the next on the same device. There is no expiry; the returned `fetchedAt` lets a screen state how old the data is.
- **Web:** copies live in browser storage; with no session they are unreachable and are removed on the next session end. CORS: testing on Expo web against a local backend requires adding the Expo web origin to the backend `CORS_ORIGINS`.
- **Out of scope by decision (João):** the Expo SDK patch versions published after this work started are upgraded in a separate chore pull request.
- **Decisions by João that shaped it:** reject with the connectivity error when there is no copy (success always carries data); `AsyncStorage` over `expo-sqlite` and `expo-file-system`; remove copies on sign-out instead of scoping them per user; keep `fetchWithCache` in `src/shared/utils` as named by the card.

## Validations executed

Run on 2026-11-28 with Node 22 (the repository asks for Node 24); the commands cover both S1-05 changes.

- `corepack pnpm format:check`: `All matched files use Prettier code style!`
- `corepack pnpm verify` (exit 0): `typecheck` and `lint` clean; Jest `Test Suites: 12 passed, 12 total`, `Tests: 92 passed, 92 total`; `test:tooling` `# pass 18`, `# fail 0`; `openspec validate --all --strict` `✓ change/s1-05-offline-data`; `skills:check` ok.
- `corepack pnpm test:coverage`: 92 passed; all files 94.89% statements, 89.8% branches, 91.8% functions, 98.51% lines; `services/storage` 90.9% / 84.61% / 100% / 100%; `shared/utils` 96% / 88.23% / 85.71% / 100%.
- `corepack pnpm build`: `Exported: dist`, `Static routes (3)`.
- `corepack pnpm run doctor`: 20/21 on the first run, failing only on SDK patch versions published after the work began and left to a separate chore pull request by decision of João (19/21 on a later run without network for the bundled-modules list, plus pre-existing React Native Directory notices on `@react-native-masked-view/masked-view` and `expo-modules-core`). Installing the new dependency introduced no failure of its own.
- **Manual evidence:** the function has no screen, so nothing demonstrates the cache on a device; its evidence is the automated tests. The manual check of `docs/changes/s1-05-manager-app-access.md` covered reopening offline (backend stopped, not airplane mode), which exercises the session restore, not this cache. The recorded GIF shows sign-in and sign-out only.
- Later change `s1-05-session-hardening` stops queries in flight from storing data after the session ends; the counts above predate it.

## Related artifacts

- Proposal: `openspec/changes/archive/2026-11-28-s1-05-offline-data/proposal.md`
- Specification: `openspec/specs/offline-data/spec.md` (delta: `openspec/changes/archive/2026-11-28-s1-05-offline-data/specs/offline-data/spec.md`)
- Design: `openspec/changes/archive/2026-11-28-s1-05-offline-data/design.md`
- Tasks: `openspec/changes/archive/2026-11-28-s1-05-offline-data/tasks.md`
- Related changes: `docs/changes/s1-05-manager-app-access.md`, `docs/changes/s1-05-session-hardening.md`
- ADRs: none; see the evaluation below. Related: [ADR-0001](../adr/0001-session-credential-boundary.md) (single path that ends the local session).

## Usage

```ts
const result = await fetchWithCache("dashboard:week", () =>
  httpClient.get<Dashboard>("/api/v1/dashboard", { credential }),
);
// result.fresh === false means the copy fetched at result.fetchedAt was returned.
```

Use a stable key per query. `clearCachedData()` is called by the auth lifecycle; features do not call it.

## Implementation notes

- ADR evaluation: `Not applicable` (João, 2026-11-28). The change adds a read-only cache with a fallback rule (only connectivity failures use the copy; server answers are never masked) and a prefixed AsyncStorage boundary. It shares no data contract outside the app, introduces no security invariant beyond removing copies when the session ends (already part of ADR-0001), and is reversible without migration; choosing AsyncStorage over `expo-sqlite` or `expo-file-system` is an implementation choice. The trade-off (unencrypted copies, no expiry) is recorded in `design.md`.
