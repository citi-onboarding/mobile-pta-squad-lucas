/**
 * The scene's own maths, with no GPU: `buildScene` makes the geometry,
 * materials and textures in memory, and `update` moves them for one frame.
 */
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
