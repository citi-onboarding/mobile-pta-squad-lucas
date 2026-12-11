import { type FakeResponse, jsonResponse, mockFetch } from "@test/mocks/http";
import { act, fireEvent, screen, userEvent, waitFor } from "@test/render";
import {
  contracts,
  findTabBar,
  signInAsFernanda,
  signOutFromProfileCard,
  login,
  me,
  openApp,
  seedSession,
  serve,
} from "@test/signed-in-app";

import { announceSignedOut } from "@/services/session";

const fetchMock = mockFetch();

const SERVER_MESSAGE =
  "O servidor não conseguiu responder corretamente. Tente novamente em instantes.";

// Local date parts, so the expected texts hold in any time zone.
const CALCULATED_ON_7_DEC = new Date(2026, 11, 7, 6, 0).toISOString();
const CONTACTED_ON_1_DEC = new Date(2026, 11, 1, 10, 0).toISOString();

type Band = "HIGH" | "MEDIUM";

type Overrides = {
  band?: Band;
  customerCode?: unknown;
  segment?: unknown;
  revenue12mCents?: unknown;
  contact?: unknown;
  seller?: { id: string; name: string } | null;
  mainReason?: string;
  lastPurchaseDate?: string | null;
  probability?: number;
};

function risk(customerName: string, overrides: Overrides = {}) {
  const { band = "HIGH", ...rest } = overrides;
  return {
    customerId: `id-${customerName}`,
    customerCode: `C-${customerName}`,
    customerName,
    segment: "Varejo",
    seller: { id: "s-1", name: "Patrícia Lima" },
    band,
    probability: band === "HIGH" ? 0.9 : 0.5,
    mainReason: "Não compra há 75 dias",
    calculatedAt: CALCULATED_ON_7_DEC,
    lastPurchaseDate: "2026-09-23",
    revenue12mCents: 1_234_500,
    contact: null,
    ...rest,
  };
}

function riskList(items: unknown[]) {
  return {
    items,
    sellers: [],
    segments: [],
    calculatedAt: CALCULATED_ON_7_DEC,
  };
}

// Two high and three medium, as the "Counts of each option" scenario.
const FIVE = riskList([
  risk("Elétrica Boa Viagem"),
  risk("Casa das Lâmpadas", { band: "MEDIUM" }),
  risk("Iluminação Recife"),
  risk("Ótica Santo Amaro", { band: "MEDIUM" }),
  risk("Lustres do Porto", { band: "MEDIUM" }),
]);
const HIGH_NAMES = ["Elétrica Boa Viagem", "Iluminação Recife"];
const MEDIUM_NAMES = [
  "Casa das Lâmpadas",
  "Ótica Santo Amaro",
  "Lustres do Porto",
];

type Answer = () => FakeResponse | Promise<FakeResponse>;
let riskAnswer: Answer;

function serveApp() {
  serve(fetchMock, {
    "/api/v1/auth/login": login,
    "/api/v1/auth/me": me,
    "/api/v1/churn-risk": () => riskAnswer(),
    "/api/v1/contracts": () => contracts(),
  });
}

async function openRisco() {
  await seedSession();
  serveApp();
  await openApp();
  await act(async () => {
    fireEvent.press(await screen.findByRole("tab", { name: "Risco" }));
  });
}

const FILTER_NAME = /^(Todos|Alto|Médio): \d+$/;
const filterOptions = () => screen.queryAllByRole("tab", { name: FILTER_NAME });
const nameOf = (node: { props: Record<string, unknown> }) =>
  (node.props["aria-label"] ?? node.props.accessibilityLabel) as string;

async function chooseBand(name: RegExp) {
  await userEvent.press(await screen.findByRole("tab", { name }));
  // The list follows the filter after a short fade (90 ms out, then in).
  await act(async () => {
    await jest.advanceTimersByTimeAsync(400);
  });
}

function expectShown(names: string[]) {
  for (const name of names) expect(screen.getByText(name)).toBeOnTheScreen();
}

function expectNotShown(names: string[]) {
  for (const name of names) expect(screen.queryByText(name)).toBeNull();
}

const count = (text: string | RegExp) => screen.queryAllByText(text).length;

async function openCustomer(name: string) {
  await userEvent.press(
    await screen.findByRole("button", { name: new RegExp(name) }),
  );
}

