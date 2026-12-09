import { jsonResponse, mockFetch } from "@test/mocks/http";
import {
  act,
  renderWithProviders,
  screen,
  userEvent,
  waitFor,
  within,
} from "@test/render";
import type { ReactElement } from "react";
import { RefreshControl, type RefreshControlProps } from "react-native";

import Index from "@/app/index";
import { sessionStore } from "@/services/session";

import { SummarySection } from "../index";
import type { DashboardSummary } from "../types";

const fetchMock = mockFetch();
const TOKEN = "M".repeat(43);

function buildSummary(
  overrides: Partial<DashboardSummary> = {},
): DashboardSummary {
  return {
    revenue: {
      weekStart: "2026-11-16",
      weekEnd: "2026-11-22",
      totalCents: 38_561_400,
      previousWeekCents: 51_621_700,
      changePct: -25.3,
      bySeller: [
        {
          sellerId: "seller-patricia",
          sellerName: "Patrícia Lins",
          revenueCents: 9_991_400,
          sharePct: 25.91,
        },
        {
          sellerId: "seller-juliana",
          sellerName: "Juliana Freitas",
          revenueCents: 9_896_600,
          sharePct: 25.66,
        },
      ],
    },
    overdue: {
      customerCount: 9,
      totalOverdueCents: 7_023_300,
    },
    churnRisk: {
      highCount: 3,
      mediumCount: 4,
    },
    ...overrides,
  };
}

