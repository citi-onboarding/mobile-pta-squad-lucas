import { mockFetch } from "@test/mocks/http";
import { act, screen } from "@test/render";
import { openApp } from "@test/signed-in-app";

import { reportSessionRejected } from "@/services/session";

mockFetch();

describe("Session rejected by a data query", () => {
  it("ignores a rejection while the sign-in form is shown", async () => {
    await openApp();
    expect(await screen.findByLabelText("E-mail")).toBeOnTheScreen();

    await act(async () => {
      reportSessionRejected();
    });

    expect(screen.getByLabelText("E-mail")).toBeOnTheScreen();
    expect(
      screen.queryByText("Sua sessão expirou. Entre novamente."),
    ).not.toBeOnTheScreen();
  });
});
