import AsyncStorage from "@react-native-async-storage/async-storage";
import { jsonResponse, mockFetch } from "@test/mocks/http";

import { httpClient } from "@/services/http";

import { clearCachedData } from "../clear-cached-data";
import { fetchWithCache } from "../fetch-with-cache";

const fetchMock = mockFetch();

const query = () => httpClient.get<{ total: number }>("/api/v1/dashboard");

describe("clearCachedData", () => {
  it("removes the copies, so a query without connectivity fails", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ total: 10 }));
    await fetchWithCache("dashboard:week", query);
    fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
    await expect(
      fetchWithCache("dashboard:week", query),
    ).resolves.toMatchObject({ fresh: false });

    await clearCachedData();

    fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
    await expect(fetchWithCache("dashboard:week", query)).rejects.toMatchObject(
      { name: "HttpError", status: 0 },
    );
  });

  it("leaves values stored outside the cached queries untouched", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ total: 10 }));
    await fetchWithCache("dashboard:week", query);
    await AsyncStorage.setItem("other:value", "kept");

    await clearCachedData();

    expect(await AsyncStorage.getAllKeys()).toEqual(["other:value"]);
  });
});