describe("SummarySection", () => {
  it("shows a labelled loading indicator while the initial summary loads", async () => {
    fetchMock.mockReturnValueOnce(new Promise(() => undefined));

    await renderWithProviders(
      <SummarySection credential={TOKEN} onUnauthorized={jest.fn()} />,
    );

    const indicator = screen.getByRole("progressbar");
    expect(indicator).toHaveAccessibleName("Carregando resumo da semana…");
  });

  it("displays weekly revenue in BRL, previous-week comparison, overdue, churn risk, sellers, and last updated time", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(buildSummary()));

    await renderWithProviders(
      <SummarySection credential={TOKEN} onUnauthorized={jest.fn()} />,
    );

    await waitFor(() =>
      expect(screen.queryByText(/R\$\s*385\.614,00/)).toBeOnTheScreen(),
    );
    expect(screen.queryByText("Faturamento da semana")).toBeOnTheScreen();
    expect(screen.queryByText("-25,3% vs semana anterior")).toBeOnTheScreen();
    expect(screen.queryByText("EM ATRASO")).toBeOnTheScreen();
    expect(screen.queryByText("9")).toBeOnTheScreen();
    expect(screen.queryByText(/R\$\s*70\.233,00 vencidos/)).toBeOnTheScreen();
    expect(screen.queryByText("EM RISCO")).toBeOnTheScreen();
    expect(screen.queryByText("3 alto")).toBeOnTheScreen();
    expect(screen.queryByText("4 médio")).toBeOnTheScreen();
    expect(screen.queryByText("Por vendedor")).toBeOnTheScreen();
    expect(screen.queryByText("Patrícia Lins")).toBeOnTheScreen();
    expect(screen.queryByText(/R\$\s*99\.914,00/)).toBeOnTheScreen();
    expect(screen.queryByText("Juliana Freitas")).toBeOnTheScreen();
    expect(screen.queryByText(/R\$\s*98\.966,00/)).toBeOnTheScreen();
    expect(screen.queryByText(/atualizado às \d{2}:\d{2}/i)).toBeOnTheScreen();
    expect(
      screen.queryByRole("button", { name: "Atualizar" }),
    ).toBeOnTheScreen();
  });

  it("shows a neutral baseline message when previous week revenue is zero (changePct is null)", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        buildSummary({
          revenue: {
            weekStart: "2026-11-16",
            weekEnd: "2026-11-22",
            totalCents: 15_000_000,
            previousWeekCents: 0,
            changePct: null,
            bySeller: [],
          },
        }),
      ),
    );

    await renderWithProviders(
      <SummarySection credential={TOKEN} onUnauthorized={jest.fn()} />,
    );

    await waitFor(() =>
      expect(screen.queryByText(/R\$\s*150\.000,00/)).toBeOnTheScreen(),
    );
    expect(screen.queryByText("Sem base na semana anterior")).toBeOnTheScreen();
    expect(
      screen.queryByText("Nenhum faturamento registrado nesta semana."),
    ).toBeOnTheScreen();
  });

  it("refetches from the portal API when the manager presses Atualizar", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(buildSummary()))
      .mockResolvedValueOnce(
        jsonResponse(
          buildSummary({
            revenue: {
              weekStart: "2026-11-16",
              weekEnd: "2026-11-22",
              totalCents: 42_000_000,
              previousWeekCents: 35_000_000,
              changePct: 20,
              bySeller: [
                {
                  sellerId: "seller-patricia",
                  sellerName: "Patrícia Lins",
                  revenueCents: 25_000_000,
                  sharePct: 59.52,
                },
                {
                  sellerId: "seller-juliana",
                  sellerName: "Juliana Freitas",
                  revenueCents: 17_000_000,
                  sharePct: 40.48,
                },
              ],
            },
            overdue: { customerCount: 5, totalOverdueCents: 1_250_000 },
            churnRisk: { highCount: 1, mediumCount: 2 },
          }),
        ),
      );

    await renderWithProviders(
      <SummarySection credential={TOKEN} onUnauthorized={jest.fn()} />,
    );

    await waitFor(() =>
      expect(screen.queryByText(/R\$\s*385\.614,00/)).toBeOnTheScreen(),
    );

    await userEvent.press(screen.getByRole("button", { name: "Atualizar" }));

    await waitFor(() =>
      expect(screen.queryByText(/R\$\s*420\.000,00/)).toBeOnTheScreen(),
    );
    expect(screen.queryByText("+20,0% vs semana anterior")).toBeOnTheScreen();
    expect(screen.queryByText("1 alto")).toBeOnTheScreen();
    expect(screen.queryByText("2 médio")).toBeOnTheScreen();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe(
      "http://api.test/api/v1/dashboard/summary",
    );
  });

  it("keeps cached numbers and displays an offline warning banner with timestamp when refresh fails offline", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(buildSummary()))
      .mockRejectedValueOnce(new TypeError("Network request failed"));

    await renderWithProviders(
      <SummarySection credential={TOKEN} onUnauthorized={jest.fn()} />,
    );

    await waitFor(() =>
      expect(screen.queryByText(/R\$\s*385\.614,00/)).toBeOnTheScreen(),
    );

    await userEvent.press(screen.getByRole("button", { name: "Atualizar" }));

    await waitFor(() =>
      expect(
        screen.queryByText(
          /Sem conexão\. Exibindo dados salvos às \d{2}:\d{2}/,
        ),
      ).toBeOnTheScreen(),
    );
    expect(screen.queryByText(/R\$\s*385\.614,00/)).toBeOnTheScreen();
  });

  it("shows an error state with retry when initial load fails and no cache exists", async () => {
    fetchMock
      .mockRejectedValueOnce(new TypeError("Network request failed"))
      .mockResolvedValueOnce(jsonResponse(buildSummary()));

    await renderWithProviders(
      <SummarySection credential={TOKEN} onUnauthorized={jest.fn()} />,
    );

    await waitFor(() =>
      expect(
        screen.queryByText("Não foi possível carregar os números da semana."),
      ).toBeOnTheScreen(),
    );

    await userEvent.press(
      screen.getByRole("button", { name: "Tentar novamente" }),
    );

    await waitFor(() =>
      expect(screen.queryByText(/R\$\s*385\.614,00/)).toBeOnTheScreen(),
    );
  });

  it("shows the load error instead of breaking when the summary body is outside the contract", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ revenue: null }));

    await renderWithProviders(
      <SummarySection credential={TOKEN} onUnauthorized={jest.fn()} />,
    );

    await waitFor(() =>
      expect(
        screen.queryByText("Não foi possível carregar os números da semana."),
      ).toBeOnTheScreen(),
    );
  });

  it("invokes onUnauthorized when the summary endpoint answers 401", async () => {
    const onUnauthorized = jest.fn();
    fetchMock.mockResolvedValueOnce(jsonResponse({}, { status: 401 }));

    await renderWithProviders(
      <SummarySection credential={TOKEN} onUnauthorized={onUnauthorized} />,
    );

    await waitFor(() => expect(onUnauthorized).toHaveBeenCalledTimes(1));
  });

  it("disables the Atualizar button while a refresh request is in flight", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(buildSummary()))
      .mockReturnValueOnce(new Promise(() => undefined));

    await renderWithProviders(
      <SummarySection credential={TOKEN} onUnauthorized={jest.fn()} />,
    );

    await waitFor(() =>
      expect(screen.queryByText(/R\$\s*385\.614,00/)).toBeOnTheScreen(),
    );

    await userEvent.press(screen.getByRole("button", { name: "Atualizar" }));

    const pendingButton = screen.getByRole("button", { name: "Atualizando…" });
    expect(pendingButton).toBeDisabled();
    await userEvent.press(pendingButton);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("signs out through ManagerApp when the summary endpoint returns 401", async () => {
    await sessionStore.save({
      credential: TOKEN,
      user: {
        id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
        name: "Fernanda Cavalcanti",
        email: "fernanda@distrilux.com.br",
        role: "MANAGER",
        erpSellerName: null,
      },
    });
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
          name: "Fernanda Cavalcanti",
          email: "fernanda@distrilux.com.br",
          role: "MANAGER",
          erpSellerName: null,
        }),
      )
      .mockResolvedValueOnce(jsonResponse({}, { status: 401 }));

    await renderWithProviders(<Index />);

    await waitFor(() =>
      expect(
        screen.queryByText("Sua sessão expirou. Entre novamente."),
      ).toBeOnTheScreen(),
    );
    expect(screen.queryByLabelText("E-mail")).toBeOnTheScreen();
  });
});

