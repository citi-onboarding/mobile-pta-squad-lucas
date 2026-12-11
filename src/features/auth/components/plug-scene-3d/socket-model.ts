import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { colors } from "@/styles/tokens";

import {
  alongX,
  circle,
  hexPoints,
  loft,
  octPoints,
  path,
  type Point,
  shape,
} from "./geometry";
import { PIN_Y } from "./plug-model";
import { brushedTexture } from "./textures";

// The web portal's socket, ported to the phone (its socket.ts and
// socket-glow.ts): an octagonal plate of brushed navy steel on a wider seat,
// a hexagonal recess with a steel lip, round holes with countersinks, and the
// amber filament around the recess with its painted spill of light.
//
// Model space, as on the web: the origin is the front face of the plate and
// +X goes into the wall. The plug's body touches the rim at x = -0.03.

const S = colors.socket;

const srgb = (r: number, g: number, b: number) =>
  new T.Color().setRGB(r / 255, g / 255, b / 255, T.SRGBColorSpace);
const BLACK = new T.Color(0);
const smooth = (a: number, b: number, v: number) =>
  T.MathUtils.smoothstep(v, a, b);

// --- The painted light (the web's socket-glow.ts) ---

type Band = { points: Point[]; x: number; color: (d: Point) => T.Color };

const CORNER = 0.014;
const EDGE_STEPS = 10;
const CORNER_STEPS = 5;

function roundHex(r: number) {
  const corners = hexPoints(r);
  const points: Point[] = [];
  const mix = (a: Point, b: Point, k: number): Point => [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
  ];
  corners.forEach((corner, i) => {
    const before = corners[(i + 5) % 6];
    const after = corners[(i + 1) % 6];
    const from = mix(corner, before, CORNER);
    const to = mix(corner, after, CORNER);
    for (let k = 0; k <= CORNER_STEPS; k++) {
      const u = k / CORNER_STEPS;
      points.push(mix(mix(from, corner, u), mix(corner, to, u), u));
    }
    const next = mix(after, corner, CORNER);
    for (let k = 1; k < EDGE_STEPS; k++) {
      points.push(mix(to, next, k / EDGE_STEPS));
    }
  });
  return points;
}

const subdivide = (corners: Point[], steps = EDGE_STEPS) =>
  corners.flatMap((a, i) => {
    const b = corners[(i + 1) % corners.length];
    return Array.from({ length: steps }, (_, k): Point => [
      a[0] + ((b[0] - a[0]) * k) / steps,
      a[1] + ((b[1] - a[1]) * k) / steps,
    ]);
  });

