import { httpClient } from "@/services/http";
import { fetchWithCache, type CachedResult } from "@/shared/utils";

import type { DashboardSummary, WeeklyRevenue } from "../types";

import { isDashboardSummary, isWeeklyRevenue } from "./guards";

export class InvalidSummaryResponse extends Error {
  constructor(path: string) {
    super(`GET ${path} answered outside the contract.`);
    this.name = "InvalidSummaryResponse";
  }
}

export const SUMMARY_CACHE_KEY = "dashboard:summary";

/**
 * Fetches the manager home summary exclusively from the portal API (RN-14),
 * falling back to the last cached copy when the device is offline. A body
 * outside the contract is rejected before it reaches the cache.
 */
export function getSummary(
  credential: string,
): Promise<CachedResult<DashboardSummary>> {
  const path = "/api/v1/dashboard/summary";
  return fetchWithCache(SUMMARY_CACHE_KEY, async () => {
    const body = await httpClient.get<unknown>(path, { credential });
    if (!isDashboardSummary(body)) throw new InvalidSummaryResponse(path);
    return body;
  });
}

export function getWeeklyRevenue(
  credential: string,
  weekStart: string,
): Promise<CachedResult<WeeklyRevenue>> {
  const path = "/api/v1/dashboard/weekly-revenue";
  return fetchWithCache(`dashboard:weekly-revenue:${weekStart}`, async () => {
    const body = await httpClient.get<unknown>(
      `${path}?weekStart=${encodeURIComponent(weekStart)}`,
      { credential },
    );
    if (!isWeeklyRevenue(body)) throw new InvalidSummaryResponse(path);
    return body;
  });
}
