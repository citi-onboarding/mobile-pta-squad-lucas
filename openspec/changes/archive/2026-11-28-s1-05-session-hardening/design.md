## Context

See `proposal.md`. `useManagerSession` discards late session checks with a counter bumped when sign-out starts; a check started afterwards reads the new value and is not discarded while sign-out awaits the server. Storage calls are not guarded. `fetchWithCache` writes whenever its request succeeds.

## Goals / Non-Goals

**Goals:** make every path that ends the session final, including on storage failures.
**Non-Goals:** changing the order of sign-out (server first, then local), or the `sessionStore` contract.

## Decisions

### D1. Sign-out is a state

The `signedIn` state gains `signingOut`. `signOut` sets it synchronously, `retry` and a second `signOut` do nothing while it is set (guarded by a ref, since two presses can happen before a render), and the home disables its buttons. The existing counter keeps discarding checks that started before.
_Rejected:_ showing the sign-in form before the server answers — a new sign-in could start while the old sign-out is pending. Decided by João: "Saindo…".

### D2. Storage failures are handled in the hook

`load` failures read as no session. `endLocalSession` ignores a `clear` failure and always removes the cached data. A `save` failure on sign-in ends the server session and shows its own message; on restore it is ignored. `sessionStore` keeps rejecting, so the policy lives in one place.
_Rejected:_ keeping the user signed in when the delete fails — contradicts the decision that "Sair" always signs out. _Rejected:_ signing in with an in-memory session — the manager would not know the session was not saved. Both decided by João.

### D3. Cache generation

`cacheStorage.clearAll` increments an in-memory generation. `fetchWithCache` reads it before the request and writes only if it is unchanged.
_Rejected:_ cancelling requests on sign-out — the cache does not own the callers' requests.

### D4. Live region

The notice container has `accessibilityLiveRegion="polite"` and stays mounted during a retry.

### D5. Tests

Failures are simulated by making the secure-store fake reject once. The in-flight cache case controls the order of the request and the clearing.

## Risks / Trade-offs

- [The credential cannot be deleted] → If the server sign-out succeeded, it is already invalid and the next opening clears it again after `401`. Without connectivity, the next opening could restore the session. Accepted by João; it requires a device storage failure.
- [A cache write already issued when clearing starts] → The generation check covers requests still in flight, not a write in progress; the window is a single storage call.
- [Screen reader on iOS] → `accessibilityLiveRegion` is not honored there and iOS cannot be verified.
