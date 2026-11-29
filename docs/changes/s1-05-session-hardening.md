---
change_id: s1-05-session-hardening
date: 2026-11-28
status: in-progress
owners: []
tags: [auth, session, offline, accessibility]
related_adrs: [ADR-0001]
openspec_change: openspec/changes/archive/2026-11-28-s1-05-session-hardening/
---

# Session end hardening

## Objective

Make every path that ends the session final, fixing the five findings of the review of branch `S1-05-app-login` before its pull request.

## Change made

- `useManagerSession`: sign-out is a state (`signingOut`), guarded by a ref so that a second sign-out or a retry does nothing while it is pending. A check that was already past the server answer is discarded after storing the identity.
- Secure-storage failures are handled in the hook; `sessionStore` still rejects. Sessions the server opened but the app does not keep go through one `rejectSession(credential, notice)`.
- `cacheStorage` keeps an in-memory generation bumped by `clearAll`; `fetchWithCache` stores a response only if the generation did not change during the request.
- The unverified notice sits in an always-mounted polite live region.

## Resulting behavior

- While signing out, the button reads "Saindo…", both home buttons are disabled and no session check starts.
- A session that cannot be read opens the sign-in form. When the session ends, the cache is removed and the sign-in form shown even if the credential cannot be deleted.
- A sign-in whose session cannot be stored ends the server session and shows "Não foi possível salvar sua sessão neste aparelho. Tente novamente.". On restore, a failure to store the identity still opens the home.
- A query that started before the cache was removed returns its data without storing it.

## Impact

- JavaScript only: no dependency, `app.json` or environment change. No API, navigation or deep-link change.
- **Risk:** if the credential cannot be deleted and the server could not be reached during sign-out, the next opening could restore the session. Accepted by João; it requires a device storage failure.
- The generation check covers requests in flight, not a storage write already issued when the removal starts.
- The live region is honored on Android and web; iOS was not verified.
- **Decisions by João:** "Saindo…" during sign-out; always show the sign-in form when the credential cannot be deleted; a specific message when the session cannot be stored.

## Validations executed

Run on 2026-11-28 with Node 22 (the repository asks for Node 24).

- Red, `corepack pnpm test -- session-hardening fetch-with-cache-session-end`: `Tests: 9 failed, 1 passed, 10 total`; the passing one ("stores the copy of a query started after the removal") is regression coverage. The storage-failure tests also reported the storage error escaping unhandled.
- Green: suite `Tests: 106 passed, 106 total`; `typecheck`, `lint` and `format:check` clean.
- After the refactor: `format:check` clean; `verify` exit 0 with `Test Suites: 14 passed`, `Tests: 106 passed`, `test:tooling` `# pass 18`, `# fail 0`; `test:coverage` all files 94.52% statements, 88.64% branches, 93.15% functions, 98.72% lines; `features/auth/hooks` branches 76.92% (down from 88.88%: some new guard branches have no dedicated test); `build` `Exported: dist`.
- Web check, automated, rerun after this change on 2026-11-28 (headless Chromium, 390x844 and 1440x900, local backend): 14 of 14 steps passed (sign-in form, empty fields, refused seller, wrong password, manager home, reload, sign-out and browser back), with no page errors. It does not cover the unverified notice or storage failures.
- No check on a phone was run after this change. Storage failures are simulated in tests only.

## Related artifacts

- Proposal, design and tasks: `openspec/changes/archive/2026-11-28-s1-05-session-hardening/`
- Specifications: `openspec/specs/auth/spec.md`, `openspec/specs/offline-data/spec.md` (deltas: `openspec/changes/archive/2026-11-28-s1-05-session-hardening/specs/`)
- Related changes: `docs/changes/s1-05-manager-app-access.md`, `docs/changes/s1-05-offline-data.md`
- ADRs: [ADR-0001](../adr/0001-session-credential-boundary.md), unchanged.

## Usage

Not applicable: no new consumer-facing API.

## Implementation notes

- ADR evaluation: `Not applicable` (João, 2026-11-28). The change fixes local, reversible behavior inside the boundary ADR-0001 already defines, adds no dependency, data contract or new security invariant, and the storage-failure policy with its accepted risk is recorded in `design.md`.
