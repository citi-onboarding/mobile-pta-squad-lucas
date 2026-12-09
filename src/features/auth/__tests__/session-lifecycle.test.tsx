import { jsonResponse, mockFetch } from "@test/mocks/http";
import { act, screen, userEvent, waitFor } from "@test/render";
import { openApp, signOutFromProfileCard } from "@test/signed-in-app";

import { sessionStore, type SessionUserRole } from "@/services/session";

const fetchMock = mockFetch();
const secureStore = jest.requireMock("expo-secure-store") as {
  __data: Map<string, string>;
};

const STORED_TOKEN = "S".repeat(43);
const NEW_TOKEN = "N".repeat(43);

function user(role: SessionUserRole = "MANAGER", name = "Fernanda Cavalcanti") {
  return {
    id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
    name,
    email: "fernanda@distrilux.com.br",
    role,
    erpSellerName: null,
  };
}

async function seedSession() {
  await sessionStore.save({
    credential: STORED_TOKEN,
    user: user("MANAGER", "Fernanda Antiga"),
  });
}

async function renderApp() {
  await openApp();
}

const NETWORK_MESSAGE =
  "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.";
const SERVER_MESSAGE =
  "O servidor não conseguiu responder corretamente. Tente novamente em instantes.";
const NOTICE = "Não foi possível verificar sua sessão.";
const REFUSED_MESSAGE = "Este app é exclusivo para a gerência.";

// The greeting is in the frame header now (auth REMOVED "Home greeting";
// app-frame "Frame header"); the real routes provide that frame.
function expectHome(firstName = "Fernanda") {
  expect(screen.queryByText(`Olá, ${firstName}`)).toBeOnTheScreen();
  // "Sair" lives on the profile card now; the avatar that opens it is the home.
  expect(
    screen.queryByRole("button", { name: /^Perfil de / }),
  ).toBeOnTheScreen();
}

function expectSignInForm() {
  expect(screen.queryByLabelText("E-mail")).toBeOnTheScreen();
  expect(screen.queryByLabelText("Senha")).toBeOnTheScreen();
}

function expectNoHome() {
  expect(screen.queryByText(/^Olá,/)).not.toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Sair" })).not.toBeOnTheScreen();
  expect(
    screen.queryByRole("button", { name: /^Perfil de / }),
  ).not.toBeOnTheScreen();
}

describe("Session restore", () => {
  it("shows only a labelled loading indicator while the session is checked", async () => {
    await seedSession();
    fetchMock.mockReturnValueOnce(new Promise(() => {}));

    await renderApp();

    const indicator = screen.queryByRole("progressbar");
    expect(indicator).toBeOnTheScreen();
    expect(indicator).toHaveAccessibleName("Verificando sua sessão…");
    expect(screen.queryByLabelText("E-mail")).not.toBeOnTheScreen();
    expectNoHome();
  });

  it("opens the home with the server identity, replacing the stored one", async () => {
    await seedSession();
    fetchMock.mockResolvedValueOnce(jsonResponse(user()));

    await renderApp();

    await waitFor(() => expectHome("Fernanda"));
    expect(screen.queryByLabelText("Senha")).not.toBeOnTheScreen();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api.test/api/v1/auth/me");
    expect(init.method).toBe("GET");
    expect(init.headers.Authorization).toBe(`Bearer ${STORED_TOKEN}`);
    const stored = JSON.parse([...secureStore.__data.values()][0]);
    expect(stored.user.name).toBe("Fernanda Cavalcanti");
    expect(stored.credential).toBe(STORED_TOKEN);
  });

  it("removes the session and shows the expired notice on 401", async () => {
    await seedSession();
    fetchMock.mockResolvedValueOnce(jsonResponse({}, { status: 401 }));

    await renderApp();

    await waitFor(() =>
      expect(
        screen.queryByText("Sua sessão expirou. Entre novamente."),
      ).toBeOnTheScreen(),
    );
    expectSignInForm();
    expect(secureStore.__data.size).toBe(0);
  });

  it("refuses a user whose role is no longer manager and ends the server session", async () => {
    await seedSession();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(user("SELLER")))
      .mockResolvedValueOnce(jsonResponse(null, { status: 204 }));

    await renderApp();

    await waitFor(() =>
      expect(screen.queryByText(REFUSED_MESSAGE)).toBeOnTheScreen(),
    );
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe("http://api.test/api/v1/auth/logout");
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe(`Bearer ${STORED_TOKEN}`);
    expect(secureStore.__data.size).toBe(0);
    expectSignInForm();
  });

  const unverified: [string, () => Promise<unknown> | unknown, string][] = [
    [
      "no connectivity",
      () => Promise.reject(new TypeError("Network request failed")),
      NETWORK_MESSAGE,
    ],
    [
      "a server error",
      () => Promise.resolve(jsonResponse({}, { status: 500 })),
      SERVER_MESSAGE,
    ],
    [
      "a response outside the contract",
      () => Promise.resolve(jsonResponse({ ok: true })),
      SERVER_MESSAGE,
    ],
  ];

  it.each(unverified)(
    "opens the home with the stored name and a notice on %s, keeping the session",
    async (_label, outcome, reason) => {
      await seedSession();
      fetchMock.mockImplementationOnce(outcome as () => Promise<unknown>);

      await renderApp();

      await waitFor(() => expectHome("Fernanda"));
      expect(screen.queryByText(NOTICE)).toBeOnTheScreen();
      expect(screen.queryByText(reason)).toBeOnTheScreen();
      expect(
        screen.queryByRole("button", { name: "Tentar novamente" }),
      ).toBeOnTheScreen();
      expect(secureStore.__data.size).toBe(1);
    },
  );

  it("clears the notice when the retry succeeds and the home stays", async () => {
    await seedSession();
    fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
    await renderApp();
    await waitFor(() => expect(screen.queryByText(NOTICE)).toBeOnTheScreen());

    fetchMock.mockResolvedValueOnce(jsonResponse(user()));
    await userEvent.press(
      screen.getByRole("button", { name: "Tentar novamente" }),
    );

    await waitFor(() =>
      expect(screen.queryByText(NOTICE)).not.toBeOnTheScreen(),
    );
    expectHome("Fernanda");
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe(
      `Bearer ${STORED_TOKEN}`,
    );
  });
});

