---
title: ADR-0001
status: accepted
date: 2026-11-28
owners: [João]
tags: [auth, security, mobile, storage]
supersedes: null
superseded_by: null
---

# 0001: Session credential lives behind `src/services/session` and travels as an explicit request option

## Context

The DistriLux manager app signs in against the portal backend, which issues an opaque bearer credential for mobile clients (backend change `s1-04-user-authentication`, ADR-0004 of the backend). The credential must survive app restarts on the phone, must never be readable from ordinary app storage, and must be sent on every authenticated request.

Two forces make this a durable boundary rather than a local detail:

- The indicator features of sprints 2 and 3 need to make authenticated calls, and rule R2 forbids them from importing `src/features/auth`. Whatever location and API the credential gets now is what those features will build on.
- A refused user (any role other than `MANAGER`) receives a valid credential that must be used once, to end the server session, and never stored. The request path therefore has to accept a credential that is not in storage.

The decision was taken in change `s1-05-manager-app-access` (design D2 and D3).

## Decision

- The credential and the identity returned by the server are stored together, as one JSON value under one key, by `sessionStore` in `src/services/session` (`load`, `save`, `clear`). A value that cannot be parsed or does not match the expected shape is cleared and read as no session.
- On Android and iOS the store is `expo-secure-store`. On web it is an in-memory variable, selected by Metro's `.web.ts` extension, so nothing survives a reload.
- `httpClient` in `src/services/http` does not read storage. A request carries a credential only when the caller passes `credential` in `RequestOptions`, which becomes `Authorization: Bearer <credential>`. Without it, no `Authorization` header is sent.
- The user-shape guard `isSessionUser` and the role list `SESSION_USER_ROLES` are exported by `src/services/session` and shared by the stored-session check and the response guards of `auth`.

Rules future changes must preserve:

- The credential is never written outside `sessionStore`: no AsyncStorage, no cached query, no log, no `EXPO_PUBLIC_*` value.
- Features obtain the credential from `src/services/session`, never from `src/features/auth`.
- Ending the local session goes through one path that clears the credential and the cached data together (`endLocalSession` in `auth`, change `s1-05-offline-data`).

## Consequences

### Positive

- Indicator features can make authenticated calls without depending on `auth`, keeping R2.
- The secrecy invariant has a single owner: one module decides where the credential lives, per platform.
- Credential and identity cannot drift apart after a partial write.
- The refused-user sign-out and normal calls use the same request path, with the credential passed explicitly and easy to assert in tests.

### Negative

- Every authenticated call site must load the credential and pass it, which is repetitive once several features exist. A thin helper in `src/services/session` that combines `load()` and `httpClient` can be added later without changing this boundary.
- On web the manager has to sign in again after every reload.
- `expo-secure-store` is a native module: store builds need a new native build, and its size limits apply to the stored value (small today).

## Alternatives considered

### `httpClient` reads the credential from storage (`authenticated: true` flag)

Callers would not repeat the credential, but the HTTP boundary would depend on storage, every authenticated request would hide an async read, and the refused-user sign-out, whose credential is never stored, would need a second path. Rejected.

### Credential and identity under separate keys

Simpler reads, but a failure between two writes could leave a credential without an identity, or the reverse. Rejected.

### `AsyncStorage` or `localStorage` for the credential on web

The session would survive reloads on web, but the credential would sit in storage readable by any script on the page. João decided on memory only. Rejected.

### Session state shared through a React context in `src/shared`

It would let any feature read the identity directly. Nothing consumes it yet, so it is deferred. It can be added on top of this boundary.

## References

- OpenSpec change `openspec/changes/s1-05-manager-app-access/` (design D2, D3, D4 and D6; spec `auth`, requirements "Credential storage" and "Authenticated requests").
- Change summary `docs/changes/s1-05-manager-app-access.md`.
- Change `openspec/changes/s1-05-offline-data/` (design D3: cached data removed with the session).
- Backend contract: change `s1-04-user-authentication`, ADR-0004 of `backend-pta-squad-lucas`.
