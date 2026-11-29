## Why

Fernanda opens the app between customer visits, often without connectivity. US-016 requires that, without internet, she sees a no-connection message and, when available, the last numbers loaded with the time they were fetched. The indicator screens arrive in sprints 2 and 3; card S1-05 asks for the cached-query function now, so that Benjamim and Gabriel can build those screens on a tested contract.

## What Changes

- A cached-query function for read-only data: with connectivity it fetches, stores the response with its fetch time and returns it as fresh; on a connectivity failure or timeout it returns the stored copy with its fetch time, marked as not fresh.
- Without a stored copy and without connectivity, the original connectivity error is propagated.
- HTTP errors (`4xx`, `5xx`) are propagated and never replaced by the stored copy.
- All cached data is removed whenever the local session ends (sign-out, expired session, refused role).
- New dependency `@react-native-async-storage/async-storage`, installed with `pnpm exec expo install`.

Non-goals:

- Any screen, offline banner or pull-to-refresh: the indicator features consume the function later.
- Cache expiry by age, size limits, background refresh, or caching writes.
- Detecting connectivity through a separate network-state dependency.
- Caching the session credential (owned by change `s1-05-manager-app-access`).

## Capabilities

### New Capabilities

- `offline-data`: last-known copies of read-only portal data, available without connectivity with the time they were fetched, and discarded when the session ends.

### Modified Capabilities

None. The removal on session end is specified in `offline-data`; `auth` keeps its requirements and only triggers it.

## Impact

- **Code:** `src/shared/utils/fetch-with-cache.ts` (path named by the card), a storage boundary in `src/services/storage/`, a fake in the Jest setup, and a call from the `auth` session lifecycle when the local session ends.
- **API contract:** none of its own; it wraps any read request made through `src/services/http`.
- **Navigation and deep links:** not applicable; no screen changes.
- **Environment:** not applicable; no new variable.
- **Security and privacy:** cached responses are business data, not credentials, stored unencrypted in the app's storage (browser storage on web); removing them when the session ends keeps one user's data from the next user of the same device.
- **Native build:** adds `@react-native-async-storage/async-storage`, a native module. It is available in Expo Go for development; a store build needs a **new native build**; this cannot ship as a JavaScript-only update.
- **Platform differences:** none in behavior; on web the copies live in browser storage.
- **Accessibility:** not applicable; no user interface.
- **Documentation:** `docs/changes/s1-05-offline-data.md` at consolidation, and the ADR evaluation.
