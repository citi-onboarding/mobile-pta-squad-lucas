---
title: ADR-0006
status: proposed
date: 2026-12-11
owners: [João]
tags: [mobile, auth, security, biometrics, native-build]
supersedes: null
superseded_by: null
---

# 0006: The fingerprint unlock is a lock on the stored session, chosen per device, and it never stores a password

## Context

The manager app keeps the session on the phone, so whoever holds an unlocked phone opens the home with revenue and customer data. A fingerprint check on opening was tried on a Samsung A34 and worked, but it raises decisions that outlive the screen: what the check protects, what the app may keep for it, what "Sair" means once a session can be locked, and what happens when the reader changes. The app exists only for the manager level (US-016), so forgetting the person on "Sair" is not a requirement.

## Decision

- The unlock is optional and belongs to the device: a flag in the device storage (like the theme, ADR-0004), off by default, turned on from the profile card only after the reader accepts the owner, and offered only where a reader with something enrolled exists (never on web). It survives every sign-out.
- It is a lock on the stored session, not a new credential. Opening the app (or returning after 30 s in the background) puts the session in a `locked` state that carries only the identity for the greeting; the credential waits in a ref until the owner is confirmed. The server's check of the session runs behind every lock, the one after the background included, so a refused session (`401`, role changed) goes to the sign-in at once and a late fingerprint opens nothing. Every lock outdates the checks that began before it (a generation counter), so a pending "Tentar novamente" cannot reopen a locked session.
- The lock covers every tab, not only Início. The session owner publishes a session gate in `src/services/session` (`open` only while the session is confirmed), and the frame obeys it: with the gate closed no tab shows content, the header and the tab bar are not drawn, and the app goes to Início, where the lock screen or the sign-in is. The Início route is not lazy, so that a link into Risco or Avisos mounts the session owner and meets the lock instead of skipping it. The route of a link is not restored after the fingerprint: the home is shown.
- No e-mail, password or token is read or written for the fingerprint, and nothing is added to any storage but the flag.
- The phone's own PIN, pattern or password is the alternative to the fingerprint (`disableDeviceFallback: false`); the app has no PIN of its own.
- "Sair" always ends the session, with the unlock on or off: the server is told, the stored session and the cached data are removed and the sign-in is shown. "Entrar com outra conta" does the same from the lock screen. This is Lucas's decision (PO) of 2026-12-11, after the review of PR #13; it replaces João's decision of 2026-12-10, under which "Sair" locked while the unlock was on and left the token valid on the server and on the phone.
- The lock is applied only while the reader still has something enrolled (`isEnrolledAsync`); without it the app opens as it did before the unlock. The code cannot tell whether a screen lock exists, only whether a fingerprint or face is enrolled.
- With the unlock on, the app covers its content with an opaque view the moment it leaves the foreground (`inactive` or `background`), so the app switcher snapshot and the first frames after returning show nothing of the session; the content is out of the accessibility tree meanwhile. The choice is kept in memory for that moment, since there is no time to read the storage.
- The dependency is `expo-local-authentication`, pinned and installed with the SDK matrix. Its plugin adds the Face ID usage text (ours, in Portuguese) and the Android permissions `USE_BIOMETRIC` and `USE_FINGERPRINT`. It needs a new native build.

Future changes must keep: no password stored for the unlock, the credential out of the screen state while locked, the server's refusal winning over a late fingerprint, and no tab showing content while the gate is closed. `biometric-unlock.test.tsx` and `session-gate.test.tsx` hold them.

## Consequences

### Positive

- A phone left open does not show the app's data to a stranger, and the manager chooses whether to pay for it.
- Nothing new is stored that could leak: the flag is not a secret, and the stored session is the one that already existed.
- "Sair" means one thing: the session ends on the server and on the phone, whatever the switch says.
- The app switcher never shows revenue or customers while the unlock is on.
- A stolen or changed session is still ended by the server: the check behind the lock means a `401` is seen before any fingerprint.

### Negative

- It is a gate in the app, not encryption: the credential stays in the secure store as before, readable by a rooted phone, a debugger or a backup that includes it. Encrypting it with the fingerprint (`requireAuthentication`) is a later decision with its own cost.
- If every fingerprint is removed the app stops locking, and the switch disappears from the card. In the code, removing the enrolments (`isEnrolledAsync` becomes false) is enough, and whoever knows the phone's PIN can do it in the system settings: the lock is only as strong as the phone's own PIN.
- The token stays valid on the server, and on the device, while the app is locked after the background: the lock hides the app, it does not end the session. A stolen unlocked phone is protected by the lock only until someone passes the system prompt; the session's expiry and revocation belong to the backend.
- Any fingerprint or face enrolled on the phone, or its PIN, unlocks the app. The system prompt cannot tell the owner's finger from another enrolled one, and the app has no way to ask it to.
- After "Sair" the next opening asks for the e-mail and password, even with the unlock on: the unlock saves typing only while the session is kept (opening the app, returning from the background).
- Tabs mounted behind the lock (Avisos, and now Início) read their data with the stored credential before the fingerprint; the data stays in memory and is never drawn while the gate is closed.
- A new native build, an iOS Face ID prompt and two Android install-time permissions that have no prompt text of their own.
- The lock screen builds the 3D scene on mount (the early build is skipped when a session is stored); the first frames on a mid-range phone are checked by hand.
- The reader sheet, the PIN alternative and Face ID cannot be exercised in Jest; they are checked by hand on the A34 (and on an iPhone, not verified on this host).

## Alternatives considered

### Store the e-mail and password protected by the fingerprint

The manager would never retype the password, even after a full sign-out. Rejected: it puts a reusable portal password on the phone (the same one that opens the web portal), turns a lost phone into a lost password, and needs a secure store with per-read authentication on every platform. The session token can be revoked by the server; the password cannot be taken back.

### "Sair" locks while the unlock is on

The first version (João, 2026-12-10): the app exists only for the manager level, and a "Sair" that demands the password defeats the unlock. Rejected by Lucas on 2026-12-11 after the review of PR #13: the manager who chooses "Sair" expects the session to end, and the lock left the token valid on the server and on the phone and the offline copies on disk.

### An in-app PIN as the alternative

Works on phones without a reader. Rejected: a second secret to store, forget and reset; the phone's own PIN is already the alternative on every device with a reader, and a phone with neither needs no switch.

### Lock inside each tab, or move the session owner above the navigator

A lock in every tab needs each new tab to remember it, and a forgotten one leaks. Moving the session owner above the navigator puts the session in the route layout (R1) and rewrites how the tabs read their data (ADR-0003). A gate that the frame obeys keeps the tabs unaware of the lock.

### Cover the home with an overlay instead of a `locked` state

The home would stay mounted, with its queries and content in the accessibility tree, behind a view that a bug or a gesture could remove. A state that renders another screen leaves nothing of the session on screen.

## References

- Change: `openspec/changes/biometric-unlock/` and `docs/changes/biometric-unlock.md`.
- `src/features/auth/hooks/use-manager-session.ts`, `src/services/session/gate.ts`, `src/services/session/privacy-cover.ts`, `src/services/biometrics/`, `src/shared/components/biometric-row.tsx`.
- Related: ADR-0001 (the session credential boundary), ADR-0004 (a device preference), ADR-0005 (the scene the lock screen reuses).
