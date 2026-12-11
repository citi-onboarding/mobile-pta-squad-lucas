import { act, screen, userEvent, waitFor } from "@test/render";
import { renderRouterWithProviders } from "@test/render-router";
import { Pressable, Text, View } from "react-native";

import { jsonResponse, mockFetch } from "@test/mocks/http";

import {
  announceSignedIn,
  announceSignedOut,
  sessionStore,
} from "@/services/session";
import { getContractAlerts, useAlertCount } from "@/shared/contract-alerts";
import type { CachedResult } from "@/shared/utils";

import { useSessionQuery } from "../use-session-query";

const CREDENTIAL = "S".repeat(43);
const OTHER_CREDENTIAL = "N".repeat(43);
const FAILURE = { network: "network failure", server: "server failure" };
const USER = {
  id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  name: "Fernanda Cavalcanti",
  email: "fernanda@distrilux.com.br",
  role: "MANAGER" as const,
  erpSellerName: null,
};

const fetchMock = mockFetch();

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

// A request that answers only when the test releases it.
function deferred(request: Request) {
  let release: (data: number) => void = () => undefined;
  request.mockReturnValueOnce(
    new Promise((resolve) => {
      release = (data) => resolve({ data, fetchedAt: new Date(), fresh: true });
    }),
  );
  return (data: number) => release(data);
}

// The account leaves: the device forgets it and every screen is told.
async function signOut() {
  await act(async () => {
    await sessionStore.clear();
    announceSignedOut();
  });
}

// "Entrar com outra conta": another account signs in on the same device.
async function signInAs(credential: string) {
  await act(async () => {
    await sessionStore.save({ credential, user: USER });
    announceSignedIn();
  });
}

// The Avisos badge next to a screen that reads the contract alerts.
function AlertsProbe() {
  const { state } = useSessionQuery("alerts-probe", getContractAlerts, FAILURE);
  const count = useAlertCount();
  return (
    <View>
      <Text>{state.status}</Text>
      <Text>{`badge ${count ?? "none"}`}</Text>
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

  it("ignores a request that ends after the session ended", async () => {
    const request: Request = jest.fn<Promise<CachedResult<number>>, [string]>(
      () => new Promise(() => undefined),
    );
    const release = deferred(request);
    await mount(request);

    await signOut();
    await act(async () => release(2));

    expect(screen.queryByText("ready 2")).not.toBeOnTheScreen();
    // The next screen to read this query does not open on the late data.
    await renderRouterWithProviders({
      index: () => <Probe request={request} />,
    });
    expect(screen.queryByText("ready 2")).not.toBeOnTheScreen();
  });

  it("reads again for the next account instead of joining the previous one's request", async () => {
    const request: Request = jest.fn<Promise<CachedResult<number>>, [string]>(
      () => new Promise(() => undefined),
    );
    const releasePrevious = deferred(request);
    await mount(request);
    await signOut();
    const releaseNext = deferred(request);

    await signInAs(OTHER_CREDENTIAL);

    expect(request).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenLastCalledWith(OTHER_CREDENTIAL);
    await act(async () => releaseNext(7));
    await act(async () => releasePrevious(2));
    expect(screen.getByText("ready 7")).toBeOnTheScreen();
    expect(screen.queryByText("ready 2")).not.toBeOnTheScreen();
  });

  it("does not count, in the Avisos badge, alerts that arrive after the session ended", async () => {
    let answerContracts: () => void = () => undefined;
    fetchMock.mockReturnValueOnce(
      new Promise((resolve) => {
        answerContracts = () =>
          resolve(
            jsonResponse([
              {
                id: "a1b2c3d4-0000-4000-8000-000000000001",
                number: "CT-2026-001",
                customer: { code: "C-0051", name: "Ótica Santo Amaro" },
                endDate: "2027-01-05",
                noticeDays: 30,
                noticeDeadline: "2026-12-06",
                autoRenew: true,
                hasAmendment: false,
                status: { kind: "NOTICE_OVERDUE" },
                daysUntilDeadline: -3,
              },
            ]),
          );
      }),
    );
    await renderRouterWithProviders({ index: () => <AlertsProbe /> });
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());

    await signOut();
    await act(async () => answerContracts());

    expect(screen.getByText("badge none")).toBeOnTheScreen();
    expect(screen.queryByText("ready")).not.toBeOnTheScreen();
  });
});
