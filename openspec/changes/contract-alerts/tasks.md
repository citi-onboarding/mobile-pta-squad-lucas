The Red, Green and Refactor phases ran as one batch with `app-dark-theme` and `redesign-churn-risk` (João, 2026-12-09 (`transition-home` was dropped on 2026-12-10; the Início of the frame is the `redesign-home` change)): one approval for the proposals, then one Red, one Green and one Refactor covering all of them, each with its own confirmation. Consolidation and archiving stay per change.

## 1. SDD

- [x] 1.1 Read the redesign task spec, the `app-frame`, `churn-risk` and `offline-data` specs, the backend contract of `GET /api/v1/contracts` and the preview; record scope and non-goals in `proposal.md`
- [x] 1.2 Write the `alerts` spec and the `app-frame` delta with testable scenarios
- [x] 1.3 Record the shared rules, the session-started signal, `useSessionQuery`, the bottom sheet and the ADR candidates in `design.md`
- [x] 1.4 Run `pnpm exec openspec validate contract-alerts --strict`
- [x] 1.5 Obtain explicit approval of the planning artifacts of the batch before Red (João, 2026-12-09)

## 2. Red (batch)

- [x] 2.1 Developer writes tests through the real routes (`openApp`) and `@test/mocks/http` for every scenario of `alerts` (content and order, card text and accessible name, left-out kinds, request and credential, loading, empty, server error, response outside the contract, retry, refresh button and busy state, quiet refresh on returning to the tab, refresh failure notice, offline with and without a copy, connectivity returns, `401`, contract sheet and its closing by "Fechar" and back, orders-in-finance block, badge after sign-in, after refresh, without alerts and after signing in again) and for the `app-frame` delta (three tabs, choosing Avisos, header on Avisos) (Done: 41 tests, all failing (alerts 30; app-frame 3, one changed and two new; session signal 3 plus 2 on the auth emission; useSessionQuery 3))
- [x] 2.2 Developer writes unit tests for `announceSignedIn` / `onSignedIn` in `src/services/session/__tests__/` and for `useSessionQuery` joining simultaneous refreshes; add signature-only placeholders where a test needs a name to compile (Done: placeholders `announceSignedIn`/`onSignedIn` in `src/services/session/signed-in.ts` and `useSessionQuery` in `src/shared/hooks/use-session-query.ts`)
- [x] 2.3 Run the narrowest commands and confirm every new test fails on its assertion (Done: all failing on the assertion, or on the absent tab/content)
- [x] 2.4 Obtain explicit confirmation before Green (João, 2026-12-09)

## 3. Green (batch)

- [x] 3.1 `src/services/session`: `announceSignedIn` / `onSignedIn` on `createSignal`, emitted by the auth feature when a session starts (Done: `signed-in.ts` on `createSignal`; the auth hook announces when the status becomes signedIn (sign-in and restore, verified or not))
- [x] 3.2 `src/shared/hooks/use-session-query.ts`, `src/shared/utils/format.ts`, `BottomSheet`, `SheetRow`, `Skeleton` and the new icons in `src/shared/components` (Done: `use-session-query.ts` (skips the signal for a credential already read), `format.ts` with only the formatters in use, `BottomSheet`, `SheetRow`, icons `alert` and `close`; `Skeleton` left out, no test needs it)
- [x] 3.3 `src/shared/contract-alerts` (request, guard, filter, order, count) and the badge in the frame's tab bar (Done: `src/shared/contract-alerts` and the badge in the tab bar)
- [x] 3.4 Feature `src/features/alerts` (screen, hook, messages, `index.ts`, `__tests__/`) and route `src/app/alerts.tsx`; the Avisos tab in `_layout.tsx` with `lazy: false` (Done: feature `alerts`, route `alerts.tsx`, `lazy: false`; visual parity with the accepted preview: pressable cards, skeletons, state cards, badge pulse)
- [x] 3.5 Rerun the tests of this change and the full suite (Done: full suite 252 passed)
- [x] 3.6 Obtain explicit confirmation before Refactor (main session, under João's delegation, 2026-12-09)

## 4. Refactor (batch)

- [x] 4.1 Move the churn-risk hook onto `useSessionQuery`, or record why not; the same tests stay green (Done: `use-churn-risk` is now a wrapper over `useSessionQuery`; 253 tests green. Side effect: the mounted Risco tab also reads on the session-started signal)
- [x] 4.2 Refactor the rest of this change or record why none is needed; rerun the tests (Done: shared formatters reused by churn-risk, reset subscription made stable; `StateCard`/skeleton kept per feature (different elevation, type scale and card shapes); fetch wrapper kept in `test/signed-in-app.tsx` (it depends on the app's contracts route))

## 5. Consolidation

- [x] 5.1 Run `pnpm format:check`, `pnpm verify`, `pnpm test:coverage` and `pnpm build` Done: format, verify (254 tests, OpenSpec 8/8), coverage 97.3% lines, build exported (with `EXPO_PUBLIC_API_URL` set)
- [ ] 5.2 Check by hand on web at 390 px and 1280 px, in both themes, and on Android (Samsung A34): badge after sign-in, order and text of the cards, sheet closing by drag, tap outside, back and Esc (web), pull-to-refresh, offline copy; axe WCAG 2.1 AA on web Web done by the main session (2026-12-09, see the change summary); Samsung A34 pending (João)
- [x] 5.3 Write `docs/changes/contract-alerts.md` from `docs/templates/change.md`, declaring the backend dependency for orders in finance
- [x] 5.4 Evaluate the ADR candidates (shared contract-alert rules and session-bound query; own bottom sheet) and write the ADR or record `Not applicable` with the reason Done: ADR-0003 (shared session query and signals); the own bottom sheet is local and reversible, no ADR
- [ ] 5.5 Obtain explicit confirmation immediately before archiving
