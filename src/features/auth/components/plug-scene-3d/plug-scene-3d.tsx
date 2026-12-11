import { DeviceMotion } from "expo-sensors";
import { type ExpoWebGLRenderingContext, GLView } from "expo-gl";
import { useEffect, useRef } from "react";
import { Platform, useWindowDimensions, View } from "react-native";
import * as T from "three";

import { haptics } from "@/services/haptics";
import { sessionStore } from "@/services/session";
import { useReducedMotion } from "@/shared/motion";

import type { ContactPoint } from "../connection-cover";
import { buildScene, SCENE_MS } from "./build-scene";
import "./hermes-support";
import { createStudio } from "./plug-model";

const native = Platform.OS !== "web";

/**
 * Whether there is a GPU context to draw on. A phone always has one; a web
 * browser may not (WebGL off, or an embedded browser without it), and the
 * GLView would throw while rendering and take the whole screen with it.
 */
function canDraw() {
  if (native) return true;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2"));
  } catch {
    return false;
  }
}
const drawable = canDraw();

// The scene's geometry, textures and materials need no GL context. They are
// built right after the app opens, while the splash, the fonts and the GL
// context are still on their way, and handed to the first scene that mounts.
// Only the reflections and the shaders wait for the GPU. A device that holds a
// session goes straight to the home or the lock screen, so it does not pay for
// a scene it may never show: it builds on mount if the sign-in does appear.
let prepared: ReturnType<typeof buildScene> | null = null;
if (process.env.NODE_ENV !== "test" && drawable) {
  void sessionStore
    .load()
    .catch(() => null)
    .then((stored) => {
      if (stored) return;
      setTimeout(() => {
        prepared ??= buildScene(1, 1);
      }, 0);
    });
}
function takeScene(width: number, height: number) {
  const built = prepared ?? buildScene(width, height);
  prepared = null;
  built.resize(width, height);
  return built;
}
// The art comes in by raising the exposure, like a room's lights coming on.
const FADE_IN_MS = 450;
const clamp = (value: number) => Math.min(1, Math.max(-1, value));

type PlugScene3DProps = {
  /** The sign-in is running: the plug stops floating, ready to connect. */
  busy: boolean;
  /** The session was accepted: plug in and light the bulb. */
  connecting: boolean;
  /** Before the flash: where it will grow from on the screen. */
  onArm: (point: ContactPoint) => void;
  /** The bulb is lit: the flash starts. */
  onContact: () => void;
  /** At the reveal time: the destination goes under the flash. */
  onConnected: () => void;
};

/**
 * The sign-in scene drawn live with three.js on the phone's GPU (expo-gl),
 * like the web portal's. React only passes the state in; the scene runs its
 * own frame loop and calls back at the connection's moments.
 */
