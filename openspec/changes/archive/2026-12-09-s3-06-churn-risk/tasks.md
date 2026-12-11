## 1. SDD

- [x] 1.1 Read US-016, RN-14, RN-20, the S3-06 card, the S3-01 contract and the decisions recorded with João; record scope and non-goals in `proposal.md`
- [x] 1.2 Write the `churn-risk` and `auth` delta specs with testable scenarios
- [x] 1.3 Record navigation, session signal, caching, state and date decisions in `design.md`
- [x] 1.4 Run `pnpm exec openspec validate s3-06-churn-risk --strict`
- [x] 1.5 Obtain explicit approval of the planning artifacts before Red (João, 2026-12-08)

## 2. Cycle 1 — the list (spec: Churn-risk list content; Loading, empty and error states; Refreshing the list; Churn-risk list without connectivity)

- [x] 2.1 Red: developer writes `src/features/churn-risk/__tests__/` covering every scenario of the four requirements, rendering the list with a stored session, `fetch` faked by `@test/mocks/http` and time set by fake timers; add signature-only placeholders exported from `index.ts`
- [x] 2.2 Run `pnpm test -- src/features/churn-risk` and confirm every new test fails on its assertion
- [x] 2.3 Obtain explicit confirmation before Green (João, 2026-12-08)
- [x] 2.4 Green: implement the service with its guard, `useChurnRisk`, date formatting, messages and the list component; rerun the tests
- [x] 2.5 Obtain explicit confirmation before Refactor (João, 2026-12-08)
- [x] 2.6 Refactor or record why none is needed; rerun the tests Done: `toReady` in the hook and `RiskRow` moved to `components/risk-row.tsx`.

## 3. Cycle 2 — navigation and session (spec: Opening the churn-risk list; Session rejected while reading the list; auth: Session rejected by a data query)

- [x] 3.1 Red: developer writes tests with `expo-router/testing-library` (home action opens the list, back returns home, no session leads to sign-in, `401` on the list ends the session with the expired message and clears cached copies), plus `src/services/session/__tests__/` for the signal and `src/features/auth/__tests__/` for a rejection while signed out; add signature-only placeholders
- [x] 3.2 Run the narrowest commands and confirm every new test fails on its assertion
- [x] 3.3 Obtain explicit confirmation before Green (João, 2026-12-08)
- [x] 3.4 Green: implement the session signal, its subscription in `useManagerSession`, the home action, the redirect and `401` handling in the churn-risk screen, `src/app/churn-risk.tsx` and the `Stack` layout; rerun the tests
- [x] 3.5 Obtain explicit confirmation before Refactor (João, 2026-12-08)
- [x] 3.6 Refactor or record why none is needed; rerun the tests Done: one `fetchList` settles the first load, "Tentar novamente" and pull-to-refresh, so the `401` handling exists once.

## 4. Cycle 3 — last purchase date (overdelivery approved by João, 2026-12-08; spec: Churn-risk list content, scenarios Last purchase date and Customer without purchases)

- [x] 4.1 Update `proposal.md`, the `churn-risk` delta spec and `design.md`; run `pnpm exec openspec validate s3-06-churn-risk --strict`
- [x] 4.2 Red: developer adds the two scenarios to `src/features/churn-risk/__tests__/churn-risk-list.test.tsx`; run and confirm they fail on the assertion
- [x] 4.3 Obtain explicit confirmation before Green (João, 2026-12-08)
- [x] 4.4 Green: read `lastPurchaseDate` in the guard and the cached list, format it and show it on the row; rerun the tests
- [x] 4.5 Obtain explicit confirmation before Refactor (João, 2026-12-08)
- [x] 4.6 Refactor or record why none is needed; rerun the tests — not needed (João, 2026-12-08): about 30 lines, each in its natural place; the explicit `pick` documents what is stored on the device

## 4b. Cycle 4 — header refresh button (team decision, WD of 2026-12-07; spec: Refreshing the list, scenarios Refresh button, Refresh button while a request runs, Refresh button on the error screen)

- [x] 4b.1 Update `proposal.md`, the `churn-risk` delta spec and `design.md` (D9); run `pnpm exec openspec validate s3-06-churn-risk --strict`
- [x] 4b.2 Obtain explicit approval of the revised artifacts before Red (João, 2026-12-08)
- [x] 4b.3 Red: developer writes the three scenarios in `src/features/churn-risk/__tests__/` and the `RefreshButton` behavior (busy disables and reports busy) in `src/shared/components/__tests__/`; add signature-only placeholders; run and confirm they fail on the assertion
- [x] 4b.4 Obtain explicit confirmation before Green (João, 2026-12-08)
- [x] 4b.5 Green: implement `RefreshButton` and the header option in `ChurnRiskList`; rerun the tests
- [x] 4b.6 Obtain explicit confirmation before Refactor (João, 2026-12-08)
- [x] 4b.7 Refactor or record why none is needed; rerun the tests Done: `ChurnRiskBody` renders the states, so the header action is declared once.
- [x] 4b.8 Rerun `pnpm format:check`, `pnpm verify`, `pnpm test:coverage` and `pnpm build`; check the button by hand on Android and web; update the change summary Done: recorded in the change summary before the merge (#11), web check only; rerun on `d0271ba` before archiving (2026-12-09): `verify` 140 tests, coverage 96.13%, build for Android, iOS and web. No Android hand check is recorded.

## 5. Consolidation

- [x] 5.1 Run `pnpm format:check`, `pnpm verify`, `pnpm test:coverage` and `pnpm build` (routes change)
- [x] 5.2 Check by hand on Android and web, at two screen sizes: list, pull-to-refresh, airplane mode Done against a simulated portal API answering the S3-01 contract (no seed churn risks exist without the S2-05 pipeline): web at 390 and 768 px by the developer, Android on João's phone with Expo Go (2026-12-08). GIFs of both runs are attached to the pull request.
- [x] 5.3 Write `docs/changes/s3-06-churn-risk.md` from `docs/templates/change.md`, stating that no new native build is needed
- [x] 5.4 Evaluate whether an ADR is needed (stack navigation, session-rejected signal)
- [x] 5.5 Obtain explicit confirmation immediately before archiving (João, 2026-12-09)
