/**
 * The scene's own maths, with no GPU: `buildScene` makes the geometry,
 * materials and textures in memory, and `update` moves them for one frame.
 */
import * as T from "three";

type Scene = typeof import("../components/plug-scene-3d/build-scene");

// Loaded inside each test, so a missing module fails that test alone.
async function load(): Promise<Scene> {
  return jest.requireActual("../components/plug-scene-3d/build-scene");
}

const rest = {
  busy: true,
  tilt: { x: 0, y: 0 },
  refused: null,
  still: false,
};

describe("The connection's pulse", () => {
  it("stays on its path from its first moment to its last", async () => {
    const { buildScene, SCENE_MS } = await load();
    const scene = buildScene(1, 1);
    const moments = [
      SCENE_MS.pulseFrom,
      SCENE_MS.pulseFrom + 0.5,
      (SCENE_MS.pulseFrom + SCENE_MS.pulseTo) / 2,
      SCENE_MS.pulseTo - 1,
      SCENE_MS.pulseTo - 0.0001,
      SCENE_MS.pulseTo,
      SCENE_MS.pulseTo + 0.0001,
      SCENE_MS.pulseTo + 1,
      SCENE_MS.pulseTo + 39,
      SCENE_MS.pulseTo + 40,
    ];

    for (const connection of moments) {
      expect(() =>
        scene.update({ ...rest, now: connection, connection }),
      ).not.toThrow();
    }
  });

  it("survives every millisecond of the connection", async () => {
    const { buildScene, SCENE_MS } = await load();
    const scene = buildScene(1, 1);

    for (let connection = 0; connection <= SCENE_MS.end; connection += 1) {
      expect(() =>
        scene.update({ ...rest, now: connection, connection }),
      ).not.toThrow();
    }
  });

  it("tells where the bulb is on the screen once the scene is placed", async () => {
    const { buildScene, SCENE_MS } = await load();
    const scene = buildScene(390, 410);
    scene.update({
      ...rest,
      now: SCENE_MS.arm,
      connection: SCENE_MS.arm,
    });

    const point = scene.bulbOnScreen(390, 410);

    // The flash grows from here: inside the scene, on the right, up high.
    expect(point.x).toBeGreaterThan(195);
    expect(point.x).toBeLessThan(390);
    expect(point.y).toBeGreaterThan(0);
    expect(point.y).toBeLessThan(205);
  });
});

describe("Releasing the scene", () => {
  /** Every geometry, material and texture the scene holds. */
  function resources(scene: T.Scene) {
    const found = new Set<{
      addEventListener: (type: "dispose", listener: () => void) => void;
    }>();
    scene.traverse((object) => {
      if (object instanceof T.Mesh) {
        found.add(object.geometry);
        for (const material of [object.material].flat()) {
          found.add(material);
          for (const value of Object.values(material)) {
            if (value instanceof T.Texture) found.add(value);
          }
        }
      }
      if (object instanceof T.Sprite) {
        found.add(object.material);
        if (object.material.map) found.add(object.material.map);
      }
    });
    return [...found];
  }

  it("disposes every geometry, material and texture it built", async () => {
    const { buildScene } = await load();
    const built = buildScene(1, 1);
    built.update({ ...rest, now: 0, connection: null });
    const held = resources(built.scene);
    const released = new Set<unknown>();
    for (const resource of held) {
      resource.addEventListener("dispose", () => released.add(resource));
    }

    built.dispose();

    expect(held.length).toBeGreaterThan(0);
    expect(held.filter((resource) => !released.has(resource))).toEqual([]);
  });

  it("can be released twice without failing", async () => {
    const { buildScene } = await load();
    const built = buildScene(1, 1);

    built.dispose();

    expect(() => built.dispose()).not.toThrow();
  });
});
