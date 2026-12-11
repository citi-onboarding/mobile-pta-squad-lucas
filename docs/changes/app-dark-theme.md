---
change_id: app-dark-theme
date: 2026-12-09
status: in-progress
owners: [João]
tags: [mobile, theme, dark-mode, app-frame, accessibility]
related_adrs: [ADR-0004]
openspec_change: openspec/changes/app-dark-theme/
---

# Dark theme in the signed-in app, chosen on the profile card

## Objective

Offer the manager the web portal's dark theme on the signed-in screens, switched from the profile card and remembered on the device, while the sign-in stays light.

## Change made

- `src/services/storage/theme-preference.ts`: `"light"` or `"dark"` under `preferences:theme`, outside the session cache prefix; read and write failures are swallowed (read gives `null`, so light).
- `src/shared/components/theme.tsx`: `ThemeProvider` starts light, applies the stored choice once read and exposes `toggle()`, which flips the theme and writes it without waiting.
- `src/shared/components/theme-toggle.tsx`: `DarkModeRow` and `ThemeBulb` (the web's bulb, lit in light, off in dark; no animation with reduced motion) in the profile card, between the role and "Sair"; the row is a switch named "Modo escuro" with its checked state.
- `app-shell.tsx`: the sign-in and the session check render in a light `ThemeScope`; the frame and each `Modal` (profile card, bottom sheets) open their own scope with the chosen theme.
- `tokens.json`: the bulb colours; the dark palette was already there from `redesign-app-frame`.

## Resulting behavior

- First use on a device: light, "Modo escuro" off.
- Turning "Modo escuro" on darkens header shadows, content, tab bar, profile card and sheets at once; the card stays open and the tab stays selected.
- The choice is kept when the app is reopened and after signing out and in; the sign-in form and the session check are always light.
- A refused write still applies the choice until the app closes; an unreadable stored choice opens light.

## Impact

- **Native build:** not required; `app.json` keeps `userInterfaceStyle: "light"` because the theme is the app's choice, not the system's.
- **API:** none.
- **Navigation:** none.
- **Platforms:** web checked by hand in both themes; Android pending (cold start with dark stored); iOS not verifiable locally.
- **Risks:** a colour written outside the themed tokens would not switch; R6 and axe in both themes guard it (ADR-0004).

## Validations executed

- Red (batch): 7 tests failing on the assertion (6 new for "Dark theme" and the updated "Opening the profile"); Green with João's go-ahead; Refactor not needed (recorded in tasks).
- Under Jest the CSS variables of NativeWind `vars()` are not exposed, so tests observe the theme through the switch's checked state and the per-theme elevations (`useElevation`), compared with `shadows.light`/`shadows.dark` from the tokens; storage failures are faked at AsyncStorage.
- `pnpm verify` → typecheck, lint, 254 tests, `openspec validate --all --strict` (8 passed): all passed. `pnpm test:coverage` → 97.3% lines overall. `pnpm build` → exported.
- Manual check on web against the simulated portal API, 390 and 1280 px: switching on Risco with the card open, every tab and both sheets in dark, sign-in light after reload with dark stored, dark again after signing in.
- axe WCAG 2.1 AA on web in dark and light (Risco, Avisos, both sheets): no contrast violation; only the known react-native-web `label-content-name-mismatch` artifacts.
- Pending: manual check on Android (Samsung A34), mainly a cold start with dark stored (no light flash in the frame).

## Related artifacts

- Proposal, specs, design and tasks: `openspec/changes/app-dark-theme/`.
- ADR: `docs/adr/0004-dark-theme-as-device-preference.md`.

## Usage

Screens use the themed tokens (`bg-surface`, `text-ink`…) or `useThemeColors()` / `useElevation()` for props that take no class name; a new `Modal` wraps its content in `ThemeScope`.

## Implementation notes

- On a cold start the stored choice is read asynchronously; the session check is light by design, so the read normally finishes before the frame shows. To confirm on the A34.

- Follow-up adjustments after the batch, kept as their own commits: the theme fade through a short film over the frame and `useSelectedTheme` (the switch follows the choice at once, the screen behind the film) in `30bba2a`, `ca1d218` and `1f17457`; the day bulb (lit in day tones on a light tile, the night layers fading over it) and a quicker fade (35 ms closing, 80 ms opening) in `80140c4`. The dark-mode switch track was later extracted to `switch-track.tsx` by `biometric-unlock`.
