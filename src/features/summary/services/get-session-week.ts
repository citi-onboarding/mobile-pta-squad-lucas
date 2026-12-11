import { HttpError } from "@/services/http";
import { reportSessionRejected, sessionStore } from "@/services/session";
import type { CachedResult } from "@/shared/utils";

import type { WeeklyRevenue } from "../types";

import { getWeeklyRevenue } from "./get-summary";

/**
 * One week of revenue for the signed-in manager, read with the stored
 * credential at request time: `null` without a session. A `401` reports the
 * rejected session, which ends it everywhere, like any other session query.
 */
export async function getSessionWeek(
  weekStart: string,
): Promise<CachedResult<WeeklyRevenue> | null> {
  const stored = await sessionStore.load().catch(() => null);
  if (!stored) return null;
  try {
    return await getWeeklyRevenue(stored.credential, weekStart);
  } catch (error) {
    if (error instanceof HttpError && error.status === 401) {
      reportSessionRejected();
    }
    throw error;
  }
}
