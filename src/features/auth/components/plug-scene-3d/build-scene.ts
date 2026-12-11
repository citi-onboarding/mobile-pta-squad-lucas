import * as T from "three";

import { colors } from "@/styles/tokens";

import { createBracket } from "./bracket-model";
import { createLampModel } from "./lamp-model";
import { createPlugModel, PLUG_BACK } from "./plug-model";
import { createSocketModel } from "./socket-model";
import { braidTexture } from "./textures";

// The phone's sign-in scene, in real-time 3D like the web portal's, with the
// web's plug, socket, braided cable and light rig: the socket on a side wall
// at the left, the plug coming from the right with its cable running up to a
// pendant bulb at the top right. On the connection the plug goes in, a pulse
// runs up the cable and the bulb flickers on; its light becomes the flash.

/** The connection, in ms from the session's acceptance. */
export const SCENE_MS = {
  plugged: 320,
  pulseFrom: 340,
  pulseTo: 640,
  flickerFrom: 640,
  lit: 860,
  arm: 800,
  flash: 880,
  reveal: 950,
  end: 1400,
};
const MS = SCENE_MS;

const C = {
  navy: new T.Color(colors.navy.DEFAULT),
  navyDeep: new T.Color(colors.navy.deep),
  navyRaised: new T.Color(colors.navy.raised),
  navyLine: new T.Color(colors.navy.line),
  amber: new T.Color(colors.amber.DEFAULT),
  amberLine: new T.Color(colors.amber.line),
  danger: new T.Color(colors.danger.DEFAULT),
  plug: new T.Color(colors.line.DEFAULT),
  metal: new T.Color(colors.bulb.baseLight),
  metalDark: new T.Color(colors.bulb.baseDark),
  rubber: new T.Color(colors.navy.deep),
  glassEdge: new T.Color(colors.bulb.glassStroke),
  warm: new T.Color(colors.bulb.warmthCore),
  warmEdge: new T.Color(colors.bulb.warmthEdge),
  filament: new T.Color(colors.bulb.filament),
  filamentLit: new T.Color(colors.bulb.filamentLit),
  halo: new T.Color(colors.bulb.haloCore),
};

// Where things are, in world units (the visible width is about 6).
// Socket and plug share a rig in the web's model space (+X from the plug into
// the socket), mirrored to the left and turned towards the camera so the
// socket's face and the plug's flank both show, as on the web.
const RIG = {
  at: new T.Vector3(-1.95, -0.4, 0),
  turn: 0.55,
  scale: 0.8,
};
const SOCKET_Y = RIG.at.y;
// The plug's origin, in rig units: plugged (its body on the socket's rim)
// and how far back it rests.
const CONN_X = 0.27;
const TRAVEL = 1.9;
// The web's rest pose: the plug slightly askew, straightening as it goes in.
const REST = { twist: 0.03, yaw: -0.045, pitch: -0.09 };
const CABLE_RADIUS = 0.17;
// The back wall, the junction box on it and the end of the arm the bulb
// hangs from.
const WALL_Z = -1.25;
const BOX = new T.Vector3(2.35, 2.85, WALL_Z);
const ARM_END = new T.Vector3(1.45, 2.85, 0.2);
const LAMP_PIVOT = ARM_END.clone().add(new T.Vector3(0, -0.1, 0));
const LAMP_SCALE = 0.78;
const CORD = 0.18;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const between = (t: number, from: number, to: number) =>
  clamp01((t - from) / (to - from));
const easeInOut = (v: number) =>
  v < 0.5 ? 4 * v * v * v : 1 - (-2 * v + 2) ** 3 / 2;
const easeOut = (v: number) => 1 - (1 - v) ** 3;

