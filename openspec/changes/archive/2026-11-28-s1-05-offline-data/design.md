## Context

See `proposal.md` (Why) for motivation and `specs/offline-data/spec.md` for the required behavior.

- `src/services/http/client.ts` throws `HttpError`; `isNetworkError` (`status 0`) covers both an unreachable server and the client timeout. Every other failure carries the HTTP status.
- Change `s1-05-manager-app-access` adds `src/services/session` and the `useManagerSession` lifecycle in `src/features/auth`, with three paths that end the local session: sign-out, `401` on restore, and refused role. This change depends on it and is implemented after it, on the same branch.
- No general-purpose storage exists. The card names `src/shared/utils/fetch-with-cache.ts`.

## Goals / Non-Goals

**Goals:**

- A small, typed function that any feature can call around a read request, testable with the existing `fetch` mock and a fake clock.
- A storage boundary that can remove only cached entries.

**Non-Goals:**

- A data-fetching library or a React hook; the indicator features decide how to expose loading and refresh states.
- Expiry, size control, or cache warming.

## Decisions

### D1. Function contract

```ts
type CachedResult<T> = { data: T; fetchedAt: Date; fresh: boolean };

function fetchWithCache<T>(
  key: string,
  request: () => Promise<T>,
): Promise<CachedResult<T>>;
```

The caller passes a stable `key` per query (for example `"dashboard:week"`) and the request, usually a feature service call through `httpClient`. The function never calls `fetch` itself (R5) and lives in `src/shared/utils/` as named by the card.
On success it writes `{ data, fetchedAt }` and returns `fresh: true`. On `HttpError` with `isNetworkError` it reads the copy; present → `fresh: false` with the stored time; absent or unreadable → rethrows the original error. Any other error is rethrown and the copy is left untouched.
_Rejected:_ the function receiving a URL and calling `httpClient` itself — it would need to know about credentials and options that belong to each feature service. _Rejected:_ resolving with `data: null` when there is no copy — decided by João: reject with the connectivity error, so success always carries data.

### D2. Storage boundary in `src/services/storage`

`src/services/storage/cache-storage.ts` wraps `@react-native-async-storage/async-storage` with `read(key)`, `write(key, value)` and `clearAll()`. Every key is prefixed with `offline-data:`; `clearAll()` lists keys and removes only the prefixed ones (spec: Other data is kept). Values are JSON with `fetchedAt` as an ISO string; parse failures read as absent. Write failures are swallowed by `fetchWithCache` (spec: Storage failure).
_Rejected:_ `expo-sqlite` key-value store and `expo-file-system` — heavier or without equivalent web behavior; decided by João. _Rejected:_ `AsyncStorage.clear()` — would wipe unrelated values from other libraries.

### D3. Removal when the session ends

`src/shared/utils` exports `clearCachedData()`, which calls `clearAll()`. The `auth` lifecycle calls it on every path that ends the local session: sign-out (before or regardless of the server answer), `401` on restore and refused role. A failure to clear is ignored so it never blocks sign-out. `auth` importing from `src/shared` respects R2–R4.
_Rejected:_ scoping keys per user and keeping copies — decided by João: remove on sign-out to avoid showing one user's data to the next.

### D4. Time source

`fetchedAt` comes from `new Date()` at the moment the response is received. Tests control it with Jest modern fake timers (`jest.setSystemTime`), so no clock abstraction is added.

### D5. Tests

- `src/shared/utils/__tests__/fetch-with-cache.test.ts`: the request is a real `httpClient` call with `fetch` faked by `@test/mocks/http`; AsyncStorage uses the library's official Jest mock, registered in `test/setup.ts`. Covers every scenario, including the fallback after a successful query (card requirement).
- `src/services/storage/__tests__/`: prefixing and selective clearing.
- `src/features/auth/__tests__/`: copies removed on sign-out (also without connectivity), on `401` restore and on refused role.

## Risks / Trade-offs

- [Unencrypted business data on the device] → It is read-only commercial data, not credentials; it is removed when the session ends. Encryption at rest is a later decision if the client asks.
- [No expiry] → A copy can be old; the returned `fetchedAt` lets the screen say how old (US-016). An age limit can be added without changing the contract.
- [Web storage persists while the web credential does not] → Harmless: without a session the copies are unreachable and are removed on the next session end.
- [Order dependency on the access change] → Implemented after `s1-05-manager-app-access`; the auth test files gain scenarios, not rewrites.

## Migration Plan

1. Install `@react-native-async-storage/async-storage` with `pnpm exec expo install`, pinned exactly; run `pnpm run doctor`.
2. Release requires a new native build; Expo Go already includes the module.
3. Rollback: revert; stored copies are ignored by an older build.
