import { jsonResponse, mockFetch } from "@test/mocks/http";
import { renderWithProviders, screen, userEvent, waitFor } from "@test/render";

import { sessionStore } from "@/services/session";

import { ManagerApp } from "../index";

const fetchMock = mockFetch();
const secureStore = jest.requireMock("expo-secure-store") as {
  __data: Map<string, string>;
  getItemAsync: jest.Mock;
  setItemAsync: jest.Mock;
  deleteItemAsync: jest.Mock;
};
const asyncStorage = jest.requireMock(
  "@react-native-async-storage/async-storage",
) as {
  setItem: (key: string, value: string) => Promise<void>;
  getItem: (key: string) => Promise<string | null>;
};

const TOKEN = "S".repeat(43);
const CACHE_KEY = "offline-data:dashboard:week";
const NOTICE = "Não foi possível verificar sua sessão.";
const NOT_SAVED =
  "Não foi possível salvar sua sessão neste aparelho. Tente novamente.";

const user = {
  id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  name: "Fernanda Cavalcanti",
  email: "fernanda@distrilux.com.br",
  role: "MANAGER" as const,
  erpSellerName: null,
};

const offline = () => new TypeError("Network request failed");
const noContent = () => jsonResponse(null, { status: 204 });

function deferred() {
  let resolve: (value: unknown) => void = () => undefined;
  const promise = new Promise((r) => (resolve = r));
  return { promise, resolve };
}

async function seed() {
  await sessionStore.save({ credential: TOKEN, user });
  await asyncStorage.setItem(CACHE_KEY, "{}");
}

async function see(text: string) {
  await waitFor(() => expect(screen.queryByText(text)).toBeOnTheScreen());
}

function button(name: string) {
  return screen.queryByRole("button", { name });
}

async function press(name: string) {
  await userEvent.press(screen.getByRole("button", { name }));
}

async function openHome() {
  await seed();
  fetchMock.mockResolvedValueOnce(jsonResponse(user));
  await renderWithProviders(<ManagerApp />);
  await see("Olá, Fernanda");
}

async function openUnverifiedHome() {
  await seed();
  fetchMock.mockRejectedValueOnce(offline());
  await renderWithProviders(<ManagerApp />);
  await see(NOTICE);
}

async function signInAsManager() {
  await renderWithProviders(<ManagerApp />);
  await see("Comercial");
  await userEvent.type(screen.getByLabelText("E-mail"), user.email);
  await userEvent.type(screen.getByLabelText("Senha"), "segredo");
  await press("Entrar");
}

function liveRegionAround(
  node: ReturnType<typeof screen.getByText> | null,
): unknown {
  for (let current = node; current; current = current.parent) {
    if (current.props.accessibilityLiveRegion) {
      return current.props.accessibilityLiveRegion;
    }
  }
  return null;
}

describe("Sign-out in progress", () => {
  it("reads 'Saindo…' and is disabled while the server has not answered", async () => {
    await openHome();
    fetchMock.mockReturnValueOnce(new Promise(() => undefined));

    await press("Sair");

    expect(button("Saindo…")).toBeOnTheScreen();
    expect(button("Saindo…")).toBeDisabled();
  });

  it("starts no check from a retry pressed during sign-out", async () => {
    await openUnverifiedHome();
    const logout = deferred();
    fetchMock.mockReturnValueOnce(logout.promise);
    fetchMock.mockResolvedValue(jsonResponse(user));

    await press("Sair");
    const retry = button("Tentar novamente");
    await userEvent.press(retry!);

    expect(retry).toBeDisabled();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    logout.resolve(noContent());
    await see("Comercial");
    await new Promise((resolve) => setTimeout(resolve, 800));
    expect(screen.queryByText("Olá, Fernanda")).not.toBeOnTheScreen();
    expect(secureStore.__data.size).toBe(0);
  });
});

describe("Secure storage failures", () => {
  const failure = () => new Error("secure storage unavailable");

  it("shows the sign-in form when the stored session cannot be read", async () => {
    secureStore.getItemAsync.mockRejectedValueOnce(failure());

    await renderWithProviders(<ManagerApp />);

    await see("Comercial");
  });

  it("signs out and removes the cache when the session cannot be deleted", async () => {
    await openHome();
    fetchMock.mockResolvedValueOnce(noContent());
    secureStore.deleteItemAsync.mockRejectedValueOnce(failure());

    await press("Sair");

    await see("Comercial");
    await expect(asyncStorage.getItem(CACHE_KEY)).resolves.toBeNull();
  });

  it("shows the expired notice when a rejected session cannot be deleted", async () => {
    await seed();
    fetchMock.mockResolvedValueOnce(jsonResponse({}, { status: 401 }));
    secureStore.deleteItemAsync.mockRejectedValueOnce(failure());

    await renderWithProviders(<ManagerApp />);

    await see("Sua sessão expirou. Entre novamente.");
    await expect(asyncStorage.getItem(CACHE_KEY)).resolves.toBeNull();
  });

  it("ends the server session when the new session cannot be stored", async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({ user, accessToken: TOKEN, tokenType: "Bearer" }),
      )
      .mockResolvedValueOnce(noContent());
    secureStore.setItemAsync.mockRejectedValueOnce(failure());

    await signInAsManager();

    await see(NOT_SAVED);
    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe("http://api.test/api/v1/auth/logout");
    expect(init.headers.Authorization).toBe(`Bearer ${TOKEN}`);
    expect(secureStore.__data.size).toBe(0);
  });

  it("opens the home when the checked identity cannot be stored", async () => {
    await seed();
    fetchMock.mockResolvedValueOnce(jsonResponse(user));
    secureStore.setItemAsync.mockRejectedValueOnce(failure());

    await renderWithProviders(<ManagerApp />);

    await see("Olá, Fernanda");
  });
});

describe("Unverified notice announcement", () => {
  it("keeps the notice inside a polite live region, also during a retry", async () => {
    await openUnverifiedHome();
    expect(liveRegionAround(screen.getByText(NOTICE))).toBe("polite");

    fetchMock.mockReturnValueOnce(new Promise(() => undefined));
    await press("Tentar novamente");

    expect(liveRegionAround(screen.getByText("Verificando…"))).toBe("polite");
  });
});
