import { httpClient } from "@/services/http";
import { fetchWithCache, type CachedResult } from "@/shared/utils";

import type { DashboardSummary, WeeklyRevenue } from "../types";

export const SUMMARY_CACHE_KEY = "dashboard:summary";

/**
 * Fetches the manager home summary exclusively from the portal API (RN-14),
 * falling back to the last cached copy when the device is offline.
 */
export function getSummary(
  credential: string,
): Promise<CachedResult<DashboardSummary>> {
  return fetchWithCache(SUMMARY_CACHE_KEY, () =>
    httpClient.get<DashboardSummary>("/api/v1/dashboard/summary", {
      credential,
    }),
  );
}

export function getWeeklyRevenue(credential: string, weekStart: string) {
  return fetchWithCache(`dashboard:weekly-revenue:${weekStart}`, () =>
    httpClient.get<WeeklyRevenue>(
      `/api/v1/dashboard/weekly-revenue?weekStart=${encodeURIComponent(weekStart)}`,
      { credential },
    ),
  );
}
