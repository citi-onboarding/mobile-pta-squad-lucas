## 1. SDD

- [x] 1.1 Read the redesign task spec (`contexto/tarefas/redesign-mobile-task.md`), the current `auth` and `churn-risk` specs and the preview; record scope and non-goals in `proposal.md`
- [x] 1.2 Write the `app-frame` spec and the `auth` and `churn-risk` deltas with testable scenarios
- [x] 1.3 Record the frame, motion, profile card, sign-out signals, native dependencies and ADR decisions in `design.md`
- [x] 1.4 Run `pnpm exec openspec validate redesign-app-frame --strict`
- [x] 1.5 Obtain explicit approval of the planning artifacts before Red (João, 2026-12-09)

## 2. Setup — dependencies and tokens (no behaviour)

- [x] 2.1 Install `expo-haptics` and `expo-navigation-bar` with `pnpm exec expo install`, pinned; add the config plugin and the `app.json` changes (name, icon, splash, `userInterfaceStyle`); run `pnpm run doctor` (evidence: both pinned at 57.0.3; doctor fails only on 6 pre-existing patch mismatches of untouched packages, 16/17 checks pass)
- [x] 2.2 Carry over the token additions (`tokens.json`, `tokens.ts`, `tailwind.config.js`) and `src/shared/motion`; run `pnpm typecheck` and `pnpm lint` (evidence: typecheck, lint, format:check clean; 140/140 tests pass; theme fixed to light in `theme.tsx`, `bulb` tokens left to `app-dark-theme`)

## 3. Cycle 1 — tabs, header and back (spec: app-frame Tabs of the signed-in app, Tab content is kept, Back behaviour of the tabs, Frame header; churn-risk Churn-risk tab)

- [x] 3.1 Red: developer writes tests with `expo-router/testing-library` for every scenario of these requirements (tab list and selected state, Início after sign-in and restore, no tab bar on the sign-in form, returning to Risco without the loading state, back from Risco shows Início, header greeting and titles, "Atualizar lista" in the header on Risco, list without a session); rewrite `churn-risk-navigation.test.tsx` for the tab; add signature-only placeholders
- [x] 3.2 Run the narrowest commands and confirm every new test fails on its assertion
- [x] 3.3 Obtain explicit confirmation before Green (João, 2026-12-09)
- [x] 3.4 Green: `AppFrame`, `AppShell`, frame header and tab bar, `Tabs` layout with `backBehavior="firstRoute"`, the auth home and the churn-risk list inside `AppShell`, `src/services/haptics`, `src/services/system-bars`; remove the home's temporary button; rerun the tests (evidence: 18 cycle-1 tests pass; S1-05 auth tests now mount the real routes via `openApp`, greeting read from the header; full suite 153/153, typecheck, lint, format clean)
- [x] 3.5 Obtain explicit confirmation before Refactor (João, 2026-12-09)
- [x] 3.6 Refactor or record why none is needed; rerun the tests — not needed (João, 2026-12-09): the frame came from the reviewed preview already split into small files and the tests share one helper; the only duplication, the quiet refresh on returning to a tab, moves into a shared session query when `contract-alerts` needs it

## 4. Cycle 2 — profile card and sign-out (spec: app-frame Profile card; auth Sign-out in progress, Sign-out; removal of Home greeting)

- [x] 4.1 Red: developer writes tests for opening and closing the card (back, tap outside, Esc on web), initials and accessible name with expanded state, "Gerente", "Saindo…" while the server has not answered, content kept while signing out, retry disabled, nothing of the previous session after signing in again; tests for `requestSignOut` waiting for its listeners and for `onSignedOut` in `src/services/session/__tests__/`; rewrite the S1-05 home tests that expect "Sair" on the home; add signature-only placeholders
- [x] 4.2 Run the narrowest commands and confirm every new test fails on its assertion
- [x] 4.3 Obtain explicit confirmation before Green (João, 2026-12-09)
- [x] 4.4 Green: profile card, `requestSignOut` returning a promise, `announceSignedOut`/`onSignedOut` and the caches and per-tab state clearing on it; rerun the tests (evidence: profile card in `frame/profile-menu.tsx`, `requestSignOut` awaits its listeners, `announceSignedOut` clears the Risco list; suite 168/168, typecheck, lint, format clean) Review fix (main session): a tab re-rendering while the session ended republished its header over the sign-in form; `AppShell` now withdraws its header when it loses focus, with the test "leaves no header or tab bar over the sign-in form after signing out from Risco" written first (failed, then passed).
- [x] 4.5 Obtain explicit confirmation before Refactor (João, 2026-12-09)
- [x] 4.6 Refactor or record why none is needed; rerun the tests Done (João, 2026-12-09): the three session signals share `createSignal` in `src/services/session/signal.ts`; the same 169 tests stay green

## 5. Cycle 3 — reduced motion, wide screens and off-screen tabs (spec: app-frame Reduced motion in the frame, Wide screens, Off-screen tabs are not reachable)

- [x] 5.1 Red: developer writes tests with the reduced-motion setting faked at `AccessibilityInfo` (tab change and profile card reach their final state at once), the window width set to 1280 (column no wider than 600), and the hidden tab inert on web; add signature-only placeholders
- [x] 5.2 Run the narrowest commands and confirm every new test fails on its assertion
- [x] 5.3 Obtain explicit confirmation before Green (João, 2026-12-09)
- [x] 5.4 Green: motion checks in the frame, the centred column and `inert` on unfocused tabs; rerun the tests Done: only the profile card needed it (opens and closes at once with reduced motion); the tab change, the frame's appearance, the column and `inert` came with cycle 1 and their tests pass as regressions; 181 tests green
- [x] 5.5 Obtain explicit confirmation before Refactor (João, 2026-12-09)
- [x] 5.6 Refactor or record why none is needed; rerun the tests — not needed (João, 2026-12-09): two short reduced-motion branches following the pattern the tab change already uses

## 6. Consolidation

- [x] 6.1 Run `pnpm format:check`, `pnpm verify`, `pnpm test:coverage`, `pnpm build` and `pnpm run doctor` Done: all green except `doctor`, whose only failure lists patch updates inherited from `develop` (see the change summary)
- [x] 6.2 Check by hand on Android (Samsung A34) and on web at 390 px and 1280 px: tabs, back, header, profile card, "Saindo…", the scroll position kept when returning to Risco and the header inside the safe areas Esc closing the profile card on web, the keyboard focus skipping the hidden tab on web, and the 600-point column measured at 1280 px (not assertable under Jest); axe WCAG 2.1 AA on web Done: web at 390 and 1280 px by the main session (see the change summary); Samsung A34 by João (2026-12-09), no issue reported
- [x] 6.3 Write `docs/changes/redesign-app-frame.md` from `docs/templates/change.md`, declaring the new native build
- [x] 6.4 Write `docs/adr/0002-signed-in-frame.md` from `docs/templates/adr.md`
- [x] 6.5 Obtain explicit confirmation immediately before archiving (João, 2026-12-09)
