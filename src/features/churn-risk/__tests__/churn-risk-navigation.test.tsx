import { jsonResponse, mockFetch } from "@test/mocks/http";
import { act, fireEvent, screen } from "@test/render";
import { renderRouterWithProviders } from "@test/render-router";
import { testRouter } from "expo-router/testing-library";

import { sessionStore } from "@/services/session";

const fetchMock = mockFetch();
const secureStore = jest.requireMock("expo-secure-store") as {
  __data: Map<string, string>;
  getItemAsync: jest.Mock;
};
const asyncStorage = jest.requireMock(
  "@react-native-async-storage/async-storage",
) as { getItem: (key: string) => Promise<string | null> };

const CREDENTIAL = "S".repeat(43);
const CHURN_RISK_URL = "http://api.test/api/v1/churn-risk";
const EXPIRED = "Sua sessão expirou. Entre novamente.";

const manager = {
  id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  name: "Fernanda Cavalcanti",
  email: "fernanda@distrilux.com.br",
  role: "MANAGER" as const,
  erpSellerName: null,
};

const LIST = {
  items: [
    {
      customerId: "c-1",
      customerCode: "C-1",
      customerName: "Elétrica Boa Viagem",
      segment: "Elétrica",
      seller: { id: "s-1", name: "Patrícia Lima" },
      band: "HIGH",
      probability: 0.9,
      mainReason: "Não compra há 75 dias",
      calculatedAt: new Date(2026, 11, 7, 6, 0).toISOString(),
      lastPurchaseDate: "2026-09-23",
      revenue12mCents: 1_234_500,
      contact: null,
    },
  ],
  sellers: [],
  segments: [],
  calculatedAt: new Date(2026, 11, 7, 6, 0).toISOString(),
};

const EMPTY_SUMMARY = {
  revenue: {
    weekStart: "2026-11-16",
    weekEnd: "2026-11-22",
    totalCents: 0,
    previousWeekCents: 0,
    changePct: null,
    bySeller: [],
  },
  overdue: { customerCount: 0, totalOverdueCents: 0 },
  churnRisk: { highCount: 1, mediumCount: 0 },
};

/** Answers by URL, so the order of the app's requests does not matter. */
function serve(routes: Record<string, () => ReturnType<typeof jsonResponse>>) {
  const allRoutes: Record<string, () => ReturnType<typeof jsonResponse>> = {
    "/api/v1/dashboard/summary": () => jsonResponse(EMPTY_SUMMARY),
    ...routes,
  };
  fetchMock.mockImplementation(async (url: string) => {
    const path = new URL(url).pathname;
    const route = allRoutes[path];
    if (!route) throw new Error(`Unexpected request to ${url}`);
    return route();
  });
}

const me = () => jsonResponse(manager);
const list = () => jsonResponse(LIST);

function churnRiskCalls() {
  return fetchMock.mock.calls.filter(([url]) => url === CHURN_RISK_URL);
}

type HostNode = {
  type: unknown;
  props: Record<string, unknown>;
  children: (HostNode | string)[];
};

/**
 * The native stack hands the header title to a native view as a prop, so it
 * never appears as text under Jest. This reads it from the visible headers.
 */
function visibleHeaderTitles(): unknown[] {
  const titles: unknown[] = [];
  const visit = (node: HostNode | string) => {
    if (typeof node === "string") return;
    if (
      node.type === "RNSScreenStackHeaderConfig" &&
      node.props.hidden === false
    ) {
      titles.push(node.props.title);
    }
    node.children.forEach(visit);
  };
  visit(screen.root as unknown as HostNode);
  return titles;
}

async function openApp(initialUrl = "/") {
  await renderRouterWithProviders("./src/app", { initialUrl });
  await act(async () => undefined);
}

async function seedSession() {
  await sessionStore.save({ credential: CREDENTIAL, user: manager });
}

async function openListFromHome() {
  await openApp();
  await act(async () => {
    fireEvent.press(await screen.findByRole("button", { name: "Risco" }));
  });
}

describe("Opening the churn-risk list", () => {
  it("opens the list from the home's 'Clientes em risco' action", async () => {
    await seedSession();
    serve({ "/api/v1/auth/me": me, "/api/v1/churn-risk": list });

    await openListFromHome();

    expect(await screen.findByText("Elétrica Boa Viagem")).toBeOnTheScreen();
    expect(visibleHeaderTitles()).toEqual(["Clientes em risco"]);
    expect(churnRiskCalls()).toHaveLength(1);
  });

  it("returns to the home with the back action", async () => {
    await seedSession();
    serve({ "/api/v1/auth/me": me, "/api/v1/churn-risk": list });
    await openListFromHome();
    await screen.findByText("Elétrica Boa Viagem");

    await act(async () => testRouter.back());

    expect(await screen.findByText("Olá, Fernanda")).toBeOnTheScreen();
    expect(visibleHeaderTitles()).toEqual([]);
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
    await openListFromHome();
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
