## Why

The home of S3-03 was built before the app had a frame: it draws its own bar with "Sair", refreshes through a platform scroll control that the rest of the app no longer uses, and shows the week as one number with no sense of how it compares with the weeks before. The manager now lives in the framed app (tabs, profile card, pull to refresh with the plug), and Início is the one screen that still looks and behaves like another app.

## What Changes

- Início sits inside the frame: the header title and its "Atualizar" action, the tab bar, and "Sair" on the profile card. The bar of S3-03 goes away. Pulling down refreshes it with the same plug as Risco and Avisos, and tapping the Início tab brings the screen back to the current week.
- The revenue card gets the week selector with arrows (44 pt targets), the figure with its variation against the previous week (drop, rise, no baseline, equal) and the offline notice "Não foi possível atualizar agora. Mostrando dados de <dd/MM/yyyy às HH:mm>", the same sentence as Risco and Avisos (PRD text).
- A chart of the last 8 weeks inside the card: bars from zero, the shown week highlighted, a balloon with the week and its total in reais with cents (`R$ 1.234,56`, RN-13) while touching or dragging (it never changes the card's week), a "sem dados" mark for a week that could not be read, a loading state, and a screen-reader summary of the 8 weeks.
- In a past week, a status line says "Indicadores atuais" (the overdue and risk counts are today's) and a "Semana atual ›" link returns to the current week.
- The risk card opens the Risco tab. The seller breakdown follows the shown week.
- Reduced motion is respected; the light theme shows a white card and the dark theme a navy one (visual, not specified).
- The data is read through `useSessionQuery` (decision of João, 2026-12-11), like Risco and Avisos: no credential is passed down from the session hook, `renderSummary` of the manager screen no longer receives `credential` and `onUnauthorized`, and `expireSession` leaves the session hook, since a `401` now reports the rejected session through the shared signal.
- The flat colour tokens only S3-03 used (`surfaceBorder`, `hero`, `accent`, `homeBackground`, `homeOnHero`, `warningSurface`, `warningBorder`, `dangerSurface`, `dangerBorder`) are removed.
- The tests of `src/features/summary` are rewritten to mount the real routes (`openApp`), because Início now needs the frame and the navigator.
- JavaScript only: no new dependency, no `app.json` or config-plugin change, no permission.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `summary`: the pull-to-refresh and frame requirement is rewritten (frame, profile "Sair", plug pull, header "Atualizar", current-week return); the session-expiration, offline and loading wording follow the shared session query; adds the revenue card, the 8-week chart, the past-week status and the risk shortcut. The capability lives today as the delta of `s3-03-app-home-numbers`, which is archived after this change, so this delta is written against it.

## Impact

- Navigation: Início keeps its tab; the risk card moves to the Risco tab (no deep link, no route parameter).
- Code: `src/features/summary` (screen, chart, hooks, service wrapper, messages, tests), `src/features/auth` (home layout, `renderSummary` context, session hook), `src/app/index.tsx`, `src/shared/components/icon.tsx` (three icons), `src/styles/tokens.json` (tokens removed), `test/signed-in-app.tsx` (the history-week answer).
- API: reads `GET /api/v1/dashboard/summary` and `GET /api/v1/dashboard/weekly-revenue?weekStart=` as S3-03 did; the chart issues seven extra weekly-revenue requests. No backend change.
- Environment: none.
- Security and privacy: unchanged; the credential is read from the session store at request time and a `401` ends the session.
- Accessibility: arrows, link and risk card are buttons with names and 44 pt targets; the chart is one image with a summary of its 8 weeks; the notice region is announced.
- Tests: new `summary` tests through the real routes; the old S3-03 UI tests are rewritten, not kept.
- Documentation: `docs/changes/redesign-home.md`; no ADR expected (local, reversible).

### Out of scope

- The sign-in scene, the fingerprint unlock, the status-bar icons and the web page shell (`redesign-sign-in`, `biometric-unlock`).
- Opening Risco already filtered by band.
- A backend endpoint for the 8 weeks in one request.
