---
change_id: redesign-sign-in
date: 2026-12-11
status: in-progress
owners: [João]
tags: [mobile, auth, sign-in, three-js, native-build, accessibility]
related_adrs: [ADR-0005]
openspec_change: openspec/changes/redesign-sign-in/
---

# Sign-in over a live 3D scene with the connection into the home

## Objective

Give the first screen of the manager app the web portal's story (a plug going into a socket and lighting a bulb) and close the gaps seen on a real phone: a password that could not be revealed, a keyboard that did not lead from the email to the password, no autofill hints, a card background that stayed short, and dark status bar icons over navy.

## Change made

- Scene (`plug-scene-3d/`): socket, plug, braided cable, junction box, arm and bulb in three.js on an `expo-gl` surface, with the web's light rig, a prefiltered studio for reflections (skipped if the phone cannot make it) and textures computed in memory. The frame loop reads its state from a ref and calls back at the connection's moments; it follows the phone's tilt through `expo-sensors` while idle. Decision and trade-offs: ADR-0005.
- Card (`sign-in-form.tsx`): fields with icons, the show/hide password button, "next" on the email and "go" on the password, autofill hints, per-field messages and the failure notice as before, and a background sized from `onLayout` over a white base.
- Connection (`manager-app.tsx`, `connection-cover.tsx`): the same `SignInForm` element stays mounted while `connecting`, so the scene is not remounted; the flash is placed above the frame by `FrameOverlay` (app shell), and the frame appears at once under it. The destination is guaranteed by three mechanisms: no drawn frame or reduced motion reveals at once, a timer at 1.4 s reveals if the loop never did, and the loop catches a frame that throws (reported once with `console.warn`) and carries on.
- Pulse fix seen on the A34: at the end of the pulse the curve answered `null` and the loop died; the position is clamped and a `null` keeps the last place (`placePulse`).
- Early build: the scene's geometry is built right after the bundle loads, unless the device holds a stored session (then it builds on mount if the sign-in does appear). The preview's logs, timing marks and the measuring `compile` were removed; the one `console.warn` left has no prefix.
- Shell: `setStatusIcons` (light icons, native) called by the app shell; `src/app/+html.tsx` sets the page title and the navy page background from the tokens; `Icon` gained `mail`, `lock`, `eye` and `eyeOff`; the scene colours are tokens.
- Native: `expo-gl` 57.0.5, `expo-sensors` 57.0.3, `three` 0.187.0 and `@types/three` 0.187.0 (exact), `ios.infoPlist.NSMotionUsageDescription` in Portuguese. `jest.config.js` transforms `three` with ESM-to-CommonJS only (the full preset made the first test of a suite exceed the timeout on CI's cold cache) and raises `testTimeout` to 60s for that cold first test; `test/setup.ts` fakes `expo-gl` and `expo-sensors`.

## Resulting behavior

- The sign-in shows the scene above the card "Comercial"; the scene is hidden from assistive technologies; with no GL context the top is an empty navy stage and everything else works.
- "Mostrar senha" / "Ocultar senha" toggles the password and keeps the text; "next" moves to the password; "go" submits like "Entrar", with the same messages when a field is empty.
- A manager's sign-in plays the connection and shows the home under the flash at about 0.95 s; the plug-in and the flash vibrate (Android, iOS). The home arrives within 1.4 s even if the loop stops or a frame fails, at once without GL or with reduced motion, and never after a refused sign-in.
- The tilt is read only while the form is idle, with a motion sensor and without reduced motion.
- Status bar icons are light on every screen (native); the web page is titled "DistriLux" on navy.

## Impact

- **Native build: required.** New native modules (`expo-gl`, `expo-sensors`) and an `Info.plist` key; it cannot ship as a JavaScript-only update, and the pull request must say so.
- **Permissions:** iOS asks for motion access on first use of the tilt, with the Portuguese text in `app.json`; Android needs none.
- **API and navigation:** none; the sign-in request, its messages and the session rules are unchanged.
- **Platforms:** Android and iOS draw the scene; web draws it where WebGL 2 exists and shows the empty stage otherwise; iOS was not verified (Linux host).
- **Performance and risk:** the scene is the heaviest screen of the app; the frame rate on the A34 (target 50 to 60 fps) is not measured by any automated test. A device without WebGL 2 or with a lost context takes the fallback.
- **Compatibility with other changes:** the lock screen of the fingerprint unlock reuses this scene and calls the same `connecting` flow; it is specified in `biometric-unlock` and is not part of this change.

## Validations executed

- Red: `pnpm exec jest --maxWorkers=2` on the four sign-in test files against the previous sign-in, in a separate worktree at `4b4aaba` → 18 failed, 5 passed (the 5 are behaviors the previous sign-in already had: the no-GL fallback, reduced motion and a refused sign-in reaching their result, and two tilt cases that read no sensor). The web page test fails on the missing module. For the scene's pulse the module does not exist at that commit, so the guard was shown against the scene with the guard removed → 2 failed with `TypeError: Cannot read properties of null (reading 'x')`, the error seen on the device.
- Green: the same files plus `build-scene.test.ts` → 5 suites, 26 tests passed; full suite in the clean tree 42 suites, 325 tests passed; `pnpm typecheck` and `pnpm lint` (`--max-warnings=0`) clean.
- Refactor: the pulse placement became one function; `src/features/auth` 12 suites, 83 tests passed, typecheck and lint clean.
- The Green commit was built from the index alone in a separate worktree (without the fingerprint code), so the commits do not depend on what stays uncommitted in the working tree.
- `pnpm format:check` → all files use Prettier code style. `pnpm test:tooling` → 18 pass, 0 fail. `pnpm skills:check` → passed (after `pnpm skills:sync` in the new worktree). `pnpm spec:validate` → 10 passed, 0 failed (includes `change/redesign-sign-in`). `pnpm exec openspec validate redesign-sign-in --strict` → valid.
- `pnpm exec jest --maxWorkers=2 --coverage` → 42 suites, 325 tests passed; coverage 97.35% lines, 95.97% statements overall; `plug-scene-3d.tsx` 85.71% lines (the lines left are device-only: the web `canDraw`, the early build, the tilt callback and the WebGL 1 workaround).
- `pnpm run doctor` → 20 of 21 checks passed; the failing check lists six patch mismatches (`@expo/metro-runtime`, `expo`, `expo-asset`, `expo-constants`, `expo-router`, `expo-splash-screen`) that were there before this change; none of the new dependencies is listed.
- `pnpm build` → iOS, Android and web exported (static routes `/`, `/alerts`, `/churn-risk`); it needs `EXPO_PUBLIC_API_URL`, which the new worktree did not have, so it ran with `EXPO_PUBLIC_API_URL=http://api.test`; the built page carries `<title>DistriLux</title>` and `background-color:#081129`.
- Not testable in Jest and still pending (João): how the scene looks and its frame rate on the Samsung A34, the tilt, the vibrations, the iOS motion prompt, and the sign-in and the flash by hand on web (Chromium with software WebGL) at two sizes.

## Related artifacts

- Proposal, specs, design and tasks: `openspec/changes/redesign-sign-in/` (delta on `auth`).
- ADR: `docs/adr/0005-sign-in-scene-in-real-time-3d.md`. The decision is cross-cutting (a rendering engine, native modules and two runtime workarounds) and hard to reverse, so it earned one.
- Related change: `docs/changes/redesign-home.md` (the home the connection ends in).

## Usage

Not applicable: the sign-in is the first screen when there is no session. To see the scene on a device, install a build that contains the native modules (or use Expo Go on SDK 57) and sign in as a manager.

## Implementation notes

- Never create geometry per frame: Hermes' `FinalizationRegistry` stand-in never frees it.
- `drawn` (a frame has been rendered) decides the fallback; a device whose context is slow to start at sign-in time goes straight to the home, on purpose.
- The early build reads the secure store once more; a read that fails counts as no session.
- Known limits: a touch on the scene does nothing (decision of João); the wrong-password gesture of the plug (it tries the socket and backs off, the border blinks red) is visual and has no test.
