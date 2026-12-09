# Tasks: s3-03-app-home-numbers

## Phase 1: SDD

- [x] 1.1 Create OpenSpec change `s3-03-app-home-numbers` with `proposal.md`, `specs/summary/spec.md`, `design.md`, and `tasks.md`.
- [x] 1.2 Validate the OpenSpec change with `openspec validate s3-03-app-home-numbers --strict`.

## Phase 2: Red (Failing Tests)

- [x] 2.1 Write failing service tests in `src/features/summary/__tests__/get-summary.test.ts` covering `GET /api/v1/dashboard/summary` with Bearer auth, `fetchWithCache` fresh/cached fallback, and `401` propagation without stale fallback.
- [x] 2.2 Write failing UI tests in `src/features/summary/__tests__/summary-section.test.tsx` (using `@test/render` and `@test/mocks/http`) covering initial loading, BRL/percentage rendering, zero-baseline `changePct: null`, `Atualizar` button refetch, offline cache banner with timestamp, initial error + retry, and `401` `onUnauthorized` callback.
- [x] 2.3 Run Jest to confirm the new tests fail for the expected missing-implementation reasons.

## Phase 3: Green (Minimal Implementation)

- [x] 3.1 Add semantic color tokens to `src/styles/tokens.json` (no literal hex values in components).
- [x] 3.2 Implement `src/features/summary/` (`types.ts`, `messages.ts`, `utils/format.ts`, `services/get-summary.ts`, `hooks/use-dashboard-summary.ts`, `components/summary-section.tsx`, and barrel `index.ts`).
- [x] 3.3 Expose `credential` and `expireSession` in `useManagerSession`, add `renderSummary` slot to `ManagerApp` / `Home` (with `Esta semana` header and initials badge), and wire `SummarySection` in `src/app/index.tsx`.
- [x] 3.4 Run Jest across both `summary` and `auth` suites until all tests pass.

## Phase 4: Refactor

- [x] 4.1 Review component structure, formatting helpers, accessibility labels/roles, NativeWind token usage, and add edge-case tests (`Atualizando…` disabled state and `ManagerApp` `401` session expiration) while keeping all tests green.

## Phase 5: Consolidation & Verification

- [x] 5.1 Run full verification: `typecheck`, `lint`, `test:coverage`, `test:tooling`, `spec:validate`, `skills:check`, and `build` (`expo export`).
- [x] 5.2 Create `docs/changes/s3-03-app-home-numbers.md` and update `docs/changes/README.md`.

## Phase 6: Prototype refinements

- [x] 6.1 Red: cover week selection, week-specific cache fallback, native refresh forwarding, and the persistent branded navigation using existing test boundaries. The focused Jest run failed on all four expected assertions after loading the current summary (missing week controls, native refresh control, and brand mark).
- [x] 6.2 Green: implement the home refinements without changing the portal summary contract. All four focused prototype-refinement tests passed, including the native refresh callback and offline week selection.
- [x] 6.3 Refactor and verify: keep the selected week and its snapshot together, pass the applicable mobile checks, and verify the web layout and refresh in Chromium at 345 × 600 and 390 × 780.
- [ ] 6.4 Verify the layout and pull-to-refresh gesture on an Android device or emulator connected to the portal backend.
