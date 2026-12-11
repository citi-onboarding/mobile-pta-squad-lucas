import { type FakeResponse, jsonResponse, mockFetch } from "@test/mocks/http";
import {
  act,
  cleanup,
  fireEvent,
  screen,
  userEvent,
  waitFor,
  within,
} from "@test/render";
import {
  contract,
  contracts,
  contractsCalls,
  CONTRACTS_URL,
  CREDENTIAL,
  findTabBar,
  list,
  login,
  me,
  openApp,
  seedSession,
  serve,
  signInAsFernanda,
  signOutFromProfileCard,
} from "@test/signed-in-app";

import { announceSignedOut } from "@/services/session";

const fetchMock = mockFetch();
const secureStore = jest.requireMock("expo-secure-store") as {
  __data: Map<string, string>;
};
const asyncStorage = jest.requireMock(
  "@react-native-async-storage/async-storage",
) as { getAllKeys: () => Promise<string[]> };

const SERVER_MESSAGE =
  "O servidor não conseguiu responder corretamente. Tente novamente em instantes.";
const NETWORK_MESSAGE =
  "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.";
const EXPIRED = "Sua sessão expirou. Entre novamente.";
const ORDERS_NOTICE =
  "Ainda indisponível: o portal não informa há quanto tempo cada pedido está no financeiro.";

const LATE_10 = contract("CT-2026-007", {
  kind: "NOTICE_OVERDUE",
  customer: { code: "C-0051", name: "Ótica Santo Amaro" },
  daysUntilDeadline: -10,
  noticeDeadline: "2026-11-29",
});
const LATE_3 = contract("CT-2026-003", {
  kind: "NOTICE_OVERDUE",
  customer: { code: "C-0042", name: "Luz & Cia" },
  daysUntilDeadline: -3,
  noticeDeadline: "2026-12-06",
  endDate: "2027-01-05",
  noticeDays: 30,
  autoRenew: true,
  hasAmendment: false,
});
const DUE_12 = contract("CT-2026-014", {
  kind: "NOTIFY_BY",
  customer: { code: "C-0107", name: "Elétrica Boa Viagem" },
  daysUntilDeadline: 12,
  noticeDeadline: "2026-12-21",
});
// Out of order on purpose: the server's order is not the screen's.
const THREE = [DUE_12, LATE_3, LATE_10];

type Answer = () => FakeResponse | Promise<FakeResponse>;
let contractsAnswer: Answer;

const network: Answer = () => {
  throw new TypeError("Network request failed");
};

function serveApp() {
  serve(fetchMock, {
    "/api/v1/auth/login": login,
    "/api/v1/auth/me": me,
    "/api/v1/churn-risk": list,
    "/api/v1/contracts": () => contractsAnswer(),
  });
}

/** The next requests stay pending until the returned function is called. */
function holdContracts(items: ReturnType<typeof contract>[]) {
  let release: () => void = () => undefined;
  const held = new Promise<FakeResponse>((resolve) => {
    release = () => resolve(contracts(items));
  });
  contractsAnswer = () => held;
  return async () => {
    await act(async () => release());
  };
}

async function chooseTab(name: string | RegExp) {
  await act(async () => {
    fireEvent.press(await screen.findByRole("tab", { name }));
  });
}

async function openAvisos() {
  await seedSession();
  serveApp();
  await openApp();
  await chooseTab(/^Avisos/);
}

const refreshButton = () =>
  screen.getByRole("button", { name: "Atualizar avisos" });

async function pressRefresh() {
  await act(async () => {
    fireEvent.press(refreshButton());
  });
}

/** The contract cards on screen, in order, by accessible name. */
const cards = () => screen.queryAllByRole("button", { name: /Contrato CT-/ });

function cardNames() {
  return cards().map(
    (card) => card.props["aria-label"] ?? card.props.accessibilityLabel,
  );
}