const sheetTitle = (name: string) => screen.queryByRole("header", { name });

async function closeWithFechar() {
  const close = screen.getAllByRole("button", { name: "Fechar" });
  await userEvent.press(close[close.length - 1]);
}

beforeEach(() => {
  jest.useFakeTimers({ advanceTimers: true });
  // The last list of a session is kept per query while the session lasts; a new
  // test starts a new session.
  announceSignedOut();
  jest.setSystemTime(new Date(2026, 11, 8, 9, 0));
  riskAnswer = () => jsonResponse(FIVE);
});

afterEach(() => {
  jest.useRealTimers();
});

describe("Band filter", () => {
  it("offers Todos, Alto and Médio, each with its count, with Todos selected", async () => {
    await openRisco();

    await screen.findByText("Elétrica Boa Viagem");
    expect(filterOptions().map(nameOf)).toEqual([
      "Todos: 5",
      "Alto: 2",
      "Médio: 3",
    ]);
    expect(screen.getByRole("tab", { name: "Todos: 5" })).toBeSelected();
    expect(screen.getByRole("tab", { name: "Alto: 2" })).not.toBeSelected();
  });

  it("shows only the high-risk customers, in the order received, when Alto is chosen", async () => {
    await openRisco();
    await screen.findByText("Elétrica Boa Viagem");

    await chooseBand(/^Alto: 2$/);

    expectShown(HIGH_NAMES);
    expectNotShown(MEDIUM_NAMES);
    expect(screen.getByRole("tab", { name: "Alto: 2" })).toBeSelected();
    const order = screen
      .getAllByText(/Elétrica Boa Viagem|Iluminação Recife/)
      .map((node) => node.props.children);
    expect(order).toEqual(HIGH_NAMES);
  });

  it("shows only the medium-risk customers when Médio is chosen", async () => {
    await openRisco();
    await screen.findByText("Elétrica Boa Viagem");

    await chooseBand(/^Médio: 3$/);

    expectShown(MEDIUM_NAMES);
    expectNotShown(HIGH_NAMES);
  });

  it("keeps the chosen band when the list is refreshed", async () => {
    await openRisco();
    await screen.findByText("Elétrica Boa Viagem");
    await chooseBand(/^Médio: 3$/);

    riskAnswer = () =>
      jsonResponse(
        riskList([
          risk("Reatores Norte", { band: "MEDIUM" }),
          risk("Painéis Sul"),
        ]),
      );
    await act(async () => {
      fireEvent.press(screen.getByRole("button", { name: "Atualizar lista" }));
    });

    expect(await screen.findByText("Reatores Norte")).toBeOnTheScreen();
    expect(screen.getByRole("tab", { name: "Médio: 1" })).toBeSelected();
    expectNotShown(["Painéis Sul", ...MEDIUM_NAMES]);
  });

  it("keeps the chosen band when the tab returns to view", async () => {
    await openRisco();
    await screen.findByText("Elétrica Boa Viagem");
    await chooseBand(/^Alto: 2$/);

    await act(async () => {
      fireEvent.press(screen.getByRole("tab", { name: "Início" }));
    });
    await act(async () => {
      fireEvent.press(screen.getByRole("tab", { name: "Risco" }));
    });

    expect(screen.getByRole("tab", { name: "Alto: 2" })).toBeSelected();
    expectNotShown(MEDIUM_NAMES);
  });

  it("says so, and shows Médio with 0, when the chosen band has no customer", async () => {
    riskAnswer = () => jsonResponse(riskList([risk("Elétrica Boa Viagem")]));
    await openRisco();
    await screen.findByText("Elétrica Boa Viagem");

    await chooseBand(/^Médio: 0$/);

    expect(
      await screen.findByText("Nenhum cliente em risco médio."),
    ).toBeOnTheScreen();
    expect(screen.getByRole("tab", { name: "Médio: 0" })).toBeSelected();
  });

  it("says no customer is at high risk when Alto has none", async () => {
    riskAnswer = () =>
      jsonResponse(riskList([risk("Casa das Lâmpadas", { band: "MEDIUM" })]));
    await openRisco();
    await screen.findByText("Casa das Lâmpadas");

    await chooseBand(/^Alto: 0$/);

    expect(
      await screen.findByText("Nenhum cliente em risco alto."),
    ).toBeOnTheScreen();
  });

  it("shows no filter when no customer is at high or medium risk", async () => {
    riskAnswer = () => jsonResponse(riskList([]));
    await openRisco();

    expect(
      await screen.findByText("Nenhum cliente em risco alto ou médio."),
    ).toBeOnTheScreen();
    expect(filterOptions()).toHaveLength(0);
  });

  it("shows no filter while loading", async () => {
    riskAnswer = () => new Promise<FakeResponse>(() => undefined);
    await openRisco();

    expect(
      await screen.findByLabelText("Carregando clientes em risco…"),
    ).toBeOnTheScreen();
    expect(filterOptions()).toHaveLength(0);
  });

  it("shows no filter on the error screen", async () => {
    riskAnswer = () => jsonResponse({ title: "Server" }, { status: 500 });
    await openRisco();

    expect(await screen.findByText(SERVER_MESSAGE)).toBeOnTheScreen();
    expect(filterOptions()).toHaveLength(0);
  });
});

