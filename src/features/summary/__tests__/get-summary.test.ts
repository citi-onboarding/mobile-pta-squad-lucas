import { jsonResponse, mockFetch } from "@test/mocks/http";

import { getSummary, getWeeklyRevenue } from "../services/get-summary";
import type { DashboardSummary } from "../types";

const fetchMock = mockFetch();
const TOKEN = "M".repeat(43);

const SAMPLE_SUMMARY: DashboardSummary = {
  revenue: {
    weekStart: "2026-11-16",
    weekEnd: "2026-11-22",
    totalCents: 38_561_400,
    previousWeekCents: 51_621_700,
    changePct: -25.3,
    bySeller: [
      {
        sellerId: "seller-patricia",
        sellerName: "Patrícia Lins",
        revenueCents: 9_991_400,
        sharePct: 25.91,
      },
    ],
  },
  overdue: {
    customerCount: 9,
    totalOverdueCents: 7_023_300,
  },
  churnRisk: {
    highCount: 3,
    mediumCount: 4,
  },
};

describe("getSummary", () => {
  it("fetches GET /api/v1/dashboard/summary with Bearer token and marks result as fresh", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(SAMPLE_SUMMARY));

    const result = await getSummary(TOKEN);

    expect(result.fresh).toBe(true);
    expect(result.data).toEqual(SAMPLE_SUMMARY);
    expect(result.fetchedAt).toBeInstanceOf(Date);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api.test/api/v1/dashboard/summary");
    expect(init.method).toBe("GET");
    expect(init.headers.Authorization).toBe(`Bearer ${TOKEN}`);
  });

  it("returns the cached copy marked as not fresh when offline after a previous load", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(SAMPLE_SUMMARY));
    const first = await getSummary(TOKEN);

    fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
    const second = await getSummary(TOKEN);

    expect(second.fresh).toBe(false);
    expect(second.data).toEqual(SAMPLE_SUMMARY);
    expect(second.fetchedAt.getTime()).toBe(first.fetchedAt.getTime());
  });

  it("propagates 401 Unauthorized without falling back to stale cache", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(SAMPLE_SUMMARY));
    await getSummary(TOKEN);

    fetchMock.mockResolvedValueOnce(jsonResponse({}, { status: 401 }));

    await expect(getSummary(TOKEN)).rejects.toMatchObject({
      name: "HttpError",
      status: 401,
    });
  });
  it("rejects a body outside the contract and keeps the previous cached copy", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(SAMPLE_SUMMARY));
    await getSummary(TOKEN);

    fetchMock.mockResolvedValueOnce(jsonResponse({ unexpected: true }));
    await expect(getSummary(TOKEN)).rejects.toMatchObject({
      name: "InvalidSummaryResponse",
    });

    fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
    const offline = await getSummary(TOKEN);
    expect(offline.fresh).toBe(false);
    expect(offline.data).toEqual(SAMPLE_SUMMARY);
  });

  it("rejects a weekly revenue body outside the contract", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ ...SAMPLE_SUMMARY.revenue, totalCents: "38561400" }),
    );

    await expect(getWeeklyRevenue(TOKEN, "2026-11-16")).rejects.toMatchObject({
      name: "InvalidSummaryResponse",
    });
  });
});