beforeEach(() => {
  jest.useFakeTimers({ advanceTimers: true });
  jest.setSystemTime(new Date(2026, 11, 9, 9, 0));
  // Module-level session data (the tabs keep it while a session lasts) must not
  // leak from one test into the next.
  announceSignedOut();
  contractsAnswer = () => contracts(THREE);
});

afterEach(() => {
  jest.useRealTimers();
});

describe("Contract alerts content", () => {
  it("shows overdue notices first, the most late on top, then the next deadlines", async () => {
    await openAvisos();

    expect(
      await screen.findByRole("header", { name: /^Prazo de aviso vencido/ }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole("header", { name: /^Avisar até a data limite/ }),
    ).toBeOnTheScreen();
    const names = cardNames();
    expect(names).toHaveLength(3);
    expect(names[0]).toContain("CT-2026-007");
    expect(names[1]).toContain("CT-2026-003");
    expect(names[2]).toContain("CT-2026-014");
    expect(screen.getByText("3 contratos pedem ação")).toBeOnTheScreen();
    // How many contracts each group holds.
    expect(screen.getByText("2")).toBeOnTheScreen();
    expect(screen.getByText("1")).toBeOnTheScreen();
  });

  it("shows the customer, the contract, the deadline and the relative time on each card", async () => {
    await openAvisos();

    const card = await screen.findByRole("button", {
      name: /Contrato CT-2026-003/,
    });
    expect(within(card).getByText("Luz & Cia")).toBeOnTheScreen();
    expect(within(card).getByText("CT-2026-003")).toBeOnTheScreen();
    // The number alone, so that it fits in full on a small phone.
    expect(within(card).queryByText("Contrato CT-2026-003")).toBeNull();
    expect(
      within(card).getByText(/Data limite 06\/12\/2026/),
    ).toBeOnTheScreen();
    expect(within(card).getByText("Venceu há 3 dias")).toBeOnTheScreen();
  });

  it("reads a notify-by card's deadline as 'Avisar até dd/MM/yyyy' (RN-11)", async () => {
    await openAvisos();

    const card = await screen.findByRole("button", {
      name: /Contrato CT-2026-014/,
    });
    expect(within(card).getByText("Avisar até 21/12/2026")).toBeOnTheScreen();
    expect(within(card).getByText("Faltam 12 dias")).toBeOnTheScreen();
    expect(within(card).queryByText(/Data limite/)).toBeNull();
    const name = card.props["aria-label"] ?? card.props.accessibilityLabel;
    expect(name).toContain("Avisar até 21/12/2026");
  });

  it("names each card with the group, the contract, the customer, the deadline and the relative time", async () => {
    await openAvisos();

    const card = await screen.findByRole("button", {
      name: /Contrato CT-2026-003/,
    });
    const name = card.props["aria-label"] ?? card.props.accessibilityLabel;
    expect(name).toContain("Prazo de aviso vencido");
    expect(name).toContain("Contrato CT-2026-003");
    expect(name).toContain("Luz & Cia");
    expect(name).toContain("Data limite 06/12/2026");
    expect(name).toContain("Venceu há 3 dias");
  });

  it("shows 'Vence hoje' on the deadline and 'Faltam 1 dia' the day before", async () => {
    contractsAnswer = () =>
      contracts([
        contract("CT-2026-020", { daysUntilDeadline: 0 }),
        contract("CT-2026-021", { daysUntilDeadline: 1 }),
      ]);
    await openAvisos();

    expect(await screen.findByText("Vence hoje")).toBeOnTheScreen();
    expect(screen.getByText("Faltam 1 dia")).toBeOnTheScreen();
  });

  it("shows 'Faltam <n> dias' before the deadline", async () => {
    await openAvisos();

    expect(await screen.findByText("Faltam 12 dias")).toBeOnTheScreen();
    expect(screen.getByText("Venceu há 10 dias")).toBeOnTheScreen();
  });

  it("leaves out the contracts that ask for no action", async () => {
    contractsAnswer = () =>
      contracts([
        contract("CT-2026-030", { kind: "EXPIRED", daysUntilDeadline: -90 }),
        DUE_12,
        contract("CT-2026-031", { kind: "ON_TRACK", daysUntilDeadline: 200 }),
      ]);
    await openAvisos();

    expect(await screen.findByText("1 contrato pede ação")).toBeOnTheScreen();
    expect(cards()).toHaveLength(1);
    expect(screen.queryByText(/CT-2026-030/)).toBeNull();
    expect(screen.queryByText(/CT-2026-031/)).toBeNull();
  });

  it("requests the contracts from the portal backend with the session credential", async () => {
    await seedSession();
    serveApp();
    await openApp();
    await findTabBar();
    await screen.findByRole("tab", { name: "Avisos (3)" });

    const calls = contractsCalls(fetchMock);
    expect(calls).toHaveLength(1);
    const [url, init] = calls[0];
    expect(url).toBe(CONTRACTS_URL);
    expect(init.method).toBe("GET");
    expect(init.headers.Authorization).toBe(`Bearer ${CREDENTIAL}`);
  });
});

describe("Contract alerts states", () => {
  it("shows only a labelled loading state while the first answer is pending", async () => {
    contractsAnswer = () => new Promise<FakeResponse>(() => undefined);
    await openAvisos();

    expect(
      await screen.findByLabelText("Carregando avisos…"),
    ).toBeOnTheScreen();
    expect(cards()).toHaveLength(0);
    expect(screen.queryByText(/pedem? ação/)).toBeNull();
    expect(screen.queryByText("Nenhum contrato pede aviso agora.")).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Tentar novamente" }),
    ).toBeNull();
  });

  it("says no contract asks for notice, with no summary", async () => {
    contractsAnswer = () => contracts([]);
    await openAvisos();

    expect(
      await screen.findByText("Nenhum contrato pede aviso agora."),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/pedem? ação/)).toBeNull();
  });

  it("shows the server error with 'Tentar novamente' when nothing is on screen", async () => {
    contractsAnswer = () => jsonResponse({ title: "Server" }, { status: 500 });
    await openAvisos();

    expect(await screen.findByText(SERVER_MESSAGE)).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Tentar novamente" }),
    ).toBeOnTheScreen();
  });

  it("treats a contract without daysUntilDeadline as a failure and shows none", async () => {
    const { daysUntilDeadline: _omitted, ...broken } = LATE_3;
    contractsAnswer = () => jsonResponse([DUE_12, broken]);
    await openAvisos();

    expect(await screen.findByText(SERVER_MESSAGE)).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Tentar novamente" }),
    ).toBeOnTheScreen();
    expect(cards()).toHaveLength(0);
  });

  it("shows the contracts of the answer after 'Tentar novamente'", async () => {
    contractsAnswer = () => jsonResponse({ title: "Server" }, { status: 500 });
    await openAvisos();
    await screen.findByText(SERVER_MESSAGE);

    contractsAnswer = () => contracts(THREE);
    await act(async () => {
      fireEvent.press(screen.getByRole("button", { name: "Tentar novamente" }));
    });

    expect(await screen.findByText("3 contratos pedem ação")).toBeOnTheScreen();
    expect(cards()).toHaveLength(3);
  });
});

