## Why

The manager app keeps the session on the device, so anyone who picks up an unlocked phone can open the home with the company's revenue and customer data. A fingerprint check on opening is the usual answer, but a manager may not want it, and the app must never keep a password to offer it. It was built on a preview branch and tried on a Samsung A34 (it worked when reopening with a stored session); this change specifies it as an option the manager turns on.

## What Changes

- The profile card gets a switch "Desbloqueio por digital". It starts off, appears only on a phone with a fingerprint or face reader that has something enrolled (never on web), and turns on only after the reader accepts the owner. A cancel leaves it off in silence; a failure leaves it off with "Não foi possível confirmar a digital."; turning it off asks for nothing. The choice belongs to the device and survives "Sair" and a full sign-out.
- With the switch on, opening the app with a stored session shows a lock screen over the sign-in scene ("Olá, <first name>", "Toque no sensor para entrar.", "Desbloquear com digital", "Entrar com outra conta") and the reader opens by itself. An accepted fingerprint (or the phone's own PIN, pattern or password) plays the connection and shows the home with the identity the server returns. A cancel keeps the lock and the button asks again.
- The server checks the stored session behind the lock. A refused session (401, or a role that is no longer manager) goes straight to the sign-in with the notice, and a fingerprint accepted afterwards opens nothing. If the server cannot be reached, the fingerprint opens the home with the "Não foi possível verificar sua sessão." notice, as a restore without the lock does.
- With the switch on, coming back from the background after 30 seconds or more locks the app again and checks the session with the server; before 30 seconds it does not. As soon as the app leaves the foreground, an opaque cover hides its content from the app switcher and the first frames after returning.
- "Sair" on the profile card always ends the session (server, phone and cached data), with the switch on or off (decided by Lucas, 2026-12-11). "Entrar com outra conta" on the lock screen is the full sign-out from a locked session and shows the whole sign-in form.
- The lock covers every tab. The session owner publishes a gate (open only while the session is confirmed); with it closed no tab shows content and the frame is hidden, and the app goes to Início, where the lock screen or the sign-in is. This fixes three gaps found in review: the 30-second lock did not cover Risco and Avisos, a cold link into Risco skipped the lock, and a check started before "Sair" could reopen the locked session. The destination of a link is not restored after the fingerprint.
- No password, e-mail or token is ever read from or written for the fingerprint: it only gates what the app shows. Decision recorded as ADR-0006.
- New native dependency `expo-local-authentication` with its config plugin: the iOS Face ID usage text `NSFaceIDUsageDescription` in Portuguese, and the Android `USE_BIOMETRIC` and `USE_FINGERPRINT` permissions the plugin declares. **This needs a new native build** and cannot ship as a JavaScript-only update.
- The preview's debug logs ("[prévia] digital: …") are removed.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `auth`: new requirements for the switch, the lock screen, the lock after the background and the change of account from the lock screen, and the iOS Face ID usage text; "Sign-out" now says that "Sair" ends the session whatever the switch says, and "Session restore" now says that a stored session with the switch on is shown behind the lock screen first.

## Impact

- Navigation: the route of Início is no longer lazy (a link into another tab must mount the session owner), and the frame sends the app to Início while the gate is closed. The lock screen is the sign-in screen with another card; the home is reached after it as after any sign-in.
- Code: `src/services/session` (the gate), `src/app/_layout.tsx` (Início not lazy), `src/shared/components` (the frame obeys the gate and draws the privacy cover), `src/features/auth` (session hook, manager screen, sign-in card, messages), `src/services/biometrics` (new), `src/services/storage` (the device preference), `src/shared/components` (the switch row, the shared switch track, the `fingerprint` icon, the profile card), `test/setup.ts` (a fake for the reader), `app.json`, `package.json` and `pnpm-lock.yaml`.
- API: none. The checks use the same `/auth/me` and `/auth/logout` calls as before; the lock after the background sends `/auth/me` again.
- Dependencies and native build: `expo-local-authentication` 57.0.3, pinned and installed with the Expo SDK matrix; `app.json` gains the plugin with the Face ID text. **New native build required.**
- Permissions: iOS asks the user for Face ID the first time the reader is used, with the Portuguese text in `app.json`; Android's `USE_BIOMETRIC` and `USE_FINGERPRINT` are install-time permissions with no prompt text of their own (the system sheet is the prompt).
- Environment: none.
- Security and privacy: no password or token is added to any storage; the device preference is a flag, not a secret. The stored credential stays where it was (the secure store) and is held out of the screen state, not out of the device, until the owner is confirmed. The lock is a gate in the app, not encryption of the credential (see the design).
- Accessibility: the switch has a role, a label and a checked state; the lock buttons have roles and labels; the failure message is a live region.
- Performance: the lock screen builds the scene on mount, because the early build is skipped when a session is stored; a hand check on the A34 is pending.
- Tests: the reader is the device boundary and is faked in `test/setup.ts`; the app state is faked where the 30 seconds are tested.
- Documentation: `docs/changes/biometric-unlock.md` and ADR-0006.

### Out of scope

- Storing the e-mail or the password protected by the fingerprint (rejected, see ADR-0006).
- A separate PIN set inside the app: the phone's own PIN, pattern or password is the alternative.
- Choosing the lock delay: it is fixed at 30 seconds.
- Encrypting the stored credential with the fingerprint (`requireAuthentication` on the secure store).
- A lock on web.
- Restoring the route of a link after the fingerprint: the home (Início) is always shown.
- Locking sellers or other roles: the app is for the manager only.
