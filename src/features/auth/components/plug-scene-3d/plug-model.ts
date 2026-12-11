import * as T from "three";

import { colors } from "@/styles/tokens";

import { alongX, hexPoints, octPoints, type Point, shape } from "./geometry";
import { grainTexture } from "./textures";

// The web portal's plug, ported to the phone: the faceted amber body with
// rounded edges, the chevron sunk into both flanks, the graphite hex nose and
// collar, the amber sleeve that holds the cable and the round NBR 14136 pins,
// with the painted light along its edges. The web draws its grain on a canvas;
// the phone has none, so the grain is a texture filled in memory.
//
// Model space, as on the web: the origin is the front of the nose and +X
// points at the socket. The pins are 0.6 apart.

/** Where the plug's cable leaves the sleeve, in model space. */
export const PLUG_BACK = -2.76;
/** The front of the body, which meets the socket. */
export const PLUG_FRONT = -0.3;
export const PIN_Y = 0.3;
const PIN_R = 0.075;

// --- The faceted body (the web's plug-shape.ts) ---

// One cross section: depth along the axis, half width (z), half height (y)
// and corner cut of an octagon.
type Station = [x: number, hw: number, hh: number, c: number];

const STATIONS: Record<"body" | "collar", Station[]> = {
  body: [
    [-0.3, 0.66, 0.74, 0.24],
    [-0.355, 0.72, 0.8, 0.265],
    [-0.478, 0.72, 0.8, 0.265],
    [-0.498, 0.668, 0.744, 0.25],
    [-0.522, 0.668, 0.744, 0.25],
    [-0.548, 0.69, 0.765, 0.262],
    [-1.22, 0.69, 0.765, 0.262],
    [-1.94, 0.476, 0.528, 0.181],
  ],
  collar: [
    [-1.92, 0.47, 0.522, 0.18],
    [-1.955, 0.49, 0.545, 0.188],
    [-2.08, 0.49, 0.545, 0.188],
    [-2.19, 0.405, 0.45, 0.155],
  ],
};

const ROUND_ALONG = 0.03;
const ROUND_AROUND = 0.05;
const STEPS_ALONG = 3;
const STEPS_AROUND = 4;
const RING_STEPS = STEPS_AROUND + 1;
// Faces that meet at a wider angle than this keep a hard edge.
const CREASE = Math.cos((50 * Math.PI) / 180);

const quadratic = (a: number, b: number, c: number, u: number) =>
  (1 - u) ** 2 * a + 2 * u * (1 - u) * b + u ** 2 * c;

// Replaces each inner station by a short curve inside the sharp profile.
function rounded(stations: Station[], cap: boolean) {
  const [x, hw, hh, c] = stations[0];
  const inner: Station = [x, hw - 0.2, hh - 0.2, c];
  const all = cap ? [inner, ...stations] : stations;
  const out: Station[] = [];

  all.forEach((station, i) => {
    const before = all[i - 1];
    const after = all[i + 1];
    if (!before || !after) {
      if (!(cap && i === 0)) out.push(station);
      return;
    }
    const toward = (other: Station) => {
      const length = Math.hypot(
        other[0] - station[0],
        other[1] - station[1],
        other[2] - station[2],
      );
      const k = Math.min(ROUND_ALONG / length, 0.4);
      return station.map((v, j) => v + (other[j] - v) * k) as Station;
    };
    const from = toward(before);
    const to = toward(after);
    for (let s = 0; s <= STEPS_ALONG; s++) {
      out.push(
        station.map((v, j) =>
          quadratic(from[j], v, to[j], s / STEPS_ALONG),
        ) as Station,
      );
    }
  });
  return out;
}

// The octagon of a station with rounded corners. Corner `i` takes the points
// from i * RING_STEPS on.
function ring([x, hw, hh, c]: Station) {
  const corners = octPoints(hw, hh, c);
  return corners.flatMap(([sx, sy], i) => {
    const toward = ([ox, oy]: Point) => {
      const k = Math.min(ROUND_AROUND / Math.hypot(ox - sx, oy - sy), 0.45);
      return [sx + (ox - sx) * k, sy + (oy - sy) * k] as const;
    };
    const from = toward(corners[(i + 7) % 8]);
    const to = toward(corners[(i + 1) % 8]);
    return Array.from({ length: RING_STEPS }, (_, s) => {
      const u = s / STEPS_AROUND;
      return new T.Vector3(
        x,
        quadratic(from[1], sy, to[1], u),
        -quadratic(from[0], sx, to[0], u),
      );
    });
  });
}