describe("Refreshing the contract alerts", () => {
  it("requests the contracts again from the header and replaces them", async () => {
    await openAvisos();
    await screen.findByText("3 contratos pedem ação");
    const before = contractsCalls(fetchMock).length;

    contractsAnswer = () => contracts([LATE_3]);
    await pressRefresh();

    expect(await screen.findByText("1 contrato pede ação")).toBeOnTheScreen();
    expect(contractsCalls(fetchMock)).toHaveLength(before + 1);
    expect(screen.queryByText(/CT-2026-014/)).toBeNull();
  });

  it("keeps the refresh button disabled and busy while a request runs, and sends no second request", async () => {
    await openAvisos();
    await screen.findByText("3 contratos pedem ação");
    const before = contractsCalls(fetchMock).length;

    const release = holdContracts([LATE_3]);
    await pressRefresh();

    expect(refreshButton()).toBeDisabled();
    expect(refreshButton()).toBeBusy();
    await pressRefresh();
    expect(contractsCalls(fetchMock)).toHaveLength(before + 1);

    await release();
    expect(await screen.findByText("1 contrato pede ação")).toBeOnTheScreen();
    expect(refreshButton()).toBeEnabled();
  });

  it("requests the contracts again, in the background, when the tab returns to view", async () => {
    await openAvisos();
    await screen.findByText("3 contratos pedem ação");
    await chooseTab("Início");
    const before = contractsCalls(fetchMock).length;

    const release = holdContracts(THREE);
    await chooseTab(/^Avisos/);

    expect(contractsCalls(fetchMock)).toHaveLength(before + 1);
    expect(cards()).toHaveLength(3);
    expect(screen.queryByLabelText("Carregando avisos…")).toBeNull();
    await release();
  });

  it("keeps the contracts and shows the reason with their fetch time when a refresh gets a server error", async () => {
    await openAvisos();
    await screen.findByText("3 contratos pedem ação");

    contractsAnswer = () => jsonResponse({ title: "Server" }, { status: 500 });
    await pressRefresh();

    expect(
      await screen.findByText(
        `${SERVER_MESSAGE} Mostrando dados de 09/12/2026 às 09:00`,
      ),
    ).toBeOnTheScreen();
    expect(cards()).toHaveLength(3);
  });
});

