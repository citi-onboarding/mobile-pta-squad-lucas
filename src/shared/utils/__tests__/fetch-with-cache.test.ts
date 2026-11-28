import AsyncStorage from "@react-native-async-storage/async-storage";
import { jsonResponse, mockFetch } from "@test/mocks/http";

import { httpClient } from "@/services/http";
import { cacheStorage } from "@/services/storage";

import { fetchWithCache } from "../fetch-with-cache";

const fetchMock = mockFetch();

const KEY = "dashboard:week";
const FIRST = { total: 10 };
const SECOND = { total: 20 };
const T1 = new Date("2026-11-22T14:32:00.000Z");
const T2 = new Date("2026-11-22T18:00:00.000Z");

const query = () => httpClient.get<typeof FIRST>("/api/v1/dashboard");

function goOffline() {
  fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
}

async function succeedAt(time: Date, body: unknown, key = KEY) {
  jest.setSystemTime(time);
  fetchMock.mockResolvedValueOnce(jsonResponse(body));
  return fetchWithCache(key, query);
}

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe("Fresh data with connectivity", () => {
  it("returns the data as fresh with the receive time and stores the copy", async () => {
    const result = await succeedAt(T1, FIRST);

    expect(result).toEqual({ data: FIRST, fetchedAt: T1, fresh: true });
    await expect(cacheStorage.read(KEY)).resolves.toEqual({
      data: FIRST,
      fetchedAt: T1,
    });
  });

  it("replaces the stored copy and its time with a newer response", async () => {
    await succeedAt(T1, FIRST);

    const result = await succeedAt(T2, SECOND);

    expect(result).toEqual({ data: SECOND, fetchedAt: T2, fresh: true });
    await expect(cacheStorage.read(KEY)).resolves.toEqual({
      data: SECOND,
      fetchedAt: T2,
    });
  });

  it("still returns the fresh data when storing the copy fails", async () => {
    jest
      .spyOn(AsyncStorage, "setItem")
      .mockRejectedValueOnce(new Error("storage full"));

    const result = await succeedAt(T1, FIRST);

    expect(result).toEqual({ data: FIRST, fetchedAt: T1, fresh: true });
  });
});

describe("Last copy without connectivity", () => {
  it("returns the stored copy as not fresh with its original time", async () => {
    await succeedAt(T1, FIRST);
    jest.setSystemTime(T2);
    goOffline();

    const result = await fetchWithCache(KEY, query);

    expect(result).toEqual({ data: FIRST, fetchedAt: T1, fresh: false });
  });

  it("returns the stored copy when the request gets no answer in time", async () => {
    await succeedAt(T1, FIRST);
    jest.setSystemTime(T2);
    fetchMock.mockImplementationOnce(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => {
            const abort = new Error("aborted");
            abort.name = "AbortError";
            reject(abort);
          });
        }),
    );

    const pending = fetchWithCache(KEY, () =>
      httpClient.get<typeof FIRST>("/api/v1/dashboard", { timeoutMs: 1000 }),
    );
    await jest.advanceTimersByTimeAsync(1000);

    await expect(pending).resolves.toEqual({
      data: FIRST,
      fetchedAt: T1,
      fresh: false,
    });
  });

  it("fails with the connectivity error when there is no copy", async () => {
    goOffline();

    await expect(fetchWithCache(KEY, query)).rejects.toMatchObject({
      name: "HttpError",
      status: 0,
    });
  });

  it("does not return the copy of another query", async () => {
    await succeedAt(T1, FIRST, "query-a");
    goOffline();

    await expect(fetchWithCache("query-b", query)).rejects.toMatchObject({
      name: "HttpError",
      status: 0,
    });
  });

  it("treats an unreadable copy as absent", async () => {
    await AsyncStorage.setItem(`offline-data:${KEY}`, "{not valid json");
    goOffline();

    await expect(fetchWithCache(KEY, query)).rejects.toMatchObject({
      name: "HttpError",
      status: 0,
    });
  });
});

describe("Server answers are never masked", () => {
  it.each([401, 500])(
    "fails with the %s error, does not return the copy and keeps it",
    async (status) => {
      await succeedAt(T1, FIRST);
      fetchMock.mockResolvedValueOnce(jsonResponse({}, { status }));

      await expect(fetchWithCache(KEY, query)).rejects.toMatchObject({
        name: "HttpError",
        status,
      });
      await expect(cacheStorage.read(KEY)).resolves.toEqual({
        data: FIRST,
        fetchedAt: T1,
      });
    },
  );
});
