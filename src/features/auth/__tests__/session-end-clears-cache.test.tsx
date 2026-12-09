import AsyncStorage from "@react-native-async-storage/async-storage";
import { jsonResponse, mockFetch } from "@test/mocks/http";
import { act, screen, userEvent, waitFor } from "@test/render";
import { openApp, signOutFromProfileCard } from "@test/signed-in-app";

import { sessionStore, type SessionUserRole } from "@/services/session";

const fetchMock = mockFetch();

const STORED_TOKEN = "S".repeat(43);
const COPY_KEY = "offline-data:dashboard:week";

function user(role: SessionUserRole = "MANAGER") {
  return {
    id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
    name: "Fernanda Cavalcanti",
    email: "fernanda@distrilux.com.br",
    role,
    erpSellerName: null,
  };
}

async function seedSessionAndCopy() {
  await sessionStore.save({ credential: STORED_TOKEN, user: user() });
  await AsyncStorage.setItem(
    COPY_KEY,
    JSON.stringify({
      data: { total: 10 },
      fetchedAt: "2026-11-22T14:32:00.000Z",
    }),
  );
  await AsyncStorage.setItem("other:value", "kept");
}

async function expectCopyRemovedAndOthersKept() {
  // The real routes run under fake timers, and an async `waitFor` callback
  // overlaps act() scopes there: let the pending work settle, then assert.
  await act(async () => {
    await jest.advanceTimersByTimeAsync(100);
  });
  expect(await AsyncStorage.getItem(COPY_KEY)).toBeNull();
  expect(await AsyncStorage.getItem("other:value")).toBe("kept");
}

async function renderApp() {
  await openApp();
}

describe("Cached data ends with the session", () => {
  it("is removed on sign-out confirmed by the server", async () => {
    await seedSessionAndCopy();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(user()))
      .mockResolvedValueOnce(jsonResponse(null, { status: 204 }));
    await renderApp();
    await screen.findByRole("button", { name: /^Perfil de / });
    await signOutFromProfileCard();

    await waitFor(() =>
      expect(screen.queryByLabelText("Senha")).toBeOnTheScreen(),
    );
    await expectCopyRemovedAndOthersKept();
  });

  it("is removed on sign-out without connectivity", async () => {
    await seedSessionAndCopy();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(user()))
      .mockRejectedValueOnce(new TypeError("Network request failed"));
    await renderApp();
    await screen.findByRole("button", { name: /^Perfil de / });
    await signOutFromProfileCard();

    await waitFor(() =>
      expect(screen.queryByLabelText("Senha")).toBeOnTheScreen(),
    );
    await expectCopyRemovedAndOthersKept();
  });

  it("is removed when the server rejects the stored session", async () => {
    await seedSessionAndCopy();
    fetchMock.mockResolvedValueOnce(jsonResponse({}, { status: 401 }));

    await renderApp();

    await waitFor(() =>
      expect(
        screen.queryByText("Sua sessão expirou. Entre novamente."),
      ).toBeOnTheScreen(),
    );
    await expectCopyRemovedAndOthersKept();
  });

  it("is removed when a restored session turns out not to be a manager", async () => {
    await seedSessionAndCopy();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(user("SELLER")))
      .mockResolvedValueOnce(jsonResponse(null, { status: 204 }));

    await renderApp();

    await waitFor(() =>
      expect(
        screen.queryByText("Este app é exclusivo para a gerência."),
      ).toBeOnTheScreen(),
    );
    await expectCopyRemovedAndOthersKept();
  });

  it("is removed when a non-manager signs in and is refused", async () => {
    await AsyncStorage.setItem(
      COPY_KEY,
      JSON.stringify({
        data: { total: 10 },
        fetchedAt: "2026-11-22T14:32:00.000Z",
      }),
    );
    await AsyncStorage.setItem("other:value", "kept");
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          user: user("SELLER"),
          accessToken: "T".repeat(43),
          tokenType: "Bearer",
        }),
      )
      .mockResolvedValueOnce(jsonResponse(null, { status: 204 }));
    await renderApp();

    await userEvent.type(
      await screen.findByLabelText("E-mail"),
      "vendedor@distrilux.com.br",
    );
    await userEvent.type(screen.getByLabelText("Senha"), "segredo");
    await userEvent.press(screen.getByRole("button", { name: "Entrar" }));

    await waitFor(() =>
      expect(
        screen.queryByText("Este app é exclusivo para a gerência."),
      ).toBeOnTheScreen(),
    );
    await expectCopyRemovedAndOthersKept();
  });
});
