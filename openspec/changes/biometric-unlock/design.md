## Context

The session of the manager app lives in `useManagerSession` (state `checking`, `signedOut`, `signedIn`), the credential in `services/session` (the device's secure store) and the sign-in in `SignInForm`, which already carries the 3D scene and the connection into the home (`redesign-sign-in`, ADR-0005). The profile card (`redesign-app-frame`, ADR-0002) holds the dark-mode switch and "Sair". The unlock was first built on a preview branch and tried on a Samsung A34; this change specifies and tests what was learned there. See `proposal.md` for the motivation and the scope; ADR-0006 records the decision.

## Goals / Non-Goals

**Goals:**

- A lock that the manager chooses, that never keeps a password, and that cannot show the home before the owner is confirmed.
- A lock screen on the same `SignInForm` element as the sign-in, so the scene is not remounted when the fingerprint is accepted and the connection plays from it.
- Tests that run the lock, the relock and the "Sair" that locks through the real routes, with only the reader and the app state faked.

**Non-Goals:**

- Protecting the stored credential at rest with the fingerprint: the lock is a gate in the app (see Risks).
- An in-app PIN, or a configurable lock delay.

## Decisions

### The lock is a session state, and the credential stays out of the state

`SessionState` gains `locked { user, askNow }`. A locked state carries only the stored identity (for the first name). The stored session and the server's check are held in a ref (`pendingCheck`) until the owner is confirmed; the screen state never holds the credential while locked, so a render of the lock screen cannot hand it to a screen. The lock is applied when the app opens (`restore` with `canLock`), when it returns after 30 s (the `AppState` listener) and when "Sair" is chosen with the unlock on.

- Rejected: an overlay above the home. The home would stay mounted (its queries running, its content in the accessibility tree) behind the cover.

### One gate for every tab

The session owner (`useManagerSession`) lives in the Início route, so on its own it cannot cover the other tabs: a lock that comes while Risco is open, or a link that opens the app on Risco, left the list and the frame in view. `services/session` gets a gate, `"open"` only while the state is `signedIn` and `"closed"` while it is checking, locked or signed out, with a read and a subscription like its other signals. The hook publishes it from a layout effect (before the first paint). `AppFrame` obeys it: with the gate closed it draws no header and no tab bar, and sends the router to `/`, where `ManagerApp` shows the lock screen or the sign-in. Without a session owner mounted (tests of the frame alone) the gate reads open, since there is nothing to ask; the hook resets it when it unmounts.

The Início route stops being lazy (`options={{ lazy: false }}` on its `Tabs.Screen`, navigation configuration only, R1): a cold link into Risco otherwise never mounts the hook, the app reads the stored session on its own and the reader is never asked. With the gate closed the app ends on `/`; after the fingerprint it shows Início, and the route of the link is not restored (out of scope: it needs a destination kept across the lock).

- Rejected: a second lock inside each tab. Every new tab would have to remember it, and a forgotten one would leak.
- Rejected: moving the session owner above the navigator. It would put the session in the route layout (R1) and rewrite how the tabs read their data (ADR-0003).

### A lock invalidates the checks in flight

`signOutCount` becomes a generation, bumped by every sign-out and every `lock()`, and read when a check starts (`restore` reads it first, so a retry that was already loading the session is also old) and again in `applyResult`. A check that began before the lock is ignored when it answers. Without it, a "Tentar novamente" pending while "Sair" locked the app put `signedIn` back and showed the home with no fingerprint.

### "Sair" says it locks

With the unlock on the label "Sair" no longer says what happens, so the item carries an accessibility hint ("O app fica bloqueado e abre com a digital"), shown only while the unlock is on and the reader is ready. The visible label stays "Sair" (João's decision of 10/12).

### The check runs behind the lock

The server's check starts when the lock appears, not when the fingerprint is accepted, so an accepted fingerprint finds the answer (or waits for it). A refused session (`401`, or a role that is not manager) is applied at once: the sign-in with the notice, with no fingerprint needed, and `pendingCheck` is cleared so a fingerprint accepted later finds nothing to open. Any other failure is applied when the owner is confirmed, as a restore without the lock does.

### The reader opens by itself, except after "Sair"

`askNow` is true when the app opens or returns from the background, so the reader appears with the lock screen. After "Sair" it is false: asking right after the manager chose to leave would be absurd; the button, or the next opening, asks. The auto-ask lives in the manager screen (an effect on `askNow`), and `unlock` ignores a second call while a reader prompt is open.

### The phone's PIN is the alternative

`authenticateAsync` is called with `disableDeviceFallback: false`, so the PIN, pattern or password of the phone is accepted when the fingerprint fails or is not recognised. Rejected: an in-app PIN (a second secret to store, forget and reset). A cancel (`user_cancel`, `system_cancel`, `app_cancel`) is told apart from an error because the switch stays silent on a cancel and speaks on an error.

### "Sair" locks while the unlock is on (decision of João, 10/12)

The app exists only for the manager level, so "Sair" does not need to forget her: it locks, keeps the session on the phone and on the server and shows the lock screen, and "Entrar com outra conta" is the full sign-out. With the unlock off "Sair" is the full sign-out, as it always was. Rejected: keeping "Sair" as a full sign-out (the next opening would ask for the password again, which defeats the unlock, and the app has no other way to leave a session than the lock screen's button).

### Locking after the background needs no new check

On return after 30 s the open session is already verified, so the lock is built with a check that is already answered (`{ me: user }`) and a fingerprint opens the home without a request. The background time is stamped when the app goes to the background and read on `active`.

### The preference belongs to the device

`biometricPreference` is an `AsyncStorage` flag (`"on"` or `"off"`), like the theme (ADR-0004): it is not cleared by a sign-out. It holds no secret. The lock is applied only when the flag is on and the reader still has something enrolled; if the enrolment is removed later the app opens as it did before the unlock (see Risks).

### The switch is offered only when it can work

`BiometricRow` asks the reader's service whether there is hardware and an enrolment (`isAvailable`, false on web or on any error) and renders nothing otherwise. Turning on reads the reader first, so the flag is never on for a reader that does not work.

### One switch track for two rows

The amber track and knob of the dark-mode row moved to `SwitchTrack` so both rows share it. The behavior of the dark-mode row does not change; its own tests stay green. The fingerprint icon is navy on the light amber tile and white in the dark theme, where navy disappears.

### Dependency and permissions

`expo-local-authentication` 57.0.3 (exact, via `expo install`, D8). Its config plugin writes `NSFaceIDUsageDescription` (our Portuguese text, set in `app.json`) and the Android permissions `USE_BIOMETRIC` and `USE_FINGERPRINT`, which have no user-facing text of their own: Android shows the system's sheet. `test/setup.ts` fakes the module as a device boundary, with no hardware by default, so that no other test ever locks.

### The scene on the lock screen

`redesign-sign-in` skips the early scene build when a session is stored. A device with the unlock on opens on the lock screen, so the scene is built on mount, about 0.3 s on a desktop CPU and more on a phone, while the reader sheet is also opening. The same `SignInForm` element carries the scene from the lock to the sign-in (after "Entrar com outra conta") and to the connection, so it is built once. Whether the first frames stutter on the A34 is checked by hand; if they do, the early build can be started when the app knows it will lock (the preference is read at the same moment as the session).

### How it is tested

Tests mount the real routes. The device boundaries are faked: `expo-local-authentication` (answers set per test), `AppState` (the listener is captured so the test sends `background` and `active`) and the clock (fake timers with a set time). The connection from the lock reuses the sign-in's GPU fake (`GLView` with a context, a renderer that draws nothing). The app configuration is read directly for the Face ID text. What no test can check: the real reader sheet, the feel of the lock on the A34 and the iOS Face ID prompt.

## Risks / Trade-offs

- [The lock is a gate in the app, not encryption: the credential sits in the secure store as before, and a rooted phone or a backup could read it] → named in ADR-0006; the secure store is the same used before, and the data is a session token that the server can revoke ("Entrar com outra conta" and the 401 path end it). Encrypting it with the fingerprint (`requireAuthentication`) is a later decision, with its own cost (a token that cannot be read in the background).
- [If the owner removes every fingerprint the app stops locking, because the reader no longer has anything enrolled; the phone's PIN is enough to reach the enrolment settings] → accepted: the code only asks `isEnrolledAsync`, and whoever holds the PIN is the owner for the system too; the switch itself disappears from the card at that point.
- [A token that stays valid on the server and on the device while the app is locked] → accepted and named in ADR-0006: the lock hides the app, it does not end the session; expiry and revocation belong to the backend.
- [Any fingerprint or face enrolled on the phone, or its PIN, opens the app] → inherent to the operating system's prompt; the app cannot tell the owner's finger from another enrolled one.
- [Tabs mounted behind the lock (Avisos is not lazy, and Início now is not either) read their data with the stored credential before the fingerprint] → accepted: the data is held in memory and never drawn while the gate is closed.
- [An accepted fingerprint races the server's check] → the unlock waits for the check; a `401` that arrives first wins and clears the pending session.
- [The relock reads `Date.now`, so a clock change could skip or force a lock] → accepted: the worst case is one extra or one missing prompt.
- [A heavy scene build on the lock screen] → checked by hand on the A34.
- [A new native build] → declared in the proposal, the change summary and the pull request.

## Migration Plan

Needs a new native build (a native module, a config plugin and an `Info.plist` key); it cannot ship as a JavaScript-only update. No data migrates; the flag starts off on every device, so an existing install behaves as before until the manager turns the switch on. Rollback is reverting the change and rebuilding; the leftover flag in the device storage is inert.
