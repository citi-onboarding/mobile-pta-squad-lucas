import * as T from "three";

import { colors } from "@/styles/tokens";

// The pendant bulb, in the language of the web's plug and socket: a braided
// cord ending in an amber strain-relief sleeve, a faceted graphite holder with
// a thin amber filament line, a brass Edison screw with a real helical thread,
// clear glass that reflects the same studio, and a squirrel-cage filament on
// its glass stem and support wires.
//
// Model space: the origin is where the cord hangs from; the bulb hangs
// below it along -Y. `bulbCenter` is the middle of the filament, in the
// bulb's own space.

const B = colors.bulb;
const P = colors.plug;

/** The glass, as [radius, height] from the neck down to the tip. */
const GLASS: [number, number][] = [
  [0.17, 0.56],
  [0.21, 0.38],
  [0.4, 0.1],
  [0.64, -0.25],
  [0.73, -0.6],
  [0.68, -0.92],
  [0.5, -1.17],
  [0.25, -1.31],
  [0.0, -1.35],
];
/** The bulb's top, where the cord meets the sleeve, in bulb units. */
export const BULB_TOP = 1.67;

/** The glass's bright edge, so the room shows through the bulb. */
function fresnel(color: T.Color, base: number, intensity: number) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      color: { value: color.clone() },
      base: { value: base },
      intensity: { value: intensity },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        vView = -view.xyz;
        vNormal = normalMatrix * normal;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform vec3 color;
      uniform float base;
      uniform float intensity;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float f = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 2.4);
        gl_FragColor = vec4(color, clamp(base + f * intensity, 0.0, 1.0));
      }`,
  });
}

const lathe = (points: [number, number][], segments: number) =>
  new T.LatheGeometry(
    points.map(([r, y]) => new T.Vector2(r, y)),
    segments,
  );

const wire = (points: T.Vector3[], radius: number, closed = false) =>
  new T.TubeGeometry(
    new T.CatmullRomCurve3(points, closed, "centripetal", 0.2),
    closed ? 200 : 24,
    radius,
    6,
    closed,
  );

export function createLampModel({
  envMap,
  braid,
  cord: cordLength,
  scale,
}: {
  envMap: T.Texture | null;
  /** The cable's braid, re-tiled for the thin cord. */
  braid: T.Texture;
  cord: number;
  scale: number;
}) {
  const lamp = new T.Group();

  // The braided cord.
  const cordBraid = braid.clone();
  cordBraid.repeat.set(cordLength * 10, 2);
  cordBraid.needsUpdate = true;
  const cord = new T.Mesh(
    new T.CylinderGeometry(0.035, 0.035, cordLength, 10, 1, true),
    new T.MeshStandardMaterial({
      color: colors.scene.white,
      map: cordBraid,
      bumpMap: cordBraid,
      bumpScale: 0.5,
      roughness: 0.56,
      metalness: 0.12,
      envMap,
      envMapIntensity: 0.75,
    }),
  );
  cord.position.y = -cordLength / 2;
  cord.castShadow = true;
  lamp.add(cord);

  const bulb = new T.Group();
  bulb.scale.setScalar(scale);
  bulb.position.y = -cordLength - BULB_TOP * scale;
  lamp.add(bulb);
  const add = (
    geometry: T.BufferGeometry,
    material: T.Material,
    { shadow = true, order = 0 } = {},
  ) => {
    const mesh = new T.Mesh(geometry, material);
    mesh.castShadow = shadow;
    mesh.renderOrder = order;
    bulb.add(mesh);
    return mesh;
  };

  // The amber sleeve where the cord goes in, like the plug's.
  add(
    lathe(
      [
        [0.03, 1.86],
        [0.075, 1.86],
        [0.092, 1.84],
        [0.1, 1.78],
        [0.112, 1.56],
        [0.13, 1.54],
        [0.13, 1.5],
        [0.03, 1.5],
      ],
      32,
    ),
    new T.MeshStandardMaterial({
      color: P.sleeve,
      emissive: new T.Color(P.sleeve).multiplyScalar(0.16),
      roughness: 0.32,
      envMap,
      envMapIntensity: 0.5,
    }),
  );

  // The faceted graphite holder, eight flat sides like the plug's collar.
  const graphite = new T.MeshStandardMaterial({
    color: P.collar,
    roughness: 0.42,
    metalness: 0.55,
    envMap,
    envMapIntensity: 0.85,
    flatShading: true,
  });
  add(
    lathe(
      [
        [0.11, 1.53],
        [0.2, 1.52],
        [0.255, 1.46],
        [0.27, 1.38],
        [0.27, 1.06],
        [0.25, 1.01],
        [0.2, 0.99],
      ],
      8,
    ).rotateY(Math.PI / 8),
    graphite,
  );
  // Its amber filament line, which breathes with the wall's lines.
  const line = new T.MeshBasicMaterial({
    color: colors.amber.DEFAULT,
    toneMapped: false,
  });
  add(
    lathe(
      [
        [0.272, 1.22],
        [0.279, 1.225],
        [0.279, 1.255],
        [0.272, 1.26],
      ],
      8,
    ).rotateY(Math.PI / 8),
    line,
    { shadow: false },
  );

  // The brass screw, with a helical thread, and the black glass insulator.
  const brass = new T.MeshStandardMaterial({
    color: B.warmthEdge,
    roughness: 0.28,
    metalness: 1,
    envMap,
    envMapIntensity: 1.3,
  });
  add(new T.CylinderGeometry(0.175, 0.17, 0.42, 32), brass).position.y = 0.79;
  const helix: T.Vector3[] = [];
  const turns = 4.5;
  for (let i = 0; i <= 120; i++) {
    const u = i / 120;
    const a = u * turns * Math.PI * 2;
    helix.push(
      new T.Vector3(Math.cos(a) * 0.178, 0.62 + u * 0.33, Math.sin(a) * 0.178),
    );
  }
  add(new T.TubeGeometry(new T.CatmullRomCurve3(helix), 240, 0.024, 8), brass);
  add(
    lathe(
      [
        [0.15, 0.6],
        [0.19, 0.59],
        [0.2, 0.56],
        [0.18, 0.53],
      ],
      32,
    ),
    new T.MeshStandardMaterial({
      color: colors.navy.deep,
      roughness: 0.15,
      metalness: 0.1,
      envMap,
      envMapIntensity: 1.2,
    }),
  );

  // The filament: a squirrel cage between two rings, hung from a glass stem
  // by thin support wires.
  const support = new T.MeshStandardMaterial({
    color: B.baseLight,
    roughness: 0.3,
    metalness: 0.9,
    envMap,
  });
  add(
    lathe(
      [
        [0.0, 0.5],
        [0.07, 0.5],
        [0.06, 0.3],
        [0.035, 0.12],
        [0.02, 0.06],
        [0.0, 0.05],
      ],
      16,
    ),
    new T.MeshStandardMaterial({
      color: B.glassStroke,
      transparent: true,
      opacity: 0.35,
      roughness: 0.1,
      envMap,
      depthWrite: false,
    }),
    { shadow: false, order: 1 },
  );
  add(
    new T.CylinderGeometry(0.006, 0.006, 0.86, 6).translate(0, -0.34, 0),
    support,
    { shadow: false },
  );
  const cage: T.Vector3[] = [];
  const loops = 7;
  for (let i = 0; i < loops * 2; i++) {
    const a = (i / (loops * 2)) * Math.PI * 2;
    cage.push(
      new T.Vector3(
        Math.cos(a) * 0.19,
        i % 2 === 0 ? -0.08 : -0.72,
        Math.sin(a) * 0.19,
      ),
    );
    // A support wire to every turn of the filament, from the rod.
    const y = i % 2 === 0 ? -0.08 : -0.72;
    add(
      wire(
        [
          new T.Vector3(0, y + (i % 2 === 0 ? 0.06 : -0.03), 0),
          new T.Vector3(Math.cos(a) * 0.19, y, Math.sin(a) * 0.19),
        ],
        0.004,
      ),
      support,
      { shadow: false },
    );
  }
  // The two lead wires from the stem to the cage.
  for (const side of [1, -1]) {
    add(
      wire(
        [
          new T.Vector3(side * 0.03, 0.32, 0),
          new T.Vector3(side * 0.1, 0.1, 0),
          new T.Vector3(side * 0.19, -0.08, 0),
        ],
        0.006,
      ),
      support,
      { shadow: false },
    );
  }
  const filament = new T.MeshBasicMaterial({
    color: B.filament,
    toneMapped: false,
  });
  add(wire(cage, 0.014, true), filament, { shadow: false, order: 2 });

  // The glass, in layers so it reads as a solid bulb and not an outline:
  // the far wall seen through it (back faces: a faint tint that glows warm
  // once lit), the near surface's reflections of the studio and of the key
  // light, added on top so only the bright reflections show and stronger at
  // grazing angles, as on real glass, and a soft fresnel edge. The profile is
  // smoothed through the GLASS points, so the outline stays round; a small
  // pip closes the tip.
  const glassGeometry = new T.LatheGeometry(
    new T.SplineCurve(GLASS.map(([r, y]) => new T.Vector2(r, y))).getPoints(48),
    48,
  );
  const tipGeometry = lathe(
    [
      [0.0, -1.33],
      [0.06, -1.335],
      [0.055, -1.38],
      [0.0, -1.405],
    ],
    16,
  );
  const back = new T.MeshStandardMaterial({
    color: B.glassBottom,
    transparent: true,
    opacity: 0.18,
    roughness: 0.1,
    metalness: 0,
    envMap,
    envMapIntensity: 0.6,
    emissive: B.warmthEdge,
    emissiveIntensity: 0,
    side: T.BackSide,
    depthWrite: false,
  });
  const shine = new T.MeshStandardMaterial({
    color: colors.scene.black,
    roughness: 0.06,
    metalness: 0,
    envMap,
    envMapIntensity: 2.4,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const edge = fresnel(new T.Color(B.glassStroke), 0, 0.45);
  for (const geometry of [glassGeometry, tipGeometry]) {
    add(geometry, back, { shadow: false, order: 1 });
    add(geometry, shine, { shadow: false, order: 3 });
    add(geometry, edge, { shadow: false, order: 4 });
  }

  const amber = new T.Color(colors.amber.DEFAULT);
  const cold = new T.Color(B.filament);
  const ember = new T.Color(colors.amber.DEFAULT).multiplyScalar(0.55);
  const lit = new T.Color(B.filamentLit);
  const edgeCold = new T.Color(B.glassStroke);
  const edgeLit = new T.Color(B.warmthEdge);

  return {
    lamp,
    bulb,
    bulbCenter: new T.Vector3(0, -0.4, 0),
    /**
     * `glow` is the amber lines' level at rest (0 to 1); `light` how lit the
     * bulb is (0 to 1).
     */
    update(glow: number, light: number) {
      line.color.copy(amber).multiplyScalar(glow * (1 + light * 0.4));
      filament.color
        .copy(cold)
        .lerp(ember, glow * 0.18)
        .lerp(lit, light);
      back.emissiveIntensity = light * 0.9;
      back.opacity = 0.18 + light * 0.22;
      (edge.uniforms.color.value as T.Color)
        .copy(edgeCold)
        .lerp(edgeLit, light);
      edge.uniforms.base.value = light * 0.12;
    },
  };
}
