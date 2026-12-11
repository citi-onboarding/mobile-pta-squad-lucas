import { mockFetch } from "@test/mocks/http";
import { screen, userEvent } from "@test/render";
import { findTabBar, login, openApp, serve } from "@test/signed-in-app";
import type { ReactElement, ReactNode } from "react";

import { colors } from "@/styles/tokens";

import appConfig from "../../../../app.json";

const mockSetStatusBarStyle = jest.fn();
jest.mock("expo-status-bar", () => ({
  ...jest.requireActual("expo-status-bar"),
  setStatusBarStyle: (...args: unknown[]) => mockSetStatusBarStyle(...args),
}));

const fetchMock = mockFetch();

describe("Light status bar icons", () => {
  it("are light on the sign-in and on the home after it", async () => {
    serve(fetchMock, { "/api/v1/auth/login": login });
    await openApp();
    await screen.findByLabelText("E-mail");

    expect(mockSetStatusBarStyle).toHaveBeenLastCalledWith("light", false);

    await userEvent.type(
      screen.getByLabelText("E-mail"),
      "fernanda@distrilux.com.br",
    );
    await userEvent.type(screen.getByLabelText("Senha"), "segredo-forte");
    await userEvent.press(screen.getByRole("button", { name: "Entrar" }));
    await findTabBar();

    expect(mockSetStatusBarStyle).toHaveBeenLastCalledWith("light", false);
    expect(mockSetStatusBarStyle).not.toHaveBeenCalledWith(
      "dark",
      expect.anything(),
    );
  });
});

describe("Web page shell", () => {
  it("is in Portuguese, titled DistriLux, on the navy of the sign-in", async () => {
    // Loaded here, so a missing module fails this test alone.
    const { default: Root } = jest.requireActual("@/app/+html") as {
      default: (props: { children?: ReactNode }) => ReactElement;
    };

    // The document is a tree of web tags (it is never drawn by the native
    // renderer), so what it says is read off the elements it returns.
    const page = JSON.stringify(Root({ children: null }));
    expect(page).toContain('"lang":"pt-BR"');
    expect(page).toContain('"children":"DistriLux"');
    expect(page).toContain(`background-color:${colors.navy.deep}`);
  });
});

describe("Motion usage text on iOS", () => {
  it("is declared in Portuguese in the app configuration", () => {
    const { infoPlist } = appConfig.expo.ios as {
      infoPlist?: Record<string, string>;
    };

    expect(infoPlist?.NSMotionUsageDescription).toBe(
      "A DistriLux usa o movimento do aparelho para dar profundidade à cena da tela de entrada.",
    );
  });
});
