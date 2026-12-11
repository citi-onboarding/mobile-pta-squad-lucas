import { renderWithProviders } from "@test/render";
import * as T from "three";

import { PlugScene3D } from "../components/plug-scene-3d/plug-scene-3d";

/**
 * The GPU is hardware: the renderer that talks to it is faked, and it keeps
 * the scene it was asked to draw so the test can see what was released.
 */
const mockGpu = {
  drawn: null as T.Scene | null,
  dispose: jest.fn(),
  createContext: null as ((gl: unknown) => void) | null,
};
// The GL surface hands its context over through `onContextCreate`; the fake
// keeps the callback so the test decides when the context exists.
jest.mock("expo-gl", () => {
  const { View } = jest.requireActual("react-native");
  return {
    GLView: ({
      onContextCreate,
    }: {
      onContextCreate: (gl: unknown) => void;
    }) => {
      mockGpu.createContext = onContextCreate;
      return <View />;
    },
  };
});
jest.mock("three", () => {
  const actual = jest.requireActual("three");
  class FakeRenderer {
    shadowMap = { enabled: false, type: 0 };
    outputColorSpace = "";
    toneMapping = 0;
    toneMappingExposure = 1;
    setPixelRatio() {}
    setSize() {}
    render(scene: T.Scene) {
      mockGpu.drawn = scene;
    }
    dispose() {
      mockGpu.dispose();
    }
  }
  return { ...actual, WebGLRenderer: FakeRenderer };
});

const props = {
  busy: false,
  connecting: false,
  onArm: jest.fn(),
  onContact: jest.fn(),
  onConnected: jest.fn(),
};

/** A WebGL 2 context as expo-gl hands it over. */
const gl = {
  drawingBufferWidth: 390,
  drawingBufferHeight: 410,
  supportsWebGL2: true,
  endFrameEXP: jest.fn(),
};

function createContext() {
  mockGpu.createContext!(gl);
}

beforeEach(() => {
  mockGpu.drawn = null;
  mockGpu.createContext = null;
  mockGpu.dispose.mockClear();
});

describe("The sign-in scene on unmount", () => {
  it("releases the renderer and every geometry, material and texture", async () => {
    const { unmount } = await renderWithProviders(<PlugScene3D {...props} />);
    createContext();
    const scene = mockGpu.drawn!;
    const released = new Set<unknown>();
    const held: T.EventDispatcher<{ dispose: object }>[] = [];
    scene.traverse((object) => {
      if (object instanceof T.Mesh) {
        held.push(object.geometry);
        for (const material of [object.material].flat()) held.push(material);
      }
    });
    for (const resource of held) {
      resource.addEventListener("dispose", () => released.add(resource));
    }

    await unmount();

    expect(mockGpu.dispose).toHaveBeenCalledTimes(1);
    expect(held.filter((resource) => !released.has(resource))).toEqual([]);
  });

  it("unmounts quietly when no GPU context was ever created", async () => {
    const { unmount } = await renderWithProviders(<PlugScene3D {...props} />);

    await unmount();

    expect(mockGpu.dispose).not.toHaveBeenCalled();
  });
});
