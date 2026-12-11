---
title: ADR-0005
status: accepted
date: 2026-12-11
owners: [João]
tags: [mobile, sign-in, three-js, expo-gl, native-build, hermes]
supersedes: null
superseded_by: null
---

# 0005: The sign-in scene is drawn in real time with three.js on `expo-gl`, and the destination never depends on it

## Context

The web portal's sign-in shows a plug going into a socket and lighting a bulb; the manager app opened on a plain form. João asked for the same scene on the phone, in 3D, and it had to run on a mid-range Android (a Samsung A34 was the reference device) inside Expo's managed workflow. Three earlier attempts failed or were dropped: pre-rendered images (they did not animate on the A34, cause never confirmed) and a vector (SVG) scene (it worked but it is not the web's 3D).

A real-time scene brings costs that outlive the sign-in: a heavy dependency set with native modules, a renderer that Expo's WebGL context does not fully satisfy, a JavaScript engine (Hermes) missing two globals that the renderer uses, and a code path that can fail on a device in ways the rest of the app cannot (no GPU context, a lost context, a frame that throws). The sign-in is also the only way into the app, so a broken scene must not become a broken sign-in.

## Decision

- The scene is built with `three` and drawn on an `expo-gl` surface (`GLView`), with one frame loop driven by `requestAnimationFrame`. It is plain three.js, not `@react-three/fiber`. `three` and `@types/three` are pinned exactly (D8); `expo-gl` and `expo-sensors` (the tilt) are the SDK 57 versions. All of this needs a new native build, and iOS motion access carries a Portuguese `NSMotionUsageDescription` in `app.json`.
- React only passes state in. The loop reads it through a ref and calls back at the connection's moments; nothing in the loop sets React state.
- The destination never depends on the scene. A device with no GL context draws nothing and goes straight to the home; reduced motion plays nothing; a timer reveals the home 1.4 s after the sign-in was accepted if the loop did not; a frame that throws is caught inside the loop and the next frame is still requested. Any future change to the scene must keep these four guarantees; `sign-in-connection.test.tsx` holds them.
- The phone has no canvas, so no image assets and no canvas textures: grain, brushed steel, the braid and the glows are `DataTexture`s computed in memory. Geometry is created once; nothing is created per frame (Hermes' stand-ins below depend on it).
- Expo Go's context calls itself `WebGLRenderingContext`, and three.js r163 and later refuse a WebGL 1 context. The global `WebGLRenderingContext` is hidden only while the renderer is created, and only when the context offers vertex array objects; a context with no WebGL 2 support draws nothing.
- Hermes has no `FinalizationRegistry` and older versions no `WeakRef`, and three.js needs them to start. `hermes-support.ts` installs empty stand-ins that never run the cleanup.
- Tests fake only the GPU: `GLView` and the three renderer. The frame loop, the timeline, the safety timer and the real geometry run in Jest.

## Consequences

### Positive

- The sign-in tells the product's story with the web portal's own look, on the phone, with no image assets to ship.
- A user can never be held on the sign-in by the scene: the four guarantees are tested, including the stopped loop and the failing frame, which were seen on a real device.
- The scene's moments (plugged, arm, flash, reveal) are callbacks, so the flash and the destination stay in the auth feature and the scene knows nothing about the session.

### Negative

- A new native build (`expo-gl`, `expo-sensors`) and a larger bundle (`three` is bundled whole); Expo Go on SDK 57 already carries the native modules, but a store build must be rebuilt.
- The WebGL 1 workaround and the Hermes stand-ins depend on `three` and `expo-gl` internals; upgrading either needs a check on a device, because Jest cannot see them.
- Looks and speed are not testable in Jest: the frame rate (the target is 50 to 60 fps on the A34), the tilt's feel and the vibrations are checked by hand. If the frame rate drops, the first levers are the shadow map (1024 now) and the render scale.
- The scene is built in memory before the GPU context exists, which costs a few hundred milliseconds of CPU on a device that signs in; a device that already holds a session skips it.

## Alternatives considered

### Pre-rendered images played as a sequence

Cheap to run and no GPU code, but it did not animate on the A34 and the cause was never found; it also ships many large images and cannot react to the phone's tilt.

### A vector (SVG) scene

It worked, but it is not the 3D scene of the web portal, and lighting, shadow and reflections are drawn by hand.

### `@react-three/fiber` on `expo-gl`

A declarative scene, but it adds a second reconciler and more native-adjacent dependencies for one screen, and its per-frame React updates would have to be avoided anyway.

### `react-native-skia`

A strong 2D engine with 3D by hand; it would mean rewriting the web's three.js models instead of porting them.

## References

- Change: `openspec/changes/redesign-sign-in/` and `docs/changes/redesign-sign-in.md`.
- `src/features/auth/components/plug-scene-3d/` (`plug-scene-3d.tsx`, `build-scene.ts`, `hermes-support.ts`).
- Related: ADR-0002 (the frame that hosts the flash overlay).
