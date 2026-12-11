import { useSessionQuery } from "@/shared/hooks";

import { messages } from "../messages";
import { getChurnRisk } from "../services/get-churn-risk";

const failure = { network: messages.network, server: messages.server };

/** The churn-risk list, with loading, failure, offline copy and refresh. */
export function useChurnRisk() {
  return useSessionQuery("churn-risk", getChurnRisk, failure);
}