/** A soft radial spot, drawn in memory (no canvas on the phone). */
function radialTexture(stops: [number, number][], size = 64) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.min(
        1,
        Math.hypot(x - size / 2 + 0.5, y - size / 2 + 0.5) / (size / 2),
      );
      let a = 0;
      for (let i = 1; i < stops.length; i++) {
        const [p0, a0] = stops[i - 1];
        const [p1, a1] = stops[i];
        if (d <= p1) {
          a = a0 + ((a1 - a0) * (d - p0)) / (p1 - p0);
          break;
        }
      }
      const o = (y * size + x) * 4;
      data[o] = 255;
      data[o + 1] = 255;
      data[o + 2] = 255;
      data[o + 3] = Math.round(a * 255);
    }
  }
  const texture = new T.DataTexture(data, size, size);
  texture.needsUpdate = true;
  return texture;
}

function glowSprite(color: T.Color, texture: T.Texture, scale: number) {
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map: texture,
      color,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    }),
  );
  sprite.scale.setScalar(scale);
  return sprite;
}

/** A polyline of thin boxes on the wall. */
function wallLine(
  points: [number, number][],
  z: number,
  width: number,
  material: T.Material,
) {
  const group = new T.Group();
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const length = Math.hypot(x1 - x0, y1 - y0);
    const bar = new T.Mesh(
      new T.BoxGeometry(length + width, width, 0.02),
      material,
    );
    bar.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
    bar.rotation.z = Math.atan2(y1 - y0, x1 - x0);
    group.add(bar);
  }
  return group;
}

export type SceneState = {
  /** ms since the scene started, for the idle motion. */
  now: number;
  /** ms since the connection started, or null at rest. */
  connection: number | null;
  /** The sign-in is running: the plug holds still. */
  busy: boolean;
  /** The phone's tilt, -1 to 1 on each axis. */
  tilt: { x: number; y: number };
  /** 0 to 1 while a refused sign-in plays, else null. */
  refused: number | null;
  /** Less motion: nothing floats or sways. */
  still: boolean;
};

/**
 * `envMap` is the prefiltered studio the plug reflects (`createStudio`), or
 * null when the phone could not make it.
 */