const surface = (stations: Station[], cap: boolean) =>
  rounded(stations, cap).map(ring);

// The flat flank that carries the chevron: the straight run of sides 2 and 6
// along the main section, left open in the body.
const MAIN = surface(STATIONS.body, true);
const mainRings = rounded(STATIONS.body, true)
  .map((station, i) => ({ station, i }))
  .filter(({ station: [x, hw] }) => Math.abs(hw - 0.69) < 1e-9 && x < -0.55);
const FLANK_RING = mainRings.findIndex(
  ({ station }, k) => station[0] - (mainRings[k + 1]?.station[0] ?? 0) > 0.3,
);
const flankFrom = mainRings[0].i + FLANK_RING;
const nearPoint = MAIN[flankFrom][2 * RING_STEPS + STEPS_AROUND];
const farPoint = MAIN[flankFrom + 1][3 * RING_STEPS];
const halfHeight = Math.abs(nearPoint.y);

const SIDE = {
  z: 0.69,
  recess: 0.045,
  outline: [
    [farPoint.x, -halfHeight],
    [nearPoint.x, -halfHeight],
    [nearPoint.x, halfHeight],
    [farPoint.x, halfHeight],
  ] as Point[],
};

const CW = 0.43;
const CH = 0.64;
const CT = 0.17;
const CHEVRON_X = -0.89;
const CHEVRON: Point[] = (
  [
    [-CW / 2, CH / 2],
    [-CW / 2 + CT, CH / 2],
    [CW / 2, 0],
    [-CW / 2 + CT, -CH / 2],
    [-CW / 2, -CH / 2],
    [CW / 2 - CT, 0],
  ] as Point[]
).map(([x, y]): Point => [x + CHEVRON_X, y]);