export function PlugScene3D({
  busy,
  connecting,
  onArm,
  onContact,
  onConnected,
}: PlugScene3DProps) {
  const { width } = useWindowDimensions();
  const height = Math.round(width * 1.05);
  const box = useRef<View>(null);
  const still = useReducedMotion();
  const playing = connecting;
  // Set once the first frame is drawn; without it there is no scene to wait for.
  const drawn = useRef(false);

  // What the frame loop reads, without restarting it.
  const live = useRef({
    busy,
    playing,
    still,
    refusedAt: null as number | null,
    connectionAt: null as number | null,
    fired: new Set<string>(),
    tilt: { x: 0, y: 0 },
    handlers: { onArm, onContact, onConnected },
    size: { width, height },
  });
  useEffect(() => {
    const state = live.current;
    // A refused sign-in: busy ends without a connection.
    if (state.busy && !busy && !connecting) state.refusedAt = Date.now();
    state.busy = busy;
    state.still = still;
    state.handlers = { onArm, onContact, onConnected };
    state.size = { width, height };
    if (playing && !state.playing) {
      state.connectionAt = Date.now();
      state.fired = new Set();
      // Without motion, or without a drawn scene (no GL), nothing plays:
      // go straight to the destination.
      if (still || !drawn.current) {
        state.fired.add("reveal");
        onConnected();
      }
    }
    state.playing = playing;
  }, [
    busy,
    connecting,
    playing,
    still,
    onArm,
    onContact,
    onConnected,
    width,
    height,
  ]);

  // The frame loop brings the destination. A loop that stops mid-connection
  // (the app sent to the background, a lost GL context) must not hold the
  // screen with its inert buttons: the destination comes anyway once the
  // scene would have ended.
  useEffect(() => {
    if (!playing) return;
    const state = live.current;
    const timer = setTimeout(() => {
      if (!state.playing || state.fired.has("reveal")) return;
      state.fired.add("reveal");
      state.handlers.onConnected();
    }, SCENE_MS.end);
    return () => clearTimeout(timer);
  }, [playing]);

  // The phone's tilt, for the parallax, while nothing else is happening.
  const following = native && !still && !busy && !playing;
  useEffect(() => {
    if (!following) {
      live.current.tilt = { x: 0, y: 0 };
      return;
    }
    let cancelled = false;
    let subscription: { remove: () => void } | null = null;
    const state = { base: null as number | null };
    void DeviceMotion.isAvailableAsync().then((available) => {
      if (!available || cancelled) return;
      DeviceMotion.setUpdateInterval(16);
      subscription = DeviceMotion.addListener(
        ({ accelerationIncludingGravity: g }) => {
          if (!g) return;
          const gx = clamp(g.x / 9.81);
          const gy = clamp(g.y / 9.81);
          state.base =
            state.base === null ? gy : state.base + (gy - state.base) * 0.02;
          const tilt = live.current.tilt;
          tilt.x += (gx - tilt.x) * 0.15;
          tilt.y += (clamp((gy - state.base) * 2) - tilt.y) * 0.15;
        },
      );
    });
    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [following]);

  const frame = useRef<number | null>(null);
  // What the GL context made, released when the scene leaves the screen:
  // each sign-in, lock screen or sign-out cycle would otherwise keep its
  // renderer, reflections and scene on the GPU.
  const release = useRef<(() => void) | null>(null);
  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
      release.current?.();
      release.current = null;
    },
    [],
  );

  const onContextCreate = (gl: ExpoWebGLRenderingContext) => {
    const w = gl.drawingBufferWidth;
    const h = gl.drawingBufferHeight;
    // three.js asks the canvas for little: its size and listeners.
    const canvas = {
      width: w,
      height: h,
      style: {},
      clientWidth: w,
      clientHeight: h,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      getContext: () => gl,
    } as unknown as HTMLCanvasElement;
    // three.js needs WebGL 2. Without it nothing is drawn, and the sign-in
    // goes straight to the home like any device with no GPU context.
    const flags = gl as unknown as {
      supportsWebGL2?: boolean;
      createVertexArray?: unknown;
    };
    const webgl2 =
      flags.supportsWebGL2 === true ||
      typeof flags.createVertexArray === "function";
    if (!webgl2) return;
    // Expo Go may hand a GLES 3 context that still reads as WebGL 1 to
    // `instanceof`; three.js r163+ refuses those, so its check is hidden
    // while the renderer takes the context.
    const scope = globalThis as unknown as { WebGLRenderingContext?: unknown };
    const webgl1 = scope.WebGLRenderingContext;
    scope.WebGLRenderingContext = function NotThisContext() {};
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true });
    } finally {
      scope.WebGLRenderingContext = webgl1;
    }
    renderer.setPixelRatio(1);
    renderer.setSize(w, h, false);
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    // The key light casts the plug's shadow on the socket and the walls.
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    // The plug's reflections, prefiltered once. Without them the chrome reads
    // dark, but the scene still runs.
    let studio: T.WebGLRenderTarget | null = null;
    try {
      studio = createStudio(renderer);
    } catch {
      // The scene runs without reflections.
    }
    release.current = () => {
      studio?.dispose();
      renderer.dispose();
    };
    const built = takeScene(w, h);
    release.current = () => {
      built.dispose();
      studio?.dispose();
      renderer.dispose();
    };
    built.applyStudio(studio?.texture ?? null);
    const started = Date.now();

    const draw = () => {
      const state = live.current;
      const now = Date.now();
      let connection: number | null = null;
      if (state.connectionAt !== null) {
        connection = now - state.connectionAt;
        const once = (name: string, at: number, run: () => void) => {
          if (connection! >= at && !state.fired.has(name)) {
            state.fired.add(name);
            run();
          }
        };
        once("plugged", SCENE_MS.plugged, () => haptics.tap());
        once("arm", SCENE_MS.arm, () => {
          const { width: vw, height: vh } = state.size;
          const point = built.bulbOnScreen(vw, vh);
          state.handlers.onArm(point);
          box.current?.measureInWindow((x, y) =>
            state.handlers.onArm({ x: x + point.x, y: y + point.y }),
          );
        });
        once("flash", SCENE_MS.flash, () => state.handlers.onContact());
        once("reveal", SCENE_MS.reveal, () => state.handlers.onConnected());
      }
      const refused =
        state.refusedAt === null ? null : (now - state.refusedAt) / 620;
      if (refused !== null && refused >= 1) state.refusedAt = null;
      built.update({
        now: now - started,
        connection: state.still ? null : connection,
        busy: state.busy || state.playing,
        tilt: state.tilt,
        refused: refused !== null && refused < 1 ? refused : null,
        still: state.still,
      });
      const fade = Math.min(1, (now - started) / FADE_IN_MS);
      renderer.toneMappingExposure = state.still ? 1 : 1 - (1 - fade) ** 3;
      renderer.render(built.scene, built.camera);
      drawn.current = true;
      gl.endFrameEXP?.();
    };
    // One bad frame must not stop the loop: the connection and its way to
    // the home depend on it.
    let reported = false;
    const render = () => {
      try {
        draw();
      } catch (error) {
        // Reported once: a frame that keeps failing would flood the log.
        if (!reported) console.warn("The sign-in scene failed to draw", error);
        reported = true;
      }
      frame.current = requestAnimationFrame(render);
    };
    render();
  };

  return (
    <View
      ref={box}
      testID="sign-in-scene"
      style={{ width, height }}
      collapsable={false}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      {/* Without a GPU context the scene stays an empty navy stage under the
          card, and the connection goes straight to the home. */}
      {drawable ? (
        <GLView style={{ width, height }} onContextCreate={onContextCreate} />
      ) : null}
    </View>
  );
}
