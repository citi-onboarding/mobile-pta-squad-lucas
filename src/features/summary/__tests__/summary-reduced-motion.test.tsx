import { jsonResponse, mockFetch } from "@test/mocks/http";
import { act, screen } from "@test/render";
import {
  findTabBar,
  me,
  openApp,
  seedSession,
  serve,
  SUMMARY,
} from "@test/signed-in-app";
import { AccessibilityInfo } from "react-native";

import { announceSignedOut } from "@/services/session";

/**
 * The device setting is faked where the app reads it, at AccessibilityInfo,
 * before the app loads `@/shared/motion` (see the frame's reduced-motion test).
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

const TOTAL = { ...SUMMARY.revenue, totalCents: 38_561_400 };

async function openHome(reduced: boolean) {
  await seedSession();
  serve(fetchMock, {
    "/api/v1/auth/me": me,
    "/api/v1/dashboard/summary": () =>
      jsonResponse({ ...SUMMARY, revenue: TOTAL }),
  });
  await openApp();
  await act(async () => setReduced(reduced));
  await findTabBar();
}

beforeEach(() => {
  jest.useFakeTimers({ advanceTimers: true });
  announceSignedOut();
});

afterEach(() => {
  jest.useRealTimers();
});

describe("Início with reduced motion", () => {
  it("shows the final revenue as soon as the summary is on screen", async () => {
    await openHome(true);

    await screen.findByText("Por vendedor");

    expect(screen.getByText("R$ 385.614")).toBeOnTheScreen();
  });

  it("counts the revenue up from zero when motion is allowed", async () => {
    await openHome(false);

    await screen.findByText("Por vendedor");

    expect(screen.queryByText("R$ 385.614")).toBeNull();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1500);
    });
    expect(screen.getByText("R$ 385.614")).toBeOnTheScreen();
  });
});