describe("Contract alerts without connectivity", () => {
  /** Reads the contracts once online at 14:32, then "closes" the app. */
  async function fetchOnceAt14h32() {
    jest.setSystemTime(new Date(2026, 11, 9, 14, 32));
    await seedSession();
    serveApp();
    await openApp();
    await screen.findByRole("tab", { name: "Avisos (3)" });
    await cleanup();
    // A new launch: the module-level data of the first one is gone, the copy
    // stored on the device stays.
    announceSignedOut();
  }

  it("shows the last contracts with their fetch date and time when fetched today", async () => {
    await fetchOnceAt14h32();
    jest.setSystemTime(new Date(2026, 11, 9, 16, 0));
    contractsAnswer = network;
    serveApp();
    await openApp();
    await chooseTab(/^Avisos/);

    expect(
      await screen.findByText(
        "Não foi possível atualizar agora. Mostrando dados de 09/12/2026 às 14:32",
      ),
    ).toBeOnTheScreen();
    expect(cards()).toHaveLength(3);
  });

  it("announces the notice politely", async () => {
    await fetchOnceAt14h32();
    contractsAnswer = network;
    serveApp();
    await openApp();
    await chooseTab(/^Avisos/);

    let node: ReturnType<typeof screen.getByText> | null =
      await screen.findByText(
        "Não foi possível atualizar agora. Mostrando dados de 09/12/2026 às 14:32",
      );
    let live: unknown = null;
    for (; node && !live; node = node.parent) {
      live = node.props.accessibilityLiveRegion ?? null;
    }
    expect(live).toBe("polite");
  });

  it("shows the connectivity reason with 'Tentar novamente' when nothing was ever fetched", async () => {
    contractsAnswer = network;
    await openAvisos();

    expect(await screen.findByText(NETWORK_MESSAGE)).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Tentar novamente" }),
    ).toBeOnTheScreen();
  });

  it("removes the notice when connectivity returns and a refresh succeeds", async () => {
    await fetchOnceAt14h32();
    contractsAnswer = network;
    serveApp();
    await openApp();
    await chooseTab(/^Avisos/);
    await screen.findByText(
      "Não foi possível atualizar agora. Mostrando dados de 09/12/2026 às 14:32",
    );

    contractsAnswer = () => contracts([LATE_3]);
    await pressRefresh();

    expect(await screen.findByText("1 contrato pede ação")).toBeOnTheScreen();
    expect(screen.queryByText(/Mostrando dados de/)).toBeNull();
  });
});

