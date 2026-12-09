import { mockFetch } from "@test/mocks/http";
import { act, fireEvent, screen } from "@test/render";
import {
  LIST,
  list,
  me,
  openApp,
  seedSession,
  serve,
} from "@test/signed-in-app";
import { Dimensions, StyleSheet } from "react-native";

const fetchMock = mockFetch();
const ROUTES = { "/api/v1/auth/me": me, "/api/v1/churn-risk": list };
const CUSTOMER = LIST.items[0].customerName;

type Node = {
  props: Record<string, unknown>;
  parent: Node | null;
};

/** The nearest ancestor whose style limits its width: the frame's column. */
function columnAbove(
  node: Node,
): { node: Node; style: Record<string, unknown> } | null {
  for (let n: Node | null = node; n; n = n.parent) {
    const style = (StyleSheet.flatten(n.props.style as never) ?? {}) as Record<
      string,
      unknown
    >;
    if (style.maxWidth !== undefined) return { node: n, style };
  }
  return null;
}

function windowOfWidth(width: number) {
  return jest
    .spyOn(Dimensions, "get")
    .mockReturnValue({ width, height: 900, scale: 2, fontScale: 1 });
}

async function openSignedIn() {
  await seedSession();
  serve(fetchMock, ROUTES);
  await openApp();
  await screen.findByRole("header", { name: "Início" });
}

afterEach(() => jest.restoreAllMocks());

describe("Wide screens", () => {
  it("is a centred column no wider than 600 points in a 1280-point window", async () => {
    windowOfWidth(1280);
    await openSignedIn();

    const column = columnAbove(
      screen.getByRole("tab", { name: "Início" }) as unknown as Node,
    );

    expect(column?.style.maxWidth).toBe(600);
    expect(column?.style.alignSelf).toBe("center");
    // The header, the content and the tab bar share that one column.
    const header = columnAbove(
      screen.getByRole("header", { name: "Início" }) as unknown as Node,
    );
    expect(header?.node).toBe(column?.node);
  });

  it("keeps the header's background around the column", async () => {
    windowOfWidth(1280);
    await openSignedIn();
    const column = columnAbove(
      screen.getByRole("tab", { name: "Início" }) as unknown as Node,
    );

    expect(String(column?.node.parent?.props.className)).toContain("bg-frame");
  });

  it("fills the whole width in a 390-point window", async () => {
    windowOfWidth(390);
    await openSignedIn();

    const column = columnAbove(
      screen.getByRole("tab", { name: "Início" }) as unknown as Node,
    );

    expect(column?.style.width).toBe("100%");
    expect(column?.style.maxWidth).toBe(600);
  });
});

describe("Off-screen tabs are not reachable", () => {
  it("hides the tab that is not shown from assistive technology, keeping its content", async () => {
    await openSignedIn();
    await act(async () => {
      fireEvent.press(screen.getByRole("tab", { name: "Risco" }));
    });
    await screen.findByText(CUSTOMER);

    await act(async () => {
      fireEvent.press(screen.getByRole("tab", { name: "Início" }));
    });

    expect(screen.queryByText(CUSTOMER)).toBeNull();
    expect(screen.queryByText(CUSTOMER, { hidden: true })).not.toBeNull();
  });
});
