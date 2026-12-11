import { jsonResponse, mockFetch } from "@test/mocks/http";
import { act, fireEvent, screen } from "@test/render";
import {
  churnRiskCalls as callsTo,
  findTabBar,
  list,
  me,
  openApp,
  seedSession,
  serve as serveWith,
} from "@test/signed-in-app";
import { testRouter } from "expo-router/testing-library";

const fetchMock = mockFetch();
const secureStore = jest.requireMock("expo-secure-store") as {
  __data: Map<string, string>;
  getItemAsync: jest.Mock;
};
const asyncStorage = jest.requireMock(
  "@react-native-async-storage/async-storage",
) as { getItem: (key: string) => Promise<string | null> };

const EXPIRED = "Sua sessão expirou. Entre novamente.";

const serve = (routes: Parameters<typeof serveWith>[1]) =>
  serveWith(fetchMock, routes);
const churnRiskCalls = () => callsTo(fetchMock);

async function openListFromTabBar() {
  await openApp();
  await act(async () => {
    fireEvent.press(await screen.findByRole("tab", { name: "Risco" }));
  });
}

describe("Churn-risk tab", () => {
  it("requests the list and shows its title when the manager chooses the Risco tab", async () => {
    await seedSession();
    serve({ "/api/v1/auth/me": me, "/api/v1/churn-risk": list });
    await openApp();
    await findTabBar();
    expect(churnRiskCalls()).toHaveLength(0);

    await act(async () => {
      fireEvent.press(screen.getByRole("tab", { name: "Risco" }));
    });

    expect(await screen.findByText("Elétrica Boa Viagem")).toBeOnTheScreen();
    expect(
      await screen.findByRole("header", { name: "Clientes em risco" }),
    ).toBeOnTheScreen();
    expect(churnRiskCalls()).toHaveLength(1);
  });

  it("no longer offers a 'Clientes em risco' button or 'Sair' on Início", async () => {
    await seedSession();
    serve({ "/api/v1/auth/me": me, "/api/v1/churn-risk": list });

    await openApp();

    expect(
      await screen.findByRole("header", { name: "Início" }),
    ).toBeOnTheScreen();
    expect(
      screen.queryByRole("button", { name: "Clientes em risco" }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Sair" })).toBeNull();
  });

  it("requests the list again on returning to the tab, keeping the rows on screen", async () => {
    await seedSession();
    let calls = 0;
    let releaseSecond: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      releaseSecond = resolve;
    });
    fetchMock.mockImplementation(async (url: string) => {
      const path = new URL(url).pathname;
      if (path === "/api/v1/auth/me") return me();
      if (path !== "/api/v1/churn-risk") throw new Error(`Unexpected ${url}`);
      calls += 1;
      if (calls > 1) await held;
      return list();
    });
    await openListFromTabBar();
    await screen.findByText("Elétrica Boa Viagem");
    const before = churnRiskCalls().length;

    await act(async () => {
      fireEvent.press(screen.getByRole("tab", { name: "Início" }));
    });
    await act(async () => {
      fireEvent.press(screen.getByRole("tab", { name: "Risco" }));
    });

    expect(churnRiskCalls()).toHaveLength(before + 1);
    expect(screen.getByText("Elétrica Boa Viagem")).toBeOnTheScreen();
    expect(screen.queryByText("Carregando clientes em risco…")).toBeNull();
    await act(async () => releaseSecond());
  });

  it("shows Início with the greeting in the header when the back action is used on the list", async () => {
    await seedSession();
    serve({ "/api/v1/auth/me": me, "/api/v1/churn-risk": list });
    await openListFromTabBar();
    await screen.findByText("Elétrica Boa Viagem");

    await act(async () => testRouter.back());

    expect(
      await screen.findByRole("header", { name: "Início" }),
    ).toBeOnTheScreen();
    expect(screen.getByText("Olá, Fernanda")).toBeOnTheScreen();
  });

  it("leads to the sign-in form without requesting the list when there is no session", async () => {
    serve({ "/api/v1/churn-risk": list });

    await openApp("/churn-risk");

    expect(await screen.findByLabelText("E-mail")).toBeOnTheScreen();
    expect(churnRiskCalls()).toHaveLength(0);
  });

  it("treats an unreadable stored session as no session", async () => {
    await seedSession();
    serve({ "/api/v1/churn-risk": list });
    const readable = secureStore.getItemAsync.getMockImplementation();
    secureStore.getItemAsync.mockRejectedValue(
      new Error("Keystore unavailable"),
    );
    try {
      await openApp("/churn-risk");

      expect(await screen.findByLabelText("E-mail")).toBeOnTheScreen();
      expect(churnRiskCalls()).toHaveLength(0);
    } finally {
      secureStore.getItemAsync.mockImplementation(readable);
    }
  });
});

describe("Session rejected while reading the list", () => {
  it("ends the session with the expired message when the list answers 401", async () => {
    await seedSession();
    let listStatus = 200;
    // A first successful read leaves a cached copy behind.
    serve({
      "/api/v1/auth/me": me,
      "/api/v1/churn-risk": () =>
        listStatus === 200
          ? list()
          : jsonResponse({ title: "Unauthorized" }, { status: 401 }),
    });
    await openListFromTabBar();
    await screen.findByText("Elétrica Boa Viagem");
    expect(
      await asyncStorage.getItem("offline-data:churn-risk"),
    ).not.toBeNull();

    listStatus = 401;
    await act(async () => {
      fireEvent(screen.getByTestId("churn-risk-list"), "refresh");
    });

    expect(await screen.findByText(EXPIRED)).toBeOnTheScreen();
    expect(screen.getByLabelText("E-mail")).toBeOnTheScreen();
    expect(secureStore.__data.size).toBe(0);
    expect(await asyncStorage.getItem("offline-data:churn-risk")).toBeNull();

    await act(async () => {
      if (testRouter.canGoBack()) testRouter.back();
    });
    expect(screen.queryByText("Elétrica Boa Viagem")).not.toBeOnTheScreen();
  });
});
