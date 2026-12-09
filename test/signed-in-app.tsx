import { type FakeResponse, jsonResponse } from "@test/mocks/http";
import { act, screen, userEvent, waitFor } from "@test/render";
import { renderRouterWithProviders } from "@test/render-router";

import { sessionStore } from "@/services/session";

/**
 * Fixtures and helpers for tests that mount the real routes of the signed-in
 * app (`./src/app`): the manager, a churn-risk list, a stored session and the
 * network answers. The network itself stays faked through `@test/mocks/http`.
 */

export const CREDENTIAL = "S".repeat(43);
export const CHURN_RISK_URL = "http://api.test/api/v1/churn-risk";

export const manager = {
  id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  name: "Fernanda Cavalcanti",
  email: "fernanda@distrilux.com.br",
  role: "MANAGER" as const,
  erpSellerName: null,
};

export const LIST = {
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

/** The week the home screen reads by default (S3-03). */
export const SUMMARY = {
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

export const me = () => jsonResponse(manager);
export const list = () => jsonResponse(LIST);
export const login = () =>
  jsonResponse({ user: manager, accessToken: CREDENTIAL, tokenType: "Bearer" });

/**
 * Answers by URL, so the order of the app's requests does not matter. The
 * home screen's summary is answered unless a test overrides it.
 */
export function serve(
  fetchMock: jest.Mock,
  routes: Record<string, () => FakeResponse>,
) {
  const allRoutes: Record<string, () => FakeResponse> = {
    "/api/v1/dashboard/summary": () => jsonResponse(SUMMARY),
    ...routes,
  };
  fetchMock.mockImplementation(async (url: string) => {
    const route = allRoutes[new URL(url).pathname];
    if (!route) throw new Error(`Unexpected request to ${url}`);
    return route();
  });
}

export function churnRiskCalls(fetchMock: jest.Mock) {
  return fetchMock.mock.calls.filter(([url]) => url === CHURN_RISK_URL);
}

export async function seedSession() {
  await sessionStore.save({ credential: CREDENTIAL, user: manager });
}

export async function openApp(initialUrl = "/") {
  await renderRouterWithProviders("./src/app", { initialUrl });
  await act(async () => undefined);
}

/**
 * The tab bar(s) on screen. `getByRole("tablist")` cannot find it: Testing
 * Library only matches accessibility elements, and the bar must not be one
 * itself (its tabs have to stay separately reachable), so this looks for the
 * role on the host views.
 */
export function tabBars() {
  const found: object[] = [];
  const visit = (node: unknown) => {
    if (typeof node !== "object" || node === null) return;
    const { props, children } = node as {
      props?: { accessibilityRole?: string };
      children?: unknown[];
    };
    if (props?.accessibilityRole === "tablist") found.push(node);
    children?.forEach(visit);
  };
  visit(screen.root);
  return found;
}

/** Waits for the tab bar to appear. */
export async function findTabBar() {
  await waitFor(() => expect(tabBars()).toHaveLength(1));
}

/** The accessible names of the tabs, in order. */
export function tabNames() {
  return screen
    .getAllByRole("tab")
    .map((tab) => tab.props["aria-label"] ?? tab.props.accessibilityLabel);
}

/** The avatar button that opens the profile card. */
export function profileButton() {
  return screen.getByRole("button", { name: /^Perfil de / });
}

/** Opens the profile card from the header. */
export async function openProfileCard() {
  await userEvent.press(profileButton());
}

/** Signs out the way the manager does: avatar, then "Sair" on the card. */
export async function signOutFromProfileCard() {
  await openProfileCard();
  await userEvent.press(screen.getByRole("button", { name: "Sair" }));
}
