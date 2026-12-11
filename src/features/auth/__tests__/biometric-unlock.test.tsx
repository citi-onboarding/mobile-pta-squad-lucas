import AsyncStorage from "@react-native-async-storage/async-storage";
import { jsonResponse, mockFetch } from "@test/mocks/http";
import { act, fireEvent, screen, userEvent, waitFor } from "@test/render";
import { list, openApp, signOutFromProfileCard } from "@test/signed-in-app";
import { unlockChoice } from "@test/biometric-unlock";
import * as LocalAuthentication from "expo-local-authentication";
import { AppState, type AppStateStatus } from "react-native";

import appConfig from "../../../../app.json";

import { sessionStore } from "@/services/session";

const fetchMock = mockFetch();
const secureStore = jest.requireMock("expo-secure-store") as {
  __data: Map<string, string>;
};
const reader = jest.mocked(LocalAuthentication);

const STORED_TOKEN = "S".repeat(43);
/** A cached copy of a query, kept for offline use while signed in. */
const CACHED_COPY = "offline-data:dashboard:week";

const manager = {
  id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  name: "Fernanda Cavalcanti",
  email: "fernanda@distrilux.com.br",
  role: "MANAGER" as const,
  erpSellerName: null,
};

async function seedSession({ unlockOn = true } = {}) {
  await sessionStore.save({
    credential: STORED_TOKEN,
    user: { ...manager, name: "Fernanda Antiga" },
  });
  // Turned on from the profile card on an earlier visit.
  if (unlockOn) await unlockChoice.set(true);
}

/** A device with a fingerprint enrolled; the reader answers with `result`. */
function withReader(result: Promise<{ success: boolean; error?: string }>) {
  reader.hasHardwareAsync.mockResolvedValue(true);
  reader.isEnrolledAsync.mockResolvedValue(true);
  reader.authenticateAsync.mockReturnValue(
    result as unknown as ReturnType<typeof reader.authenticateAsync>,
  );
}

/**
 * Answers the signed-in session's requests by URL. Not `serve`: it would mark
 * this fetch mock as served for the later tests, whose queued answers would
 * then go to the side requests of Início and Avisos.
 */
function answerSignedInRoutes() {
  fetchMock.mockImplementation(async (url: string) => {
    const path = new URL(url).pathname;
    if (path === "/api/v1/auth/me") return jsonResponse(manager);
    if (path === "/api/v1/churn-risk") return list();
    if (path === "/api/v1/auth/logout")
      return jsonResponse(null, { status: 204 });
    throw new Error(`Unexpected request to ${url}`);
  });
}

const waiting = () => new Promise<never>(() => undefined);