describe("Prototype refinements", () => {
  const historicalWeek = {
    weekStart: "2026-11-09",
    weekEnd: "2026-11-15",
    previousWeekStart: "2026-11-02",
    previousWeekEnd: "2026-11-08",
    isCurrentWeek: false,
    totalCents: 24_000_000,
    previousWeekCents: 20_000_000,
    changePct: 20,
    bySeller: [
      {
        sellerId: "seller-carla",
        sellerName: "Carla Menezes",
        revenueCents: 24_000_000,
        sharePct: 100,
      },
    ],
    byState: [],
  };
  const currentRevenue = /R\$\s*385\.614(?:,00)?/;
  const historicalRevenue = /^R\$\s*240\.000(?:,00)?$/;

  async function renderManagerHome(summary = buildSummary()) {
    const user = {
      id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      name: "Fernanda Cavalcanti",
      email: "fernanda@distrilux.com.br",
      role: "MANAGER" as const,
      erpSellerName: null,
    };
    await sessionStore.save({ credential: TOKEN, user });
    fetchMock
      .mockResolvedValueOnce(jsonResponse(user))
      .mockResolvedValueOnce(jsonResponse(summary));

    await renderWithProviders(<Index />);

    await screen.findByText(currentRevenue);
  }

  it("shows real revenue and sellers for a selected past week and returns to the current week from the bottom bar", async () => {
    await renderManagerHome();
    fetchMock.mockResolvedValueOnce(jsonResponse(historicalWeek));

    expect(
      screen.queryByRole("button", { name: "Semana anterior" }),
    ).toBeOnTheScreen();
    await userEvent.press(
      screen.getByRole("button", { name: "Semana anterior" }),
    );

    expect(await screen.findByText("Carla Menezes")).toBeOnTheScreen();
    expect(screen.getAllByText(historicalRevenue)).toHaveLength(2);
    expect(screen.getByText(/09\/11.*15\/11/)).toBeOnTheScreen();
    expect(screen.getByText("+20,0% vs semana anterior")).toBeOnTheScreen();
    expect(screen.getByText(/indicadores atuais/i)).toBeOnTheScreen();
    expect(screen.getByText("3 alto")).toBeOnTheScreen();
    expect(fetchMock).toHaveBeenLastCalledWith(
      "http://api.test/api/v1/dashboard/weekly-revenue?weekStart=2026-11-09",
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: `Bearer ${TOKEN}` }),
      }),
    );

    await userEvent.press(screen.getByRole("button", { name: "Início" }));

    expect(await screen.findByText(currentRevenue)).toBeOnTheScreen();
    expect(screen.queryByText("Carla Menezes")).not.toBeOnTheScreen();
  });

  it("uses only the selected week's cached revenue when switching weeks offline", async () => {
    await renderManagerHome();
    fetchMock
      .mockResolvedValueOnce(jsonResponse(historicalWeek))
      .mockRejectedValue(new TypeError("Network request failed"));

    expect(
      screen.queryByRole("button", { name: "Semana anterior" }),
    ).toBeOnTheScreen();
    await userEvent.press(
      screen.getByRole("button", { name: "Semana anterior" }),
    );
    expect(await screen.findByText("Carla Menezes")).toBeOnTheScreen();

    await userEvent.press(
      screen.getByRole("button", { name: "Semana anterior" }),
    );
    expect(
      await screen.findByRole("button", { name: "Tentar novamente" }),
    ).toBeOnTheScreen();
    expect(screen.queryByText(currentRevenue)).not.toBeOnTheScreen();
    expect(screen.queryAllByText(historicalRevenue)).toHaveLength(0);

    await userEvent.press(
      screen.getByRole("button", { name: "Próxima semana" }),
    );
    expect(await screen.findByText("Carla Menezes")).toBeOnTheScreen();
    expect(
      screen.getByText(/Sem conexão\. Exibindo dados salvos às \d{2}:\d{2}/),
    ).toBeOnTheScreen();
    expect(screen.queryByText(currentRevenue)).not.toBeOnTheScreen();
  });

  it("updates the portal summary when the native scroll control emits refresh", async () => {
    const summary = buildSummary();
    await renderManagerHome(summary);
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        buildSummary({
          revenue: { ...summary.revenue, totalCents: 42_000_000 },
        }),
      ),
    );

    // React Native's Jest preset omits the refresh props on the native host.
    const control = screen.getByTestId("home-scroll-content").props
      .refreshControl as ReactElement<RefreshControlProps> | undefined;
    expect(control?.type).toBe(RefreshControl);
    await act(() => control?.props.onRefresh?.());

    expect(await screen.findByText(/R\$\s*420\.000(?:,00)?/)).toBeOnTheScreen();
    expect(fetchMock).toHaveBeenLastCalledWith(
      "http://api.test/api/v1/dashboard/summary",
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: `Bearer ${TOKEN}` }),
      }),
    );
  });

  it("keeps the brand, greeting, avatar and navigation outside the scrolling content", async () => {
    await renderManagerHome();

    expect(
      screen.queryByRole("image", { name: "DistriLux" }),
    ).toBeOnTheScreen();
    const scrollContent = within(screen.getByTestId("home-scroll-content"));
    expect(scrollContent.getByText(currentRevenue)).toBeOnTheScreen();
    expect(scrollContent.queryByText("Olá, Fernanda")).not.toBeOnTheScreen();
    expect(screen.getByText("Olá, Fernanda")).toBeOnTheScreen();
    expect(screen.getByText("FC")).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Início", selected: true }),
    ).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Risco" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Avisos" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Sair" })).toBeOnTheScreen();
    expect(
      scrollContent.queryByRole("button", { name: "Sair" }),
    ).not.toBeOnTheScreen();
  });
});
