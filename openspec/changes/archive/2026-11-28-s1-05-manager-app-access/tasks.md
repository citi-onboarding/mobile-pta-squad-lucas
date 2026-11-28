## 1. SDD

- [x] 1.1 Read US-016, RN-14, the S1-05 card and the backend contract of `s1-04-user-authentication`; record scope and non-goals in `proposal.md`
- [x] 1.2 Write the `auth` delta spec with testable scenarios
- [x] 1.3 Record storage, credential, routing, validation and error-mapping decisions in `design.md`
- [x] 1.4 Run `pnpm exec openspec validate s1-05-manager-app-access --strict`
- [x] 1.5 Obtain explicit approval of the planning artifacts before Red (João, 2026-11-28)

## 2. Cycle 1 — credential boundary (spec: Credential storage, Authenticated requests)

- [x] 2.1 Install `expo-secure-store` with `pnpm exec expo install`, pinned exactly; add its in-memory fake to `test/setup.ts`; run `pnpm run doctor`
- [x] 2.2 Red: developer writes tests for `src/services/session` (save, load, clear, corrupt value treated as no session, web variant keeps nothing after a fresh module load) and for the `credential` option of `src/services/http` (Bearer header present only when given); add signature-only placeholders
- [x] 2.3 Run the narrowest commands and confirm every new test fails on its assertion
- [x] 2.4 Obtain explicit confirmation before Green (João, 2026-11-28)
- [x] 2.5 Green: implement `sessionStore` (native and web) and the `credential` option; rerun the tests
- [x] 2.6 Obtain explicit confirmation before Refactor (João, 2026-11-28)
- [x] 2.7 Refactor or record why none is needed; rerun the tests Done: single `SESSION_USER_ROLES` constant in `types.ts` now derives `SessionUserRole` and feeds the store guard.

## 3. Cycle 2 — sign-in and manager-only access (spec: Sign-in form, Sign-in submission, Sign-in failure messages, Manager-only access)

- [x] 3.1 Make `EXPO_PUBLIC_API_URL` required in `src/config/env.ts`, define it in the Jest setup, and document the portal backend and `10.0.2.2` in `.env.example`
- [x] 3.2 Red: developer writes `src/features/auth/__tests__/` tests rendering `ManagerApp` through `@test/render`, with `fetch` faked by `@test/mocks/http`, covering every scenario of the four requirements, including request body, trimmed email, absence of `Authorization`, the refused-role logout with the received credential and nothing stored; add placeholders
- [x] 3.3 Run the narrowest command and confirm every new test fails on its assertion
- [x] 3.4 Obtain explicit confirmation before Green (João, 2026-11-28)
- [x] 3.5 Green: implement the auth service, response guards, error mapping, `useManagerSession` sign-in path and the sign-in form; rerun the tests
- [x] 3.6 Obtain explicit confirmation before Refactor (João, 2026-11-28)
- [x] 3.7 Refactor or record why none is needed; rerun the tests Done: `isSessionUser` moved to `src/services/session` and shared with the stored-session check; `Field` extraction skipped (only two fields, small gain; João, 2026-11-28).

## 4. Cycle 3 — restore, home and sign-out (spec: Session restore, Home greeting, Sign-out)

- [x] 4.1 Red: developer writes tests for every scenario of the three requirements (loading, valid, `401` expired notice, role changed, offline notice with "Tentar novamente" and its retry, "Olá, Fernanda", sign-out with `204`, with no connectivity, and back after sign-out); add placeholders
- [x] 4.2 Run the narrowest command and confirm every new test fails on its assertion
- [x] 4.3 Obtain explicit confirmation before Green (João, 2026-11-28)
- [x] 4.4 Green: implement the restore and sign-out paths, the home, and point `src/app/index.tsx` at `ManagerApp`; delete `src/features/example`; rerun the tests
- [x] 4.5 Obtain explicit confirmation before Refactor (João, 2026-11-28)
- [x] 4.6 Refactor or record why none is needed; rerun the tests Done: mount effect and `retry` now share one `restore` (load, then verify or signedOut) in `useManagerSession`.

## 6. Cycle 4 — retry feedback (spec: Session restore; found in the manual check, 5.3)

- [x] 6.1 Red: developer writes tests for "Retry while the server is still unreachable", "Only one retry at a time" and "Sign-out while a retry is pending"
- [x] 6.2 Run the narrowest command and confirm every new test fails on its assertion
- [x] 6.3 Obtain explicit confirmation before Green (João, 2026-11-28)
- [x] 6.4 Green: implement the verifying state, the minimum duration and the discard of stale results; rerun the tests
- [x] 6.5 Obtain explicit confirmation before Refactor (João, 2026-11-28)
- [x] 6.6 Refactor or record why none is needed; rerun the tests — not needed (João, 2026-11-28): the change stays within the session hook and the home notice, with no duplication to remove
- [x] 6.7 Rerun the consolidation gates and update the change document

## 7. Cycle 5 — visible field labels (spec: Sign-in form; found in the web check, 5.3)

- [x] 7.1 Red: developer writes the test for "Field labels are visible"
- [x] 7.2 Run the narrowest command and confirm it fails on its assertion
- [x] 7.3 Obtain explicit confirmation before Green (João, 2026-11-28)
- [x] 7.4 Green: show the labels above the fields; rerun the tests
- [x] 7.5 Obtain explicit confirmation before Refactor (João, 2026-11-28)
- [x] 7.6 Refactor or record why none is needed; rerun the tests — not needed (João, 2026-11-28): two fields in a single form, with different input properties
- [x] 7.7 Rerun the consolidation gates and update the change document

## 5. Consolidation

- [x] 5.1 Update the project description in `AGENTS.md` (design D8)
- [x] 5.2 Run `pnpm format:check`, `pnpm verify`, `pnpm test:coverage`, `pnpm build` and `pnpm run doctor`
- [x] 5.3 Check by hand on an Android phone with Expo Go (no Android SDK on the development machine; decided by João, 2026-11-28) against the local backend of `S1-04-auth-roles` and on web, at two screen sizes: manager sign-in, refused seller, reopening, sign-out; record the evidence GIF outside the repository
- [x] 5.4 Write `docs/changes/s1-05-manager-app-access.md` from `docs/templates/change.md`, declaring the new native build and the web CORS note
- [x] 5.5 Evaluate whether an ADR is needed (credential boundary, D2–D3)
- [x] 5.6 Obtain explicit confirmation immediately before archiving (João, 2026-11-28)
