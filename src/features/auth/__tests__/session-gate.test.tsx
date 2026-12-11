import { jsonResponse, mockFetch } from "@test/mocks/http";
import { act, screen, userEvent, waitFor } from "@test/render";
import {
  list,
  me,
  openApp,
  openProfileCard,
  seedSession,
  serve,
} from "@test/signed-in-app";
import { unlockChoice } from "@test/biometric-unlock";
import * as LocalAuthentication from "expo-local-authentication";
import { AppState, type AppStateStatus } from "react-native";

const fetchMock = mockFetch();
const reader = jest.mocked(LocalAuthentication);

const LOCK_TEXT = "Toque no sensor para entrar.";
const RISK_ITEM = "Elétrica Boa Viagem";

/** A device with a fingerprint enrolled; the reader answers with `result`. */
function withReader(result: Promise<{ success: boolean; error?: string }>) {
  reader.hasHardwareAsync.mockResolvedValue(true);
  reader.isEnrolledAsync.mockResolvedValue(true);
  reader.authenticateAsync.mockReturnValue(
    result as unknown as ReturnType<typeof reader.authenticateAsync>,
  );
}

const waiting = () => new Promise<never>(() => undefined);

function answerSignedInRoutes() {
  serve(fetchMock, {
    "/api/v1/auth/me": me,
    "/api/v1/churn-risk": list,
    "/api/v1/auth/logout": () => jsonResponse(null, { status: 204 }),
  });
}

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

/** Nothing of the session is on screen: no frame, no tab, no list. */
function expectNothingOfTheSession() {
  expect(screen.queryByText(RISK_ITEM)).not.toBeOnTheScreen();
  expect(
    screen.queryByRole("button", { name: /^Perfil de / }),
  ).not.toBeOnTheScreen();
  expect(screen.queryAllByRole("tab")).toHaveLength(0);
}

beforeEach(() => {
  reader.hasHardwareAsync.mockResolvedValue(false);
  reader.isEnrolledAsync.mockResolvedValue(false);
  reader.authenticateAsync.mockResolvedValue({
    success: false,
  } as unknown as Awaited<ReturnType<typeof reader.authenticateAsync>>);
});

afterEach(() => {
  jest.useRealTimers();
});

describe("The lock covers every tab", () => {
  it("locks from Risco after 30 seconds in the background and hides the list and the frame", async () => {
    await seedSession();
    await unlockChoice.set(true);
    withReader(Promise.resolve({ success: true }));
    answerSignedInRoutes();
    const onChange = captureAppState();
    jest.useFakeTimers({ advanceTimers: true });
    const start = new Date(2026, 11, 10, 9, 0).getTime();
    jest.setSystemTime(start);

    await openApp();
    await screen.findByRole("header", { name: "Início" });
    await userEvent.press(screen.getByRole("tab", { name: "Risco" }));
    expect(await screen.findByText(RISK_ITEM)).toBeOnTheScreen();

    withReader(waiting());
    await act(async () => onChange("background"));
    jest.setSystemTime(start + 60 * 1000);
    await act(async () => onChange("active"));

    expect(await screen.findByText(LOCK_TEXT)).toBeOnTheScreen();
    await waitFor(expectNothingOfTheSession);
    expect(reader.authenticateAsync).toHaveBeenCalled();
  });

  it("shows the home again after the fingerprint, on the same session", async () => {
    await seedSession();
    await unlockChoice.set(true);
    withReader(Promise.resolve({ success: true }));
    answerSignedInRoutes();
    const onChange = captureAppState();
    jest.useFakeTimers({ advanceTimers: true });
    const start = new Date(2026, 11, 10, 9, 0).getTime();
    jest.setSystemTime(start);

    await openApp();
    await screen.findByRole("header", { name: "Início" });
    await userEvent.press(screen.getByRole("tab", { name: "Risco" }));
    await screen.findByText(RISK_ITEM);

    withReader(Promise.resolve({ success: false, error: "user_cancel" }));
    await act(async () => onChange("background"));
    jest.setSystemTime(start + 60 * 1000);
    await act(async () => onChange("active"));
    await screen.findByText(LOCK_TEXT);

    withReader(Promise.resolve({ success: true }));
    await userEvent.press(
      screen.getByRole("button", { name: "Desbloquear com digital" }),
    );

    expect(
      await screen.findByRole("header", { name: "Início" }),
    ).toBeOnTheScreen();
    expect(screen.queryByText(LOCK_TEXT)).not.toBeOnTheScreen();
  });
});

