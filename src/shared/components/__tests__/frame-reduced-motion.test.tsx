import { mockFetch } from "@test/mocks/http";
import { act, fireEvent, screen, userEvent } from "@test/render";
import {
  LIST,
  list,
  login,
  me,
  openApp,
  openProfileCard,
  seedSession,
  serve,
} from "@test/signed-in-app";
import { AccessibilityInfo, StyleSheet } from "react-native";

/**
 * The device setting is faked where the app reads it, at AccessibilityInfo.
 * The spies are installed before the app loads `@/shared/motion`, which reads
 * the setting once and then follows `reduceMotionChanged`. Nothing here
 * advances timers: a frame transition with motion has not moved yet right
 * after the tap, one without motion is already in its final state.
 */
let setReduced: (value: boolean) => void = () => undefined;
jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
jest.spyOn(AccessibilityInfo, "addEventListener").mockImplementation(((
  name: string,
  handler: (value: boolean) => void,
) => {
  if (name === "reduceMotionChanged") setReduced = handler;
  return { remove: () => undefined };
}) as never);

const fetchMock = mockFetch();
const ROUTES = {
  "/api/v1/auth/login": login,
  "/api/v1/auth/me": me,
  "/api/v1/churn-risk": list,
};
const CUSTOMER = LIST.items[0].customerName;

async function deviceAsksForReducedMotion(reduced: boolean) {
  await act(async () => setReduced(reduced));
}

type Node = { props: Record<string, unknown>; parent: Node | null };

/** The styles of a node and of every ancestor, nearest first. */
function stylesFrom(node: Node | null) {
  const out: Record<string, unknown>[] = [];
  for (let n = node; n; n = n.parent) {
    out.push(StyleSheet.flatten(n.props.style as never) ?? {});
  }
  return out;
}

/** The horizontal offset of the content: the slide of the tab coming in. */
function slideOf(node: Node) {
  for (const style of stylesFrom(node)) {
    const transform = style.transform as { translateX?: number }[] | undefined;
    const slide = transform?.find((t) => t.translateX !== undefined);
    if (slide) return slide.translateX;
  }
  return undefined;
}

const opacitiesAbove = (node: Node) =>
  stylesFrom(node)
    .map((style) => style.opacity)
    .filter((opacity): opacity is number => typeof opacity === "number");

async function openOnInicio() {
  await seedSession();
  serve(fetchMock, ROUTES);
  await openApp();
  await screen.findByRole("header", { name: "Início" });
}

async function chooseRisco() {
  await act(async () => {
    fireEvent.press(screen.getByRole("tab", { name: "Risco" }));
  });
}

describe("Reduced motion in the frame", () => {
  it("slides the content of the tab in when motion is not reduced (control)", async () => {
    await openOnInicio();
    await deviceAsksForReducedMotion(false);

    await chooseRisco();

    const content = await screen.findByTestId("churn-risk-list");
    expect(slideOf(content as unknown as Node)).not.toBe(0);
  });

  it("shows the content of the chosen tab in its final position, without a slide", async () => {
    await openOnInicio();
    await deviceAsksForReducedMotion(true);

    await chooseRisco();

    const content = await screen.findByTestId("churn-risk-list");
    expect(slideOf(content as unknown as Node)).toBe(0);
  });

  it("opens the profile card at full opacity at once, without fading in", async () => {
    await openOnInicio();
    await deviceAsksForReducedMotion(true);

    await openProfileCard();

    const opacities = opacitiesAbove(
      screen.getByText("Gerente") as unknown as Node,
    );
    expect(opacities).not.toContain(0);
  });

  it("closes the profile card at once, without a fade-out", async () => {
    await openOnInicio();
    await deviceAsksForReducedMotion(true);
    await openProfileCard();

    await act(async () => {
      fireEvent(screen.getByLabelText("Fechar perfil"), "requestClose");
    });

    // No timer was advanced: with motion the card would still be fading out.
    expect(screen.queryByText("Gerente")).toBeNull();
  });

  it("fades the profile card in when motion is not reduced (control)", async () => {
    await openOnInicio();
    await deviceAsksForReducedMotion(false);

    await openProfileCard();

    expect(
      opacitiesAbove(screen.getByText("Gerente") as unknown as Node),
    ).toContain(0);
  });

  it("shows the frame at full opacity right after the sign-in, without a fade", async () => {
    serve(fetchMock, ROUTES);
    await openApp();
    await deviceAsksForReducedMotion(true);

    await userEvent.type(
      await screen.findByLabelText("E-mail"),
      "fernanda@distrilux.com.br",
    );
    await userEvent.type(screen.getByLabelText("Senha"), "segredo-forte");
    await userEvent.press(screen.getByRole("button", { name: "Entrar" }));
    const tab = await screen.findByRole("tab", {
      name: "Início",
      hidden: true,
    });

    expect(opacitiesAbove(tab as unknown as Node)).not.toContain(0);
  });

  it("fades the frame in after the sign-in when motion is not reduced (control)", async () => {
    serve(fetchMock, ROUTES);
    await openApp();
    await deviceAsksForReducedMotion(false);

    await userEvent.type(
      await screen.findByLabelText("E-mail"),
      "fernanda@distrilux.com.br",
    );
    await userEvent.type(screen.getByLabelText("Senha"), "segredo-forte");
    await userEvent.press(screen.getByRole("button", { name: "Entrar" }));
    const tab = await screen.findByRole("tab", {
      name: "Início",
      hidden: true,
    });

    expect(opacitiesAbove(tab as unknown as Node)).toContain(0);
  });

  it("keeps the list content visible after changing tab with reduced motion", async () => {
    await openOnInicio();
    await deviceAsksForReducedMotion(true);

    await chooseRisco();

    expect(await screen.findByText(CUSTOMER)).toBeOnTheScreen();
  });
});
