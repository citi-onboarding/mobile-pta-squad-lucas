import { jsonResponse, mockFetch } from "@test/mocks/http";
import { act, screen, userEvent } from "@test/render";
import { login, openApp, serve, tabBars } from "@test/signed-in-app";
import { AccessibilityInfo } from "react-native";

import { haptics } from "@/services/haptics";

/**
 * The GPU is the boundary here: `GLView` hands the scene a context that offers
 * WebGL 2, and the `three` renderer is a stand-in that draws nothing. The
 * scene's own code (its frame loop, the timeline of the connection, the
 * timer that brings the home, the real geometry and its update) runs for
 * real, under fake timers and a 60 Hz `requestAnimationFrame`.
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
      // The context arrives once, as the device gives it.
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

/** The device setting is faked where the app reads it (AccessibilityInfo). */
let setReduced: (value: boolean) => void = () => undefined;
jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
jest.spyOn(AccessibilityInfo, "addEventListener").mockImplementation(((
  name: string,
  handler: (value: boolean) => void,
) => {
  if (name === "reduceMotionChanged") setReduced = handler;
  return { remove: () => undefined };
}) as never);

const fetchMock = mockFetch();
const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

// Where the connection stands: from the moment the sign-in is accepted the
// plug-in vibration comes at 320 ms, the flash is mounted at 800 ms, the
// success vibration comes at 880 ms and the home at 950 ms. The checks leave
// room for the 130 ms a press takes in this runner.
async function advance(ms: number) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

const homeShown = () => tabBars().length === 1;

let stalled = false;

beforeEach(() => {
  jest.useFakeTimers();
  stalled = false;
  const frame = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = ((callback: FrameRequestCallback) =>
    stalled ? 0 : frame(callback)) as typeof frame;
  mockRenderer.render.mockReset();
  jest.spyOn(haptics, "tap");
  jest.spyOn(haptics, "success");
});

afterEach(() => {
  jest.useRealTimers();
});

/** The sign-in form, with the scene's first frames drawn. */
async function openSignIn() {
  serve(fetchMock, { "/api/v1/auth/login": login });
  await openApp();
  await screen.findByLabelText("E-mail");
  await advance(200);
}

async function signIn() {
  await user.type(screen.getByLabelText("E-mail"), "fernanda@distrilux.com.br");
  await user.type(screen.getByLabelText("Senha"), "segredo-forte");
  await user.press(screen.getByRole("button", { name: "Entrar" }));
}

describe("Connection into the home", () => {
  it("draws the scene while the form is shown", async () => {
    await openSignIn();

    expect(mockRenderer.render).toHaveBeenCalled();
    expect(mockContext.endFrameEXP).toHaveBeenCalled();
  });

  it("plays the connection and shows the home under the flash", async () => {
    await openSignIn();

    await signIn();
    await advance(600);

    // The plug is in (320 ms); the home waits for the flash (950 ms).
    expect(haptics.tap).toHaveBeenCalledTimes(1);
    expect(haptics.success).not.toHaveBeenCalled();
    expect(homeShown()).toBe(false);
    expect(screen.queryByTestId("connection-flash")).toBeNull();

    await advance(400);

    expect(haptics.success).toHaveBeenCalledTimes(1);
    expect(homeShown()).toBe(true);
  });

  it("covers the screen with a flash that is removed once it has faded", async () => {
    await openSignIn();
    await signIn();

    // The bulb lit (800 ms): the flash grows over the form, the home waits.
    await advance(860);
    expect(screen.getByTestId("connection-flash")).toBeOnTheScreen();
    expect(homeShown()).toBe(false);

    await advance(140);
    expect(homeShown()).toBe(true);

    await advance(2000);
    expect(screen.queryByTestId("connection-flash")).toBeNull();
    expect(homeShown()).toBe(true);
  });

  it("keeps drawing and brings the home on time when a frame fails", async () => {
    const warn = jest
      .spyOn(console, "warn")
      .mockImplementation(() => undefined);
    await openSignIn();
    await signIn();
    let drawn = 0;
    mockRenderer.render.mockImplementation(() => {
      drawn += 1;
      if (drawn % 4 === 0) throw new Error("GPU hiccup");
    });

    await advance(600);
    expect(homeShown()).toBe(false);
    const before = drawn;
    await advance(400);

    expect(drawn).toBeGreaterThan(before + 10);
    expect(homeShown()).toBe(true);
    // One report, not one per failed frame.
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it("brings the home within 1.4 seconds when the scene stops drawing", async () => {
    await openSignIn();
    stalled = true;
    await signIn();

    await advance(1000);
    expect(homeShown()).toBe(false);

    await advance(600);
    expect(homeShown()).toBe(true);
  });

  it("shows the home at once, with no flash, with reduced motion", async () => {
    await openSignIn();
    await act(async () => setReduced(true));

    await signIn();
    await advance(50);

    expect(homeShown()).toBe(true);
    expect(screen.queryByTestId("connection-flash")).toBeNull();
    expect(haptics.tap).not.toHaveBeenCalled();
    expect(haptics.success).not.toHaveBeenCalled();
  });

  it("plays no connection when the sign-in is refused", async () => {
    await openSignIn();
    fetchMock.mockResolvedValueOnce(jsonResponse({}, { status: 401 }));

    await signIn();
    await advance(2000);

    expect(screen.getByText("E-mail ou senha incorretos")).toBeOnTheScreen();
    expect(homeShown()).toBe(false);
    expect(screen.queryByTestId("connection-flash")).toBeNull();
    expect(haptics.tap).not.toHaveBeenCalled();
    expect(haptics.success).not.toHaveBeenCalled();
  });
});
