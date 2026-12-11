import { unlockChoice } from "@test/biometric-unlock";
import { mockFetch } from "@test/mocks/http";
import { act, screen, userEvent } from "@test/render";
import {
  LIST,
  list,
  me,
  openApp,
  seedSession,
  serve,
} from "@test/signed-in-app";
import * as LocalAuthentication from "expo-local-authentication";
import { router } from "expo-router";
import { AppState, type AppStateStatus } from "react-native";

const fetchMock = mockFetch();
const reader = jest.mocked(LocalAuthentication);
const CUSTOMER = LIST.items[0].customerName;

/** Everything that listens to the app state hears what the test sends. */
function captureAppState() {
  const listeners: ((state: AppStateStatus) => void)[] = [];
  jest.spyOn(AppState, "addEventListener").mockImplementation((_, listener) => {
    listeners.push(listener as (state: AppStateStatus) => void);
    return {
      remove: () => {
        listeners.splice(listeners.indexOf(listener as never), 1);
      },
    };
  });
  return (state: AppStateStatus) =>
    listeners.forEach((listener) => listener(state));
}

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe("Tab content behind the lock", () => {
  it("hides the tab's content as soon as the app locks, before it reaches Início", async () => {
    await seedSession();
    await unlockChoice.set(true);
    reader.hasHardwareAsync.mockResolvedValue(true);
    reader.isEnrolledAsync.mockResolvedValue(true);
    reader.authenticateAsync.mockResolvedValue({
      success: true,
    } as unknown as Awaited<ReturnType<typeof reader.authenticateAsync>>);
    serve(fetchMock, { "/api/v1/auth/me": me, "/api/v1/churn-risk": list });
    const onChange = captureAppState();
    jest.useFakeTimers({ advanceTimers: true });
    const start = new Date(2026, 11, 10, 9, 0).getTime();
    jest.setSystemTime(start);

    await openApp();
    await screen.findByRole("header", { name: "Início" });
    await userEvent.press(screen.getByRole("tab", { name: "Risco" }));
    expect(await screen.findByText(CUSTOMER)).toBeOnTheScreen();

    // On the phone the way to Início is a cross-fade that still shows the
    // tab; hold it here, so only the lock decides what is shown.
    jest.spyOn(router, "navigate").mockImplementation(() => undefined);
    reader.authenticateAsync.mockReturnValue(
      new Promise(() => undefined) as ReturnType<
        typeof reader.authenticateAsync
      >,
    );
    await act(async () => onChange("background"));
    jest.setSystemTime(start + 60 * 1000);
    await act(async () => onChange("active"));

    // Neither drawn nor reachable by a screen reader.
    expect(screen.queryByText(CUSTOMER)).not.toBeOnTheScreen();
  });
});
