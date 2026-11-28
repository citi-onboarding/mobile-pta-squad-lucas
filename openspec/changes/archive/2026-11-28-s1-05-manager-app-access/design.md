## Context

See `proposal.md` (Why) for motivation and `specs/auth/spec.md` for the required behavior.

Current state on `develop` (`6104d63`):

- The repository is the CITi template: `src/app/index.tsx` renders `ExampleScreen` from `src/features/example`, which fetches JSONPlaceholder. No spec exists under `openspec/specs/`.
- `src/services/http/client.ts` is the only `fetch` caller (R5). It prefixes `env.apiBaseUrl`, applies a 15 s timeout, parses JSON and throws `HttpError` (`status 0` for network failure or timeout). It has no notion of credentials.
- `src/config/env.ts` falls back to JSONPlaceholder when `EXPO_PUBLIC_API_URL` is unset; CI sets the variable explicitly.
- No storage dependency is installed. `test/setup.ts` fakes native modules; `test/mocks/http.ts` fakes `fetch`.
- `zod` exists only as a transitive dependency; it is not a direct dependency of the app.

Backend contract (branch `S1-04-auth-roles` of the backend, change `s1-04-user-authentication`, design D3, D5, D7, D10):

| Route                      | Auth   | Success                                                                 | Errors       |
| -------------------------- | ------ | ----------------------------------------------------------------------- | ------------ |
| `POST /api/v1/auth/login`  | none   | `200 { user, accessToken, tokenType: "Bearer" }` for `client: "mobile"` | `400`, `401` |
| `GET /api/v1/auth/me`      | Bearer | `200 user`                                                              | `401`        |
| `POST /api/v1/auth/logout` | Bearer | `204`                                                                   | `401`        |

`user = { id: uuid, name, email, role: SELLER | MANAGER | FINANCE | ADMIN, erpSellerName: string | null }`; `accessToken` is 43 base64url characters. A global rate limit can answer `429`. Sliding inactivity of 8 h is enforced by the server.

## Goals / Non-Goals

**Goals:**

- One feature, `src/features/auth`, that owns the session lifecycle and its screens, testable with the existing `fetch` mock and a fake for the secure store.
- A credential boundary under `src/services/` so that later features can make authenticated calls without importing `auth` (R2).
- No new dependency other than `expo-secure-store`.

**Non-Goals:**

- A navigation structure for future tabs; sprint 2 introduces routes when there is more than one internal destination.
- A global authenticated client that renews or retries automatically.
- Sharing the identity with other features through context; nothing else consumes it yet.

## Decisions

### D1. Session state drives a single entry route

`src/app/index.tsx` renders one public component of the feature, `ManagerApp`, which shows the loading indicator, the sign-in form or the home according to the session state held by the hook `useManagerSession`. `_layout.tsx` stays as is.
Because sign-in, home and sign-out never push onto a navigation stack, the system back action after "Sair" cannot reveal the home (spec: Back after sign-out); on Android it leaves the app.
_Rejected:_ `Stack.Protected` with `sign-in` and `(manager)` route groups — the right shape once there are several internal routes, but today it adds two routes, a guard in the layout and router-level tests for two states. It is cheap to adopt in sprint 2 without changing the spec.

### D2. Credential boundary in `src/services/session`

A module `src/services/session/` exposes `sessionStore` with `load(): Promise<StoredSession | null>`, `save(session)` and `clear()`, where `StoredSession = { credential: string; user: SessionUser }`. It is stored as one JSON value under a single key, so credential and identity are written and removed together.

