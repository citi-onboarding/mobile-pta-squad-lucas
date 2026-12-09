## Why

The signed-in app is a stack of separate screens: the home holds the greeting, a temporary "Clientes em risco" button and "Sair", and the churn-risk list is pushed on top with a back arrow. Every new area (contract alerts, the S3-03 home) would add another pushed screen and another button on the home. The manager needs one stable frame where each area is a tab, the header always says where she is, and account actions live in one place, so the app reads as one product rather than a template.

## What Changes

- The signed-in app gets one frame: a navy header with the greeting and the active area's title and action, a light sheet with the area's content, and a tab bar at the bottom. In this change the tab bar has two tabs, Início and Risco; Avisos comes with `contract-alerts`.
- Changing tab keeps each tab's content, scroll position and filter; content cross-fades and slides a short distance from the side of the tab it comes from. The device's reduced-motion setting turns every frame transition into an immediate change.
- The system back action from any tab returns to Início; from Início it leaves the app.
- **BREAKING (behavior):** the churn-risk list is no longer pushed over the home with its own back arrow; it is the Risco tab. The home's temporary "Clientes em risco" button and its "Sair" button are removed from the home.
- The avatar with the manager's initials in the header opens a profile card with the full name, the role ("Gerente") and "Sair". The card closes on a tap outside it, on the system back action and on Esc (web).
- "Sair" keeps the card open, reading "Saindo…" and disabled, until the session has ended; what is on screen stays as it is until the sign-in form appears, and only then is the previous session's data forgotten.
- On screens wider than 600 points the frame is a centred column no wider than 600 points.
- Visual tokens grow a type scale, spacing and radii by role, elevations per theme and a deeper navy set; motion durations and curves live in one place. These are implementation, not requirements.
- New native build: `expo-haptics` (light tap on tab change and on presses) and `expo-navigation-bar` with its config plugin (system navigation bar colour), plus `app.json` changes (app name "DistriLux", icon, navy splash, `userInterfaceStyle: "light"`). Not a JavaScript-only update.

## Capabilities

### New Capabilities

- `app-frame`: the signed-in frame — tabs, header with greeting, title and action, profile card, back behaviour, wide-screen column and reduced motion.

### Modified Capabilities

- `auth`: "Home greeting" moves the greeting to the frame and "Sair" to the profile card; "Sign-out in progress" describes "Saindo…" on the profile card and requires the screens to keep their content until the sign-in form appears.
- `churn-risk`: "Opening the churn-risk list" becomes the Risco tab; back returns to Início instead of popping a pushed screen.

## Impact

- Navigation: `src/app/_layout.tsx` moves from `Stack` to `Tabs` inside one frame; `src/app/churn-risk.tsx` stays the route of the Risco tab; no deep link changes.
- Code: new frame under `src/shared/components` (frame, header, tab bar, profile card, `PressableScale`, `Icon`), `src/shared/motion`, `src/services/haptics`, `src/services/system-bars`, new session signal in `src/services/session` (session ended); `src/features/auth` home and sign-out; `src/features/churn-risk` list screen inside the frame.
- API: none; no new endpoint, no contract change.
- Dependencies and build: `expo-haptics`, `expo-navigation-bar` (installed with `pnpm exec expo install`, pinned); `app.json` changes; requires a new native build; `pnpm run doctor` and `pnpm build` run.
- Security and privacy: the profile card shows only the name and role already stored for the session; no new data stored.
- Accessibility: tab bar as a tab list with selected state; header avatar as a button with "Perfil de <nome>" and its expanded state; the off-screen tabs are hidden from assistive technology and out of the keyboard order on web.
- Tests: the S3-06 navigation tests (`churn-risk-navigation.test.tsx`) and the S1-05 home and sign-out tests are rewritten for the frame.
- Documentation: `docs/changes/redesign-app-frame.md`; ADR candidate for `Tabs` with one frame.

### Out of scope

- Contract alerts, the Avisos tab and its badge (`contract-alerts`).
- Dark theme and its switch in the profile card (`app-dark-theme`).
- Início content beyond the greeting moving to the header (`transition-home`; S3-03 for portal figures).
- The sign-in scene (`redesign-sign-in`) and the churn-risk cards, filter and detail (`redesign-churn-risk`).
- A compact header on scroll.