describe("A cold deep link meets the lock", () => {
  it("shows the lock screen, not Risco, when the unlock is on", async () => {
    await seedSession();
    await unlockChoice.set(true);
    withReader(waiting());
    answerSignedInRoutes();

    await openApp("/churn-risk");

    expect(await screen.findByText(LOCK_TEXT)).toBeOnTheScreen();
    expect(reader.authenticateAsync).toHaveBeenCalledTimes(1);
    expectNothingOfTheSession();
  });

  it("opens the home after the fingerprint", async () => {
    await seedSession();
    await unlockChoice.set(true);
    withReader(Promise.resolve({ success: true }));
    answerSignedInRoutes();

    await openApp("/churn-risk");

    expect(
      await screen.findByRole("header", { name: "Início" }),
    ).toBeOnTheScreen();
    expect(screen.queryByText(LOCK_TEXT)).not.toBeOnTheScreen();
  });
});

describe("A pending check never reopens a locked session", () => {
  it("keeps the lock when 'Tentar novamente' answers after a lock from the background", async () => {
    await seedSession();
    withReader(waiting());
    let releaseMe: (() => void) | null = null;
    let meCalls = 0;
    serve(fetchMock, {
      "/api/v1/auth/me": async () => {
        meCalls += 1;
        if (meCalls === 1) throw new TypeError("Network request failed");
        if (meCalls === 2) {
          await new Promise<void>((resolve) => {
            releaseMe = resolve;
          });
          return me();
        }
        // The check behind the lock never answers.
        return new Promise<never>(() => undefined);
      },
      "/api/v1/churn-risk": list,
    });
    const onChange = captureAppState();
    jest.useFakeTimers({ advanceTimers: true });
    const start = new Date(2026, 11, 10, 9, 0).getTime();
    jest.setSystemTime(start);

    await openApp();
    const retry = await screen.findByRole("button", {
      name: "Tentar novamente",
    });
    // Turned on from the card while the notice was up.
    await unlockChoice.set(true);
    await userEvent.press(retry);
    await act(async () => onChange("background"));
    jest.setSystemTime(start + 35 * 1000);
    await act(async () => onChange("active"));
    expect(await screen.findByText(LOCK_TEXT)).toBeOnTheScreen();

    await act(async () => releaseMe?.());
    // The retry holds its answer for at least 600 ms before applying it.
    await act(async () => {
      await jest.advanceTimersByTimeAsync(800);
    });

    expect(screen.queryByText(LOCK_TEXT)).toBeOnTheScreen();
    expect(
      screen.queryByRole("button", { name: /^Perfil de / }),
    ).not.toBeOnTheScreen();
  });
});

describe("'Sair' always ends the session", () => {
  it("carries no fingerprint hint even when the unlock is on", async () => {
    await seedSession();
    await unlockChoice.set(true);
    withReader(Promise.resolve({ success: true }));
    answerSignedInRoutes();

    await openApp();
    await screen.findByRole("header", { name: "Início" });
    await openProfileCard();

    const out = await screen.findByRole("button", { name: "Sair" });
    await screen.findByRole("switch", { name: "Desbloqueio por digital" });
    await act(async () => undefined);
    expect(out.props.accessibilityHint).toBeUndefined();
  });

  it("has no hint while the unlock is off", async () => {
    await seedSession();
    withReader(Promise.resolve({ success: true }));
    answerSignedInRoutes();

    await openApp();
    await screen.findByRole("header", { name: "Início" });
    await openProfileCard();

    const out = await screen.findByRole("button", { name: "Sair" });
    await screen.findByRole("switch", { name: "Desbloqueio por digital" });
    expect(out.props.accessibilityHint).toBeUndefined();
  });
});
