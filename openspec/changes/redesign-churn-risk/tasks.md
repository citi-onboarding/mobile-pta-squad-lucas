The Red, Green and Refactor phases ran as one batch with `app-dark-theme` and `contract-alerts` (João, 2026-12-09 (`transition-home` was dropped on 2026-12-10; the Início of the frame is the `redesign-home` change)): one approval for the proposals, then one Red, one Green and one Refactor covering all of them, each with its own confirmation. Consolidation and archiving stay per change. This change uses the bottom sheet and formatters of `contract-alerts`.

## 1. SDD

- [x] 1.1 Read the redesign task spec, the `churn-risk` spec, the backend contract of `GET /api/v1/churn-risk` and the preview; record scope and non-goals in `proposal.md`
- [x] 1.2 Write the `churn-risk` delta with testable scenarios
- [x] 1.3 Record the lenient extra fields, the filter and the list container in `design.md`
- [x] 1.4 Run `pnpm exec openspec validate redesign-churn-risk --strict`
- [x] 1.5 Obtain explicit approval of the planning artifacts of the batch before Red (João, 2026-12-09)

## 2. Red (batch)

- [x] 2.1 Developer writes tests through the real routes and `@test/mocks/http` for every scenario of "Band filter" (counts, choosing a band, choice kept on refresh, band without customers, no filter without customers) and "Customer detail" (full sheet, absences, odd extra field, no probability, closing keeps the list, back closes the sheet); add signature-only placeholders where needed (Done: 17 tests in `churn-risk-filter-detail.test.tsx`)
- [x] 2.2 Run the narrowest commands and confirm every new test fails on its assertion (Done: 14 fail on the assertion; 3 negative guards (no filter while loading, on the error screen, with no customers) already hold because the filter does not exist yet)
- [x] 2.3 Obtain explicit confirmation before Green (João, 2026-12-09)

## 3. Green (batch)

- [x] 3.1 Service and types read the extra fields into `detail`; messages for the filter and the sheet (Done: `detail` read leniently in the service; messages)
- [x] 3.2 `SegmentedControl` in `src/shared/components`; filter, cards and `RiskDetailSheet` in the churn-risk list (Done: `SegmentedControl`, filter, pressable cards and `RiskDetailSheet`; visual parity with the accepted preview: pressable cards, skeletons, state cards, badge pulse; filter back on "Todos" in a new session)
- [x] 3.3 Rerun the tests of this change, the S3-06 churn-risk tests and the full suite (Done: full suite 252 passed)
- [x] 3.4 Obtain explicit confirmation before Refactor (main session, under João's delegation, 2026-12-09)

## 4. Refactor (batch)

- [x] 4.1 Refactor or record why none is needed; rerun the tests (Done: `format-dates.ts` reduced to `formatDate`, the rest comes from `src/shared/utils`; stable reset subscription in the list)

## 5. Consolidation

- [x] 5.1 Run `pnpm format:check`, `pnpm verify`, `pnpm test:coverage` and `pnpm build` Done: format, verify (254 tests, OpenSpec 8/8), coverage 97.3% lines, build exported (with `EXPO_PUBLIC_API_URL` set)
- [ ] 5.2 Check by hand on web at 390 px and 1280 px, in both themes, and on Android (Samsung A34): filter motion and reduced motion, sheet closing by drag, tap outside, back and Esc (web), keyboard reaching the cards; axe WCAG 2.1 AA on web without `scrollable-region-focusable` Web done by the main session (2026-12-09, see the change summary); Samsung A34 pending (João)
- [x] 5.3 Write `docs/changes/redesign-churn-risk.md` from `docs/templates/change.md`
- [x] 5.4 Evaluate whether an ADR applies and record the decision in the change summary Done: not applicable (see the change summary)
- [ ] 5.5 Obtain explicit confirmation immediately before archiving
