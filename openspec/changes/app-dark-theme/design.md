## Context

`redesign-app-frame` set up theme variables with NativeWind `vars()`: `tokens.json` holds `themes.light` and `themes.dark` (the web portal's palettes), `tailwind.config.js` maps the themed tokens to `rgb(var(--c-…))`, and `src/shared/components/theme.tsx` provides `ThemeProvider`, `ThemeScope`, `useThemeColors` and `useElevation` with the theme fixed at light. The sign-in and the session check render outside the signed-in frame. The preview (`.design-mobile`, accepted on 2026-12-09) has the switch working.

## Goals / Non-Goals

**Goals:**

- One switch that changes every signed-in surface in the same render, portals included.
- A device preference that outlives the session, kept apart from the session cache.

**Non-Goals:**

- Following the system appearance (`useColorScheme`).
- Theming the sign-in scene.

## Decisions

### Theme in the provider, preference in `src/services/storage`

`ThemeProvider` starts light, reads `themePreference` once on mount and applies a stored choice; `toggle()` flips the theme and writes it without waiting. `themePreference` (`src/services/storage/theme-preference.ts`) keeps `"light"` or `"dark"` under `preferences:theme`; read and write failures are swallowed (read gives `null`, so light).

- Rejected: storing the theme under the session cache prefix (it would be removed on sign-out, and the decision is that it stays); `expo-secure-store` (not a secret, and slower on every launch).
- Trade-off: on a cold start with dark stored, the first frame after the session check may render light for one read of AsyncStorage. Accepted: the session check is light by design and the read finishes before the frame appears in practice; checked by hand on the A34.

### Light outside the frame

The provider wraps the app, but only the signed-in frame and its portals apply `ThemeScope` with the chosen theme; the sign-in and the session check render with the light scope. Each `Modal` (profile card, bottom sheet) opens its own `ThemeScope`, because on web CSS variables do not cross a portal.

### Switch drawn as the web's bulb

`DarkModeRow` in the profile card: label "Modo escuro" and a `ThemeBulb` (lit in light, off in dark), the whole row a switch with the checked state. With reduced motion the bulb changes without animating.

### How tests observe the theme

Tests read the switch's checked state and the theme variables applied by the frame's scope (for example the resolved `--c-surface` on the frame root, or `useThemeColors` through a rendered colour), never a snapshot.

## Risks / Trade-offs

- [A colour hard-coded outside the tokens would not switch] → R6 already forbids literal colours; axe contrast in both themes at consolidation.
- [Charts or icons that take raw colours] → they read `useThemeColors()`, which follows the theme.

## Migration Plan

JavaScript only. Rollback is reverting the change; the stored `preferences:theme` key is ignored by older versions.
