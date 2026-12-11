import { mockFetch } from "@test/mocks/http";
import { act, cleanup, fireEvent, screen, waitFor } from "@test/render";
import {
  contracts,
  findTabBar,
  list,
  login,
  me,
  openApp,
  openProfileCard,
  seedSession,
  serve,
  signInAsFernanda,
  signOutFromProfileCard,
} from "@test/signed-in-app";
import { StyleSheet } from "react-native";

import { announceSignedOut } from "@/services/session";
import { shadows } from "@/styles/tokens";

const fetchMock = mockFetch();
// The device storage, faked at the boundary: the preference module under test
// is never touched.
const asyncStorage = jest.requireMock(
  "@react-native-async-storage/async-storage",
) as {
  getItem: jest.Mock;
  setItem: jest.Mock;
};

const THEME_KEY = "preferences:theme";

const ROUTES = {
  "/api/v1/auth/login": login,
  "/api/v1/auth/me": me,
  "/api/v1/churn-risk": list,
  "/api/v1/contracts": () => contracts(),
};

/**
 * How the tests see the theme. Under Jest the CSS variables of a `ThemeScope`
 * are not observable, so the tests read what the theme provider hands to the
 * rendered surfaces: the elevation (`boxShadow`) of the tab bar ("chrome") and
 * of the profile card ("raised"), whose values differ between the themes in
 * `tokens.json`. The switch's own checked state is the other observable.
 */
function boxShadows() {
  const found = new Set<string>();
  const visit = (node: unknown) => {
    if (typeof node !== "object" || node === null) return;
    const { props, children } = node as {
      props?: { style?: unknown };
      children?: unknown[];
    };
    const shadow = props?.style
      ? (StyleSheet.flatten(props.style as never) as { boxShadow?: string })
          .boxShadow
      : undefined;
    if (typeof shadow === "string") found.add(shadow);
    children?.forEach(visit);
  };
  visit(screen.root);
  return found;
}

const isDark = () => boxShadows().has(shadows.dark.chrome);
const isLight = () => boxShadows().has(shadows.light.chrome);
const modeSwitch = () => screen.getByRole("switch", { name: "Modo escuro" });

async function openSignedIn() {
  await seedSession();
  serve(fetchMock, ROUTES);
  await openApp();
  await findTabBar();
}

async function turnOnDarkMode() {
  await openProfileCard();
  await act(async () => {
    fireEvent.press(modeSwitch());
  });
  // The switch fades behind a veil: the new theme shows once it has closed.
  await act(async () => {
    await jest.advanceTimersByTimeAsync(600);
  });
}

/** Makes a storage call for the theme key fail, leaving the others alone. */
function refuseThemeStorage(method: "getItem" | "setItem") {
  const original = asyncStorage[method].getMockImplementation();
  asyncStorage[method].mockImplementation(
    async (key: string, ...rest: unknown[]) => {
      if (key === THEME_KEY) throw new Error("Storage unavailable");
      return original?.(key, ...rest);
    },
  );
  return () => asyncStorage[method].mockImplementation(original);
}

beforeEach(() => {
  jest.useFakeTimers({ advanceTimers: true });
  announceSignedOut();
});

afterEach(() => {
  jest.useRealTimers();
});

describe("Dark theme", () => {
  it("is light on first use, with 'Modo escuro' off", async () => {
    await openSignedIn();

    await openProfileCard();

    expect(modeSwitch()).not.toBeChecked();
    expect(isLight()).toBe(true);
    expect(isDark()).toBe(false);
  });

  it("turns every signed-in surface dark at once, keeping the card open and Risco selected", async () => {
    await openSignedIn();
    await act(async () => {
      fireEvent.press(screen.getByRole("tab", { name: "Risco" }));
    });
    await screen.findByText("Elétrica Boa Viagem");

    await turnOnDarkMode();

    expect(modeSwitch()).toBeChecked();
    expect(isDark()).toBe(true);
    expect(isLight()).toBe(false);
    // The profile card (a portal) is dark too, and still open.
    expect(boxShadows().has(shadows.dark.raised)).toBe(true);
    expect(boxShadows().has(shadows.light.raised)).toBe(false);
    expect(screen.getByText("Gerente")).toBeOnTheScreen();
    expect(screen.getByRole("tab", { name: "Risco" })).toBeSelected();
  });

  it("opens dark when the app is reopened with the session restored", async () => {
    await openSignedIn();
    await turnOnDarkMode();
    await act(async () => undefined);
    await cleanup();
    announceSignedOut();

    serve(fetchMock, ROUTES);
    await openApp();
    await findTabBar();

    await waitFor(() => expect(isDark()).toBe(true));
    expect(isLight()).toBe(false);
  });

  it("keeps the sign-in light after signing out and is dark again after signing in", async () => {
    await openSignedIn();
    await turnOnDarkMode();
    await act(async () => undefined);
    await userEventClose();

    await signOutFromProfileCard();
    expect(await screen.findByLabelText("E-mail")).toBeOnTheScreen();
    // No signed-in surface is left on the sign-in form.
    expect(isDark()).toBe(false);

    await signInAsFernanda();
    await findTabBar();

    await waitFor(() => expect(isDark()).toBe(true));
    await openProfileCard();
    expect(modeSwitch()).toBeChecked();
  });

  it("applies the choice until the app is closed when the storage refuses the write", async () => {
    await openSignedIn();
    const restore = refuseThemeStorage("setItem");
    try {
      await turnOnDarkMode();

      expect(isDark()).toBe(true);
      expect(modeSwitch()).toBeChecked();
      await act(async () => undefined);
      expect(isDark()).toBe(true);
      expect(isLight()).toBe(false);
    } finally {
      restore();
    }
  });

  it("opens light when the stored choice cannot be read", async () => {
    await asyncStorage.setItem(THEME_KEY, "dark");
    const restore = refuseThemeStorage("getItem");
    try {
      await openSignedIn();
      await act(async () => undefined);

      await openProfileCard();
      expect(modeSwitch()).not.toBeChecked();
      expect(isLight()).toBe(true);
      expect(isDark()).toBe(false);
    } finally {
      restore();
    }
  });
});

// Closes the profile card the way the manager does: a tap outside it.
async function userEventClose() {
  await act(async () => {
    fireEvent.press(screen.getByLabelText("Fechar perfil"));
  });
  await waitFor(() => expect(screen.queryByText("Gerente")).toBeNull());
}
