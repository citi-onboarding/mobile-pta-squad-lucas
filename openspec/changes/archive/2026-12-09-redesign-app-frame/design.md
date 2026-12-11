## Context

`develop` (`d0271ba`) renders the signed-in app as a `Stack` declared in `src/app/_layout.tsx`: the auth home (`Home`, with greeting, a temporary "Clientes em risco" button and "Sair") and the churn-risk list pushed over it with a header refresh button. The redesign was explored on a preview branch (`chore/mobile-redesign-preview`, worktree `.design-mobile`) and accepted visually stage by stage; this change carries its frame over test-first. The preview is the visual reference, not code to copy wholesale: every behaviour lands under a failing test first.

Constraints: R1–R7, tokens only (R6), the session ownership of S1-05 (the auth feature decides what signing in and out mean), and the `session rejected` signal of S3-06 in `src/services/session`.

## Goals / Non-Goals

**Goals:**

- One frame mounted once, so changing tab never remounts the header or the tab bar and never flashes the navy background through the sheet (seen on Android with `Stack` and `animation: "none"`).
- Each area declares only its title, its header action and its tab; the frame owns everything else.
- Sign-out that keeps the screen still until it has ended.

**Non-Goals:**

- A compact header on scroll (the scroll of a tab would have to reach the frame, outside the navigator).
- Moving existing `Animated` animations to Reanimated.

## Decisions

### `Tabs` inside one frame, instead of `Stack` with per-screen headers

`_layout.tsx` renders `AppFrame` around `Tabs` with the navigator's own tab bar hidden (`tabBar={() => null}`), `headerShown: false` and `backBehavior="firstRoute"`. The frame (`src/shared/components/frame/`) draws the header, the sheet and the tab bar once. A screen wraps its content in `AppShell({ title, active, action })`, which publishes those props to the frame through a context while the screen is focused; the frame cross-fades the title when it changes.

- Rejected: `Stack` with `animation: "none"` (each push remounted the screen with its content at opacity 0, and the navy background showed through on Android); `Tabs` with the navigator's header and tab bar (the header is part of each screen, so it fades with the content).
- Trade-off: the header no longer lives in the screen's tree, so a header action that needs the screen's state is passed as an element through the context; the frame never re-renders the screen, so publishing on every render does not loop.

### Content transition and motion tokens

Tab content cross-fades through the navigator (`tabCrossFade`, 260 ms) and slides 24 px from the side of the tab it comes from (300 ms). Durations, curves and the reduced-motion flag live in `src/shared/motion`; `prefersReducedMotion()` (read in callbacks) and `useReducedMotion()` (for rendering) read `AccessibilityInfo` once and follow its changes. Every frame animation checks it and jumps to the final state.

- Rejected: per-component durations (the preview drifted to six different values before the table).

### Profile card as an anchored transparent `Modal`

The avatar measures itself and opens a card under it in a transparent `Modal` (scale 0.95 → 1 and fade, 160 ms). The `Modal` gives back and Esc handling and a focus trap on every platform.

- Rejected: a bottom sheet (heavier for three rows; it arrives with the detail sheets of `contract-alerts` and `redesign-churn-risk`).

### Sign-out waits, and screens forget after it ends

`requestSignOut()` in `src/services/session` now returns a promise that settles when every listener has finished; the auth feature's listener is its `signOut`. A new pair, `announceSignedOut()` / `onSignedOut()`, is emitted by the auth feature after the session has ended; caches and per-tab state clear on it instead of on the request. The card shows "Saindo…" until the promise settles, then clears the frame, resets the tab history and navigates to `/`.

- Rejected: closing the card first and clearing data at once (the list turned into a skeleton behind the card while the server answered).
- Keeps R2: no feature imports another; the signals are services, as the S3-06 `session rejected` signal already is.

### Off-screen tabs are inert on web

The navigator hides an unfocused tab with `aria-hidden`, but its buttons stayed in the keyboard order (axe `aria-hidden-focus`). `AppShell` sets `inert` on its root on web while unfocused.

### Wide screens

The frame renders a column with `maxWidth: 600` centred in the window; the navy background fills the rest.

### Native dependencies

- `expo-haptics` behind `src/services/haptics` (`tap`, `select`, `success`), a no-op on web, so features never import the native module.
- `expo-navigation-bar` behind `src/services/system-bars`, with its config plugin (`enforceContrast: false`), so the Android navigation bar matches the frame.
- `app.json`: name "DistriLux", icon, navy splash, `userInterfaceStyle: "light"`.
- Both are installed with `pnpm exec expo install` and pinned; the change needs a new native build, declared in the pull request. Expo Go already bundles both modules, so the team's phones keep working during development.

### ADR

`Tabs` with one frame changes how every feature is reached and how screens declare their header, and is hard to reverse once more areas exist. It gets `docs/adr/0002-signed-in-frame.md` at close.

## Risks / Trade-offs

- [The S3-06 navigation tests and the S1-05 home tests assume `Stack` and the home's "Sair"] → rewritten in this change against the new specs; the scenarios they covered move to `app-frame`, `auth` and `churn-risk`.
- [Tabs stay mounted, so a tab keeps state across a sign-out] → per-tab state and caches clear on `onSignedOut`; covered by the "Nothing of the previous session after signing in again" scenario.
- [A native build is required for haptics and the navigation-bar colour in a release] → declared in the pull request; Expo Go covers development.
- [Header actions are passed as elements through a context] → only the active, focused screen publishes; an unfocused screen never overwrites the header.

## Migration Plan

Ships in the redesign pull request together with the other redesign changes. Rollback is reverting the pull request; there is no stored data to migrate (the theme preference arrives with `app-dark-theme`).
