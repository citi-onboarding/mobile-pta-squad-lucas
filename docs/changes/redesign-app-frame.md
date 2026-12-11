---
change_id: redesign-app-frame
date: 2026-12-09
status: in-progress
owners: [João]
tags: [mobile, navigation, app-frame, auth, churn-risk, redesign]
related_adrs: [ADR-0002]
openspec_change: openspec/changes/archive/2026-12-09-redesign-app-frame/
---

# Signed-in frame with tabs, header and profile card

## Objective

Give the signed-in manager one stable frame — tabs between areas, a header that says where she is, account actions in one place — instead of a stack of pushed screens, so every later area (contract alerts, the S3-03 home) is a tab and not another button on the home.

## Change made

- Navigation: `src/app/_layout.tsx` moves from `Stack` to expo-router `Tabs` inside `AppFrame` (navigator tab bar hidden, `headerShown: false`, `backBehavior="firstRoute"`, cross-fade). The page is titled "DistriLux" on the web through `expo-router/head`.
- Frame in `src/shared/components/frame/` and `app-shell.tsx`: navy header with "Olá, <first name>" above the active tab's title and its action, light sheet, tab bar with Início and Risco and a sliding amber pill, a centred 600-point column on wide windows. Screens wrap their content in `AppShell({ title, active, action })`, which publishes while focused and withdraws on blur or unmount.
- Profile card (`profile-menu.tsx`): avatar with the initials of the first and last name opens an anchored transparent `Modal` with name, role ("Gerente") and "Sair". "Sair" keeps the card open, reading "Saindo…" with a spinner and disabled, until the sign-out completes.
- Session signals in `src/services/session`: `requestSignOut()` resolves only when every listener has finished; `announceSignedOut()`/`onSignedOut()` tell the screens the session has ended. All three session signals share `createSignal` (`signal.ts`). The churn-risk list forgets its data on `onSignedOut`, not on the request.
- Churn-risk: the list is the Risco tab; "Atualizar lista" is the frame's header action; returning to the tab refreshes the list in the background and keeps the rows.
- Home: the greeting moves to the header; the temporary "Clientes em risco" button and "Sair" leave the home.
- Motion: `src/shared/motion` holds durations, curves and the reduced-motion flag; with reduced motion the tab change, the frame's appearance and the profile card show their final state at once.
- Native: `expo-haptics` (behind `src/services/haptics`) and `expo-navigation-bar` with its config plugin (behind `src/services/system-bars`), both 57.0.3; `app.json` gets the name "DistriLux", navy icons and splash and `userInterfaceStyle: "light"`.
- Tokens: type scale, spacing and radii by role, elevations per theme, deeper navy set; a light-only `ThemeProvider` (the dark switch arrives with `app-dark-theme`).

## Resulting behavior

- After signing in or restoring a session, the manager sees Início with the tabs Início and Risco; the tab bar is a tab list with the selected state.
- Choosing Risco shows "Clientes em risco" with "Atualizar lista" in the header; going back shows Início; from Início, back leaves the app.
- Returning to a tab keeps its content without the loading state; Risco refreshes quietly.
- The avatar "Perfil de Fernanda Cavalcanti" opens the card with name, "Gerente" and "Sair"; a tap outside, the system back action and Esc (web) close it.
- "Sair" keeps the card open with "Saindo…" until the server answers; the lists stay on screen meanwhile; the sign-in form then appears with no header or tab bar, and nothing of the previous session shows after signing in again.
- On a 1280-point window the frame is a centred 600-point column.
- With the device asking for reduced motion, nothing in the frame moves.
- On web, the hidden tab is out of the keyboard order and of the accessibility tree.

## Impact

- **Native build:** required. `expo-haptics`, `expo-navigation-bar` (config plugin) and the `app.json` changes cannot ship as a JavaScript-only update. Expo Go already bundles both modules, so development on the team's phones is unaffected.
- **Navigation:** the S3-06 pushed list becomes a tab; no deep link changes (`/` and `/churn-risk` keep their paths).
- **API:** none.
- **Platforms:** Android and web checked; iOS not verifiable locally. Haptics are a no-op on web.
- **Risks:** a future area that forgets to clear its state on `onSignedOut` would leak the previous session (ADR-0002).

## Validations executed

- Cycles 1–3, Red before Green with João's confirmation at each transition: cycle 1 → 15 of 18 new tests failing on the assertion, then green; cycle 2 → 30 failing (new and rewritten S1-05 sign-out tests), then green; cycle 3 → 2 of 12 failing (10 already covered by cycle 1, kept as regressions), then green.
- Review fix (main session, test first): "leaves no header or tab bar over the sign-in form after signing out from Risco" failed, then passed after `AppShell` withdrew its header on blur.
- `pnpm verify` → typecheck, lint, 181 tests in 25 suites, tooling tests, `openspec validate --all --strict` (4 passed), skills check: all passed.
- `pnpm test:coverage` → 96.52% statements, 90.93% branches, 96.05% functions, 98.56% lines.
- `pnpm build` → exported Android, iOS and web.
- `pnpm run doctor` → 20 of 21 checks; the failing one lists patch updates for `@expo/metro-runtime`, `expo-asset`, `expo-constants`, `expo-router` and `expo-splash-screen`, which come from `develop` and are untouched here; the two new dependencies match the SDK.
- Manual check on web (Metro web against a simulated portal API, no real backend, no ERP), 390 and 1280 px: tabs, back, header, profile card, "Saindo…" with the logout held back, sign-in clean after signing out from Risco; column measured at 600 points starting at 340 in a 1280 window; Esc closes the card; only visible controls are focusable; `document.title` is "DistriLux".
- axe WCAG 2.1 AA on web: `label-content-name-mismatch` on the avatar (initials) and the tabs (label drawn twice for the cross-fade) — react-native-web artifacts, the accessible names are correct; `scrollable-region-focusable` on the churn-risk list, inherited from S3-06's `FlatList` and left to `redesign-churn-risk`.
- Manual check on Android (Samsung A34) by João: tabs, back, header, profile card and "Saindo…", no issue reported.

## Related artifacts

- Proposal, specs, design and tasks: `openspec/changes/archive/2026-12-09-redesign-app-frame/`.
- ADR: `docs/adr/0002-signed-in-frame.md`.
- Previous change on the same screens: `docs/changes/s3-06-churn-risk.md`.

## Usage

A new area of the signed-in app adds a route in `src/app`, a `Tabs.Screen` in `_layout.tsx`, an entry in `src/shared/components/frame/tabs.ts`, wraps its screen in `AppShell({ title, active, action })`, and clears its state on `onSignedOut`.

## Implementation notes

- Under Jest, `measureInWindow` never calls back, so the profile card opens at a default anchor below the header until the avatar is measured; on the phone the first opening may move by a few points when the measure arrives.
- expo-router does not turn a screen's `title` option into the web page title; the title comes from `expo-router/head` in the layout.
- Scroll position kept between tabs and the header inside the safe areas are not assertable under Jest and were checked by hand.

- After the archive, the A34 showed Risco half lit after the pill crossed it: with the native driver, a view unbound from an animated value keeps the last opacity. Each tab now keeps its own lit value for the bar's whole life (`2111dad`). Jest does not run the native driver, so this was checked by hand.
