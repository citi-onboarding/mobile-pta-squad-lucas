import { type FakeResponse, jsonResponse, mockFetch } from "@test/mocks/http";
import { act, fireEvent, screen, waitFor } from "@test/render";
import {
  findTabBar,
  me,
  openApp,
  seedSession,
  serve,
} from "@test/signed-in-app";
import {
  fireGestureHandler,
  getByGestureTestId,
} from "react-native-gesture-handler/jest-utils";

import { announceSignedOut } from "@/services/session";

const fetchMock = mockFetch();

const CURRENT = "2026-11-16";
const EXPIRED = "Sua sessão expirou. Entre novamente.";

function week(weekStart: string, totalCents: number) {
  const end = new Date(`${weekStart}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 6);
  return {
    weekStart,
    weekEnd: end.toISOString().slice(0, 10),
    totalCents,
    previousWeekCents: 0,
    changePct: null,
    bySeller: [],
  };
}

type Answer = (weekStart: string) => FakeResponse | Promise<FakeResponse>;

/** Opens the home with the history answered by `history`, by `weekStart`. */
async function openHome(history: Answer, { waitForFrame = true } = {}) {
  await seedSession();
  serve(fetchMock, {
    "/api/v1/auth/me": me,
    "/api/v1/dashboard/summary": () =>
      jsonResponse({
        revenue: week(CURRENT, 38_561_427),
        overdue: { customerCount: 0, totalOverdueCents: 0 },
        churnRisk: { highCount: 0, mediumCount: 0 },
      }),
    "/api/v1/dashboard/weekly-revenue": (url) =>
      history(url.searchParams.get("weekStart") ?? ""),
  });
  await openApp();
  if (waitForFrame) await findTabBar();
}

const CHART = { name: /Faturamento das últimas 8 semanas/ };
const chart = () => screen.findByRole("image", CHART);
const chartLabel = (): string =>
  screen.getByRole("image", CHART).props.accessibilityLabel;

beforeEach(() => {
  jest.useFakeTimers({ advanceTimers: true });
  jest.setSystemTime(new Date(2026, 11, 9, 9, 0));
  announceSignedOut();
});

afterEach(() => {
  jest.useRealTimers();
});

describe("Revenue chart", () => {
  it("lists the 8 weeks in its accessible label and marks the current one", async () => {
    await openHome((weekStart) =>
      jsonResponse(week(weekStart, weekStart === "2026-11-09" ? 4_821_000 : 0)),
    );

    const image = await chart();
    await waitFor(() =>
      expect(image.props.accessibilityLabel).toContain(
        "09 a 15/11: R$ 48.210,00",
      ),
    );
    const label: string = image.props.accessibilityLabel;
    expect(label.match(/\d{2}(\/\d{2})? a \d{2}\/\d{2}/g)).toHaveLength(8);
    expect(label).toContain("28/09 a 04/10: R$ 0,00");
    expect(label).toContain("16 a 22/11 (semana atual): R$ 385.614,27");
    expect(label.match(/semana atual/g)).toHaveLength(1);
  });

  it("shows the current week's figures while the history is still loading", async () => {
    await openHome(() => new Promise<FakeResponse>(() => undefined));

    expect(await screen.findByLabelText("R$ 385.614,27")).toBeOnTheScreen();
    const label = chartLabel();
    expect(label).toContain("16 a 22/11 (semana atual)");
    expect(label).not.toContain("28/09 a 04/10");
  });

  it("turns a week that fails into 'sem dados' without breaking the screen", async () => {
    await openHome((weekStart) =>
      weekStart === "2026-10-12"
        ? jsonResponse({ message: "boom" }, { status: 500 })
        : jsonResponse(week(weekStart, 1_000_000)),
    );

    await waitFor(() =>
      expect(chartLabel()).toContain("12 a 18/10: sem dados"),
    );
    const label = chartLabel();
    expect(label).toContain("19 a 25/10: R$ 10.000,00");
    expect(label).toContain("(semana atual)");
    expect(screen.getByLabelText("R$ 385.614,27")).toBeOnTheScreen();
  });

  it("ends the session when a history week answers 401", async () => {
    await openHome(
      (weekStart) =>
        weekStart === "2026-11-02"
          ? jsonResponse({ message: "no" }, { status: 401 })
          : jsonResponse(week(weekStart, 0)),
      { waitForFrame: false },
    );

    expect(await screen.findByText(EXPIRED)).toBeOnTheScreen();
  });

  describe("reading a bar", () => {
    async function openMeasuredChart() {
      await openHome((weekStart) =>
        jsonResponse(
          week(weekStart, weekStart === "2026-09-28" ? 1_234_567 : 1_000_000),
        ),
      );
      await waitFor(() =>
        expect(chartLabel()).toContain("28/09 a 04/10: R$ 12.345,67"),
      );
      await act(async () => {
        fireEvent(screen.getByTestId("revenue-chart-area"), "layout", {
          nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 60 } },
        });
      });
    }

    async function touch(x: number) {
      await act(async () => {
        fireGestureHandler(getByGestureTestId("revenue-chart-slide"), [
          { x },
          { x },
        ]);
      });
    }

    it("names the touched week and its rounded total", async () => {
      await openMeasuredChart();

      await touch(10);

      expect(
        screen.getByText("28/09 a 04/10 · R$ 12.345,67"),
      ).toBeOnTheScreen();
    });

    it("follows the finger to another week", async () => {
      await openMeasuredChart();

      await touch(10);
      await touch(310);

      expect(screen.getByText("16 a 22/11 · R$ 385.614,27")).toBeOnTheScreen();
      expect(screen.queryByText("28/09 a 04/10 · R$ 12.345,67")).toBeNull();
    });

    it("never changes the week shown in the revenue card", async () => {
      await openMeasuredChart();

      await touch(10);

      expect(screen.getByText("16 a 22/11")).toBeOnTheScreen();
      expect(screen.getByLabelText("R$ 385.614,27")).toBeOnTheScreen();
      expect(screen.queryByText("Indicadores atuais")).toBeNull();
      expect(
        screen.getByRole("button", { name: "Próxima semana" }),
      ).toBeDisabled();
    });

    it("lets the reading fade away after the finger leaves", async () => {
      await openMeasuredChart();
      await touch(10);

      await act(async () => {
        await jest.advanceTimersByTimeAsync(2000);
      });

      expect(screen.queryByText("28/09 a 04/10 · R$ 12.345,67")).toBeNull();
    });
  });
});