/** The reader's answer, given by the test when it decides. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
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

function expectHome() {
  expect(screen.queryByText("Olá, Fernanda")).toBeOnTheScreen();
  expect(
    screen.queryByRole("button", { name: /^Perfil de / }),
  ).toBeOnTheScreen();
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

describe("Fingerprint unlock", () => {
  it("shows the lock screen with the stored name, without the fields", async () => {
    await seedSession();
    withReader(waiting());
    fetchMock.mockResolvedValueOnce(jsonResponse(manager));

    await openApp();

    expect(await screen.findByText("Olá, Fernanda")).toBeOnTheScreen();
    expect(
      screen.queryByText("Toque no sensor para entrar."),
    ).toBeOnTheScreen();
    expect(
      screen.queryByRole("button", { name: "Desbloquear com digital" }),
    ).toBeOnTheScreen();
    expect(
      screen.queryByRole("button", { name: "Entrar com outra conta" }),
    ).toBeOnTheScreen();
    expect(screen.queryByLabelText("E-mail")).not.toBeOnTheScreen();
    // The reader opens by itself.
    expect(reader.authenticateAsync).toHaveBeenCalledTimes(1);
  });

  it("opens the home when the fingerprint is accepted", async () => {
    await seedSession();
    withReader(Promise.resolve({ success: true }));
    fetchMock.mockResolvedValueOnce(jsonResponse(manager));

    await openApp();

    await waitFor(expectHome);
    expect(screen.queryByText("Toque no sensor para entrar.")).toBeNull();
    // The home shows the server's identity, as after any restore.
    const stored = JSON.parse([...secureStore.__data.values()][0]);
    expect(stored.user.name).toBe("Fernanda Cavalcanti");
  });

  it("stays locked when the owner cancels, and tries again on the button", async () => {
    await seedSession();
    withReader(Promise.resolve({ success: false, error: "user_cancel" }));
    fetchMock.mockResolvedValueOnce(jsonResponse(manager));

    await openApp();

    await waitFor(() =>
      expect(reader.authenticateAsync).toHaveBeenCalledTimes(1),
    );
    expect(
      screen.queryByText("Toque no sensor para entrar."),
    ).toBeOnTheScreen();
    expect(screen.queryByText("Olá, Fernanda")).toBeOnTheScreen();
    expect(
      screen.queryByRole("button", { name: /^Perfil de / }),
    ).not.toBeOnTheScreen();

    reader.authenticateAsync.mockResolvedValue({
      success: true,
    } as unknown as Awaited<ReturnType<typeof reader.authenticateAsync>>);
    await userEvent.press(
      screen.getByRole("button", { name: "Desbloquear com digital" }),
    );

    await waitFor(expectHome);
  });

  it("ends the session and shows the form on 'Entrar com outra conta'", async () => {
    await seedSession();
    withReader(waiting());
    fetchMock
      .mockResolvedValueOnce(jsonResponse(manager))
      .mockResolvedValueOnce(jsonResponse(null, { status: 204 }));

    await openApp();
    await screen.findByText("Toque no sensor para entrar.");
    await userEvent.press(
      screen.getByRole("button", { name: "Entrar com outra conta" }),
    );

    expect(await screen.findByLabelText("E-mail")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Senha")).toBeOnTheScreen();
    expect(
      screen.queryByText("Sua sessão expirou. Entre novamente."),
    ).toBeNull();
    expect(secureStore.__data.size).toBe(0);
    const logout = fetchMock.mock.calls.find(([url]) =>
      String(url).endsWith("/api/v1/auth/logout"),
    );
    expect(logout).toBeDefined();
  });

  it("ends the session on 'Sair' even while the unlock is on", async () => {
    await seedSession();
    await AsyncStorage.setItem(CACHED_COPY, JSON.stringify({ data: {} }));
    withReader(Promise.resolve({ success: true }));
    answerSignedInRoutes();
    await openApp();
    await waitFor(expectHome);
    reader.authenticateAsync.mockClear();

    await signOutFromProfileCard();

    expect(await screen.findByLabelText("E-mail")).toBeOnTheScreen();
    expect(screen.queryByText("Toque no sensor para entrar.")).toBeNull();
    expect(reader.authenticateAsync).not.toHaveBeenCalled();
    // The session ends on the server and on the device, cached data included.
    const logout = fetchMock.mock.calls.find(([url]) =>
      String(url).endsWith("/api/v1/auth/logout"),
    );
    expect(logout).toBeDefined();
    expect(await sessionStore.load()).toBeNull();
    expect(await AsyncStorage.getItem(CACHED_COPY)).toBeNull();
    // The choice belongs to the device: it stays on.
    expect(await unlockChoice.isOn()).toBe(true);
  });

  it("ends the session on 'Sair' while the unlock is off", async () => {
    await seedSession({ unlockOn: false });
    withReader(Promise.resolve({ success: true }));
    answerSignedInRoutes();
    await openApp();
    await waitFor(expectHome);

    await signOutFromProfileCard();

    expect(await screen.findByLabelText("E-mail")).toBeOnTheScreen();
    expect(screen.queryByText("Toque no sensor para entrar.")).toBeNull();
    expect(secureStore.__data.size).toBe(0);
  });

  it("goes straight to the sign-in with the expired notice on a 401 behind the lock", async () => {
    await seedSession();
    withReader(waiting());
    fetchMock.mockResolvedValueOnce(jsonResponse({}, { status: 401 }));

    await openApp();

    expect(
      await screen.findByText("Sua sessão expirou. Entre novamente."),
    ).toBeOnTheScreen();
    expect(screen.queryByLabelText("E-mail")).toBeOnTheScreen();
    expect(secureStore.__data.size).toBe(0);
  });

  it("does not lock a device without an enrolled fingerprint", async () => {
    await seedSession();
    fetchMock.mockResolvedValueOnce(jsonResponse(manager));

    await openApp();

    await waitFor(expectHome);
    expect(reader.authenticateAsync).not.toHaveBeenCalled();
  });

  it("does not lock while the unlock is off, even with a reader", async () => {
    await seedSession({ unlockOn: false });
    withReader(Promise.resolve({ success: true }));
    fetchMock.mockResolvedValueOnce(jsonResponse(manager));

    await openApp();

    await waitFor(expectHome);
    expect(reader.authenticateAsync).not.toHaveBeenCalled();
  });

  it("locks again after 30 seconds in the background, not before", async () => {
    await seedSession();
    withReader(Promise.resolve({ success: true }));
    const onChange = captureAppState();
    fetchMock.mockResolvedValueOnce(jsonResponse(manager));
    jest.useFakeTimers({ advanceTimers: true });
    const start = new Date(2026, 11, 10, 9, 0).getTime();
    jest.setSystemTime(start);

    await openApp();
    await waitFor(expectHome);

    // A short trip to the background keeps the session open.
    await act(async () => onChange("background"));
    jest.setSystemTime(start + 20 * 1000);
    await act(async () => onChange("active"));
    expectHome();

    // Thirty seconds or more asks for the fingerprint again.
    withReader(waiting());
    jest.setSystemTime(start + 60 * 1000);
    await act(async () => onChange("background"));
    jest.setSystemTime(start + 95 * 1000);
    await act(async () => onChange("active"));

    expect(
      await screen.findByText("Toque no sensor para entrar."),
    ).toBeOnTheScreen();
    expect(
      screen.queryByRole("button", { name: /^Perfil de / }),
    ).not.toBeOnTheScreen();
  });
});

describe("Fingerprint lock screen, more cases", () => {
  it("asks the reader to accept the phone's own PIN as an alternative", async () => {
    await seedSession();
    withReader(waiting());
    fetchMock.mockResolvedValueOnce(jsonResponse(manager));

    await openApp();
    await screen.findByText("Toque no sensor para entrar.");

    expect(reader.authenticateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ disableDeviceFallback: false }),
    );
  });

  it("stays locked when the reader fails without a cancel", async () => {
    await seedSession();
    withReader(Promise.resolve({ success: false, error: "lockout" }));
    fetchMock.mockResolvedValueOnce(jsonResponse(manager));

    await openApp();

    await waitFor(() =>
      expect(reader.authenticateAsync).toHaveBeenCalledTimes(1),
    );
    expect(
      screen.queryByText("Toque no sensor para entrar."),
    ).toBeOnTheScreen();
    expect(screen.queryByLabelText("E-mail")).not.toBeOnTheScreen();
    expect(
      screen.queryByRole("button", { name: /^Perfil de / }),
    ).not.toBeOnTheScreen();
  });

  it("opens nothing for a fingerprint accepted after the server refused the session", async () => {
    await seedSession();
    const answer = deferred<{ success: boolean }>();
    withReader(answer.promise);
    fetchMock.mockResolvedValueOnce(jsonResponse({}, { status: 401 }));

    await openApp();
    expect(
      await screen.findByText("Sua sessão expirou. Entre novamente."),
    ).toBeOnTheScreen();

    await act(async () => answer.resolve({ success: true }));

    expect(screen.queryByLabelText("E-mail")).toBeOnTheScreen();
    expect(
      screen.queryByRole("button", { name: /^Perfil de / }),
    ).not.toBeOnTheScreen();
    expect(secureStore.__data.size).toBe(0);
  });

  it("shows the expired notice when the fingerprint is accepted before the refusal arrives", async () => {
    await seedSession();
    withReader(Promise.resolve({ success: true }));
    fetchMock.mockResolvedValueOnce(jsonResponse({}, { status: 401 }));

    await openApp();

    expect(
      await screen.findByText("Sua sessão expirou. Entre novamente."),
    ).toBeOnTheScreen();
    expect(
      screen.queryByRole("button", { name: /^Perfil de / }),
    ).not.toBeOnTheScreen();
    expect(secureStore.__data.size).toBe(0);
  });

  it("goes to the sign-in with the manager-only notice when the role changed behind the lock", async () => {
    await seedSession();
    withReader(waiting());
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ ...manager, role: "SELLER" }))
      .mockResolvedValueOnce(jsonResponse(null, { status: 204 }));

    await openApp();

    expect(
      await screen.findByText("Este app é exclusivo para a gerência."),
    ).toBeOnTheScreen();
    expect(screen.queryByLabelText("E-mail")).toBeOnTheScreen();
    expect(secureStore.__data.size).toBe(0);
  });

  it("opens the home with the unverified notice when the server cannot be reached", async () => {
    await seedSession();
    withReader(Promise.resolve({ success: true }));
    fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));

    await openApp();

    expect(
      await screen.findByText("Não foi possível verificar sua sessão."),
    ).toBeOnTheScreen();
    expect(screen.queryByText("Olá, Fernanda")).toBeOnTheScreen();
    expect(
      screen.queryByRole("button", { name: "Tentar novamente" }),
    ).toBeOnTheScreen();
    expect(await sessionStore.load()).not.toBeNull();
  });
});

describe("Lock after the background, more cases", () => {
  async function openHome() {
    await seedSession();
    withReader(Promise.resolve({ success: true }));
    fetchMock.mockResolvedValueOnce(jsonResponse(manager));
    jest.useFakeTimers({ advanceTimers: true });
    const start = new Date(2026, 11, 10, 9, 0).getTime();
    jest.setSystemTime(start);
    await openApp();
    await waitFor(expectHome);
    return start;
  }

  it("opens the home again for the same session after a long trip", async () => {
    const onChange = captureAppState();
    const start = await openHome();

    withReader(Promise.resolve({ success: true }));
    fetchMock.mockResolvedValueOnce(jsonResponse(manager));
    const requests = fetchMock.mock.calls.length;
    await act(async () => onChange("background"));
    jest.setSystemTime(start + 35 * 1000);
    await act(async () => onChange("active"));

    // The reader opened by itself and accepted: the home is back.
    await waitFor(() =>
      expect(reader.authenticateAsync).toHaveBeenCalledTimes(2),
    );
    await waitFor(expectHome);
    expect(screen.queryByText("Toque no sensor para entrar.")).toBeNull();
    // The session was checked with the server again behind the lock.
    const checks = fetchMock.mock.calls
      .slice(requests)
      .filter(([url]) => String(url).endsWith("/api/v1/auth/me"));
    expect(checks).toHaveLength(1);
  });

  it("goes to the sign-in when the server refuses the session after a long trip", async () => {
    const onChange = captureAppState();
    const start = await openHome();

    withReader(waiting());
    fetchMock.mockResolvedValueOnce(jsonResponse({}, { status: 401 }));
    await act(async () => onChange("background"));
    jest.setSystemTime(start + 35 * 1000);
    await act(async () => onChange("active"));

    expect(
      await screen.findByText("Sua sessão expirou. Entre novamente."),
    ).toBeOnTheScreen();
    expect(secureStore.__data.size).toBe(0);
  });

  it("does not lock after a long trip while the unlock is off", async () => {
    const onChange = captureAppState();
    const start = await openHome();
    await unlockChoice.set(false);
    reader.authenticateAsync.mockClear();

    await act(async () => onChange("background"));
    jest.setSystemTime(start + 35 * 1000);
    await act(async () => onChange("active"));

    expectHome();
    expect(screen.queryByText("Toque no sensor para entrar.")).toBeNull();
    expect(reader.authenticateAsync).not.toHaveBeenCalled();
  });
});

describe("Privacy cover outside the foreground", () => {
  const cover = () => screen.queryByTestId("privacy-cover");

  async function openHome({ unlockOn = true } = {}) {
    await seedSession({ unlockOn });
    withReader(Promise.resolve({ success: true }));
    fetchMock.mockResolvedValueOnce(jsonResponse(manager));
    jest.useFakeTimers({ advanceTimers: true });
    const start = new Date(2026, 11, 10, 9, 0).getTime();
    jest.setSystemTime(start);
    await openApp();
    await waitFor(expectHome);
    return start;
  }

  it("covers the content as soon as the app goes to the background", async () => {
    const onChange = captureAppState();
    await openHome();

    await act(async () => onChange("background"));

    expect(cover()).toBeOnTheScreen();
    expect(screen.queryByText("Olá, Fernanda")).not.toBeOnTheScreen();
    expect(
      screen.queryByRole("button", { name: /^Perfil de / }),
    ).not.toBeOnTheScreen();
  });

  it("covers the content while the app is inactive", async () => {
    const onChange = captureAppState();
    await openHome();

    await act(async () => onChange("inactive"));

    expect(cover()).toBeOnTheScreen();
    expect(screen.queryByText("Olá, Fernanda")).not.toBeOnTheScreen();
  });

  it("brings the content back after a short trip", async () => {
    const onChange = captureAppState();
    const start = await openHome();

    await act(async () => onChange("background"));
    jest.setSystemTime(start + 20 * 1000);
    await act(async () => onChange("active"));

    expect(cover()).not.toBeOnTheScreen();
    expectHome();
  });

  it("shows the lock screen after a long trip", async () => {
    const onChange = captureAppState();
    const start = await openHome();

    withReader(waiting());
    fetchMock.mockResolvedValueOnce(jsonResponse(manager));
    await act(async () => onChange("background"));
    jest.setSystemTime(start + 35 * 1000);
    await act(async () => onChange("active"));

    expect(
      await screen.findByText("Toque no sensor para entrar."),
    ).toBeOnTheScreen();
    expect(cover()).not.toBeOnTheScreen();
    expect(
      screen.queryByRole("button", { name: /^Perfil de / }),
    ).not.toBeOnTheScreen();
  });

  it("shows no cover while the unlock is off", async () => {
    const onChange = captureAppState();
    await openHome({ unlockOn: false });

    await act(async () => onChange("background"));

    expect(cover()).not.toBeOnTheScreen();
  });
});

describe("Another account from the lock screen", () => {
  const layout = (height: number) => ({
    nativeEvent: { layout: { x: 0, y: 0, width: 342, height } },
  });

  async function openLock() {
    await seedSession();
    withReader(waiting());
    fetchMock.mockResolvedValueOnce(jsonResponse(manager));
    await openApp();
    await screen.findByText("Toque no sensor para entrar.");
  }

  it("keeps the unlock on for the next session of the device", async () => {
    await openLock();
    fetchMock.mockResolvedValueOnce(jsonResponse(null, { status: 204 }));

    await userEvent.press(
      screen.getByRole("button", { name: "Entrar com outra conta" }),
    );

    expect(await screen.findByLabelText("E-mail")).toBeOnTheScreen();
    expect(await unlockChoice.isOn()).toBe(true);
  });

  it("still shows the form when the server cannot be reached", async () => {
    await openLock();
    fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));

    await userEvent.press(
      screen.getByRole("button", { name: "Entrar com outra conta" }),
    );

    expect(await screen.findByLabelText("E-mail")).toBeOnTheScreen();
    expect(secureStore.__data.size).toBe(0);
  });

  it("shows the whole form, with the card background following the card", async () => {
    await openLock();
    fetchMock.mockResolvedValueOnce(jsonResponse(null, { status: 204 }));

    await userEvent.press(
      screen.getByRole("button", { name: "Entrar com outra conta" }),
    );
    await screen.findByLabelText("E-mail");

    expect(screen.queryByLabelText("Senha")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Entrar" })).toBeOnTheScreen();
    const face = screen.getByTestId("sign-in-card-face");
    await fireEvent(face, "layout", layout(380));
    expect(screen.getByTestId("sign-in-card-art")).toHaveProp("height", 380);
    await fireEvent(face, "layout", layout(452));
    expect(screen.getByTestId("sign-in-card-art")).toHaveProp("height", 452);
  });
});

describe("Face ID usage text on iOS", () => {
  it("is declared in Portuguese in the app configuration", () => {
    const plugins = appConfig.expo.plugins as unknown[];
    const entry = plugins.find(
      (plugin) =>
        Array.isArray(plugin) && plugin[0] === "expo-local-authentication",
    ) as [string, { faceIDPermission?: string }] | undefined;

    expect(entry?.[1].faceIDPermission).toBe(
      "Permitir que a DistriLux use o Face ID para desbloquear o app.",
    );
  });
});