export function buildScene(
  width: number,
  height: number,
  envMap: T.Texture | null = null,
) {
  const scene = new T.Scene();
  scene.background = C.navyDeep.clone();
  scene.fog = new T.Fog(C.navyDeep, 13, 30);

  const camera = new T.PerspectiveCamera(34, width / height, 0.1, 60);
  const target = new T.Vector3(0, 0.15, 0);
  const cameraHome = new T.Vector3(1.5, 1.0, 10.2);

  // Light: the web's rig, mirrored. Little ambient light, a warm key spot from
  // the front right that casts the plug's shadow, a warm side fill, a blue
  // wash on the back wall and amber points around the socket. The bulb adds
  // its own light once it is on.
  const L = colors.sceneLight;
  scene.add(new T.HemisphereLight(L.sky, L.ground, 1.0));
  const key = new T.SpotLight(L.key, 58, 19, 0.3, 0.95, 1);
  key.position.set(6.5, 3.8, 8.5);
  key.target.position.set(-1.1, -0.4, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.camera.near = 3;
  key.shadow.camera.far = 26;
  scene.add(key, key.target);
  const side = new T.DirectionalLight(L.side, 1.73);
  side.position.set(9, 0.5, 3);
  scene.add(side);
  const wash = new T.SpotLight(L.wash, 24, 30, 0.6, 1, 1);
  wash.position.set(9, 9, -1);
  wash.target.position.set(3, 3, -7);
  scene.add(wash, wash.target);

  const spot = radialTexture([
    [0, 1],
    [0.25, 0.55],
    [1, 0],
  ]);

  // The back wall: dark panels with grooves and amber lines.
  const wall = new T.Mesh(
    new T.PlaneGeometry(16, 12),
    new T.MeshStandardMaterial({ color: C.navyRaised, roughness: 0.85 }),
  );
  wall.position.z = WALL_Z;
  wall.receiveShadow = true;
  scene.add(wall);
  const groove = new T.MeshStandardMaterial({
    color: C.navyLine,
    roughness: 0.8,
  });
  for (const line of [
    [
      [-3.4, 3.0],
      [-0.6, 3.0],
      [0.1, 2.3],
      [3.4, 2.3],
    ],
    [
      [-3.4, -1.7],
      [-0.2, -1.7],
      [0.4, -1.1],
      [3.4, -1.1],
    ],
    [
      [0.9, 3.4],
      [0.9, 0.6],
      [1.4, 0.1],
      [3.4, 0.1],
    ],
  ] as [number, number][][]) {
    scene.add(wallLine(line, -1.23, 0.05, groove));
  }
  const lineMaterial = new T.MeshBasicMaterial({
    color: C.amber,
    transparent: true,
    toneMapped: false,
  });
  const lineGlowMaterial = new T.MeshBasicMaterial({
    color: C.amber,
    transparent: true,
    opacity: 0.12,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const amberLines: [number, number][][] = [
    [
      [-3.4, 1.95],
      [-1.9, 1.95],
      [-1.15, 2.7],
      [0.3, 2.7],
    ],
    [
      [-3.4, 0.75],
      [-2.4, 0.75],
      [-1.85, 1.3],
      [-0.6, 1.3],
    ],
    [
      [-3.4, -2.35],
      [-1.2, -2.35],
      [-0.6, -1.75],
      [1.3, -1.75],
    ],
  ];
  for (const line of amberLines) {
    scene.add(wallLine(line, -1.2, 0.035, lineMaterial));
    scene.add(wallLine(line, -1.21, 0.16, lineGlowMaterial));
  }

  // The rig: socket and plug in the web's model space.
  const rig = new T.Group();
  rig.position.copy(RIG.at);
  rig.rotation.y = Math.PI - RIG.turn;
  rig.scale.setScalar(RIG.scale);
  scene.add(rig);

  // The side wall the socket is set in, receding to the left, with amber
  // circuit lines leaving the socket up and down.
  const sideWall = new T.Mesh(
    new T.PlaneGeometry(16, 14).rotateY(-Math.PI / 2),
    new T.MeshStandardMaterial({ color: C.navy, roughness: 0.7 }),
  );
  sideWall.position.set(0.37, 0, -2);
  sideWall.receiveShadow = true;
  rig.add(sideWall);
  const circuit = new T.Group();
  circuit.position.x = 0.36;
  circuit.rotation.y = -Math.PI / 2;
  rig.add(circuit);
  for (const line of [
    [
      [0, 1.12],
      [0, 2.3],
      [0.7, 3.0],
      [0.7, 7],
    ],
    [
      [-0.32, 1.06],
      [-0.32, 1.8],
      [-1.2, 2.7],
      [-6, 2.7],
    ],
    [
      [0, -1.12],
      [0, -1.9],
      [-0.8, -2.7],
      [-6, -2.7],
    ],
  ] as [number, number][][]) {
    circuit.add(wallLine(line, 0.012, 0.04, lineMaterial));
    circuit.add(wallLine(line, 0.006, 0.18, lineGlowMaterial));
  }
  // The amber points around the socket (position, intensity, reach).
  const ambers = (
    [
      [new T.Vector3(-0.3, 2.3, 1.05), 1.16, 3.6],
      [new T.Vector3(-0.3, -1.25, -0.6), 0.67, 2.6],
      [new T.Vector3(-0.45, 0, 0), 1.12, 2.6],
    ] as const
  ).map(([at, intensity, reach]) => {
    const light = new T.PointLight(L.amber, intensity, reach, 0.8);
    light.position.copy(at);
    rig.add(light);
    return { light, base: intensity };
  });

  // The socket: the web's octagonal plate with its hex recess and filament.
  const socket = createSocketModel(envMap);
  rig.add(socket.group);

  // The plug: the web's faceted amber body, hex nose, graphite collar, amber
  // sleeve and round chrome pins. The group moves and floats; the model
  // inside takes the rest pose.
  const plug = new T.Group();
  rig.add(plug);
  const { group: model, power: powerPlug } = createPlugModel(envMap);
  plug.add(model);
  rig.updateMatrixWorld();
  const contact = rig.localToWorld(new T.Vector3(-0.03, 0, 0));
  // Where the cable leaves the plug, heading out of the sleeve.
  const outward = new T.Vector3(-1, 0, 0)
    .applyAxisAngle(new T.Vector3(0, 1, 0), rig.rotation.y)
    .normalize();
  const spark = glowSprite(C.amberLine, spot, 0.01);
  spark.position.copy(contact);
  scene.add(spark);

  // The junction box and the arm the bulb hangs from.
  const bracket = createBracket({
    envMap,
    wallZ: WALL_Z,
    box: BOX,
    end: ARM_END,
  });
  scene.add(bracket.group);

  // The braided cable, from the back of the plug, along the floor of the
  // picture and up the right side into the junction box. Laid again when
  // the plug moves.
  const braid = braidTexture();
  const cableMaterial = new T.MeshStandardMaterial({
    color: colors.scene.white,
    map: braid,
    bumpMap: braid,
    bumpScale: 0.7,
    roughness: 0.56,
    metalness: 0.12,
    envMap,
    envMapIntensity: 0.75,
    emissive: C.amber,
    emissiveIntensity: 0,
  });
  const cable = new T.Mesh(new T.BufferGeometry(), cableMaterial);
  cable.castShadow = true;
  scene.add(cable);
  let cableCurve = new T.CatmullRomCurve3([new T.Vector3(), new T.Vector3(1)]);
  let cableFrom = new T.Vector3(Infinity, 0, 0);
  const layCable = (from: T.Vector3) => {
    if (from.distanceToSquared(cableFrom) < 1e-6) return;
    cableFrom = from.clone();
    cableCurve = new T.CatmullRomCurve3([
      from,
      from.clone().addScaledVector(outward, 0.5),
      new T.Vector3(Math.max(2.25, from.x + 1.0), SOCKET_Y - 0.25, 0.5),
      new T.Vector3(2.95, SOCKET_Y + 0.5, 0),
      new T.Vector3(2.75, 1.3, -0.55),
      new T.Vector3(bracket.entry.x + 0.08, bracket.entry.y - 0.55, -0.95),
      bracket.entry,
    ]);
    // The tube keeps one geometry: its vertices are rewritten in place, so
    // the renderer does not track a new geometry on every frame.
    const laid = new T.TubeGeometry(cableCurve, 90, CABLE_RADIUS, 12);
    if (cable.geometry.getAttribute("position") === undefined) {
      cable.geometry.dispose();
      cable.geometry = laid;
      return;
    }
    for (const name of ["position", "normal"]) {
      const target = cable.geometry.getAttribute(name) as T.BufferAttribute;
      target.copyArray(laid.getAttribute(name).array);
      target.needsUpdate = true;
    }
    cable.geometry.computeBoundingSphere();
    laid.dispose();
  };
  const pulse = glowSprite(C.amberLine, spot, 0.7);
  pulse.visible = false;
  scene.add(pulse);

  // The pendant bulb, in the same materials as the plug and the socket.
  const pendant = createLampModel({
    envMap,
    braid,
    cord: CORD,
    scale: LAMP_SCALE,
  });
  const { lamp, bulb, bulbCenter } = pendant;
  lamp.position.copy(LAMP_PIVOT);
  scene.add(lamp);
  const core = glowSprite(C.warm, spot, 1.6);
  core.position.copy(bulbCenter);
  core.renderOrder = 2;
  bulb.add(core);
  const halo = glowSprite(C.halo, spot, 4.2);
  halo.position.copy(bulbCenter);
  halo.renderOrder = 5;
  bulb.add(halo);
  const bulbLight = new T.PointLight(C.warm, 0, 9, 1.4);
  bulbLight.position.copy(bulbCenter);
  bulb.add(bulbLight);

  // Past the cable, the pulse runs through the box, along the arm and down
  // the cord into the bulb.
  const tail = new T.CurvePath<T.Vector3>();
  const tailPoints = [
    ...bracket.route,
    LAMP_PIVOT,
    LAMP_PIVOT.clone().add(new T.Vector3(0, -CORD - 0.1, 0)),
  ];
  for (let i = 1; i < tailPoints.length; i++) {
    tail.add(new T.LineCurve3(tailPoints[i - 1], tailPoints[i]));
  }
  const tailLength = tail.getLength();

  /**
   * Puts the pulse `reached` units along the cable and then the tail. The
   * fractions are clamped: at the very end, rounding can put the position a
   * hair past the curve, where three.js answers null instead of a point, and
   * then the pulse keeps its last place.
   */
  function placePulse(reached: number, cableLength: number) {
    const point =
      reached < cableLength
        ? cableCurve.getPointAt(clamp01(reached / cableLength))
        : tail.getPointAt(clamp01((reached - cableLength) / tailLength));
    if (point) pulse.position.copy(point);
  }

  const backOfPlug = new T.Vector3();
  const lookAt = new T.Vector3();
  const offset = new T.Vector3();
  const up = new T.Vector3(0, 1, 0);

  let lightLevel = 0;

  function update(state: SceneState) {
    const t = state.connection;
    const idle = state.still ? 0 : state.now / 1000;
    const resting = t === null && !state.busy && !state.still;

    // The plug: floats at rest, holds still while signing in, plugs in on
    // the connection; a refused sign-in makes it try the socket and back off.
    const inserted = t === null ? 0 : easeInOut(between(t, 0, MS.plugged));
    let x = CONN_X - TRAVEL * (1 - inserted);
    if (state.refused !== null) {
      const r = state.refused;
      x += Math.sin(r * Math.PI * 3) * (1 - r) * 0.3;
    }
    const float = resting ? Math.sin(idle * 2.6) * 0.05 : 0;
    plug.position.set(x, float * (1 - inserted), 0);
    plug.rotation.z = resting ? Math.sin(idle * 2.6 + 0.6) * 0.012 : 0;
    const aside = 1 - inserted;
    model.rotation.set(
      REST.twist * aside,
      REST.yaw * aside,
      REST.pitch * aside,
    );
    plug.updateMatrixWorld();
    backOfPlug.set(PLUG_BACK, 0, 0).applyMatrix4(model.matrixWorld);
    layCable(backOfPlug);

    // The contact: a spark, the rim and the chevron light up.
    const contactAge = t === null ? -1 : t - MS.plugged;
    const sparkLife = contactAge < 0 ? 0 : 1 - between(contactAge, 0, 160);
    spark.scale.setScalar(
      0.01 + easeOut(1 - sparkLife) * 1.6 * sparkLife + sparkLife * 0.6,
    );
    spark.material.opacity = sparkLife;
    const powered = contactAge < 0 ? 0 : between(contactAge, 0, 60);
    const breathe = state.still ? 0.75 : 0.62 + Math.sin(idle * 2.1) * 0.18;
    const refusedFlash =
      state.refused === null
        ? 0
        : Math.sin(clamp01(state.refused * 1.4) * Math.PI);
    socket.light(Math.max(breathe, powered), powered, refusedFlash);
    for (const { light, base } of ambers) {
      light.intensity = base * (1 + powered * 1.4) * Math.max(breathe, powered);
    }
    powerPlug(powered);

    // The amber lines breathe at rest and run at full once energized.
    const energized = t === null ? 0 : between(t, MS.plugged, MS.pulseTo);
    lineMaterial.opacity = Math.max(breathe, energized);
    lineGlowMaterial.opacity = 0.1 + energized * 0.25;

    // The pulse up the cable, then the cable stays warm.
    const run = t === null ? -1 : between(t, MS.pulseFrom, MS.pulseTo);
    pulse.visible = t !== null && t >= MS.pulseFrom && t < MS.pulseTo + 40;
    const cableLength = cableCurve.getLength();
    const reached = clamp01(run) * (cableLength + tailLength);
    if (pulse.visible) placePulse(reached, cableLength);
    // The box's line lights up as the pulse goes through it.
    const boxPowered = t === null ? 0 : clamp01((reached - cableLength) / 0.4);
    bracket.light(Math.max(breathe, boxPowered));
    cableMaterial.emissiveIntensity = t === null ? 0 : 0.18 * energized;

    // The bulb: sways at rest; on the connection an old bulb catching, two
    // flickers then steady.
    // A real pendulum: it swings on an ellipse, towards the wall and back as
    // well as sideways, and the cord twists slowly, so the reflections slide
    // over the glass and the filament turns.
    if (resting) {
      lamp.rotation.set(
        Math.sin(idle * 1.9 + 1.3) * 0.028,
        Math.sin(idle * 0.55) * 0.7,
        Math.sin(idle * 1.9) * 0.035,
      );
    } else {
      lamp.rotation.x *= 0.9;
      lamp.rotation.z *= 0.9;
    }
    let light = 0;
    if (t !== null && t >= MS.flickerFrom) {
      const f = t - MS.flickerFrom;
      const flicker = [
        [0, 0],
        [20, 0.85],
        [50, 0.15],
        [75, 0.6],
        [110, 1],
        [130, 0.35],
        [165, 1],
      ];
      light = 1;
      for (let i = 1; i < flicker.length; i++) {
        if (f <= flicker[i][0]) {
          const [f0, l0] = flicker[i - 1];
          const [f1, l1] = flicker[i];
          light = l0 + ((l1 - l0) * (f - f0)) / (f1 - f0);
          break;
        }
      }
    }
    lightLevel = light;
    pendant.update(Math.max(breathe, energized), light);
    (core.material as T.SpriteMaterial).opacity = light * 0.95;
    (halo.material as T.SpriteMaterial).opacity = light * 0.55;
    bulbLight.intensity = light * 14;

    // The camera: follows the tilt at rest like the web's parallax follows
    // the pointer, and pushes a little towards the socket on the connection.
    const push = t === null ? 0 : easeInOut(between(t, 80, 380));
    const yaw = -state.tilt.x * 0.12;
    const pitch = state.tilt.y * 0.07;
    lookAt.copy(target).lerp(contact, push * 0.12);
    offset.copy(cameraHome).sub(target);
    offset.applyAxisAngle(up, yaw);
    offset.applyAxisAngle(
      new T.Vector3().crossVectors(up, offset).normalize(),
      pitch,
    );
    offset.multiplyScalar(1 - push * 0.05);
    camera.position.copy(lookAt).add(offset);
    camera.lookAt(lookAt);
  }

  /** Where the bulb is on the screen, in points from the scene's corner. */
  function bulbOnScreen(viewWidth: number, viewHeight: number) {
    const p = bulbCenter.clone();
    bulb.localToWorld(p);
    p.project(camera);
    return {
      x: ((p.x + 1) / 2) * viewWidth,
      y: ((1 - p.y) / 2) * viewHeight,
    };
  }

  /**
   * The studio the metals and glass reflect, once the GL context can make
   * it. Without it, the full metals would read black, so they turn half
   * metallic instead.
   */
  function applyStudio(studio: T.Texture | null) {
    scene.traverse((object) => {
      if (!(object instanceof T.Mesh)) return;
      for (const material of [object.material].flat()) {
        if (!(material instanceof T.MeshStandardMaterial)) continue;
        if (studio) material.envMap = studio;
        else if (material.metalness > 0.6) material.metalness = 0.55;
        material.needsUpdate = true;
      }
    });
  }

  function resize(w: number, h: number) {
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  /**
   * Releases what the scene holds on the GPU: every geometry, material and
   * texture, and the lights' shadow maps. Safe to call more than once.
   */
  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    const geometries = new Set<T.BufferGeometry>();
    const materials = new Set<T.Material>();
    scene.traverse((object) => {
      // Sprites share one geometry owned by three.js: only their material
      // is the scene's.
      if (object instanceof T.Mesh) geometries.add(object.geometry);
      if (object instanceof T.Mesh || object instanceof T.Sprite) {
        for (const material of [object.material].flat()) {
          materials.add(material);
        }
      }
      if (object instanceof T.Light) object.dispose();
    });
    const textures = new Set<T.Texture>();
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value instanceof T.Texture) textures.add(value);
      }
    }
    for (const resource of [...geometries, ...materials, ...textures]) {
      resource.dispose();
    }
  }

  return {
    scene,
    camera,
    update,
    bulbOnScreen,
    resize,
    applyStudio,
    dispose,
    get light() {
      return lightLevel;
    },
  };
}
