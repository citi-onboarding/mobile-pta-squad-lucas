import { sessionStore } from "../session-store";
import type { StoredSession } from "../types";

const secureStore = jest.requireMock("expo-secure-store") as {
  __data: Map<string, string>;
};

const session: StoredSession = {
  credential: "a".repeat(43),
  user: {
    id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
    name: "Fernanda Lima",
    email: "fernanda@distrilux.com",
    role: "MANAGER",
    erpSellerName: null,
  },
};

describe("sessionStore (native)", () => {
  it("returns null when nothing was saved", async () => {
    await expect(sessionStore.load()).resolves.toBeNull();
  });

  it("returns the same session that was saved", async () => {
    await sessionStore.save(session);

    await expect(sessionStore.load()).resolves.toEqual(session);
  });

  it("keeps credential and identity together under a single key", async () => {
    await sessionStore.save(session);

    expect(secureStore.__data.size).toBe(1);
  });

  it("returns null after clear", async () => {
    await sessionStore.save(session);
    await expect(sessionStore.load()).resolves.toEqual(session);

    await sessionStore.clear();

    await expect(sessionStore.load()).resolves.toBeNull();
    expect(secureStore.__data.size).toBe(0);
  });

  it("treats a corrupted value as no session and erases it", async () => {
    await sessionStore.save(session);
    const [key] = [...secureStore.__data.keys()];
    expect(key).toBeDefined();
    secureStore.__data.set(key, "{not valid json");

    await expect(sessionStore.load()).resolves.toBeNull();
    expect(secureStore.__data.size).toBe(0);
  });
});
