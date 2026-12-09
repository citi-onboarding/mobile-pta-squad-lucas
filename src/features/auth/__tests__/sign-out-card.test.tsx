import { jsonResponse, mockFetch } from "@test/mocks/http";
import { act, fireEvent, screen, userEvent, waitFor } from "@test/render";
import {
  LIST,
  list,
  login,
  me,
  openApp,
  openProfileCard,
  seedSession,
  serve,
} from "@test/signed-in-app";

const fetchMock = mockFetch();
const secureStore = jest.requireMock("expo-secure-store") as {
  __data: Map<string, string>;
};

const CUSTOMER = LIST.items[0].customerName;
const LOADING = "Carregando clientes em risco…";

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

/** Answers by URL; the logout answer is held until the test releases it. */
function serveWithSlowLogout() {
  const logout = deferred<ReturnType<typeof jsonResponse>>();
  fetchMock.mockImplementation(async (url: string) => {
    const path = new URL(url).pathname;
    if (path === "/api/v1/auth/me") return me();
    if (path === "/api/v1/churn-risk") return list();
    if (path === "/api/v1/auth/logout") return logout.promise;
    throw new Error(`Unexpected request to ${url}`);
  });
  return {
    release: () => logout.resolve(jsonResponse(null, { status: 204 })),
  };
}

async function startSignOut() {
  await openProfileCard();
  await userEvent.press(screen.getByRole("button", { name: "Sair" }));
}

describe("Sign-out in progress (profile card)", () => {
  it("keeps the card open with 'Saindo…' disabled while the server has not answered", async () => {
    await seedSession();
    const server = serveWithSlowLogout();
    await openApp();
    await screen.findByRole("header", { name: "Início" });

    await startSignOut();

    const leaving = screen.getByRole("button", { name: "Saindo…" });
    expect(leaving).toBeOnTheScreen();
    expect(leaving).toBeDisabled();
    expect(screen.getByText("Gerente")).toBeOnTheScreen();
    server.release();
    await waitFor(() =>
      expect(screen.queryByLabelText("E-mail")).toBeOnTheScreen(),
    );
  });

  it("does not close the card on a tap outside or on the system back action", async () => {
    await seedSession();
    const server = serveWithSlowLogout();
    await openApp();
    await screen.findByRole("header", { name: "Início" });
    await startSignOut();

    await userEvent.press(screen.getByLabelText("Fechar perfil"));
    await act(async () => {
      fireEvent(screen.getByLabelText("Fechar perfil"), "requestClose");
    });

    expect(screen.getByText("Gerente")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Saindo…" })).toBeOnTheScreen();
    server.release();
    await waitFor(() =>
      expect(screen.queryByLabelText("E-mail")).toBeOnTheScreen(),
    );
  });

  it("keeps the list rows, not the loading state, on Risco while the server has not answered", async () => {
    await seedSession();
    const server = serveWithSlowLogout();
    await openApp();
    await act(async () => {
      fireEvent.press(await screen.findByRole("tab", { name: "Risco" }));
    });
    await screen.findByText(CUSTOMER);

    await startSignOut();

    expect(screen.getByText(CUSTOMER)).toBeOnTheScreen();
    expect(screen.queryByText(LOADING)).toBeNull();
    server.release();
    await waitFor(() =>
      expect(screen.queryByLabelText("E-mail")).toBeOnTheScreen(),
    );
  });

  // app-frame "Tabs of the signed-in app": without a signed-in manager the
  // frame is not shown, even when the sign-out started on another tab.
  it("leaves no header or tab bar over the sign-in form after signing out from Risco", async () => {
    await seedSession();
    const server = serveWithSlowLogout();
    await openApp();
    await act(async () => {
      fireEvent.press(await screen.findByRole("tab", { name: "Risco" }));
    });
    await screen.findByText(CUSTOMER);
    await startSignOut();

    server.release();
    await waitFor(() =>
      expect(screen.queryByLabelText("E-mail")).toBeOnTheScreen(),
    );

    expect(
      screen.queryByRole("header", { name: "Clientes em risco" }),
    ).toBeNull();
    expect(screen.queryAllByRole("tab")).toHaveLength(0);
  });

  it("shows nothing of the previous session's list after signing in again", async () => {
    await seedSession();
    serve(fetchMock, {
      "/api/v1/auth/me": me,
      "/api/v1/churn-risk": list,
      "/api/v1/auth/logout": () => jsonResponse(null, { status: 204 }),
      "/api/v1/auth/login": login,
    });
    await openApp();
    await act(async () => {
      fireEvent.press(await screen.findByRole("tab", { name: "Risco" }));
    });
    await screen.findByText(CUSTOMER);
    await startSignOut();
    await waitFor(() =>
      expect(screen.queryByLabelText("E-mail")).toBeOnTheScreen(),
    );
    expect(secureStore.__data.size).toBe(0);

    // The new session's list answer is held back.
    const next = deferred<ReturnType<typeof jsonResponse>>();
    fetchMock.mockImplementation(async (url: string) => {
      const path = new URL(url).pathname;
      if (path === "/api/v1/auth/login") return login();
      if (path === "/api/v1/auth/me") return me();
      if (path === "/api/v1/churn-risk") return next.promise;
      throw new Error(`Unexpected request to ${url}`);
    });
    await userEvent.type(
      screen.getByLabelText("E-mail"),
      "fernanda@distrilux.com.br",
    );
    await userEvent.type(screen.getByLabelText("Senha"), "segredo-forte");
    await userEvent.press(screen.getByRole("button", { name: "Entrar" }));
    await screen.findByRole("header", { name: "Início" });
    await act(async () => {
      fireEvent.press(screen.getByRole("tab", { name: "Risco" }));
    });

    expect(screen.queryByText(CUSTOMER)).toBeNull();
    next.resolve(jsonResponse(LIST));
  });
});
