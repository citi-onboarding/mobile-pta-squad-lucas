import { mockFetch } from "@test/mocks/http";
import { act, screen } from "@test/render";
import {
  contracts,
  findTabBar,
  list,
  login,
  me,
  openApp,
  seedSession,
  serve,
  signInAsFernanda,
} from "@test/signed-in-app";

import { onSignedIn } from "@/services/session";

const fetchMock = mockFetch();

const ROUTES = {
  "/api/v1/auth/login": login,
  "/api/v1/auth/me": me,
  "/api/v1/churn-risk": list,
  "/api/v1/contracts": () => contracts(),
};

describe("Session started signal, announced by the auth feature", () => {
  it("is announced once when the manager signs in", async () => {
    const started = jest.fn();
    const stop = onSignedIn(started);
    serve(fetchMock, ROUTES);
    await openApp();
    expect(await screen.findByLabelText("E-mail")).toBeOnTheScreen();
    expect(started).not.toHaveBeenCalled();

    await signInAsFernanda();
    await findTabBar();
    await act(async () => undefined);

    expect(started).toHaveBeenCalledTimes(1);
    stop();
  });

  it("is announced once when a stored session is restored", async () => {
    const started = jest.fn();
    const stop = onSignedIn(started);
    await seedSession();
    serve(fetchMock, ROUTES);

    await openApp();
    await findTabBar();
    await act(async () => undefined);

    expect(started).toHaveBeenCalledTimes(1);
    stop();
  });
});
