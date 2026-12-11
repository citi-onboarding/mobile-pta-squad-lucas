import * as T from "three";

// Geometry helpers shared by the plug and the socket, as on the web portal
// (its scene/geometry.ts).

export type Point = [number, number];

const trace = <P extends T.Path>(target: P, points: Point[]) => {
  points.forEach(([x, y], i) =>
    i ? target.lineTo(x, y) : target.moveTo(x, y),
  );
  target.closePath();
  return target;
};

export const shape = (points: Point[]) => trace(new T.Shape(), points);
export const path = (points: Point[]) => trace(new T.Path(), points);

export const hexPoints = (r: number) =>
  Array.from({ length: 6 }, (_, k): Point => {
    const a = Math.PI / 2 + (k * Math.PI) / 3;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });

export const octPoints = (hw: number, hh: number, c: number): Point[] => [
  [-hw + c, hh],
  [hw - c, hh],
  [hw, hh - c],
  [hw, -hh + c],
  [hw - c, -hh],
  [-hw + c, -hh],
  [-hw, -hh + c],
  [-hw, hh - c],
];

export const circle = (cx: number, cy: number, r: number, n = 24) =>
  Array.from({ length: n }, (_, k): Point => [
    cx + Math.cos((k / n) * Math.PI * 2) * r,
    cy + Math.sin((k / n) * Math.PI * 2) * r,
  ]);

// Extrusions grow along +Z; they are turned to +X, the connection axis. A
// profile point (sx, sy) becomes (z = -sx, y = sy). Plug and socket share
// this mapping, which keeps them aligned.
export const alongX = <G extends T.BufferGeometry>(g: G) =>
  g.rotateY(Math.PI / 2);

/** A band between two scaled copies of an outline, at two depths. */
export function loft(
  outline: Point[],
  s0: number,
  s1: number,
  x0: number,
  x1: number,
) {
  const positions: number[] = [];
  const n = outline.length;
  const at = (p: Point, s: number, x: number) => [x, p[1] * s, -p[0] * s];
  for (let i = 0; i < n; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % n];
    const a0 = at(a, s0, x0);
    const b0 = at(b, s0, x0);
    const a1 = at(a, s1, x1);
    const b1 = at(b, s1, x1);
    positions.push(...a0, ...b1, ...b0, ...a0, ...a1, ...b1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  // The normals point outwards.
  const p = g.getAttribute("position");
  const normal = g.getAttribute("normal");
  const outwards = normal.getY(0) * p.getY(0) + normal.getZ(0) * p.getZ(0) >= 0;
  if (!outwards) {
    for (let i = 0; i < normal.count; i++) {
      normal.setXYZ(i, -normal.getX(i), -normal.getY(i), -normal.getZ(i));
    }
    for (let i = 0; i < p.count; i += 3) {
      const ax = p.getX(i + 1);
      const ay = p.getY(i + 1);
      const az = p.getZ(i + 1);
      p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2));
      p.setXYZ(i + 2, ax, ay, az);
    }
  }
  return g;
}
