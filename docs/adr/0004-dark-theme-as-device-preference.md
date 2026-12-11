---
title: ADR-0004
status: accepted
date: 2026-12-09
owners: [João]
tags: [mobile, theme, design-tokens, accessibility]
supersedes: null
superseded_by: null
---

# 0004: The signed-in app has a light and a dark theme, chosen in the app and kept as a device preference

## Context

The web portal already offers a dark theme and the manager reads the app early and late in the day. A theme touches every screen: once colours can change at runtime, every component has to take them from a theme instead of fixed tokens, and every portal (`Modal`) has to carry the theme with it, because on web CSS variables do not cross a portal. The sign-in has its own scene and was accepted in light only. `redesign-app-frame` prepared the dark palette and a provider fixed at light; `app-dark-theme` turns it on.

## Decision

- Themed colours are CSS variables set by NativeWind `vars()` from `tokens.json` (`themes.light`, `themes.dark`) and read through themed classes (`bg-surface`, `text-ink`…), or through `useThemeColors()` / `useElevation()` for props that take no class name. Literal colours stay forbidden (R6).
- The theme is the app's choice, switched by "Modo escuro" on the profile card; the app does not follow the system appearance, and `app.json` keeps `userInterfaceStyle: "light"`.
- The choice is a device preference (`preferences:theme` in AsyncStorage), kept across sign-outs and outside the session cache; failures fall back to light.
- Only the signed-in frame and its portals apply the chosen theme; the sign-in and the session check are always light. Every `Modal` opens its own `ThemeScope`.
- Both themes must pass WCAG 2.1 AA contrast; axe runs in both at consolidation.

## Consequences

### Positive

- One switch changes every signed-in surface in the same render, with no per-screen work.
- The palette stays in one file shared with the web portal's colours.

### Negative

- Every new component and every new `Modal` must use themed tokens and a `ThemeScope`, or it stays light in dark mode.
- Under Jest the CSS variables are not observable; tests read the switch state and per-theme values instead, and colour is checked by hand and by axe.
- A cold start with dark stored depends on an asynchronous read before the frame appears.

## Alternatives considered

### Follow the system appearance (`useColorScheme`)

No switch to build, but the manager could not choose a theme different from the phone's, and the sign-in scene would have needed a dark version.

### Two static token sets swapped by a key on the root

Simpler to observe in tests, but remounts the whole tree on switching (losing the tabs' state that ADR-0002 keeps) and does not reach portals on web.

### Store the choice with the session

It would be forgotten on every sign-out, against the decision that the theme belongs to the device.

## References

- `openspec/changes/app-dark-theme/` (proposal, design, `app-frame` delta).
- `docs/changes/app-dark-theme.md`.
- ADR-0002 (signed-in frame).
