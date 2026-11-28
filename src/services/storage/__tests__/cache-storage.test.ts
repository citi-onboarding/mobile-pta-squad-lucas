import AsyncStorage from "@react-native-async-storage/async-storage";

import { cacheStorage } from "../cache-storage";

const entry = {
  data: { total: 42 },
  fetchedAt: new Date("2026-11-22T14:32:00.000Z"),
};

describe("cacheStorage", () => {
  it("reads back what was written, with fetchedAt as a Date", async () => {
    await cacheStorage.write("dashboard:week", entry);

    await expect(cacheStorage.read("dashboard:week")).resolves.toEqual(entry);
  });

  it("stores the value under the offline-data: prefix as JSON", async () => {
    await cacheStorage.write("dashboard:week", entry);

    const raw = await AsyncStorage.getItem("offline-data:dashboard:week");
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw as string)).toEqual({
      data: { total: 42 },
      fetchedAt: "2026-11-22T14:32:00.000Z",
    });
    expect(await AsyncStorage.getItem("dashboard:week")).toBeNull();
  });

  it("keeps one entry per key", async () => {
    await cacheStorage.write("a", entry);

    await expect(cacheStorage.read("b")).resolves.toBeNull();
    await expect(cacheStorage.read("a")).resolves.toEqual(entry);
  });

  it("reads a missing key as null", async () => {
    await expect(cacheStorage.read("never-written")).resolves.toBeNull();
  });

  it("reads invalid JSON as absent", async () => {
    await cacheStorage.write("broken", entry);
    await expect(cacheStorage.read("broken")).resolves.toEqual(entry);

    await AsyncStorage.setItem("offline-data:broken", "{not valid json");

    await expect(cacheStorage.read("broken")).resolves.toBeNull();
  });

  describe("clearAll", () => {
    it("removes every cached copy and nothing else", async () => {
      await cacheStorage.write("a", entry);
      await cacheStorage.write("b", entry);
      await AsyncStorage.setItem("other:value", "kept");

      await cacheStorage.clearAll();

      await expect(cacheStorage.read("a")).resolves.toBeNull();
      await expect(cacheStorage.read("b")).resolves.toBeNull();
      expect(await AsyncStorage.getAllKeys()).toEqual(["other:value"]);
      expect(await AsyncStorage.getItem("other:value")).toBe("kept");
    });
  });
});
