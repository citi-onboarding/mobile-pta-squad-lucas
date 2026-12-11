---
change_id: redesign-home
date: 2026-12-11
status: in-progress
owners: [João]
tags: [mobile, summary, redesign, accessibility]
related_adrs: []
openspec_change: openspec/changes/redesign-home/
---

# Início inside the app frame with the revenue card and 8-week chart

## Objective

Make Início, the last screen still built for the pre-frame app of S3-03, behave like the rest of the signed-in app: it lives in the frame, refreshes with the plug, reads its data the way Risco and Avisos do, and shows the week's revenue next to the weeks before it.

## Change made

- Screen (`summary-section.tsx`): the revenue card (week selector with 44 pt arrows, rounded figure counting up on entrance, variation against the previous week as drop, rise, no baseline or equal), the status line with "Indicadores atuais" and the "Semana atual ›" link on a past week, the overdue card (informative), the risk card (a button to the Risco tab) and the sellers of the shown week. Loading, failure and offline states are kept; the offline notice is "Sem conexão. Mostrando dados de <time>", the sentence Risco and Avisos use.
- Chart (`revenue-chart.tsx`): the last 8 weeks as bars from zero, the shown week in amber, a reading balloon with the week and the rounded total while touching or dragging (it never changes the card's week), "sem dados" for a week that failed, quiet placeholder bars while loading and one image with an 8-week summary for screen readers.
- Data: `useDashboardSummary` is now `useSessionQuery("dashboard-summary", getSummary, …)` (ADR-0003). Past weeks and the seven history weeks go through `useSelectedWeek` and `useRevenueHistory`, which read the stored credential at request time (`getSessionWeek`) and report a `401` as a rejected session. The offline cache keys of S3-03 are unchanged.
- Frame: `home.tsx` gives Início the header title and the `Atualizar` action and the plug pull (`usePullRefresh`, no `RefreshControl`); `Sair` stays on the profile card. The tab bar announces a press on Início (`onHomeTabChosen`), which brings the screen back to the current week.
- Plumbing removed: `renderSummary` no longer receives `credential` and `onUnauthorized`, `expireSession` left the session hook, and the flat tokens only S3-03 used (`surfaceBorder`, `hero`, `accent`, `homeBackground`, `homeOnHero`, `warningSurface`, `warningBorder`, `dangerSurface`, `dangerBorder`) were removed; `formatBrl` and `formatWeekRange` went with them.
- Tests: `summary-section.test.tsx` was rewritten to mount the real routes (`openApp`, `serve`); `revenue-chart.test.tsx` and `summary-reduced-motion.test.tsx` cover the chart and the motion setting. `serve` in `test/signed-in-app.tsx` now hands the request URL to a route, so a test can answer each `weekStart`.

## Resulting behavior

- Início opens inside the frame: title "Início", `Atualizar` in the header (busy while refreshing, ignored while busy), the Início tab marked, no bar of its own, `Sair` on the profile card.
- Pulling the home down past the threshold refreshes it with the plug; there is no system refresh control.
- A failed refresh keeps the data and says "Não foi possível atualizar agora. Tente novamente."; without a connection the saved numbers stay with "Sem conexão. Mostrando dados de <time>" and the status line does not repeat the time.
- The arrows move one week at a time; the next arrow is off on the current week and both are off while a week loads; a past week shows its real revenue and sellers, "Indicadores atuais" in the status line and the "Semana atual" button; a past week without answer or saved copy offers "Tentar novamente".
- Pressing the Início tab, or coming back to it from another tab, returns to the current week.
- The chart lists 8 weeks for screen readers (the running one marked "(semana atual)"), shows "sem dados" for a failed week, and a `401` on any history week ends the session with the expiration notice.
- The risk card opens Risco; the overdue card does nothing.
- With reduced motion the figures show their final value at once.

## Impact

- **Native build:** not required; JavaScript only (no dependency, `app.json`, config plugin or permission change).
- **API:** the same two endpoints as S3-03; the chart issues seven extra `GET /api/v1/dashboard/weekly-revenue` requests when Início opens, answered from the offline cache when the network is down. No backend change.
- **Navigation:** the risk card now opens the Risco tab (no route parameter); the Início tab press resets the week.
- **Compatibility:** the session hook lost `expireSession` and the manager screen's `renderSummary` context lost `credential` and `onUnauthorized`; nothing else in the app read them.
- **Platforms:** web covered by the Jest tests only; Android and web by hand pending (see below); iOS not verifiable locally.
- **Risk:** the touch target of the arrows and link is asserted through their style, the 44 pt of the cards' layout is not measured on a device.

## Validations executed

- Red: `pnpm exec jest --maxWorkers=1 src/features/summary/__tests__/summary-section.test.tsx src/features/summary/__tests__/revenue-chart.test.tsx src/features/summary/__tests__/summary-reduced-motion.test.tsx` against the S3-03 screen → 30 failed, 7 passed (the 7 are behaviors S3-03 already had: request and credential, no baseline, body outside the contract, `401` of the summary, sign-out from the profile card, title in the frame and the unavailable overdue navigation). Failures are on the assertions: missing labels, texts, buttons and the chart. Evidence: `contexto/tarefas/evidencias/redesign-home-red.txt`.
- Green: the same files → 44 passed in `src/features/summary`; full suite 314 passed (39 suites). Evidence: `redesign-home-green.txt`. After Red, four tests were adjusted before the Green commit: the loaded-state precondition (wait for "Por vendedor"), the 401 tests (they do not wait for a frame that goes away), the status-line match (`/Indicadores atuais/`, the line also carries the time) and the offline past-week test (the history fills the cache of the neighbouring weeks), plus the reduced-motion test holding the summary until the device setting is in place; the arrows' 44 pt are now set as style so the test can read them.
- Refactor: removed `formatBrl` and `formatWeekRange` (unused) → 44 passed in `src/features/summary`, 314 in the full suite. Evidence: `redesign-home-refactor.txt`. The files of this change carry no preview logs.
- The commit of the Green phase was built from the index alone in a separate worktree at that commit: `pnpm exec tsc --noEmit`, `pnpm exec eslint src test` and `pnpm exec jest --maxWorkers=2` (37 suites, 299 tests) passed there, so the commits do not depend on the other preview changes left in the working tree.
- `pnpm format:check` → all files use Prettier code style.
- `pnpm typecheck` and `pnpm lint` (`--max-warnings=0`) → no output, passed. `pnpm test:tooling` → 18 pass, 0 fail. `pnpm skills:check` → passed. `pnpm spec:validate` → 9 passed, 0 failed (includes `change/redesign-home` strict).
- `pnpm exec jest --maxWorkers=2 --coverage` → 39 suites, 314 tests passed; coverage 61.45% lines overall (60.67% statements), below the 70% global target because of the sign-in scene and the fingerprint unlock still uncommitted in the working tree (other changes); `src/features/summary` 90% lines, `summary-section.tsx` 98.78%.
- `pnpm build` and `pnpm run doctor`: not run; no Metro or Babel config, asset, route, `app.json` or dependency changed in this change.
- Pending: manual check on web at 390 and 1280 px in both themes and on Android (Samsung A34): arrows, chart reading, "Semana atual", pull with the plug, risk card and offline notice (João).

## Related artifacts

- Proposal, specs, design and tasks: `openspec/changes/redesign-home/` (delta on the `summary` capability, which `s3-03-app-home-numbers` creates and is archived after this change).
- ADR: not applicable. The change moves one screen onto the shared query that ADR-0003 already decided, uses the frame ADR-0002 decided and removes tokens and callbacks nothing reads; it is local to the `summary` feature, reversible by reverting it, and has no trade-off beyond the seven extra requests, which the cache absorbs.
- Previous change: `docs/changes/s3-03-app-home-numbers.md`.

## Usage

Not applicable: Início is the first tab of the signed-in app.

## Implementation notes

- The entrance animation plays once per session (module-level flag reset on sign-out and on a rejected session), so coming back to the tab or refreshing never replays it.
- The history reloads when the home refreshes, not on the quiet refresh when the tab regains focus.
- `onHomeTabChosen` lives in the frame's `tabs.ts` and is exported through `@/shared/components`, so the feature does not import the frame's internals.
