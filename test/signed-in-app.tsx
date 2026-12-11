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
export const CONTRACTS_URL = "http://api.test/api/v1/contracts";
export const SUMMARY_URL = "http://api.test/api/v1/dashboard/summary";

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

/** A past week of the revenue history under the home's chart. */
export const WEEKLY_REVENUE = SUMMARY.revenue;
const WEEKLY_REVENUE_URL = "http://api.test/api/v1/dashboard/weekly-revenue";

type ContractKind = "EXPIRED" | "NOTICE_OVERDUE" | "NOTIFY_BY" | "ON_TRACK";

/** A contract as `GET /api/v1/contracts` answers it (the portal's shape). */
export function contract(
  number: string,
  {
    kind = "NOTIFY_BY" as ContractKind,
    customer = { code: "C-0107", name: "Elétrica Boa Viagem" },
    daysUntilDeadline = 12,
    noticeDeadline = "2026-12-21",
    endDate = "2027-01-20",
    noticeDays = 30,
    autoRenew = true,
    hasAmendment = false,
  } = {},
) {
  return {
    id: `id-${number}`,
    number,
    customer,
    endDate,
    noticeDays,
    noticeDeadline,
    autoRenew,
    hasAmendment,
    status: { kind },
    daysUntilDeadline,
  };
}

/** The contracts answer: a bare array, as the portal sends it. */
export const contracts = (items: ReturnType<typeof contract>[] = []) =>
  jsonResponse(items);

export function contractsCalls(fetchMock: jest.Mock) {
  return fetchMock.mock.calls.filter(([url]) => url === CONTRACTS_URL);
}

export const me = () => jsonResponse(manager);
export const list = () => jsonResponse(LIST);
export const login = () =>
  jsonResponse({ user: manager, accessToken: CREDENTIAL, tokenType: "Bearer" });

// The fetch mocks whose answers `serve` decides by URL.
const served = new WeakSet<object>();

/**
 * Answers by URL, so the order of the app's requests does not matter. The
 * contracts the Avisos tab reads as soon as a session starts are answered with
 * an empty list, and the home screen's summary with `SUMMARY`, unless the test
 * declares that route.
 */
export function serve(
  fetchMock: jest.Mock,
  routes: Record<string, (url: URL) => FakeResponse | Promise<FakeResponse>>,
) {
  served.add(fetchMock);
  const defaults: Record<string, (url: URL) => FakeResponse> = {
    "/api/v1/contracts": () => contracts(),
    "/api/v1/dashboard/summary": () => jsonResponse(SUMMARY),
    "/api/v1/dashboard/weekly-revenue": () => jsonResponse(WEEKLY_REVENUE),
  };
  fetchMock.mockImplementation(async (url: string) => {
    const parsed = new URL(url);
    const route = routes[parsed.pathname] ?? defaults[parsed.pathname];
    if (!route) throw new Error(`Unexpected request to ${url}`);
    return route(parsed);
  });
}

/**
 * A test that queues answers on the fetch mock (`mockResolvedValueOnce`) has
 * no use for the contracts request of the Avisos tab or the summary request of
 * Início, and they must not take one of the queued answers: they get answered
 * on the side, an empty list, `SUMMARY` and an empty week for the history.
 */
function answerContractsOnTheSide() {
  const current = globalThis.fetch as unknown as jest.Mock & {
    __sideAnswer?: boolean;
  };
  if (current.__sideAnswer) return;
  const wrapper = Object.assign(
    (input: string, init?: unknown) =>
      input === CONTRACTS_URL && !served.has(current)
        ? Promise.resolve(contracts())
        : input === SUMMARY_URL && !served.has(current)
          ? Promise.resolve(jsonResponse(SUMMARY))
          : input.startsWith(WEEKLY_REVENUE_URL) && !served.has(current)
            ? Promise.resolve(jsonResponse(WEEKLY_REVENUE))
            : (current as unknown as (i: string, n?: unknown) => unknown)(
                input,
                init,
              ),
    { __sideAnswer: true },
  );
  globalThis.fetch = wrapper as unknown as typeof fetch;
}

export function churnRiskCalls(fetchMock: jest.Mock) {
  return fetchMock.mock.calls.filter(([url]) => url === CHURN_RISK_URL);
}

export async function seedSession() {
  await sessionStore.save({ credential: CREDENTIAL, user: manager });
}

export async function openApp(initialUrl = "/") {
  answerContractsOnTheSide();
  await renderRouterWithProviders("./src/app", { initialUrl });
  await act(async () => undefined);
}

/**
 * The frame's tab bar on screen (other tab lists, such as the churn-risk
 * filter, are not it). `getByRole("tablist")` cannot find it: Testing
 * Library only matches accessibility elements, and the bar must not be one
 * itself (its tabs have to stay separately reachable), so this looks for the
 * role on the host views.
 */
function hasTab(node: unknown, label: string): boolean {
  if (typeof node !== "object" || node === null) return false;
  const { props, children } = node as {
    props?: { accessibilityRole?: string; accessibilityLabel?: string };
    children?: unknown[];
  };
  if (props?.accessibilityRole === "tab" && props.accessibilityLabel === label)
    return true;
  return children?.some((child) => hasTab(child, label)) ?? false;
}

export function tabBars() {
  const found: object[] = [];
  const visit = (node: unknown) => {
    if (typeof node !== "object" || node === null) return;
    const { props, children } = node as {
      props?: { accessibilityRole?: string };
      children?: unknown[];
    };
    if (props?.accessibilityRole === "tablist" && hasTab(node, "Início")) {
      found.push(node);
    }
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

/** Fills in the sign-in form as Fernanda and submits it. */
export async function signInAsFernanda() {
  await userEvent.type(
    await screen.findByLabelText("E-mail"),
    "fernanda@distrilux.com.br",
  );
  await userEvent.type(screen.getByLabelText("Senha"), "segredo-forte");
  await userEvent.press(screen.getByRole("button", { name: "Entrar" }));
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
