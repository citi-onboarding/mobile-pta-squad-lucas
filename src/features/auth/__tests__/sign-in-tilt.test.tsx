import { mockFetch } from "@test/mocks/http";
import { act, screen, userEvent } from "@test/render";
import { openApp } from "@test/signed-in-app";
import { DeviceMotion } from "expo-sensors";
import { AccessibilityInfo } from "react-native";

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

const motion = jest.mocked(DeviceMotion);
const removeListener = jest.fn();

beforeEach(() => {
  motion.isAvailableAsync.mockResolvedValue(true);
  motion.addListener.mockReturnValue({ remove: removeListener } as never);
});

async function openSignIn() {
  await openApp();
  await screen.findByLabelText("E-mail");
}

describe("Scene follows the device tilt", () => {
  it("reads the motion sensor while the form is idle", async () => {
    await openSignIn();

    expect(motion.addListener).toHaveBeenCalledTimes(1);
  });

  it("stops reading it while a sign-in is pending", async () => {
    await openSignIn();
    await userEvent.type(
      screen.getByLabelText("E-mail"),
      "fernanda@distrilux.com.br",
    );
    await userEvent.type(screen.getByLabelText("Senha"), "segredo-forte");
    // The sign-in never answers: the form stays pending.
    fetchMock.mockReturnValue(new Promise(() => {}));
    const removedBefore = removeListener.mock.calls.length;

    await userEvent.press(screen.getByRole("button", { name: "Entrar" }));

    expect(removeListener).toHaveBeenCalledTimes(removedBefore + 1);
  });

  it("does not read it with reduced motion", async () => {
    // The setting handler exists once the first test has loaded the app.
    await act(async () => setReduced(true));

    await openSignIn();

    expect(motion.addListener).not.toHaveBeenCalled();
    await act(async () => setReduced(false));
  });

  it("does not read it on a phone with no motion sensor", async () => {
    motion.isAvailableAsync.mockResolvedValue(false);

    await openSignIn();

    expect(motion.addListener).not.toHaveBeenCalled();
  });
});