// A solid through the stations, wound outwards. Normals are weighted by area
// so broad faces stay flat and only the rounded strips turn.
function facets(
  stations: Station[],
  {
    frontCap = false,
    backCap = false,
    openFlanks = false,
  }: { frontCap?: boolean; backCap?: boolean; openFlanks?: boolean } = {},
) {
  type Face = {
    corners: T.Vector3[];
    normal: T.Vector3;
    area: number;
    hidden: boolean;
  };
  const faces: Face[] = [];
  const rings = surface(stations, frontCap);
  const edge = new T.Vector3();
  const out = new T.Vector3();
  const triangle = (
    a: T.Vector3,
    b: T.Vector3,
    c: T.Vector3,
    axis: number,
    hidden = false,
  ) => {
    const normal = new T.Vector3()
      .subVectors(c, b)
      .cross(edge.subVectors(a, b));
    const area = normal.length();
    if (area < 1e-10) return;
    if (axis) out.set(axis, 0, 0);
    else out.set(0, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3);
    const inward = normal.dot(out) < 0;
    normal.normalize();
    if (inward) normal.negate();
    faces.push({
      corners: inward ? [a, c, b] : [a, b, c],
      normal,
      area,
      hidden,
    });
  };

  for (let s = 0; s + 1 < rings.length; s++) {
    const near = rings[s];
    const far = rings[s + 1];
    for (let i = 0; i < near.length; i++) {
      const j = (i + 1) % near.length;
      const flank =
        openFlanks &&
        s === flankFrom &&
        [2, 6].some((k) => i === k * RING_STEPS + STEPS_AROUND);
      triangle(near[i], near[j], far[j], 0, flank);
      triangle(near[i], far[j], far[i], 0, flank);
    }
  }
  const cap = (points: T.Vector3[], axis: number) => {
    for (let i = 1; i + 1 < points.length; i++) {
      triangle(points[0], points[i], points[i + 1], axis);
    }
  };
  if (frontCap) cap(rings[0], 1);
  if (backCap) cap(rings[rings.length - 1], -1);

  const key = (p: T.Vector3) =>
    `${p.x.toFixed(5)},${p.y.toFixed(5)},${p.z.toFixed(5)}`;
  const around = new Map<string, Face[]>();
  for (const face of faces) {
    for (const p of face.corners) {
      const at = key(p);
      const list = around.get(at);
      if (list) list.push(face);
      else around.set(at, [face]);
    }
  }

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  for (const face of faces) {
    if (face.hidden) continue;
    const n = face.normal;
    const ax = Math.abs(n.x);
    const ay = Math.abs(n.y);
    const az = Math.abs(n.z);
    for (const p of face.corners) {
      const sum = new T.Vector3();
      for (const other of around.get(key(p)) ?? []) {
        if (other.normal.dot(n) < CREASE) continue;
        sum.addScaledVector(other.normal, other.area ** 2);
      }
      sum.normalize();
      positions.push(p.x, p.y, p.z);
      normals.push(sum.x, sum.y, sum.z);
      const [u, v] =
        ax > ay && ax > az ? [p.z, p.y] : ay > az ? [p.x, p.z] : [p.x, p.y];
      uvs.push(u * 0.22, v * 0.22);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  return geometry;
}

// --- Materials and reflections ---

/**
 * The web's hand-made studio for the PBR reflections: a dark room with
 * softboxes, prefiltered once. Without it the chrome pins read black.
 * Returns the render target: its `texture` is the reflections, and its
 * owner disposes it when the scene goes away.
 */
export function createStudio(renderer: T.WebGLRenderer) {
  const room = new T.Scene();
  const box = new T.BoxGeometry(1, 1, 1);
  const panels: T.Material[] = [];
  const basic = (color: T.Color, side: T.Side = T.FrontSide) => {
    const material = new T.MeshBasicMaterial({ color, side });
    panels.push(material);
    return material;
  };
  const walls = new T.Mesh(
    box,
    basic(new T.Color(colors.navy.deep), T.BackSide),
  );
  walls.scale.set(24, 14, 24);
  room.add(walls);
  const panel = (
    color: string,
    intensity: number,
    at: [number, number, number],
    size: [number, number, number],
  ) => {
    const mesh = new T.Mesh(
      box,
      basic(new T.Color(color).multiplyScalar(intensity)),
    );
    mesh.position.set(...at);
    mesh.scale.set(...size);
    room.add(mesh);
  };
  panel(colors.surface, 2.4, [0, 6.8, 1], [9, 0.1, 5]);
  panel(colors.bulb.highlight, 2.6, [-11.5, 1.5, 2], [0.1, 7, 3.5]);
  panel(colors.bulb.haloCore, 1.8, [11.5, 0, -2], [0.1, 3, 9]);
  panel(colors.line.DEFAULT, 1.0, [0, 0, 11.5], [12, 3, 0.1]);
  panel(colors.bulb.baseLight, 1.4, [4, 3, -11.5], [6, 1.2, 0.1]);
  const generator = new T.PMREMGenerator(renderer);
  const target = generator.fromScene(room, 0.035);
  generator.dispose();
  box.dispose();
  panels.forEach((material) => material.dispose());
  // The render target, not only its texture: disposing it frees the
  // framebuffer too.
  return target;
}

function createMaterials(envMap: T.Texture | null) {
  const grain = grainTexture();
  const P = colors.plug;
  const glow = (color: string, share: number) =>
    new T.Color(color).multiplyScalar(share);
  return {
    // Standard rather than physical materials: they look the same here and
    // their shaders compile faster on the phone.
    amber: new T.MeshStandardMaterial({
      color: P.body,
      emissive: glow(P.body, 0.18),
      roughness: 0.66,
      metalness: 0,
      roughnessMap: grain,
      bumpMap: grain,
      bumpScale: 0.55,
      envMap,
      envMapIntensity: 0.3,
    }),
    amberWall: new T.MeshStandardMaterial({
      color: P.wall,
      emissive: glow(P.wall, 0.2),
      roughness: 0.55,
      side: T.DoubleSide,
      envMap,
    }),
    sleeve: new T.MeshStandardMaterial({
      color: P.sleeve,
      emissive: glow(P.sleeve, 0.16),
      roughness: 0.32,
      metalness: 0,
      envMap,
      envMapIntensity: 0.5,
      side: T.DoubleSide,
    }),
    collar: new T.MeshStandardMaterial({
      color: P.collar,
      roughness: 0.42,
      metalness: 0.55,
      envMap,
      envMapIntensity: 0.85,
    }),
    // The chevron's floor: dark at rest, lit amber once the plug is powered.
    inlay: new T.MeshStandardMaterial({
      color: P.inlay,
      emissive: colors.amber.DEFAULT,
      emissiveIntensity: 0,
      roughness: 0.55,
      metalness: 0.2,
      envMap,
    }),
    metal: new T.MeshStandardMaterial({
      color: P.metal,
      emissive: glow(P.metal, 0.012),
      roughness: 0.17,
      metalness: 1,
      envMap,
      envMapIntensity: 1.6,
      vertexColors: true,
    }),
  };
}

// Chrome that mirrors the warm floor below and a dark band at its middle.
function tintMetal<G extends T.BufferGeometry>(geometry: G) {
  const normal = geometry.getAttribute("normal");
  const tint: number[] = [];
  const middle = new T.Color(0.6, 0.56, 0.56);
  const above = new T.Color(1, 0.99, 0.98);
  const below = new T.Color(1.02, 0.78, 0.52);
  for (let i = 0; i < normal.count; i++) {
    const y = normal.getY(i);
    const color = middle
      .clone()
      .lerp(
        y > 0 ? above : below,
        T.MathUtils.smoothstep(Math.abs(y), 0.12, 0.75),
      );
    tint.push(color.r, color.g, color.b);
  }
  geometry.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
  return geometry;
}

// --- The painted light (the web's plug-light.ts) ---

const S = colors.scene;
const BLACK = new T.Color(S.black);

function paintedLight() {
  const positions: number[] = [];
  const tint: number[] = [];
  type Lit = [point: T.Vector3, color: T.Color];
  const quad = (a: Lit, b: Lit, c: Lit, d: Lit) => {
    for (const [point, color] of [a, b, c, a, c, d]) {
      positions.push(point.x, point.y, point.z);
      tint.push(color.r, color.g, color.b);
    }
  };
  const rings = MAIN;
  const fade = (marks: [x: number, k: number][], x: number) => {
    const i = marks.findIndex(([at]) => x >= at);
    if (i === 0) return marks[0][1];
    if (i < 0) return marks[marks.length - 1][1];
    const [x0, k0] = marks[i - 1];
    const [x1, k1] = marks[i];
    return k0 + ((x - x0) / (x1 - x0)) * (k1 - k0);
  };
  const along = (
    edge: number,
    neighbor: number,
    stops: [share: number, color: T.Color][],
    marks: [x: number, k: number][],
  ) => {
    const middle = Math.floor(RING_STEPS / 2);
    const point = (at: number, share: number) =>
      rings[at][edge * RING_STEPS + middle]
        .clone()
        .lerp(rings[at][neighbor * RING_STEPS + middle], share);
    const turn = neighbor === (edge + 1) % 8 ? 1 : -1;
    const path = (at: number) => {
      const r = rings[at];
      const start = edge * RING_STEPS + middle;
      const rounding = Array.from(
        { length: middle + 1 },
        (_, k) => r[(start + turn * k + r.length) % r.length],
      );
      return [...rounding, point(at, 0.2), point(at, 0.42)];
    };
    const colorAt = (k: number) => stops[Math.min(stops.length - 1, k)][1];
    for (let s = 0; s + 1 < rings.length; s++) {
      const near = path(s);
      const far = path(s + 1);
      const lit = (p: T.Vector3, k: number): Lit => [
        p,
        colorAt(k).clone().multiplyScalar(fade(marks, p.x)),
      ];
      for (let k = 0; k + 1 < near.length; k++) {
        quad(
          lit(near[k], k),
          lit(far[k], k),
          lit(far[k + 1], k + 1),
          lit(near[k + 1], k + 1),
        );
      }
    }
  };
  const bands = (list: T.Color[]) =>
    list.map((color, i): [number, T.Color] => [i, color]);
  const bottom = bands([
    new T.Color(S.heatNear),
    new T.Color(S.heatMid),
    new T.Color(S.heatFar),
    new T.Color(S.heatEdge),
    BLACK,
  ]);
  const top = bands([
    new T.Color(S.topNear),
    new T.Color(S.topMid),
    BLACK,
    BLACK,
    BLACK,
  ]);
  const lowMarks: [number, number][] = [
    [-0.3, 0.35],
    [-0.9, 0.45],
    [-1.4, 1],
    [-1.94, 0.7],
  ];
  const topMarks: [number, number][] = [
    [-0.3, 0.5],
    [-1.1, 0.4],
    [-1.5, 1],
    [-1.94, 0.5],
  ];
  along(5, 6, bottom, lowMarks);
  along(4, 3, bottom, lowMarks);
  along(0, 7, top, topMarks);
  along(1, 2, top, topMarks);

  // The lit lip of the chevron, brighter on the edges that look up.
  const center = new T.Vector2(CHEVRON_X, 0);
  for (const side of [1, -1]) {
    const z = side * SIDE.z;
    const lip = CHEVRON.map(([x, y], i) => {
      const before = CHEVRON[(i + 5) % 6];
      const after = CHEVRON[(i + 1) % 6];
      const edgeNormal = (a: number[], b: number[]) =>
        new T.Vector2(b[1] - a[1], a[0] - b[0]).normalize();
      const n1 = edgeNormal(before, [x, y]);
      const n2 = edgeNormal([x, y], after);
      const miter = n1.clone().add(n2).normalize();
      const length = 1 / Math.max(0.35, miter.dot(n1));
      const outwards = miter.dot(new T.Vector2(x, y).sub(center)) < 0 ? -1 : 1;
      return {
        inner: new T.Vector3(x, y, z),
        outer: new T.Vector3(
          x + miter.x * outwards * length * 0.017,
          y + miter.y * outwards * length * 0.017,
          z,
        ),
      };
    });
    lip.forEach((a, i) => {
      const b = lip[(i + 1) % lip.length];
      const mid = a.inner.clone().add(b.inner).multiplyScalar(0.5);
      const lower = mid.y < 0 || mid.x > CHEVRON_X + 0.06;
      const color = lower ? new T.Color(S.lipLower) : new T.Color(S.lipUpper);
      quad(
        [a.inner, color],
        [b.inner, color],
        [b.outer, BLACK],
        [a.outer, BLACK],
      );
    });
  }

  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
  return new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -4,
    }),
  );
}

