import { mockFetch } from "@test/mocks/http";
import { act, fireEvent, screen, userEvent } from "@test/render";
import {
  LIST,
  churnRiskCalls,
  contract,
  contracts,
  findTabBar,
  list,
  login,
  me,
  openApp,
  seedSession,
  serve,
  tabBars,
  tabNames,
} from "@test/signed-in-app";
import { testRouter } from "expo-router/testing-library";

const fetchMock = mockFetch();

const ALL_ROUTES = {
  "/api/v1/auth/login": login,
  "/api/v1/auth/me": me,
  "/api/v1/churn-risk": list,
  "/api/v1/contracts": () => contracts(),
};

const CUSTOMER = LIST.items[0].customerName;

async function chooseTab(name: string | RegExp) {
  await act(async () => {
    fireEvent.press(await screen.findByRole("tab", { name }));
  });
}

function expectSelected(name: string, selected: boolean) {
  const tab = screen.getByRole("tab", { name });
  expect(tab.props.accessibilityState?.selected === true).toBe(selected);
}

describe("Tabs of the signed-in app", () => {
  it("shows the tabs Início, Risco and Avisos, in that order, after signing in, with Início selected", async () => {
    serve(fetchMock, ALL_ROUTES);
    await openApp();

    await userEvent.type(
      await screen.findByLabelText("E-mail"),
      "fernanda@distrilux.com.br",
    );
    await userEvent.type(screen.getByLabelText("Senha"), "segredo-forte");
    await userEvent.press(screen.getByRole("button", { name: "Entrar" }));

    await findTabBar();
    expect(tabNames()).toEqual(["Início", "Risco", "Avisos"]);
    expectSelected("Início", true);
    expectSelected("Risco", false);
    expectSelected("Avisos", false);
  });

  it("shows Início as the selected tab after restoring a session", async () => {
    await seedSession();
    serve(fetchMock, ALL_ROUTES);

    await openApp();

    await findTabBar();
    expectSelected("Início", true);
    expectSelected("Risco", false);
  });

  it("shows the churn-risk list and selects Risco when the manager chooses it", async () => {
    await seedSession();
    serve(fetchMock, ALL_ROUTES);
    await openApp();

    await chooseTab("Risco");

    expect(await screen.findByText(CUSTOMER)).toBeOnTheScreen();
    expectSelected("Risco", true);
    expectSelected("Início", false);
  });

  it("shows the contract alerts and selects Avisos when the manager chooses it", async () => {
    await seedSession();
    serve(fetchMock, {
      ...ALL_ROUTES,
      "/api/v1/contracts": () =>
        contracts([
          contract("CT-2026-003", {
            kind: "NOTICE_OVERDUE",
            customer: { code: "C-0042", name: "Luz & Cia" },
            daysUntilDeadline: -3,
            noticeDeadline: "2026-12-06",
          }),
        ]),
    });
    await openApp();

    await chooseTab(/^Avisos/);

    expect(await screen.findByText("Luz & Cia")).toBeOnTheScreen();
    expect(screen.getByRole("tab", { name: /^Avisos/ })).toBeSelected();
    expectSelected("Início", false);
    expectSelected("Risco", false);
  });

  it("keeps the active tab when the manager chooses it again", async () => {
    await seedSession();
    serve(fetchMock, ALL_ROUTES);
    await openApp();
    await findTabBar();

    await chooseTab("Início");

    expectSelected("Início", true);
    expect(screen.getByText("Olá, Fernanda")).toBeOnTheScreen();
  });

  it("shows no tab bar on the sign-in form", async () => {
    serve(fetchMock, ALL_ROUTES);

    await openApp();

    expect(await screen.findByLabelText("E-mail")).toBeOnTheScreen();
    expect(tabBars()).toHaveLength(0);
    expect(screen.queryAllByRole("tab")).toHaveLength(0);
  });
});

describe("Tab content is kept", () => {
  it("returns to the list that was left, without the loading state", async () => {
    await seedSession();
    serve(fetchMock, ALL_ROUTES);
    await openApp();
    await chooseTab("Risco");
    const listBefore = await screen.findByTestId("churn-risk-list");
    await act(async () => {
      fireEvent.scroll(listBefore, {
        nativeEvent: { contentOffset: { y: 200 } },
      });
    });

    await chooseTab("Início");
    await chooseTab("Risco");

    expect(screen.queryByText("Carregando clientes em risco…")).toBeNull();
    expect(screen.getByText(CUSTOMER)).toBeOnTheScreen();
    // The same list, not a new one mounted in its place.
    expect(screen.getByTestId("churn-risk-list")).toBe(listBefore);
  });
});

describe("Back behaviour of the tabs", () => {
  it("shows Início, selected, when the back action is used on Risco", async () => {
    await seedSession();
    serve(fetchMock, ALL_ROUTES);
    await openApp();
    await chooseTab("Risco");
    await screen.findByText(CUSTOMER);

    await act(async () => testRouter.back());

    expectSelected("Início", true);
    expectSelected("Risco", false);
    // From Início there is nothing left to go back to: the platform leaves the app.
    expect(testRouter.canGoBack()).toBe(false);
  });
});

describe("Frame header", () => {
  it("shows the greeting above the title Início, exposed as a header", async () => {
    await seedSession();
    serve(fetchMock, ALL_ROUTES);

    await openApp();

    expect(
      await screen.findByRole("header", { name: "Início" }),
    ).toBeOnTheScreen();
    expect(screen.getByText("Olá, Fernanda")).toBeOnTheScreen();
  });

  it("shows the title Clientes em risco and the Atualizar lista action on Risco", async () => {
    await seedSession();
    serve(fetchMock, ALL_ROUTES);
    await openApp();

    await chooseTab("Risco");

    expect(
      await screen.findByRole("header", { name: "Clientes em risco" }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Atualizar lista" }),
    ).toBeOnTheScreen();
  });

  it("shows the title Avisos and the Atualizar avisos action on Avisos", async () => {
    await seedSession();
    serve(fetchMock, ALL_ROUTES);
    await openApp();

    await chooseTab(/^Avisos/);

    expect(
      await screen.findByRole("header", { name: "Avisos" }),
    ).toBeOnTheScreen();
    expect(screen.getByText("Olá, Fernanda")).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Atualizar avisos" }),
    ).toBeOnTheScreen();
  });

  it("shows no Atualizar lista action on Início", async () => {
    await seedSession();
    serve(fetchMock, ALL_ROUTES);

    await openApp();

    expect(
      await screen.findByRole("header", { name: "Início" }),
    ).toBeOnTheScreen();
    expect(
      screen.queryByRole("button", { name: "Atualizar lista" }),
    ).toBeNull();
  });

  it("requests the list again when Atualizar lista is chosen", async () => {
    await seedSession();
    serve(fetchMock, ALL_ROUTES);
    await openApp();
    await chooseTab("Risco");
    await screen.findByText(CUSTOMER);
    const before = churnRiskCalls(fetchMock).length;

    await act(async () => {
      fireEvent.press(screen.getByRole("button", { name: "Atualizar lista" }));
    });

    expect(churnRiskCalls(fetchMock)).toHaveLength(before + 1);
  });
});
