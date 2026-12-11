import { useSessionQuery } from "@/shared/hooks";

import { messages } from "../messages";
import { getSummary } from "../services/get-summary";

const failure = { network: messages.loadError, server: messages.loadError };

/** The current week's summary, with loading, failure, offline copy and refresh. */
export function useDashboardSummary() {
  return useSessionQuery("dashboard-summary", getSummary, failure);
}