function bandGeometry(strips: Band[][]) {
  const positions: number[] = [];
  const tint: number[] = [];
  const vertex = (band: Band, i: number) => {
    const [sx, sy] = band.points[i % band.points.length];
    const length = Math.hypot(sx, sy) || 1;
    const color = band.color([-sx / length, sy / length]);
    positions.push(band.x, sy, -sx);
    tint.push(color.r, color.g, color.b);
  };
  for (const bands of strips) {
    for (let b = 0; b + 1 < bands.length; b++) {
      const near = bands[b];
      const far = bands[b + 1];
      for (let i = 0; i < near.points.length; i++) {
        vertex(near, i);
        vertex(far, i);
        vertex(far, i + 1);
        vertex(near, i);
        vertex(far, i + 1);
        vertex(near, i + 1);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
  return geometry;
}

// --- The recess ---

type Step = readonly [number, number];

const LIP: Step[] = [
  [0.818, 0.001],
  [0.798, -0.022],
  [0.762, -0.022],
  [0.752, -0.03],
  [0.708, -0.03],
  [0.68, -0.008],
  [0.67, 0.02],
];
const WALL: Step[] = [
  [0.67, 0.02],
  [0.652, 0.028],
  [0.616, 0.268],
  [0.598, 0.301],
];

// How lit the filament is around the recess: strong on the right of the
// screen and upper right, thin on the top and bottom, off on the left.
const litAt = ([x, y]: Point) => smooth(-0.72, 0.6, x + y * 0.2);
const coolAt = ([x, y]: Point) => smooth(0.15, 0.95, -x * 0.9 + y * 0.35);

function profile(steps: Step[], shade: (x: number) => number) {
  const rings = steps.slice(1).map(([r1, x1], i) => {
    const [r0, x0] = steps[i];
    return loft(hexPoints(1), r0, r1, x0, x1);
  });
  const positions = rings.flatMap((g) => [
    ...(g.getAttribute("position").array as Float32Array),
  ]);
  const normals = rings.flatMap((g) => [
    ...(g.getAttribute("normal").array as Float32Array),
  ]);
  const tint: number[] = [];
  for (let i = 0; i < positions.length; i += 3) {
    const k = shade(positions[i]);
    tint.push(k, k, k);
  }
  rings.forEach((g) => g.dispose());
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
  return geometry;
}

const slab = (
  outline: Point[],
  recess: number,
  depth: number,
  bevelThickness: number,
  bevelSize: number,
) => {
  const s = shape(outline);
  s.holes.push(path(hexPoints(recess)));
  return alongX(
    new T.ExtrudeGeometry(s, {
      depth,
      bevelThickness,
      bevelSize,
      bevelSegments: 1,
    }),
  );
};

function createFilament() {
  const amber = new T.Color(S.filament);
  const hot = new T.Color(S.filamentHot);
  const dim = new T.Color(S.filamentDim);
  const band = (r: number, core: number): Band => ({
    points: roundHex(r),
    x: -0.0234,
    color: (d) => {
      const lit = litAt(d);
      const bright = amber.clone().lerp(hot, core * smooth(0.45, 1, lit));
      return dim.clone().lerp(bright, smooth(0, 0.62, lit));
    },
  });
  return bandGeometry([
    [band(0.763, 0), band(0.776, 1), band(0.786, 1), band(0.798, 0)],
  ]);
}

function createSpill() {
  const warm = srgb(255, 128, 8);
  const glow =
    (strength: number, floor = 0.04) =>
    (d: Point) =>
      warm
        .clone()
        .multiplyScalar(strength * (floor + (1 - floor) * litAt(d) ** 2));
  const none = () => BLACK;
  const ring = (r: number, x: number, color: Band["color"]): Band => ({
    points: roundHex(r).map(([sx, sy]): Point => [
      sx,
      T.MathUtils.clamp(sy, -0.96, 0.96),
    ]),
    x,
    color,
  });
  const edge = (offset: number, x: number, k: number): Band => ({
    points: subdivide(
      octPoints(0.97 + offset, 0.97 + offset, 0.3 + offset * 0.586),
    ),
    x,
    color: ([dx, dy]) => {
      const cool = srgb(96, 142, 214).multiplyScalar(
        smooth(0.1, 1, dy * 0.8 - dx * 0.55),
      );
      const low = srgb(190, 104, 34).multiplyScalar(smooth(0.55, 1, -dy) * 0.7);
      return cool.add(low).multiplyScalar(k);
    },
  });
  const cool = (k: number) => (d: Point) =>
    new T.Color(S.cool).multiplyScalar(k * coolAt(d));

  return bandGeometry([
    [
      ring(0.742, -0.03, none),
      ring(0.752, -0.03, glow(0.16)),
      ring(0.763, -0.0236, glow(0.9)),
    ],
    [
      ring(0.798, -0.0236, glow(1)),
      ring(0.822, -0.0014, glow(0.52)),
      ring(0.858, -0.0014, glow(0.25)),
      ring(0.915, -0.0014, glow(0.105)),
      ring(0.985, -0.0014, glow(0.035)),
      ring(1.06, -0.0014, none),
    ],
    [
      ring(0.718, -0.03, none),
      ring(0.713, -0.03, cool(0.5)),
      ring(0.708, -0.03, none),
    ],
    [
      ring(0.668, 0.019, glow(0.34, 0)),
      ring(0.642, 0.09, glow(0.1, 0)),
      ring(0.62, 0.24, none),
    ],
    [
      ring(0.598, 0.3, glow(0.15, 0)),
      ring(0.53, 0.3, glow(0.05, 0)),
      ring(0.466, 0.3, none),
    ],
    [
      edge(-0.006, -0.0012, 0),
      edge(0, -0.0014, 0.9),
      edge(0.012, 0.0138, 0.3),
      edge(0.03, 0.036, 0),
    ],
    [edge(0.055, 0.0686, 0), edge(0.061, 0.075, 0.4), edge(0.062, 0.095, 0)],
  ]);
}

function createHoleGlints() {
  const light = srgb(112, 138, 190);
  const band = (r: number, x: number, k: number): Band => ({
    points: circle(0, 0, r, 32),
    x,
    color: ([dx, dy]) =>
      light.clone().multiplyScalar(k * smooth(0.1, 1, -dx * 0.6 - dy * 0.8)),
  });
  return [PIN_Y, -PIN_Y].map((y) =>
    bandGeometry([
      [band(0.123, 0.3, 0), band(0.114, 0.3, 0.75), band(0.106, 0.3055, 0)],
    ]).translate(0, y, 0),
  );
}

function merge(parts: T.BufferGeometry[]) {
  const merged = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return merged;
}

/**
 * The socket in model space. `level` (0 to 1) is how lit its amber filament
 * is; `energy` (0 to 1) the surge at the contact; `alarm` (0 to 1) turns it
 * red for a refused sign-in.
 */
export function createSocketModel(envMap: T.Texture | null) {
  const brushed = brushedTexture();
  const standard = (parameters: T.MeshStandardMaterialParameters) =>
    new T.MeshStandardMaterial({ envMap, ...parameters });
  const M = {
    plate: standard({
      color: S.plate,
      roughness: 0.42,
      metalness: 0.55,
      roughnessMap: brushed,
      envMapIntensity: 0.8,
    }),
    plateSide: standard({
      color: S.side,
      roughness: 0.34,
      metalness: 0.68,
      envMapIntensity: 1.1,
    }),
    plateSeat: standard({
      color: S.seat,
      roughness: 0.46,
      metalness: 0.55,
      envMapIntensity: 0.9,
    }),
    lip: standard({
      color: S.lip,
      roughness: 0.3,
      metalness: 0.75,
      envMapIntensity: 0.85,
      side: T.DoubleSide,
    }),
    cavity: standard({
      color: S.cavity,
      roughness: 0.55,
      metalness: 0.3,
      envMapIntensity: 0.55,
      vertexColors: true,
      side: T.DoubleSide,
    }),
    cavityFloor: standard({
      color: S.floor,
      roughness: 0.55,
      metalness: 0.3,
      envMapIntensity: 0.6,
    }),
    hole: new T.MeshBasicMaterial({ color: S.hole }),
    holeWall: standard({ color: S.holeWall, roughness: 0.8, side: T.BackSide }),
  };
  const socket = new T.Group();
  const add = (
    geometry: T.BufferGeometry,
    material: T.Material | T.Material[],
    receive = true,
  ) => {
    const mesh = new T.Mesh(geometry, material);
    mesh.receiveShadow = receive;
    socket.add(mesh);
    return mesh;
  };

  // Two tiers: the plate, and a wider seat against the wall.
  add(
    slab(octPoints(0.97, 0.97, 0.3), 0.768, 0.12, 0.075, 0.06).translate(
      0.075,
      0,
      0,
    ),
    [M.plate, M.plateSide],
  );
  add(
    slab(octPoints(1.035, 1.035, 0.322), 0.76, 0.115, 0.035, 0.03).translate(
      0.252,
      0,
      0,
    ),
    M.plateSeat,
  );
  add(
    profile(LIP, () => 1),
    M.lip,
  );
  add(
    profile(WALL, (x) => 1 - 0.55 * smooth(0.03, 0.27, x)),
    M.cavity,
  );
  const floorShape = shape(hexPoints(0.6));
  floorShape.holes.push(
    path(circle(0, PIN_Y, 0.114)),
    path(circle(0, -PIN_Y, 0.114)),
  );
  add(
    new T.ShapeGeometry(floorShape).rotateY(-Math.PI / 2).translate(0.3, 0, 0),
    M.cavityFloor,
  );
  const holes = (make: () => T.BufferGeometry, x: number) =>
    merge([PIN_Y, -PIN_Y].map((y) => make().translate(x, y, 0)));
  add(
    holes(
      () =>
        new T.CylinderGeometry(0.1, 0.114, 0.014, 24, 1, true).rotateZ(
          -Math.PI / 2,
        ),
      0.307,
    ),
    M.lip,
    false,
  );
  add(
    holes(
      () =>
        new T.CylinderGeometry(0.1, 0.1, 0.066, 24, 1, true).rotateZ(
          -Math.PI / 2,
        ),
      0.347,
    ),
    M.holeWall,
    false,
  );
  add(
    holes(() => new T.CircleGeometry(0.1, 24).rotateY(-Math.PI / 2), 0.372),
    M.hole,
    false,
  );

  const filament = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    toneMapped: false,
  });
  const spill = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -4,
  });
  add(createFilament(), filament, false);
  add(merge([createSpill(), ...createHoleGlints()]), spill, false);

  const danger = new T.Color(colors.danger.line);
  return {
    group: socket,
    light(level: number, energy: number, alarm: number) {
      filament.color.setScalar(level * (1 + energy * 0.35)).lerp(danger, alarm);
      spill.color.setScalar(0.35 + 0.65 * level).lerp(danger, alarm * 0.8);
      spill.opacity = Math.min(1, 0.4 + 0.45 * level + 0.15 * energy);
    },
  };
}