- Android/iOS: `expo-secure-store` (`session-store.ts`).
- Web: an in-memory variable (`session-store.web.ts`, picked by Metro's platform extension), so nothing survives a reload (spec: Credential storage).
- A value that fails to parse is treated as no session and cleared.

It lives in `src/services/` because it is the boundary with a native module (overview: "http, storage") and because the sprint 3 indicator features will need the credential without importing `auth`.
_Rejected:_ storing credential and identity under separate keys — a crash between two writes could leave a credential without identity. _Rejected:_ `AsyncStorage` or `localStorage` on web for the credential — not secure storage; decided by João (memory only on web).

### D3. Bearer credential as an explicit request option

`RequestOptions` gains `credential?: string`. When present, the client sends `Authorization: Bearer <credential>`; otherwise no `Authorization` header is sent. The client does not read storage.
The `auth` service passes the credential explicitly, which also covers the refused non-manager case, whose credential is never stored (spec: Manager-only access).
_Rejected:_ the client reading `sessionStore` itself with an `authenticated: true` flag — couples the HTTP boundary to storage, makes the refused-user sign-out need a second path, and hides an async read inside every request. Revisit when the first indicator feature needs authenticated calls; a thin helper in `src/services/session` can then combine `load()` and the client without changing the spec.

### D4. Response validation with hand-written guards

The service checks each response shape with small type guards: `isSessionUser`, exported by `src/services/session` and shared with the stored-session check so both apply the same user rules, and `isSignInResponse`, in the feature. They require: uuid-shaped `id`, non-empty `name`, `email`, a known `role`, `erpSellerName` string or null, `accessToken` matching `^[A-Za-z0-9_-]{43}$`, `tokenType === "Bearer"`. A mismatch is a contract violation (spec: Response outside the contract).
_Rejected:_ adding `zod` as a direct dependency — two shapes do not justify a new dependency; revisit if the indicator payloads grow.

### D5. Error mapping in the feature

A function in the feature maps an `HttpError` or a contract violation to the user-facing reason from the spec: `401` (sign-in only), `400`, `429`, `isNetworkError`, everything else. The same reasons are reused for the restore notice. Texts live in one module of the feature (`messages.ts`) so tests and screens share them.

### D6. Session lifecycle in `useManagerSession`

States: `checking`, `signedOut` (with an optional notice: expired or refused), `signedIn` (with `user` and an optional `verifyError`).

- **Start:** `load()`; none → `signedOut`. Otherwise `GET /auth/me` with the credential:
  - `200` manager → save the returned identity, `signedIn`;
  - `200` other role → best-effort logout, `clear()`, `signedOut` with the refusal;
  - `401` → `clear()`, `signedOut` with the expired notice;
  - anything else → `signedIn` with the stored identity and `verifyError` (spec: Reopening without connectivity). "Tentar novamente" reruns the check.
- **Sign-in:** trims the email, validates required fields locally, `POST /auth/login` with `client: "mobile"`. Manager → `save()`, `signedIn`. Other role → best-effort `POST /auth/logout` with the received credential, nothing saved, refusal. Failures keep `signedOut` with the mapped reason.
- **Sign-out:** best-effort `POST /auth/logout`, then `clear()` and `signedOut`, regardless of the answer (decided by João).

Retry feedback: while a retry runs, the `signedIn` state is marked as verifying; the home shows only the disabled "Verificando…" button in place of the notice, for at least 600 ms (a connection refusal answers almost instantly, which would otherwise be an invisible change). The mount check keeps its full-screen indicator and has no minimum. Sign-out invalidates any check in flight, so a late result neither changes the state nor saves the session again.
_Rejected:_ going back to the full-screen indicator on retry — the whole screen would flash. Decided by João after the manual check (2026-11-28).

"Best-effort" means the request is awaited for at most the client timeout and its failure is ignored.

### D7. Required API URL

`env.apiBaseUrl` uses `required("EXPO_PUBLIC_API_URL", …)` instead of the JSONPlaceholder fallback; `.env.example` documents the portal backend without the `/api/v1` path, including `http://10.0.2.2:3001` for the Android emulator. CI already defines the variable; Jest defines it in its setup so tests never depend on a local `.env`.

### D8. Template cleanup

`src/features/example` is deleted, `src/app/index.tsx` points at `ManagerApp`, and `AGENTS.md` "Repository conventions" describes the DistriLux manager app (dropping the "template consumed by other projects" line and the example-feature line). Documentation that points at files of the deleted example (`CONTRIBUTING.md`, `docs/conventions/testing.md`, `docs/architecture/overview.md`, `docs/architecture/folder-structure.md`, `docs/architecture/decisions.md`) is updated to point at real files of `src/features/auth`, without rewriting anything else (decided by João, 2026-11-28).

### D9. Tests

- Feature tests render `ManagerApp` through `@test/render`, fake `fetch` with `@test/mocks/http` and the secure store with an in-memory fake registered in `test/setup.ts`; they assert request URL, method, body and headers through the `fetch` mock and outcomes through what is rendered and what the fake store holds.
- `src/services/session` has its own tests for the native store (through the fake) and for the web variant (imported directly).
- `src/services/http` tests cover the `credential` option.
- Timeout is covered with fake timers on the client's existing abort path.

## Risks / Trade-offs

- [Backend contract not merged yet] → The app is built against `S1-04-auth-roles` (`b223995`). Any change to the contract during its review is applied here through `/openspec-update-change` before coding continues.
- [Refused users leave a server session if the logout fails] → Accepted; the server expires it after 8 h of inactivity.
- [Sign-out without connectivity leaves the server session alive] → Accepted by João; it expires after 8 h and the device no longer holds the credential.
- [Offline home shows an identity the server may have revoked] → Only the greeting is shown in this sprint; the next successful check corrects it, and any authenticated call answering `401` must sign out (to be required by the features that add such calls).
- [Single route] → Moving to route groups in sprint 2 changes files under `src/app` and `ManagerApp`, not the spec.
- [Secure store size limits on some platforms] → The stored value is a small JSON (credential and five short fields), far below the limits.
- [Web origin and CORS] → Expo web on a local backend needs its origin in the backend `CORS_ORIGINS`; documented in `.env.example` comments and the change summary, no backend change here.

## Migration Plan

1. Install `expo-secure-store` with `pnpm exec expo install`, pinned exactly; run `pnpm run doctor`.
2. Release requires a new native build; in development, Expo Go already includes the module.
3. Rollback: revert the branch; no data migration exists. Stored sessions on devices are simply ignored by an older build.

## Open Questions

- Final public URL of the portal backend for staging and production builds; it only changes the value of `EXPO_PUBLIC_API_URL`.
