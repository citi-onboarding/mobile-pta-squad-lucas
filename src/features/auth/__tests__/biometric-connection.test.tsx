import { jsonResponse, mockFetch } from "@test/mocks/http";
import { act, screen } from "@test/render";
import { openApp, seedSession, tabBars } from "@test/signed-in-app";
import { unlockChoice } from "@test/biometric-unlock";
import * as LocalAuthentication from "expo-local-authentication";
import { AccessibilityInfo } from "react-native";

import { haptics } from "@/services/haptics";

/**
 * The same GPU boundary as the sign-in's connection tests: `GLView` hands the
 * scene a context that offers WebGL 2 and the `three` renderer draws nothing,
 * so the scene's own frame loop and timeline run for real under fake timers.
 */
const mockContext = {
  drawingBufferWidth: 780,
  drawingBufferHeight: 820,
  supportsWebGL2: true,
  endFrameEXP: jest.fn(),
};
const mockRenderer = {
  setPixelRatio: jest.fn(),
  setSize: jest.fn(),
  render: jest.fn(),
  dispose: jest.fn(),
  shadowMap: {},
};

jest.mock("expo-gl", () => {
  const React = jest.requireActual("react");
  const { View } = jest.requireActual("react-native");
  return {
    GLView: ({
      onContextCreate,
      ...props
    }: {
      onContextCreate: (gl: unknown) => void;
    }) => {
      const create = React.useRef(onContextCreate);
      React.useEffect(() => {
        create.current(mockContext);
      }, []);
      return React.createElement(View, props);
    },
  };
});

jest.mock("three", () => ({
  ...jest.requireActual("three"),
  WebGLRenderer: function FakeRenderer() {
    return mockRenderer;
  },
}));

jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
jest
  .spyOn(AccessibilityInfo, "addEventListener")
  .mockImplementation((() => ({ remove: () => undefined })) as never);

const fetchMock = mockFetch();
const reader = jest.mocked(LocalAuthentication);

const manager = {
  id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  name: "Fernanda Cavalcanti",
  email: "fernanda@distrilux.com.br",
  role: "MANAGER" as const,
  erpSellerName: null,
};

async function advance(ms: number) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

const homeShown = () => tabBars().length === 1;

beforeEach(() => {
  jest.useFakeTimers();
  mockRenderer.render.mockReset();
  jest.spyOn(haptics, "tap");
  jest.spyOn(haptics, "success");
  reader.hasHardwareAsync.mockResolvedValue(true);
  reader.isEnrolledAsync.mockResolvedValue(true);
});

afterEach(() => {
  jest.useRealTimers();
});

describe("Connection from the lock screen", () => {
  it("draws the scene behind the lock screen", async () => {
    await seedSession();
    await unlockChoice.set(true);
    reader.authenticateAsync.mockReturnValue(
      new Promise(() => undefined) as ReturnType<
        typeof reader.authenticateAsync
      >,
    );
    fetchMock.mockResolvedValueOnce(jsonResponse(manager));

    await openApp();
    await screen.findByText("Toque no sensor para entrar.");
    await advance(200);

    expect(mockRenderer.render).toHaveBeenCalled();
    expect(mockContext.endFrameEXP).toHaveBeenCalled();
    expect(screen.queryByLabelText("E-mail")).toBeNull();
  });

  it("plays the connection, keeps the lock card and shows the home under the flash", async () => {
    await seedSession();
    await unlockChoice.set(true);
    reader.authenticateAsync.mockResolvedValue({
      success: true,
    } as Awaited<ReturnType<typeof reader.authenticateAsync>>);
    fetchMock
      .mockResolvedValueOnce(jsonResponse(manager))
      .mockImplementation(async () => jsonResponse({ items: [], sellers: [] }));

    await openApp();
    await screen.findByText("Olá, Fernanda");
    await advance(200);

    // The plug goes in at 320 ms; the home waits for the flash (950 ms).
    await advance(400);
    expect(haptics.tap).toHaveBeenCalledTimes(1);
    expect(homeShown()).toBe(false);
    expect(screen.queryByText("Olá, Fernanda")).toBeOnTheScreen();
    expect(screen.queryByLabelText("E-mail")).toBeNull();

    await advance(500);
    expect(haptics.success).toHaveBeenCalledTimes(1);
    expect(homeShown()).toBe(true);
    expect(screen.queryByText("Toque no sensor para entrar.")).toBeNull();
  });
});