describe("Avisos badge on a session restored without connectivity", () => {
  it("shows the count of the stored copy on Início, with the unverified-session notice", async () => {
    // A first launch reads the contracts online and leaves a copy behind.
    await seedSession();
    serveApp();
    await openApp();
    await screen.findByRole("tab", { name: "Avisos (3)" });
    await cleanup();
    announceSignedOut();

    // A new launch with no network at all: the session is restored unverified.
    serve(fetchMock, {
      "/api/v1/auth/me": network,
      "/api/v1/churn-risk": list,
      "/api/v1/contracts": network,
    });
    await openApp();

    expect(
      await screen.findByText("Não foi possível verificar sua sessão."),
    ).toBeOnTheScreen();
    expect(
      await screen.findByRole("tab", { name: "Avisos (3)" }),
    ).toBeOnTheScreen();
  });
});

describe("Session rejected while reading the contracts", () => {
  it("ends the session with the expired message and forgets credential, identity, copies and badge", async () => {
    await openAvisos();
    await screen.findByText("3 contratos pedem ação");
    const copies = (await asyncStorage.getAllKeys()).filter((key) =>
      key.startsWith("offline-data:"),
    );
    expect(copies.length).toBeGreaterThan(0);

    contractsAnswer = () =>
      jsonResponse({ title: "Unauthorized" }, { status: 401 });
    await pressRefresh();

    expect(await screen.findByText(EXPIRED)).toBeOnTheScreen();
    expect(secureStore.__data.size).toBe(0);
    expect(
      (await asyncStorage.getAllKeys()).filter((key) =>
        key.startsWith("offline-data:"),
      ),
    ).toEqual([]);

    // Signing in again: no badge until the contracts are read again.
    const release = holdContracts([LATE_3]);
    await signInAsFernanda();
    await findTabBar();
    expect(screen.getByRole("tab", { name: "Avisos" })).toBeOnTheScreen();
    expect(screen.queryByRole("tab", { name: /^Avisos \(/ })).toBeNull();
    await release();
  });
});

describe("Contract detail", () => {
  async function openLuzECia() {
    await openAvisos();
    await userEvent.press(
      await screen.findByRole("button", { name: /Contrato CT-2026-003/ }),
    );
  }

  it("opens a sheet with the contract, the customer, the kind and the rows", async () => {
    await openLuzECia();

    expect(
      await screen.findByRole("header", { name: "Contrato CT-2026-003" }),
    ).toBeOnTheScreen();
    expect(screen.getByText("Luz & Cia · C-0042")).toBeOnTheScreen();
    // The kind: once on the group heading and once on the sheet.
    expect(screen.getAllByText("Prazo de aviso vencido")).toHaveLength(2);
    expect(screen.getByText("Data limite do aviso")).toBeOnTheScreen();
    expect(screen.getByText("06/12/2026")).toBeOnTheScreen();
    expect(screen.getByText("Fim da vigência")).toBeOnTheScreen();
    expect(screen.getByText("05/01/2027")).toBeOnTheScreen();
    expect(screen.getByText("Prazo de aviso")).toBeOnTheScreen();
    expect(screen.getByText("30 dias")).toBeOnTheScreen();
    expect(screen.getByText("Renovação automática")).toBeOnTheScreen();
    expect(screen.getByText("Sim")).toBeOnTheScreen();
    expect(screen.getByText("Tem aditivo")).toBeOnTheScreen();
    expect(screen.getByText("Não")).toBeOnTheScreen();
  });

  it("closes with 'Fechar' and leaves Avisos with the same contracts", async () => {
    await openLuzECia();
    await screen.findByRole("header", { name: "Contrato CT-2026-003" });

    const close = screen.getAllByRole("button", { name: "Fechar" });
    await userEvent.press(close[close.length - 1]);

    await waitFor(() =>
      expect(
        screen.queryByRole("header", { name: "Contrato CT-2026-003" }),
      ).toBeNull(),
    );
    expect(cards()).toHaveLength(3);
    expect(screen.getByRole("tab", { name: /^Avisos/ })).toBeSelected();
  });

  it("closes with the system back action and keeps the Avisos tab selected", async () => {
    await openLuzECia();
    const title = await screen.findByRole("header", {
      name: "Contrato CT-2026-003",
    });

    await act(async () => {
      fireEvent(title, "requestClose");
    });

    await waitFor(() =>
      expect(
        screen.queryByRole("header", { name: "Contrato CT-2026-003" }),
      ).toBeNull(),
    );
    expect(screen.getByRole("tab", { name: /^Avisos/ })).toBeSelected();
    expect(cards()).toHaveLength(3);
  });
});

describe("Orders in finance are unavailable", () => {
  it("shows the block below the contracts", async () => {
    await openAvisos();
    await screen.findByText("3 contratos pedem ação");

    expect(screen.getByText("Pedidos no financeiro")).toBeOnTheScreen();
    expect(screen.getByText(ORDERS_NOTICE)).toBeOnTheScreen();
  });

  it("shows the block when no contract asks for action", async () => {
    contractsAnswer = () => contracts([]);
    await openAvisos();

    expect(
      await screen.findByText("Nenhum contrato pede aviso agora."),
    ).toBeOnTheScreen();
    expect(screen.getByText("Pedidos no financeiro")).toBeOnTheScreen();
    expect(screen.getByText(ORDERS_NOTICE)).toBeOnTheScreen();
  });
});

describe("Avisos badge", () => {
  it("shows the count on the tab, and in its name, after signing in and before Avisos is opened", async () => {
    serveApp();
    await openApp();
    await signInAsFernanda();
    await findTabBar();

    const tab = await screen.findByRole("tab", { name: "Avisos (3)" });
    expect(within(tab).getByText("3")).toBeOnTheScreen();
    expect(screen.getByRole("tab", { name: "Início" })).toBeSelected();
  });

  it("follows a refresh of Avisos", async () => {
    await openAvisos();
    await screen.findByRole("tab", { name: "Avisos (3)" });

    contractsAnswer = () => contracts([LATE_3]);
    await pressRefresh();

    expect(
      await screen.findByRole("tab", { name: "Avisos (1)" }),
    ).toBeOnTheScreen();
  });

  it("shows no badge when no contract asks for action", async () => {
    contractsAnswer = () => contracts([]);
    await seedSession();
    serveApp();
    await openApp();
    await findTabBar();
    await waitFor(() => expect(contractsCalls(fetchMock)).toHaveLength(1));

    const tab = screen.getByRole("tab", { name: "Avisos" });
    expect(within(tab).queryByText("0")).toBeNull();
  });

  it("never shows the old count after signing out, and shows the new one once the contracts are read", async () => {
    await seedSession();
    serveApp();
    await openApp();
    await screen.findByRole("tab", { name: "Avisos (3)" });
    await signOutFromProfileCard();
    await screen.findByLabelText("E-mail");

    const release = holdContracts([LATE_3]);
    await signInAsFernanda();
    await findTabBar();

    expect(screen.queryByRole("tab", { name: "Avisos (3)" })).toBeNull();
    expect(screen.getByRole("tab", { name: "Avisos" })).toBeOnTheScreen();
    await release();
    expect(
      await screen.findByRole("tab", { name: "Avisos (1)" }),
    ).toBeOnTheScreen();
  });
});
