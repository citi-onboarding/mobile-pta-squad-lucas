---
title: ADR-0002
status: accepted
date: 2026-12-09
owners: [João]
tags: [navigation, mobile, frame, session]
supersedes: null
superseded_by: null
---

# 0002: The signed-in app is one frame around a tab navigator; screens only declare their title, action and tab

## Context

Until S3-06 the signed-in app was a `Stack`: the home with the greeting, a temporary "Clientes em risco" button and "Sair", and the churn-risk list pushed over it with its own header. Every new area (contract alerts, the S3-03 home) would have added another pushed screen and another button on the home, and the header lived inside each screen.

The redesign preview showed two concrete problems with that shape. With `Stack` and no animation, each push remounted the screen and its content appeared at opacity 0 for a moment; on Android the navy background showed through between screens. With the navigator's own header and tab bar, the header fades with the content on a tab change.

Every feature that adds an area builds on whatever shape the signed-in app has, so this is a cross-cutting, hard-to-reverse decision. It was taken in change `redesign-app-frame`.

## Decision

- `src/app/_layout.tsx` renders `AppFrame` around expo-router `Tabs`, with the navigator's tab bar hidden, `headerShown: false` and `backBehavior="firstRoute"`. The frame (`src/shared/components/frame/`) owns the header (greeting, title, header action, profile card), the light sheet and the tab bar, mounted once.
- A screen of the signed-in app wraps its content in `AppShell({ title, active, action })`. While focused it publishes those props to the frame through a context; when it loses focus or unmounts it withdraws them. Screens never render a header or a tab bar of their own.
- Tabs stay mounted after their first visit. A tab's state must therefore be cleared when the session ends: areas clear on `onSignedOut` (`src/services/session`), emitted by the auth feature after the sign-out has completed.
- Account actions (profile, sign-out) live in the frame's profile card, not on any screen.
- Future areas (contract alerts, the S3-03 home) are new `Tabs.Screen` entries plus a tab in `src/shared/components/frame/tabs.ts`; they must not reintroduce pushed screens for top-level areas.

## Consequences

### Positive

- Changing tab cross-fades only the content; header and tab bar never remount or flash.
- Each area keeps its scroll, filters and data between visits.
- A new area costs a route, a tab entry and an `AppShell`, with no change to the other screens.

### Negative

- The header no longer lives in the screen's tree: a header action is passed as an element through the context, and only the focused screen may publish.
- Tabs stay mounted, so every area must forget its data on `onSignedOut`; forgetting it leaks the previous session into the next one.
- Tests of signed-in screens mount the real routes (`./src/app`) instead of a single component.

## Alternatives considered

### `Stack` with per-screen headers and no animation

Kept the S3-06 code, but remounted each screen on every push, showed the content at opacity 0 for a frame and let the navy background through on Android.

### `Tabs` with the navigator's own header and tab bar

Less code, but the header is part of each screen and fades with the content on every tab change; the tab bar's look and the sliding indicator would be limited to the navigator's options.

## References

- OpenSpec change `openspec/changes/redesign-app-frame/` (design: "`Tabs` inside one frame").
- Change summary `docs/changes/redesign-app-frame.md`.
- ADR-0001 for the session boundary that the sign-out signals extend.
