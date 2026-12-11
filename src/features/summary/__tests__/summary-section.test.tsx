import { type FakeResponse, jsonResponse, mockFetch } from "@test/mocks/http";
import { act, fireEvent, screen, within } from "@test/render";
import {
  findTabBar,
  me,
  openApp,
  profileButton,
  seedSession,
  serve,
  signOutFromProfileCard,
} from "@test/signed-in-app";
import {
  fireGestureHandler,
  getByGestureTestId,
} from "react-native-gesture-handler/jest-utils";

import { announceSignedOut } from "@/services/session";

const fetchMock = mockFetch();

const SUMMARY_URL = "http://api.test/api/v1/dashboard/summary";
const WEEK_URL = "http://api.test/api/v1/dashboard/weekly-revenue";
const EXPIRED = "Sua sessão expirou. Entre novamente.";
const LOAD_ERROR = "Não foi possível carregar os números da semana.";

type Seller = { name: string; cents: number };

function week(
  weekStart: string,
  totalCents: number,
  changePct: number | null = null,
  sellers: Seller[] = [],
) {
  const end = new Date(`${weekStart}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 6);
  return {
    weekStart,
    weekEnd: end.toISOString().slice(0, 10),
    totalCents,
    previousWeekCents: 0,
    changePct,
    bySeller: sellers.map(({ name, cents }, i) => ({
      sellerId: `seller-${i}`,
      sellerName: name,
      revenueCents: cents,
      sharePct: 50,
    })),
  };
}

const SELLERS: Seller[] = [
  { name: "Patrícia Lins", cents: 9_991_400 },
  { name: "Juliana Freitas", cents: 9_896_600 },
];

function summary(
  revenue = week("2026-11-16", 38_561_427, -25.3, SELLERS),
  overdue = { customerCount: 9, totalOverdueCents: 7_023_315 },
  churnRisk = { highCount: 3, mediumCount: 4 },
) {
  return { revenue, overdue, churnRisk };
}

type Answer = (url: URL) => FakeResponse | Promise<FakeResponse>;
let summaryAnswer: Answer;
let weekAnswer: Answer;

const network: Answer = () => {
  throw new TypeError("Network request failed");
};

function serveHome() {
  serve(fetchMock, {
    "/api/v1/auth/me": me,
    "/api/v1/dashboard/summary": (url) => summaryAnswer(url),
    "/api/v1/dashboard/weekly-revenue": (url) => weekAnswer(url),
  });
}

async function openHome() {
  await seedSession();
  serveHome();
  await openApp();
  await findTabBar();
}

/** Opens the home and waits for the summary to be on screen. */
async function openLoadedHome() {
  await openHome();
  await screen.findByText("Por vendedor");
}

const callsTo = (url: string) =>
  fetchMock.mock.calls.filter(([called]) => String(called).startsWith(url));

const refreshButton = () => screen.getByRole("button", { name: "Atualizar" });

async function pressRefresh() {
  await act(async () => {
    fireEvent.press(refreshButton());
  });
}

async function pullToRefresh() {
  await act(async () => {
    fireGestureHandler(getByGestureTestId("pull-refresh"), [
      { translationY: 40 },
      { translationY: 100 },
    ]);
  });
  await act(async () => {
    await jest.advanceTimersByTimeAsync(500);
  });
}

async function chooseTab(name: string) {
  await act(async () => {
    fireEvent.press(await screen.findByRole("tab", { name }));
  });
}

async function previousWeek() {
  await act(async () => {
    fireEvent.press(screen.getByRole("button", { name: "Semana anterior" }));
  });
}

beforeEach(() => {
  jest.useFakeTimers({ advanceTimers: true });
  jest.setSystemTime(new Date(2026, 11, 9, 9, 0));
  // Module-level session data (the tabs keep it while a session lasts) must not
  // leak from one test into the next.
  announceSignedOut();
  summaryAnswer = () => jsonResponse(summary());
  weekAnswer = (url) =>
    jsonResponse(week(url.searchParams.get("weekStart") ?? "", 0));
});

afterEach(() => {
  jest.useRealTimers();
});

describe("Início content", () => {
  it("shows the revenue, its variation, the overdue and risk counts, the sellers and the time of the data", async () => {
    await openLoadedHome();

    expect(screen.getByLabelText("R$ 385.614,27")).toBeOnTheScreen();
    expect(screen.getByText("-25,3%")).toBeOnTheScreen();
    expect(screen.getByText("vs semana anterior")).toBeOnTheScreen();
    expect(
      screen.getByLabelText("Em atraso: 9 clientes, R$ 70.233,15 vencidos"),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Em risco: 3 alto, 4 médio" }),
    ).toBeOnTheScreen();
    expect(screen.getByText("Por vendedor")).toBeOnTheScreen();
    expect(
      screen.getByLabelText("Patrícia Lins: R$ 99.914,00"),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText("Juliana Freitas: R$ 98.966,00"),
    ).toBeOnTheScreen();
    expect(screen.getByText("Atualizado às 09:00")).toBeOnTheScreen();
  });

  it("requests the summary with the session credential", async () => {
    await openLoadedHome();

    const [, init] = callsTo(SUMMARY_URL)[0];
    expect(init.method).toBe("GET");
    expect(init.headers.Authorization).toMatch(/^Bearer /);
  });

  it("says there is no baseline when the previous week had no revenue", async () => {
    summaryAnswer = () =>
      jsonResponse(summary(week("2026-11-16", 38_561_427, null)));
    await openLoadedHome();

    expect(screen.getByText("Sem base na semana anterior")).toBeOnTheScreen();
    expect(screen.queryByText(/NaN/)).toBeNull();
    expect(
      screen.getByText("Nenhum faturamento registrado nesta semana."),
    ).toBeOnTheScreen();
  });

  it("shows a rise with a plus sign", async () => {
    summaryAnswer = () =>
      jsonResponse(summary(week("2026-11-16", 38_561_427, 20, SELLERS)));
    await openLoadedHome();

    expect(screen.getByText("+20,0%")).toBeOnTheScreen();
    expect(screen.getByText("vs semana anterior")).toBeOnTheScreen();
  });

  it("says the revenue is equal to the previous week's instead of a percentage", async () => {
    summaryAnswer = () =>
      jsonResponse(summary(week("2026-11-16", 38_561_427, 0, SELLERS)));
    await openLoadedHome();

    expect(screen.getByText("Igual à semana anterior")).toBeOnTheScreen();
    expect(screen.queryByText("vs semana anterior")).toBeNull();
  });

  it("shows a labelled loading state while the first answer is pending", async () => {
    summaryAnswer = () => new Promise<FakeResponse>(() => undefined);
    await openHome();

    expect(
      await screen.findByLabelText("Carregando os números da semana…"),
    ).toBeOnTheScreen();
    expect(screen.queryByLabelText("R$ 385.614,27")).toBeNull();
  });

  it("shows the load error with a retry when the first load fails with nothing saved", async () => {
    summaryAnswer = () => jsonResponse({ message: "boom" }, { status: 500 });
    await openHome();

    expect(await screen.findByText(LOAD_ERROR)).toBeOnTheScreen();

    summaryAnswer = () => jsonResponse(summary());
    await act(async () => {
      fireEvent.press(screen.getByRole("button", { name: "Tentar novamente" }));
    });

    expect(await screen.findByLabelText("R$ 385.614,27")).toBeOnTheScreen();
  });

  it("treats a body outside the contract as a failed load", async () => {
    summaryAnswer = () => jsonResponse({ revenue: null });
    await openHome();

    expect(await screen.findByText(LOAD_ERROR)).toBeOnTheScreen();
  });

  it("goes back to the sign-in with the expiration notice when the summary answers 401", async () => {
    summaryAnswer = () => jsonResponse({}, { status: 401 });
    await seedSession();
    serveHome();
    await openApp();

    expect(await screen.findByText(EXPIRED)).toBeOnTheScreen();
    expect(screen.getByLabelText("E-mail")).toBeOnTheScreen();
  });
});

describe("Início refresh", () => {
  it("shows the new numbers and asks the portal again when Atualizar is pressed", async () => {
    await openLoadedHome();
    summaryAnswer = () =>
      jsonResponse(
        summary(week("2026-11-16", 42_000_000, 20, SELLERS), {
          customerCount: 5,
          totalOverdueCents: 1_250_000,
        }),
      );

    await pressRefresh();

    expect(await screen.findByLabelText("R$ 420.000,00")).toBeOnTheScreen();
    expect(callsTo(SUMMARY_URL)).toHaveLength(2);
    expect(callsTo(SUMMARY_URL)[1][0]).toBe(SUMMARY_URL);
    expect(callsTo(SUMMARY_URL)[1][1].headers.Authorization).toMatch(
      /^Bearer /,
    );
  });

  it("marks the button busy and sends no second request while one is in flight", async () => {
    await openLoadedHome();
    summaryAnswer = () => new Promise<FakeResponse>(() => undefined);

    await pressRefresh();
    expect(
      screen.getByRole("button", { name: "Atualizar", busy: true }),
    ).toBeOnTheScreen();
    await pressRefresh();

    expect(callsTo(SUMMARY_URL)).toHaveLength(2);
  });

  it("keeps the data and says it could not update when the refresh fails with a server error", async () => {
    await openLoadedHome();
    summaryAnswer = () => jsonResponse({ message: "boom" }, { status: 500 });

    await pressRefresh();

    expect(
      await screen.findByText(
        "Não foi possível atualizar agora. Tente novamente.",
      ),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText("R$ 385.614,27")).toBeOnTheScreen();
  });

  it("keeps the saved numbers and says when they are from when the network fails", async () => {
    await openLoadedHome();
    summaryAnswer = network;

    await pressRefresh();

    expect(
      await screen.findByText(
        "Não foi possível atualizar agora. Mostrando dados de 09/12/2026 às 09:00",
      ),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText("R$ 385.614,27")).toBeOnTheScreen();
    // The notice already says when: the status line does not repeat it.
    expect(screen.queryByText(/^Atualizado/)).toBeNull();
  });

  it("refreshes when the home is pulled down with the plug", async () => {
    await openLoadedHome();
    summaryAnswer = () =>
      jsonResponse(summary(week("2026-11-16", 42_000_000, 20, SELLERS)));

    await pullToRefresh();

    expect(await screen.findByLabelText("R$ 420.000,00")).toBeOnTheScreen();
    expect(callsTo(SUMMARY_URL)).toHaveLength(2);
  });

  it("has no system refresh control", async () => {
    await openLoadedHome();

    expect(
      screen.getByTestId("home-scroll-content").props.refreshControl,
    ).toBeUndefined();
  });
});

describe("Início in the app frame", () => {
  it("shows the title and the Início tab in the frame and no bar of its own", async () => {
    await openLoadedHome();

    expect(screen.getByRole("header", { name: "Início" })).toBeOnTheScreen();
    expect(
      screen.getByRole("tab", { name: "Início", selected: true }),
    ).toBeOnTheScreen();
    expect(profileButton()).toBeOnTheScreen();
    expect(
      within(screen.getByTestId("home-scroll-content")).queryByRole("button", {
        name: "Sair",
      }),
    ).toBeNull();
  });

  it("signs out from the profile card", async () => {
    await openLoadedHome();

    await signOutFromProfileCard();

    expect(await screen.findByLabelText("E-mail")).toBeOnTheScreen();
    expect(screen.queryByLabelText("R$ 385.614,27")).toBeNull();
  });

  it("opens Risco from the risk card", async () => {
    await openLoadedHome();

    await act(async () => {
      fireEvent.press(
        screen.getByRole("button", { name: "Em risco: 3 alto, 4 médio" }),
      );
    });

    expect(
      await screen.findByRole("tab", { name: "Risco", selected: true }),
    ).toBeOnTheScreen();
  });

  it("does not leave Início when the overdue card is pressed", async () => {
    await openLoadedHome();

    await act(async () => {
      fireEvent.press(screen.getByLabelText(/^Em atraso: 9 clientes/));
    });

    expect(
      screen.getByRole("tab", { name: "Início", selected: true }),
    ).toBeOnTheScreen();
  });
});

describe("Início weeks", () => {
  const PAST = week("2026-11-09", 24_000_000, 20, [
    { name: "Carla Menezes", cents: 24_000_000 },
  ]);

  beforeEach(() => {
    weekAnswer = (url) =>
      jsonResponse(
        url.searchParams.get("weekStart") === "2026-11-09"
          ? PAST
          : week(url.searchParams.get("weekStart") ?? "", 0),
      );
  });

  it("starts on the current week with the next arrow off", async () => {
    await openLoadedHome();

    expect(screen.getByText("16 a 22/11")).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Próxima semana" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Semana anterior" }),
    ).toBeEnabled();
  });

  it("gives the arrows a touch target of 44 points", async () => {
    await openLoadedHome();

    for (const name of ["Semana anterior", "Próxima semana"]) {
      const style = screen.getByRole("button", { name }).props.style;
      const flat = Object.assign({}, ...[style].flat(3).filter(Boolean));
      expect(flat.minHeight ?? flat.height).toBeGreaterThanOrEqual(44);
      expect(flat.minWidth ?? flat.width).toBeGreaterThanOrEqual(44);
    }
  });

  it("shows the real revenue and sellers of the previous week, with the current indicators line and the link back", async () => {
    await openLoadedHome();

    await previousWeek();

    expect(await screen.findByLabelText("R$ 240.000,00")).toBeOnTheScreen();
    expect(screen.getByText("09 a 15/11")).toBeOnTheScreen();
    expect(screen.getByText("+20,0%")).toBeOnTheScreen();
    expect(
      screen.getByLabelText("Carla Menezes: R$ 240.000,00"),
    ).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Patrícia Lins/)).toBeNull();
    expect(screen.getByText(/Indicadores atuais/)).toBeOnTheScreen();
    // The counts stay today's.
    expect(
      screen.getByRole("button", { name: "Em risco: 3 alto, 4 médio" }),
    ).toBeOnTheScreen();
    const requests = callsTo(WEEK_URL).map(([url]) => String(url));
    expect(requests).toContain(`${WEEK_URL}?weekStart=2026-11-09`);
  });

  it("disables the arrows while the week loads", async () => {
    await openLoadedHome();
    weekAnswer = () => new Promise<FakeResponse>(() => undefined);

    await previousWeek();

    expect(
      screen.getByRole("button", { name: "Semana anterior" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Próxima semana" }),
    ).toBeDisabled();
  });

  it("returns to the current week from the Semana atual link, which then disappears", async () => {
    await openLoadedHome();
    await previousWeek();
    await screen.findByLabelText("R$ 240.000,00");

    await act(async () => {
      fireEvent.press(screen.getByRole("button", { name: "Semana atual" }));
    });

    expect(await screen.findByLabelText("R$ 385.614,27")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Semana atual" })).toBeNull();
    expect(screen.queryByText(/Indicadores atuais/)).toBeNull();
  });

  it("returns to the current week when the Início tab is pressed on a past week", async () => {
    await openLoadedHome();
    await previousWeek();
    await screen.findByLabelText("R$ 240.000,00");

    await chooseTab("Início");

    expect(await screen.findByLabelText("R$ 385.614,27")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Semana atual" })).toBeNull();
  });

  it("returns to the current week when the manager comes back to Início from another tab", async () => {
    await openLoadedHome();
    await previousWeek();
    await screen.findByLabelText("R$ 240.000,00");

    await chooseTab("Risco");
    await chooseTab("Início");

    expect(await screen.findByLabelText("R$ 385.614,27")).toBeOnTheScreen();
  });

  it("offers a retry when a past week is unavailable offline and shows its saved copy once it is back", async () => {
    // The history leaves nothing saved for the other weeks.
    weekAnswer = (url) =>
      url.searchParams.get("weekStart") === "2026-11-09"
        ? jsonResponse(PAST)
        : jsonResponse({ message: "boom" }, { status: 500 });
    await openLoadedHome();
    await previousWeek();
    await screen.findByLabelText("R$ 240.000,00");
    weekAnswer = network;

    await previousWeek();

    expect(
      await screen.findByRole("button", { name: "Tentar novamente" }),
    ).toBeOnTheScreen();
    expect(screen.queryByLabelText("R$ 385.614,27")).toBeNull();
    expect(screen.queryByLabelText("R$ 240.000,00")).toBeNull();

    await act(async () => {
      fireEvent.press(screen.getByRole("button", { name: "Próxima semana" }));
    });

    expect(await screen.findByLabelText("R$ 240.000,00")).toBeOnTheScreen();
    expect(
      screen.getByText(
        "Não foi possível atualizar agora. Mostrando dados de 09/12/2026 às 09:00",
      ),
    ).toBeOnTheScreen();
  });
});