// --- The plug ---

function reverseWinding(geometry: T.BufferGeometry) {
  if (geometry.index) {
    const index = geometry.index;
    for (let i = 0; i < index.count; i += 3) {
      const b = index.getX(i + 1);
      index.setX(i + 1, index.getX(i + 2));
      index.setX(i + 2, b);
    }
  } else {
    for (const attribute of Object.values(geometry.attributes)) {
      const array = attribute.array as Float32Array;
      const size = attribute.itemSize;
      for (let i = 0; i < attribute.count; i += 3) {
        const b = array.slice((i + 1) * size, (i + 2) * size);
        array.copyWithin((i + 1) * size, (i + 2) * size, (i + 3) * size);
        array.set(b, (i + 2) * size);
      }
    }
  }
  geometry.computeVertexNormals();
}

function scaleUv(geometry: T.BufferGeometry) {
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * 0.22, uv.getY(i) * 0.22);
  }
}

/**
 * The plug in model space. `envMap` is the studio from `createStudio`, or
 * null when the phone could not prefilter it. `power` lights the chevrons and
 * warms the body, from 0 to 1.
 */
export function createPlugModel(envMap: T.Texture | null) {
  const M = createMaterials(envMap);
  const plug = new T.Group();
  const add = (geometry: T.BufferGeometry, material: T.Material) => {
    const mesh = new T.Mesh(geometry, material);
    mesh.castShadow = true;
    plug.add(mesh);
    return mesh;
  };

  // The graphite hex nose, which goes into the socket.
  add(
    alongX(
      new T.ExtrudeGeometry(shape(hexPoints(0.56)), {
        depth: 0.3,
        bevelThickness: 0.015,
        bevelSize: 0.015,
        bevelSegments: 1,
      }),
    ).translate(-0.315, 0, 0),
    M.collar,
  );

  // The faceted body, open where the flanks go.
  add(facets(STATIONS.body, { frontCap: true, openFlanks: true }), M.amber);

  // The two flat flanks, with the brand chevron sunk into them.
  for (const flip of [1, -1]) {
    const face = shape(SIDE.outline);
    face.holes.push(new T.Path(CHEVRON.map(([x, y]) => new T.Vector2(x, y))));
    const front = new T.ShapeGeometry(face);
    const floor = new T.ShapeGeometry(shape(CHEVRON));
    front.translate(0, 0, SIDE.z);
    floor.translate(0, 0, SIDE.z - SIDE.recess);
    const walls: number[] = [];
    CHEVRON.forEach(([ax, ay], i) => {
      const [bx, by] = CHEVRON[(i + 1) % CHEVRON.length];
      const top = SIDE.z;
      const low = SIDE.z - SIDE.recess;
      walls.push(ax, ay, top, bx, by, top, bx, by, low);
      walls.push(ax, ay, top, bx, by, low, ax, ay, low);
    });
    const wall = new T.BufferGeometry();
    wall.setAttribute("position", new T.Float32BufferAttribute(walls, 3));
    wall.setAttribute(
      "uv",
      new T.Float32BufferAttribute(
        new Array((walls.length / 3) * 2).fill(0),
        2,
      ),
    );
    wall.computeVertexNormals();
    const flat = front.toNonIndexed();
    front.dispose();
    scaleUv(flat);
    if (flip < 0) {
      [flat, wall, floor].forEach((g) => g.scale(1, 1, -1));
      [flat, floor, wall].forEach(reverseWinding);
    }
    add(flat, M.amber);
    add(wall, M.amberWall);
    add(floor, M.inlay);
  }

  // The graphite collar behind the body, faceted like it.
  add(facets(STATIONS.collar, { frontCap: true, backCap: true }), M.collar);

  // The smooth amber sleeve that holds the cable, with rounded lips.
  add(
    new T.LatheGeometry(
      (
        [
          [0.2, -2.76],
          [0.262, -2.76],
          [0.29, -2.748],
          [0.302, -2.722],
          [0.31, -2.62],
          [0.322, -2.3],
          [0.338, -2.28],
          [0.34, -2.16],
          [0.2, -2.15],
        ] as const
      ).map(([r, x]) => new T.Vector2(r, x)),
      40,
    ).rotateZ(-Math.PI / 2),
    M.sleeve,
  );

  // NBR 14136 round pins, with rounded tips and a seat ring.
  for (const y of [PIN_Y, -PIN_Y]) {
    add(
      tintMetal(
        new T.CylinderGeometry(PIN_R, PIN_R, 0.7, 24).rotateZ(-Math.PI / 2),
      ).translate(0.35, y, 0),
      M.metal,
    );
    add(
      tintMetal(
        new T.SphereGeometry(
          PIN_R,
          24,
          8,
          0,
          Math.PI * 2,
          0,
          Math.PI / 2,
        ).rotateZ(-Math.PI / 2),
      ).translate(0.7, y, 0),
      M.metal,
    );
    add(
      tintMetal(
        new T.CylinderGeometry(0.1, 0.1, 0.03, 24).rotateZ(-Math.PI / 2),
      ).translate(0.012, y, 0),
      M.metal,
    );
  }

  plug.add(paintedLight());
  const power = (level: number) => {
    M.inlay.emissiveIntensity = level * 1.8;
    M.amber.emissiveIntensity = 1 + level * 0.9;
    M.sleeve.emissiveIntensity = 1 + level * 0.6;
  };
  return { group: plug, power };
}
