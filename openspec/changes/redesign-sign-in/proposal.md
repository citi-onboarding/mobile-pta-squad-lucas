## Why

The sign-in is the first screen of the manager app and the only one that still looks like the CITi template: a plain form on a white page. The web portal's sign-in already tells the product's story (a plug going into a socket and lighting a bulb), and the manager app, with its new frame and home, should open the same way. The sign-in also has gaps seen on a real device (Samsung A34): a password that cannot be revealed, a keyboard that does not lead from the email to the password, no autofill hints, a card background that stays short when the card grows, and dark status bar icons over a navy screen.

## What Changes

- The sign-in shows a live 3D scene above the form: a socket, a plug and a hanging bulb drawn on the phone's GPU, in the web portal's visual language. The scene follows the phone's tilt slightly (Android and iOS) and is decoration only, hidden from assistive technologies.
- The form is a card named "Comercial" with an email and a password field, each with its icon, a button to show or hide the password, per-field messages ("Informe o e-mail.", "Informe a senha.") and the connection failure message, all as the `auth` capability already specifies, plus keyboard and autofill support: "next" on the email moves to the password, "go" on the password submits, and both fields carry autofill hints.
- A successful manager sign-in plays a short connection (the plug goes in, a pulse runs to the bulb, the bulb lights, a flash covers the screen) and then shows Início under the fading flash. Início always arrives, within 1.4 s of the sign-in being accepted, even if the animation stalls or one frame fails to draw.
- A device that cannot draw the scene (no 3D context, or WebGL off in a browser), or a device that asks for reduced motion, plays no animation: the sign-in goes straight to Início and the form works the same.
- The card's background follows the card's measured height instead of keeping the first size it was drawn at.
- Status bar icons are light on every screen of the app (native), and the web page shell sets a page title and a navy page background.
- New native dependencies: `expo-gl` (the GPU surface), `expo-sensors` (the tilt) and `three` (the renderer), with `@types/three` for development, and the iOS motion usage text `NSMotionUsageDescription`. **This needs a new native build** and cannot ship as a JavaScript-only update.
- Decision recorded as ADR-0005: real-time three.js on the phone's GPU, the WebGL 1 workaround and the Hermes stand-ins.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `auth`: the "Sign-in form" requirement now describes the scene and the card and keeps the field labels, accessible roles and the no-registration rule; new requirements cover password visibility, keyboard and autofill, the connection into Início (with its fallbacks and the guarantee that Início arrives), the card background, the scene's tilt, the status bar icons, the web page shell and the iOS motion usage text.

## Impact

- Navigation: none. The sign-in stays the screen shown when there is no session; the home is reached as before, after the connection.
- Code: `src/features/auth` (sign-in form, the scene, the connection flash, the manager screen), `src/shared/components` (frame overlay, `Icon`, `index.ts`), `src/services/system-bars`, `src/styles/tokens.json` (scene colours), `src/app/+html.tsx`, `test/setup.ts` and `jest.config.js` (fakes for `expo-gl` and `expo-sensors`, `three` transformed).
- API: none. The sign-in request, its failure messages and the session rules are unchanged.
- Dependencies and native build: `expo-gl` 57.0.5, `expo-sensors` 57.0.3, `three` 0.187.0 and `@types/three` 0.187.0, all pinned and installed with the Expo SDK matrix; `app.json` gains `ios.infoPlist.NSMotionUsageDescription`. No config plugin is added. **New native build required.**
- Permissions: iOS asks for motion access the first time the tilt is read; the usage text is in Portuguese. Android needs none.
- Environment: none.
- Security and privacy: no credential, token or personal data enters the scene; the password stays masked unless the user reveals it, and it is still never stored. The motion data never leaves the device.
- Accessibility: the scene is hidden from screen readers; the new button has a role and a label that change with its state; field labels, errors and the failure notice keep their announcements.
- Performance: the scene is built in memory before the GPU context exists and is skipped when the device already holds a session. The frame loop survives a frame that throws.
- Tests: new `auth` tests through the real routes. The GPU is the boundary: `GLView` and the `three` renderer are faked in the connection tests, so the frame loop runs without a screen; how it looks and how fast it draws is checked by hand.
- Documentation: `docs/changes/redesign-sign-in.md` and ADR-0005.

### Out of scope

- The fingerprint unlock and the lock screen (`biometric-unlock`).
- The Início redesign (`redesign-home`, already committed).
- A dark theme for the sign-in (it stays light by design, see `app-dark-theme`).
- Touching the scene to plug it by hand (a touch on the scene does nothing, decided by João).
- Self-registration and password recovery (still excluded by the `auth` capability).