describe("Retry feedback", () => {
  async function openUnverifiedHome() {
    await seedSession();
    fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
    await renderApp();
    await waitFor(() => expect(screen.queryByText(NOTICE)).toBeOnTheScreen());
  }

  function pressRetry() {
    return userEvent.press(
      screen.getByRole("button", { name: "Tentar novamente" }),
    );
  }

  it("shows 'Verificando…' disabled and brings the notice back when the retry fails", async () => {
    await openUnverifiedHome();
    fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));

    const startedAt = Date.now();
    await pressRetry();

    expect(
      screen.queryByRole("button", { name: "Verificando…" }),
    ).toBeDisabled();
    expect(screen.queryByText(NOTICE)).not.toBeOnTheScreen();
    expect(screen.queryByText(NETWORK_MESSAGE)).not.toBeOnTheScreen();
    expectHome("Fernanda");

    await waitFor(() => expect(screen.queryByText(NOTICE)).toBeOnTheScreen(), {
      timeout: 3000,
    });
    expect(Date.now() - startedAt).toBeGreaterThanOrEqual(600);
    expect(
      screen.getByRole("button", { name: "Tentar novamente" }),
    ).toBeEnabled();
    expect(secureStore.__data.size).toBe(1);
  });

  it("sends only one check while a retry is pending", async () => {
    await openUnverifiedHome();
    fetchMock.mockReturnValueOnce(new Promise(() => undefined));

    await pressRetry();
    const pending = screen.queryByRole("button", { name: "Verificando…" });
    expect(pending).toBeOnTheScreen();
    await userEvent.press(pending!);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("ignores a pending retry result after signing out", async () => {
    await openUnverifiedHome();
    let answer: (value: unknown) => void = () => undefined;
    fetchMock
      .mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
      .mockResolvedValueOnce(jsonResponse(null, { status: 204 }));

    await pressRetry();
    await signOutFromProfileCard();
    await waitFor(() =>
      expect(screen.queryByLabelText("E-mail")).toBeOnTheScreen(),
    );

    answer(jsonResponse(user()));
    // The real routes run under fake timers (expo-router/testing-library).
    await act(async () => {
      await jest.advanceTimersByTimeAsync(800);
    });

    expectSignInForm();
    expectNoHome();
    expect(secureStore.__data.size).toBe(0);
  });
});

describe("Home greeting", () => {
  it("greets the manager by first name after signing in", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        user: user(),
        accessToken: NEW_TOKEN,
        tokenType: "Bearer",
      }),
    );
    await renderApp();

    await userEvent.type(
      screen.getByLabelText("E-mail"),
      "fernanda@distrilux.com.br",
    );
    await userEvent.type(screen.getByLabelText("Senha"), "segredo");
    await userEvent.press(screen.getByRole("button", { name: "Entrar" }));

    await waitFor(() => expectHome("Fernanda"));
  });
});

describe("Sign-out", () => {
  async function openHome() {
    await seedSession();
    fetchMock.mockResolvedValueOnce(jsonResponse(user()));
    await renderApp();
    await waitFor(() => expectHome("Fernanda"));
  }

  it("ends the server session, clears the store and shows the form", async () => {
    await openHome();
    fetchMock.mockResolvedValueOnce(jsonResponse(null, { status: 204 }));

    await signOutFromProfileCard();

    await waitFor(expectSignInForm);
    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe("http://api.test/api/v1/auth/logout");
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe(`Bearer ${STORED_TOKEN}`);
    expect(secureStore.__data.size).toBe(0);
  });

  it("clears the store and shows the form even without connectivity", async () => {
    await openHome();
    fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));

    await signOutFromProfileCard();

    await waitFor(expectSignInForm);
    expect(secureStore.__data.size).toBe(0);
  });

  // Design D1: sign-in, home and sign-out live in one route with no
  // navigation stack, so "back" has nothing to return to. The test asserts the
  // observable outcome (no home content anywhere in the tree after signing
  // out). React Native's Jest environment ships no BackHandler mock to press
  // the system back, and faking one would couple the test to the
  // implementation.
  it("leaves no home content behind after signing out", async () => {
    await openHome();
    fetchMock.mockResolvedValueOnce(jsonResponse(null, { status: 204 }));

    await signOutFromProfileCard();

    await waitFor(expectSignInForm);
    expectNoHome();
  });
});