describe("Band filter in a new session", () => {
  it("starts on Todos again after signing out and in", async () => {
    await openRisco();
    await screen.findByText("Elétrica Boa Viagem");
    await chooseBand(/^Alto: 2$/);
    expect(screen.getByRole("tab", { name: "Alto: 2" })).toBeSelected();

    await signOutFromProfileCard();
    await screen.findByLabelText("E-mail");
    await signInAsFernanda();
    await findTabBar();
    await act(async () => {
      fireEvent.press(screen.getByRole("tab", { name: "Risco" }));
    });
    await screen.findByText("Elétrica Boa Viagem");

    expect(screen.getByRole("tab", { name: "Todos: 5" })).toBeSelected();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(400);
    });
    expectShown([...HIGH_NAMES, ...MEDIUM_NAMES]);
  });
});

describe("Customer detail", () => {
  const FULL = risk("Elétrica Boa Viagem", {
    customerCode: "C-0107",
    segment: "Varejo",
    band: "HIGH",
    mainReason: "Não compra há 75 dias",
    seller: { id: "s-1", name: "Patrícia Lima" },
    lastPurchaseDate: "2026-09-23",
    revenue12mCents: 18_432_050,
    contact: {
      contactedAt: CONTACTED_ON_1_DEC,
      recordedBy: { name: "Lucas Andrade" },
    },
  });

  it("makes each customer a button with a hint that it opens the details", async () => {
    riskAnswer = () => jsonResponse(riskList([FULL]));
    await openRisco();

    const card = await screen.findByRole("button", {
      name: /Elétrica Boa Viagem/,
    });
    expect(
      card.props.accessibilityHint ?? card.props["aria-description"],
    ).toEqual(expect.stringMatching(/\S/));
  });

  it("names each card with all its visible text", async () => {
    riskAnswer = () => jsonResponse(riskList([FULL]));
    await openRisco();

    expect(
      await screen.findByRole("button", {
        name: "Elétrica Boa Viagem. Risco alto. Não compra há 75 dias. Patrícia Lima. Última compra em 23/09/2026",
      }),
    ).toBeOnTheScreen();
  });

  it("opens a sheet with every fact the portal returned", async () => {
    riskAnswer = () => jsonResponse(riskList([FULL]));
    await openRisco();
    await screen.findByText("Elétrica Boa Viagem");
    const bandBefore = count("Risco alto");
    const reasonBefore = count("Não compra há 75 dias");
    const sellerBefore = count("Patrícia Lima");

    await openCustomer("Elétrica Boa Viagem");

    expect(
      await screen.findByRole("header", { name: "Elétrica Boa Viagem" }),
    ).toBeOnTheScreen();
    expect(screen.getByText("Código C-0107 · Varejo")).toBeOnTheScreen();
    // Band, reason and seller are on the card and now on the sheet too.
    expect(count("Risco alto")).toBe(bandBefore + 1);
    expect(count("Não compra há 75 dias")).toBe(reasonBefore + 1);
    expect(count("Patrícia Lima")).toBe(sellerBefore + 1);
    expect(screen.getByText("Vendedor")).toBeOnTheScreen();
    expect(screen.getByText("Última compra")).toBeOnTheScreen();
    expect(screen.getByText("23/09/2026")).toBeOnTheScreen();
    expect(screen.getByText("Faturamento em 12 meses")).toBeOnTheScreen();
    expect(screen.getByText("R$ 184.320,50")).toBeOnTheScreen();
    expect(screen.getByText("Último contato")).toBeOnTheScreen();
    expect(screen.getByText("01/12/2026, por Lucas Andrade")).toBeOnTheScreen();
    expect(screen.getByText("Risco calculado em")).toBeOnTheScreen();
    expect(screen.getByText("07/12/2026")).toBeOnTheScreen();
  });

  it("shows the absences, and no code, segment or revenue, for a customer without them", async () => {
    const bare = risk("Elétrica Boa Viagem", {
      lastPurchaseDate: null,
      contact: null,
    });
    // The portal returned none of the extra fields.
    const {
      customerCode: _code,
      segment: _segment,
      revenue12mCents: _revenue,
      ...withoutExtras
    } = bare;
    riskAnswer = () => jsonResponse(riskList([withoutExtras]));
    await openRisco();
    await screen.findByText("Elétrica Boa Viagem");

    await openCustomer("Elétrica Boa Viagem");

    expect(
      await screen.findByRole("header", { name: "Elétrica Boa Viagem" }),
    ).toBeOnTheScreen();
    expect(screen.getByText("Última compra")).toBeOnTheScreen();
    expect(screen.getByText("Nenhuma")).toBeOnTheScreen();
    expect(screen.getByText("Último contato")).toBeOnTheScreen();
    expect(screen.getByText("Nenhum registrado")).toBeOnTheScreen();
    expect(screen.queryByText(/^Código /)).toBeNull();
    expect(screen.queryByText("Faturamento em 12 meses")).toBeNull();
  });

  it("does not fail the list for an odd extra field, and leaves that row out", async () => {
    riskAnswer = () =>
      jsonResponse(riskList([{ ...FULL, revenue12mCents: "muito" }]));
    await openRisco();

    expect(await screen.findByText("Elétrica Boa Viagem")).toBeOnTheScreen();
    expect(screen.queryByText(SERVER_MESSAGE)).toBeNull();

    await openCustomer("Elétrica Boa Viagem");

    expect(
      await screen.findByRole("header", { name: "Elétrica Boa Viagem" }),
    ).toBeOnTheScreen();
    expect(screen.queryByText("Faturamento em 12 meses")).toBeNull();
    expect(screen.getByText("Código C-0107 · Varejo")).toBeOnTheScreen();
  });

  it("never shows the churn probability, in the list or in the sheet", async () => {
    riskAnswer = () => jsonResponse(riskList([{ ...FULL, probability: 0.9 }]));
    await openRisco();
    await screen.findByText("Elétrica Boa Viagem");
    const probability = /90\s*%|0[.,]9\b|probabilidade/i;
    expect(screen.queryByText(probability)).toBeNull();

    await openCustomer("Elétrica Boa Viagem");

    await screen.findByRole("header", { name: "Elétrica Boa Viagem" });
    expect(screen.queryByText(probability)).toBeNull();
  });

  it("closes with 'Fechar' and leaves the list, its filter and its band as they were", async () => {
    await openRisco();
    await screen.findByText("Elétrica Boa Viagem");
    await chooseBand(/^Alto: 2$/);
    await openCustomer("Elétrica Boa Viagem");
    await screen.findByRole("header", { name: "Elétrica Boa Viagem" });

    await closeWithFechar();

    await waitFor(() => expect(sheetTitle("Elétrica Boa Viagem")).toBeNull());
    expectShown(HIGH_NAMES);
    expectNotShown(MEDIUM_NAMES);
    expect(screen.getByRole("tab", { name: "Alto: 2" })).toBeSelected();
  });

  it("closes with the system back action and keeps the Risco tab selected", async () => {
    await openRisco();
    await screen.findByText("Elétrica Boa Viagem");
    await openCustomer("Elétrica Boa Viagem");
    const title = await screen.findByRole("header", {
      name: "Elétrica Boa Viagem",
    });

    await act(async () => {
      fireEvent(title, "requestClose");
    });

    await waitFor(() => expect(sheetTitle("Elétrica Boa Viagem")).toBeNull());
    expect(screen.getByRole("tab", { name: "Risco" })).toBeSelected();
  });
});
