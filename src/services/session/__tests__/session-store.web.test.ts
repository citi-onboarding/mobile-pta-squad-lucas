import type { StoredSession } from "../types";

const session: StoredSession = {
  credential: "b".repeat(43),
  user: {
    id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
    name: "Fernanda Lima",
    email: "fernanda@distrilux.com",
    role: "MANAGER",
    erpSellerName: null,
  },
};

type WebModule = typeof import("../session-store.web");

function freshModule(): WebModule {
  let loaded: WebModule | undefined;
  jest.isolateModules(() => {
    loaded = jest.requireActual<WebModule>("../session-store.web");
  });
  return loaded as WebModule;
}

describe("sessionStore (web)", () => {
  it("returns the saved session while the module stays loaded", async () => {
    const { sessionStore } = freshModule();

    await sessionStore.save(session);

    await expect(sessionStore.load()).resolves.toEqual(session);
  });

  it("returns null after clear", async () => {
    const { sessionStore } = freshModule();
    await sessionStore.save(session);
    await expect(sessionStore.load()).resolves.toEqual(session);

    await sessionStore.clear();

    await expect(sessionStore.load()).resolves.toBeNull();
  });

  it("keeps nothing after the module is loaded again", async () => {
    const first = freshModule().sessionStore;
    await first.save(session);
    await expect(first.load()).resolves.toEqual(session);

    const reloaded = freshModule().sessionStore;

    await expect(reloaded.load()).resolves.toBeNull();
  });

  it("never touches the native secure storage", async () => {
    const secureStore = jest.requireMock("expo-secure-store") as {
      setItemAsync: jest.Mock;
    };
    const { sessionStore } = freshModule();

    await sessionStore.save(session);
    await expect(sessionStore.load()).resolves.toEqual(session);

    expect(secureStore.setItemAsync).not.toHaveBeenCalled();
  });
});
