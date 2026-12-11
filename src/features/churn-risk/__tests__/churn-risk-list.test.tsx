import { jsonResponse, mockFetch } from "@test/mocks/http";
import { act, cleanup, fireEvent, screen, within } from "@test/render";
import { renderRouterWithProviders } from "@test/render-router";
import { Tabs } from "expo-router";
import { Text } from "react-native";

import { announceSignedOut, sessionStore } from "@/services/session";
import { AppFrame } from "@/shared/components";

import { ChurnRiskList } from "../index";

const fetchMock = mockFetch();

const CREDENTIAL = "S".repeat(43);

const NETWORK_MESSAGE =
  "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.";
const SERVER_MESSAGE =
  "O servidor não conseguiu responder corretamente. Tente novamente em instantes.";

// Local date parts, so the expected texts hold in any time zone.
const CALCULATED_ON_7_DEC = new Date(2026, 11, 7, 6, 0).toISOString();
const CALCULATED_ON_30_NOV = new Date(2026, 10, 30, 6, 0).toISOString();

type Band = "HIGH" | "MEDIUM";

function risk(
  customerName: string,
  {
    band = "HIGH" as Band,
    seller = { id: "s-1", name: "Patrícia Lima" } as {
      id: string;
      name: string;
    } | null,
    mainReason = "Não compra há 75 dias",
    calculatedAt = CALCULATED_ON_7_DEC,
    lastPurchaseDate = "2026-09-23" as string | null,
  } = {},
) {
  return {
    customerId: `id-${customerName}`,
    customerCode: `C-${customerName}`,
    customerName,
    segment: "Elétrica",
    seller,
    band,
    probability: band === "HIGH" ? 0.9 : 0.5,
    mainReason,
    calculatedAt,
    lastPurchaseDate,
    revenue12mCents: 1_234_500,
    contact: null,
  };
}

function riskList(
  items: ReturnType<typeof risk>[],
  calculatedAt: string | null = CALCULATED_ON_7_DEC,
) {
  return { items, sellers: [], segments: [], calculatedAt };
}

const FIRST_LIST = riskList([
  risk("Elétrica Boa Viagem"),
  risk("Casa das Lâmpadas", {
    band: "MEDIUM",
    seller: { id: "s-2", name: "Rafael Souza" },
    mainReason: "Comprou 40% menos que no trimestre anterior",
  }),
]);
const SECOND_LIST = riskList([risk("Iluminação Recife")]);

function answer(body: unknown, status = 200) {
  fetchMock.mockResolvedValueOnce(jsonResponse(body, { status }));
}

function goOffline() {
  fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
}

async function openList() {
  const result = await renderRouterWithProviders(
    {
      _layout: () => (
        <AppFrame>
          <Tabs
            tabBar={() => null}
            backBehavior="firstRoute"
            screenOptions={{ headerShown: false }}
          />
        </AppFrame>
      ),
      index: () => <Text>Início</Text>,
      "churn-risk": ChurnRiskList,
    },
    { initialUrl: "/churn-risk" },
  );
  await act(async () => undefined);
  return result;
}

async function rows() {
  return screen.findAllByTestId("churn-risk-row");
}

function refreshButton() {
  return screen.getByRole("button", { name: "Atualizar lista" });
}

async function pressRefresh() {
  await act(async () => {
    fireEvent.press(refreshButton());
  });
}

/** Answers the next request only when the returned function is called. */
function holdAnswer(body: unknown) {
  let release: () => void = () => undefined;
  fetchMock.mockReturnValueOnce(
    new Promise<ReturnType<typeof jsonResponse>>((resolve) => {
      release = () => resolve(jsonResponse(body));
    }),
  );
  return async () => {
    await act(async () => release());
  };
}

async function pullToRefresh() {
  await act(async () => {
    fireEvent(screen.getByTestId("churn-risk-list"), "refresh");
  });
}

