---
change_id: biometric-unlock
date: 2026-12-11
status: in-progress
owners: [João]
tags: [mobile, auth, security, biometrics, native-build, accessibility]
related_adrs: [ADR-0006]
openspec_change: openspec/changes/biometric-unlock/
---

# Fingerprint unlock of the stored session

## Objective

Let the manager lock the app behind the phone's fingerprint (or face) reader, so an unlocked phone does not open the home, without ever storing a password. The unlock is optional and chosen on the profile card.

## Change made

- Reader service (`src/services/biometrics`): `isAvailable` (hardware and an enrolment; false on web and on any error) and `authenticate` (accepts the phone's PIN, pattern or password as an alternative; a cancel is told apart from an error). Device flag in `src/services/storage/biometric-preference.ts`, beside the theme's.
- Switch (`biometric-row.tsx`, in the profile card): "Desbloqueio por digital", off by default, offered only with a ready reader, on only after the reader accepts, silent on a cancel, "Não foi possível confirmar a digital." on a failure. The amber track moved to `SwitchTrack`, shared with the dark-mode row; the icon is navy in light and white in dark.
- Lock (`use-manager-session.ts`): a `locked` state with the identity only; the stored session and the server's check wait in a ref. A refused session (`401`, role changed) is applied at once; otherwise the owner's confirmation applies the check's result as a restore does. Lock on opening, on return after 30 s in the background (already verified, so no new request) and on "Sair". `switchAccount` is the full sign-out.
- Lock screen (`sign-in-form.tsx`, `manager-app.tsx`): the same `SignInForm` element carries a lock card ("Olá, <first name>", "Toque no sensor para entrar.", "Desbloquear com digital", "Entrar com outra conta") over the scene, so the scene is not remounted and the connection plays from it. The reader opens by itself, except right after "Sair".
- Native: `expo-local-authentication` 57.0.3 (exact, installed with the SDK matrix), plugin in `app.json` with the Face ID text in Portuguese; the plugin also adds `USE_BIOMETRIC` and `USE_FINGERPRINT` on Android. `test/setup.ts` fakes the module with no hardware by default; `test/biometric-unlock.ts` writes the device choice through the storage boundary.
- Session gate (`src/services/session/gate.ts`): `open` only while the session is `signedIn`, published by `useManagerSession` from a layout effect and read by `AppFrame`. With it closed no tab shows content, the header and the tab bar are not drawn, and the app goes to Início, where the lock screen or the sign-in is. The Início route is not lazy (`src/app/_layout.tsx`), so a link into Risco or Avisos mounts the session owner and meets the lock. A generation counter, bumped by every lock as well as every sign-out, makes a check that began before the lock be ignored when it answers. While the gate is closed, `AppShell` keeps each signed-in screen mounted but hidden, without touch and out of the accessibility tree, so the tab it leaves is not seen during the cross-fade back to Início.
- "Sair" on the profile card carries the hint "O app fica bloqueado e abre com a digital" while the unlock is on (`BiometricRow` reports it to the card).
- The preview's four debug logs were removed.

## Resulting behavior

- The switch is absent on web and on a phone with no reader or nothing enrolled; it starts off and keeps the choice across closing the app, "Sair" and the full sign-out.
- Unlock on: opening the app with a stored session shows the lock screen and opens the reader; an accepted fingerprint or phone PIN plays the connection and shows the home with the server's identity. A cancel or a failure keeps the lock and the button asks again.
- A `401` or a changed role behind the lock goes straight to the sign-in with the notice, and a fingerprint accepted afterwards opens nothing. An unreachable server shows the home with "Não foi possível verificar sua sessão." after the fingerprint.
- Returning from the background after 30 s or more locks again (the reader opens by itself); before 30 s it does not. With the unlock off, nothing ever locks.
- The lock covers every tab: coming back after 30 s while on Risco or Avisos shows the lock screen, not the list, and a cold link into Risco meets the lock screen with the reader open. After the fingerprint the home (Início) is shown; the route of the link is not restored (out of scope). A "Tentar novamente" pending while "Sair" locked the app never reopens the home without the fingerprint.
- "Sair" with the unlock on locks (no request, the session stays, the reader waits for the button); "Entrar com outra conta" ends the session on the server and the phone and shows the whole sign-in form, leaving the unlock on. With the unlock off, "Sair" is the full sign-out.

## Impact

- **Native build: required.** A new native module, its config plugin and an `Info.plist` key; it cannot ship as a JavaScript-only update, and the pull request must say so.
- **Permissions:** iOS asks for Face ID on first use with the Portuguese text; Android adds `USE_BIOMETRIC` and `USE_FINGERPRINT`, install-time permissions with no prompt text of their own (the system's sheet is the prompt).
- **API and navigation:** the Início route is no longer lazy and the frame sends the app to Início while the gate is closed; the API is unchanged, with the same `/auth/me` and `/auth/logout` calls, and a locked "Sair" sends none.
- **Security:** a gate in the app, not encryption of the credential (ADR-0006); no password or token is added to any storage.
- **Platforms:** Android and iOS lock; web never does. iOS was not verified (Linux host).
- **Performance:** the lock screen builds the scene on mount, because the early build is skipped when a session is stored; the first frames on the A34 are pending a hand check.
- **Compatibility:** builds on `redesign-sign-in` (the scene and the connection) and the profile card of the frame; the flash and the connection are reused unchanged.

## Validations executed

- Red: `pnpm exec jest --maxWorkers=2 --verbose` on the four test files against `a869592`, which has no unlock, in a separate worktree: 20 failed, 11 passed, 31 tests. Failures are on assertions (the switch, the lock text, the reader calls, the sign-in form and the config entry are absent); `biometric-row-web.test.tsx` fails to run on the module that does not exist yet. The 11 passes are guards for behavior that already holds without the unlock.
- Green: the same files in a clean worktree at the Green commit (without the uncommitted alerts and tab-bar items) -> 4 suites, 32 tests passed; full suite 46 suites, 357 tests passed; `pnpm typecheck` and `pnpm lint` (`--max-warnings=0`) clean.
- Gate (security review of 2026-12-11): Red `session-gate.test.tsx` against `cab1aa0` → 6 failed, 1 passed (the guard "no hint while the unlock is off"); the failures are on the assertions (the lock text hidden behind another tab, the home not reached, the lock lost to a pending retry, no hint on "Sair"). Green: the 7 tests pass, plus `gate.test.ts` (2); full suite 48 suites, 367 tests. Three probes that reproduced the failures on `cab1aa0` (lock from Risco, cold link into Risco, retry pending across "Sair") no longer reproduce. One test (the fingerprint after a lock from Risco) was corrected after Red: its first reader prompt never answered, so the button was ignored by design. Content during the way back (main session, same night): Red `session-gate-content.test.tsx` with `app-shell.tsx` at `00348c6` → 1 failed on the assertion (the list still on screen while the navigation to Início is held); Green with `AppShell` reading the gate → 1 passed.
- Refactor: two helpers and a named no-op; `src/features/auth` and `src/shared` 29 suites, 191 tests passed, typecheck and lint clean.
- In the clean worktree at the Refactor commit: `pnpm format:check` -> all files use Prettier code style. `pnpm test:tooling` -> 18 pass, 0 fail. `pnpm skills:check` -> passed (after `pnpm skills:sync`). `pnpm spec:validate` -> 11 passed, 0 failed (includes `change/biometric-unlock`). `pnpm exec openspec validate biometric-unlock --strict` -> valid.
- `pnpm exec jest --maxWorkers=2 --coverage` -> coverage at the gate commit (`7ab7e6e`): 97.4% lines, 95.7% statements, 89.1% branches overall, 48 suites, 367 tests; `use-manager-session.ts` 100% lines, `biometric-row.tsx` 100% lines, `switch-track.tsx` 100%.
- `pnpm run doctor` -> 20 of 21 checks passed; the failing check lists the same six patch mismatches as before this change (`@expo/metro-runtime`, `expo`, `expo-asset`, `expo-constants`, `expo-router`, `expo-splash-screen`); `expo-local-authentication` is not listed.
- `pnpm build` -> iOS, Android and web exported; it needs `EXPO_PUBLIC_API_URL`, absent in the new worktree, so it ran with `EXPO_PUBLIC_API_URL=http://api.test`. `expo config --type introspect` shows `NSFaceIDUsageDescription` with the Portuguese text and the two Android permissions.
- Runs in a freshly created worktree can time out a few 5 s tests on the first pass (cold transform cache, about 34 s per suite); the second pass is the evidence.
- Not testable in Jest and still pending (João): the real reader sheet and the phone PIN on the Samsung A34, the lock after 30 s, "Sair" that locks, the first frames of the scene on the lock screen, the white icon in the dark theme, and the iOS Face ID prompt.

## Related artifacts

- Proposal, specs, design and tasks: `openspec/changes/biometric-unlock/` (delta on `auth`).
- ADR: `docs/adr/0006-fingerprint-unlock-as-a-session-lock.md`. It is cross-cutting (a security invariant, a new native dependency and a changed meaning of "Sair") and hard to reverse once managers rely on it, so it earned one.
- Related changes: `docs/changes/redesign-sign-in.md` (the scene and the connection the lock screen reuses).

## Usage

On a device build that contains `expo-local-authentication`, with a fingerprint enrolled: sign in, open the profile card and turn on "Desbloqueio por digital" (the reader asks once). Close and reopen the app, or leave it in the background for 30 seconds, to see the lock screen.

## Implementation notes

- The credential is never in the `locked` state; it waits in `pendingCheck`. Keep it that way when the lock screen changes.
- `askNow` is false only after "Sair": asking for the fingerprint right after the manager chose to leave would be absurd.
- The lock reads `Date.now` on return from the background; a clock change can add or skip one prompt.
- Known limits: the lock does not encrypt the stored credential; removing every enrolled fingerprint stops the lock; the flag key is `preferences:biometric-unlock`.
