import AsyncStorage from "@react-native-async-storage/async-storage";

import { clearCachedData } from "../clear-cached-data";
import { fetchWithCache } from "../fetch-with-cache";

const KEY = "offline-data:dashboard:week";

describe("Queries in flight when the session ends", () => {
  it("returns the data but stores nothing when the cache was removed meanwhile", async () => {
    let answer: (value: string) => void = () => undefined;
    const pending = fetchWithCache(
      "dashboard:week",
      () => new Promise<string>((resolve) => (answer = resolve)),
    );

    await clearCachedData();
    answer("late data");

    await expect(pending).resolves.toMatchObject({
      data: "late data",
      fresh: true,
    });
    await expect(AsyncStorage.getItem(KEY)).resolves.toBeNull();
  });

  it("stores the copy of a query started after the removal", async () => {
    await clearCachedData();

    await fetchWithCache("dashboard:week", async () => "new data");

    await expect(AsyncStorage.getItem(KEY)).resolves.toContain("new data");
  });
});
