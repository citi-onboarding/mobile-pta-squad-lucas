## Why

The manager reads the app at the start and the end of the day, often in dim light, and the web portal she also uses already offers a dark theme. The signed-in frame (`app-frame`) is fixed in light: `redesign-app-frame` left the dark palette in the tokens and the theme provider fixed at light, waiting for this change.

## What Changes

- The profile card gains a "Modo escuro" switch, between the role and "Sair", drawn as the web's bulb (lit in light, off in dark).
- Turning it on switches every signed-in screen at once — frame, tabs, profile card and detail sheets — to the dark palette of the web portal; the navy header stays navy.
- The choice is a device preference: the first use opens light, and the last choice is kept across reopenings and sign-outs. A choice that cannot be stored still applies until the app is closed; an unreadable preference opens light.
- The sign-in form and the session check stay light whatever the choice.
- JavaScript only: the dark palette is already in `tokens.json` (setup of `redesign-app-frame`); `app.json` keeps `userInterfaceStyle: "light"`, because the theme is the app's choice, not the system's. No new dependency, no config-plugin change, no permission.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `app-frame`: "Profile card" gains the "Modo escuro" switch; adds "Dark theme".

## Impact

- Navigation: none.
- Code: `src/shared/components/theme.tsx` (provider reads and writes the preference, exposes `toggle`), `theme-toggle.tsx` (`DarkModeRow`, `ThemeBulb`), the profile card; `src/services/storage/theme-preference.ts` (key `preferences:theme`, outside the session cache prefix); every portal (`Modal`) keeps its own `ThemeScope`.
- API: none.
- Environment: none.
- Security and privacy: stores only `"light"` or `"dark"` in AsyncStorage; nothing about the user.
- Accessibility: the switch has the switch role, the name "Modo escuro" and the checked state; both themes pass axe WCAG 2.1 AA contrast on web.
- Tests: new tests for the switch, the preference and the sign-in staying light; the profile-card tests of `redesign-app-frame` grow the new row.
- Documentation: `docs/changes/app-dark-theme.md`; ADR candidate (dark theme in the app: theme variables, device preference, light sign-in), evaluated at close.

### Out of scope

- Following the system's light or dark setting.
- Dark theme on the sign-in form and the session check (`redesign-sign-in` keeps its own scene).
- Changing the colour of the system bars with the theme (the header and the tab bar are navy in both themes).
