## Context

The sign-in is `SignInForm`, mounted by the manager screen of the `auth` feature when there is no session. The frame (ADR-0002) draws header and tab bar only for signed-in screens, and its theme scope keeps the sign-in light. The previous sign-in was a plain form; this change gives it the web portal's scene. The scene was first built on a preview branch (`.design-mobile`), then ported into this branch and checked on a Samsung A34 over Expo Go. See `proposal.md` for the motivation and the scope; ADR-0005 records the 3D decision.

## Goals / Non-Goals

**Goals:**

- A scene that opens fast, runs at the phone's refresh rate and can never keep the user on the sign-in once the session is accepted.
- The same `SignInForm` element, at the same place of the tree, from the first render to the end of the connection, so the GPU context and the scene are never remounted when the session is accepted.
- Tests that run the frame loop in Jest with only the GPU faked.

**Non-Goals:**

- A hand-held plug (a touch on the scene does nothing).
- The lock screen of the fingerprint unlock: it reuses the same scene, but it is specified in `biometric-unlock`.
- Measuring the frame rate in CI: it is checked by hand on a device.

## Decisions

### The scene is three.js on an `expo-gl` surface (ADR-0005)

One `GLView` per scene, a `WebGLRenderer` created on its context, and a frame loop driven by `requestAnimationFrame`. React passes the state in (`busy`, `connecting`, reduced motion, handlers) through a ref the loop reads, and the loop calls back at the connection's moments. Nothing in the loop sets React state, so a frame never re-renders the form.

- Rejected: pre-rendered images (no animation on the A34, cause never confirmed) and a vector (SVG) scene (it worked, but it is not the web's 3D and João asked for 3D).
- Rejected: `@react-three/fiber` (a second renderer bridge and more dependencies for one scene).

### Textures are generated in memory

The phone has no `canvas`, so grain, brushed steel, the braid and the soft glows are `DataTexture`s computed from code. There are no image assets.

### Expo Go's WebGL 1 context and Hermes

Expo Go's context reports itself as `WebGLRenderingContext` while offering what three.js needs, and three.js (r163 and later) refuses a WebGL 1 context. The global `WebGLRenderingContext` is hidden only while the renderer is created, and only when the context offers vertex array objects. A context with no WebGL 2 support draws nothing. Hermes has no `FinalizationRegistry`; `hermes-support.ts` installs empty stand-ins, which is safe because the scene keeps a fixed set of geometries (so geometry is never created per frame; the cable updates its attributes in place).

### The destination never depends on the loop

`connecting` is set by the session hook the moment the sign-in is accepted. The scene stamps the start time and the loop fires the moments in order (plugged, arm, flash, reveal). Three things guarantee the home:

- no frame has ever been drawn (no GL), or reduced motion: the reveal is called at once;
- a timer set at `SCENE_MS.end` (1.4 s) reveals if the loop never reached the reveal (backgrounded app, lost context);
- a frame that throws is caught inside the loop, reported once with `console.warn`, and the next frame is still requested. The error seen on the A34 was `Cannot read property 'x' of null`: at the end of the pulse, rounding asked the curve for a point just past its end and three.js answered `null`; the pulse position now clamps its position and keeps its last point when the answer is `null`.

### The flash is above the frame

The flash is mounted in a `FrameOverlay`: a node placed by the app shell above header and tab bar, in window coordinates, so the frame can appear under it. While an overlay is up, the frame appears at once (no fade) and the flash fading out is what reveals it. Outside a frame, `FrameOverlay` renders in place.

### Early build only when it will be used

The scene's geometry, textures and materials need no GPU, so they are built right after the bundle loads and handed to the first scene that mounts. A device holding a stored session skips that build (it goes to the home or, later, a lock screen) and builds on mount if the sign-in does appear. The check reads the secure store once more; a read that fails counts as no session, as in the session rules.

- Trade-off: a lock screen that appears at start pays the build on mount (about 0.3 s on a desktop CPU, more on a phone) instead of finding it ready. `biometric-unlock` may call the preparation itself when it decides to lock.

### The card background is measured

On Android an SVG sized `100%` keeps the size of its first layout when the card grows. The card's face is therefore sized from `onLayout`, over a white `View` that fills the card, so a stale frame never shows the scene through the card.

### Status icons and the web shell

`setStatusIcons` lives in `services/system-bars` beside `setSystemButtons`; the app shell calls it with the frame state and the theme, because the top of every screen is navy in both themes. `+html.tsx` is the web document, rendered at build time: language, title and the navy page background come from the tokens (R6).

### Dependencies and permission

- `expo-gl` (the GPU surface), `expo-sensors` (`DeviceMotion`, for the tilt) and `three`, with `@types/three`, all exact versions (D8), all JavaScript plus the native modules of Expo's SDK 57 set. `expo-gl` and `expo-sensors` ship their own config plugins and need none here.
- iOS reads motion only after the user allows it, and the text is `NSMotionUsageDescription`, written in `app.json` under `ios.infoPlist` in Portuguese. Rejected: the `expo-sensors` config plugin option for the same string (a plugin entry for one text). Android needs no permission for these sensors.
- `jest.config.js` transforms `three` (it ships ES modules) and `test/setup.ts` fakes `expo-gl` and `expo-sensors` as device boundaries.

### How it is tested

Tests mount the real routes (`openApp`). Without a context, `GLView` is a plain `View` and the scene falls back to the home, which covers the no-GL, reduced-motion and form scenarios. The connection tests fake the GPU boundary: `GLView` hands its callback a context that offers WebGL 2, and the `WebGLRenderer` is a class with no-op drawing, so the scene's own code (the frame loop, the timeline, the safety timer, the callbacks, `buildScene` with real geometry) runs with fake timers and a 60 Hz `requestAnimationFrame`. `build-scene` also has its own test at the edges of the pulse. What no test can check: how the scene looks, its frame rate, the vibration felt, the tilt's feel and the iOS permission prompt; those are checked by hand on a device.

## Risks / Trade-offs

- [The scene is heavy for a low-end phone] → the pixel ratio is 1 on the GL buffer, the shadow map is 1024, the scene fades in over 450 ms so the first frames are not noticed, and the fallback needs no GPU; a frame rate below 50 fps on the A34 is the signal to lower the shadow map or the render scale.
- [A frame loop that dies mid-connection] → the 1.4 s timer; covered by a test.
- [The `WebGLRenderingContext` trick breaks with a newer three.js] → `three` and `expo-gl` are pinned; the trick is local to one function and described in ADR-0005.
- [A new native build] → declared in the proposal, the change summary and the pull request; Expo Go on SDK 57 already carries the modules, which is how it was checked.
- [A test suite that fakes the renderer cannot see a rendering regression] → declared as not testable; the hand check is part of the consolidation tasks.

## Migration Plan

Needs a new native build (new native modules and an `Info.plist` key); it cannot ship as a JavaScript-only update. No data migrates. Rollback is reverting the change and rebuilding; nothing is stored by the scene.