/** Opens the list once while online at `time`, so a copy is stored. */
async function fetchOnceAt(time: Date, body: unknown = FIRST_LIST) {
  jest.setSystemTime(time);
  answer(body);
  await openList();
  await rows();
  await cleanup();
  // A new launch: the list kept in memory is gone, the stored copy stays.
  announceSignedOut();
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

beforeEach(async () => {
  jest.useFakeTimers({ advanceTimers: true });
  // The last list of a session is kept per query while the session lasts; a new
  // test starts a new session.
  announceSignedOut();
  jest.setSystemTime(new Date(2026, 11, 8, 9, 0));
  await sessionStore.save({
    credential: CREDENTIAL,
    user: {
      id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      name: "Fernanda Cavalcanti",
      email: "fernanda@distrilux.com.br",
      role: "MANAGER",
      erpSellerName: null,
    },
  });
});

afterEach(() => {
  jest.useRealTimers();
});

describe("Churn-risk list content", () => {
  it("shows customer, seller, band and reason in the order received", async () => {
    answer(FIRST_LIST);
    await openList();

    const [first, second] = await rows();
    expect(within(first).getByText("Elétrica Boa Viagem")).toBeOnTheScreen();
    expect(within(first).getByText("Patrícia Lima")).toBeOnTheScreen();
    expect(within(first).getByText("Risco alto")).toBeOnTheScreen();
    expect(within(first).getByText("Não compra há 75 dias")).toBeOnTheScreen();
    expect(within(second).getByText("Casa das Lâmpadas")).toBeOnTheScreen();
    expect(within(second).getByText("Rafael Souza")).toBeOnTheScreen();
    expect(within(second).getByText("Risco médio")).toBeOnTheScreen();
    expect(
      within(second).getByText("Comprou 40% menos que no trimestre anterior"),
    ).toBeOnTheScreen();
  });

  it("sends one GET to the portal backend with the session credential", async () => {
    answer(FIRST_LIST);
    await openList();
    await rows();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api.test/api/v1/churn-risk");
    expect(init.method).toBe("GET");
    expect(init.headers.Authorization).toBe(`Bearer ${CREDENTIAL}`);
  });

  it("shows 'Sem vendedor' for a customer without seller", async () => {
    answer(riskList([risk("Elétrica Boa Viagem", { seller: null })]));
    await openList();

    const [row] = await rows();
    expect(within(row).getByText("Sem vendedor")).toBeOnTheScreen();
  });

  it("shows the calculation date above the list and none on rows of that day", async () => {
    answer(FIRST_LIST);
    await openList();
    await rows();

    expect(screen.getByText("Calculado em 07/12/2026")).toBeOnTheScreen();
    expect(screen.getAllByText(/^Calculado em/)).toHaveLength(1);
  });

  it("shows the row's own date when it was calculated on another day", async () => {
    answer(
      riskList([
        risk("Elétrica Boa Viagem"),
        risk("Casa das Lâmpadas", { calculatedAt: CALCULATED_ON_30_NOV }),
      ]),
    );
    await openList();

    const [first, second] = await rows();
    expect(within(first).queryByText(/^Calculado em/)).not.toBeOnTheScreen();
    expect(
      within(second).getByText("Calculado em 30/11/2026"),
    ).toBeOnTheScreen();
  });
});

describe("Churn-risk list content: last purchase", () => {
  it("shows the last purchase as a calendar date", async () => {
    answer(riskList([risk("Elétrica Boa Viagem")]));
    await openList();

    const [row] = await rows();
    expect(
      within(row).getByText("Última compra em 23/09/2026"),
    ).toBeOnTheScreen();
  });

  it("omits the last purchase for a customer without purchases", async () => {
    answer(
      riskList([
        risk("Elétrica Boa Viagem"),
        risk("Casa das Lâmpadas", { lastPurchaseDate: null }),
      ]),
    );
    await openList();

    const [first, second] = await rows();
    expect(within(first).getByText(/^Última compra em/)).toBeOnTheScreen();
    expect(within(second).queryByText(/^Última compra/)).not.toBeOnTheScreen();
  });
});

describe("Loading, empty and error states", () => {
  it("shows only a labelled loading indicator while the first answer is pending", async () => {
    fetchMock.mockReturnValueOnce(new Promise(() => undefined));
    await openList();

    expect(
      await screen.findByLabelText("Carregando clientes em risco…"),
    ).toBeOnTheScreen();
    expect(screen.queryAllByTestId("churn-risk-row")).toHaveLength(0);
    expect(
      screen.queryByRole("button", { name: "Tentar novamente" }),
    ).not.toBeOnTheScreen();
  });

  it("says no customer is at high or medium risk", async () => {
    answer(riskList([]));
    await openList();

    expect(
      await screen.findByText("Nenhum cliente em risco alto ou médio."),
    ).toBeOnTheScreen();
  });

  it("says the risk was never calculated", async () => {
    answer(riskList([], null));
    await openList();

    expect(
      await screen.findByText("O risco de churn ainda não foi calculado."),
    ).toBeOnTheScreen();
  });

  it("shows the server error with retry and never the stored copy", async () => {
    await fetchOnceAt(new Date(2026, 11, 8, 8, 0));
    answer({ title: "Internal Server Error" }, 500);
    await openList();

    expect(await screen.findByText(SERVER_MESSAGE)).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Tentar novamente" }),
    ).toBeOnTheScreen();
    expect(screen.queryAllByTestId("churn-risk-row")).toHaveLength(0);
  });

  it("treats a response outside the contract as a failure", async () => {
    answer({ customers: [] });
    await openList();

    expect(await screen.findByText(SERVER_MESSAGE)).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Tentar novamente" }),
    ).toBeOnTheScreen();
    expect(screen.queryAllByTestId("churn-risk-row")).toHaveLength(0);
  });

  it("requests the list again on 'Tentar novamente'", async () => {
    answer({ title: "Internal Server Error" }, 500);
    await openList();
    await screen.findByText(SERVER_MESSAGE);

    answer(FIRST_LIST);
    await act(async () => {
      fireEvent.press(screen.getByRole("button", { name: "Tentar novamente" }));
    });

    expect(await rows()).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("Refreshing the list", () => {
  it("requests the list again and replaces the rows", async () => {
    answer(FIRST_LIST);
    await openList();
    await rows();

    answer(SECOND_LIST);
    await pullToRefresh();

    expect(await screen.findByText("Iluminação Recife")).toBeOnTheScreen();
    expect(screen.queryByText("Elétrica Boa Viagem")).not.toBeOnTheScreen();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe(
      "http://api.test/api/v1/churn-risk",
    );
  });

  it("keeps the rows and shows the reason with their fetch time when a refresh gets a server error", async () => {
    answer(FIRST_LIST);
    await openList();
    await rows();

    answer({ title: "Internal Server Error" }, 500);
    await pullToRefresh();

    expect(
      await screen.findByText(
        `${SERVER_MESSAGE} Mostrando dados de 08/12/2026 às 09:00`,
      ),
    ).toBeOnTheScreen();
    expect(screen.getByText("Elétrica Boa Viagem")).toBeOnTheScreen();
    expect(screen.getAllByTestId("churn-risk-row")).toHaveLength(2);
  });

  it("requests the list again from the header refresh button", async () => {
    answer(FIRST_LIST);
    await openList();
    await rows();

    answer(SECOND_LIST);
    await pressRefresh();

    expect(await screen.findByText("Iluminação Recife")).toBeOnTheScreen();
    expect(screen.queryByText("Elétrica Boa Viagem")).not.toBeOnTheScreen();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe(
      "http://api.test/api/v1/churn-risk",
    );
  });

  it("keeps the refresh button disabled and busy while a request runs", async () => {
    answer(FIRST_LIST);
    await openList();
    await rows();

    const releaseButtonRefresh = holdAnswer(SECOND_LIST);
    await pressRefresh();

    expect(refreshButton()).toBeDisabled();
    expect(refreshButton()).toBeBusy();
    await pressRefresh();
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await releaseButtonRefresh();
    expect(await screen.findByText("Iluminação Recife")).toBeOnTheScreen();
    expect(refreshButton()).toBeEnabled();
    expect(refreshButton()).not.toBeBusy();

    const releasePull = holdAnswer(FIRST_LIST);
    await pullToRefresh();
    expect(refreshButton()).toBeBusy();
    await releasePull();
    expect(refreshButton()).not.toBeBusy();
  });

  it("retries from the header refresh button on the error screen", async () => {
    answer({ title: "Internal Server Error" }, 500);
    await openList();
    expect(await screen.findByText(SERVER_MESSAGE)).toBeOnTheScreen();

    answer(FIRST_LIST);
    await pressRefresh();

    expect(await rows()).toHaveLength(2);
  });
});

describe("Churn-risk list without connectivity", () => {
  it("shows the last list with its fetch date and time when fetched today", async () => {
    await fetchOnceAt(new Date(2026, 11, 8, 14, 32));
    jest.setSystemTime(new Date(2026, 11, 8, 16, 0));
    goOffline();
    await openList();

    expect(await rows()).toHaveLength(2);
    expect(
      screen.getByText(
        "Não foi possível atualizar agora. Mostrando dados de 08/12/2026 às 14:32",
      ),
    ).toBeOnTheScreen();
  });

  it("shows the full date of a list fetched on an earlier day", async () => {
    await fetchOnceAt(new Date(2026, 11, 7, 18, 5));
    jest.setSystemTime(new Date(2026, 11, 8, 9, 0));
    goOffline();
    await openList();

    expect(await rows()).toHaveLength(2);
    expect(
      screen.getByText(
        "Não foi possível atualizar agora. Mostrando dados de 07/12/2026 às 18:05",
      ),
    ).toBeOnTheScreen();
  });

  it("announces the offline notice politely", async () => {
    await fetchOnceAt(new Date(2026, 11, 8, 14, 32));
    goOffline();
    await openList();
    await rows();

    expect(
      liveRegionAround(
        screen.getByText(
          "Não foi possível atualizar agora. Mostrando dados de 08/12/2026 às 14:32",
        ),
      ),
    ).toBe("polite");
  });

  it("keeps the last rows with the notice when a refresh cannot connect", async () => {
    jest.setSystemTime(new Date(2026, 11, 8, 14, 32));
    answer(FIRST_LIST);
    await openList();
    await rows();

    jest.setSystemTime(new Date(2026, 11, 8, 15, 10));
    goOffline();
    await pullToRefresh();

    expect(
      await screen.findByText(
        "Não foi possível atualizar agora. Mostrando dados de 08/12/2026 às 14:32",
      ),
    ).toBeOnTheScreen();
    expect(screen.getAllByTestId("churn-risk-row")).toHaveLength(2);
  });

  it("shows the connectivity reason with retry when no list was ever fetched", async () => {
    goOffline();
    await openList();

    expect(await screen.findByText(NETWORK_MESSAGE)).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Tentar novamente" }),
    ).toBeOnTheScreen();
  });

  it("removes the notice when a refresh succeeds again", async () => {
    await fetchOnceAt(new Date(2026, 11, 8, 14, 32));
    goOffline();
    await openList();
    await screen.findByText(
      "Não foi possível atualizar agora. Mostrando dados de 08/12/2026 às 14:32",
    );

    answer(SECOND_LIST);
    await pullToRefresh();

    expect(await screen.findByText("Iluminação Recife")).toBeOnTheScreen();
    expect(screen.queryByText(/Mostrando dados de/)).not.toBeOnTheScreen();
  });
});
