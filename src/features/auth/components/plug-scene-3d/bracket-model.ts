import * as T from "three";

import { colors } from "@/styles/tokens";

import { octPoints, path, shape } from "./geometry";
import { brushedTexture } from "./textures";

// What the bulb hangs from, so it belongs to the room: the plug's cable runs
// up the right side into an octagonal junction box on the back wall, in the
// socket's brushed navy steel with the same amber filament line, and a
// graphite arm leaves the box, comes forward and turns left; the bulb hangs
// from its end. Power reads as one path: plug, cable, box, arm, cord, bulb.
//
// World space. The box sits on the back wall; `end` is where the cord hangs
// from and `entry` where the cable goes into the box.

const S = colors.socket;

export function createBracket({
  envMap,
  wallZ,
  box: at,
  end,
}: {
  envMap: T.Texture | null;
  /** The back wall's plane. */
  wallZ: number;
  /** The box's center on the wall (its z is ignored). */
  box: T.Vector3;
  /** The arm's end, above the bulb. */
  end: T.Vector3;
}) {
  const group = new T.Group();
  const add = (
    geometry: T.BufferGeometry,
    material: T.Material | T.Material[],
  ) => {
    const mesh = new T.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  const HALF = 0.42;
  const DEPTH = 0.3;
  const front = wallZ + DEPTH + 0.04;

  // The box: an octagonal block of brushed steel with a bevelled front.
  const brushed = brushedTexture();
  const plate = new T.MeshStandardMaterial({
    color: S.plate,
    roughness: 0.42,
    metalness: 0.55,
    roughnessMap: brushed,
    envMap,
    envMapIntensity: 0.8,
  });
  const plateSide = new T.MeshStandardMaterial({
    color: S.side,
    roughness: 0.34,
    metalness: 0.68,
    envMap,
    envMapIntensity: 1.1,
  });
  add(
    new T.ExtrudeGeometry(shape(octPoints(HALF, HALF, 0.16)), {
      depth: DEPTH,
      bevelThickness: 0.04,
      bevelSize: 0.035,
      bevelSegments: 1,
    }).translate(at.x, at.y, wallZ),
    [plate, plateSide],
  );

  // The amber filament line on its face, like the socket's.
  const line = new T.MeshBasicMaterial({
    color: colors.amber.DEFAULT,
    toneMapped: false,
  });
  const ring = shape(octPoints(0.3, 0.3, 0.095));
  ring.holes.push(path(octPoints(0.278, 0.278, 0.088)));
  add(
    new T.ShapeGeometry(ring).translate(at.x, at.y, front + 0.002),
    line,
  ).castShadow = false;

  // Graphite: the arm, its collar on the box and the cup at its end.
  const graphite = new T.MeshStandardMaterial({
    color: colors.plug.collar,
    roughness: 0.4,
    metalness: 0.55,
    envMap,
    envMapIntensity: 0.85,
  });
  const root = new T.Vector3(at.x, at.y, front);
  const elbow = new T.Vector3(at.x, at.y, end.z);
  const turn = 0.18;
  const arm = new T.CurvePath<T.Vector3>();
  arm.add(
    new T.LineCurve3(root, elbow.clone().add(new T.Vector3(0, 0, -turn))),
  );
  arm.add(
    new T.QuadraticBezierCurve3(
      elbow.clone().add(new T.Vector3(0, 0, -turn)),
      elbow,
      elbow.clone().add(new T.Vector3(-turn, 0, 0)),
    ),
  );
  arm.add(new T.LineCurve3(elbow.clone().add(new T.Vector3(-turn, 0, 0)), end));
  add(new T.TubeGeometry(arm, 64, 0.062, 12), graphite);
  add(
    new T.CylinderGeometry(0.1, 0.11, 0.1, 8)
      .rotateX(Math.PI / 2)
      .translate(root.x, root.y, root.z + 0.04),
    graphite,
  );
  add(
    new T.CylinderGeometry(0.075, 0.09, 0.16, 8).translate(
      end.x,
      end.y - 0.02,
      end.z,
    ),
    graphite,
  );
  add(
    new T.SphereGeometry(0.056, 16, 8).translate(end.x, end.y, end.z),
    graphite,
  );

  // The amber grommet where the cable goes into the box, from below.
  const entry = new T.Vector3(
    at.x,
    at.y - HALF - 0.04,
    wallZ + DEPTH / 2 + 0.02,
  );
  add(
    new T.LatheGeometry(
      (
        [
          [0.17, 0.12],
          [0.2, 0.12],
          [0.215, 0.1],
          [0.22, 0.0],
          [0.2, -0.02],
          [0.17, -0.02],
        ] as const
      ).map(([r, y]) => new T.Vector2(r, y)),
      32,
    ).translate(entry.x, entry.y, entry.z),
    new T.MeshStandardMaterial({
      color: colors.plug.sleeve,
      emissive: new T.Color(colors.plug.sleeve).multiplyScalar(0.16),
      roughness: 0.32,
      envMap,
      envMapIntensity: 0.5,
    }),
  );

  const amber = new T.Color(colors.amber.DEFAULT);
  return {
    group,
    /** Where the cable ends, inside the grommet. */
    entry: entry.clone().add(new T.Vector3(0, 0.08, 0)),
    /** The path power takes from the cable's end to the arm's end. */
    route: [entry, root, ...arm.getSpacedPoints(16)],
    /** How lit the box's line is (0 to 1). */
    light(level: number) {
      line.color.copy(amber).multiplyScalar(level);
    },
  };
}
