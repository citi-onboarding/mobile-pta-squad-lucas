import { act, screen, userEvent, waitFor } from "@test/render";
import { renderRouterWithProviders } from "@test/render-router";
import { Pressable, Text, View } from "react-native";

import { announceSignedIn, sessionStore } from "@/services/session";
import type { CachedResult } from "@/shared/utils";

import { useSessionQuery } from "../use-session-query";

const CREDENTIAL = "S".repeat(43);
const FAILURE = { network: "network failure", server: "server failure" };

type Request = jest.Mock<Promise<CachedResult<number>>, [string]>;

function answer(data: number): Promise<CachedResult<number>> {
  return Promise.resolve({ data, fetchedAt: new Date(), fresh: true });
}

// A tiny screen that only exposes the hook's state and its `refresh`.
function Probe({ request }: { request: Request }) {
  const { state, refresh } = useSessionQuery("probe", request, FAILURE);
  return (
    <View>
      <Text>
        {state.status === "ready" ? `ready ${state.data}` : state.status}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Atualizar"
        onPress={() => void refresh()}
      />
    </View>
  );
}

async function mount(request: Request) {
  await renderRouterWithProviders({ index: () => <Probe request={request} /> });
  await act(async () => undefined);
  // The session is read from the device before the first request.
  await waitFor(() => expect(request).toHaveBeenCalled());
}

beforeEach(async () => {
  await sessionStore.save({
    credential: CREDENTIAL,
    user: {
      id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      name: "Fernanda Cavalcanti",
      email: "fernanda@distrilux.com.br",
      role: "MANAGER",
      erpSellerName: null,
    },
  });
});

describe("useSessionQuery", () => {
  it("loads once on mount with the session credential and shows the data", async () => {
    const request: Request = jest.fn((credential: string) =>
      answer(credential ? 1 : 0),
    );

    await mount(request);

    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith(CREDENTIAL);
    expect(await screen.findByText("ready 1")).toBeOnTheScreen();
  });

  it("joins simultaneous refreshes into one request", async () => {
    const request: Request = jest.fn((credential: string) =>
      answer(credential ? 1 : 0),
    );
    await mount(request);
    const before = request.mock.calls.length;
    let release: () => void = () => undefined;
    request.mockReturnValueOnce(
      new Promise((resolve) => {
        release = () =>
          resolve({ data: 2, fetchedAt: new Date(), fresh: true });
      }),
    );

    await userEvent.press(screen.getByRole("button", { name: "Atualizar" }));
    await userEvent.press(screen.getByRole("button", { name: "Atualizar" }));

    expect(request).toHaveBeenCalledTimes(before + 1);
    await act(async () => release());
    expect(await screen.findByText("ready 2")).toBeOnTheScreen();
    expect(request).toHaveBeenCalledTimes(before + 1);
  });

  it("reads its data again, with the new credential, when another session starts", async () => {
    const request: Request = jest.fn<Promise<CachedResult<number>>, [string]>(
      () => answer(1),
    );
    await mount(request);
    expect(request).toHaveBeenCalledTimes(1);
    request.mockReturnValueOnce(answer(7));
    await sessionStore.save({
      credential: "N".repeat(43),
      user: {
        id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
        name: "Fernanda Cavalcanti",
        email: "fernanda@distrilux.com.br",
        role: "MANAGER",
        erpSellerName: null,
      },
    });

    await act(async () => {
      announceSignedIn();
    });

    expect(request).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenLastCalledWith("N".repeat(43));
    expect(await screen.findByText("ready 7")).toBeOnTheScreen();
  });

  it("does not repeat the request when the session that was already read is announced", async () => {
    const request: Request = jest.fn<Promise<CachedResult<number>>, [string]>(
      () => answer(1),
    );
    await mount(request);
    expect(request).toHaveBeenCalledTimes(1);

    await act(async () => {
      announceSignedIn();
    });

    expect(request).toHaveBeenCalledTimes(1);
  });
});
