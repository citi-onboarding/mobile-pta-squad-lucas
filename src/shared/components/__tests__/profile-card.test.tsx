import { jsonResponse, mockFetch } from "@test/mocks/http";
import { act, fireEvent, screen, userEvent, waitFor } from "@test/render";
import {
  LIST,
  contracts,
  list,
  manager,
  me,
  openApp,
  openProfileCard,
  profileButton,
  seedSession,
  serve,
} from "@test/signed-in-app";

import { sessionStore } from "@/services/session";

const fetchMock = mockFetch();
const secureStore = jest.requireMock("expo-secure-store") as {
  __data: Map<string, string>;
};

const ROUTES = {
  "/api/v1/auth/me": me,
  "/api/v1/churn-risk": list,
  "/api/v1/contracts": () => contracts(),
};
const CUSTOMER = LIST.items[0].customerName;

async function openSignedIn() {
  await seedSession();
  serve(fetchMock, ROUTES);
  await openApp();
  await screen.findByRole("header", { name: "Início" });
}

const cardIsOpen = () => screen.queryByText("Gerente") !== null;

describe("Profile card", () => {
  it("shows the initials in a button named 'Perfil de <full name>', collapsed", async () => {
    await openSignedIn();

    const avatar = await screen.findByRole("button", {
      name: "Perfil de Fernanda Cavalcanti",
    });

    expect(avatar).toBeOnTheScreen();
    expect(screen.getByText("FC")).toBeOnTheScreen();
    expect(avatar).toBeCollapsed();
  });

  it("takes the initials from the first and the last word of the name", async () => {
    await seedSession();
    serve(fetchMock, {
      ...ROUTES,
      "/api/v1/auth/me": () =>
        jsonResponse({ ...manager, name: "Maria de Souza Lima" }),
    });
    await sessionStore.save({
      credential: "S".repeat(43),
      user: { ...manager, name: "Maria de Souza Lima" },
    });

    await openApp();

    expect(
      await screen.findByRole("button", {
        name: "Perfil de Maria de Souza Lima",
      }),
    ).toBeOnTheScreen();
    expect(screen.getByText("ML")).toBeOnTheScreen();
  });

  it("opens a card with the full name, the role, the 'Modo escuro' switch and 'Sair', and reports it expanded", async () => {
    await openSignedIn();
    expect(screen.queryByRole("button", { name: "Sair" })).toBeNull();

    await openProfileCard();

    expect(screen.getAllByText("Fernanda Cavalcanti").length).toBeGreaterThan(
      0,
    );
    expect(screen.getByText("Gerente")).toBeOnTheScreen();
    expect(
      screen.getByRole("switch", { name: "Modo escuro" }),
    ).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Sair" })).toBeOnTheScreen();
    expect(profileButton()).toBeExpanded();
  });

  it("names the backdrop as a button and leaves the card's controls reachable by a screen reader", async () => {
    await openSignedIn();

    await openProfileCard();

    expect(
      screen.getByRole("button", { name: "Fechar perfil" }),
    ).toBeOnTheScreen();
    // The card itself is not one accessibility element: it would swallow the
    // switches and "Sair" inside it.
    let node = screen.getByRole("button", { name: "Sair" }).parent;
    let wrapper: boolean | undefined;
    while (node && wrapper === undefined) {
      if (node.props.accessible !== undefined)
        wrapper = node.props.accessible as boolean;
      node = node.parent;
    }
    expect(wrapper).toBe(false);
  });

  it("closes with the system back action and keeps the manager signed in on the same tab", async () => {
    await openSignedIn();
    await openProfileCard();

    await act(async () => {
      fireEvent(screen.getByLabelText("Fechar perfil"), "requestClose");
    });

    // The card fades out before it leaves.
    await waitFor(() => expect(cardIsOpen()).toBe(false));
    expect(screen.queryByRole("button", { name: "Sair" })).toBeNull();
    expect(profileButton()).toBeCollapsed();
    expect(screen.getByRole("header", { name: "Início" })).toBeOnTheScreen();
    expect(secureStore.__data.size).toBe(1);
  });

  it("closes with a tap outside the card, without signing out", async () => {
    await openSignedIn();
    await openProfileCard();

    await userEvent.press(screen.getByLabelText("Fechar perfil"));

    // The card fades out before it leaves.
    await waitFor(() => expect(cardIsOpen()).toBe(false));
    expect(profileButton()).toBeCollapsed();
    expect(secureStore.__data.size).toBe(1);
  });

  // Esc on web: react-native-web's Modal turns it into the same
  // `onRequestClose` as the system back action (covered above); the key itself
  // is checked by hand in the browser (task 6.2).

  it("stays on Risco, with its list, when the card is closed", async () => {
    await openSignedIn();
    await act(async () => {
      fireEvent.press(screen.getByRole("tab", { name: "Risco" }));
    });
    await screen.findByText(CUSTOMER);
    await openProfileCard();

    await act(async () => {
      fireEvent(screen.getByLabelText("Fechar perfil"), "requestClose");
    });

    // The card fades out before it leaves.
    await waitFor(() => expect(cardIsOpen()).toBe(false));
    expect(screen.getByRole("tab", { name: "Risco" })).toBeSelected();
    expect(screen.getByText(CUSTOMER)).toBeOnTheScreen();
  });
});
