The Red, Green and Refactor phases of this change run on their own, under João's delegation of 2026-12-11 (accept the recommended options and advance every TDD transition; no push, no pull request, no archiving).

## 1. SDD

- [x] 1.1 Read the S3-03 `summary` delta, the preview of Início and the frame's behavior; record scope and non-goals in `proposal.md`
- [x] 1.2 Write the `summary` delta (modified, added and removed requirements) with testable scenarios
- [x] 1.3 Record the data hook, the week hook, the chart interaction and the tokens in `design.md`
- [x] 1.4 Run `pnpm exec openspec validate redesign-home --strict`
- [x] 1.5 Obtain approval of the planning artifacts (João, 2026-12-11, by delegation)

## 2. Red

- [ ] 2.1 Developer writes tests through the real routes (`openApp`, `serve`) for every scenario of the delta: the summary content, refresh and its busy and failure states, the offline notice, the frame, `Sair` on the profile card, the pull, the revenue card and its variations, the week arrows, the chart (label, loading, a failing week, a `401`, the reading), the past-week status and link, the risk card and the overdue card, the sellers of a past week and reduced motion
- [ ] 2.2 Run the narrowest commands against the S3-03 screen and confirm every new test fails on its assertion
- [ ] 2.3 Obtain confirmation before Green (João, by delegation)

## 3. Green

- [ ] 3.1 Move the summary onto `useSessionQuery`; add the week and history hooks; drop `credential`, `onUnauthorized` and `expireSession`
- [ ] 3.2 Frame the home (header action, pull, no bar of its own), the revenue card, the chart, the status line and the risk shortcut
- [ ] 3.3 Remove the flat tokens nothing reads any more
- [ ] 3.4 Rerun the tests of this change and the full suite
- [ ] 3.5 Obtain confirmation before Refactor (João, by delegation)

## 4. Refactor

- [ ] 4.1 Remove the preview logs and dead code of the S3-03 screen, refactor or record why none is needed; the same tests stay green

## 5. Consolidation

- [ ] 5.1 Run `pnpm format:check`, `pnpm verify`, `pnpm exec jest --maxWorkers=2 --coverage` and `pnpm spec:validate`
- [ ] 5.2 Check by hand on web at 390 px and 1280 px, in both themes, and on Android (Samsung A34): arrows, chart reading, "Semana atual", pull with the plug, risk card, offline notice (João)
- [ ] 5.3 Write `docs/changes/redesign-home.md` from `docs/templates/change.md` and index it
- [ ] 5.4 Evaluate whether an ADR applies and record the decision in the change summary
- [ ] 5.5 Obtain explicit confirmation immediately before archiving
